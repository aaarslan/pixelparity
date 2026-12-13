import { getAllProfiles } from "../shared/breakpoints";
import { EXPORT_LABELS } from "../shared/exports";
import type {
  DensityPreference,
  ExportFormat,
  PreferencesV2,
  ThemePreference,
  ToolbarActionPreference,
} from "../shared/types";

interface SettingsFormProps {
  preferences: PreferencesV2;
  shortcuts?: { action: string | null; inspector: string | null };
  onChange: (patch: Partial<PreferencesV2>) => void;
}

export function SettingsForm({ preferences, shortcuts, onChange }: SettingsFormProps) {
  return (
    <div class="settings-form">
      <p class="supporting-copy">
        Only these preferences are stored in Chrome Sync. Measurements, overlays, and
        screenshots stay in local memory.
      </p>
      <label class="field-label">
        <span>Theme</span>
        <select
          name="theme"
          value={preferences.theme}
          onChange={(event) =>
            onChange({ theme: event.currentTarget.value as ThemePreference })
          }
        >
          <option value="system">Follow system</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      <label class="field-label">
        <span>Density</span>
        <select
          name="density"
          value={preferences.density}
          onChange={(event) =>
            onChange({ density: event.currentTarget.value as DensityPreference })
          }
        >
          <option value="comfortable">Comfortable</option>
          <option value="compact">Compact</option>
        </select>
      </label>
      <label class="field-label">
        <span>Toolbar icon click</span>
        <select
          name="toolbar-action"
          value={preferences.toolbarAction}
          onChange={(event) =>
            onChange({
              toolbarAction: event.currentTarget.value as ToolbarActionPreference,
            })
          }
        >
          <option value="popup">Open quick popup</option>
          <option value="sidepanel">Open live side panel directly</option>
        </select>
      </label>
      <label class="field-label">
        <span>Breakpoint profile</span>
        <select
          name="breakpoint-profile"
          value={preferences.activeProfileId}
          onChange={(event) => onChange({ activeProfileId: event.currentTarget.value })}
        >
          {getAllProfiles(preferences.customProfiles).map((item) => (
            <option value={item.id} key={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label class="field-label">
        <span>Copy snapshot format</span>
        <select
          name="default-export-format"
          value={preferences.defaultExportFormat}
          onChange={(event) =>
            onChange({
              defaultExportFormat: event.currentTarget.value as ExportFormat,
            })
          }
        >
          {(Object.keys(EXPORT_LABELS) as ExportFormat[]).map((format) => (
            <option value={format} key={format}>
              {EXPORT_LABELS[format]}
            </option>
          ))}
        </select>
      </label>
      {shortcuts && (
        <dl class="shortcut-list">
          <div class="metric-row">
            <dt>Toolbar shortcut</dt>
            <dd>{shortcuts.action ?? "Unassigned"}</dd>
          </div>
          <div class="metric-row">
            <dt>Live side panel</dt>
            <dd>{shortcuts.inspector ?? "Unassigned"}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
