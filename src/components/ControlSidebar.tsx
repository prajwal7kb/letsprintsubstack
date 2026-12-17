import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Columns3,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  Palette,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type {
  ColumnRuleStyle,
  LayoutSettings,
  MeasurementUnit,
  PaperSizeId,
  PresetDefinition,
} from '../types/newspaper';
import {
  applyPreset,
  BUILTIN_PRESETS,
  GOOGLE_FONTS,
  loadCustomPresets,
  mmToUnit,
  PAPER_SIZES,
  saveCustomPresets,
} from '../data/presets';

interface ControlSidebarProps {
  settings: LayoutSettings;
  onChange: React.Dispatch<React.SetStateAction<LayoutSettings>>;
  isOpen: boolean;
}

interface SectionProps {
  title: string;
  icon: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

const AccordionSection: React.FC<SectionProps> = ({
  title,
  icon,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-neutral-200">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-neutral-700 hover:bg-neutral-50 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          {icon}
          {title}
        </span>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
        )}
      </button>
      {open && <div className="px-4 pb-4 pt-1 space-y-3">{children}</div>}
    </div>
  );
};

export const ControlSidebar: React.FC<ControlSidebarProps> = ({
  settings,
  onChange,
  isOpen,
}) => {
  const [customPresets, setCustomPresets] = useState<PresetDefinition[]>(() =>
    loadCustomPresets()
  );
  const [newPresetName, setNewPresetName] = useState('');
  const [presetMsg, setPresetMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const updateSettings = (patch: Partial<LayoutSettings>) => {
    onChange((prev) => ({ ...prev, ...patch }));
  };

  const handleSaveCustomPreset = () => {
    const name = newPresetName.trim();
    if (!name) return;
    const newPreset: PresetDefinition = {
      id: `custom-${Date.now()}`,
      name,
      description: 'Custom saved preset',
      isCustom: true,
      settings: {
        columns: settings.columns,
        columnGap: settings.columnGap,
        columnRule: structuredClone(settings.columnRule),
        fonts: structuredClone(settings.fonts),
        typography: structuredClone(settings.typography),
        colors: structuredClone(settings.colors),
        images: structuredClone(settings.images),
        toggles: {
          dropCap: settings.toggles.dropCap,
          pullQuotes: settings.toggles.pullQuotes,
          hyphenation: settings.toggles.hyphenation,
        },
      },
    };
    const next = [...customPresets, newPreset];
    setCustomPresets(next);
    saveCustomPresets(next);
    updateSettings({ presetId: newPreset.id });
    setNewPresetName('');
    setPresetMsg(`Saved "${name}"`);
    setTimeout(() => setPresetMsg(null), 2200);
  };

  const handleDeleteCustomPreset = (id: string) => {
    const next = customPresets.filter((p) => p.id !== id);
    setCustomPresets(next);
    saveCustomPresets(next);
  };

  const handleExportPresetsJson = () => {
    const payload = {
      version: 1,
      activePreset: {
        id: `exported-${Date.now()}`,
        name: 'Exported Layout Preset',
        description: 'Exported from letsprintsubstack',
        isCustom: true,
        settings: {
          columns: settings.columns,
          columnGap: settings.columnGap,
          columnRule: settings.columnRule,
          fonts: settings.fonts,
          typography: settings.typography,
          colors: settings.colors,
          images: settings.images,
          toggles: {
            dropCap: settings.toggles.dropCap,
            pullQuotes: settings.toggles.pullQuotes,
            hyphenation: settings.toggles.hyphenation,
          },
        },
      },
      customPresets,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'letsprintsubstack-presets.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPresetsJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const imported: PresetDefinition[] = [];
      if (Array.isArray(data?.customPresets)) {
        for (const p of data.customPresets) {
          if (p?.name && p?.settings) imported.push({ ...p, isCustom: true });
        }
      }
      if (data?.activePreset?.settings) {
        imported.push({
          ...data.activePreset,
          id: `imported-${Date.now()}`,
          isCustom: true,
        });
      } else if (data?.name && data?.settings) {
        imported.push({
          ...data,
          id: `imported-${Date.now()}`,
          isCustom: true,
        });
      }

      if (imported.length === 0) {
        setPresetMsg('No valid preset found in JSON.');
        return;
      }

      const merged = [...customPresets, ...imported];
      setCustomPresets(merged);
      saveCustomPresets(merged);
      onChange((prev) => applyPreset(prev, imported[imported.length - 1]));
      setPresetMsg(`Imported ${imported.length} preset(s)`);
      setTimeout(() => setPresetMsg(null), 2500);
    } catch {
      setPresetMsg('Invalid preset JSON file.');
    }
  };

  const handleUnitChange = (nextUnit: MeasurementUnit) => {
    if (nextUnit === settings.unit) return;
    const widthMm =
      settings.unit === 'in' ? settings.customWidth * 25.4 : settings.customWidth;
    const heightMm =
      settings.unit === 'in' ? settings.customHeight * 25.4 : settings.customHeight;
    updateSettings({
      unit: nextUnit,
      customWidth: mmToUnit(widthMm, nextUnit),
      customHeight: mmToUnit(heightMm, nextUnit),
    });
  };

  const toggleFields: Array<{
    key: keyof LayoutSettings['toggles'];
    label: string;
  }> = [
    { key: 'masthead', label: 'Masthead' },
    { key: 'sourceLine', label: 'Source line' },
    { key: 'dropCap', label: 'Drop cap' },
    { key: 'pullQuotes', label: 'Pull quotes' },
    { key: 'images', label: 'Images' },
    { key: 'captions', label: 'Captions' },
    { key: 'pageNumbers', label: 'Page numbers' },
    { key: 'dateLine', label: 'Date line' },
    { key: 'byline', label: 'Byline' },
    { key: 'hyphenation', label: 'Hyphenation' },
  ];

  return (
    <aside className="no-print w-80 shrink-0 border-r border-neutral-200 bg-white overflow-y-auto h-full select-none">
      {/* 1. Presets */}
      <AccordionSection
        title="Presets"
        icon={<Sparkles className="w-3.5 h-3.5 text-amber-700" />}
        defaultOpen
      >
        <div className="grid grid-cols-2 gap-2">
          {BUILTIN_PRESETS.map((preset) => {
            const active = settings.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange((prev) => applyPreset(prev, preset))}
                title={preset.description}
                className={`text-left px-2.5 py-2 rounded-md border text-xs transition cursor-pointer ${
                  active
                    ? 'border-amber-700 bg-amber-50 text-neutral-950 ring-1 ring-amber-700/30 shadow-xs'
                    : 'border-neutral-300 bg-white text-neutral-900 hover:border-neutral-400 hover:bg-neutral-50'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <span className="font-semibold leading-tight text-neutral-900">
                    {preset.name}
                  </span>
                  {active && (
                    <Check className="w-3.5 h-3.5 text-amber-800 shrink-0 mt-0.5" />
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-neutral-400 ring-1 ring-white"
                    style={{ backgroundColor: preset.settings.colors.paper }}
                    title="Paper color"
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-neutral-400 ring-1 ring-white"
                    style={{ backgroundColor: preset.settings.colors.ink }}
                    title="Ink color"
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-neutral-400 ring-1 ring-white"
                    style={{ backgroundColor: preset.settings.colors.accent }}
                    title="Accent color"
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom presets save / load / JSON */}
        <div className="pt-2 border-t border-neutral-100 space-y-2">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newPresetName}
              onChange={(e) => setNewPresetName(e.target.value)}
              placeholder="Save preset name…"
              className="flex-1 h-7 rounded border border-neutral-300 px-2 text-xs focus:border-neutral-900 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveCustomPreset}
              disabled={!newPresetName.trim()}
              title="Save custom preset"
              className="h-7 px-2.5 rounded bg-neutral-800 text-white text-xs font-medium hover:bg-neutral-900 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              Save
            </button>
          </div>

          {customPresets.length > 0 && (
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {customPresets.map((cp) => (
                <div
                  key={cp.id}
                  className={`flex items-center justify-between rounded px-2 py-1 text-xs border ${
                    settings.presetId === cp.id
                      ? 'border-amber-700 bg-amber-50 font-semibold text-neutral-950'
                      : 'border-neutral-200 bg-white text-neutral-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onChange((prev) => applyPreset(prev, cp))}
                    className="flex-1 text-left truncate cursor-pointer"
                  >
                    {cp.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomPreset(cp.id)}
                    className="text-neutral-400 hover:text-red-600 p-0.5 cursor-pointer"
                    title="Delete custom preset"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportPresetsJson}
              className="flex-1 h-7 rounded border border-neutral-300 bg-white hover:bg-neutral-50 text-[11px] font-medium text-neutral-700 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 h-7 rounded border border-neutral-300 bg-white hover:bg-neutral-50 text-[11px] font-medium text-neutral-700 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportPresetsJson}
              className="hidden"
            />
          </div>

          {presetMsg && (
            <p className="text-[11px] text-emerald-700 font-medium">{presetMsg}</p>
          )}
        </div>
      </AccordionSection>

      {/* 2. Masthead */}
      <AccordionSection
        title="Masthead"
        icon={<FileSpreadsheet className="w-3.5 h-3.5 text-neutral-500" />}
      >
        <div className="space-y-2">
          <label className="block">
            <span className="text-[11px] font-medium text-neutral-600">Title</span>
            <input
              type="text"
              value={settings.masthead.title}
              onChange={(e) =>
                updateSettings({
                  masthead: { ...settings.masthead, title: e.target.value },
                })
              }
              className="mt-0.5 w-full h-7 rounded border border-neutral-300 px-2 text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-neutral-600">Tagline</span>
            <input
              type="text"
              value={settings.masthead.tagline}
              onChange={(e) =>
                updateSettings({
                  masthead: { ...settings.masthead, tagline: e.target.value },
                })
              }
              className="mt-0.5 w-full h-7 rounded border border-neutral-300 px-2 text-xs"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[11px] font-medium text-neutral-600">Vol. / Issue</span>
              <input
                type="text"
                value={settings.masthead.volumeIssue}
                onChange={(e) =>
                  updateSettings({
                    masthead: { ...settings.masthead, volumeIssue: e.target.value },
                  })
                }
                className="mt-0.5 w-full h-7 rounded border border-neutral-300 px-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-neutral-600">Est. Year</span>
              <input
                type="text"
                value={settings.masthead.estYear}
                onChange={(e) =>
                  updateSettings({
                    masthead: { ...settings.masthead, estYear: e.target.value },
                  })
                }
                className="mt-0.5 w-full h-7 rounded border border-neutral-300 px-2 text-xs"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-[11px] font-medium text-neutral-600">Date Line</span>
            <input
              type="text"
              value={settings.masthead.dateLine}
              onChange={(e) =>
                updateSettings({
                  masthead: { ...settings.masthead, dateLine: e.target.value },
                })
              }
              className="mt-0.5 w-full h-7 rounded border border-neutral-300 px-2 text-xs"
            />
          </label>
        </div>
      </AccordionSection>

      {/* 3. Paper & Margins */}
      <AccordionSection
        title="Paper & Margins"
        icon={<Sliders className="w-3.5 h-3.5 text-neutral-500" />}
        defaultOpen
      >
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <select
              value={settings.paperSize}
              onChange={(e) =>
                updateSettings({ paperSize: e.target.value as PaperSizeId })
              }
              className="flex-1 h-8 rounded border border-neutral-300 px-2 text-xs bg-white"
            >
              {PAPER_SIZES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              <option value="Custom">Custom Size…</option>
            </select>

            <div className="inline-flex rounded border border-neutral-300 overflow-hidden text-[11px]">
              {(['mm', 'in'] as MeasurementUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => handleUnitChange(u)}
                  className={`px-2 py-1 cursor-pointer ${
                    settings.unit === u
                      ? 'bg-neutral-900 text-white font-medium'
                      : 'bg-white text-neutral-600 hover:bg-neutral-50'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {settings.paperSize === 'Custom' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[11px] text-neutral-600">
                  Width ({settings.unit})
                </span>
                <input
                  type="number"
                  step={settings.unit === 'in' ? 0.1 : 1}
                  value={settings.customWidth}
                  onChange={(e) =>
                    updateSettings({ customWidth: Number(e.target.value) || 210 })
                  }
                  className="mt-0.5 w-full h-7 rounded border border-neutral-300 px-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-neutral-600">
                  Height ({settings.unit})
                </span>
                <input
                  type="number"
                  step={settings.unit === 'in' ? 0.1 : 1}
                  value={settings.customHeight}
                  onChange={(e) =>
                    updateSettings({ customHeight: Number(e.target.value) || 297 })
                  }
                  className="mt-0.5 w-full h-7 rounded border border-neutral-300 px-2 text-xs"
                />
              </label>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            {(['portrait', 'landscape'] as const).map((ori) => (
              <button
                key={ori}
                type="button"
                onClick={() => updateSettings({ orientation: ori })}
                className={`h-7 rounded border text-xs capitalize cursor-pointer ${
                  settings.orientation === ori
                    ? 'border-neutral-900 bg-neutral-900 text-white font-medium'
                    : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                {ori}
              </button>
            ))}
          </div>

          <div className="pt-1 space-y-2">
            <div className="text-[11px] font-medium text-neutral-600">Margins</div>
            {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
              <label key={side} className="block">
                <div className="flex justify-between text-[11px] text-neutral-600">
                  <span className="capitalize">{side}</span>
                  <span className="tabular-nums">
                    {mmToUnit(settings.margins[side], settings.unit)} {settings.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={38}
                  step={1}
                  value={settings.margins[side]}
                  onChange={(e) =>
                    updateSettings({
                      margins: {
                        ...settings.margins,
                        [side]: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-neutral-900"
                />
              </label>
            ))}
          </div>
        </div>
      </AccordionSection>

      {/* 4. Columns */}
      <AccordionSection
        title="Columns"
        icon={<Columns3 className="w-3.5 h-3.5 text-neutral-500" />}
        defaultOpen
      >
        <div className="space-y-2.5">
          <div>
            <div className="flex justify-between text-[11px] text-neutral-600 mb-1">
              <span>Column Count</span>
              <span className="font-semibold text-neutral-900">{settings.columns}</span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => updateSettings({ columns: n })}
                  className={`h-7 rounded border text-xs font-medium cursor-pointer ${
                    settings.columns === n
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <div className="flex justify-between text-[11px] text-neutral-600">
              <span>Column Gap</span>
              <span className="tabular-nums">
                {mmToUnit(settings.columnGap, settings.unit)} {settings.unit}
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={16}
              step={0.5}
              value={settings.columnGap}
              onChange={(e) =>
                updateSettings({ columnGap: Number(e.target.value) })
              }
              className="w-full accent-neutral-900"
            />
          </label>

          <label className="flex items-center justify-between text-xs text-neutral-700 cursor-pointer">
            <span>Column Rule</span>
            <input
              type="checkbox"
              checked={settings.columnRule.enabled}
              onChange={(e) =>
                updateSettings({
                  columnRule: {
                    ...settings.columnRule,
                    enabled: e.target.checked,
                  },
                })
              }
              className="accent-neutral-900"
            />
          </label>

          {settings.columnRule.enabled && (
            <div className="grid grid-cols-2 gap-2">
              <select
                value={settings.columnRule.style}
                onChange={(e) =>
                  updateSettings({
                    columnRule: {
                      ...settings.columnRule,
                      style: e.target.value as ColumnRuleStyle,
                    },
                  })
                }
                className="h-7 rounded border border-neutral-300 px-1.5 text-xs bg-white"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
                <option value="double">Double</option>
              </select>
              <label className="flex flex-col justify-center">
                <div className="flex justify-between text-[10px] text-neutral-500">
                  <span>Width</span>
                  <span>{settings.columnRule.thickness}px</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={3}
                  step={0.25}
                  value={settings.columnRule.thickness}
                  onChange={(e) =>
                    updateSettings({
                      columnRule: {
                        ...settings.columnRule,
                        thickness: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-neutral-900"
                />
              </label>
            </div>
          )}
        </div>
      </AccordionSection>

      {/* 5. Fonts & Typography */}
      <AccordionSection
        title="Fonts & Typography"
        icon={<Type className="w-3.5 h-3.5 text-neutral-500" />}
      >
        <div className="space-y-2.5">
          {(
            [
              ['masthead', 'Masthead Font'],
              ['headline', 'Headline Font'],
              ['subtitleByline', 'Subtitle / Byline Font'],
              ['body', 'Body Font'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block">
              <span className="text-[11px] font-medium text-neutral-600">{label}</span>
              <select
                value={settings.fonts[key]}
                onChange={(e) =>
                  updateSettings({
                    fonts: { ...settings.fonts, [key]: e.target.value },
                  })
                }
                className="mt-0.5 w-full h-7 rounded border border-neutral-300 px-2 text-xs bg-white"
              >
                {GOOGLE_FONTS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          ))}

          <label className="block">
            <div className="flex justify-between text-[11px] text-neutral-600">
              <span>Font Size</span>
              <span className="tabular-nums">{settings.typography.fontSize} pt</span>
            </div>
            <input
              type="range"
              min={7}
              max={15}
              step={0.5}
              value={settings.typography.fontSize}
              onChange={(e) =>
                updateSettings({
                  typography: {
                    ...settings.typography,
                    fontSize: Number(e.target.value),
                  },
                })
              }
              className="w-full accent-neutral-900"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-[11px] text-neutral-600">
              <span>Line Height</span>
              <span className="tabular-nums">{settings.typography.lineHeight}</span>
            </div>
            <input
              type="range"
              min={1.1}
              max={2.0}
              step={0.02}
              value={settings.typography.lineHeight}
              onChange={(e) =>
                updateSettings({
                  typography: {
                    ...settings.typography,
                    lineHeight: Number(e.target.value),
                  },
                })
              }
              className="w-full accent-neutral-900"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-[11px] text-neutral-600">
              <span>Letter Spacing</span>
              <span className="tabular-nums">
                {settings.typography.letterSpacing.toFixed(3)}em
              </span>
            </div>
            <input
              type="range"
              min={-0.03}
              max={0.08}
              step={0.005}
              value={settings.typography.letterSpacing}
              onChange={(e) =>
                updateSettings({
                  typography: {
                    ...settings.typography,
                    letterSpacing: Number(e.target.value),
                  },
                })
              }
              className="w-full accent-neutral-900"
            />
          </label>

          <div className="grid grid-cols-2 gap-1.5">
            {(['justify', 'left'] as const).map((align) => (
              <button
                key={align}
                type="button"
                onClick={() =>
                  updateSettings({
                    typography: { ...settings.typography, textAlign: align },
                  })
                }
                className={`h-7 rounded border text-xs capitalize cursor-pointer ${
                  settings.typography.textAlign === align
                    ? 'border-neutral-900 bg-neutral-900 text-white font-medium'
                    : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                {align}
              </button>
            ))}
          </div>
        </div>
      </AccordionSection>

      {/* 6. Toggles */}
      <AccordionSection
        title="Layout Elements"
        icon={<Sliders className="w-3.5 h-3.5 text-neutral-500" />}
      >
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          {toggleFields.map(({ key, label }) => (
            <label
              key={key}
              className="flex items-center justify-between text-xs text-neutral-700 cursor-pointer"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={settings.toggles[key]}
                onChange={(e) =>
                  updateSettings({
                    toggles: { ...settings.toggles, [key]: e.target.checked },
                  })
                }
                className="accent-neutral-900"
              />
            </label>
          ))}
        </div>
      </AccordionSection>

      {/* 7. Colors */}
      <AccordionSection
        title="Colors & Texture"
        icon={<Palette className="w-3.5 h-3.5 text-neutral-500" />}
      >
        <div className="space-y-2">
          {(
            [
              ['paper', 'Paper Color'],
              ['ink', 'Ink Color'],
              ['accent', 'Accent Color'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-2">
              <span className="text-xs text-neutral-700">{label}</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={settings.colors[key]}
                  onChange={(e) =>
                    updateSettings({
                      colors: { ...settings.colors, [key]: e.target.value },
                    })
                  }
                  className="w-6 h-6 rounded border border-neutral-300 cursor-pointer p-0"
                />
                <input
                  type="text"
                  value={settings.colors[key]}
                  onChange={(e) =>
                    updateSettings({
                      colors: { ...settings.colors, [key]: e.target.value },
                    })
                  }
                  className="w-20 h-6 rounded border border-neutral-300 px-1.5 text-[11px] font-mono"
                />
              </div>
            </div>
          ))}

          <label className="flex items-center justify-between text-xs text-neutral-700 pt-1 cursor-pointer">
            <span>Paper Grain Texture</span>
            <input
              type="checkbox"
              checked={settings.colors.paperGrain}
              onChange={(e) =>
                updateSettings({
                  colors: { ...settings.colors, paperGrain: e.target.checked },
                })
              }
              className="accent-neutral-900"
            />
          </label>
        </div>
      </AccordionSection>

      {/* 8. Images */}
      <AccordionSection
        title="Images"
        icon={<ImageIcon className="w-3.5 h-3.5 text-neutral-500" />}
        defaultOpen
      >
        <div className="space-y-2.5">
          <label className="flex items-center justify-between text-xs text-neutral-700 cursor-pointer">
            <span>Grayscale Newsprint</span>
            <input
              type="checkbox"
              checked={settings.images.grayscale}
              onChange={(e) =>
                updateSettings({
                  images: { ...settings.images, grayscale: e.target.checked },
                })
              }
              className="accent-neutral-900"
            />
          </label>

          <label className="flex items-center justify-between text-xs text-neutral-700 cursor-pointer">
            <span>Halftone Dot Screen</span>
            <input
              type="checkbox"
              checked={settings.images.halftone}
              onChange={(e) =>
                updateSettings({
                  images: { ...settings.images, halftone: e.target.checked },
                })
              }
              className="accent-neutral-900"
            />
          </label>

          <div>
            <div className="text-[11px] text-neutral-600 mb-1">Image Width</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['column', 'Column Width'],
                  ['full', 'Full Width'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    updateSettings({
                      images: { ...settings.images, widthMode: mode },
                    })
                  }
                  className={`h-7 rounded border text-xs cursor-pointer ${
                    settings.images.widthMode === mode
                      ? 'border-neutral-900 bg-neutral-900 text-white font-medium'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </AccordionSection>
    </aside>
  );
};
