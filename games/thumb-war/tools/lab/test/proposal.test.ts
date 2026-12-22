import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { CONFIG, STYLES } from '../../../packages/sim/src/index.ts';
import { playBout } from '../../../packages/bots/src/index.ts';
import { verifyGolden, type GoldenFile } from '../../../tests/golden/verify.ts';
import { INERT, LEAVES, SPECS } from '../src/numbers.ts';
import { configHash, parseProposal, proposalSchema, withProposal, type Proposal } from '../src/proposal.ts';

const golden = JSON.parse(fs.readFileSync(new URL('../../../tests/golden/replays.json', import.meta.url), 'utf8')) as GoldenFile;
const text = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ format: 'thumb-war/proposal@1', id: 'test-one', title: 'Test', status: 'DRAFT', ...over });
const errorsOf = (t: string) => parseProposal(t).errors.join('\n');
const ok = (over: Record<string, unknown>): Proposal => {
  const r = parseProposal(text(over));
  if (!r.proposal) throw new Error(r.errors.join('\n'));
  return r.proposal;
};

describe('proposal validation', () => {
  it('accepts a partial set of numbers and lists what changes', () => {
    const r = parseProposal(text({ config: { world: { baseY: 480 } }, styles: { trapArtist: { maxGrip: 92 } } }));
    expect(r.errors).toEqual([]);
    expect(r.proposal!.changes).toEqual([
      { path: 'world.baseY', from: 600, to: 480 },
      { path: 'styles.trapArtist.maxGrip', from: 85, to: 92 },
    ]);
  });
  it('names the line and column of broken JSON', () => {
    expect(errorsOf('{\n  "format": oops\n}')).toMatch(/not valid JSON.*line 2/s);
  });
  it('rejects a key written twice (JSON would silently keep the last)', () => {
    expect(errorsOf('{"format":"thumb-war/proposal@1","id":"a","title":"t","status":"DRAFT","config":{"world":{"baseY":480,"baseY":500}}}'))
      .toMatch(/config\.world\.baseY.*twice/);
  });
  it('does not confuse equal keys in different objects, or braces inside strings', () => {
    expect(errorsOf(text({ notes: 'a "quoted" {brace', config: { moves: { jab: { s: 5 }, lunge: { s: 13 } } } }))).toBe('');
  });
  it('suggests the right name for a typo', () => {
    expect(errorsOf(text({ config: { world: { basey: 480 } } }))).toMatch(/world\.basey.*did you mean "baseY"/);
    expect(errorsOf(text({ confg: {} }))).toMatch(/did you mean "config"/);
  });
  it('does not accept inherited object names as numbers', () => {
    expect(errorsOf(text({ config: { constructor: 1 } }))).toMatch(/constructor.*unknown/);
    expect(errorsOf('{"format":"thumb-war/proposal@1","id":"a","title":"t","status":"DRAFT","config":{"__proto__":{"x":1}}}')).toMatch(/__proto__.*unknown/);
  });
  it.each([
    ['a fraction', 480.5, /whole number/],
    ['a string', '480', /whole number/],
    ['null', null, /whole number/],
    ['too big', 9_999_999, /between/],
  ])('rejects %s', (_n, v, re) => {
    expect(errorsOf(text({ config: { world: { baseY: v } } }))).toMatch(re);
  });
  it('refuses locked numbers', () => {
    expect(errorsOf(text({ config: { fps: 30 } }))).toMatch(/fps.*locked/);
    expect(errorsOf(text({ config: { simVersion: 2 } }))).toMatch(/simVersion.*locked/);
    expect(errorsOf(text({ config: { clock: { bellAt: 2400 } } }))).toMatch(/bellAt.*between/);
  });
  it('checks numbers against each other, including shipped ones that were not changed', () => {
    expect(errorsOf(text({ config: { moves: { jab: { dispMin: 300 } } } }))).toMatch(/dispMin \(300\).*dispMax \(220\)/);
    expect(errorsOf(text({ config: { world: { reach: 300 } } }))).toMatch(/restReach/);
    expect(errorsOf(text({ config: { clock: { sweatyAt: 1600 } } }))).toMatch(/sweatyAt/);
    expect(errorsOf(text({ config: { moves: { step: { s: 1 } } } }))).toMatch(/quickSlip/);
  });
  it('reports every problem at once', () => {
    expect(parseProposal(text({ id: 'Bad Id!', status: 'SHIPPED', config: { world: { baseY: 1.5, foo: 1 } } })).errors.length).toBe(4);
  });
  it('warns about numbers the sim ignores, bot blind spots and open decisions', () => {
    const w = parseProposal(text({ config: { moves: { pin: { rHit: 5 } }, world: { tuckContactBonus: -60, contactR: 200 }, clash: { timingRef: 'activeStart' }, clock: { lateRegenPerFrame: 30 } } })).warnings.join('\n');
    expect(w).toMatch(/moves\.pin\.rHit.*no effect/);
    expect(w).toMatch(/world\.tuckContactBonus.*bots/);
    expect(w).not.toMatch(/world\.contactR/); // the bots read this one
    expect(w).toMatch(/D8/);
    expect(w).toMatch(/D9/);
  });
  it('warns when a value equals the shipped one', () => {
    expect(parseProposal(text({ config: { world: { baseY: 600 } } })).warnings.join()).toMatch(/same as the shipped/);
  });
});

