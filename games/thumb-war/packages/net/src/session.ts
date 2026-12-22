import { decodePacket, encodePacket, MAX_INPUTS_PER_PACKET } from './packet.ts';
import type { BoutOutcome, BoutParams, FrameInput, SimLike } from './simlike.ts';
import { NO_INPUT } from './simlike.ts';
import type { Clock, Transport } from './transport.ts';

/**
 * GGPO-style rollback session for one bout between two peers (bible §14, rollback-netcode skill).
 *
 * The host calls `tick(localInput)` once per 60 Hz frame from its fixed-timestep accumulator.
 * Each tick: drain the transport, roll back and re-simulate if a remote input contradicts the
 * prediction, publish checksums for newly confirmed frames, then advance one frame unless the
 * session must stall (prediction window full) or skip (time sync), and send one packet.
 *
 * - Local input delay D (default 2, adaptive 1–3 from RTT); remote inputs predicted as NO_INPUT
 *   (inputs are sparse gesture events, so "nothing new" is the best guess).
 * - At most `maxRollback` (8) frames are ever predicted; beyond that the session stalls.
 * - Time sync: a peer that runs ahead skips at most 1 tick in 50 (≤ 2% slowdown).
 * - Every 30 frames the checksum of the confirmed state is exchanged; a mismatch ends the
 *   session with status 'desynced' (both replays should then be uploaded for diagnosis).
 * - No packets for `disconnectTimeoutMs` (3 s) → 'disconnected'. The sim freezes on its own
 *   meanwhile, because the prediction window fills up.
 */

export type SessionStatus = 'running' | 'reconnecting' | 'disconnected' | 'desynced' | 'finished';

export interface SessionOptions<S> {
  sim: SimLike<S>;
  params: BoutParams;
  /** Which player this peer controls. */
  localPlayer: 1 | 2;
  transport: Transport;
  clock: Clock;
  /** Initial local input delay in frames (default 2). */
  inputDelay?: number;
  /** Adapt the delay within [1, 3] to the measured RTT (default true). */
  adaptiveDelay?: boolean;
  maxRollback?: number;
  checksumInterval?: number;
  disconnectTimeoutMs?: number;
  /** Silence after which status reads 'reconnecting' (UI overlay). */
  interruptedAfterMs?: number;
}

export interface SessionStats {
  /** rollbackHistogram[d] = number of ticks whose rollback re-simulated d frames (d = 0: no rollback). */
  rollbackHistogram: number[];
  framesResimulated: number;
  stallTicks: number;
  syncSkips: number;
  packetsSent: number;
  packetsReceived: number;
  invalidPackets: number;
  /** A remote resent a different value for an input it had already sent: protocol violation. */
  inputConflicts: number;
  checksumsCompared: number;
  rttMs: number;
  inputDelay: number;
  inputDelayChanges: number;
  maxPredicted: number;
  bytesSent: number;
}

export interface TickResult {
  advanced: boolean;
  rolledBack: number;
  stalled: boolean;
  skippedForSync: boolean;
}

interface Snapshot {
  frame: number;
  bytes: Uint8Array;
  checksum: number;
}

const DELAY_MIN = 1;
const DELAY_MAX = 3;
const SYNC_SKIP_EVERY = 50; // ≤ 2% slowdown
const NO_ECHO = 0xffff;
/** Remote inputs further than this past the confirmed frame are ignored (bounded memory). */
const MAX_REMOTE_LOOKAHEAD = 64;
const MAX_PENDING_LOCAL = 4;
/** Ticks without the remote's ack advancing before we resend from its gap. */
const GAP_FILL_AFTER_TICKS = 4;

export class RollbackSession<S> {
  readonly sim: SimLike<S>;
  readonly localPlayer: 1 | 2;
  readonly maxRollback: number;
  readonly checksumInterval: number;

  private readonly transport: Transport;
  private readonly clock: Clock;
  private readonly params: BoutParams;
  private readonly adaptive: boolean;
  private readonly disconnectTimeoutMs: number;
  private readonly interruptedAfterMs: number;

  private live: S;
  private frameNo = 0;
  private statusValue: SessionStatus = 'running';
  private outcomeValue: BoutOutcome | null = null;
  private desyncFrameValue = -1;

  private readonly local: number[] = [];
  private nextLocal: number;
  private readonly pendingLocal: number[] = [];
  private delay: number;

  private readonly remote: (number | undefined)[] = [];
  /** Remote input value the current simulation used for each frame (real or predicted). */
  private readonly used: number[] = [];
  private remoteContig = -1;
  /** Highest frame of our inputs the remote has acknowledged. */
  private remoteAck = -1;
  private firstMismatch = Number.POSITIVE_INFINITY;

