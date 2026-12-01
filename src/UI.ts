import Profile, { Mode } from "./Profile";
import { loadKnownOverwrites, saveBackupEntry } from "./backupStore";
import { RUN_PAGE_CSS } from "./runPageCss";
import { plural } from "./plural";
import { describeFilters, FilterForm, filtersFromForm, KEEP_REASON_LABELS, KeepReason, RunFilters } from "./filters";

const FILTER_FORM_KEY = 'redustFilterForm';
/** Whether to download a backup file when a real run ends. Off unless the user ticks it. */
const DOWNLOAD_ON_FINISH_KEY = 'redustDownloadOnFinish';
/** How many of the latest items the itemized record shows; all of them are in the backup. */
const LEDGER_ROWS = 60;
const FORM_FIELDS: (keyof FilterForm)[] = ['olderThanDays', 'keepScoreAtLeast', 'onlySubreddits', 'skipSubreddits', 'keepIds'];

function newProfile(knownOverwrites?: Map<string, string>): Profile {
    return new Profile({ saveBackup: saveBackupEntry, knownOverwrites });
}

/** Text written over comments in earlier runs, so they aren't overwritten again. */
async function knownOverwrites(): Promise<Map<string, string>> {
    try {
        return await loadKnownOverwrites();
    } catch (error) {
        console.warn('Redust: could not read earlier backups; relying on the marker line only', error);
        return new Map();
    }
}

function downloadJson(filename: string, data: unknown) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
}

function timestamp(): string {
    return new Date().toISOString().replace(/[:.]/g, '-');
}

function formatDuration(ms: number): string {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}


/** Short labels for the "kept" stamp in the itemized record. */
const KEEP_STAMP: { [reason in KeepReason]: string } = {
    keep_list: 'Kept: keep list',
    subreddit: 'Kept: subreddit',
    too_recent: 'Kept: too recent',
    score: 'Kept: score',
    already_anonymized: 'Kept: done before',
};

type Phase = 'idle' | 'setup' | 'preview' | 'run';

/** One row of the itemized record, from a backup entry or a preview item. */
interface LedgerItem {
    id: string;
    n: number;
    subreddit: string;
    text: string;
    created: number;
    stamp: string;
    tone: 'pending' | 'ink' | 'red' | 'amber' | 'fail' | 'blue';
}

function pad4(n: number): string {
    return `000${n}`.slice(-Math.max(4, `${n}`.length));
}

function monthYear(createdUtc: number): string {
    return createdUtc ? new Date(createdUtc * 1000).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '–';
}

/** "?sort=controversial&t=day" -> "controversial · day" */
function passName(sort: string): string {
    const params = new URLSearchParams(sort);
    const t = params.get('t');
    return `${params.get('sort') ?? sort}${t ? ` · ${t}` : ''}`;
}

function serialFor(startedAt: number): string {
    const d = new Date(startedAt);
    const two = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return `No. RD-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`;
}

function methodName(mode: string | undefined | null): string {
    return mode === Mode.comments_edit ? 'Overwrite comments'
        : mode === Mode.comments ? 'Overwrite, then delete comments'
        : mode === Mode.posts ? 'Delete posts' : '–';
}

export default class UI {
    readonly templateAbsoluteUrl = chrome.runtime.getURL("static_resources/template.html");
    readonly body: HTMLBodyElement = document.getElementsByTagName('body')[0];
    public profile: Profile = newProfile();
    /** The mode chosen in the popup, once this page is authorized. */
    private mode: string | null = null;
    private beforeUnloadAdded = false;
    /** True while a preview or run is being set up, to ignore double clicks. */
    private starting = false;

