export const PAGE_STYLE = `
:host { color-scheme: dark; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
.layer { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.grid { position: absolute; top: 0; bottom: 0; pointer-events: none; }
.columns { display: grid; }
.column { height: 100%; border-inline: 1px solid currentColor; background: currentColor; }
.ruler { position: absolute; pointer-events: none; }
.ruler-x { top: 0; left: 0; }
.ruler-y { top: 22px; left: 0; }
.picker { position: absolute; inset: 0; cursor: crosshair; pointer-events: auto; background: transparent; }

.box-margin {
  position: absolute;
  pointer-events: none;
  border: 1px dashed rgb(245 158 11 / 78%);
  background: rgb(245 158 11 / 16%);
}
.box-border {
  position: absolute;
  pointer-events: none;
  border: 1.5px solid #3b82f6;
  background: rgb(234 179 8 / 22%);
}
.box-padding {
  position: absolute;
  pointer-events: none;
  background: rgb(16 185 129 / 22%);
}
.box-content {
  position: absolute;
  pointer-events: none;
  background: rgb(59 130 246 / 24%);
}
.hover-target {
  position: absolute;
  pointer-events: none;
  border: 1.5px dashed #38bdf8;
  background: rgb(56 189 248 / 8%);
}

.guide { position: absolute; pointer-events: none; opacity: 0.65; }
.guide-x { left: 0; right: 0; border-top: 1px dashed #60a5fa; }
.guide-y { top: 0; bottom: 0; border-left: 1px dashed #60a5fa; }

.distances, .overflows { position: absolute; inset: 0; pointer-events: none; }
.distance-line {
  position: absolute;
  background: #f43f5e;
  pointer-events: none;
}
.distance-line--h { height: 1.5px; }
.distance-line--v { width: 1.5px; }
.distance-line--h::before,
.distance-line--h::after {
  content: "";
  position: absolute;
  top: -3px;
  width: 1.5px;
  height: 7.5px;
  background: #f43f5e;
}
.distance-line--h::before { left: 0; }
.distance-line--h::after { right: 0; }
.distance-line--v::before,
.distance-line--v::after {
  content: "";
  position: absolute;
  left: -3px;
  height: 1.5px;
  width: 7.5px;
  background: #f43f5e;
}
.distance-line--v::before { top: 0; }
.distance-line--v::after { bottom: 0; }
.distance-badge {
  position: absolute;
  transform: translate(-50%, -50%);
  padding: 2px 6px;
  border-radius: 4px;
  background: #e11d48;
  color: #fff;
  font: 600 10px/1.2 ui-monospace, "SF Mono", Menlo, monospace;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgb(0 0 0 / 32%);
}

.overflow-box {
  position: absolute;
  border: 2px dashed #f59e0b;
  background: rgb(245 158 11 / 14%);
  pointer-events: none;
}
.overflow-tag {
  position: absolute;
  top: 2px;
  right: 2px;
  padding: 2px 6px;
  border-radius: 4px;
  background: #b45309;
  color: #fff;
  font: 700 10px/1.2 ui-monospace, "SF Mono", Menlo, monospace;
  white-space: nowrap;
}

.hud {
  position: absolute;
  width: 268px;
  max-width: calc(100% - 16px);
  padding: 10px 12px;
  border: 1px solid #334155;
  border-radius: 10px;
  box-shadow: 0 10px 28px rgb(0 0 0 / 42%);
  background: #0f172a;
  color: #f1f5f9;
  font: 12px/1.45 ui-sans-serif, system-ui, sans-serif;
  pointer-events: none;
}
.hud-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 3px; }
.hud strong { color: #fff; font: 700 12.5px/1.3 ui-monospace, "SF Mono", Menlo, monospace; }
.hud .contrast-pill {
  padding: 1px 6px;
  border-radius: 999px;
  background: #1e293b;
  color: #7dd3fc;
  font: 600 10px/1.4 ui-monospace, "SF Mono", Menlo, monospace;
  white-space: nowrap;
}
.hud .values { display: block; color: #93c5fd; font: 600 11.5px/1.4 ui-monospace, "SF Mono", Menlo, monospace; font-variant-numeric: tabular-nums; }
.hud .spacing { display: block; color: #cbd5e1; font-size: 11px; margin-top: 3px; }
.hud .hint { display: block; color: #94a3b8; font-size: 10.5px; margin-top: 6px; border-top: 1px solid #1e293b; padding-top: 5px; }
`;
