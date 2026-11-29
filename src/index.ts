import UI from './UI';
import { consumeLaunchTicket } from './launch';

async function main() {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode') ?? '';
    const token = params.get('token') ?? '';

    const authorized = await consumeLaunchTicket(token, mode);

    // The token is single-use now; drop it from the address bar so it doesn't
    // end up in history or Reddit's analytics.
    params.delete('token');
    history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
    const ui: UI = new UI();
    await ui.injectUI(authorized ? mode : null);
}

main();
