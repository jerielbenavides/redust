import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Profile, { BackupEntry, ProfileDeps } from '../src/Profile';
import type { BackupRunMeta } from '../src/backupStore';
import { createFakeReddit, instantSleep, FakeRedditOptions } from './fakeReddit';

function setup(options?: FakeRedditOptions, deps: ProfileDeps = {}) {
    const reddit = createFakeReddit(options);
    const saved = new Map<string, BackupEntry>();
    const metas: BackupRunMeta[] = [];
    const saveBackup = vi.fn(async (meta: BackupRunMeta, _index: number, entry: BackupEntry) => {
        metas.push(meta);
        saved.set(entry.id, { ...entry });
    });
    const profile = new Profile({ api: reddit.api, sleep: reddit.sleep, now: reddit.now, saveBackup, ...deps });
    return { reddit, profile, saved, metas, saveBackup };
}

async function until(condition: () => boolean, maxTicks = 100000) {
    for (let i = 0; i < maxTicks && !condition(); i++) {
        await instantSleep();
    }
    expect(condition()).toBe(true);
}

beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('overwrite & delete comments', () => {
    it('deletes every comment and only skips overwriting archived ones', async () => {
        const { reddit, profile } = setup();
        await profile.run('comments');

        const archived = reddit.items.filter((it) => it.archived);
        expect(reddit.items.every((it) => it.deletedAt !== null)).toBe(true);
        expect(reddit.items.filter((it) => !it.archived).every((it) => it.edits === 1)).toBe(true);
        // Rate limits (every 40th request) must never cause a delete without overwrite.
        expect(reddit.items.filter((it) => it.edits === 0)).toEqual(archived);
        expect(reddit.counters.editsAfterDelete).toBe(0);

        expect(profile.state).toBe('finished');
        expect(profile.sortIndex).toBe(profile.sort.length);
        expect(profile.stats).toMatchObject({ completed: 250, failed: 0, deletedWithoutOverwrite: archived.length });
        expect(profile.currentComment.action).toMatch(/^All comments deleted! \(250 deleted\)/);
    });
});

describe('backup', () => {
    it('saves each original durably before the item is first changed', async () => {
        const { reddit, profile, saved } = setup({ count: 30 });
        const missing: string[] = [];
        reddit.hooks.beforeEdit = (name) => {
            const index = Number(name.slice(3));
            if (saved.get(name)?.body !== `original comment ${index}`) missing.push(name);
        };
        await profile.run('comments');

        expect(reddit.counters.edits).toBe(30);
        expect(missing).toEqual([]);
    });

    it('records the final outcome of every item', async () => {
        const { profile, saved, metas } = setup({ count: 30 });
        await profile.run('comments');

        const backup = profile.getBackup();
        expect(backup.user).toBe('tester');
        expect(backup.items).toHaveLength(30);
        expect(backup.items[5]).toMatchObject({
            kind: 'comment',
            id: 't1_5',
            body: 'original comment 5',
            permalink: 'https://www.reddit.com/r/test/comments/x/5/',
            outcome: 'deleted',
        });
        expect(backup.items[0].outcome).toBe('deleted_without_overwrite');
        // The durable copy matches what's in memory.
        expect(saved.get('t1_5')?.outcome).toBe('deleted');
        expect(saved.get('t1_0')?.outcome).toBe('deleted_without_overwrite');
        expect(new Set(metas.map((m) => m.runId)).size).toBe(1);
        expect(metas[metas.length - 1]).toMatchObject({ user: 'tester', mode: 'comments', count: 30 });
    });

    it('stops before changing anything if the backup cannot be saved', async () => {
        const { reddit, profile } = setup({ count: 10 }, {
            saveBackup: () => Promise.reject(new Error('QUOTA_BYTES quota exceeded')),
        });
        await profile.run('comments');

        expect(reddit.counters.edits + reddit.counters.deleteAttempts).toBe(0);
        expect(profile.state).toBe('stopped');
        expect(profile.currentComment.action).toMatch(/could not save the backup/);
    });

    it('marks a comment as edited when its delete never succeeds', async () => {
        const { reddit, profile, saved } = setup({ count: 3, archivedEvery: 0, rateLimitEvery: 0 });
        reddit.hooks.failDelete = () => true;
        await profile.run('comments');

        expect(profile.state).toBe('stopped');
        expect(saved.get('t1_0')).toMatchObject({ outcome: 'edited', body: 'original comment 0' });
    });
});

