import { DurableObject } from 'cloudflare:workers';
import {
  decodeReplay,
  MAX_REPLAY_BYTES,
  verifyReplay,
  type RoomServerMessage,
  type WireFormat,
} from '@thumb-war/net/core';
import type { MatchOutcome, ResultReceipt } from '@thumb-war/meta';
import type { Env } from './env.ts';
import { MAX_CONNECTS_PER_SLOT, MAX_ROOM_MESSAGES_PER_SOCKET, MAX_SDP_PER_SLOT, PAYOUT_GIVE_UP_MS, PAYOUT_RETRY_MS, ROOM_TTL_MS } from './limits.ts';
import { errorName, logError } from './log.ts';
import { SIMS } from './sim-registry.ts';
import type { MatchKind } from './anti-farm.ts';
import { type MatchReply, payoutsOn } from './player.ts';
import { isAbusiveFrame, parseFrame, toRoomMessage, VERSION_RE } from './validate.ts';

/**
 * RoomDO: one per match. Short-lived WebRTC signaling relay (bible §13.4, §14) plus the two players'
 * result submissions (/verify). Reached only through the Worker, which has already checked the
 * room token and passes the slot / format in internal headers.
 *
 * Uses the WebSocket Hibernation API so an idle room costs no duration. Every inbound message is
 * validated, counted and capped. The whole room deletes itself 15 minutes after creation
 * (friend rooms: after the guest joined).
 */

interface Meta {
  fmt: WireFormat;
  /** Match seed chosen here, so no client can choose it. Replays must carry it. */
  seed: number;
  /** When the room deletes itself, epoch ms. */
  expiresAt: number;
  friend: boolean;
  claimed: boolean;
  /** Connections accepted per slot (reconnects allowed, but bounded). */
  connects: [number, number];
  /** SDP messages relayed per slot. */
  sdps: [number, number];
  /** Sim version each slot announced, if it did. */
  versions: [string | null, string | null];
  /** Player in each slot, from the signed room token; null = anonymous. */
  players: [string | null, string | null];
}

/** What one player's object has to be told about this match, and what it answered. */
interface Report {
  playerId: string;
  opponentId: string | null;
  kind: MatchKind;
  outcome: MatchOutcome;
  done: boolean;
  receipt?: ResultReceipt;
  error?: string;
}

/** The match record. Reports go to known players; none if one account holds both slots. */
interface Final {
  /** The room id: random, used once, and the key that makes paying twice impossible. */
  matchId: string;
  status: FinalStatus;
  winner?: number;
  endedAt: number;
  /** Were payouts switched on when the match ended? */
  pay: boolean;
  /** By slot; null = anonymous. */
  reports: [Report | null, Report | null];
  /** Failed delivery rounds so far. */
  tries: number;
}

interface Attachment {
  slot: 0 | 1;
  /** Messages received on this socket. */
  n: number;
  /** Connection generation: equals meta.connects[slot] while this is the slot's live socket. */
  gen: number;
}

export interface Submission {
  slot: 0 | 1;
  matchId: string;
  /** SHA-256 hex of the exact replay bytes. */
  hash: string;
  ok: boolean;
  error?: string;
  winner?: number;
  boutWinners?: number[];
}

export type VerifyStatus = 'pending' | 'verified' | 'disputed' | 'invalid';
/** `unconfirmed`: the room expired with only one upload. */
type FinalStatus = Exclude<VerifyStatus, 'pending'> | 'unconfirmed';

