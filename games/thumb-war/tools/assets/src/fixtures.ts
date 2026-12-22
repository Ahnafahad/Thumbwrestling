// A generated, generic test set: a skinned tube with three bones, a socket, vertex colours, a
// texture and two clips, plus an image and a tone. Not game art; used by tests only.
import { Document, NodeIO } from '@gltf-transform/core';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { run } from './tools.ts';
import type { Spec } from './config.ts';

const RINGS = 40;
const SIDES = 24;

export async function writeFixtures(root: string): Promise<string> {
  const src = path.join(root, 'src');
  fs.mkdirSync(src, { recursive: true });
  const size = 256;
  const px = new Uint8Array(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) px.set(x < 128 && y < 64 ? [20, 16, 40] : (x >> 5) + (y >> 5) & 1 ? [47, 227, 211] : [242, 179, y], (y * size + x) * 3);
  const png = await sharp(px, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer();
  fs.writeFileSync(path.join(src, 'checker.png'), png);
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.5:sample_rate=48000', path.join(src, 'tone.wav')]);
  await new NodeIO().write(path.join(src, 'tube.glb'), tube(png));
  const base = { license: 'project' } as const;
  const assets: Spec[] = [
    { ...base, id: 'tube', kind: 'model', src: 'src/tube.glb', load: 'boot', expect: { nodes: ['root', 'mid', 'tip', 'socket_tip'], clips: ['bend', 'twist'] } },
    { ...base, id: 'tube_ktx2', kind: 'model', src: 'src/tube.glb', load: 'lazy', texture: 'ktx2' },
    { ...base, id: 'checker', kind: 'texture', src: 'src/checker.png', load: 'boot', budget: { size: 128 } },
    { ...base, id: 'checker_ktx2', kind: 'texture', src: 'src/checker.png', load: 'lazy', format: 'ktx2' },
    { ...base, id: 'tone', kind: 'audio', src: 'src/tone.wav', load: 'core' },
  ];
  const config = path.join(root, 'assets.config.json');
  fs.writeFileSync(config, JSON.stringify({ assets }, null, 2));
  return config;
}

function tube(png: Uint8Array): Document {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], jnt: number[] = [], wgt: number[] = [], idx: number[] = [];
  const H = 0.12;
  for (let r = 0; r <= RINGS; r++) for (let s = 0; s <= SIDES; s++) {
    const v = r / RINGS;
    const a = (s / SIDES) * Math.PI * 2;
    const rad = 0.02 + 0.004 * Math.sin(v * 9);
    pos.push(Math.cos(a) * rad, v * H, Math.sin(a) * rad);
    nor.push(Math.cos(a), 0, Math.sin(a));
    uv.push(s / SIDES, v);
    col.push(1, 0.6 + 0.4 * v, 0.7, 1);
    const j = v * 2;
    const lo = Math.min(1, Math.floor(j));
    jnt.push(lo, lo + 1, 0, 0);
    wgt.push(1 - (j - lo), j - lo, 0, 0);
    if (r < RINGS && s < SIDES) { const k = r * (SIDES + 1) + s; idx.push(k, k + SIDES + 1, k + 1, k + 1, k + SIDES + 1, k + SIDES + 2); }
  }
  const acc = (type: 'VEC2' | 'VEC3' | 'VEC4' | 'SCALAR' | 'MAT4', data: Float32Array | Uint16Array) => doc.createAccessor().setType(type).setArray(data).setBuffer(buffer);
  const f = (a: number[]) => new Float32Array(a);
  const material = doc.createMaterial('skin').setBaseColorTexture(doc.createTexture('checker').setImage(png).setMimeType('image/png')).setMetallicFactor(0);
  const prim = doc.createPrimitive().setMaterial(material).setIndices(acc('SCALAR', new Uint16Array(idx)))
    .setAttribute('POSITION', acc('VEC3', f(pos))).setAttribute('NORMAL', acc('VEC3', f(nor))).setAttribute('TEXCOORD_0', acc('VEC2', f(uv)))
    .setAttribute('COLOR_0', acc('VEC4', f(col))).setAttribute('JOINTS_0', acc('VEC4', new Uint16Array(jnt))).setAttribute('WEIGHTS_0', acc('VEC4', f(wgt)));
  const bones = ['root', 'mid', 'tip'].map((n, i) => doc.createNode(n).setTranslation([0, i ? H / 2 : 0, 0]));
  bones[0].addChild(bones[1]);
  bones[1].addChild(bones[2]);
  bones[2].addChild(doc.createNode('socket_tip').setTranslation([0, 0.01, 0]));
  const ibm = f([0, 1, 2].flatMap((i) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, (-i * H) / 2, 0, 1]));
  const skin = doc.createSkin('skin').setSkeleton(bones[0]).setInverseBindMatrices(acc('MAT4', ibm));
  for (const b of bones) skin.addJoint(b);
  const body = doc.createNode('body').setMesh(doc.createMesh('body').addPrimitive(prim)).setSkin(skin);
  const armature = doc.createNode('armature').addChild(bones[0]).addChild(body);
  doc.createScene('scene').addChild(armature);
  for (const [name, axis] of [['bend', 2], ['twist', 1]] as const) {
    const times = Array.from({ length: 31 }, (_, i) => i / 30);
    const rot = times.flatMap((t) => { const half = Math.sin(t * Math.PI * 2) * 0.3; const q = [0, 0, 0, Math.cos(half)]; q[axis] = Math.sin(half); return q; });
    const s = doc.createAnimationSampler().setInput(acc('SCALAR', f(times))).setOutput(acc('VEC4', f(rot))).setInterpolation('LINEAR');
    doc.createAnimation(name).addSampler(s).addChannel(doc.createAnimationChannel().setSampler(s).setTargetNode(bones[1]).setTargetPath('rotation'));
  }
  return doc;
}
