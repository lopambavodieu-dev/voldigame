import * as THREE from 'three';
import { InputState } from './controls';
import { PlayerController, resolveCircleAABBCollision } from './player';
import { AABBCollider } from './types';

export interface VehicleInstance {
  id: string;
  name: string;
  kind: 'moto' | 'car';
  group: THREE.Group;
  chassisGroup: THREE.Group;
  wheels: THREE.Object3D[];
  speed: number;
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  turnRate: number;
  yaw: number;
  radius: number;
  seatOffset: THREE.Vector3;
  occupied: boolean;
}

export class VehicleManager {
  public vehicles: VehicleInstance[] = [];
  public activeVehicle: VehicleInstance | null = null;

  constructor(scene: THREE.Scene, contactShadowTexture: THREE.Texture) {
    // 1. Futuristic Motorcycle "KOBRA-K77" parked near Lopamba's Apartment Courtyard (Mission 1 -> 2 route)
    this.vehicles.push(
      this.createFuturisticMoto(
        scene,
        'moto_kobra',
        'Moto KOBRA-K77',
        new THREE.Vector3(-64, 0, 62),
        Math.PI * 0.25,
        contactShadowTexture
      )
    );

    // Second Moto parked near Quartier Populaire entrance for free exploration
    this.vehicles.push(
      this.createFuturisticMoto(
        scene,
        'moto_matonge',
        'Moto KOBRA-K77',
        new THREE.Vector3(28, 0, 26),
        -Math.PI * 0.5,
        contactShadowTexture
      )
    );

    // 2. Secondary Futuristic Car "CONGO-GT" parked on Boulevard Lumumba Plaza
    this.vehicles.push(
      this.createFuturisticCar(
        scene,
        'car_congo_gt',
        'Berline CONGO-GT',
        new THREE.Vector3(-12, 0, 14),
        0,
        contactShadowTexture
      )
    );
  }

