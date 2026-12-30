import { describe, expect, it, vi } from 'vitest';

import { EventBus } from '@/engine/EventBus';

describe('EventBus', () => {
  it('subscribes and emits payloads to a single listener', () => {
    const bus = new EventBus();
    const handler = vi.fn();

    bus.on('engine:state_changed', handler);
    bus.emit('engine:state_changed', { from: 'booting', to: 'loading' });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ from: 'booting', to: 'loading' });
  });

  it('invokes multiple listeners synchronously in registration order', () => {
    const bus = new EventBus();
    const callOrder: string[] = [];

    bus.on('engine:state_changed', () => callOrder.push('first'));
    bus.on('engine:state_changed', () => callOrder.push('second'));
    bus.on('engine:state_changed', () => callOrder.push('third'));

    bus.emit('engine:state_changed', { from: 'loading', to: 'running' });

    expect(callOrder).toEqual(['first', 'second', 'third']);
  });

  it('removes only the unsubscribed listener even when same function is registered twice', () => {
    const bus = new EventBus();
    const sharedHandler = vi.fn();
    const otherHandler = vi.fn();

    const unsubFirst = bus.on('render:context_lost', sharedHandler);
    bus.on('render:context_lost', otherHandler);
    bus.on('render:context_lost', sharedHandler);

    expect(bus.getListenerCount('render:context_lost')).toBe(3);

    unsubFirst();
    // Calling unsubscribe a second time must be a safe no-op.
    unsubFirst();

    expect(bus.getListenerCount('render:context_lost')).toBe(2);

    bus.emit('render:context_lost', { timestampMs: 100 });

    expect(sharedHandler).toHaveBeenCalledTimes(1);
    expect(otherHandler).toHaveBeenCalledTimes(1);
  });

  it('keeps listener iteration safe when unsubscribing during emit', () => {
    const bus = new EventBus();
    const callOrder: string[] = [];

    const unsubA = bus.on('engine:state_changed', () => {
      callOrder.push('A');
      unsubA();
    });
    bus.on('engine:state_changed', () => {
      callOrder.push('B');
    });

    bus.emit('engine:state_changed', { from: 'running', to: 'paused' });
    bus.emit('engine:state_changed', { from: 'paused', to: 'running' });

    expect(callOrder).toEqual(['A', 'B', 'B']);
    expect(bus.getListenerCount('engine:state_changed')).toBe(1);
  });

  it('clears all listeners across event types and leaves no leaks', () => {
    const bus = new EventBus();
    const stateHandler = vi.fn();
    const renderHandler = vi.fn();

    bus.on('engine:state_changed', stateHandler);
    bus.on('render:context_lost', renderHandler);

    expect(bus.getListenerCount()).toBe(2);

    bus.clear();

    expect(bus.getListenerCount()).toBe(0);
    expect(bus.getListenerCount('engine:state_changed')).toBe(0);
    expect(bus.getListenerCount('render:context_lost')).toBe(0);

    bus.emit('engine:state_changed', { from: 'running', to: 'disposed' });
    bus.emit('render:context_lost', { timestampMs: 200 });

    expect(stateHandler).not.toHaveBeenCalled();
    expect(renderHandler).not.toHaveBeenCalled();
  });

  it('supports toggling debug logging without breaking emissions', () => {
    const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    const bus = new EventBus({ debug: false });
    const handler = vi.fn();

    bus.on('render:context_lost', handler);
    bus.emit('render:context_lost', { timestampMs: 300 });
    expect(debugSpy).not.toHaveBeenCalled();

    bus.setDebug(true);
    bus.emit('render:context_lost', { timestampMs: 400 });
    expect(debugSpy).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledTimes(2);

    debugSpy.mockRestore();
  });
});
