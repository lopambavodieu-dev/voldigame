import * as THREE from 'three';
import { AudioEngine } from './audio';
import { InputState } from './controls';
import { AABBCollider, PlayerUpgrades } from './types';
import { WORLD_BOUNDS } from './world';

export type PlayerAnimState = 'idle' | 'walk' | 'run' | 'jump' | 'combat' | 'riding';

const _moveDir = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();

export function resolveCircleAABBCollision(
  pos: THREE.Vector3,
  radius: number,
  colliders: AABBCollider[],
  isVehicle = false
): boolean {
  let hit = false;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (isVehicle && c.blocksVehicles === false) continue;

    const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      hit = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        // Inside AABB center fallback: push out along nearest edge
        const toMinX = Math.abs(pos.x - c.minX);
        const toMaxX = Math.abs(c.maxX - pos.x);
        const toMinZ = Math.abs(pos.z - c.minZ);
        const toMaxZ = Math.abs(c.maxZ - pos.z);
        const minEdge = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
        if (minEdge === toMinX) pos.x = c.minX - radius;
        else if (minEdge === toMaxX) pos.x = c.maxX + radius;
        else if (minEdge === toMinZ) pos.z = c.minZ - radius;
        else pos.z = c.maxZ + radius;
      }
    }
  }

  pos.x = THREE.MathUtils.clamp(pos.x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
  pos.z = THREE.MathUtils.clamp(pos.z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
  return hit;
}

export class PlayerController {
  public group: THREE.Group;
  public position: THREE.Vector3;
  public velocityY = 0;
  public yaw = 0;
  public grounded = true;
  public animState: PlayerAnimState = 'idle';
  public inVehicle = false;

  // Stats
  public hp = 100;
  public maxHp = 100;
  public energy = 100;
  public maxEnergy = 100;
  public energyRegen = 12;
  public radius = 0.55;

  // Articulated rig parts (12-part stylized Congolese hero Lopamba)
  private torsoGroup: THREE.Group;
  private headGroup: THREE.Group;
  private leftArmPivot: THREE.Group;
  private rightArmPivot: THREE.Group;
  private leftLegPivot: THREE.Group;
  private rightLegPivot: THREE.Group;
  private contactShadow: THREE.Mesh;
  private gauntletGlow!: THREE.Mesh;

  private animPhase = 0;
  private combatTimer = 0;
  private invulnTimer = 0;

  constructor(
    scene: THREE.Scene,
    startPos: { x: number; y: number; z: number },
    contactShadowTexture: THREE.Texture,
    upgrades: PlayerUpgrades
  ) {
    this.group = new THREE.Group();
    this.group.position.set(startPos.x, startPos.y, startPos.z);
    this.position = this.group.position;

    this.applyUpgrades(upgrades, true);

    // Materials with varied roughness & metalness
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x5c3824, roughness: 0.55, metalness: 0.05 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.9, metalness: 0.05 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.15 });
    const bootsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.55 });
    const cyanTrimMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const amberTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.3,
    });

    // Contact shadow plane on ground
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.52,
      })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.03;
    this.group.add(this.contactShadow);

    // 1. Pelvis / Belt
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.28), pantsMat);
    pelvis.position.y = 0.92;
    pelvis.castShadow = true;
    this.group.add(pelvis);

    const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.3), amberTrimMat);
    beltBuckle.position.y = 0.93;
    this.group.add(beltBuckle);

    // 2. Torso + Futuristic Tech Jacket + Cyber Backpack
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.y = 1.02;
    this.group.add(this.torsoGroup);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.58, 0.32), jacketMat);
    chest.position.y = 0.29;
    chest.castShadow = true;
    this.torsoGroup.add(chest);

    // High tech collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 10), cyanTrimMat);
    collar.position.y = 0.58;
    this.torsoGroup.add(collar);

    // Cyber-deck backpack with glowing core
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), bootsMat);
    backpack.position.set(0, 0.32, -0.22);
    backpack.castShadow = true;
    this.torsoGroup.add(backpack);

    const packStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.04), cyanTrimMat);
    packStrip.position.set(0, 0.32, -0.31);
    this.torsoGroup.add(packStrip);

    // 3. Head + Afro-futuristic short fade hair + Cyber Visor
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.66, 0);
    this.torsoGroup.add(this.headGroup);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 14), skinMat);
    headMesh.position.y = 0.14;
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    const hairMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.19, 0.12, 12), hairMat);
    hairMesh.position.y = 0.25;
    this.headGroup.add(hairMesh);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.16), cyanTrimMat);
    visor.position.set(0, 0.16, 0.12);
    this.headGroup.add(visor);

    // 4. Arms + Right Cyber Gauntlet
    const buildArm = (isRight: boolean) => {
      const pivot = new THREE.Group();
      pivot.position.set(isRight ? -0.35 : 0.35, 0.52, 0);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.32, 8), jacketMat);
      upper.position.y = -0.16;
      upper.castShadow = true;
      pivot.add(upper);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.28, 8), skinMat);
      forearm.position.y = -0.43;
      forearm.castShadow = true;
      pivot.add(forearm);

      if (isRight) {
        const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), bootsMat);
        gauntlet.position.y = -0.46;
        pivot.add(gauntlet);

        const glow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.18), cyanTrimMat);
        glow.position.y = -0.48;
        pivot.add(glow);
        this.gauntletGlow = glow;
      }
      return pivot;
    };

    this.leftArmPivot = buildArm(false);
    this.rightArmPivot = buildArm(true);
    this.torsoGroup.add(this.leftArmPivot, this.rightArmPivot);

    // 5. Legs + Tech Boots
    const buildLeg = (isRight: boolean) => {
      const pivot = new THREE.Group();
      pivot.position.set(isRight ? -0.14 : 0.14, 0.88, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.44, 8), pantsMat);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      pivot.add(thigh);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.4, 8), pantsMat);
      shin.position.y = -0.62;
      shin.castShadow = true;
      pivot.add(shin);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.26), bootsMat);
      boot.position.set(0, -0.81, 0.04);
      boot.castShadow = true;
      pivot.add(boot);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.27), cyanTrimMat);
      sole.position.set(0, -0.87, 0.04);
      pivot.add(sole);

      return pivot;
    };

    this.leftLegPivot = buildLeg(false);
    this.rightLegPivot = buildLeg(true);
    this.group.add(this.leftLegPivot, this.rightLegPivot);

    scene.add(this.group);
  }

  public applyUpgrades(upgrades: PlayerUpgrades, refill = false): void {
    this.maxHp = 100 + upgrades.hullLevel * 25;
    this.maxEnergy = 100 + upgrades.batteryLevel * 20;
    this.energyRegen = 12 + upgrades.batteryLevel * 3;
    if (refill) {
      this.hp = this.maxHp;
      this.energy = this.maxEnergy;
    } else {
      this.hp = Math.min(this.hp, this.maxHp);
      this.energy = Math.min(this.energy, this.maxEnergy);
    }
  }

  public triggerCombatPose(): void {
    this.combatTimer = 0.32;
  }

  public takeDamage(amount: number): boolean {
    if (this.invulnTimer > 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.35;
    return true;
  }

  public heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  public update(
    dt: number,
    input: InputState,
    cameraYaw: number,
    colliders: AABBCollider[],
    extraVehicleColliders: AABBCollider[],
    audio: AudioEngine
  ): void {
    this.energy = Math.min(this.maxEnergy, this.energy + this.energyRegen * dt);
    if (this.combatTimer > 0) this.combatTimer = Math.max(0, this.combatTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    if (this.inVehicle) {
      this.animState = 'riding';
      this.animatePose(dt, 0);
      return;
    }

    // Camera-relative movement direction on XZ plane
    _camForward.set(Math.sin(cameraYaw), 0, Math.cos(cameraYaw)).normalize();
    _camRight.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw)).normalize();

    _moveDir.set(0, 0, 0);
    if (input.forward) _moveDir.sub(_camForward);
    if (input.backward) _moveDir.add(_camForward);
    if (input.right) _moveDir.add(_camRight);
    if (input.left) _moveDir.sub(_camRight);

    const moving = _moveDir.lengthSq() > 0.001;
    const isSprinting = moving && input.sprint && this.energy > 4;

    if (moving) {
      _moveDir.normalize();
      const speed = isSprinting ? 11.4 : 6.4;
      if (isSprinting) {
        this.energy = Math.max(0, this.energy - 8 * dt);
      }

      this.position.x += _moveDir.x * speed * dt;
      this.position.z += _moveDir.z * speed * dt;

      // Smoothly orient Lopamba towards movement direction
      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-12 * dt));
      this.group.rotation.y = this.yaw;

      if (this.grounded) {
        audio.playFootstep(isSprinting);
      }
    }

    // Jump & Gravity
    if (input.jumpPressed && this.grounded) {
      this.velocityY = 8.4;
      this.grounded = false;
      audio.playJump();
    }

    if (!this.grounded) {
      this.velocityY -= 22 * dt;
      this.position.y += this.velocityY * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.velocityY = 0;
        this.grounded = true;
      }
    }

    // Collisions with buildings & parked vehicles
    resolveCircleAABBCollision(this.position, this.radius, colliders, false);
    resolveCircleAABBCollision(this.position, this.radius, extraVehicleColliders, false);

    // Update contact shadow scale with altitude
    const shadowScale = Math.max(0.4, 1 - this.position.y * 0.14);
    this.contactShadow.position.y = 0.03 - this.position.y;
    this.contactShadow.scale.set(shadowScale, shadowScale, 1);

    // Select animation state
    if (!this.grounded) {
      this.animState = 'jump';
    } else if (this.combatTimer > 0) {
      this.animState = 'combat';
    } else if (moving) {
      this.animState = isSprinting ? 'run' : 'walk';
    } else {
      this.animState = 'idle';
    }

    this.animatePose(dt, isSprinting ? 13 : moving ? 8.5 : 0);
  }

  private animatePose(dt: number, strideRate: number): void {
    this.animPhase += dt * (strideRate > 0 ? strideRate : 2.2);

    if (this.animState === 'riding') {
      this.leftLegPivot.rotation.x = -0.85;
      this.rightLegPivot.rotation.x = -0.85;
      this.leftArmPivot.rotation.x = -0.75;
      this.rightArmPivot.rotation.x = -0.75;
      this.torsoGroup.rotation.x = 0.22;
      return;
    }

    if (this.animState === 'jump') {
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0.45, 10, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, -0.55, 10, dt);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, -0.9, 10, dt);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, -0.6, 10, dt);
      this.torsoGroup.rotation.x = 0.08;
      return;
    }

    if (this.animState === 'combat') {
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, -1.55, 18, dt);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, -0.4, 12, dt);
      this.torsoGroup.rotation.x = 0.1;
      (this.gauntletGlow.material as THREE.MeshStandardMaterial).emissiveIntensity = 3.0;
      return;
    }

    (this.gauntletGlow.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.4;

    if (this.animState === 'walk' || this.animState === 'run') {
      const amp = this.animState === 'run' ? 0.78 : 0.46;
      const swing = Math.sin(this.animPhase) * amp;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.85;
      this.rightArmPivot.rotation.x = swing * 0.85;
      this.torsoGroup.rotation.x = this.animState === 'run' ? 0.16 : 0.05;
      this.torsoGroup.position.y = 1.02 + Math.abs(Math.sin(this.animPhase)) * (this.animState === 'run' ? 0.06 : 0.025);
    } else {
      // Idle breathing
      const breath = Math.sin(this.animPhase) * 0.02;
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0, 10, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0, 10, dt);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, breath, 8, dt);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, -breath, 8, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0, 10, dt);
      this.torsoGroup.position.y = 1.02 + breath * 0.4;
    }
  }
}
