import type { ApiResult, networkRequests } from '../src/NetworkRequests';

export interface FakeItem {
    name: string;
    body: string;
    title: string;
    subreddit: string;
    permalink: string;
    created_utc: number;
    score: number;
    archived: boolean;
    deletedAt: number | null;
    edits: number;
}

export interface FakeRedditOptions {
    count?: number;
    /** Every Nth item (starting at 0) is archived: edits fail, deletes work. */
    archivedEvery?: number;
    /** Deleted items keep appearing in listings for this many fetches. */
    cacheLag?: number;
    /** Every Nth request answers 429. 0 disables. */
    rateLimitEvery?: number;
    /** Every request answers 429. */
    outage?: boolean;
    loggedIn?: boolean;
    /**
     * After each successful edit, report the rate-limit budget as used up for
     * this long (x-ratelimit-remaining: 0). Requests sent before that much
     * time has passed on the fake clock get a 429.
     */
    budgetResetMsAfterEdit?: number;
    /** Listings stop after this many items, like Reddit's ~1000 limit. */
    listingCap?: number;
}

/** The fake clock's starting time. Item i was created i days before this. */
export const FAKE_START_MS = Date.UTC(2026, 0, 1);
const DAY_S = 24 * 60 * 60;

/**
 * An in-memory stand-in for the Reddit endpoints Redust uses, with the awkward
 * parts of the real thing: archived comments, listing caches that still show
 * deleted items, and rate limiting. It has its own clock, advanced by `sleep`.
 */
export function createFakeReddit(options: FakeRedditOptions = {}) {
    const {
        count = 250,
        archivedEvery = 17,
        cacheLag = 3,
        rateLimitEvery = 40,
        outage = false,
        loggedIn = true,
        budgetResetMsAfterEdit,
        listingCap = 1000,
    } = options;

    const items: FakeItem[] = Array.from({ length: count }, (_, i) => ({
        name: `t1_${i}`,
        body: `original comment ${i}`,
        title: `post ${i}`,
        // Every 10th item (3, 13, 23, ...) is in r/Pics; the rest in r/test.
        subreddit: i % 10 === 3 ? 'Pics' : 'test',
        permalink: `/r/test/comments/x/${i}/`,
        created_utc: FAKE_START_MS / 1000 - i * DAY_S,
        score: i,
        archived: archivedEvery > 0 && i % archivedEvery === 0,
        deletedAt: null,
        edits: 0,
    }));

    const counters = { requests: 0, fetches: 0, edits: 0, deletes: 0, deleteAttempts: 0, editsAfterDelete: 0 };
    const hooks: {
        beforeEdit?: (name: string) => void;
        afterEdit?: (edits: number) => void;
        afterDelete?: (deletes: number) => void;
        onRateLimited?: (endpoint: string) => void;
        /** Return true to answer this delete attempt with a 429. */
        failDelete?: (attempt: number) => boolean;
    } = {};

    let clock = FAKE_START_MS;
    let budgetResetsAt = 0;
    /** Advances the fake clock once the sleep is over, like real time would. */
    const sleep = (ms: number) => new Promise<void>((resolve) => setImmediate(() => {
        clock += ms;
        resolve();
    }));
    const now = () => clock;

    const result = (ok: boolean, status: number, data?: any, extra: Partial<ApiResult> = {}): Promise<ApiResult> =>
        Promise.resolve({ ok, status, data, rateLimited: status === 429, ...extra });

    const rateLimitedNow = (endpoint: string) => {
        counters.requests++;
        const limited = outage
            || (rateLimitEvery > 0 && counters.requests % rateLimitEvery === 0)
            || clock < budgetResetsAt;
        if (limited) hooks.onRateLimited?.(endpoint);
        return limited;
    };

    const tooMany = () => result(false, 429, undefined, { retryAfterMs: 1000 });

    /**
     * What a listing shows: newest first for sort=new, oldest first for every
     * other sort (so other sorts reach items beyond the cap), cut at the cap.
     */
    const visible = (sort: string | null) => {
        const shown = items.filter((it) => it.deletedAt === null || counters.fetches - it.deletedAt < cacheLag);
        if (sort !== 'new') shown.reverse();
        return shown.slice(0, listingCap);
    };

    const listing = (query: string): Promise<ApiResult> => {
        if (rateLimitedNow('listing')) return tooMany();
        counters.fetches++;
        const params = new URLSearchParams(query.slice(1));
        const limit = Number(params.get('limit'));
        const after = params.get('after');
        const list = visible(params.get('sort'));
        let start = 0;
        if (after) {
            const index = list.findIndex((it) => it.name === after);
            if (index === -1) {
                // Like Reddit: a cursor pointing at a vanished item gives an empty page.
                return result(true, 200, { data: { children: [], after: null } });
            }
            start = index + 1;
        }
        const page = list.slice(start, start + limit);
        return result(true, 200, {
            data: {
                children: page.map((it) => ({ data: { ...it } })),
                after: start + limit < list.length ? page[page.length - 1].name : null,
            },
        });
    };

    const find = (name: string) => {
        const item = items.find((it) => it.name === name);
        if (!item) throw new Error(`unknown item ${name}`);
        return item;
    };

    const api: typeof networkRequests = {
        getUserDetails: () => result(true, 200, loggedIn ? { data: { name: 'tester', modhash: 'mh' } } : {}),
        getComments: (_user, query = '') => listing(query),
        getPosts: (_user, query = '') => listing(query),
        editComment: (data: any) => {
            if (rateLimitedNow('edit')) return tooMany();
            counters.edits++;
            const item = find(data.thing_id);
            hooks.beforeEdit?.(item.name);
            if (item.deletedAt !== null) counters.editsAfterDelete++;
            if (item.archived) return result(true, 200, { success: false });
            item.edits++;
            item.body = data.text;
            hooks.afterEdit?.(counters.edits);
            if (budgetResetMsAfterEdit !== undefined) {
                budgetResetsAt = clock + budgetResetMsAfterEdit;
                return result(true, 200, { success: true }, { rateLimitRemaining: 0, rateLimitResetMs: budgetResetMsAfterEdit });
            }
            return result(true, 200, { success: true });
        },
        deleteRedditThing: (data: any) => {
            counters.deleteAttempts++;
            if (rateLimitedNow('delete') || hooks.failDelete?.(counters.deleteAttempts)) return tooMany();
            counters.deletes++;
            const item = find(data.id);
            if (item.deletedAt === null) item.deletedAt = counters.fetches;
            hooks.afterDelete?.(counters.deletes);
            return result(true, 200, {});
        },
    };

    /** Comments that were overwritten on "Reddit" but never deleted. */
    const overwrittenButNotDeleted = () => items.filter((it) => it.edits > 0 && it.deletedAt === null);

    return { api, items, counters, hooks, sleep, now, overwrittenButNotDeleted };
}

/** Yields to the event loop instead of really sleeping. */
export const instantSleep = () => new Promise<void>((resolve) => setImmediate(resolve));
