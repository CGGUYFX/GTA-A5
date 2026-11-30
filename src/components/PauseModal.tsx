import {
  IS_OFFLINE_STANDALONE,
  downloadChromebookHtml,
} from '../game/downloadChromebookHtml';
import type { QualityPreset } from '../game/types';

const QUALITY_OPTIONS: Array<{ id: QualityPreset; label: string }> = [
  { id: 'ultra-low', label: 'Ultra Low' },
  { id: 'low', label: 'Low' },
  { id: 'high', label: 'High' },
];

interface PauseModalProps {
  qualityPreset: QualityPreset;
  isEcoActive: boolean;
  onChangeQuality: (preset: QualityPreset) => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  qualityPreset,
  isEcoActive,
  onChangeQuality,
  onResume,
  onRestart,
  onTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-lg bg-[#0d121b] border border-white/20 p-6 md:p-7 shadow-2xl">
        <div className="flex items-baseline justify-between border-b border-white/15 pb-3 mb-5">
          <h2 className="font-display text-3xl tracking-wide uppercase text-white">
            GTA A5 · Paused
          </h2>
          <span className="text-xs text-slate-300">
            3D Open-World Edition
          </span>
        </div>

        {/* Graphics Quality Preset */}
        <div className="mb-4 flex items-center justify-between gap-3 bg-[#121925] border border-white/10 p-3.5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Graphics Quality
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {isEcoActive
                ? 'Software renderer detected · Ultra Low gives max FPS.'
                : 'Adjust resolution, fog range, and real-time shadows.'}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Graphics Quality">
            {QUALITY_OPTIONS.map((opt) => {
              const active = qualityPreset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-quality={opt.id}
                  aria-pressed={active}
                  onClick={() => onChangeQuality(opt.id)}
                  className={`px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                    active
                      ? 'bg-[#36a853] border-[#36a853] text-white'
                      : 'bg-[#192230] border-white/15 text-slate-300 hover:bg-[#233044]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chromebook Offline Export */}
        {!IS_OFFLINE_STANDALONE && (
          <div className="mb-5 flex items-center justify-between gap-3 bg-[#121925] border border-white/10 p-3.5">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Offline Chromebook File
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Save a standalone single-file HTML game to play offline.
              </div>
            </div>
            <button
              type="button"
              onClick={downloadChromebookHtml}
              className="px-3.5 py-2 bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Download HTML
            </button>
          </div>
        )}

        {/* Controls Reference */}
        <div className="bg-[#121925] border border-white/10 p-3.5 mb-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#facc15] mb-2">
            Keyboard & Trackpad Controls
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-200">
            <div><span className="font-hud-mono text-white">WASD / Arrows</span> Move / Steer Car</div>
            <div><span className="font-hud-mono text-white">F</span> Enter / Exit / Hijack</div>
            <div><span className="font-hud-mono text-white">Space</span> Jump / Handbrake</div>
            <div><span className="font-hud-mono text-white">Shift</span> Sprint / Nitro Boost</div>
            <div><span className="font-hud-mono text-white">Mouse / J</span> Shoot (On Foot & In Car)</div>
            <div><span className="font-hud-mono text-white">Q / E</span> Rotate Aim</div>
            <div><span className="font-hud-mono text-white">1 - 7</span> Fists / Guns / RPG</div>
            <div><span className="font-hud-mono text-white">C / R / M</span> 3D Cam / Reset / Mute</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onResume}
            className="flex-1 px-5 py-2.5 bg-[#36a853] hover:bg-[#2e9448] text-white font-display text-lg uppercase tracking-wide cursor-pointer whitespace-nowrap"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="px-4 py-2.5 bg-[#1b2434] hover:bg-[#263348] text-white text-sm font-semibold border border-white/15 cursor-pointer whitespace-nowrap"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="px-4 py-2.5 bg-[#1b2434] hover:bg-[#263348] text-slate-200 text-sm font-semibold border border-white/15 cursor-pointer whitespace-nowrap"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
}
