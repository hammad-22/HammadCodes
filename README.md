# Windows XP edition

Hammad Shahid's portfolio as an early-2000s desktop. It is the sequel to the Windows 98 edition, which is still in this repository's git history. Plain HTML, CSS and JavaScript modules: no framework, no build step, and nothing loaded from other servers. The Windows XP name and flag are used as a tribute and belong to Microsoft; this is not a Microsoft product. The icons, landscapes, sounds, music and games were made for this site.

## Run it on your computer

```sh
npm start          # then open http://localhost:8765
```

`npm start` only needs Python 3. Or build one file that opens with a double-click:

```sh
npm install && npm run bundle     # makes dist/Windows-XP-preview.html
npm run preload                   # after adding or removing a file in js/
```

`?open=resume` opens an app straight away and `?boot=skip` goes directly to the desktop.

## Tests

```sh
npm install && npx playwright install
npm run test:unit
npm run test:e2e                  # Chromium
npm run test:all-browsers         # Chromium, Firefox and WebKit (Safari's engine)
node tests/sim-pinball.mjs 60 random
```

Snapshot pictures differ between systems. On a new one, create them first with `npm run test:e2e -- visual --update-snapshots`.

## Where things are

| Path | What it holds |
| --- | --- |
| `js/content.js` | Every fact about Hammad. Change the resume here. |
| `js/core/` | Window manager, app registry, file system, sound, menus, dialogs, game rules |
| `js/shell/` | Boot, sign in, desktop, taskbar, Start menu, wallpaper, screen savers |
| `js/apps/` | One file per app or family of apps |
| `css/tokens.css` | Colors, sizes, timing and layers |
| `tests/` | Unit tests, browser tests and the pinball simulator |

To add an app, call `register({ id, name, icon, open(win, args) })` in `js/apps/` and import the file in `js/apps/index.js`. Put timers and listeners on `win.scope` so they stop when the window closes.

Files, settings and high scores are kept in the visitor's browser. Display Properties, Settings, Reset Windows clears them.
