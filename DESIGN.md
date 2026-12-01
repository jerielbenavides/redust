---
name: Redust
description: A records-destruction certificate for your Reddit history, itemized and stamped line by line.
colors:
  paper: "#FFFFFF"
  ink: "#14213D"
  ink-2: "#4B5672"
  ink-press: "#24365E"
  placeholder: "#66718A"
  form: "#2B5BA8"
  form-ink: "#DCE6F6"
  form-l: "#E8EEF8"
  rule: "#C9D6EC"
  rule-strong: "#9FB3D6"
  field-edge: "#788DB5"
  red: "#C8322B"
  red-l: "#FBEAE8"
  red-deep: "#9E2620"
  red-edge: "#EBB4AE"
  amber: "#946000"
  now: "#FFF8E6"
typography:
  headline:
    fontFamily: "Archivo, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  wordmark:
    fontFamily: "Archivo, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "24px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Archivo, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.35
  field-value:
    fontFamily: "Archivo, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.35
  quote:
    fontFamily: "Archivo, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Archivo, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
  note:
    fontFamily: "Archivo, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.5
  meta:
    fontFamily: "Archivo, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.3
    fontFeature: "tnum"
  button:
    fontFamily: "Archivo, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1
  band:
    fontFamily: "Archivo Narrow, Archivo, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.08em"
  serial:
    fontFamily: "Archivo Narrow, Archivo, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.08em"
  label:
    fontFamily: "Archivo Narrow, Archivo, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.08em"
  stamp:
    fontFamily: "Archivo Narrow, Archivo, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.12em"
  figure:
    fontFamily: "Archivo Narrow, Archivo, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
rounded:
  form: "2px"
  stamp: "3px"
spacing:
  label-gap: "6px"
  control-gap: "10px"
  inset: "14px"
  stack: "18px"
  gutter: "28px"
  sheet: "40px"
  sheet-narrow: "16px"
components:
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.form}"
    padding: "11px 18px"
  button-hover:
    backgroundColor: "{colors.form-l}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.form}"
    padding: "11px 18px"
  button-primary-hover:
    backgroundColor: "{colors.ink-press}"
  button-danger:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.red}"
    typography: "{typography.button}"
    rounded: "{rounded.form}"
    padding: "11px 18px"
  button-danger-hover:
    backgroundColor: "{colors.red-l}"
  stamp-ink:
    textColor: "{colors.ink}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "3px 8px"
  stamp-red:
    textColor: "{colors.red}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "3px 8px"
  stamp-amber:
    textColor: "{colors.amber}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "3px 8px"
  stamp-blue:
    textColor: "{colors.form}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "3px 8px"
  stamp-pending:
    textColor: "{colors.ink-2}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "3px 8px"
  stamp-fail:
    backgroundColor: "{colors.red}"
    textColor: "{colors.paper}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "3px 8px"
  status-stamp:
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "5px 12px"
  panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  band:
    backgroundColor: "{colors.form}"
    textColor: "{colors.paper}"
    typography: "{typography.band}"
    padding: "8px 14px"
  band-aside:
    textColor: "{colors.form-ink}"
  field:
    textColor: "{colors.ink}"
    typography: "{typography.field-value}"
    padding: "10px 14px 12px"
  field-label:
    textColor: "{colors.form}"
    typography: "{typography.label}"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.form}"
    padding: "9px 10px"
  record-head:
    backgroundColor: "{colors.form-l}"
    textColor: "{colors.form}"
    typography: "{typography.label}"
    padding: "9px 12px"
  record-row:
    textColor: "{colors.ink}"
    padding: "10px 12px"
  record-row-now:
    backgroundColor: "{colors.now}"
  next-action-track:
    backgroundColor: "{colors.rule}"
    height: "6px"
  next-action-fill:
    backgroundColor: "{colors.form}"
    height: "6px"
  next-action-label:
    textColor: "{colors.ink-2}"
    typography: "{typography.meta}"
  box-before:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.quote}"
    padding: "12px 14px"
  box-after:
    backgroundColor: "{colors.form-l}"
    textColor: "{colors.ink}"
    typography: "{typography.quote}"
    padding: "12px 14px"
  error-note:
    backgroundColor: "{colors.red-l}"
    textColor: "{colors.red-deep}"
    padding: "10px 12px"
---

# Design System: Redust

## Overview

**Creative North Star: "The Certificate of Destruction"**

