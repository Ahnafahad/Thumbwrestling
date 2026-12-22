// Glow for the HDR VFX (high tier) on top of the normal picture.
//
// The high tier used to draw the whole frame through an HDR composer (render target → bloom →
// OutputPass). That changes the look, not just the glow: the background clear colour was
// tone-mapped and additive layers (light cone, bokeh) summed in linear light. The crowd turned into a
// brown-black mush that low/medium don't have. Now the frame is drawn exactly as on medium, straight
// to the canvas, and the glow is added afterwards:
//   1. the objects on BLOOM_LAYER (the HDR sparks) are drawn alone into a quarter-res target;
//   2. a separable 13-tap blur (two draws);
//   3. one additive draw onto the canvas.
// About 4 draws instead of three's UnrealBloomPass (14). Glow is not occluded by the hands (the
// quarter-res pass has no scene depth), which suits sparks that fly in front.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/** Objects that glow on the high tier also enable this layer (they stay on layer 0 too). */
export const BLOOM_LAYER = 1;

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// 13-tap Gaussian folded into 7 bilinear fetches
const BLUR = /* glsl */ `
uniform sampler2D tDiffuse; uniform vec2 step; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb * 0.19648255;
  c += (texture2D(tDiffuse, vUv + step * 1.41176471).rgb + texture2D(tDiffuse, vUv - step * 1.41176471).rgb) * 0.29690696;
  c += (texture2D(tDiffuse, vUv + step * 3.29411765).rgb + texture2D(tDiffuse, vUv - step * 3.29411765).rgb) * 0.09447040;
  c += (texture2D(tDiffuse, vUv + step * 5.17647059).rgb + texture2D(tDiffuse, vUv - step * 5.17647059).rgb) * 0.01038136;
  gl_FragColor = vec4(c, 1.0);
}`;

// linear glow → soft-clipped → display (sRGB-ish) and added to the canvas
const BLEND = /* glsl */ `
uniform sampler2D tBloom; uniform float strength; varying vec2 vUv;
void main() {
  vec3 g = 1.0 - exp(-texture2D(tBloom, vUv).rgb * strength);
  gl_FragColor = vec4(pow(g, vec3(1.0 / 2.2)), 1.0);
}`;

export class VfxBloom {
  private a = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private b = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private quad = new FullScreenQuad();
  private blur: THREE.ShaderMaterial;
  private blend: THREE.ShaderMaterial;
  private size = new THREE.Vector2();
  private clear = new THREE.Color();

  /**
   * @param strength how much glow is added back (before the soft clip)
   * @param spread   blur width in quarter-resolution texels per tap step
   */
  constructor(strength = 1.5, private spread = 1.0) {
    for (const t of [this.a, this.b]) t.texture.generateMipmaps = false;
    const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.blur = mat(BLUR, { tDiffuse: { value: null }, step: { value: new THREE.Vector2() } });
    this.blend = mat(BLEND, { tBloom: { value: this.a.texture }, strength: { value: strength } },
      { blending: THREE.AdditiveBlending, transparent: true });
  }

  get strength(): number { return this.blend.uniforms.strength.value as number; }
  set strength(v: number) { if (Number.isFinite(v) && v >= 0) this.blend.uniforms.strength.value = v; } // NaN would blank the frame

  /** Adds the glow of `scene`'s BLOOM_LAYER objects onto what is already on the canvas. */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    renderer.getDrawingBufferSize(this.size);
    const w = Math.max(1, Math.round(this.size.x / 4)), h = Math.max(1, Math.round(this.size.y / 4));
    if (this.a.width !== w || this.a.height !== h) { this.a.setSize(w, h); this.b.setSize(w, h); }

    // 1. glow sources only: no background, no shadow re-render, camera sees BLOOM_LAYER only
    const { background, fog } = scene;
    const mask = camera.layers.mask;
    const shadows = renderer.shadowMap.autoUpdate;
    const autoClear = renderer.autoClear;
    const clearAlpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    scene.background = null;
    scene.fog = null;
    camera.layers.set(BLOOM_LAYER);
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(this.a);
    renderer.clear();
    // three sizes points by the canvas height, not the target's: shrink them to their real footprint
    const points: [THREE.PointsMaterial, number][] = [];
    scene.traverseVisible((o) => {
      if (o instanceof THREE.Points && o.layers.isEnabled(BLOOM_LAYER) && o.material instanceof THREE.PointsMaterial) {
        points.push([o.material, o.material.size]);
        o.material.size *= h / this.size.y;
      }
    });
    renderer.render(scene, camera);
    for (const [m, size] of points) m.size = size;
    camera.layers.mask = mask;
    scene.background = background;
    scene.fog = fog;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setClearColor(this.clear, clearAlpha);

    // 2. blur, 3. add onto the canvas
    renderer.autoClear = false;
    const step = this.blur.uniforms.step.value as THREE.Vector2;
    step.set(this.spread / w, 0);
    this.blur.uniforms.tDiffuse.value = this.a.texture;
    this.draw(renderer, this.blur, this.b);
    step.set(0, this.spread / h);
    this.blur.uniforms.tDiffuse.value = this.b.texture;
    this.draw(renderer, this.blur, this.a);
    this.draw(renderer, this.blend, null);
    renderer.autoClear = autoClear;
  }

  private draw(renderer: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = m;
    renderer.setRenderTarget(to);
    this.quad.render(renderer);
  }

  dispose(): void {
    this.a.dispose();
    this.b.dispose();
    this.blur.dispose();
    this.blend.dispose();
    this.quad.dispose();
  }
}
