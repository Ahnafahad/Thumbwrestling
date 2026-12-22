/**
 * Profile schema migrations. Each step is a pure function from version N's shape to N+1's.
 * Keep every step forever: deleting one strands every stored profile of that version.
 *
 * Adding a version:
 *  1. bump CURRENT_SCHEMA_VERSION and update `Profile` in profile.ts;
 *  2. add PROFILE_MIGRATIONS[N] = (d) => ... (N = the old version);
 *  3. freeze a real profile of the old version into test/fixtures/profile-vN.json
 *     (the fixture test loads every file there through the chain).
 */
import { metaError, type MetaError } from './errors.ts';

export const CURRENT_SCHEMA_VERSION = 1 as const;

export type MigrationStep = (data: Record<string, unknown>) => Record<string, unknown>;
/** Keyed by the version a step migrates FROM. */
export type Migrations = Readonly<Record<number, MigrationStep>>;

/** v1 is the first shipped schema, so there is nothing to migrate yet. */
export const PROFILE_MIGRATIONS: Migrations = {};

export type MigrateResult = { ok: true; data: Record<string, unknown>; from: number } | { ok: false; error: MetaError };

export function migrateProfileData(raw: unknown, migrations: Migrations, currentVersion: number): MigrateResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: metaError('CORRUPT_PROFILE', 'profile is not an object') };
  }
  const data = structuredClone(raw) as Record<string, unknown>;
  const v = data.schemaVersion;
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 1) {
    return { ok: false, error: metaError('CORRUPT_PROFILE', 'missing or invalid schemaVersion') };
  }
  if (v > currentVersion) {
    return { ok: false, error: metaError('UNSUPPORTED_VERSION', `profile schema ${v} is newer than this build (${currentVersion})`, { version: v }) };
  }
  let cur = data;
  for (let from = v; from < currentVersion; from++) {
    const step = migrations[from];
    if (!step) return { ok: false, error: metaError('UNSUPPORTED_VERSION', `no migration from schema ${from}`, { version: from }) };
    cur = step(cur);
    cur.schemaVersion = from + 1;
  }
  return { ok: true, data: cur, from: v };
}
