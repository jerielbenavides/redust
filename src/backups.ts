import { BackupRunMeta, buildBackupFile, deleteBackupRun, listBackupRuns, loadBackupItems } from './backupStore';

const MODE_LABELS: { [mode: string]: string } = {
    comments: 'Overwrite & delete comments',
    comments_edit: 'Edit comments',
    posts: 'Delete posts',
};

const container = document.getElementById('runs') as HTMLElement;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) {
        element.textContent = text;
    }
    return element;
}

async function download(meta: BackupRunMeta) {
    const items = await loadBackupItems(meta);
    const file = buildBackupFile(meta, items, Date.now());
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `redust-backup-${meta.user}-${meta.mode}-${new Date(meta.startedAt).toISOString().replace(/[:.]/g, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
}

function renderRun(meta: BackupRunMeta): HTMLElement {
    const row = el('div', 'run');

    const info = el('div', 'run-info');
    info.appendChild(el('div', 'run-title', `${MODE_LABELS[meta.mode] ?? meta.mode} · u/${meta.user}`));
    info.appendChild(el('div', 'run-detail', `${new Date(meta.startedAt).toLocaleString()} · ${meta.count} item(s)`));
    row.appendChild(info);

    const actions = el('div', 'run-actions');
    const downloadButton = el('button', '', 'Download');
    downloadButton.type = 'button';
    downloadButton.addEventListener('click', () => {
        download(meta).catch((error) => alert(`Could not download this backup: ${error}`));
    });
    const deleteButton = el('button', 'danger', 'Delete');
    deleteButton.type = 'button';
    deleteButton.addEventListener('click', async () => {
        if (!confirm('Delete this backup? The original text it holds cannot be recovered afterwards.')) {
            return;
        }
        await deleteBackupRun(meta.runId);
        await render();
    });
    actions.appendChild(downloadButton);
    actions.appendChild(deleteButton);
    row.appendChild(actions);
    return row;
}

async function render() {
    try {
        const runs = await listBackupRuns();
        container.textContent = '';
        if (runs.length === 0) {
            container.appendChild(el('p', 'empty', 'No backups yet. One is created automatically each time you run Redust.'));
            return;
        }
        runs.forEach((meta) => container.appendChild(renderRun(meta)));
    } catch (error) {
        container.textContent = '';
        container.appendChild(el('p', 'error', `Could not read backups: ${error}`));
    }
}

render();
