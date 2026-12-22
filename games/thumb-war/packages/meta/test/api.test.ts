import { describe, expect, it } from 'vitest';
import { applyVerifiedResult, authenticate, claimAllMilestones, claimMilestone, equip, exportBackup, importBackup, purchase, setFlag } from '../src/api.ts';
import { DEFAULT_CONFIG, type MetaConfig } from '../src/config.ts';
import { formatBackupCode, hashDeviceSecret, newDeviceIdentity, parseBackupCode } from '../src/identity.ts';
import { validateProfile, type Profile } from '../src/profile.ts';
import { ctxAt, DAY, errCode, freshProfile, ident, mid, result, T0, unwrap, withTrophies } from './helpers.ts';

const ctx = ctxAt(T0);
const rich = (coins: number): Profile => ({ ...freshProfile(), coins, coinsEarnedTotal: coins });

describe('applyVerifiedResult', () => {
  it('Bo1 win: +18 trophies, 20 coins + 50 first-win-of-day', () => {
    const r = unwrap(applyVerifiedResult(freshProfile(), result({ format: 1 }), ctx));
    expect(r.receipt).toMatchObject({ trophiesDelta: 18, coinsDelta: 70, trophies: 18, coins: 70 });
    expect(r.profile.stats).toEqual({ matches: 1, wins: 1, losses: 0, draws: 0 });
    expect(validateProfile(r.profile)).toBeNull();
  });
  it('Bo3 win +30; the first-win bonus pays once per day and resets the next day', () => {
    let p = unwrap(applyVerifiedResult(freshProfile(), result({ format: 3 }), ctx)).profile;
    const second = unwrap(applyVerifiedResult(p, result({ format: 3 }), ctx));
    expect(second.receipt).toMatchObject({ trophiesDelta: 30, coinsDelta: 20 });
    p = second.profile;
    const nextDay = unwrap(applyVerifiedResult(p, result({ endedAt: T0 + DAY }), ctxAt(T0 + DAY)));
    expect(nextDay.receipt.coinsDelta).toBe(70);
  });
  it('a duplicated result never pays twice, and returns the original deltas', () => {
    const res = result();
    const first = unwrap(applyVerifiedResult(freshProfile(), res, ctx));
    const again = unwrap(applyVerifiedResult(first.profile, res, ctxAt(T0 + 1000)));
    expect(again.duplicate).toBe(true);
    expect(again.profile).toEqual(first.profile);
    expect(again.receipt).toMatchObject({ trophiesDelta: 18, coinsDelta: 70, detail: null });
  });
  it('the same match id with a different outcome is still a duplicate (first verified result wins)', () => {
    const res = result();
    const first = unwrap(applyVerifiedResult(freshProfile(), res, ctx));
    const flipped = unwrap(applyVerifiedResult(first.profile, { ...res, outcome: 'loss' }, ctx));
    expect(flipped.duplicate).toBe(true);
    expect(flipped.profile.trophies).toBe(18);
  });
  it('losses respect beginner tier floors and never go below 0', () => {
    const loss = (p: Profile) => unwrap(applyVerifiedResult(p, result({ outcome: 'loss', format: 3 }), ctx));
    expect(loss(freshProfile()).receipt.trophiesDelta).toBe(0);
    expect(loss(withTrophies(105)).profile.trophies).toBe(100); // tier-2 floor
    expect(loss(withTrophies(215)).profile.trophies).toBe(200); // tier-3 floor
    expect(loss(withTrophies(310)).profile.trophies).toBe(290); // tier 4: unprotected
  });
  it('noTrophyLoss (server-set disconnect protection) keeps trophies', () => {
    const r = unwrap(applyVerifiedResult(withTrophies(500), result({ outcome: 'loss', noTrophyLoss: true }), ctx));
    expect(r.receipt.trophiesDelta).toBe(0);
    expect(r.receipt.detail?.trophy?.protectedLoss).toBe(true);
  });
  it('draws: 0 trophies, draw coins', () => {
    const r = unwrap(applyVerifiedResult(freshProfile(), result({ outcome: 'draw' }), ctx));
    expect(r.receipt).toMatchObject({ trophiesDelta: 0, coinsDelta: 8 });
    expect(r.profile.stats.draws).toBe(1);
  });
  it('mode rules: friend and AI results count stats but pay nothing under the placeholder table', () => {
    for (const mode of ['friend', 'ai']) {
      const r = unwrap(applyVerifiedResult(freshProfile(), result({ mode }), ctx));
      expect(r.receipt).toMatchObject({ trophiesDelta: 0, coinsDelta: 0 });
      expect(r.profile.stats.matches).toBe(1);
    }
  });
  it('daily match-coin cap, when the designer sets one', () => {
    const config: MetaConfig = structuredClone(DEFAULT_CONFIG);
    config.coins.dailyMatchCoinCap = 30;
    let p = freshProfile(config);
    const c = ctxAt(T0, config);
    const deltas: number[] = [];
    for (let i = 0; i < 3; i++) {
      const r = unwrap(applyVerifiedResult(p, result({ outcome: 'loss' }), c));
      deltas.push(r.receipt.coinsDelta);
      p = r.profile;
    }
    expect(deltas).toEqual([8, 8, 8].map((x, i) => Math.min(x, 30 - 8 * i)).map((x) => Math.max(0, x)));
    const win = unwrap(applyVerifiedResult(p, result(), c));
    expect(win.receipt.coinsDelta).toBe(6 + 50); // cap leaves 6; the first-win bonus is outside the cap
  });
  it('rejects: wrong player, bad input, expired, future, full ledger', () => {
    const p = freshProfile();
    const other = newDeviceIdentity(new Uint8Array(10).fill(9), new Uint8Array(32)).playerId;
    expect(errCode(applyVerifiedResult(p, result({ playerId: other }), ctx))).toBe('WRONG_PLAYER');
    for (const bad of [null, 'x', { ...result(), format: 2 }, { ...result(), outcome: 'lose' }, { ...result(), matchId: 'short' }, { ...result(), endedAt: -1 }, { ...result(), mode: 'ranked' }, { ...result(), noTrophyLoss: 'yes' }]) {
      expect(errCode(applyVerifiedResult(p, bad, ctx))).toBe('INVALID_INPUT');
    }
    const window = DEFAULT_CONFIG.limits.idempotencyWindowMs;
    expect(errCode(applyVerifiedResult(p, result({ endedAt: T0 - window - 1 }), ctx))).toBe('RESULT_EXPIRED');
    expect(errCode(applyVerifiedResult(p, result({ endedAt: T0 + 10 * 60_000 }), ctx))).toBe('RESULT_FROM_FUTURE');
    const config: MetaConfig = structuredClone(DEFAULT_CONFIG);
    config.limits.maxLedgerEntries = 1;
    const once = unwrap(applyVerifiedResult(freshProfile(config), result(), ctxAt(T0, config))).profile;
    expect(errCode(applyVerifiedResult(once, result(), ctxAt(T0, config)))).toBe('LEDGER_FULL');
  });
  it('prunes ledger entries past the window, and those results can never be re-applied', () => {
    const res = result();
    const p = unwrap(applyVerifiedResult(freshProfile(), res, ctx)).profile;
    const later = T0 + DEFAULT_CONFIG.limits.idempotencyWindowMs + 1;
    const r2 = unwrap(applyVerifiedResult(p, result({ endedAt: later }), ctxAt(later)));
    expect(r2.profile.ledger.map((e) => e.key)).not.toContain(`m:${res.matchId}`);
    expect(errCode(applyVerifiedResult(r2.profile, res, ctxAt(later)))).toBe('RESULT_EXPIRED');
  });
  it('does not mutate the input profile', () => {
    const p = freshProfile();
    const snapshot = structuredClone(p);
    applyVerifiedResult(p, result(), ctx);
    expect(p).toEqual(snapshot);
  });
  it('reports milestones that became claimable', () => {
    const r = unwrap(applyVerifiedResult(withTrophies(90), result({ format: 3 }), ctx));
    expect(r.receipt.newlyClaimable).toEqual(['road-100']);
  });
});

