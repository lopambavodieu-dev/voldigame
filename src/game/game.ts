import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioEngine } from './audio';
import { ThirdPersonCamera } from './camera';
import { CombatSystem } from './combat';
import { ControlsManager } from './controls';
import { EnemyManager } from './enemies';
import { MissionManager } from './missions';
import { PlayerController } from './player';
import {
  clearSaveData,
  createInitialSave,
  hasSavedGame,
  loadSaveData,
  loadSettings,
  saveSettings,
  writeSaveData,
} from './storage';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  DialogueMessage,
  GameScreen,
  GameSettings,
  HUDState,
  MissionResultSummary,
  PlayerUpgrades,
  RadarBlip,
  SaveData,
} from './types';
import { VehicleManager } from './vehicles';
import { buildKinshasaWorld, WorldObjects } from './world';

const _aimOrigin = new THREE.Vector3();
const _aimDir = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onHUDUpdate: (state: HUDState) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private cameraCtrl: ThirdPersonCamera;
  private sunLight: THREE.DirectionalLight;
  private textures: ProceduralTextureSet;
  private world: WorldObjects;
  private audio: AudioEngine;
  private controls: ControlsManager;
  private player: PlayerController;
  private vehicles: VehicleManager;
  private enemies: EnemyManager;
  private combat: CombatSystem;
  private missions: MissionManager;

  private saveData: SaveData;
  private screen: GameScreen = 'menu';
  private showObjectivesModal = false;
  private activeDialogue: DialogueMessage | null = null;
  private dialogueTimer = 0;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private missionSummary: MissionResultSummary | null = null;

  private lastFrameMs = performance.now();
  private elapsedSeconds = 0;
  private frameId = 0;
  private disposed = false;
  private lastHudPush = 0;
  private lastRenderTime = 0;
  private autoSaveTimer = 0;

  constructor(container: HTMLElement, onHUDUpdate: (state: HUDState) => void) {
    this.container = container;
    this.onHUDUpdate = onHUDUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();

    const saved = loadSaveData();
    this.saveData = saved ?? createInitialSave(loadSettings());

    // Renderer setup following Three.js skill standards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.saveData.settings.quality !== 'faible',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.applyQualitySettings(this.saveData.settings);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene + Fog + RoomEnvironment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070c18);
    this.scene.fog = new THREE.FogExp2(0x070c18, 0.0068);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 3-Point Warm/Cool Lighting Rig
    const hemi = new THREE.HemisphereLight(0x38bdf8, 0x1e1b2e, 0.72);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffedd5, 1.45);
    this.sunLight.position.set(60, 95, 50);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 260;
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x8b5cf6, 0.55);
    rimLight.position.set(-70, 45, -80);
    this.scene.add(rimLight);

    // Camera & Subsystems
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.cameraCtrl = new ThirdPersonCamera(aspect);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.world = buildKinshasaWorld(this.scene, this.textures, this.saveData.collectedShards);

    this.audio = new AudioEngine();
    this.audio.setVolume(this.saveData.settings.masterVolume);

    this.controls = new ControlsManager(this.renderer.domElement);
    this.controls.setSensitivity(this.saveData.settings.mouseSensitivity);
    this.controls.setEnabled(false);

    this.player = new PlayerController(
      this.scene,
      this.saveData.playerPos,
      this.textures.contactShadow,
      this.saveData.upgrades
    );

    this.vehicles = new VehicleManager(this.scene, this.textures.contactShadow);
    this.enemies = new EnemyManager(this.scene, this.textures.contactShadow);
    this.combat = new CombatSystem(this.scene);

    this.missions = new MissionManager(this.world, this.enemies, {
      onDialogue: (msg) => {
        this.activeDialogue = msg;
        this.dialogueTimer = msg.duration;
      },
      onToast: (msg) => {
        this.toastMessage = msg;
        this.toastTimer = 3.2;
      },
      onRewardXP: (xp, skillPoints) => {
        this.grantRewards(xp, skillPoints);
      },
      onMissionComplete: (summary) => {
        this.audio.playMissionComplete();
        this.missionSummary = summary;
        this.saveData.completedMissions = [...this.missions.completedMissions];
        if (!summary.isFinalMission) {
          this.saveData.currentMissionIndex = Math.min(4, this.missions.currentMissionIndex + 1);
          this.saveData.playerPos = this.missions.getSpawnPositionForMission(this.saveData.currentMissionIndex);
        }
        this.persistSave();
        this.screen = summary.isFinalMission ? 'victory' : 'mission_end';
        this.controls.setEnabled(false);
        this.controls.exitPointerLock();
        this.pushHUD(true);
      },
    });

    this.missions.loadState(this.saveData.currentMissionIndex, this.saveData.completedMissions);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }

    // Position and render initial menu skyline immediately
    this.cameraCtrl.camera.position.set(78, 34, 24);
    this.cameraCtrl.camera.lookAt(0, 12, 10);
    this.renderer.render(this.scene, this.cameraCtrl.camera);

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.pushHUD(true);
    this.scheduleNextTick();
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.cameraCtrl.setAspect(w / h);
    this.renderer.setSize(w, h);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private handleContextRestored = (): void => {
    this.scheduleNextTick();
  };

  public startNewGame(): void {
    this.audio.init();
    this.audio.setPaused(false);
    clearSaveData();
    this.saveData = createInitialSave(this.saveData.settings);

    // Reset lore shards
    this.world.loreShards.forEach((s) => {
      s.collected = false;
      if (s.mesh) s.mesh.visible = true;
    });

    // Reset vehicles
    if (this.vehicles.activeVehicle) {
      this.vehicles.mountOrDismount(this.player);
    }

    this.player.applyUpgrades(this.saveData.upgrades, true);
    const spawn = this.missions.getSpawnPositionForMission(0);
    this.player.position.set(spawn.x, spawn.y, spawn.z);
    this.cameraCtrl.resetToTarget(this.player.position, 0);
    this.missions.loadState(0, []);
    this.persistSave();

    this.screen = 'playing';
    this.showObjectivesModal = false;
    this.missionSummary = null;
    this.controls.setEnabled(true);
    this.pushHUD(true);
  }

  public continueGame(): void {
    const loaded = loadSaveData();
    if (!loaded) {
      this.startNewGame();
      return;
    }
    this.audio.init();
    this.audio.setPaused(false);
    this.saveData = loaded;

    this.world.loreShards.forEach((s) => {
      s.collected = this.saveData.collectedShards.includes(s.id);
      if (s.mesh) s.mesh.visible = !s.collected;
    });

    this.player.applyUpgrades(this.saveData.upgrades, true);
    this.player.position.set(this.saveData.playerPos.x, 0, this.saveData.playerPos.z);
    this.cameraCtrl.resetToTarget(this.player.position, 0);
    this.missions.loadState(this.saveData.currentMissionIndex, this.saveData.completedMissions);

    this.screen = 'playing';
    this.showObjectivesModal = false;
    this.missionSummary = null;
    this.controls.setEnabled(true);
    this.pushHUD(true);
  }

  public resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.audio.setPaused(false);
    this.screen = 'playing';
    this.controls.setEnabled(true);
    this.pushHUD(true);
  }

  public pauseGame(): void {
    if (this.screen !== 'playing') return;
    this.audio.setPaused(true);
    this.screen = 'paused';
    this.controls.setEnabled(false);
    this.controls.exitPointerLock();
    this.persistSave();
    this.pushHUD(true);
  }

  public restartCurrentMission(): void {
    this.audio.init();
    this.audio.setPaused(false);
    if (this.vehicles.activeVehicle) {
      this.vehicles.mountOrDismount(this.player);
    }
    const idx = this.missions.currentMissionIndex;
    const spawn = this.missions.getSpawnPositionForMission(idx);
    this.player.position.set(spawn.x, spawn.y, spawn.z);
    this.cameraCtrl.resetToTarget(this.player.position, 0);
    this.player.applyUpgrades(this.saveData.upgrades, true);
    this.missions.resetMissionStepState();
    this.screen = 'playing';
    this.missionSummary = null;
    this.showObjectivesModal = false;
    this.controls.setEnabled(true);
    this.pushHUD(true);
  }

  public proceedToNextMission(): void {
    const nextIdx = Math.min(4, this.missions.currentMissionIndex + 1);
    this.saveData.currentMissionIndex = nextIdx;
    this.missions.loadState(nextIdx, this.missions.completedMissions);
    this.player.applyUpgrades(this.saveData.upgrades, true);
    this.persistSave();
    this.screen = 'playing';
    this.missionSummary = null;
    this.controls.setEnabled(true);
    this.pushHUD(true);
  }

  public returnToMainMenu(): void {
    this.persistSave();
    this.audio.setPaused(true);
    this.screen = 'menu';
    this.showObjectivesModal = false;
    this.controls.setEnabled(false);
    this.controls.exitPointerLock();
    this.pushHUD(true);
  }

  public toggleObjectivesModal(): void {
    if (this.screen !== 'playing') return;
    this.showObjectivesModal = !this.showObjectivesModal;
    this.controls.setEnabled(!this.showObjectivesModal);
    if (this.showObjectivesModal) {
      this.controls.exitPointerLock();
    }
    this.pushHUD(true);
  }

  public purchaseUpgrade(key: keyof PlayerUpgrades): void {
    if (this.saveData.skillPoints <= 0) return;
    if (this.saveData.upgrades[key] >= 5) return;
    this.saveData.skillPoints -= 1;
    this.saveData.upgrades[key] += 1;
    this.player.applyUpgrades(this.saveData.upgrades, false);
    this.player.heal(25);
    this.audio.playInteract();
    this.persistSave();
    this.pushHUD(true);
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.saveData.settings = {
      ...this.saveData.settings,
      ...partial,
    };
    this.applyQualitySettings(this.saveData.settings);
    this.audio.setVolume(this.saveData.settings.masterVolume);
    this.controls.setSensitivity(this.saveData.settings.mouseSensitivity);
    saveSettings(this.saveData.settings);
    this.persistSave();
    this.pushHUD(true);
  }

  public requestPointerLock(): void {
    if (this.screen === 'playing' && !this.showObjectivesModal) {
      this.audio.init();
      this.controls.requestPointerLock();
    }
  }

  public triggerVirtualAction(action: 'jump' | 'interact' | 'emp' | 'attack'): void {
    this.audio.init();
    this.controls.triggerVirtualAction(action);
  }

  public setTouchJoystick(x: number, y: number): void {
    this.controls.touchMoveX = x;
    this.controls.touchMoveY = y;
  }

  private applyQualitySettings(settings: GameSettings): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }

    if (settings.quality === 'faible') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (settings.quality === 'moyen') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
  }

  private grantRewards(xp: number, skillPoints: number): void {
    this.saveData.xp += xp;
    this.saveData.skillPoints += skillPoints;
    while (this.saveData.xp >= this.getNextLevelXp(this.saveData.level)) {
      this.saveData.xp -= this.getNextLevelXp(this.saveData.level);
      this.saveData.level += 1;
      this.saveData.skillPoints += 1;
      this.toastMessage = `Niveau ${this.saveData.level} atteint ! +1 Point de compétence`;
      this.toastTimer = 3.5;
    }
    this.saveData.collectedShards = this.world.loreShards.filter((s) => s.collected).map((s) => s.id);
    this.persistSave();
  }

  private getNextLevelXp(level: number): number {
    return 150 + (level - 1) * 100;
  }

  private persistSave(): void {
    this.saveData.playerPos = {
      x: Math.round(this.player.position.x * 10) / 10,
      y: 0,
      z: Math.round(this.player.position.z * 10) / 10,
    };
    this.saveData.currentMissionIndex = this.missions.currentMissionIndex;
    this.saveData.completedMissions = [...this.missions.completedMissions];
    this.saveData.collectedShards = this.world.loreShards.filter((s) => s.collected).map((s) => s.id);
    writeSaveData(this.saveData);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const fpsLimit = this.saveData.settings.fpsLimit;
    if (!this.isSoftwareGl && fpsLimit > 0) {
      const minInterval = 1000 / fpsLimit;
      if (nowMs - this.lastRenderTime < minInterval - 2) {
        this.frameId = requestAnimationFrame(this.tick);
        return;
      }
    }
    this.lastRenderTime = nowMs;

    const dtRaw = Math.max(0.001, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;
    const dt = Math.min(0.12, dtRaw);
    this.elapsedSeconds += dt;
    const elapsed = this.elapsedSeconds;

    // World animations (beacons, holograms, shards, nexus crystal)
    for (const animFn of this.world.animatedObjects) {
      animFn(elapsed, dt);
    }

    const input = this.controls.sample();

    if (input.pausePressed) {
      if (this.screen === 'playing') {
        if (this.showObjectivesModal) {
          this.toggleObjectivesModal();
        } else {
          this.pauseGame();
        }
      } else if (this.screen === 'paused') {
        this.resumeGame();
      }
    }

    if (input.objectivesTogglePressed && this.screen === 'playing') {
      this.toggleObjectivesModal();
    }

    if (this.screen === 'menu') {
      // Gentle scenic camera orbit over Kinshasa 2077
      const camAngle = elapsed * 0.14;
      this.cameraCtrl.camera.position.set(
        Math.cos(camAngle) * 78,
        34,
        24 + Math.sin(camAngle) * 78
      );
      this.cameraCtrl.camera.lookAt(0, 12, 10);
    } else if (this.screen === 'playing' && !this.showObjectivesModal) {
      this.cameraCtrl.addLookDelta(input.lookDeltaX, input.lookDeltaY);

      if (this.dialogueTimer > 0) {
        this.dialogueTimer -= dt;
        if (this.dialogueTimer <= 0) this.activeDialogue = null;
      }
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.toastMessage = null;
      }

      // Check interaction key E (mission / shard / NPC first, else vehicle mount/dismount)
      const nearestInteract = this.missions.getNearestInteractionPrompt(this.player.position);
      if (input.interactPressed) {
        if (nearestInteract && !this.player.inVehicle) {
          this.audio.playInteract();
          nearestInteract.action();
        } else {
          const toggled = this.vehicles.mountOrDismount(this.player);
          if (toggled) this.audio.playInteract();
        }
      }

      // Update player or active vehicle
      let speedRatio = 0;
      if (this.player.inVehicle && this.vehicles.activeVehicle) {
        const speed = this.vehicles.update(dt, input, this.player, this.world.colliders);
        speedRatio = speed / this.vehicles.activeVehicle.maxSpeed;
        this.audio.updateVehicleEngine(true, speedRatio);
      } else {
        this.audio.updateVehicleEngine(false, 0);
        this.player.update(
          dt,
          input,
          this.cameraCtrl.yaw,
          this.world.colliders,
          this.vehicles.getParkedColliders(),
          this.audio
        );
      }

      // Follow shadow light around player for crisp shadows everywhere
      this.sunLight.position.set(
        this.player.position.x + 55,
        92,
        this.player.position.z + 45
      );
      this.sunLight.target.position.copy(this.player.position);

      // Combat actions
      if (input.attackPressed) {
        this.cameraCtrl.getAimOriginAndDirection(_aimOrigin, _aimDir);
        this.combat.firePulse(this.player, _aimOrigin, _aimDir, this.saveData.upgrades, this.audio);
      }
      if (input.empPressed) {
        this.combat.triggerEMP(
          this.player,
          this.enemies,
          this.saveData.upgrades,
          this.audio,
          (killed) => {
            this.grantRewards(killed.xpReward, 0);
          }
        );
      }

      this.combat.update(dt, this.enemies, this.audio, (killed) => {
        this.grantRewards(killed.xpReward, 0);
      });

      this.enemies.update(dt, elapsed, this.player.position, this.world.colliders, this.audio, (dmg) => {
        if (this.player.takeDamage(dmg)) {
          this.audio.playPlayerDamage();
          if (this.player.hp <= 0) {
            this.screen = 'game_over';
            this.controls.setEnabled(false);
            this.controls.exitPointerLock();
            this.pushHUD(true);
          }
        }
      });

      this.missions.update(this.player.position, this.audio);

      // Smooth follow camera
      this.cameraCtrl.update(
        dt,
        this.player.position,
        this.player.inVehicle,
        speedRatio,
        this.player.animState === 'run'
      );

      // Periodic auto-save every 8s
      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= 8) {
        this.autoSaveTimer = 0;
        this.persistSave();
      }
    }

    this.renderer.render(this.scene, this.cameraCtrl.camera);

    if (nowMs - this.lastHudPush > 90) {
      this.lastHudPush = nowMs;
      this.pushHUD(false);
    }

    this.scheduleNextTick();
  };

  private pushHUD(force: boolean): void {
    if (!force && this.disposed) return;

    const zone = this.world.getZoneAt(this.player.position.x, this.player.position.z);
    const missionInfo = this.missions.getMissionInfo();

    // Determine interaction prompt
    let interactionPrompt: string | null = null;
    if (this.screen === 'playing' && !this.showObjectivesModal) {
      if (this.player.inVehicle) {
        interactionPrompt = 'E · Descendre du véhicule';
      } else {
        const nearestInteract = this.missions.getNearestInteractionPrompt(this.player.position);
        if (nearestInteract) {
          interactionPrompt = nearestInteract.label;
        } else {
          const nearVeh = this.vehicles.getNearestVehicle(this.player.position, 3.8);
          if (nearVeh) {
            interactionPrompt = `E · Conduire ${nearVeh.name}`;
          }
        }
      }
    }

    // Build radar blips
    const radarBlips: RadarBlip[] = [];
    for (const e of this.enemies.enemies) {
      if (!e.active || e.state === 'destroyed') continue;
      radarBlips.push({
        id: e.id,
        x: e.position.x,
        z: e.position.z,
        kind: e.type === 'boss' ? 'boss' : 'enemy',
      });
    }
    for (const v of this.vehicles.vehicles) {
      if (v.occupied) continue;
      radarBlips.push({
        id: v.id,
        x: v.group.position.x,
        z: v.group.position.z,
        kind: 'vehicle',
      });
    }
    for (const s of this.world.loreShards) {
      if (s.collected) continue;
      radarBlips.push({
        id: s.id,
        x: s.position.x,
        z: s.position.z,
        kind: 'shard',
      });
    }
    if (missionInfo.targetPosition) {
      radarBlips.push({
        id: 'mission_obj',
        x: missionInfo.targetPosition.x,
        z: missionInfo.targetPosition.z,
        kind: 'objective',
      });
    }

    const activeBoss = this.enemies.getActiveBoss();

    this.onHUDUpdate({
      screen: this.screen,
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      energy: Math.ceil(this.player.energy),
      maxEnergy: this.player.maxEnergy,
      empCooldown: this.combat.empCooldown,
      empMaxCooldown: this.combat.empMaxCooldown,
      xp: this.saveData.xp,
      nextLevelXp: this.getNextLevelXp(this.saveData.level),
      level: this.saveData.level,
      skillPoints: this.saveData.skillPoints,
      upgrades: { ...this.saveData.upgrades },
      currentZone: zone.id,
      currentZoneLabel: zone.label,
      mission: missionInfo,
      completedMissions: [...this.missions.completedMissions],
      collectedShards: this.world.loreShards.filter((s) => s.collected).map((s) => s.id),
      totalShards: this.world.loreShards.length,
      inVehicle: this.player.inVehicle,
      vehicleName: this.vehicles.activeVehicle?.name ?? null,
      vehicleSpeedKmh: this.vehicles.activeVehicle
        ? Math.round(Math.abs(this.vehicles.activeVehicle.speed) * 3.8)
        : 0,
      interactionPrompt,
      dialogue: this.activeDialogue,
      showObjectivesModal: this.showObjectivesModal,
      pointerLocked: document.pointerLockElement === this.renderer.domElement,
      radarBlips,
      playerTransform: {
        x: this.player.position.x,
        z: this.player.position.z,
        yaw: this.cameraCtrl.yaw,
      },
      bossInfo: activeBoss
        ? {
            name: activeBoss.name,
            hp: Math.ceil(activeBoss.hp),
            maxHp: activeBoss.maxHp,
            shieldActive: activeBoss.shieldActive,
          }
        : null,
      missionSummary: this.missionSummary,
      toastMessage: this.toastMessage,
      hasSave: hasSavedGame(),
      settings: { ...this.saveData.settings },
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.controls.dispose();
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
