// Baseline vs proposal: the same bot bouts under both sets of numbers, with 95% confidence intervals.
import { CONFIG, MOVE_IDS, STYLE_IDS } from '../../../packages/sim/src/index.ts';
import { BOT_KINDS } from '../../../packages/bots/src/index.ts';
import type { BoutStat } from '../../balance/src/batch.ts';
import { summarize, type Summary } from '../../balance/src/report.ts';
import { defaultWorkers, runBatch } from './batch.ts';
import { checkGeometry, renderGeometry, type GeometryReport } from './geometry.ts';
import { configHash, withProposal, type Change, type Proposal } from './proposal.ts';

// ── statistics ───────────────────────────────────────────────────────────────────────

/** A measured value with its 95% confidence interval. NaN = no data. */
export interface Estimate { value: number; lo: number; hi: number }
const Z = 1.959964;
const none: Estimate = { value: NaN, lo: NaN, hi: NaN };

/** Share of yes/no outcomes (Wilson interval). */
export function proportion(yes: number, n: number): Estimate {
  if (n === 0) return none;
  const p = yes / n, z2 = Z * Z;
  const mid = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (Z / (1 + z2 / n)) * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  return { value: p, lo: Math.min(p, mid - half), hi: Math.max(p, mid + half) };
}

export function mean(x: number[]): Estimate {
  const n = x.length;
  if (n < 2) return none;
  const m = x.reduce((a, b) => a + b, 0) / n;
  const half = Z * Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) / n);
  return { value: m, lo: m - half, hi: m + half };
}

/** Sum(y) / sum(x) with bouts as the independent unit: several pins in one bout are not independent. */
export function ratio(y: number[], x: number[]): Estimate {
  const n = x.length;
  const sx = x.reduce((a, b) => a + b, 0);
  if (sx === 0 || n < 2) return none;
  const r = y.reduce((a, b) => a + b, 0) / sx;
  let ss = 0;
  for (let i = 0; i < n; i++) ss += (y[i]! - r * x[i]!) ** 2;
  const half = (Z * Math.sqrt((n * ss) / (n - 1))) / sx;
  return { value: r, lo: r - half, hi: r + half };
}

/** Median with a distribution-free interval (order statistics). */
export function median(x: number[]): Estimate {
  const n = x.length;
  if (n === 0) return none;
  const s = [...x].sort((a, b) => a - b);
  const half = (Z * Math.sqrt(n)) / 2;
  const at = (i: number) => s[Math.max(0, Math.min(n - 1, i))]!;
  return { value: at(Math.floor(n / 2)), lo: at(Math.floor(n / 2 - half) - 1), hi: at(Math.ceil(n / 2 + half)) };
}

/** b − a from the two intervals (Newcombe / MOVER). Treats the runs as independent, which is slightly cautious here. */
export function difference(a: Estimate, b: Estimate): Estimate {
  const value = b.value - a.value;
  return {
    value,
    lo: value - Math.hypot(b.value - b.lo, a.hi - a.value),
    hi: value + Math.hypot(b.hi - b.value, a.value - a.lo),
  };
}

export type Certainty = 'PASS' | 'FAIL' | 'TOO CLOSE TO CALL';
export const gateCertainty = (e: Estimate, min: number, max: number): Certainty =>
  e.lo >= min && e.hi <= max ? 'PASS' : e.lo > max || e.hi < min ? 'FAIL' : 'TOO CLOSE TO CALL';

// ── comparison ───────────────────────────────────────────────────────────────────────

type Unit = 's' | '%' | 'per bout';
export interface Metric { group: string; key: string; label: string; unit: Unit; baseline: Estimate; proposal: Estimate; diff: Estimate; clear: boolean }
export interface Gate { name: string; target: string; what: string; measured: Estimate; unit: Unit; pass: boolean; certainty: Certainty }
export interface Side { id: string; title: string; status: string; hash: string; changes: Change[]; reasons: Record<string, string>; notes: string; summary: Summary; gates: Gate[]; geometry: GeometryReport }
export interface Comparison { format: 'thumb-war/compare@1'; bouts: number; seed: number; warnings: string[]; baseline: Side; proposal: Side; metrics: Metric[] }

const count = (s: BoutStat, key: string): number => s.ev[key] ?? 0;
const pins = (s: BoutStat): number => count(s, 'pinLanded') + count(s, 'reversal');
const seatShare = (s: BoutStat, seat: number): number => (s.w === 2 ? 0.5 : s.w === seat ? 1 : 0);

