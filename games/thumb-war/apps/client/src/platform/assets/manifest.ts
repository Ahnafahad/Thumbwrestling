// Types shared by the asset pipeline (tools/assets writes manifests) and the runtime loader.
// Asset ids are typed: `loader.model('hand')` only compiles if the manifest has a model with that id.

/** boot: needed before the menu. core: precached for offline play. lazy: fetched and cached on first use. */
export type LoadPhase = 'boot' | 'core' | 'lazy';
type Base = { url: string; bytes: number; load: LoadPhase; license: string };

export type ModelEntry = Base & {
  kind: 'model'; triangles: number; clips: readonly string[];
  /** Estimated GPU memory for geometry and textures. */
  gpuBytes: number;
  needsKtx2: boolean;
};
export type TextureEntry = Base & {
  kind: 'texture'; format: 'webp' | 'ktx2'; width: number; height: number; colorSpace: 'srgb' | 'linear'; gpuBytes: number;
};
export type AudioEntry = Base & {
  kind: 'audio'; seconds: number; channels: number;
  /** MP3 for browsers that cannot decode Opus in WebM. */
  fallback: { url: string; bytes: number };
};
export type AssetEntry = ModelEntry | TextureEntry | AudioEntry;

export type AssetManifest = {
  version: 1;
  assets: Readonly<Record<string, AssetEntry>>;
};

export type IdOf<M extends AssetManifest, K extends AssetEntry['kind']> = {
  [Id in keyof M['assets']]: M['assets'][Id] extends { kind: K } ? Id : never;
}[keyof M['assets']] & string;
