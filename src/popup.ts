import { createLaunchUrl } from './launch';

const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-mode]'));

buttons.forEach((button) => {
    button.addEventListener('click', async () => {
        // Only one launch per popup: a second click would replace the ticket
        // and make the first tab refuse to start.
        if (button.disabled) {
            return;
        }
        buttons.forEach((b) => { b.disabled = true; });
        const url = await createLaunchUrl(button.dataset.mode ?? '');
        chrome.tabs.create({ url }, () => window.close());
    });
});

document.getElementById('open-backups')?.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('static_resources/backups.html') }, () => window.close());
});
