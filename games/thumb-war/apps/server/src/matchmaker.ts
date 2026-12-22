import { DurableObject } from 'cloudflare:workers';
import type { MatchmakerServerMessage, QueuePreference, WireFormat } from '@thumb-war/net/core';
import type { Env } from './env.ts';
import { mintToken, newRoomId } from './token.ts';
import { parseFrame, toMatchmakerMessage } from './validate.ts';

/**
 * MatchmakerDO (bible §4.9, §13.4): Quick Match queues Bo1 / Bo3, with "Any" joining both, matched
 * within trophy bands that widen with waiting time. One global instance (idFromName('global')) is
 * plenty for launch scale; shard by region later if needed.
 *
 * Queue state lives in each socket's attachment, so it survives hibernation. A 2 s alarm runs only
 * while somebody is waiting (band widening and the 10 s "try the other format" offer).
 * Per player: 1 upgrade + 1 join (+ 1 optional switch) inbound; the match message closes the socket.
 */

interface Waiting {
  state: 'new' | 'queued' | 'matched';
  n: number;
  pref?: QueuePreference;
  trophies?: number;
  joinedAt?: number;
  offered?: boolean;
}

export const BAND_SIZE = 100; // trophies per band [TUNE]
export const WIDEN_EVERY_MS = 5_000; // +1 band of tolerance per 5 s waited [TUNE]
export const OFFER_OTHER_AFTER_MS = 10_000; // bible §4.9
export const ALARM_EVERY_MS = 2_000;
export const MAX_QUEUE = 500;
export const MAX_MESSAGES_PER_SOCKET = 6;
/** Stale waiters are dropped (the client shows the bot offer at 20 s, C18, and can rejoin). */
export const MAX_WAIT_MS = 120_000;

export class MatchmakerDO extends DurableObject<Env> {
  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('expected websocket', { status: 426 });
    if (this.ctx.getWebSockets().length >= MAX_QUEUE) return new Response('busy', { status: 503 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ state: 'new', n: 0 } satisfies Waiting);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const w = ws.deserializeAttachment() as Waiting | null;
    if (!w) return ws.close(1011, 'no state');
    w.n++;
    ws.serializeAttachment(w);
    if (w.n > MAX_MESSAGES_PER_SOCKET) return ws.close(1008, 'message limit');
    const msg = toMatchmakerMessage(parseFrame(raw));
    if (!msg) return send(ws, { t: 'error', code: 'bad_message' });

    if (msg.t === 'join') {
      if (w.state !== 'new') return send(ws, { t: 'error', code: 'already_joined' });
      Object.assign(w, { state: 'queued', pref: msg.pref, trophies: msg.trophies, joinedAt: Date.now(), offered: false });
      ws.serializeAttachment(w);
      send(ws, { t: 'queued', pref: msg.pref });
    } else {
      if (w.state !== 'queued') return send(ws, { t: 'error', code: 'not_queued' });
      w.pref = msg.pref;
      ws.serializeAttachment(w);
      send(ws, { t: 'queued', pref: msg.pref });
    }
    if (!(await this.tryMatch(ws, w, Date.now())) && (await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + ALARM_EVERY_MS);
    }
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    const queued = this.queued().sort((a, b) => a.w.joinedAt! - b.w.joinedAt!);
    for (const { ws } of queued) {
      const cur = ws.deserializeAttachment() as Waiting;
      if (cur.state !== 'queued') continue;
      if (now - cur.joinedAt! > MAX_WAIT_MS) {
        ws.close(1000, 'timeout');
        continue;
      }
      if (await this.tryMatch(ws, cur, now)) continue;
      if (!cur.offered && cur.pref !== 'any' && now - cur.joinedAt! >= OFFER_OTHER_AFTER_MS) {
        cur.offered = true;
        ws.serializeAttachment(cur);
        send(ws, { t: 'offerOther', pref: cur.pref === 'bo1' ? 'bo3' : 'bo1' });
      }
    }
    if (this.queued().length > 0) await this.ctx.storage.setAlarm(Date.now() + ALARM_EVERY_MS);
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, 'closed');
    } catch {
      /* already closed */
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws, 1011);
  }

  private queued(): { ws: WebSocket; w: Waiting }[] {
    const out: { ws: WebSocket; w: Waiting }[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      const w = ws.deserializeAttachment() as Waiting | null;
      if (w?.state === 'queued') out.push({ ws, w });
    }
    return out;
  }

  /** Best opponent for `me`: compatible format, within the widened band, closest trophies, then longest wait. */
  private async tryMatch(ws: WebSocket, me: Waiting, now: number): Promise<boolean> {
    let best: { ws: WebSocket; w: Waiting; fmt: WireFormat; diff: number } | null = null;
    for (const c of this.queued()) {
      if (c.ws === ws) continue;
      const fmt = compatibleFormat(me.pref!, c.w.pref!);
      if (!fmt) continue;
      const wait = Math.max(now - me.joinedAt!, now - c.w.joinedAt!);
      const tolerance = 1 + Math.floor(wait / WIDEN_EVERY_MS);
      if (Math.abs(band(me.trophies!) - band(c.w.trophies!)) > tolerance) continue;
      const diff = Math.abs(me.trophies! - c.w.trophies!);
      if (!best || diff < best.diff || (diff === best.diff && c.w.joinedAt! < best.w.joinedAt!)) best = { ...c, fmt, diff };
    }
    if (!best) return false;
    // The longer waiter offers (slot 0).
    const [first, second] = best.w.joinedAt! <= me.joinedAt! ? [best.ws, ws] : [ws, best.ws];
    const room = newRoomId();
    const tokens = await Promise.all([
      mintToken(this.env.ROOM_SECRET, { r: room, s: 0, f: best.fmt }),
      mintToken(this.env.ROOM_SECRET, { r: room, s: 1, f: best.fmt }),
    ]);
    for (const [i, sock] of [first, second].entries()) {
      const w = sock.deserializeAttachment() as Waiting;
      w.state = 'matched';
      sock.serializeAttachment(w);
      send(sock, { t: 'match', room, token: tokens[i]!, slot: i as 0 | 1, fmt: best.fmt });
      sock.close(1000, 'matched');
    }
    return true;
  }
}

export function band(trophies: number): number {
  return Math.floor(trophies / BAND_SIZE);
}

/** bo1+bo1 → 1, bo3+bo3 → 3, any+X → X, any+any → 1 (the shorter format) [TUNE]. */
export function compatibleFormat(a: QueuePreference, b: QueuePreference): WireFormat | null {
  if (a === 'any' && b === 'any') return 1;
  if (a === 'any') return b === 'bo1' ? 1 : 3;
  if (b === 'any') return a === 'bo1' ? 1 : 3;
  return a === b ? (a === 'bo1' ? 1 : 3) : null;
}

function send(ws: WebSocket, msg: MatchmakerServerMessage): void {
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    /* socket closing */
  }
}