describe('edit comments', () => {
    it('edits each comment exactly once across all sorts', async () => {
        const { reddit, profile, saved } = setup();
        await profile.run('comments_edit');

        expect(reddit.items.every((it) => it.deletedAt === null)).toBe(true);
        expect(reddit.items.filter((it) => !it.archived).every((it) => it.edits === 1)).toBe(true);
        const archivedCount = reddit.items.filter((it) => it.archived).length;
        expect(profile.stats).toMatchObject({ completed: 250 - archivedCount, failed: archivedCount });
        expect(profile.state).toBe('finished');
        expect(saved.get('t1_1')?.outcome).toBe('edited');
        expect(saved.get('t1_0')?.outcome).toBe('failed');
    });
});

describe('delete posts', () => {
    it('deletes every post and backs up titles', async () => {
        const { reddit, profile } = setup({ count: 120 });
        await profile.run('posts');

        expect(reddit.items.every((it) => it.deletedAt !== null)).toBe(true);
        expect(profile.stats.completed).toBe(120);
        expect(profile.backup[3]).toMatchObject({ kind: 'post', title: 'post 3', outcome: 'deleted' });
    });
});

describe('rate limits', () => {
    it('waits for the budget to reset instead of hitting 429s', async () => {
        const { reddit, profile } = setup({ count: 10, archivedEvery: 0, rateLimitEvery: 0, budgetResetMsAfterEdit: 60000 });
        const limited = vi.fn();
        reddit.hooks.onRateLimited = limited;
        await profile.run('comments');

        expect(limited).not.toHaveBeenCalled();
        expect(reddit.items.every((it) => it.deletedAt !== null)).toBe(true);
    });
});

describe('stopping conditions', () => {
    it('stops without touching anything when Reddit keeps rate limiting', async () => {
        const { reddit, profile } = setup({ outage: true });
        await profile.run('comments');

        expect(reddit.counters.edits + reddit.counters.deletes).toBe(0);
        expect(profile.state).toBe('stopped');
        expect(profile.currentComment.action).toMatch(/could not .* \(HTTP 429\)/);
    });

    it('asks the user to log in when there is no Reddit session', async () => {
        const { reddit, profile } = setup({ loggedIn: false });
        await profile.run('comments');

        expect(reddit.counters.fetches).toBe(0);
        expect(profile.state).toBe('stopped');
        expect(profile.currentComment.action).toMatch(/Log in to reddit.com/);
    });

    it('rejects an unknown mode', async () => {
        const { reddit, profile } = setup();
        await profile.run('everything');

        expect(reddit.counters.requests).toBe(0);
        expect(profile.state).toBe('stopped');
    });

    it('ignores a second call to run()', async () => {
        const { reddit, profile } = setup({ count: 5 });
        const first = profile.run('comments');
        await profile.run('posts');
        await first;
        expect(profile.mode).toBe('comments');
        expect(reddit.counters.deletes).toBe(5);
    });

    it.each([
        ['finished', {}, 'comments'],
        ['outage', { outage: true }, 'comments'],
        ['logged out', { loggedIn: false }, 'comments'],
        ['unknown mode', {}, 'nope'],
    ] as const)('calls onDone exactly once when %s', async (_label, options, mode) => {
        const { profile } = setup({ count: 5, ...options });
        const onDone = vi.fn();
        profile.onDone = onDone;
        await profile.run(mode);
        expect(onDone).toHaveBeenCalledTimes(1);
    });

    it('survives an onDone handler that throws', async () => {
        const { profile } = setup({ count: 3 });
        const onDone = vi.fn(() => { throw new Error('download blocked'); });
        profile.onDone = onDone;
        await profile.run('comments');
        expect(onDone).toHaveBeenCalledTimes(1);
        expect(profile.state).toBe('finished');
    });
});

