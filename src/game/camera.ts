import * as THREE from 'three';

const _desiredPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

export class ThirdPersonCamera {
  public camera: THREE.PerspectiveCamera;
  public yaw = 0;
  public pitch = 0.28;
  private currentPos = new THREE.Vector3();
  private currentLook = new THREE.Vector3();
  private initialized = false;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.2, 420);
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public resetToTarget(targetPos: THREE.Vector3, yaw = 0): void {
    this.yaw = yaw;
    this.pitch = 0.28;
    this.initialized = false;
    this.update(0.016, targetPos, false, 0, false);
  }

  public addLookDelta(dx: number, dy: number): void {
    this.yaw -= dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy, -0.25, 1.05);
  }

  public getAimOriginAndDirection(outOrigin: THREE.Vector3, outDir: THREE.Vector3): void {
    outOrigin.copy(this.camera.position);
    this.camera.getWorldDirection(outDir);
  }

  public update(
    dt: number,
    targetPos: THREE.Vector3,
    isDriving: boolean,
    speedRatio: number,
    isSprinting: boolean
  ): void {
    const distance = isDriving ? 8.2 + Math.abs(speedRatio) * 1.6 : 5.6;
    const heightOffset = isDriving ? 2.6 : 1.95;

    const horizDist = Math.cos(this.pitch) * distance;
    const vertDist = Math.sin(this.pitch) * distance;

    _desiredPos.set(
      targetPos.x + Math.sin(this.yaw) * horizDist,
      Math.max(0.9, targetPos.y + heightOffset + vertDist),
      targetPos.z + Math.cos(this.yaw) * horizDist
    );

    _lookTarget.set(targetPos.x, targetPos.y + (isDriving ? 1.3 : 1.5), targetPos.z);

    if (!this.initialized) {
      this.currentPos.copy(_desiredPos);
      this.currentLook.copy(_lookTarget);
      this.initialized = true;
    } else {
      const posLambda = isDriving ? 10 : 14;
      this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, _desiredPos.x, posLambda, dt);
      this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, _desiredPos.y, posLambda, dt);
      this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, _desiredPos.z, posLambda, dt);

      this.currentLook.x = THREE.MathUtils.damp(this.currentLook.x, _lookTarget.x, 16, dt);
      this.currentLook.y = THREE.MathUtils.damp(this.currentLook.y, _lookTarget.y, 16, dt);
      this.currentLook.z = THREE.MathUtils.damp(this.currentLook.z, _lookTarget.z, 16, dt);
    }

    // Dynamic FOV widening during sprint or vehicle speed
    const targetFov = isDriving
      ? 62 + Math.abs(speedRatio) * 14
      : isSprinting
        ? 67
        : 60;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }
}