    private root: HTMLElement | null = null;
    private settingsForm: HTMLFormElement | null = null;
    private settingsFields: HTMLFieldSetElement | null = null;
    private settingsError: HTMLElement | null = null;
    private previewButton: HTMLButtonElement | null = null;
    private startButton: HTMLButtonElement | null = null;
    private previewPanel: HTMLElement | null = null;
    private previewTitle: HTMLElement | null = null;
    private previewKept: HTMLElement | null = null;
    private previewDownload: HTMLButtonElement | null = null;
    private downloadOnFinish: HTMLInputElement | null = null;

    private pauseButton: HTMLButtonElement | null = null;
    private stopButton: HTMLButtonElement | null = null;
    private backupButton: HTMLButtonElement | null = null;
    private statEls: { [name: string]: HTMLElement | null } = {};
    private els: { [name: string]: HTMLElement | null } = {};

    /** Ledger rows by item id, reused between renders so stamps only animate when they change. */
    private ledgerRows = new Map<string, HTMLTableRowElement>();
    private ledgerKey = '';
    private ledgerProfile: Profile | null = null;

    /**
     * @param mode the mode to run, or null if this page wasn't opened from the
     *             extension popup (in which case nothing is started).
     */
    public async injectUI(mode: string | null) {
        try {
            const response = await fetch(this.templateAbsoluteUrl);
            if (!response.ok) throw new Error(`Failed to load template: ${response.statusText}`);

            const html = await response.text();
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = html;
            const appElement = tempDiv.querySelector<HTMLElement>('#nrhApp');

            if (appElement) {
                this.injectStyles();
                this.body.innerHTML = '';
                this.body.appendChild(appElement);
                document.title = 'Redust';
                this.initializeUIBindings(appElement);
                if (mode) {
                    this.mode = mode;
                    this.showSettings();
                } else {
                    this.profile.currentComment = {
                        action: 'To start, open Redust from the extension popup. For your safety, links to this page from anywhere else are ignored. Backups from earlier runs are under "Saved backups" in the popup.'
                    };
                }
                this.updateUI();
                setInterval(() => this.updateUI(), 1000);
            } else {
                console.error("No element with ID 'nrhApp' found in the loaded template.");
            }
        } catch (error) {
            console.error(`Error while trying to inject UI -> ${error}`);
        }
    }

    private showSettings() {
        if (this.settingsForm) {
            this.settingsForm.hidden = false;
        }
        this.profile.currentComment = {
            action: 'Nothing has changed yet. Choose what to leave alone, then press Preview to see what would happen, or Start to begin.'
        };
        this.loadSavedForm().then((form) => {
            if (form) this.fillForm(form);
        });
        chrome.storage.local.get(DOWNLOAD_ON_FINISH_KEY, (items) => {
            if (this.downloadOnFinish) this.downloadOnFinish.checked = items?.[DOWNLOAD_ON_FINISH_KEY] === true;
        });
    }

