import type { BuildingBox, MissionStep } from './types';
import { WORLD_PLAY_RADIUS, OCEAN_WATER_X, groundHeightAt } from './worldLayout';

export interface CircleResolveResult {
  x: number;
  z: number;
  collided: boolean;
  normalX: number;
  normalZ: number;
}

export function resolveCircleAABB(
  x: number,
  z: number,
  radius: number,
  boxes: readonly BuildingBox[]
): CircleResolveResult {
  let outX = x;
  let outZ = z;
  let collided = false;
  let normalX = 0;
  let normalZ = 0;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const closestX = Math.max(b.minX, Math.min(outX, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(outZ, b.maxZ));

    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const push = radius - dist;
        outX += nx * push;
        outZ += nz * push;
        normalX = nx;
        normalZ = nz;
      } else {
        // Center inside AABB: push out along nearest edge
        const left = Math.abs(outX - b.minX);
        const right = Math.abs(b.maxX - outX);
        const top = Math.abs(outZ - b.minZ);
        const bottom = Math.abs(b.maxZ - outZ);
        const minEdge = Math.min(left, right, top, bottom);
        if (minEdge === left) {
          outX = b.minX - radius;
          normalX = -1;
          normalZ = 0;
        } else if (minEdge === right) {
          outX = b.maxX + radius;
          normalX = 1;
          normalZ = 0;
        } else if (minEdge === top) {
          outZ = b.minZ - radius;
          normalX = 0;
          normalZ = -1;
        } else {
          outZ = b.maxZ + radius;
          normalX = 0;
          normalZ = 1;
        }
      }
    }
  }

  // Keep inside playable coastal / mountain perimeter
  if (outX < OCEAN_WATER_X + 2) {
    outX = OCEAN_WATER_X + 2;
    collided = true;
    normalX = 1;
  }
  if (outX > WORLD_PLAY_RADIUS) {
    outX = WORLD_PLAY_RADIUS;
    collided = true;
    normalX = -1;
  }
  if (outZ < -WORLD_PLAY_RADIUS + 18) {
    outZ = -WORLD_PLAY_RADIUS + 18;
    collided = true;
    normalZ = 1;
  }
  if (outZ > WORLD_PLAY_RADIUS - 10) {
    outZ = WORLD_PLAY_RADIUS - 10;
    collided = true;
    normalZ = -1;
  }

  return { x: outX, z: outZ, collided, normalX, normalZ };
}

export interface VehiclePhysicsState {
  x: number;
  y: number;
  z: number;
  vy: number;
  heading: number; // radians; 0 points along +Z, Math.PI points along -Z
  speed: number; // forward scalar m/s
  steerAngle: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  airborne: boolean;
}

export interface VehicleControlInput {
  throttle: number; // -1..1
  steer: number; // -1..1 (positive = turn left)
  handbrake: boolean;
  boost: boolean;
}

