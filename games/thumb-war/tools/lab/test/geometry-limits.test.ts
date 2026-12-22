import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { checkGeometry } from '../src/geometry.ts';
import { configHash, parseProposal, withProposal } from '../src/proposal.ts';

const load = (rel: string) => parseProposal(fs.readFileSync(new URL(rel, import.meta.url), 'utf8')).proposal!;
const make = (config: object) => parseProposal(JSON.stringify({ format: 'thumb-war/proposal@1', id: 'x', title: 'x', status: 'DRAFT', config })).proposal!;
const sketch = load('./fixtures/bible-sketch.json');
const example = load('../proposals/example-g1-geometry.json');

describe('impossible and unusual numbers', () => {
  it('reports the bible §4.2 sketch as broken: tips stay 300 apart', () => {
    const r = withProposal(sketch, () => checkGeometry());
    expect(r.verdict).toBe('BROKEN');
    expect(r.space.closestTips).toBe(300);
    expect(r.space.contactSpare).toBe(-140);
    expect(r.sides.every((s) => s.attacks.every((a) => a.setupMoves === null) && s.openings.every((o) => o.worked === 0))).toBe(true);
    expect(r.problems.join('\n')).toMatch(/never touch/);
    expect(r.problems.join('\n')).toMatch(/center line/);
  });
  it('finds that offset bases need a set-up move or a sideways attack', () => {
    const r = withProposal(example, () => checkGeometry());
    const lunge = r.sides[0].attacks.find((a) => a.id === 'lunge')!;
    expect(Math.max(...lunge.neutral)).toBeLessThan(0); // 360 sideways > 160 contact distance
    expect(lunge.setupMoves).toBe(1);
    expect(r.sidesMatch).toBe(true);
    expect(r.sides[0].parryReversal.worked).toBeGreaterThan(0); // found after a set-up move
    const [l, rt] = ['flankLeft', 'flankRight'].map((id) => r.sides[0].attacks.find((a) => a.id === id)!);
    expect(Math.max(...rt!.neutral)).toBeGreaterThan(Math.max(...l!.neutral)); // the opponent is to the right
  });
  it('says when no reversal is possible', () => {
    const r = withProposal(make({ pin: { reverseMinGrip: 150 } }), () => checkGeometry());
    expect(r.kickOut.every((k) => k.reversalFrames === 0)).toBe(true);
    expect(r.warnings.join('\n')).toMatch(/kick-out reversal/i);
  });
  it('says when nobody can kick out in time', () => {
    const r = withProposal(make({ pin: { arcPeriod: 360 } }), () => checkGeometry());
    expect(r.verdict).toBe('BROKEN');
    expect(r.problems.join('\n')).toMatch(/kick out/i);
  });
  it('leaves the shipped numbers alone', () => {
    const before = configHash();
    withProposal(sketch, () => { try { checkGeometry(); } finally { expect(configHash()).not.toBe(before); } });
    expect(configHash()).toBe(before);
  });
});