export class RoomDO extends DurableObject<Env> {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    switch (url.pathname) {
      case '/init':
        return this.init(req);
      case '/claim':
        return this.claim();
      case '/ws':
        return this.handleConnect(req);
      case '/verify':
        return this.verify(req);
      default:
        return new Response('not found', { status: 404 });
    }
  }

  // ------------------------------------------------------------------ friend rooms

  /** Friend room creation (host). Fails if the id is already in use. */
  private async init(req: Request): Promise<Response> {
    const body = (await req.json().catch(() => null)) as { fmt?: unknown } | null;
    const fmt = body?.fmt;
    if (fmt !== 1 && fmt !== 3) return new Response('bad fmt', { status: 400 });
    if (await this.meta()) return new Response('exists', { status: 409 });
    await this.ctx.storage.put('meta', await this.create(fmt, true));
    return Response.json({ fmt });
  }

  /**
   * The guest slot of a friend room can be claimed exactly once. The room's clock restarts here, so a
   * friend who takes 14 minutes to open the link still gets a full match and result window.
   */
  private async claim(): Promise<Response> {
    const meta = await this.meta();
    if (!meta || !meta.friend) return new Response('no such room', { status: 404 });
    if (meta.claimed) return new Response('room full', { status: 409 });
    meta.claimed = true;
    meta.expiresAt = Date.now() + ROOM_TTL_MS;
    await this.ctx.storage.setAlarm(meta.expiresAt);
    await this.ctx.storage.put('meta', meta);
    return Response.json({ fmt: meta.fmt });
  }

  // ------------------------------------------------------------------ signaling

  private async handleConnect(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('expected websocket', { status: 426 });
    const slot = Number(req.headers.get('x-slot'));
    const fmt = Number(req.headers.get('x-fmt'));
    if ((slot !== 0 && slot !== 1) || (fmt !== 1 && fmt !== 3)) return new Response('bad internal headers', { status: 400 });

    const version = req.headers.get('x-version');
    if (version !== null && !VERSION_RE.test(version)) return new Response('bad internal headers', { status: 400 });

    let meta = await this.meta();
    // Matchmade rooms are created by their first valid connection (the token proves the matchmaker made
    // it). Friend rooms exist from /friend on, so a friend token without a room means it expired.
    if (!meta && req.headers.get('x-friend') === '1') return new Response('room expired', { status: 410 });
    if (!meta) meta = await this.create(fmt, false);
    if (meta.fmt !== fmt) return new Response('format mismatch', { status: 403 });
    if (Date.now() > meta.expiresAt) return new Response('room expired', { status: 410 });
    if (meta.connects[slot]! >= MAX_CONNECTS_PER_SLOT) return new Response('too many reconnects', { status: 429 });
    meta.connects[slot]!++;
    meta.versions[slot] = version;
    meta.players[slot] = req.headers.get('x-player');
    await this.ctx.storage.put('meta', meta);

    // A reconnect replaces the slot's previous socket. Stale sockets are also ignored by
    // generation, so correctness never depends on the close reaching the old client.
    for (const old of this.ctx.getWebSockets(tag(slot))) {
      send(old, { t: 'error', code: 'replaced' });
      old.close(4000, 'replaced');
    }

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server, [tag(slot)]);
    server.serializeAttachment({ slot, n: 0, gen: meta.connects[slot]! } satisfies Attachment);

    const other = (1 - slot) as 0 | 1;
    // Different sim versions would desync, so stop before WebRTC even starts.
    const theirs = meta.versions[other];
    if (version !== null && theirs && theirs !== version) {
      for (const ws of [server, ...this.live(other, meta)]) {
        send(ws, { t: 'error', code: 'version_mismatch' });
        ws.close(4002, 'version mismatch');
      }
      return new Response(null, { status: 101, webSocket: client });
    }
    const peerPresent = this.live(other, meta).length > 0;
    send(server, { t: 'joined', slot, fmt: meta.fmt, seed: meta.seed, peerPresent });
    // Deliver an SDP the other side sent before we arrived.
    const pending = await this.ctx.storage.get<{ kind: 'offer' | 'answer'; sdp: string }>(`pending:${slot}`);
    if (pending) {
      send(server, { t: 'sdp', kind: pending.kind, sdp: pending.sdp });
      await this.ctx.storage.delete(`pending:${slot}`);
    }
    for (const ws of this.live(other, meta)) send(ws, { t: 'peer', present: true });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const att = ws.deserializeAttachment() as Attachment | null;
    if (!att) return ws.close(1011, 'no state');
    att.n++;
    ws.serializeAttachment(att);
    if (att.n > MAX_ROOM_MESSAGES_PER_SOCKET) return ws.close(1008, 'message limit');
    if (isAbusiveFrame(raw)) return ws.close(1009, 'frame too large');
    const meta = await this.meta();
    if (!meta) return ws.close(1011, 'room gone');
    if (att.gen !== meta.connects[att.slot]) return ws.close(4000, 'replaced');

    const msg = toRoomMessage(parseFrame(raw));
    if (!msg) {
      send(ws, { t: 'error', code: 'bad_message' });
      return;
    }
    const other = (1 - att.slot) as 0 | 1;
    if (msg.t === 'bye') return ws.close(1000, 'bye');

    if (msg.t === 'sdp') {
      // Slot 0 offers, slot 1 answers: nobody can inject the other side's description.
      if ((msg.kind === 'offer') !== (att.slot === 0)) {
        send(ws, { t: 'error', code: 'wrong_role' });
        return;
      }
      if (meta.sdps[att.slot]! >= MAX_SDP_PER_SLOT) return ws.close(1008, 'sdp limit');
      meta.sdps[att.slot]!++;
      await this.ctx.storage.put('meta', meta);
      const peers = this.live(other, meta);
      if (peers.length === 0) await this.ctx.storage.put(`pending:${other}`, { kind: msg.kind, sdp: msg.sdp });
      for (const p of peers) send(p, msg satisfies RoomServerMessage);
      return;
    }
    // Trickled ICE (optional path).
    for (const p of this.live(other, meta)) send(p, msg);
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    const att = ws.deserializeAttachment() as Attachment | null;
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, 'closed');
    } catch {
      /* already closed */
    }
    const meta = await this.meta();
    if (!att || !meta || att.gen !== meta.connects[att.slot]) return; // a replaced socket leaving is not news
    for (const p of this.live((1 - att.slot) as 0 | 1, meta)) send(p, { t: 'peer', present: false });
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws, 1011);
  }

  // ------------------------------------------------------------------ results (/verify)

  private async verify(req: Request): Promise<Response> {
    const slot = Number(req.headers.get('x-slot'));
    const matchId = req.headers.get('x-room');
    if ((slot !== 0 && slot !== 1) || !matchId) return new Response('bad internal headers', { status: 400 });
    // Everything slow comes first. From the check below to the final put there are only storage
    // awaits, which block other requests to this object, so two uploads can't both be "the first".
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.length > MAX_REPLAY_BYTES) return Response.json({ error: 'too large' }, { status: 413 });
    const hash = await sha256Hex(bytes);

    const meta = await this.meta();
    if (!meta) return Response.json({ error: 'no such room' }, { status: 404 });
    const other = await this.ctx.storage.get<Submission>(`result:${1 - slot}`);
    const earlier = await this.ctx.storage.get<Submission>(`result:${slot}`);
    if (earlier) {
      // The same bytes again (lost response, or asking how it ended) are answered from the record,
      // without simulating. Anything else can't replace what the slot already said.
      return earlier.hash === hash ? verdict(earlier, other, await this.deliver()) : Response.json({ error: 'already submitted' }, { status: 409 });
    }

    // Too late: the room may already have recorded this player as not having answered.
    if (Date.now() > meta.expiresAt) return Response.json({ error: 'room expired' }, { status: 410 });

    const sub: Submission = { slot, matchId, hash, ...judge(bytes, meta) };
    // An invalid submission still uses up the slot's one attempt.
    // Result and match record go in as one write, so a crash can't keep one without the other.
    const status = combine(sub, other);
    await this.ctx.storage.put({
      [`result:${slot}`]: sub,
      ...(status === 'pending' ? {} : { final: record(matchId, status, meta, payoutsOn(this.env), sub.winner) }),
    });
    return verdict(sub, other, await this.deliver());
  }

  /**
   * Tells each player's object how the match ended (which pays them, if payouts are on) until both
   * have answered; safe to call any number of times. PlayerDO recognises the match id, so a report
   * whose answer was lost doesn't count or pay twice. If one fails, an alarm tries again; if this
   * object dies half way, the room's expiry alarm does.
   */
  private async deliver(): Promise<Final | undefined> {
    const meta = await this.meta();
    const before = await this.ctx.storage.get<Final>('final');
    if (!meta || !before || !undelivered(before)) return before;
    const replies = await Promise.all(before.reports.map((r) => (!r || r.done ? null : this.send(r, before, meta))));

    // Re-read: another call may have finished while we were waiting.
    const final = (await this.ctx.storage.get<Final>('final')) ?? before;
    for (const [i, reply] of replies.entries()) {
      const r = final.reports[i];
      if (reply && r && !r.done) Object.assign(r, reply);
    }
    if (undelivered(final)) {
      await this.ctx.storage.setAlarm(Date.now() + Math.min(PAYOUT_RETRY_MS * 2 ** final.tries++, 3_600_000));
    }
    await this.ctx.storage.put('final', final);
    return final;
  }

  private async send(r: Report, { matchId, endedAt, pay }: Final, meta: Meta): Promise<MatchReply> {
    try {
      return await this.env.PLAYER.get(this.env.PLAYER.idFromName(r.playerId)).recordMatch({
        matchId, endedAt, pay,
        mode: meta.friend ? 'friend' : 'quick',
        format: meta.fmt,
        kind: r.kind,
        outcome: r.outcome,
        opponentId: r.opponentId,
      });
    } catch (err) {
      logError('payout', errorName(err));
      return { done: false, error: 'UNAVAILABLE' };
    }
  }

  // ------------------------------------------------------------------ lifecycle

  async alarm(): Promise<void> {
    const meta = await this.meta();
    const expired = !meta || Date.now() >= meta.expiresAt;
    if (meta && expired) await this.closeUnanswered(meta);
    const final = await this.deliver();
    if (final && undelivered(final)) {
      if (Date.now() - final.endedAt < PAYOUT_GIVE_UP_MS) return; // deliver set the next alarm
      logError('payout', 'gave up');
    }
    if (!expired) return this.ctx.storage.setAlarm(meta.expiresAt); // this was only a retry
    for (const ws of this.ctx.getWebSockets()) ws.close(1001, 'room expired');
    await this.ctx.storage.deleteAll();
  }

  /** One upload and no answer by the end: record who answered and who didn't. */
  private async closeUnanswered(meta: Meta): Promise<void> {
    if (await this.ctx.storage.get('final')) return;
    const [a, b] = [await this.ctx.storage.get<Submission>('result:0'), await this.ctx.storage.get<Submission>('result:1')];
    const only = a ?? b;
    if (only) await this.ctx.storage.put('final', record(only.matchId, 'unconfirmed', meta, false, undefined, only.slot));
  }

  /** The slot's current socket (at most one), ignoring replaced ones that haven't closed yet. */
  private live(slot: 0 | 1, meta: Meta): WebSocket[] {
    return this.ctx.getWebSockets(tag(slot)).filter((w) => (w.deserializeAttachment() as Attachment | null)?.gen === meta.connects[slot]);
  }

  private meta(): Promise<Meta | undefined> {
    return this.ctx.storage.get<Meta>('meta');
  }

  /** New room state with its deletion alarm set. The caller stores it, together with its own changes. */
  private async create(fmt: WireFormat, friend: boolean): Promise<Meta> {
    const meta: Meta = {
      fmt,
      seed: crypto.getRandomValues(new Uint32Array(1))[0]!,
      expiresAt: Date.now() + ROOM_TTL_MS,
      friend,
      claimed: false,
      connects: [0, 0],
      sdps: [0, 0],
      versions: [null, null],
      players: [null, null],
    };
    await this.ctx.storage.setAlarm(meta.expiresAt);
    return meta;
  }
}