describe('purchase', () => {
  const buy = (p: Profile, itemId = 'wrap-01', expectedPrice = 100, purchaseId = mid()) => purchase(p, { purchaseId, itemId, expectedPrice }, ctx);
  it('debits coins and adds the item', () => {
    const r = unwrap(buy(rich(150)));
    expect(r.profile.coins).toBe(50);
    expect(r.profile.coinsSpentTotal).toBe(100);
    expect(r.profile.inventory.cosmetics).toEqual(['wrap-01']);
    expect(validateProfile(r.profile)).toBeNull();
  });
  it('is idempotent on purchaseId; reusing the id for another item is a conflict', () => {
    const first = unwrap(buy(rich(500), 'wrap-01', 100, 'buy-0000001'));
    const again = unwrap(buy(first.profile, 'wrap-01', 100, 'buy-0000001'));
    expect(again.duplicate).toBe(true);
    expect(again.profile.coins).toBe(400);
    expect(errCode(buy(first.profile, 'wrap-02', 150, 'buy-0000001'))).toBe('IDEMPOTENCY_CONFLICT');
  });
  it('validates', () => {
    expect(errCode(buy(rich(50)))).toBe('INSUFFICIENT_COINS');
    expect(errCode(buy(rich(500), 'nope-01'))).toBe('UNKNOWN_ITEM');
    expect(errCode(buy(rich(500), 'wrap-road', 0))).toBe('NOT_FOR_SALE');
    expect(errCode(buy(rich(500), 'wrap-01', 90))).toBe('PRICE_CHANGED');
    const owned = unwrap(buy(rich(500))).profile;
    expect(errCode(buy(owned))).toBe('ALREADY_OWNED');
    expect(errCode(purchase(rich(500), { purchaseId: 'x', itemId: 'wrap-01', expectedPrice: 100 }, ctx))).toBe('INVALID_INPUT');
    expect(errCode(purchase(rich(500), { purchaseId: mid(), itemId: 'wrap-01', expectedPrice: -100 }, ctx))).toBe('INVALID_INPUT');
    expect(errCode(purchase(rich(500), { purchaseId: mid(), itemId: 'WRAP', expectedPrice: 100 }, ctx))).toBe('INVALID_INPUT');
  });
});

