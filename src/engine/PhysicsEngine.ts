import {
  CHUNK_SIZE_M,
  COLLISION_FILTER,
  COLLISION_LAYER,
  GRAVITY,
  packCollisionGroups,
} from '@/lib/constants';
import { createLogger } from '@/lib/logger';
import type { ChunkCoord, ChunkKey, Quat, Vec3 } from '@/types/engine';
import type { IPhysicsEngine } from '@/types/modules';

type RapierModule = typeof import('@dimforge/rapier3d-compat');
type RapierWorld = import('@dimforge/rapier3d-compat').World;
type RapierRigidBody = import('@dimforge/rapier3d-compat').RigidBody;
type RapierCollider = import('@dimforge/rapier3d-compat').Collider;

export interface BodyTransform {
  position: Vec3;
  rotation: Quat;
}

export interface SpawnDynamicBoxOptions {
  halfExtents?: Vec3;
  mass?: number;
  restitution?: number;
  friction?: number;
  collisionGroups?: number;
}

const DEFAULT_HALF_EXTENTS: Readonly<Vec3> = { x: 0.5, y: 0.5, z: 0.5 };
const log = createLogger('PhysicsEngine');

function toChunkKey(chunk: ChunkCoord): ChunkKey {
  return `${chunk.cx}_${chunk.cz}`;
}

export class PhysicsEngine implements IPhysicsEngine {
  readonly id = 'physics';

  private rapier: RapierModule | null = null;
  private world: RapierWorld | null = null;
  private initPromise: Promise<void> | null = null;
  private disposed = false;

  private readonly bodyHandles = new Map<string, RapierRigidBody>();
  private readonly colliderHandles = new Map<string, RapierCollider>();
  private readonly chunkColliders = new Map<ChunkKey, RapierRigidBody[]>();

  private lastPhysicsStepMs = 0;

  get isInitialized(): boolean {
    return this.world !== null && !this.disposed;
  }

  get activeBodyCount(): number {
    return this.world?.bodies.len() ?? 0;
  }

  get activeColliderCount(): number {
    return this.world?.colliders.len() ?? 0;
  }

  get physicsStepMs(): number {
    return this.lastPhysicsStepMs;
  }

  async init(): Promise<void> {
    if (this.world !== null && !this.disposed) {
      return;
    }
    if (this.initPromise !== null) {
      return this.initPromise;
    }

    this.disposed = false;
    this.initPromise = this.initializeWasm();
    try {
      await this.initPromise;
    } catch (error) {
      this.initPromise = null;
      throw error;
    }
  }

  private async initializeWasm(): Promise<void> {
    const rapierModule = await import('@dimforge/rapier3d-compat');
    await rapierModule.init();

    // Abort safely if dispose() ran while WASM was initializing.
    if (this.disposed) {
      return;
    }

    const world = new rapierModule.World({
      x: GRAVITY.x,
      y: GRAVITY.y,
      z: GRAVITY.z,
    });
    world.integrationParameters.numSolverIterations = 4;

    this.rapier = rapierModule;
    this.world = world;
    log.info('Rapier 3D WASM world initialized');
  }

  step(fixedDt: number): void {
    if (!this.world || this.disposed) {
      return;
    }

    const startMs = typeof performance !== 'undefined' ? performance.now() : 0;
    this.world.timestep = fixedDt;
    this.world.step();
    const endMs = typeof performance !== 'undefined' ? performance.now() : 0;
    this.lastPhysicsStepMs = Math.max(0, endMs - startMs);
  }

  spawnGroundPlane(sizeM: number = CHUNK_SIZE_M, id = 'ground_plane'): void {
    const rapier = this.requireRapier();
    const world = this.requireWorld();

    if (this.bodyHandles.has(id)) {
      this.removeBody(id);
    }

    const halfSize = sizeM / 2;
    const thicknessHalf = 0.5;

    const bodyDesc = rapier.RigidBodyDesc.fixed().setTranslation(0, -thicknessHalf, 0);
    const body = world.createRigidBody(bodyDesc);

    const colliderDesc = rapier.ColliderDesc.cuboid(halfSize, thicknessHalf, halfSize)
      .setFriction(0.8)
      .setRestitution(0.0)
      .setCollisionGroups(
        packCollisionGroups(COLLISION_LAYER.STATIC_WORLD, COLLISION_FILTER.STATIC_WORLD)
      );

    const collider = world.createCollider(colliderDesc, body);
    this.bodyHandles.set(id, body);
    this.colliderHandles.set(id, collider);
  }

