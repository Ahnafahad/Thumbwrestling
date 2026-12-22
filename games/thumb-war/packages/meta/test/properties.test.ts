import { writeFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyVerifiedResult, claimMilestone, equip, purchase, type Ctx } from '../src/api.ts';
import { COSMETIC_KINDS, DEFAULT_CONFIG, type MetaConfig } from '../src/config.ts';
import { validateProfile, type Profile } from '../src/profile.ts';
import { trophyFloor } from '../src/rules.ts';
import { freshProfile, ident, T0 } from './helpers.ts';

const HOUR = 3_600_000;
const config: MetaConfig = DEFAULT_CONFIG;
const itemIds = [...config.cosmetics.map((c) => c.id), 'missing-item'];
const milestoneIds = [...config.trophyRoad.map((m) => m.id), 'road-missing'];
const opId = (n: number) => `op-${String(n).padStart(6, '0')}`;

const resultArb = fc.record({
  t: fc.constant('result' as const),
  id: fc.integer({ min: 0, max: 40 }), // small pool → frequent duplicates
  mode: fc.constantFrom('quick', 'quick', 'quick', 'friend', 'ai'),
  format: fc.constantFrom(1, 3),
  outcome: fc.constantFrom('win', 'loss', 'loss', 'draw'),
  // mostly fresh results; a few expired (> 14 d) or from the future (> 5 min skew)
  age: fc.oneof(
    { weight: 8, arbitrary: fc.integer({ min: 0, max: 6 * 24 * HOUR }) },
    { weight: 1, arbitrary: fc.integer({ min: 15 * 24 * HOUR, max: 30 * 24 * HOUR }) },
    { weight: 1, arbitrary: fc.integer({ min: -2 * HOUR, max: 0 }) },
  ),
  noTrophyLoss: fc.boolean(),
});
const opArb = fc.oneof(
  { weight: 6, arbitrary: resultArb },
  { weight: 2, arbitrary: fc.record({ t: fc.constant('buy' as const), id: fc.integer({ min: 0, max: 20 }), retry: fc.boolean(), item: fc.constantFrom(...itemIds), priceOk: fc.boolean() }) },
  { weight: 1, arbitrary: fc.record({ t: fc.constant('claim' as const), m: fc.constantFrom(...milestoneIds) }) },
  { weight: 2, arbitrary: fc.record({ t: fc.constant('equip' as const), wrongSlot: fc.integer({ min: 0, max: 4 }).map((n) => n === 0), slot: fc.constantFrom('style', ...COSMETIC_KINDS), item: fc.option(fc.constantFrom(...itemIds, 'classic', 'quick-slip', 'heavy-knuckle'), { freq: 6 }) }) },
  { weight: 1, arbitrary: fc.record({ t: fc.constant('wait' as const), ms: fc.integer({ min: 0, max: 3 * 24 * HOUR }) }) },
);
type Op = typeof opArb extends fc.Arbitrary<infer T> ? T : never;

function step(p: Profile, op: Op, now: number) {
  const ctx: Ctx = { now, config };
  switch (op.t) {
    case 'result':
      return applyVerifiedResult(p, { matchId: opId(op.id), playerId: ident.playerId, mode: op.mode, format: op.format, outcome: op.outcome, endedAt: Math.max(0, now - op.age), ...(op.noTrophyLoss ? { noTrophyLoss: true } : {}) }, ctx);
    case 'buy': {
      const price = config.cosmetics.find((c) => c.id === op.item)?.price ?? 0;
      // `retry` reuses a per-item id (a client retrying), otherwise a pooled id (can collide across items)
      return purchase(p, { purchaseId: op.retry ? `retry-${op.item}` : opId(op.id), itemId: op.item, expectedPrice: op.priceOk ? price : price + 1 }, ctx);
    }
    case 'claim':
      return claimMilestone(p, { milestoneId: op.m }, ctx);
    case 'equip': {
      // usually the item's own slot (bias towards owned items so successes happen); sometimes a random one
      const owned = [...p.inventory.cosmetics, ...p.inventory.styles];
      const item = op.item !== null && owned.length > 0 && !op.wrongSlot ? owned[itemIds.indexOf(op.item) % owned.length] ?? op.item : op.item;
      const kind = item === null ? op.slot : (config.cosmetics.find((c) => c.id === item)?.kind ?? 'style');
      return equip(p, { slot: op.wrongSlot ? op.slot : kind, itemId: item }, ctx);
    }
    case 'wait':
      return null;
  }
}

/** Coverage counters: the properties must exercise real successes, not just rejections. */
const seen: Record<string, number> = {};
const count = (k: string) => (seen[k] = (seen[k] ?? 0) + 1);

