export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export type ContrastGrade = "AAA" | "AA" | "AA Large" | "Fail";

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function clampAlpha(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function parseCssColor(value: string): RgbaColor | null {
  const normalized = value.trim().toLowerCase();
  if (!normalized || normalized === "transparent") return { r: 0, g: 0, b: 0, a: 0 };

  const rgbMatch = normalized.match(
    /^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/,
  );
  if (rgbMatch) {
    const channel = (raw: string) =>
      raw.endsWith("%")
        ? clampChannel((Number.parseFloat(raw) / 100) * 255)
        : clampChannel(Number.parseFloat(raw));
    const alphaRaw = rgbMatch[4];
    const alpha =
      alphaRaw === undefined
        ? 1
        : alphaRaw.endsWith("%")
          ? clampAlpha(Number.parseFloat(alphaRaw) / 100)
          : clampAlpha(Number.parseFloat(alphaRaw));
    return {
      r: channel(rgbMatch[1] ?? "0"),
      g: channel(rgbMatch[2] ?? "0"),
      b: channel(rgbMatch[3] ?? "0"),
      a: alpha,
    };
  }

  const srgbMatch = normalized.match(
    /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\)$/,
  );
  if (srgbMatch) {
    const alphaRaw = srgbMatch[4];
    const alpha =
      alphaRaw === undefined
        ? 1
        : alphaRaw.endsWith("%")
          ? clampAlpha(Number.parseFloat(alphaRaw) / 100)
          : clampAlpha(Number.parseFloat(alphaRaw));
    return {
      r: clampChannel(Number.parseFloat(srgbMatch[1] ?? "0") * 255),
      g: clampChannel(Number.parseFloat(srgbMatch[2] ?? "0") * 255),
      b: clampChannel(Number.parseFloat(srgbMatch[3] ?? "0") * 255),
      a: alpha,
    };
  }

  return null;
}

export function compositeRgba(foreground: RgbaColor, background: RgbaColor): RgbaColor {
  const outAlpha = foreground.a + background.a * (1 - foreground.a);
  if (outAlpha <= 0) return { r: 255, g: 255, b: 255, a: 1 };
  const blend = (fg: number, bg: number) =>
    clampChannel((fg * foreground.a + bg * background.a * (1 - foreground.a)) / outAlpha);
  return {
    r: blend(foreground.r, background.r),
    g: blend(foreground.g, background.g),
    b: blend(foreground.b, background.b),
    a: clampAlpha(outAlpha),
  };
}

export function rgbaToHex(color: RgbaColor): string {
  const hex = (channel: number) => clampChannel(channel).toString(16).padStart(2, "0");
  return `#${hex(color.r)}${hex(color.g)}${hex(color.b)}`;
}

export function relativeLuminance(color: RgbaColor): number {
  const linearize = (channel: number) => {
    const normalized = clampChannel(channel) / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * linearize(color.r) + 0.7152 * linearize(color.g) + 0.0722 * linearize(color.b)
  );
}

export function contrastRatio(foreground: RgbaColor, background: RgbaColor): number {
  const blendedForeground =
    foreground.a < 1 ? compositeRgba(foreground, background) : foreground;
  const lumA = relativeLuminance(blendedForeground);
  const lumB = relativeLuminance(background);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function contrastGrade(
  ratio: number,
  fontSizePx: number,
  fontWeight: number,
): ContrastGrade {
  const isLarge = fontSizePx >= 24 || (fontSizePx >= 18.66 && fontWeight >= 700);
  if (ratio >= (isLarge ? 4.5 : 7)) return "AAA";
  if (ratio >= (isLarge ? 3 : 4.5)) return "AA";
  if (!isLarge && ratio >= 3) return "AA Large";
  return "Fail";
}
