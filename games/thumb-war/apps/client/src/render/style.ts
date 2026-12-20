// "Inked Comic × Title Bout" style kit (ART_DIRECTION.md §4, §7). Reusable materials:
//   toon()      3-step hard ramp (MeshToonMaterial + a 3-texel nearest gradient map)
//   withRim()   fresnel team rim as a shader term, so it survives every camera (§5, bible §6.3)
//   inkHull()   inverted-hull outline with a constant WORLD thickness (≈ 2.4 mm on the hands)
// Everything that is skin or cosmetic goes through these, so the final .glb hands get the same
// look by calling `applyHandStyle` on their mesh.

import * as THREE from 'three';

export const PALETTE = {
  ink: 0x4a2618,
  you: 0x2fe3d3, // LOCKED teal
  opp: 0xff6a55, // LOCKED coral
  skinA: [0xffe2cd, 0xf7c3a0, 0xe0946c] as const,
  skinB: [0xe4ad84, 0xc98a5e, 0xa3603a] as const,
  ropeRed: 0xe8463a,
  ropeCream: 0xefe4d0,
  ropeBlue: 0x2f5fe0,
  canvas: 0xefe4d0,
  apron: 0x1f2b70,
  arenaDark: 0x0d0a12,
  crowd: 0x07050b,
  spot: 0xffe0b0,
  gold: 0xf2b33a,
} as const;

export const HAND_OUTLINE_M = 0.0024;

let rampTex: THREE.DataTexture | null = null;
/** Three hard tones (shadow / base / light). Values chosen so base ≈ the palette base under the spot. */
export function ramp(): THREE.DataTexture {
  if (!rampTex) {
    rampTex = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1);
    rampTex.minFilter = rampTex.magFilter = THREE.NearestFilter;
    rampTex.generateMipmaps = false;
    rampTex.needsUpdate = true;
  }
  return rampTex;
}

export function toon(color: THREE.ColorRepresentation, extra: THREE.MeshToonMaterialParameters = {}): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ color, gradientMap: ramp(), ...extra });
}

export type RimUniforms = { rimColor: { value: THREE.Color }; rimStrength: { value: number } };

/**
 * Adds a fresnel band in the team colour: smoothstep on 1 − N·V, added as emissive so it reads
 * on the shadow side too. Uniforms are returned so team colour / strength can change at runtime.
 */
export function withRim<M extends THREE.MeshToonMaterial>(mat: M, color: THREE.ColorRepresentation, strength = 1.2): M & { userData: { rim: RimUniforms } } {
  const rim: RimUniforms = { rimColor: { value: new THREE.Color(color) }, rimStrength: { value: strength } };
  mat.userData.rim = rim;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = rim.rimColor;
    sh.uniforms.rimStrength = rim.rimStrength;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColor;\nuniform float rimStrength;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rimF = smoothstep(0.6, 0.76, 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0));
        totalEmissiveRadiance += rimColor * rimF * rimStrength;`,
      );
  };
  mat.customProgramCacheKey = () => 'tw-rim';
  return mat as M & { userData: { rim: RimUniforms } };
}

const hullMats = new Map<string, THREE.MeshBasicMaterial>();
/** Shared inverted-hull material: pushes vertices along world normals by `thickness` metres. */
export function inkMaterial(thickness: number, color: number = PALETTE.ink): THREE.MeshBasicMaterial {
  const key = `${thickness.toFixed(5)}:${color}`;
  let m = hullMats.get(key);
  if (!m) {
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.thick = { value: thickness };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float thick;')
        .replace(
          '#include <project_vertex>',
          `vec4 wp = modelMatrix * vec4(transformed, 1.0);
          #ifdef USE_SKINNING
            vec3 hullN = objectNormal; // skinned normal (skinnormal_vertex ran for skinning)
          #else
            vec3 hullN = normal;
          #endif
          vec3 wn = normalize(mat3(modelMatrix) * hullN);
          wp.xyz += wn * thick;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;`,
        );
    };
    mat.customProgramCacheKey = () => `tw-hull-${key}`;
    m = mat;
    hullMats.set(key, m);
  }
  return m;
}

/** Adds an ink hull as a child sharing the mesh's geometry (skinned meshes get a skinned hull). */
export function inkHull(mesh: THREE.Mesh, thickness = HAND_OUTLINE_M): THREE.Mesh {
  let hull: THREE.Mesh;
  if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
    const sm = mesh as THREE.SkinnedMesh;
    const s = new THREE.SkinnedMesh(sm.geometry, inkMaterial(thickness));
    s.bind(sm.skeleton, sm.bindMatrix);
    hull = s;
  } else {
    hull = new THREE.Mesh(mesh.geometry, inkMaterial(thickness));
  }
  hull.name = `${mesh.name || 'mesh'}__ink`;
  hull.castShadow = false;
  hull.receiveShadow = false;
  hull.userData.isInk = true;
  hull.raycast = () => {};
  mesh.add(hull);
  return hull;
}

export const inkLineMaterial = /* @__PURE__ */ new THREE.MeshBasicMaterial({ color: PALETTE.ink });

/** Toon + rim skin for a hand of either team. */
export function skinMaterial(tone: number, team: 'you' | 'opp'): THREE.MeshToonMaterial & { userData: { rim: RimUniforms } } {
  return withRim(toon(tone), team === 'you' ? PALETTE.you : PALETTE.opp, 1.25);
}

/**
 * Applies the hand style to any loaded hand (e.g. the Blender .glb): every mesh gets the toon skin
 * with the team rim and an ink hull. Cosmetic meshes (name starts with "cos_") keep their colour.
 */
export function applyHandStyle(root: THREE.Object3D, tone: number, team: 'you' | 'opp'): void {
  const skin = skinMaterial(tone, team);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !o.userData.isInk) meshes.push(o as THREE.Mesh);
  });
  for (const m of meshes) {
    if (!m.name.startsWith('cos_')) m.material = skin;
    m.castShadow = true;
    inkHull(m);
  }
}
