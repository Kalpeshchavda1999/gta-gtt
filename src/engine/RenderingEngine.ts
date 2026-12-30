import { Quaternion } from 'three';

import { clamp, lerp, quatIdentity, vec3 } from '@/lib/math';
import type { Quat, Vec3 } from '@/types/engine';
import type { IRenderingEngine } from '@/types/modules';
import type { CookieSettingsV1 } from '@/types/storage';

import type { EventBus } from './EventBus';
import type { BodyTransform } from './PhysicsEngine';
import type { SceneManager } from './SceneManager';

const DEFAULT_GRAPHICS: CookieSettingsV1['graphics'] = {
  preset: 'medium',
  shadowQuality: 'medium',
  drawDistanceScale: 1.0,
  antialiasing: true,
};

export class RenderingEngine implements IRenderingEngine {
  readonly id = 'rendering';

  private readonly sceneManager: SceneManager;
  private readonly eventBus: EventBus;

  private interpolationAlpha = 0;
  private contextLost = false;
  private graphicsSettings: CookieSettingsV1['graphics'] = { ...DEFAULT_GRAPHICS };

  // Pre-allocated mutable transforms to avoid per-frame GC allocations.
  private readonly prevCubePosition: Vec3 = vec3(0, 5, 0);
  private readonly prevCubeRotation: Quaternion = new Quaternion(0, 0, 0, 1);
  private readonly currCubeRotation: Quaternion = new Quaternion(0, 0, 0, 1);
  private readonly interpCubeRotation: Quaternion = new Quaternion(0, 0, 0, 1);

  private readonly testCubeTransformRef: BodyTransform = {
    position: vec3(0, 5, 0),
    rotation: quatIdentity(),
  };

  constructor(sceneManager: SceneManager, eventBus: EventBus) {
    this.sceneManager = sceneManager;
    this.eventBus = eventBus;
  }

  init(): void {
    this.interpolationAlpha = 0;
    this.contextLost = false;
    this.snapToCurrent();
  }

  dispose(): void {
    this.interpolationAlpha = 0;
    this.contextLost = false;
  }

  get isContextLost(): boolean {
    return this.contextLost;
  }

  getAlpha(): number {
    return this.interpolationAlpha;
  }

  getGraphicsSettings(): Readonly<CookieSettingsV1['graphics']> {
    return this.graphicsSettings;
  }

  applyGraphicsSettings(settings: CookieSettingsV1['graphics']): void {
    this.graphicsSettings = { ...settings };
  }

  notifyContextLost(): void {
    this.contextLost = true;
    const timestampMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.eventBus.emit('render:context_lost', { timestampMs });
  }

  notifyContextRestored(): void {
    this.contextLost = false;
  }

  snapToCurrent(): void {
    const current = this.sceneManager.getTestCubeTransform();

    this.prevCubePosition.x = current.position.x;
    this.prevCubePosition.y = current.position.y;
    this.prevCubePosition.z = current.position.z;
    this.prevCubeRotation.set(
      current.rotation.x,
      current.rotation.y,
      current.rotation.z,
      current.rotation.w
    );

    this.testCubeTransformRef.position.x = current.position.x;
    this.testCubeTransformRef.position.y = current.position.y;
    this.testCubeTransformRef.position.z = current.position.z;
    this.copyQuat(current.rotation, this.testCubeTransformRef.rotation);
  }

  capturePreviousTransforms(): void {
    const current = this.sceneManager.getTestCubeTransform();
    this.prevCubePosition.x = current.position.x;
    this.prevCubePosition.y = current.position.y;
    this.prevCubePosition.z = current.position.z;
    this.prevCubeRotation.set(
      current.rotation.x,
      current.rotation.y,
      current.rotation.z,
      current.rotation.w
    );
  }

  syncTransforms(alpha: number): void {
    const safeAlpha = clamp(alpha, 0, 1);
    this.interpolationAlpha = safeAlpha;

    const current = this.sceneManager.getTestCubeTransform();
    this.testCubeTransformRef.position.x = lerp(
      this.prevCubePosition.x,
      current.position.x,
      safeAlpha
    );
    this.testCubeTransformRef.position.y = lerp(
      this.prevCubePosition.y,
      current.position.y,
      safeAlpha
    );
    this.testCubeTransformRef.position.z = lerp(
      this.prevCubePosition.z,
      current.position.z,
      safeAlpha
    );

    this.currCubeRotation.set(
      current.rotation.x,
      current.rotation.y,
      current.rotation.z,
      current.rotation.w
    );
    this.interpCubeRotation.slerpQuaternions(
      this.prevCubeRotation,
      this.currCubeRotation,
      safeAlpha
    );

    this.testCubeTransformRef.rotation.x = this.interpCubeRotation.x;
    this.testCubeTransformRef.rotation.y = this.interpCubeRotation.y;
    this.testCubeTransformRef.rotation.z = this.interpCubeRotation.z;
    this.testCubeTransformRef.rotation.w = this.interpCubeRotation.w;
  }

  getTestCubeTransformRef(): Readonly<BodyTransform> {
    return this.testCubeTransformRef;
  }

  private copyQuat(src: Quat, dst: Quat): void {
    dst.x = src.x;
    dst.y = src.y;
    dst.z = src.z;
    dst.w = src.w;
  }
}
