import * as THREE from 'three';
import { AudioEngine } from './audio';
import { EnemyManager, EnemyUnit } from './enemies';
import { PlayerController } from './player';
import { PlayerUpgrades } from './types';

interface PlayerBolt {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  damage: number;
  life: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  maxRadius: number;
  life: number;
  maxLife: number;
}

export class CombatSystem {
  private scene: THREE.Scene;
  private bolts: PlayerBolt[] = [];
  private particles: BurstParticle[] = [];
  private shockwaves: ShockwaveRing[] = [];

  public empCooldown = 0;
  public empMaxCooldown = 10;
  private pulseCooldown = 0;

  private boltGeo = new THREE.SphereGeometry(0.16, 8, 8);
  private boltMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  private particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public getEmpMaxCooldown(upgrades: PlayerUpgrades): number {
    return Math.max(4, 10 - upgrades.empLevel * 1.5);
  }

  public firePulse(
    player: PlayerController,
    aimOrigin: THREE.Vector3,
    aimDir: THREE.Vector3,
    upgrades: PlayerUpgrades,
    audio: AudioEngine
  ): void {
    if (this.pulseCooldown > 0 || player.inVehicle) return;
    if (player.energy < 6) return;

    player.energy -= 6;
    this.pulseCooldown = 0.26;
    player.triggerCombatPose();
    audio.playPulseShot();

    const start = new THREE.Vector3(player.position.x, player.position.y + 1.35, player.position.z);
    // Compute forward target point 32m along camera aim ray
    const aimPoint = aimOrigin.clone().addScaledVector(aimDir, 32);
    const dir = aimPoint.sub(start).normalize();

    const mesh = new THREE.Mesh(this.boltGeo, this.boltMat);
    mesh.position.copy(start);
    this.scene.add(mesh);

    this.bolts.push({
      mesh,
      position: start,
      velocity: dir.multiplyScalar(38),
      damage: 24 + upgrades.pulseLevel * 10,
      life: 1.4,
    });
  }

  public triggerEMP(
    player: PlayerController,
    enemyManager: EnemyManager,
    upgrades: PlayerUpgrades,
    audio: AudioEngine,
    onEnemyKilled: (enemy: EnemyUnit) => void
  ): boolean {
    if (this.empCooldown > 0) return false;
    if (player.energy < 25) return false;

    player.energy -= 25;
    this.empMaxCooldown = this.getEmpMaxCooldown(upgrades);
    this.empCooldown = this.empMaxCooldown;
    player.triggerCombatPose();
    audio.playEMP();

    const radius = 14 + upgrades.empLevel * 3.5;
    const stunDuration = 5.5 + upgrades.empLevel * 1.0;
    const damage = 28 + upgrades.empLevel * 12;

    // Visual EMP Shockwave Sphere
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.55,
      wireframe: true,
    });
    const waveMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), waveMat);
    waveMesh.position.set(player.position.x, player.position.y + 1.0, player.position.z);
    this.scene.add(waveMesh);
    this.shockwaves.push({
      mesh: waveMesh,
      maxRadius: radius,
      life: 0.55,
      maxLife: 0.55,
    });

    this.spawnBurst(player.position, 0x22d3ee, 16);

    const prevAlive = new Set(
      enemyManager.enemies.filter((e) => e.active && e.state !== 'destroyed').map((e) => e.id)
    );
    enemyManager.applyEMPStun(player.position, radius, stunDuration, damage);

    for (const e of enemyManager.enemies) {
      if (prevAlive.has(e.id) && e.state === 'destroyed') {
        this.spawnBurst(e.position, 0xf59e0b, 18);
        audio.playExplosion();
        onEnemyKilled(e);
      }
    }

    return true;
  }

  public spawnBurst(pos: THREE.Vector3, colorHex: number, count = 12): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(pos.x, pos.y + 1.1, pos.z);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          2 + Math.random() * 6,
          (Math.random() - 0.5) * 10
        ),
        life: 0.5 + Math.random() * 0.35,
        maxLife: 0.85,
      });
    }
  }

  public update(
    dt: number,
    enemyManager: EnemyManager,
    audio: AudioEngine,
    onEnemyKilled: (enemy: EnemyUnit) => void
  ): void {
    if (this.empCooldown > 0) this.empCooldown = Math.max(0, this.empCooldown - dt);
    if (this.pulseCooldown > 0) this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);

    // Bolts vs enemies
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      b.position.addScaledVector(b.velocity, dt);
      b.mesh.position.copy(b.position);

      let hit = false;
      for (const e of enemyManager.enemies) {
        if (!e.active || e.state === 'destroyed') continue;
        const centerY = e.type === 'drone' ? 2.6 : e.type === 'boss' ? 2.4 : 1.3;
        const hitRadius = e.type === 'boss' ? 2.6 : e.type === 'heavy_bot' ? 1.5 : 1.15;
        const dx = b.position.x - e.position.x;
        const dy = b.position.y - (e.position.y + centerY);
        const dz = b.position.z - e.position.z;
        if (dx * dx + dy * dy + dz * dz < hitRadius * hitRadius) {
          hit = true;
          const actualDmg = e.shieldActive ? Math.round(b.damage * 0.35) : b.damage;
          e.hp = Math.max(0, e.hp - actualDmg);
          e.state = 'chase';
          this.spawnBurst(b.position, e.shieldActive ? 0x8b5cf6 : 0x06b6d4, 6);
          audio.playEnemyHit();

          if (e.hp <= 0) {
            e.state = 'destroyed';
            e.group.visible = false;
            this.spawnBurst(e.position, 0xf59e0b, 18);
            audio.playExplosion();
            onEnemyKilled(e);
          }
          break;
        }
      }

      if (hit || b.life <= 0) {
        this.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
      }
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      const progress = 1 - Math.max(0, s.life) / s.maxLife;
      const scale = 1 + progress * s.maxRadius;
      s.mesh.scale.set(scale, scale, scale);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.55;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.velocity.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      const s = Math.max(0.05, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }
}