    private formInput(name: keyof FilterForm): HTMLInputElement | HTMLTextAreaElement | null {
        return this.settingsForm?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`) ?? null;
    }

    private readForm(): FilterForm {
        const form = {} as FilterForm;
        FORM_FIELDS.forEach((name) => { form[name] = this.formInput(name)?.value ?? ''; });
        return form;
    }

    private fillForm(form: FilterForm) {
        FORM_FIELDS.forEach((name) => {
            const input = this.formInput(name);
            if (input && typeof form[name] === 'string') input.value = form[name];
        });
    }

    private loadSavedForm(): Promise<FilterForm | undefined> {
        return new Promise((resolve) => {
            chrome.storage.local.get(FILTER_FORM_KEY, (items) => {
                // Stored data is untyped; fillForm checks each field's type.
                const saved = items?.[FILTER_FORM_KEY];
                resolve(saved && typeof saved === 'object' ? saved as FilterForm : undefined);
            });
        });
    }

    /** Validates the form, shows any error, and remembers valid values for next time. */
    private validatedFilters(): RunFilters | undefined {
        const form = this.readForm();
        const { filters, error } = filtersFromForm(form);
        if (this.settingsError) {
            this.settingsError.hidden = !error;
            this.settingsError.textContent = error ?? '';
        }
        if (filters) {
            chrome.storage.local.set({ [FILTER_FORM_KEY]: form });
        }
        return filters;
    }

    private setSettingsEnabled(enabled: boolean) {
        if (this.settingsFields) this.settingsFields.disabled = !enabled;
        if (this.previewButton) this.previewButton.disabled = !enabled;
        if (this.startButton) this.startButton.disabled = !enabled;
        if (this.downloadOnFinish) this.downloadOnFinish.disabled = !enabled;
    }

    private async startPreview() {
        if (!this.mode || this.profile.isActive || this.starting) return;
        const filters = this.validatedFilters();
        if (!filters) return;

        this.starting = true;
        this.setSettingsEnabled(false);
        const known = await knownOverwrites();
        this.starting = false;
        this.profile = newProfile(known);
        if (this.previewPanel) this.previewPanel.hidden = true;
        this.setSettingsEnabled(false);
        this.profile.onDone = () => {
            this.setSettingsEnabled(true);
            this.renderPreview();
            this.updateUI();
        };
        this.runProfile(this.mode, filters, true);
        this.updateUI();
    }

    private confirmMessage(mode: string, filters: RunFilters): string {
        const what = mode === Mode.comments_edit ? 'overwrite your comments with random text'
            : mode === Mode.comments ? 'overwrite and then permanently delete your comments'
            : 'permanently delete your posts';
        const keeps = describeFilters(filters);
        const keepText = keeps.length > 0 ? `, keeping:\n• ${keeps.join('\n• ')}` : '. No filters are set, so this applies to everything.';
        return `Redust will ${what}${keepText}\n\nThe original of each item is backed up in your browser first, but this can't be undone on Reddit. Continue?`;
    }

    private async startRealRun() {
        if (!this.mode || this.profile.isActive || this.starting) return;
        const filters = this.validatedFilters();
        if (!filters) return;
        if (!window.confirm(this.confirmMessage(this.mode, filters))) return;

        const downloadAtEnd = this.downloadOnFinish?.checked === true;
        this.starting = true;
        this.setSettingsEnabled(false);
        const known = await knownOverwrites();
        this.starting = false;
        if (this.settingsForm) this.settingsForm.hidden = true;
        if (this.previewPanel) this.previewPanel.hidden = true;
        this.profile = newProfile(known);
        // Every entry is already saved in extension storage before its item is
        // changed; this download is an optional convenience copy.
        this.profile.onDone = () => {
            if (downloadAtEnd && this.profile.backup.length > 0) {
                this.downloadBackup();
            }
            this.updateUI();
        };
        if (!this.beforeUnloadAdded) {
            this.beforeUnloadAdded = true;
            // Browsers only show this prompt if the page has been clicked at
            // least once (Start counts), so it's a courtesy, not a safety net.
            window.addEventListener('beforeunload', (event) => {
                if (this.profile.isActive && !this.profile.dryRun) {
                    event.preventDefault();
                    event.returnValue = '';
                }
            });
        }
        this.runProfile(this.mode, filters, false);
        this.updateUI();
    }

    private runProfile(mode: string, filters: RunFilters, dryRun: boolean) {
        const profile = this.profile;
        profile.run(mode, filters, { dryRun }).catch((error) => {
            console.error('Redust stopped unexpectedly:', error);
            profile.currentComment = {
                action: 'Stopped: unexpected error. See the browser console for details.'
            };
        });
    }

