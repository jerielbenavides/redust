import Profile, { Mode } from "./Profile";
import { loadKnownOverwrites, saveBackupEntry } from "./backupStore";
import { describeFilters, FilterForm, filtersFromForm, KEEP_REASON_LABELS, KeepReason, RunFilters } from "./filters";

const FILTER_FORM_KEY = 'redustFilterForm';
const PREVIEW_SAMPLE_SIZE = 10;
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

export default class UI {
    readonly templateAbsoluteUrl = chrome.runtime.getURL("static_resources/template.html");
    readonly body: HTMLBodyElement = document.getElementsByTagName('body')[0];
    public profile: Profile = newProfile();
    /** The mode chosen in the popup, once this page is authorized. */
    private mode: string | null = null;
    private beforeUnloadAdded = false;
    /** True while a preview or run is being set up, to ignore double clicks. */
    private starting = false;

    private settingsForm: HTMLFormElement | null = null;
    private settingsFields: HTMLFieldSetElement | null = null;
    private settingsError: HTMLElement | null = null;
    private previewButton: HTMLButtonElement | null = null;
    private startButton: HTMLButtonElement | null = null;
    private previewPanel: HTMLElement | null = null;
    private previewTitle: HTMLElement | null = null;
    private previewKept: HTMLElement | null = null;
    private previewList: HTMLElement | null = null;
    private previewDownload: HTMLButtonElement | null = null;

    private usernameEl!: HTMLElement | null;
    private actionEl!: HTMLElement | null;
    private sortListEl!: HTMLElement | null;
    private currentActionEl!: HTMLElement | null;
    private commentBodyEl!: HTMLElement | null;
    private editedTextEl!: HTMLElement | null;