describe('pause and stop', () => {
    it('stops after the current item when Stop is pressed', async () => {
        const { reddit, profile } = setup({ rateLimitEvery: 0 });
        const onDone = vi.fn();
        profile.onDone = onDone;
        reddit.hooks.afterDelete = (deletes) => {
            if (deletes === 5) profile.stop();
        };
        await profile.run('comments');

        expect(profile.state).toBe('stopped');
        expect(reddit.counters.deletes).toBe(5);
        expect(onDone).toHaveBeenCalledTimes(1);
        expect(profile.currentComment.action).toMatch(/^Stopped\. 5 item\(s\) deleted/);
    });

    it('still deletes a comment when Stop is pressed between its edit and delete', async () => {
        const { reddit, profile } = setup({ archivedEvery: 0, rateLimitEvery: 0 });
        reddit.hooks.afterEdit = (edits) => {
            if (edits === 4) profile.stop();
        };
        await profile.run('comments');

        expect(profile.state).toBe('stopped');
        expect(reddit.counters.deletes).toBe(4);
        expect(reddit.overwrittenButNotDeleted()).toEqual([]);
    });

    it('does not cut the rate-limit wait short when Stop is pressed after an edit', async () => {
        const { reddit, profile } = setup({ archivedEvery: 0, rateLimitEvery: 0, budgetResetMsAfterEdit: 60000 });
        reddit.hooks.afterEdit = (edits) => {
            if (edits === 2) profile.stop();
        };
        await profile.run('comments');

        expect(profile.state).toBe('stopped');
        expect(reddit.overwrittenButNotDeleted()).toEqual([]);
    });

    it('keeps retrying the delete when Stop is pressed during its backoff', async () => {
        const { reddit, profile } = setup({ archivedEvery: 0, rateLimitEvery: 0 });
        // The first delete attempt is rate limited; Stop is pressed while waiting to retry.
        reddit.hooks.failDelete = (attempt) => {
            if (attempt === 1) {
                profile.stop();
                return true;
            }
            return false;
        };
        await profile.run('comments');

        expect(profile.state).toBe('stopped');
        expect(reddit.counters.deletes).toBe(1);
        expect(reddit.overwrittenButNotDeleted()).toEqual([]);
    });

    it('stops at once when Stop is pressed while an edit is being retried', async () => {
        const { reddit, profile } = setup({ archivedEvery: 0, rateLimitEvery: 0 });
        let first = true;
        const edit = reddit.api.editComment;
        reddit.api.editComment = (data, uh) => {
            if (first) {
                first = false;
                profile.stop();
                return Promise.resolve({ ok: false, status: 429, rateLimited: true });
            }
            return edit(data, uh);
        };
        await profile.run('comments');

        expect(profile.state).toBe('stopped');
        expect(reddit.counters.edits + reddit.counters.deleteAttempts).toBe(0);
    });

    it('makes no requests while paused, excludes paused time, and carries on after Resume', async () => {
        const { reddit, profile } = setup({ count: 40, rateLimitEvery: 0 });
        reddit.hooks.afterDelete = (deletes) => {
            if (deletes === 10) profile.pause();
        };
        const run = profile.run('comments');

        await until(() => profile.isPausedNow);
        const requestsWhenPaused = reddit.counters.requests;
        for (let i = 0; i < 200; i++) await instantSleep();
        expect(reddit.counters.requests).toBe(requestsWhenPaused);
        expect(reddit.counters.deletes).toBe(10);

        // An hour passes on the clock while paused.
        await reddit.sleep(3600 * 1000);
        profile.resume();
        await run;

        expect(profile.state).toBe('finished');
        expect(reddit.items.every((it) => it.deletedAt !== null)).toBe(true);
        expect(profile.stats.pausedMs).toBe(3600 * 1000);
        const wallClock = profile.stats.finishedAt! - profile.stats.startedAt!;
        expect(profile.activeElapsedMs()).toBe(wallClock - 3600 * 1000);
    });

    it('can be stopped while paused', async () => {
        const { reddit, profile } = setup({ count: 40, rateLimitEvery: 0 });
        reddit.hooks.afterDelete = (deletes) => {
            if (deletes === 3) profile.pause();
        };
        const run = profile.run('comments');

        await until(() => profile.isPausedNow);
        profile.stop();
        await run;
        expect(profile.state).toBe('stopped');
        expect(reddit.counters.deletes).toBe(3);
    });

    it('ignores pause, resume and stop when no run is active', async () => {
        const { reddit, profile } = setup({ count: 3 });
        profile.pause();
        profile.stop();
        profile.resume();
        expect(profile.state).toBe('idle');

        await profile.run('comments');
        expect(profile.state).toBe('finished');
        expect(reddit.counters.deletes).toBe(3);
        profile.stop();
        expect(profile.state).toBe('finished');
    });
});

