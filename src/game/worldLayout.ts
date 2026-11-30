import type {
  BuildingBox,
  DistrictInfo,
  MissionStep,
  RampSpec,
  VehicleKind,
  WeaponId,
  WeaponSpec,
} from './types';

export const WORLD_PLAY_RADIUS = 385;
export const BEACH_SAND_X = -310;
export const OCEAN_WATER_X = -340;
export const HILLS_START_Z = -308;
export const DESERT_START_X = 306;
export const SWAMP_START_Z = 306;

export type BiomeKind =
  | 'city'
  | 'beach'
  | 'hills'
  | 'forest'
  | 'snow'
  | 'desert'
  | 'swamp';

export const ROAD_COORDS = [
  -288, -240, -192, -144, -96, -48, 0, 48, 96, 144, 192, 240, 288,
] as const;
export const BLOCK_CENTERS = [
  -264, -216, -168, -120, -72, -24, 24, 72, 120, 168, 216, 264,
] as const;
export const ROAD_LEN = 592;
export const ROAD_WIDTH = 13;
export const SIDEWALK_WIDTH = 2.6;

export const SPAWN_POINT = {
  x: 11.5,
  z: 42,
  heading: Math.PI, // Facing north (-Z) toward Downtown Maze Spire & Los Santos hills sign
};

export const WEAPON_ORDER: WeaponId[] = [
  'unarmed',
  'pistol',
  'smg',
  'shotgun',
  'rifle',
  'sniper',
  'rpg',
];

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  unarmed: {
    id: 'unarmed',
    name: 'Fists',
    shortName: 'Fists',
    roleHint: 'Melee',
    keyLabel: '1',
    damage: 34,
    fireInterval: 0.42,
    range: 2.6,
    spread: 0,
    magSize: 0,
  },
  pistol: {
    id: 'pistol',
    name: 'Combat Pistol',
    shortName: 'Pistol',
    roleHint: 'Semi-Auto',
    keyLabel: '2',
    damage: 45,
    fireInterval: 0.28,
    range: 58,
    spread: 0.02,
    magSize: 12,
  },
  smg: {
    id: 'smg',
    name: 'Micro SMG',
    shortName: 'SMG',
    roleHint: 'Rapid Fire',
    keyLabel: '3',
    damage: 24,
    fireInterval: 0.1,
    range: 46,
    spread: 0.055,
    magSize: 30,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Pump Shotgun',
    shortName: 'Shotgun',
    roleHint: '5-Pellet Spread',
    keyLabel: '4',
    damage: 22,
    fireInterval: 0.65,
    range: 28,
    spread: 0.24,
    magSize: 8,
    pellets: 5,
  },
  rifle: {
    id: 'rifle',
    name: 'Assault Rifle',
    shortName: 'Rifle',
    roleHint: 'Auto Carbine',
    keyLabel: '5',
    damage: 38,
    fireInterval: 0.14,
    range: 78,
    spread: 0.018,
    magSize: 30,
  },
  sniper: {
    id: 'sniper',
    name: 'Heavy Sniper',
    shortName: 'Sniper',
    roleHint: 'High-Power Scope',
    keyLabel: '6',
    damage: 135,
    fireInterval: 0.95,
    range: 115,
    spread: 0.002,
    magSize: 5,
  },
  rpg: {
    id: 'rpg',
    name: 'Rocket Launcher',
    shortName: 'RPG',
    roleHint: 'Explosive Blast',
    keyLabel: '7',
    damage: 165,
    fireInterval: 1.25,
    range: 76,
    spread: 0.01,
    magSize: 1,
    splashRadius: 9.0,
  },
};

export interface VehicleCatalogEntry {
  kind: VehicleKind;
  name: string;
  category: string;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  colorPalette: number[];
}

