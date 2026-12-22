// Config proposals: a JSON file with the numbers a designer wants to try. The shipped numbers are never edited;
// `withProposal` swaps the proposal in, runs one synchronous function and always puts the shipped numbers back.
// (The sim reads CONFIG and STYLES at call time, so no change to packages/sim is needed.)
import { STYLES } from '../../../packages/sim/src/index.ts';
import { BOT_BLIND, INERT, LEAVES, NO_GAMEPLAY, OPEN_DECISIONS, currentLeaves, setLeaf, specOf, type Leaf } from './numbers.ts';

export const PROPOSAL_FORMAT = 'thumb-war/proposal@1';
export const STATUSES = ['DRAFT', 'PROPOSAL', 'EXAMPLE, NOT DESIGN'] as const;

export interface Change { path: string; from: Leaf; to: Leaf }
export interface Proposal {
  id: string;
  title: string;
  status: (typeof STATUSES)[number];
  author: string;
  notes: string;
  /** why each number changes, by path */
  reasons: Record<string, string>;
  /** only the numbers that differ from the shipped ones */
  changes: Change[];
}
export interface ParseResult { proposal: Proposal | null; errors: string[]; warnings: string[] }

const SHIPPED = new Map(LEAVES.map((l) => [l.path, l.value]));
const TOP_KEYS = ['$schema', 'format', 'id', 'title', 'status', 'author', 'notes', 'config', 'styles', 'reasons'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const show = (v: unknown) => JSON.stringify(v) ?? String(v);

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row.push(Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    prev = row;
  }
  return prev[b.length]!;
}
function unknownKey(at: string, key: string, allowed: string[]): string {
  const best = allowed.map((k) => ({ k, d: distance(key.toLowerCase(), k.toLowerCase()) })).sort((a, b) => a.d - b.d)[0];
  const hint = best && best.d <= Math.max(2, key.length / 3) ? ` (did you mean "${best.k}"?)` : ` (allowed: ${allowed.join(', ')})`;
  return `${at}${key}: unknown name${hint}`;
}

/** Keys written twice in one object. JSON.parse silently keeps the last one. The text must already be valid JSON. */
function duplicateKeys(text: string): string[] {
  const out: string[] = [];
  const stack: { keys: Set<string>; key: string; array: boolean }[] = [];
  for (const m of text.matchAll(/"(?:[^"\\]|\\.)*"(\s*:)?|[{}[\]]/g)) {
    const tok = m[0];
    if (tok === '{' || tok === '[') stack.push({ keys: new Set(), key: '', array: tok === '[' });
    else if (tok === '}' || tok === ']') stack.pop();
    else if (m[1] !== undefined) {
      const top = stack[stack.length - 1]!;
      top.key = JSON.parse(tok.slice(0, -m[1].length)) as string;
      if (top.keys.has(top.key)) out.push(`${stack.map((s) => s.key).filter(Boolean).join('.')}: written twice; keep one`);
      top.keys.add(top.key);
    }
  }
  return out;
}

function jsonError(text: string, e: Error): string {
  const pos = /position (\d+)/.exec(e.message);
  // Node reports no position for an unexpected token, so find it by parsing longer and longer prefixes.
  const at = pos ? Number(pos[1]) : /token '(.)'/.exec(e.message) ? firstBad(text) : text.length;
  const before = text.slice(0, at).split('\n');
  return `not valid JSON at line ${before.length}, column ${before[before.length - 1]!.length + 1}: ${e.message}`;
}
/** Shortest prefix the parser rejects for a reason other than "ended too early". */
function firstBad(text: string): number {
  for (let i = 1; i <= text.length; i++) {
    try { JSON.parse(text.slice(0, i)); } catch (e) {
      const { message } = e as Error;
      const pos = /position (\d+)/.exec(message);
      if (!/end of|unterminated/i.test(message) && !(pos && Number(pos[1]) >= i)) return i - 1;
    }
  }
  return text.length;
}

