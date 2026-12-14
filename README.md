# PixelParity — Layout, Grid & Capture

**Inspect the layout. Check the alignment. Capture the evidence.**

PixelParity is a local-first Chrome extension for frontend developers, designers, and
QA engineers. Bring live responsive metrics, alignment grids, box-model inspection,
distance guides, WCAG contrast checks, overflow highlighting, and local PNG
screenshots into one tab-scoped side panel.

[Chrome Web Store](https://chromewebstore.google.com/detail/imkeldjbndhihjcniafdolkhcfbkglfd)
· [Privacy](PRIVACY.md) · [Changelog](CHANGELOG.md)
· [Report an issue](https://github.com/aaarslan/pixelparity/issues)

![PixelParity — Inspect. Align. Capture.](store/assets/promos/marquee-1400x560.png)

## Features

| Tool | What it does |
| --- | --- |
| **Live inspection** | Track layout and visual viewports, browser zoom, DPR, aspect ratio, scrollbar size, document extent, typography, and media capabilities in real time. |
| **Overflow highlighter** | Spot horizontal overflow immediately and outline offending leaf elements on the page with one click. |
| **Grid overlays & rulers** | Toggle column, square, and baseline grids with presets, live column-width readouts, color swatches, opacity control, and document-anchored CSS-pixel rulers with pointer tracking. |
| **Box model, distances & contrast** | Hover any element for color-coded margin/border/padding/content overlays, typography, and local WCAG AA/AAA contrast ratios. Click to lock and hover neighboring elements for live CSS-pixel distance guides. |
| **Local PNG capture** | Capture the visible viewport, a draggable/keyboard-adjustable region, a locked element, or the full main document. Preview at Fit or 1:1 px, then save or copy PNG. |
| **Baseline comparison & exports** | Hold a baseline in memory to watch live deltas, switch built-in or custom breakpoint profiles (up to 10), and export JSON, CSS variables, Markdown, TSV, or issue-ready Markdown reports. |

## Shortcuts & workflow

- **`Alt+Shift+V`** — Open PixelParity (compact popup by default, or live side panel directly if configured in Settings).
- **`Alt+Shift+I`** — Open the live side panel directly for the active tab.
- **`Escape`** — Exit element picking; press **`Escape`** again to clear active grids, rulers, and overflow highlights.
- **Region capture** — Drag to size, **Arrow keys** to move, **Shift + Arrows** to resize, **Enter** to capture, **Escape** to cancel.

Customize shortcuts anytime at `chrome://extensions/shortcuts`.

## Local by design

PixelParity has no accounts, analytics, telemetry, ads, remote code, or network
requests (`connect-src 'none'`). It runs only after you invoke it on a tab.

- Measurements, baselines, overlays, and screenshot previews stay in memory only.
- Measurement exports exclude page URLs, titles, element text, form values, and browsing history.
- Only extension preferences (theme, density, toolbar behavior, breakpoint profiles, and default export format) are stored in `chrome.storage.sync` (`TRUSTED_CONTEXTS`).

### Four minimal permissions

| Permission | Purpose |
| --- | --- |
| `activeTab` | Temporary, user-initiated access to the invoked tab, including requested screenshots |
| `scripting` | Inject packaged, isolated helpers for metrics, overlays, overflow highlights, and capture |
| `storage` | Save extension preferences only |
| `sidePanel` | Keep the live toolkit beside the inspected page |

No host permissions, `tabs`, `history`, `downloads`, `clipboard`, or `debugger` permission is requested.

## Development

Requires **Chrome 116+** and **Node.js 22.12+**.

```bash
npm ci
npm run build
```

Load `dist/` via `chrome://extensions` → **Developer mode** → **Load unpacked**.

### Verification & packaging

```bash
npm run check           # format, lint, typecheck, unit/component/axe tests, deterministic ZIP, audit
npm run test:e2e        # packaged extension E2E in real Chrome (set PIXELPARITY_HEADLESS=1 for headless)
npm run assets:brand    # generate 16, 32, 48, and 128 px icons from assets/brand/pixelparity-mark.svg
npm run assets:promos   # generate 440×280 and 1400×560 promotional tiles
npm run assets:store    # generate all 5 real-extension 1280×800 store screenshots
```

### Architecture

| Directory | Responsibility |
| --- | --- |
| `src/background` | Stateless MV3 service worker for shortcuts and toolbar behavior |
| `src/popup` | Compact on-demand snapshot and quick actions |
| `src/sidepanel` | Tab-scoped live inspector, settings, baseline, and tool navigation |
| `src/bridge` | Isolated live page metrics observer |
| `src/overlay` | Shadow DOM grids, rulers, box model, distance guides, contrast, and overflow highlights |
| `src/capture` | Region picker, batched full-page prep, bounded stitching, and page cleanup |
| `src/shared` | Validated contracts, contrast math, profiles, storage, formatting, and exports |
| `src/components` | Shared Preact UI components |

## Practical limits

- Chrome protects `chrome://`, Chrome Web Store, and some built-in viewers. Re-invoke PixelParity from the toolbar or press `Alt+Shift+I` after cross-origin navigation to restore temporary access.
- Full-page capture scrolls the main document and is capped at **48 MP**, **32,760 px per side**, and **40 frames**. Nested scrollers, virtualized lists, and pinch zoom are unsupported for full-page capture.
- Element inspection operates in the main document and does not traverse cross-origin iframes or closed shadow roots.

Created by **Abdallah Arslan** · [MIT License](LICENSE) · [Security](SECURITY.md)
