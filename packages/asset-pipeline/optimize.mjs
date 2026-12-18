#!/usr/bin/env node
// Optimize every asset under <in> into <out>, mirroring folders.
//   node packages/asset-pipeline/optimize.mjs <in> <out> [--max-texture 1024] [--manifest <file>]
// .glb/.gltf → gltf-transform optimize (dedup, weld, simplify-safe, meshopt compression, webp textures)
// .png/.jpg  → WebP (quality 85), resized to --max-texture on the long side
// .wav/.mp3/.ogg → Opus in WebM (96 kb/s) via ffmpeg
// Writes <out>/optimize-report.json and, with --manifest, ensures every output has a manifest entry
// (fails if an entry lacks source/license so unlicensed assets can't ship).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const [, , inDir, outDir, ...rest] = process.argv;
if (!inDir || !outDir) { console.error('usage: optimize.mjs <in> <out> [--max-texture N] [--manifest file]'); process.exit(2); }
const flag = (k, d) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : d);
const maxTex = Number(flag('--max-texture', 1024));
const manifestPath = flag('--manifest');
const gltf = path.join(here, 'node_modules/.bin/gltf-transform');

const report = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const file of walk(inDir)) {
  const rel = path.relative(inDir, file);
  const ext = path.extname(file).toLowerCase();
  let out = path.join(outDir, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  let ok = true;
  if (ext === '.glb' || ext === '.gltf') {
    out = out.replace(/\.gltf$/, '.glb');
    const r = spawnSync(gltf, ['optimize', file, out, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', String(maxTex)], { encoding: 'utf8' });
    ok = r.status === 0;
    if (!ok) console.error(r.stderr);
  } else if (['.png', '.jpg', '.jpeg'].includes(ext)) {
    out = out.replace(/\.(png|jpe?g)$/i, '.webp');
    await sharp(file).resize({ width: maxTex, height: maxTex, fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toFile(out);
  } else if (['.wav', '.mp3', '.ogg', '.flac'].includes(ext)) {
    out = out.replace(/\.(wav|mp3|ogg|flac)$/i, '.webm');
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-c:a', 'libopus', '-b:a', '96k', out], { encoding: 'utf8' });
    ok = r.status === 0;
    if (!ok) console.error(r.stderr);
  } else {
    fs.copyFileSync(file, out);
  }
  const before = fs.statSync(file).size;
  const after = ok && fs.existsSync(out) ? fs.statSync(out).size : 0;
  report.push({ input: rel, output: path.relative(outDir, out), ok, beforeBytes: before, afterBytes: after });
  console.log(`${ok ? 'ok ' : 'ERR'} ${rel} ${(before / 1024).toFixed(1)}KB → ${(after / 1024).toFixed(1)}KB`);
}
fs.writeFileSync(path.join(outDir, 'optimize-report.json'), JSON.stringify(report, null, 2) + '\n');

let failed = report.some((r) => !r.ok);
if (manifestPath) {
  const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const entries = m.assets ?? [];
  for (const r of report) {
    const e = entries.find((x) => x.path && path.basename(x.path).replace(/\.[^.]+$/, '') === path.basename(r.output).replace(/\.[^.]+$/, ''));
    if (!e || !e.source || !e.license) { console.error(`manifest: missing source/license for ${r.output}`); failed = true; }
  }
}
process.exit(failed ? 1 : 0);
