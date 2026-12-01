import React from 'react';
import { HUDState } from '../game/types';
import { RadarMinimap } from './RadarMinimap';
import { Shield, Zap, Heart, Compass, Target } from 'lucide-react';

interface GameHUDProps {
  hud: HUDState;
  onRequestLock: () => void;
  onToggleObjectives: () => void;
  onPause: () => void;
  onVirtualAction: (action: 'jump' | 'interact' | 'emp' | 'attack') => void;
  onTouchMove: (x: number, y: number) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  onRequestLock,
  onToggleObjectives,
  onPause,
  onVirtualAction,
  onTouchMove,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const energyPct = Math.max(0, Math.min(100, (hud.energy / hud.maxEnergy) * 100));
  const empReady = hud.empCooldown <= 0.05 && hud.energy >= 25;
  const empPct =
    hud.empCooldown <= 0.05
      ? 100
      : Math.max(0, Math.min(100, (1 - hud.empCooldown / hud.empMaxCooldown) * 100));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
      {/* TOP BAR: Left Vitals | Center Boss/Toast | Right Mission & Radar */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Health, Energy, Level, EMP Special */}
        <div className="w-64 sm:w-72 bg-[#070B14]/90 border border-slate-700/70 rounded-lg p-3 shadow-lg pointer-events-auto">
          <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
            <span className="font-display font-semibold tracking-wide text-cyan-300">
              LOPAMBA · NIVEAU {hud.level}
            </span>
            <span className="font-mono-tabular text-amber-400">
              {hud.xp}/{hud.nextLevelXp} XP
            </span>
          </div>

