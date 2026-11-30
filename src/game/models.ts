import * as THREE from 'three';
import type { VehicleKind, WeaponId } from './types';

export interface HumanRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  pistolMesh: THREE.Group;
  smgMesh: THREE.Group;
  shotgunMesh: THREE.Group;
  rifleMesh: THREE.Group;
  sniperMesh: THREE.Group;
  rpgMesh: THREE.Group;
  weaponMeshes: Record<WeaponId, THREE.Group | null>;
  shadow: THREE.Mesh;
}

function buildWeaponMeshes(): {
  pistolMesh: THREE.Group;
  smgMesh: THREE.Group;
  shotgunMesh: THREE.Group;
  rifleMesh: THREE.Group;
  sniperMesh: THREE.Group;
  rpgMesh: THREE.Group;
  weaponMeshes: Record<WeaponId, THREE.Group | null>;
} {
  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x18202c,
    metalness: 0.42,
    roughness: 0.52,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a24,
    roughness: 0.7,
    metalness: 0.05,
  });
  const oliveMat = new THREE.MeshStandardMaterial({
    color: 0x3f6212,
    roughness: 0.55,
    metalness: 0.25,
  });
  const scopeLensMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.6,
    roughness: 0.15,
    metalness: 0.9,
  });
  const warheadMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.45,
    metalness: 0.3,
  });

  // 1. Pistol
  const pistolMesh = new THREE.Group();
  const pBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.28), gunMetal);
  pBarrel.position.set(0, 0.04, 0.14);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.07), gunMetal);
  pGrip.position.set(0, -0.04, 0.02);
  pistolMesh.add(pBarrel, pGrip);

  // 2. Micro SMG
  const smgMesh = new THREE.Group();
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.44), gunMetal);
  sBody.position.set(0, 0.04, 0.2);
  const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.06), gunMetal);
  sMag.position.set(0, -0.1, 0.24);
  smgMesh.add(sBody, sMag);

  // 3. Pump Shotgun
  const shotgunMesh = new THREE.Group();
  const shBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.74), gunMetal);
  shBarrel.position.set(0, 0.05, 0.3);
  const shPump = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.07, 0.24), woodMat);
  shPump.position.set(0, -0.01, 0.36);
  const shStock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.24), woodMat);
  shStock.position.set(0, 0.01, -0.1);
  shotgunMesh.add(shBarrel, shPump, shStock);

  // 4. Assault Rifle
  const rifleMesh = new THREE.Group();
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.78), gunMetal);
  rBody.position.set(0, 0.05, 0.32);
  const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.075), gunMetal);
  rMag.position.set(0, -0.1, 0.3);
  rMag.rotation.x = 0.2;
  const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.12), gunMetal);
  rSight.position.set(0, 0.13, 0.24);
  rifleMesh.add(rBody, rMag, rSight);

  // 5. Heavy Sniper
  const sniperMesh = new THREE.Group();
  const snBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 1.08), gunMetal);
  snBarrel.position.set(0, 0.05, 0.45);
  const snScope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.3, 8), gunMetal);
  snScope.rotation.x = Math.PI / 2;
  snScope.position.set(0, 0.13, 0.28);
  const snLens = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8), scopeLensMat);
  snLens.rotation.x = Math.PI / 2;
  snLens.position.set(0, 0.13, 0.44);
  sniperMesh.add(snBarrel, snScope, snLens);

  // 6. Rocket Launcher (RPG)
  const rpgMesh = new THREE.Group();
  const rpgTube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.15, 10), oliveMat);
  rpgTube.rotation.x = Math.PI / 2;
  rpgTube.position.set(0, 0.09, 0.26);
  const rpgWarhead = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 10), warheadMat);
  rpgWarhead.rotation.x = Math.PI / 2;
  rpgWarhead.position.set(0, 0.09, 0.94);
  rpgMesh.add(rpgTube, rpgWarhead);

  const weaponMeshes: Record<WeaponId, THREE.Group | null> = {
    unarmed: null,
    pistol: pistolMesh,
    smg: smgMesh,
    shotgun: shotgunMesh,
    rifle: rifleMesh,
    sniper: sniperMesh,
    rpg: rpgMesh,
  };

  return {
    pistolMesh,
    smgMesh,
    shotgunMesh,
    rifleMesh,
    sniperMesh,
    rpgMesh,
    weaponMeshes,
  };
}

