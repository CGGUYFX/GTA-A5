import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BuildingBox, QualityPreset, VehicleKind, WeaponId } from './types';
import {
  BEACH_SAND_X,
  BLOCK_CENTERS,
  DESERT_START_X,
  HILLS_START_Z,
  OCEAN_WATER_X,
  ROAD_COORDS,
  ROAD_LEN,
  ROAD_WIDTH,
  SPAWN_POINT,
  STUNT_RAMPS,
  SWAMP_START_Z,
  getBiomeAt,
  groundHeightAt,
} from './worldLayout';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import {
  createHelicopterModel,
  createHillsideSign,
  createHumanRig,
  createMazeBankLandmark,
  createPalmCanopyGeometry,
  createPineTreeGeometry,
  createRocketMesh,
  createSaguaroCactusGeometry,
  createStuntRampMesh,
  createVehicleModel,
  type HelicopterRig,
  type HumanRig,
  type VehicleRig,
} from './models';

export interface RenderVehicle3D {
  id: string;
  kind: VehicleKind;
  x: number;
  y: number;
  z: number;
  heading: number;
  steerAngle: number;
  speed: number;
  braking: boolean;
  color: number;
  occupiedByPlayer: boolean;
  isPolice: boolean;
  sirenPhase: number;
  hasDriver: boolean;
  driverAlive: boolean;
  driverJacketColor: number;
  driverSkinColor: number;
  driverHairColor: number;
}

export interface RenderPed3D {
  id: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  walkPhase: number;
  isCop: boolean;
  alive: boolean;
  koTimer: number;
  hostile: boolean;
  punchTimer: number;
  jacketColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor: number;
}

export interface RenderHelicopter3D {
  id: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  rotorAngle: number;
  sirenPhase: number;
  spotlightX: number;
  spotlightZ: number;
  hp: number;
  maxHp: number;
}

export interface RenderRocket3D {
  id: string;
  x: number;
  y: number;
  z: number;
  heading: number;
}

export interface RenderPickup3D {
  id: string;
  x: number;
  z: number;
  amount: number;
  collected: boolean;
}

export interface RenderParticle3D {
  active: boolean;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface RenderTracer3D {
  active: boolean;
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface World3DRenderParams {
  dt: number;
  simTimeSec: number;
  mode: 'title' | 'playing' | 'paused' | 'gameover';
  wantedStars: number;
  cameraModeIndex: number;
  cameraTrauma: number;
  vehicles: RenderVehicle3D[];
  peds: RenderPed3D[];
  helicopters: RenderHelicopter3D[];
  rockets: RenderRocket3D[];
  pickups: RenderPickup3D[];
  particles: RenderParticle3D[];
  tracers: RenderTracer3D[];
  player: {
    visible: boolean;
    x: number;
    y: number;
    z: number;
    heading: number;
    walkPhase: number;
    weapon: WeaponId;
    punchTimer: number;
    inVehicle: boolean;
    vehicleSpeed: number;
    driveAimHeading: number;
    aimWorldX: number | null;
    aimWorldZ: number | null;
  };
  missionTarget: { x: number; z: number } | null;
  showReticle: boolean;
}

export class WorldRenderer3D {
  public readonly canvas: HTMLCanvasElement;
  public readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private textures: ProceduralTextures;
  private sunLight: THREE.DirectionalLight;
  private oceanMesh!: THREE.Mesh;
  private buildings: BuildingBox[];

  // Pooled dynamic rigs & actors
  private playerRig: HumanRig;
  private vehicleRigs = new Map<string, VehicleRig>();
  private pedRigs = new Map<string, HumanRig>();
  private helicopterRigs = new Map<string, HelicopterRig>();
  private rocketMeshes = new Map<string, THREE.Group>();
  private pickupMeshes = new Map<string, THREE.Group>();
  private missionBeacon: THREE.Group;
  private aimReticleMesh: THREE.Mesh;

  // Pooled tracer & particle instances
  private tracerPool: THREE.Mesh[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private maxParticles = 140;

  // Camera state
  private camPos = new THREE.Vector3(SPAWN_POINT.x, 4.4, SPAWN_POINT.z + 9);
  private camLookAt = new THREE.Vector3(SPAWN_POINT.x, 1.5, SPAWN_POINT.z - 6);
  public currentCamYaw = SPAWN_POINT.heading;

  // Reusable scratch objects (zero per-frame allocations)
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _up = new THREE.Vector3(0, 1, 0);
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _quat = new THREE.Quaternion();
  private readonly _scale = new THREE.Vector3();
  private readonly _color = new THREE.Color();
  private readonly _raycaster = new THREE.Raycaster();
  private readonly _ndc = new THREE.Vector2();
  private readonly _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1);

  private wheelSpinMap = new Map<string, number>();
  private qualityPreset: QualityPreset = 'low';
  private lastWidth = 1280;
  private lastHeight = 720;

  constructor(
    container: HTMLElement,
    buildings: BuildingBox[],
    palmPositions: Array<{ x: number; z: number; scale: number }>
  ) {
    this.buildings = buildings;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererStr
    );

    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    }

    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.78;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.canvas = this.renderer.domElement;
    this.canvas.className = 'block w-full h-full cursor-crosshair';
    this.canvas.style.touchAction = 'none';
    container.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x5b9bd5);
    this.scene.fog = new THREE.FogExp2(0x7cb4e2, 0.0034);

