import { useEffect, useState } from 'react';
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

interface TitleScreenProps {
  qualityPreset: QualityPreset;
  onChangeQuality: (preset: QualityPreset) => void;
  onStart: () => void;
}

export function TitleScreen({
  qualityPreset,
  onChangeQuality,
  onStart,
}: TitleScreenProps) {
  const [showControls, setShowControls] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-none">
      {/* Upper-left negative space title lockup & primary action */}
      <div className="max-w-md pointer-events-auto bg-[#0b1018]/85 border border-white/15 p-6 shadow-2xl">
        {/* Custom GTA A5 Crest SVG Lockup */}
        <svg
          viewBox="0 0 462 112"
          className="w-72 md:w-80 h-auto mb-3"
          role="img"
          aria-label="GTA A5"
        >
          {/* Heavy white/black GTA A5 stencil text */}
          <text
            x="6"
            y="82"
            fill="#ffffff"
            stroke="#090d14"
            strokeWidth="10"
            paintOrder="stroke fill"
            fontFamily="Impact, 'Arial Narrow', sans-serif"
            fontWeight="700"
            fontSize="78"
            letterSpacing="2"
          >
            GTA <tspan fill="#4ade80">A5</tspan>
          </text>
          {/* Iconic Green Ribbon tucked cleanly right with spacing */}
          <path
            d="M320 22 L452 22 L444 56 L314 56 Z"
            fill="#2d8a4e"
            stroke="#090d14"
            strokeWidth="4"
          />
          <text
            x="383"
            y="45"
            textAnchor="middle"
            fill="#f8fafc"
            fontFamily="Impact, 'Arial Narrow', sans-serif"
            fontWeight="700"
            fontSize="19"
            letterSpacing="2"
          >
            3D EDITION
          </text>
        </svg>

        <p className="text-sm text-slate-200 leading-relaxed mb-5">
          Full 3D open-world Los Santos with Downtown towers, Vespucci Beach, Grand Senora Desert, Paleto Forest, Alpine Snow Peaks, and Lago Zancudo Swamp. Built for smooth Chromebook play.
        </p>

        <div className="flex flex-wrap items-center gap-3 mb-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3 bg-[#36a853] hover:bg-[#2e9448] active:bg-[#267d3d] text-white font-display text-xl tracking-wide uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
          >
            Play Free Roam
          </button>

          {!IS_OFFLINE_STANDALONE && (
            <button
              type="button"
              onClick={downloadChromebookHtml}
              className="px-4 py-3 bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Download HTML File
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowControls((v) => !v)}
            className="px-4 py-3 bg-[#192230] hover:bg-[#233044] text-slate-100 text-sm font-semibold border border-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {showControls ? 'Hide Controls' : 'Chromebook Controls'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs text-slate-300">
          <span className="font-semibold uppercase tracking-wider text-slate-200 whitespace-nowrap">
            Graphics Quality
          </span>
          <div className="flex items-center gap-1.5" role="group" aria-label="Graphics Quality">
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

        {showControls && (
          <div className="mt-4 pt-3 border-t border-white/10 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-200">
            <div><span className="font-hud-mono text-emerald-400">WASD / Arrows</span> Move / Drive</div>
            <div><span className="font-hud-mono text-emerald-400">F</span> Enter / Hijack Car</div>
            <div><span className="font-hud-mono text-emerald-400">Space</span> Jump / Handbrake</div>
            <div><span className="font-hud-mono text-emerald-400">Shift</span> Sprint / Nitro</div>
            <div><span className="font-hud-mono text-emerald-400">Mouse / J</span> Shoot (Car Too)</div>
            <div><span className="font-hud-mono text-emerald-400">Q / E</span> Rotate Aim</div>
            <div><span className="font-hud-mono text-emerald-400">1 - 7</span> Switch Weapons</div>
            <div><span className="font-hud-mono text-emerald-400">C / R</span> 3D Cam / Reset Car</div>
          </div>
        )}
      </div>

      {/* Flat borderless inline control hint at bottom safe margin */}
      <div className="text-center text-xs md:text-sm text-white/90 hud-text-stroke font-medium tracking-wide">
        WASD Move/Drive · F Enter Car · Click or J Aim & Shoot · Space Jump/Handbrake · C 3D Camera · Esc Pause
      </div>
    </div>
  );
}