    private runPanelEl: HTMLElement | null = null;
    private pauseButton: HTMLButtonElement | null = null;
    private stopButton: HTMLButtonElement | null = null;
    private backupButton: HTMLButtonElement | null = null;
    private statEls: { [name: string]: HTMLElement | null } = {};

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
                this.body.innerHTML = '';
                this.body.appendChild(appElement);
                this.initializeUIBindings(appElement);
                this.injectStyles();
                if (mode) {
                    this.mode = mode;
                    this.showSettings();
                } else {
                    this.profile.currentComment = {
                        action: 'To start, open Redust from the extension popup. For your safety, links to this page from anywhere else are ignored. Backups from earlier runs are under "Saved backups" in the popup.'
                    };
                }
                this.updateUI();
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
            action: 'Choose what to keep, then press Preview to see what would happen, or Start to begin. Nothing changes until you press Start.'
        };
        this.loadSavedForm().then((form) => {
            if (form) this.fillForm(form);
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
        if (this.runPanelEl) this.runPanelEl.hidden = false;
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
        const keepText = keeps.length > 0 ? `, keeping:\n\u2022 ${keeps.join('\n\u2022 ')}` : '. No filters are set, so this applies to everything.';
        return `Redust will ${what}${keepText}\n\nThe original of each item is backed up in your browser first, but this can't be undone on Reddit. Continue?`;
    }

    private async startRealRun() {
        if (!this.mode || this.profile.isActive || this.starting) return;
        const filters = this.validatedFilters();
        if (!filters) return;
        if (!window.confirm(this.confirmMessage(this.mode, filters))) return;

        this.starting = true;
        this.setSettingsEnabled(false);
        const known = await knownOverwrites();
        this.starting = false;
        if (this.settingsForm) this.settingsForm.hidden = true;
        if (this.previewPanel) this.previewPanel.hidden = true;
        if (this.runPanelEl) this.runPanelEl.hidden = false;
        this.profile = newProfile(known);
        // Every entry is already saved in extension storage before its item is
        // changed; this download is just a convenience copy.
        this.profile.onDone = () => {
            if (this.profile.backup.length > 0) {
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

    private renderPreview() {
        const profile = this.profile;
        if (!this.previewPanel || !this.previewList || profile.previewItems.length === 0) {
            return;
        }
        const changed = profile.previewItems.filter((item) => item.keep === null);
        const sample = changed.slice(0, PREVIEW_SAMPLE_SIZE);

        if (this.previewTitle) {
            this.previewTitle.textContent = changed.length > sample.length
                ? `Sample of what would change (first ${sample.length} of ${changed.length})`
                : 'What would change';
        }
        if (this.previewKept) {
            const reasons = (Object.keys(profile.stats.keptByReason) as KeepReason[])
                .filter((reason) => profile.stats.keptByReason[reason] > 0)
                .map((reason) => `${profile.stats.keptByReason[reason]} ${KEEP_REASON_LABELS[reason]}`);
            this.previewKept.textContent = reasons.length > 0 ? `Kept: ${reasons.join(', ')}.` : '';
            this.previewKept.hidden = reasons.length === 0;
        }

        this.previewList.textContent = '';
        if (sample.length === 0) {
            const li = document.createElement('li');
            li.className = 'preview-item';
            li.textContent = 'Nothing would be changed with these filters.';
            this.previewList.appendChild(li);
        }
        sample.forEach((item) => {
            const li = document.createElement('li');
            li.className = 'preview-item';
            const meta = document.createElement('span');
            meta.className = 'preview-meta';
            const date = item.created_utc ? new Date(item.created_utc * 1000).toLocaleDateString() : 'unknown date';
            meta.textContent = `r/${item.subreddit} \u00b7 ${date} \u00b7 score ${item.score}`;
            const text = document.createElement('span');
            text.className = 'preview-text';
            text.textContent = item.text.length > 140 ? `${item.text.slice(0, 140)}\u2026` : item.text;
            li.appendChild(meta);
            li.appendChild(text);
            this.previewList.appendChild(li);
        });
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
        // Bind elements for dynamic updates
        this.usernameEl = appElement.querySelector('.info-item .profile-username');
        this.actionEl = appElement.querySelector('.info-item .profile-action');
        this.sortListEl = appElement.querySelector('.progress-list');
        this.currentActionEl = appElement.querySelector('.current-action');
        this.commentBodyEl = appElement.querySelector('.comment-box blockquote:nth-of-type(1)');
        this.editedTextEl = appElement.querySelector('.comment-box blockquote:nth-of-type(2)');

        this.runPanelEl = appElement.querySelector('.run-panel');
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
        this.previewList = appElement.querySelector('.preview-list');
        this.previewDownload = appElement.querySelector('.preview-download');
        this.previewButton?.addEventListener('click', () => this.startPreview());
        this.settingsForm?.addEventListener('submit', (event) => {
            event.preventDefault();
            this.startRealRun();
        });
        this.previewDownload?.addEventListener('click', () => this.downloadPreview());

        // Null-check and log missing elements
        if (!this.usernameEl) console.warn("usernameEl not found");
        if (!this.actionEl) console.warn("actionEl not found");
        if (!this.sortListEl) console.warn("sortListEl not found");
        if (!this.currentActionEl) console.warn("currentActionEl not found");
        if (!this.commentBodyEl) console.warn("commentBodyEl not found");
        if (!this.editedTextEl) console.warn("editedTextEl not found");

        // Start the UI update process if all elements are available
        if (this.usernameEl && this.actionEl && this.sortListEl && this.currentActionEl && this.commentBodyEl && this.editedTextEl) {
            setInterval(() => this.updateUI(), 1000);
        } else {
            console.error("Some elements were not found; UI updates are disabled.");
        }
    }

    private updateUI() {
        // Ensure all elements exist before updating
        if (!this.usernameEl || !this.actionEl || !this.sortListEl || !this.currentActionEl || !this.commentBodyEl || !this.editedTextEl) {
            console.error("One or more elements are missing; skipping updateUI.");
            return;
        }

        // Update basic profile info
        this.usernameEl.textContent = this.profile.userName || 'N/A';
        const mode = this.profile.mode ?? this.mode;
        const actionName = mode === Mode.comments_edit ? 'Editing comments'
            : mode === Mode.comments ? 'Overwriting & deleting comments'
            : mode === Mode.posts ? 'Deleting posts' : 'N/A';
        this.actionEl.textContent = this.profile.dryRun ? `Previewing: ${actionName.toLowerCase()}` : actionName;

        // Update sort progress
        this.sortListEl.innerHTML = ''; // Clear existing items
        this.profile.sort.forEach((sort, i) => {
            const li = document.createElement('li');
            li.className = 'progress-item ' + (this.profile.sortIndex >= i ? 'nuke-color' : 'disabled-text');
            li.textContent = this.getHumanizedSort(sort);
            this.sortListEl.appendChild(li);
        });

        // Update current action and comment content
        let action = this.profile.currentComment.action || 'No Action';
        if (this.profile.isStopping) {
            action = `${action} (Stopping after the current item...)`;
        } else if (this.profile.isPausedNow) {
            action = 'Paused. Press Resume to continue.';
        } else if (this.profile.state === 'paused') {
            action = `${action} (Pausing after the current step...)`;
        }
        this.currentActionEl.textContent = action;
        this.commentBodyEl.textContent = this.profile.currentComment.comment?.body || 'This is where your reddit comments go! They will be edited and/or deleted';
        this.editedTextEl.textContent = this.profile.currentComment.comment?.editedText || 'This is where the updated comment goes! The extension performs an action every 7 seconds to avoid reddit\'s limits.';

        this.updateRunPanel();
    }

    private updateRunPanel() {
        const profile = this.profile;
        const stats = profile.stats;

        if (this.pauseButton) {
            this.pauseButton.textContent = profile.state === 'paused' ? 'Resume' : 'Pause';
            this.pauseButton.disabled = !profile.isActive || profile.isStopping;
        }
        if (this.stopButton) {
            this.stopButton.disabled = !profile.isActive || profile.isStopping;
            this.stopButton.textContent = profile.isStopping ? 'Stopping...' : 'Stop';
        }
        if (this.backupButton) {
            this.backupButton.hidden = profile.dryRun;
            this.backupButton.disabled = profile.backup.length === 0;
            this.backupButton.textContent = `Download backup (${profile.backup.length})`;
        }

        const set = (name: string, text: string) => {
            const el = this.statEls[name];
            if (el) el.textContent = text;
        };
        set('completed', `${stats.completed}`);
        set('completed-label', profile.dryRun ? 'would change'
            : profile.mode === Mode.comments_edit ? 'edited' : 'deleted');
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

    private getHumanizedSort(sort: string) {
        return this.profile.getHumanizedSort(sort);
    }

    private injectStyles() {
        const css = `
        /* Your CSS styles here */
    /* Main body styling */
    body {
        background: linear-gradient(135deg, #1e3a5f, #161b29);
        color: #f1f1f1;
        font-family: 'Roboto', Arial, sans-serif;
        margin: 0;
        padding: 0;
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 100vh;
    }

    /* Header styling */
    h1 {
        font-size: 3rem;
        font-weight: 700;
        color: #ff6b6b;
        text-shadow: 0 4px 8px rgba(0, 0, 0, 0.3);
        margin-bottom: 2rem;
        animation: glow 1.5s ease-in-out infinite alternate;
    }

    @keyframes glow {
        from {
            text-shadow: 0 0 8px rgba(255, 107, 107, 0.5);
        }
        to {
            text-shadow: 0 0 16px rgba(255, 107, 107, 1);
        }
    }

    /* Content container styling */
    .content-container {
        display: flex;
        gap: 2rem;
        padding: 2rem;
        background: rgba(255, 255, 255, 0.05);
        border-radius: 16px;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);
        max-width: 1000px;
        width: 90%;
    }

    /* Column styling */
    .column {
        padding: 1rem;
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
    }

    .column-1 {
        flex: 1;
    }

    .column-2 {
        flex: 1.5;
    }

    /* List styling */
    .info-list, .progress-list {
        list-style: none;
        padding: 0;
    }

    .info-item {
        margin-bottom: 1rem;
        font-size: 1.1rem;
        display: flex;
        gap: 0.5rem;
        align-items: center;
    }

    .info-label {
        font-weight: bold;
        color: #ff6b6b;
    }

    .profile-username, .profile-action {
        font-size: 1.1rem;
        color: #c7ecee;
    }

    /* Progress list styling */
    .progress-list {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    .progress-item {
        padding: 0.75rem 1rem;
        background: #2c3e50;
        border-radius: 8px;
        color: #b2bec3;
        font-weight: 500;
        transition: all 0.3s ease;
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .progress-item:hover {
        background: #3d566e;
        color: #ff6b6b;
        transform: translateY(-3px);
    }

    /* Current action */
    .current-action {
        font-size: 1.6rem;
        font-weight: bold;
        color: #ff6b6b;
        animation: pulse 2s infinite;
    }

    @keyframes pulse {
        0%, 100% {
            transform: scale(1);
            color: #ff6b6b;
        }
        50% {
            transform: scale(1.05);
            color: #f78fb3;
        }
    }

    /* Comment box styling */
    .comment-box {
        background: rgba(44, 62, 80, 0.8);
        padding: 1.5rem;
        border-radius: 12px;
        box-shadow: 0 6px 15px rgba(0, 0, 0, 0.3);
        animation: fadeIn 0.5s ease-in;
    }

    @keyframes fadeIn {
        from {
            opacity: 0;
            transform: translateY(10px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    blockquote {
        font-style: italic;
        font-size: 1.2rem;
        color: #dcdde1;
        padding-left: 1.2rem;
        border-left: 4px solid #ff6b6b;
        margin: 0;
    }

    .to-text {
        font-size: 1rem;
        color: #ff6b6b;
        text-align: center;
        margin: 1rem 0;
    }

    .nuke-color {
        color: #ff6b6b;
    }

    /* Utility classes */
    .text-center {
        text-align: center;
    }

    .m-b-lg {
        margin-bottom: 2rem;
    }

    /* Run controls and live stats */
    .run-panel[hidden], .stat[hidden] {
        display: none;
    }

    .controls {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
    }

    .control-button {
        background: #2c3e50;
        color: #f1f1f1;
        border: 1px solid #ff6b6b;
        border-radius: 8px;
        padding: 0.6rem 1.2rem;
        font: inherit;
        font-weight: 500;
        cursor: pointer;
        transition: background 0.2s ease;
    }

    .control-button:hover:not(:disabled) {
        background: #3d566e;
    }

    .control-button:disabled {
        opacity: 0.5;
        cursor: default;
    }

    .stats {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-top: 1rem;
    }

    .stat {
        display: flex;
        flex-direction: column;
        background: rgba(44, 62, 80, 0.8);
        border-radius: 8px;
        padding: 0.6rem 1rem;
        min-width: 5.5rem;
    }

    .stat-value {
        font-size: 1.4rem;
        font-weight: 700;
        color: #c7ecee;
        font-variant-numeric: tabular-nums;
    }

    .stat-label {
        font-size: 0.85rem;
        color: #b2bec3;
    }

    /* Settings form */
    .settings-panel[hidden], .preview-panel[hidden], .settings-error[hidden], .preview-kept[hidden], .control-button[hidden] {
        display: none;
    }

    .settings-panel {
        background: rgba(44, 62, 80, 0.8);
        border-radius: 12px;
        padding: 1.5rem;
    }

    .settings-title {
        font-size: 1.2rem;
        margin: 0 0 0.25rem;
        color: #c7ecee;
    }

    .settings-fields {
        border: none;
        margin: 1rem 0;
        padding: 0;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
        gap: 1rem;
    }

    .field {
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        gap: 0.35rem;
    }

    .field-wide {
        grid-column: 1 / -1;
    }

    .field-label {
        font-size: 0.9rem;
        color: #dcdde1;
    }

    .field input, .field textarea {
        background: #161b29;
        color: #f1f1f1;
        border: 1px solid #3d566e;
        border-radius: 6px;
        padding: 0.5rem 0.6rem;
        font: inherit;
        font-size: 0.95rem;
    }

    .field input:focus, .field textarea:focus {
        outline: 2px solid #ff6b6b;
        outline-offset: 1px;
    }

    .settings-fields:disabled {
        opacity: 0.6;
    }

    .settings-error {
        color: #ffb3b3;
        margin: 0 0 1rem;
    }

    .control-primary {
        background: #ff6b6b;
        color: #161b29;
        font-weight: 700;
    }

    .control-primary:hover:not(:disabled) {
        background: #f78fb3;
    }

    /* Preview results */
    .preview-panel {
        margin-top: 1rem;
    }

    .preview-title {
        font-size: 1rem;
        margin: 0 0 0.5rem;
        color: #c7ecee;
    }

    .preview-kept {
        color: #b2bec3;
        margin: 0 0 0.5rem;
    }

    .preview-list {
        list-style: none;
        padding: 0;
        margin: 0 0 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    .preview-item {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        background: rgba(44, 62, 80, 0.8);
        border-radius: 8px;
        padding: 0.6rem 0.8rem;
    }

    .preview-meta {
        font-size: 0.8rem;
        color: #b2bec3;
    }

    .preview-text {
        color: #dcdde1;
        overflow-wrap: anywhere;
    }

    .stats-note {
        font-size: 0.85rem;
        color: #b2bec3;
        margin: 0.75rem 0 0;
    }
    `;

        const style = document.createElement("style");
        style.type = "text/css";
        style.appendChild(document.createTextNode(css));
        document.head.appendChild(style);
    }
}
