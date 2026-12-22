// Registry for the hardening tests: the mock sim, but like a real sim it throws on a style id it doesn't know.
import { createMockSim } from '../../../packages/net/test/mock-sim.ts';
const mock = createMockSim(600);
let runs = 0;
export const SIMS = [
  {
    ...mock,
    init(p: Parameters<typeof mock.init>[0]) {
      runs++;
      if (p.styleP1 > 3 || p.styleP2 > 3) throw new RangeError(`unknown style ${p.styleP1}, run ${runs}`);
      return mock.init(p);
    },
  },
];
