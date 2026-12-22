import { readdirSync, readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config.ts';
import { CURRENT_SCHEMA_VERSION, migrateProfileData, type Migrations } from '../src/migrations.ts';
import { deserializeProfile, serializeProfile, validateProfile } from '../src/profile.ts';
import { freshProfile } from './helpers.ts';

describe('profile', () => {
  it('a new profile is valid, starts at zero, owns the starter style', () => {
    const p = freshProfile();
    expect(validateProfile(p)).toBeNull();
    expect(p).toMatchObject({ trophies: 0, coins: 0, schemaVersion: CURRENT_SCHEMA_VERSION });
    expect(p.inventory.styles).toEqual(['classic']);
    expect(p.equipped.style).toBe('classic');
  });
  it('holds no PII: only an id, hashes, numbers and ids', () => {
    const keys: string[] = [];
    const walk = (v: unknown): void => {
      if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) (keys.push(k), walk(x));
    };
    walk(JSON.parse(serializeProfile(freshProfile())));
    expect(keys.filter((k) => /email|name|phone|^ip$|addr|device(?!SecretHash)|locale|country|ua$/i.test(k))).toEqual([]);
  });
  it('serialize → deserialize round-trips', () => {
    const p = freshProfile();
    const r = deserializeProfile(serializeProfile(p));
    expect(r.ok && r.profile).toEqual(p);
  });
  it('refuses corrupt and invalid profiles without half-loading', () => {
    expect(deserializeProfile('{"schemaVersion":1,"pla').ok).toBe(false);
    const p = freshProfile();
    for (const bad of [{ ...p, coins: -1 }, { ...p, trophies: 5, trophiesBest: 0 }, { ...p, inventory: { cosmetics: ['b', 'a'], styles: ['classic'] } }, { ...p, equipped: { style: 'trap-artist', cosmetics: {} } }]) {
      const r = deserializeProfile(JSON.stringify(bad));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe('CORRUPT_PROFILE');
    }
  });
  it('refuses a profile from a newer schema', () => {
    const r = deserializeProfile(JSON.stringify({ ...freshProfile(), schemaVersion: CURRENT_SCHEMA_VERSION + 1 }));
    expect(!r.ok && r.error.code).toBe('UNSUPPORTED_VERSION');
  });
  it('every frozen fixture loads through the migration chain', () => {
    const dir = new URL('./fixtures/', import.meta.url);
    const files = readdirSync(dir).filter((f) => /^profile-v\d+\.json$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const r = deserializeProfile(readFileSync(new URL(f, dir), 'utf8'));
      expect(r.ok, f).toBe(true);
    }
  });
});

describe('migration chain (synthetic v1→v3, exercises the framework)', () => {
  const steps: Migrations = {
    1: (d) => ({ ...d, coins: (d.gold as number) ?? 0, gold: undefined }),
    2: (d) => ({ ...d, flags: d.flags ?? {} }),
  };
  it('applies steps in order and stamps the version', () => {
    const r = migrateProfileData({ schemaVersion: 1, gold: 7 }, steps, 3);
    expect(r.ok && r.data).toMatchObject({ schemaVersion: 3, coins: 7, flags: {} });
    expect(r.ok && r.from).toBe(1);
  });
  it('does not mutate its input', () => {
    const input = { schemaVersion: 1, gold: 7 };
    migrateProfileData(input, steps, 3);
    expect(input).toEqual({ schemaVersion: 1, gold: 7 });
  });
  it('a missing step is an error, not a silent skip', () => {
    const r = migrateProfileData({ schemaVersion: 1 }, { 2: steps[2]! }, 3);
    expect(!r.ok && r.error.code).toBe('UNSUPPORTED_VERSION');
  });
  it('round-trips at every version (property): migrate(v) is idempotent once current', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 3 }), fc.nat(), (v, gold) => {
        const start = v === 1 ? { schemaVersion: 1, gold } : { schemaVersion: v, coins: gold, flags: {} };
        const once = migrateProfileData(start, steps, 3);
        expect(once.ok).toBe(true);
        if (!once.ok) return;
        const twice = migrateProfileData(JSON.parse(JSON.stringify(once.data)), steps, 3);
        expect(twice.ok && twice.data).toEqual(JSON.parse(JSON.stringify(once.data)));
        expect((once.data as { coins: number }).coins).toBe(gold);
      }),
    );
  });
  it('rejects junk', () => {
    for (const junk of [null, 3, [], {}, { schemaVersion: 0 }, { schemaVersion: '1' }]) expect(migrateProfileData(junk, steps, 3).ok).toBe(false);
  });
});

void DEFAULT_CONFIG;