Redust is drawn as the paperwork of a records-destruction service. A run is not a dashboard. It is a certificate being filled in: a title block with a serial number and a status stamp, a row of numbered fields (Account, Method, Leave alone, Started, Pass), an itemized record where every line receives a stamped disposition, and a totals table at the foot. The user should feel they are watching a careful clerk work through a list, not a machine racing through it.

The material is white form stock printed in two inks. Navy ink carries everything the user reads and every action they take. Form blue is the printed form itself: frames, section bands, field labels and the double rule under the title. Red and amber exist only as stamp ink, the record of what happened to an item. The density is that of a well-set form: tight tables, small caps labels and generous but exact cell padding, with nothing floating, glowing or lifted. The direction explicitly refuses the generic dark dashboard of stat tiles and glowing headings.

The binding brand assets sit in the title block of every surface: the blue cloud mascot with its broom, outlined in dark navy, followed by the lowercase "redust" wordmark. On the run page the mascot is painted into a canvas from bytes the extension fetches itself, because reddit.com's content security policy blocks extension-hosted images; the popup and backups page use a plain image. The same vocabulary (title block with double rule, banded panels, stamps, ink buttons) runs across the injected run page on reddit.com, the toolbar popup and the Saved backups register.

**Key Characteristics:**
- White form stock, navy ink, form blue structure; no dark mode, `color-scheme: light` everywhere.
- Two type hands: Archivo for answers and actions, Archivo Narrow uppercase for the printed form (labels, bands, serials, stamps, figures).
- Outlined, uppercase, -3° rotated stamps as the only way state is shown.
- Flat: depth comes from frames, bands and tint, never shadows.
- Square 2px corners and 1.5px frames; a 3px double rule closes every title block.
- Self-hosted fonts and assets only, px units, and every run page rule scoped under `#nrhApp`, so the run page holds up inside reddit.com's document and its content security policy.

## Colors

Two inks on white paper, plus stamp inks that only ever mean an outcome.

### Primary
- **Form Blue** (`form`): the printed form. Panel frames (1.5px), section band fills, field labels, record column heads, the serial number, the title block's double rule, the next-action fill, input hover and focus strokes, focus outlines and the input caret. Also the "kept", "in progress" and "complete" stamp ink.
- **Band Aside Blue** (`form-ink`): the secondary text on a blue band (counts, elapsed time, item meta).
- **Form Tint** (`form-l`): the pale header tint. Record column heads, the "Overwritten with" box, button hover, and the input focus halo.

### Secondary
- **Stamp Red** (`red`): destruction and failure. The "Destroyed" stamp, the "Stopped" status, the filled "Failed" stamp, and the danger button that deletes a backup.
- **Red Wash** (`red-l`), **Red Edge** (`red-edge`) and **Deep Red** (`red-deep`): the error note's fill, border and text, and the danger button's hover.

### Tertiary
- **Caution Amber** (`amber`): the in-between dispositions. The "Deleted only" stamp (deleted without overwrite) and the "Paused" and "Stopping" status stamps.
- **Current Line** (`now`): the warm wash on the record row being worked on right now.

### Neutral
- **Form Stock** (`paper`): every page background, panel fill, button fill, and text on blue bands and the primary button.
- **Navy Ink** (`ink`): body text, headings, the wordmark, button borders and the primary button fill. Matches the mascot's outline.
- **Pressed Ink** (`ink-press`): the primary button's hover fill.
- **Faded Ink** (`ink-2`): secondary copy. Notes, descriptions, item numbers, the record's text column, the next-action countdown, and the dashed "pending" stamp.
- **Placeholder Ink** (`placeholder`): input placeholders.
- **Ruled Line** (`rule`): 1px cell and row dividers, divider rules inside panels, the current-item box borders, and text selection, and the next-action track (so an empty track still reads against white). Decorative only; it never bounds a control.
- **Field Edge** (`field-edge`): the resting 1.5px stroke of every input and textarea, dark enough (above 3:1 on paper) to read as a control boundary.
- **Strong Rule** (`rule-strong`): the scrollbar thumb.

### Named Rules
**The Two Inks Rule.** Navy ink acts; form blue structures. Buttons are ink, never blue. Frames, bands and labels are blue, never ink.

**The Stamp Ink Rule.** Red and amber are outcome inks. They appear on stamps, the error note and the destructive button, and nowhere else: not on headings, not as decoration, not as body text.

## Typography