describe('trophy road', () => {
  it('claims reached milestones once; grants coins, cosmetics and styles', () => {
    const p = withTrophies(320);
    expect(errCode(claimMilestone(p, { milestoneId: 'road-400' }, ctx))).toBe('MILESTONE_NOT_REACHED');
    const a = unwrap(claimMilestone(p, { milestoneId: 'road-100' }, ctx));
    expect(a.profile.coins - p.coins).toBe(100);
    const dup = unwrap(claimMilestone(a.profile, { milestoneId: 'road-100' }, ctx));
    expect(dup.duplicate).toBe(true);
    expect(dup.profile.coins).toBe(a.profile.coins);
    const all = claimAllMilestones(a.profile, ctx);
    expect(all.receipt.map((r) => r.milestoneId)).toEqual(['road-200', 'road-300']);
    expect(all.profile.inventory.styles).toEqual(['classic', 'quick-slip']);
    expect(all.profile.inventory.cosmetics).toEqual(['wrap-road']);
    expect(validateProfile(all.profile)).toBeNull();
  });
  it('reach is by best-ever trophies, so dropping below does not lose a milestone', () => {
    const p = { ...withTrophies(150), trophies: 80, trophiesBest: 150 };
    expect(unwrap(claimMilestone(p, { milestoneId: 'road-100' }, ctx)).duplicate).toBe(false);
  });
  it('rejects unknown milestones and bad input', () => {
    expect(errCode(claimMilestone(freshProfile(), { milestoneId: 'road-99999' }, ctx))).toBe('UNKNOWN_MILESTONE');
    expect(errCode(claimMilestone(freshProfile(), {}, ctx))).toBe('INVALID_INPUT');
  });
});

describe('equip', () => {
  it('equips owned items in the right slot; refuses unowned or mismatched', () => {
    const p = unwrap(purchase(rich(500), { purchaseId: mid(), itemId: 'wrap-01', expectedPrice: 100 }, ctx)).profile;
    const e = unwrap(equip(p, { slot: 'wrap', itemId: 'wrap-01' }, ctx));
    expect(e.profile.equipped.cosmetics.wrap).toBe('wrap-01');
    expect(errCode(equip(p, { slot: 'mask', itemId: 'wrap-01' }, ctx))).toBe('INVALID_INPUT');
    expect(errCode(equip(p, { slot: 'mask', itemId: 'mask-01' }, ctx))).toBe('NOT_OWNED');
    expect(errCode(equip(p, { slot: 'style', itemId: 'trap-artist' }, ctx))).toBe('NOT_OWNED');
    expect(errCode(equip(p, { slot: 'style', itemId: null }, ctx))).toBe('INVALID_INPUT');
    const off = unwrap(equip(e.profile, { slot: 'wrap', itemId: null }, ctx));
    expect(off.profile.equipped.cosmetics).toEqual({});
    expect(validateProfile(off.profile)).toBeNull();
  });
});

describe('flags', () => {
  it('stores small integer flags with a cap', () => {
    const config: MetaConfig = structuredClone(DEFAULT_CONFIG);
    config.limits.maxFlags = 2;
    const c = ctxAt(T0, config);
    let p = unwrap(setFlag(freshProfile(config), { key: 'tip.lunge', value: 2 }, c)).profile;
    p = unwrap(setFlag(p, { key: 'settings.camera', value: 1 }, c)).profile;
    expect(errCode(setFlag(p, { key: 'third', value: 1 }, c))).toBe('TOO_MANY_FLAGS');
    expect(unwrap(setFlag(p, { key: 'tip.lunge', value: 3 }, c)).profile.flags['tip.lunge']).toBe(3);
    expect(errCode(setFlag(p, { key: '__proto__', value: 1 }, c))).toBe('INVALID_INPUT');
    expect(errCode(setFlag(p, { key: 'ok', value: 1.5 }, c))).toBe('INVALID_INPUT');
  });
});