    this.camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.35, 650);

    // Environment map for crisp glass skyscrapers & metallic car paint
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.42;
    roomEnv.dispose();

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy()
    );

    // Balanced sunlit California Lighting (natural contrast, no overexposure)
    const hemi = new THREE.HemisphereLight(0x8ec1ea, 0x3b4238, 0.48);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffe7c2, 1.38);
    this.sunLight.position.set(80, 125, 65);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 260;
      this.sunLight.shadow.camera.left = -65;
      this.sunLight.shadow.camera.right = 65;
      this.sunLight.shadow.camera.top = 65;
      this.sunLight.shadow.camera.bottom = -65;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.025;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.buildStaticWorld(buildings, palmPositions);

    // Player protagonist rig
    this.playerRig = createHumanRig(
      {
        jacketColor: 0x2b6cb0,
        pantsColor: 0x1e293b,
        skinColor: 0xd69e72,
        hairColor: 0x1c1917,
        isProtagonist: true,
      },
      this.textures.contactShadow
    );
    this.scene.add(this.playerRig.group);

    // Mission beacon beam & ground halo
    this.missionBeacon = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 42, 16, 1, true),
      beamMat
    );
    beam.position.y = 21;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.0, 2.8, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.14;
    this.missionBeacon.add(beam, ring);
    this.missionBeacon.visible = false;
    this.scene.add(this.missionBeacon);

    // Aim Reticle 3D target disc
    this.aimReticleMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.58, 20),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
      })
    );
    this.aimReticleMesh.rotation.x = -Math.PI / 2;
    this.aimReticleMesh.visible = false;
    this.scene.add(this.aimReticleMesh);

    this.initEffectsPools();

    // Only pre-compile shaders on hardware GPU; skip on SwiftShader to keep boot crisp
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildStaticWorld(
    buildings: BuildingBox[],
    palmPositions: Array<{ x: number; z: number; scale: number }>
  ): void {
    // 1. Multi-biome vertex-colored Terrain (City / Beach / Hills / Forest / Snow / Desert / Swamp)
    const terrainGeo = new THREE.PlaneGeometry(880, 880, 120, 120);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = groundHeightAt(vx, vz);
      pos.setY(i, vy);

      const biome = getBiomeAt(vx, vz);
      if (biome === 'snow') {
        const snowMix = Math.max(0, Math.min(1, (vy - 20) / 8));
        col.setHex(0x64748b).lerp(new THREE.Color(0xf8fafc), snowMix);
      } else if (biome === 'forest') {
        col.setHex(0x2f5d34);
      } else if (biome === 'hills') {
        col.setHex(0x5b7c3e);
      } else if (biome === 'desert') {
        col.setHex(vy > 4.5 ? 0xb85835 : 0xd48c58);
      } else if (biome === 'swamp') {
        col.setHex(vy < -0.35 ? 0x2f3e24 : 0x455832);
      } else if (biome === 'beach') {
        col.setHex(0xe8d5a7);
      } else {
        col.setHex(0x525a66);
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);

    // 2. Pacific Ocean animated water plane (West coast) + Swamp Marsh Pool (South-West)
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      bumpMap: this.textures.waterNormal,
      bumpScale: 0.35,
      roughness: 0.18,
      metalness: 0.25,
    });
    this.oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 920), oceanMat);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.set(OCEAN_WATER_X - 150, -0.78, 0);
    this.scene.add(this.oceanMesh);

    const swampPoolMat = new THREE.MeshStandardMaterial({
      color: 0x3b5332,
      roughness: 0.22,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
    });
    const swampPool = new THREE.Mesh(new THREE.PlaneGeometry(340, 120), swampPoolMat);
    swampPool.rotation.x = -Math.PI / 2;
    swampPool.position.set(-140, -0.45, SWAMP_START_Z + 62);
    this.scene.add(swampPool);

    // 3. Vespucci Wooden Pier & Swamp Cypress Boardwalk
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x926339, roughness: 0.86 });
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(52, 0.36, 9.5), woodMat);
    pierDeck.position.set(-324, 0.92, 0);
    pierDeck.receiveShadow = true;
    this.scene.add(pierDeck);

    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 64), woodMat);
    boardwalk.position.set(-96, 0.15, SWAMP_START_Z + 32);
    this.scene.add(boardwalk);

    // 4. Downtown Central Park Lawn Oasis at block (24, 24)
    const parkLawn = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.04, 28),
      new THREE.MeshStandardMaterial({ color: 0x4d8b46, roughness: 0.9 })
    );
    parkLawn.position.set(22, 0.01, 26);
    parkLawn.receiveShadow = true;
    this.scene.add(parkLawn);

    // 5. City Block Sidewalk Pads (InstancedMesh)
    const padGeo = new THREE.BoxGeometry(35, 0.04, 35);
    const padMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalk,
      roughness: 0.85,
      metalness: 0.04,
    });
    const padInst = new THREE.InstancedMesh(
      padGeo,
      padMat,
      BLOCK_CENTERS.length * BLOCK_CENTERS.length
    );
    padInst.receiveShadow = true;
    let pIdx = 0;
    for (const bx of BLOCK_CENTERS) {
      for (const bz of BLOCK_CENTERS) {
        this._mat4.makeTranslation(bx, 0.005, bz);
        padInst.setMatrixAt(pIdx++, this._mat4);
      }
    }
    padInst.instanceMatrix.needsUpdate = true;
    this.scene.add(padInst);

    // 6. Asphalt Road Grid (NS & EW strips)
    const roadTexNS = this.textures.asphalt.clone();
    roadTexNS.repeat.set(1, 24);
    roadTexNS.needsUpdate = true;
    const roadMatNS = new THREE.MeshStandardMaterial({
      map: roadTexNS,
      roughness: 0.85,
    });
    const roadGeoNS = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_LEN);
    roadGeoNS.rotateX(-Math.PI / 2);

    const roadTexEW = this.textures.asphalt.clone();
    roadTexEW.repeat.set(1, 24);
    roadTexEW.needsUpdate = true;
    const roadMatEW = new THREE.MeshStandardMaterial({
      map: roadTexEW,
      roughness: 0.85,
    });
    const roadGeoEW = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_LEN);
    roadGeoEW.rotateX(-Math.PI / 2);
    roadGeoEW.rotateY(Math.PI / 2);

    for (const rx of ROAD_COORDS) {
      const m = new THREE.Mesh(roadGeoNS, roadMatNS);
      m.position.set(rx, 0.012, 0);
      m.receiveShadow = true;
      this.scene.add(m);
    }
    for (const rz of ROAD_COORDS) {
      const m = new THREE.Mesh(roadGeoEW, roadMatEW);
      m.position.set(0, 0.016, rz);
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // 7. Landmark Maze Spire & Batched City Skyscrapers / Commercial / Villas / Warehouses
    const landmark = createMazeBankLandmark(this.textures.towerFacade);
    landmark.position.set(24, 0, -24);
    this.scene.add(landmark);

    const styleBuckets: Record<'tower' | 'commercial' | 'villa' | 'warehouse', BuildingBox[]> = {
      tower: [],
      commercial: [],
      villa: [],
      warehouse: [],
    };
    for (const b of buildings) {
      if (b.isLandmark) continue;
      if (b.style === 'tower') styleBuckets.tower.push(b);
      else if (b.style === 'villa') styleBuckets.villa.push(b);
      else if (b.style === 'warehouse') styleBuckets.warehouse.push(b);
      else styleBuckets.commercial.push(b);
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const styleMats: Record<'tower' | 'commercial' | 'villa' | 'warehouse', THREE.MeshStandardMaterial> = {
      tower: new THREE.MeshStandardMaterial({
        map: this.textures.towerFacade,
        roughness: 0.35,
        metalness: 0.28,
      }),
      commercial: new THREE.MeshStandardMaterial({
        map: this.textures.stuccoFacade,
        roughness: 0.72,
        metalness: 0.08,
      }),
      villa: new THREE.MeshStandardMaterial({
        map: this.textures.stuccoFacade,
        roughness: 0.78,
        metalness: 0.04,
      }),
      warehouse: new THREE.MeshStandardMaterial({
        map: this.textures.warehouseFacade,
        roughness: 0.75,
        metalness: 0.2,
      }),
    };

    for (const style of ['tower', 'commercial', 'villa', 'warehouse'] as const) {
      const list = styleBuckets[style];
      if (list.length === 0) continue;
      const inst = new THREE.InstancedMesh(boxGeo, styleMats[style], list.length);
      inst.castShadow = !this.isSoftwareGl;
      inst.receiveShadow = true;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const w = b.maxX - b.minX;
        const d = b.maxZ - b.minZ;
        const cx = (b.minX + b.maxX) * 0.5;
        const cz = (b.minZ + b.maxZ) * 0.5;
        this._v1.set(cx, b.height * 0.5, cz);
        this._scale.set(w, b.height, d);
        this._quat.identity();
        this._mat4.compose(this._v1, this._quat, this._scale);
        inst.setMatrixAt(i, this._mat4);
        this._color.setHex(b.color);
        inst.setColorAt(i, this._color);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this.scene.add(inst);
    }

    // 8. Hillside LOS SANTOS Sign & Stunt Ramps
    const sign = createHillsideSign();
    sign.position.set(0, groundHeightAt(0, -346) - 1.0, -346);
    this.scene.add(sign);

    for (const ramp of STUNT_RAMPS) {
      const rm = createStuntRampMesh();
      rm.position.set(ramp.x, 0.04, ramp.z);
      rm.rotation.y = Math.atan2(ramp.dirX, ramp.dirZ);
      this.scene.add(rm);
    }

    // 9. Instanced Biome Flora & Props
    this.buildBiomeProps(palmPositions);
  }

  private buildBiomeProps(
    palmPositions: Array<{ x: number; z: number; scale: number }>
  ): void {
    // A. Coastal & Boulevard Palm Trees
    if (palmPositions.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 7.0, 6);
      trunkGeo.translate(0, 3.5, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78553a, roughness: 0.9 });
      const canopyGeo = createPalmCanopyGeometry();
      const canopyMat = new THREE.MeshStandardMaterial({
        color: 0x3b8c3e,
        roughness: 0.72,
        side: THREE.DoubleSide,
      });

      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);
      const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, palmPositions.length);
      for (let i = 0; i < palmPositions.length; i++) {
        const p = palmPositions[i];
        const py = groundHeightAt(p.x, p.z);
        this._v1.set(p.x, py, p.z);
        this._quat.setFromAxisAngle(this._up, i * 1.1);
        this._scale.setScalar(p.scale);
        this._mat4.compose(this._v1, this._quat, this._scale);
        trunkInst.setMatrixAt(i, this._mat4);
        canopyInst.setMatrixAt(i, this._mat4);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      canopyInst.instanceMatrix.needsUpdate = true;
      this.scene.add(trunkInst, canopyInst);
    }

    // B. Paleto Pine Forest & Soliswood Alpine Trees (Northern Hills & Mountains)
    const pineSpots: Array<{ x: number; z: number; scale: number }> = [];
    for (let x = -350; x <= 350; x += 22) {
      for (let z = -378; z <= HILLS_START_Z - 6; z += 22) {
        // Keep LOS SANTOS sign sightline clear
        if (Math.abs(x) < 34 && z > -354 && z < -326) continue;
        const jitterX = Math.sin(x * 0.7 + z * 0.3) * 6;
        const jitterZ = Math.cos(z * 0.6 - x * 0.4) * 6;
        const px = x + jitterX;
        const pz = z + jitterZ;
        if (groundHeightAt(px, pz) < 26) {
          pineSpots.push({
            x: px,
            z: pz,
            scale: 0.9 + (Math.abs(Math.sin(x + z)) * 0.55),
          });
        }
      }
    }
    if (pineSpots.length > 0) {
      const pTrunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 2.6, 6);
      pTrunkGeo.translate(0, 1.3, 0);
      const pTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5b3b24, roughness: 0.92 });
      const pCanopyGeo = createPineTreeGeometry();
      const pCanopyMat = new THREE.MeshStandardMaterial({
        color: 0x1e5631,
        roughness: 0.85,
      });
      const pTrunks = new THREE.InstancedMesh(pTrunkGeo, pTrunkMat, pineSpots.length);
      const pCanopies = new THREE.InstancedMesh(pCanopyGeo, pCanopyMat, pineSpots.length);
      for (let i = 0; i < pineSpots.length; i++) {
        const s = pineSpots[i];
        const y = groundHeightAt(s.x, s.z);
        this._v1.set(s.x, y, s.z);
        this._quat.setFromAxisAngle(this._up, i * 0.8);
        this._scale.setScalar(s.scale);
        this._mat4.compose(this._v1, this._quat, this._scale);
        pTrunks.setMatrixAt(i, this._mat4);
        pCanopies.setMatrixAt(i, this._mat4);
      }
      pTrunks.instanceMatrix.needsUpdate = true;
      pCanopies.instanceMatrix.needsUpdate = true;
      this.scene.add(pTrunks, pCanopies);
    }

    // C. Grand Senora Red-Rock Desert Cacti & Canyon Mesas (East x > 308 & SE Badlands)
    const cactusSpots: Array<{ x: number; z: number; scale: number }> = [];
    const mesaSpots: Array<{ x: number; z: number; sx: number; sy: number; sz: number }> = [];
    for (let z = -290; z <= 350; z += 26) {
      for (let x = DESERT_START_X + 8; x <= 372; x += 26) {
        const jx = Math.sin(z * 0.5 + x) * 6;
        const jz = Math.cos(x * 0.4 + z) * 6;
        if ((Math.abs(x + z) % 3) === 0) {
          mesaSpots.push({
            x: x + jx,
            z: z + jz,
            sx: 5 + (Math.abs(x) % 5),
            sy: 4 + (Math.abs(z) % 6),
            sz: 5 + (Math.abs(z) % 4),
          });
        } else {
          cactusSpots.push({
            x: x + jx,
            z: z + jz,
            scale: 0.85 + Math.abs(Math.sin(x * 0.3 + z)) * 0.5,
          });
        }
      }
    }
    if (cactusSpots.length > 0) {
      const cacGeo = createSaguaroCactusGeometry();
      const cacMat = new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.82 });
      const cacInst = new THREE.InstancedMesh(cacGeo, cacMat, cactusSpots.length);
      for (let i = 0; i < cactusSpots.length; i++) {
        const c = cactusSpots[i];
        const y = groundHeightAt(c.x, c.z);
        this._v1.set(c.x, y, c.z);
        this._quat.setFromAxisAngle(this._up, i * 1.4);
        this._scale.setScalar(c.scale);
        this._mat4.compose(this._v1, this._quat, this._scale);
        cacInst.setMatrixAt(i, this._mat4);
      }
      cacInst.instanceMatrix.needsUpdate = true;
      this.scene.add(cacInst);
    }
    if (mesaSpots.length > 0) {
      const mesaGeo = new THREE.DodecahedronGeometry(1, 0);
      const mesaMat = new THREE.MeshStandardMaterial({ color: 0xa64b2a, roughness: 0.92 });
      const mesaInst = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaSpots.length);
      for (let i = 0; i < mesaSpots.length; i++) {
        const m = mesaSpots[i];
        const y = groundHeightAt(m.x, m.z);
        this._v1.set(m.x, y + m.sy * 0.35, m.z);
        this._quat.setFromAxisAngle(this._up, i * 0.9);
        this._scale.set(m.sx, m.sy, m.sz);
        this._mat4.compose(this._v1, this._quat, this._scale);
        mesaInst.setMatrixAt(i, this._mat4);
      }
      mesaInst.instanceMatrix.needsUpdate = true;
      this.scene.add(mesaInst);
    }

    // D. Lago Zancudo Swamp Cypress Trees (South-West Wetland z > 312, x < 30)
    const cypressSpots: Array<{ x: number; z: number; scale: number }> = [];
    for (let x = -280; x <= 20; x += 24) {
      for (let z = SWAMP_START_Z + 10; z <= 368; z += 22) {
        if (Math.abs(x + 96) < 8) continue; // Keep boardwalk clear
        cypressSpots.push({
          x: x + Math.sin(z) * 5,
          z: z + Math.cos(x) * 5,
          scale: 0.9 + Math.abs(Math.cos(x + z)) * 0.5,
        });
      }
    }
    if (cypressSpots.length > 0) {
      const cyTrunkGeo = new THREE.CylinderGeometry(0.28, 0.55, 5.2, 6);
      cyTrunkGeo.translate(0, 2.6, 0);
      const cyTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.95 });
      const cyCanopyGeo = new THREE.DodecahedronGeometry(2.3, 0);
      cyCanopyGeo.scale(1.2, 0.75, 1.2);
      cyCanopyGeo.translate(0, 5.4, 0);
      const cyCanopyMat = new THREE.MeshStandardMaterial({ color: 0x4f6d3a, roughness: 0.88 });
      const cyTrunks = new THREE.InstancedMesh(cyTrunkGeo, cyTrunkMat, cypressSpots.length);
      const cyCanopies = new THREE.InstancedMesh(cyCanopyGeo, cyCanopyMat, cypressSpots.length);
      for (let i = 0; i < cypressSpots.length; i++) {
        const c = cypressSpots[i];
        const y = groundHeightAt(c.x, c.z);
        this._v1.set(c.x, y, c.z);
        this._quat.setFromAxisAngle(this._up, i * 1.2);
        this._scale.setScalar(c.scale);
        this._mat4.compose(this._v1, this._quat, this._scale);
        cyTrunks.setMatrixAt(i, this._mat4);
        cyCanopies.setMatrixAt(i, this._mat4);
      }
      cyTrunks.instanceMatrix.needsUpdate = true;
      cyCanopies.instanceMatrix.needsUpdate = true;
      this.scene.add(cyTrunks, cyCanopies);
    }

    // E. Vespucci Beach Umbrellas along sand shoreline
    const umbrellaCount = 12;
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6);
    poleGeo.translate(0, 1.2, 0);
    const umbGeo = new THREE.ConeGeometry(1.75, 0.65, 8);
    umbGeo.translate(0, 2.35, 0);
    const poles = new THREE.InstancedMesh(
      poleGeo,
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }),
      umbrellaCount
    );
    const tops = new THREE.InstancedMesh(
      umbGeo,
      new THREE.MeshStandardMaterial({ roughness: 0.7 }),
      umbrellaCount
    );
    const umbColors = [0xef4444, 0xf59e0b, 0x0ea5e9, 0x10b981];
    for (let i = 0; i < umbrellaCount; i++) {
      const ux = BEACH_SAND_X - 8 - (i % 2) * 7;
      const uz = -210 + i * 38;
      if (Math.abs(uz) < 12) continue;
      const uy = groundHeightAt(ux, uz);
      this._mat4.makeTranslation(ux, uy, uz);
      poles.setMatrixAt(i, this._mat4);
      tops.setMatrixAt(i, this._mat4);
      this._color.setHex(umbColors[i % umbColors.length]);
      tops.setColorAt(i, this._color);
    }
    poles.instanceMatrix.needsUpdate = true;
    tops.instanceMatrix.needsUpdate = true;
    if (tops.instanceColor) tops.instanceColor.needsUpdate = true;
    this.scene.add(poles, tops);
  }

  private initEffectsPools(): void {
    // 36 Tracer beams
    const tracerGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 5);
    tracerGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(
        tracerGeo,
        new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 })
      );
      m.visible = false;
      this.tracerPool.push(m);
      this.scene.add(m);
    }

    // 140 Particle spheres in a single InstancedMesh
    const pGeo = new THREE.BoxGeometry(1, 1, 1);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.maxParticles; i++) {
      this._mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, this._mat4);
      this._color.setHex(0xffffff);
      this.particleMesh.setColorAt(i, this._color);
    }
    this.scene.add(this.particleMesh);
  }

  public resize(width: number, height: number): void {
    this.lastWidth = width;
    this.lastHeight = height;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = Math.max(0.1, width / Math.max(1, height));
    this.camera.updateProjectionMatrix();
  }

  public getQualityPreset(): QualityPreset {
    return this.qualityPreset;
  }

  public setQualityPreset(preset: QualityPreset): void {
    this.qualityPreset = preset;

    if (preset === 'ultra-low') {
      this.renderer.setPixelRatio(this.isSoftwareGl ? 0.75 : 0.7);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.scene.environment = null;
      this.camera.far = 230;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.density = 0.0068;
      }
    } else if (preset === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.scene.environment = this.envRT.texture;
      this.camera.far = 420;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.density = 0.0042;
      }
    } else {
      this.renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.sunLight.castShadow = !this.isSoftwareGl;
      this.scene.environment = this.envRT.texture;
      this.camera.far = 650;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.density = 0.0032;
      }
    }

    this.renderer.setSize(this.lastWidth, this.lastHeight, false);
    this.camera.updateProjectionMatrix();
  }

  public screenToWorldFloor(
    clientX: number,
    clientY: number,
    planeY: number,
    fallbackOriginX: number,
    fallbackOriginZ: number
  ): { x: number; z: number } {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    this._ndc.set(
      ((clientX - rect.left) / w) * 2 - 1,
      -((clientY - rect.top) / h) * 2 + 1
    );
    this._raycaster.setFromCamera(this._ndc, this.camera);
    this._groundPlane.constant = -planeY;
    const hit = this._raycaster.ray.intersectPlane(this._groundPlane, this._v1);
    if (hit && Math.hypot(hit.x - fallbackOriginX, hit.z - fallbackOriginZ) < 180) {
      return { x: hit.x, z: hit.z };
    }
    // Fallback if cursor points near/above horizon: extend forward along ray XZ
    const dir = this._raycaster.ray.direction;
    const len = Math.hypot(dir.x, dir.z) || 1;
    return {
      x: fallbackOriginX + (dir.x / len) * 45,
      z: fallbackOriginZ + (dir.z / len) * 45,
    };
  }

  public render(params: World3DRenderParams): void {
    const { dt, simTimeSec, mode, player, wantedStars } = params;

    // 1. Animate Ocean Waves
    this.textures.waterNormal.offset.x = (simTimeSec * 0.03) % 1;
    this.textures.waterNormal.offset.y = (simTimeSec * 0.02) % 1;

    // 2. Keep Directional Sun Shadow Frustum centered around player/camera
    const focusX = mode === 'title' ? 12 : player.x;
    const focusZ = mode === 'title' ? 14 : player.z;
    this.sunLight.position.set(focusX + 80, 125, focusZ + 65);
    this.sunLight.target.position.set(focusX, 0, focusZ);
    this.sunLight.target.updateMatrixWorld();

    // 3. Sync Protagonist
    this.playerRig.group.visible = player.visible;
    if (player.visible) {
      this.playerRig.group.position.set(player.x, player.y + 0.025, player.z);
      this.playerRig.group.rotation.y = player.heading;

      const stride = Math.sin(player.walkPhase);
      this.playerRig.leftLeg.rotation.x = stride * 0.55;
      this.playerRig.rightLeg.rotation.x = -stride * 0.55;
      this.playerRig.leftArm.rotation.x = -stride * 0.4;

      // Active 3D firearm visibility & aim pose
      for (const [wid, mesh] of Object.entries(this.playerRig.weaponMeshes)) {
        if (mesh) mesh.visible = wid === player.weapon;
      }

      if (player.weapon !== 'unarmed') {
        this.playerRig.rightArm.rotation.x = -Math.PI / 2;
      } else if (player.punchTimer > 0) {
        const punchWave = Math.sin((player.punchTimer / 0.24) * Math.PI);
        this.playerRig.rightArm.rotation.x = -punchWave * 1.45;
      } else {
        this.playerRig.rightArm.rotation.x = stride * 0.45;
      }
    }

    // 4. Sync Vehicles
    const activeVehIds = new Set<string>();
    for (const v of params.vehicles) {
      activeVehIds.add(v.id);
      let rig = this.vehicleRigs.get(v.id);
      if (!rig) {
        rig = createVehicleModel(v.kind, v.color, this.textures.contactShadow);
        this.vehicleRigs.set(v.id, rig);
        this.scene.add(rig.group);
      }

      rig.group.position.set(v.x, v.y + 0.032, v.z);
      rig.group.rotation.y = v.heading;

      // Wheel steering & rolling spin
      rig.frontLeftWheel.rotation.y = v.steerAngle;
      rig.frontRightWheel.rotation.y = v.steerAngle;
      const prevSpin = this.wheelSpinMap.get(v.id) ?? 0;
      const nextSpin = prevSpin + v.speed * dt * 2.1;
      this.wheelSpinMap.set(v.id, nextSpin);
      rig.frontLeftWheel.children[0].rotation.x = nextSpin;
      rig.frontRightWheel.children[0].rotation.x = nextSpin;
      rig.rearLeftWheel.children[0].rotation.x = nextSpin;
      rig.rearRightWheel.children[0].rotation.x = nextSpin;

      // Subtle chassis roll on turns & squat on braking
      rig.chassisGroup.rotation.z = -v.steerAngle * Math.min(1, Math.abs(v.speed) / 28) * 0.08;
      rig.chassisGroup.rotation.x = v.braking ? 0.035 : -Math.min(0.03, Math.max(-0.02, v.speed * 0.0007));

      // Taillight glow on brake
      rig.tailLightMat.emissiveIntensity = v.braking ? 2.4 : 0.8;

      // Police lightbar flashing
      if (rig.sirenRedMat && rig.sirenBlueMat) {
        const activeSiren = v.isPolice && (wantedStars > 0 || v.occupiedByPlayer);
        const redHot = activeSiren && Math.sin(v.sirenPhase) > 0;
        const blueHot = activeSiren && !redHot;
        rig.sirenRedMat.emissiveIntensity = redHot ? 2.8 : 0.25;
        rig.sirenBlueMat.emissiveIntensity = blueHot ? 2.8 : 0.25;
      }

      // Seated driver visibility + slump if killed + player drive-by gun arm
      const showOccupant = v.occupiedByPlayer || v.hasDriver;
      rig.driverGroup.visible = showOccupant;
      if (showOccupant) {
        if (v.occupiedByPlayer) {
          rig.driverTorsoMat.color.setHex(0x2b6cb0);
          rig.driverHeadMat.color.setHex(0xd69e72);
          rig.driverHairMat.color.setHex(0x1c1917);
          rig.driverShadesMesh.visible = true;
          rig.driverGroup.position.y = rig.driverBaseY;
          rig.driverGroup.rotation.set(0, 0, 0);
        } else {
          rig.driverTorsoMat.color.setHex(v.driverJacketColor);
          rig.driverHeadMat.color.setHex(v.driverSkinColor);
          rig.driverHairMat.color.setHex(v.driverHairColor);
          rig.driverShadesMesh.visible = v.isPolice;
          if (!v.driverAlive) {
            rig.driverGroup.position.y = rig.driverBaseY - 0.14;
            rig.driverGroup.rotation.x = 0.72;
          } else {
            rig.driverGroup.position.y = rig.driverBaseY;
            rig.driverGroup.rotation.set(0, 0, 0);
          }
        }
      }

      if (v.occupiedByPlayer && player.weapon !== 'unarmed') {
        rig.driveByPivot.visible = true;
        rig.driveByPivot.rotation.y = player.driveAimHeading - v.heading;
        for (const [wid, wg] of Object.entries(rig.driveByWeapons)) {
          if (wg) wg.visible = wid === player.weapon;
        }
      } else {
        rig.driveByPivot.visible = false;
      }
    }
    for (const [id, rig] of this.vehicleRigs) {
      if (!activeVehIds.has(id)) {
        this.scene.remove(rig.group);
        this.vehicleRigs.delete(id);
      }
    }

    // 5. Sync Pedestrians & Officers
    const activePedIds = new Set<string>();
    for (const p of params.peds) {
      activePedIds.add(p.id);
      let rig = this.pedRigs.get(p.id);
      if (!rig) {
        rig = createHumanRig(
          {
            jacketColor: p.jacketColor,
            pantsColor: p.pantsColor,
            skinColor: p.skinColor,
            hairColor: p.hairColor,
            isCop: p.isCop,
          },
          this.textures.contactShadow
        );
        this.pedRigs.set(p.id, rig);
        this.scene.add(rig.group);
      }
      rig.group.position.set(p.x, p.y, p.z);
      rig.group.rotation.y = p.heading;

      if (!p.alive) {
        rig.bodyRoot.rotation.x = -Math.PI / 2;
        rig.bodyRoot.position.y = 0.28;
        rig.pistolMesh.visible = false;
      } else {
        rig.bodyRoot.rotation.x = 0;
        rig.bodyRoot.position.y = 0;
        const s = Math.sin(p.walkPhase);
        rig.leftLeg.rotation.x = s * 0.5;
        rig.rightLeg.rotation.x = -s * 0.5;
        rig.leftArm.rotation.x = -s * 0.35;
        rig.pistolMesh.visible = p.isCop;
        if (p.isCop) {
          rig.rightArm.rotation.x = -Math.PI / 2;
        } else if (p.punchTimer > 0) {
          rig.rightArm.rotation.x = -Math.sin((p.punchTimer / 0.25) * Math.PI) * 1.4;
        } else {
          rig.rightArm.rotation.x = s * 0.35;
        }
      }
    }
    for (const [id, rig] of this.pedRigs) {
      if (!activePedIds.has(id)) {
        this.scene.remove(rig.group);
        this.pedRigs.delete(id);
      }
    }

    // 6. Sync LSPD Police Helicopters + Rotating Blades + Ground Spotlights
    const activeHeliIds = new Set<string>();
    for (const h of params.helicopters) {
      activeHeliIds.add(h.id);
      let rig = this.helicopterRigs.get(h.id);
      if (!rig) {
        rig = createHelicopterModel();
        this.helicopterRigs.set(h.id, rig);
        this.scene.add(rig.group);
        this.scene.add(rig.searchlightDisc);
      }

      rig.group.position.set(h.x, h.y, h.z);
      rig.bodyGroup.rotation.y = h.heading;
      rig.bodyGroup.rotation.x = 0.12; // subtle forward cruise pitch
      rig.mainRotorPivot.rotation.y = h.rotorAngle;
      rig.tailRotorPivot.rotation.x = h.rotorAngle * 1.5;

      const strobeRed = Math.sin(h.sirenPhase) > 0;
      rig.redStrobeMat.emissiveIntensity = strobeRed ? 3.2 : 0.25;
      rig.blueStrobeMat.emissiveIntensity = !strobeRed ? 3.2 : 0.25;

      // Orient searchlight cone from helicopter down to spotlight floor position
      const groundY = groundHeightAt(h.spotlightX, h.spotlightZ);
      rig.searchlightDisc.visible = wantedStars > 0;
      rig.searchlightBeamPivot.visible = wantedStars > 0;
      if (wantedStars > 0) {
        rig.searchlightDisc.position.set(h.spotlightX, groundY + 0.14, h.spotlightZ);
        this._v1.set(h.spotlightX - h.x, groundY - h.y, h.spotlightZ - h.z);
        const beamLen = Math.max(4, this._v1.length());
        rig.searchlightBeamPivot.scale.set(1, beamLen, 1);
        this._v1.normalize();
        this._quat.setFromUnitVectors(this._v2.set(0, -1, 0), this._v1);
        rig.searchlightBeamPivot.quaternion.copy(this._quat);
      }
    }
    for (const [id, rig] of this.helicopterRigs) {
      if (!activeHeliIds.has(id)) {
        this.scene.remove(rig.group);
        this.scene.remove(rig.searchlightDisc);
        this.helicopterRigs.delete(id);
      }
    }

    // 7. Sync Flying RPG Rockets
    const activeRocketIds = new Set<string>();
    for (const rk of params.rockets) {
      activeRocketIds.add(rk.id);
      let mesh = this.rocketMeshes.get(rk.id);
      if (!mesh) {
        mesh = createRocketMesh();
        this.rocketMeshes.set(rk.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(rk.x, rk.y, rk.z);
      mesh.rotation.y = rk.heading;
    }
    for (const [id, mesh] of this.rocketMeshes) {
      if (!activeRocketIds.has(id)) {
        this.scene.remove(mesh);
        this.rocketMeshes.delete(id);
      }
    }

    // 8. Sync Cash Stash Pickups
    for (const p of params.pickups) {
      let mesh = this.pickupMeshes.get(p.id);
      if (!mesh && !p.collected) {
        mesh = new THREE.Group();
        const stack = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 0.55, 0.72),
          new THREE.MeshStandardMaterial({
            color: 0x22c55e,
            emissive: 0x15803d,
            emissiveIntensity: 0.45,
            roughness: 0.35,
          })
        );
        const halo = new THREE.Mesh(
          new THREE.RingGeometry(0.8, 1.15, 16),
          new THREE.MeshBasicMaterial({
            color: 0x4ade80,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.65,
          })
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = -0.35;
        mesh.add(stack, halo);
        this.pickupMeshes.set(p.id, mesh);
        this.scene.add(mesh);
      }
      if (mesh) {
        mesh.visible = !p.collected;
        if (!p.collected) {
          const gy = groundHeightAt(p.x, p.z);
          mesh.position.set(p.x, gy + 0.65 + Math.sin(simTimeSec * 3.2) * 0.18, p.z);
          mesh.rotation.y = simTimeSec * 1.6;
        }
      }
    }

    // 9. Mission Golden Beacon
    if (params.missionTarget) {
      const gy = groundHeightAt(params.missionTarget.x, params.missionTarget.z);
      this.missionBeacon.visible = true;
      this.missionBeacon.position.set(
        params.missionTarget.x,
        gy,
        params.missionTarget.z
      );
    } else {
      this.missionBeacon.visible = false;
    }

    // 10. Ground Aim Reticle
    if (params.showReticle && player.aimWorldX !== null && player.aimWorldZ !== null) {
      const gy = groundHeightAt(player.aimWorldX, player.aimWorldZ);
      this.aimReticleMesh.visible = true;
      this.aimReticleMesh.position.set(player.aimWorldX, gy + 0.16, player.aimWorldZ);
    } else {
      this.aimReticleMesh.visible = false;
    }

    // 11. 3D Bullet Tracers
    for (let i = 0; i < this.tracerPool.length; i++) {
      const tr = params.tracers[i];
      const mesh = this.tracerPool[i];
      if (!tr || !tr.active) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      (mesh.material as THREE.MeshBasicMaterial).color.set(tr.color);
      this._v1.set(tr.x1, tr.y1, tr.z1);
      this._v2.set(tr.x2, tr.y2, tr.z2);
      const dist = Math.max(0.1, this._v1.distanceTo(this._v2));
      mesh.position.copy(this._v1).lerp(this._v2, 0.5);
      mesh.scale.set(1, 1, dist);
      mesh.lookAt(this._v2);
    }

    // 12. Instanced 3D Particles
    for (let i = 0; i < this.maxParticles; i++) {
      const pt = params.particles[i];
      if (!pt || !pt.active) {
        this._mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, this._mat4);
        continue;
      }
      const alpha = Math.max(0.05, pt.life / Math.max(0.01, pt.maxLife));
      const sz = pt.size * (0.4 + alpha * 0.9);
      this._v1.set(pt.x, pt.y, pt.z);
      this._quat.identity();
      this._scale.set(sz, sz, sz);
      this._mat4.compose(this._v1, this._quat, this._scale);
      this.particleMesh.setMatrixAt(i, this._mat4);
      this._color.set(pt.color);
      this.particleMesh.setColorAt(i, this._color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }

    // 13. Update 3D Camera
    this.updateCamera(params);

    this.renderer.render(this.scene, this.camera);
  }

  private updateCamera(params: World3DRenderParams): void {
    const { dt, simTimeSec, mode, player, cameraModeIndex, cameraTrauma } = params;

    if (mode === 'title') {
      // Sweeping 3D aerial orbit showcasing Downtown Solis, Maze Tower & LOS SANTOS Hills
      const angle = simTimeSec * 0.14;
      const radius = 58;
      this.camPos.set(
        20 + Math.sin(angle) * radius,
        32 + Math.sin(simTimeSec * 0.25) * 4,
        12 + Math.cos(angle) * radius
      );
      this.camLookAt.set(14, 10, -14);
      this.camera.fov = 52;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLookAt);
      this.currentCamYaw = Math.atan2(
        this.camLookAt.x - this.camPos.x,
        this.camLookAt.z - this.camPos.z
      );
      return;
    }

    // Playing / Paused / Gameover 3D Follow Cameras
    const presets = [
      { dist: player.inVehicle ? 11.2 : 7.4, height: player.inVehicle ? 4.3 : 3.3, fov: 58 },
      { dist: player.inVehicle ? 15.8 : 10.8, height: player.inVehicle ? 6.4 : 4.8, fov: 64 },
      { dist: 19.5, height: 15.5, fov: 52 },
    ];
    const preset = presets[cameraModeIndex] ?? presets[0];

    // Smooth camera yaw follow:
    // - In vehicle: follow behind car heading smoothly
    // - On foot: follow gently behind player heading in Chase mode, fixed North (-Z) in High Street mode
    const desiredYaw =
      cameraModeIndex === 2
        ? Math.PI
        : player.inVehicle
          ? player.heading
          : this.currentCamYaw;

    let yawDiff = desiredYaw - this.currentCamYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const yawRate = player.inVehicle ? 4.2 : 3.2;
    this.currentCamYaw += yawDiff * (1 - Math.exp(-yawRate * dt));

    const speedRatio = player.inVehicle
      ? Math.min(1, Math.abs(player.vehicleSpeed) / 45)
      : 0;
    const targetFov = preset.fov + speedRatio * 10;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }

    const backX = -Math.sin(this.currentCamYaw) * preset.dist;
    const backZ = -Math.cos(this.currentCamYaw) * preset.dist;

    let desiredX = player.x + backX;
    let desiredZ = player.z + backZ;
    let desiredY = player.y + preset.height;

    // Keep camera above terrain floor + pull clear of skyscraper boxes
    const groundAtCam = groundHeightAt(desiredX, desiredZ);
    desiredY = Math.max(desiredY, groundAtCam + 2.0);
    for (const b of this.buildings) {
      if (
        desiredX > b.minX - 1.2 &&
        desiredX < b.maxX + 1.2 &&
        desiredZ > b.minZ - 1.2 &&
        desiredZ < b.maxZ + 1.2 &&
        desiredY < b.height + 1.5
      ) {
        desiredY = Math.min(b.height + 2.4, Math.max(desiredY, 16));
      }
    }

    const posAlpha = 1 - Math.exp(-10 * dt);
    this.camPos.x += (desiredX - this.camPos.x) * posAlpha;
    this.camPos.y += (desiredY - this.camPos.y) * posAlpha;
    this.camPos.z += (desiredZ - this.camPos.z) * posAlpha;

    const lookAhead = player.inVehicle ? 3.5 + speedRatio * 5.0 : 2.2;
    const targetLookX = player.x + Math.sin(this.currentCamYaw) * lookAhead;
    const targetLookY = player.y + (player.inVehicle ? 1.35 : 1.55);
    const targetLookZ = player.z + Math.cos(this.currentCamYaw) * lookAhead;

    const lookAlpha = 1 - Math.exp(-14 * dt);
    this.camLookAt.x += (targetLookX - this.camLookAt.x) * lookAlpha;
    this.camLookAt.y += (targetLookY - this.camLookAt.y) * lookAlpha;
    this.camLookAt.z += (targetLookZ - this.camLookAt.z) * lookAlpha;

    this.camera.position.copy(this.camPos);
    if (cameraTrauma > 0.01) {
      const s = cameraTrauma * cameraTrauma * 0.45;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.7;
      this.camera.position.z += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.camLookAt);
  }

  public scheduleNextFrame(tickFn: () => void): {
    mode: 'raf' | 'timeout';
    handle: number;
  } {
    if (!this.isSoftwareGl) {
      return { mode: 'raf', handle: requestAnimationFrame(tickFn) };
    }

    // Software WebGL (SwiftShader / llvmpipe): FenceSync afterDraw pacing prevents compositor stalls
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = typeof gl.fenceSync === 'function'
      ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      : null;
    gl.flush();
    if (!sync) {
      return { mode: 'timeout', handle: window.setTimeout(tickFn, 80) };
    }
    let done = false;
    const poll = () => {
      if (done) return;
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.SIGNALED || status === null) {
        done = true;
        gl.deleteSync(sync);
        window.setTimeout(tickFn, 80);
      } else {
        window.setTimeout(poll, 8);
      }
    };
    const handle = window.setTimeout(poll, 4);
    return { mode: 'timeout', handle };
  }

  public dispose(): void {
    this.textures.dispose();
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.canvas.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
  }
}
