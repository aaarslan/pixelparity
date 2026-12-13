# Chrome Web Store Listing — PixelParity — Layout, Grid & Capture

> Last Updated: 2026-12-13  
> Item ID: `imkeldjbndhihjcniafdolkhcfbkglfd`  
> Listing URL: https://chromewebstore.google.com/detail/imkeldjbndhihjcniafdolkhcfbkglfd

## Store Listing

**Extension Name**
PixelParity — Layout, Grid & Capture

**Short Description**
Inspect responsive layouts, box models, contrast, grids, rulers, and local PNG screenshots in one tab-scoped panel.

**Detailed Description**
Inspect responsive layouts, verify alignment and spacing, check color contrast, and capture local PNG screenshots directly beside any webpage.

PixelParity brings viewport measurements, layout grids, box-model inspection, distance guides, contrast checks, and local screenshots into one focused toolkit for frontend developers, designers, and QA engineers.

KEY FEATURES

Live Responsive Inspection
• Track layout and visual viewports, Chrome tab zoom, device pixel ratio, aspect ratio, scrollbar size, document bounds, typography, and media environment live.
• Detect horizontal overflow instantly and highlight overflowing elements directly on the page with one click.
• Save an in-memory baseline snapshot and watch live pixel, zoom, and breakpoint deltas as you resize.
• Switch between PixelParity Classic, Tailwind-style, or up to 10 custom breakpoint profiles.

Layout Grids, Rulers & Element Inspection
• Overlay configurable column, square, and baseline grids with quick presets, live column-width readouts, color swatches, and adjustable opacity.
• Display document-anchored CSS-pixel rulers with real-time pointer tracking hairlines.
• Hover any element for a color-coded margin, border, padding, and content box-model overlay plus typography and local WCAG AA/AAA color contrast ratios.
• Click an element to lock it, then hover neighboring elements to measure exact CSS-pixel distances between boxes.
• Press Escape to exit picking, or Escape again to clear all active guides.

Local PNG Screenshots
• Capture the visible viewport, a draggable and keyboard-adjustable region, the locked element, or the full main document.
• Preview captures at Fit or 1:1 pixel zoom before saving or copying the PNG.
• Choose whether to include layout overlays and whether to clean up fixed and sticky bars during full-page scrolling.
• Cancel at any time; temporary scroll and style adjustments are restored automatically.

Developer Exports & Workflow
• Copy snapshots as JSON, CSS variables, Markdown, or TSV, download JSON locally, or copy an issue-ready baseline comparison report.
• Open the compact popup for an instant check, jump into the live side panel with Alt+Shift+I, or switch the toolbar icon to open the side panel directly in one click.
• Customize light, dark, or system themes and comfortable or compact spacing right from the popup or side panel.

HOW TO USE
1. Open any webpage and click PixelParity in the Chrome toolbar (Alt+Shift+V), or press Alt+Shift+I to open the live side panel directly.
2. Check live viewport, zoom, DPR, overflow, and breakpoint ranges in Inspect, or set a baseline before resizing.
3. Open Layout to toggle grids, rulers, overflow highlights, and element box-model, distance, and contrast inspection.
4. Open Capture to take a local viewport, region, locked-element, or full-page PNG screenshot.
5. Open Profiles to manage custom breakpoints, or Export to copy structured measurements and issue reports.

PRIVACY
PixelParity has no accounts, analytics, telemetry, ads, or remote servers. All measurements, overlays, contrast calculations, and screenshots are processed locally on your device after you invoke PixelParity for a tab. Screenshots remain in memory until discarded, replaced, or the panel closes, and are never uploaded. Measurement exports exclude page URLs, page titles, element text, form values, and browsing history. Only your extension preferences (theme, density, toolbar behavior, breakpoint profiles, and default export format) may sync across your signed-in browsers through Chrome Sync.