function readNumbers(root: Record<string, unknown>, prefix: string, label: string, out: Map<string, Leaf>, errors: string[]): void {
  const children = [...new Set(LEAVES.filter((l) => l.path.startsWith(prefix) && (prefix !== '' || !l.path.startsWith('styles.'))).map((l) => l.path.slice(prefix.length).split('.')[0]!))];
  for (const [key, v] of Object.entries(root)) {
    if (!children.includes(key)) { errors.push(unknownKey(prefix || `${label}.`, key, children)); continue; }
    const path = prefix + key;
    if (!SHIPPED.has(path)) {
      if (isObj(v)) readNumbers(v, `${path}.`, label, out, errors);
      else errors.push(`${path}: is a group of numbers, so it needs { … }, not ${show(v)}`);
      continue;
    }
    const shipped = SHIPPED.get(path)!;
    const spec = specOf({ path, value: shipped });
    if (spec.locked) errors.push(`${path}: locked, ${spec.locked}`);
    else if (typeof shipped === 'number') {
      if (typeof v !== 'number' || !Number.isInteger(v)) errors.push(`${path}: must be a whole number, got ${show(v)}`);
      else if (v < spec.min! || v > spec.max!) errors.push(`${path}: must be between ${spec.min} and ${spec.max} (${spec.unit}), got ${v}`);
      else out.set(path, v + 0);
    } else if (typeof shipped === 'boolean') {
      if (typeof v !== 'boolean') errors.push(`${path}: must be true or false, got ${show(v)}`);
      else out.set(path, v);
    } else if (typeof v !== 'string' || !spec.oneOf!.includes(v)) errors.push(`${path}: must be one of ${spec.oneOf!.join(', ')}, got ${show(v)}`);
    else out.set(path, v);
  }
}

/** Rules that involve more than one number. `v` returns the value the sim would really use. */
function crossChecks(v: (path: string) => number): { errors: string[]; warnings: string[] } {
  const errors: string[] = [], warnings: string[] = [];
  const atMost = (a: string, b: string, why: string) => { if (v(a) > v(b)) errors.push(`${a} (${v(a)}) must not be more than ${b} (${v(b)}): ${why}`); };
  const moves = [...new Set(LEAVES.filter((l) => l.path.startsWith('moves.')).map((l) => l.path.split('.')[1]!))];
  for (const m of moves) atMost(`moves.${m}.dispMin`, `moves.${m}.dispMax`, 'a longer swipe must not travel less');
  atMost('world.restReach', 'world.reach', 'the tip would start outside its reach');
  atMost('grip.slipVulnerableFrames', 'grip.slipFrames', 'a thumb cannot be open for longer than it is slipped');
  if (Math.abs(v('world.baseX')) > v('world.halfWidth')) errors.push(`world.baseX (${v('world.baseX')}) is outside world.halfWidth (±${v('world.halfWidth')})`);
  if (!(v('clock.sweatyAt') < v('clock.suddenAt') && v('clock.suddenAt') < v('clock.bellAt'))) {
    errors.push(`the clock must run clock.sweatyAt (${v('clock.sweatyAt')}) < clock.suddenAt (${v('clock.suddenAt')}) < clock.bellAt (${v('clock.bellAt')})`);
  }
  if (v('world.contactR') + v('world.tuckContactBonus') <= 0) errors.push('world.contactR + world.tuckContactBonus must stay above 0');
  if (v('pin.zoneBasePermille') + v('pin.zoneGripPermille') > 1000) errors.push('pin.zoneBasePermille + pin.zoneGripPermille must not be more than 1000 (the whole arc)');
  if (v('pin.reverseStartBeats') >= v('pin.beats')) errors.push(`pin.reverseStartBeats (${v('pin.reverseStartBeats')}) must be less than pin.beats (${v('pin.beats')})`);
  if (v('clash.dotNum') > v('clash.dotDen')) errors.push('clash.dotNum must not be more than clash.dotDen: nothing could ever clash');
  let farthest = 0;
  for (const st of Object.keys(STYLES)) {
    const k = (f: string) => v(`styles.${st}.${f}`);
    for (const m of ['step', 'flank']) {
      const s = v(`moves.${m}.s`) + k('lateralStartup');
      if (s < 1) errors.push(`moves.${m}.s (${v(`moves.${m}.s`)}) with styles.${st}.lateralStartup (${k('lateralStartup')}) leaves ${s} startup frames; at least 1 is needed`);
      farthest = Math.max(farthest, (v(`moves.${m}.dispMax`) * k('lateralDispPct')) / 100);
    }
    for (const f of ['beatFrames', 'suddenBeatFrames']) if (v(`pin.${f}`) + k('pinBeatExtra') < 1) errors.push(`pin.${f} with styles.${st}.pinBeatExtra leaves no time for a beat`);
  }
  for (const m of moves) farthest = Math.max(farthest, v(`moves.${m}.dispMax`));
  // The clash test squares squares: keep it below 2^53 so every engine computes the same integer.
  const len2 = farthest ** 2 + v('moves.flank.arcForward') ** 2;
  if (len2 * len2 * v('clash.dotDen') ** 2 >= 2 ** 53) errors.push('these move distances and clash ratios are too large to compute exactly on every device');

  if (v('world.pinR') < v('world.contactR')) warnings.push('world.pinR is smaller than world.contactR: a thumb that just hit may be too far away to pin');
  if (v('world.restReach') >= v('world.baseY')) warnings.push('tips start on or past the center line, so the stall rule and the center tiebreak lose their meaning');
  const gap2 = (2 * v('world.baseX')) ** 2 + (2 * (v('world.baseY') - v('world.restReach'))) ** 2;
  if (gap2 < v('world.contactR') ** 2) warnings.push('tips start already touching');
  if (v('pin.suddenBeatFrames') > v('pin.beatFrames')) warnings.push('Sudden Grip beats are longer than normal beats');
  return { errors, warnings };
}

