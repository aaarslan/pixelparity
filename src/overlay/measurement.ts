import {
  compositeRgba,
  contrastGrade,
  contrastRatio,
  parseCssColor,
  rgbaToHex,
  type RgbaColor,
} from "../shared/contrast";
import type { BoxEdges, ElementMeasurement } from "../shared/overlay";

function pixels(value: string, nonNegative = false): number {
  const parsed = Number.parseFloat(value);
  const finite = Number.isFinite(parsed)
    ? Math.max(-10_000_000, Math.min(10_000_000, parsed))
    : 0;
  return nonNegative ? Math.max(0, finite) : finite;
}

function edges(
  style: CSSStyleDeclaration,
  prefix: "margin" | "padding" | "border",
): BoxEdges {
  const suffix = prefix === "border" ? "-width" : "";
  return ["top", "right", "bottom", "left"].map((side) =>
    pixels(style.getPropertyValue(`${prefix}-${side}${suffix}`), prefix !== "margin"),
  ) as BoxEdges;
}

function primaryFontFamily(raw: string): string {
  const first = raw
    .split(",")[0]
    ?.replaceAll(/["']/g, "")
    .replaceAll(/[^0-9a-zA-Z ._-]/g, "")
    .trim();
  return first ? first.slice(0, 48) : "system-ui";
}

function sanitizeRadius(raw: string): string {
  const clean = raw
    .trim()
    .replaceAll(/[^0-9a-zA-Z .%/-]/g, "")
    .slice(0, 48);
  return clean || "0px";
}

function sanitizeLetterSpacing(raw: string): string {
  const clean = raw
    .trim()
    .replaceAll(/[^0-9a-zA-Z .+-]/g, "")
    .slice(0, 24);
  return clean || "normal";
}

function effectiveBackground(element: Element): RgbaColor {
  const layers: RgbaColor[] = [];
  let node: Element | null = element;
  while (node && layers.length < 32) {
    const color = parseCssColor(window.getComputedStyle(node).backgroundColor);
    if (color && color.a > 0) {
      layers.push(color);
      if (color.a >= 1) break;
    }
    node = node.parentElement;
  }

  const rootScheme = window.getComputedStyle(document.documentElement).colorScheme;
  const prefersDark =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const canvasDark =
    rootScheme.includes("dark") && (!rootScheme.includes("light") || prefersDark);
  let base: RgbaColor = canvasDark
    ? { r: 18, g: 18, b: 18, a: 1 }
    : { r: 255, g: 255, b: 255, a: 1 };

  for (let index = layers.length - 1; index >= 0; index -= 1) {
    const layer = layers[index];
    if (layer) base = compositeRgba(layer, base);
  }
  return base;
}

export function measureElement(element: Element, locked: boolean): ElementMeasurement {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  const fontSize = pixels(style.fontSize, true);
  const fontWeight = /^\d+$/.test(style.fontWeight) ? style.fontWeight : "400";
  const background = effectiveBackground(element);
  const foreground = parseCssColor(style.color) ?? { r: 17, g: 24, b: 39, a: 1 };
  const compositedText =
    foreground.a < 1 ? compositeRgba(foreground, background) : foreground;
  const ratio = contrastRatio(compositedText, background);

  return {
    tag: element.tagName.toLowerCase().slice(0, 64),
    x: pixels(String(rect.x)),
    y: pixels(String(rect.y)),
    width: pixels(String(rect.width), true),
    height: pixels(String(rect.height), true),
    margin: edges(style, "margin"),
    padding: edges(style, "padding"),
    border: edges(style, "border"),
    rowGap: style.rowGap || "normal",
    columnGap: style.columnGap || "normal",
    fontSize,
    lineHeight: style.lineHeight === "normal" ? null : pixels(style.lineHeight, true),
    fontFamily: primaryFontFamily(style.fontFamily || ""),
    fontWeight,
    letterSpacing: sanitizeLetterSpacing(style.letterSpacing || "normal"),
    borderRadius: sanitizeRadius(style.borderRadius || "0px"),
    textColor: rgbaToHex(compositedText),
    backgroundColor: rgbaToHex(background),
    contrastRatio: ratio,
    contrastGrade: contrastGrade(ratio, fontSize, Number.parseInt(fontWeight, 10) || 400),
    display: style.display || "block",
    position: style.position || "static",
    boxSizing: style.boxSizing === "border-box" ? "border-box" : "content-box",
    locked,
  };
}

export interface OverflowBox {
  x: number;
  y: number;
  width: number;
  height: number;
  overflowPx: number;
}

export function findOverflowingElements(limit = 24): OverflowBox[] {
  const clientWidth = document.documentElement.clientWidth;
  if (!Number.isFinite(clientWidth) || clientWidth <= 0) return [];
  const candidates: { element: Element; box: OverflowBox }[] = [];
  const elements = document.querySelectorAll("body *");
  for (const element of elements) {
    if (
      !(element instanceof Element) ||
      element.closest("[data-pixelparity-overlay],[data-pixelparity-capture]")
    ) {
      continue;
    }
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    const rightOverflow = rect.right - clientWidth;
    const leftOverflow = -rect.left;
    const overflowPx = Math.max(rightOverflow, leftOverflow);
    if (overflowPx > 0.5) {
      candidates.push({
        element,
        box: {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          overflowPx: Math.round(overflowPx),
        },
      });
    }
  }
  // Prefer leaf-most offending nodes so a single overflowing child doesn't highlight every wrapper.
  const overflowingSet = new Set(candidates.map((item) => item.element));
  const leaves = candidates.filter(({ element }) => {
    for (const other of overflowingSet) {
      if (other !== element && element.contains(other)) return false;
    }
    return true;
  });
  return (leaves.length > 0 ? leaves : candidates).slice(0, limit).map((item) => item.box);
}
