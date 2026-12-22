// Service worker entry. Built on its own by vitePlugin.ts, which injects the version and file list.
import { SwCore, type PrecacheEntry } from './swCore';

declare const __SW_VERSION__: string;
declare const __SW_PRECACHE__: PrecacheEntry[];

type ExtendableEvent = Event & { waitUntil(p: Promise<unknown>): void };
type FetchEvent = ExtendableEvent & { request: Request; respondWith(r: Promise<Response>): void };
type Scope = {
  registration: { scope: string };
  clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(t: 'install' | 'activate', fn: (e: ExtendableEvent) => void): void;
  addEventListener(t: 'fetch', fn: (e: FetchEvent) => void): void;
  addEventListener(t: 'message', fn: (e: MessageEvent) => void): void;
};
const sw = self as unknown as Scope;

const digest = async (b: ArrayBuffer) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)).slice(0, 8), (x) => x.toString(16).padStart(2, '0')).join('');

const core = new SwCore({ caches, fetch: (...a) => fetch(...a), scope: sw.registration.scope, digest }, __SW_VERSION__, __SW_PRECACHE__);

// No skipWaiting() here: the page decides when, and never during a match.
sw.addEventListener('install', (e) => e.waitUntil(core.install()));
sw.addEventListener('activate', (e) => e.waitUntil(core.activate().then(() => sw.clients.claim())));
sw.addEventListener('fetch', (e) => {
  const r = core.handle(e.request);
  if (r) e.respondWith(r);
});
sw.addEventListener('message', (e) => {
  if ((e.data as { type?: string } | null)?.type === 'SKIP_WAITING') void sw.skipWaiting();
});
