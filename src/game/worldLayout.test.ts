import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROAD_COORDS,
  ROAD_WIDTH,
  SPAWN_POINT,
  STUNT_RAMPS,
  generateCityBuildings,
  getBiomeAt,
  getDistrictAt,
  getMissionForIndex,
  groundHeightAt,
} from './worldLayout';
import {
  calculateWantedLevel,
  checkMissionStepComplete,
  resolveCircleAABB,
  stepVehicleKinematics,
  type VehiclePhysicsState,
} from './physics';

test('spawn point is on open sidewalk clear of all buildings', () => {
  const buildings = generateCityBuildings();
  const res = resolveCircleAABB(SPAWN_POINT.x, SPAWN_POINT.z, 1.0, buildings);
  assert.equal(res.collided, false);
  assert.equal(res.x, SPAWN_POINT.x);
  assert.equal(res.z, SPAWN_POINT.z);
});

test('resolveCircleAABB pushes player outside overlapping building', () => {
  const buildings = generateCityBuildings();
  const landmark = buildings.find((b) => b.id === 'landmark-maze-spire');
  assert.ok(landmark, 'landmark building should exist');

  const centerX = (landmark.minX + landmark.maxX) / 2;
  const centerZ = (landmark.minZ + landmark.maxZ) / 2;
  const res = resolveCircleAABB(centerX, centerZ, 0.8, buildings);
  assert.equal(res.collided, true);
  const inside =
    res.x > landmark.minX &&
    res.x < landmark.maxX &&
    res.z > landmark.minZ &&
    res.z < landmark.maxZ;
  assert.equal(inside, false);
});

test('stepVehicleKinematics accelerates, steers, and respects max speed', () => {
  const buildings = generateCityBuildings();
  const car: VehiclePhysicsState = {
    x: 0,
    y: 0,
    z: 40,
    vy: 0,
    heading: Math.PI,
    speed: 0,
    steerAngle: 0,
    maxSpeed: 40,
    accel: 24,
    turnRate: 2.5,
    airborne: false,
  };

  for (let i = 0; i < 40; i++) {
    stepVehicleKinematics(
      car,
      { throttle: 1, steer: 0, handbrake: false, boost: false },
      0.05,
      buildings
    );
  }
  assert.ok(car.speed > 20, 'car should accelerate significantly');
  assert.ok(car.speed <= car.maxSpeed + 0.001, 'car speed should cap at maxSpeed');

  // Now steer into an intersection turn
  stepVehicleKinematics(
    car,
    { throttle: 1, steer: 0.6, handbrake: false, boost: false },
    0.05,
    buildings
  );
  assert.notEqual(car.heading, Math.PI, 'car heading should turn under steering input');
});

test('wanted level scales from 0 to 5 stars and cools down when unseen', () => {
  assert.equal(calculateWantedLevel(0, 0, false).stars, 0);
  assert.equal(calculateWantedLevel(10, 0, true).stars, 1);
  assert.equal(calculateWantedLevel(45, 0, true).stars, 3);
  assert.equal(calculateWantedLevel(95, 0, true).stars, 5);

  const cooled = calculateWantedLevel(10, 12, false);
  assert.ok(cooled.nextHeat < 10, 'heat should decay when police are not in sight');
});

test('getDistrictAt identifies key Los Santos districts, biomes, and terrain elevations', () => {
  assert.equal(getDistrictAt(0, 0).name, 'Downtown Solis');
  assert.equal(getDistrictAt(-285, 10).name, 'Vespucci Beach');
  assert.equal(getDistrictAt(10, -290).name, 'Soliswood Hills');
  assert.equal(getDistrictAt(0, 220).name, 'La Puerta');
  assert.equal(getDistrictAt(210, 0).name, 'East Los Santos');
  assert.equal(getDistrictAt(0, -190).name, 'Vinewood');

  assert.equal(getBiomeAt(0, 0), 'city');
  assert.equal(getBiomeAt(-325, 0), 'beach');
  assert.equal(getBiomeAt(340, 0), 'desert');
  assert.equal(getDistrictAt(340, 0).name, 'Grand Senora Desert');
  assert.equal(getBiomeAt(-200, -330), 'forest');
  assert.equal(getDistrictAt(-200, -330).name, 'Paleto Forest');
  assert.equal(getBiomeAt(0, -375), 'snow');
  assert.equal(getDistrictAt(0, -375).name, 'Mount Chiliad');
  assert.equal(getBiomeAt(-120, 340), 'swamp');
  assert.equal(getDistrictAt(-120, 340).name, 'Lago Zancudo Marsh');

  assert.ok(groundHeightAt(0, -340) > 3, 'Soliswood hills should rise above city floor');
  assert.ok(groundHeightAt(-335, 25) < 0, 'Vespucci beach should slope below sea level');
  assert.ok(groundHeightAt(360, 0) > 1.5, 'Grand Senora Desert dunes should rise above city floor');
  assert.ok(groundHeightAt(-120, 360) < 0, 'Lago Zancudo swamp basin should dip below water level');
});

test('step-by-step mission completion logic advances properly', () => {
  const step1 = getMissionForIndex(0);
  assert.equal(
    checkMissionStepComplete(step1, {
      inVehicle: false,
      playerX: 0,
      playerZ: 0,
      stuntJumpsDone: 0,
      wantedStars: 0,
      peakStars: 0,
    }),
    false
  );
  assert.equal(
    checkMissionStepComplete(step1, {
      inVehicle: true,
      playerX: 0,
      playerZ: 0,
      stuntJumpsDone: 0,
      wantedStars: 0,
      peakStars: 0,
    }),
    true
  );

  const step2 = getMissionForIndex(1);
  assert.equal(
    checkMissionStepComplete(step2, {
      inVehicle: true,
      playerX: 2,
      playerZ: 2,
      stuntJumpsDone: 0,
      wantedStars: 0,
      peakStars: 0,
    }),
    true
  );
});

