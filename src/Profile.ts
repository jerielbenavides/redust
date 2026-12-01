import { networkRequests, ApiResult } from './NetworkRequests';
import { buildBackupFile, BackupRunMeta } from './backupStore';
import { keepReason, KeepReason, RunFilters } from './filters';
import { isAlreadyAnonymized } from './marker';
import * as utils from './utils.js';
import { plural } from './plural';

export enum Mode {
    posts = 'posts',
    comments = 'comments',
    comments_edit = 'comments_edit',
}

export type RunState = 'idle' | 'running' | 'paused' | 'finished' | 'stopped';

/** The original content of an item, saved before Redust changes it. */
export interface BackupEntry {
    kind: 'comment' | 'post';
    id: string;
    subreddit: string;
    permalink: string;
    created_utc: number;
    score: number;
    body?: string;
    title?: string;
    selftext?: string;
    url?: string;
    /** The text Redust wrote over this comment, once the edit succeeded. */
    overwrittenWith?: string;
    /** The comment already held Redust's text, so `body` is not the original. */
    alreadyAnonymized?: boolean;
    outcome: 'pending' | 'edited' | 'deleted' | 'deleted_without_overwrite' | 'failed';
}

export interface RunStats {
    completed: number;
    failed: number;
    deletedWithoutOverwrite: number;
    startedAt?: number;
    finishedAt?: number;
    /** Time spent paused, excluded from the elapsed time. */
    pausedMs: number;
    /** Items left alone because of the filters. */
    kept: number;
    keptByReason: { [reason in KeepReason]: number };
}

/** One item seen by a preview (dry run). */
export interface PreviewItem {
    kind: 'comment' | 'post';
    id: string;
    subreddit: string;
    permalink: string;
    created_utc: number;
    score: number;
    text: string;
    /** Why the real run would keep it, or null if it would be changed. */
    keep: KeepReason | null;
}

/** Injectable dependencies, so tests can use a fake Reddit and instant sleeps. */
export interface ProfileDeps {
    api?: typeof networkRequests;
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
    /**
     * Durably stores one backup entry. Called before an item is first changed
     * (the run stops if it fails) and again whenever its outcome changes.
     */
    saveBackup?: (meta: BackupRunMeta, index: number, entry: BackupEntry) => Promise<void>;
    /** Text written over comments in earlier runs, by fullname (from saved backups). */
    knownOverwrites?: Map<string, string>;
}

const PAGE_SIZE = 100;
// Delay after each item and before each listing fetch. Non-OAuth clients get
// roughly 10 requests per minute.
const ACTION_DELAY_MS = 7 * 1000;
// Temporary failures (rate limits, 5xx, network errors) are retried with
// exponential backoff: 15s, 30s, 60s, 120s, i.e. about 4 minutes in total
// before the run stops.
const MAX_ATTEMPTS = 5;
const BASE_BACKOFF_MS = 15 * 1000;
const MAX_WAIT_MS = 10 * 60 * 1000;
// Reddit listings stop at about 1000 items. A sort that lists fewer than this
// wasn't cut off, so it contains every item and the other sorts can be skipped.
// Kept a little under 1000 to stay safe.
const COMPLETE_LISTING_BELOW = 950;

interface Listing {
    children: any[];
    after: string | null;
}

/** Thrown to stop the run when Reddit keeps failing or refuses a request we can't skip. */
class RunStopped {
    constructor(readonly what: string, readonly status: number) {}
}

/** Thrown when a backup entry can't be saved, so nothing is changed without one. */
class BackupFailed {
    constructor(readonly error: unknown) {}
}

/** Thrown at the next safe point after the user presses Stop. */
class UserStopped {}

function isMode(value: string): value is Mode {
    return value === Mode.posts || value === Mode.comments || value === Mode.comments_edit;
}

function isTemporaryFailure(result: ApiResult): boolean {
    return !result.ok && (result.status === 0 || result.rateLimited || result.status >= 500);
}

function defaultSleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export default class Profile {
    userName: string = '..loading';
    private modhash: string = '';
    currentComment: { action: string; comment?: Comment } = {
        action: '..loading',
    };
    mode?: Mode;
    state: RunState = 'idle';
    readonly stats: RunStats = {
        completed: 0,
        failed: 0,
        deletedWithoutOverwrite: 0,
        pausedMs: 0,
        kept: 0,
        keptByReason: { keep_list: 0, subreddit: 0, too_recent: 0, score: 0, already_anonymized: 0 },
    };
    readonly backup: BackupEntry[] = [];
    /** Every item a preview saw, in the order seen. Empty for real runs. */
    readonly previewItems: PreviewItem[] = [];
    /** True for a preview: listings are read, nothing is changed. */
    dryRun = false;
    filters: RunFilters = {};
    /** Called once when the run ends, whether it finished or stopped. */
    onDone?: () => void;
    sortIndex: number = 0;
    private waitStartedAt?: number;
    private waitMs = 0;
    sort = [
        '?sort=new',
        '?sort=hot',
        '?sort=controversial',
        '?sort=controversial&t=hour',
        '?sort=controversial&t=day',
        '?sort=controversial&t=week',
        '?sort=controversial&t=month',
        '?sort=controversial&t=year',
        '?sort=controversial&t=all',
        '?sort=top',
        '?sort=top&t=hour',
        '?sort=top&t=day',
        '?sort=top&t=week',
        '?sort=top&t=month',
        '?sort=top&t=year',
        '?sort=top&t=all',
    ];

    private readonly api: typeof networkRequests;
    private readonly sleepFn: (ms: number) => Promise<void>;
    private readonly now: () => number;
    private readonly saveBackupFn: (meta: BackupRunMeta, index: number, entry: BackupEntry) => Promise<void>;
    private readonly knownOverwrites: Map<string, string>;
    private runId = '';

    // Fullnames of every item that has been finished (succeeded or failed
    // permanently), across all sorts. An item is never attempted twice, so a
    // comment that can't be edited or deleted can't cause an endless loop.
    private handled = new Set<string>();

    private stopRequested = false;
    // True between a successful overwrite and the matching delete. Stop is not
    // allowed to cut that window short, or the comment would be left
    // overwritten but not deleted.
    private mustFinishItem = false;
    private pausedAtCheckpoint = false;
    private pauseStartedAt?: number;
    private doneFired = false;
    private cancelWait?: () => void;
    private resumeWaiter?: () => void;

    constructor(deps: ProfileDeps = {}) {
        this.api = deps.api ?? networkRequests;
        this.sleepFn = deps.sleep ?? defaultSleep;
        this.now = deps.now ?? Date.now;
        this.saveBackupFn = deps.saveBackup ?? (() => Promise.resolve());
        this.knownOverwrites = deps.knownOverwrites ?? new Map();
    }

    /** True once a pause has taken effect (the current item has finished). */
    get isPausedNow(): boolean {
        return this.state === 'paused' && this.pausedAtCheckpoint;
    }

    get isActive(): boolean {
        return this.state === 'running' || this.state === 'paused';
    }

    /** True after Stop is pressed, until the run has actually stopped. */
    get isStopping(): boolean {
        return this.stopRequested && this.isActive;
    }

    /** Time the run has been working, not counting pauses. */
    public activeElapsedMs(): number {
        if (this.stats.startedAt === undefined) {
            return 0;
        }
        const end = this.stats.finishedAt ?? this.now();
        const pausedNow = this.pauseStartedAt !== undefined ? this.now() - this.pauseStartedAt : 0;
        return Math.max(0, end - this.stats.startedAt - this.stats.pausedMs - pausedNow);
    }

    /**
     * While Redust is waiting (between actions, or for Reddit's rate limit):
     * how long is left and how much of the wait has passed, for a progress bar.
     */
    public waitProgress(): { remainingMs: number; fraction: number } | undefined {
        if (this.waitStartedAt === undefined || this.waitMs <= 0 || !this.isActive) {
            return undefined;
        }
        const elapsed = this.now() - this.waitStartedAt;
        return {
            remainingMs: Math.max(0, this.waitMs - elapsed),
            fraction: Math.min(1, Math.max(0, elapsed / this.waitMs)),
        };
    }

    /** Pauses before the next item or listing fetch. */
    public pause() {
        if (this.state === 'running' && !this.stopRequested) {
            this.state = 'paused';
        }
    }

    public resume() {
        if (this.state === 'paused') {
            this.state = 'running';
            this.resumeWaiter?.();
        }
    }

    /**
     * Stops before the next item or listing fetch. The item in progress is
     * finished first: in particular, once a comment has been overwritten its
     * delete is always completed (including rate-limit waits) unless Reddit
     * keeps failing for the whole retry window.
     */
    public stop() {
        if (!this.isActive) {
            return;
        }
        this.stopRequested = true;
        if (!this.mustFinishItem) {
            this.cancelWait?.();
        }
        this.resumeWaiter?.();
    }

    /**
     * Runs once. With `dryRun`, only reads the listings and fills
     * `previewItems`: no edits, deletes or backups.
     */
    public async run(mode: string, filters: RunFilters = {}, options: { dryRun?: boolean } = {}) {
        if (this.state !== 'idle') {
            return;
        }
        this.filters = filters;
        this.dryRun = options.dryRun === true;
        if (!isMode(mode)) {
            this.finish('stopped', `Unknown mode "${mode}".`);
            return;
        }
        this.mode = mode;
        this.state = 'running';
        this.stats.startedAt = this.now();
        this.runId = `${this.stats.startedAt}-${Math.random().toString(36).slice(2, 8)}`;

        try {
            const me = await this.call('load your Reddit account', () => this.api.getUserDetails());
            if (!me.ok || !me.data?.data?.name) {
                this.userName = 'Not logged in';
                this.finish('stopped', 'Could not find your Reddit account. Log in to reddit.com, then start Redust again from the extension popup.');
                return;
            }
            this.userName = me.data.data.name;
            this.modhash = me.data.data.modhash;

            for (this.sortIndex = 0; this.sortIndex < this.sort.length; this.sortIndex++) {
                if (await this.processSort(this.sort[this.sortIndex])) {
                    // This sort listed everything, so the others have nothing new.
                    this.sortIndex = this.sort.length;
                    break;
                }
            }
        } catch (error) {
            if (error instanceof UserStopped) {
                if (this.dryRun) {
                    this.finish('stopped', `Preview stopped early. ${this.previewSummary()}`);
                    return;
                }
                const verb = this.mode === Mode.comments_edit ? 'edited' : 'deleted';
                this.finish('stopped', this.summary(`Stopped. ${plural(this.stats.completed, 'item')} ${verb} before stopping.`));
                return;
            }
            if (error instanceof RunStopped) {
                const reason = error.status === 0 ? 'no response' : `HTTP ${error.status}`;
                this.finish('stopped', `Stopped: could not ${error.what} (${reason}). Wait a few minutes, then start again from the extension popup.`);
                return;
            }
            if (error instanceof BackupFailed) {
                console.error('Redust: could not save backup entry', error.error);
                this.finish('stopped', 'Stopped: could not save the backup to extension storage, so nothing more was changed. Download the backup from this page, free up browser storage, then start again.');
                return;
            }
            this.finish('stopped', 'Stopped: unexpected error. See the browser console for details.');
            throw error;
        }

        if (this.dryRun) {
            this.finish('finished', `Preview complete. ${this.previewSummary()}`);
            return;
        }
        this.finish('finished', this.summary(this.mode === Mode.comments_edit
            ? `Done. ${plural(this.stats.completed, 'comment')} overwritten.`
            : this.mode === Mode.comments
                ? `Done. ${plural(this.stats.completed, 'comment')} overwritten and deleted.`
                : `Done. ${plural(this.stats.completed, 'post')} deleted.`));
    }

    /** Everything needed to recover the original content of processed items. */
    public getBackup() {
        return buildBackupFile({ user: this.userName, mode: this.mode }, this.backup, this.now());
    }

    private finish(state: RunState, message: string) {
        this.state = state;
        this.stats.finishedAt = this.now();
        this.setStatus(message);
        if (this.doneFired) {
            return;
        }
        this.doneFired = true;
        try {
            this.onDone?.();
        } catch (error) {
            console.error('Redust: onDone handler failed', error);
        }
    }

    private previewSummary(): string {
        const verb = this.mode === Mode.comments_edit ? 'edited'
            : this.mode === Mode.comments ? 'overwritten and deleted' : 'deleted';
        const skipped = this.stats.keptByReason.already_anonymized;
        const kept = this.stats.kept - skipped;
        return `${plural(this.stats.completed, 'item')} would be ${verb}, ${kept} kept by your filters`
            + (skipped > 0 ? `, ${skipped} already anonymized` : '')
            + '. Nothing was changed.';
    }

    private summary(headline: string): string {
        const parts = [headline];
        const skipped = this.stats.keptByReason.already_anonymized;
        if (this.stats.kept - skipped > 0) {
            parts.push(`${plural(this.stats.kept - skipped, 'item')} kept by your filters.`);
        }
        if (skipped > 0) {
            parts.push(`${plural(skipped, 'comment')} ${skipped === 1 ? 'was' : 'were'} already anonymized and left as ${skipped === 1 ? 'it is' : 'they are'}.`);
        }
        if (this.stats.deletedWithoutOverwrite > 0) {
            parts.push(`${plural(this.stats.deletedWithoutOverwrite, 'comment')} could not be overwritten first (archived or locked) and ${this.stats.deletedWithoutOverwrite === 1 ? 'was' : 'were'} deleted directly.`);
        }
        if (this.stats.failed > 0) {
            parts.push(`${plural(this.stats.failed, 'item')} could not be processed; see the browser console for details.`);
        }
        return parts.join(' ');
    }

    /**
     * Works through one sort order until every listed item has been handled.
     *
     * In delete modes, after deleting anything on a page it fetches the same
     * page again: the deleted items are gone and newer ones take their place.
     * Edit mode and previews don't remove anything, so they move straight on
     * to the next page. Items kept by the filters are marked handled without
     * any request or delay.
     */
    private async processSort(sort: string): Promise<boolean> {
        const removesItems = !this.dryRun && this.mode !== Mode.comments_edit;
        let after: string | null = null;
        let deletedSinceTop = false;
        // Items listed before the current cursor in this pass from the top.
        let listedBefore = 0;
        while (true) {
            if (after === null) {
                deletedSinceTop = false;
                listedBefore = 0;
            }
            const listing = await this.fetchListing(sort, after);

            const pending = listing.children.filter((thing) =>
                thing?.data?.name && !this.handled.has(thing.data.name));
            let processedAny = false;
            for (const thing of pending) {
                const anonymized = this.mode !== Mode.posts && isAlreadyAnonymized(thing.data, this.knownOverwrites);
                const reason = keepReason(thing.data, this.filters, this.now())
                    ?? (anonymized && this.mode === Mode.comments_edit ? 'already_anonymized' : null);
                if (this.dryRun) {
                    this.recordPreview(thing.data, reason);
                    this.handled.add(thing.data.name);
                    continue;
                }
                if (reason) {
                    this.recordKept(reason);
                    this.handled.add(thing.data.name);
                    continue;
                }
                await this.checkpoint();
                processedAny = true;
                if (await this.processThing(thing, anonymized)) {
                    deletedSinceTop = true;
                }
                this.handled.add(thing.data.name);
                this.currentComment.action = 'Waiting before the next action…';
                await this.wait(ACTION_DELAY_MS);
            }

            if (removesItems && processedAny) {
                continue;
            }
            if (listing.after && listing.after !== after) {
                listedBefore += listing.children.length;
                after = listing.after;
                continue;
            }
            // End of this sort. If we were paging and deleted things on the
            // way, the cursor may have pointed at a deleted item (Reddit then
            // returns an empty page early), so read from the top once more.
            // Each restart needs a new deletion, so this terminates.
            if (deletedSinceTop) {
                after = null;
                continue;
            }
            // Was this listing complete? An empty page after a cursor may mean
            // the cursor's item vanished, so don't trust it.
            const endedCleanly = after === null || listing.children.length > 0;
            return endedCleanly && listedBefore + listing.children.length < COMPLETE_LISTING_BELOW;
        }
    }

    private recordKept(reason: KeepReason) {
        this.stats.kept++;
        this.stats.keptByReason[reason]++;
    }

    private recordPreview(data: any, reason: KeepReason | null) {
        const kind = this.mode === Mode.posts ? 'post' : 'comment';
        this.previewItems.push({
            kind,
            id: data.name,
            subreddit: data.subreddit,
            permalink: data.permalink ? `https://www.reddit.com${data.permalink}` : '',
            created_utc: data.created_utc,
            score: data.score,
            text: kind === 'comment' ? String(data.body ?? '') : String(data.title ?? ''),
            keep: reason,
        });
        if (reason) {
            this.recordKept(reason);
        } else {
            this.stats.completed++;
        }
    }

    private async fetchListing(sort: string, after: string | null): Promise<Listing> {
        const query = `${sort}&limit=${PAGE_SIZE}${after ? `&after=${after}` : ''}`;
        const kind = this.mode === Mode.posts ? 'posts' : 'comments';
        const what = `fetch your ${kind}`;
        this.setStatus(`Reading your ${kind} (${this.getHumanizedSort(sort).trim()})…`);
        await this.wait(ACTION_DELAY_MS);
        await this.checkpoint();
        const result = await this.call(what, () => this.mode === Mode.posts
            ? this.api.getPosts(this.userName, query)
            : this.api.getComments(this.userName, query));
        const listing = result.data?.data;
        if (!result.ok || !Array.isArray(listing?.children)) {
            throw new RunStopped(what, result.status);
        }
        return listing;
    }

    /**
     * Processes one comment or post. Returns true if it was deleted.
     * `alreadyAnonymized` comments only get here in delete mode (edit mode
     * keeps them): they're deleted without being overwritten again.
     */
    private async processThing(thing: any, alreadyAnonymized: boolean): Promise<boolean> {
        if (this.mode === Mode.posts) {
            const post = new Post(thing, this.api);
            const entry = await this.addToBackup('post', thing.data);
            this.setStatus('Deleting this post…');
            const deleted = await this.call('delete a post', () => post.delete(this.modhash));
            if (!deleted.ok) {
                await this.setOutcome(entry, 'failed');
                this.recordFailure('delete post', post.thing_id, deleted);
                return false;
            }
            await this.setOutcome(entry, 'deleted');
            this.stats.completed++;
            return true;
        }

        const comment = new Comment(thing, this.api);
        const entry = await this.addToBackup('comment', thing.data, alreadyAnonymized);
        if (alreadyAnonymized) {
            this.currentComment = { action: 'Already overwritten in an earlier run. Deleting it…', comment };
            return this.deleteComment(comment, entry, true);
        }

        this.currentComment = { action: 'Overwriting this comment…', comment };
        const edit = await this.call('edit a comment', () => comment.editComment(this.modhash));
        // Temporary failures were already retried (or stopped the run), so a
        // failure here is one Reddit gave a definite answer for, such as an
        // archived or locked comment.
        const edited = edit.ok && edit.data?.success === true;
        if (edited) {
            // Remembered so later runs can recognise this text as Redust's own.
            entry.overwrittenWith = comment.editedText;
        }

        if (this.mode === Mode.comments_edit) {
            if (edited) {
                await this.setOutcome(entry, 'edited');
                this.stats.completed++;
            } else {
                await this.setOutcome(entry, 'failed');
                this.recordFailure('edit comment', comment.thing_id, edit);
            }
            return false;
        }

        if (edited) {
            // From here until the delete completes, Stop must not interrupt.
            this.mustFinishItem = true;
            await this.setOutcome(entry, 'edited');
            this.currentComment.action = 'Deleting this comment…';
        } else {
            this.currentComment.action = 'Could not overwrite this comment (it may be archived or locked). Deleting it anyway...';
        }
        return this.deleteComment(comment, entry, edited, edit);
    }

    /**
     * Deletes a comment and records the outcome. `overwritten` means its text
     * on Reddit is no longer the original (we just overwrote it, or it already
     * held Redust's text).
     */
    private async deleteComment(comment: Comment, entry: BackupEntry, overwritten: boolean, edit?: ApiResult): Promise<boolean> {
        try {
            const deleted = await this.call('delete a comment', () => comment.deleteComment(this.modhash));
            if (!deleted.ok) {
                // An overwritten comment keeps its "edited" outcome.
                if (entry.outcome !== 'edited') {
                    await this.setOutcome(entry, 'failed');
                }
                this.recordFailure('delete comment', comment.thing_id, deleted);
                return false;
            }
        } finally {
            this.mustFinishItem = false;
        }
        if (overwritten) {
            await this.setOutcome(entry, 'deleted');
        } else {
            await this.setOutcome(entry, 'deleted_without_overwrite');
            this.stats.deletedWithoutOverwrite++;
            console.warn(`Redust: deleted ${comment.thing_id} without overwriting it first`, edit);
        }
        this.stats.completed++;
        return true;
    }

    /** Records an item's original content, durably, before anything changes it. */
    private async addToBackup(kind: 'comment' | 'post', data: any, alreadyAnonymized = false): Promise<BackupEntry> {
        const entry: BackupEntry = {
            kind,
            id: data.name,
            subreddit: data.subreddit,
            permalink: data.permalink ? `https://www.reddit.com${data.permalink}` : '',
            created_utc: data.created_utc,
            score: data.score,
            outcome: 'pending',
        };
        if (kind === 'comment') {
            entry.body = data.body;
            if (alreadyAnonymized) {
                entry.alreadyAnonymized = true;
            }
        } else {
            entry.title = data.title;
            entry.selftext = data.selftext;
            entry.url = data.url;
        }
        this.backup.push(entry);
        try {
            await this.persist(entry);
        } catch (error) {
            throw new BackupFailed(error);
        }
        return entry;
    }

    /** Updates an entry's outcome. The original is already saved, so a failed save only logs. */
    private async setOutcome(entry: BackupEntry, outcome: BackupEntry['outcome']) {
        entry.outcome = outcome;
        try {
            await this.persist(entry);
        } catch (error) {
            console.warn('Redust: could not update backup entry outcome', error);
        }
    }

    private persist(entry: BackupEntry): Promise<void> {
        const meta: BackupRunMeta = {
            runId: this.runId,
            user: this.userName,
            mode: this.mode ?? '',
            startedAt: this.stats.startedAt ?? 0,
            count: this.backup.length,
        };
        return this.saveBackupFn(meta, this.backup.indexOf(entry), entry);
    }

    /**
     * Sends a request, retrying temporary failures with backoff (honouring
     * Reddit's Retry-After / x-ratelimit-reset when given). Returns the result
     * for success or a permanent failure; throws RunStopped if Reddit is still
     * failing after MAX_ATTEMPTS.
     */
    private async call(what: string, send: () => Promise<ApiResult>): Promise<ApiResult> {
        for (let attempt = 1; ; attempt++) {
            const result = await send();
            if (result.ok) {
                await this.respectRateLimit(result);
                return result;
            }
            if (!isTemporaryFailure(result)) {
                return result;
            }
            if (attempt >= MAX_ATTEMPTS) {
                throw new RunStopped(what, result.status);
            }
            const backoff = BASE_BACKOFF_MS * Math.pow(2, attempt - 1);
            const wait = Math.min(Math.max(result.retryAfterMs ?? backoff, backoff), MAX_WAIT_MS);
            const reason = result.rateLimited ? 'Reddit is rate limiting us' : 'Reddit did not respond properly';
            await this.waitWithStatus(`${reason}. Retrying in ${Math.ceil(wait / 1000)} seconds (attempt ${attempt + 1} of ${MAX_ATTEMPTS})...`, wait);
            if (this.stopRequested && !this.mustFinishItem) {
                throw new UserStopped();
            }
        }
    }

    /** If Reddit says the rate limit budget is used up, wait for it to reset. */
    private async respectRateLimit(result: ApiResult) {
        if (result.rateLimitRemaining !== undefined && result.rateLimitRemaining < 1 && result.rateLimitResetMs) {
            const wait = Math.min(result.rateLimitResetMs, MAX_WAIT_MS);
            await this.waitWithStatus(`Reached Reddit's rate limit. Waiting ${Math.ceil(wait / 1000)} seconds...`, wait);
        }
    }

    private async waitWithStatus(message: string, ms: number) {
        const previous = this.currentComment.action;
        this.currentComment.action = message;
        await this.wait(ms);
        this.currentComment.action = previous;
    }

    /**
     * Sleeps for `ms`, ending early if Stop is pressed (except while an
     * overwritten comment still has to be deleted). Uses a single timer rather
     * than polling, because browsers heavily throttle chains of short timers in
     * background tabs.
     */
    private wait(ms: number): Promise<void> {
        if (this.stopRequested && !this.mustFinishItem) {
            return Promise.resolve();
        }
        this.waitStartedAt = this.now();
        this.waitMs = ms;
        return new Promise((resolve) => {
            let done = false;
            const finish = () => {
                if (!done) {
                    done = true;
                    this.cancelWait = undefined;
                    this.waitStartedAt = undefined;
                    resolve();
                }
            };
            this.cancelWait = finish;
            this.sleepFn(ms).then(finish);
        });
    }

    /** A safe point between items: honours Stop, and waits here while paused. */
    private async checkpoint() {
        if (this.stopRequested) {
            throw new UserStopped();
        }
        if (this.state === 'paused') {
            this.pausedAtCheckpoint = true;
            this.pauseStartedAt = this.now();
            await new Promise<void>((resolve) => { this.resumeWaiter = resolve; });
            this.stats.pausedMs += this.now() - this.pauseStartedAt;
            this.pauseStartedAt = undefined;
            this.resumeWaiter = undefined;
            this.pausedAtCheckpoint = false;
            if (this.stopRequested) {
                throw new UserStopped();
            }
        }
    }

    private setStatus(action: string) {
        this.currentComment = { action };
    }

    private recordFailure(what: string, thingId: string, result: ApiResult) {
        this.stats.failed++;
        console.warn(`Redust: failed to ${what} ${thingId} (HTTP ${result.status})`, result.data);
    }

    public getHumanizedSort(sort: string) {
        const params = new URLSearchParams(sort);
        let humanizedSort = '';
        params.forEach((value: string, key: string) => {
            humanizedSort = `${humanizedSort} ${key}: ${value}`;
        });
        return humanizedSort;
    }
}

