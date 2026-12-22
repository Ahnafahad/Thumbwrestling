// Local dev server for the inspector: bundles inspector/main.ts in memory and listens on this computer only.
import esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'inspector');

export async function serveInspector(port: number): Promise<string> {
  const ctx = await esbuild.context({ entryPoints: [path.join(dir, 'main.ts')], bundle: true, format: 'esm', target: 'es2022', sourcemap: 'inline', outdir: dir, write: false, logLevel: 'warning' });
  const s = await ctx.serve({ host: '127.0.0.1', port, servedir: dir });
  return `http://127.0.0.1:${s.port}/`;
}