export function createHumanRig(
  options: {
    jacketColor: number;
    pantsColor: number;
    skinColor: number;
    hairColor: number;
    isProtagonist?: boolean;
    isCop?: boolean;
  },
  shadowTex: THREE.Texture
): HumanRig {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: options.jacketColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: options.isCop ? 0x1e3a5f : 0xf1f5f9,
    roughness: 0.85,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: options.pantsColor,
    roughness: 0.88,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: options.skinColor,
    roughness: 0.65,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: options.isCop ? 0x111827 : 0xe5e7eb,
    roughness: 0.45,
    metalness: 0.1,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: options.hairColor,
    roughness: 0.85,
  });
  const shadesMat = new THREE.MeshStandardMaterial({
    color: 0x090d14,
    roughness: 0.15,
    metalness: 0.85,
  });

  // Torso (centered around y = 1.18)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.28), jacketMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Shirt V-front / badge detail
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.295), shirtMat);
  frontPanel.position.set(0, 1.19, 0.01);
  bodyRoot.add(frontPanel);

  if (options.isCop) {
    const badge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.02, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 })
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-0.13, 1.32, 0.15);
    bodyRoot.add(badge);
  }

  // Head group
  const head = new THREE.Group();
  head.position.set(0, 1.54, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), skinMat);
  skull.position.y = 0.15;
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.3), hairMat);
  hair.position.set(0, 0.29, -0.01);
  head.add(hair);

  if (options.isProtagonist || options.isCop) {
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.065, 0.06), shadesMat);
    shades.position.set(0, 0.17, 0.14);
    head.add(shades);
  }
  bodyRoot.add(head);

  // Legs (pivoted at hip y = 0.86)
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.86, 0);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.22), pantsMat);
    legMesh.position.y = -0.36;
    legMesh.castShadow = true;
    legPivot.add(legMesh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.29), shoeMat);
    shoe.position.set(0, -0.79, 0.03);
    shoe.castShadow = true;
    legPivot.add(shoe);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  bodyRoot.add(leftLeg, rightLeg);

  // Arms (pivoted at shoulder y = 1.44)
  const makeArm = (xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.44, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.18), jacketMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 0.14), skinMat);
    hand.position.y = -0.5;
    armPivot.add(hand);
    return armPivot;
  };
  const leftArm = makeArm(-0.34);
  const rightArm = makeArm(0.34);
  bodyRoot.add(leftArm, rightArm);

  // Attach all 6 firearm meshes to right hand
  const weapons = buildWeaponMeshes();
  for (const wGroup of Object.values(weapons.weaponMeshes)) {
    if (!wGroup) continue;
    wGroup.rotation.x = Math.PI / 2;
    wGroup.position.set(0, -0.54, 0.02);
    wGroup.visible = false;
    rightArm.add(wGroup);
  }

  // Contact shadow disc at bottom center
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  return {
    group,
    bodyRoot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    pistolMesh: weapons.pistolMesh,
    smgMesh: weapons.smgMesh,
    shotgunMesh: weapons.shotgunMesh,
    rifleMesh: weapons.rifleMesh,
    sniperMesh: weapons.sniperMesh,
    rpgMesh: weapons.rpgMesh,
    weaponMeshes: weapons.weaponMeshes,
    shadow,
  };
}

