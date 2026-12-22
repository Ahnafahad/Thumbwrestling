// Shared helpers for the hardening, drill and load tests. Everything talks to a local Miniflare only.
import type { Miniflare } from 'miniflare';
import { encodeReplay } from '@thumb-war/net/core';
import { createMockSim } from '../../../packages/net/test/mock-sim.ts';
import { Client } from './worker.ts';

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let ipCounter = 0;
export const freshIp = () => `10.${(++ipCounter >> 16) & 255}.${(ipCounter >> 8) & 255}.${ipCounter & 255}`;

export type HttpInit = RequestInit & { ip?: string };

export class Api {
  requests = 0;
  constructor(readonly mf: Miniflare) {}
  async http(path: string, init: HttpInit = {}) {
    this.requests++;
    const { ip, ...rest } = init;
    const headers = new Headers(rest.headers);
    headers.set('CF-Connecting-IP', ip ?? freshIp());
    return this.mf.dispatchFetch(`http://localhost${path}`, { ...rest, headers } as any);
  }
  async ws(path: string, init: HttpInit = {}): Promise<Client> {
    const headers = new Headers(init.headers);
    headers.set('Upgrade', 'websocket');
    const res = await this.http(path, { ...init, headers });
    if (!res.webSocket) throw new Error(`no websocket: ${res.status} ${await res.text()}`);
    return new Client(res.webSocket as unknown as WebSocket);
  }
  verify(token: string, body: Uint8Array) {
    return this.http('/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Length': String(body.length) },
      body: body as Uint8Array<ArrayBuffer>,
    });
  }
  async createFriend(fmt: 1 | 3 = 1): Promise<any> {
    return (await this.http('/friend', { method: 'POST', body: JSON.stringify({ fmt }) })).json();
  }
  /** Friend room with both slots claimed. */
  async friendRoom(fmt: 1 | 3 = 1): Promise<{ host: any; guest: any }> {
    const host = await this.createFriend(fmt);
    const guest = await (await this.http(`/friend/${host.room}/join`, { method: 'POST' })).json();
    return { host, guest };
  }
  room(t: { room: string; token: string }, extra = '') {
    return this.ws(`/room/${t.room}?token=${encodeURIComponent(t.token)}${extra}`);
  }
  async seededRoom(fmt: 1 | 3 = 1) {
    const r = await this.friendRoom(fmt);
    const h = await this.room(r.host);
    const seed = (await h.next()).seed as number;
    h.ws.close();
    return { ...r, seed };
  }
}

const sim = createMockSim(600);
/** A complete, valid match won by player 1. `variant` gives a different but equally valid match. */
export function replay(seed: number, opts: { fmt?: 1 | 3; variant?: number; style?: number } = {}): Uint8Array {
  const { fmt = 1, variant = 0, style = 0 } = opts;
  const bouts = [];
  for (let b = 0; b < (fmt === 1 ? 1 : 2); b++) {
    let s = sim.init({ seed, styleP1: style, styleP2: 0, bout: b });
    const p1: number[] = [];
    const p2: number[] = [];
    while (!sim.outcome(s)) {
      const f = sim.frame(s);
      const a = f % 3 === 0 ? 0x2e : 0;
      const c = variant > 0 && f === variant ? 0x22 : 0;
      p1.push(a);
      p2.push(c);
      s = sim.step(s, a, c);
    }
    bouts.push({ p1: Uint8Array.from(p1), p2: Uint8Array.from(p2) });
  }
  return encodeReplay({ simVersion: sim.simVersion, format: fmt, seed, styleP1: style, styleP2: 0, bouts });
}
