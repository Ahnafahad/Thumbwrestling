import { NodeIO } from '@gltf-transform/core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildAssets, outOfDate, writeBuild, type BuildResult } from '../src/build.ts';
import { compare } from '../src/compare.ts';
import type { Spec } from '../src/config.ts';
import { writeFixtures } from '../src/fixtures.ts';
import { createIO } from '../src/model.ts';

let root: string;
let config: string;
let built: BuildResult;
beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'tw-assets-test-'));
  config = await writeFixtures(root);
  built = await buildAssets(config, root);
});
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

const variant = (id: string, change: Partial<Spec>) => {
  const { assets } = JSON.parse(fs.readFileSync(config, 'utf8')) as { assets: Spec[] };
  const f = path.join(root, `v-${Math.random()}.json`);
  fs.writeFileSync(f, JSON.stringify({ assets: [{ ...assets.find((a) => a.id === id), ...change }] }));
  return buildAssets(f, root);
};

describe('build', () => {
  it('writes hashed files that match the manifest', () => {
    expect(Object.keys(built.manifest.assets)).toEqual(['tube', 'tube_ktx2', 'checker', 'checker_ktx2', 'tone']);
    for (const a of Object.values(built.manifest.assets)) {
      expect(built.files.get(a.url)?.length).toBe(a.bytes);
      expect(a.url).toMatch(a.load === 'lazy' ? /^a\/lazy\/\w+\.[0-9a-f]{10}\./ : /^a\/\w+\.[0-9a-f]{10}\./);
    }
  });
  it('gives identical output for identical input', async () => {
    expect([...(await buildAssets(config, root)).files.keys()]).toEqual([...built.files.keys()]);
  });
  it('makes models smaller and textures cheaper on the GPU', () => {
    const { tube, tube_ktx2 } = built.manifest.assets as Record<string, { bytes: number; gpuBytes: number }>;
    expect(tube.bytes).toBeLessThan(fs.statSync(path.join(root, 'src/tube.glb')).size / 3);
    expect(tube_ktx2.gpuBytes).toBeLessThan(tube.gpuBytes / 2);
  });
  it('shrinks images to the budget and encodes audio twice', () => {
    expect(built.manifest.assets.checker).toMatchObject({ width: 128, height: 128, format: 'webp' });
    expect(built.manifest.assets.tone).toMatchObject({ seconds: 0.5, channels: 1, fallback: { url: expect.stringMatching(/\.fallback\.mp3$/) } });
  });
  it('--check notices missing, changed and stale files; writing removes only its own old files', () => {
    const out = path.join(root, 'public');
    expect(outOfDate(built, out)).toHaveLength(built.files.size);
    writeBuild(built, out);
    expect(outOfDate(built, out)).toEqual([]);
    fs.writeFileSync(path.join(out, 'a/old.0123456789.glb'), 'x');
    fs.writeFileSync(path.join(out, 'a/readme.txt'), 'by hand');
    fs.writeFileSync(path.join(out, built.manifest.assets.tube.url), 'damaged');
    expect(outOfDate(built, out).sort()).toEqual(['a/old.0123456789.glb', built.manifest.assets.tube.url].sort());
    writeBuild(built, out);
    expect(outOfDate(built, out)).toEqual([]);
    expect(fs.existsSync(path.join(out, 'a/readme.txt'))).toBe(true);
  });
});

describe('the build fails', () => {
  it.each<[string, string, Partial<Spec>, RegExp]>([
    ['too many triangles', 'tube', { budget: { triangles: 100 } }, /triangles: 1920, budget 100/],
    ['file too large', 'tube', { budget: { bytes: 1000 } }, /bytes: \d+, budget 1000/],
    ['missing bone', 'tube', { expect: { nodes: ['wrist'] } }, /expected node "wrist" is missing/],
    ['missing clip', 'tube', { expect: { clips: ['celebrate'] } }, /expected clip "celebrate" is missing/],
    ['audio too long', 'tone', { budget: { seconds: 0.1 } }, /length 0\.5 s/],
    ['no licence', 'tone', { license: undefined }, /no licence/],
    ['licence needs approval', 'tone', { license: 'CC-BY-4.0' }, /needs approval/],
    ['missing source', 'tone', { src: 'src/none.wav' }, /missing source/],
    ['bad id', 'tone', { id: 'Bad-Id' }, /ids are/],
  ])('%s', async (_n, id, change, error) => { await expect(variant(id, change as Partial<Spec>)).rejects.toThrow(error); });
});

describe('compare', () => {
  const source = () => fs.readFileSync(path.join(root, 'src/tube.glb'));
  const change = async (fn: (d: Awaited<ReturnType<NodeIO['readBinary']>>) => void) => {
    const io = await createIO();
    const after = await io.readBinary(source());
    fn(after);
    return compare(await io.readBinary(source()), after).join('\n');
  };
  const node = (d: Parameters<Parameters<typeof change>[0]>[0], n: string) => d.getRoot().listNodes().find((x) => x.getName() === n)!;

  it('accepts an unchanged model', async () => expect(await change(() => {})).toBe(''));
  it('notices a lost socket', async () => expect(await change((d) => node(d, 'socket_tip').dispose())).toContain('"socket_tip" was lost'));
  it('notices a re-parented bone', async () => expect(await change((d) => node(d, 'root').addChild(node(d, 'tip')))).toContain('"tip" moved'));
  it('notices a moved bone', async () => expect(await change((d) => node(d, 'tip').setTranslation([0, 0.07, 0]))).toContain('rest shape'));
  it('notices a lost clip', async () => expect(await change((d) => d.getRoot().listAnimations()[0].dispose())).toContain('clip "bend" was lost'));
  it('notices changed motion', async () => expect(await change((d) => {
    const o = d.getRoot().listAnimations()[0].listSamplers()[0].getOutput()!;
    o.setElement(8, [0, 0, 0.5, 0.87]);
    o.setElement(9, [0, 0, 0.5, 0.87]);
  })).toMatch(/clip "bend" mid\.rotation is off/));
  it('notices a lost attribute', async () => expect(await change((d) => d.getRoot().listMeshes()[0].listPrimitives()[0].setAttribute('COLOR_0', null))).toContain('attributes changed'));
});
