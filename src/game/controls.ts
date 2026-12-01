export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  empPressed: boolean;
  attackPressed: boolean;
  objectivesTogglePressed: boolean;
  pausePressed: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  pointerLocked: boolean;
}

export class ControlsManager {
  private keys = new Set<string>();
  private jumpQueued = false;
  private interactQueued = false;
  private empQueued = false;
  private attackQueued = false;
  private objectivesQueued = false;
  private pauseQueued = false;
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private canvas: HTMLCanvasElement;
  private sensitivity = 1.0;
  private enabled = true;

  // Virtual touch axes
  public touchMoveX = 0;
  public touchMoveY = 0;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: () => void;
  private onPointerLockChangeBound: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onMouseMoveBound = (e) => this.handleMouseMove(e);
    this.onMouseDownBound = (e) => this.handleMouseDown(e);
    this.onMouseUpBound = () => {
      this.isDraggingLook = false;
    };
    this.onPointerLockChangeBound = () => {};

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    this.canvas.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
  }

  public setSensitivity(s: number): void {
    this.sensitivity = Math.max(0.3, Math.min(2.0, s));
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.isDraggingLook = false;
      this.lookDeltaX = 0;
      this.lookDeltaY = 0;
    }
  }

  public requestPointerLock(): void {
    try {
      if (document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) {
        this.canvas.requestPointerLock();
      }
    } catch {
      // Fallback drag-look works automatically
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore
    }
  }

  public triggerVirtualAction(action: 'jump' | 'interact' | 'emp' | 'attack'): void {
    if (action === 'jump') this.jumpQueued = true;
    if (action === 'interact') this.interactQueued = true;
    if (action === 'emp') this.empQueued = true;
    if (action === 'attack') this.attackQueued = true;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) this.objectivesQueued = true;
      return;
    }
    if (e.code === 'Escape') {
      if (!e.repeat) this.pauseQueued = true;
      return;
    }
    if (!this.enabled) return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) this.jumpQueued = true;
    }
    if (e.code === 'KeyE' && !e.repeat) this.interactQueued = true;
    if (e.code === 'KeyF' && !e.repeat) this.empQueued = true;
    if ((e.code === 'KeyJ' || e.code === 'KeyK') && !e.repeat) this.attackQueued = true;

    this.keys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseDown(e: MouseEvent): void {
    if (!this.enabled) return;
    if (e.button === 0) {
      if (document.pointerLockElement === this.canvas) {
        this.attackQueued = true;
      } else {
        this.isDraggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.attackQueued = true;
      }
    } else if (e.button === 2) {
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.enabled) return;
    const scale = 0.0024 * this.sensitivity;
    if (document.pointerLockElement === this.canvas) {
      this.lookDeltaX += e.movementX * scale;
      this.lookDeltaY += e.movementY * scale;
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.lookDeltaX += dx * scale * 1.3;
      this.lookDeltaY += dy * scale * 1.3;
    }
  }

  public sample(): InputState {
    const forward = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchMoveY < -0.25;
    const backward = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchMoveY > 0.25;
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchMoveX < -0.25;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchMoveX > 0.25;
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    const state: InputState = {
      forward,
      backward,
      left,
      right,
      sprint,
      jumpPressed: this.jumpQueued,
      interactPressed: this.interactQueued,
      empPressed: this.empQueued,
      attackPressed: this.attackQueued,
      objectivesTogglePressed: this.objectivesQueued,
      pausePressed: this.pauseQueued,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
      pointerLocked: document.pointerLockElement === this.canvas,
    };

    // Consume single-frame impulses
    this.jumpQueued = false;
    this.interactQueued = false;
    this.empQueued = false;
    this.attackQueued = false;
    this.objectivesQueued = false;
    this.pauseQueued = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;

    return state;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    this.canvas.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
  }
}