export interface VehicleRig {
  group: THREE.Group;
  chassisGroup: THREE.Group;
  frontLeftWheel: THREE.Group;
  frontRightWheel: THREE.Group;
  rearLeftWheel: THREE.Group;
  rearRightWheel: THREE.Group;
  tailLightMat: THREE.MeshStandardMaterial;
  driverGroup: THREE.Group;
  driverBaseY: number;
  driverTorsoMat: THREE.MeshLambertMaterial;
  driverHeadMat: THREE.MeshLambertMaterial;
  driverHairMat: THREE.MeshLambertMaterial;
  driverShadesMesh: THREE.Mesh;
  driveByPivot: THREE.Group;
  driveByWeapons: Record<WeaponId, THREE.Group | null>;
  sirenRedMesh?: THREE.Mesh;
  sirenBlueMesh?: THREE.Mesh;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
}

function createExtrudedCarBody(kind: VehicleKind): THREE.ExtrudeGeometry {
  // Lower chassis, fenders, hood & trunk up to window beltline (leaving cabin open for transparent windows & visible driver)
  const shape = new THREE.Shape();
  if (kind === 'sports') {
    shape.moveTo(-2.25, 0.28);
    shape.lineTo(2.25, 0.28);
    shape.lineTo(2.3, 0.68);
    shape.lineTo(1.25, 0.85);
    shape.lineTo(0.85, 0.88);
    shape.lineTo(-1.35, 0.92);
    shape.lineTo(-1.85, 0.92);
    shape.lineTo(-2.28, 0.78);
    shape.closePath();
  } else if (kind === 'suv') {
    shape.moveTo(-2.35, 0.36);
    shape.lineTo(2.35, 0.36);
    shape.lineTo(2.35, 0.98);
    shape.lineTo(1.3, 1.08);
    shape.lineTo(-2.25, 1.08);
    shape.lineTo(-2.32, 1.05);
    shape.closePath();
  } else {
    // Sedan / Muscle / Police
    shape.moveTo(-2.35, 0.3);
    shape.lineTo(2.35, 0.3);
    shape.lineTo(2.35, 0.84);
    shape.lineTo(1.25, 0.94);
    shape.lineTo(-1.6, 0.98);
    shape.lineTo(-2.35, 0.88);
    shape.closePath();
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 1,
  });
  // Extrude is along Z, profile is XY where +X is front. Rotate so +Z is forward and centered in X.
  geo.translate(0, 0, -0.88);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

