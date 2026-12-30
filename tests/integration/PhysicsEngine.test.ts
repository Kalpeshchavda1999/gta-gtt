import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PhysicsEngine } from '@/engine/PhysicsEngine';
import { COLLISION_LAYER, FIXED_DT, packCollisionGroups } from '@/lib/constants';

describe('PhysicsEngine (headless Rapier WASM)', () => {
  let physics: PhysicsEngine;

  beforeEach(async () => {
    physics = new PhysicsEngine();
    await physics.init();
  });

  afterEach(() => {
    physics.dispose();
  });

  it('initializes Rapier WASM idempotently', async () => {
    expect(physics.isInitialized).toBe(true);
    await physics.init();
    await Promise.all([physics.init(), physics.init()]);
    expect(physics.isInitialized).toBe(true);
  });

  it('drops a unit cube from y=5 and rests at y ≈ 0.50 ± 0.02 after 180 ticks', () => {
    physics.spawnGroundPlane(200, 'ground_plane');
    physics.spawnDynamicBox('test_cube', { x: 0, y: 5, z: 0 });

    expect(physics.activeBodyCount).toBe(2);
    expect(physics.activeColliderCount).toBe(2);

    for (let i = 0; i < 180; i += 1) {
      physics.step(FIXED_DT);
    }

    const transform = physics.getBodyTransform('test_cube');
    expect(transform).not.toBeNull();
    expect(transform?.position.y).toBeCloseTo(0.5, 1);
    expect(Math.abs((transform?.position.y ?? 0) - 0.5)).toBeLessThanOrEqual(0.02);
    expect(physics.physicsStepMs).toBeGreaterThanOrEqual(0);
  });

  it('supports raycasting against the static ground plane', () => {
    physics.spawnGroundPlane(200, 'ground_plane');
    physics.step(FIXED_DT);

    const hit = physics.raycast(
      { x: 0, y: 5, z: 0 },
      { x: 0, y: -1, z: 0 },
      20,
      packCollisionGroups(COLLISION_LAYER.PROJECTILE, COLLISION_LAYER.STATIC_WORLD)
    );

    expect(hit.hit).toBe(true);
    expect(hit.distance).toBeCloseTo(5.0, 2);
    expect(hit.colliderId).toBe('ground_plane');
    expect(hit.normal.y).toBeCloseTo(1, 3);
  });

  it('removes bodies cleanly and reports accurate counts', () => {
    physics.spawnGroundPlane(200, 'ground_plane');
    physics.spawnDynamicBox('box_1', { x: 2, y: 3, z: 0 });

    expect(physics.activeBodyCount).toBe(2);
    expect(physics.removeBody('box_1')).toBe(true);
    expect(physics.removeBody('box_1')).toBe(false);
    expect(physics.activeBodyCount).toBe(1);
    expect(physics.getBodyTransform('box_1')).toBeNull();
  });

  it('frees the Rapier world cleanly on dispose() without throwing', () => {
    physics.spawnGroundPlane(200, 'ground_plane');
    physics.spawnDynamicBox('test_cube', { x: 0, y: 5, z: 0 });

    expect(() => physics.dispose()).not.toThrow();
    expect(physics.isInitialized).toBe(false);
    expect(physics.activeBodyCount).toBe(0);
    expect(physics.activeColliderCount).toBe(0);
    expect(physics.getBodyTransform('test_cube')).toBeNull();

    // Repeated dispose() and step() after dispose must be safe no-ops.
    expect(() => physics.step(FIXED_DT)).not.toThrow();
    expect(() => physics.dispose()).not.toThrow();
  });
});
