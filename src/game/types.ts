import * as THREE from 'three';

export type GameScreen =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'mission_end'
  | 'game_over'
  | 'victory';

export type GraphicsQuality = 'faible' | 'moyen' | 'eleve';

export type ZoneId = 'centre_tech' | 'quartier_populaire' | 'complexe_nexus';

export interface GameSettings {
  quality: GraphicsQuality;
  fpsLimit: 30 | 60 | 0; // 0 = illimité
  masterVolume: number; // 0..1
  mouseSensitivity: number; // 0.3..2.0
  showTouchControls: boolean;
}

export interface PlayerUpgrades {
  hullLevel: number; // +25 max HP per level
  batteryLevel: number; // +20 max Energy & regen
  empLevel: number; // +4m radius & -2s cooldown
  pulseLevel: number; // +10 pulse damage
}

export interface SaveData {
  version: number;
  currentMissionIndex: number; // 0..4
  completedMissions: number[];
  xp: number;
  level: number;
  skillPoints: number;
  upgrades: PlayerUpgrades;
  collectedShards: string[];
  playerPos: { x: number; y: number; z: number };
  settings: GameSettings;
  timestamp: number;
}

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
  zone?: ZoneId;
  blocksVehicles?: boolean;
}

export interface InteractablePoint {
  id: string;
  label: string;
  position: THREE.Vector3;
  radius: number;
  type: 'terminal' | 'npc' | 'device' | 'beacon' | 'shard' | 'core';
  active: boolean;
  onInteract: () => void;
  mesh?: THREE.Object3D;
}

export interface LoreShard {
  id: string;
  title: string;
  text: string;
  zone: ZoneId;
  position: THREE.Vector3;
  collected: boolean;
  mesh?: THREE.Object3D;
}

export interface DialogueMessage {
  speaker: string;
  role: string;
  text: string;
  duration: number;
}

export type EnemyType = 'drone' | 'security_bot' | 'heavy_bot' | 'boss';

export type EnemyState =
  | 'patrol'
  | 'alert'
  | 'chase'
  | 'attack'
  | 'search'
  | 'return'
  | 'stunned'
  | 'destroyed';

export interface RadarBlip {
  id: string;
  x: number;
  z: number;
  kind: 'enemy' | 'boss' | 'objective' | 'vehicle' | 'shard' | 'npc';
  label?: string;
}

export interface MissionStepInfo {
  id: number;
  title: string;
  subtitle: string;
  zoneName: string;
  objectiveText: string;
  subObjectives: { text: string; done: boolean }[];
  targetPosition: { x: number; z: number } | null;
}

export interface MissionResultSummary {
  missionId: number;
  title: string;
  xpEarned: number;
  skillPointsEarned: number;
  narrativeReveal: string;
  isFinalMission: boolean;
}

export interface HUDState {
  screen: GameScreen;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  empCooldown: number;
  empMaxCooldown: number;
  xp: number;
  nextLevelXp: number;
  level: number;
  skillPoints: number;
  upgrades: PlayerUpgrades;
  currentZone: ZoneId;
  currentZoneLabel: string;
  mission: MissionStepInfo;
  completedMissions: number[];
  collectedShards: string[];
  totalShards: number;
  inVehicle: boolean;
  vehicleName: string | null;
  vehicleSpeedKmh: number;
  interactionPrompt: string | null;
  dialogue: DialogueMessage | null;
  showObjectivesModal: boolean;
  pointerLocked: boolean;
  radarBlips: RadarBlip[];
  playerTransform: { x: number; z: number; yaw: number };
  bossInfo: { name: string; hp: number; maxHp: number; shieldActive: boolean } | null;
  missionSummary: MissionResultSummary | null;
  toastMessage: string | null;
  hasSave: boolean;
  settings: GameSettings;
}
