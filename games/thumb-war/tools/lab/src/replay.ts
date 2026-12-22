// Loads replays and plays them back into a frame-by-frame trace. Shared by the inspector page and the CLI (no Node APIs).
import {
  CHECK_EVERY, CONFIG, STATE_NAMES, STYLES, STYLE_IDS, boutOptions, checksum, cloneBout, createBout, fromBase64, replayToJson, stepInPlace,
  type Bout, type Replay, type ReplayJson, type SimEvent, type StyleId, type Thumb,
} from '../../../packages/sim/src/index.ts';
import { configHash, parseProposal, proposalToFile, withProposal, type Proposal } from './proposal.ts';

export const REPLAY_FORMAT = 'thumb-war/lab-replay@1';
/** A replay plus everything needed to reproduce it exactly: the numbers it was played with and its checksums. */
export interface LabReplayFile { format: typeof REPLAY_FORMAT; name: string; replay: ReplayJson; proposal: Record<string, unknown> | null; configHash: string; checksums?: number[] }
export interface LoadedReplay {
  name: string;
  replay: Replay;
  proposal: Proposal | null;
  /** checksums written when it was recorded (every 30 frames) */
  recorded: number[] | null;
  /** hash of the numbers it was recorded with, when known */
  recordedHash: string | null;
}

const MAX_FRAMES = 1800; // no bout is longer (bible pillar 3)
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const pair = (v: unknown, ok: (x: unknown) => boolean): boolean => Array.isArray(v) && v.length === 2 && v.every(ok);
const list = (v: unknown): number[] | null => (Array.isArray(v) && v.every((x) => Number.isInteger(x)) ? (v as number[]) : null);

function readReplay(j: unknown): Replay {
  if (!isObj(j) || !Array.isArray(j.inputs)) throw new Error('not a replay: "inputs" is missing');
  if (j.simVersion !== CONFIG.simVersion) throw new Error(`recorded with simVersion ${String(j.simVersion)}, but this build has ${CONFIG.simVersion}`);
  if (!pair(j.styles, (s) => STYLE_IDS.includes(s as StyleId))) throw new Error(`unknown style: ${JSON.stringify(j.styles)}`);
  if (j.grit !== undefined && !pair(j.grit, (x) => Number.isInteger(x) && (x as number) >= 0)) throw new Error('grit must be two whole numbers');
  if (j.gritUsed !== undefined && !pair(j.gritUsed, (x) => typeof x === 'boolean')) throw new Error('gritUsed must be two true/false values');
  if (!pair(j.inputs, (s) => typeof s === 'string' && /^[A-Za-z0-9+/]*={0,2}$/.test(s))) throw new Error('inputs must be two base64 strings');
  const inputs = (j.inputs as string[]).map(fromBase64) as [Uint8Array, Uint8Array];
  if (inputs.some((u) => u.length > MAX_FRAMES)) throw new Error(`inputs are longer than a bout can be (${MAX_FRAMES} frames)`);
  return {
    simVersion: CONFIG.simVersion, seed: Number.isInteger(j.seed) ? (j.seed as number) : 0, styles: j.styles as [StyleId, StyleId],
    grit: j.grit as [number, number] | undefined, gritUsed: j.gritUsed as [boolean, boolean] | undefined, inputs,
  };
}

/** Accepts a lab replay, a plain replay (bible §13.3 as JSON) or a golden file with many cases. */
export function loadReplays(text: string, fileName: string): { replays: LoadedReplay[]; errors: string[] } {
  const replays: LoadedReplay[] = [], errors: string[] = [];
  let raw: unknown;
  try { raw = JSON.parse(text); } catch (e) { return { replays, errors: [`${fileName}: not valid JSON (${(e as Error).message})`] }; }
  const add = (name: string, make: () => Omit<LoadedReplay, 'name'>) => { try { replays.push({ name, ...make() }); } catch (e) { errors.push(`${name}: ${(e as Error).message}`); } };
  if (isObj(raw) && Array.isArray(raw.cases)) {
    raw.cases.forEach((c: unknown, i) => {
      const o = isObj(c) ? c : {};
      add(typeof o.name === 'string' ? o.name : `case ${i + 1}`, () => ({ replay: readReplay(o.replay), proposal: null, recorded: isObj(o.expect) ? list(o.expect.checksums) : null, recordedHash: null }));
    });
  } else if (isObj(raw) && raw.format === REPLAY_FORMAT) {
    const o = raw;
    add(typeof o.name === 'string' && o.name ? o.name : fileName, () => {
      let proposal: Proposal | null = null;
      if (o.proposal !== null && o.proposal !== undefined) {
        const p = parseProposal(JSON.stringify(o.proposal));
        if (!p.proposal) throw new Error(`its proposal is not valid: ${p.errors.join('; ')}`);
        proposal = p.proposal;
      }
      return { replay: readReplay(o.replay), proposal, recorded: list(o.checksums), recordedHash: typeof o.configHash === 'string' ? o.configHash : null };
    });
  } else add(fileName, () => ({ replay: readReplay(raw), proposal: null, recorded: null, recordedHash: null }));
  return { replays, errors };
}

