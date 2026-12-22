// Bundled to an IIFE (npm run bundle:sim) and loaded into real browser engines by Playwright.
import { verifyGolden } from '../golden/verify.ts';
import { checksum, createBout, stepInPlace } from '../../packages/sim/src/index.ts';
import golden from '../golden/replays.json' with { type: 'json' };

export function runGolden() {
  return verifyGolden(golden as Parameters<typeof verifyGolden>[0]);
}

/** Engine sanity check of the integer helpers the sim relies on. */
export function probe(): number {
  const b = createBout();
  stepInPlace(b, 0x19, 0x0a);
  return checksum(b);
}