test('map geometry has zero overlaps, road-aligned ramps, and walkable pier', () => {
  const buildings = generateCityBuildings();
  const halfRoad = ROAD_WIDTH * 0.5;

  for (const b of buildings) {
    for (const rx of ROAD_COORDS) {
      assert.equal(b.minX < rx + halfRoad && b.maxX > rx - halfRoad, false, `${b.id} overlaps roadX ${rx}`);
    }
    for (const rz of ROAD_COORDS) {
      assert.equal(b.minZ < rz + halfRoad && b.maxZ > rz - halfRoad, false, `${b.id} overlaps roadZ ${rz}`);
    }
  }

  for (let i = 0; i < buildings.length; i++) {
    for (let j = i + 1; j < buildings.length; j++) {
      const a = buildings[i];
      const b = buildings[j];
      const overlaps = a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
      assert.equal(overlaps, false, `${a.id} overlaps ${b.id}`);
    }
  }

  for (const ramp of STUNT_RAMPS) {
    const col = resolveCircleAABB(ramp.x, ramp.z, 3.5, buildings);
    assert.equal(col.collided, false, `${ramp.id} collides with a building`);
    const onXRoad = ROAD_COORDS.some((rx) => Math.abs(ramp.x - rx) < 4);
    const onZRoad = ROAD_COORDS.some((rz) => Math.abs(ramp.z - rz) < 4);
    const aligned = (ramp.dirZ !== 0 && onXRoad) || (ramp.dirX !== 0 && onZRoad);
    assert.equal(aligned, true, `${ramp.id} is not aligned with its street`);
  }

  assert.equal(groundHeightAt(0, -306), 0, 'northernmost road terrain vertices must stay flat');
  assert.ok(groundHeightAt(-325, 0) > 1.0, 'Vespucci pier deck must be walkable above water');
});

test('shooting hits NPC drivers inside cars and ignores empty parked hulls', async () => {
  const { findBestShootTarget, getVehicleDriverWorldPos } = await import('./physics');
  const carHeading = 0;
  const driverPos = getVehicleDriverWorldPos({ x: 0, z: 20, heading: carHeading });
  const aimX = driverPos.x - 0;
  const aimZ = driverPos.z - 0;

  const hitWithDriver = findBestShootTarget(0, 0, aimX, aimZ, 50, false, [], [
    {
      id: 'traffic-1',
      x: 0,
      z: 20,
      heading: carHeading,
      hasDriver: true,
      driverAlive: true,
      occupiedByPlayer: false,
    },
  ]);
  assert.equal(hitWithDriver?.kind, 'vehicle_driver');

  const hitEmpty = findBestShootTarget(0, 0, 0, 20, 50, false, [], [
    {
      id: 'parked-1',
      x: 0,
      z: 20,
      heading: carHeading,
      hasDriver: false,
      driverAlive: false,
      occupiedByPlayer: false,
    },
  ]);
  assert.equal(hitEmpty?.kind, 'vehicle_hull');

  // Killing an NPC grants >= 18 heat -> immediate 2 stars and preserves during 8s police arrival window
  const immediatePursuit = calculateWantedLevel(18, 5, false);
  assert.equal(immediatePursuit.stars, 2);
  assert.equal(immediatePursuit.nextHeat, 18);
});

test('LSPD cruiser AI brakes to tactical standoff instead of ramming into on-foot player', async () => {
  const { computePoliceVehicleAI } = await import('./physics');
  const buildings = generateCityBuildings();

  const far = computePoliceVehicleAI(0, -40, 0, 10, 0, 0, false, buildings);
  assert.equal(far.handbrake, false);
  assert.ok(far.throttle > 0.4, 'LSPD should accelerate when far away');

  const closeOnFoot = computePoliceVehicleAI(0, -10, 0, 12, 0, 0, false, buildings);
  assert.equal(closeOnFoot.handbrake, true, 'LSPD should engage handbrake within 13.5m on foot');
  assert.ok(closeOnFoot.throttle <= 0, 'LSPD should not accelerate into an on-foot player');

  const speedingApproach = computePoliceVehicleAI(0, -24, 0, 32, 0, 0, true, buildings);
  assert.equal(speedingApproach.handbrake, true, 'LSPD should brake early when closing in too fast');
  assert.ok(speedingApproach.throttle <= 0);
});

test('expanded weapon arsenal has 7 distinct weapons and kills escalate wanted stars gradually', async () => {
  const { WEAPONS, WEAPON_ORDER } = await import('./worldLayout');
  assert.deepEqual(WEAPON_ORDER, ['unarmed', 'pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'rpg']);
  assert.equal(WEAPONS.shotgun.pellets, 5);
  assert.ok(WEAPONS.sniper.range >= 100 && WEAPONS.sniper.damage >= 120);
  assert.ok((WEAPONS.rpg.splashRadius ?? 0) >= 8);

  // Single kill (+6 heat) starts at 1 star (gradual escalation, not instant 5 stars)
  assert.equal(calculateWantedLevel(6, 0, true).stars, 1);
  assert.equal(calculateWantedLevel(18, 0, true).stars, 2);
  assert.equal(calculateWantedLevel(38, 0, true).stars, 3);
  assert.equal(calculateWantedLevel(60, 0, true).stars, 4);
  assert.equal(calculateWantedLevel(85, 0, true).stars, 5);
});
