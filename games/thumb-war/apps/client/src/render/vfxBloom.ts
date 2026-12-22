// Bloom for VFX only (high tier). Replaces three's UnrealBloomPass, which cost 14 full-screen draws
// and whose widest mips spread the spot-lit canvas over the whole frame as a brown haze.
//
// Five-step budget: threshold + downsample to quarter resolution, a separable 13-tap blur (two
// draws), and one additive blend back onto the scene. The threshold sits above anything the
// lights can produce on a surface, so only the HDR sparks (×2.2 in vfx.ts) and flashes glow.
import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT = /* glsl */ `
uniform sampler2D tDiffuse; uniform vec2 texel; uniform float threshold; varying vec2 vUv;
vec3 cut(vec3 c) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return c * max(l - threshold, 0.0) / max(l, 1e-4); }
void main() {
  // four bilinear taps cover the 4x4 source block of this quarter-resolution pixel
  vec3 c = cut(texture2D(tDiffuse, vUv + texel * vec2(-1.0, -1.0)).rgb) + cut(texture2D(tDiffuse, vUv + texel * vec2(1.0, -1.0)).rgb)
         + cut(texture2D(tDiffuse, vUv + texel * vec2(-1.0, 1.0)).rgb) + cut(texture2D(tDiffuse, vUv + texel * vec2(1.0, 1.0)).rgb);
  gl_FragColor = vec4(c * 0.25, 1.0);
}`;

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

const BLEND = /* glsl */ `
uniform sampler2D tBloom; uniform float strength; varying vec2 vUv;
void main() { gl_FragColor = vec4(texture2D(tBloom, vUv).rgb * strength, 1.0); }`;

export class VfxBloomPass extends Pass {
  private a = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private b = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private quad = new FullScreenQuad();
  private bright: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private blend: THREE.ShaderMaterial;

  /**
   * @param threshold scene-linear luminance below which nothing glows
   * @param strength  how much of the blurred glow is added back
   * @param spread    blur width in quarter-resolution texels per tap step
   */
  constructor(threshold = 1.6, strength = 3, private spread = 1.6) {
    super();
    this.needsSwap = false; // adds onto the composer's read buffer in place
    for (const t of [this.a, this.b]) t.texture.generateMipmaps = false;
    const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.bright = mat(BRIGHT, { tDiffuse: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: threshold } });
    this.blur = mat(BLUR, { tDiffuse: { value: null }, step: { value: new THREE.Vector2() } });
    this.blend = mat(BLEND, { tBloom: { value: this.a.texture }, strength: { value: strength } },
      { blending: THREE.AdditiveBlending, transparent: true });
  }

  get threshold(): number { return this.bright.uniforms.threshold.value as number; }
  set threshold(v: number) { if (Number.isFinite(v) && v >= 0) this.bright.uniforms.threshold.value = v; }
  get strength(): number { return this.blend.uniforms.strength.value as number; }
  set strength(v: number) { if (Number.isFinite(v) && v >= 0) this.blend.uniforms.strength.value = v; } // NaN would blank the frame

  setSize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width / 4)), h = Math.max(1, Math.round(height / 4));
    this.a.setSize(w, h);
    this.b.setSize(w, h);
    this.bright.uniforms.texel.value.set(1 / width, 1 / height);
  }

  render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget): void {
    const { width: w, height: h } = this.a;
    const step = this.blur.uniforms.step.value as THREE.Vector2;
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    this.bright.uniforms.tDiffuse.value = read.texture;
    this.draw(renderer, this.bright, this.a);
    step.set(this.spread / w, 0);
    this.blur.uniforms.tDiffuse.value = this.a.texture;
    this.draw(renderer, this.blur, this.b);
    step.set(0, this.spread / h);
    this.blur.uniforms.tDiffuse.value = this.b.texture;
    this.draw(renderer, this.blur, this.a);
    renderer.setRenderTarget(this.renderToScreen ? null : read);
    this.quad.material = this.blend;
    this.quad.render(renderer);
    renderer.autoClear = autoClear;
  }

  private draw(renderer: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget): void {
    this.quad.material = m;
    renderer.setRenderTarget(to);
    this.quad.render(renderer);
  }

  dispose(): void {
    this.a.dispose();
    this.b.dispose();
    this.bright.dispose();
    this.blur.dispose();
    this.blend.dispose();
    this.quad.dispose();
  }
}
