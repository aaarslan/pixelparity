import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { connectOverlay, type OverlayConnection } from "../overlay/client";
import {
  columnGeometry,
  DEFAULT_OVERLAY_SETTINGS,
  formatMeasurement,
  serializeElementMeasurement,
  type ElementMeasurement,
  type GridType,
  type OverlaySettings,
} from "../shared/overlay";
import { Icon } from "./Brand";

const GRID_SWATCHES = [
  { color: "#3b82f6", name: "Blue" },
  { color: "#ec4899", name: "Pink" },
  { color: "#10b981", name: "Emerald" },
  { color: "#f59e0b", name: "Amber" },
  { color: "#8b5cf6", name: "Violet" },
] as const;

interface OverlayToolsProps {
  tabId: number;
  enabled: boolean;
  locked?: boolean;
  viewportWidth?: number;
  highlightOverflow?: boolean;
  onOverflowChange?: (enabled: boolean, count?: number) => void;
  onMeasurementChange?: (measurement: ElementMeasurement | null) => void;
  onCaptureElement?: (measurement: ElementMeasurement) => void;
  onStatus?: (message: string) => void;
}

function Toggle({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  label: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      class="layout-toggle"
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  unit = "px",
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useLayoutEffect(() => {
    setDraft(String(value));
  }, [value, disabled]);

  const reset = (input: HTMLInputElement) => {
    input.value = String(value);
    setDraft(String(value));
  };

  const commit = (input: HTMLInputElement) => {
    if (disabled || input.disabled || !Number.isFinite(input.valueAsNumber)) {
      reset(input);
      return;
    }
    const next = Math.min(max, Math.max(min, Math.round(input.valueAsNumber)));
    input.value = String(next);
    setDraft(String(next));
    if (next !== value) onChange(next);
  };

  return (
    <label class="field-label layout-number-field">
      <span>{label}</span>
      <span class="input-with-unit">
        <input
          type="number"
          min={min}
          max={max}
          step="1"
          value={draft}
          disabled={disabled}
          onInput={(event) => {
            if (!disabled && !event.currentTarget.disabled)
              setDraft(event.currentTarget.value);
          }}
          onBlur={(event) => commit(event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.isComposing) {
              event.preventDefault();
              commit(event.currentTarget);
            } else if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              reset(event.currentTarget);
            }
          }}
        />
        {unit && (
          <span class="unit-label" aria-hidden="true">
            {unit}
          </span>
        )}
      </span>
    </label>
  );
}

