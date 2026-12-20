// Bible §16.2 (Node leg): golden replays re-simulate to the recorded checksums.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { CONFIG } from '../../packages/sim/src/index.ts';
import { verifyGolden, type GoldenFile } from './verify.ts';

const file = JSON.parse(fs.readFileSync(new URL('./replays.json', import.meta.url), 'utf8')) as GoldenFile;

describe('golden replays (Node)', () => {
  it('were recorded with the current sim version', () => {
    expect(file.simVersion).toBe(CONFIG.simVersion);
    expect(file.cases.length).toBeGreaterThanOrEqual(15);
  });
  for (const r of verifyGolden(file)) {
    it(`${r.name}: final checksum ${r.expectedFinal.toString(16)} at frame ${r.frames}`, () => {
      expect(r.firstBadCheck, 'first frame whose checksum differs').toBe(-1);
      expect(r.final).toBe(r.expectedFinal);
      expect(r.ok).toBe(true);
    });
  }
});
