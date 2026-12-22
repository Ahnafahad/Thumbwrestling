// Build-time feature flags. Vite replaces import.meta.env.VITE_* at build time, so code behind a
// flag that is off is left out of the bundle.

/**
 * Online play (Quick Match, Challenge a Friend). Off until the online session ships rooms and
 * matchmaking. Until then those screens would only pretend to search or make links that go nowhere.
 * Turn on with `VITE_ONLINE=1 npm run build` (or in .env.production when online launches).
 */
export const ONLINE: boolean = import.meta.env.VITE_ONLINE === '1';
