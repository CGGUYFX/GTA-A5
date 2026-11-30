interface WastedOverlayProps {
  reason: 'wasted' | 'busted';
  runStats: {
    cashEarned: number;
    missionsDone: number;
    peakStars: number;
    timeSurvivedSec: number;
  };
  onRespawn: () => void;
  onTitle: () => void;
}

export function WastedOverlay({
  reason,
  runStats,
  onRespawn,
  onTitle,
}: WastedOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-md bg-[#0a0d12]/95 border-y-2 border-red-600/80 px-6 py-7 text-center shadow-2xl">
        <h2 className="font-display text-6xl tracking-widest uppercase text-[#ef4444] gta-toast-shadow mb-2">
          {reason === 'busted' ? 'BUSTED' : 'WASTED'}
        </h2>
        <p className="text-xs text-slate-300 mb-5">
          Emergency medical response discharged you at Pillbox Hill Medical Center.
        </p>

        <div className="grid grid-cols-3 gap-2 mb-6 text-left bg-[#121822] border border-white/10 p-3">
          <div>
            <div className="text-[11px] uppercase text-slate-400">Cash Earned</div>
            <div className="font-hud-mono text-base font-bold text-[#4ade80]">
              ${runStats.cashEarned.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-slate-400">Missions</div>
            <div className="font-hud-mono text-base font-bold text-white">
              {runStats.missionsDone}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-slate-400">Peak Heat</div>
            <div className="font-hud-mono text-base font-bold text-[#facc15]">
              {runStats.peakStars} Stars
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onRespawn();
            }}
            className="px-6 py-2.5 bg-[#36a853] hover:bg-[#2e9448] text-white font-display text-lg uppercase tracking-wide cursor-pointer whitespace-nowrap"
          >
            Respawn
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="px-4 py-2.5 bg-[#1b2434] hover:bg-[#263348] text-slate-200 text-sm font-semibold border border-white/15 cursor-pointer whitespace-nowrap"
          >
            Main Title
          </button>
        </div>
      </div>
    </div>
  );
}
