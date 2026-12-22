// Pipeline config: which source files ship, how, and within which budgets.
import fs from 'node:fs';
import path from 'node:path';

type Common = {
  /** Typed id in the client, e.g. loader.model('hand'). */
  id: string;
  /** Source file, relative to the game root (games/thumb-war). */
  src: string;
  load: 'boot' | 'core' | 'lazy';
  /** Defaults to the licence recorded for `src` in assets/asset-manifest.json. */
  license?: string;
};
export type ModelSpec = Common & {
  kind: 'model';
  texture?: 'webp' | 'ktx2';
  budget?: Partial<typeof BUDGET.model>;
  /** Names the game looks up; the build fails if one is missing. */
  expect?: { nodes?: string[]; clips?: string[] };
};
export type TextureSpec = Common & { kind: 'texture'; format?: 'webp' | 'ktx2'; colorSpace?: 'srgb' | 'linear'; budget?: Partial<typeof BUDGET.texture> };
export type AudioSpec = Common & { kind: 'audio'; channels?: 1 | 2; kbps?: number; budget?: Partial<typeof BUDGET.audio> };
export type Spec = ModelSpec | TextureSpec | AudioSpec;

const KB = 1024;
/** Defaults from the rig contract (bible §12.4) and the mobile budgets (§15.1, ART_DIRECTION §12). */
export const BUDGET = {
  model: { triangles: 12_000, bytes: 400 * KB, textureSize: 1024, materials: 1, textures: 2 },
  texture: { size: 1024, bytes: 200 * KB },
  audio: { seconds: 30, bytes: 300 * KB },
  /** All boot + core files together. The client build separately checks 4 MB for the whole download. */
  total: { offlineBytes: 3 * KB * KB, textureGpuBytes: 24 * KB * KB },
};

/** Anything else needs a Creative Director decision first. */
const FREE_LICENSES = ['project', 'CC0', 'CC0-1.0'];

export function readConfig(file: string, root: string): (Spec & { license: string })[] {
  const { assets } = JSON.parse(fs.readFileSync(file, 'utf8')) as { assets: Spec[] };
  const recordFile = path.join(root, 'assets/asset-manifest.json');
  const records = fs.existsSync(recordFile) ? (JSON.parse(fs.readFileSync(recordFile, 'utf8')).assets as { path: string; license?: string }[]) : [];
  const ids = new Set<string>();
  return assets.map((a) => {
    const fail = (why: string): never => { throw new Error(`asset "${a.id}": ${why}`); };
    if (!/^[a-z][a-z0-9_]*$/.test(a.id)) fail('ids are lower case letters, digits and _');
    if (ids.has(a.id)) fail('duplicate id');
    ids.add(a.id);
    if (!['model', 'texture', 'audio'].includes(a.kind)) fail(`unknown kind ${a.kind}`);
    if (!['boot', 'core', 'lazy'].includes(a.load)) fail(`unknown load phase ${a.load}`);
    if (!fs.existsSync(path.join(root, a.src))) fail(`missing source ${a.src}`);
    const license = a.license ?? records.find((r) => r.path === a.src || r.path.endsWith(`thumb-war/${a.src}`))?.license ?? fail('no licence in the config or assets/asset-manifest.json');
    if (!FREE_LICENSES.includes(license)) fail(`licence "${license}" needs approval (allowed: ${FREE_LICENSES.join(', ')})`);
    return { ...a, license };
  });
}