**Display Font:** Archivo (variable, 100-900), with system-ui, -apple-system, Segoe UI, sans-serif
**Body Font:** Archivo
**Label/Mono Font:** Archivo Narrow (variable, 400-700), with Archivo, system-ui, sans-serif

**Character:** One family in two widths, like a form printed in a condensed face and filled in with a regular one. Archivo carries what the user reads and does; Archivo Narrow in uppercase is the printed form around it. Both are self-hosted woff2 subsets (latin and latin-ext). The popup and backups page load them with `@font-face` in the shared stylesheet; the run page fetches the same files and registers them through the FontFace API from array buffers, because reddit.com's content security policy blocks extension-hosted font URLs. No font request ever leaves for a third party.

### Hierarchy
- **Headline** (800, 30px, 1.1, -0.02em): the certificate title ("Certificate of destruction", "Certificate of overwrite", "Preview record", "Saved backups"). 28px on the extension's own pages, 24px under 720px.
- **Wordmark** (800, 24px, 1, -0.01em): the lowercase "redust" beside the mascot. 22px on the popup and backups page.
- **Title** (600, 16px, 1.35): a row's own name, such as a backup run's mode and account. The popup's mode names use 600 15px.
- **Field value** (500, 16px, 1.35): the filled-in answer in each numbered field.
- **Quote** (400, 16px, 1.5): the original and overwritten text in the current-item boxes, capped at about six lines (9.2em) with scrolling.
- **Body** (400, 15px, 1.45): default page text, inputs, totals labels, the current action line.
- **Meta** (400, 14px, 1.3, tabular figures): the "Next action in Ns" countdown.
- **Note** (400, 13.5px, 1.5): the backup note, the form-foot explanation and popup descriptions, in faded ink.
- **Button** (600, 14px, 1): all buttons.
- **Band** (Narrow 700, 14px, 1.3, 0.08em, uppercase): section band titles.
- **Serial** (Narrow 600, 14px, 1, 0.08em, uppercase): the run's serial ("No. RD-YYYYMMDD-HHMM") in form blue, set the same on the run page and the Saved backups register so a backup can be matched to its run.
- **Label** (Narrow 600, 12px, 1.2, 0.08em, uppercase): field labels, record column heads, box labels. The settings form labels run at 12.5px / 0.06em.
- **Stamp** (Narrow 700, 12.5px, 1.2, 0.12em, uppercase): dispositions. 14px on the status stamp.
- **Figure** (Narrow 700, 19px, 1, tabular figures): totals. Item numbers use Narrow 600 14px tabular figures, zero-padded to four digits.

### Named Rules
**The Printed Form Rule.** Anything the form would have pre-printed (labels, column heads, band titles, serials, stamps, counts) is Archivo Narrow in uppercase with positive tracking. Anything the user or the run supplies is Archivo in sentence case.

**The Tabular Count Rule.** Every number that changes during a run (item numbers, totals, serials, the next-action countdown) is set in tabular figures so the columns do not shimmer as they tick.

## Layout

The run page is a single sheet, max 1440px wide and centered, padded 26px top and 40px at the sides (`sheet`). Top to bottom: the title block (mascot and wordmark, title, serial, status stamp, then controls pushed right), closed by a 3px double rule in form blue. Under it, the five numbered fields sit in one framed row on a weighted grid (roughly 1 : 1.2 : 2 : 1 : 1.1, with minimums of 150-240px), divided by 1px rules. Below that is a two-column grid: the main column is fluid and holds the settings form or the itemized record, and the side column is a fixed 430px holding the current item, totals, preview result and the backup note. Columns are separated by a 28px gutter (`gutter`), and panels within a column stack 18px apart (`stack`).

The itemized record scrolls inside its panel (max height the viewport less 290px, min 220px) with a sticky column head and fixed column widths: item 72px, subreddit 170px, text fluid, posted 96px, disposition 168px. Long text truncates with an ellipsis on one line.

Panel interiors use a 14px inset (`inset`) for bands, boxes and bodies; field cells use 10px 14px 12px; record cells 10px 12px; controls sit 10px apart (`control-gap`), and a label sits 6px above its input (`label-gap`).

