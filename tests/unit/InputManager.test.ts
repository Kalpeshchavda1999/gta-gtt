// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InputManager } from '@/engine/InputManager';

function dispatchKey(type: 'keydown' | 'keyup', code: string, repeat = false): void {
  window.dispatchEvent(new KeyboardEvent(type, { code, repeat, bubbles: true }));
}

function setPointerLockElement(el: Element | null): void {
  Object.defineProperty(document, 'pointerLockElement', {
    configurable: true,
    value: el,
  });
  document.dispatchEvent(new Event('pointerlockchange'));
}

function dispatchMouseMove(movementX: number, movementY: number): void {
  const event = new MouseEvent('mousemove', { bubbles: true });
  Object.defineProperty(event, 'movementX', { value: movementX });
  Object.defineProperty(event, 'movementY', { value: movementY });
  window.dispatchEvent(event);
}

describe('InputManager', () => {
  let input: InputManager;

  beforeEach(() => {
    input = new InputManager();
    input.init();
  });

  afterEach(() => {
    setPointerLockElement(null);
    input.dispose();
  });

  it('tracks simultaneous keys and normalizes diagonal movement', () => {
    dispatchKey('keydown', 'KeyW');
    dispatchKey('keydown', 'KeyD');
    dispatchKey('keydown', 'ShiftLeft');

    const snapshot = input.consumeInput(100);

    const expected = Math.SQRT1_2;
    expect(snapshot.moveX).toBeCloseTo(expected, 5);
    expect(snapshot.moveZ).toBeCloseTo(expected, 5);
    expect(Math.hypot(snapshot.moveX, snapshot.moveZ)).toBeCloseTo(1, 5);
    expect(snapshot.sprint).toBe(true);
    expect(Object.isFrozen(snapshot)).toBe(true);
  });

  it('cancels opposing movement keys to zero', () => {
    dispatchKey('keydown', 'KeyA');
    dispatchKey('keydown', 'KeyD');
    dispatchKey('keydown', 'KeyW');
    dispatchKey('keydown', 'KeyS');

    const snapshot = input.consumeInput(100);

    expect(snapshot.moveX).toBe(0);
    expect(snapshot.moveZ).toBe(0);
    expect(snapshot.brake).toBe(true);
  });

  it('increments seq monotonically on consumeInput()', () => {
    const first = input.consumeInput(10);
    const second = input.consumeInput(26);
    const third = input.consumeInput(42);

    expect(first.seq).toBe(1);
    expect(second.seq).toBe(2);
    expect(third.seq).toBe(3);
    expect(first.timestampMs).toBe(10);
    expect(second.timestampMs).toBe(26);
    expect(third.timestampMs).toBe(42);
  });

  it('accumulates mouse look deltas while pointer-locked and resets them after consume', () => {
    const canvas = document.createElement('canvas');
    setPointerLockElement(canvas);

    dispatchMouseMove(100, -50);
    dispatchMouseMove(20, 10);

    const first = input.consumeInput(100);
    expect(first.lookYawDelta).not.toBe(0);
    expect(first.lookPitchDelta).not.toBe(0);

    const second = input.consumeInput(116);
    expect(second.lookYawDelta).toBe(0);
    expect(second.lookPitchDelta).toBe(0);
  });

  it('ignores mouse look deltas when pointer lock is inactive', () => {
    setPointerLockElement(null);
    dispatchMouseMove(120, 60);

    const snapshot = input.consumeInput(100);
    expect(snapshot.lookYawDelta).toBe(0);
    expect(snapshot.lookPitchDelta).toBe(0);
  });

  it('ignores key auto-repeat for edge-triggered actions', () => {
    const onPause = vi.fn();
    const onDebug = vi.fn();
    input.setPauseToggleListener(onPause);
    input.setDebugToggleListener(onDebug);

    // Initial presses trigger edge flags & callbacks.
    dispatchKey('keydown', 'KeyE', false);
    dispatchKey('keydown', 'KeyF', false);
    dispatchKey('keydown', 'KeyV', false);
    dispatchKey('keydown', 'KeyP', false);
    dispatchKey('keydown', 'F3', false);

    const first = input.consumeInput(100);
    expect(first.interact).toBe(true);
    expect(first.fireOrAction).toBe(true);
    expect(first.cameraModeToggle).toBe(true);
    expect(input.consumePauseToggle()).toBe(true);
    expect(input.consumeDebugToggle()).toBe(true);
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(onDebug).toHaveBeenCalledTimes(1);

    // Auto-repeat events must NOT re-trigger edge actions.
    dispatchKey('keydown', 'KeyE', true);
    dispatchKey('keydown', 'KeyF', true);
    dispatchKey('keydown', 'KeyV', true);
    dispatchKey('keydown', 'KeyP', true);
    dispatchKey('keydown', 'F3', true);

    const second = input.consumeInput(150);
    expect(second.interact).toBe(false);
    expect(second.fireOrAction).toBe(false);
    expect(second.cameraModeToggle).toBe(false);
    expect(input.consumePauseToggle()).toBe(false);
    expect(input.consumeDebugToggle()).toBe(false);
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(onDebug).toHaveBeenCalledTimes(1);
  });

  it('detaches all listeners and clears state on dispose()', () => {
    const onDebug = vi.fn();
    const onPause = vi.fn();
    input.setDebugToggleListener(onDebug);
    input.setPauseToggleListener(onPause);

    dispatchKey('keydown', 'KeyW');
    input.dispose();

    // Events fired after dispose must not mutate state or invoke callbacks.
    dispatchKey('keydown', 'KeyD');
    dispatchKey('keydown', 'KeyE');
    dispatchKey('keydown', 'F3');
    dispatchKey('keydown', 'Escape');

    const snapshot = input.consumeInput(200);
    expect(snapshot.moveX).toBe(0);
    expect(snapshot.moveZ).toBe(0);
    expect(snapshot.interact).toBe(false);
    expect(onDebug).not.toHaveBeenCalled();
    expect(onPause).not.toHaveBeenCalled();
  });

  it('clears held keys on window blur', () => {
    dispatchKey('keydown', 'KeyW');
    dispatchKey('keydown', 'ShiftLeft');

    window.dispatchEvent(new Event('blur'));

    const snapshot = input.consumeInput(200);
    expect(snapshot.moveZ).toBe(0);
    expect(snapshot.sprint).toBe(false);
  });

  it('handles rejected or throwing requestPointerLock safely', () => {
    const rejectingEl = document.createElement('div');
    rejectingEl.requestPointerLock = () => Promise.reject(new Error('not a user gesture'));
    expect(() => input.requestPointerLock(rejectingEl)).not.toThrow();

    const throwingEl = document.createElement('div');
    throwingEl.requestPointerLock = () => {
      throw new Error('sync rejection');
    };
    expect(() => input.requestPointerLock(throwingEl)).not.toThrow();
  });
});
