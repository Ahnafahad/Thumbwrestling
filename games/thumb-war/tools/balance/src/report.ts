// Aggregates bout records into the §16.4 balance-gate metrics and renders them as Markdown.
import { CONFIG, MOVE_IDS, OPENING_NAMES, STYLE_IDS } from '../../../packages/sim/src/index.ts';
import { BOT_KINDS } from '../../../packages/bots/src/index.ts';
import type { BoutStat } from './batch.ts';

/** Which move gets the credit for a winning finish (gate: no single move > 35%). */
const FINISH_MOVE: Record<string, string> = {
  whiffLunge: 'Lunge whiff punished (Pin)', pressLunge: 'Lunge (Press → Pin)', whiffFlank: 'Flank whiff punished (Pin)',
  pressFlank: 'Flank (Press → Pin)', parried: 'Counter (Parry → Pin)', whiffCounter: 'Counter whiff punished (Pin)',
  whiffPin: 'Pin whiff punished (Pin)', slip: 'Grip attrition (Slip → Pin)', reversal: 'Reversal', none: 'Pin (other)',
};
/** Move family used for the 35% rule (a family = the move whose use created the finish). */
const FAMILY: Record<string, string> = {
  whiffLunge: 'lunge', pressLunge: 'lunge', whiffFlank: 'flank', pressFlank: 'flank', parried: 'counter',
  whiffCounter: 'counter', whiffPin: 'pin', slip: 'grip', reversal: 'reversal', none: 'pin',
};