  private readonly snaps: (Snapshot | undefined)[];

  private readonly localChecksums = new Map<number, number>();
  private readonly remoteChecksums = new Map<number, number>();
  private nextChecksumFrame: number;
  private lastLocalChecksum: { frame: number; value: number } | null = null;

  private lastRecvAt: number;
  private lastRemoteSendTime = 0;
  private lastRemoteSendAt = 0;
  private haveEcho = false;
  private rttSamples = 0;
  private localLead = 0;
  private remoteLead = 0;
  private ticksSinceSkip = 0;
  private tickCount = 0;
  private ackAdvancedAtTick = 0;

  readonly stats: SessionStats;

  constructor(opts: SessionOptions<S>) {
    this.sim = opts.sim;
    this.params = opts.params;
    this.localPlayer = opts.localPlayer;
    this.transport = opts.transport;
    this.clock = opts.clock;
    this.maxRollback = opts.maxRollback ?? 8;
    this.checksumInterval = opts.checksumInterval ?? 30;
    this.adaptive = opts.adaptiveDelay ?? true;
    this.disconnectTimeoutMs = opts.disconnectTimeoutMs ?? 3000;
    this.interruptedAfterMs = opts.interruptedAfterMs ?? 500;
    this.delay = clampDelay(opts.inputDelay ?? 2);
    this.nextChecksumFrame = this.checksumInterval;
    this.snaps = new Array(this.maxRollback + 2);
    this.stats = {
      rollbackHistogram: new Array(this.maxRollback + 1).fill(0),
      framesResimulated: 0,
      stallTicks: 0,
      syncSkips: 0,
      packetsSent: 0,
      packetsReceived: 0,
      invalidPackets: 0,
      inputConflicts: 0,
      checksumsCompared: 0,
      rttMs: 0,
      inputDelay: this.delay,
      inputDelayChanges: 0,
      maxPredicted: 0,
      bytesSent: 0,
    };

    this.live = this.sim.init(this.params);
    if (this.sim.frame(this.live) !== 0) throw new Error('sim.init must return frame 0');
    for (let f = 0; f < this.delay; f++) this.local.push(NO_INPUT);
    this.nextLocal = this.delay;
    this.saveSnapshot();
    this.lastRecvAt = this.clock.now();
  }

  // ---------------------------------------------------------------- public read API

  get status(): SessionStatus {
    return this.statusValue;
  }
  /** Frames simulated so far (including predicted ones). */
  get frame(): number {
    return this.frameNo;
  }
  /** Last frame for which both players' inputs are known. */
  get confirmedFrame(): number {
    return Math.min(this.remoteContig, this.nextLocal - 1);
  }
  /** Current (possibly predicted) state, for the renderer. Never mutate it. */
  get state(): S {
    return this.live;
  }
  get outcome(): BoutOutcome | null {
    return this.outcomeValue;
  }
  get desyncFrame(): number {
    return this.desyncFrameValue;
  }
  get inputDelay(): number {
    return this.delay;
  }

  /** Confirmed inputs of the finished bout as [p1, p2] (replay / server verification, bible §13.3). */
  replayInputs(): [Uint8Array, Uint8Array] {
    const n = this.statusValue === 'finished' ? this.frameNo : Math.min(this.frameNo, this.confirmedFrame + 1);
    const mine = Uint8Array.from(this.local.slice(0, n));
    const theirs = Uint8Array.from(this.remote.slice(0, n) as number[]);
    return this.localPlayer === 1 ? [mine, theirs] : [theirs, mine];
  }

  // ---------------------------------------------------------------- the tick

  tick(localInput: FrameInput): TickResult {
    const result: TickResult = { advanced: false, rolledBack: 0, stalled: false, skippedForSync: false };
    if (this.statusValue === 'desynced' || this.statusValue === 'disconnected') return result;
    const now = this.clock.now();
    this.tickCount++;

    this.receiveAll(now);
    if (this.desynced()) return result;

    if (this.firstMismatch < this.frameNo) result.rolledBack = this.rollback(this.firstMismatch);
    this.firstMismatch = Number.POSITIVE_INFINITY;

    this.publishChecksums();
    if (this.desynced()) return result;

    // Bout over and every input up to the end confirmed?
    const over = this.sim.outcome(this.live);
    if (over && this.remoteContig >= this.frameNo - 1) {
      this.statusValue = 'finished';
      this.outcomeValue = over;
    }

    if (this.statusValue !== 'finished') {
      const silence = now - this.lastRecvAt;
      if (silence > this.disconnectTimeoutMs) {
        this.statusValue = 'disconnected';
        return result;
      }
      this.statusValue = silence > this.interruptedAfterMs ? 'reconnecting' : 'running';
    }

    if (localInput !== NO_INPUT) {
      if (this.pendingLocal.length >= MAX_PENDING_LOCAL) this.pendingLocal.shift();
      this.pendingLocal.push(localInput & 0xff);
    }

    if (!over && this.statusValue !== 'finished') {
      if (this.frameNo - this.remoteContig > this.maxRollback) {
        result.stalled = true;
        this.stats.stallTicks++;
      } else if (this.shouldSkipForSync()) {
        result.skippedForSync = true;
        this.stats.syncSkips++;
      } else {
        this.scheduleLocalInput();
        this.advanceOne();
        result.advanced = true;
      }
    }
    if (!result.skippedForSync) this.ticksSinceSkip++;

    this.stats.rollbackHistogram[Math.min(result.rolledBack, this.maxRollback)]!++;
    this.sendPacket(now);
    return result;
  }

