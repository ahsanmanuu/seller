'use client';

import React, { useEffect, useState } from 'react';
import {
  DEFAULT_MOTION_CONFIG,
  MOTION_EFFECT_META,
  MOTION_PRESETS,
  type MotionConfig,
  type MotionEffectsMap,
} from '@/lib/motion/motion-config';

interface MotionStudioPanelProps {
  storeId: string;
}

export const MotionStudioPanel: React.FC<MotionStudioPanelProps> = ({ storeId }) => {
  const [config, setConfig] = useState<MotionConfig>(DEFAULT_MOTION_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const pushLivePreview = (next: MotionConfig) => {
    try {
      (window as any).SellerHubMotion?.applyConfig?.(next);
      document.querySelectorAll('iframe').forEach((f) => {
        try {
          f.contentWindow?.postMessage(
            { type: 'sellerhub-motion-config', config: next },
            window.location.origin
          );
        } catch {}
      });
    } catch {}
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/seller/motion-settings?storeId=${encodeURIComponent(storeId || 'artisancrafts')}`, {
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        if (d?.success && d.motion) {
          setConfig(d.motion);
          pushLivePreview(d.motion);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [storeId]);

  const update = (patch: Partial<MotionConfig>) => {
    const next: MotionConfig = {
      ...config,
      ...patch,
      effects: { ...config.effects, ...(patch.effects || {}) },
    };
    setConfig(next);
    pushLivePreview(next);
  };

  const toggleEffect = (key: keyof MotionEffectsMap) => {
    update({ effects: { ...config.effects, [key]: !config.effects[key] } });
  };

  const applyPreset = (preset: MotionConfig['preset']) => {
    const p = MOTION_PRESETS[preset];
    update({ preset, ...p });
  };

  const save = async (reset = false) => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/seller/motion-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reset ? { storeId, reset: true } : { storeId, motion: config }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Failed to save');
      setConfig(data.motion);
      pushLivePreview(data.motion);
      setStatusMsg(reset ? 'Reset to defaults & synced.' : 'Saved & synced to published store.');
    } catch (e: any) {
      setStatusMsg(e?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/50 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="font-bold text-slate-900 dark:text-white text-xs">
            Motion &amp; Micro-Interactions (10 Effects)
          </h4>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Applies live across your storefront &amp; future publishes.
          </p>
        </div>
        <label className="inline-flex items-center gap-1.5 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => update({ enabled: e.target.checked })}
            className="rounded accent-indigo-600"
          />
          <span className="font-semibold text-[11px]">{config.enabled ? 'On' : 'Off'}</span>
        </label>
      </div>

      {/* Presets */}
      <div className="grid grid-cols-4 gap-1" data-pill-glide>
        {(['snappy', 'luxury', 'playful', 'minimal'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => applyPreset(p)}
            className={`px-2 py-1.5 rounded-lg text-[10px] font-bold capitalize border transition cursor-pointer ${
              config.preset === p
                ? 'bg-indigo-600 text-white border-indigo-500 active'
                : 'bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-2 gap-2.5">
        <label className="space-y-1">
          <span className="flex justify-between text-[10px] text-slate-600 dark:text-slate-400">
            <span>Intensity</span>
            <strong className="font-mono">{config.intensity.toFixed(2)}x</strong>
          </span>
          <input
            type="range"
            min="0.3"
            max="1.5"
            step="0.05"
            value={config.intensity}
            onChange={(e) => update({ intensity: Number(e.target.value) })}
            className="w-full accent-indigo-600"
          />
        </label>
        <label className="space-y-1">
          <span className="flex justify-between text-[10px] text-slate-600 dark:text-slate-400">
            <span>Speed</span>
            <strong className="font-mono">{config.speedMultiplier.toFixed(2)}x</strong>
          </span>
          <input
            type="range"
            min="0.5"
            max="1.8"
            step="0.05"
            value={config.speedMultiplier}
            onChange={(e) => update({ speedMultiplier: Number(e.target.value) })}
            className="w-full accent-indigo-600"
          />
        </label>
        <label className="space-y-1">
          <span className="flex justify-between text-[10px] text-slate-600 dark:text-slate-400">
            <span>Hold Confirm</span>
            <strong className="font-mono">{config.holdDurationMs}ms</strong>
          </span>
          <input
            type="range"
            min="500"
            max="2500"
            step="50"
            value={config.holdDurationMs}
            onChange={(e) => update({ holdDurationMs: Number(e.target.value) })}
            className="w-full accent-indigo-600"
          />
        </label>
        <label className="space-y-1">
          <span className="flex justify-between text-[10px] text-slate-600 dark:text-slate-400">
            <span>Magnetic Pull</span>
            <strong className="font-mono">{config.magneticStrengthPx}px</strong>
          </span>
          <input
            type="range"
            min="2"
            max="18"
            step="1"
            value={config.magneticStrengthPx}
            onChange={(e) => update({ magneticStrengthPx: Number(e.target.value) })}
            className="w-full accent-indigo-600"
          />
        </label>
        <label className="space-y-1">
          <span className="flex justify-between text-[10px] text-slate-600 dark:text-slate-400">
            <span>Velocity Tilt</span>
            <strong className="font-mono">{config.tiltMaxDeg}°</strong>
          </span>
          <input
            type="range"
            min="2"
            max="14"
            step="1"
            value={config.tiltMaxDeg}
            onChange={(e) => update({ tiltMaxDeg: Number(e.target.value) })}
            className="w-full accent-indigo-600"
          />
        </label>
        <label className="space-y-1">
          <span className="flex justify-between text-[10px] text-slate-600 dark:text-slate-400">
            <span>Heart Color</span>
            <strong className="font-mono">{config.heartColor}</strong>
          </span>
          <input
            type="color"
            value={config.heartColor}
            onChange={(e) => update({ heartColor: e.target.value })}
            className="w-full h-7 rounded cursor-pointer border border-slate-200 dark:border-white/10"
          />
        </label>
      </div>

      {/* Individual Effect Toggles */}
      <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-white/10">
        {MOTION_EFFECT_META.map((ef) => (
          <label
            key={ef.key}
            className="flex items-start justify-between gap-2 p-1.5 rounded-lg hover:bg-white/70 dark:hover:bg-white/5 cursor-pointer"
          >
            <div className="min-w-0">
              <div className="font-semibold text-[11px] text-slate-800 dark:text-slate-200">
                {ef.label}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                {ef.desc}
              </div>
            </div>
            <input
              type="checkbox"
              checked={config.effects[ef.key]}
              disabled={!config.enabled || loading}
              onChange={() => toggleEffect(ef.key)}
              className="mt-0.5 rounded accent-indigo-600 shrink-0"
            />
          </label>
        ))}
      </div>

      {/* Accessibility */}
      <label className="flex items-center justify-between gap-2 text-[10px] text-slate-600 dark:text-slate-400 cursor-pointer pt-1 border-t border-slate-200 dark:border-white/10">
        <span>Respect OS Reduced Motion</span>
        <input
          type="checkbox"
          checked={config.respectReducedMotion}
          onChange={(e) => update({ respectReducedMotion: e.target.checked })}
          className="rounded accent-indigo-600"
        />
      </label>

      {statusMsg && (
        <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
          {statusMsg}
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          data-magnetic
          disabled={saving}
          onClick={() => save(false)}
          className="flex-1 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save & Sync Motion'}
        </button>
        <button
          type="button"
          data-hold-confirm
          data-hold-ms="700"
          disabled={saving}
          onClick={() => save(true)}
          className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
          title="Hold to reset motion settings to default"
        >
          Hold Reset
        </button>
      </div>
    </div>
  );
};
