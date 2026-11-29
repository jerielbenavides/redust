/**
 * One-time launch tickets.
 *
 * The content script runs on a public URL, so anyone could post a link to it.
 * To make sure a run is only ever started by the user clicking a button in the
 * extension popup, the popup stores a random token in extension storage and
 * puts it in the URL it opens. The content script only starts if the token in
 * the URL matches the stored one, and then deletes it so it can't be reused.
 */

export const REDUST_PAGE = 'https://www.reddit.com/redust/?efe2d409a42=f9ce4f81e6326';

const STORAGE_KEY = 'redustLaunchTicket';
const TICKET_TTL_MS = 5 * 60 * 1000;

interface LaunchTicket {
    token: string;
    mode: string;
    expires: number;
}

export function createLaunchUrl(mode: string): Promise<string> {
    const ticket: LaunchTicket = {
        token: crypto.randomUUID(),
        mode,
        expires: Date.now() + TICKET_TTL_MS,
    };
    return new Promise((resolve) => {
        chrome.storage.local.set({ [STORAGE_KEY]: ticket }, () => {
            resolve(`${REDUST_PAGE}&mode=${encodeURIComponent(mode)}&token=${ticket.token}`);
        });
    });
}

export function consumeLaunchTicket(token: string, mode: string): Promise<boolean> {
    return new Promise((resolve) => {
        chrome.storage.local.get(STORAGE_KEY, (items) => {
            const ticket = items[STORAGE_KEY] as LaunchTicket | undefined;
            const valid = !!ticket
                && token !== ''
                && ticket.token === token
                && ticket.mode === mode
                && Date.now() < ticket.expires;
            if (!valid) {
                resolve(false);
                return;
            }
            chrome.storage.local.remove(STORAGE_KEY, () => resolve(true));
        });
    });
}