  spawnDynamicBox(
    id: string,
    position: Vec3,
    options?: SpawnDynamicBoxOptions
  ): void {
    const rapier = this.requireRapier();
    const world = this.requireWorld();

    if (this.bodyHandles.has(id)) {
      this.removeBody(id);
    }

    const halfExtents = options?.halfExtents ?? DEFAULT_HALF_EXTENTS;
    const collisionGroups =
      options?.collisionGroups ??
      packCollisionGroups(COLLISION_LAYER.VEHICLE, COLLISION_FILTER.VEHICLE);

    const bodyDesc = rapier.RigidBodyDesc.dynamic()
      .setTranslation(position.x, position.y, position.z)
      .setCanSleep(true);
    const body = world.createRigidBody(bodyDesc);

    const colliderDesc = rapier.ColliderDesc.cuboid(
      halfExtents.x,
      halfExtents.y,
      halfExtents.z
    )
      .setRestitution(options?.restitution ?? 0.0)
      .setFriction(options?.friction ?? 0.7)
      .setCollisionGroups(collisionGroups);

    if (options?.mass !== undefined) {
      colliderDesc.setMass(options.mass);
    }

    const collider = world.createCollider(colliderDesc, body);
    this.bodyHandles.set(id, body);
    this.colliderHandles.set(id, collider);
  }

  getBodyTransform(id: string): BodyTransform | null {
    const body = this.bodyHandles.get(id);
    if (!body || !this.world || this.disposed) {
      return null;
    }

    const t = body.translation();
    const r = body.rotation();
    return {
      position: { x: t.x, y: t.y, z: t.z },
      rotation: { x: r.x, y: r.y, z: r.z, w: r.w },
    };
  }

  removeBody(id: string): boolean {
    const body = this.bodyHandles.get(id);
    if (!body) {
      return false;
    }
    this.bodyHandles.delete(id);
    this.colliderHandles.delete(id);
    if (this.world && !this.disposed) {
      this.world.removeRigidBody(body);
    }
    return true;
  }

  registerChunkColliders(chunk: ChunkCoord, _descriptor: unknown): void {
    const key = toChunkKey(chunk);
    if (!this.chunkColliders.has(key)) {
      this.chunkColliders.set(key, []);
    }
  }

  unregisterChunkColliders(chunk: ChunkCoord): void {
    const key = toChunkKey(chunk);
    const bodies = this.chunkColliders.get(key);
    if (!bodies) return;

    if (this.world && !this.disposed) {
      for (const body of bodies) {
        this.world.removeRigidBody(body);
      }
    }
    this.chunkColliders.delete(key);
  }

  raycast(
    origin: Vec3,
    direction: Vec3,
    maxDist: number,
    groupMask: number
  ): {
    hit: boolean;
    distance: number;
    point: Vec3;
    normal: Vec3;
    colliderId?: string;
  } {
    if (!this.rapier || !this.world || this.disposed) {
      return {
        hit: false,
        distance: maxDist,
        point: { x: 0, y: 0, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
      };
    }

    const ray = new this.rapier.Ray(origin, direction);
    const result = this.world.castRayAndGetNormal(ray, maxDist, true, undefined, groupMask);
    if (!result) {
      return {
        hit: false,
        distance: maxDist,
        point: { x: 0, y: 0, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
      };
    }

    const hitPoint = ray.pointAt(result.timeOfImpact);
    let colliderId: string | undefined;
    for (const [id, collider] of this.colliderHandles.entries()) {
      if (collider.handle === result.collider.handle) {
        colliderId = id;
        break;
      }
    }

    return {
      hit: true,
      distance: result.timeOfImpact,
      point: { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z },
      normal: { x: result.normal.x, y: result.normal.y, z: result.normal.z },
      ...(colliderId !== undefined ? { colliderId } : {}),
    };
  }

  dispose(): void {
    this.disposed = true;
    this.initPromise = null;
    this.bodyHandles.clear();
    this.colliderHandles.clear();
    this.chunkColliders.clear();
    this.lastPhysicsStepMs = 0;

    if (this.world) {
      try {
        this.world.free();
      } catch (error) {
        log.warn('Error freeing Rapier world during dispose', error);
      }
      this.world = null;
    }
    this.rapier = null;
  }

  private requireRapier(): RapierModule {
    if (!this.rapier || this.disposed) {
      throw new Error('PhysicsEngine is not initialized. Call init() first.');
    }
    return this.rapier;
  }

  private requireWorld(): RapierWorld {
    if (!this.world || this.disposed) {
      throw new Error('PhysicsEngine world is not available.');
    }
    return this.world;
  }
}