describe('number catalogue', () => {
  it('describes every number in the sim config (add new ones to tools/lab/src/numbers.ts)', () => {
    expect(LEAVES.filter((l) => !SPECS[l.path]).map((l) => l.path)).toEqual([]);
    expect(Object.keys(SPECS).filter((p) => !LEAVES.some((l) => l.path === p))).toEqual([]);
  });
  it('accepts every shipped number as valid', () => {
    const config = JSON.parse(JSON.stringify(CONFIG)) as Record<string, unknown>;
    delete config.simVersion; delete config.fps;
    expect(errorsOf(text({ config, styles: STYLES }))).toBe('');
  });
  it('the numbers marked "no effect" really change nothing in the golden replays', () => {
    for (const path of INERT) {
      const keys = path.split('.');
      const last = keys.pop()!;
      const o = keys.reduce((a, k) => a[k] as Record<string, unknown>, CONFIG as unknown as Record<string, unknown>);
      const old = o[last];
      o[last] = typeof old === 'boolean' ? !old : (old as number) + 7;
      try { expect(verifyGolden(golden).every((r) => r.ok), path).toBe(true); } finally { o[last] = old; }
    }
  });
  it('the committed JSON schema is up to date (node tools/lab/src/cli.ts schema)', () => {
    expect(JSON.parse(fs.readFileSync(new URL('../proposals/proposal.schema.json', import.meta.url), 'utf8'))).toEqual(proposalSchema());
  });
});

describe('running with a proposal', () => {
  const p = ok({ config: { world: { baseY: 480, baseX: 180 }, moves: { jab: { cost: 9 } } }, styles: { trapArtist: { maxGrip: 92 } } });
  const bout = () => JSON.stringify(playBout(['hustler', 'lightning'], ['trapArtist', 'classic'], 5).bout);

  it('changes the fight inside and leaves the shipped numbers untouched outside', () => {
    const before = JSON.stringify([CONFIG, STYLES]);
    const shipped = bout();
    const inside = withProposal(p, () => { expect(CONFIG.world.baseY).toBe(480); expect(STYLES.trapArtist.maxGrip).toBe(92); return bout(); });
    expect(inside).not.toBe(shipped);
    expect(withProposal(p, bout)).toBe(inside);
    expect(JSON.stringify([CONFIG, STYLES])).toBe(before);
    expect(bout()).toBe(shipped);
  });
  it('restores after an error', () => {
    expect(() => withProposal(p, () => { throw new Error('boom'); })).toThrow('boom');
    expect(CONFIG.world.baseY).toBe(600);
  });
  it('nesting starts from the shipped numbers, not from the outer proposal', () => {
    const q = ok({ config: { pin: { beats: 4 } } });
    withProposal(p, () => {
      withProposal(q, () => { expect(CONFIG.world.baseY).toBe(600); expect(CONFIG.pin.beats).toBe(4); });
      expect(CONFIG.world.baseY).toBe(480);
      expect(CONFIG.pin.beats).toBe(3);
    });
  });
  it('refuses async work, which would run after the numbers are restored', () => {
    expect(() => withProposal(p, async () => 1)).toThrow(/synchronous/);
  });
  it('golden replays are identical with no proposal, with an empty one, and after a real one', () => {
    const all = () => verifyGolden(golden).filter((r) => r.ok).length;
    expect(all()).toBe(golden.cases.length);
    expect(withProposal(ok({}), all)).toBe(golden.cases.length);
    expect(withProposal(p, all)).toBeLessThan(golden.cases.length);
    expect(all()).toBe(golden.cases.length);
  });
  it('the config hash identifies the numbers, not the file', () => {
    const h = configHash();
    expect(withProposal(ok({ id: 'other', title: 'x' }), configHash)).toBe(h);
    expect(withProposal(p, configHash)).not.toBe(h);
  });
});
