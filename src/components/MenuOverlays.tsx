import React, { useState } from 'react';
import { GameSettings, GraphicsQuality, HUDState, PlayerUpgrades } from '../game/types';
import { Play, RotateCcw, Settings, Keyboard, Power, ArrowRight, CheckCircle2, Circle, ShieldAlert } from 'lucide-react';

interface MenuOverlaysProps {
  hud: HUDState;
  onNewGame: () => void;
  onContinue: () => void;
  onResume: () => void;
  onRestartMission: () => void;
  onNextMission: () => void;
  onMainMenu: () => void;
  onCloseObjectives: () => void;
  onPurchaseUpgrade: (key: keyof PlayerUpgrades) => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
}

type ModalTab = 'none' | 'settings' | 'controls' | 'quit_info';

const ALL_MISSIONS_META = [
  { id: 1, title: 'Le Fichier Interdit', zone: 'Centre Technologique' },
  { id: 2, title: 'Échapper aux Drones', zone: 'Boulevard Lumumba → Matonge' },
  { id: 3, title: 'Le Quartier Oublié', zone: 'Quartier Populaire' },
  { id: 4, title: 'Infiltration', zone: 'Complexe NEXUS' },
  { id: 5, title: 'L’Éveil de NEXUS', zone: 'Tour Centrale NEXUS' },
];