describe('filters', () => {
    it('leaves items newer than the age limit untouched and deletes the rest', async () => {
        const { reddit, profile, saved } = setup({ archivedEvery: 0 });
        await profile.run('comments', { olderThanDays: 100 });

        // Item i is i days old: 0..99 are newer than 100 days.
        const recent = reddit.items.slice(0, 100);
        const old = reddit.items.slice(100);
        expect(recent.every((it) => it.edits === 0 && it.deletedAt === null)).toBe(true);
        expect(old.every((it) => it.deletedAt !== null)).toBe(true);
        expect(profile.stats).toMatchObject({ completed: 150, kept: 100 });
        expect(profile.stats.keptByReason.too_recent).toBe(100);
        // Kept items are never backed up, because they're never changed.
        expect(saved.size).toBe(150);
        expect(saved.has('t1_0')).toBe(false);
        expect(profile.currentComment.action).toMatch(/100 item\(s\) kept by your filters/);
    });

    it('skips subreddits, high scores and the keep list', async () => {
        const { reddit, profile } = setup({ count: 60, archivedEvery: 0 });
        await profile.run('comments', { skipSubreddits: ['pics'], keepScoreAtLeast: 50, keepIds: ['t1_7'] });

        const kept = reddit.items.filter((it) => it.deletedAt === null).map((it) => it.name);
        const expected = reddit.items
            .filter((it, i) => it.subreddit === 'Pics' || i >= 50 || i === 7)
            .map((it) => it.name);
        expect(kept).toEqual(expected);
        expect(reddit.items.filter((it) => it.edits > 0 && it.deletedAt === null)).toEqual([]);
    });

    it('edits only matching comments in edit mode', async () => {
        const { reddit, profile } = setup({ archivedEvery: 0 });
        await profile.run('comments_edit', { onlySubreddits: ['pics'] });

        expect(reddit.items.filter((it) => it.edits > 0).every((it) => it.subreddit === 'Pics')).toBe(true);
        expect(reddit.items.filter((it) => it.subreddit === 'Pics').every((it) => it.edits === 1)).toBe(true);
        expect(profile.stats.completed).toBe(25);
    });
});

describe('preview (dry run)', () => {
    it('reads everything, changes nothing, and reports what would happen', async () => {
        const { reddit, profile, saveBackup } = setup({ archivedEvery: 0 });
        await profile.run('comments', { olderThanDays: 100 }, { dryRun: true });

        expect(reddit.counters.edits + reddit.counters.deleteAttempts).toBe(0);
        expect(saveBackup).not.toHaveBeenCalled();
        expect(profile.state).toBe('finished');
        expect(profile.previewItems).toHaveLength(250);
        expect(profile.previewItems.filter((it) => it.keep === null)).toHaveLength(150);
        expect(profile.previewItems[0]).toMatchObject({ id: 't1_0', text: 'original comment 0', keep: 'too_recent' });
        expect(profile.stats).toMatchObject({ completed: 150, kept: 100 });
        expect(profile.currentComment.action).toMatch(/^Preview complete\. 150 item\(s\) would be overwritten and deleted, 100 kept.*Nothing was changed/);
    });

    it('pages forward instead of re-reading pages', async () => {
        const { reddit, profile } = setup({ rateLimitEvery: 0 });
        await profile.run('comments', {}, { dryRun: true });
        // 250 items = 3 pages of 100, for each of the 16 sorts.
        expect(reddit.counters.fetches).toBe(16 * 3);
    });

    it('can be stopped and reports what it saw so far', async () => {
        const { reddit, profile } = setup({ rateLimitEvery: 0 });
        let fetches = 0;
        const getComments = reddit.api.getComments;
        reddit.api.getComments = (user, query) => {
            if (++fetches === 2) profile.stop();
            return getComments(user, query);
        };
        await profile.run('comments', {}, { dryRun: true });

        expect(profile.state).toBe('stopped');
        expect(profile.previewItems).toHaveLength(200);
        expect(profile.currentComment.action).toMatch(/^Preview stopped early\. 200 item\(s\)/);
    });
});