describe('identity: authenticate + backup', () => {
  const key = (b: number) => new Uint8Array(10).fill(b);
  const newHash = hashDeviceSecret('new-device-secret-xxxxxxxxxxxxxxxxx');

  it('authenticates only the right device secret', () => {
    const p = freshProfile();
    expect(authenticate(p, ident.deviceSecret)).toBe(true);
    expect(authenticate(p, ident.deviceSecret.slice(0, -1) + 'A')).toBe(false);
    expect(authenticate(p, 42)).toBe(false);
  });
  it('export → import moves the account and spends the code', () => {
    const ex = exportBackup(freshProfile(), key(5), ctx);
    expect(parseBackupCode(ex.receipt.code)?.playerId).toBe(ident.playerId);
    const im = unwrap(importBackup(ex.profile, { code: ex.receipt.code, newDeviceSecretHash: newHash }, ctx));
    expect(im.profile.auth.deviceSecretHash).toBe(newHash);
    expect(authenticate(im.profile, ident.deviceSecret)).toBe(false); // old device signed out
    expect(errCode(importBackup(im.profile, { code: ex.receipt.code, newDeviceSecretHash: newHash }, ctx))).toBe('BACKUP_NOT_ENABLED');
  });
  it('re-exporting invalidates the previous code', () => {
    const a = exportBackup(freshProfile(), key(5), ctx);
    const b = exportBackup(a.profile, key(6), ctx);
    expect(errCode(importBackup(b.profile, { code: a.receipt.code, newDeviceSecretHash: newHash }, ctx))).toBe('BACKUP_MISMATCH');
  });
  it('locks out after repeated wrong codes; failures are persisted on the error', () => {
    let p = exportBackup(freshProfile(), key(5), ctx).profile;
    // well-formed codes for this player with the wrong key
    let last;
    for (let i = 0; i < DEFAULT_CONFIG.limits.backupMaxFailures; i++) {
      last = importBackup(p, { code: formatBackupCode(ident.playerId, key(100 + i)), newDeviceSecretHash: newHash }, ctx);
      expect(last.ok).toBe(false);
      if (!last.ok && last.profile) p = last.profile;
    }
    expect(p.auth.backupLockedUntil).toBe(T0 + DEFAULT_CONFIG.limits.backupLockoutMs);
    const right = exportBackup(p, key(7), ctx); // even the right code is refused while locked
    expect(errCode(importBackup(right.profile, { code: right.receipt.code, newDeviceSecretHash: newHash }, ctx))).toBe('BACKUP_LOCKED');
    const after = ctxAt(T0 + DEFAULT_CONFIG.limits.backupLockoutMs + 1);
    expect(unwrap(importBackup(right.profile, { code: right.receipt.code, newDeviceSecretHash: newHash }, after)).ok).toBe(true);
  });
  it('rejects malformed codes, other players and bad hashes', () => {
    const ex = exportBackup(freshProfile(), key(5), ctx);
    expect(errCode(importBackup(ex.profile, { code: 'TW1-nope', newDeviceSecretHash: newHash }, ctx))).toBe('BAD_BACKUP_CODE');
    expect(errCode(importBackup(ex.profile, { code: ex.receipt.code, newDeviceSecretHash: 'abc' }, ctx))).toBe('INVALID_INPUT');
    const otherId = newDeviceIdentity(key(9), new Uint8Array(32)).playerId;
    expect(errCode(importBackup(ex.profile, { code: formatBackupCode(otherId, key(5)), newDeviceSecretHash: newHash }, ctx))).toBe('WRONG_PLAYER');
  });
});

describe('toClientView', () => {
  it('never exposes credential hashes or the ledger', async () => {
    const { toClientView } = await import('../src/api.ts');
    const p = exportBackup(unwrap(applyVerifiedResult(freshProfile(), result(), ctx)).profile, new Uint8Array(10).fill(3), ctx).profile;
    const view = toClientView(p);
    const text = JSON.stringify(view);
    expect(text).not.toContain(p.auth.deviceSecretHash);
    expect(text).not.toContain(p.auth.backupKeyHash!);
    expect('ledger' in view).toBe(false);
    expect(view.backupActive).toBe(true);
    expect(view.coins).toBe(p.coins);
  });
});
