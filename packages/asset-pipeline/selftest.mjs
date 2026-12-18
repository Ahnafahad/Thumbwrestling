// Self-test: builds a tiny glTF, a PNG and a WAV, optimizes them, checks outputs exist and shrink/convert.
import { Document, NodeIO } from '@gltf-transform/core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'assets-'));
const src = path.join(tmp, 'in');
fs.mkdirSync(src);
// glTF: one triangle mesh
const doc = new Document();
const buf = doc.createBuffer();
const pos = doc.createAccessor().setType('VEC3').setArray(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])).setBuffer(buf);
const prim = doc.createPrimitive().setAttribute('POSITION', pos);
const mesh = doc.createMesh('tri').addPrimitive(prim);
doc.createScene().addChild(doc.createNode('tri').setMesh(mesh));
await new NodeIO().write(path.join(src, 'tri.glb'), doc);
await sharp({ create: { width: 2048, height: 2048, channels: 3, background: '#3366ff' } }).png().toFile(path.join(src, 'big.png'));
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', path.join(src, 'beep.wav')]);

const r = spawnSync('node', [path.join(import.meta.dirname, 'optimize.mjs'), src, path.join(tmp, 'out'), '--max-texture', '512'], { encoding: 'utf8' });
process.stdout.write(r.stdout + r.stderr);
const out = path.join(tmp, 'out');
const meta = await sharp(path.join(out, 'big.webp')).metadata();
const checks = {
  glb: fs.existsSync(path.join(out, 'tri.glb')),
  webp_resized: meta.width === 512 && meta.format === 'webp',
  opus: fs.existsSync(path.join(out, 'beep.webm')) && fs.statSync(path.join(out, 'beep.webm')).size < fs.statSync(path.join(src, 'beep.wav')).size,
};
console.log(checks);
process.exit(r.status === 0 && Object.values(checks).every(Boolean) ? 0 : 1);