export const VEHICLE_CATALOG: Record<VehicleKind, VehicleCatalogEntry> = {
  sports: {
    kind: 'sports',
    name: 'Comet SR',
    category: 'Sports',
    maxSpeed: 46,
    accel: 26,
    turnRate: 2.5,
    colorPalette: [0xd92b2b, 0xf2b705, 0x1d7ed6, 0x20a357, 0xf2f4f7],
  },
  muscle: {
    kind: 'muscle',
    name: 'Dominator GT',
    category: 'Muscle',
    maxSpeed: 42,
    accel: 24,
    turnRate: 2.2,
    colorPalette: [0x1f2937, 0xe85d04, 0x0f766e, 0xb91c1c],
  },
  sedan: {
    kind: 'sedan',
    name: 'Tailgater S',
    category: 'Sedan',
    maxSpeed: 34,
    accel: 18,
    turnRate: 2.1,
    colorPalette: [0x3b4252, 0x64748b, 0xd8dee9, 0x4c566a, 0x7c2d12],
  },
  suv: {
    kind: 'suv',
    name: 'Baller LE',
    category: 'SUV',
    maxSpeed: 32,
    accel: 16,
    turnRate: 1.85,
    colorPalette: [0x111827, 0xe5e7eb, 0x374151, 0x1e3a5f],
  },
  police: {
    kind: 'police',
    name: 'LSPD Interceptor',
    category: 'Emergency',
    maxSpeed: 44,
    accel: 25,
    turnRate: 2.45,
    colorPalette: [0x111827],
  },
};

export const STUNT_RAMPS: RampSpec[] = [
  {
    id: 'ramp-downtown',
    x: 0,
    z: 68,
    width: 6.2,
    length: 10,
    height: 3.0,
    dirX: 0,
    dirZ: -1,
  },
  {
    id: 'ramp-docks',
    x: -72,
    z: 240,
    width: 6.6,
    length: 12,
    height: 3.6,
    dirX: 1,
    dirZ: 0,
  },
  {
    id: 'ramp-beach',
    x: -292,
    z: 0,
    width: 6.2,
    length: 10,
    height: 3.0,
    dirX: -1,
    dirZ: 0,
  },
  {
    id: 'ramp-east',
    x: 192,
    z: 0,
    width: 6.4,
    length: 11,
    height: 3.2,
    dirX: 1,
    dirZ: 0,
  },
  {
    id: 'ramp-north-hills',
    x: 0,
    z: -216,
    width: 6.2,
    length: 10,
    height: 3.1,
    dirX: 0,
    dirZ: -1,
  },
  {
    id: 'ramp-south-fwy',
    x: 144,
    z: 240,
    width: 6.6,
    length: 12,
    height: 3.6,
    dirX: -1,
    dirZ: 0,
  },
];

