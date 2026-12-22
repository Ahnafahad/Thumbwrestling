import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CAMERAS } from '../../src/config/framing';
import { presetPose } from '../../src/render/cameras';
import { createStandInHand, BONE_NAMES, SOCKET_NAMES, missingContractNames, solveThumb } from '../../src/render/hand';
import { simToWorld } from '../../src/render/fighters';

/** Projects a world point and returns its screen-space direction from another point. */
function screenDelta(cam: THREE.PerspectiveCamera, from: THREE.Vector3, to: THREE.Vector3) {
  const a = from.clone().project(cam), b = to.clone().project(cam);
  return { dx: b.x - a.x, dy: b.y - a.y }; // NDC: +x right, +y up
}

describe('camera presets agree with the §6.1 swipe table', () => {
  const cam = (key: keyof typeof CAMERAS, mirror: boolean) => {
    const p = presetPose(CAMERAS[key], 9 / 19.5, mirror);
    const c = new THREE.PerspectiveCamera(p.fov, 9 / 19.5, 0.01, 20);
    c.position.copy(p.pos);
    c.lookAt(p.look);
    c.updateMatrixWorld();
    return c;
  };
  const toward = (c: THREE.PerspectiveCamera, mirror: boolean) => {
    const s = mirror ? -1 : 1; // the world root is mirrored in left-hand mode
    const a = simToWorld(0, -200, 500), b = simToWorld(0, 200, 500);
    a.x *= s; b.x *= s;
    return screenDelta(c, a, b);
  };
  const right = (c: THREE.PerspectiveCamera, mirror: boolean) => {
    const s = mirror ? -1 : 1;
    const a = simToWorld(0, 0, 500), b = simToWorld(300, 0, 500); // sim +x = P1's right
    a.x *= s; b.x *= s;
    return screenDelta(c, a, b);
  };
  it('Side Profile: toward the opponent is screen-right; your right is screen-down (near side)', () => {
    const c = cam('side', false);
    expect(toward(c, false).dx).toBeGreaterThan(0);
    expect(right(c, false).dy).toBeLessThan(0);
  });
  it('Side Profile, left-hand: toward is screen-left', () => {
    const c = cam('side', true);
    expect(toward(c, true).dx).toBeLessThan(0);
  });
  it('Over-the-Knuckle: toward is screen-up; your right is screen-right', () => {
    const c = cam('knuckle', false);
    expect(toward(c, false).dy).toBeGreaterThan(0);
    expect(right(c, false).dx).toBeGreaterThan(0);
  });
  it('Over-the-Knuckle, left-hand: your right is screen-left (mirrored)', () => {
    const c = cam('knuckle', true);
    expect(right(c, true).dx).toBeLessThan(0);
  });
  it('portrait widens the FOV but never past the cap', () => {
    for (const k of Object.keys(CAMERAS) as (keyof typeof CAMERAS)[]) {
      const p = presetPose(CAMERAS[k], 0.4, false);
      expect(p.fov).toBeGreaterThanOrEqual(CAMERAS[k].fov);
      expect(p.fov).toBeLessThanOrEqual(CAMERAS[k].portraitFovMax);
    }
  });
});

describe('stand-in hand honours the rig contract (§12.4)', () => {
  it('has every bone and socket name', () => {
    const rig = createStandInHand('you', 0xf7c3a0);
    const names: string[] = [];
    rig.root.traverse((o) => names.push(o.name));
    expect(missingContractNames(names)).toEqual([]);
    expect(rig.isPlaceholder).toBe(true);
    for (const n of BONE_NAMES) expect(rig.bones[n]).toBeDefined();
    for (const n of SOCKET_NAMES) expect(rig.sockets[n]).toBeDefined();
  });
  it('reports what a broken .glb is missing', () => {
    expect(missingContractNames(['wrist', 'thumb_cmc'])).toContain('thumb_tip');
  });
  it('IK puts the thumb tip on a reachable target', () => {
    const rig = createStandInHand('you', 0xf7c3a0);
    rig.root.updateMatrixWorld(true);
    const tip = new THREE.Vector3();
    rig.bones.thumb_tip.getWorldPosition(tip);
    const target = tip.clone().add(new THREE.Vector3(0.0, -0.01, 0.025));
    expect(solveThumb(rig, target, 12)).toBeLessThan(0.002);
  });
});