/**
 * Decides one submission from its bytes alone. Cost is bounded: at most MAX_REPLAY_BYTES, 3 bouts and
 * sim.maxFrames per bout, once per slot. A sim that throws on hostile input is an invalid replay.
 */
function judge(bytes: Uint8Array, meta: Meta): Pick<Submission, 'ok' | 'error' | 'winner' | 'boutWinners'> {
  const fail = (error: string) => ({ ok: false, error });
  const decoded = decodeReplay(bytes);
  if (!decoded.ok) return fail(decoded.error);
  const { replay } = decoded;
  if (replay.format !== meta.fmt) return fail('format mismatch');
  if (replay.seed !== meta.seed) return fail('seed mismatch');
  const sim = SIMS.find((s) => s.simVersion === replay.simVersion);
  if (!sim) return fail('unknown sim version');
  try {
    const v = verifyReplay(sim, replay);
    return v.ok ? { ok: true, winner: v.match.winner, boutWinners: v.match.boutWinners } : fail(v.error);
  } catch (err) {
    logError('verify', `simulation error ${errorName(err)}`);
    return fail('simulation error');
  }
}

function record(matchId: string, status: FinalStatus, meta: Meta, pay: boolean, winner?: number, onlyUploader?: 0 | 1): Final {
  const [a, b] = meta.players;
  const report = (slot: 0 | 1): Report | null => {
    const playerId = meta.players[slot];
    if (!playerId || a === b) return null;
    return {
      playerId,
      opponentId: meta.players[1 - slot]!,
      kind: status === 'unconfirmed' && slot !== onlyUploader ? 'withheld' : status,
      outcome: winner === slot + 1 ? 'win' : winner === 2 - slot ? 'loss' : 'draw', // only read for verified matches
      done: false,
    };
  };
  return { matchId, status, ...(status === 'verified' ? { winner } : {}), endedAt: Date.now(), pay, reports: [report(0), report(1)], tries: 0 };
}

