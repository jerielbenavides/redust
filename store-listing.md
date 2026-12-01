# Store listing (Chrome Web Store, Edge Add-ons, addons.mozilla.org)

Paste the plain-text blocks as they are. The Chrome and Edge description fields don't render
Markdown, so the description uses plain lines and "•" bullets that look the same in all three stores.

## Name

Redust: Reddit History Remover

## Summary

Chrome and Edge take this from the manifest's `description` (132 characters max). AMO
has its own Summary field (250 max), so paste it there too.

```
Overwrite and delete your Reddit comments and posts. Preview first, choose what to keep, and back up everything locally.
```

## Description

```
Redust removes your Reddit history from inside your own browser. It can overwrite your comments and then delete them, delete your posts, or overwrite your comments and leave them up.

NOTHING HAPPENS UNTIL YOU PRESS START
• Preview (a dry run) reads your history and lists exactly what would change, without changing anything. You can download the full list.
• Choose what to keep: only change items older than a number of days, keep anything with a score at or above a number, only change certain subreddits or never change others, and never touch specific links.

EVERY ORIGINAL IS BACKED UP FIRST
Before Redust edits or deletes anything, it saves the original in your browser. Download your backups as files from "Saved backups" in the Redust menu, and delete them whenever you like.

YOU CAN SEE WHAT IT'S DOING
The run page shows the item being worked on, before and after, a list of every item and what happened to it, and totals for changed, kept and failed. Pause, Stop and Download backup stay on screen for the whole run.

HOW TO USE IT
1. Log in to reddit.com.
2. Click the Redust icon in your toolbar and choose what to remove.
3. On the page that opens, set what to keep, press Preview to check, then press Start.

GOOD TO KNOW
• Reddit limits how quickly an account can make changes, so Redust makes about one change every 7 seconds, which is roughly 500 an hour. A large account can take several hours. Leave the tab open; you can pause and resume.
• Reddit shows at most about 1,000 items in any one list, so Redust works through several sort orders (new, hot, controversial) to reach as much of your history as it can.
• An overwritten comment gets a random sentence followed by "This comment was anonymized with the r/redust browser extension." Redust recognises comments it has already overwritten and doesn't overwrite them again.
• Deleting cannot be undone on Reddit. Your backups keep a copy of the text, but they can't put it back.

PRIVACY
Redust runs entirely in your browser and uses the Reddit session you're already logged in with. It has no servers, collects no data, and sends nothing anywhere except the requests to Reddit that do the work. Fonts and images ship inside the extension, so nothing loads from third parties.

PERMISSIONS
• Access to reddit.com: to read your history and edit or delete items with your session.
• Storage (unlimited): to keep backups in your browser, which can be large for big accounts.

Redust is not affiliated with or endorsed by Reddit.
```

## What's new in 2.0

For the "What's new" / release notes field (AMO "Release notes"; Edge and Chrome have no
separate field, so it can go at the top of the description if you want it seen).

```
Redust 2.0 is a rebuild:
• Preview (dry run): see exactly what would change before anything does.
• Filters: keep recent items, high-scoring items, chosen subreddits and specific links.
• Backups: every original is saved in your browser before it changes, and you can download it.
• Pause, Stop and live totals, plus a before-and-after view of the current item.
• Comments that were already overwritten aren't overwritten again.
• More reliable long runs: Reddit errors are retried instead of stopping the run.
• A new, clearer design for the menu, the run page and the backups page.
```

## Category and other fields

- Chrome category: Tools (Productivity also fits). AMO categories: Privacy & Security, Social & Communication.
- Chrome privacy practices: single purpose is "Remove the user's own Reddit comments and posts." Data
  usage: collects nothing; tick none of the data types and certify the three disclosures.
- Permission justifications (Chrome):
  - `storage`, `unlimitedStorage`: keeps backups of the user's original comments and posts locally until the user deletes them.
  - Host access to reddit.com: reads the user's own history and edits or deletes items through the user's logged-in session.
- AMO reviewer notes: the build is bundled and minified by webpack; the source is in
  `redust-<version>-src.zip`. Build with Node 22: `npm ci && npm run build`, output in `dist/`.
