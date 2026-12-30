import { createLogger, type Logger } from '@/lib/logger';
import type { IGameEventMap } from '@/types/events';
import type { IEventBus } from '@/types/modules';

type AnyHandler = (payload: unknown) => void;

interface ListenerEntry {
  readonly handler: AnyHandler;
}

export interface EventBusOptions {
  debug?: boolean;
}

export class EventBus implements IEventBus {
  private readonly listeners = new Map<keyof IGameEventMap, Set<ListenerEntry>>();
  private readonly log: Logger;
  private debugEnabled: boolean;

  constructor(options?: EventBusOptions) {
    this.debugEnabled = options?.debug ?? false;
    this.log = createLogger('EventBus', {
      level: this.debugEnabled ? 'debug' : 'warn',
      enabled: true,
    });
  }

  setDebug(enabled: boolean): void {
    this.debugEnabled = enabled;
    this.log.setLevel(enabled ? 'debug' : 'warn');
  }

  on<K extends keyof IGameEventMap>(
    type: K,
    handler: (payload: IGameEventMap[K]) => void
  ): () => void {
    let bucket = this.listeners.get(type);
    if (!bucket) {
      bucket = new Set<ListenerEntry>();
      this.listeners.set(type, bucket);
    }

    const entry: ListenerEntry = {
      handler: handler as AnyHandler,
    };
    bucket.add(entry);

    let removed = false;
    return () => {
      if (removed) return;
      removed = true;
      const current = this.listeners.get(type);
      if (!current) return;
      current.delete(entry);
      if (current.size === 0) {
        this.listeners.delete(type);
      }
    };
  }

  emit<K extends keyof IGameEventMap>(type: K, payload: IGameEventMap[K]): void {
    if (this.debugEnabled) {
      this.log.debug(`emit ${type}`, payload);
    }

    const bucket = this.listeners.get(type);
    if (!bucket || bucket.size === 0) return;

    // Snapshot listeners so synchronous unsubscribe/subscribe during emit stays safe.
    const snapshot = Array.from(bucket);
    for (const entry of snapshot) {
      entry.handler(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }

  getListenerCount<K extends keyof IGameEventMap>(type?: K): number {
    if (type !== undefined) {
      return this.listeners.get(type)?.size ?? 0;
    }
    let total = 0;
    for (const bucket of this.listeners.values()) {
      total += bucket.size;
    }
    return total;
  }
}
