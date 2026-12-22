// .glb optimization. Lossless in structure: names, hierarchy, skins, clips and attributes survive,
// because the client finds bones, sockets and clips by name (rig contract, bible §12.4). No mesh
// simplification: triangle counts are the artist's decision. Every result is compared with its
// source (compare.ts) and run through the Khronos validator before it is accepted.
import { Logger, NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, listTextureSlots, prune, quantize, reorder, resample, textureCompress, weld } from '@gltf-transform/functions';
import validator from 'gltf-validator';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { compare, describe } from './compare.ts';
import { BUDGET, type ModelSpec } from './config.ts';
import { pixels, textureGpuBytes, toKtx2 } from './tools.ts';

export async function createIO(): Promise<NodeIO> {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  return new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
}

async function texturesToKtx2(doc: Document, max: number): Promise<void> {
  const textures = doc.getRoot().listTextures();
  for (const t of textures) {
    const slots = listTextureSlots(t);
    const srgb = slots.some((s) => /color|emissive|diffuse/i.test(s));
    t.setImage(await toKtx2(await pixels(t.getImage()!, max, 4), { srgb, normalMap: slots.some((s) => /normal/i.test(s)) })).setMimeType('image/ktx2');
  }
  if (textures.length) doc.createExtension(KHRTextureBasisu).setRequired(true);
}

export type ModelResult = { bytes: Uint8Array; triangles: number; clips: string[]; gpuBytes: number; textureGpuBytes: number; needsKtx2: boolean };

export async function buildModel(source: Uint8Array, spec: ModelSpec): Promise<ModelResult> {
  const io = await createIO();
  const before = await io.readBinary(source);
  const doc = await io.readBinary(source);
  const max = { ...BUDGET.model, ...spec.budget };
  const format = spec.texture ?? 'webp';

  await doc.transform(
    dedup({ keepUniqueNames: true }),
    // keepLeaves: sockets are empty nodes. keepAttributes: the toon shader reads attributes the glTF material does not.
    prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }),
    resample(),
    weld(),
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeColor: 8, quantizeWeight: 8 }),
  );
  if (format === 'ktx2') await texturesToKtx2(doc, max.textureSize);
  else await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [max.textureSize, max.textureSize], quality: 90 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const bytes = await io.writeBinary(doc);

  const after = await io.readBinary(bytes); // judge what was written, not what is in memory
  const info = describe(after);
  const problems = compare(before, after);
  for (const n of spec.expect?.nodes ?? []) if (!info.nodes.has(n)) problems.push(`expected node "${n}" is missing`);
  for (const c of spec.expect?.clips ?? []) if (!info.clips.has(c)) problems.push(`expected clip "${c}" is missing`);
  const over = (what: string, n: number, limit: number) => { if (n > limit) problems.push(`${what}: ${n}, budget ${limit}`); };
  over('triangles', info.triangles, max.triangles);
  over('bytes', bytes.length, max.bytes);
  over('materials', after.getRoot().listMaterials().length, max.materials);
  over('textures', after.getRoot().listTextures().length, max.textures);
  const report = await validator.validateBytes(bytes, { maxIssues: 50 });
  for (const m of report.issues.messages) if (m.severity === 0) problems.push(`glTF validator: ${m.code} ${m.message} ${m.pointer ?? ''}`);
  if (problems.length) throw new Error(problems.join('\n  '));

  const textures = after.getRoot().listTextures().map((t) => {
    if (t.getMimeType() !== `image/${format}`) throw new Error(`texture "${t.getName()}" was not converted to ${format}`);
    const [w, h] = t.getSize()!;
    return textureGpuBytes(w, h, format);
  }).reduce((a, b) => a + b, 0);
  const geometry = new Set(after.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).flatMap((p) => [p.getIndices(), ...p.listAttributes()]));
  const geometryBytes = [...geometry].reduce((n, a) => n + (a?.getByteLength() ?? 0), 0);
  return { bytes, triangles: info.triangles, clips: [...info.clips.keys()].sort(), gpuBytes: textures + geometryBytes, textureGpuBytes: textures, needsKtx2: format === 'ktx2' && textures > 0 };
}
