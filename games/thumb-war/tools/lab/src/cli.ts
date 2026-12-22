// The lab's command line. See tools/lab/README.md. Exit codes: 0 fine, 1 `diff` found a difference, 2 something to fix.
import { parseArgs, type ParseArgsConfig } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STYLE_IDS, type StyleId } from '../../../packages/sim/src/index.ts';
import { BOT_KINDS, playBout, type BotKind } from '../../../packages/bots/src/index.ts';
import { compare, renderComparison } from './compare.ts';
import { checkGeometry, renderGeometry } from './geometry.ts';
import { INERT, LEAVES, specOf } from './numbers.ts';
import { PROPOSAL_FORMAT, parseProposal, proposalSchema, withProposal, type Proposal } from './proposal.ts';
import { divergence, loadReplays, makeLabReplay, trace, type LoadedReplay } from './replay.ts';

const LAB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HELP = `Thumb War lab (run from games/thumb-war)

  node tools/lab/src/cli.ts <command>

  numbers [word]                     list every number you can change (optionally only those containing a word)
  new <id>                           start a proposal: tools/lab/proposals/<id>.json
  check <proposal.json>              validate it and check that contact, pins and reversals still work (2 seconds)
        [--styles classic,quickSlip]   [--replays <folder>] save an example replay of each opening
  compare <proposal.json>            bot fights with the shipped numbers and with yours; writes a report
        [--baseline <other.json>]      compare against another proposal instead of the shipped numbers
        [--bouts 20000] [--seed 1] [--out tools/lab/reports]
  replay --out <file.json>           record one bot fight for the inspector
        [--p1 hustler] [--p2 lightning] [--styles classic,classic] [--seed 1] [--proposal <proposal.json>]
        [--from <replay.json>]         reuse the inputs of an existing replay instead
  diff <a.json> <b.json>             first frame where two replays differ
  inspect [--port 4180]              open the replay inspector on this computer
  schema                             rewrite proposals/proposal.schema.json after the sim gained a number
`;

class UserError extends Error {}
const bad = (m: string): never => { throw new UserError(m); };

function options<T extends NonNullable<ParseArgsConfig['options']>>(args: string[], opts: T, files: number, usage: string) {
  let r;
  try { r = parseArgs({ args, options: opts, allowPositionals: true, strict: true }); } catch (e) { return bad((e as Error).message); }
  if (r.positionals.length !== files) bad(`usage: ${usage}`);
  return r;
}
const str = { type: 'string' } as const;
function whole(name: string, v: string, min: number, max: number): number {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : bad(`--${name} must be a whole number from ${min} to ${max}, got "${v}"`);
}
function oneOf<T extends string>(name: string, v: string, all: readonly T[]): T {
  return all.includes(v as T) ? (v as T) : bad(`--${name}: "${v}" is not one of ${all.join(', ')}`);
}
function stylesOf(v: string): [StyleId, StyleId] {
  const s = v.split(',');
  if (s.length !== 2) bad('--styles needs two styles, like classic,quickSlip');
  return [oneOf('styles', s[0]!, STYLE_IDS), oneOf('styles', s[1]!, STYLE_IDS)];
}
function read(file: string): string {
  try { return fs.readFileSync(file, 'utf8'); } catch (e) { return bad(`cannot read ${file}: ${(e as NodeJS.ErrnoException).code === 'ENOENT' ? 'no such file' : (e as Error).message}`); }
}
function readProposal(file: string): { proposal: Proposal; warnings: string[] } {
  const r = parseProposal(read(file));
  if (!r.proposal) return bad(`${file} has ${r.errors.length} problem${r.errors.length > 1 ? 's' : ''}:\n${r.errors.map((e) => `  - ${e}`).join('\n')}`);
  return { proposal: r.proposal, warnings: r.warnings };
}
function readReplay(file: string): LoadedReplay {
  const r = loadReplays(read(file), path.basename(file));
  if (!r.replays.length) return bad(r.errors.join('\n'));
  if (r.replays.length > 1) bad(`${file} holds ${r.replays.length} replays; open it in the inspector to pick one`);
  return r.replays[0]!;
}
function write(file: string, text: string): void {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, text.endsWith('\n') ? text : `${text}\n`);
  console.log(`wrote ${path.relative(process.cwd(), file) || file}`);
}

