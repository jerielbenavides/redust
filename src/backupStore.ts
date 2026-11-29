/**
 * Durable backups in extension storage.
 *
 * Each item's original content is written here before Redust edits or deletes
 * it, so a crash, a closed tab or a failed download can't lose it. Backups stay
 * until the user deletes them from the "Saved backups" page.
 *
 * Layout: one key per item plus one metadata key per run, so saving an item
 * costs one small write instead of rewriting the whole backup.
 *   backup:<runId>:meta        -> BackupRunMeta
 *   backup:<runId>:item:<n>    -> BackupEntry
 */
import type { BackupEntry } from './Profile';

export interface BackupRunMeta {
    runId: string;
    user: string;
    mode: string;
    startedAt: number;
    count: number;
}

const PREFIX = 'backup:';
const metaKey = (runId: string) => `${PREFIX}${runId}:meta`;
const itemKey = (runId: string, index: number) => `${PREFIX}${runId}:item:${index}`;

/** The JSON file users download, from either the run page or the backups page. */
export function buildBackupFile(meta: { user: string; mode?: string }, items: BackupEntry[], exportedAt: number) {
    return {
        exportedAt: new Date(exportedAt).toISOString(),
        user: meta.user,
        mode: meta.mode,
        note: 'Original content of every item Redust processed, saved before it was edited or deleted.',
        items,
    };
}

function storageCall<T>(run: (done: (value: T) => void) => void): Promise<T> {
    return new Promise((resolve, reject) => {
        run((value) => {
            const error = chrome.runtime.lastError;
            if (error) {
                reject(new Error(error.message));
            } else {
                resolve(value);
            }
        });
    });
}

export function saveBackupEntry(meta: BackupRunMeta, index: number, entry: BackupEntry): Promise<void> {
    return storageCall<void>((done) => chrome.storage.local.set({
        [metaKey(meta.runId)]: meta,
        [itemKey(meta.runId, index)]: entry,
    }, () => done(undefined)));
}

export async function listBackupRuns(): Promise<BackupRunMeta[]> {
    const all = await storageCall<{ [key: string]: any }>((done) => chrome.storage.local.get(null, done));
    return Object.keys(all)
        .filter((key) => key.indexOf(PREFIX) === 0 && key.slice(-5) === ':meta')
        .map((key) => all[key] as BackupRunMeta)
        .sort((a, b) => b.startedAt - a.startedAt);
}

export async function loadBackupItems(meta: BackupRunMeta): Promise<BackupEntry[]> {
    const keys: string[] = [];
    for (let i = 0; i < meta.count; i++) {
        keys.push(itemKey(meta.runId, i));
    }
    const items = await storageCall<{ [key: string]: any }>((done) => chrome.storage.local.get(keys, done));
    return keys.map((key) => items[key]).filter((item) => item !== undefined);
}

/**
 * Text this browser wrote over each comment in earlier runs, by fullname, so
 * a later run can recognise its own overwrites even without a marker line.
 */
export async function loadKnownOverwrites(): Promise<Map<string, string>> {
    const all = await storageCall<{ [key: string]: any }>((done) => chrome.storage.local.get(null, done));
    const known = new Map<string, string>();
    Object.keys(all).forEach((key) => {
        const entry = all[key] as BackupEntry;
        if (key.indexOf(PREFIX) === 0 && key.indexOf(':item:') !== -1 && entry?.kind === 'comment' && typeof entry.overwrittenWith === 'string') {
            known.set(entry.id, entry.overwrittenWith);
        }
    });
    return known;
}

export async function deleteBackupRun(runId: string): Promise<void> {
    const all = await storageCall<{ [key: string]: any }>((done) => chrome.storage.local.get(null, done));
    const keys = Object.keys(all).filter((key) => key.indexOf(`${PREFIX}${runId}:`) === 0);
    await storageCall<void>((done) => chrome.storage.local.remove(keys, () => done(undefined)));
}
