import React from 'react';
import { RadarBlip } from '../game/types';

interface RadarMinimapProps {
  playerTransform: { x: number; z: number; yaw: number };
  blips: RadarBlip[];
  zoneLabel: string;
}

export const RadarMinimap: React.FC<RadarMinimapProps> = ({
  playerTransform,
  blips,
  zoneLabel,
}) => {
  const radarSize = 136;
  const center = radarSize / 2;
  const rangeMeters = 95;

  const cos = Math.cos(-playerTransform.yaw);
  const sin = Math.sin(-playerTransform.yaw);

  return (
    <div className="flex flex-col items-end gap-1.5 pointer-events-none">
      <div
        className="relative rounded-full border border-cyan-500/40 bg-[#070B14]/90 overflow-hidden shadow-lg"
        style={{ width: radarSize, height: radarSize }}
      >
        {/* Radar concentric rings */}
        <svg width={radarSize} height={radarSize} className="absolute inset-0">
          <circle cx={center} cy={center} r={radarSize * 0.45} fill="none" stroke="rgba(6,182,212,0.16)" strokeWidth="1" />
          <circle cx={center} cy={center} r={radarSize * 0.25} fill="none" stroke="rgba(6,182,212,0.16)" strokeWidth="1" />
          <line x1={center} y1={4} x2={center} y2={radarSize - 4} stroke="rgba(6,182,212,0.14)" strokeWidth="1" />
          <line x1={4} y1={center} x2={radarSize - 4} y2={center} stroke="rgba(6,182,212,0.14)" strokeWidth="1" />
        </svg>

        {/* Blips rotated to camera heading */}
        {blips.map((b) => {
          const dx = b.x - playerTransform.x;
          const dz = b.z - playerTransform.z;
          const rx = dx * cos - dz * sin;
          const rz = dx * sin + dz * cos;

          let px = (rx / rangeMeters) * (radarSize * 0.46);
          let py = (rz / rangeMeters) * (radarSize * 0.46);

          const dist = Math.hypot(px, py);
          const maxR = radarSize * 0.44;
          if (dist > maxR) {
            px = (px / dist) * maxR;
            py = (py / dist) * maxR;
          }

          let colorClass = 'bg-slate-300';
          let sizePx = 5;
          if (b.kind === 'enemy') {
            colorClass = 'bg-red-500';
            sizePx = 6;
          } else if (b.kind === 'boss') {
            colorClass = 'bg-violet-400';
            sizePx = 9;
          } else if (b.kind === 'objective') {
            colorClass = 'bg-cyan-400 ring-2 ring-cyan-300/60';
            sizePx = 8;
          } else if (b.kind === 'vehicle') {
            colorClass = 'bg-blue-400';
            sizePx = 6;
          } else if (b.kind === 'shard') {
            colorClass = 'bg-amber-400';
            sizePx = 5;
          }

          return (
            <div
              key={b.id}
              className={`absolute rounded-full ${colorClass}`}
              style={{
                width: sizePx,
                height: sizePx,
                left: center + px - sizePx / 2,
                top: center + py - sizePx / 2,
              }}
            />
          );
        })}

        {/* Player arrow at center */}
        <div
          className="absolute w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[10px] border-b-white"
          style={{ left: center - 5, top: center - 6 }}
        />
      </div>

      <span className="text-[11px] font-medium tracking-wide text-cyan-300 bg-[#070B14]/90 border border-cyan-500/30 px-2.5 py-0.5 rounded">
        {zoneLabel}
      </span>
    </div>
  );
};