  // ---------------------------------------------------------------- internals

  /** A method (not an inline comparison) because checksum handlers change the status mid-tick. */
  private desynced(): boolean {
    return this.statusValue === 'desynced';
  }

  private receiveAll(now: number): void {
    for (const data of this.transport.receive()) {
      const p = decodePacket(data);
      if (!p || p.bout !== (this.params.bout & 0xff)) {
        this.stats.invalidPackets++;
        continue;
      }
      this.stats.packetsReceived++;
      this.lastRecvAt = now;
      if (p.ack > this.remoteAck) {
        this.remoteAck = Math.min(p.ack, this.nextLocal - 1);
        this.ackAdvancedAtTick = this.tickCount;
      }

      for (let i = 0; i < p.inputs.length; i++) {
        const f = p.start + i;
        const v = p.inputs[i]!;
        const known = this.remote[f];
        if (known !== undefined) {
          if (known !== v) this.stats.inputConflicts++;
          continue;
        }
        if (f > this.remoteContig + MAX_REMOTE_LOOKAHEAD) continue;
        this.remote[f] = v;
        if (f < this.frameNo && this.used[f] !== v && f < this.firstMismatch) this.firstMismatch = f;
      }
      while (this.remote[this.remoteContig + 1] !== undefined) this.remoteContig++;

      // RTT from the echoed timestamp.
      if (p.echoDelay !== NO_ECHO) {
        const rtt = ((Math.floor(now) >>> 0) - p.echoTime) >>> 0;
        const sample = rtt - p.echoDelay;
        if (sample >= 0 && sample < 5000) {
          this.stats.rttMs = this.rttSamples === 0 ? sample : this.stats.rttMs * 0.9 + sample * 0.1;
          this.rttSamples++;
        }
      }
      this.lastRemoteSendTime = p.sendTime;
      this.lastRemoteSendAt = now;
      this.haveEcho = true;

      // Time sync: how far ahead am I of where the remote is *now*?
      const oneWayFrames = (this.stats.rttMs / 2) * 0.06;
      const lead = this.frameNo - (p.frame + oneWayFrames);
      this.localLead = this.localLead * 0.9 + lead * 0.1;
      this.remoteLead = this.remoteLead * 0.9 + p.advantage * 0.1;

      if (p.csFrame > 0 && p.csFrame % this.checksumInterval === 0 && p.csFrame <= this.frameNo + MAX_REMOTE_LOOKAHEAD) {
        this.remoteChecksums.set(p.csFrame, p.checksum);
        this.compareChecksum(p.csFrame);
      }
    }
    if (this.adaptive && this.rttSamples >= 10) this.adaptDelay();
  }

  private rollback(from: number): number {
    const snap = this.snaps[from % this.snaps.length];
    if (!snap || snap.frame !== from) throw new Error(`rollback to ${from} impossible at frame ${this.frameNo}`);
    const target = this.frameNo;
    this.live = this.sim.deserialize(snap.bytes);
    this.frameNo = from;
    while (this.frameNo < target && !this.sim.outcome(this.live)) this.stepOnce();
    const depth = target - from;
    this.stats.framesResimulated += depth;
    return depth;
  }

  private advanceOne(): void {
    this.stepOnce();
    const predicted = this.frameNo - 1 - this.remoteContig;
    if (predicted > this.stats.maxPredicted) this.stats.maxPredicted = predicted;
  }

  private stepOnce(): void {
    const f = this.frameNo;
    const mine = this.local[f]!;
    const theirs = this.remote[f] ?? NO_INPUT;
    this.used[f] = theirs;
    this.live =
      this.localPlayer === 1 ? this.sim.step(this.live, mine, theirs) : this.sim.step(this.live, theirs, mine);
    this.frameNo = f + 1;
    this.saveSnapshot();
  }

