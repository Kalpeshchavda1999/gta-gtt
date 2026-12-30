import { normalize2D } from '@/lib/math';
import type { IInputManager } from '@/types/modules';
import type { IPlayerInput } from '@/types/network';
import type { CookieSettingsV1 } from '@/types/storage';

const DEFAULT_CONTROLS: CookieSettingsV1['controls'] = {
  mouseSensitivity: 1.0,
  invertY: false,
  toggleSprint: false,
  toggleCrouch: false,
  reducedMotion: false,
};

const MOUSE_RADIANS_PER_PIXEL = 0.0022;

export class InputManager implements IInputManager {
  readonly id = 'input';

  private readonly pressedKeys = new Set<string>();
  private controls: CookieSettingsV1['controls'] = { ...DEFAULT_CONTROLS };

  private seq = 0;
  private lookYawDelta = 0;
  private lookPitchDelta = 0;

  private pendingJump = false;
  private pendingInteract = false;
  private pendingFireOrAction = false;
  private pendingCameraModeToggle = false;
  private pendingPauseToggle = false;
  private pendingDebugToggle = false;

  private pointerLocked = false;
  private attached = false;
  private debugToggleListener: (() => void) | null = null;
  private pauseToggleListener: (() => void) | null = null;

  get isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  setDebugToggleListener(listener: (() => void) | null): void {
    this.debugToggleListener = listener;
  }

  setPauseToggleListener(listener: (() => void) | null): void {
    this.pauseToggleListener = listener;
  }

  init(): void {
    if (this.attached) return;
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);

    this.pointerLocked = document.pointerLockElement !== null;
    this.attached = true;
  }

  dispose(): void {
    if (this.attached && typeof window !== 'undefined' && typeof document !== 'undefined') {
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('mousemove', this.handleMouseMove);
      window.removeEventListener('blur', this.handleBlur);
      document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
      document.removeEventListener('pointerlockerror', this.handlePointerLockError);
    }

    this.attached = false;
    this.pointerLocked = false;
    this.debugToggleListener = null;
    this.pauseToggleListener = null;
    this.resetTransientState();
    this.pressedKeys.clear();
  }

  setControlsSettings(settings: CookieSettingsV1['controls']): void {
    this.controls = { ...settings };
  }

  requestPointerLock(element: HTMLElement): void {
    if (typeof element.requestPointerLock !== 'function') {
      return;
    }
    try {
      const result: unknown = element.requestPointerLock();
      if (result instanceof Promise) {
        result.catch(() => {
          // Silently ignore rejected pointer lock requests outside user gestures.
        });
      }
    } catch {
      // Silently ignore synchronous pointer lock rejections.
    }
  }

  exitPointerLock(): void {
    if (typeof document === 'undefined') return;
    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore browser exit errors.
      }
    }
  }

  sample(seq: number, nowMs: number): IPlayerInput {
    const rawMoveX =
      (this.isAnyPressed('KeyD', 'ArrowRight') ? 1 : 0) -
      (this.isAnyPressed('KeyA', 'ArrowLeft') ? 1 : 0);
    const rawMoveZ =
      (this.isAnyPressed('KeyW', 'ArrowUp') ? 1 : 0) -
      (this.isAnyPressed('KeyS', 'ArrowDown') ? 1 : 0);

    const normalized = normalize2D(rawMoveX, rawMoveZ);

    const input: IPlayerInput = {
      seq,
      timestampMs: nowMs,
      moveX: normalized.x,
      moveZ: normalized.z,
      lookYawDelta: this.lookYawDelta,
      lookPitchDelta: this.lookPitchDelta,
      sprint: this.isAnyPressed('ShiftLeft', 'ShiftRight'),
      jump: this.pendingJump || this.pressedKeys.has('Space'),
      crouch: this.pressedKeys.has('KeyC'),
      interact: this.pendingInteract,
      brake: this.isAnyPressed('KeyS', 'ArrowDown'),
      handbrake: this.pressedKeys.has('Space'),
      fireOrAction: this.pendingFireOrAction,
      cameraModeToggle: this.pendingCameraModeToggle,
      lookBack: this.pressedKeys.has('KeyB'),
    };

    this.resetTransientState();
    return Object.freeze(input);
  }

  consumeInput(nowMs?: number): IPlayerInput {
    this.seq += 1;
    const timestamp = nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
    return this.sample(this.seq, timestamp);
  }

  consumePauseToggle(): boolean {
    const triggered = this.pendingPauseToggle;
    this.pendingPauseToggle = false;
    return triggered;
  }

  consumeDebugToggle(): boolean {
    const triggered = this.pendingDebugToggle;
    this.pendingDebugToggle = false;
    return triggered;
  }

  private resetTransientState(): void {
    this.lookYawDelta = 0;
    this.lookPitchDelta = 0;
    this.pendingJump = false;
    this.pendingInteract = false;
    this.pendingFireOrAction = false;
    this.pendingCameraModeToggle = false;
  }

  private isAnyPressed(...codes: string[]): boolean {
    for (const code of codes) {
      if (this.pressedKeys.has(code)) return true;
    }
    return false;
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const code = event.code;

    if (code === 'F3') {
      event.preventDefault();
      if (!event.repeat) {
        this.pendingDebugToggle = true;
        this.debugToggleListener?.();
      }
      return;
    }

    if (event.repeat) {
      this.pressedKeys.add(code);
      return;
    }

    this.pressedKeys.add(code);

    switch (code) {
      case 'Space':
        this.pendingJump = true;
        break;
      case 'KeyE':
        this.pendingInteract = true;
        break;
      case 'KeyF':
        this.pendingFireOrAction = true;
        break;
      case 'KeyV':
        this.pendingCameraModeToggle = true;
        break;
      case 'Escape':
      case 'KeyP':
        this.pendingPauseToggle = true;
        this.pauseToggleListener?.();
        break;
      default:
        break;
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.pressedKeys.delete(event.code);
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    if (!this.pointerLocked) {
      return;
    }
    const scale = MOUSE_RADIANS_PER_PIXEL * this.controls.mouseSensitivity;
    const invertY = this.controls.invertY ? -1 : 1;
    this.lookYawDelta -= event.movementX * scale;
    this.lookPitchDelta -= event.movementY * scale * invertY;
  };

  private readonly handleBlur = (): void => {
    this.pressedKeys.clear();
    this.resetTransientState();
  };

  private readonly handlePointerLockChange = (): void => {
    if (typeof document === 'undefined') return;
    this.pointerLocked = document.pointerLockElement !== null;
    if (!this.pointerLocked) {
      this.lookYawDelta = 0;
      this.lookPitchDelta = 0;
    }
  };

  private readonly handlePointerLockError = (): void => {
    this.pointerLocked = false;
  };
}
