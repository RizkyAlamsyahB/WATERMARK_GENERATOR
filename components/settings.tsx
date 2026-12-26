"use client";

import { AlignJustify, Crosshair, Grid2X2, MoveUpRight, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { INITIAL_SETTINGS, type FontFamily, type Pattern, type WatermarkSettings } from "@/lib/watermark";

const patterns = [
  { id: "diagonal", label: "Diagonal", icon: MoveUpRight, title: "Diagonal berulang" },
  { id: "center", label: "Tengah", icon: Crosshair, title: "Satu watermark di tengah" },
  { id: "horizontal", label: "Horizontal", icon: AlignJustify, title: "Horizontal berulang" },
  { id: "custom", label: "Kustom", icon: Grid2X2, title: "Posisi kustom" },
] as const;

function SettingSlider({ label, value, min, max, unit, onChange }: {
  label: string; value: number; min: number; max: number; unit: string; onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="setting-slider">
      <div className="field-heading">
        <span id={id}>{label}</span>
        <output className="value-pill" aria-hidden="true">{value}{unit}</output>
      </div>
      <Slider aria-labelledby={id} aria-valuetext={`${value}${unit}`} min={min} max={max} value={[value]} onValueChange={([next]) => onChange(next)} />
    </div>
  );
}

function ColorField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  // Keep partial hex input editable without changing the live color until valid.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="setting-field">
      <label htmlFor={id}>Warna teks</label>
      <div className="color-control">
        <input type="color" aria-label="Palet warna teks" value={value} onChange={(event) => {
          setDraft(null);
          onChange(event.target.value.toUpperCase());
        }} />
        <Input id={id} value={draft ?? value} maxLength={7} spellCheck={false} autoComplete="off"
          onChange={(event) => {
            const text = event.target.value.toUpperCase();
            setDraft(text);
            if (/^#?[\dA-F]{6}$/.test(text)) onChange(`#${text.replace(/^#/, "")}`);
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
      </div>
    </div>
  );
}

export function SettingsHeading() {
  return (
    <div className="settings-heading-copy">
      <div className="settings-icon"><SlidersHorizontal size={18} /></div>
      <div><h2>Pengaturan</h2><p>Sesuaikan watermark Anda</p></div>
    </div>
  );
}

export function Settings({ settings, onChange }: {
  settings: WatermarkSettings; onChange: (settings: WatermarkSettings) => void;
}) {
  const id = useId();
  const set = <K extends keyof WatermarkSettings>(key: K, value: WatermarkSettings[K]) => onChange({ ...settings, [key]: value });
  const choosePattern = (pattern: Pattern) => {
    if (pattern === settings.pattern) return;
    onChange({ ...settings, pattern, rotation: pattern === "diagonal" ? INITIAL_SETTINGS.rotation : 0 });
  };
  const repeated = settings.pattern === "diagonal" || settings.pattern === "horizontal";

  return (
    <div className="settings-content">
      <fieldset className="settings-section">
        <legend>Pola watermark</legend>
        <div className="pattern-grid">
          {patterns.map(({ id, label, icon: Icon, title }) => (
            <button type="button" key={id} aria-pressed={settings.pattern === id} title={title} onClick={() => choosePattern(id)}>
              <Icon size={16} strokeWidth={1.8} />{label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="settings-section">
        <legend>Teks</legend>
        <div className="setting-field">
          <label htmlFor={`${id}-text`}>Teks utama</label>
          <Input id={`${id}-text`} maxLength={100} placeholder="Mis. KHUSUS BU KOS" value={settings.text} onChange={(event) => set("text", event.target.value)} />
        </div>
        <div className="setting-field">
          <label htmlFor={`${id}-secondary`}>Teks kedua <small>Opsional</small></label>
          <Input id={`${id}-secondary`} maxLength={100} placeholder="Mis. 27-12-2026" value={settings.secondary} onChange={(event) => set("secondary", event.target.value)} />
        </div>
      </fieldset>

      <fieldset className="settings-section settings-appearance">
        <legend>Tampilan</legend>
        <div className="settings-columns">
          <div className="setting-field">
            <label htmlFor={`${id}-font`}>Jenis font</label>
            <Select value={settings.fontFamily} onValueChange={(value: FontFamily) => set("fontFamily", value)}>
              <SelectTrigger id={`${id}-font`}><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="sans">Sans Serif</SelectItem><SelectItem value="serif">Serif</SelectItem><SelectItem value="mono">Monospace</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="setting-field">
            <label htmlFor={`${id}-weight`}>Bobot font</label>
            <Select value={String(settings.fontWeight)} onValueChange={(value) => set("fontWeight", Number(value))}>
              <SelectTrigger id={`${id}-weight`}><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="400">Reguler</SelectItem><SelectItem value="700">Tebal</SelectItem></SelectContent>
            </Select>
          </div>
        </div>
        <SettingSlider label="Ukuran font" min={8} max={96} value={settings.fontSize} unit=" px" onChange={(value) => set("fontSize", value)} />
        <ColorField value={settings.color} onChange={(value) => set("color", value)} />
        <SettingSlider label="Opasitas" min={0} max={100} value={settings.opacity} unit="%" onChange={(value) => set("opacity", value)} />
      </fieldset>

      <fieldset className="settings-section">
        <legend>Tata letak</legend>
        <SettingSlider label="Rotasi" min={0} max={360} value={settings.rotation} unit="°" onChange={(value) => set("rotation", value)} />
        {repeated && <>
          <SettingSlider label="Jarak horizontal" min={0} max={350} value={settings.spacingX} unit=" px" onChange={(value) => set("spacingX", value)} />
          <SettingSlider label="Jarak vertikal" min={0} max={350} value={settings.spacingY} unit=" px" onChange={(value) => set("spacingY", value)} />
        </>}
        {settings.pattern === "custom" && <>
          <SettingSlider label="Posisi horizontal" min={0} max={100} value={settings.positionX} unit="%" onChange={(value) => set("positionX", value)} />
          <SettingSlider label="Posisi vertikal" min={0} max={100} value={settings.positionY} unit="%" onChange={(value) => set("positionY", value)} />
        </>}
      </fieldset>
    </div>
  );
}

export function ResetSettings({ onReset }: { onReset: () => void }) {
  return <Button variant="ghost" className="icon-button" aria-label="Reset pengaturan" title="Reset pengaturan" onClick={onReset}><RotateCcw size={16} /></Button>;
}