class Comment {
    readonly thing_id: string;
    readonly body: string;
    private subreddit: string;
    readonly editedText: string = utils.generateRandomPhrase();

    constructor(redditThing: any, private api: typeof networkRequests) {
        this.thing_id = redditThing.data.name;
        this.body = redditThing.data.body;
        this.subreddit = redditThing.data.subreddit;
    }

    public editComment(uh: string): Promise<ApiResult> {
        const payload = {
            thing_id: this.thing_id,
            text: this.editedText,
            id: `#form-${this.thing_id}`,
            r: this.subreddit,
            uh,
            renderstyle: 'html',
        };
        return this.api.editComment(payload, uh);
    }

    public deleteComment(uh: string): Promise<ApiResult> {
        const payload = {
            id: this.thing_id,
            executed: 'deleted',
            uh,
            renderstyle: 'html'
        };
        return this.api.deleteRedditThing(payload, uh);
    }
}

class Post {
    readonly thing_id: string;
    readonly subreddit: string;
    readonly title: string;

    constructor(redditThing: any, private api: typeof networkRequests) {
        this.thing_id = redditThing.data.name;
        this.subreddit = redditThing.data.subreddit;
        this.title = redditThing.data.title;
    }

    public delete(uh: string): Promise<ApiResult> {
        const payload = {
            id: this.thing_id,
            executed: 'deleted',
            uh,
            renderstyle: 'html',
        };
        return this.api.deleteRedditThing(payload, uh);
    }
}