const undelivered = (f: Final): boolean => f.reports.some((r) => r && !r.done);

/** The answer to an upload; also what repeating the same upload returns. Each player sees only their own reward. */
function verdict(sub: Submission, other: Submission | undefined, final: Final | undefined): Response {
  const status = combine(sub, other);
  const body: Record<string, unknown> = { status };
  if (!sub.ok) body.error = sub.error;
  if (status === 'verified') {
    body.winner = sub.winner;
    body.boutWinners = sub.boutWinners;
    const mine = final?.reports[sub.slot];
    if (mine?.opponentId) body.reward = mine.receipt ?? { [mine.done ? 'error' : 'pending']: mine.done ? mine.error : true };
  }
  return Response.json(body, { status: sub.ok ? 200 : 422 });
}

/** Both players must submit byte-identical replays that verify. */
export function combine(mine: Submission, other: Submission | undefined): VerifyStatus {
  if (!other) return 'pending';
  if (!mine.ok || !other.ok) return mine.ok || other.ok ? 'disputed' : 'invalid';
  return mine.hash === other.hash ? 'verified' : 'disputed';
}

const tag = (slot: 0 | 1) => `s${slot}`;

function send(ws: WebSocket, msg: RoomServerMessage): void {
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    /* socket closing */
  }
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...d].map((x) => x.toString(16).padStart(2, '0')).join('');
}
