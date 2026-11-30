import { useEffect, useRef } from 'react';
import type { MinimapBlip } from '../game/types';
import {
  BEACH_SAND_X,
  BLOCK_CENTERS,
  HILLS_START_Z,
  OCEAN_WATER_X,
  ROAD_COORDS,
  ROAD_LEN,
} from '../game/worldLayout';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  cameraHeading: number;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  blips: MinimapBlip[];
}

export function Minimap({
  playerX,
  playerZ,
  cameraHeading,
  health,
  maxHealth,
  armor,
  maxArmor,
  stamina,
  blips,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = 0.72; // pixels per meter for huge open-world radar view

    ctx.clearRect(0, 0, w, h);

    // Urban background
    ctx.fillStyle = '#252b34';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    // Rotate radar relative to camera heading so "up" matches camera look direction
    ctx.rotate(cameraHeading - Math.PI);

    const toLocalX = (wx: number) => (wx - playerX) * scale;
    const toLocalY = (wz: number) => (wz - playerZ) * scale;

    // Soliswood Hills, Paleto Forest & Mount Chiliad Snow to the North
    const hillsEdge = toLocalY(HILLS_START_Z);
    ctx.fillStyle = '#2e4a2b';
    ctx.fillRect(-700, hillsEdge - 700, 1400, 700);
    ctx.fillStyle = '#d8e4ef';
    ctx.fillRect(-700, toLocalY(-360) - 700, 1400, 700);

    // Grand Senora Desert to the East
    const desertEdge = toLocalX(306);
    ctx.fillStyle = '#b97748';
    ctx.fillRect(desertEdge, -700, 700, 1400);

    // Lago Zancudo Swamp to the South-West
    const swampEdge = toLocalY(306);
    ctx.fillStyle = '#384c2c';
    ctx.fillRect(toLocalX(OCEAN_WATER_X), swampEdge, toLocalX(40) - toLocalX(OCEAN_WATER_X), 700);

    // Ocean & Beach on the West
    const oceanEdge = toLocalX(OCEAN_WATER_X);
    const sandEdge = toLocalX(BEACH_SAND_X);
    ctx.fillStyle = '#155e75';
    ctx.fillRect(oceanEdge - 700, -700, 700, 1400);
    ctx.fillStyle = '#b99d6b';
    ctx.fillRect(oceanEdge, -700, sandEdge - oceanEdge, 1400);

    // 12x12 City Blocks
    ctx.fillStyle = '#38414e';
    for (const bx of BLOCK_CENTERS) {
      for (const bz of BLOCK_CENTERS) {
        ctx.fillRect(toLocalX(bx - 16), toLocalY(bz - 16), 32 * scale, 32 * scale);
      }
    }

    // Expanded Road Grid
    ctx.fillStyle = '#14181f';
    const halfLen = ROAD_LEN * 0.5;
    for (const rx of ROAD_COORDS) {
      ctx.fillRect(toLocalX(rx - 6.5), toLocalY(-halfLen), 13 * scale, ROAD_LEN * scale);
    }
    for (const rz of ROAD_COORDS) {
      ctx.fillRect(toLocalX(-halfLen), toLocalY(rz - 6.5), ROAD_LEN * scale, 13 * scale);
    }

    // Blips (vehicles, stashes, police, mission)
    for (const blip of blips) {
      const bx = toLocalX(blip.x);
      const by = toLocalY(blip.z);
      const dist = Math.hypot(bx, by);
      const clampedDist = Math.min(dist, w * 0.45);
      const px = dist > 0.001 ? (bx / dist) * clampedDist : 0;
      const py = dist > 0.001 ? (by / dist) * clampedDist : 0;

      if (blip.kind === 'mission') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(px, py, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090d14';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (blip.kind === 'police') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3b82f6';
        ctx.beginPath();
        ctx.arc(px + 2.5, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'stash') {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(px - 3, py - 3, 6, 6);
      } else if (dist < 130) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }
    }

    ctx.restore();

    // Fixed Player Directional Arrow at Center
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [playerX, playerZ, cameraHeading, blips]);

  const hpPct = Math.max(0, Math.min(100, (health / maxHealth) * 100));
  const armorPct = Math.max(0, Math.min(100, (armor / maxArmor) * 100));
  const stamPct = Math.max(0, Math.min(100, stamina));

  return (
    <div className="w-[196px] bg-[#0a0e14]/90 border-2 border-black/90 p-1 shadow-xl">
      <canvas
        ref={canvasRef}
        width={184}
        height={118}
        className="block w-full h-[118px] border border-white/10"
      />
      {/* GTA 5 3-Bar Strip directly under minimap: Health (green) | Armor (blue) | Special/Stamina (yellow) */}
      <div className="grid grid-cols-12 gap-1 mt-1 h-2">
        <div className="col-span-6 bg-[#1b2e22] overflow-hidden">
          <div
            className="h-full bg-[#36a853] transition-all duration-150"
            style={{ width: `${hpPct}%` }}
          />
        </div>
        <div className="col-span-3 bg-[#182c3d] overflow-hidden">
          <div
            className="h-full bg-[#38bdf8] transition-all duration-150"
            style={{ width: `${armorPct}%` }}
          />
        </div>
        <div className="col-span-3 bg-[#362c14] overflow-hidden">
          <div
            className="h-full bg-[#facc15] transition-all duration-150"
            style={{ width: `${stamPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