export function generateCityBuildings(): BuildingBox[] {
  const buildings: BuildingBox[] = [];

  // 1. Iconic Downtown Maze Bank-inspired cylindrical glass spire at block (24, -24)
  buildings.push({
    id: 'landmark-maze-spire',
    minX: 14,
    maxX: 34,
    minZ: -34,
    maxZ: -14,
    height: 74,
    district: 'Downtown Solis',
    style: 'tower',
    color: 0xd9dde3,
    accentColor: 0x3a648c,
    isLandmark: true,
  });

  // 2. Massive 12x12 City Block Grid across Los Santos
  let idx = 0;

  for (const bx of BLOCK_CENTERS) {
    for (const bz of BLOCK_CENTERS) {
      // Skip the landmark block (already populated) and leave open central plaza at (24, 24)
      if (bx === 24 && bz === -24) continue;
      if (bx === 24 && bz === 24) {
        // Open spawn corner plaza with a low sleek café pavilion on the far northeast corner
        buildings.push({
          id: 'plaza-pavilion',
          minX: 25,
          maxX: 35,
          minZ: 14,
          maxZ: 24,
          height: 7.5,
          district: 'Downtown Solis',
          style: 'commercial',
          color: 0xe6dfd3,
          accentColor: 0x3b7a57,
        });
        continue;
      }

      // Leave occasional open parks / helipad plazas on outer districts for breathing room
      if ((bx === -168 && bz === 168) || (bx === 168 && bz === -168) || (bx === -72 && bz === -168)) {
        idx++;
        continue;
      }

      const distFromCore = Math.hypot(bx - 10, bz + 10);
      const isDowntown = distFromCore < 90;
      const isNorthHills = bz < -140;
      const isSouthDocks = bz > 140;
      const isWestBeach = bx < -140;
      const isEastSuburbs = bx > 140;

      if (isDowntown) {
        // Two crisp towers/buildings per downtown block with alley gap between them
        const h1 = 30 + ((idx * 13) % 34);
        const h2 = 18 + ((idx * 7) % 18);
        const palette = [0xcad2db, 0xd8cfc2, 0x9aa8b8, 0xe2dcd0];
        const accent = [0x2a547e, 0x456b8c, 0x2f4858, 0x6b7f91];
        buildings.push({
          id: `dt-a-${idx}`,
          minX: bx - 13,
          maxX: bx - 1.5,
          minZ: bz - 12,
          maxZ: bz + 12,
          height: h1,
          district: 'Downtown Solis',
          style: 'tower',
          color: palette[idx % palette.length],
          accentColor: accent[idx % accent.length],
        });
        buildings.push({
          id: `dt-b-${idx}`,
          minX: bx + 2,
          maxX: bx + 13,
          minZ: bz - 11,
          maxZ: bz + 11,
          height: h2,
          district: 'Downtown Solis',
          style: 'commercial',
          color: palette[(idx + 1) % palette.length],
          accentColor: accent[(idx + 2) % accent.length],
        });
      } else if (isNorthHills) {
        const colors = [0xf2ece1, 0xe8dfd1, 0xf7f4ed];
        buildings.push({
          id: `hill-villa-${idx}`,
          minX: bx - 11,
          maxX: bx + 11,
          minZ: bz - 10,
          maxZ: bz + 9,
          height: 8 + ((idx * 3) % 7),
          district: 'Soliswood Hills',
          style: 'villa',
          color: colors[idx % colors.length],
          accentColor: 0xb45309,
        });
      } else if (isSouthDocks) {
        const colors = [0x6b7280, 0x9ca3af, 0x854d0e, 0x334155];
        buildings.push({
          id: `dock-wh-${idx}`,
          minX: bx - 12,
          maxX: bx + 12,
          minZ: bz - 10,
          maxZ: bz + 10,
          height: 10 + ((idx * 5) % 10),
          district: 'La Puerta',
          style: 'warehouse',
          color: colors[idx % colors.length],
          accentColor: 0xd97706,
        });
      } else if (isWestBeach) {
        // Vespucci & Del Perro pastel coastal apartments & surf shops
        const pastel = [0xf6d5b0, 0xf3e5ab, 0xd8ebe4, 0xf4c2c2];
        buildings.push({
          id: `beach-apt-${idx}`,
          minX: bx - 11,
          maxX: bx + 11,
          minZ: bz - 11,
          maxZ: bz + 11,
          height: 11 + ((idx * 4) % 12),
          district: 'Vespucci Beach',
          style: 'commercial',
          color: pastel[idx % pastel.length],
          accentColor: 0x0284c7,
        });
      } else if (isEastSuburbs) {
        // Mirror Park & East Los Santos mid-rises / studios
        const eastPalette = [0xd6cfc4, 0xcbd5e1, 0xe5d3b3, 0xb8c4b8];
        const isStudio = idx % 3 === 0;
        buildings.push({
          id: `east-${idx}`,
          minX: bx - 11,
          maxX: bx + 11,
          minZ: bz - 11,
          maxZ: bz + 11,
          height: isStudio ? 12 + (idx % 6) : 14 + ((idx * 5) % 14),
          district: 'East Los Santos',
          style: isStudio ? 'warehouse' : 'commercial',
          color: eastPalette[idx % eastPalette.length],
          accentColor: 0x475569,
        });
      } else {
        // Inner ring mid-rise commercial & residential blocks
        const palette = [0xd6cfc4, 0xcad2db, 0xe2dcd0];
        buildings.push({
          id: `mid-${idx}`,
          minX: bx - 11,
          maxX: bx + 11,
          minZ: bz - 11,
          maxZ: bz + 11,
          height: 15 + ((idx * 6) % 18),
          district: 'Pillbox Hill',
          style: idx % 4 === 0 ? 'tower' : 'commercial',
          color: palette[idx % palette.length],
          accentColor: 0x475569,
        });
      }
      idx++;
    }
  }

  return buildings;
}

