import { describe, expect, it } from 'vitest';
import { describeFilters, filtersFromForm, keepReason, parseKeepList, parseSubreddits } from '../src/filters';

const NOW = Date.UTC(2026, 0, 1);
const DAY_S = 24 * 60 * 60;
const item = (overrides: object = {}) => ({
    name: 't1_abc',
    subreddit: 'test',
    created_utc: NOW / 1000 - 100 * DAY_S,
    score: 5,
    ...overrides,
});

const emptyForm = { olderThanDays: '', keepScoreAtLeast: '', onlySubreddits: '', skipSubreddits: '', keepIds: '' };

describe('keepReason', () => {
    it('changes everything when there are no filters', () => {
        expect(keepReason(item(), {}, NOW)).toBeNull();
    });

    it('keeps items newer than the age limit, and items with unknown dates', () => {
        expect(keepReason(item(), { olderThanDays: 30 }, NOW)).toBeNull();
        expect(keepReason(item({ created_utc: NOW / 1000 - 10 * DAY_S }), { olderThanDays: 30 }, NOW)).toBe('too_recent');
        expect(keepReason(item({ created_utc: NOW / 1000 - 30 * DAY_S }), { olderThanDays: 30 }, NOW)).toBeNull();
        expect(keepReason(item({ created_utc: undefined }), { olderThanDays: 30 }, NOW)).toBe('too_recent');
    });

    it('applies subreddit filters case-insensitively', () => {
        expect(keepReason(item({ subreddit: 'Pics' }), { skipSubreddits: ['pics'] }, NOW)).toBe('subreddit');
        expect(keepReason(item({ subreddit: 'Pics' }), { onlySubreddits: ['pics'] }, NOW)).toBeNull();
        expect(keepReason(item({ subreddit: 'funny' }), { onlySubreddits: ['pics'] }, NOW)).toBe('subreddit');
    });

    it('keeps items at or above the score threshold', () => {
        expect(keepReason(item({ score: 100 }), { keepScoreAtLeast: 100 }, NOW)).toBe('score');
        expect(keepReason(item({ score: 99 }), { keepScoreAtLeast: 100 }, NOW)).toBeNull();
        expect(keepReason(item({ score: -3 }), { keepScoreAtLeast: -5 }, NOW)).toBe('score');
    });

    it('keeps items on the keep list', () => {
        expect(keepReason(item({ name: 't1_ABC' }), { keepIds: ['t1_abc'] }, NOW)).toBe('keep_list');
    });
});

describe('parseSubreddits', () => {
    it('accepts commas, spaces and r/ prefixes, and removes duplicates', () => {
        expect(parseSubreddits(' pics, r/Funny  /r/AskReddit/ pics ')).toEqual(['pics', 'funny', 'askreddit']);
        expect(parseSubreddits('')).toEqual([]);
    });
});

describe('parseKeepList', () => {
    it('understands fullnames, permalinks and short links', () => {
        const { ids, invalid } = parseKeepList([
            't1_Abc123',
            'https://www.reddit.com/r/pics/comments/post1/some_title/com1/',
            'https://old.reddit.com/r/pics/comments/post2/some_title/?context=3',
            'https://www.reddit.com/r/pics/comments/post3/',
            'https://www.reddit.com/r/pics/comments/post4/comment/com4/',
            'https://redd.it/post5',
        ].join('\n'));
        expect(ids).toEqual(['t1_abc123', 't1_com1', 't3_post2', 't3_post3', 't1_com4', 't3_post5']);
        expect(invalid).toEqual([]);
    });

    it('reports entries it cannot understand', () => {
        expect(parseKeepList('hello https://www.reddit.com/r/pics/s/AbCdEf').invalid)
            .toEqual(['hello', 'https://www.reddit.com/r/pics/s/AbCdEf']);
    });
});

describe('filtersFromForm', () => {
    it('returns no filters for an empty form', () => {
        expect(filtersFromForm(emptyForm)).toEqual({ filters: {} });
    });

    it('builds filters from the form', () => {
        const { filters } = filtersFromForm({
            olderThanDays: '30',
            keepScoreAtLeast: '100',
            onlySubreddits: '',
            skipSubreddits: 'r/AskHistorians',
            keepIds: 't3_xyz',
        });
        expect(filters).toEqual({ olderThanDays: 30, keepScoreAtLeast: 100, skipSubreddits: ['askhistorians'], keepIds: ['t3_xyz'] });
        expect(describeFilters(filters!)).toEqual([
            'items from the last 30 day(s)',
            'everything in r/askhistorians',
            'items with a score of 100 or more',
            '1 item(s) on your keep list',
        ]);
    });

    it('rejects invalid numbers and keep-list entries', () => {
        expect(filtersFromForm({ ...emptyForm, olderThanDays: '-1' }).error).toMatch(/whole number of days/);
        expect(filtersFromForm({ ...emptyForm, olderThanDays: '2.5' }).error).toMatch(/whole number of days/);
        expect(filtersFromForm({ ...emptyForm, keepScoreAtLeast: 'lots' }).error).toMatch(/score threshold/);
        expect(filtersFromForm({ ...emptyForm, keepIds: 'not-a-link' }).error).toMatch(/not-a-link/);
    });
});
