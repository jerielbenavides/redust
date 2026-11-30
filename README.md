<p align="center">
  <img src="src/static_resources/icons/icon440X280.png" alt="Redust Logo">
</p>

# Redust

Browser Extension that automates api requests to overwrite & delete comments, delete posts on reddit.

## Downloads



## Requirements

1. [node](https://www.npmjs.com/get-npm)
1. [npm](https://www.npmjs.com/get-npm)

## Setup

    npm install

## Build

    npm run build

## Load Extension in Chromium

1. navigate to `chrome://extensions/`
1. enable the Developer Mode toggle in the upper right corner
1. click `[Load unpacked extension..]`
1. navigate to `/dist` and click select.

## Load Extension in Firefox

1. navigate to `about:debugging#/runtime/this-firefox`
1. click `[Load Temporary Add-on]`
1. navigate to `/dist` and click select.


## Release

1. Bump `version` in `package.json` (copied into the manifest at build time; stores reject non-increasing versions).
1. `npm run package` — typechecks, tests, builds and writes to `release/`:
    - `redust-<version>.zip` — upload to the Chrome Web Store, Edge Add-ons and addons.mozilla.org.
    - `redust-<version>-src.zip` — source archive of `HEAD` for the AMO source-code review (build with Node 22: `npm ci && npm run build`, output in `dist/`).

Use `npm run dev` for a watch build with inline source maps.
