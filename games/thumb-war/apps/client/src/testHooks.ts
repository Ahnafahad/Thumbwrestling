// Test-only API. Present only in `vite build --mode test` (npm run build:test).
// scripts/check-prod-build.mjs fails the production build if `__GAME__` leaks.
export type TestApi = { getState: () => unknown; [k: string]: unknown };

export function exposeTestHooks(api: TestApi) {
  if (__TEST_HOOKS__) (window as unknown as { __GAME__: TestApi }).__GAME__ = api;
}

/** Test builds accept ?seed=N for reproducible bouts. Production ignores them. */
export function testParam(name: string): number | undefined {
  if (!__TEST_HOOKS__) return undefined;
  const v = new URLSearchParams(location.search).get(name);
  return v === null ? undefined : Number(v);
}

/** Test builds accept ?fast (skip the chant intro) and ?low (lowest quality for software GL). */
export function testFlag(name: string): boolean {
  if (!__TEST_HOOKS__) return false;
  return new URLSearchParams(location.search).has(name);
}