export function createVehicleModel(
  kind: VehicleKind,
  paintColor: number,
  shadowTex: THREE.Texture
): VehicleRig {
  const group = new THREE.Group();
  const chassisGroup = new THREE.Group();
  group.add(chassisGroup);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: paintColor,
    roughness: 0.28,
    metalness: 0.42,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.65,
    metalness: 0.25,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.22,
    metalness: 0.88,
  });

  const glassMat = new THREE.MeshLambertMaterial({
    color: 0x6ba4c8,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 1. Primary sculpted lower body silhouette
  const bodyMesh = new THREE.Mesh(createExtrudedCarBody(kind), bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Police white doors contrast panel
  if (kind === 'police') {
    const whiteDoorMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.3,
      metalness: 0.15,
    });
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.56, 1.75), whiteDoorMat);
    doorPanel.position.set(0, 0.64, -0.1);
    chassisGroup.add(doorPanel);
  }

  // 2. Open Greenhouse Cabin: Roof, Pillars, Interior Seats & Steering Wheel, Translucent Windows
  const beltY = kind === 'suv' ? 1.12 : kind === 'sports' ? 0.90 : 0.98;
  const roofY = kind === 'suv' ? 1.78 : kind === 'sports' ? 1.40 : 1.50;
  const roofFrontZ = kind === 'suv' ? 0.68 : kind === 'sports' ? 0.44 : 0.54;
  const roofRearZ = kind === 'suv' ? -1.94 : kind === 'sports' ? -1.04 : -1.20;
  const frontBaseZ = kind === 'suv' ? 1.22 : 1.16;
  const rearBaseZ = kind === 'suv' ? -2.22 : kind === 'sports' ? -1.68 : -1.78;
  const cabinH = roofY - beltY;
  const roofLen = roofFrontZ - roofRearZ;
  const roofCenterZ = (roofFrontZ + roofRearZ) * 0.5;

  // Painted roof panel
  const roofMat =
    kind === 'police'
      ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.15 })
      : bodyMat;
  const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, roofLen), roofMat);
  roofMesh.position.set(0, roofY, roofCenterZ);
  roofMesh.castShadow = true;
  chassisGroup.add(roofMesh);

  // Dark interior dashboard, seats & steering wheel
  const interiorMat = new THREE.MeshLambertMaterial({ color: 0x1e242c });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 0.32), interiorMat);
  dash.position.set(0, beltY + 0.03, frontBaseZ - 0.38);
  chassisGroup.add(dash);

  for (const sx of [-0.38, 0.38]) {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, cabinH * 0.68, 0.14), interiorMat);
    seatBack.position.set(sx, beltY + cabinH * 0.22, -0.34);
    seatBack.rotation.x = -0.18;
    chassisGroup.add(seatBack);
  }

  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 6, 12), trimMat);
  wheelRim.position.set(0.38, beltY + 0.13, 0.44);
  wheelRim.rotation.x = -0.45;
  chassisGroup.add(wheelRim);

  // Seated Driver NPC Assembly (left-hand drive x = +0.38)
  const driverBaseY = beltY - 0.16;
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0.38, driverBaseY, -0.08);
  const driverTorsoMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
  const driverHeadMat = new THREE.MeshLambertMaterial({ color: 0xd99b72 });
  const driverHairMat = new THREE.MeshLambertMaterial({ color: 0x1c1917 });

  const dTorso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.40, 0.24), driverTorsoMat);
  dTorso.position.set(0, 0.22, 0);
  const dHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), driverHeadMat);
  dHead.position.set(0, 0.56, 0.02);
  const dHair = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.28), driverHairMat);
  dHair.position.set(0, 0.69, 0.01);
  const driverShadesMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.06, 0.06),
    new THREE.MeshLambertMaterial({ color: 0x090d14 })
  );
  driverShadesMesh.position.set(0, 0.57, 0.14);
  driverShadesMesh.visible = false;

  // Arms reaching forward toward steering wheel
  const dLeftArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.38), driverTorsoMat);
  dLeftArm.position.set(0.22, 0.28, 0.20);
  const dRightArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.38), driverTorsoMat);
  dRightArm.position.set(-0.22, 0.28, 0.20);

  driverGroup.add(dTorso, dHead, dHair, driverShadesMesh, dLeftArm, dRightArm);
  chassisGroup.add(driverGroup);

  // Drive-by weapon pivot mounted beside driver's left window (+X side in local vehicle frame)
  const driveByPivot = new THREE.Group();
  driveByPivot.position.set(0.84, beltY + 0.14, 0.12);
  driveByPivot.visible = false;
  const driveByBuilt = buildWeaponMeshes();
  for (const wg of Object.values(driveByBuilt.weaponMeshes)) {
    if (!wg) continue;
    wg.visible = false;
    driveByPivot.add(wg);
  }
  chassisGroup.add(driveByPivot);

  // Structural A, B, and C pillars
  const addPillar = (px: number, z1: number, y1: number, z2: number, y2: number) => {
    const dz = z2 - z1;
    const dy = y2 - y1;
    const len = Math.hypot(dz, dy);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, len, 0.08), trimMat);
    p.position.set(px, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
    p.rotation.x = Math.atan2(dz, dy);
    chassisGroup.add(p);
  };
  for (const px of [-0.81, 0.81]) {
    addPillar(px, frontBaseZ, beltY, roofFrontZ, roofY);
    addPillar(px, rearBaseZ, beltY, roofRearZ, roofY);
    addPillar(px, -0.22, beltY, -0.22, roofY);
  }

  // Translucent Side Window Panes + Front Windshield + Rear Glass
  for (const sx of [-0.83, 0.83]) {
    const sidePane = new THREE.Mesh(new THREE.BoxGeometry(0.03, cabinH * 0.92, roofLen), glassMat);
    sidePane.position.set(sx, beltY + cabinH * 0.48, roofCenterZ);
    chassisGroup.add(sidePane);
  }

  const frontDz = roofFrontZ - frontBaseZ;
  const frontLen = Math.hypot(frontDz, cabinH);
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, frontLen, 0.04), glassMat);
  frontGlass.position.set(0, (beltY + roofY) * 0.5, (frontBaseZ + roofFrontZ) * 0.5);
  frontGlass.rotation.x = Math.atan2(frontDz, cabinH);
  chassisGroup.add(frontGlass);

  const rearDz = roofRearZ - rearBaseZ;
  const rearLen = Math.hypot(rearDz, cabinH);
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, rearLen, 0.04), glassMat);
  rearGlass.position.set(0, (beltY + roofY) * 0.5, (rearBaseZ + roofRearZ) * 0.5);
  rearGlass.rotation.x = Math.atan2(rearDz, cabinH);
  chassisGroup.add(rearGlass);

  // 3. Front Grille + Bumpers
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.24, 0.12), trimMat);
  grille.position.set(0, 0.52, 2.34);
  chassisGroup.add(grille);

  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.2, 0.14), trimMat);
  rearDiffuser.position.set(0, 0.42, -2.36);
  chassisGroup.add(rearDiffuser);

  // 4. Headlights (warm white emissive)
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff5cc,
    emissiveIntensity: 1.6,
    roughness: 0.15,
  });
  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), headMat);
    hl.position.set(sx, 0.64, 2.34);
    chassisGroup.add(hl);
  }

  // 5. Taillights (brighten on braking)
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  for (const sx of [-0.66, 0.66]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.08), tailLightMat);
    tl.position.set(sx, 0.68, -2.36);
    chassisGroup.add(tl);
  }

  // 6. Dual chrome exhaust pipes
  for (const sx of [-0.5, 0.5]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10), chromeMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(sx, 0.34, -2.4);
    chassisGroup.add(ex);
  }

  // 7. Sports Spoiler or Police Lightbar
  if (kind === 'sports' || kind === 'muscle') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 0.28), trimMat);
    wing.position.set(0, 1.06, -2.14);
    chassisGroup.add(wing);
    for (const sx of [-0.55, 0.55]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.16), trimMat);
      strut.position.set(sx, 0.95, -2.14);
      chassisGroup.add(strut);
    }
  }

  let sirenRedMesh: THREE.Mesh | undefined;
  let sirenBlueMesh: THREE.Mesh | undefined;
  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;

  if (kind === 'police') {
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.28), trimMat);
    barBase.position.set(0, 1.56, -0.18);
    chassisGroup.add(barBase);

    sirenRedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.4,
      roughness: 0.15,
    });
    sirenBlueMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.4,
      roughness: 0.15,
    });
    sirenRedMesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.11, 0.24), sirenRedMat);
    sirenRedMesh.position.set(-0.32, 1.62, -0.18);
    sirenBlueMesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.11, 0.24), sirenBlueMat);
    sirenBlueMesh.position.set(0.32, 1.62, -0.18);
    chassisGroup.add(sirenRedMesh, sirenBlueMesh);

    // Front push-bar bumper
    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 0.12), trimMat);
    pushBar.position.set(0, 0.56, 2.44);
    chassisGroup.add(pushBar);
  }

  // 8. Four rotating wheel assemblies (tire + metallic alloy rim)
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.88 });
  const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 8);
  rimGeo.rotateZ(Math.PI / 2);

  const makeWheel = (wx: number, wz: number) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.38, wz);
    const spinPivot = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    spinPivot.add(tire, rim);
    steerPivot.add(spinPivot);
    group.add(steerPivot);
    return steerPivot;
  };

  const frontLeftWheel = makeWheel(-0.92, 1.42);
  const frontRightWheel = makeWheel(0.92, 1.42);
  const rearLeftWheel = makeWheel(-0.92, -1.42);
  const rearRightWheel = makeWheel(0.92, -1.42);

  // 9. Grounded radial contact shadow beneath car
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 5.8),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  return {
    group,
    chassisGroup,
    frontLeftWheel,
    frontRightWheel,
    rearLeftWheel,
    rearRightWheel,
    tailLightMat,
    driverGroup,
    driverBaseY,
    driverTorsoMat,
    driverHeadMat,
    driverHairMat,
    driverShadesMesh,
    driveByPivot,
    driveByWeapons: driveByBuilt.weaponMeshes,
    sirenRedMesh,
    sirenBlueMesh,
    sirenRedMat,
    sirenBlueMat,
  };
}

