// Builds what the platform tests serve: production, and two test builds that differ in version.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const CLIENT = path.resolve(import.meta.dirname, '../../../..');
export const BUILDS = path.join(CLIENT, 'reports/platform/builds');

export const FIXTURES = path.join(BUILDS, '../fixtures/out');
export const HAND = path.join(BUILDS, '../hand');

/** TW_REUSE_BUILDS=1 skips this, to run spec files in parallel after one build. */
export default function build(): void {
  if (process.env.TW_REUSE_BUILDS) return;
  const assets = (...args: string[]) => execFileSync('node', ['src/cli.ts', ...args], { cwd: path.join(CLIENT, '../../tools/assets'), stdio: ['ignore', 'ignore', 'inherit'] });
  assets('fixtures', path.dirname(FIXTURES));
  fs.rmSync(HAND, { recursive: true, force: true });
  try {
    execFileSync('git', ['rev-parse', '--verify', '-q', 'origin/local/assets'], { cwd: CLIENT, stdio: 'ignore' });
    assets('check-hand', '--out', HAND);
  } catch { /* branch not fetched: the hand test reports itself as skipped */ }

  const vite = (out: string, args: string[], version: string) =>
    execFileSync('npx', ['vite', 'build', '--outDir', path.join(BUILDS, out), '--emptyOutDir', '--logLevel', 'warn', ...args], {
      cwd: CLIENT, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, TW_VERSION: version },
    });
  vite('prod', [], '1.0.0');
  vite('v1', ['--mode', 'test'], 'e2e-1');
  vite('v2', ['--mode', 'test'], 'e2e-2');
}