export function parseProposal(text: string): ParseResult {
  const errors: string[] = [], warnings: string[] = [];
  const fail = (): ParseResult => ({ proposal: null, errors, warnings });
  let raw: unknown;
  try { raw = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) { errors.push(jsonError(text, e as Error)); return fail(); }
  if (!isObj(raw)) { errors.push('a proposal must be a JSON object { … }'); return fail(); }
  errors.push(...duplicateKeys(text));
  for (const k of Object.keys(raw)) if (!TOP_KEYS.includes(k)) errors.push(unknownKey('', k, TOP_KEYS));
  if (raw.format !== PROPOSAL_FORMAT) errors.push(`format: must be "${PROPOSAL_FORMAT}", got ${show(raw.format)}`);
  if (typeof raw.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(raw.id)) errors.push(`id: use lowercase letters, digits and dashes (it names the report folder), got ${show(raw.id)}`);
  if (typeof raw.title !== 'string' || !raw.title.trim()) errors.push('title: write a short title');
  if (!STATUSES.includes(raw.status as Proposal['status'])) errors.push(`status: must be one of ${STATUSES.map(show).join(', ')}, got ${show(raw.status)}`);
  for (const k of ['author', 'notes']) if (raw[k] !== undefined && typeof raw[k] !== 'string') errors.push(`${k}: must be text`);

  const values = new Map<string, Leaf>();
  for (const k of ['config', 'styles'] as const) {
    if (raw[k] === undefined) continue;
    if (!isObj(raw[k])) errors.push(`${k}: must be an object { … }`);
    else readNumbers(raw[k], k === 'styles' ? 'styles.' : '', k, values, errors);
  }
  const reasons: Record<string, string> = {};
  if (raw.reasons !== undefined && !isObj(raw.reasons)) errors.push('reasons: must be an object { "path": "why" }');
  else for (const [k, why] of Object.entries(raw.reasons ?? {})) {
    if (typeof why !== 'string') errors.push(`reasons.${k}: must be text`);
    else if (!values.has(k)) warnings.push(`reasons.${k}: this proposal does not set that number`);
    else reasons[k] = why;
  }
  if (errors.length) return fail();

  const cross = crossChecks((p) => (values.get(p) ?? SHIPPED.get(p)) as number);
  errors.push(...cross.errors);
  warnings.push(...cross.warnings);
  if (errors.length) return fail();

  const changes: Change[] = [];
  for (const { path, value: from } of LEAVES) {
    const to = values.get(path);
    if (to === undefined) continue;
    if (to === from) { warnings.push(`${path}: ${show(to)} is the same as the shipped number`); continue; }
    changes.push({ path, from, to });
    if (INERT.includes(path) || NO_GAMEPLAY.includes(path)) warnings.push(`${path}: has no effect, no rule in the sim reads it`);
    if (BOT_BLIND[path]) warnings.push(`${path}: read bot results with care, ${BOT_BLIND[path]}`);
    if (OPEN_DECISIONS[path]) warnings.push(`${path}: belongs to open decision ${OPEN_DECISIONS[path]}; testing it is fine, shipping it needs the Creative Director`);
  }
  return {
    proposal: { id: raw.id as string, title: raw.title as string, status: raw.status as Proposal['status'], author: (raw.author as string) ?? '', notes: (raw.notes as string) ?? '', reasons, changes },
    errors, warnings,
  };
}

