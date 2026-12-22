// three.js parsers for the loader. The glTF code is imported on first use, so it stays out of the
// initial bundle; the KTX2 transcoder (bundled by Vite) is
// fetched only if an asset actually needs it.

import * as THREE from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import type { ModelAsset, Parsers } from './loader';

/** Frees everything a loaded model owns, including decoded images. */
export function disposeModel(root: THREE.Object3D): void {
  const seen = new Set<{ dispose(): void }>();
  const add = (x: unknown) => { if (x && typeof (x as { dispose?: unknown }).dispose === 'function') seen.add(x as { dispose(): void }); };
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    add(m.geometry);
    if (m.isSkinnedMesh) add(m.skeleton);
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      add(mat);
      for (const v of Object.values(mat)) if ((v as THREE.Texture | null)?.isTexture) add(v);
    }
  });
  for (const x of seen) {
    if ((x as THREE.Texture).isTexture) ((x as THREE.Texture).image as { close?(): void } | null)?.close?.();
    x.dispose();
  }
}

export function createParsers(renderer: THREE.WebGLRenderer): Parsers {
  let ktx2: Promise<KTX2Loader> | null = null;
  let gltf: Promise<GLTFLoader> | null = null;

  const getKtx2 = () => (ktx2 ??= import('three/examples/jsm/loaders/KTX2Loader.js').then(({ KTX2Loader }) => new KTX2Loader().setWorkerLimit(2).detectSupport(renderer)));
  const getGltf = () => (gltf ??= Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]).then(([{ GLTFLoader }, { MeshoptDecoder }]) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)));

  return {
    async model(bytes, e): Promise<ModelAsset> {
      const [loader, { clone }] = await Promise.all([getGltf(), import('three/examples/jsm/utils/SkeletonUtils.js')]);
      if (e.needsKtx2) loader.setKTX2Loader(await getKtx2());
      const g = await loader.parseAsync(bytes, '');
      return { scene: g.scene, animations: g.animations, instantiate: () => clone(g.scene), dispose: () => disposeModel(g.scene) };
    },
    async texture(bytes, e) {
      let t: THREE.Texture;
      if (e.format === 'ktx2') {
        const loader = await getKtx2();
        t = await new Promise<THREE.Texture>((ok, bad) => loader.parse(bytes, ok, bad));
      } else {
        // Flipped here: three cannot flip an ImageBitmap at upload. KTX2 files are flipped by the pipeline.
        t = new THREE.Texture(await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
        t.flipY = false;
        t.needsUpdate = true;
      }
      t.colorSpace = e.colorSpace === 'srgb' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return t;
    },
  };
}

/** Safari only recently learned Opus in WebM. */
export const canPlayOpus = (): boolean => document.createElement('audio').canPlayType('audio/webm; codecs="opus"') !== '';