    /** After a preview: what would change, what would be kept and why, and the full list. */
    private renderPreview() {
        const profile = this.profile;
        if (!this.previewPanel || profile.previewItems.length === 0) {
            return;
        }
        const changed = profile.previewItems.filter((item) => item.keep === null).length;
        if (this.previewTitle) {
            this.previewTitle.textContent = changed === 0
                ? 'Nothing would change with these settings'
                : `${plural(changed, 'item')} would change`;
        }
        if (this.previewKept) {
            const reasons = (Object.keys(profile.stats.keptByReason) as KeepReason[])
                .filter((reason) => profile.stats.keptByReason[reason] > 0)
                .map((reason) => `${profile.stats.keptByReason[reason]} ${KEEP_REASON_LABELS[reason]}`);
            this.previewKept.textContent = reasons.length > 0 ? `Kept: ${reasons.join(', ')}.` : 'Nothing would be kept.';
            this.previewKept.hidden = false;
        }
        this.previewPanel.hidden = false;
    }

    private downloadPreview() {
        const profile = this.profile;
        downloadJson(`redust-preview-${profile.userName}-${profile.mode}-${timestamp()}.json`, {
            exportedAt: new Date().toISOString(),
            user: profile.userName,
            mode: profile.mode,
            filters: profile.filters,
            note: 'Preview only: nothing was changed. "keep" is null for items the run would change.',
            items: profile.previewItems,
        });
    }

    private downloadBackup() {
        const backup = this.profile.getBackup();
        downloadJson(`redust-backup-${this.profile.userName}-${this.profile.mode}-${backup.exportedAt.replace(/[:.]/g, '-')}.json`, backup);
    }

    private initializeUIBindings(appElement: HTMLElement) {
        this.root = appElement;
        const q = (selector: string) => appElement.querySelector<HTMLElement>(selector);
        for (const name of ['title', 'serial', 'status']) {
            this.els[name] = q(`.rd-${name}`);
        }
        this.els.username = q('.profile-username');
        this.els.method = q('.profile-action');
        this.els.filters = q('.field-filters');
        this.els.started = q('.field-started');
        this.els.pass = q('.field-pass');
        this.els.action = q('.current-action');
        this.els.itemTitle = q('.item-title');
        this.els.itemMeta = q('.item-meta');
        this.els.before = q('.comment-body');
        this.els.after = q('.comment-edited-text');
        this.els.beforeBox = q('.rd-box-before');
        this.els.afterBox = q('.rd-box-after');
        this.els.beforeLabel = q('.item-before-label');
        this.els.ledgerBody = q('.ledger-body');
        this.els.ledgerEmpty = q('.ledger-empty');
        this.els.ledgerTitle = q('.ledger-title');
        this.els.ledgerCount = q('.ledger-count');
        this.els.ledgerTextHead = q('.ledger-text-head');

        this.els.wait = q('.rd-wait');
        this.els.waitBar = q('.rd-track i');
        this.els.waitLabel = q('.wait-label');
        this.drawMascot(appElement.querySelector<HTMLCanvasElement>('.rd-mascot'));

        this.pauseButton = appElement.querySelector('.pause-button');
        this.stopButton = appElement.querySelector('.stop-button');
        this.backupButton = appElement.querySelector('.backup-button');
        for (const name of ['completed', 'completed-label', 'kept', 'failed', 'failed-box', 'direct', 'direct-box', 'elapsed', 'average', 'average-box']) {
            this.statEls[name] = appElement.querySelector(`.stat-${name}`);
        }

        this.pauseButton?.addEventListener('click', () => {
            if (this.profile.state === 'paused') {
                this.profile.resume();
            } else {
                this.profile.pause();
            }
            this.updateUI();
        });
        this.stopButton?.addEventListener('click', () => {
            this.profile.stop();
            this.updateUI();
        });
        this.backupButton?.addEventListener('click', () => this.downloadBackup());

        this.settingsForm = appElement.querySelector('.settings-panel');
        this.settingsFields = appElement.querySelector('.settings-fields');
        this.settingsError = appElement.querySelector('.settings-error');
        this.previewButton = appElement.querySelector('.preview-button');
        this.startButton = appElement.querySelector('.start-button');
        this.previewPanel = appElement.querySelector('.preview-panel');
        this.previewTitle = appElement.querySelector('.preview-title');
        this.previewKept = appElement.querySelector('.preview-kept');
        this.previewDownload = appElement.querySelector('.preview-download');
        this.downloadOnFinish = appElement.querySelector('.download-on-finish');
        this.downloadOnFinish?.addEventListener('change', () => {
            chrome.storage.local.set({ [DOWNLOAD_ON_FINISH_KEY]: this.downloadOnFinish?.checked === true });
        });
        this.previewButton?.addEventListener('click', () => this.startPreview());
        this.settingsForm?.addEventListener('submit', (event) => {
            event.preventDefault();
            this.startRealRun();
        });
        this.previewDownload?.addEventListener('click', () => this.downloadPreview());
    }

