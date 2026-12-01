import { plural } from './plural';
/**
 * Filters that decide which items a run leaves alone. All pure functions, so
 * they're easy to test and shared by the real run and the preview.
 */

export interface RunFilters {
    /** Only change items older than this many days. */
    olderThanDays?: number;
    /** Only change items in these subreddits (lowercase, no "r/"). Empty means all. */
    onlySubreddits?: string[];
    /** Never change items in these subreddits (lowercase, no "r/"). */
    skipSubreddits?: string[];
    /** Keep items whose score is at least this. */
    keepScoreAtLeast?: number;
    /** Fullnames (t1_..., t3_...) of items to never change. */
    keepIds?: string[];
}

export type KeepReason = 'keep_list' | 'subreddit' | 'too_recent' | 'score' | 'already_anonymized';

export const KEEP_REASON_LABELS: { [reason in KeepReason]: string } = {
    keep_list: 'on your keep list',
    subreddit: 'subreddit filter',
    too_recent: 'too recent',
    score: 'score',
    already_anonymized: 'already anonymized',
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Returns why an item should be kept, or null if the run may change it. */
export function keepReason(data: any, filters: RunFilters, nowMs: number): KeepReason | null {
    if (filters.keepIds && filters.keepIds.indexOf(String(data.name).toLowerCase()) !== -1) {
        return 'keep_list';
    }
    const subreddit = String(data.subreddit ?? '').toLowerCase();
    if (filters.onlySubreddits && filters.onlySubreddits.length > 0 && filters.onlySubreddits.indexOf(subreddit) === -1) {
        return 'subreddit';
    }
    if (filters.skipSubreddits && filters.skipSubreddits.indexOf(subreddit) !== -1) {
        return 'subreddit';
    }
    if (filters.olderThanDays && filters.olderThanDays > 0) {
        const createdMs = Number(data.created_utc) * 1000;
        // Unknown dates are kept: we can't prove the item is old enough.
        if (!(createdMs <= nowMs - filters.olderThanDays * DAY_MS)) {
            return 'too_recent';
        }
    }
    if (filters.keepScoreAtLeast !== undefined && Number(data.score) >= filters.keepScoreAtLeast) {
        return 'score';
    }
    return null;
}

/** "pics, r/funny /r/AskReddit" -> ["pics", "funny", "askreddit"] */
export function parseSubreddits(text: string): string[] {
    const names: string[] = [];
    text.split(/[\s,]+/).forEach((token) => {
        const name = token.replace(/^\/?r\//i, '').replace(/\/$/, '').toLowerCase();
        if (name && names.indexOf(name) === -1) {
            names.push(name);
        }
    });
    return names;
}

/**
 * Turns pasted links or IDs (one per line or space separated) into fullnames.
 * Accepts t1_/t3_ fullnames, comment and post permalinks, and redd.it links.
 */
export function parseKeepList(text: string): { ids: string[]; invalid: string[] } {
    const ids: string[] = [];
    const invalid: string[] = [];
    const add = (id: string) => {
        if (ids.indexOf(id) === -1) ids.push(id);
    };
    text.split(/\s+/).filter((token) => token !== '').forEach((token) => {
        const fullname = token.match(/^(t[13]_[a-z0-9]+)$/i);
        if (fullname) {
            add(fullname[1].toLowerCase());
            return;
        }
        // /comments/<post>[/<slug>[/<comment>]]
        const permalink = token.match(/\/comments\/([a-z0-9]+)(?:\/[^/?#]*(?:\/([a-z0-9]+))?)?\/?(?:[?#].*)?$/i);
        if (permalink) {
            add(permalink[2] ? `t1_${permalink[2].toLowerCase()}` : `t3_${permalink[1].toLowerCase()}`);
            return;
        }
        const shortLink = token.match(/^(?:https?:\/\/)?redd\.it\/([a-z0-9]+)\/?$/i);
        if (shortLink) {
            add(`t3_${shortLink[1].toLowerCase()}`);
            return;
        }
        invalid.push(token);
    });
    return { ids, invalid };
}

/** Human-readable list of what the filters keep, for the confirmation dialog. */
export function describeFilters(filters: RunFilters): string[] {
    const lines: string[] = [];
    if (filters.olderThanDays) lines.push(`items from the last ${plural(filters.olderThanDays, 'day')}`);
    if (filters.onlySubreddits && filters.onlySubreddits.length > 0) {
        lines.push(`everything outside ${filters.onlySubreddits.map((s) => `r/${s}`).join(', ')}`);
    }
    if (filters.skipSubreddits && filters.skipSubreddits.length > 0) {
        lines.push(`everything in ${filters.skipSubreddits.map((s) => `r/${s}`).join(', ')}`);
    }
    if (filters.keepScoreAtLeast !== undefined) lines.push(`items with a score of ${filters.keepScoreAtLeast} or more`);
    if (filters.keepIds && filters.keepIds.length > 0) lines.push(`${plural(filters.keepIds.length, 'item')} on your keep list`);
    return lines;
}

/** The raw form values, as typed by the user (also what gets saved). */
export interface FilterForm {
    olderThanDays: string;
    onlySubreddits: string;
    skipSubreddits: string;
    keepScoreAtLeast: string;
    keepIds: string;
}

/** Validates the form. Returns filters, or an error message to show. */
export function filtersFromForm(form: FilterForm): { filters?: RunFilters; error?: string } {
    const filters: RunFilters = {};

    const days = form.olderThanDays.trim();
    if (days !== '') {
        const value = Number(days);
        if (!isFinite(value) || value < 0 || Math.floor(value) !== value) {
            return { error: '"Older than" must be a whole number of days.' };
        }
        if (value > 0) filters.olderThanDays = value;
    }

    const score = form.keepScoreAtLeast.trim();
    if (score !== '') {
        const value = Number(score);
        if (!isFinite(value) || Math.floor(value) !== value) {
            return { error: 'The score threshold must be a whole number.' };
        }
        filters.keepScoreAtLeast = value;
    }

    const only = parseSubreddits(form.onlySubreddits);
    if (only.length > 0) filters.onlySubreddits = only;
    const skip = parseSubreddits(form.skipSubreddits);
    if (skip.length > 0) filters.skipSubreddits = skip;

    const keep = parseKeepList(form.keepIds);
    if (keep.invalid.length > 0) {
        return { error: `These keep-list entries aren't Reddit links or IDs: ${keep.invalid.slice(0, 3).join(', ')}${keep.invalid.length > 3 ? '…' : ''}` };
    }
    if (keep.ids.length > 0) filters.keepIds = keep.ids;

    return { filters };
}