export function stepVehicleKinematics(
  v: VehiclePhysicsState,
  input: VehicleControlInput,
  dt: number,
  boxes: readonly BuildingBox[]
): { crashed: boolean; impactSpeed: number; landedJump: boolean } {
  const boostMult = input.boost && input.throttle > 0 ? 1.32 : 1.0;
  const effectiveMax = v.maxSpeed * boostMult;

  if (input.handbrake) {
    // Handbrake slows forward velocity smoothly while enabling sharper turn-in
    const decel = 22 * dt;
    if (Math.abs(v.speed) <= decel) {
      v.speed = 0;
    } else {
      v.speed -= Math.sign(v.speed) * decel;
    }
  } else if (input.throttle > 0) {
    v.speed += v.accel * boostMult * input.throttle * dt;
    if (v.speed > effectiveMax) {
      v.speed = effectiveMax;
    }
  } else if (input.throttle < 0) {
    if (v.speed > 1.5) {
      // Braking from forward motion
      v.speed = Math.max(0, v.speed - v.accel * 1.8 * dt);
    } else {
      // Reversing
      v.speed = Math.max(-v.maxSpeed * 0.42, v.speed + v.accel * 0.7 * input.throttle * dt);
    }
  } else {
    // Natural rolling resistance
    const drag = 7.5 * dt;
    if (Math.abs(v.speed) <= drag) {
      v.speed = 0;
    } else {
      v.speed -= Math.sign(v.speed) * drag;
    }
  }

  // Speed-dependent steering
  const targetSteer = input.steer * 0.55;
  v.steerAngle += (targetSteer - v.steerAngle) * Math.min(1, 10 * dt);

  const speedFactor = Math.min(1, Math.abs(v.speed) / 6.5);
  const reverseSign = v.speed >= -0.05 ? 1 : -1;
  const driftBonus = input.handbrake ? 1.38 : 1.0;
  v.heading += input.steer * v.turnRate * speedFactor * reverseSign * driftBonus * dt;

  // Forward direction vector: sin(heading), cos(heading)
  const fx = Math.sin(v.heading);
  const fz = Math.cos(v.heading);

  const nextX = v.x + fx * v.speed * dt;
  const nextZ = v.z + fz * v.speed * dt;

  const col = resolveCircleAABB(nextX, nextZ, 2.0, boxes);
  v.x = col.x;
  v.z = col.z;

  let crashed = false;
  let impactSpeed = 0;
  if (col.collided && Math.abs(v.speed) > 8) {
    const dot = Math.abs(fx * col.normalX + fz * col.normalZ);
    if (dot > 0.35) {
      crashed = true;
      impactSpeed = Math.abs(v.speed);
      v.speed *= -0.25;
    } else {
      v.speed *= 0.85;
    }
  }

  // Gravity & terrain/ramp height following
  const floorY = groundHeightAt(v.x, v.z);
  let landedJump = false;
  if (v.y > floorY + 0.08 || v.vy > 0.5) {
    v.vy -= 18 * dt;
    v.y += v.vy * dt;
    v.airborne = true;
    if (v.y <= floorY) {
      if (v.vy < -5.5) {
        landedJump = true;
      }
      v.y = floorY;
      v.vy = 0;
      v.airborne = false;
    }
  } else {
    // Launch off ramp edge if climbing fast
    const prevY = v.y;
    v.y = floorY;
    v.vy = Math.max(0, (floorY - prevY) / Math.max(dt, 0.008));
    v.airborne = false;
  }

  return { crashed, impactSpeed, landedJump };
}

export function calculateWantedLevel(
  currentHeat: number,
  secondsSinceLastCrime: number,
  policeInSight: boolean
): { stars: number; nextHeat: number; flashing: boolean } {
  let nextHeat = Math.max(0, currentHeat);
  if (nextHeat > 0 && !policeInSight && secondsSinceLastCrime > 8) {
    nextHeat = Math.max(0, nextHeat - 10 * (secondsSinceLastCrime - 8) * 0.05);
  }
  let stars = 0;
  if (nextHeat >= 85) stars = 5;
  else if (nextHeat >= 60) stars = 4;
  else if (nextHeat >= 38) stars = 3;
  else if (nextHeat >= 18) stars = 2;
  else if (nextHeat >= 5) stars = 1;

  return {
    stars,
    nextHeat,
    flashing: stars > 0 && policeInSight,
  };
}

export function checkMissionStepComplete(
  mission: MissionStep,
  state: {
    inVehicle: boolean;
    playerX: number;
    playerZ: number;
    stuntJumpsDone: number;
    wantedStars: number;
    peakStars: number;
  }
): boolean {
  switch (mission.kind) {
    case 'hijack':
      return state.inVehicle;
    case 'reach':
    case 'collect': {
      if (mission.targetX === null || mission.targetZ === null) return false;
      const dist = Math.hypot(state.playerX - mission.targetX, state.playerZ - mission.targetZ);
      if (mission.id === 'step-3-stunt' && state.stuntJumpsDone > 0) return true;
      return dist <= 9.5;
    }
    case 'evade':
      return state.peakStars >= 1 && state.wantedStars === 0;
    default:
      return false;
  }
}

export interface ShootCandidatePed {
  id: string;
  x: number;
  z: number;
  alive: boolean;
}

export interface ShootCandidateVehicle {
  id: string;
  x: number;
  z: number;
  heading: number;
  hasDriver: boolean;
  driverAlive: boolean;
  occupiedByPlayer: boolean;
}

export type ShotHitResult =
  | { kind: 'ped'; id: string; dist: number }
  | { kind: 'vehicle_driver'; id: string; dist: number; hitX: number; hitZ: number }
  | { kind: 'vehicle_hull'; id: string; dist: number }
  | null;

export function getVehicleDriverWorldPos(v: {
  x: number;
  z: number;
  heading: number;
}): { x: number; z: number } {
  // Driver seat in local car space is (lx = +0.38, lz = -0.08)
  const cosH = Math.cos(v.heading);
  const sinH = Math.sin(v.heading);
  return {
    x: v.x + 0.38 * cosH - 0.08 * sinH,
    z: v.z - 0.38 * sinH - 0.08 * cosH,
  };
}

