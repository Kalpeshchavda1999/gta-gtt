import type { IGameNetwork } from '@/types/network';

import { LocalLoopbackNetwork } from './LocalLoopbackNetwork';

export type SupportedNetworkMode = 'local_loopback';

export function createNetwork(_mode: SupportedNetworkMode = 'local_loopback'): IGameNetwork {
  return new LocalLoopbackNetwork();
}
