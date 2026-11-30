import type {
  BuildingBox,
  GameStateMode,
  HudSnapshot,
  MinimapBlip,
  QualityPreset,
  VehicleKind,
  WeaponId,
} from './types';
import {
  BEACH_SAND_X,
  BLOCK_CENTERS,
  ROAD_COORDS,
  SPAWN_POINT,
  VEHICLE_CATALOG,
  WEAPONS,
  WEAPON_ORDER,
  generateCityBuildings,
  getDistrictAt,
  getMissionForIndex,
  groundHeightAt,
} from './worldLayout';
import {
  calculateWantedLevel,
  checkMissionStepComplete,
  computePoliceVehicleAI,
  findBestShootTarget,
  resolveCircleAABB,
  stepVehicleKinematics,
  type VehiclePhysicsState,
} from './physics';
import { GameAudio } from './audio';
import {
  WorldRenderer3D,
  type RenderHelicopter3D,
  type RenderParticle3D,
  type RenderPed3D,
  type RenderPickup3D,
  type RenderRocket3D,
  type RenderTracer3D,
  type RenderVehicle3D,
} from './render3d';

interface VehicleEntity extends RenderVehicle3D {
  phys: VehiclePhysicsState;
  name: string;
  category: string;
  aiLaneAxis: 'x' | 'z';
  aiLaneCoord: number;
  aiDir: 1 | -1;
  aiPauseTimer: number;
  health: number;
  driverHp: number;
  driverPanicked: boolean;
}

interface PedEntity extends RenderPed3D {
  id: string;
  y: number;
  speed: number;
  hp: number;
  panicking: boolean;
  panicTimer: number;
  hostile: boolean;
  meleeCooldown: number;
  punchTimer: number;
  fireCooldown: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
}

interface CashPickup extends RenderPickup3D {
  id: string;
}

interface HelicopterEntity extends RenderHelicopter3D {
  orbitAngle: number;
  fireCooldown: number;
}

interface RocketEntity extends RenderRocket3D {
  vx: number;
  vy: number;
  vz: number;
  distLeft: number;
  radius: number;
  damage: number;
}