export function createMazeBankLandmark(towerTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xd9dee3,
    roughness: 0.55,
    metalness: 0.1,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: towerTex,
    roughness: 0.28,
    metalness: 0.3,
  });
  const accentRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.5,
    roughness: 0.35,
  });

  // Base podium with dark glass lobby band
  const podium = new THREE.Mesh(new THREE.BoxGeometry(19, 8, 19), stoneMat);
  podium.position.y = 4;
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  const lobbyGlass = new THREE.Mesh(
    new THREE.BoxGeometry(19.3, 4.4, 19.3),
    new THREE.MeshStandardMaterial({
      color: 0x162433,
      roughness: 0.22,
      metalness: 0.45,
    })
  );
  lobbyGlass.position.y = 2.6;
  group.add(lobbyGlass);

  // Main cylindrical glass skyscraper shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 9.2, 62, 16), glassMat);
  shaft.position.y = 39;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Vertical concrete structural ribs around the tower
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.1, 64, 1.3), stoneMat);
    rib.position.set(Math.cos(angle) * 8.9, 39, Math.sin(angle) * 8.9);
    rib.rotation.y = -angle;
    group.add(rib);
  }

  // Iconic sloped crown & helipad ring
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.8, 5, 16), stoneMat);
  crown.position.y = 72.5;
  group.add(crown);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(7.3, 0.38, 6, 16), accentRedMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 70;
  group.add(ring);

  // Spire mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.35, 9, 8), stoneMat);
  mast.position.y = 79.5;
  group.add(mast);

  return group;
}