/** Runs ops, checking invariants after every step. Returns the final profile. */
function run(ops: Op[], start = freshProfile()): Profile {
  let p = start;
  let now = T0;
  for (const op of ops) {
    if (op.t === 'wait') {
      now += op.ms;
      continue;
    }
    const before = p;
    const r = step(p, op, now);
    if (!r) continue;
    count(`${op.t}:${r.ok ? (r.duplicate ? 'dup' : 'ok') : r.error.code}`);
    if (r.ok) {
      p = r.profile;
      if (r.duplicate) {
        expect(p.coins).toBe(before.coins);
        expect(p.trophies).toBe(before.trophies);
        expect(p.stats).toEqual(before.stats);
      }
      if (op.t === 'result' && !r.duplicate && op.outcome !== 'win') {
        expect(p.trophies).toBeGreaterThanOrEqual(Math.min(before.trophies, trophyFloor(before.trophies, config)));
      }
      // replaying the very same request is always a no-op
      const again = step(p, op, now);
      if (again?.ok) {
        expect(again.profile.coins).toBe(p.coins);
        expect(again.profile.trophies).toBe(p.trophies);
        expect(again.profile.inventory).toEqual(p.inventory);
        expect(again.profile.stats).toEqual(p.stats);
      }
    } else {
      expect(r.profile === undefined || validateProfile(r.profile) === null).toBe(true);
    }
    expect(validateProfile(p)).toBeNull();
    expect(p.coins).toBeGreaterThanOrEqual(0);
    expect(p.trophies).toBeGreaterThanOrEqual(0);
    expect(p.coins).toBe(p.coinsEarnedTotal - p.coinsSpentTotal); // conservation: coins are only earned or spent
  }
  return p;
}

describe('properties over random operation sequences', () => {
  it('balances never negative, profile always valid, duplicates never pay, floors respected', () => {
    // start some runs rich and high-trophy so purchases, claims and unprotected losses all happen
    const startArb = fc.record({ coins: fc.integer({ min: 0, max: 3000 }), trophies: fc.integer({ min: 0, max: 1200 }) });
    fc.assert(
      fc.property(startArb, fc.array(opArb, { minLength: 20, maxLength: 150 }), (s0, ops) => {
        const start = { ...freshProfile(), coins: s0.coins, coinsEarnedTotal: s0.coins, trophies: s0.trophies, trophiesBest: s0.trophies };
        run(ops, start);
      }),
      { numRuns: 300 },
    );
    // minimum counts per outcome across the 300 runs (well below typical, so this is not flaky)
    const minimum: Record<string, number> = {
      'result:ok': 1000, 'result:dup': 100, 'result:RESULT_EXPIRED': 50, 'result:RESULT_FROM_FUTURE': 20,
      'buy:ok': 20, 'buy:dup': 1, 'buy:IDEMPOTENCY_CONFLICT': 1, 'claim:ok': 20, 'claim:dup': 10, 'equip:ok': 20,
    };
    for (const [k, min] of Object.entries(minimum)) expect(seen[k] ?? 0, k).toBeGreaterThanOrEqual(min);
    if (process.env.META_COVERAGE) writeFileSync(process.env.META_COVERAGE, JSON.stringify(seen));
  });

  it('injecting duplicate deliveries anywhere after the original changes nothing', () => {
    const uniqueResults = fc.uniqueArray(resultArb, { selector: (r) => r.id, maxLength: 60 }).map((rs) => rs.map((r) => ({ ...r, age: Math.abs(r.age) % (6 * 24 * HOUR) })));
    fc.assert(
      fc.property(uniqueResults, fc.array(fc.tuple(fc.nat(), fc.nat())), (rs, dupes) => {
        const clean = run(rs);
        const withDupes: Op[] = [...rs];
        for (const [a, b] of dupes) {
          if (rs.length === 0) break;
          const src = a % rs.length;
          const firstIdx = withDupes.indexOf(rs[src]!);
          const at = firstIdx + 1 + (b % (withDupes.length - firstIdx));
          withDupes.splice(at, 0, rs[src]!);
        }
        const dirty = run(withDupes);
        expect(dirty).toEqual(clean);
      }),
      { numRuns: 200 },
    );
  });

  it('beginner floors: a protected-tier player can never drop below their tier floor by losing', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 299 }), fc.array(fc.constantFrom(1, 3), { maxLength: 40 }), (start, formats) => {
        let p: Profile = { ...freshProfile(), trophies: start, trophiesBest: start };
        const floor = trophyFloor(start, config);
        let n = 0;
        for (const format of formats) {
          const r = applyVerifiedResult(p, { matchId: opId(n++), playerId: ident.playerId, mode: 'quick', format, outcome: 'loss', endedAt: T0 }, { now: T0, config });
          if (!r.ok) throw new Error(r.error.code);
          p = r.profile;
          expect(p.trophies).toBeGreaterThanOrEqual(floor);
        }
      }),
    );
  });
});
