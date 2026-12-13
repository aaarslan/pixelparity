import {
  columnGeometry,
  formatMeasurement,
  gridOffset,
  type DistanceGuide,
  type ElementMeasurement,
  type OverlaySettings,
  type RectBox,
} from "../shared/overlay";
import type { OverflowBox } from "./measurement";
import { PAGE_STYLE } from "./page-style";

function node<T extends keyof HTMLElementTagNameMap>(
  tag: T,
  className: string,
): HTMLElementTagNameMap[T] {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

function setRect(
  element: HTMLElement,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
  element.style.width = `${Math.max(0, width)}px`;
  element.style.height = `${Math.max(0, height)}px`;
}

export class OverlayRenderer {
  readonly host = document.createElement("pixelparity-overlay");
  readonly picker = node("div", "picker");
  private readonly grid = node("div", "grid");
  private readonly horizontal = node("canvas", "ruler ruler-x");
  private readonly vertical = node("canvas", "ruler ruler-y");
  private readonly boxMargin = node("div", "box-margin");
  private readonly boxBorder = node("div", "box-border");
  private readonly boxPadding = node("div", "box-padding");
  private readonly boxContent = node("div", "box-content");
  private readonly hoverTarget = node("div", "hover-target");
  private readonly distances = node("div", "distances");
  private readonly overflows = node("div", "overflows");
  private readonly guideX = node("div", "guide guide-x");
  private readonly guideY = node("div", "guide guide-y");
  private readonly hud = node("div", "hud");
  private readonly hudTop = node("div", "hud-top");
  private readonly heading = node("strong", "");
  private readonly contrastPill = node("span", "contrast-pill");
  private readonly values = node("span", "values");
  private readonly spacing = node("span", "spacing");
  private readonly hint = node("span", "hint");
  private gridKey = "";

  constructor() {
    this.host.setAttribute("data-pixelparity-overlay", "");
    this.host.setAttribute("aria-hidden", "true");
    this.host.style.cssText =
      "all:initial!important;display:block!important;position:fixed!important;inset:0!important;width:100%!important;height:100%!important;z-index:2147483646!important;pointer-events:none!important;contain:strict!important;isolation:isolate!important;";
    const shadow = this.host.attachShadow({ mode: "closed" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(PAGE_STYLE);
    shadow.adoptedStyleSheets = [sheet];
    const layer = node("div", "layer");
    this.hudTop.append(this.heading, this.contrastPill);
    this.hud.append(this.hudTop, this.values, this.spacing, this.hint);
    layer.append(
      this.grid,
      this.overflows,
      this.picker,
      this.guideX,
      this.guideY,
      this.boxMargin,
      this.boxBorder,
      this.boxPadding,
      this.boxContent,
      this.hoverTarget,
      this.distances,
      this.horizontal,
      this.vertical,
      this.hud,
    );
    shadow.append(layer);
    document.documentElement.append(this.host);
  }

  elementAt(x: number, y: number): Element | null {
    this.picker.style.pointerEvents = "none";
    const element = document.elementFromPoint(x, y);
    this.picker.style.pointerEvents = "auto";
    return element === this.host ? null : element;
  }

  render(
    settings: OverlaySettings,
    measurement: ElementMeasurement | null,
    extras: {
      pointer?: { x: number; y: number } | null;
      compareRect?: RectBox | null;
      distanceGuides?: DistanceGuide[];
      overflowBoxes?: OverflowBox[];
    } = {},
  ): void {
    this.renderGrid(settings);
    this.picker.hidden = !settings.inspect;
    this.horizontal.hidden = !settings.rulers;
    this.vertical.hidden = !settings.rulers;
    if (settings.rulers) this.renderRulers(extras.pointer ?? null);

    const hasMeasurement = settings.inspect && measurement !== null;
    for (const element of [
      this.boxMargin,
      this.boxBorder,
      this.boxPadding,
      this.boxContent,
      this.guideX,
      this.guideY,
      this.hud,
    ]) {
      element.hidden = !hasMeasurement;
    }
    if (hasMeasurement) this.renderMeasurement(measurement);

    const showCompare = Boolean(
      settings.inspect && measurement?.locked && extras.compareRect,
    );
    this.hoverTarget.hidden = !showCompare;
    this.distances.hidden = !showCompare || !extras.distanceGuides?.length;
    if (showCompare && extras.compareRect) {
      setRect(
        this.hoverTarget,
        extras.compareRect.x,
        extras.compareRect.y,
        extras.compareRect.width,
        extras.compareRect.height,
      );
      this.renderDistances(extras.distanceGuides ?? []);
    } else {
      this.distances.replaceChildren();
    }

    this.overflows.hidden = !settings.highlightOverflow;
    if (settings.highlightOverflow) {
      this.renderOverflows(extras.overflowBoxes ?? []);
    } else {
      this.overflows.replaceChildren();
    }
  }

  destroy(): void {
    this.host.remove();
  }

  private renderGrid(settings: OverlaySettings): void {
    this.grid.hidden = !settings.gridEnabled;
    if (!settings.gridEnabled) return;
    this.grid.style.opacity = String(settings.opacity);
    this.grid.style.color = settings.color;
    const key = `${settings.gridType}:${settings.columns}`;
    if (key !== this.gridKey) {
      this.grid.replaceChildren();
      this.gridKey = key;
      if (settings.gridType === "columns") {
        for (let index = 0; index < settings.columns; index++) {
          this.grid.append(node("div", "column"));
        }
      }
    }
    if (settings.gridType === "columns") {
      const geometry = columnGeometry(document.documentElement.clientWidth, settings);
      this.grid.className = "grid columns";
      this.grid.style.left = `${geometry.left - window.scrollX}px`;
      this.grid.style.width = `${geometry.width}px`;
      this.grid.style.gridTemplateColumns = `repeat(${geometry.columns}, minmax(0, 1fr))`;
      this.grid.style.gap = `${geometry.gutter}px`;
      this.grid.style.backgroundImage = "none";
    } else {
      this.grid.className = "grid";
      this.grid.style.left = "0";
      this.grid.style.width = "100%";
      this.grid.style.backgroundImage =
        settings.gridType === "square"
          ? `linear-gradient(to right, ${settings.color} 1px, transparent 1px),linear-gradient(to bottom, ${settings.color} 1px, transparent 1px)`
          : `linear-gradient(to bottom, ${settings.color} 1px, transparent 1px)`;
      this.grid.style.backgroundSize = `${settings.spacing}px ${settings.spacing}px`;
      this.grid.style.backgroundPosition = `${gridOffset(window.scrollX, settings.spacing)}px ${gridOffset(window.scrollY, settings.spacing)}px`;
    }
  }

  private drawRuler(
    canvas: HTMLCanvasElement,
    length: number,
    scroll: number,
    vertical: boolean,
    pointerOffset: number | null,
  ): void {
    const ratio = Math.min(2, window.devicePixelRatio || 1, 32760 / Math.max(1, length));
    const width = vertical ? 22 : length;
    const height = vertical ? length : 22;
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(ratio, ratio);
    context.fillStyle = "#0f172a";
    context.fillRect(0, 0, width, height);
    context.strokeStyle = "#475569";
    context.fillStyle = "#cbd5e1";
    context.lineWidth = 1;
    context.font = '10px ui-monospace, "SF Mono", monospace';
    context.textBaseline = "top";
    const first = Math.floor(scroll / 10) * 10;
    for (let value = first; value <= scroll + length; value += 10) {
      const position = value - scroll;
      const major = value % 100 === 0;
      const middle = value % 50 === 0;
      const tick = major ? 12 : middle ? 7 : 4;
      context.beginPath();
      if (vertical) {
        context.moveTo(22 - tick, position + 0.5);
        context.lineTo(22, position + 0.5);
      } else {
        context.moveTo(position + 0.5, 22 - tick);
        context.lineTo(position + 0.5, 22);
      }
      context.stroke();
      if (major) {
        if (vertical) {
          context.save();
          context.translate(2, position - 3);
          context.rotate(-Math.PI / 2);
          context.fillText(String(value), 0, 0);
          context.restore();
        } else {
          context.fillText(String(value), position + 3, 2);
        }
      }
    }

    if (pointerOffset !== null && pointerOffset >= 0 && pointerOffset <= length) {
      context.strokeStyle = "#38bdf8";
      context.lineWidth = 1.5;
      context.beginPath();
      if (vertical) {
        context.moveTo(0, pointerOffset);
        context.lineTo(22, pointerOffset);
      } else {
        context.moveTo(pointerOffset, 0);
        context.lineTo(pointerOffset, 22);
      }
      context.stroke();
    }
  }

  private renderRulers(pointer: { x: number; y: number } | null): void {
    this.drawRuler(
      this.horizontal,
      window.innerWidth,
      window.scrollX,
      false,
      pointer ? pointer.x : null,
    );
    this.drawRuler(
      this.vertical,
      Math.max(0, window.innerHeight - 22),
      window.scrollY + 22,
      true,
      pointer ? pointer.y - 22 : null,
    );
  }

  private renderMeasurement(measurement: ElementMeasurement): void {
    const [mt, mr, mb, ml] = measurement.margin;
    const [bt, br, bb, bl] = measurement.border;
    const [pt, pr, pb, pl] = measurement.padding;

    setRect(
      this.boxMargin,
      measurement.x - ml,
      measurement.y - mt,
      measurement.width + ml + mr,
      measurement.height + mt + mb,
    );
    setRect(
      this.boxBorder,
      measurement.x,
      measurement.y,
      measurement.width,
      measurement.height,
    );
    setRect(
      this.boxPadding,
      measurement.x + bl,
      measurement.y + bt,
      measurement.width - bl - br,
      measurement.height - bt - bb,
    );
    setRect(
      this.boxContent,
      measurement.x + bl + pl,
      measurement.y + bt + pt,
      measurement.width - bl - br - pl - pr,
      measurement.height - bt - bb - pt - pb,
    );

    this.guideX.style.top = `${measurement.y}px`;
    this.guideY.style.left = `${measurement.x}px`;
    this.heading.textContent = `<${measurement.tag}>${measurement.locked ? " · Locked" : ""}`;
    this.contrastPill.textContent = `${measurement.contrastRatio.toFixed(1)}:1 ${measurement.contrastGrade}`;
    this.values.textContent = `${formatMeasurement(measurement.width)} × ${formatMeasurement(measurement.height)} px · ${measurement.fontFamily} ${formatMeasurement(measurement.fontSize)}px`;
    this.spacing.textContent = `Pad ${measurement.padding.map(formatMeasurement).join("/")} · Mar ${measurement.margin.map(formatMeasurement).join("/")}`;
    this.hint.textContent = measurement.locked
      ? "Hover another element to measure distance · Esc exits"
      : "Click to lock & measure distances · Esc exits";

    const left = Math.min(Math.max(8, measurement.x), Math.max(8, window.innerWidth - 276));
    const below = measurement.y + measurement.height + 12;
    const top =
      below + 128 < window.innerHeight
        ? Math.max(28, below)
        : Math.max(28, Math.min(measurement.y - 124, window.innerHeight - 136));
    this.hud.style.left = `${left}px`;
    this.hud.style.top = `${top}px`;
  }

  private renderDistances(guides: DistanceGuide[]): void {
    this.distances.replaceChildren();
    for (const guide of guides) {
      const line = node(
        "div",
        `distance-line ${guide.orientation === "horizontal" ? "distance-line--h" : "distance-line--v"}`,
      );
      if (guide.orientation === "horizontal") {
        const left = Math.min(guide.x1, guide.x2);
        const width = Math.abs(guide.x2 - guide.x1);
        line.style.left = `${left}px`;
        line.style.top = `${guide.y1}px`;
        line.style.width = `${width}px`;
      } else {
        const top = Math.min(guide.y1, guide.y2);
        const height = Math.abs(guide.y2 - guide.y1);
        line.style.left = `${guide.x1}px`;
        line.style.top = `${top}px`;
        line.style.height = `${height}px`;
      }
      const badge = node("span", "distance-badge");
      badge.textContent = `${formatMeasurement(guide.value)}px`;
      badge.style.left = `${(guide.x1 + guide.x2) / 2}px`;
      badge.style.top = `${(guide.y1 + guide.y2) / 2}px`;
      this.distances.append(line, badge);
    }
  }

  private renderOverflows(boxes: OverflowBox[]): void {
    this.overflows.replaceChildren();
    for (const box of boxes) {
      const frame = node("div", "overflow-box");
      setRect(frame, box.x, box.y, box.width, box.height);
      const tag = node("span", "overflow-tag");
      tag.textContent = `+${box.overflowPx}px`;
      frame.append(tag);
      this.overflows.append(frame);
    }
  }
}
