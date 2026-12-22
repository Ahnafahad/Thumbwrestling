// node src/cli.ts build [--check] [--config f] [--root dir] [--out dir] [--manifest file.ts|file.json]
// node src/cli.ts fixtures <dir>        generated test assets, built to <dir>/out with manifest.json
// node src/cli.ts check-hand [--ref r]  read-only: runs the Blender hands from git through the pipeline
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { buildAssets, manifestSource, outOfDate, writeBuild, type BuildResult } from './build.ts';
import { writeFixtures } from './fixtures.ts';
import { hash } from './tools.ts';

const here = path.resolve(import.meta.dirname, '..');
const game = path.resolve(here, '../..');
const { positionals: [cmd, dir], values: o } = parseArgs({
  allowPositionals: true,
  options: { check: { type: 'boolean' }, config: { type: 'string' }, root: { type: 'string' }, out: { type: 'string' }, manifest: { type: 'string' }, ref: { type: 'string' } },
});

const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
const print = (r: BuildResult) => {
  for (const x of r.report) {
    const e = r.manifest.assets[x.id];
    const more = e.kind === 'model' ? `, ${e.triangles} triangles, clips: ${e.clips.join(' ') || 'none'}` : '';
    console.log(`  ${x.id}: ${kb(x.before)} → ${kb(x.after)}${'gpuBytes' in e ? `, ${kb(e.gpuBytes)} GPU` : ''}${more}`);
  }
};

const RIG_NODES = ['wrist', 'thumb_cmc', 'thumb_mcp', 'thumb_ip', 'thumb_tip', ...['index', 'middle', 'ring', 'pinky'].flatMap((f) => [1, 2, 3].map((i) => `${f}_0${i}`)), 'socket_tip', 'socket_nail', 'socket_ring', 'socket_wrap'];
const RIG_CLIPS = ['grip_idle', 'grip_tense', 'celebrate', 'defeat'];

async function main(): Promise<void> {
  if (cmd === 'build') {
    const out = path.resolve(o.out ?? path.join(game, 'apps/client/public'));
    const manifestFile = path.resolve(o.manifest ?? path.join(game, 'apps/client/src/platform/assets/manifest.gen.ts'));
    const r = await buildAssets(path.resolve(o.config ?? path.join(here, 'assets.config.json')), path.resolve(o.root ?? game));
    const text = manifestFile.endsWith('.json') ? JSON.stringify(r.manifest, null, 2) : manifestSource(r.manifest);
    if (o.check) {
      const bad = outOfDate(r, out);
      if (!fs.existsSync(manifestFile) || fs.readFileSync(manifestFile, 'utf8') !== text) bad.push(manifestFile);
      if (bad.length) throw new Error(`out of date, run the asset build:\n  ${bad.join('\n  ')}`);
      console.log(`assets up to date (${r.report.length})`);
      return;
    }
    writeBuild(r, out);
    fs.writeFileSync(manifestFile, text);
    console.log(`${r.report.length} assets built`);
    print(r);
  } else if (cmd === 'fixtures' && dir) {
    const root = path.resolve(dir);
    const r = await buildAssets(await writeFixtures(root), root);
    writeBuild(r, path.join(root, 'out'));
    fs.writeFileSync(path.join(root, 'out/manifest.json'), JSON.stringify(r.manifest, null, 2));
    print(r);
  } else if (cmd === 'check-hand') {
    const ref = o.ref ?? 'origin/local/assets';
    const git = (...a: string[]) => execFileSync('git', a, { cwd: game, maxBuffer: 1 << 28 });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tw-hand-')); // never written into the repository
    try {
      const expect = { nodes: RIG_NODES, clips: RIG_CLIPS };
      const assets = ([['hand', 'hand_v1.glb', 'webp', 12_000], ['hand_ktx2', 'hand_v1.glb', 'ktx2', 12_000], ['hand_lod1', 'hand_v1_lod1.glb', 'webp', 6_000]] as const).map(([id, f, texture, triangles]) => {
        const src = git('cat-file', 'blob', `${ref}:games/thumb-war/assets/models/${f}`);
        fs.writeFileSync(path.join(tmp, f), src);
        console.log(`  ${f} @ ${ref}: sha256 ${hash(src)}`);
        return { id, kind: 'model', src: f, load: 'boot', texture, license: 'project', budget: { triangles }, expect };
      });
      fs.writeFileSync(path.join(tmp, 'config.json'), JSON.stringify({ assets }));
      const r = await buildAssets(path.join(tmp, 'config.json'), tmp);
      print(r);
      if (o.out) {
        writeBuild(r, path.resolve(o.out));
        fs.writeFileSync(path.join(path.resolve(o.out), 'manifest.json'), JSON.stringify(r.manifest, null, 2));
      }
      console.log('hand models pass: names, hierarchy, skin, clips, rest shape, motion, budgets, glTF validator');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  } else throw new Error('usage: cli.ts build [--check] | fixtures <dir> | check-hand');
}

main().catch((e: Error) => { console.error(e.message); process.exit(1); });