export function findBestShootTarget(
  originX: number,
  originZ: number,
  aimX: number,
  aimZ: number,
  range: number,
  isUnarmed: boolean,
  peds: readonly ShootCandidatePed[],
  vehicles: readonly ShootCandidateVehicle[]
): ShotHitResult {
  const aimLen = Math.hypot(aimX, aimZ) || 1;
  const ax = aimX / aimLen;
  const az = aimZ / aimLen;

  let best: ShotHitResult = null;

  for (const ped of peds) {
    if (!ped.alive) continue;
    const dx = ped.x - originX;
    const dz = ped.z - originZ;
    const dist = Math.hypot(dx, dz);
    if (dist > range || dist < 0.2) continue;
    const dot = (dx / dist) * ax + (dz / dist) * az;
    if (dot > 0.87 && (!best || dist < best.dist)) {
      best = { kind: 'ped', id: ped.id, dist };
    }
  }

  if (!isUnarmed) {
    for (const v of vehicles) {
      if (v.occupiedByPlayer) continue;
      const dxCenter = v.x - originX;
      const dzCenter = v.z - originZ;
      const distCenter = Math.hypot(dxCenter, dzCenter);
      if (distCenter > range + 2 || distCenter < 0.8) continue;
      const dotCenter = (dxCenter / distCenter) * ax + (dzCenter / distCenter) * az;

      if (v.hasDriver && v.driverAlive) {
        const dPos = getVehicleDriverWorldPos(v);
        const dxDrv = dPos.x - originX;
        const dzDrv = dPos.z - originZ;
        const distDrv = Math.hypot(dxDrv, dzDrv);
        if (distDrv <= range && distDrv >= 0.4) {
          const dotDrv = (dxDrv / distDrv) * ax + (dzDrv / distDrv) * az;
          if ((dotDrv > 0.88 || dotCenter > 0.92) && (!best || distDrv < best.dist)) {
            best = {
              kind: 'vehicle_driver',
              id: v.id,
              dist: distDrv,
              hitX: dPos.x,
              hitZ: dPos.z,
            };
            continue;
          }
        }
      }

      if (dotCenter > 0.92 && (!best || distCenter < best.dist)) {
        best = { kind: 'vehicle_hull', id: v.id, dist: distCenter };
      }
    }
  }

  return best;
}

export function computePoliceVehicleAI(
  carX: number,
  carZ: number,
  carHeading: number,
  carSpeed: number,
  playerX: number,
  playerZ: number,
  playerInVehicle: boolean,
  buildings: readonly BuildingBox[]
): { throttle: number; steer: number; handbrake: boolean; boost: boolean; dist: number } {
  const dx = playerX - carX;
  const dz = playerZ - carZ;
  const dist = Math.hypot(dx, dz);

  // Tactical standoff distance so LSPD blocks the street instead of crashing into the player
  const stopDist = playerInVehicle ? 10.5 : 13.5;

  let desiredHeading = Math.atan2(dx, dz);

  // Short-range whisker check ahead of cruiser so cops steer around building corners
  const fx = Math.sin(carHeading);
  const fz = Math.cos(carHeading);
  const probeAhead = resolveCircleAABB(carX + fx * 5.2, carZ + fz * 5.2, 1.8, buildings);
  if (probeAhead.collided) {
    const leftProbe = resolveCircleAABB(
      carX + Math.sin(carHeading + 0.7) * 5.2,
      carZ + Math.cos(carHeading + 0.7) * 5.2,
      1.8,
      buildings
    );
    desiredHeading = leftProbe.collided ? carHeading - 1.15 : carHeading + 1.15;
  }

  let diff = desiredHeading - carHeading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 1.9));

  if (dist <= stopDist) {
    return {
      throttle: carSpeed > 0.5 ? -1 : 0,
      steer: 0,
      handbrake: true,
      boost: false,
      dist,
    };
  }

  // Speed-aware braking envelope so high-speed cruisers screech to a halt at stopDist instead of sliding into the player
  const desiredSpeed = dist > stopDist + 24 ? 36 : Math.max(0, (dist - stopDist) * 0.95);
  if (carSpeed > desiredSpeed + 1.5) {
    return {
      throttle: -1,
      steer,
      handbrake: true,
      boost: false,
      dist,
    };
  }

  const throttle = dist < stopDist + 10 ? 0.35 : 0.88;
  return {
    throttle,
    steer,
    handbrake: false,
    boost: dist > 45,
    dist,
  };
}

