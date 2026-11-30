import { Volume2, VolumeX, Pause, Video } from 'lucide-react';
import type { HudSnapshot, WeaponId } from '../game/types';
import { WEAPONS, WEAPON_ORDER } from '../game/worldLayout';
import { Minimap } from './Minimap';

interface GameHudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
  onSelectWeapon: (id: WeaponId) => void;
}

export function GameHud({
  hud,
  onPause,
  onToggleMute,
  onSelectWeapon,
}: GameHudProps) {
  const starIndices = [1, 2, 3, 4, 5];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
      {/* Critical Low HP Peripheral Red Vignette */}
      {hud.health <= 30 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(220, 38, 38, 0.55)',
          }}
        />
      )}

      {/* TOP ROW: Left Step-by-Step Mission Objective | Right Wanted Stars + Cash + Weapon + Utility */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Compact Mission Objective */}
        <div className="max-w-xs bg-[#0b1018]/88 border border-white/15 px-3.5 py-2.5 shadow-lg">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#facc15]">
            {hud.mission.title}
          </div>
          <div className="text-xs md:text-sm text-white/95 leading-snug mt-0.5">
            {hud.mission.objective}
          </div>
        </div>

        {/* Top-Right Classic GTA Cluster */}
        <div className="flex flex-col items-end gap-1.5">
          {/* Utility Controls Row */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              title="Mute [M]"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 flex items-center justify-center bg-[#0b1018]/88 hover:bg-[#1b2433] border border-white/15 text-white cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Cycle 3D camera"
              title="3D Camera [C]"
              onClick={(e) => {
                e.currentTarget.blur();
                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' }));
              }}
              className="w-8 h-8 flex items-center justify-center bg-[#0b1018]/88 hover:bg-[#1b2433] border border-white/15 text-white cursor-pointer"
            >
              <Video className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              title="Pause [Esc / P]"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-8 h-8 flex items-center justify-center bg-[#0b1018]/88 hover:bg-[#1b2433] border border-white/15 text-white cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* 5 Wanted Stars */}
          <div
            className="flex items-center gap-1 bg-[#0b1018]/70 border border-white/10 px-2 py-1"
            aria-label={`Wanted level ${hud.wantedStars} of 5`}
          >
            {starIndices.map((idx) => {
              const active = idx <= hud.wantedStars;
              return (
                <svg
                  key={idx}
                  viewBox="0 0 24 24"
                  className={`w-6 h-6 transition-transform ${
                    active ? 'scale-105' : 'opacity-45'
                  }`}
                >
                  <path
                    d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.3 6.1 20.5l1.2-6.6-4.8-4.6 6.6-.9z"
                    fill={
                      active
                        ? hud.wantedFlashing
                          ? '#f8fafc'
                          : '#facc15'
                        : '#1e293b'
                    }
                    stroke="#090d14"
                    strokeWidth="2"
                  />
                </svg>
              );
            })}
          </div>

          {/* Cash Readout */}
          <div className="font-display font-bold text-2xl md:text-3xl tracking-tight text-[#4ade80] gta-toast-shadow font-hud-mono">
            ${hud.cash.toLocaleString()}
          </div>

          {/* Weapon Slots + Ammo */}
          <div className="flex flex-wrap justify-end items-center gap-1 pointer-events-auto max-w-xl">
            {WEAPON_ORDER.map((wid) => {
              const spec = WEAPONS[wid];
              const active = hud.weaponId === wid;
              return (
                <button
                  key={wid}
                  type="button"
                  tabIndex={-1}
                  aria-label={`Select ${spec.name} [${spec.keyLabel}]`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectWeapon(wid);
                  }}
                  className={`px-2 py-1 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#090d14] border-white'
                      : 'bg-[#0b1018]/85 text-slate-200 border-white/15 hover:bg-[#192230]'
                  }`}
                >
                  [{spec.keyLabel}] {spec.shortName}
                </button>
              );
            })}
          </div>

          {hud.weaponId !== 'unarmed' && (
            <div className="font-hud-mono text-sm font-bold text-white gta-toast-shadow">
              {WEAPONS[hud.weaponId].name} · ∞ · {WEAPONS[hud.weaponId].roleHint}
            </div>
          )}
        </div>
      </div>

      {/* TOP-CENTER TOAST BANNER (keeps central 3D viewport unobstructed) */}
      {hud.toastBanner && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="font-display text-lg md:text-2xl tracking-wide text-white gta-toast-shadow whitespace-nowrap">
            {hud.toastBanner}
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER CONTEXTUAL INTERACT PROMPT (keeps 3D player & car unobstructed) */}
      {hud.interactPrompt && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-4 py-1.5 bg-[#0b1018]/92 border border-white/25 text-sm font-semibold text-white shadow-lg whitespace-nowrap">
            {hud.interactPrompt}
          </div>
        </div>
      )}

      {/* BOTTOM ROW: Left GTA 5 Minimap | Right Speedometer & District */}
      <div className="flex items-end justify-between gap-4">
        <Minimap
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          cameraHeading={hud.cameraHeading}
          health={hud.health}
          maxHealth={hud.maxHealth}
          armor={hud.armor}
          maxArmor={hud.maxArmor}
          stamina={hud.stamina}
          blips={hud.blips}
        />

        <div className="flex flex-col items-end text-right">
          {hud.inVehicle && (
            <div className="mb-1 flex items-baseline gap-2">
              <span className="font-display font-bold text-4xl md:text-5xl text-white gta-toast-shadow font-hud-mono">
                {hud.speedMph}
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200 gta-toast-shadow">
                MPH
              </span>
            </div>
          )}
          {hud.inVehicle && (
            <div className="text-sm font-semibold text-[#facc15] gta-toast-shadow">
              {hud.vehicleName} · {hud.vehicleCategory}
            </div>
          )}
          <div className="font-display text-lg md:text-xl text-white tracking-wide gta-toast-shadow">
            {hud.district}
          </div>
          <div className="text-xs text-slate-200 gta-toast-shadow">
            {hud.street}
          </div>
        </div>
      </div>
    </div>
  );
}
