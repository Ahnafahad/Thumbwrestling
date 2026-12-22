import { DurableObject } from 'cloudflare:workers';
import type { MatchmakerServerMessage, QueuePreference, WireFormat } from '@thumb-war/net/core';
import type { Env } from './env.ts';
import {
  BAND_SIZE, JOIN_DEADLINE_MS, MAX_QUEUE, MAX_QUEUE_MESSAGES_PER_SOCKET, MAX_QUEUE_PER_CLIENT, MAX_WAIT_MS,
  MIN_ALARM_GAP_MS, OFFER_OTHER_AFTER_MS, WIDEN_EVERY_MS,
} from './limits.ts';
import { errorName, logError } from './log.ts';
import { mintToken, newRoomId } from './token.ts';
import { isAbusiveFrame, parseFrame, toMatchmakerMessage } from './validate.ts';

/**
 * MatchmakerDO (bible §4.9, §13.4): Quick Match queues Bo1 / Bo3, with "Any" joining both, matched
 * within trophy bands that widen with waiting time. One global instance (idFromName('global')) is
 * plenty for launch scale; shard by region later if needed.
 *
 * Queue state lives in each socket's attachment, so it survives hibernation. The alarm is set for
 * the next moment something can change (a band widening enough for two waiters, the 10 s "try the
 * other format" offer, the wait limit), not on a fixed tick: every alarm costs a request, a stored
 * row and awake time.
 * Per player: 1 upgrade + 1 join (+ 1 optional switch) inbound; the match message closes the socket.
 */

interface Waiting {
  state: 'new' | 'queued' | 'matched';
  n: number;
  /** Keyed hash of the client address (client-key.ts), for the per-client cap. */
  c: string;
  /** Sim version the client announced ('' if none). Only equal versions are matched. */
  v: string;
  connectedAt: number;
  /** Player id and trophies from the player's ticket (absent: anonymous, unpaid play). */
  p?: string;
  ticketTrophies?: number;
  pref?: QueuePreference;
  trophies?: number;
  joinedAt?: number;
  offered?: boolean;
}

interface Entry {
  ws: WebSocket;
  w: Waiting;
}

