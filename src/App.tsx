import { useEffect, useRef, useState } from 'react';
import { GtaWorldEngine } from './game/engine';
import type { HudSnapshot, QualityPreset, WeaponId } from './game/types';
import { MISSION_SEQUENCE, SPAWN_POINT } from './game/worldLayout';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { PauseModal } from './components/PauseModal';
import { WastedOverlay } from './components/WastedOverlay';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  health: 100,
  maxHealth: 100,
  armor: 50,
  maxArmor: 100,
  stamina: 100,
  cash: 2450,
  wantedStars: 0,
  wantedFlashing: false,
  weaponId: 'pistol',
  ammo: 48,
  maxAmmo: 12,
  inVehicle: false,
  vehicleName: '',
  vehicleCategory: '',
  speedMph: 0,
  district: 'Downtown Solis',
  street: 'Power St',
  interactPrompt: null,
  mission: MISSION_SEQUENCE[0],
  completedMissions: 0,
  stuntJumpsDone: 0,
  playerX: SPAWN_POINT.x,
  playerZ: SPAWN_POINT.z,
  playerHeading: SPAWN_POINT.heading,
  cameraHeading: SPAWN_POINT.heading,
  blips: [],
  toastBanner: null,
  fpsEstimate: 60,
  isEcoActive: true,
  muted: false,
  qualityPreset: 'low',
  gameoverReason: 'wasted',
  runStats: {
    cashEarned: 0,
    missionsDone: 0,
    peakStars: 0,
    timeSurvivedSec: 0,
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GtaWorldEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let engine: GtaWorldEngine | null = null;
    try {
      engine = new GtaWorldEngine(container, (snapshot) => {
        setHud(snapshot);
      });
      engineRef.current = engine;

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        engine.startGame();
      } else {
        document.body.dataset.state = 'title';
      }
    } catch {
      setWebglError(true);
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => engineRef.current?.startGame();
  const handlePause = () => engineRef.current?.pauseGame();
  const handleResume = () => engineRef.current?.resumeGame();
  const handleRestart = () => engineRef.current?.restartFullRun();
  const handleTitle = () => engineRef.current?.returnToTitle();
  const handleToggleMute = () => engineRef.current?.toggleMute();
  const handleSelectWeapon = (id: WeaponId) => engineRef.current?.selectWeapon(id);
  const handleChangeQuality = (preset: QualityPreset) =>
    engineRef.current?.setQualityPreset(preset);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b1018]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        data-testid="game-viewport"
        className="w-full h-full"
      />

      {webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b1018] p-6 text-center">
          <div className="max-w-md border border-white/15 bg-[#121925] p-6">
            <h1 className="font-display text-3xl text-white mb-2">GTA A5</h1>
            <p className="text-sm text-slate-300">
              WebGL 3D rendering is unavailable in this browser session. Enable WebGL to launch 3D Los Santos.
            </p>
          </div>
        </div>
      )}

      {!webglError && hud.mode === 'title' && (
        <TitleScreen
          qualityPreset={hud.qualityPreset}
          onChangeQuality={handleChangeQuality}
          onStart={handleStart}
        />
      )}

      {!webglError && hud.mode === 'playing' && (
        <GameHud
          hud={hud}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onSelectWeapon={handleSelectWeapon}
        />
      )}

      {!webglError && hud.mode === 'paused' && (
        <PauseModal
          qualityPreset={hud.qualityPreset}
          isEcoActive={hud.isEcoActive}
          onChangeQuality={handleChangeQuality}
          onResume={handleResume}
          onRestart={handleRestart}
          onTitle={handleTitle}
        />
      )}

      {!webglError && hud.mode === 'gameover' && (
        <WastedOverlay
          reason={hud.gameoverReason}
          runStats={hud.runStats}
          onRespawn={handleStart}
          onTitle={handleTitle}
        />
      )}
    </main>
  );
}