export function createPalmCanopyGeometry(): THREE.BufferGeometry {
  // 7 arched palm fronds radiating from crown at y = 6.9
  const frondCount = 7;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let f = 0; f < frondCount; f++) {
    const yaw = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.15;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const segs = 4;
    const baseVert = positions.length / 3;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const dist = t * 2.85;
      const arcY = 6.9 + Math.sin(t * Math.PI * 0.72) * 0.75 - t * t * 1.15;
      const halfW = (1 - t * 0.72) * 0.42;

      const cx = sinY * dist;
      const cz = cosY * dist;
      const rx = cosY * halfW;
      const rz = -sinY * halfW;

      positions.push(cx - rx, arcY, cz - rz);
      positions.push(cx + rx, arcY, cz + rz);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, t, 1, t);
    }

    for (let s = 0; s < segs; s++) {
      const i0 = baseVert + s * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createHillsideSign(): THREE.Group {
  // Giant white "LOS SANTOS" style hillside sign in Soliswood Hills
  const group = new THREE.Group();
  const textCanvas = document.createElement('canvas');
  textCanvas.width = 1024;
  textCanvas.height = 192;
  const ctx = textCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 192);
  ctx.font = '900 132px Oswald, Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('LOS SANTOS', 512, 98);

  const tex = new THREE.CanvasTexture(textCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const signMat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.3,
    transparent: false,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });

  const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(54, 10.5), signMat);
  signPlane.position.y = 7.2;
  group.add(signPlane);

  // Steel support trusses behind letters
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.6,
    roughness: 0.5,
  });
  for (let x = -22; x <= 22; x += 5.5) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 9, 0.45), trussMat);
    post.position.set(x, 4.5, -0.6);
    group.add(post);
  }

  return group;
}

