import { describe, expect, it } from 'vitest';
import { dbToGain, gainToDb, sliderToDb, dbToSlider } from '../src/db.ts';
import { hashEvent, mulberry32 } from '../src/rng.ts';
import { PlayLedger, eventKey } from '../src/ledger.ts';
import { VoicePool } from '../src/voices.ts';
import { DuckController } from '../src/duck.ts';
import { CrowdModel, crowdBaseIntensity, crowdParams, phaseAt } from '../src/crowd.ts';
import type { SimEventLike } from '../src/events.ts';

describe('dB conversion', () => {
  it('0 dB is unity gain and -6.02 dB halves amplitude', () => {
    expect(dbToGain(0)).toBe(1);
    expect(dbToGain(-6.0206)).toBeCloseTo(0.5, 4);
    expect(dbToGain(-20)).toBeCloseTo(0.1, 10);
  });
  it('-Infinity dB is silence and silence is -Infinity dB', () => {
    expect(dbToGain(-Infinity)).toBe(0);
    expect(gainToDb(0)).toBe(-Infinity);
    expect(gainToDb(-1)).toBe(-Infinity);
  });
  it('gainToDb inverts dbToGain', () => {
    for (const db of [-60, -24, -12.5, -1, 0, 6]) expect(gainToDb(dbToGain(db))).toBeCloseTo(db, 9);
  });
  it('slider is squared before conversion: 0.5 → -12.04 dB, 1 → 0 dB, 0 → mute', () => {
    expect(sliderToDb(1)).toBe(0);
    expect(sliderToDb(0.5)).toBeCloseTo(-12.0412, 3);
    expect(sliderToDb(0)).toBe(-Infinity);
    expect(sliderToDb(2)).toBe(0); // clamped
  });
  it('dbToSlider inverts sliderToDb', () => {
    for (const s of [0.1, 0.33, 0.5, 0.9, 1]) expect(dbToSlider(sliderToDb(s))).toBeCloseTo(s, 9);
    expect(dbToSlider(-Infinity)).toBe(0);
  });
});

describe('seeded RNG', () => {
  it('same seed gives the same sequence, different seeds differ', () => {
    const a = mulberry32(42), b = mulberry32(42), c = mulberry32(43);
    const sa = [a(), a(), a()], sb = [b(), b(), b()], sc = [c(), c(), c()];
    expect(sa).toEqual(sb);
    expect(sa).not.toEqual(sc);
    for (const x of sa) expect(x >= 0 && x < 1).toBe(true);
  });
  it('hashEvent is stable per (seed, frame, type, player, salt) and sensitive to each', () => {
    const h = hashEvent(1, 100, 'hitPress', 0, 0);
    expect(hashEvent(1, 100, 'hitPress', 0, 0)).toBe(h);
    const variants = [
      hashEvent(2, 100, 'hitPress', 0, 0), hashEvent(1, 101, 'hitPress', 0, 0),
      hashEvent(1, 100, 'hitNudge', 0, 0), hashEvent(1, 100, 'hitPress', 1, 0), hashEvent(1, 100, 'hitPress', 0, 1),
    ];
    for (const v of variants) expect(v).not.toBe(h);
  });
});

const ev = (f: number, type: SimEventLike['type'], p = 0, v = 0): SimEventLike => ({ f, type, p, v });

describe('PlayLedger (rollback dedupe)', () => {
  function harness() {
    const played: string[] = [];
    const cancelled: string[] = [];
    const ledger = new PlayLedger<string>();
    const run = (events: SimEventLike[], from: number, to: number) =>
      ledger.reconcile(events, from, to, (e) => { played.push(eventKey(e)); return eventKey(e); }, (h) => { cancelled.push(h); });
    return { ledger, played, cancelled, run };
  }

  it('keys events by (frame, type, player)', () => {
    expect(eventKey(ev(10, 'beat', 1, 2))).toBe('10:beat:1');
  });

  it('plays a new event once, even when a re-sim emits it again', () => {
    const h = harness();
    h.run([ev(10, 'hitNudge', 0)], 10, 10);
    h.run([ev(10, 'hitNudge', 0)], 8, 12); // rollback re-sim of 8..12 re-emits it
    expect(h.played).toEqual(['10:hitNudge:0']);
    expect(h.cancelled).toEqual([]);
  });

  it('cancels a played sound whose event disappeared after rollback', () => {
    const h = harness();
    h.run([ev(10, 'hitPress', 0)], 10, 10);
    h.run([ev(11, 'parry', 1)], 8, 12); // corrected timeline: no press, a parry instead
    expect(h.cancelled).toEqual(['10:hitPress:0']);
    expect(h.played).toEqual(['10:hitPress:0', '11:parry:1']);
  });

  it('does not cancel events outside the re-simulated range', () => {
    const h = harness();
    h.run([ev(5, 'beat', 0)], 5, 5);
    h.run([], 8, 12);
    expect(h.cancelled).toEqual([]);
  });

  it('records a dropped play (null handle) so it is not retried late on re-sim', () => {
    const ledger = new PlayLedger<string>();
    let calls = 0;
    ledger.reconcile([ev(3, 'whiff', 0)], 3, 3, () => { calls++; return null; }, () => {});
    ledger.reconcile([ev(3, 'whiff', 0)], 1, 4, () => { calls++; return null; }, () => {});
    expect(calls).toBe(1);
  });

  it('prune forgets confirmed frames', () => {
    const h = harness();
    h.run([ev(1, 'beat'), ev(20, 'beat')], 1, 20);
    h.ledger.prune(10);
    expect(h.ledger.size).toBe(1);
  });

  it('ignores events outside [from, to]', () => {
    const h = harness();
    h.run([ev(30, 'bell', -1)], 10, 12);
    expect(h.played).toEqual([]);
  });
});