Responsive behavior: at 1180px and below, the grid keeps two columns but the side column narrows to 340px with a 20px gutter, the five fields share equal columns, the record drops its posted column, and the subreddit column narrows to 140px. At 1100px and below, the record also hides its original-text column (the current-item panel carries the text) so subreddit names keep their room. At 900px and below, the grid becomes a single column with the side column moved above the record, the fields reflow into two columns with "Leave alone" spanning the full width, and the record's scroll height becomes 70vh. At 720px and below, the sheet padding drops to 16px (`sheet-narrow`), the title to 24px, the controls stop hugging the right edge, the settings form goes single-column, and the record keeps item (52px), subreddit and disposition (140px) with 10px 8px cells and stamp tracking tightened to 0.08em.

The popup is a fixed 360px column with 16px padding. The Saved backups page is a single 920px column (26px 40px padding, 16px under 720px), each run a three-part row (150px serial, fluid details, actions) that stacks under 720px.

All run page sizes are in px and every selector is scoped under `#nrhApp`, because the page lives inside reddit.com's document and Reddit may change the root font size. The scope opens with a reset that strips host borders, margins and backgrounds from tables and cells and host chrome (shadow, text transform, tracking, minimum height) from buttons, so Reddit's own styles cannot leak into the form.

## Elevation & Depth

The system is completely flat. There is no `box-shadow` or `text-shadow` anywhere. Depth and grouping come from print devices instead: 1.5px form-blue frames around panels and the field row, solid blue bands that head each panel, the pale form tint on column heads and the "after" box, 1px ruled lines between cells and rows, and the 3px double rule under the title block. The only thing that moves above the page is the record's sticky column head, which stays flat.

### Named Rules
**The No-Shadow Rule.** Nothing is lifted. If something needs to stand apart, frame it, band it or tint it.

## Shapes

Corners are nearly square: 2px (`form`) on buttons and inputs, and none at all on panels, the field row, bands and boxes. Stamps alone take 3px (`stamp`), enough to read as a rubber stamp's impression rather than a form box. Lines carry the structure: 1.5px for frames, button borders and input strokes, 1px for internal rules, 2px for a stamp's outline (3px double for "Complete"), and a 3px double rule as the title block's closing line.

The one recurring silhouette is the stamp: an outlined uppercase box rotated -3° off the grid. Pending stamps stay square to the grid and dashed, because nothing has been stamped yet.

### Named Rules
**The Square Form Rule.** The form is square-cornered (2px at most); only stamps round to 3px and only stamps leave the grid's axis.

## Components

### Buttons
Plain, inked and square, like the buttons on a printed control panel.
- **Shape:** near-square (2px radius), 1.5px navy border, 11px 18px padding.
- **Default:** paper fill, navy text. Used for Pause, Stop, Preview, Download and Saved backups.
- **Primary:** navy fill, white text. Used for Start and Download backup. Hover deepens to pressed ink.
- **Danger:** red border and text on paper, red wash on hover. Used only to delete a saved backup.
- **Hover / Focus / Active:** hover fills with form tint (0.15s, `cubic-bezier(.16, 1, .3, 1)`); press nudges the button down 1px (0.1s); focus shows a 2px form-blue outline offset 2px; disabled drops to 45% opacity with a not-allowed cursor. Reduced motion removes the transition.

### Stamps (signature component)
The disposition of every item and the status of the run. Uppercase Archivo Narrow 700 inside a 2px outline in the stamp's own color (`currentColor`), 3px corners, rotated -3°.
- **Dispositions in the itemized record:** "Overwritten" (ink), "Destroyed" (red), "Deleted only" (amber, deleted without overwrite), "Failed" (filled red with white text, the only filled stamp), "In progress" (pending: faded ink, dashed, not rotated). In a preview: "Would overwrite" / "Would delete" (pending) and "Kept: keep list / subreddit / too recent / score / done before" (blue).
- **Status stamp in the title block** (14px, 5px 12px padding): "Not started" and "Draft" (neutral, dashed, unrotated), "In progress" / "Previewing" (blue), "Paused" and "Stopping" (amber), "Stopped" (red), "Complete" / "Preview done" (blue, 3px double outline).
- **Landing:** when an item receives its final disposition, its stamp lands: scale 1.7 to 1 and fade in over 0.32s on the house easing, keeping the -3° rotation. The status stamp lands the same way, once, when the run turns "Complete" (or "Preview done") or "Stopped": the moment the certificate is issued. Pending stamps never animate, and reduced motion turns it off.
- **In the popup:** each mode button carries the stamp it will leave ("Overwritten" in ink, "Destroyed" in red), so the choice previews its outcome.