  private createFuturisticMoto(
    scene: THREE.Scene,
    id: string,
    name: string,
    pos: THREE.Vector3,
    yaw: number,
    shadowTex: THREE.Texture
  ): VehicleInstance {
    const group = new THREE.Group();
    group.position.copy(pos);
    group.rotation.y = yaw;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 3.2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    group.add(shadow);

    const chassisGroup = new THREE.Group();
    group.add(chassisGroup);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.85 });
    const cyanMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.1 });
    const amberMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
    });

    // Main aerodynamic frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 1.85), bodyMat);
    frame.position.set(0, 0.65, 0);
    frame.castShadow = true;
    chassisGroup.add(frame);

    // Front fairing cowl
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.72), bodyMat);
    cowl.position.set(0, 0.86, 0.68);
    cowl.rotation.x = 0.35;
    chassisGroup.add(cowl);

    // Seat
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 })
    );
    seat.position.set(0, 0.92, -0.2);
    chassisGroup.add(seat);

    // Handlebars
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.86, 8), bodyMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.08, 0.56);
    chassisGroup.add(handlebar);

    // Side cyan light strips
    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 1.4), cyanMat);
    stripL.position.set(0.29, 0.68, 0);
    const stripR = stripL.clone();
    stripR.position.x = -0.29;
    chassisGroup.add(stripL, stripR);

    // Headlight & Twin Exhaust Thrusters
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.1), amberMat);
    headlight.position.set(0, 0.82, 1.02);
    chassisGroup.add(headlight);

    const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.32, 10), cyanMat);
    thruster.rotation.x = Math.PI / 2;
    thruster.position.set(0, 0.58, -1.0);
    chassisGroup.add(thruster);

    // Front & Rear Hubless Glowing Wheels
    const makeWheel = (zOffset: number) => {
      const wheelPivot = new THREE.Group();
      wheelPivot.position.set(0, 0.42, zOffset);

      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.1, 10, 20), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      wheelPivot.add(tire);

      const rimGlow = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 8, 20), cyanMat);
      rimGlow.rotation.y = Math.PI / 2;
      wheelPivot.add(rimGlow);

      // Spoke bar so wheel rotation is clearly visible
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.06), bodyMat);
      wheelPivot.add(spoke);

      chassisGroup.add(wheelPivot);
      return wheelPivot;
    };

    const frontWheel = makeWheel(0.92);
    const rearWheel = makeWheel(-0.88);

    scene.add(group);

    return {
      id,
      name,
      kind: 'moto',
      group,
      chassisGroup,
      wheels: [frontWheel, rearWheel],
      speed: 0,
      maxSpeed: 28,
      reverseSpeed: -9,
      accel: 20,
      turnRate: 2.35,
      yaw,
      radius: 1.25,
      seatOffset: new THREE.Vector3(0, 0.18, -0.15),
      occupied: false,
    };
  }

  private createFuturisticCar(
    scene: THREE.Scene,
    id: string,
    name: string,
    pos: THREE.Vector3,
    yaw: number,
    shadowTex: THREE.Texture
  ): VehicleInstance {
    const group = new THREE.Group();
    group.position.copy(pos);
    group.rotation.y = yaw;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 5.4),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.58 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    group.add(shadow);

    const chassisGroup = new THREE.Group();
    group.add(chassisGroup);

    const paintMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d4ed8,
      metalness: 0.85,
      roughness: 0.25,
      clearcoat: 1.0,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.15,
      metalness: 0.6,
      transparent: true,
      opacity: 0.75,
    });
    const neonMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
    });

    // Lower body
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.66, 4.4), paintMat);
    hull.position.y = 0.66;
    hull.castShadow = true;
    chassisGroup.add(hull);

    // Cabin canopy
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.58, 2.2), glassMat);
    cabin.position.set(0, 1.24, -0.2);
    chassisGroup.add(cabin);

    // Roof cap
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.1, 1.8), darkMat);
    roof.position.set(0, 1.54, -0.25);
    chassisGroup.add(roof);

    // Lightbar headlights & taillights
    const frontLight = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.1), neonMat);
    frontLight.position.set(0, 0.68, 2.22);
    chassisGroup.add(frontLight);

    const rearLight = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.14, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 })
    );
    rearLight.position.set(0, 0.72, -2.22);
    chassisGroup.add(rearLight);

    // 4 wheels
    const wheels: THREE.Object3D[] = [];
    const wheelCoords: [number, number][] = [
      [-1.08, 1.38],
      [1.08, 1.38],
      [-1.08, -1.38],
      [1.08, -1.38],
    ];
    wheelCoords.forEach(([wx, wz]) => {
      const wp = new THREE.Group();
      wp.position.set(wx, 0.42, wz);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14), darkMat);
      tire.rotation.z = Math.PI / 2;
      wp.add(tire);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 8), neonMat);
      hub.rotation.z = Math.PI / 2;
      wp.add(hub);
      chassisGroup.add(wp);
      wheels.push(wp);
    });

    scene.add(group);

    return {
      id,
      name,
      kind: 'car',
      group,
      chassisGroup,
      wheels,
      speed: 0,
      maxSpeed: 24,
      reverseSpeed: -8,
      accel: 16,
      turnRate: 1.85,
      yaw,
      radius: 1.85,
      seatOffset: new THREE.Vector3(0, 0.1, 0),
      occupied: false,
    };
  }

  public getNearestVehicle(pos: THREE.Vector3, maxDist = 3.8): VehicleInstance | null {
    let best: VehicleInstance | null = null;
    let bestDist = maxDist;
    for (const v of this.vehicles) {
      const d = pos.distanceTo(v.group.position);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  public mountOrDismount(player: PlayerController): boolean {
    if (this.activeVehicle) {
      // Dismount safely to the left side of vehicle
      const v = this.activeVehicle;
      v.occupied = false;
      v.speed = 0;
      const sideX = Math.cos(v.yaw) * (v.radius + 0.8);
      const sideZ = -Math.sin(v.yaw) * (v.radius + 0.8);
      player.position.set(v.group.position.x + sideX, 0, v.group.position.z + sideZ);
      player.group.visible = true;
      player.inVehicle = false;
      this.activeVehicle = null;
      return true;
    }

    const near = this.getNearestVehicle(player.position, 4.0);
    if (!near) return false;
    near.occupied = true;
    this.activeVehicle = near;
    player.inVehicle = true;
    player.group.visible = near.kind === 'moto';
    return true;
  }

  public getParkedColliders(): AABBCollider[] {
    return this.vehicles
      .filter((v) => !v.occupied)
      .map((v) => ({
        id: `veh_${v.id}`,
        minX: v.group.position.x - v.radius * 0.85,
        maxX: v.group.position.x + v.radius * 0.85,
        minZ: v.group.position.z - v.radius * 0.85,
        maxZ: v.group.position.z + v.radius * 0.85,
        maxY: 2.0,
      }));
  }

  public update(dt: number, input: InputState, player: PlayerController, colliders: AABBCollider[]): number {
    if (!this.activeVehicle) return 0;

    const v = this.activeVehicle;
    const throttle = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const boosting = input.sprint && throttle > 0 && player.energy > 6;

    const topSpeed = boosting ? v.maxSpeed * 1.25 : v.maxSpeed;
    if (boosting) {
      player.energy = Math.max(0, player.energy - 10 * dt);
    }

    if (throttle > 0) {
      v.speed = Math.min(topSpeed, v.speed + v.accel * (boosting ? 1.4 : 1) * dt);
    } else if (throttle < 0) {
      if (v.speed > 1.5) {
        // Active braking
        v.speed = Math.max(0, v.speed - v.accel * 2.1 * dt);
      } else {
        v.speed = Math.max(v.reverseSpeed, v.speed - v.accel * 0.8 * dt);
      }
    } else {
      // Natural rolling friction
      v.speed *= Math.exp(-2.6 * dt);
      if (Math.abs(v.speed) < 0.08) v.speed = 0;
    }

    // Steering proportional to forward/backward velocity
    const speedFactor = Math.min(1, Math.abs(v.speed) / 4.5);
    const reverseSign = v.speed >= -0.1 ? 1 : -1;
    v.yaw += steer * v.turnRate * speedFactor * reverseSign * dt;
    v.group.rotation.y = v.yaw;

    // Tilt motorcycle body into turns
    if (v.kind === 'moto') {
      const targetLean = -steer * 0.34 * speedFactor;
      v.chassisGroup.rotation.z = THREE.MathUtils.damp(v.chassisGroup.rotation.z, targetLean, 9, dt);
    }

    // Move forward along vehicle local +Z
    const forwardX = Math.sin(v.yaw);
    const forwardZ = Math.cos(v.yaw);
    v.group.position.x += forwardX * v.speed * dt;
    v.group.position.z += forwardZ * v.speed * dt;

    // Building collision
    const hit = resolveCircleAABBCollision(v.group.position, v.radius, colliders, true);
    if (hit) {
      v.speed *= 0.35;
    }

    // Spin wheels
    const wheelDelta = (v.speed * dt) / 0.38;
    for (const w of v.wheels) {
      w.rotation.x += wheelDelta;
    }

    // Sync player position on seat
    player.position.copy(v.group.position).add(v.seatOffset);
    player.yaw = v.yaw;
    player.group.rotation.y = v.yaw;

    return v.speed;
  }
}
