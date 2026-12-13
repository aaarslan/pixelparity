# PixelParity Privacy Policy

Last updated: December 13, 2026  
Applies to: PixelParity 3.1.0

PixelParity helps you inspect and document website layouts. It has no accounts,
analytics, telemetry, advertising, tracking, external APIs, or developer-operated
servers. All processing happens locally on your device after you invoke PixelParity
for a tab.

## What PixelParity processes locally

| Feature | Information processed locally |
| --- | --- |
| Viewport inspection | Layout and visual viewport dimensions, browser zoom, DPR, screen dimensions, document size, typography, and browser-exposed media capabilities |
| Grids, rulers & overflow | Viewport/scroll coordinates, bounding rectangles of horizontally overflowing elements, and your active session guide settings |
| Element inspection | Selected element tag name, bounding rectangle, computed box model (margin, border, padding), gaps, border radius, typography, computed foreground/background colors, local WCAG contrast ratio, and pixel distances between boxes |
| Screenshots | Rendered website pixels from the viewport, selected region, locked element, or scrolled main document that you explicitly choose to capture |

Screenshots are a form of website-content processing even though they never leave
your device through PixelParity. They contain whatever is visibly rendered in the
chosen capture. Full-page capture temporarily scrolls the page and may adjust
sticky/fixed elements according to your selected option; PixelParity restores all
temporary changes when capture completes or stops.

Measurement records and text exports never include page URLs, page titles, element
text, attributes, form values, cookies, browsing history, or account identity.
PixelParity does not read cookies, authentication tokens, or browser history. It
uses transient tab and window identifiers only to keep tools attached to the tab you
invoked.

## What is stored and for how long

- **Measurements and baselines** stay in the memory of the open extension view and
  are never written to extension storage. Navigating to a new document, losing tab
  access, or closing the view clears them.
- **Overlay settings, overflow highlights, and element measurements** belong to the
  active tool session only and are never saved or synced. Ending the session removes
  page overlays and clears state.
- **Screenshots** remain in the side panel's memory for preview and export. They are
  never written to extension storage or sent to any server. Discarding, replacing, or
  closing the panel releases the preview. Saved files and copied images remain under
  your control.
- **Extension preferences** are saved in `chrome.storage.sync` (restricted to trusted
  extension contexts):
  - Theme (`system`, `light`, or `dark`)
  - Density (`comfortable` or `compact`)
  - Toolbar icon behavior (`popup` or `sidepanel`)
  - Active breakpoint profile and up to 10 custom breakpoint profiles
  - Preferred snapshot export format

Google may synchronize those preferences between signed-in Chrome browsers according
to your browser Sync settings. The PixelParity developer never receives your
preferences or account identity.

## Transmission, sharing, and exports

PixelParity makes no network requests, loads no remote code, and enforces
`connect-src 'none'` in its extension Content Security Policy. It does not sell,
share, or transfer user data to third parties or use it for advertising or lending.
Copy and save actions run only when you trigger them.

## Permissions

| Permission | Purpose |
| --- | --- |
| `activeTab` | Temporary, user-initiated access to inspect and capture the invoked tab |
| `scripting` | Inject packaged, isolated page helpers for measurements, overlays, overflow highlights, and capture |
| `storage` | Store only the extension preferences listed above |
| `sidePanel` | Display live tools and local screenshot previews beside the inspected page |

PixelParity requests no permanent host permissions, `tabs`, `history`, `identity`,
`downloads`, `clipboard`, or `debugger` permission. Chrome revokes temporary tab
access on cross-origin navigation or when the tab closes.

PixelParity's use of information received from Chrome APIs adheres to the Chrome Web
Store User Data Policy, including the Limited Use requirements.

## Your controls & contact

Turn off overlays or cancel captures at any time, close the panel to clear in-memory
data, adjust preferences in Settings, or uninstall PixelParity to remove its stored
preferences.

For privacy questions, contact **arslan.abdallah@gmail.com**. For security issues,
see [SECURITY.md](SECURITY.md).