/** Win share of `a` against `b` (null = against every other one), draws count ½. */
function winShare(stats: BoutStat[], pick: 's' | 'k', a: number, b: number | null): Estimate {
  const x: number[] = [];
  for (const s of stats) for (const seat of [0, 1]) if (s[pick][seat] === a && (b === null ? s[pick][1 - seat] !== a : s[pick][1 - seat] === b)) x.push(seatShare(s, seat));
  const e = mean(x);
  return { value: e.value, lo: Math.max(0, e.lo), hi: Math.min(1, e.hi) };
}

type Measure = Omit<Metric, 'baseline' | 'proposal' | 'diff' | 'clear'> & { of: (s: BoutStat[]) => Estimate };
const MEASURES: Measure[] = [
  { group: 'Bout', key: 'medianLength', label: 'Median bout length', unit: 's', of: (s) => median(s.map((b) => b.f / CONFIG.fps)) },
  { group: 'Bout', key: 'meanLength', label: 'Mean bout length', unit: 's', of: (s) => mean(s.map((b) => b.f / CONFIG.fps)) },
  { group: 'Bout', key: 'fall', label: 'Won by a pin', unit: '%', of: (s) => proportion(s.filter((b) => b.e === 1).length, s.length) },
  { group: 'Bout', key: 'bellGrip', label: 'Decided at the bell on Grip', unit: '%', of: (s) => proportion(s.filter((b) => b.r === 1).length, s.length) },
  { group: 'Bout', key: 'bellCenter', label: 'Decided at the bell on center time', unit: '%', of: (s) => proportion(s.filter((b) => b.r === 2).length, s.length) },
  { group: 'Bout', key: 'draw', label: 'Draw', unit: '%', of: (s) => proportion(s.filter((b) => b.w === 2).length, s.length) },
  { group: 'Pins', key: 'pins', label: 'Pins landed (including reversals)', unit: 'per bout', of: (s) => mean(s.map(pins)) },
  { group: 'Pins', key: 'pinAttemptRate', label: 'Pin attempts that land', unit: '%', of: (s) => ratio(s.map((b) => count(b, 'pinLanded')), s.map((b) => count(b, 'moveStart:7'))) },
  { group: 'Pins', key: 'kickOutRate', label: 'Pins escaped by kick-out', unit: '%', of: (s) => ratio(s.map((b) => count(b, 'kickOut')), s.map(pins)) },
  { group: 'Pins', key: 'reversalRate', label: 'Pins that are reversals', unit: '%', of: (s) => ratio(s.map((b) => count(b, 'reversal')), s.map(pins)) },
  { group: 'Pins', key: 'fallRate', label: 'Pins that win the bout', unit: '%', of: (s) => ratio(s.map((b) => (b.e === 1 ? 1 : 0)), s.map(pins)) },
  { group: 'Pins', key: 'gritUsed', label: 'Grit used', unit: 'per bout', of: (s) => mean(s.map((b) => count(b, 'gritUsed'))) },
  ...MOVE_IDS.map((m, i): Measure => ({ group: 'Move use', key: `use-${m}`, label: `${m[0]!.toUpperCase()}${m.slice(1)} started`, unit: 'per bout', of: (s) => mean(s.map((b) => count(b, `moveStart:${i}`))) })),
  ...(['jab', 'lunge', 'flank', 'counter'] as const).map((m): Measure => ({ group: 'Move use', key: `whiff-${m}`, label: `${m[0]!.toUpperCase()}${m.slice(1)}s that miss`, unit: '%', of: (s) => ratio(s.map((b) => count(b, `whiff:${MOVE_IDS.indexOf(m)}`)), s.map((b) => count(b, `moveStart:${MOVE_IDS.indexOf(m)}`))) })),
  ...([['hitNudge', 'Jab hits (Nudge)'], ['hitPress', 'Lunge or Flank hits (Press)'], ['clashEven', 'Even Clash (counted once per thumb)'], ['parry', 'Parry'], ['slip', 'Slip (0 Grip)'], ['fumble', 'Fumble'], ['cancel', 'Cancel (feint)']] as const)
    .map(([k, label]): Measure => ({ group: 'Exchanges', key: k, label, unit: 'per bout', of: (s) => mean(s.map((b) => count(b, k))) })),
  { group: 'Win share', key: 'seat', label: 'P1 seat', unit: '%', of: (s) => mean(s.map((b) => seatShare(b, 0))) },
  ...STYLE_IDS.map((st, i): Measure => ({ group: 'Win share', key: `style-${st}`, label: `Style ${st} vs the other styles`, unit: '%', of: (s) => winShare(s, 's', i, null) })),
  ...BOT_KINDS.map((k, i): Measure => ({ group: 'Win share', key: `bot-${k}`, label: `Bot ${k} vs the other bots`, unit: '%', of: (s) => winShare(s, 'k', i, null) })),
];

