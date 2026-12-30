import { CHUNK_SIZE_M } from '@/lib/constants';
import { quatIdentity, vec3 } from '@/lib/math';
import type { ChunkCoord, ChunkKey, DistrictId, Vec3 } from '@/types/engine';
import type { ISceneManager } from '@/types/modules';

import type { EventBus } from './EventBus';
import type { BodyTransform, PhysicsEngine } from './PhysicsEngine';

export const TEST_CUBE_BODY_ID = 'test_cube';
export const GROUND_PLANE_BODY_ID = 'ground_plane';
export const TEST_CUBE_SPAWN_POS: Readonly<Vec3> = { x: 0, y: 5, z: 0 };
export const TEST_CUBE_HALF_EXTENTS: Readonly<Vec3> = { x: 0.5, y: 0.5, z: 0.5 };

const ORIGIN_CHUNK: ChunkCoord = { cx: 4, cz: 4 };

function toChunkKey(chunk: ChunkCoord): ChunkKey {
  return `${chunk.cx}_${chunk.cz}`;
}

export class SceneManager implements ISceneManager {
  readonly id = 'scene';

  private readonly physics: PhysicsEngine;
  private readonly eventBus: EventBus;
  private readonly loadedChunks = new Map<ChunkKey, ChunkCoord>();

  private testCubeTransform: BodyTransform = {
    position: vec3(TEST_CUBE_SPAWN_POS.x, TEST_CUBE_SPAWN_POS.y, TEST_CUBE_SPAWN_POS.z),
    rotation: quatIdentity(),
  };

  constructor(physics: PhysicsEngine, eventBus: EventBus) {
    this.physics = physics;
    this.eventBus = eventBus;
  }

  init(): void {
    this.physics.spawnGroundPlane(CHUNK_SIZE_M, GROUND_PLANE_BODY_ID);
    this.physics.spawnDynamicBox(TEST_CUBE_BODY_ID, TEST_CUBE_SPAWN_POS, {
      halfExtents: {
        x: TEST_CUBE_HALF_EXTENTS.x,
        y: TEST_CUBE_HALF_EXTENTS.y,
        z: TEST_CUBE_HALF_EXTENTS.z,
      },
      restitution: 0.0,
      friction: 0.7,
    });

    this.testCubeTransform = {
      position: vec3(TEST_CUBE_SPAWN_POS.x, TEST_CUBE_SPAWN_POS.y, TEST_CUBE_SPAWN_POS.z),
      rotation: quatIdentity(),
    };

    const originKey = toChunkKey(ORIGIN_CHUNK);
    this.loadedChunks.set(originKey, { ...ORIGIN_CHUNK });
    this.eventBus.emit('chunk:loaded', {
      chunk: { ...ORIGIN_CHUNK },
      district: this.getDistrictAt({ x: 0, y: 0, z: 0 }),
    });
  }

  dispose(): void {
    this.physics.removeBody(TEST_CUBE_BODY_ID);
    this.physics.removeBody(GROUND_PLANE_BODY_ID);

    for (const chunk of this.loadedChunks.values()) {
      this.eventBus.emit('chunk:unloaded', { chunk: { ...chunk } });
    }
    this.loadedChunks.clear();
  }

  syncFromPhysics(): void {
    const transform = this.physics.getBodyTransform(TEST_CUBE_BODY_ID);
    if (!transform) return;

    this.testCubeTransform.position.x = transform.position.x;
    this.testCubeTransform.position.y = transform.position.y;
    this.testCubeTransform.position.z = transform.position.z;

    this.testCubeTransform.rotation.x = transform.rotation.x;
    this.testCubeTransform.rotation.y = transform.rotation.y;
    this.testCubeTransform.rotation.z = transform.rotation.z;
    this.testCubeTransform.rotation.w = transform.rotation.w;
  }

  getTestCubeTransform(): Readonly<BodyTransform> {
    return this.testCubeTransform;
  }

  getGroundPlaneSize(): number {
    return CHUNK_SIZE_M;
  }

  updateStreaming(_playerPos: Vec3): ChunkCoord[] {
    return this.getLoadedChunks();
  }

  isChunkLoaded(chunk: ChunkCoord): boolean {
    return this.loadedChunks.has(toChunkKey(chunk));
  }

  getLoadedChunks(): ChunkCoord[] {
    return Array.from(this.loadedChunks.values(), (c) => ({ ...c }));
  }

  getDistrictAt(position: Vec3): DistrictId {
    if (position.x < 0 && position.z < 0) return 'harborfront';
    if (position.x >= 0 && position.z < 0) return 'sunridge_hills';
    if (position.x < 0 && position.z >= 0) return 'industrial_flats';
    return 'downtown';
  }
}
