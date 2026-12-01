import { GameSettings, SaveData } from './types';

const STORAGE_KEY = 'kinshasa_2077_save_v1';
const SETTINGS_KEY = 'kinshasa_2077_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'moyen',
  fpsLimit: 60,
  masterVolume: 0.55,
  mouseSensitivity: 1.0,
  showTouchControls: false,
};

export function createInitialSave(settings: GameSettings = DEFAULT_SETTINGS): SaveData {
  return {
    version: 1,
    currentMissionIndex: 0,
    completedMissions: [],
    xp: 0,
    level: 1,
    skillPoints: 0,
    upgrades: {
      hullLevel: 0,
      batteryLevel: 0,
      empLevel: 0,
      pulseLevel: 0,
    },
    collectedShards: [],
    playerPos: { x: -78, y: 0, z: 72 }, // Courtyard near Lopamba's apartment in Zone 1
    settings: { ...settings },
    timestamp: Date.now(),
  };
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function hasSavedGame(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function loadSaveData(): SaveData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveData;
    if (!parsed || typeof parsed.currentMissionIndex !== 'number') return null;
    return {
      ...createInitialSave(loadSettings()),
      ...parsed,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return null;
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    const payload: SaveData = {
      ...data,
      timestamp: Date.now(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    saveSettings(payload.settings);
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSaveData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
