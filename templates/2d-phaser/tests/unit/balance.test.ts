// Balance simulation: thousands of seeded bot runs, checked against design targets.
import { expect, it } from 'vitest';
import { createRun, dist, startRun, stepRun } from '../../src/rules/run';

function greedyBot(seed: number, maxSeconds = 120) {
  const s = startRun(createRun(seed, 3));
  const dt = 1 / 30;
  while (s.phase === 'playing' && s.time < maxSeconds) {
    const target = s.orbs.reduce((a, b) => (dist(a, s.player) < dist(b, s.player) ? a : b));
    let dx = target.x - s.player.x;
    let dy = target.y - s.player.y;
    for (const h of s.hazards) {
      const d = dist(h, s.player);
      if (d < 90) {
        dx += ((s.player.x - h.x) / d) * 400;
        dy += ((s.player.y - h.y) / d) * 400;
      }
    }
    stepRun(s, { dx, dy }, dt);
  }
  return { score: s.score, time: s.time };
}

it('a competent bot survives a while but not forever (difficulty ramps)', () => {
  const runs = Array.from({ length: 300 }, (_, i) => greedyBot(i + 1));
  const avgScore = runs.reduce((a, r) => a + r.score, 0) / runs.length;
  const capped = runs.filter((r) => r.time >= 120).length / runs.length;
  console.log(`balance: avg score ${avgScore.toFixed(1)}, runs reaching 120s cap ${(capped * 100).toFixed(0)}%`);
  expect(avgScore).toBeGreaterThan(5); // the game is winnable at all
  expect(capped).toBeLessThan(0.5); // and gets hard enough to end most runs
});