          {/* Health */}
          <div className="mb-2">
            <div className="flex items-center justify-between text-[11px] text-slate-300 mb-0.5">
              <span className="flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 text-rose-400" /> Santé
              </span>
              <span className="font-mono-tabular">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-[width] duration-150"
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* Energy */}
          <div className="mb-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-300 mb-0.5">
              <span className="flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-cyan-400" /> Énergie
              </span>
              <span className="font-mono-tabular">
                {hud.energy}/{hud.maxEnergy}
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-[width] duration-150"
                style={{ width: `${energyPct}%` }}
              />
            </div>
          </div>

          {/* Special Ability: Impulsion Électromagnétique (F) */}
          <div className="pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-violet-300 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-violet-400" /> F · Impulsion EMP
              </span>
              <span className={`font-mono-tabular ${empReady ? 'text-cyan-300' : 'text-slate-400'}`}>
                {hud.empCooldown > 0.05 ? `${hud.empCooldown.toFixed(1)}s` : hud.energy < 25 ? '25 EN' : 'Prêt'}
              </span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
              <div
                className={`h-full transition-[width] duration-100 ${empReady ? 'bg-violet-400' : 'bg-slate-500'}`}
                style={{ width: `${empPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Top-Center: Boss Bar & Toast & Click-to-aim */}
        <div className="flex-1 flex flex-col items-center gap-2 max-w-md">
          {hud.bossInfo && (
            <div className="w-full bg-[#0B0818]/92 border border-violet-500/60 rounded-lg px-4 py-2.5 shadow-lg">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-display font-bold tracking-wider text-violet-300">
                  {hud.bossInfo.name}
                </span>
                <span className="font-mono-tabular text-slate-300">
                  {hud.bossInfo.shieldActive ? 'Bouclier Actif (EMP requis)' : `${hud.bossInfo.hp}/${hud.bossInfo.maxHp}`}
                </span>
              </div>
              <div className="h-2.5 bg-slate-900 rounded overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-150 ${hud.bossInfo.shieldActive ? 'bg-violet-500' : 'bg-rose-500'}`}
                  style={{ width: `${(hud.bossInfo.hp / hud.bossInfo.maxHp) * 100}%` }}
                />
              </div>
            </div>
          )}

          {hud.toastMessage && (
            <div className="bg-[#070B14]/92 border border-amber-500/60 text-amber-300 px-4 py-1.5 rounded text-xs font-medium shadow">
              {hud.toastMessage}
            </div>
          )}

          {!hud.pointerLocked && !hud.showObjectivesModal && (
            <button
              onClick={onRequestLock}
              className="pointer-events-auto px-3.5 py-1.5 bg-[#070B14]/88 hover:bg-slate-800 border border-cyan-500/40 text-xs text-cyan-200 rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              Cliquer sur la scène pour verrouiller la caméra souris (ou maintenir clic droit)
            </button>
          )}
        </div>

        {/* Top-Right: Mission Tracker + Radar */}
        <div className="flex items-start gap-3">
          <div className="hidden md:block w-64 bg-[#070B14]/90 border border-slate-700/70 rounded-lg p-3 shadow-lg pointer-events-auto">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-medium text-amber-400 flex items-center gap-1">
                <Target className="w-3.5 h-3.5" /> {hud.mission.title}
              </span>
            </div>
            <p className="text-xs text-slate-100 leading-snug mb-2">
              {hud.mission.objectiveText}
            </p>
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1.5 border-t border-slate-800">
              <span>Archives : {hud.collectedShards.length}/{hud.totalShards}</span>
              <button
                onClick={onToggleObjectives}
                className="text-cyan-400 hover:text-cyan-300 cursor-pointer flex items-center gap-1"
              >
                <Compass className="w-3 h-3" /> TAB · Objectifs
              </button>
            </div>
          </div>

          <RadarMinimap
            playerTransform={hud.playerTransform}
            blips={hud.radarBlips}
            zoneLabel={hud.currentZoneLabel}
          />
        </div>
      </div>

      {/* CENTER RETICLE (subtle crosshair for pulse shots) */}
      {!hud.inVehicle && !hud.showObjectivesModal && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="w-2.5 h-2.5 rounded-full border border-cyan-400/70" />
        </div>
      )}

      {/* BOTTOM BAR: Dialogue, Interaction Prompt, Vehicle Speedometer, Quick Controls */}
      <div className="flex flex-col items-center gap-3">
        {hud.dialogue && (
          <div className="max-w-xl w-full bg-[#070B14]/94 border border-cyan-500/50 rounded-lg px-4 py-3 shadow-xl">
            <div className="flex items-center gap-2 text-xs mb-1">
              <span className="font-display font-bold text-cyan-300">{hud.dialogue.speaker}</span>
              <span className="text-slate-500">·</span>
              <span className="text-amber-400">{hud.dialogue.role}</span>
            </div>
            <p className="text-sm text-slate-100 leading-relaxed">{hud.dialogue.text}</p>
          </div>
        )}

        {hud.interactionPrompt && (
          <div className="bg-[#0B1220]/95 border border-amber-400/70 text-amber-200 px-4 py-2 rounded-md text-xs sm:text-sm font-medium shadow-lg">
            {hud.interactionPrompt}
          </div>
        )}

        <div className="w-full flex items-end justify-between gap-4">
          {/* Touch D-Pad (only when enabled) */}
          {hud.settings.showTouchControls ? (
            <div className="pointer-events-auto grid grid-cols-3 gap-1.5 bg-[#070B14]/90 border border-slate-700 p-2 rounded-lg">
              <div />
              <button
                onPointerDown={() => onTouchMove(0, -1)}
                onPointerUp={() => onTouchMove(0, 0)}
                onPointerLeave={() => onTouchMove(0, 0)}
                className="w-11 h-11 bg-slate-800 active:bg-cyan-600 rounded text-sm font-bold text-white"
              >
                W
              </button>
              <div />
              <button
                onPointerDown={() => onTouchMove(-1, 0)}
                onPointerUp={() => onTouchMove(0, 0)}
                onPointerLeave={() => onTouchMove(0, 0)}
                className="w-11 h-11 bg-slate-800 active:bg-cyan-600 rounded text-sm font-bold text-white"
              >
                A
              </button>
              <button
                onPointerDown={() => onTouchMove(0, 1)}
                onPointerUp={() => onTouchMove(0, 0)}
                onPointerLeave={() => onTouchMove(0, 0)}
                className="w-11 h-11 bg-slate-800 active:bg-cyan-600 rounded text-sm font-bold text-white"
              >
                S
              </button>
              <button
                onPointerDown={() => onTouchMove(1, 0)}
                onPointerUp={() => onTouchMove(0, 0)}
                onPointerLeave={() => onTouchMove(0, 0)}
                className="w-11 h-11 bg-slate-800 active:bg-cyan-600 rounded text-sm font-bold text-white"
              >
                D
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-300 bg-[#070B14]/88 border border-slate-800 rounded px-3 py-1.5 pointer-events-auto">
              <span>WASD Déplacer</span>
              <span>·</span>
              <span>Shift Courir</span>
              <span>·</span>
              <span>E Interagir / Véhicule</span>
              <span>·</span>
              <span>Clic / J Tir</span>
              <span>·</span>
              <span>F EMP</span>
              <span>·</span>
              <button onClick={onToggleObjectives} className="text-cyan-300 hover:underline cursor-pointer">
                TAB Objectifs
              </button>
              <span>·</span>
              <button onClick={onPause} className="text-amber-300 hover:underline cursor-pointer">
                ESC Pause
              </button>
            </div>
          )}

          {/* Vehicle Speedometer or Touch Action Buttons */}
          <div className="flex items-center gap-2 ml-auto">
            {hud.inVehicle && (
              <div className="bg-[#070B14]/92 border border-blue-500/50 rounded-lg px-4 py-2 text-right">
                <div className="text-[11px] text-blue-300">{hud.vehicleName}</div>
                <div className="font-display text-xl font-bold text-white font-mono-tabular">
                  {hud.vehicleSpeedKmh} <span className="text-xs text-slate-400">km/h</span>
                </div>
              </div>
            )}

            {hud.settings.showTouchControls && (
              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  onClick={() => onVirtualAction('interact')}
                  className="px-3.5 py-2.5 bg-amber-600 active:bg-amber-500 rounded-lg text-xs font-bold text-white"
                >
                  E
                </button>
                <button
                  onClick={() => onVirtualAction('jump')}
                  className="px-3.5 py-2.5 bg-slate-700 active:bg-slate-600 rounded-lg text-xs font-bold text-white"
                >
                  Saut
                </button>
                <button
                  onClick={() => onVirtualAction('attack')}
                  className="px-3.5 py-2.5 bg-cyan-600 active:bg-cyan-500 rounded-lg text-xs font-bold text-white"
                >
                  Tir
                </button>
                <button
                  onClick={() => onVirtualAction('emp')}
                  className="px-3.5 py-2.5 bg-violet-600 active:bg-violet-500 rounded-lg text-xs font-bold text-white"
                >
                  EMP
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
