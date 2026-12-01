# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Reddit account holders who want some or all of their post and comment history gone. No single situation dominates, so the UI serves all of them:
- people leaving Reddit who wipe the whole account in one long run;
- privacy-minded people who want old history gone but may keep the account;
- regular users who periodically tidy up old or low-score items using the filters.

They are usually anxious about irreversibility and need to trust what the tool is about to do before pressing Start.

## Product Purpose

A browser extension (Chrome, Edge, Firefox; Manifest V3) that overwrites comments with replacement text and then deletes them, deletes posts, or only edits comments. It runs in the user's own logged-in Reddit session. Success: the user's chosen history is gone, nothing outside their filters was touched, and they had a backup the whole time.

## Positioning

Runs entirely in the user's browser against their own session. Nothing is uploaded anywhere, and every original is backed up locally before it is changed. A Preview (dry run) shows exactly what would change before anything happens.

## Operating Context

- Entry is the toolbar popup. The user picks a mode: edit all comments, overwrite and delete all comments, or delete all posts. The popup also opens Saved backups.
- The run page is injected into a reddit.com URL and opened only from the popup, using a one-time launch token; links to it from anywhere else are ignored.
- A run is long. Reddit rate limits force about one action every 7 seconds, and Reddit doesn't report item counts, so there is no time-remaining estimate. Users leave the tab open, pause, stop, and come back.
- Backups stay in extension storage until the user deletes them and download as files. A file downloads when a run ends only if the user ticks that option (off by default, remembered).

## Capabilities and Constraints

- Filters: minimum age in days, keep items at or above a score, only/never these subreddits, never these specific links or IDs.
- Preview (dry run): reads the history without changing it and shows a sample plus a downloadable full list.
- Live stats: done, kept or skipped, failed, deleted without overwrite, elapsed, time per item.
- Run controls: pause, stop, download backup.
- The run page renders inside reddit.com's document, so its styles are injected and must hold up against the host page.
- No network calls other than to Reddit. No remote fonts or assets that would leak usage to third parties.

## Brand Commitments

- Name: Redust, with the lowercase "redust" wordmark.
- Logo and mascot are binding: the blue cloud character holding a broom, outlined in dark navy (`redust_logo.png`, `src/static_resources/icons/`).

## Evidence on Hand

- Logo: `redust_logo.png`. Icons: 16/48/128 px plus a 440×280 promo tile.
- No user counts, testimonials or reviews exist. Do not invent any.

## Product Principles

1. Nothing happens until the user presses Start, and the UI makes that obvious.
2. Show what will happen and what is happening: preview, live counts, the current item before→after.
3. Safety is visible: backups, pause and stop are always in reach.
4. Calm over spectacle during a run that can last hours.
5. Local and private; nothing leaves the browser except requests to Reddit.