export class MatchmakerDO extends DurableObject<Env> {
  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('expected websocket', { status: 426 });
    const now = Date.now();
    const c = req.headers.get('x-client') ?? '';
    let open = 0;
    let mine = 0;
    for (const { ws, w } of this.sockets()) {
      if (w.state === 'new' && now - w.connectedAt >= JOIN_DEADLINE_MS) {
        ws.close(1008, 'join timeout');
        continue;
      }
      open++;
      if (w.c === c) mine++;
    }
    if (mine >= MAX_QUEUE_PER_CLIENT) return new Response('too many connections', { status: 429 });
    if (open >= MAX_QUEUE) return new Response('busy', { status: 503 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    const p = req.headers.get('x-player') ?? undefined;
    save(pair[1], {
      state: 'new', n: 0, c, v: req.headers.get('x-version') ?? '', connectedAt: now,
      p, ticketTrophies: p ? Number(req.headers.get('x-trophies')) : undefined,
    });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const w = ws.deserializeAttachment() as Waiting | null;
    if (!w) return ws.close(1011, 'no state');
    w.n++;
    save(ws, w);
    if (w.n > MAX_QUEUE_MESSAGES_PER_SOCKET) return ws.close(1008, 'message limit');
    if (isAbusiveFrame(raw)) return ws.close(1009, 'frame too large');
    const msg = toMatchmakerMessage(parseFrame(raw));
    if (!msg) return send(ws, { t: 'error', code: 'bad_message' });

    const now = Date.now();
    if (msg.t === 'join') {
      if (w.state !== 'new') return send(ws, { t: 'error', code: 'already_joined' });
      Object.assign(w, { state: 'queued', pref: msg.pref, trophies: w.ticketTrophies ?? msg.trophies, joinedAt: now, offered: false });
    } else {
      if (w.state !== 'queued') return send(ws, { t: 'error', code: 'not_queued' });
      w.pref = msg.pref;
    }
    save(ws, w);
    send(ws, { t: 'queued', pref: msg.pref });

    const me: Entry = { ws, w };
    const others = this.queued().filter((e) => e.ws !== ws);
    if (await this.tryMatch(me, others, now)) return;
    let wake = ownDeadline(w);
    for (const o of others) wake = Math.min(wake, pairReadyAt(w, o.w));
    await this.wakeAt(wake, now);
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    // One snapshot for the whole pass: tryMatch marks its entries, so nobody is picked twice.
    const queue = this.queued().sort((a, b) => a.w.joinedAt! - b.w.joinedAt!);
    for (const e of queue) {
      if (e.w.state !== 'queued') continue;
      if (now - e.w.joinedAt! >= MAX_WAIT_MS) {
        e.w.state = 'matched'; // out of the running for the rest of this pass
        save(e.ws, e.w);
        e.ws.close(1000, 'timeout');
        continue;
      }
      if (await this.tryMatch(e, queue, now)) continue;
      if (!e.w.offered && e.w.pref !== 'any' && now - e.w.joinedAt! >= OFFER_OTHER_AFTER_MS) {
        e.w.offered = true;
        save(e.ws, e.w);
        send(e.ws, { t: 'offerOther', pref: e.w.pref === 'bo1' ? 'bo3' : 'bo1' });
      }
    }
    const left = queue.filter((e) => e.w.state === 'queued');
    let wake = Infinity;
    for (const [i, a] of left.entries()) {
      wake = Math.min(wake, ownDeadline(a.w));
      for (let j = i + 1; j < left.length; j++) wake = Math.min(wake, pairReadyAt(a.w, left[j]!.w));
    }
    await this.wakeAt(wake, now);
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

  /** Makes sure an alarm fires at `at` or earlier. An earlier one stays, so steady joins can't keep postponing it. */
  private async wakeAt(at: number, now: number): Promise<void> {
    if (at === Infinity) return;
    const current = await this.ctx.storage.getAlarm();
    const wanted = Math.max(at, now + MIN_ALARM_GAP_MS);
    if (current === null || wanted < current) await this.ctx.storage.setAlarm(wanted);
  }

  /** Sockets that are still open (a closing one can linger in getWebSockets). */
  private sockets(): Entry[] {
    const out: Entry[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      const w = ws.deserializeAttachment() as Waiting | null;
      if (w) out.push({ ws, w });
    }
    return out;
  }

  private queued(): Entry[] {
    return this.sockets().filter((e) => e.w.state === 'queued');
  }

  /** Best opponent for `me`: compatible format, within the widened band, closest trophies, then longest wait. */
  private async tryMatch(me: Entry, queue: Entry[], now: number): Promise<boolean> {
    let best: { e: Entry; fmt: WireFormat; diff: number } | null = null;
    for (const e of queue) {
      if (e.ws === me.ws || e.w.state !== 'queued' || pairReadyAt(me.w, e.w) > now) continue;
      const diff = Math.abs(me.w.trophies! - e.w.trophies!);
      if (!best || diff < best.diff || (diff === best.diff && e.w.joinedAt! < best.e.w.joinedAt!)) {
        best = { e, fmt: compatibleFormat(me.w.pref!, e.w.pref!)!, diff };
      }
    }
    if (!best) return false;
    // Take both out of the queue before the first await, so no other event can match them again.
    const { fmt } = best;
    // The longer waiter offers (slot 0).
    const pair = best.e.w.joinedAt! <= me.w.joinedAt! ? [best.e, me] : [me, best.e];
    for (const { ws, w } of pair) {
      w.state = 'matched';
      save(ws, w);
    }
    try {
      const room = newRoomId();
      const tokens = await Promise.all(([0, 1] as const).map((s) => mintToken(this.env.ROOM_SECRET, { r: room, s, f: fmt, p: pair[s]!.w.p })));
      for (const [i, { ws }] of pair.entries()) {
        send(ws, { t: 'match', room, token: tokens[i]!, slot: i as 0 | 1, fmt });
        ws.close(1000, 'matched');
      }
    } catch (err) {
      logError('matchmaker', `mint failed ${errorName(err)}`);
      for (const { ws } of pair) ws.close(1011, 'internal');
    }
    return true;
  }
}

/** When this waiter needs attention on its own: the other-format offer, then the wait limit. */
function ownDeadline(w: Waiting): number {
  return w.joinedAt! + (!w.offered && w.pref !== 'any' ? OFFER_OTHER_AFTER_MS : MAX_WAIT_MS);
}

/**
 * When two waiters may be matched: tolerance is 1 band, plus 1 per WIDEN_EVERY_MS the longer waiter
 * has waited. Infinity if they never can (format, sim version, or the same player twice).
 */
function pairReadyAt(a: Waiting, b: Waiting): number {
  if (a.p !== undefined && a.p === b.p) return Infinity;
  if (a.v !== b.v || !compatibleFormat(a.pref!, b.pref!)) return Infinity;
  const gap = Math.abs(band(a.trophies!) - band(b.trophies!));
  return Math.min(a.joinedAt!, b.joinedAt!) + Math.max(0, gap - 1) * WIDEN_EVERY_MS;
}

function save(ws: WebSocket, w: Waiting): void {
  ws.serializeAttachment(w);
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