describe('VoicePool (limits and priorities)', () => {
  it('admits up to maxVoices, then steals the lowest-priority, oldest voice', () => {
    const pool = new VoicePool(3, 8);
    expect(pool.admit('a', 10).ok).toBe(true);
    expect(pool.admit('b', 50).ok).toBe(true);
    expect(pool.admit('c', 10).ok).toBe(true);
    const r = pool.admit('d', 60);
    expect(r.ok).toBe(true);
    expect(r.steal).toBe(1); // voice 1 = 'a' (prio 10, older than 'c')
  });
  it('rejects a lower-priority sound when full of higher-priority voices', () => {
    const pool = new VoicePool(2, 8);
    pool.admit('a', 80);
    pool.admit('b', 80);
    expect(pool.admit('c', 20).ok).toBe(false);
  });
  it('limits instances per sound by stealing that sound’s oldest voice', () => {
    const pool = new VoicePool(10, 2);
    pool.admit('thud', 10);
    pool.admit('thud', 10);
    const r = pool.admit('thud', 10);
    expect(r.ok).toBe(true);
    expect(r.steal).toBe(1);
    expect(pool.count).toBe(2);
  });
  it('release frees a slot', () => {
    const pool = new VoicePool(1, 4);
    const a = pool.admit('a', 90);
    pool.release(a.id!);
    expect(pool.admit('b', 1).ok).toBe(true);
  });
});

describe('DuckController', () => {
  it('no duckers → 0 dB', () => {
    expect(new DuckController().targetDb('music')).toBe(0);
  });
  it('uses the deepest active duck, never the sum', () => {
    const d = new DuckController();
    d.add('v1', { music: -12, crowd: -9 });
    d.add('v2', { music: -12, crowd: -6 });
    expect(d.targetDb('music')).toBe(-12);
    expect(d.targetDb('crowd')).toBe(-9);
    d.remove('v1');
    expect(d.targetDb('crowd')).toBe(-6);
    d.remove('v2');
    expect(d.targetDb('crowd')).toBe(0);
  });
  it('removing an unknown id is harmless', () => {
    const d = new DuckController();
    d.remove('nope');
    expect(d.targetDb('music')).toBe(0);
  });
});

describe('crowd intensity follows the 30 s clock (bible §4.7)', () => {
  it('phases switch at 0:15, 0:25 and the bell at 0:30', () => {
    expect(phaseAt(0)).toBe('opening');
    expect(phaseAt(899)).toBe('opening');
    expect(phaseAt(900)).toBe('sweaty');
    expect(phaseAt(1500)).toBe('sudden');
    expect(phaseAt(1800)).toBe('bell');
  });
  it('base intensity rises monotonically through the bout', () => {
    let prev = -1;
    for (let f = 0; f < 1800; f += 30) {
      const i = crowdBaseIntensity(f);
      expect(i).toBeGreaterThanOrEqual(prev);
      prev = i;
    }
    expect(crowdBaseIntensity(1799)).toBeGreaterThan(crowdBaseIntensity(1500));
    expect(crowdBaseIntensity(1000)).toBeGreaterThan(crowdBaseIntensity(100));
  });
  it('event boosts decay and can be withdrawn on rollback', () => {
    const m = new CrowdModel();
    m.addBoost('k', 100, 0.3, 60);
    expect(m.intensity(100)).toBeCloseTo(crowdBaseIntensity(100) + 0.3, 6);
    expect(m.intensity(130)).toBeCloseTo(crowdBaseIntensity(130) + 0.15, 6);
    expect(m.intensity(160)).toBeCloseTo(crowdBaseIntensity(160), 6);
    m.addBoost('k2', 200, 0.3, 60);
    m.removeBoost('k2');
    expect(m.intensity(200)).toBeCloseTo(crowdBaseIntensity(200), 6);
  });
  it('intensity is clamped to [0, 1]', () => {
    const m = new CrowdModel();
    m.addBoost('a', 1700, 1, 60);
    m.addBoost('b', 1700, 1, 60);
    expect(m.intensity(1700)).toBe(1);
  });
  it('louder and brighter as intensity rises', () => {
    const lo = crowdParams(0.1), hi = crowdParams(0.9);
    expect(hi.gainDb).toBeGreaterThan(lo.gainDb);
    expect(hi.cutoffHz).toBeGreaterThan(lo.cutoffHz);
  });
});