PERMISSIONS
• Access the active tab when invoked — enables live layout inspection, alignment guides, element measurement, and user-requested screenshots without permanent access to every website.
• Run packaged page helpers — draws isolated grids, rulers, box models, overflow highlights, and region selection inside the active tab on demand.
• Storage — saves your display, toolbar, export, and breakpoint profile preferences.
• Side panel — displays the live toolkit and screenshot previews alongside the page you are inspecting.

PRACTICAL LIMITS
Chrome restricts extensions on browser pages (chrome://), the Chrome Web Store, and some built-in viewers. Re-invoke PixelParity from the toolbar or press Alt+Shift+I after navigating to a different website to restore temporary access. Full-page capture scrolls the main document and is bounded to 48 megapixels, 32,760 pixels per side, and 40 frames. Requires Chrome 116 or newer.

SUPPORT
Questions or bug reports: https://github.com/aaarslan/pixelparity/issues
Privacy policy: https://github.com/aaarslan/pixelparity/blob/main/PRIVACY.md

Version 3.1.0 — Added color-coded box-model overlays, lock-and-measure element distances, typography and WCAG contrast inspection, 1-click horizontal overflow highlighting, locked-element PNG capture, 1:1 screenshot preview zoom, direct side-panel shortcut and 1-click toolbar mode, in-panel settings, and a refreshed light and dark UI.

**Category**
Developer Tools

**Single Purpose**
Inspect and document website responsive layouts, alignment, spacing, contrast, and local screenshots for the active tab on demand.

**Primary Language**
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
| --- | --- | --- | --- |
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `assets/icons/icon128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 PNG | ✅ Ready | `store/assets/screenshots/01-inspect.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `store/assets/screenshots/02-layout-grid.png` |
| Screenshot 3 [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `store/assets/screenshots/03-element-inspection.png` |
| Screenshot 4 | 1280×800 PNG | ✅ Ready | `store/assets/screenshots/04-capture.png` |
| Screenshot 5 | 1280×800 PNG | ✅ Ready | `store/assets/screenshots/05-compare-export.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 PNG | ✅ Ready | `store/assets/promos/small-tile-440x280.png` |
| Marquee Promo Tile | 1400×560 PNG | ✅ Ready | `store/assets/promos/marquee-1400x560.png` |

### Screenshot Notes
1. `01-inspect.png` — Live responsive viewport, zoom, DPR, breakpoint rail, overflow check, and baseline controls beside a real page.
2. `02-layout-grid.png` — 12-column overlay with live column-width readout, swatches, and document-anchored rulers with pointer tracking.
3. `03-element-inspection.png` — Color-coded Box Model overlay, 24 px redline distance guide to neighboring element, nested Box Model diagram, typography, and WCAG AAA contrast badge.
4. `04-capture.png` — Local viewport PNG preview with Fit / 1:1 toggle, pixel/DPR metadata, Save PNG, Copy PNG, and Discard actions.
5. `05-compare-export.png` — Structured JSON, CSS variables, Markdown, TSV exports and issue-ready baseline comparison report.

## Permissions Justification

| Permission | Type | Justification |
| --- | --- | --- |
| `activeTab` | permissions | Grants temporary, user-initiated access to the active tab when the user clicks the PixelParity toolbar icon or presses its keyboard shortcut. Used for live viewport metrics, alignment overlays, element geometry/contrast inspection, and user-triggered `captureVisibleTab` screenshots without requesting permanent host permissions. |
| `scripting` | permissions | Injects packaged, isolated page helpers (`bridge.js`, `overlay.js`, `capture-bridge.js`) into the invoked tab on demand to read layout metrics, render non-intrusive Shadow DOM grids/rulers/box models/overflow highlights, and coordinate region selection and full-page scrolling cleanup. No remote code is loaded or executed. |
| `storage` | permissions | Persists user preferences only (theme, density, toolbar icon click behavior, preferred export format, and up to 10 custom breakpoint profiles) in `chrome.storage.sync` with `TRUSTED_CONTEXTS` access. No measurements, baselines, overlay state, or screenshots are written to storage. |
| `sidePanel` | permissions | Renders the tab-scoped live inspector, layout overlay controls, element box-model/contrast card, and local screenshot preview alongside the inspected webpage. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** Yes (local Website content processing for screenshots and computed element layout/style inspection; preferences stored in Chrome Sync)

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
| --- | --- | --- | --- | --- |
| Personally identifiable info | No | No | — | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | No | No | — | No |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | No | No | — | No |
| User activity | No | No | — | No |
| Website content | Yes (local only) | No (processed in local memory only; never uploaded by PixelParity) | User-requested local PNG screenshots and computed CSS layout/color/contrast inspection on the active tab | No |

*Note on preferences:* Theme, density, toolbar icon behavior, breakpoint profiles, and default export format are stored via `chrome.storage.sync` and may synchronize across the user's signed-in Chrome browsers according to their Google account settings. No developer server receives any data.

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

### Remote Code
**No, I am not using remote code.** All JavaScript and CSS are bundled inside the package, and the extension CSP enforces `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'none'`.

## Privacy Policy

**Privacy Policy URL**
https://github.com/aaarslan/pixelparity/blob/main/PRIVACY.md

## Distribution

**Visibility**: Public  
**Regions**: All regions

## Developer Info

**Publisher Name**: aaarslan  
**Contact Email**: arslan.abdallah@gmail.com  
**Support URL**: https://github.com/aaarslan/pixelparity/issues  
**Homepage URL**: https://github.com/aaarslan/pixelparity

## Version History

| Version | Date | Changes | Status |
| --- | --- | --- | --- |
| 3.1.0 | 2026-12-13 | Box-model page & panel overlays, lock-and-measure element distances, typography & WCAG contrast inspection, 1-click overflow highlighter, locked-element PNG capture, 1:1 preview zoom, direct side-panel shortcut (`Alt+Shift+I`) & 1-click toolbar mode, in-panel settings, visible feedback toasts, stateless MV3 service worker, faster captures, refreshed machined-sapphire logo & studio visuals, and modern light/dark UI redesign. | Submitted (Pending review) |
| 3.0.0 | 2026-11-11 | Layout grids, rulers, element inspection, and local PNG screenshots in the tab-scoped side panel. | Published |

## Review Notes

### Reviewer Testing Steps
No account, sign-in, server, API key, or payment is required.
1. Open any standard HTTPS website and click **PixelParity** in the Chrome toolbar (`Alt+Shift+V`), or press `Alt+Shift+I` to open the live side panel directly.
2. In **Inspect**, resize the window or change Chrome zoom (e.g., 125%), set a baseline to view live deltas, and test **Highlight overflowing elements** if horizontal overflow occurs.
3. In **Layout**, toggle **Grid overlay** (`12 col`, `4 col`, `8 px grid`, `4 px base`), **Page rulers**, and **Overflow highlight**. Click **Pick an element**, hover elements for the box-model overlay and WCAG contrast readout, click to lock an element, then hover a neighboring element to see live pixel distance guides. Press `Escape` once to exit picking and `Escape` again to clear guides.
4. In **Capture**, test **Viewport**, **Select region** (drag or arrows + Enter/Escape), **Locked element** (when an element is locked), and **Full page** (plus cancellation). Toggle **Fit / 1:1 px** on the preview and test Save PNG, Copy PNG, and Discard.
5. Open **Settings** (gear icon in either popup or side panel) to test Theme, Density, and **Toolbar icon click** (`Open quick popup` vs `Open live side panel directly`) syncing across views.
6. Navigate to `chrome://settings` to confirm the protected-page message appears cleanly without errors.

### Known Limitations
- Chrome blocks extension access on `chrome://`, Chrome Web Store, and some built-in viewers.
- Cross-origin navigation ends temporary `activeTab` access; clicking PixelParity in the toolbar or pressing `Alt+Shift+I` restores access and automatically reconnects an open side panel.
- Full-page capture scrolls the main document and is capped at 48 MP, 32,760 px per dimension, and 40 frames.