const commands: Record<string, (args: string[]) => void | number | Promise<void | number>> = {
  numbers(args) {
    const word = (args[0] ?? '').toLowerCase();
    const rows = LEAVES.filter((l) => !specOf(l).locked && !INERT.includes(l.path) && `${l.path} ${specOf(l).text}`.toLowerCase().includes(word));
    if (!rows.length) bad(`no number matches "${word}"`);
    for (const l of rows) {
      const s = specOf(l);
      console.log(`${l.path.padEnd(40)} ${String(l.value).padStart(10)}  ${s.text} [${s.unit}${s.min !== undefined ? `, ${s.min} to ${s.max}` : ''}]`);
    }
  },
  new(args) {
    const { values, positionals } = options(args, { dir: str }, 1, 'new <id>');
    const id = positionals[0]!;
    const text = JSON.stringify({ $schema: './proposal.schema.json', format: PROPOSAL_FORMAT, id, title: id, status: 'DRAFT', author: '', notes: '', config: {}, styles: {}, reasons: {} }, null, 2);
    const r = parseProposal(text);
    if (!r.proposal) bad(r.errors.join('\n'));
    const file = path.join(values.dir ?? path.join(LAB, 'proposals'), `${id}.json`);
    if (fs.existsSync(file)) bad(`${file} already exists`);
    write(file, text);
  },
  check(args) {
    const { values, positionals } = options(args, { styles: str, replays: str }, 1, 'check <proposal.json>');
    const { proposal, warnings } = readProposal(positionals[0]!);
    const styles = stylesOf(values.styles ?? 'classic,classic');
    console.log(`${proposal.title} [${proposal.status}]\n`);
    for (const c of proposal.changes) console.log(`  ${c.path}: ${String(c.from)} → ${String(c.to)}`);
    if (!proposal.changes.length) console.log('  no numbers changed');
    for (const w of warnings) console.log(`  note: ${w}`);
    const report = withProposal(proposal, () => checkGeometry(styles));
    console.log(`\n${renderGeometry(report)}`);
    if (values.replays) {
      for (const o of [...report.sides[0].attacks, ...report.sides[0].openings]) {
        if (o.example?.replay) write(path.join(values.replays, `${proposal.id}-${o.id}.json`), JSON.stringify(makeLabReplay(`${o.name}: ${o.example.how}`, o.example.replay, proposal)));
      }
    }
  },
  async compare(args) {
    const { values, positionals } = options(args, { baseline: str, bouts: str, seed: str, out: str }, 1, 'compare <proposal.json>');
    const { proposal, warnings } = readProposal(positionals[0]!);
    const baseline = values.baseline ? readProposal(values.baseline).proposal : null;
    const bouts = whole('bouts', values.bouts ?? '20000', 256, 1_000_000);
    const seed = whole('seed', values.seed ?? '1', 0, 0xffffffff);
    const c = await compare(baseline, proposal, { bouts, seed, warnings });
    const dir = path.join(values.out ?? path.join(LAB, 'reports'), proposal.id);
    write(path.join(dir, 'compare.md'), renderComparison(c));
    write(path.join(dir, 'compare.json'), JSON.stringify(c, (k, v: unknown) => (k === 'replay' ? undefined : v), 1));
    console.log('');
    c.baseline.gates.forEach((g, i) => { const b = c.proposal.gates[i]!; console.log(`${g.name.padEnd(30)} baseline ${g.pass ? 'PASS' : 'FAIL'}   proposal ${b.pass ? 'PASS' : 'FAIL'}${b.certainty === 'TOO CLOSE TO CALL' ? ' (too close to call)' : ''}`); });
    console.log(`${'Geometry'.padEnd(30)} baseline ${c.baseline.geometry.verdict}   proposal ${c.proposal.geometry.verdict}`);
  },
  replay(args) {
    const { values } = options(args, { p1: str, p2: str, styles: str, seed: str, proposal: str, from: str, out: str }, 0, 'replay --out <file.json>');
    const out = values.out ?? bad('replay needs --out <file.json>');
    const proposal = values.proposal ? readProposal(values.proposal).proposal : null;
    if (values.from) {
      if (values.p1 ?? values.p2 ?? values.styles ?? values.seed) bad('--from reuses a recorded fight, so --p1, --p2, --styles and --seed do not apply');
      const src = readReplay(values.from);
      write(out, JSON.stringify(makeLabReplay(`${src.name} · ${proposal?.id ?? 'shipped numbers'}`, src.replay, proposal)));
      return;
    }
    const kinds: [BotKind, BotKind] = [oneOf('p1', values.p1 ?? 'hustler', BOT_KINDS), oneOf('p2', values.p2 ?? 'lightning', BOT_KINDS)];
    const seed = whole('seed', values.seed ?? '1', 0, 0xffffffff);
    const styles = stylesOf(values.styles ?? 'classic,classic');
    const run = withProposal(proposal, () => playBout(kinds, styles, seed));
    write(out, JSON.stringify(makeLabReplay(`${kinds.join(' vs ')} · seed ${seed} · ${proposal?.id ?? 'shipped numbers'}`, run.replay, proposal)));
  },
  diff(args) {
    const { positionals } = options(args, {}, 2, 'diff <a.json> <b.json>');
    const [a, b] = positionals.map((f) => trace(readReplay(f))) as [ReturnType<typeof trace>, ReturnType<typeof trace>];
    for (const t of [a, b]) if (t.recordedMismatch) console.log(`note: "${t.source.name}" no longer matches its own recording from frames ${t.recordedMismatch.from}–${t.recordedMismatch.to}; the rules or numbers changed since`);
    const d = divergence(a, b);
    if (!d) { console.log('Identical on every frame.'); return 0; }
    console.log(d.stateFrame === null ? 'The fights are identical.' : `First difference: frame ${d.stateFrame}`);
    console.log(d.cause);
    for (const f of d.fields) console.log(`  ${f.path.padEnd(16)} A ${f.a}   B ${f.b}`);
    return 1;
  },
  async inspect(args) {
    const { values } = options(args, { port: str }, 0, 'inspect');
    const { serveInspector } = await import('./serve.ts');
    const url = await serveInspector(whole('port', values.port ?? '4180', 1, 65535));
    console.log(`Replay inspector: ${url}  (this computer only; Ctrl+C stops it)`);
  },
  schema() { write(path.join(LAB, 'proposals', 'proposal.schema.json'), JSON.stringify(proposalSchema(), null, 1)); },
};

const [name, ...rest] = process.argv.slice(2);
try {
  if (name === undefined || name === 'help' || name === '--help') console.log(HELP);
  else if (!Object.hasOwn(commands, name)) bad(`unknown command "${name}"\n\n${HELP}`);
  else process.exitCode = (await commands[name]!(rest)) ?? 0;
} catch (e) {
  if (!(e instanceof UserError)) throw e;
  console.error(e.message);
  process.exitCode = 2;
}