  private saveSnapshot(): void {
    const f = this.frameNo;
    const needCs = f % this.checksumInterval === 0;
    this.snaps[f % this.snaps.length] = {
      frame: f,
      bytes: this.sim.serialize(this.live),
      checksum: needCs ? this.sim.checksum(this.live) >>> 0 : 0,
    };
  }

  /** Local input for frame `nextLocal`, keeping the effective delay near the target (1–3 f). */
  private scheduleLocalInput(): void {
    const desired = this.frameNo + this.delay;
    while (this.nextLocal < desired) {
      this.local[this.nextLocal++] = NO_INPUT; // delay grew: pad with neutral frames
    }
    const input = this.pendingLocal.length > 0 ? this.pendingLocal.shift()! : NO_INPUT;
    if (this.nextLocal > desired && input === NO_INPUT) return; // delay shrank: drop a neutral frame
    this.local[this.nextLocal++] = input;
  }

  private adaptDelay(): void {
    const rtt = this.stats.rttMs;
    let target = this.delay;
    if (rtt < 50) target = 1;
    else if (rtt < 70) target = Math.min(this.delay, 2);
    else if (rtt < 130) target = 2;
    else if (rtt < 150) target = Math.max(this.delay, 2);
    else target = 3;
    target = clampDelay(target);
    if (target !== this.delay) {
      this.delay = target;
      this.stats.inputDelay = target;
      this.stats.inputDelayChanges++;
    }
  }

  private shouldSkipForSync(): boolean {
    if (this.ticksSinceSkip < SYNC_SKIP_EVERY) return false;
    const lead = (this.localLead - this.remoteLead) / 2;
    if (lead >= 1) {
      this.ticksSinceSkip = 0;
      return true;
    }
    return false;
  }

  private publishChecksums(): void {
    // State at frame k is final once inputs of all frames < k are confirmed.
    while (this.nextChecksumFrame <= this.frameNo && this.nextChecksumFrame - 1 <= this.remoteContig) {
      const k = this.nextChecksumFrame;
      const snap = this.snaps[k % this.snaps.length];
      if (snap && snap.frame === k) {
        this.localChecksums.set(k, snap.checksum);
        this.lastLocalChecksum = { frame: k, value: snap.checksum };
        this.compareChecksum(k);
      }
      this.nextChecksumFrame += this.checksumInterval;
    }
  }

  private compareChecksum(frame: number): void {
    const mine = this.localChecksums.get(frame);
    const theirs = this.remoteChecksums.get(frame);
    if (mine === undefined || theirs === undefined) return;
    this.stats.checksumsCompared++;
    this.localChecksums.delete(frame);
    this.remoteChecksums.delete(frame);
    if (mine !== theirs) {
      this.statusValue = 'desynced';
      this.desyncFrameValue = frame;
    }
  }

  private sendPacket(now: number): void {
    if (!this.transport.open) return;
    const last = this.nextLocal - 1;
    // Normally the newest 8 inputs. At high RTT the unacked span is longer than 8 in steady state,
    // which is fine: 8 consecutive packets would have to be lost to open a gap. Only when the
    // remote's ack has stopped moving (a burst loss or blackout) do we resend from its gap instead.
    const ackStuck = this.tickCount - this.ackAdvancedAtTick >= GAP_FILL_AFTER_TICKS;
    const start =
      last - this.remoteAck > MAX_INPUTS_PER_PACKET && ackStuck
        ? this.remoteAck + 1
        : Math.max(0, last - MAX_INPUTS_PER_PACKET + 1);
    const count = Math.max(0, Math.min(MAX_INPUTS_PER_PACKET, last - start + 1));
    const inputs = Uint8Array.from(this.local.slice(start, start + count));
    const cs = this.lastLocalChecksum;
    const bytes = encodePacket({
      bout: this.params.bout & 0xff,
      ack: this.remoteContig,
      start,
      inputs,
      frame: this.frameNo,
      advantage: this.localLead, // already latency-corrected
      sendTime: Math.floor(now) >>> 0,
      echoTime: this.lastRemoteSendTime,
      echoDelay: this.haveEcho ? now - this.lastRemoteSendAt : NO_ECHO,
      csFrame: cs ? cs.frame : -1,
      checksum: cs ? cs.value : 0,
    });
    this.transport.send(bytes);
    this.stats.packetsSent++;
    this.stats.bytesSent += bytes.length;
  }
}

function clampDelay(d: number): number {
  return Math.max(DELAY_MIN, Math.min(DELAY_MAX, Math.round(d)));
}
