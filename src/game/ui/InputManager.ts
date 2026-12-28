import type { InputState } from '../core/GameTypes';
import { clamp } from '../../utils/math';

export class InputManager {
  private keys = new Set<string>();
  private jumpEdge = false;
  private interactEdge = false;
  private dropEdge = false;
  private recoverEdge = false;
  private pauseCallbacks: Array<() => void> = [];
  private perfCallbacks: Array<() => void> = [];

  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Touch inputs populated by MobileControls
  private touchMoveX = 0;
  private touchMoveY = 0;
  private tiltSteerX = 0;
  private touchSprint = false;
  private touchBoost = false;
  private touchHandbrake = false;
  private touchDrift = false;
  private touchHorn = false;
  private touchDropHeld = false;

  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  onPause(cb: () => void): () => void {
    this.pauseCallbacks.push(cb);
    return () => {
      this.pauseCallbacks = this.pauseCallbacks.filter((c) => c !== cb);
    };
  }

  onTogglePerf(cb: () => void): () => void {
    this.perfCallbacks.push(cb);
    return () => {
      this.perfCallbacks = this.perfCallbacks.filter((c) => c !== cb);
    };
  }

  setTouchMove(x: number, y: number): void {
    this.touchMoveX = clamp(x, -1, 1);
    this.touchMoveY = clamp(y, -1, 1);
  }

  setTouchSteer(x: number): void {
    this.touchMoveX = clamp(x, -1, 1);
  }

  setTouchThrottle(y: number): void {
    this.touchMoveY = clamp(y, -1, 1);
  }

  setTiltSteer(x: number): void {
    this.tiltSteerX = clamp(x, -1, 1);
  }

  addTouchLook(dx: number, dy: number): void {
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  }

  setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  setTouchBoost(active: boolean): void {
    this.touchBoost = active;
  }

  triggerJump(): void {
    this.jumpEdge = true;
  }

  triggerInteract(): void {
    this.interactEdge = true;
  }

  triggerRecover(): void {
    this.recoverEdge = true;
  }

  setTouchHandbrake(active: boolean): void {
    this.touchHandbrake = active;
  }

  setTouchDrift(active: boolean): void {
    this.touchDrift = active;
  }

  setTouchHorn(active: boolean): void {
    this.touchHorn = active;
  }

  setTouchDrop(held: boolean): void {
    if (held && !this.touchDropHeld) {
      this.dropEdge = true;
    }
    this.touchDropHeld = held;
  }

  consumeState(): InputState {
    let kbX = 0;
    let kbY = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kbY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbY -= 1;

    const moveX = clamp(kbX + this.touchMoveX + this.tiltSteerX, -1, 1);
    const moveY = clamp(kbY + this.touchMoveY, -1, 1);

    const state: InputState = {
      moveX,
      moveY,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
      sprint:
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.touchSprint ||
        this.touchBoost,
      jumpPressed: this.jumpEdge,
      interactPressed: this.interactEdge,
      dropPressed: this.dropEdge,
      dropHeld: this.keys.has('KeyG') || this.touchDropHeld,
      handbrake: this.keys.has('Space') || this.touchHandbrake || this.touchDrift,
      hornHeld: this.keys.has('KeyH') || this.touchHorn,
      recoverPressed: this.recoverEdge,
    };

    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.jumpEdge = false;
    this.interactEdge = false;
    this.dropEdge = false;
    this.recoverEdge = false;

    return state;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') {
      this.pauseCallbacks.forEach((cb) => cb());
      return;
    }
    if (e.code === 'F3') {
      e.preventDefault();
      this.perfCallbacks.forEach((cb) => cb());
      return;
    }

    if (!e.repeat) {
      if (e.code === 'Space') this.jumpEdge = true;
      if (e.code === 'KeyE') this.interactEdge = true;
      if (e.code === 'KeyG') this.dropEdge = true;
      if (e.code === 'KeyR') this.recoverEdge = true;
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.draggingLook = false;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (document.pointerLockElement === this.canvas) {
      this.lookDeltaX += e.movementX;
      this.lookDeltaY += e.movementY;
      return;
    }
    if (this.draggingLook && e.pointerType !== 'touch') {
      this.lookDeltaX += e.clientX - this.lastPointerX;
      this.lookDeltaY += e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onPointerUp = (): void => {
    this.draggingLook = false;
  };

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
  }
}