export interface TraceFrame { bout: Bout; events: SimEvent[]; inputs: [number, number]; checksum: number }
export interface Trace {
  source: LoadedReplay;
  hash: string;
  /** frames[0] is the start position; frames[f] is the state after frame f */
  frames: TraceFrame[];
  /** copies of the numbers it was played with */
  config: typeof CONFIG;
  styles: typeof STYLES;
  /** frame window in which this build first disagrees with the recorded checksums */
  recordedMismatch: { from: number; to: number } | null;
}

export function trace(source: LoadedReplay): Trace {
  const { replay } = source;
  return withProposal(source.proposal, () => {
    const b = createBout(boutOptions(replay));
    const frames: TraceFrame[] = [{ bout: cloneBout(b), events: [], inputs: [0, 0], checksum: checksum(b) }];
    let recordedMismatch: Trace['recordedMismatch'] = null;
    while (!b.over) {
      const inputs: [number, number] = [replay.inputs[0][b.frame] ?? 0, replay.inputs[1][b.frame] ?? 0];
      const events: SimEvent[] = [];
      stepInPlace(b, inputs[0], inputs[1], events);
      const sum = checksum(b);
      frames.push({ bout: cloneBout(b), events, inputs, checksum: sum });
      if (source.recorded && !recordedMismatch && b.frame % CHECK_EVERY === 0 && source.recorded[b.frame / CHECK_EVERY - 1] !== sum) recordedMismatch = { from: b.frame - CHECK_EVERY + 1, to: b.frame };
    }
    // Same up to the last checkpoint but a different number of checkpoints: the bouts end at different times.
    const last = frames.length - 1;
    if (source.recorded && !recordedMismatch && source.recorded.length !== Math.floor(last / CHECK_EVERY)) recordedMismatch = { from: Math.floor(last / CHECK_EVERY) * CHECK_EVERY + 1, to: last };
    return { source, hash: configHash(), frames, config: structuredClone(CONFIG), styles: structuredClone(STYLES), recordedMismatch };
  });
}

export interface FieldDiff { path: string; a: number | string; b: number | string }
export interface Divergence {
  /** first frame whose inputs differ */
  inputFrame: number | null;
  /** first frame whose state differs (0 = the start position) */
  stateFrame: number | null;
  /** what differs in the state on that frame */
  fields: FieldDiff[];
  cause: string;
}

export function diffBouts(a: Bout, b: Bout): FieldDiff[] {
  const out: FieldDiff[] = [];
  const name = (k: string, v: number) => (k === 'state' ? STATE_NAMES[v]! : v);
  for (const k of Object.keys(a) as (keyof Bout)[]) if (k !== 'p' && a[k] !== b[k]) out.push({ path: k, a: a[k] as number, b: b[k] as number });
  for (const i of [0, 1] as const) for (const k of Object.keys(a.p[i]) as (keyof Thumb)[]) if (a.p[i][k] !== b.p[i][k]) out.push({ path: `P${i + 1}.${k}`, a: name(k, a.p[i][k]), b: name(k, b.p[i][k]) });
  return out;
}

export function divergence(a: Trace, b: Trace): Divergence | null {
  const n = Math.min(a.frames.length, b.frames.length);
  let inputFrame: number | null = null, stateFrame: number | null = null;
  let who = '';
  for (let f = 0; f < n && (inputFrame === null || stateFrame === null); f++) {
    const x = a.frames[f]!, y = b.frames[f]!;
    if (inputFrame === null && (x.inputs[0] !== y.inputs[0] || x.inputs[1] !== y.inputs[1])) {
      inputFrame = f;
      who = [0, 1].filter((i) => x.inputs[i] !== y.inputs[i]).map((i) => `P${i + 1}`).join(' and ');
    }
    // Compare the states themselves; checksums could collide.
    if (stateFrame === null && diffBouts(x.bout, y.bout).length) stateFrame = f;
  }
  if (inputFrame === null && stateFrame === null) return null;
  const fields = stateFrame === null ? [] : diffBouts(a.frames[stateFrame]!.bout, b.frames[stateFrame]!.bout);
  const numbers = a.hash !== b.hash;
  let cause: string;
  if (stateFrame === null) cause = `${who} pressed something different on frame ${inputFrame}, but it changed nothing in the fight.`;
  else if (inputFrame !== null && inputFrame <= stateFrame) cause = `${who} gave a different input on frame ${inputFrame}.${numbers ? ' The two replays also use different numbers.' : ''}`;
  else if (numbers) cause = 'The inputs are the same up to here; the two replays use different numbers.';
  else if (stateFrame === 0) cause = 'They start differently: check the styles and the Grit carried into the bout.';
  else cause = 'Same inputs and same numbers but a different result. That is a determinism bug; please report it.';
  return { inputFrame, stateFrame, fields, cause };
}

export function makeLabReplay(name: string, replay: Replay, proposal: Proposal | null): LabReplayFile {
  const t = trace({ name, replay, proposal, recorded: null, recordedHash: null });
  const checksums = t.frames.filter((_, f) => f > 0 && f % CHECK_EVERY === 0).map((f) => f.checksum);
  return { format: REPLAY_FORMAT, name, replay: replayToJson(replay), proposal: proposal ? proposalToFile(proposal) : null, configHash: t.hash, checksums };
}
