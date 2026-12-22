// Both hands, their thumbs and the readability aids (contact discs, pin ring). Reads interpolated
// sim views; writes nothing back.

import * as THREE from 'three';
import { HANDS, WORLD } from '../config/framing';
import type { SimView, ThumbView } from '../sim/api';
import { createStandInHand, solveThumb, type HandRig } from './hand';
import { PALETTE } from './style';

export function simToWorld(x: number, y: number, h: number, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(-x * WORLD.unit, WORLD.tipY0 + h * WORLD.tipHUnit, y * WORLD.unit);
}

export function lerpThumb(a: ThumbView, b: ThumbView, k: number): { x: number; y: number; h: number } {
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, h: a.h + (b.h - a.h) * k };
}

type Disc = { group: THREE.Group; ring: THREE.Mesh; blob: THREE.Mesh; danger: THREE.Mesh };

function makeDisc(color: number): Disc {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.0115, 0.0165, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false }));
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.0115, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
  // Pin-ring danger cue: a notched gold ring that pulses (shape + motion coded, not colour only).
  const dangerGeo = new THREE.RingGeometry(0.02, 0.025, 48, 1);
  const danger = new THREE.Mesh(dangerGeo, new THREE.MeshBasicMaterial({ color: PALETTE.gold, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
  // notches: cut 8 gaps by collapsing every other segment group
  const pos = dangerGeo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getY(i), pos.getX(i));
    if (Math.floor(((a + Math.PI) / (2 * Math.PI)) * 16) % 2) pos.setXYZ(i, 0, 0, 0);
  }
  for (const m of [ring, blob, danger]) { m.rotation.x = -Math.PI / 2; m.renderOrder = 2; }
  danger.visible = false;
  group.add(blob, ring, danger);
  group.position.y = 0.0012;
  return { group, ring, blob, danger };
}

export class Fighters {
  readonly group = new THREE.Group();
  readonly rigs: [HandRig, HandRig];
  private discs: [Disc, Disc];
  private restTip: [THREE.Vector3, THREE.Vector3];
  private wristBase: [THREE.Vector3, THREE.Vector3];
  readonly tips: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];
  private squash = [0, 0];
  /** Distance (m) between each drawn thumb tip and its sim target after IK (diagnostics/tests). */
  readonly ikError: [number, number] = [0, 0];

  constructor() {
    this.group.name = 'fighters';
    this.rigs = [createStandInHand('you', PALETTE.skinA[1]), createStandInHand('opp', PALETTE.skinB[1])];
    const [w0, w1] = [new THREE.Vector3(...HANDS.wrist), new THREE.Vector3(-HANDS.wrist[0], HANDS.wrist[1], -HANDS.wrist[2])];
    this.wristBase = [w0, w1];
    this.rigs[0].root.position.copy(w0);
    this.rigs[1].root.position.copy(w1);
    this.rigs[1].root.rotation.y = Math.PI;
    this.discs = [makeDisc(PALETTE.you), makeDisc(PALETTE.opp)];
    this.group.add(this.rigs[0].root, this.rigs[1].root, this.discs[0].group, this.discs[1].group);
    this.restTip = [simToWorld(0, -250, 500), simToWorld(0, 250, 500)];
  }

  /** Swap in a final .glb rig for one side (integration is a file swap, §12.4). */
  replaceRig(p: 0 | 1, rig: HandRig): void {
    this.group.remove(this.rigs[p].root);
    rig.root.position.copy(this.wristBase[p]);
    rig.root.rotation.y = p === 1 ? Math.PI : 0;
    this.rigs[p] = rig;
    this.group.add(rig.root);
  }

  update(prev: SimView, cur: SimView, alpha: number, t: number, reducedMotion: boolean): void {
    for (const p of [0, 1] as const) {
      const a = prev.thumbs[p], b = cur.thumbs[p];
      const tp = lerpThumb(a, b, alpha);
      // anticipation (§6.3): pull back against the facing during startup frames
      let wx = 0, wy = 0;
      if (b.state === 'startup' && b.move) {
        const amt = HANDS.windup[b.move] ?? 0;
        const prog = b.stateLength ? Math.min(1, (b.stateFrame + alpha) / b.stateLength) : 0;
        const k = Math.sin(prog * Math.PI * 0.5) * amt;
        wx = (-b.fx / 1000) * k;
        wy = (-b.fy / 1000) * k;
      }
      const tip = simToWorld(tp.x + wx, tp.y + wy, tp.h, this.tips[p]);
      const rig = this.rigs[p];
      // fist leans after the thumb (cartoon reach) + idle bob
      const lean = tip.clone().sub(this.restTip[p]).multiplyScalar(HANDS.lean);
      lean.y = 0;
      lean.clampLength(0, HANDS.leanMax);
      const bob = reducedMotion ? 0 : Math.sin(t * 2.2 + p * 1.3) * HANDS.bobM;
      rig.root.position.copy(this.wristBase[p]).add(lean);
      rig.root.position.y += bob;
      // squash on a landed Press / stagger, stretch on lunge actives (presentation only)
      const want = b.state === 'staggered' || b.state === 'pinned' ? -0.12 : b.state === 'active' && (b.move === 'lunge' || b.move === 'flank') ? 0.08 : 0;
      this.squash[p] += (want - this.squash[p]) * 0.25;
      rig.bones.thumb_cmc.scale.set(1 - this.squash[p] * 0.4, 1 + this.squash[p], 1 - this.squash[p] * 0.4);
      this.ikError[p] = solveThumb(rig, tip);
      // contact disc under the SIM tip (truth), size by height (§6.3)
      const d = this.discs[p];
      d.group.position.x = tip.x;
      d.group.position.z = tip.z;
      d.group.scale.setScalar(THREE.MathUtils.clamp(1.35 - tp.h / 1400, 0.6, 1.4));
      d.danger.visible = b.pinRing;
      if (b.pinRing) {
        const pulse = reducedMotion ? 1 : 1 + 0.12 * Math.sin(t * 14);
        d.danger.scale.setScalar(pulse);
        d.danger.rotation.z = reducedMotion ? 0 : t * 2;
      }
    }
  }

  midpoint(out = new THREE.Vector3()): THREE.Vector3 {
    return out.addVectors(this.tips[0], this.tips[1]).multiplyScalar(0.5);
  }
}