export function createStuntRampMesh(): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-5, 0);
  shape.lineTo(5, 0);
  shape.lineTo(5, 3);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 6,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -3);
  geo.rotateY(-Math.PI / 2);

  const rampMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.5,
    metalness: 0.35,
  });
  const mesh = new THREE.Mesh(geo, rampMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.6,
  });
  for (const sx of [-2.4, 2.4]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 10.2), stripeMat);
    rail.position.set(sx, 1.65, 0);
    rail.rotation.x = -0.29;
    group.add(rail);
  }

  return group;
}

export interface HelicopterRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  mainRotorPivot: THREE.Group;
  tailRotorPivot: THREE.Group;
  redStrobeMat: THREE.MeshStandardMaterial;
  blueStrobeMat: THREE.MeshStandardMaterial;
  searchlightBeamPivot: THREE.Group;
  searchlightDisc: THREE.Mesh;
}

export function createHelicopterModel(): HelicopterRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.36,
    metalness: 0.45,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.15,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.6,
    metalness: 0.4,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.48,
    roughness: 0.12,
    metalness: 0.7,
  });

  // 1. Main fuselage cabin
  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 3.8), blackMat);
  fuselage.position.set(0, 0.35, 0.1);
  fuselage.castShadow = true;
  bodyGroup.add(fuselage);

  // LSPD white side stripe band
  const lspdStripe = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.48, 2.2), whiteMat);
  lspdStripe.position.set(0, 0.25, -0.1);
  bodyGroup.add(lspdStripe);

  // 2. Slanted cockpit nose + cyan glass canopy
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.08, 1.35), glassMat);
  nose.position.set(0, 0.28, 2.25);
  nose.rotation.x = 0.28;
  bodyGroup.add(nose);

  // Nose turret / FLIR camera pod
  const flir = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), trimMat);
  flir.position.set(0, -0.38, 2.25);
  bodyGroup.add(flir);

  // 3. Engine cowling & rotor mast
  const cowling = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 2.4), blackMat);
  cowling.position.set(0, 1.25, -0.15);
  bodyGroup.add(cowling);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.6, 8), trimMat);
  mast.position.set(0, 1.72, 0.05);
  bodyGroup.add(mast);

  // 4. Tail boom + vertical & horizontal stabilizers + spinning tail rotor
  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 3.8), blackMat);
  tailBoom.position.set(0, 0.68, -3.55);
  tailBoom.castShadow = true;
  bodyGroup.add(tailBoom);

  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.72), whiteMat);
  vFin.position.set(0, 1.15, -5.25);
  vFin.rotation.x = -0.25;
  bodyGroup.add(vFin);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 0.46), blackMat);
  hStab.position.set(0, 0.68, -4.45);
  bodyGroup.add(hStab);

  const tailRotorPivot = new THREE.Group();
  tailRotorPivot.position.set(0.18, 1.15, -5.32);
  const trBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.25, 0.14), trimMat);
  const trBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 1.25), trimMat);
  tailRotorPivot.add(trBlade1, trBlade2);
  bodyGroup.add(tailRotorPivot);

  // 5. Twin landing skids & struts
  for (const sx of [-0.95, 0.95]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.7, 6), trimMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -0.78, 0.35);
    bodyGroup.add(skid);

    for (const sz of [-0.65, 1.1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.1), trimMat);
      strut.position.set(sx * 0.85, -0.48, sz);
      strut.rotation.z = sx > 0 ? -0.28 : 0.28;
      bodyGroup.add(strut);
    }
  }

  // 6. Red & Blue strobe beacons
  const redStrobeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const blueStrobeMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x3b82f6,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const redStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), redStrobeMat);
  redStrobe.position.set(-0.92, 0.15, 0.35);
  const blueStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), blueStrobeMat);
  blueStrobe.position.set(0.92, 0.15, 0.35);
  bodyGroup.add(redStrobe, blueStrobe);

  // 7. 4-Blade Main Rotor Pivot
  const mainRotorPivot = new THREE.Group();
  mainRotorPivot.position.set(0, 2.02, 0.05);
  const bladeGeo = new THREE.BoxGeometry(0.28, 0.04, 8.8);
  const blade1 = new THREE.Mesh(bladeGeo, trimMat);
  const blade2 = new THREE.Mesh(bladeGeo, trimMat);
  blade2.rotation.y = Math.PI / 2;
  const blurDisc = new THREE.Mesh(
    new THREE.CircleGeometry(4.4, 24),
    new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  blurDisc.rotation.x = -Math.PI / 2;
  mainRotorPivot.add(blade1, blade2, blurDisc);
  bodyGroup.add(mainRotorPivot);

  // 8. Volumetric Searchlight Cone + Ground Pool Disc (positioned independently of helicopter yaw)
  const searchlightBeamPivot = new THREE.Group();
  searchlightBeamPivot.position.set(0, -0.35, 1.8);
  const coneGeo = new THREE.ConeGeometry(3.8, 1, 16, 1, true);
  // Shift cone tip to origin so scaling Y stretches cleanly downward toward ground
  coneGeo.translate(0, -0.5, 0);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coneMesh = new THREE.Mesh(coneGeo, coneMat);
  searchlightBeamPivot.add(coneMesh);
  group.add(searchlightBeamPivot);

  const searchlightDisc = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 20),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  searchlightDisc.rotation.x = -Math.PI / 2;

  return {
    group,
    bodyGroup,
    mainRotorPivot,
    tailRotorPivot,
    redStrobeMat,
    blueStrobeMat,
    searchlightBeamPivot,
    searchlightDisc,
  };
}