export function groundHeightAt(x: number, z: number): number {
  let y = 0;

  // 1. Vespucci Beach slope into Pacific Ocean on the west
  if (x < BEACH_SAND_X) {
    const t = Math.min(1, (BEACH_SAND_X - x) / 38);
    y -= t * 2.4;
  }

  // 2. Northern Soliswood Hills, Paleto Redwood Forest & Mount Chiliad Snow Peaks
  if (z < HILLS_START_Z) {
    const t = Math.min(1, (HILLS_START_Z - z) / 86);
    const undulation = Math.sin(x * 0.035) * 2.4 + Math.cos(x * 0.02 + z * 0.025) * 1.8;
    const peakBoost = Math.abs(x) > 110 ? 12 : 4;
    y += t * t * (28 + peakBoost) + t * undulation;
  }

  // 3. Eastern Grand Senora Red-Rock Desert dunes & canyon mesas
  if (x > DESERT_START_X && z >= HILLS_START_Z) {
    const t = Math.min(1, (x - DESERT_START_X) / 72);
    const dune = Math.sin(z * 0.045) * 1.6 + Math.cos(x * 0.04 + z * 0.03) * 1.4;
    y += t * 5.2 + t * dune;
  }

  // 4. Southern Lago Zancudo Swamp basin (west) & Canyon Badlands (east)
  if (z > SWAMP_START_Z && x >= BEACH_SAND_X) {
    const t = Math.min(1, (z - SWAMP_START_Z) / 68);
    if (x < 40) {
      // Shallow sunken marsh pools
      y -= t * (1.15 + Math.sin(x * 0.06) * 0.45);
    } else {
      // South-eastern terracotta mesas
      y += t * (4.2 + Math.cos(x * 0.04 + z * 0.04) * 1.5);
    }
  }

  // Vespucci Wooden Pier deck & beach approach ramp at z = 0
  if (Math.abs(z) <= 4.75) {
    if (x <= -304 && x >= -346) {
      y = Math.max(y, 1.08);
    } else if (x < -298 && x > -304) {
      const t = (-298 - x) / 6;
      y = Math.max(y, t * 1.08);
    }
  }

  // Check stunt ramps
  for (const ramp of STUNT_RAMPS) {
    const dx = x - ramp.x;
    const dz = z - ramp.z;
    const along = dx * ramp.dirX + dz * ramp.dirZ;
    const perp = Math.abs(dx * -ramp.dirZ + dz * ramp.dirX);
    if (
      perp <= ramp.width * 0.5 &&
      along >= -ramp.length * 0.5 &&
      along <= ramp.length * 0.5
    ) {
      const progress = (along + ramp.length * 0.5) / ramp.length;
      y = Math.max(y, progress * ramp.height);
    }
  }

  return y;
}

export function getBiomeAt(x: number, z: number): BiomeKind {
  if (x < BEACH_SAND_X + 6) return 'beach';
  if (z < HILLS_START_Z) {
    const h = groundHeightAt(x, z);
    if (h >= 21 || z < -366) return 'snow';
    if (Math.abs(x) > 105) return 'forest';
    return 'hills';
  }
  if (x > DESERT_START_X - 4 && z <= SWAMP_START_Z) return 'desert';
  if (z > SWAMP_START_Z - 4) {
    return x < 40 ? 'swamp' : 'desert';
  }
  return 'city';
}

