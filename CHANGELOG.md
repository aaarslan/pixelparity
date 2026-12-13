# Changelog

All notable PixelParity changes are documented here.

## 3.1.0 — 2026-12-13

### Added

- Color-coded on-page Box Model overlay (margin, border, padding, content) paired with a visual nested Box Model diagram in the Layout panel
- Lock-and-measure element distance guides: lock an element and hover any neighbor to display live CSS-pixel spacing lines on the page
- Computed typography (`font-family`, `font-weight`, `letter-spacing`), `border-radius`, foreground/effective background color swatches, and local WCAG 2.1 AA/AAA contrast calculation
- 1-click Horizontal Overflow Highlighter in both Inspect and Layout to outline overflowing leaf elements directly on the page
- Locked-element PNG capture mode and Fit / 1:1 pixel zoom toggle on screenshot previews
- Live pointer-tracking hairlines on active CSS-pixel page rulers, grid color swatches, 4-column mobile preset, and live column-width readouts
- Stateless MV3 service worker supporting a direct live side-panel shortcut (`Alt+Shift+I`), optional 1-click side-panel toolbar behavior, and automatic side-panel reconnect when `activeTab` is re-granted
- In-panel Settings view, cross-surface `chrome.storage.onChanged` preference sync, and visible dismissible toast feedback across Popup and Side Panel

### Changed

- Redesigned Popup and Side Panel with a refined precision-instrument light/dark palette powered by `light-dark()` tokens, progressive `appearance: base-select`, animated `<details::details-content>` accordions, `:has(:checked)` controls, tabular monospace readouts, and improved typography scale
- Eliminated the artificial 650 ms pre-capture sleep before the first frame of idle captures while enforcing Chrome's `captureVisibleTab` quota across multi-frame runs
- Separated DOM read and write passes with main-thread yielding during full-page fixed/sticky preparation
- Added fallback active-tab resolution when the side panel is opened directly from Chrome's side-panel selector
- Consolidated Chrome Web Store metadata into `CHROMEWEBSTORE.md` and removed legacy v2 archives, unused binaries, and obsolete preview mocks

## 3.0.0 — 2026-11-11

### Added

- Toggleable column, square, and baseline grid overlays with configurable columns, gutters, margins, max width, spacing, color, and opacity
- CSS-pixel page rulers and click-to-hold element measurement inspection
- Local PNG capture for visible viewport, keyboard-adjustable visible region, and bounded full main document with preview, copy, save, and discard
- Deterministic Node-built-in ZIP packaging and allowlist verification

## 2.0.0 — 2026-07-18

### Added

- Compact Preact popup and tab-scoped live side panel with visibility-aware observation
- Layout/visual viewport, browser zoom, DPR, outer window, scrollbar, screen, document, typography, and media-environment metrics
- In-memory baseline comparison, built-in and custom breakpoint profiles, and JSON, CSS, Markdown, and TSV exports
- Light/dark/system themes, comfortable/compact density, and accessibility support

## 1.0.1 — 2025-08-22

- Corrected browser zoom detection and improved popup metrics behavior.