    private setText(name: string, text: string) {
        const el = this.els[name];
        if (el && el.textContent !== text) el.textContent = text;
    }

    private phase(): Phase {
        if (!this.mode) return 'idle';
        if (this.profile.state === 'idle') return 'setup';
        return this.profile.dryRun ? 'preview' : 'run';
    }

    private updateUI() {
        if (!this.root) return;
        const profile = this.profile;
        const phase = this.phase();
        this.root.dataset.phase = phase;
        const mode = profile.mode ?? this.mode;

        // Header: title, serial and the status stamp
        this.setText('title', profile.dryRun ? 'Preview record'
            : mode === Mode.comments_edit ? 'Certificate of overwrite' : 'Certificate of destruction');
        const started = profile.stats.startedAt;
        this.setText('serial', started !== undefined
            ? `${serialFor(started)}${profile.dryRun ? ' · nothing is changed in a preview' : ''}`
            : phase === 'setup' ? 'Nothing has changed yet' : '');
        const [statusText, tone] = this.statusStamp();
        const status = this.els.status;
        if (status && status.textContent !== statusText) {
            status.textContent = statusText;
            status.dataset.tone = tone;
            // The certificate is "issued" when the run ends: the stamp lands once.
            if (tone === 'done' || tone === 'red') {
                status.classList.remove('rd-land');
                void status.offsetWidth;
                status.classList.add('rd-land');
            }
        }

        // The numbered fields
        this.setText('username', profile.state === 'idle' ? (this.mode ? 'Checked when you start' : '–')
            : profile.userName.startsWith('..') ? 'Checking…'
            : /^[\w-]+$/.test(profile.userName) ? `u/${profile.userName}` : profile.userName);
        this.setText('method', methodName(mode));
        if (profile.state === 'idle') {
            this.setText('filters', this.mode ? 'Set below' : '–');
        } else {
            const keeps = describeFilters(profile.filters);
            this.setText('filters', keeps.length > 0
                ? keeps.map((line, i) => (i === 0 ? line.charAt(0).toUpperCase() + line.slice(1) : line)).join(' · ')
                : 'Nothing: applies to everything');
        }
        this.setText('started', started !== undefined
            ? new Date(started).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
            : 'Not started');
        this.setText('pass', profile.state === 'idle' ? '–'
            : profile.sortIndex >= profile.sort.length ? 'All passes done'
            : `${profile.sortIndex + 1} of ${profile.sort.length} · ${passName(profile.sort[profile.sortIndex])}`);

        // Current item
        let action = profile.currentComment.action || '';
        if (action.startsWith('..')) action = 'Starting…';
        if (profile.isStopping) {
            action = `${action} (Stopping after the current item...)`;
        } else if (profile.isPausedNow) {
            action = 'Paused. Press Resume to continue.';
        } else if (profile.state === 'paused') {
            action = `${action} (Pausing after the current step...)`;
        }
        this.setText('action', action);
        this.updateWait();
        this.updateCurrentItem();

        this.updateLedger();
        this.updateRunPanel();
    }