export function getDistrictAt(x: number, z: number): DistrictInfo {
  if (x < -275 && z >= HILLS_START_Z) {
    return { name: 'Vespucci Beach', street: 'Ocean Front Walk' };
  }
  if (z < -355) {
    return { name: 'Mount Chiliad', street: 'Alpine Summit Trail' };
  }
  if (z < HILLS_START_Z && Math.abs(x) > 115) {
    return { name: 'Paleto Forest', street: 'Great Ocean Timber Rd' };
  }
  if (z < -265) {
    return { name: 'Soliswood Hills', street: 'Galileo Observatory Rd' };
  }
  if (x > 304 && z <= SWAMP_START_Z) {
    return { name: 'Grand Senora Desert', street: 'Route 68 Badlands' };
  }
  if (z > 304) {
    return x < 40
      ? { name: 'Lago Zancudo Marsh', street: 'Cypress Swamp Boardwalk' }
      : { name: 'Grand Senora Desert', street: 'Red-Rock Mesa Rd' };
  }
  if (z > 190) {
    return { name: 'La Puerta', street: 'Elysian Fields Fwy' };
  }
  if (Math.abs(x - 10) < 82 && Math.abs(z + 10) < 82) {
    const nearestStreet =
      Math.abs(x) < 16
        ? 'Alta St'
        : Math.abs(z) < 16
          ? 'San Andreas Ave'
          : 'Power St';
    return { name: 'Downtown Solis', street: nearestStreet };
  }
  if (x < -140) {
    return { name: 'Del Perro', street: 'Del Perro Fwy' };
  }
  if (x > 140) {
    return { name: 'East Los Santos', street: 'Mirror Park Blvd' };
  }
  if (z < -140) {
    return { name: 'Vinewood', street: 'Vinewood Blvd' };
  }
  return { name: 'Pillbox Hill', street: 'Vespucci Blvd' };
}

export function isOnRoad(x: number, z: number): boolean {
  const halfRoad = ROAD_WIDTH * 0.5;
  for (const rx of ROAD_COORDS) {
    if (Math.abs(x - rx) <= halfRoad) return true;
  }
  for (const rz of ROAD_COORDS) {
    if (Math.abs(z - rz) <= halfRoad) return true;
  }
  return false;
}

export const MISSION_SEQUENCE: MissionStep[] = [
  {
    id: 'step-1-hijack',
    stepNumber: 1,
    title: 'Step 1 · Hot Wheels',
    objective: 'Walk up to any car on the street and press F to hijack it.',
    rewardCash: 750,
    targetX: null,
    targetZ: null,
    kind: 'hijack',
  },
  {
    id: 'step-2-downtown',
    stepNumber: 2,
    title: 'Step 2 · Maze Tower Drop',
    objective: 'Drive to the yellow beacon at Downtown Solis Plaza.',
    rewardCash: 1500,
    targetX: 0,
    targetZ: 0,
    kind: 'reach',
  },
  {
    id: 'step-3-stunt',
    stepNumber: 3,
    title: 'Step 3 · Air Time',
    objective: 'Hit any Stunt Ramp at speed or collect the Vespucci Pier Stash.',
    rewardCash: 2250,
    targetX: -280,
    targetZ: 0,
    kind: 'collect',
  },
  {
    id: 'step-4-heat',
    stepNumber: 4,
    title: 'Step 4 · Street Heat',
    objective: 'Cruise across Vinewood to the northern yellow beacon.',
    rewardCash: 3500,
    targetX: 48,
    targetZ: -144,
    kind: 'reach',
  },
];

export function getMissionForIndex(index: number): MissionStep {
  if (index < MISSION_SEQUENCE.length) {
    return MISSION_SEQUENCE[index];
  }
  // Endless dynamic street contracts spanning the expanded 12x12 city
  const spots = [
    { x: -240, z: -96, label: 'Del Perro Coast Drop' },
    { x: 240, z: 96, label: 'East Los Santos Yard' },
    { x: -96, z: 240, label: 'La Puerta Dock Run' },
    { x: 0, z: -240, label: 'Soliswood Foothills' },
    { x: 192, z: -192, label: 'Vinewood Hills Pickup' },
    { x: -240, z: 192, label: 'Vespucci Cargo Drop' },
  ];
  const spot = spots[(index - MISSION_SEQUENCE.length) % spots.length];
  return {
    id: `contract-${index}`,
    stepNumber: index + 1,
    title: `Contract ${index + 1} · ${spot.label}`,
    objective: 'Reach the yellow marker to collect the street payout.',
    rewardCash: 2500,
    targetX: spot.x,
    targetZ: spot.z,
    kind: 'reach',
  };
}