export interface Summary {
  bouts: number;
  medianS: number;
  p10S: number;
  p90S: number;
  falls: number;
  bellGrip: number;
  bellCenter: number;
  draws: number;
  seatP1: number;
  styleMatrix: number[][]; // [a][b] = win share of style a vs style b (draw = ½), both seats pooled
  styleN: number[][];
  botMatrix: number[][];
  finishes: Record<string, number>; // winning-finish label → count
  families: Record<string, number>; // incl. bell decisions
  perBout: Record<string, number>;
  /** bout-length histogram, 3-second buckets (last bucket = reached the bell) */
  hist: number[];
  gate: { median: boolean; styles: boolean; finishes: boolean; maxFamily: [string, number]; worstStyle: [string, number] };
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function summarize(stats: BoutStat[]): Summary {
  const n = stats.length;
  const frames = stats.map((s) => s.f).sort((a, b) => a - b);
  const q = (p: number) => frames[Math.min(n - 1, Math.floor(p * n))]! / CONFIG.fps;
  const ns = STYLE_IDS.length, nb = BOT_KINDS.length;
  const sw = Array.from({ length: ns }, () => new Array<number>(ns).fill(0));
  const sn = Array.from({ length: ns }, () => new Array<number>(ns).fill(0));
  const bw = Array.from({ length: nb }, () => new Array<number>(nb).fill(0));
  const bn = Array.from({ length: nb }, () => new Array<number>(nb).fill(0));
  const finishes: Record<string, number> = {};
  const families: Record<string, number> = {};
  const totals: Record<string, number> = {};
  let falls = 0, bellGrip = 0, bellCenter = 0, draws = 0, p1 = 0;
  for (const s of stats) {
    const share = [s.w === 0 ? 1 : s.w === 2 ? 0.5 : 0, s.w === 1 ? 1 : s.w === 2 ? 0.5 : 0];
    p1 += share[0]!;
    for (const seat of [0, 1]) {
      const a = s.s[seat]!, b = s.s[1 - seat]!;
      sw[a]![b]! += share[seat]!; sn[a]![b]!++;
      const ka = s.k[seat]!, kb = s.k[1 - seat]!;
      bw[ka]![kb]! += share[seat]!; bn[ka]![kb]!++;
    }
    if (s.e === 1) {
      falls++;
      const name = OPENING_NAMES[s.fin] ?? 'none';
      finishes[FINISH_MOVE[name] ?? name] = (finishes[FINISH_MOVE[name] ?? name] ?? 0) + 1;
      families[FAMILY[name] ?? name] = (families[FAMILY[name] ?? name] ?? 0) + 1;
    } else if (s.r === 1) { bellGrip++; families['bell: Grip lead'] = (families['bell: Grip lead'] ?? 0) + 1; }
    else if (s.r === 2) { bellCenter++; families['bell: center line'] = (families['bell: center line'] ?? 0) + 1; }
    else draws++;
    for (const [k, v] of Object.entries(s.ev)) totals[k] = (totals[k] ?? 0) + v;
  }
  const perBout: Record<string, number> = {};
  for (const [k, v] of Object.entries(totals)) {
    const [type, code] = k.split(':');
    const label = code !== undefined ? `${type} ${MOVE_IDS[Number(code)]}` : type!;
    perBout[label] = v / n;
  }
  const styleMatrix = sw.map((row, a) => row.map((w, b) => (sn[a]![b]! ? w / sn[a]![b]! : NaN)));
  const botMatrix = bw.map((row, a) => row.map((w, b) => (bn[a]![b]! ? w / bn[a]![b]! : NaN)));
  let worstStyle: [string, number] = ['', 0.5];
  for (let a = 0; a < ns; a++) for (let b = 0; b < ns; b++) {
    if (a === b) continue;
    const v = styleMatrix[a]![b]!;
    if (Math.abs(v - 0.5) > Math.abs(worstStyle[1] - 0.5)) worstStyle = [`${STYLE_IDS[a]} vs ${STYLE_IDS[b]}`, v];
  }
  const decisive = n - draws;
  let maxFamily: [string, number] = ['', 0];
  for (const [k, v] of Object.entries(families)) if (v / decisive > maxFamily[1]) maxFamily = [k, v / decisive];
  const medianS = q(0.5);
  const hist = new Array<number>(11).fill(0);
  for (const s of stats) hist[s.f >= CONFIG.clock.bellAt ? 10 : Math.min(9, Math.floor(s.f / (3 * CONFIG.fps)))]!++;
  return {
    bouts: n, medianS, p10S: q(0.1), p90S: q(0.9), falls, bellGrip, bellCenter, draws, seatP1: p1 / n,
    styleMatrix, styleN: sn, botMatrix, finishes, families, perBout, hist,
    gate: {
      median: medianS >= 15 && medianS <= 25,
      styles: Math.abs(worstStyle[1] - 0.5) <= 0.05,
      finishes: maxFamily[1] <= 0.35,
      maxFamily, worstStyle,
    },
  };
}

const mark = (ok: boolean) => (ok ? 'PASS' : 'FAIL');

export function renderMarkdown(sum: Summary, meta: { label: string; seed: number; sets: string[]; seconds: number }): string {
  const L: string[] = [];
  const decisive = sum.bouts - sum.draws;
  L.push(`### ${meta.label}`, '');
  L.push(`${sum.bouts.toLocaleString('en-US')} bot-vs-bot bouts · seed ${meta.seed} · ${meta.sets.length ? `overrides \`${meta.sets.join(' ')}\`` : 'config as committed'} · ${meta.seconds.toFixed(1)} s wall time`, '');
  L.push('| §16.4 gate | Target | Result | |', '|---|---|---|---|');
  L.push(`| Median bout length | 15–25 s | ${sum.medianS.toFixed(1)} s (p10 ${sum.p10S.toFixed(1)}, p90 ${sum.p90S.toFixed(1)}) | ${mark(sum.gate.median)} |`);
  L.push(`| Every style pair | 45–55% | worst: ${sum.gate.worstStyle[0] || '—'} ${pct(sum.gate.worstStyle[1])} | ${mark(sum.gate.styles)} |`);
  L.push(`| No move family > 35% of winning finishes | ≤ 35% | top: ${sum.gate.maxFamily[0]} ${pct(sum.gate.maxFamily[1])} | ${mark(sum.gate.finishes)} |`);
  L.push(`| Seat bias (P1 win share) | 50% | ${pct(sum.seatP1)} | ${mark(Math.abs(sum.seatP1 - 0.5) < 0.02)} |`, '');
  L.push('**How bouts end:** ' + [
    `fall (pin) ${pct(sum.falls / sum.bouts)}`, `bell on Grip ${pct(sum.bellGrip / sum.bouts)}`,
    `bell on center line ${pct(sum.bellCenter / sum.bouts)}`, `draw ${pct(sum.draws / sum.bouts)}`,
  ].join(' · '), '');
  const bar = (v: number) => '█'.repeat(Math.round((v / sum.bouts) * 60));
  L.push('**Bout length** (3-second buckets):', '', '```');
  sum.hist.forEach((v, i) => L.push(`${i === 10 ? '  bell ' : `${String(i * 3).padStart(2)}–${String(i * 3 + 3).padStart(2)}s`} ${pct(v / sum.bouts).padStart(6)} ${bar(v)}`));
  L.push('```', '');
  L.push('**Winning finishes by move family** (share of decisive bouts):', '');
  L.push('| Family | Share |', '|---|---|');
  for (const [k, v] of Object.entries(sum.families).sort((a, b) => b[1] - a[1])) L.push(`| ${k} | ${pct(v / decisive)} |`);
  L.push('', '**Style matrix** (row style\'s win share vs column style; draws count ½; both seats, all bots):', '');
  L.push(`| | ${STYLE_IDS.join(' | ')} |`, `|---|${STYLE_IDS.map(() => '---').join('|')}|`);
  sum.styleMatrix.forEach((row, a) => L.push(`| **${STYLE_IDS[a]}** | ${row.map((v) => pct(v)).join(' | ')} |`));
  L.push('', '**Bot matrix** (row bot\'s win share vs column bot):', '');
  L.push(`| | ${BOT_KINDS.join(' | ')} |`, `|---|${BOT_KINDS.map(() => '---').join('|')}|`);
  sum.botMatrix.forEach((row, a) => L.push(`| **${BOT_KINDS[a]}** | ${row.map((v) => pct(v)).join(' | ')} |`));
  L.push('', '**Per-bout event rates:**', '');
  const keys = Object.keys(sum.perBout).filter((k) => !/^(phaseChange|bell|boutEnd|pinRingOff)$/.test(k)).sort((a, b) => sum.perBout[b]! - sum.perBout[a]!);
  L.push(keys.map((k) => `${k} ${sum.perBout[k]!.toFixed(2)}`).join(' · '), '');
  return L.join('\n');
}