export const MenuOverlays: React.FC<MenuOverlaysProps> = ({
  hud,
  onNewGame,
  onContinue,
  onResume,
  onRestartMission,
  onNextMission,
  onMainMenu,
  onCloseObjectives,
  onPurchaseUpgrade,
  onUpdateSettings,
}) => {
  const [subModal, setSubModal] = useState<ModalTab>('none');

  // --- SETTINGS MODAL ---
  const renderSettingsModal = () => (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg bg-[#0B101C] border border-cyan-500/40 rounded-xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-800">
          <h2 className="font-display text-xl font-bold text-white">Paramètres du jeu</h2>
          <button
            onClick={() => setSubModal('none')}
            className="px-3 py-1 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 rounded cursor-pointer"
          >
            Fermer
          </button>
        </div>

        <div className="space-y-4 text-sm">
          {/* Graphismes */}
          <div>
            <label className="block text-slate-300 mb-1.5 font-medium">Qualité graphique</label>
            <div className="grid grid-cols-3 gap-2">
              {(['faible', 'moyen', 'eleve'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => onUpdateSettings({ quality: q })}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold capitalize cursor-pointer transition-colors ${
                    hud.settings.quality === q
                      ? 'bg-cyan-600 border-cyan-400 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {q === 'eleve' ? 'Élevé' : q === 'moyen' ? 'Moyen' : 'Faible'}
                </button>
              ))}
            </div>
          </div>

          {/* FPS Cap */}
          <div>
            <label className="block text-slate-300 mb-1.5 font-medium">Limite d’images par seconde (FPS)</label>
            <div className="grid grid-cols-3 gap-2">
              {([30, 60, 0] as const).map((fps) => (
                <button
                  key={fps}
                  onClick={() => onUpdateSettings({ fpsLimit: fps })}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    hud.settings.fpsLimit === fps
                      ? 'bg-blue-600 border-blue-400 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {fps === 0 ? 'Illimité' : `${fps} FPS`}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Volume */}
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span className="font-medium">Volume audio</span>
              <span className="font-mono-tabular text-cyan-300">
                {Math.round(hud.settings.masterVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={hud.settings.masterVolume}
              onChange={(e) => onUpdateSettings({ masterVolume: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {/* Mouse sensitivity */}
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span className="font-medium">Sensibilité souris</span>
              <span className="font-mono-tabular text-cyan-300">
                {hud.settings.mouseSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.0}
              step={0.1}
              value={hud.settings.mouseSensitivity}
              onChange={(e) => onUpdateSettings({ mouseSensitivity: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {/* Touch Controls Toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <span className="text-slate-300 font-medium">Afficher les commandes tactiles à l’écran</span>
            <button
              onClick={() => onUpdateSettings({ showTouchControls: !hud.settings.showTouchControls })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                hud.settings.showTouchControls
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {hud.settings.showTouchControls ? 'Activé' : 'Désactivé'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // --- CONTROLS MODAL ---
  const renderControlsModal = () => {
    const bindings = [
      ['W / A / S / D', 'Avancer, gauche, reculer, droite (ou diriger le véhicule)'],
      ['SHIFT', 'Courir / Accélération turbo sur véhicule'],
      ['ESPACE', 'Sauter'],
      ['SOURIS', 'Contrôler la caméra à la troisième personne'],
      ['CLIC GAUCHE / J', 'Tir d’Impulsion Cyber'],
      ['F', 'Impulsion Électromagnétique (EMP — désactive les robots proches)'],
      ['E', 'Interagir (terminaux, PNJ, archives) / Monter ou descendre d’un véhicule'],
      ['TAB', 'Afficher les objectifs, missions et améliorations'],
      ['ESC', 'Mettre le jeu en pause'],
    ];

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-xl bg-[#0B101C] border border-cyan-500/40 rounded-xl p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
            <h2 className="font-display text-xl font-bold text-white">Commandes du jeu</h2>
            <button
              onClick={() => setSubModal('none')}
              className="px-3 py-1 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 rounded cursor-pointer"
            >
              Fermer
            </button>
          </div>
          <div className="divide-y divide-slate-800/80 text-sm">
            {bindings.map(([key, desc]) => (
              <div key={key} className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-mono-tabular text-xs font-semibold text-cyan-300 bg-slate-900 border border-slate-700 px-2.5 py-1 rounded shrink-0">
                  {key}
                </span>
                <span className="text-slate-300 text-right">{desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  if (subModal === 'settings') return renderSettingsModal();
  if (subModal === 'controls') return renderControlsModal();

  // --- MAIN MENU ---
  if (hud.screen === 'menu') {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-start bg-gradient-to-r from-[#050811]/92 via-[#070B14]/55 to-transparent p-6 sm:p-14">
        <div className="max-w-lg w-full">
          <p className="text-xs font-medium tracking-widest text-amber-400 mb-2">
            AFRIQUE CENTRALE · RÉPUBLIQUE DÉMOCRATIQUE DU CONGO · 2077
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white leading-none mb-3">
            KINSHASA <span className="text-cyan-400">2077</span>
          </h1>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-violet-300 mb-5">
            L’Éveil de l’IA
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed mb-8">
            Incarnez Lopamba, jeune développeur congolais traqué par l’intelligence artificielle NEXUS.
            Explorez trois quartiers de Kinshasa, pilotez des véhicules futuristes et révélez la vérité.
          </p>

          <div className="flex flex-col gap-3 max-w-xs">
            {hud.hasSave && (
              <button
                onClick={onContinue}
                className="flex items-center justify-center gap-2.5 py-3 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" /> Continuer la partie
              </button>
            )}

            <button
              onClick={onNewGame}
              className={`flex items-center justify-center gap-2.5 py-3 px-5 rounded-lg font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap ${
                hud.hasSave
                  ? 'bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-white'
                  : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
              }`}
            >
              <Play className="w-4 h-4" /> Nouvelle partie
            </button>

            <button
              onClick={() => setSubModal('settings')}
              className="flex items-center justify-center gap-2.5 py-2.5 px-5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-4 h-4" /> Paramètres
            </button>

            <button
              onClick={() => setSubModal('controls')}
              className="flex items-center justify-center gap-2.5 py-2.5 px-5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Keyboard className="w-4 h-4" /> Commandes
            </button>

            <button
              onClick={() => setSubModal('quit_info')}
              className="flex items-center justify-center gap-2.5 py-2.5 px-5 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-slate-800 text-slate-400 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Power className="w-4 h-4" /> Quitter
            </button>
          </div>

          {subModal === 'quit_info' && (
            <div className="mt-4 p-3 rounded-lg bg-[#0B101C] border border-slate-700 text-xs text-slate-300">
              Votre progression est sauvegardée localement dans ce navigateur. Vous pouvez fermer cet onglet en toute sécurité.
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- PAUSE MENU ---
  if (hud.screen === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-sm bg-[#0B101C] border border-cyan-500/40 rounded-xl p-6 shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-white text-center mb-1">Jeu en pause</h2>
          <p className="text-xs text-slate-400 text-center mb-6">{hud.mission.title}</p>

          <div className="flex flex-col gap-2.5">
            <button
              onClick={onResume}
              className="py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Reprendre
            </button>
            <button
              onClick={() => setSubModal('settings')}
              className="py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm cursor-pointer"
            >
              Paramètres
            </button>
            <button
              onClick={() => setSubModal('controls')}
              className="py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm cursor-pointer"
            >
              Commandes
            </button>
            <button
              onClick={onRestartMission}
              className="py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-medium text-sm cursor-pointer"
            >
              Recommencer la mission
            </button>
            <button
              onClick={onMainMenu}
              className="py-2.5 px-4 rounded-lg bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-400 font-medium text-sm cursor-pointer"
            >
              Retour au menu principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- OBJECTIVES & UPGRADES MODAL (TAB) ---
  if (hud.screen === 'playing' && hud.showObjectivesModal) {
    const upgradeItems: { key: keyof PlayerUpgrades; label: string; effect: string }[] = [
      { key: 'hullLevel', label: 'Armure Tactique', effect: '+25 Santé max par niveau' },
      { key: 'batteryLevel', label: 'Cellule Énergétique', effect: '+20 Énergie & régénération' },
      { key: 'empLevel', label: 'Module EMP', effect: '+3.5m portée & recharge réduite' },
      { key: 'pulseLevel', label: 'Gantelet à Impulsion', effect: '+10 dégâts de tir' },
    ];

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-3xl bg-[#0B101C] border border-cyan-500/40 rounded-xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between pb-3 mb-5 border-b border-slate-800">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Journal de Mission & Améliorations</h2>
              <p className="text-xs text-slate-400">
                Niveau {hud.level} · Points de compétence disponibles :{' '}
                <span className="text-amber-400 font-semibold">{hud.skillPoints}</span>
              </p>
            </div>
            <button
              onClick={onCloseObjectives}
              className="px-3.5 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold cursor-pointer"
            >
              Reprendre (TAB)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Active & All Missions */}
            <div>
              <h3 className="text-sm font-semibold text-cyan-300 mb-3">Missions principales</h3>
              <div className="space-y-2.5">
                {ALL_MISSIONS_META.map((m, idx) => {
                  const done = hud.completedMissions.includes(idx);
                  const active = hud.mission.id === m.id;
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-lg border ${
                        active
                          ? 'bg-slate-900 border-cyan-500/60'
                          : 'bg-slate-950/60 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold mb-1">
                        <span className={done ? 'text-emerald-400' : active ? 'text-white' : 'text-slate-400'}>
                          {m.id}. {m.title}
                        </span>
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-600" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">{m.zone}</div>
                      {active && (
                        <ul className="mt-2 space-y-1 text-xs text-slate-200 border-t border-slate-800 pt-2">
                          {hud.mission.subObjectives.map((sub, sIdx) => (
                            <li key={sIdx} className="flex items-center gap-2">
                              <span className={sub.done ? 'text-emerald-400 line-through' : 'text-cyan-300'}>
                                {sub.done ? '✓' : '•'} {sub.text}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Upgrades & Shards */}
            <div>
              <h3 className="text-sm font-semibold text-violet-300 mb-3">
                Améliorations de Lopamba ({hud.skillPoints} pt)
              </h3>
              <div className="space-y-2.5 mb-5">
                {upgradeItems.map((u) => {
                  const lvl = hud.upgrades[u.key];
                  const canBuy = hud.skillPoints > 0 && lvl < 5;
                  return (
                    <div
                      key={u.key}
                      className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">
                          {u.label} <span className="text-cyan-400 font-mono-tabular">Niv. {lvl}/5</span>
                        </div>
                        <div className="text-[11px] text-slate-400">{u.effect}</div>
                      </div>
                      <button
                        disabled={!canBuy}
                        onClick={() => onPurchaseUpgrade(u.key)}
                        className={`px-3 py-1.5 rounded text-xs font-semibold shrink-0 ${
                          canBuy
                            ? 'bg-violet-600 hover:bg-violet-500 text-white cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {lvl >= 5 ? 'Max' : 'Améliorer'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="p-3 rounded-lg bg-slate-950/70 border border-amber-500/30">
                <div className="flex items-center justify-between text-xs font-semibold text-amber-300 mb-1">
                  <span>Archives Secrètes collectées</span>
                  <span className="font-mono-tabular">
                    {hud.collectedShards.length} / {hud.totalShards}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Explorez les toits, ruelles et installations de Kinshasa pour découvrir les fragments de données dorés sur l’origine de NEXUS.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- GAME OVER SCREEN ---
  if (hud.screen === 'game_over') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
        <div className="w-full max-w-md bg-[#120912] border border-rose-500/50 rounded-xl p-6 text-center shadow-2xl">
          <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto mb-3" />
          <h2 className="font-display text-2xl font-bold text-white mb-2">Connexion interrompue</h2>
          <p className="text-sm text-slate-300 mb-6">
            Les unités de sécurité de NEXUS vous ont neutralisé. Reprenez le combat depuis le début de la mission.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={onRestartMission}
              className="flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Recommencer la mission
            </button>
            <button
              onClick={onMainMenu}
              className="py-2.5 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-medium text-sm cursor-pointer"
            >
              Menu principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- MISSION END / FINAL VICTORY SCREEN ---
  if ((hud.screen === 'mission_end' || hud.screen === 'victory') && hud.missionSummary) {
    const isFinal = hud.screen === 'victory';
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
        <div className="w-full max-w-lg bg-[#0B101C] border border-cyan-500/50 rounded-xl p-7 shadow-2xl">
          <p className="text-xs font-semibold tracking-wider text-amber-400 mb-1">
            {isFinal ? 'CAMPAGNE TERMINÉE · KINSHASA LIBÉRÉE' : 'MISSION ACCOMPLIE'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-4">
            {hud.missionSummary.title}
          </h2>

          <p className="text-sm text-slate-200 leading-relaxed mb-5 bg-slate-950/70 border border-slate-800 rounded-lg p-4">
            {hud.missionSummary.narrativeReveal}
          </p>

          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[11px] text-slate-400">Expérience gagnée</div>
              <div className="font-display text-lg font-bold text-cyan-300 font-mono-tabular">
                +{hud.missionSummary.xpEarned} XP
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[11px] text-slate-400">Points de compétence</div>
              <div className="font-display text-lg font-bold text-amber-400 font-mono-tabular">
                +{hud.missionSummary.skillPointsEarned}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            {!isFinal ? (
              <button
                onClick={onNextMission}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                Continuer <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={onNewGame}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                Nouvelle partie
              </button>
            )}
            <button
              onClick={onRestartMission}
              className="flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Recommencer
            </button>
            <button
              onClick={onMainMenu}
              className="py-3 px-4 rounded-lg bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-400 font-medium text-sm cursor-pointer"
            >
              Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
