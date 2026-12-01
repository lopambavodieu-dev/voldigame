import * as THREE from 'three';
import { AudioEngine } from './audio';
import { resolveCircleAABBCollision } from './player';
import { AABBCollider, EnemyState, EnemyType } from './types';

export interface EnemyProjectile {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  damage: number;
  life: number;
}

export interface EnemyUnit {
  id: string;
  type: EnemyType;
  name: string;
  group: THREE.Group;
  position: THREE.Vector3;
  homePos: THREE.Vector3;
  patrolPoints: THREE.Vector3[];
  patrolIdx: number;
  state: EnemyState;
  hp: number;
  maxHp: number;
  shieldActive: boolean;
  speed: number;
  detectRange: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  alertTimer: number;
  stunTimer: number;
  searchTimer: number;
  lastKnownPlayerPos: THREE.Vector3;
  xpReward: number;
  eyeMesh: THREE.Mesh;
  rotors: THREE.Object3D[];
  shieldMesh?: THREE.Mesh;
  active: boolean;
  respawnable: boolean;
  missionTag?: number;
}

const _toPlayer = new THREE.Vector3();
const _moveTarget = new THREE.Vector3();

export class EnemyManager {
  public enemies: EnemyUnit[] = [];
  public projectiles: EnemyProjectile[] = [];
  private scene: THREE.Scene;
  private projGeo = new THREE.SphereGeometry(0.18, 8, 8);
  private projEnemyMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  private projBossMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });

  constructor(scene: THREE.Scene, shadowTex: THREE.Texture) {
    this.scene = scene;
    this.spawnInitialPatrols(shadowTex);
  }

  private spawnInitialPatrols(shadowTex: THREE.Texture): void {
    // Zone 1 Drones & Security Bots
    this.spawnEnemy('drone_z1_a', 'drone', new THREE.Vector3(-48, 0, 22), [
      new THREE.Vector3(-48, 0, 22),
      new THREE.Vector3(-12, 0, 22),
    ], shadowTex);

    this.spawnEnemy('drone_z1_b', 'drone', new THREE.Vector3(-14, 0, -4), [
      new THREE.Vector3(-14, 0, -4),
      new THREE.Vector3(-48, 0, -4),
    ], shadowTex);

    this.spawnEnemy('bot_z1_a', 'security_bot', new THREE.Vector3(-6, 0, 52), [
      new THREE.Vector3(-6, 0, 52),
      new THREE.Vector3(-6, 0, 12),
    ], shadowTex);

    // Zone 2 Pursuit Drones & Alley Bots (Mission 2 & 3)
    this.spawnEnemy('drone_z2_a', 'drone', new THREE.Vector3(24, 0, 48), [
      new THREE.Vector3(24, 0, 48),
      new THREE.Vector3(56, 0, 48),
    ], shadowTex);

    this.spawnEnemy('bot_z2_alley', 'security_bot', new THREE.Vector3(118, 0, 74), [
      new THREE.Vector3(118, 0, 74),
      new THREE.Vector3(124, 0, 92),
    ], shadowTex);

    this.spawnEnemy('bot_z2_north', 'security_bot', new THREE.Vector3(88, 0, 18), [
      new THREE.Vector3(88, 0, 18),
      new THREE.Vector3(62, 0, 18),
    ], shadowTex);

    // Zone 3 Complexe NEXUS Guards (Mission 4)
    this.spawnEnemy('heavy_z3_gate', 'heavy_bot', new THREE.Vector3(0, 0, -54), [
      new THREE.Vector3(-14, 0, -54),
      new THREE.Vector3(14, 0, -54),
    ], shadowTex);

    this.spawnEnemy('heavy_z3_w', 'heavy_bot', new THREE.Vector3(-48, 0, -76), [
      new THREE.Vector3(-48, 0, -76),
      new THREE.Vector3(-62, 0, -86),
    ], shadowTex);

    this.spawnEnemy('heavy_z3_e', 'heavy_bot', new THREE.Vector3(48, 0, -76), [
      new THREE.Vector3(48, 0, -76),
      new THREE.Vector3(62, 0, -86),
    ], shadowTex);

    this.spawnEnemy('drone_z3_a', 'drone', new THREE.Vector3(-24, 0, -88), [
      new THREE.Vector3(-24, 0, -88),
      new THREE.Vector3(24, 0, -88),
    ], shadowTex);

    // Final Boss: SENTINELLE OMÉGA (Mission 5 inside Nexus Core Arena)
    this.spawnEnemy('boss_nexus_omega', 'boss', new THREE.Vector3(0, 0, -118), [
      new THREE.Vector3(-10, 0, -118),
      new THREE.Vector3(10, 0, -118),
    ], shadowTex, false);
  }

  private spawnEnemy(
    id: string,
    type: EnemyType,
    home: THREE.Vector3,
    patrolPoints: THREE.Vector3[],
    shadowTex: THREE.Texture,
    active = true
  ): EnemyUnit {
    const group = new THREE.Group();
    group.position.copy(home);
    group.visible = active;

    const rotors: THREE.Object3D[] = [];
    let eyeMesh: THREE.Mesh;
    let shieldMesh: THREE.Mesh | undefined;

    const darkAlloy = new THREE.MeshStandardMaterial({ color: 0x181c28, roughness: 0.35, metalness: 0.85 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x2b3248, roughness: 0.45, metalness: 0.65 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.0,
    });

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(type === 'boss' ? 4.4 : 1.7, type === 'boss' ? 4.4 : 1.7),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.48 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.04;
    group.add(shadowPlane);

    if (type === 'drone') {
      const hoverBody = new THREE.Group();
      hoverBody.position.y = 2.7;
      hoverBody.name = 'hover_body';

      const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 1), darkAlloy);
      hull.scale.set(1.2, 0.7, 1.4);
      hull.castShadow = true;
      hoverBody.add(hull);

      eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), eyeMat.clone());
      eyeMesh.position.set(0, -0.05, 0.56);
      hoverBody.add(eyeMesh);

      [-0.7, 0.7].forEach((rx) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.12), armorMat);
        arm.position.set(rx * 0.6, 0.15, 0);
        hoverBody.add(arm);

        const rotor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.1), darkAlloy);
        rotor.position.set(rx, 0.24, 0);
        hoverBody.add(rotor);
        rotors.push(rotor);
      });

      group.add(hoverBody);
    } else if (type === 'security_bot') {
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 0.24), darkAlloy);
      legL.position.set(0.2, 0.425, 0);
      const legR = legL.clone();
      legR.position.x = -0.2;
      group.add(legL, legR);

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.78, 0.46), armorMat);
      torso.position.y = 1.25;
      torso.castShadow = true;
      group.add(torso);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.36), darkAlloy);
      head.position.y = 1.82;
      group.add(head);

      eyeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.08), eyeMat.clone());
      eyeMesh.position.set(0, 1.82, 0.19);
      group.add(eyeMesh);

      const rifleArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.65), darkAlloy);
      rifleArm.position.set(-0.46, 1.28, 0.22);
      group.add(rifleArm);
    } else if (type === 'heavy_bot') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.9, 8), darkAlloy);
      base.position.y = 0.45;
      base.castShadow = true;
      group.add(base);

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.15, 1.1), armorMat);
      chassis.position.y = 1.5;
      chassis.castShadow = true;
      group.add(chassis);

      const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.45, 0.8), darkAlloy);
      shoulderL.position.set(0.92, 1.8, 0.15);
      const shoulderR = shoulderL.clone();
      shoulderR.position.x = -0.92;
      group.add(shoulderL, shoulderR);

      eyeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.18, 0.12), eyeMat.clone());
      eyeMesh.position.set(0, 1.75, 0.56);
      group.add(eyeMesh);
    } else {
      // BOSS: Sentinelle Oméga
      const legs = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.45, 1.6, 8), darkAlloy);
      legs.position.y = 0.8;
      legs.castShadow = true;
      group.add(legs);

      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.1, 1.8), armorMat);
      hull.position.y = 2.65;
      hull.castShadow = true;
      group.add(hull);

      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.9, 6), darkAlloy);
      crown.position.y = 4.1;
      group.add(crown);

      [-1.6, 1.6].forEach((sx) => {
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.7, 10), darkAlloy);
        cannon.rotation.x = Math.PI / 2;
        cannon.position.set(sx, 2.8, 0.65);
        group.add(cannon);
      });

      eyeMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xa855f7, emissiveIntensity: 2.5 })
      );
      eyeMesh.position.set(0, 2.9, 0.92);
      group.add(eyeMesh);

      shieldMesh = new THREE.Mesh(
        new THREE.SphereGeometry(2.65, 20, 16),
        new THREE.MeshBasicMaterial({
          color: 0x8b5cf6,
          wireframe: true,
          transparent: true,
          opacity: 0.42,
        })
      );
      shieldMesh.position.y = 2.4;
      group.add(shieldMesh);
    }

    this.scene.add(group);

    const stats = {
      drone: { name: 'Drone de Surveillance', hp: 45, speed: 7.4, detect: 24, attack: 16, cd: 1.5, xp: 40 },
      security_bot: { name: 'Robot de Sécurité', hp: 75, speed: 4.9, detect: 20, attack: 14, cd: 1.4, xp: 60 },
      heavy_bot: { name: 'Robot Lourd NEXUS', hp: 145, speed: 3.4, detect: 22, attack: 17, cd: 1.8, xp: 110 },
      boss: { name: 'SENTINELLE OMÉGA', hp: 420, speed: 4.1, detect: 32, attack: 26, cd: 1.15, xp: 400 },
    }[type];

    const unit: EnemyUnit = {
      id,
      type,
      name: stats.name,
      group,
      position: group.position,
      homePos: home.clone(),
      patrolPoints,
      patrolIdx: 0,
      state: 'patrol',
      hp: stats.hp,
      maxHp: stats.hp,
      shieldActive: type === 'boss',
      speed: stats.speed,
      detectRange: stats.detect,
      attackRange: stats.attack,
      attackCooldown: stats.cd,
      attackTimer: Math.random() * 0.8,
      alertTimer: 0,
      stunTimer: 0,
      searchTimer: 0,
      lastKnownPlayerPos: home.clone(),
      xpReward: stats.xp,
      eyeMesh,
      rotors,
      shieldMesh,
      active,
      respawnable: type !== 'boss',
    };

    this.enemies.push(unit);
    return unit;
  }

  public activateBoss(active: boolean): void {
    const boss = this.enemies.find((e) => e.type === 'boss');
    if (!boss) return;
    boss.active = active;
    boss.group.visible = active;
    if (active && boss.state === 'destroyed') {
      boss.state = 'patrol';
      boss.hp = boss.maxHp;
      boss.shieldActive = true;
      if (boss.shieldMesh) boss.shieldMesh.visible = true;
    }
  }

  public isBossDestroyed(): boolean {
    const boss = this.enemies.find((e) => e.type === 'boss');
    return boss ? boss.state === 'destroyed' : false;
  }

  public getActiveBoss(): EnemyUnit | null {
    const boss = this.enemies.find((e) => e.type === 'boss' && e.active && e.state !== 'destroyed');
    return boss ?? null;
  }

  public applyEMPStun(origin: THREE.Vector3, radius: number, stunDuration: number, baseDamage: number): number {
    let affected = 0;
    for (const e of this.enemies) {
      if (!e.active || e.state === 'destroyed') continue;
      if (e.position.distanceTo(origin) <= radius) {
        affected++;
        if (e.shieldActive) {
          e.shieldActive = false;
          if (e.shieldMesh) e.shieldMesh.visible = false;
        }
        e.state = 'stunned';
        e.stunTimer = e.type === 'boss' ? stunDuration * 0.65 : stunDuration;
        e.hp = Math.max(0, e.hp - baseDamage);
        if (e.hp <= 0) {
          e.state = 'destroyed';
          e.group.visible = false;
        }
      }
    }
    return affected;
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    colliders: AABBCollider[],
    audio: AudioEngine,
    onPlayerHit: (damage: number) => void
  ): void {
    for (const e of this.enemies) {
      if (!e.active || e.state === 'destroyed') continue;

      // Spin drone rotors
      for (const r of e.rotors) {
        r.rotation.y += (e.state === 'stunned' ? 2 : 24) * dt;
      }

      if (e.shieldMesh) {
        e.shieldMesh.visible = e.shieldActive;
        e.shieldMesh.rotation.y = time * 0.7;
      }

      // Stunned state
      if (e.state === 'stunned') {
        e.stunTimer -= dt;
        const eyeMat = e.eyeMesh.material as THREE.MeshStandardMaterial;
        eyeMat.color.setHex(0x06b6d4);
        eyeMat.emissive.setHex(0x06b6d4);
        if (e.type === 'drone') {
          const hb = e.group.getObjectByName('hover_body');
          if (hb) hb.position.y = THREE.MathUtils.damp(hb.position.y, 1.0, 6, dt);
        }
        if (e.stunTimer <= 0) {
          e.state = 'search';
          e.searchTimer = 2.5;
        }
        continue;
      }

      if (e.type === 'drone') {
        const hb = e.group.getObjectByName('hover_body');
        if (hb) hb.position.y = THREE.MathUtils.damp(hb.position.y, 2.7 + Math.sin(time * 3 + e.position.x) * 0.2, 5, dt);
      }

      const distToPlayer = e.position.distanceTo(playerPos);
      const eyeMat = e.eyeMesh.material as THREE.MeshStandardMaterial;

      // Transitions
      if (distToPlayer <= e.detectRange) {
        e.lastKnownPlayerPos.copy(playerPos);
        if (e.state === 'patrol' || e.state === 'return' || e.state === 'search') {
          e.state = 'alert';
          e.alertTimer = 0.4;
          audio.playDroneAlert();
        } else if (e.state === 'alert') {
          e.alertTimer -= dt;
          if (e.alertTimer <= 0) {
            e.state = distToPlayer <= e.attackRange ? 'attack' : 'chase';
          }
        } else {
          e.state = distToPlayer <= e.attackRange ? 'attack' : 'chase';
        }
      } else {
        if (e.state === 'chase' || e.state === 'attack' || e.state === 'alert') {
          e.state = 'search';
          e.searchTimer = 3.5;
        } else if (e.state === 'search') {
          e.searchTimer -= dt;
          if (e.searchTimer <= 0) {
            e.state = 'return';
          }
        }
      }

      // Visual eye color by state
      if (e.state === 'attack' || e.state === 'chase' || e.state === 'alert') {
        eyeMat.color.setHex(0xef4444);
        eyeMat.emissive.setHex(0xef4444);
      } else if (e.state === 'search') {
        eyeMat.color.setHex(0xf59e0b);
        eyeMat.emissive.setHex(0xf59e0b);
      } else {
        eyeMat.color.setHex(e.type === 'boss' ? 0xa855f7 : 0x38bdf8);
        eyeMat.emissive.setHex(e.type === 'boss' ? 0xa855f7 : 0x38bdf8);
      }

      // Movement & Attack execution
      if (e.state === 'patrol') {
        const target = e.patrolPoints[e.patrolIdx % e.patrolPoints.length];
        this.moveTowards(e, target, e.speed * 0.55, dt, colliders);
        if (e.position.distanceTo(target) < 1.2) {
          e.patrolIdx = (e.patrolIdx + 1) % e.patrolPoints.length;
        }
      } else if (e.state === 'return') {
        this.moveTowards(e, e.homePos, e.speed * 0.7, dt, colliders);
        if (e.position.distanceTo(e.homePos) < 1.5) {
          e.state = 'patrol';
        }
      } else if (e.state === 'search') {
        this.moveTowards(e, e.lastKnownPlayerPos, e.speed * 0.75, dt, colliders);
      } else if (e.state === 'chase') {
        this.moveTowards(e, playerPos, e.speed, dt, colliders);
      } else if (e.state === 'attack') {
        // Face player
        _toPlayer.subVectors(playerPos, e.position);
        const targetYaw = Math.atan2(_toPlayer.x, _toPlayer.z);
        e.group.rotation.y = targetYaw;

        if (distToPlayer > e.attackRange * 0.6) {
          this.moveTowards(e, playerPos, e.speed * 0.45, dt, colliders);
        }

        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          e.attackTimer = e.attackCooldown;
          this.fireEnemyProjectile(e, playerPos);
        }
      }
    }

    // Update enemy projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);

      const distPlayer = p.position.distanceTo(
        _moveTarget.set(playerPos.x, playerPos.y + 1.0, playerPos.z)
      );
      if (distPlayer < 0.95) {
        onPlayerHit(p.damage);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private moveTowards(
    e: EnemyUnit,
    target: THREE.Vector3,
    speed: number,
    dt: number,
    colliders: AABBCollider[]
  ): void {
    _moveTarget.set(target.x - e.position.x, 0, target.z - e.position.z);
    const len = _moveTarget.length();
    if (len < 0.05) return;
    _moveTarget.divideScalar(len);

    e.position.x += _moveTarget.x * speed * dt;
    e.position.z += _moveTarget.z * speed * dt;
    e.group.rotation.y = Math.atan2(_moveTarget.x, _moveTarget.z);

    if (e.type !== 'drone') {
      resolveCircleAABBCollision(e.position, e.type === 'boss' ? 1.5 : 0.7, colliders, false);
    }
  }

  private fireEnemyProjectile(e: EnemyUnit, playerPos: THREE.Vector3): void {
    const startY = e.type === 'drone' ? 2.6 : e.type === 'boss' ? 2.8 : 1.4;
    const start = new THREE.Vector3(e.position.x, startY, e.position.z);
    const target = new THREE.Vector3(playerPos.x, playerPos.y + 1.05, playerPos.z);
    const dir = target.sub(start).normalize();

    const mesh = new THREE.Mesh(
      this.projGeo,
      e.type === 'boss' ? this.projBossMat : this.projEnemyMat
    );
    mesh.position.copy(start);
    this.scene.add(mesh);

    const dmg = e.type === 'boss' ? 16 : e.type === 'heavy_bot' ? 12 : 8;
    const speed = e.type === 'boss' ? 24 : 20;

    this.projectiles.push({
      mesh,
      position: start,
      velocity: dir.multiplyScalar(speed),
      damage: dmg,
      life: 2.2,
    });
  }
}