export class GtaWorldEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer3d: WorldRenderer3D;
  private canvas: HTMLCanvasElement;
  private resizeObserver: ResizeObserver | null = null;
  private audio = new GameAudio();

  private qualityPreset: QualityPreset = 'low';
  private frameId = 0;
  private timeoutId = 0;
  private destroyed = false;
  private lastTimeMs = 0;
  private hudEmitAccum = 0;

  private viewportW = 1280;
  private viewportH = 720;

  private buildings: BuildingBox[] = [];
  private vehicles: VehicleEntity[] = [];
  private peds: PedEntity[] = [];
  private helicopters: HelicopterEntity[] = [];
  private rockets: RocketEntity[] = [];
  private pickups: CashPickup[] = [];
  private palmPositions: Array<{ x: number; z: number; scale: number }> = [];

  // Pooled particle & tracer ring buffers
  private particles: RenderParticle3D[] = [];
  private particleVelocities: Array<{ vx: number; vy: number; vz: number }> = [];
  private particleCursor = 0;

  private tracers: RenderTracer3D[] = [];
  private tracerCursor = 0;

  // Player state
  private mode: GameStateMode = 'title';
  private playerX = SPAWN_POINT.x;
  private playerY = 0;
  private playerZ = SPAWN_POINT.z;
  private playerVy = 0;
  private playerHeading = SPAWN_POINT.heading;
  private playerWalkPhase = 0;
  private playerHealth = 100;
  private playerMaxHealth = 100;
  private playerArmor = 50;
  private playerMaxArmor = 100;
  private playerStamina = 100;
  private cash = 2450;
  private activeWeapon: WeaponId = 'pistol';
  private weaponAmmo: Record<WeaponId, number> = {
    unarmed: 0,
    pistol: 48,
    smg: 90,
    shotgun: 24,
    rifle: 120,
    sniper: 18,
    rpg: 6,
  };
  private fireCooldown = 0;
  private punchAnimTimer = 0;
  private driveAimOffset = 0;

  private currentVehicle: VehicleEntity | null = null;
  private wantedHeat = 0;
  private wantedStars = 0;
  private wantedFlashing = false;
  private secondsSinceCrime = 10;
  private hitCrimeCooldown = 0;
  private peakStars = 0;

  private missionIndex = 0;
  private stuntJumpsDone = 0;
  private cashEarned = 0;
  private timeSurvivedSec = 0;
  private gameoverReason: 'wasted' | 'busted' = 'wasted';
  private hitstopTimer = 0;
  private cameraTrauma = 0;

  // Camera state
  private cameraModeIndex = 0; // 0: Chase 3D, 1: Wide 3D, 2: High Street 3D
  private currentStepDt = 0.016;

  // Pointer aim state
  private pointerScreenX = 0;
  private pointerScreenY = 0;
  private pointerMovedRecently = false;
  private pointerWorldX: number | null = null;
  private pointerWorldZ: number | null = null;

  // Toast banner
  private toastBanner: string | null = null;
  private toastTimer = 0;
  private lastDistrict = '';

  // Input state
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseDown = false;
  private mouseJustPressed = false;

  private fpsEstimate = 60;
  private simTimeSec = 0;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.initPools();
    this.buildWorld();
    this.renderer3d = new WorldRenderer3D(
      this.container,
      this.buildings,
      this.palmPositions
    );
    this.canvas = this.renderer3d.canvas;

    this.handleResize();
    this.renderer3d.setQualityPreset(this.qualityPreset);
    this.bindEvents();

    this.lastTimeMs = performance.now();
    this.emitHudSnapshot();
    this.stepFrame(0.016);
    this.renderFrame();
    this.startLoop();
  }

  private initPools(): void {
    const particleCount = 140;
    for (let i = 0; i < particleCount; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        life: 0,
        maxLife: 1,
        size: 0.25,
        color: '#ffffff',
      });
      this.particleVelocities.push({ vx: 0, vy: 0, vz: 0 });
    }
    for (let i = 0; i < 36; i++) {
      this.tracers.push({
        active: false,
        x1: 0,
        y1: 1,
        z1: 0,
        x2: 0,
        y2: 1,
        z2: 0,
        life: 0,
        maxLife: 0.12,
        color: '#fef08a',
      });
    }
  }

  private buildWorld(): void {
    this.buildings = generateCityBuildings();

    // Populate coastal & boulevard palms matching 12x12 layout
    this.palmPositions = [];
    for (let z = -280; z <= 280; z += 40) {
      this.palmPositions.push({ x: BEACH_SAND_X + 4, z, scale: 1.05 });
    }
    for (const bx of BLOCK_CENTERS) {
      for (const bz of BLOCK_CENTERS) {
        if ((Math.abs(bx) + Math.abs(bz)) % 96 === 0 && Math.abs(bx) < 230 && Math.abs(bz) < 230) {
          this.palmPositions.push({ x: bx - 15.5, z: bz - 15.5, scale: 0.92 });
        }
      }
    }

    // 10 Cash Stashes across the expanded Los Santos districts
    const stashSpots = [
      { x: 24, z: 24, amount: 450 },
      { x: -168, z: 168, amount: 750 },
      { x: 168, z: -168, amount: 900 },
      { x: -72, z: -168, amount: 800 },
      { x: -340, z: 0, amount: 1200 },
      { x: -240, z: 120, amount: 650 },
      { x: 240, z: -96, amount: 850 },
      { x: 0, z: -240, amount: 950 },
      { x: -144, z: 240, amount: 1000 },
      { x: 192, z: 192, amount: 850 },
    ];
    this.pickups = stashSpots.map((s, idx) => ({
      id: `stash-${idx}`,
      x: s.x,
      z: s.z,
      amount: s.amount,
      collected: false,
    }));

    this.spawnInitialVehicles();
    this.spawnInitialPeds();
  }

  private spawnInitialVehicles(): void {
    // Parked hero sports car right beside spawn + beach & hills rides
    this.createVehicle('sports', 8.5, 38.5, Math.PI, 'z', 0, 1, false, true);
    this.createVehicle('muscle', 18, 35, -Math.PI / 2, 'x', 48, -1, false, true);
    this.createVehicle('sports', -282, 24, 0, 'z', -288, 1, false, true);
    this.createVehicle('suv', 56, -192, Math.PI / 2, 'x', -192, 1, false, true);

    // Immediate Downtown traffic cruising past spawn so NPC drivers in cabins are visible right away
    this.createVehicle('sedan', -3.1, 22, 0, 'z', -3.1, 1, false, false);
    this.createVehicle('suv', 26, 44.9, -Math.PI / 2, 'x', 44.9, -1, false, false);

    const kinds: VehicleKind[] = ['sedan', 'sports', 'suv', 'muscle', 'sedan', 'sports'];
    let idx = 0;
    for (const rx of [-240, -144, -48, 0, 48, 144, 240]) {
      for (const dir of [1, -1] as const) {
        const z = dir === 1 ? -220 + ((idx * 47) % 160) : 220 - ((idx * 43) % 160);
        const laneX = rx + (dir === 1 ? -3.1 : 3.1);
        const kind = kinds[idx % kinds.length];
        this.createVehicle(kind, laneX, z, dir === 1 ? 0 : Math.PI, 'z', laneX, dir, false, false);
        idx++;
      }
    }
    for (const rz of [-240, -144, -48, 0, 48, 144, 240]) {
      const dir = idx % 2 === 0 ? 1 : -1;
      const x = dir === 1 ? -210 + ((idx * 37) % 120) : 210 - ((idx * 37) % 120);
      const laneZ = rz + (dir === 1 ? 3.1 : -3.1);
      const kind = kinds[idx % kinds.length];
      this.createVehicle(
        kind,
        x,
        laneZ,
        dir === 1 ? Math.PI / 2 : -Math.PI / 2,
        'x',
        laneZ,
        dir,
        false,
        false
      );
      idx++;
    }
  }

  private createVehicle(
    kind: VehicleKind,
    x: number,
    z: number,
    heading: number,
    aiLaneAxis: 'x' | 'z',
    aiLaneCoord: number,
    aiDir: 1 | -1,
    isPolice: boolean,
    parked: boolean
  ): VehicleEntity {
    const spec = VEHICLE_CATALOG[kind];
    const palette = spec.colorPalette;
    const color = palette[this.vehicles.length % palette.length];

    const driverOutfits = [
      { jacket: 0xe11d48, skin: 0xe2b08b, hair: 0x292524 },
      { jacket: 0x0ea5e9, skin: 0xc68652, hair: 0x0f172a },
      { jacket: 0xf59e0b, skin: 0xf1c27d, hair: 0x451a03 },
      { jacket: 0x10b981, skin: 0x8d5524, hair: 0x111827 },
      { jacket: 0xf4f4f5, skin: 0xd99b72, hair: 0x713f12 },
    ];
    const outfit = driverOutfits[this.vehicles.length % driverOutfits.length];
    const hasDriver = !parked;

    const entity: VehicleEntity = {
      id: `veh-${this.vehicles.length}`,
      kind,
      name: spec.name,
      category: spec.category,
      x,
      y: groundHeightAt(x, z),
      z,
      heading,
      steerAngle: 0,
      speed: parked ? 0 : 8,
      braking: false,
      color,
      phys: {
        x,
        y: groundHeightAt(x, z),
        z,
        vy: 0,
        heading,
        speed: parked ? 0 : 8,
        steerAngle: 0,
        maxSpeed: spec.maxSpeed,
        accel: spec.accel,
        turnRate: spec.turnRate,
        airborne: false,
      },
      occupiedByPlayer: false,
      isPolice,
      aiLaneAxis,
      aiLaneCoord,
      aiDir,
      aiPauseTimer: 0,
      health: 100,
      sirenPhase: Math.random() * Math.PI * 2,
      hasDriver,
      driverAlive: hasDriver,
      driverHp: hasDriver ? 50 : 0,
      driverPanicked: false,
      driverJacketColor: isPolice ? 0x1e293b : outfit.jacket,
      driverSkinColor: isPolice ? 0xd99b72 : outfit.skin,
      driverHairColor: isPolice ? 0x1c1917 : outfit.hair,
    };

    this.vehicles.push(entity);
    return entity;
  }

  private spawnInitialPeds(): void {
    const jackets = [0xe11d48, 0x0284c7, 0xd97706, 0x16a34a, 0xf8fafc, 0x7c3aed];
    const pants = [0x1e293b, 0x334155, 0x18181b, 0x475569];
    const skins = [0xd99b72, 0xe8be9e, 0xa86f44, 0x7a4a2b];

    for (let i = 0; i < 34; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const dir: 1 | -1 = i % 3 === 0 ? -1 : 1;
      const roadPool = [-192, -96, -48, 0, 48, 96, 192];
      const road = roadPool[i % roadPool.length];
      const offsetSide = i % 2 === 0 ? 8.2 : -8.2;
      const rawX = axis === 'z' ? road + offsetSide : -200 + ((i * 53) % 400);
      const rawZ = axis === 'x' ? road + offsetSide : -200 + ((i * 61) % 400);
      const safe = resolveCircleAABB(rawX, rawZ, 0.7, this.buildings);

      this.peds.push({
        id: `ped-${i}`,
        x: safe.x,
        y: groundHeightAt(safe.x, safe.z),
        z: safe.z,
        heading: axis === 'z' ? (dir === 1 ? 0 : Math.PI) : dir === 1 ? Math.PI / 2 : -Math.PI / 2,
        speed: 1.7 + (i % 3) * 0.35,
        walkPhase: Math.random() * Math.PI * 2,
        isCop: false,
        hp: 65,
        alive: true,
        koTimer: 0,
        panicking: false,
        panicTimer: 0,
        hostile: false,
        meleeCooldown: 0,
        punchTimer: 0,
        fireCooldown: 0,
        axis,
        dir,
        jacketColor: jackets[i % jackets.length],
        pantsColor: pants[i % pants.length],
        skinColor: skins[i % skins.length],
        hairColor: 0x1c1917,
      });
    }

    // Spawn 2 guaranteed nearby Downtown pedestrians so street combat & cops are immediately testable
    const nearbySpots = [
      { x: 11.5, z: 26, axis: 'z' as const, dir: 1 as const },
      { x: -8.2, z: 36, axis: 'z' as const, dir: -1 as const },
    ];
    nearbySpots.forEach((spot, idx) => {
      const safe = resolveCircleAABB(spot.x, spot.z, 0.7, this.buildings);
      this.peds.push({
        id: `ped-dt-${idx}`,
        x: safe.x,
        y: groundHeightAt(safe.x, safe.z),
        z: safe.z,
        heading: spot.dir === 1 ? 0 : Math.PI,
        speed: 1.8,
        walkPhase: idx,
        isCop: false,
        hp: 65,
        alive: true,
        koTimer: 0,
        panicking: false,
        panicTimer: 0,
        hostile: false,
        meleeCooldown: 0,
        punchTimer: 0,
        fireCooldown: 0,
        axis: spot.axis,
        dir: spot.dir,
        jacketColor: jackets[idx % jackets.length],
        pantsColor: pants[idx % pants.length],
        skinColor: skins[idx % skins.length],
        hairColor: 0x1c1917,
      });
    });
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private handleResize = (): void => {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.viewportW = width;
    this.viewportH = height;
    this.renderer3d.resize(width, height);
    this.renderFrame();
  };

  private screenToWorld(clientX: number, clientY: number): { x: number; z: number } {
    return this.renderer3d.screenToWorldFloor(
      clientX,
      clientY,
      this.playerY + 1.0,
      this.playerX,
      this.playerZ
    );
  }

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.mouseDown = false;
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (
      [
        'Space',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
      ].includes(e.code) &&
      this.mode === 'playing'
    ) {
      e.preventDefault();
    }

    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.mode === 'playing') {
        this.pauseGame();
      } else if (this.mode === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (this.mode !== 'playing') return;

    if (e.code === 'Digit1') {
      this.selectWeapon('unarmed');
    } else if (e.code === 'Digit2') {
      this.selectWeapon('pistol');
    } else if (e.code === 'Digit3') {
      this.selectWeapon('smg');
    } else if (e.code === 'Digit4') {
      this.selectWeapon('shotgun');
    } else if (e.code === 'Digit5') {
      this.selectWeapon('rifle');
    } else if (e.code === 'Digit6') {
      this.selectWeapon('sniper');
    } else if (e.code === 'Digit7') {
      this.selectWeapon('rpg');
    } else if (e.code === 'KeyM') {
      this.toggleMute();
    } else if (e.code === 'KeyC') {
      this.cameraModeIndex = (this.cameraModeIndex + 1) % 3;
      const labels = ['3D Chase Cam', 'Wide 3D Cam', 'High Street 3D'];
      this.showToast(`3D Camera · ${labels[this.cameraModeIndex]}`);
    } else if (e.code === 'KeyR' && this.currentVehicle) {
      this.currentVehicle.phys.speed = 0;
      this.currentVehicle.phys.y = groundHeightAt(
        this.currentVehicle.phys.x,
        this.currentVehicle.phys.z
      );
      this.currentVehicle.phys.vy = 0;
      this.showToast('Vehicle Reset');
    } else if (e.code === 'KeyH' && this.currentVehicle?.isPolice) {
      this.audio.playChime(true);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.mode !== 'playing') return;
    if (e.button === 0) {
      this.pointerScreenX = e.clientX;
      this.pointerScreenY = e.clientY;
      this.pointerMovedRecently = true;
      const wp = this.screenToWorld(e.clientX, e.clientY);
      this.pointerWorldX = wp.x;
      this.pointerWorldZ = wp.z;
      this.mouseDown = true;
      this.mouseJustPressed = true;
      this.audio.unlock();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    this.pointerScreenX = e.clientX;
    this.pointerScreenY = e.clientY;
    this.pointerMovedRecently = true;
    const wp = this.screenToWorld(e.clientX, e.clientY);
    this.pointerWorldX = wp.x;
    this.pointerWorldZ = wp.z;
  };

  public setQualityPreset(preset: QualityPreset): void {
    this.qualityPreset = preset;
    this.renderer3d.setQualityPreset(preset);
    this.renderFrame();
    this.emitHudSnapshot();
  }

  public startGame(): void {
    this.audio.unlock();
    if (this.mode === 'gameover') {
      this.resetPlayerAfterWasted();
    }
    this.mode = 'playing';
    document.body.dataset.state = 'playing';
    this.keys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.renderer3d.currentCamYaw = this.playerHeading;
    this.lastDistrict = getDistrictAt(this.playerX, this.playerZ).name;
    this.showToast(`${this.lastDistrict} · 3D Los Santos`);
    this.emitHudSnapshot();
  }

  public pauseGame(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    document.body.dataset.state = 'paused';
    this.keys.clear();
    this.mouseDown = false;
    this.audio.updateLoops({
      active: false,
      inVehicle: false,
      speedRatio: 0,
      sirenIntensity: 0,
      timeSec: this.simTimeSec,
    });
    this.emitHudSnapshot();
  }

  public resumeGame(): void {
    if (this.mode !== 'paused') return;
    this.audio.unlock();
    this.mode = 'playing';
    document.body.dataset.state = 'playing';
    this.keys.clear();
    this.mouseDown = false;
    this.emitHudSnapshot();
  }

  public restartFullRun(): void {
    this.cash = 2450;
    this.cashEarned = 0;
    this.missionIndex = 0;
    this.stuntJumpsDone = 0;
    this.peakStars = 0;
    this.timeSurvivedSec = 0;
    this.pickups.forEach((p) => {
      p.collected = false;
    });
    this.resetPlayerAfterWasted();
    this.startGame();
  }

  public returnToTitle(): void {
    this.mode = 'title';
    document.body.dataset.state = 'title';
    this.keys.clear();
    this.mouseDown = false;
    this.audio.updateLoops({
      active: false,
      inVehicle: false,
      speedRatio: 0,
      sirenIntensity: 0,
      timeSec: this.simTimeSec,
    });
    this.emitHudSnapshot();
  }

  private resetPlayerAfterWasted(): void {
    if (this.currentVehicle) {
      this.currentVehicle.occupiedByPlayer = false;
      this.currentVehicle = null;
    }
    this.playerX = SPAWN_POINT.x;
    this.playerZ = SPAWN_POINT.z;
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.playerVy = 0;
    this.playerHeading = SPAWN_POINT.heading;
    this.playerHealth = this.playerMaxHealth;
    this.playerArmor = 50;
    this.playerStamina = 100;
    this.wantedHeat = 0;
    this.wantedStars = 0;
    this.wantedFlashing = false;
    this.hitCrimeCooldown = 0;
    this.weaponAmmo.pistol = Math.max(this.weaponAmmo.pistol, 36);
    this.weaponAmmo.smg = Math.max(this.weaponAmmo.smg, 60);
    this.weaponAmmo.shotgun = Math.max(this.weaponAmmo.shotgun, 16);
    this.weaponAmmo.rifle = Math.max(this.weaponAmmo.rifle, 90);
    this.weaponAmmo.sniper = Math.max(this.weaponAmmo.sniper, 12);
    this.weaponAmmo.rpg = Math.max(this.weaponAmmo.rpg, 4);
    this.renderer3d.currentCamYaw = this.playerHeading;

    // Clear pursuing foot cops, choppers, rockets, and push police cruisers back
    this.peds = this.peds.filter((p) => !p.isCop);
    this.helicopters = [];
    this.rockets = [];
    this.vehicles.forEach((v) => {
      if (v.isPolice) {
        v.phys.x = 144;
        v.phys.z = -144;
        v.phys.speed = 0;
        v.x = v.phys.x;
        v.z = v.phys.z;
      }
    });
  }

  public toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.emitHudSnapshot();
    return m;
  }

  public selectWeapon(id: WeaponId): void {
    this.activeWeapon = id;
    this.emitHudSnapshot();
  }

  private showToast(text: string): void {
    this.toastBanner = text;
    this.toastTimer = 2.8;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.destroyed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimeMs) / 1000;
      this.lastTimeMs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      this.currentStepDt = dt;
      if (rawDt > 0.001) {
        this.fpsEstimate = Math.round(this.fpsEstimate * 0.88 + (1 / rawDt) * 0.12);
      }

      this.stepFrame(dt);
      this.renderFrame();

      const next = this.renderer3d.scheduleNextFrame(tick);
      if (next.mode === 'raf') {
        this.frameId = next.handle;
      } else {
        this.timeoutId = next.handle;
      }
    };

    const initial = this.renderer3d.scheduleNextFrame(tick);
    if (initial.mode === 'raf') {
      this.frameId = initial.handle;
    } else {
      this.timeoutId = initial.handle;
    }
  }

  private stepFrame(dt: number): void {
    this.simTimeSec += dt;
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastBanner = null;
      }
    }

    if (this.mode === 'title') {
      this.stepTrafficAndPeds(dt, false);
      this.updateParticlesAndTracers(dt);
      this.justPressed.clear();
      return;
    }

    if (this.mode === 'paused') {
      this.justPressed.clear();
      return;
    }

    if (this.mode === 'gameover') {
      this.updateParticlesAndTracers(dt);
      this.justPressed.clear();
      return;
    }

    this.timeSurvivedSec += dt;
    this.hitCrimeCooldown = Math.max(0, this.hitCrimeCooldown - dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticlesAndTracers(dt);
      this.justPressed.clear();
      return;
    }

    this.stepPlayerAndVehicle(dt);
    this.stepTrafficAndPeds(dt, true);
    this.stepRockets(dt);
    this.stepPoliceAndWanted(dt);
    this.stepPickupsAndMission(dt);
    this.updateParticlesAndTracers(dt);

    const distInfo = getDistrictAt(this.playerX, this.playerZ);
    if (distInfo.name !== this.lastDistrict) {
      this.lastDistrict = distInfo.name;
      this.showToast(`${distInfo.name} · ${distInfo.street}`);
    }

    const nearestCopDist = this.getNearestPoliceDistance();
    const sirenVol =
      this.wantedStars > 0 && nearestCopDist < 90
        ? Math.max(0.1, 1 - nearestCopDist / 90)
        : this.currentVehicle?.isPolice && this.keys.has('KeyH')
          ? 0.65
          : 0;

    this.audio.updateLoops({
      active: true,
      inVehicle: this.currentVehicle !== null,
      speedRatio: this.currentVehicle
        ? Math.abs(this.currentVehicle.phys.speed) / this.currentVehicle.phys.maxSpeed
        : 0,
      sirenIntensity: sirenVol,
      timeSec: this.simTimeSec,
    });

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.14) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }

    this.justPressed.clear();
    this.mouseJustPressed = false;
  }

  private stepPlayerAndVehicle(dt: number): void {
    const interactPressed = this.justPressed.has('KeyF');
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.punchAnimTimer = Math.max(0, this.punchAnimTimer - dt);

    if (this.currentVehicle) {
      const car = this.currentVehicle;
      if (interactPressed) {
        car.occupiedByPlayer = false;
        car.hasDriver = false;
        car.driverAlive = false;
        const exitSideX = -Math.cos(car.phys.heading) * 2.3;
        const exitSideZ = Math.sin(car.phys.heading) * 2.3;
        const safePos = resolveCircleAABB(
          car.phys.x + exitSideX,
          car.phys.z + exitSideZ,
          0.65,
          this.buildings
        );
        this.playerX = safePos.x;
        this.playerZ = safePos.z;
        this.playerY = groundHeightAt(this.playerX, this.playerZ);
        this.playerHeading = car.phys.heading;
        this.driveAimOffset = 0;
        this.currentVehicle = null;
        this.audio.playImpact(0.45);
        this.emitHudSnapshot();
        return;
      }

      const throttle =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const steer =
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
      const handbrake = this.keys.has('Space');
      const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

      const wasAirborne = car.phys.airborne;
      const res = stepVehicleKinematics(
        car.phys,
        { throttle, steer, handbrake, boost },
        dt,
        this.buildings
      );

      if (res.crashed) {
        this.audio.playImpact(Math.min(1.6, res.impactSpeed / 18));
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
        this.spawnParticles(car.phys.x, 0.7, car.phys.z, 10, '#fbbf24', 6, 0.9);
        if (res.impactSpeed > 22) {
          this.applyDamageToPlayer(8);
        }
      }
      if (wasAirborne && !car.phys.airborne && res.landedJump) {
        this.stuntJumpsDone++;
        this.cash += 500;
        this.cashEarned += 500;
        this.audio.playChime(false);
        this.showToast('Stunt Jump Completed · +$500');
      }

      if ((handbrake && Math.abs(car.phys.speed) > 8) || (boost && throttle > 0)) {
        if (Math.random() < 0.55) {
          const rx = car.phys.x - Math.sin(car.phys.heading) * 1.9;
          const rz = car.phys.z - Math.cos(car.phys.heading) * 1.9;
          this.spawnParticles(rx, 0.25, rz, 1, boost ? '#60a5fa' : '#d1d5db', 2.2, 0.9);
        }
      }

      car.x = car.phys.x;
      car.y = car.phys.y;
      car.z = car.phys.z;
      car.heading = car.phys.heading;
      car.steerAngle = car.phys.steerAngle;
      car.speed = car.phys.speed;
      car.braking = throttle < 0 || handbrake;
      if (car.isPolice) car.sirenPhase += dt * 11;

      this.playerX = car.phys.x;
      this.playerY = car.phys.y;
      this.playerZ = car.phys.z;
      this.playerHeading = car.phys.heading;

      // Drive-by aiming & shooting any gun while inside the car
      if (this.keys.has('KeyQ')) {
        this.driveAimOffset += 2.6 * dt;
        this.pointerMovedRecently = false;
      }
      if (this.keys.has('KeyE')) {
        this.driveAimOffset -= 2.6 * dt;
        this.pointerMovedRecently = false;
      }

      let driveShootHeading = car.phys.heading + this.driveAimOffset;
      if (this.pointerMovedRecently) {
        const wp = this.screenToWorld(this.pointerScreenX, this.pointerScreenY);
        this.pointerWorldX = wp.x;
        this.pointerWorldZ = wp.z;
        const dx = wp.x - this.playerX;
        const dz = wp.z - this.playerZ;
        if (Math.hypot(dx, dz) > 0.25) {
          driveShootHeading = Math.atan2(dx, dz);
        }
      } else {
        this.pointerWorldX = this.playerX + Math.sin(driveShootHeading) * 10;
        this.pointerWorldZ = this.playerZ + Math.cos(driveShootHeading) * 10;
      }

      const wantsDriveByFire =
        this.mouseDown ||
        this.mouseJustPressed ||
        this.keys.has('KeyJ') ||
        this.justPressed.has('KeyJ') ||
        this.justPressed.has('Enter');
      if (wantsDriveByFire && this.fireCooldown <= 0) {
        this.fireActiveWeapon(driveShootHeading, true);
      }
      return;
    }

    // On-Foot Movement in 3D Camera-Relative Space (W = Camera Forward, S = Back, A = Left, D = Right)
    if (interactPressed) {
      const nearest = this.findNearestEnterableVehicle();
      if (nearest) {
        this.enterVehicle(nearest);
        return;
      }
    }

    // Q/E keyboard aim rotation for Chromebook trackpad-free play
    if (this.keys.has('KeyQ')) {
      this.playerHeading += 2.6 * dt;
      this.pointerMovedRecently = false;
    }
    if (this.keys.has('KeyE')) {
      this.playerHeading -= 2.6 * dt;
      this.pointerMovedRecently = false;
    }

    const forwardIn =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const strafeIn =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    const isMoving = forwardIn !== 0 || strafeIn !== 0;
    const wantsSprint =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      isMoving &&
      this.playerStamina > 4;

    if (wantsSprint) {
      this.playerStamina = Math.max(0, this.playerStamina - 22 * dt);
    } else {
      this.playerStamina = Math.min(100, this.playerStamina + 16 * dt);
    }

    const moveSpeed = wantsSprint ? 11.2 : 6.4;

    if (isMoving) {
      const camYaw = this.renderer3d.currentCamYaw;
      const fwdX = Math.sin(camYaw);
      const fwdZ = Math.cos(camYaw);
      const rightX = -Math.cos(camYaw);
      const rightZ = Math.sin(camYaw);

      const rawX = fwdX * forwardIn + rightX * strafeIn;
      const rawZ = fwdZ * forwardIn + rightZ * strafeIn;
      const len = Math.hypot(rawX, rawZ) || 1;
      const dirX = rawX / len;
      const dirZ = rawZ / len;

      const nextX = this.playerX + dirX * moveSpeed * dt;
      const nextZ = this.playerZ + dirZ * moveSpeed * dt;
      const resolved = resolveCircleAABB(nextX, nextZ, 0.55, this.buildings);
      this.playerX = resolved.x;
      this.playerZ = resolved.z;

      if (!this.pointerMovedRecently) {
        const targetAngle = Math.atan2(dirX, dirZ);
        let diff = targetAngle - this.playerHeading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerHeading += diff * Math.min(1, 14 * dt);
      }
      this.playerWalkPhase += moveSpeed * dt * 2.2;
    } else {
      this.playerWalkPhase *= Math.exp(-10 * dt);
    }

    // If mouse moved, orient player smoothly toward cursor world position
    if (this.pointerMovedRecently) {
      const wp = this.screenToWorld(this.pointerScreenX, this.pointerScreenY);
      this.pointerWorldX = wp.x;
      this.pointerWorldZ = wp.z;
      const dx = wp.x - this.playerX;
      const dz = wp.z - this.playerZ;
      if (Math.hypot(dx, dz) > 0.2) {
        this.playerHeading = Math.atan2(dx, dz);
      }
    }

    // Jump / Dodge
    const floorY = groundHeightAt(this.playerX, this.playerZ);
    if (this.justPressed.has('Space') && this.playerY <= floorY + 0.08) {
      this.playerVy = 7.4;
    }
    this.playerVy -= 20 * dt;
    this.playerY += this.playerVy * dt;
    if (this.playerY <= floorY) {
      this.playerY = floorY;
      this.playerVy = 0;
    }

    // Weapons & Shooting
    const wantsFire =
      this.mouseDown ||
      this.mouseJustPressed ||
      this.keys.has('KeyJ') ||
      this.justPressed.has('KeyJ') ||
      this.justPressed.has('Enter');

    if (wantsFire && this.fireCooldown <= 0) {
      this.fireActiveWeapon();
    }
  }

  private fireActiveWeapon(aimHeadingOverride?: number, isDriveBy = false): void {
    if (isDriveBy && this.activeWeapon === 'unarmed') {
      this.activeWeapon = 'pistol';
      this.emitHudSnapshot();
    }

    const spec = WEAPONS[this.activeWeapon];
    this.fireCooldown = spec.fireInterval;
    if (this.activeWeapon === 'unarmed') {
      this.punchAnimTimer = 0.24;
    }

    this.audio.playShot(this.activeWeapon === 'unarmed' ? 'punch' : this.activeWeapon);

    const heading = aimHeadingOverride ?? this.playerHeading;
    const baseAimX = Math.sin(heading);
    const baseAimZ = Math.cos(heading);
    const muzzleDist = isDriveBy ? 1.45 : 0.85;

    if (this.activeWeapon !== 'unarmed') {
      this.cameraTrauma = Math.min(
        1,
        this.cameraTrauma + (this.activeWeapon === 'rpg' || this.activeWeapon === 'shotgun' ? 0.26 : 0.12)
      );
      this.spawnParticles(
        this.playerX + baseAimX * muzzleDist,
        0.5,
        this.playerZ + baseAimZ * muzzleDist,
        this.activeWeapon === 'shotgun' ? 8 : 4,
        this.activeWeapon === 'sniper' ? '#bae6fd' : '#fef08a',
        4.5,
        0.35
      );
      for (const ped of this.peds) {
        if (ped.alive && !ped.isCop && Math.hypot(ped.x - this.playerX, ped.z - this.playerZ) < 28) {
          ped.panicking = true;
          ped.panicTimer = 6;
        }
      }
    }

    const muzzleY = this.playerY + (isDriveBy ? 1.15 : 1.38);

    if (this.activeWeapon === 'rpg') {
      const rocketSpeed = 52;
      this.rockets.push({
        id: `rk-${Date.now()}-${Math.random()}`,
        x: this.playerX + baseAimX * (muzzleDist + 0.5),
        y: muzzleY,
        z: this.playerZ + baseAimZ * (muzzleDist + 0.5),
        heading,
        vx: baseAimX * rocketSpeed,
        vy: 0,
        vz: baseAimZ * rocketSpeed,
        distLeft: spec.range,
        radius: spec.splashRadius ?? 9.0,
        damage: spec.damage,
      });
      return;
    }

    const pelletCount = spec.pellets ?? 1;
    const tracerColor =
      this.activeWeapon === 'sniper'
        ? '#38bdf8'
        : this.activeWeapon === 'shotgun'
          ? '#fb923c'
          : this.activeWeapon === 'rifle'
            ? '#fde047'
            : '#fef08a';

    for (let pIdx = 0; pIdx < pelletCount; pIdx++) {
      const aimX = baseAimX + (Math.random() - 0.5) * spec.spread;
      const aimZ = baseAimZ + (Math.random() - 0.5) * spec.spread;
      const aimLen = Math.hypot(aimX, aimZ) || 1;
      const nx = aimX / aimLen;
      const nz = aimZ / aimLen;

      let hit = findBestShootTarget(
        this.playerX,
        this.playerZ,
        nx,
        nz,
        spec.range,
        this.activeWeapon === 'unarmed',
        this.peds,
        this.vehicles
      );

      // Forgiving close-quarters punch check so punching nearby NPCs connects reliably
      if (!hit && this.activeWeapon === 'unarmed') {
        let bestDist = 3.1;
        for (const ped of this.peds) {
          if (!ped.alive) continue;
          const d = Math.hypot(ped.x - this.playerX, ped.z - this.playerZ);
          if (d < bestDist) {
            bestDist = d;
            hit = { kind: 'ped', id: ped.id, dist: d };
          }
        }
      }

      let tracerEndX = this.playerX + nx * Math.min(spec.range, 56);
      let tracerEndY = muzzleY;
      let tracerEndZ = this.playerZ + nz * Math.min(spec.range, 56);

      if (hit?.kind === 'ped') {
        const ped = this.peds.find((p) => p.id === hit.id);
        if (ped && ped.alive) {
          tracerEndX = ped.x;
          tracerEndY = ped.y + 1.1;
          tracerEndZ = ped.z;
          ped.hp -= spec.damage;
          this.spawnParticles(ped.x, ped.y + 1.1, ped.z, 7, '#ef4444', 4.5, 0.55);
          if (ped.isCop) {
            this.registerPoliceSkirmishCrime(2);
          }
          if (ped.hp <= 0) {
            this.killPed(ped, true);
          } else if (!ped.isCop) {
            ped.hostile = true;
            ped.panicking = false;
            ped.panicTimer = 0;
            ped.meleeCooldown = 0.45;
            this.audio.playImpact(0.5);
            this.showToast('NPC Fighting Back!');
          }
        }
      } else if (hit?.kind === 'vehicle_driver') {
        const v = this.vehicles.find((veh) => veh.id === hit.id);
        if (v && v.hasDriver && v.driverAlive) {
          tracerEndX = hit.hitX;
          tracerEndY = v.y + 1.15;
          tracerEndZ = hit.hitZ;
          v.driverHp -= spec.damage;
          this.spawnParticles(hit.hitX, v.y + 1.2, hit.hitZ, 6, '#93c5fd', 4.8, 0.5);
          this.spawnParticles(hit.hitX, v.y + 1.1, hit.hitZ, 6, '#ef4444', 4.2, 0.55);
          this.audio.playImpact(0.7);
          if (v.isPolice) {
            this.registerPoliceSkirmishCrime(2);
          }
          if (v.driverHp <= 0) {
            v.driverAlive = false;
            v.driverPanicked = false;
            this.hitstopTimer = 0.035;
            this.registerCrime(6);
            const loot = v.isPolice ? 250 : 150;
            this.cash += loot;
            this.cashEarned += loot;
            this.audio.playChime(false);
            this.showToast(
              v.isPolice ? 'Officer Shot in Car · +$250' : 'Driver Shot in Car · +$150'
            );
          } else {
            v.driverPanicked = true;
            v.aiPauseTimer = 0;
          }
        }
      } else if (hit?.kind === 'vehicle_hull') {
        const v = this.vehicles.find((veh) => veh.id === hit.id);
        if (v) {
          tracerEndX = v.x;
          tracerEndY = v.y + 0.75;
          tracerEndZ = v.z;
          this.spawnParticles(v.x, v.y + 0.8, v.z, 5, '#fbbf24', 5, 0.45);
          this.audio.playImpact(0.6);
          if (v.isPolice) this.registerPoliceSkirmishCrime(2);
        }
      } else if (this.activeWeapon !== 'unarmed' && this.helicopters.length > 0) {
        let bestHeli: HelicopterEntity | null = null;
        let bestHeliDist = spec.range + 6;
        for (const h of this.helicopters) {
          const dx = h.x - this.playerX;
          const dz = h.z - this.playerZ;
          const d = Math.hypot(dx, dz);
          if (d > bestHeliDist || d < 1) continue;
          const dot = (dx / d) * nx + (dz / d) * nz;
          if (dot > 0.84) {
            bestHeliDist = d;
            bestHeli = h;
          }
        }
        if (bestHeli) {
          tracerEndX = bestHeli.x;
          tracerEndY = bestHeli.y;
          tracerEndZ = bestHeli.z;
          bestHeli.hp -= spec.damage;
          this.spawnParticles(bestHeli.x, bestHeli.y, bestHeli.z, 6, '#fbbf24', 5, 0.45);
          this.audio.playImpact(0.7);
          this.registerPoliceSkirmishCrime(2);
          if (bestHeli.hp <= 0) {
            this.spawnParticles(bestHeli.x, bestHeli.y, bestHeli.z, 22, '#f97316', 10, 0.9);
            this.spawnParticles(bestHeli.x, bestHeli.y, bestHeli.z, 12, '#ef4444', 8, 0.7);
            this.helicopters = this.helicopters.filter((h) => h.id !== bestHeli!.id);
            this.cash += 400;
            this.cashEarned += 400;
            this.audio.playChime(false);
            this.showToast('Police Helicopter Down · +$400');
          }
        }
      }

      if (this.activeWeapon !== 'unarmed') {
        this.spawnTracer(
          this.playerX + nx * (isDriveBy ? 1.25 : 0.65),
          muzzleY,
          this.playerZ + nz * (isDriveBy ? 1.25 : 0.65),
          tracerEndX,
          tracerEndY,
          tracerEndZ,
          tracerColor
        );
      }
    }
  }

  private stepRockets(dt: number): void {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const stepDist = Math.hypot(r.vx, r.vy, r.vz) * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.distLeft -= stepDist;

      if (Math.random() < 0.7) {
        this.spawnParticles(r.x, r.y, r.z, 1, '#cbd5e1', 1.2, 0.35);
      }

      let hit = r.distLeft <= 0 || r.y <= groundHeightAt(r.x, r.z) + 0.1;
      if (!hit) {
        const bCol = resolveCircleAABB(r.x, r.z, 0.4, this.buildings);
        if (bCol.collided) hit = true;
      }
      if (!hit) {
        for (const ped of this.peds) {
          if (ped.alive && Math.hypot(ped.x - r.x, ped.z - r.z) < 1.35) {
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const v of this.vehicles) {
          if (!v.occupiedByPlayer && Math.hypot(v.x - r.x, v.z - r.z) < 2.2) {
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const h of this.helicopters) {
          if (Math.hypot(h.x - r.x, h.z - r.z) < 3.6) {
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        this.detonateExplosion(r.x, r.z, r.radius, r.damage);
        this.rockets.splice(i, 1);
      }
    }
  }

  private detonateExplosion(x: number, z: number, radius: number, damage: number): void {
    this.audio.playExplosion();
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.7);
    this.spawnParticles(x, 0.8, z, 24, '#f97316', 12, 0.85);
    this.spawnParticles(x, 0.5, z, 14, '#fef08a', 9, 0.55);
    this.spawnParticles(x, 0.4, z, 10, '#475569', 6, 1.0);

    for (const ped of this.peds) {
      if (!ped.alive) continue;
      const d = Math.hypot(ped.x - x, ped.z - z);
      if (d <= radius) {
        ped.hp -= damage * (1 - d / (radius * 1.25));
        if (ped.hp <= 0) {
          this.killPed(ped, true);
        } else if (ped.isCop) {
          this.registerPoliceSkirmishCrime(2);
        }
      }
    }

    for (const v of this.vehicles) {
      if (v.occupiedByPlayer) continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d <= radius) {
        if (v.isPolice) this.registerPoliceSkirmishCrime(2);
        if (v.hasDriver && v.driverAlive) {
          v.driverHp -= damage;
          if (v.driverHp <= 0) {
            v.driverAlive = false;
            v.driverPanicked = false;
            this.registerCrime(6);
            this.cash += v.isPolice ? 250 : 150;
            this.cashEarned += v.isPolice ? 250 : 150;
          }
        }
        v.phys.speed = Math.max(-18, Math.min(18, v.phys.speed + (d < 4 ? -12 : 8)));
      }
    }

    for (let i = this.helicopters.length - 1; i >= 0; i--) {
      const h = this.helicopters[i];
      if (Math.hypot(h.x - x, h.z - z) <= radius + 2.5) {
        h.hp -= damage;
        this.registerPoliceSkirmishCrime(2);
        if (h.hp <= 0) {
          this.spawnParticles(h.x, 2, h.z, 20, '#f97316', 10, 0.85);
          this.helicopters.splice(i, 1);
          this.cash += 400;
          this.cashEarned += 400;
          this.audio.playChime(false);
          this.showToast('Police Helicopter Down · +$400');
        }
      }
    }
  }

  private registerPoliceSkirmishCrime(heatAmount: number): void {
    if (this.hitCrimeCooldown > 0) return;
    this.hitCrimeCooldown = 2.4;
    this.registerCrime(heatAmount);
  }

  private killPed(ped: PedEntity, giveLoot: boolean): void {
    ped.alive = false;
    ped.koTimer = 0.5;
    this.hitstopTimer = 0.035;
    this.registerCrime(6);
    if (giveLoot) {
      const loot = ped.isCop ? 250 : 120;
      this.cash += loot;
      this.cashEarned += loot;
      this.audio.playChime(false);
    }
    this.showToast(ped.isCop ? 'Officer Down · LSPD Alerted' : 'NPC Eliminated · Cops Alerted!');
  }

  private findNearestEnterableVehicle(): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestDist = 5.2;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.phys.x - this.playerX, v.phys.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  private enterVehicle(v: VehicleEntity): void {
    if (v.hasDriver && v.driverAlive && this.peds.length < 44) {
      const ejectX = v.phys.x - Math.cos(v.phys.heading) * 2.1;
      const ejectZ = v.phys.z + Math.sin(v.phys.heading) * 2.1;
      const safe = resolveCircleAABB(ejectX, ejectZ, 0.6, this.buildings);
      this.peds.push({
        id: `ejected-${this.peds.length}`,
        x: safe.x,
        y: groundHeightAt(safe.x, safe.z),
        z: safe.z,
        heading: v.phys.heading,
        speed: 1.8,
        walkPhase: 0,
        isCop: v.isPolice,
        hp: 65,
        alive: true,
        koTimer: 0,
        panicking: false,
        panicTimer: 0,
        hostile: true,
        meleeCooldown: 0.7,
        punchTimer: 0,
        fireCooldown: 1.0,
        axis: 'z',
        dir: 1,
        jacketColor: v.driverJacketColor,
        pantsColor: 0x1e293b,
        skinColor: v.driverSkinColor,
        hairColor: v.driverHairColor,
      });
    }

    this.currentVehicle = v;
    v.occupiedByPlayer = true;
    v.hasDriver = false;
    v.driverAlive = false;
    v.driverPanicked = false;
    v.aiPauseTimer = 0;

    this.audio.playImpact(0.5);
    this.showToast(`${v.name} Hijacked`);
  }

  private registerCrime(heatAmount: number): void {
    this.wantedHeat = Math.min(100, this.wantedHeat + heatAmount);
    this.secondsSinceCrime = 0;
  }

  private stepTrafficAndPeds(dt: number, allowPlayerCollision: boolean): void {
    for (const v of this.vehicles) {
      if (v.occupiedByPlayer) continue;

      if (!v.hasDriver || !v.driverAlive) {
        if (Math.abs(v.phys.speed) > 0.25) {
          stepVehicleKinematics(
            v.phys,
            { throttle: 0, steer: 0, handbrake: false, boost: false },
            dt,
            this.buildings
          );
        } else {
          v.phys.speed = 0;
        }
        v.x = v.phys.x;
        v.y = v.phys.y;
        v.z = v.phys.z;
        v.heading = v.phys.heading;
        v.speed = v.phys.speed;
        v.braking = false;
        continue;
      }

      if (v.isPolice && this.wantedStars > 0 && allowPlayerCollision) {
        const ai = computePoliceVehicleAI(
          v.phys.x,
          v.phys.z,
          v.phys.heading,
          v.phys.speed,
          this.playerX,
          this.playerZ,
          this.currentVehicle !== null,
          this.buildings
        );
        if (ai.handbrake && v.phys.speed > 0.2) {
          // Strong ABS deceleration so LSPD stops cleanly before touching the player
          v.phys.speed = Math.max(0, v.phys.speed - 58 * dt);
        }
        stepVehicleKinematics(
          v.phys,
          {
            throttle: ai.throttle,
            steer: ai.steer,
            handbrake: ai.handbrake,
            boost: ai.boost,
          },
          dt,
          this.buildings
        );
        v.sirenPhase += dt * 13;
        v.braking = ai.handbrake || ai.throttle < 0;
        // If stopped at intercept perimeter, cruiser officer fires warning/pursuit shots
        if (ai.dist < 22 && Math.abs(v.phys.speed) < 3.5) {
          v.aiPauseTimer -= dt;
          if (v.aiPauseTimer <= 0) {
            v.aiPauseTimer = 1.9;
            this.audio.playShot('pistol');
            this.spawnTracer(
              v.phys.x,
              v.phys.y + 1.2,
              v.phys.z,
              this.playerX,
              this.playerY + 1.1,
              this.playerZ,
              '#fca5a5'
            );
            if (Math.random() < 0.5) {
              this.applyDamageToPlayer(4);
            }
          }
        }
      } else {
        if (v.aiPauseTimer > 0) {
          v.aiPauseTimer -= dt;
        } else {
          const distToPlayer = Math.hypot(v.phys.x - this.playerX, v.phys.z - this.playerZ);
          const blockedByPlayer =
            allowPlayerCollision && !this.currentVehicle && distToPlayer < 6.0 && !v.driverPanicked;
          const targetSpeed = blockedByPlayer ? 0 : v.driverPanicked ? 24 : 9.2;
          v.phys.speed += (targetSpeed - v.phys.speed) * Math.min(1, 3 * dt);
          const fx = Math.sin(v.phys.heading);
          const fz = Math.cos(v.phys.heading);
          v.phys.x += fx * v.phys.speed * dt;
          v.phys.z += fz * v.phys.speed * dt;

          if (v.phys.x > 294) v.phys.x = -294;
          if (v.phys.x < -294) v.phys.x = 294;
          if (v.phys.z > 294) v.phys.z = -294;
          if (v.phys.z < -294) v.phys.z = 294;
          v.phys.y = groundHeightAt(v.phys.x, v.phys.z);
        }
      }

      // Solid vehicle-to-player separation on foot so LSPD / traffic cars never clip inside the player
      if (allowPlayerCollision && !this.currentVehicle) {
        const dxP = this.playerX - v.phys.x;
        const dzP = this.playerZ - v.phys.z;
        const dP = Math.hypot(dxP, dzP);
        if (dP < 3.1 && dP > 0.001) {
          const pushP = resolveCircleAABB(
            v.phys.x + (dxP / dP) * 3.15,
            v.phys.z + (dzP / dP) * 3.15,
            0.55,
            this.buildings
          );
          this.playerX = pushP.x;
          this.playerZ = pushP.z;
          v.phys.speed = Math.min(v.phys.speed, 0);
        }
      }

      if (allowPlayerCollision && this.currentVehicle && this.currentVehicle !== v) {
        const dx = v.phys.x - this.currentVehicle.phys.x;
        const dz = v.phys.z - this.currentVehicle.phys.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.4 && d > 0.01) {
          const overlap = 3.4 - d;
          const nx = dx / d;
          const nz = dz / d;
          v.phys.x += nx * overlap;
          v.phys.z += nz * overlap;
          v.phys.speed = Math.min(v.phys.speed * 0.35, 0);
          this.currentVehicle.phys.speed *= 0.82;
          this.audio.playImpact(0.45);
        }
      }

      v.x = v.phys.x;
      v.y = v.phys.y;
      v.z = v.phys.z;
      v.heading = v.phys.heading;
      v.steerAngle = v.phys.steerAngle;
      v.speed = v.phys.speed;
      if (!v.isPolice) {
        v.braking = v.phys.speed < 1.5;
      }
    }

    for (const ped of this.peds) {
      if (!ped.alive) {
        if (ped.koTimer > 0) {
          ped.koTimer -= dt;
        }
        continue;
      }

      // Check if player's speeding car runs over this pedestrian
      if (allowPlayerCollision && this.currentVehicle) {
        const car = this.currentVehicle;
        if (
          Math.abs(car.phys.speed) > 4.5 &&
          Math.hypot(ped.x - car.phys.x, ped.z - car.phys.z) < 2.1
        ) {
          this.spawnParticles(ped.x, 0.5, ped.z, 10, '#ef4444', 5, 0.6);
          this.audio.playImpact(0.8);
          this.killPed(ped, true);
          continue;
        }
      }

      if (ped.punchTimer > 0) ped.punchTimer = Math.max(0, ped.punchTimer - dt);
      if (ped.meleeCooldown > 0) ped.meleeCooldown = Math.max(0, ped.meleeCooldown - dt);

      if (ped.isCop && this.wantedStars > 0 && allowPlayerCollision) {
        const dx = this.playerX - ped.x;
        const dz = this.playerZ - ped.z;
        const dist = Math.hypot(dx, dz) || 1;
        ped.heading = Math.atan2(dx, dz);
        if (dist > 9.5) {
          const copSpeed = 5.4;
          const next = resolveCircleAABB(
            ped.x + (dx / dist) * copSpeed * dt,
            ped.z + (dz / dist) * copSpeed * dt,
            0.45,
            this.buildings
          );
          ped.x = next.x;
          ped.z = next.z;
          ped.walkPhase += copSpeed * dt * 2.2;
        } else if (dist < 6.0) {
          // Maintain tactical standoff instead of crowding into the player
          const back = resolveCircleAABB(
            ped.x - (dx / dist) * 3.0 * dt,
            ped.z - (dz / dist) * 3.0 * dt,
            0.45,
            this.buildings
          );
          ped.x = back.x;
          ped.z = back.z;
          ped.walkPhase += 3.0 * dt * 2.0;
        }
        ped.fireCooldown -= dt;
        if (dist < 30 && ped.fireCooldown <= 0) {
          ped.fireCooldown = 1.45;
          this.audio.playShot('pistol');
          this.spawnTracer(
            ped.x,
            ped.y + 1.35,
            ped.z,
            this.playerX,
            this.playerY + 1.1,
            this.playerZ,
            '#fca5a5'
          );
          if (Math.random() < 0.65) {
            this.spawnParticles(this.playerX, this.playerY + 1.1, this.playerZ, 4, '#ef4444', 3.5, 0.4);
            this.applyDamageToPlayer(5);
          }
        }
      } else if (ped.hostile && allowPlayerCollision) {
        // Hostile NPC chases the player and throws punches when hit/hijacked
        const dx = this.playerX - ped.x;
        const dz = this.playerZ - ped.z;
        const dist = Math.hypot(dx, dz) || 1;
        ped.heading = Math.atan2(dx, dz);
        if (dist > 1.35) {
          const chaseSpeed = 5.6;
          const next = resolveCircleAABB(
            ped.x + (dx / dist) * chaseSpeed * dt,
            ped.z + (dz / dist) * chaseSpeed * dt,
            0.45,
            this.buildings
          );
          ped.x = next.x;
          ped.z = next.z;
          ped.walkPhase += chaseSpeed * dt * 2.4;
        }
        if (dist < 1.85 && !this.currentVehicle && ped.meleeCooldown <= 0) {
          ped.meleeCooldown = 0.85;
          ped.punchTimer = 0.25;
          this.audio.playShot('punch');
          this.spawnParticles(this.playerX, 0.6, this.playerZ, 5, '#ef4444', 3.5, 0.4);
          this.applyDamageToPlayer(7);
        }
      } else {
        let spd = ped.speed;
        if (ped.panicking) {
          ped.panicTimer -= dt;
          spd = 5.2;
          if (ped.panicTimer <= 0) ped.panicking = false;
        }
        const fx = Math.sin(ped.heading);
        const fz = Math.cos(ped.heading);
        const nextX = ped.x + fx * spd * dt;
        const nextZ = ped.z + fz * spd * dt;
        const col = resolveCircleAABB(nextX, nextZ, 0.45, this.buildings);
        ped.x = col.x;
        ped.z = col.z;
        if (col.collided) ped.heading += Math.PI * 0.75;
        if (ped.x > 292) ped.x = -292;
        if (ped.x < -292) ped.x = 292;
        if (ped.z > 292) ped.z = -292;
        if (ped.z < -292) ped.z = 292;
        ped.walkPhase += spd * dt * 2.3;
      }
      ped.y = groundHeightAt(ped.x, ped.z);
    }
  }

  private stepPoliceAndWanted(dt: number): void {
    this.secondsSinceCrime += dt;
    const policeInSight = this.getNearestPoliceDistance() < 55;
    const res = calculateWantedLevel(this.wantedHeat, this.secondsSinceCrime, policeInSight);
    this.wantedHeat = res.nextHeat;
    this.wantedStars = res.stars;
    this.wantedFlashing = res.flashing;
    if (this.wantedStars > this.peakStars) {
      this.peakStars = this.wantedStars;
    }

    const activePoliceCars = this.vehicles.filter(
      (v) => v.isPolice && v.driverAlive && !v.occupiedByPlayer
    ).length;
    const targetPoliceCars = Math.min(3, this.wantedStars);
    if (activePoliceCars < targetPoliceCars) {
      const nearbyRoads = ROAD_COORDS.filter((r) => Math.abs(r - this.playerX) < 65);
      const roadPool = nearbyRoads.length > 0 ? nearbyRoads : ROAD_COORDS;
      const roadX = roadPool[Math.floor(Math.random() * roadPool.length)];
      const offsetZ = this.playerZ > 0 ? -48 : 48;
      const spawnZ = Math.max(-288, Math.min(288, this.playerZ + offsetZ));
      this.createVehicle(
        'police',
        roadX,
        spawnZ,
        spawnZ < this.playerZ ? 0 : Math.PI,
        'z',
        roadX,
        1,
        true,
        false
      );
    }

    const aliveCops = this.peds.filter((p) => p.isCop && p.alive).length;
    const targetCops = this.wantedStars >= 2 ? 2 : this.wantedStars >= 1 ? 1 : 0;
    if (aliveCops < targetCops) {
      const angle = Math.random() * Math.PI * 2;
      const rawX = Math.max(-285, Math.min(285, this.playerX + Math.cos(angle) * 28));
      const rawZ = Math.max(-285, Math.min(285, this.playerZ + Math.sin(angle) * 28));
      const safeCop = resolveCircleAABB(rawX, rawZ, 0.7, this.buildings);
      this.peds.push({
        id: `cop-${this.peds.length}`,
        x: safeCop.x,
        y: groundHeightAt(safeCop.x, safeCop.z),
        z: safeCop.z,
        heading: 0,
        speed: 5.2,
        walkPhase: 0,
        isCop: true,
        hp: 85,
        alive: true,
        koTimer: 0,
        panicking: false,
        panicTimer: 0,
        hostile: true,
        meleeCooldown: 0,
        punchTimer: 0,
        fireCooldown: 0.9,
        axis: 'z',
        dir: 1,
        jacketColor: 0x1e293b,
        pantsColor: 0x0f172a,
        skinColor: 0xd99b72,
        hairColor: 0x1c1917,
      });
    }

    // LSPD Police Helicopters: 1 chopper at 1-3 stars, 2 choppers at 4-5 stars
    const targetChoppers = this.wantedStars >= 4 ? 2 : this.wantedStars >= 1 ? 1 : 0;
    if (this.helicopters.length < targetChoppers) {
      const aheadHeading = this.playerHeading + (this.helicopters.length === 0 ? 0.35 : -0.45);
      const hx = this.playerX + Math.sin(aheadHeading) * 34;
      const hz = this.playerZ + Math.cos(aheadHeading) * 34;
      const orbitAngle = Math.atan2(hz - this.playerZ, hx - this.playerX);
      this.helicopters.push({
        id: `heli-${Date.now()}-${this.helicopters.length}`,
        x: hx,
        y: Math.max(11, groundHeightAt(hx, hz) + 10.5),
        z: hz,
        heading: aheadHeading + Math.PI,
        rotorAngle: 0,
        sirenPhase: 0,
        spotlightX: this.playerX,
        spotlightZ: this.playerZ,
        hp: 180,
        maxHp: 180,
        orbitAngle,
        fireCooldown: 2.0,
      });
    }

    for (let i = this.helicopters.length - 1; i >= 0; i--) {
      const h = this.helicopters[i];
      h.rotorAngle += dt * 26;
      h.sirenPhase += dt * 12;

      if (this.wantedStars <= 0) {
        // Fly smoothly away off-map when wanted clears
        h.x += Math.sin(h.heading) * 24 * dt;
        h.z += Math.cos(h.heading) * 24 * dt;
        if (Math.hypot(h.x - this.playerX, h.z - this.playerZ) > 85) {
          this.helicopters.splice(i, 1);
        }
        continue;
      }

      h.orbitAngle += dt * 0.45;
      const orbitR = 19.5 + (i % 2) * 4.5;
      const targetX = this.playerX + Math.cos(h.orbitAngle) * orbitR;
      const targetZ = this.playerZ + Math.sin(h.orbitAngle) * orbitR;
      const dx = targetX - h.x;
      const dz = targetZ - h.z;
      const distToTarget = Math.hypot(dx, dz) || 1;
      const speed = Math.min(22, distToTarget * 2.2);
      h.x += (dx / distToTarget) * speed * dt;
      h.z += (dz / distToTarget) * speed * dt;
      const targetAlt = Math.max(10.5 + (i % 2) * 2.5, groundHeightAt(h.x, h.z) + 10.5);
      h.y += (targetAlt - h.y) * Math.min(1, 3.5 * dt);

      const lookAngle = Math.atan2(this.playerX - h.x, this.playerZ - h.z);
      let hDiff = lookAngle - h.heading;
      while (hDiff > Math.PI) hDiff -= Math.PI * 2;
      while (hDiff < -Math.PI) hDiff += Math.PI * 2;
      h.heading += hDiff * Math.min(1, 5 * dt);

      h.spotlightX += (this.playerX - h.spotlightX) * Math.min(1, 5 * dt);
      h.spotlightZ += (this.playerZ - h.spotlightZ) * Math.min(1, 5 * dt);

      h.fireCooldown -= dt;
      if (Math.hypot(this.playerX - h.x, this.playerZ - h.z) < 28 && h.fireCooldown <= 0) {
        h.fireCooldown = 2.2;
        this.audio.playShot('pistol');
        this.spawnTracer(
          h.x,
          h.y - 0.6,
          h.z,
          this.playerX,
          this.playerY + 1.1,
          this.playerZ,
          '#fca5a5'
        );
        if (Math.random() < 0.45) {
          this.applyDamageToPlayer(4);
        }
      }
    }
  }

  private getNearestPoliceDistance(): number {
    let minD = 999;
    for (const v of this.vehicles) {
      if (v.isPolice && v.driverAlive && !v.occupiedByPlayer) {
        const d = Math.hypot(v.phys.x - this.playerX, v.phys.z - this.playerZ);
        if (d < minD) minD = d;
      }
    }
    for (const p of this.peds) {
      if (p.isCop && p.alive) {
        const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
        if (d < minD) minD = d;
      }
    }
    return minD;
  }

  private applyDamageToPlayer(amount: number): void {
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
    this.audio.playImpact(0.75);
    if (this.playerArmor > 0) {
      const absorb = Math.min(this.playerArmor, amount);
      this.playerArmor -= absorb;
      amount -= absorb;
    }
    this.playerHealth = Math.max(0, this.playerHealth - amount);
    if (this.playerHealth <= 0) {
      this.triggerGameOver('wasted');
    }
  }

  private triggerGameOver(reason: 'wasted' | 'busted'): void {
    this.mode = 'gameover';
    this.gameoverReason = reason;
    document.body.dataset.state = 'gameover';
    this.keys.clear();
    this.mouseDown = false;
    this.audio.playWasted();
    this.audio.updateLoops({
      active: false,
      inVehicle: false,
      speedRatio: 0,
      sirenIntensity: 0,
      timeSec: this.simTimeSec,
    });
    this.emitHudSnapshot();
  }

  private stepPickupsAndMission(_dt: number): void {
    for (const p of this.pickups) {
      if (p.collected) continue;
      if (Math.hypot(p.x - this.playerX, p.z - this.playerZ) < 2.8) {
        p.collected = true;
        this.cash += p.amount;
        this.cashEarned += p.amount;
        this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 20);
        this.weaponAmmo.pistol += 12;
        this.weaponAmmo.smg += 30;
        this.weaponAmmo.shotgun += 8;
        this.weaponAmmo.rifle += 30;
        this.weaponAmmo.sniper += 6;
        this.weaponAmmo.rpg += 2;
        this.audio.playChime(true);
        this.showToast(`Stash Collected · +$${p.amount}`);
      }
    }

    const mission = getMissionForIndex(this.missionIndex);
    const done = checkMissionStepComplete(mission, {
      inVehicle: this.currentVehicle !== null,
      playerX: this.playerX,
      playerZ: this.playerZ,
      stuntJumpsDone: this.stuntJumpsDone,
      wantedStars: this.wantedStars,
      peakStars: this.peakStars,
    });
    if (done) {
      this.cash += mission.rewardCash;
      this.cashEarned += mission.rewardCash;
      this.missionIndex++;
      this.audio.playChime(true);
      this.showToast(`Passed · +$${mission.rewardCash}`);
      this.emitHudSnapshot();
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: string,
    speed: number,
    lifeSec: number
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      const vel = this.particleVelocities[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      vel.vx = (Math.random() - 0.5) * speed * 1.4;
      vel.vy = 1.5 + Math.random() * speed * 0.7;
      vel.vz = (Math.random() - 0.5) * speed * 1.4;
      slot.life = lifeSec;
      slot.maxLife = lifeSec;
      slot.size = 0.2 + Math.random() * 0.18;
      slot.color = colorHex;
    }
  }

  private spawnTracer(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    color: string
  ): void {
    const tr = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracers.length;
    tr.active = true;
    tr.x1 = x1;
    tr.y1 = y1;
    tr.z1 = z1;
    tr.x2 = x2;
    tr.y2 = y2;
    tr.z2 = z2;
    tr.life = 0.1;
    tr.maxLife = 0.1;
    tr.color = color;
  }

  private updateParticlesAndTracers(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const v = this.particleVelocities[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      v.vy -= 14 * dt;
      p.x += v.vx * dt;
      p.y = Math.max(0, p.y + v.vy * dt);
      p.z += v.vz * dt;
    }

    for (const tr of this.tracers) {
      if (!tr.active) continue;
      tr.life -= dt;
      if (tr.life <= 0) tr.active = false;
    }
  }

  private renderFrame(): void {
    const mission = getMissionForIndex(this.missionIndex);
    const missionTarget =
      mission.targetX !== null && mission.targetZ !== null
        ? { x: mission.targetX, z: mission.targetZ }
        : null;

    const driveAimHeading =
      this.currentVehicle && this.pointerMovedRecently && this.pointerWorldX !== null && this.pointerWorldZ !== null
        ? Math.atan2(this.pointerWorldX - this.playerX, this.pointerWorldZ - this.playerZ)
        : this.currentVehicle
          ? this.currentVehicle.phys.heading + this.driveAimOffset
          : this.playerHeading;

    this.renderer3d.render({
      dt: this.currentStepDt,
      simTimeSec: this.simTimeSec,
      mode: this.mode,
      wantedStars: this.wantedStars,
      cameraModeIndex: this.cameraModeIndex,
      cameraTrauma: this.cameraTrauma,
      vehicles: this.vehicles,
      peds: this.peds,
      helicopters: this.helicopters,
      rockets: this.rockets,
      pickups: this.pickups,
      particles: this.particles,
      tracers: this.tracers,
      player: {
        visible: this.currentVehicle === null,
        x: this.playerX,
        y: this.playerY,
        z: this.playerZ,
        heading: this.playerHeading,
        walkPhase: this.playerWalkPhase,
        weapon: this.activeWeapon,
        punchTimer: this.punchAnimTimer,
        inVehicle: this.currentVehicle !== null,
        vehicleSpeed: this.currentVehicle?.phys.speed ?? 0,
        driveAimHeading,
        aimWorldX: this.pointerWorldX,
        aimWorldZ: this.pointerWorldZ,
      },
      missionTarget,
      showReticle: this.mode === 'playing' && this.pointerMovedRecently,
    });
  }

  private emitHudSnapshot(): void {
    const mission = getMissionForIndex(this.missionIndex);
    const distInfo = getDistrictAt(this.playerX, this.playerZ);

    let interactPrompt: string | null = null;
    if (this.mode === 'playing') {
      if (this.currentVehicle) {
        interactPrompt = 'Press F to exit vehicle';
      } else {
        const nearCar = this.findNearestEnterableVehicle();
        if (nearCar) {
          interactPrompt = `Press F to ${nearCar.hasDriver && nearCar.driverAlive ? 'hijack' : 'enter'} ${nearCar.name}`;
        }
      }
    }

    const blips: MinimapBlip[] = [];
    if (mission.targetX !== null && mission.targetZ !== null) {
      blips.push({ x: mission.targetX, z: mission.targetZ, kind: 'mission' });
    }
    for (const p of this.pickups) {
      if (!p.collected) blips.push({ x: p.x, z: p.z, kind: 'stash' });
    }
    for (const v of this.vehicles) {
      if (v.occupiedByPlayer) continue;
      if (v.isPolice && this.wantedStars > 0) {
        blips.push({ x: v.phys.x, z: v.phys.z, kind: 'police' });
      } else {
        blips.push({ x: v.phys.x, z: v.phys.z, kind: 'vehicle' });
      }
    }
    for (const ped of this.peds) {
      if (ped.isCop && ped.alive && this.wantedStars > 0) {
        blips.push({ x: ped.x, z: ped.z, kind: 'police' });
      }
    }
    for (const h of this.helicopters) {
      if (this.wantedStars > 0) {
        blips.push({ x: h.x, z: h.z, kind: 'police' });
      }
    }

    const speedMph = this.currentVehicle
      ? Math.round(Math.abs(this.currentVehicle.phys.speed) * 2.237)
      : 0;

    this.onHudUpdate({
      mode: this.mode,
      health: Math.round(this.playerHealth),
      maxHealth: this.playerMaxHealth,
      armor: Math.round(this.playerArmor),
      maxArmor: this.playerMaxArmor,
      stamina: Math.round(this.playerStamina),
      cash: this.cash,
      wantedStars: this.wantedStars,
      wantedFlashing: this.wantedFlashing,
      weaponId: this.activeWeapon,
      ammo: this.weaponAmmo[this.activeWeapon],
      maxAmmo: WEAPONS[this.activeWeapon].magSize,
      inVehicle: this.currentVehicle !== null,
      vehicleName: this.currentVehicle?.name ?? '',
      vehicleCategory: this.currentVehicle?.category ?? '',
      speedMph,
      district: distInfo.name,
      street: distInfo.street,
      interactPrompt,
      mission,
      completedMissions: this.missionIndex,
      stuntJumpsDone: this.stuntJumpsDone,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerHeading: this.playerHeading,
      cameraHeading: this.renderer3d.currentCamYaw,
      blips,
      toastBanner: this.toastBanner,
      fpsEstimate: this.fpsEstimate,
      isEcoActive: this.renderer3d.isSoftwareGl,
      muted: this.audio.isMuted(),
      qualityPreset: this.qualityPreset,
      gameoverReason: this.gameoverReason,
      runStats: {
        cashEarned: this.cashEarned,
        missionsDone: this.missionIndex,
        peakStars: this.peakStars,
        timeSurvivedSec: Math.round(this.timeSurvivedSec),
      },
    });
  }

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.timeoutId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.audio.dispose();
    this.renderer3d.dispose();
  }
}
