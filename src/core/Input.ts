import { Vector3, type PerspectiveCamera } from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

interface InputCallbacks {
  onTuningToggle: () => void;
  onMenu: () => void;
  onLockChange: (locked: boolean) => void;
}

export interface PlayerControl {
  enabled: boolean;
}

export class Input {
  private readonly controls: PointerLockControls;
  private readonly keys = new Set<string>();
  private walkPhase = 0;
  private bobBlend = 0;
  private lateralBob = 0;
  private readonly previousPosition = new Vector3();

  constructor(
    camera: PerspectiveCamera,
    canvas: HTMLCanvasElement,
    private readonly callbacks: InputCallbacks,
    private readonly groundHeight: (x: number, z: number) => number = () => 0,
    private readonly resolveMovement: (previous: Vector3, next: Vector3) => void = () => {},
    private readonly playerControl: PlayerControl = { enabled: true },
  ) {
    this.controls = new PointerLockControls(camera, canvas);
    this.controls.addEventListener('lock', this.handleLock);
    this.controls.addEventListener('unlock', this.handleUnlock);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  get isLocked(): boolean {
    return this.controls.isLocked;
  }

  lock(): void {
    this.controls.lock();
  }

  unlock(): void {
    this.controls.unlock();
  }

  setElement(element: HTMLElement): void {
    if (this.controls.domElement === element) return;
    if (this.controls.isLocked) this.controls.unlock();
    this.controls.disconnect();
    this.controls.connect(element);
  }

  update(dt: number): void {
    this.controls.enabled = this.playerControl.enabled;
    if (!this.controls.isLocked || !this.playerControl.enabled) return;

    const camera = this.controls.object;
    this.previousPosition.copy(camera.position);
    const forward = Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS'));
    const right = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'));
    const length = Math.hypot(forward, right) || 1;
    const moving = forward !== 0 || right !== 0;
    const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = running ? 6.4 : 3.4;

    this.controls.moveForward((forward / length) * speed * dt);
    this.controls.moveRight((right / length) * speed * dt);

    this.bobBlend += (Number(moving) - this.bobBlend) * Math.min(1, dt * 9);
    if (moving) this.walkPhase += dt * (running ? 10.5 : 7.8);
    const verticalBob = Math.sin(this.walkPhase * 2) * (running ? 0.034 : 0.024) * this.bobBlend;
    const nextLateralBob = Math.sin(this.walkPhase) * 0.016 * this.bobBlend;
    this.controls.moveRight(nextLateralBob - this.lateralBob);
    this.lateralBob = nextLateralBob;

    this.resolveMovement(this.previousPosition, camera.position);
    camera.position.y = this.groundHeight(camera.position.x, camera.position.z) + 1.7 + verticalBob;
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    this.keys.add(event.code);
    if (event.repeat) return;

    switch (event.code) {
      case 'KeyZ':
        this.callbacks.onTuningToggle();
        break;
      case 'Escape':
        this.callbacks.onMenu();
        break;
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly handleBlur = (): void => {
    this.keys.clear();
  };

  private readonly handleLock = (): void => {
    this.callbacks.onLockChange(true);
  };

  private readonly handleUnlock = (): void => {
    this.keys.clear();
    this.callbacks.onLockChange(false);
  };

  dispose(): void {
    this.controls.removeEventListener('lock', this.handleLock);
    this.controls.removeEventListener('unlock', this.handleUnlock);
    this.controls.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}
