import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/game';
import { DEFAULT_SETTINGS } from './game/storage';
import { HUDState } from './game/types';
import { GameHUD } from './components/GameHUD';
import { MenuOverlays } from './components/MenuOverlays';

const INITIAL_HUD: HUDState = {
  screen: 'menu',
  hp: 100,
  maxHp: 100,
  energy: 100,
  maxEnergy: 100,
  empCooldown: 0,
  empMaxCooldown: 10,
  xp: 0,
  nextLevelXp: 150,
  level: 1,
  skillPoints: 0,
  upgrades: { hullLevel: 0, batteryLevel: 0, empLevel: 0, pulseLevel: 0 },
  currentZone: 'centre_tech',
  currentZoneLabel: 'Centre Technologique',
  mission: {
    id: 1,
    title: 'Mission 1 : Le Fichier Interdit',
    subtitle: '',
    zoneName: 'Centre Technologique',
    objectiveText: '',
    subObjectives: [],
    targetPosition: null,
  },
  completedMissions: [],
  collectedShards: [],
  totalShards: 8,
  inVehicle: false,
  vehicleName: null,
  vehicleSpeedKmh: 0,
  interactionPrompt: null,
  dialogue: null,
  showObjectivesModal: false,
  pointerLocked: false,
  radarBlips: [],
  playerTransform: { x: 0, z: 0, yaw: 0 },
  bossInfo: null,
  missionSummary: null,
  toastMessage: null,
  hasSave: false,
  settings: DEFAULT_SETTINGS,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HUDState>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    try {
      const engine = new GameEngine(mount, (nextState) => {
        setHud(nextState);
      });
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Impossible d’initialiser le moteur WebGL 3D.'
      );
    }
  }, []);

  if (webglError) {
    return (
      <div className="w-screen h-screen bg-[#060911] flex items-center justify-center p-6">
        <div className="max-w-md bg-[#0B101C] border border-rose-500/40 rounded-xl p-6 text-center">
          <h1 className="font-display text-2xl font-bold text-white mb-2">KINSHASA 2077</h1>
          <p className="text-sm text-rose-300 mb-3">WebGL indisponible dans cet environnement.</p>
          <p className="text-xs text-slate-400">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#060911]">
      {/* Dedicated empty Three.js WebGL mount container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* In-Game HUD */}
      {hud.screen === 'playing' && !hud.showObjectivesModal && (
        <GameHUD
          hud={hud}
          onRequestLock={() => engineRef.current?.requestPointerLock()}
          onToggleObjectives={() => engineRef.current?.toggleObjectivesModal()}
          onPause={() => engineRef.current?.pauseGame()}
          onVirtualAction={(a) => engineRef.current?.triggerVirtualAction(a)}
          onTouchMove={(x, y) => engineRef.current?.setTouchJoystick(x, y)}
        />
      )}

      {/* Menus & Overlays */}
      <MenuOverlays
        hud={hud}
        onNewGame={() => engineRef.current?.startNewGame()}
        onContinue={() => engineRef.current?.continueGame()}
        onResume={() => engineRef.current?.resumeGame()}
        onRestartMission={() => engineRef.current?.restartCurrentMission()}
        onNextMission={() => engineRef.current?.proceedToNextMission()}
        onMainMenu={() => engineRef.current?.returnToMainMenu()}
        onCloseObjectives={() => engineRef.current?.toggleObjectivesModal()}
        onPurchaseUpgrade={(key) => engineRef.current?.purchaseUpgrade(key)}
        onUpdateSettings={(s) => engineRef.current?.updateSettings(s)}
      />
    </div>
  );
}