function gates(stats: BoutStat[], sum: Summary): Gate[] {
  const length = median(stats.map((b) => b.f / CONFIG.fps));
  const pairs: { name: string; e: Estimate }[] = [];
  STYLE_IDS.forEach((a, i) => STYLE_IDS.forEach((b, j) => { if (i < j) pairs.push({ name: `${a} vs ${b}`, e: winShare(stats, 's', i, j) }); }));
  const worst = pairs.reduce((a, b) => (Math.abs(b.e.value - 0.5) > Math.abs(a.e.value - 0.5) ? b : a));
  const each = pairs.map((p) => gateCertainty(p.e, 0.45, 0.55));
  const [family, share] = sum.gate.maxFamily;
  const decisive = sum.bouts - sum.draws;
  const top = proportion(Math.round(share * decisive), decisive);
  return [
    { name: 'Median bout length', target: '15–25 s', what: '', measured: length, unit: 's', pass: sum.gate.median, certainty: gateCertainty(length, 15, 25) },
    { name: 'Every style pair', target: '45–55%', what: `worst: ${worst.name}`, measured: worst.e, unit: '%', pass: sum.gate.styles, certainty: each.includes('FAIL') ? 'FAIL' : each.every((c) => c === 'PASS') ? 'PASS' : 'TOO CLOSE TO CALL' },
    { name: 'No finish family above 35%', target: '≤ 35%', what: `top: ${family || 'none'}`, measured: top, unit: '%', pass: sum.gate.finishes, certainty: gateCertainty(top, 0, 0.35) },
  ];
}

export interface CompareOptions { bouts: number; seed: number; workers?: number; warnings?: string[] }

/** `baseline` null = the shipped numbers. */
export async function compare(baseline: Proposal | null, proposal: Proposal, o: CompareOptions): Promise<Comparison> {
  const workers = o.workers ?? defaultWorkers();
  const run = async (p: Proposal | null): Promise<{ stats: BoutStat[]; side: Side }> => {
    const stats = await runBatch(p, o.bouts, o.seed, workers);
    return withProposal(p, () => {
      const summary = summarize(stats);
      return { stats, side: {
        id: p?.id ?? 'shipped', title: p?.title ?? 'Shipped numbers (packages/sim/src/config.ts)', status: p?.status ?? 'SHIPPED', hash: configHash(),
        changes: p?.changes ?? [], reasons: p?.reasons ?? {}, notes: p?.notes ?? '', summary, gates: gates(stats, summary), geometry: checkGeometry(),
      } };
    });
  };
  const a = await run(baseline), b = await run(proposal);
  const metrics = MEASURES.map(({ of, ...m }): Metric => {
    const x = of(a.stats), y = of(b.stats), diff = difference(x, y);
    return { ...m, baseline: x, proposal: y, diff, clear: diff.lo > 0 || diff.hi < 0 };
  });
  return { format: 'thumb-war/compare@1', bouts: o.bouts, seed: o.seed, warnings: o.warnings ?? [], baseline: a.side, proposal: b.side, metrics };
}

// ── Markdown ─────────────────────────────────────────────────────────────────────────

const num = (v: number, u: Unit): string => (Number.isNaN(v) ? 'no data' : u === '%' ? `${(v * 100).toFixed(1)}%` : u === 's' ? `${v.toFixed(1)} s` : v.toFixed(2));
const range = (e: Estimate, u: Unit): string => (Number.isNaN(e.value) ? 'no data' : `${num(e.value, u)} (${num(e.lo, u)} to ${num(e.hi, u)})`);
const signed = (e: Estimate, u: Unit): string => {
  if (Number.isNaN(e.value)) return 'no data';
  const f = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + (u === '%' ? `${Math.abs(v * 100).toFixed(1)} pts` : num(Math.abs(v), u));
  return `${f(e.value)} (${f(e.lo)} to ${f(e.hi)})`;
};

