# Security Policy

## Supported versions

Security fixes are developed on `main` and shipped in the next Chrome Web Store
release. Always use the latest published version.

## Reporting a vulnerability

Email **arslan.abdallah@gmail.com** privately with:

- Affected PixelParity and Chrome versions
- Minimal reproduction steps or proof of concept
- Observed impact and any suggested mitigation

Please avoid posting exploitable details in public issues before a fix is released.

## Security architecture

PixelParity uses Manifest V3 with four minimal permissions (`activeTab`, `scripting`,
`storage`, `sidePanel`), a stateless event-driven service worker, and zero host
permissions, externally connectable endpoints, web-accessible resources, or remote
code.

- **Network isolation:** The extension CSP enforces `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'`.
- **Isolated page helpers:** All injected scripts run in isolated worlds on demand
  with validated message contracts. Visual overlays render inside closed Shadow DOM
  roots without mutating page layout.
- **Privacy-bounded inspection:** Element inspection extracts only bounded computed
  layout, typography, and color properties — never DOM text, attributes, form values,
  or URLs. Page-derived values are rendered exclusively as text.
- **Bounded capture:** Captures are serialized with `navigator.locks`, rate-limited
  to Chrome's quota, capped at 48 MP / 32,760 px / 40 frames, aborted on tab, window,
  viewport, or zoom drift, and automatically restore temporary page changes.
- **Trusted storage:** Preferences use `chrome.storage.sync` restricted to
  `TRUSTED_CONTEXTS`; measurements, baselines, and screenshots stay in memory only.
