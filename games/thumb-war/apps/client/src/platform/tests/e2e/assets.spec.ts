import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import type { AssetManifest } from '../../assets/manifest';
import { collectErrors, evidence } from '../../../../tests/e2e/harness';
import { FIXTURES, HAND } from './build';
import { home } from './helpers';
import { Site } from './site';

let site: Site;
test.afterEach(() => site?.down());

async function open(page: Page, dir: string): Promise<AssetManifest> {
  site = new Site('v1');
  site.mounts['/a/'] = path.join(dir, 'a');
  await site.up();
  await home(page, `${site.url}?quality=low`);
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as AssetManifest;
  await page.evaluate((manifest) => {
    const w = window as any;
    const p = w.__GAME__.platform;
    w.loader = p.createAssets(manifest);
    w.scene = p.gfx.composer.passes[0].scene;
    w.memory = () => ({ ...p.gfx.renderer.info.memory });
    w.frames = (n: number) => new Promise<void>((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); });
    w.scene.children.forEach((c: any) => { if (c.isGroup) c.children.filter((x: any) => /fighters|hand/.test(x.name) || x.name === '').forEach((x: any) => { if (x.name !== 'arena') x.visible = false; }); });
    document.querySelector<HTMLElement>('#ui')!.style.display = 'none';
  }, m);
  return m;
}

test('pipeline output loads, renders, survives a 503, and frees its GPU memory', async ({ page }, info) => {
  const errors = collectErrors(page);
  await open(page, FIXTURES);
  let failures = 1;
  site.fail = (p) => (p.includes('/tube.') && failures-- > 0 ? 503 : null);
  const r = await page.evaluate(async () => {
    const w = window as any;
    await w.frames(5);
    const before = w.memory();
    const progress: number[] = [];
    const boot = await w.loader.phase('boot', { onProgress: (p: any) => progress.push(p.loaded / p.total) });
    w.cycle = async () => {
      const [m, t] = [await w.loader.model('tube_ktx2'), await w.loader.texture('checker')];
      const o = m.value.instantiate();
      o.traverse((c: any) => { if (c.isMesh) { c.material = c.material.clone(); c.material.map = t.value; } });
      w.scene.add(o, m.value.scene);
      await w.frames(5);
      o.traverse((c: any) => c.isMesh && (c.skeleton.dispose(), c.material.dispose()));
      o.removeFromParent();
      m.value.scene.removeFromParent();
      m.release();
      t.release();
      await w.frames(5);
      return w.memory();
    };
    const [tube, ktx, webp, ktxTex] = await Promise.all([w.loader.model('tube'), w.loader.model('tube_ktx2'), w.loader.texture('checker'), w.loader.texture('checker_ktx2')]);
    const names: string[] = [];
    tube.value.scene.traverse((o: any) => names.push(o.name));
    const show = (m: any, x: number, map: any) => {
      const o = m.instantiate();
      o.position.set(x, 0, 0.1);
      o.scale.setScalar(1.2);
      if (map) o.traverse((c: any) => { if (c.isMesh) { c.material = c.material.clone(); c.material.map = map; } });
      w.scene.add(o);
      return o;
    };
    // glTF WebP, glTF KTX2, then the same tube with the stand-alone WebP and KTX2 image
    const objs = [show(tube.value, -0.15, null), show(ktx.value, -0.05, null), show(tube.value, 0.05, webp.value), show(tube.value, 0.15, ktxTex.value)];
    objs[0].getObjectByName('mid').rotation.z = 0.6; // posing one copy must not move the others
    await w.frames(10);
    w.cleanup = async () => {
      for (const o of objs) { o.removeFromParent(); o.traverse((c: any) => c.isMesh && (c.skeleton.dispose(), c.material.dispose())); }
      for (const l of [boot, tube, ktx, webp, ktxTex]) l.release();
      await w.frames(5);
      return w.memory();
    };
    return {
      before, during: w.memory(), progress, names, clips: tube.value.animations.map((a: any) => a.name).sort(),
      otherPose: objs[2].getObjectByName('mid').rotation.z, compressed: !!ktxTex.value.isCompressedTexture, sharedGeometry: objs[0].getObjectByName('body').geometry === objs[2].getObjectByName('body').geometry,
    };
  });
  expect(site.requests.filter((p) => p.includes('/tube.')).length, 'one failure, one retry').toBe(2);
  expect(r.progress.at(-1)).toBe(1);
  expect(r.names).toEqual(expect.arrayContaining(['root', 'mid', 'tip', 'socket_tip', 'body']));
  expect(r.clips).toEqual(['bend', 'twist']);
  expect(r).toMatchObject({ compressed: true, sharedGeometry: true });
  expect(r.otherPose).toBeCloseTo(0);
  expect(r.during.textures).toBeGreaterThan(r.before.textures);
  await evidence(page, info, 'fixtures');
  // three.js allocates some textures once per renderer, so compare repeated cycles, not the first one.
  const memory = [await page.evaluate(() => (window as any).cleanup())];
  for (let i = 0; i < 3; i++) memory.push(await page.evaluate(() => (window as any).cycle()));
  expect(memory.slice(1), JSON.stringify(memory)).toEqual([memory[0], memory[0], memory[0]]);
  expect(memory[0].geometries).toBe(r.before.geometries);
  expect(await page.evaluate(() => (window as any).loader.stats())).toEqual([]);
  expect(errors.filter((e) => !e.includes('503'))).toEqual([]);
});

test('audio from the pipeline decodes, Opus and MP3', async ({ page }) => {
  const m = await open(page, FIXTURES);
  const tone = m.assets.tone;
  if (tone.kind !== 'audio') throw new Error('fixture');
  for (const url of [tone.url, tone.fallback.url]) {
    const s = await page.evaluate(async (u) => (await new OfflineAudioContext(1, 48000, 48000).decodeAudioData(await (await fetch(u)).arrayBuffer())).duration, url);
    expect(Math.abs(s - tone.seconds)).toBeLessThan(0.08);
  }
});

test('the Blender hand from local/assets loads through the pipeline (read-only)', async ({ page }, info) => {
  test.skip(!fs.existsSync(path.join(HAND, 'manifest.json')), 'origin/local/assets is not fetched');
  const errors = collectErrors(page);
  await open(page, HAND);
  const r = await page.evaluate(async () => {
    const w = window as any;
    const out: Record<string, { clips: string[]; bones: number; sockets: string[] }> = {};
    let x = -0.14;
    for (const id of ['hand', 'hand_ktx2', 'hand_lod1']) {
      const { value } = await w.loader.model(id);
      const o = value.instantiate();
      o.position.set((x += 0.07) * 1.6, 0.03, 0.1);
      o.scale.setScalar(0.8);
      w.scene.add(o);
      const names: string[] = [];
      let bones = 0;
      o.traverse((c: any) => { names.push(c.name); if (c.isSkinnedMesh) bones = c.skeleton.bones.length; });
      out[id] = { clips: value.animations.map((a: any) => a.name).sort(), bones, sockets: names.filter((n) => n.startsWith('socket_')).sort() };
    }
    await w.frames(10);
    return out;
  });
  await evidence(page, info, 'hand');
  for (const h of Object.values(r)) expect(h).toEqual({ clips: ['celebrate', 'defeat', 'grip_idle', 'grip_tense'], bones: 17, sockets: ['socket_nail', 'socket_ring', 'socket_tip', 'socket_wrap'] });
  expect(errors).toEqual([]);
});
