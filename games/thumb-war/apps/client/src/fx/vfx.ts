// Comic VFX (ART_DIRECTION §10): inked impact bursts on clashes, parries and presses, sparks on
// nudges, sweat drops on slips, gold sparks on pin beats. All pooled; nothing allocates per hit.
// Reduced motion replaces bursts and particles with a short static flash.

import * as THREE from 'three';
import { PALETTE } from '../render/style';

type Burst = { mesh: THREE.Group; life: number; max: number; scale: number };

function burstGeometry(spikes: number, inner: number, outer: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = i % 2 ? inner : outer * (0.8 + 0.2 * Math.abs(Math.sin(i * 7.3)));
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  return new THREE.ShapeGeometry(shape);
}

export class Vfx {
  readonly group = new THREE.Group();
  private bursts: Burst[] = [];
  private sparks: THREE.Points;
  private sparkPos: Float32Array;
  private sparkVel: Float32Array;
  private sparkLife: Float32Array;
  private sparkCol: Float32Array;
  private next = 0;
  private flash: THREE.Mesh;
  private flashLife = 0;
  reducedMotion = false;
  static readonly SPARKS = 160;

  constructor(private camera: THREE.Camera) {
    this.group.name = 'vfx';
    const fillGeo = burstGeometry(9, 0.012, 0.03);
    const inkGeo = burstGeometry(9, 0.015, 0.036);
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const ink = new THREE.Mesh(inkGeo, new THREE.MeshBasicMaterial({ color: PALETTE.ink, transparent: true, depthTest: false }));
      const fill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, depthTest: false }));
      fill.position.z = 0.0005;
      ink.renderOrder = 10; fill.renderOrder = 11;
      g.add(ink, fill);
      g.visible = false;
      this.group.add(g);
      this.bursts.push({ mesh: g, life: 0, max: 0.3, scale: 1 });
    }
    const n = Vfx.SPARKS;
    this.sparkPos = new Float32Array(n * 3);
    this.sparkVel = new Float32Array(n * 3);
    this.sparkLife = new Float32Array(n);
    this.sparkCol = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3));
    this.sparks = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.006, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
    this.flash = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, blending: THREE.AdditiveBlending }));
    this.flash.renderOrder = 12;
    this.group.add(this.flash);
  }

  burst(at: THREE.Vector3, size: number, color = 0xfff3c4): void {
    if (this.reducedMotion) return this.flashAt(at, 0.5 * size);
    const b = this.bursts.find((x) => x.life <= 0) ?? this.bursts[0];
    b.life = b.max = 0.22 + size * 0.12;
    b.scale = size;
    b.mesh.position.copy(at);
    b.mesh.rotation.z = Math.random() * Math.PI;
    ((b.mesh.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(color);
    b.mesh.visible = true;
  }

  flashAt(at: THREE.Vector3, strength: number): void {
    this.flash.position.copy(at);
    this.flashLife = 0.12;
    (this.flash.material as THREE.MeshBasicMaterial).opacity = Math.min(0.9, strength);
  }

  sparksAt(at: THREE.Vector3, count: number, color: number, speed = 0.25, up = 0.15): void {
    if (this.reducedMotion) return;
    const c = new THREE.Color(color).multiplyScalar(2.2); // HDR so only VFX reach the bloom threshold
    for (let i = 0; i < count; i++) {
      const k = this.next;
      this.next = (this.next + 1) % Vfx.SPARKS;
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      this.sparkPos.set([at.x, at.y, at.z], k * 3);
      this.sparkVel.set([Math.cos(a) * s, up + Math.random() * up, Math.sin(a) * s], k * 3);
      this.sparkCol.set([c.r, c.g, c.b], k * 3);
      this.sparkLife[k] = 0.35 + Math.random() * 0.3;
    }
  }

  sweat(at: THREE.Vector3): void {
    this.sparksAt(at.clone().add(new THREE.Vector3(0, 0.02, 0)), 8, 0x9fd8ff, 0.08, 0.12);
  }

  update(dt: number): void {
    for (const b of this.bursts) {
      if (b.life <= 0) continue;
      b.life -= dt;
      const k = 1 - Math.max(0, b.life) / b.max;
      const s = b.scale * (0.6 + 0.6 * Math.sqrt(k));
      b.mesh.scale.setScalar(s);
      b.mesh.quaternion.copy(this.camera.quaternion);
      for (const c of b.mesh.children) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      if (b.life <= 0) b.mesh.visible = false;
    }
    let alive = 0;
    for (let i = 0; i < Vfx.SPARKS; i++) {
      if (this.sparkLife[i] <= 0) continue;
      this.sparkLife[i] -= dt;
      alive++;
      const j = i * 3;
      this.sparkVel[j + 1] -= 0.9 * dt;
      this.sparkPos[j] += this.sparkVel[j] * dt;
      this.sparkPos[j + 1] = Math.max(0.001, this.sparkPos[j + 1] + this.sparkVel[j + 1] * dt);
      this.sparkPos[j + 2] += this.sparkVel[j + 2] * dt;
      if (this.sparkLife[i] <= 0) this.sparkCol.fill(0, j, j + 3);
    }
    this.sparks.visible = alive > 0;
    if (alive) {
      this.sparks.geometry.attributes.position.needsUpdate = true;
      this.sparks.geometry.attributes.color.needsUpdate = true;
    }
    if (this.flashLife > 0) {
      this.flashLife -= dt;
      this.flash.quaternion.copy(this.camera.quaternion);
      const m = this.flash.material as THREE.MeshBasicMaterial;
      m.opacity = Math.max(0, m.opacity - dt * 6);
    }
    this.flash.visible = this.flashLife > 0;
  }
}