/** The nested file form, e.g. to embed a proposal in a replay. */
export function proposalToFile(p: Proposal): Record<string, unknown> {
  const out: Record<string, unknown> = { format: PROPOSAL_FORMAT, id: p.id, title: p.title, status: p.status, author: p.author, notes: p.notes, reasons: p.reasons };
  for (const c of p.changes) {
    const keys = (c.path.startsWith('styles.') ? c.path : `config.${c.path}`).split('.');
    const last = keys.pop()!;
    let o = out;
    for (const k of keys) o = (o[k] ??= {}) as Record<string, unknown>;
    o[last] = c.to;
  }
  return out;
}

/** Runs `fn` with the proposal's numbers (null = shipped numbers), then restores whatever was active before. */
export function withProposal<T>(p: Proposal | null, fn: () => T): T {
  const before = currentLeaves();
  try {
    for (const l of LEAVES) setLeaf(l.path, l.value);
    for (const c of p?.changes ?? []) setLeaf(c.path, c.to);
    const r = fn();
    if (r instanceof Promise) { r.catch(() => {}); throw new Error('withProposal needs a synchronous function: async work would run after the numbers are restored'); }
    return r;
  } finally {
    for (const l of before) setLeaf(l.path, l.value);
  }
}

/** Identifies the numbers in use right now (FNV-1a over every path=value). Same numbers = same hash. */
export function configHash(): string {
  let h = 0x811c9dc5;
  for (const l of currentLeaves()) for (const ch of `${l.path}=${String(l.value)};`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

/** JSON Schema for editor autocompletion and inline range errors. It holds no shipped values, so tuning never dates it. */
export function proposalSchema(): Record<string, unknown> {
  interface Node { type: string; additionalProperties: boolean; properties: Record<string, unknown> }
  const group = (): Node => ({ type: 'object', additionalProperties: false, properties: {} });
  const config = group(), styles = group();
  for (const l of LEAVES) {
    const spec = specOf(l);
    if (spec.locked) continue;
    const keys = l.path.split('.');
    let node = config;
    if (keys[0] === 'styles') { keys.shift(); node = styles; }
    const last = keys.pop()!;
    for (const k of keys) node = (node.properties[k] ??= group()) as Node;
    const description = `${spec.text} [${spec.unit}]`;
    node.properties[last] = typeof l.value === 'number' ? { type: 'integer', minimum: spec.min, maximum: spec.max, description }
      : typeof l.value === 'boolean' ? { type: 'boolean', description } : { enum: spec.oneOf, description };
  }
  const text = { type: 'string' };
  return {
    $schema: 'http://json-schema.org/draft-07/schema#', title: 'Thumb War config proposal',
    type: 'object', additionalProperties: false, required: ['format', 'id', 'title', 'status'],
    properties: {
      $schema: text, format: { const: PROPOSAL_FORMAT }, id: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]{0,59}$' }, title: text,
      status: { enum: [...STATUSES] }, author: text, notes: text, reasons: { type: 'object', additionalProperties: text }, config, styles,
    },
  };
}