export function renderComparison(c: Comparison): string {
  const L: string[] = [];
  const { baseline: A, proposal: B } = c;
  L.push(`# ${B.title}`, '');
  if (B.status.startsWith('EXAMPLE')) L.push(`> **${B.status}.** This report shows what the tool produces. Its numbers are not a recommendation.`, '');
  L.push(`Status ${B.status} · proposal \`${B.id}\` against ${A.id === 'shipped' ? 'the shipped numbers' : `\`${A.id}\``} · ${c.bouts.toLocaleString('en-US')} bot bouts each · seed ${c.seed}`);
  L.push('', `Numbers used (hash): baseline \`${A.hash}\`, proposal \`${B.hash}\``, '');
  if (B.notes) L.push(B.notes, '');

  L.push('## Result', '', '| Check | Target | Baseline | Proposal |', '|---|---|---|---|');
  const cell = (g: Gate) => `**${g.pass ? 'PASS' : 'FAIL'}**${g.certainty === 'TOO CLOSE TO CALL' ? ' (too close to call)' : ''} · ${range(g.measured, g.unit)}${g.what ? ` · ${g.what}` : ''}`;
  A.gates.forEach((g, i) => L.push(`| ${g.name} | ${g.target} | ${cell(g)} | ${cell(B.gates[i]!)} |`));
  L.push(`| Geometry | works from both sides | **${A.geometry.verdict}** | **${B.geometry.verdict}** |`, '');
  L.push('The first three are the bible §16.4 gates. PASS and FAIL use the measured value; "too close to call" means the interval crosses the limit, so run more bouts.');
  if (c.bouts < 20_000) L.push('', `**Draft run:** the gates are defined for 20,000 bouts and this used ${c.bouts.toLocaleString('en-US')}.`);

  L.push('', '## Numbers changed', '');
  const table = (s: Side) => { L.push('| Number | Shipped | Proposal | Why |', '|---|---|---|---|', ...s.changes.map((x) => `| \`${x.path}\` | ${String(x.from)} | **${String(x.to)}** | ${(s.reasons[x.path] ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ')} |`), ''); };
  if (A.changes.length) { L.push(`Baseline \`${A.id}\` also differs from the shipped numbers:`, ''); table(A); L.push('The proposal:', ''); }
  if (B.changes.length) table(B); else L.push('None: this proposal equals the shipped numbers.', '');
  if (c.warnings.length) L.push('**Read this first**', '', ...c.warnings.map((w) => `- ${w}`), '');

  L.push('## What changed in the fights', '', 'Each value is followed by its 95% confidence interval. **Yes** means the difference is larger than chance usually produces. With this many rows, one or two can still say Yes by luck, so trust large and consistent changes most.', '');
  for (const group of [...new Set(c.metrics.map((m) => m.group))]) {
    L.push(`**${group}**`, '', '| | Baseline | Proposal | Difference | Clear? |', '|---|---|---|---|---|');
    for (const m of c.metrics.filter((x) => x.group === group)) L.push(`| ${m.label} | ${range(m.baseline, m.unit)} | ${range(m.proposal, m.unit)} | ${signed(m.diff, m.unit)} | ${m.clear ? '**Yes**' : 'no'} |`);
    L.push('');
  }
  const p1 = (v: number) => (Number.isNaN(v) ? '—' : `${(v * 100).toFixed(1)}%`);
  L.push('**Winning finishes by move family** (share of decided bouts)', '', '| Family | Baseline | Proposal |', '|---|---|---|');
  const fam = (s: Summary, k: string) => (s.families[k] ?? 0) / Math.max(1, s.bouts - s.draws);
  for (const k of [...new Set([...Object.keys(A.summary.families), ...Object.keys(B.summary.families)])].sort((x, y) => fam(B.summary, y) - fam(B.summary, x) || (x < y ? -1 : 1))) L.push(`| ${k} | ${p1(fam(A.summary, k))} | ${p1(fam(B.summary, k))} |`);
  const matrix = (title: string, ids: readonly string[], a: number[][], b: number[][]) => {
    L.push('', `**${title}** (row's win share against column, baseline → proposal)`, '', `| | ${ids.join(' | ')} |`, `|---|${ids.map(() => '---').join('|')}|`);
    ids.forEach((id, i) => L.push(`| **${id}** | ${ids.map((_, j) => (i === j ? '—' : `${p1(a[i]![j]!)} → ${p1(b[i]![j]!)}`)).join(' | ')} |`));
  };
  matrix('Styles', STYLE_IDS, A.summary.styleMatrix, B.summary.styleMatrix);
  matrix('Bots', BOT_KINDS, A.summary.botMatrix, B.summary.botMatrix);
  L.push('', '**Bout length** (share of bouts, 3-second buckets)', '', '| | Baseline | Proposal |', '|---|---|---|');
  A.summary.hist.forEach((v, i) => L.push(`| ${i === 10 ? 'reached the bell' : `${i * 3}–${i * 3 + 3} s`} | ${p1(v / A.summary.bouts)} | ${p1(B.summary.hist[i]! / B.summary.bouts)} |`));
  L.push('', '## Geometry of the proposal', '', renderGeometry(B.geometry), '', '---', '', 'Bots are a model of players, not players. Use this report to choose what to try on a phone, not to decide how it feels.');
  return L.join('\n');
}