    /** The next-action bar: shown while Redust waits between actions or for Reddit's rate limit. */
    private updateWait() {
        const box = this.els.wait;
        if (!box) return;
        const progress = this.profile.isPausedNow ? undefined : this.profile.waitProgress();
        box.hidden = !progress;
        if (!progress) return;
        if (this.els.waitBar) this.els.waitBar.style.width = `${Math.round(progress.fraction * 100)}%`;
        this.setText('waitLabel', `Next action in ${Math.ceil(progress.remainingMs / 1000)}s`);
    }

    /**
     * Draws the mascot from bytes the content script fetches itself. Reddit's
     * Content-Security-Policy only allows images from redditstatic.com, so an
     * <img> pointing at the extension would be blocked; canvas drawing is not.
     */
    private async drawMascot(canvas: HTMLCanvasElement | null) {
        if (!canvas) return;
        try {
            const response = await fetch(chrome.runtime.getURL('static_resources/icons/mascot.png'));
            const bitmap = await createImageBitmap(await response.blob());
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            const scale = Math.min(canvas.width / bitmap.width, canvas.height / bitmap.height);
            const w = bitmap.width * scale;
            const h = bitmap.height * scale;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(bitmap, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
        } catch (error) {
            console.warn('Redust: could not draw the mascot', error);
        }
    }

    private statusStamp(): [string, string] {
        const profile = this.profile;
        if (!this.mode) return ['Not started', 'neutral'];
        if (profile.isStopping) return ['Stopping', 'amber'];
        switch (profile.state) {
            case 'idle': return ['Draft', 'neutral'];
            case 'running': return [profile.dryRun ? 'Previewing' : 'In progress', 'live'];
            case 'paused': return ['Paused', 'amber'];
            case 'finished': return [profile.dryRun ? 'Preview done' : 'Complete', 'done'];
            case 'stopped': return ['Stopped', 'red'];
        }
    }

    private updateCurrentItem() {
        const profile = this.profile;
        const show = (name: string, visible: boolean) => {
            const el = this.els[name];
            if (el) el.hidden = !visible;
        };
        if (profile.dryRun) {
            const item = profile.previewItems[profile.previewItems.length - 1];
            show('beforeBox', !!item);
            show('afterBox', false);
            if (!item) return;
            this.setText('itemTitle', `${profile.isActive ? 'Item' : 'Last item ·'} ${pad4(profile.previewItems.length)}`);
            this.setText('itemMeta', `r/${item.subreddit} · ${plural(item.score, 'point')}`);
            this.setText('beforeLabel', 'Last item read');
            this.setText('before', item.text || '(no text)');
            return;
        }
        const entry = profile.backup[profile.backup.length - 1];
        show('beforeBox', !!entry);
        if (!entry) {
            show('afterBox', false);
            this.setText('itemTitle', 'Current item');
            this.setText('itemMeta', '');
            return;
        }
        this.setText('itemTitle', `${profile.isActive ? 'Item' : 'Last item ·'} ${pad4(profile.backup.length)}`);
        this.setText('itemMeta', `r/${entry.subreddit} · ${plural(entry.score, 'point')}`);
        if (entry.kind === 'post') {
            this.setText('beforeLabel', 'Post title · copied to backup');
            this.setText('before', entry.title || '(no title)');
            show('afterBox', false);
            return;
        }
        this.setText('beforeLabel', entry.alreadyAnonymized ? 'Already overwritten in an earlier run' : 'Original · copied to backup');
        this.setText('before', entry.body || '(no text)');
        const comment = profile.currentComment.comment;
        const overwrite = entry.overwrittenWith ?? (comment && comment.thing_id === entry.id ? comment.editedText : undefined);
        show('afterBox', !!overwrite && !entry.alreadyAnonymized);
        if (overwrite) this.setText('after', overwrite);
    }

    private ledgerItems(): LedgerItem[] {
        const profile = this.profile;
        if (profile.dryRun) {
            const would = profile.mode === Mode.comments_edit ? 'Would overwrite' : 'Would delete';
            return profile.previewItems.map((item, i) => ({
                id: item.id,
                n: i + 1,
                subreddit: item.subreddit,
                text: item.text,
                created: item.created_utc,
                stamp: item.keep ? KEEP_STAMP[item.keep] : would,
                tone: item.keep ? 'blue' : 'pending',
            }));
        }
        return profile.backup.map((entry, i) => {
            const [stamp, tone]: [string, LedgerItem['tone']] =
                entry.outcome === 'pending' ? ['In progress', 'pending']
                : entry.outcome === 'edited' ? ['Overwritten', 'ink']
                : entry.outcome === 'deleted' ? ['Destroyed', 'red']
                : entry.outcome === 'deleted_without_overwrite' ? ['Deleted only', 'amber']
                : ['Failed', 'fail'];
            return {
                id: entry.id,
                n: i + 1,
                subreddit: entry.subreddit,
                text: entry.kind === 'post' ? (entry.title ?? '') : (entry.alreadyAnonymized ? '(already overwritten in an earlier run)' : (entry.body ?? '')),
                created: entry.created_utc,
                stamp,
                tone,
            };
        });
    }

    private updateLedger() {
        const body = this.els.ledgerBody;
        if (!body) return;
        const profile = this.profile;
        if (this.ledgerProfile !== profile) {
            // A new preview or run starts a fresh record.
            this.ledgerProfile = profile;
            this.ledgerRows.clear();
            this.ledgerKey = '';
            body.textContent = '';
        }
        const items = this.ledgerItems();
        const tail = items.slice(-3).map((item) => item.stamp).join('|');
        const key = `${items.length}|${tail}|${profile.state}`;
        if (key === this.ledgerKey) return;
        this.ledgerKey = key;

        this.setText('ledgerTitle', profile.dryRun ? 'Preview record' : 'Itemized record');
        this.setText('ledgerTextHead', profile.mode === Mode.posts ? 'Title' : 'Original text');
        const shown = items.slice(-LEDGER_ROWS).reverse();
        this.setText('ledgerCount', items.length > shown.length
            ? `Latest ${shown.length} of ${items.length} · all in the ${profile.dryRun ? 'preview list' : 'backup'}`
            : `Latest first · ${items.length} ${items.length === 1 ? 'entry' : 'entries'}`);
        if (this.els.ledgerEmpty) this.els.ledgerEmpty.hidden = items.length > 0;
        this.setText('ledgerEmpty', profile.isActive
            ? 'No items yet. Each one is listed here as soon as Redust reaches it.'
            : profile.dryRun ? 'No items were found.' : 'Nothing was changed in this run.');

        const rows = new Map<string, HTMLTableRowElement>();
        const ordered = shown.map((item) => {
            let row = this.ledgerRows.get(item.id);
            if (!row) {
                row = document.createElement('tr');
                for (const cls of ['rd-no', 'rd-sub', 'rd-txt', 'rd-when', 'rd-disp']) {
                    const td = document.createElement('td');
                    td.className = cls;
                    row.appendChild(td);
                }
                const stamp = document.createElement('span');
                stamp.className = 'rd-stamp';
                row.cells[4].appendChild(stamp);
                row.cells[0].textContent = pad4(item.n);
                row.cells[1].textContent = `r/${item.subreddit}`;
                row.cells[2].textContent = item.text || '(no text)';
                row.cells[2].title = item.text;
                row.cells[3].textContent = monthYear(item.created);
            }
            const stamp = row.cells[4].firstElementChild as HTMLElement;
            if (stamp.textContent !== item.stamp) {
                const changed = stamp.textContent !== '';
                stamp.textContent = item.stamp;
                stamp.dataset.tone = item.tone;
                // The stamp "lands" when an item gets its final disposition.
                if (changed && item.tone !== 'pending') {
                    stamp.classList.remove('rd-land');
                    void stamp.offsetWidth;
                    stamp.classList.add('rd-land');
                }
            }
            row.classList.toggle('rd-row-now', item.tone === 'pending' && !profile.dryRun);
            rows.set(item.id, row);
            return row;
        });
        this.ledgerRows = rows;
        body.replaceChildren(...ordered);
    }

    private updateRunPanel() {
        const profile = this.profile;
        const stats = profile.stats;

        if (this.pauseButton) {
            this.pauseButton.textContent = profile.state === 'paused' ? 'Resume' : 'Pause';
            this.pauseButton.disabled = !profile.isActive || profile.isStopping;
            this.pauseButton.hidden = !profile.isActive;
        }
        if (this.stopButton) {
            this.stopButton.disabled = !profile.isActive || profile.isStopping;
            this.stopButton.textContent = profile.isStopping ? 'Stopping...' : 'Stop';
            this.stopButton.hidden = !profile.isActive;
        }
        if (this.backupButton) {
            this.backupButton.hidden = profile.dryRun || (!profile.isActive && profile.backup.length === 0);
            this.backupButton.disabled = profile.backup.length === 0;
            this.backupButton.textContent = `Download backup (${profile.backup.length})`;
        }

        const set = (name: string, text: string) => {
            const el = this.statEls[name];
            if (el && el.textContent !== text) el.textContent = text;
        };
        set('completed', `${stats.completed}`);
        set('completed-label', profile.dryRun ? 'Would change'
            : profile.mode === Mode.comments_edit ? 'Overwritten'
            : profile.mode === Mode.comments ? 'Destroyed (overwritten, then deleted)' : 'Destroyed');
        set('kept', `${stats.kept}`);
        set('failed', `${stats.failed}`);
        set('direct', `${stats.deletedWithoutOverwrite}`);
        const directBox = this.statEls['direct-box'];
        if (directBox) directBox.hidden = profile.dryRun || profile.mode !== Mode.comments;
        const failedBox = this.statEls['failed-box'];
        if (failedBox) failedBox.hidden = profile.dryRun;
        const averageBox = this.statEls['average-box'];
        if (averageBox) averageBox.hidden = profile.dryRun;

        if (stats.startedAt !== undefined) {
            const elapsed = profile.activeElapsedMs();
            set('elapsed', formatDuration(elapsed));
            const processed = stats.completed + stats.failed;
            set('average', processed > 0 ? `${(elapsed / processed / 1000).toFixed(1)}s` : '–');
        }
    }

    private injectStyles() {
        const style = document.createElement("style");
        style.appendChild(document.createTextNode(RUN_PAGE_CSS));
        document.head.appendChild(style);
        this.loadFonts();
    }

    /**
     * Loads Archivo from bytes the content script fetches itself. Reddit's
     * Content-Security-Policy (default-src 'none') blocks @font-face URLs, but
     * a FontFace built from an ArrayBuffer makes no request. If this fails, the
     * page falls back to the system UI font.
     */
    private async loadFonts() {
        const latin = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
        const latinExt = 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF';
        const faces: [string, string, string, string][] = [
            ['Archivo', 'archivo-latin.woff2', '100 900', latin],
            ['Archivo', 'archivo-latin-ext.woff2', '100 900', latinExt],
            ['Archivo Narrow', 'archivo-narrow-latin.woff2', '400 700', latin],
            ['Archivo Narrow', 'archivo-narrow-latin-ext.woff2', '400 700', latinExt],
        ];
        await Promise.all(faces.map(async ([family, file, weight, unicodeRange]) => {
            try {
                const response = await fetch(chrome.runtime.getURL(`static_resources/fonts/${file}`));
                const face = new FontFace(family, await response.arrayBuffer(), { weight, unicodeRange, display: 'swap' });
                await face.load();
                // FontFaceSet.add is missing from this TypeScript DOM lib version.
                (document.fonts as unknown as { add(font: FontFace): void }).add(face);
            } catch (error) {
                console.warn(`Redust: could not load ${family} (${file})`, error);
            }
        }));
    }
}
