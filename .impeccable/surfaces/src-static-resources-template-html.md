---
version: 1
slug: "src-static-resources-template-html"
primary_target: "src/static_resources/template.html"
related_targets: ["src/static_resources/popup.html","src/static_resources/backups.html"]
---

# Run page, popup and backups page

Scope: the injected run page (src/static_resources/template.html + styles in src/UI.ts), the toolbar popup (popup.html) and Saved backups (backups.html). Visitor mode: Operate.

Audience and job: Reddit users wiping or tidying their history. They configure filters, preview, then watch a multi-hour run (one action per ~7s) that they pause, stop and come back to. They need to trust what will happen and see what has happened, item by item.

Constraints: the run page renders inside reddit.com's document, so every style is scoped under #nrhApp and uses px units. Fonts are self-hosted in the extension (no third-party requests). Logo and mascot are binding.

## Direction contract

THESIS: Redust runs like a records-destruction service: a numbered, itemized record with a stamped disposition per item, and the certificate is the run itself. It refuses the generic dark dashboard of stat tiles and glowing headings.

OWN-WORLD: Pure white form stock, navy ink #14213D, form blue #2B5BA8 for rules, field labels and section bands, pale form-blue tint #E8EEF8 for headers and "after" boxes, stamp red #C8322B for destroyed/failed, amber #A86A00 for "deleted only". Archivo for text, Archivo Narrow caps for field labels and stamps. Square 2px corners, 1.5px blue frames, double rule under the title. Stamps are outlined, rotated -3°, uppercase narrow caps.

STORY: The visitor sees which account and method, what will be left alone, then the record filling up line by line with a disposition each, the current item before→after, and totals. They believe nothing happens before Start and that every original is backed up. They press Preview, then Start, then Pause/Stop/Download backup as needed.

FIRST VIEWPORT: Top: mascot + "redust", title "Certificate of destruction" (mode-aware), serial/status, controls on the right. Under it a five-field form row: 1 Account, 2 Method, 3 Leave alone, 4 Started, 5 Pass. Below, a two-column grid: left the itemized record table (or the settings form before a run), right a 430px column with the current item (original, overwritten with, next-action bar), totals table and the backup note. Primary action: Start (setup) / Pause (running), top right or form foot.

FORM: Certificate of Destruction, position 1 of my ordered list (IMPECCABLE'S PICK; the roll assigned position 3, user chose the pick). seed:7225ecef503f121e

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
