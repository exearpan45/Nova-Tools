# NOVA Float — browser extension (preview)

NOVA Float is a lightweight Manifest V3 extension that opens a small productivity panel on the active website after the user explicitly clicks **Launch on this page**.

## Included mini-apps

- Quick Calculator — arithmetic with parentheses and keyboard-friendly input.
- Focus Timer — 5, 15 and 25 minute presets.
- Quick Notes — one note saved in `chrome.storage.local` on this browser.
- Unit Converter — common distance, mass and temperature conversions.
- Stopwatch — elapsed-time tracking.

## Privacy and permissions

The extension requests only:

- `activeTab`: temporary access to the tab after the user invokes the extension.
- `scripting`: inject the local Float interface into that active tab.
- `storage`: save the user's note locally in extension storage.

There are no host-wide website permissions, remote scripts, analytics, accounts, or network calls. The injected interface uses a closed Shadow DOM to keep its styles separate from the website. It does not inspect, collect, or transmit page content.

The extension cannot run on browser-internal pages (such as `chrome://`), the Chrome Web Store, or other browser-restricted pages. Mobile browser extension support varies; this initial build targets desktop Chromium browsers.

## Install locally (developer mode)

1. Download or clone the NOVA Tools repository.
2. Open `chrome://extensions` in Chrome or `brave://extensions` in Brave.
3. Turn on **Developer mode**.
4. Select **Load unpacked**.
5. Choose the repository's `extension/` folder.
6. Pin NOVA Float, open a normal website, click the extension, then click **Launch on this page**.

For Microsoft Edge, use `edge://extensions` and the same Developer mode / Load unpacked flow.

## Project layout

- `manifest.json` — Manifest V3 metadata and minimal permissions.
- `popup.html`, `popup.css`, `popup.js` — extension action popup.
- `content.js` — isolated floating panel and mini-app logic.

This extension is intentionally self-contained and does not modify the NOVA website build, existing tools, products, routes, or database. Website integration is a later, separate phase.

## Current limitations

- The timer runs while the page context is active; browser throttling can affect countdown precision in background tabs.
- Notes are local to the browser profile and are not synced to NOVA accounts.
- The initial version supports one floating panel per page.
- Browser-specific restrictions may prevent injection on protected pages.
