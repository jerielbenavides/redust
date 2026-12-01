/**
 * Styles for the run page. It is injected into a reddit.com document, so every
 * rule is scoped under #nrhApp, sizes are in px (Reddit may change the root
 * font size), and elements get explicit values instead of relying on defaults.
 */
export const RUN_PAGE_CSS = `
html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: #FFFFFF !important;
    color-scheme: light;
}

#nrhApp {
    --rd-paper: #FFFFFF;
    --rd-ink: #14213D;
    --rd-ink-2: #4B5672;
    --rd-form: #2B5BA8;
    --rd-form-ink: #DCE6F6;
    --rd-form-l: #E8EEF8;
    --rd-rule: #C9D6EC;
    --rd-red: #C8322B;
    --rd-red-l: #FBEAE8;
    --rd-amber: #946000;
    --rd-now: #FFF8E6;
    --rd-field-edge: #788DB5;
    --rd-sans: "Archivo", system-ui, -apple-system, "Segoe UI", sans-serif;
    --rd-narrow: "Archivo Narrow", "Archivo", system-ui, sans-serif;
    --rd-ease: cubic-bezier(.16, 1, .3, 1);

    min-height: 100vh;
    background: var(--rd-paper);
    color: var(--rd-ink);
    font: 400 15px/1.45 var(--rd-sans);
    text-align: left;
    letter-spacing: normal;
    -webkit-font-smoothing: antialiased;
    color-scheme: light;
    caret-color: var(--rd-form);
    scrollbar-color: #9FB3D6 transparent;
}
#nrhApp *, #nrhApp *::before, #nrhApp *::after { box-sizing: border-box; }
#nrhApp ::selection { background: var(--rd-rule); color: var(--rd-ink); }
#nrhApp [hidden] { display: none !important; }
#nrhApp table, #nrhApp th, #nrhApp td { border: 0; margin: 0; background: none; }
/* Reddit stripes table rows (black in dark mode); rows must never take the host background. */
#nrhApp tr { background: transparent !important; border: 0; color: inherit; }
#nrhApp button { box-shadow: none; text-transform: none; letter-spacing: normal; min-height: 0; }
#nrhApp h1, #nrhApp h2, #nrhApp p, #nrhApp dl, #nrhApp dd, #nrhApp blockquote, #nrhApp fieldset { margin: 0; padding: 0; }
#nrhApp :focus-visible { outline: 2px solid var(--rd-form); outline-offset: 2px; }

#nrhApp[data-phase="idle"] .rd-run-only,
#nrhApp[data-phase="setup"] .rd-run-only { display: none !important; }

#nrhApp .rd-sheet {
    max-width: 1440px;
    margin: 0 auto;
    padding: 26px 40px 40px;
}

#nrhApp .rd-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 18px;
    padding-bottom: 14px;
    border-bottom: 3px double var(--rd-form);
}
#nrhApp .rd-brand {
    display: flex;
    align-items: center;
    gap: 8px;
    font: 800 24px/1 var(--rd-sans);
    letter-spacing: -.01em;
}
#nrhApp .rd-mascot { width: 56px; height: 46px; display: block; }
#nrhApp .rd-title {
    font: 800 30px/1.1 var(--rd-sans);
    letter-spacing: -.02em;
    color: var(--rd-ink);
}
#nrhApp .rd-serial {
    font: 600 14px/1 var(--rd-narrow);
    letter-spacing: .08em;
    text-transform: uppercase;
    color: var(--rd-form);
}
#nrhApp .rd-controls { margin-left: auto; display: flex; flex-wrap: wrap; gap: 10px; }

#nrhApp .rd-btn {
    font: 600 14px/1 var(--rd-sans);
    padding: 11px 18px;
    border: 1.5px solid var(--rd-ink);
    border-radius: 2px;
    background: var(--rd-paper);
    color: var(--rd-ink);
    cursor: pointer;
    transition: background-color .15s var(--rd-ease), transform .1s var(--rd-ease);
}
#nrhApp .rd-btn:hover:not(:disabled) { background: var(--rd-form-l); }
#nrhApp .rd-btn:active:not(:disabled) { transform: translateY(1px); }
#nrhApp .rd-btn-primary { background: var(--rd-ink); color: #FFFFFF; }
#nrhApp .rd-btn-primary:hover:not(:disabled) { background: #24365E; }
#nrhApp .rd-btn:disabled { opacity: .45; cursor: not-allowed; }

#nrhApp .rd-stamp {
    display: inline-block;
    font: 700 12.5px/1.2 var(--rd-narrow);
    letter-spacing: .12em;
    text-transform: uppercase;
    white-space: nowrap;
    padding: 3px 8px;
    border: 2px solid currentColor;
    border-radius: 3px;
    transform: rotate(-3deg);
    color: var(--rd-ink);
}
#nrhApp .rd-stamp[data-tone="pending"], #nrhApp .rd-stamp[data-tone="neutral"] { color: var(--rd-ink-2); border-style: dashed; transform: none; }
#nrhApp .rd-stamp[data-tone="ink"] { color: var(--rd-ink); }
#nrhApp .rd-stamp[data-tone="red"] { color: var(--rd-red); }
#nrhApp .rd-stamp[data-tone="amber"] { color: var(--rd-amber); }
#nrhApp .rd-stamp[data-tone="blue"], #nrhApp .rd-stamp[data-tone="live"], #nrhApp .rd-stamp[data-tone="done"] { color: var(--rd-form); }
#nrhApp .rd-stamp[data-tone="fail"] { color: #FFFFFF; background: var(--rd-red); border-color: var(--rd-red); }
#nrhApp .rd-stamp[data-tone="done"] { border-width: 3px; border-style: double; }
#nrhApp .rd-status { font-size: 14px; padding: 5px 12px; }
#nrhApp .rd-land { animation: rd-land .32s var(--rd-ease) both; }
@keyframes rd-land {
    from { transform: rotate(-3deg) scale(1.7); opacity: 0; }
    to { transform: rotate(-3deg) scale(1); opacity: 1; }
}

#nrhApp .rd-fields {
    display: grid;
    grid-template-columns: minmax(150px, 1fr) minmax(200px, 1.2fr) minmax(240px, 2fr) minmax(150px, 1fr) minmax(180px, 1.1fr);
    margin: 18px 0 !important;
    border: 1.5px solid var(--rd-form);
}
#nrhApp .rd-field { padding: 10px 14px 12px; border-right: 1px solid var(--rd-rule); min-width: 0; }
#nrhApp .rd-field:last-child { border-right: 0; }
#nrhApp .rd-field dt {
    font: 600 12px/1.2 var(--rd-narrow);
    letter-spacing: .08em;
    text-transform: uppercase;
    color: var(--rd-form);
    margin-bottom: 5px;
}
#nrhApp .rd-field dt i { font-style: normal; display: inline-block; min-width: 16px; }
#nrhApp .rd-field dd { font: 500 16px/1.35 var(--rd-sans); overflow-wrap: anywhere; }

#nrhApp .rd-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 430px;
    gap: 28px;
    align-items: start;
}
#nrhApp .rd-main, #nrhApp .rd-side { display: flex; flex-direction: column; gap: 18px; min-width: 0; }

#nrhApp .rd-panel { border: 1.5px solid var(--rd-form); background: var(--rd-paper); }
#nrhApp .rd-band {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    padding: 8px 14px;
    background: var(--rd-form);
    color: #FFFFFF;
    font: 700 14px/1.3 var(--rd-narrow);
    letter-spacing: .08em;
    text-transform: uppercase;
}
#nrhApp .rd-aside { font-weight: 500; color: var(--rd-form-ink); text-align: right; }

#nrhApp .settings-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px 20px;
    padding: 18px 16px 4px !important;
    border: 0;
    min-width: 0;
}
#nrhApp .settings-fields:disabled { opacity: .6; }
#nrhApp .rd-input { display: flex; flex-direction: column; justify-content: flex-end; gap: 6px; }
#nrhApp .rd-input > span {
    font: 600 12.5px/1.25 var(--rd-narrow);
    letter-spacing: .06em;
    text-transform: uppercase;
    color: var(--rd-form);
}
#nrhApp .rd-input-wide { grid-column: 1 / -1; }
#nrhApp .rd-input input, #nrhApp .rd-input textarea {
    font: 400 15px/1.4 var(--rd-sans);
    color: var(--rd-ink);
    background: var(--rd-paper);
    border: 1.5px solid var(--rd-field-edge);
    border-radius: 2px;
    padding: 9px 10px;
    margin: 0;
    width: 100%;
    resize: vertical;
}
#nrhApp .rd-input input::placeholder, #nrhApp .rd-input textarea::placeholder { color: #66718A; opacity: 1; }
#nrhApp .rd-input input:hover, #nrhApp .rd-input textarea:hover { border-color: var(--rd-form); }
#nrhApp .rd-input input:focus, #nrhApp .rd-input textarea:focus { border-color: var(--rd-form); outline: 2px solid var(--rd-form-l); outline-offset: 0; }
#nrhApp .rd-error {
    margin: 14px 16px 0 !important;
    padding: 10px 12px !important;
    background: var(--rd-red-l);
    border: 1px solid #EBB4AE;
    color: #9E2620;
    font: 500 14px/1.4 var(--rd-sans);
}
#nrhApp .rd-form-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin-top: 16px;
    padding: 14px 16px 16px;
    border-top: 1px solid var(--rd-rule);
}
#nrhApp .rd-check {
    flex: 1 1 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 4px;
    font: 400 14.5px/1.4 var(--rd-sans);
    color: var(--rd-ink);
    cursor: pointer;
}
#nrhApp .rd-check input {
    width: 18px;
    height: 18px;
    margin: 0;
    flex: none;
    accent-color: var(--rd-ink);
    cursor: pointer;
}
#nrhApp .rd-check input:focus-visible { outline: 2px solid var(--rd-form); outline-offset: 2px; }
#nrhApp .rd-check:has(input:disabled) { opacity: .6; cursor: default; }
#nrhApp .rd-form-foot p { flex: 1 1 320px; font-size: 13.5px; color: var(--rd-ink-2); margin-left: 8px !important; }

#nrhApp .rd-ledger-scroll { max-height: calc(100vh - 290px); min-height: 220px; overflow: auto; }
#nrhApp .rd-ledger table { width: 100%; border-collapse: collapse; table-layout: fixed; font: 400 14.5px/1.4 var(--rd-sans); }
#nrhApp .rd-ledger th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--rd-form-l);
    color: var(--rd-form);
    font: 600 12px/1.2 var(--rd-narrow);
    letter-spacing: .08em;
    text-transform: uppercase;
    text-align: left;
    padding: 9px 12px;
    border-bottom: 1px solid var(--rd-rule);
}
#nrhApp .rd-ledger th:nth-child(1) { width: 72px; }
#nrhApp .rd-ledger th:nth-child(2) { width: 170px; }
#nrhApp .rd-ledger th:nth-child(4) { width: 96px; }
#nrhApp .rd-ledger th:nth-child(5) { width: 168px; }
#nrhApp .rd-ledger td { padding: 10px 12px; border-bottom: 1px solid var(--rd-rule); vertical-align: middle; color: var(--rd-ink); background: var(--rd-paper); }
#nrhApp .rd-no { font: 600 14px/1 var(--rd-narrow) !important; color: var(--rd-ink-2) !important; font-variant-numeric: tabular-nums; }
#nrhApp .rd-sub { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#nrhApp .rd-txt { color: var(--rd-ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#nrhApp .rd-when { white-space: nowrap; }
#nrhApp .rd-row-now td { background: var(--rd-now); }
#nrhApp .rd-empty { padding: 32px 16px !important; text-align: center; color: var(--rd-ink-2); }

#nrhApp .rd-item-body { display: flex; flex-direction: column; gap: 10px; padding: 14px; }
#nrhApp .rd-action { font: 500 15px/1.45 var(--rd-sans); }
#nrhApp .rd-wait { display: flex; align-items: center; gap: 10px; font: 400 14px/1.3 var(--rd-sans); color: var(--rd-ink-2); }
#nrhApp .rd-track { flex: 1; height: 6px; background: var(--rd-rule); overflow: hidden; }
#nrhApp .rd-track i { display: block; height: 100%; width: 0; background: var(--rd-form); transition: width .9s linear; }
#nrhApp .wait-label { min-width: 13ch; text-align: right; font-variant-numeric: tabular-nums; }
#nrhApp .rd-box { border: 1px solid var(--rd-rule); padding: 12px 14px; }
#nrhApp .rd-box-after { background: var(--rd-form-l); }
#nrhApp .rd-label {
    display: block;
    margin-bottom: 6px;
    font: 600 12px/1.2 var(--rd-narrow);
    letter-spacing: .08em;
    text-transform: uppercase;
    color: var(--rd-form);
}
#nrhApp .rd-box blockquote {
    font: 400 16px/1.5 var(--rd-sans);
    color: var(--rd-ink);
    max-height: 9.2em;
    overflow: auto;
    overflow-wrap: anywhere;
    white-space: pre-line;
    border: 0;
    quotes: none;
}

#nrhApp .rd-totals table { width: 100%; border-collapse: collapse; }
#nrhApp .rd-totals td { padding: 9px 14px; border-bottom: 1px solid var(--rd-rule); font: 400 15px/1.35 var(--rd-sans); color: var(--rd-ink); }
#nrhApp .rd-totals tr:last-child td { border-bottom: 0; }
#nrhApp .rd-totals td:last-child { text-align: right; font: 700 19px/1 var(--rd-narrow); font-variant-numeric: tabular-nums; white-space: nowrap; }

#nrhApp .rd-preview-body { padding: 14px; display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
#nrhApp .rd-preview-body p { font-size: 15px; }

#nrhApp .rd-note { font-size: 13.5px; line-height: 1.5; color: var(--rd-ink-2); padding-top: 10px !important; border-top: 1px solid var(--rd-rule); }

@media (max-width: 1180px) {
    #nrhApp .rd-grid { grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; }
    #nrhApp .rd-ledger th:nth-child(4), #nrhApp .rd-ledger td:nth-child(4) { display: none; }
    #nrhApp .rd-ledger th:nth-child(2) { width: 140px; }
    #nrhApp .rd-fields { grid-template-columns: repeat(5, minmax(0, 1fr)); }
}
@media (max-width: 1100px) {
    #nrhApp .rd-ledger th:nth-child(3), #nrhApp .rd-ledger td:nth-child(3) { display: none; }
    #nrhApp .rd-ledger th:nth-child(2) { width: auto; }
}
@media (max-width: 900px) {
    #nrhApp .rd-grid { grid-template-columns: minmax(0, 1fr); }
    #nrhApp .rd-side { order: -1; }
    #nrhApp .rd-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    #nrhApp .rd-field { border-bottom: 1px solid var(--rd-rule); }
    #nrhApp .rd-field-wide { grid-column: 1 / -1; }
    #nrhApp .rd-ledger-scroll { max-height: 70vh; }
}
@media (max-width: 720px) {
    #nrhApp .rd-sheet { padding: 20px 16px 32px; }
    #nrhApp .rd-title { font-size: 24px; }
    #nrhApp .rd-controls { margin-left: 0; }
    #nrhApp .settings-fields { grid-template-columns: 1fr; }
    #nrhApp .rd-ledger th:nth-child(3), #nrhApp .rd-ledger td:nth-child(3),
    #nrhApp .rd-ledger th:nth-child(4), #nrhApp .rd-ledger td:nth-child(4) { display: none; }
    #nrhApp .rd-ledger th:nth-child(1) { width: 52px; }
    #nrhApp .rd-ledger th:nth-child(2) { width: auto; }
    #nrhApp .rd-ledger th:nth-child(5) { width: 140px; }
    #nrhApp .rd-ledger th, #nrhApp .rd-ledger td { padding: 10px 8px; }
    #nrhApp .rd-ledger .rd-stamp { letter-spacing: .08em; }
}
@media (prefers-reduced-motion: reduce) {
    #nrhApp .rd-land { animation: none; }
    #nrhApp .rd-track i { transition: none; }
    #nrhApp .rd-btn { transition: none; }
}
`;