### Panels and Bands
- **Corner Style:** square.
- **Background:** paper.
- **Border:** 1.5px form blue.
- **Band:** every panel opens with a solid form-blue band, its title in white Narrow caps on the left and an optional aside (count, elapsed, item meta) in band-aside blue on the right, 8px 14px padding.
- **Internal Padding:** 14px. Totals rows are 9px 14px with a 1px rule between, label in body type and figure right-aligned.

### Numbered Fields (signature component)
The certificate's header row: a single framed row of five cells, each with a numbered Narrow caps label ("1 Account", "2 Method", "3 Leave alone", "4 Started", "5 Pass") in form blue above a field value in ink. The number sits in a 16px slot. Cells are divided by 1px ruled lines and gain bottom rules when they reflow.

### Itemized Record (signature component)
A ruled table inside a banded panel, latest item first. Column heads are tinted form-l with blue Narrow caps labels and stay sticky while the body scrolls. Rows are divided by 1px rules: a zero-padded item number in faded Narrow figures, the subreddit in 600 weight, the original text in faded ink truncated to one line, the posted month, and the disposition stamp. The row currently being processed is washed with the warm current-line tint. When empty, a centered faded note says what will appear.

### Next-Action Bar
Shown in the current-item panel while Redust waits between actions or for Reddit's rate limit, and hidden while paused. A flat 6px track in the ruled-line blue fills with form blue as the wait elapses (width transition 0.9s linear, removed under reduced motion), with "Next action in Ns" right-aligned beside it in faded ink and tabular figures (a 13ch slot so the label never jumps). No corners, no stripes, no glow.

### Current Item Boxes
Before and after, stacked. The "Original · copied to backup" box is paper with a 1px rule border; the "Overwritten with" box adds the form tint. Each has a blue Narrow caps label and the text in the quote style, scrolling past about six lines.

### Inputs / Fields
- **Style:** paper fill, ink text in body type, 1.5px field-edge stroke, 2px corners, 9px 10px padding. Label above in blue Narrow caps (12.5px, 0.06em). Placeholder in placeholder ink.
- **Hover:** stroke turns form blue.
- **Focus:** stroke stays form blue with a 2px form-tint halo.
- **Disabled:** the whole fieldset drops to 60% opacity once a run starts.
- **Error:** a single error note under the form: red wash fill, 1px red-edge border, deep red 500 14px text.

### Title Block
Mascot (56x46 on the run page, drawn into a 112x92 canvas for sharpness; 44x37 image on the extension's pages) and the "redust" wordmark, then the headline, the serial in blue Narrow caps, the status stamp, and the controls pushed right; closed by the 3px form-blue double rule. On the backups page the title is "Saved backups"; the popup carries the brand line alone and puts its question in a 19px 800 heading below.

## Do's and Don'ts

### Do:
- **Do** open every surface with the title block: mascot plus lowercase "redust", then the 3px double form-blue rule.
- **Do** show every item's and every run's state as a stamp from the fixed tone set (ink, red, amber, blue, pending, fail, done); give a new outcome a stamp, not a badge or a colored dot.
- **Do** head every panel with a solid form-blue band in white Narrow caps, framed in 1.5px form blue.
- **Do** keep actions in navy ink: paper buttons with a 1.5px ink border, and the one primary action filled with ink.
- **Do** set every changing number in tabular figures.
- **Do** keep run page styles scoped under `#nrhApp` in px units, and load only the self-hosted Archivo and Archivo Narrow files.
- **Do** bring any run page image or font in as fetched bytes (canvas drawing, FontFace from an array buffer); the extension's own pages may use plain images and `@font-face`.
- **Do** bound every input with the field-edge stroke, never the decorative ruled line.
- **Do** honor reduced motion: no stamp landing, no next-action fill transition, no button transitions.

### Don't:
- **Don't** use shadows, glows or lifted cards; frame, band or tint instead.
- **Don't** build the run as a dark dashboard of stat tiles and glowing headings; it is a certificate with a totals table.
- **Don't** use red or amber outside stamps, the error note and the delete-backup button.
- **Don't** color buttons form blue; blue is the form, ink is the action.
- **Don't** round corners past 2px, except stamps at 3px.
- **Don't** rotate or animate a pending stamp; only a final disposition, or the issued status (Complete, Stopped), lands at -3°.
- **Don't** fill a stamp except "Failed".
- **Don't** point an `<img>` or `@font-face` URL at the extension from the run page (reddit.com's policy blocks it), don't request fonts or assets from any third party, and don't redraw, recolor or replace the mascot or the logo.
