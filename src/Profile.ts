import { networkRequests, ApiResult } from './NetworkRequests';
import * as utils from './utils.js';

export enum Mode {
    posts = 'posts',
    comments = 'comments',
    comments_edit = 'comments_edit',
}

const PAGE_SIZE = 100;
// Temporary failures (rate limits, 5xx, network errors) are retried with
// exponential backoff: 15s, 30s, 60s, 120s, i.e. about 4 minutes in total
// before the run stops.
const MAX_ATTEMPTS = 5;
const BASE_BACKOFF_MS = 15 * 1000;
const MAX_WAIT_MS = 10 * 60 * 1000;

interface Listing {
    children: any[];
    after: string | null;
}

/** Thrown to stop the run when Reddit keeps failing or refuses a request we can't skip. */
class RunStopped {
    constructor(readonly what: string, readonly status: number) {}
}

function isMode(value: string): value is Mode {
    return value === Mode.posts || value === Mode.comments || value === Mode.comments_edit;
}

function isTemporaryFailure(result: ApiResult): boolean {
    return !result.ok && (result.status === 0 || result.rateLimited || result.status >= 500);
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export default class Profile {
    userName: string = '..loading';
    private modhash: string = '';
    currentComment: { action: string; comment?: Comment } = {
        action: '..loading',
    };
    mode?: Mode;
    sortIndex: number = 0;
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

    // Fullnames of every item that has been finished (succeeded or failed
    // permanently), across all sorts. An item is never attempted twice, so a
    // comment that can't be edited or deleted can't cause an endless loop.
    private handled = new Set<string>();
    private completed = 0;
    private failures = 0;
    private deletedWithoutOverwrite = 0;

    public async run(mode: string) {
        if (!isMode(mode)) {
            this.setStatus(`Unknown mode "${mode}".`);
            return;
        }
        this.mode = mode;

        try {
            const me = await this.call('load your Reddit account', () => networkRequests.getUserDetails());
            if (!me.ok || !me.data?.data?.name) {
                this.userName = 'Not logged in';
                this.setStatus('Could not find your Reddit account. Log in to reddit.com, then start Redust again from the extension popup.');
                return;
            }
            this.userName = me.data.data.name;
            this.modhash = me.data.data.modhash;

            for (this.sortIndex = 0; this.sortIndex < this.sort.length; this.sortIndex++) {
                await this.processSort(this.sort[this.sortIndex]);
            }
        } catch (error) {
            if (error instanceof RunStopped) {
                const reason = error.status === 0 ? 'no response' : `HTTP ${error.status}`;
                this.setStatus(`Stopped: could not ${error.what} (${reason}). Wait a few minutes, then start again from the extension popup.`);
                return;
            }
            throw error;
        }

        this.setStatus(this.summary());
    }

    private summary(): string {
        const parts = [this.mode === Mode.comments_edit
            ? `All comments anonymized (${this.completed} edited).`
            : `All ${this.mode} deleted! (${this.completed} deleted)`];
        if (this.deletedWithoutOverwrite > 0) {
            parts.push(`${this.deletedWithoutOverwrite} comment(s) could not be overwritten first (archived or locked) and were deleted directly.`);
        }
        if (this.failures > 0) {
            parts.push(`${this.failures} item(s) could not be processed; see the browser console for details.`);
        }
        return parts.join(' ');
    }

    /**
     * Works through one sort order until every listed item has been handled.
     * After processing a page it fetches the same page again: in delete modes
     * the deleted items are gone and newer ones take their place, in edit mode
     * the page comes back fully handled and we move on to the next page.
     */
    private async processSort(sort: string) {
        let after: string | null = null;
        let deletedSinceTop = false;
        while (true) {
            if (after === null) {
                deletedSinceTop = false;
            }
            const listing = await this.fetchListing(sort, after);

            const pending = listing.children.filter((thing) =>
                thing?.data?.name && !this.handled.has(thing.data.name));
            if (pending.length === 0) {
                if (listing.after && listing.after !== after) {
                    after = listing.after;
                    continue;
                }
                // End of this sort. If we were paging and deleted things on
                // the way, the cursor may have pointed at a deleted item (Reddit
                // then returns an empty page early), so read from the top once
                // more. Each restart needs a new deletion, so this terminates.
                if (deletedSinceTop) {
                    after = null;
                    continue;
                }
                return;
            }

            for (const thing of pending) {
                if (await this.processThing(thing)) {
                    deletedSinceTop = true;
                }
                this.handled.add(thing.data.name);
                this.currentComment.action = 'Performing checks...';
                await utils.resolveAfter7Seconds();
            }
        }
    }

    private async fetchListing(sort: string, after: string | null): Promise<Listing> {
        const query = `${sort}&limit=${PAGE_SIZE}${after ? `&after=${after}` : ''}`;
        const kind = this.mode === Mode.posts ? 'posts' : 'comments';
        const what = `fetch your ${kind}`;
        this.setStatus(`Fetching ${kind} (${this.getHumanizedSort(sort).trim()})...`);
        await utils.resolveAfter7Seconds();
        const result = await this.call(what, () => this.mode === Mode.posts
            ? networkRequests.getPosts(this.userName, query)
            : networkRequests.getComments(this.userName, query));
        const listing = result.data?.data;
        if (!result.ok || !Array.isArray(listing?.children)) {
            throw new RunStopped(what, result.status);
        }
        return listing;
    }

    /** Processes one comment or post. Returns true if it was deleted. */
    private async processThing(thing: any): Promise<boolean> {
        if (this.mode === Mode.posts) {
            const post = new Post(thing);
            this.setStatus(`Deleting Post titled ${post.title}\nposted to the subreddit: ${post.subreddit}`);
            const deleted = await this.call('delete a post', () => post.delete(this.modhash));
            if (!deleted.ok) {
                this.recordFailure('delete post', post.thing_id, deleted);
                return false;
            }
            this.completed++;
            return true;
        }

        const comment = new Comment(thing);
        this.currentComment = { action: 'Editing Comment...', comment };
        const edit = await this.call('edit a comment', () => comment.editComment(this.modhash));
        // Temporary failures were already retried (or stopped the run), so a
        // failure here is one Reddit gave a definite answer for, such as an
        // archived or locked comment.
        const edited = edit.ok && edit.data?.success === true;

        if (this.mode === Mode.comments_edit) {
            if (edited) {
                this.completed++;
            } else {
                this.recordFailure('edit comment', comment.thing_id, edit);
            }
            return false;
        }

        this.currentComment.action = edited
            ? 'Deleting Comment...'
            : 'Could not overwrite this comment (it may be archived or locked). Deleting it anyway...';
        const deleted = await this.call('delete a comment', () => comment.deleteComment(this.modhash));
        if (!deleted.ok) {
            this.recordFailure('delete comment', comment.thing_id, deleted);
            return false;
        }
        if (!edited) {
            this.deletedWithoutOverwrite++;
            console.warn(`Redust: deleted ${comment.thing_id} without overwriting it first`, edit);
        }
        this.completed++;
        return true;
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
        await sleep(ms);
        this.currentComment.action = previous;
    }

    private setStatus(action: string) {
        this.currentComment = { action };
    }

    private recordFailure(what: string, thingId: string, result: ApiResult) {
        this.failures++;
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

    constructor(redditThing: any) {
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
        return networkRequests.editComment(payload, uh);
    }

    public deleteComment(uh: string): Promise<ApiResult> {
        const payload = {
            id: this.thing_id,
            executed: 'deleted',
            uh,
            renderstyle: 'html'
        };
        return networkRequests.deleteRedditThing(payload, uh);
    }
}

class Post {
    readonly thing_id: string;
    readonly subreddit: string;
    readonly title: string;

    constructor(redditThing: any) {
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
        return networkRequests.deleteRedditThing(payload, uh);
    }
}
