// Re-simulates every golden replay and compares checksums. Shared by the Node test and the browser bundle,
// so both engines run exactly the same code path.
import { replayFromJson, simulateReplay, type ReplayJson } from '../../packages/sim/src/index.ts';

export interface GoldenCase { name: string; replay: ReplayJson; expect: { frames: number; winner: number; final: number; checksums: number[] } }
export interface GoldenFile { simVersion: number; cases: GoldenCase[] }
export interface GoldenResult { name: string; ok: boolean; frames: number; final: number; expectedFinal: number; firstBadCheck: number }

export function verifyGolden(file: GoldenFile): GoldenResult[] {
  return file.cases.map((c) => {
    const res = simulateReplay(replayFromJson(c.replay));
    let firstBadCheck = -1;
    const n = Math.max(res.checksums.length, c.expect.checksums.length);
    for (let i = 0; i < n; i++) if (res.checksums[i] !== c.expect.checksums[i]) { firstBadCheck = (i + 1) * 30; break; }
    const ok = firstBadCheck === -1 && res.final === c.expect.final && res.bout.frame === c.expect.frames && res.bout.winner === c.expect.winner;
    return { name: c.name, ok, frames: res.bout.frame, final: res.final, expectedFinal: c.expect.final, firstBadCheck };
  });
}