function BoxModelDiagram({ measurement }: { measurement: ElementMeasurement }) {
  const [mt, mr, mb, ml] = measurement.margin;
  const [bt, br, bb, bl] = measurement.border;
  const [pt, pr, pb, pl] = measurement.padding;
  const contentWidth = Math.max(0, measurement.width - bl - br - pl - pr);
  const contentHeight = Math.max(0, measurement.height - bt - bb - pt - pb);

  return (
    <figure
      class="box-model"
      aria-label={`Box model: margin ${measurement.margin.map(formatMeasurement).join(" ")}, border ${measurement.border.map(formatMeasurement).join(" ")}, padding ${measurement.padding.map(formatMeasurement).join(" ")}, content ${formatMeasurement(contentWidth)} by ${formatMeasurement(contentHeight)} CSS pixels`}
    >
      <div class="box-layer box-layer--margin">
        <span class="box-layer-label">Margin</span>
        <span class="box-edge box-edge--top">{formatMeasurement(mt)}</span>
        <span class="box-edge box-edge--right">{formatMeasurement(mr)}</span>
        <span class="box-edge box-edge--bottom">{formatMeasurement(mb)}</span>
        <span class="box-edge box-edge--left">{formatMeasurement(ml)}</span>

        <div class="box-layer box-layer--border">
          <span class="box-layer-label">Border</span>
          <span class="box-edge box-edge--top">{formatMeasurement(bt)}</span>
          <span class="box-edge box-edge--right">{formatMeasurement(br)}</span>
          <span class="box-edge box-edge--bottom">{formatMeasurement(bb)}</span>
          <span class="box-edge box-edge--left">{formatMeasurement(bl)}</span>

          <div class="box-layer box-layer--padding">
            <span class="box-layer-label">Padding</span>
            <span class="box-edge box-edge--top">{formatMeasurement(pt)}</span>
            <span class="box-edge box-edge--right">{formatMeasurement(pr)}</span>
            <span class="box-edge box-edge--bottom">{formatMeasurement(pb)}</span>
            <span class="box-edge box-edge--left">{formatMeasurement(pl)}</span>

            <div class="box-layer--content">
              {formatMeasurement(contentWidth)} × {formatMeasurement(contentHeight)}
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}

function MeasurementCard({
  measurement,
  disabled,
  onCopy,
  onCapture,
  onResume,
}: {
  measurement: ElementMeasurement;
  disabled: boolean;
  onCopy: () => void;
  onCapture?: (() => void) | undefined;
  onResume: () => void;
}) {
  const contrastClass =
    measurement.contrastGrade === "Fail"
      ? "contrast-badge--fail"
      : measurement.contrastGrade === "AA Large"
        ? "contrast-badge--warn"
        : "contrast-badge--pass";

  return (
    <section
      class="panel-card layout-measurement"
      aria-labelledby="layout-measurement-title"
    >
      <div class="section-heading">
        <div>
          <p class="eyebrow">
            {measurement.locked ? "Locked element" : "Hovering element"}
          </p>
          <h2 id="layout-measurement-title" class="mono-title">
            &lt;{measurement.tag}&gt;
          </h2>
        </div>
        <span class="layout-units">CSS px</span>
      </div>

      <div class="layout-bounds">
        <div>
          <span>Width</span>
          <strong>{formatMeasurement(measurement.width)}</strong>
        </div>
        <div>
          <span>Height</span>
          <strong>{formatMeasurement(measurement.height)}</strong>
        </div>
      </div>

      <BoxModelDiagram measurement={measurement} />

      <div class="contrast-card">
        <div class="contrast-swatches">
          <span class="color-token">
            <i
              class="color-chip"
              style={{ backgroundColor: measurement.textColor }}
              aria-hidden="true"
            />
            <code>{measurement.textColor}</code>
          </span>
          <span class="color-sep" aria-hidden="true">
            on
          </span>
          <span class="color-token">
            <i
              class="color-chip"
              style={{ backgroundColor: measurement.backgroundColor }}
              aria-hidden="true"
            />
            <code>{measurement.backgroundColor}</code>
          </span>
        </div>
        <span class={`contrast-badge ${contrastClass}`}>
          {measurement.contrastRatio.toFixed(2)}:1 · {measurement.contrastGrade}
        </span>
      </div>

      <dl class="layout-facts">
        <div>
          <dt>Font</dt>
          <dd>
            {measurement.fontFamily} · {measurement.fontWeight}
          </dd>
        </div>
        <div>
          <dt>Size / line height</dt>
          <dd>
            {formatMeasurement(measurement.fontSize)} px /{" "}
            {measurement.lineHeight === null
              ? "normal"
              : `${formatMeasurement(measurement.lineHeight)} px`}
          </dd>
        </div>
        <div>
          <dt>Letter spacing · radius</dt>
          <dd>
            {measurement.letterSpacing} · {measurement.borderRadius}
          </dd>
        </div>
        <div>
          <dt>Layout</dt>
          <dd>
            {measurement.display} · {measurement.position}
          </dd>
        </div>
        <div>
          <dt>Gap (row / col)</dt>
          <dd>
            {measurement.rowGap} / {measurement.columnGap}
          </dd>
        </div>
      </dl>

      {measurement.locked && (
        <p class="layout-hint">
          Hover another element on the page to measure pixel distances from this box.
        </p>
      )}

      <div class="button-row">
        <button class="button button--secondary" type="button" onClick={onCopy}>
          <Icon name="copy" /> Copy details
        </button>
        {measurement.locked && onCapture && (
          <button
            class="button button--primary"
            type="button"
            disabled={disabled}
            onClick={onCapture}
          >
            <Icon name="camera" /> Capture PNG
          </button>
        )}
      </div>
      {measurement.locked && (
        <button
          class="button button--quiet"
          type="button"
          disabled={disabled}
          onClick={onResume}
        >
          Pick another element
        </button>
      )}
    </section>
  );
}

export function OverlayTools({
  tabId,
  enabled,
  locked = false,
  viewportWidth,
  highlightOverflow,
  onOverflowChange,
  onMeasurementChange,
  onCaptureElement,
  onStatus,
}: OverlayToolsProps) {
  const [settings, setSettings] = useState<OverlaySettings>({
    ...DEFAULT_OVERLAY_SETTINGS,
  });
  const [measurement, setMeasurement] = useState<ElementMeasurement | null>(null);
  const [overflowCount, setOverflowCount] = useState<number>(0);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");
  const connectionRef = useRef<OverlayConnection | null>(null);
  const settingsRef = useRef(settings);
  const statusRef = useRef(onStatus);
  const overflowCbRef = useRef(onOverflowChange);
  const measurementCbRef = useRef(onMeasurementChange);
  settingsRef.current = settings;
  statusRef.current = onStatus;
  overflowCbRef.current = onOverflowChange;
  measurementCbRef.current = onMeasurementChange;

  useEffect(() => {
    let cancelled = false;
    setConnected(false);
    setMeasurement(null);
    setOverflowCount(0);
    measurementCbRef.current?.(null);
    setSettings((current) => ({
      ...current,
      gridEnabled: false,
      rulers: false,
      inspect: false,
      highlightOverflow: false,
    }));
    if (!enabled) return;
    setError("");

    void (async () => {
      try {
        const connection = await connectOverlay(
          tabId,
          (event) => {
            if (cancelled) return;
            if (event.type === "PIXELPARITY/OVERLAY_STATE") {
              setSettings(event.settings);
              overflowCbRef.current?.(event.settings.highlightOverflow);
            } else if (event.type === "PIXELPARITY/OVERLAY_OVERFLOW") {
              setOverflowCount(event.count);
              overflowCbRef.current?.(settingsRef.current.highlightOverflow, event.count);
            } else {
              setMeasurement(event.measurement);
              measurementCbRef.current?.(event.measurement);
            }
          },
          () => {
            if (cancelled) return;
            connectionRef.current = null;
            setConnected(false);
            setMeasurement(null);
            setOverflowCount(0);
            measurementCbRef.current?.(null);
            overflowCbRef.current?.(false, 0);
            setSettings((current) => ({
              ...current,
              gridEnabled: false,
              rulers: false,
              inspect: false,
              highlightOverflow: false,
            }));
            setError(
              "Layout tools disconnected. Click PixelParity in the toolbar or press Alt+Shift+I to restore access.",
            );
          },
        );
        if (cancelled) {
          connection.close();
          return;
        }
        connectionRef.current = connection;
        setConnected(true);
      } catch {
        if (!cancelled) {
          setError(
            "Layout tools are unavailable on this page. Click PixelParity in the toolbar on a standard webpage.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      connectionRef.current?.close();
      connectionRef.current = null;
    };
  }, [tabId, enabled]);

  const disabled = !enabled || !connected || locked;

  // Sync external overflow toggle triggered from the Inspect tab
  useEffect(() => {
    if (highlightOverflow === undefined || disabled) return;
    if (highlightOverflow === settingsRef.current.highlightOverflow) return;
    const next = { ...settingsRef.current, highlightOverflow };
    try {
      connectionRef.current?.send({ type: "PIXELPARITY/OVERLAY_SET", settings: next });
      setSettings(next);
    } catch {
      setConnected(false);
    }
  }, [highlightOverflow, disabled]);

  const update = (patch: Partial<OverlaySettings>) => {
    if (disabled) return;
    const next = { ...settings, ...patch };
    try {
      connectionRef.current?.send({ type: "PIXELPARITY/OVERLAY_SET", settings: next });
      setSettings(next);
      if ("highlightOverflow" in patch) {
        overflowCbRef.current?.(next.highlightOverflow);
      }
      setError("");
    } catch {
      setError(
        "The page connection was lost. Click PixelParity in the toolbar to reconnect.",
      );
      setConnected(false);
    }
  };

  const clear = () => {
    try {
      connectionRef.current?.send({ type: "PIXELPARITY/OVERLAY_CLEAR" });
      setSettings((current) => ({
        ...current,
        gridEnabled: false,
        rulers: false,
        inspect: false,
        highlightOverflow: false,
      }));
      setMeasurement(null);
      setOverflowCount(0);
      measurementCbRef.current?.(null);
      overflowCbRef.current?.(false, 0);
      statusRef.current?.("All page overlays cleared.");
    } catch {
      setError(
        "The page connection was lost. Reload the page to clear any remaining overlays.",
      );
    }
  };

  const copy = async () => {
    if (!measurement) return;
    try {
      await navigator.clipboard.writeText(serializeElementMeasurement(measurement));
      statusRef.current?.("Element measurements copied.");
    } catch {
      setError("Could not copy measurements. Keep this panel focused and try again.");
    }
  };

  const resume = () => {
    if (disabled) return;
    try {
      connectionRef.current?.send({ type: "PIXELPARITY/OVERLAY_RESUME" });
      setMeasurement(null);
      measurementCbRef.current?.(null);
    } catch {
      setError(
        "The page connection was lost. Click PixelParity in the toolbar to reconnect.",
      );
    }
  };

  const preset = (
    gridType: GridType,
    config?: Partial<
      Pick<OverlaySettings, "columns" | "gutter" | "margin" | "maxWidth" | "spacing">
    >,
  ) =>
    update({
      gridEnabled: true,
      gridType,
      ...config,
    });

  const colMetrics =
    viewportWidth && settings.gridType === "columns"
      ? columnGeometry(viewportWidth, settings)
      : null;

  const hasAnyActive =
    settings.gridEnabled ||
    settings.rulers ||
    settings.inspect ||
    settings.highlightOverflow;

  return (
    <div class="layout-tools panel-section-stack">
      {locked && (
        <p class="layout-hint" role="status">
          Layout controls pause while capturing.
        </p>
      )}

      <section class="panel-card layout-grid-card" aria-labelledby="layout-grid-title">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Alignment grid</p>
            <h2 id="layout-grid-title">Grid overlay</h2>
          </div>
          <div class="heading-trailing">
            {colMetrics && colMetrics.columnWidth > 0 && (
              <span class="count-badge">
                {formatMeasurement(colMetrics.columnWidth)} px col
              </span>
            )}
            <Toggle
              checked={settings.gridEnabled}
              disabled={disabled}
              label="Show grid overlay"
              onChange={(gridEnabled) => update({ gridEnabled })}
            />
          </div>
        </div>

        <fieldset class="layout-presets">
          <legend class="sr-only">Grid presets</legend>
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              preset("columns", { columns: 12, gutter: 24, margin: 24, maxWidth: 1200 })
            }
          >
            12 col
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              preset("columns", { columns: 4, gutter: 16, margin: 16, maxWidth: 0 })
            }
          >
            4 col
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => preset("square", { spacing: 8 })}
          >
            8 px grid
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => preset("baseline", { spacing: 4 })}
          >
            4 px base
          </button>
        </fieldset>

        <fieldset class="layout-style-fieldset" disabled={disabled}>
          <legend class="field-label">Grid style</legend>
          <div class="layout-segmented">
            {(["columns", "square", "baseline"] as const).map((gridType) => (
              <label key={gridType}>
                <input
                  type="radio"
                  name="layout-grid-type"
                  value={gridType}
                  checked={settings.gridType === gridType}
                  onChange={() => update({ gridType })}
                />
                <span>
                  {gridType === "columns"
                    ? "Columns"
                    : gridType === "square"
                      ? "Square"
                      : "Baseline"}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {settings.gridType === "columns" ? (
          <div class="layout-fields">
            <NumberField
              label="Columns"
              value={settings.columns}
              min={1}
              max={24}
              unit=""
              disabled={disabled}
              onChange={(columns) => update({ columns })}
            />
            <NumberField
              label="Gutter"
              value={settings.gutter}
              min={0}
              max={160}
              disabled={disabled}
              onChange={(gutter) => update({ gutter })}
            />
            <NumberField
              label="Outer margin"
              value={settings.margin}
              min={0}
              max={400}
              disabled={disabled}
              onChange={(margin) => update({ margin })}
            />
            <NumberField
              label="Max width (0 = fluid)"
              value={settings.maxWidth}
              min={0}
              max={3840}
              disabled={disabled}
              onChange={(maxWidth) => update({ maxWidth })}
            />
          </div>
        ) : (
          <NumberField
            label={settings.gridType === "baseline" ? "Baseline spacing" : "Grid spacing"}
            value={settings.spacing}
            min={2}
            max={128}
            disabled={disabled}
            onChange={(spacing) => update({ spacing })}
          />
        )}

        <div class="layout-appearance">
          <div class="layout-color-group">
            <span class="field-label-text">Color</span>
            <div class="swatch-row">
              {GRID_SWATCHES.map((swatch) => (
                <button
                  key={swatch.color}
                  type="button"
                  class={`color-swatch${settings.color.toLowerCase() === swatch.color ? " is-active" : ""}`}
                  style={{ "--swatch": swatch.color }}
                  disabled={disabled}
                  aria-label={`Grid color ${swatch.name}`}
                  aria-pressed={settings.color.toLowerCase() === swatch.color}
                  onClick={() => update({ color: swatch.color })}
                />
              ))}
              <label class="color-custom" aria-label="Custom grid color">
                <input
                  type="color"
                  value={settings.color}
                  disabled={disabled}
                  onInput={(event) => update({ color: event.currentTarget.value })}
                />
              </label>
            </div>
          </div>

          <label class="field-label layout-opacity">
            <span>
              Opacity <strong>{Math.round(settings.opacity * 100)}%</strong>
            </span>
            <input
              type="range"
              min="5"
              max="60"
              step="1"
              value={Math.round(settings.opacity * 100)}
              disabled={disabled}
              onInput={(event) =>
                update({ opacity: event.currentTarget.valueAsNumber / 100 })
              }
            />
          </label>
        </div>
      </section>

      <section class="panel-card layout-guides-card" aria-label="Page guides">
        <div class="guide-toggle-row">
          <div>
            <h2 id="layout-rulers-title">Page rulers</h2>
            <p class="layout-description">
              Document-anchored CSS pixels with cursor tracking.
            </p>
          </div>
          <Toggle
            checked={settings.rulers}
            disabled={disabled}
            label="Show page rulers"
            onChange={(rulers) => update({ rulers })}
          />
        </div>
        <div class="guide-toggle-row">
          <div>
            <h2>Overflow highlight</h2>
            <p class="layout-description">
              {settings.highlightOverflow
                ? overflowCount > 0
                  ? `${overflowCount} overflowing ${overflowCount === 1 ? "element" : "elements"} outlined.`
                  : "No elements exceed the layout viewport."
                : "Outline elements extending past the viewport edge."}
            </p>
          </div>
          <Toggle
            checked={settings.highlightOverflow}
            disabled={disabled}
            label="Highlight horizontal overflow"
            onChange={(nextOverflow) => update({ highlightOverflow: nextOverflow })}
          />
        </div>
      </section>

      <section class="panel-card layout-picker-card" aria-labelledby="layout-picker-title">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Box model & contrast</p>
            <h2 id="layout-picker-title">Element inspector</h2>
          </div>
        </div>
        <p class="layout-description">
          Hover any element for box model, typography, and WCAG contrast. Click to lock and
          measure distances to neighboring elements.
        </p>
        <button
          class={`button ${settings.inspect ? "button--secondary" : "button--primary"}`}
          type="button"
          disabled={disabled}
          aria-pressed={settings.inspect}
          onClick={() => {
            update({ inspect: !settings.inspect });
            statusRef.current?.(
              settings.inspect
                ? "Element inspector stopped."
                : "Hover an element to inspect, click to lock. Press Esc to exit.",
            );
          }}
        >
          <Icon name="target" />
          {settings.inspect ? "Stop inspecting" : "Pick an element"}
        </button>
        <p class="layout-hint">
          Esc exits picking. Esc again clears active grids, rulers, and highlights.
        </p>
      </section>

      {measurement && (
        <MeasurementCard
          measurement={measurement}
          disabled={disabled}
          onCopy={() => void copy()}
          onCapture={
            measurement.locked && onCaptureElement
              ? () => onCaptureElement(measurement)
              : undefined
          }
          onResume={resume}
        />
      )}

      {error && (
        <div class="inline-error" role="alert">
          <p>{error}</p>
        </div>
      )}

      {!enabled && (
        <p class="layout-hint">
          Click PixelParity in the toolbar on a standard webpage to enable layout tools.
        </p>
      )}

      <div class="layout-footer">
        <span>Session-only overlays. No page data stored.</span>
        <button
          class="button button--quiet"
          type="button"
          disabled={disabled || !hasAnyActive}
          onClick={clear}
        >
          Clear all
        </button>
      </div>
    </div>
  );
}
