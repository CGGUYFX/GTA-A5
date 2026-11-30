export type GameStateMode = 'title' | 'playing' | 'paused' | 'gameover';

export type QualityPreset = 'ultra-low' | 'low' | 'high';

export type WeaponId =
  | 'unarmed'
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'rifle'
  | 'sniper'
  | 'rpg';

export type VehicleKind = 'sports' | 'sedan' | 'muscle' | 'suv' | 'police';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  roleHint: string;
  keyLabel: string;
  damage: number;
  fireInterval: number;
  range: number;
  spread: number;
  magSize: number;
  pellets?: number;
  splashRadius?: number;
}

export interface BuildingBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  district: string;
  style: 'tower' | 'plaza' | 'commercial' | 'villa' | 'warehouse' | 'pier';
  color: number;
  accentColor: number;
  isLandmark?: boolean;
}

export interface RampSpec {
  id: string;
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  dirX: number;
  dirZ: number;
}

export interface DistrictInfo {
  name: string;
  street: string;
}

export interface MissionStep {
  id: string;
  stepNumber: number;
  title: string;
  objective: string;
  rewardCash: number;
  targetX: number | null;
  targetZ: number | null;
  kind: 'hijack' | 'reach' | 'stunt' | 'evade' | 'collect';
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: 'police' | 'vehicle' | 'mission' | 'stash';
  heading?: number;
}

export interface HudSnapshot {
  mode: GameStateMode;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  cash: number;
  wantedStars: number;
  wantedFlashing: boolean;
  weaponId: WeaponId;
  ammo: number;
  maxAmmo: number;
  inVehicle: boolean;
  vehicleName: string;
  vehicleCategory: string;
  speedMph: number;
  district: string;
  street: string;
  interactPrompt: string | null;
  mission: MissionStep;
  completedMissions: number;
  stuntJumpsDone: number;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  cameraHeading: number;
  blips: MinimapBlip[];
  toastBanner: string | null;
  fpsEstimate: number;
  isEcoActive: boolean;
  muted: boolean;
  qualityPreset: QualityPreset;
  gameoverReason: 'wasted' | 'busted';
  runStats: {
    cashEarned: number;
    missionsDone: number;
    peakStars: number;
    timeSurvivedSec: number;
  };
}
