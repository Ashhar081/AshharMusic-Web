import { useMemo, useState } from 'react';
import { RotateCcw, Save, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { EQ_BAND_FREQS_HZ, EQ_MAX_GAIN_DB, EQ_PRESETS, eqBandCategory, eqBandLabel } from '../lib/constants';
import { UserEqPreset } from '../types';

interface EqualizerModalProps {
  open: boolean;
  enabled: boolean;
  presetName: string;
  gainsDb: number[];
  userPresets: UserEqPreset[];
  onClose: () => void;
  onChangeEnabled: (enabled: boolean) => void;
  onSelectPreset: (name: string, gainsDb: number[]) => void;
  onChangeBand: (index: number, gainDb: number) => void;
  onSaveUserPreset: (name: string) => void;
  onDeleteUserPreset: (name: string) => void;
}

export function EqualizerModal({
  open,
  enabled,
  presetName,
  gainsDb,
  userPresets,
  onClose,
  onChangeEnabled,
  onSelectPreset,
  onChangeBand,
  onSaveUserPreset,
  onDeleteUserPreset,
}: EqualizerModalProps) {
  const [newName, setNewName] = useState('');

  const { linePath, areaPath, pts } = useMemo(() => {
    const W = 560;
    const H = 136;
    const padX = 16;
    const midY = H / 2;
    const maxPx = H / 2 - 14;
    const stepX = (W - padX * 2) / Math.max(1, gainsDb.length - 1);
    const points = gainsDb.map((g, i) => ({
      x: padX + i * stepX,
      y: midY - (Math.max(-EQ_MAX_GAIN_DB, Math.min(EQ_MAX_GAIN_DB, g)) / EQ_MAX_GAIN_DB) * maxPx,
    }));
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const cx = (prev.x + curr.x) / 2;
      d += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    const area = `${d} L ${points[points.length - 1].x} ${midY} L ${points[0].x} ${midY} Z`;
    return { linePath: d, areaPath: area, pts: points };
  }, [gainsDb]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm p-0 md:p-4">
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-t-[28px] md:rounded-[28px] border overflow-hidden shadow-2xl"
        style={{ background: 'var(--am-surface)', borderColor: 'var(--am-border-strong)' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--am-border)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(var(--am-accent-rgb), 0.16)', color: 'var(--am-accent)' }}>
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">15-Band Equalizer Studio</h2>
              <p className="text-xs" style={{ color: 'var(--am-text-muted)' }}>
                Real Web Audio parametric curve · {presetName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onChangeEnabled(!enabled)}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold transition-all"
              style={
                enabled
                  ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)' }
                  : { background: 'var(--am-surface-highest)', color: 'var(--am-text-muted)' }
              }
            >
              {enabled ? 'EQ ON' : 'EQ OFF'}
            </button>
            <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 flex flex-col gap-5">
          {/* Curve graph */}
          <div className="rounded-2xl p-3 border" style={{ background: 'var(--am-surface-lowest)', borderColor: 'var(--am-border)' }}>
            <svg viewBox="0 0 560 136" className="w-full h-32">
              <line x1="16" y1="68" x2="544" y2="68" stroke="rgba(154,166,160,0.28)" strokeDasharray="5 5" />
              <line x1="16" y1="14" x2="544" y2="14" stroke="rgba(154,166,160,0.12)" strokeDasharray="3 5" />
              <line x1="16" y1="122" x2="544" y2="122" stroke="rgba(154,166,160,0.12)" strokeDasharray="3 5" />
              <path d={areaPath} fill={enabled ? 'rgba(var(--am-accent-rgb), 0.2)' : 'rgba(154,166,160,0.08)'} />
              <path
                d={linePath}
                fill="none"
                stroke={enabled ? 'var(--am-accent)' : 'rgba(154,166,160,0.4)'}
                strokeWidth="3"
                strokeLinecap="round"
              />
              {pts.map((p, idx) => (
                <circle
                  key={idx}
                  cx={p.x}
                  cy={p.y}
                  r="4"
                  fill={enabled ? 'var(--am-accent)' : 'rgba(154,166,160,0.4)'}
                />
              ))}
            </svg>
          </div>

          {/* Preset pills */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--am-text-muted)' }}>
                Studio Presets
              </span>
              <button
                type="button"
                onClick={() => onSelectPreset('Default', EQ_BAND_FREQS_HZ.map(() => 0))}
                className="flex items-center gap-1 text-xs hover:underline am-accent-text"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Flat
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {EQ_PRESETS.map((p) => {
                const active = presetName === p.name;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      if (!enabled) onChangeEnabled(true);
                      onSelectPreset(p.name, p.gainsDb);
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-all"
                    style={
                      active
                        ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)', borderColor: 'var(--am-accent)' }
                        : { background: 'var(--am-surface-high)', borderColor: 'var(--am-border)', color: 'var(--am-text)' }
                    }
                  >
                    {p.name}
                  </button>
                );
              })}
              {userPresets.map((p) => {
                const active = presetName === p.name;
                return (
                  <div
                    key={`user-${p.name}`}
                    className="inline-flex items-center rounded-full border overflow-hidden"
                    style={
                      active
                        ? { background: 'var(--am-accent)', color: 'var(--am-on-accent)', borderColor: 'var(--am-accent)' }
                        : { background: 'var(--am-surface-high)', borderColor: 'var(--am-border)' }
                    }
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!enabled) onChangeEnabled(true);
                        onSelectPreset(p.name, p.gainsDb);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold"
                    >
                      {p.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteUserPreset(p.name)}
                      className="pr-2.5 pl-0.5 py-1.5 opacity-70 hover:opacity-100"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 15 Sliders */}
          <div className={`overflow-x-auto pb-2 ${enabled ? '' : 'opacity-50'}`}>
            <div className="grid grid-cols-[repeat(15,minmax(38px,1fr))] gap-1.5 min-w-[600px]">
              {EQ_BAND_FREQS_HZ.map((hz, i) => {
                const val = Number(gainsDb[i] ?? 0);
                return (
                  <div
                    key={hz}
                    className="flex flex-col items-center gap-1.5 rounded-xl py-2.5 px-1 border"
                    style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)' }}
                  >
                    <span className="text-[9px] font-bold tabular-nums am-accent-text">
                      {val > 0 ? `+${val.toFixed(0)}` : val.toFixed(0)}
                    </span>
                    <input
                      type="range"
                      min={-EQ_MAX_GAIN_DB}
                      max={EQ_MAX_GAIN_DB}
                      step={0.5}
                      value={val}
                      onChange={(e) => {
                        if (!enabled) onChangeEnabled(true);
                        onChangeBand(i, Number(e.target.value));
                      }}
                      className="h-28 w-4 am-eq-slider"
                      aria-label={`${eqBandLabel(hz)} Hz`}
                    />
                    <span className="text-[10px] font-bold">{eqBandLabel(hz)}</span>
                    <span className="text-[8px] tracking-wider" style={{ color: 'var(--am-text-muted)' }}>
                      {eqBandCategory(hz)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Save custom preset */}
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Save current curve as custom preset..."
              className="flex-1 rounded-2xl px-3.5 py-2.5 text-sm border outline-none"
              style={{ background: 'var(--am-surface-low)', borderColor: 'var(--am-border)', color: 'var(--am-text)' }}
              maxLength={24}
            />
            <button
              type="button"
              onClick={() => {
                const trimmed = newName.trim();
                if (!trimmed) return;
                onSaveUserPreset(trimmed);
                setNewName('');
              }}
              className="px-4 py-2.5 rounded-2xl text-sm font-semibold flex items-center gap-1.5 am-accent-bg"
            >
              <Save className="w-4 h-4" /> Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
