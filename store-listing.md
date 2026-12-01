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

- Privacy policy URL (all three stores): https://github.com/jerielbenavides/redust/blob/master/PRIVACY.md

- Chrome category: Tools (Productivity also fits). AMO categories: Privacy & Security, Social & Communication.
- Chrome privacy practices: single purpose is "Remove the user's own Reddit comments and posts." Data
  usage: collects nothing; tick none of the data types and certify the three disclosures.
- Permission justifications (Chrome): paste each block into its field.

### Host permission (reddit.com)

```
Redust deletes and overwrites the user's own Reddit comments and posts, at the user's request. It has to run on reddit.com so that its requests use the session the user is already logged in with. Redust never sees or stores the user's password.
The content script runs on one page only: www.reddit.com/redust/, which opens when the user starts a run from the extension's popup. It does not run on, read or change any other Reddit page.
On that page it reads the user's own comment and post history, and edits or deletes only the items the user chose. It sends requests only to reddit.com and nothing to any other server.
```

### storage

```
Redust uses chrome.storage.local to save, on the user's own device:
1. A backup of each of the user's Reddit comments and posts, saved before Redust edits or deletes it, so the user can download their originals afterwards from the "Saved backups" page.
2. The user's filter settings (age, score, subreddits and links to keep), so they don't have to re-enter them.
3. A one-time launch token, so the run page only opens when the user starts it from the extension's popup.
Nothing in storage is sent anywhere. Backups stay until the user deletes them.
```

### unlimitedStorage

```
Backups can be larger than the default 10 MB storage limit. A long-time Reddit user can have thousands of comments and posts, and Redust saves the full original text of each one before changing it. Without unlimitedStorage, saving a backup could fail partway through a run, and the user would lose originals that had already been deleted from Reddit. The data stays on the user's device, and the user can delete it at any time from the "Saved backups" page.
```
- AMO reviewer notes: the build is bundled and minified by webpack; the source is in
  `redust-<version>-src.zip`. Build with Node 22: `npm ci && npm run build`, output in `dist/`.