export function createRocketMesh(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.45, metalness: 0.3 })
  );
  body.rotation.x = Math.PI / 2;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.3, 8),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.4, metalness: 0.4 })
  );
  cone.rotation.x = Math.PI / 2;
  cone.position.z = 0.56;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.15, 0.48, 8),
    new THREE.MeshBasicMaterial({ color: 0xfb923c })
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.z = -0.64;
  group.add(body, cone, flame);
  return group;
}

export function createPineTreeGeometry(): THREE.BufferGeometry {
  // Stacked 3-tier alpine pine foliage cone geometry
  const tiers = [
    { y0: 2.2, y1: 5.0, r: 2.0 },
    { y0: 4.1, y1: 7.0, r: 1.6 },
    { y0: 6.0, y1: 8.8, r: 1.15 },
  ];
  const positions: number[] = [];
  const normals: number[] = [];
  const segs = 7;

  for (const t of tiers) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const x0 = Math.sin(a0) * t.r;
      const z0 = Math.cos(a0) * t.r;
      const x1 = Math.sin(a1) * t.r;
      const z1 = Math.cos(a1) * t.r;
      positions.push(0, t.y1, 0, x0, t.y0, z0, x1, t.y0, z1);
      const nx = Math.sin((a0 + a1) * 0.5);
      const nz = Math.cos((a0 + a1) * 0.5);
      normals.push(nx, 0.45, nz, nx, 0.45, nz, nx, 0.45, nz);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createSaguaroCactusGeometry(): THREE.BufferGeometry {
  // Desert Saguaro cactus: tall main column + left & right upward arms using merged boxes/prisms
  const positions: number[] = [];
  const addBox = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    g.translate(cx, cy, cz);
    const nonIdx = g.toNonIndexed();
    const posAttr = nonIdx.getAttribute('position');
    for (let i = 0; i < posAttr.count; i++) {
      positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
    }
    g.dispose();
    nonIdx.dispose();
  };

  addBox(0, 2.3, 0, 0.55, 4.6, 0.55); // main trunk
  addBox(-0.68, 2.2, 0, 0.85, 0.4, 0.4); // left shoulder
  addBox(-0.98, 3.0, 0, 0.4, 1.75, 0.4); // left vertical arm
  addBox(0.68, 2.6, 0, 0.85, 0.4, 0.4); // right shoulder
  addBox(0.98, 3.35, 0, 0.4, 1.65, 0.4); // right vertical arm

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}
