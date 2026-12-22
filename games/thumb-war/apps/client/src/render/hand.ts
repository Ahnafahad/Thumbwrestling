// Hands and the rig contract (bible §12.4, work order §4b).
//
// `HandRig` is what the renderer drives. Two producers satisfy it:
//   1. createStandInHand(): a PLACEHOLDER built from capsules, with the exact contract bone and
//      socket names. Its grip pose is a guess (the G1 measurements replace it); it exists so the
//      game is playable and the integration path is real.
//   2. adoptHandRig(gltf.scene): the Blender `hand_v1.glb`, validated against the contract.
// The thumb is fully procedural (CCD IK to the sim tip), so neither needs thumb clips.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyHandStyle, inkHull, PALETTE, skinMaterial, toon } from './style';

export const FINGERS = ['index', 'middle', 'ring', 'pinky'] as const;
export const BONE_NAMES = [
  'wrist', 'thumb_cmc', 'thumb_mcp', 'thumb_ip', 'thumb_tip',
  ...FINGERS.flatMap((f) => [`${f}_01`, `${f}_02`, `${f}_03`]),
] as const;
export type BoneName = (typeof BONE_NAMES)[number];
export const SOCKET_NAMES = ['socket_tip', 'socket_nail', 'socket_ring', 'socket_wrap'] as const;
export type SocketName = (typeof SOCKET_NAMES)[number];

/** Degrees, provisional [VERIFY:B1–B3]: max deviation from the rest pose used by the IK clamp. */
export const THUMB_LIMITS_DEG = { thumb_cmc: 60, thumb_mcp: 55, thumb_ip: 80 } as const;

export type HandRig = {
  root: THREE.Object3D;
  bones: Record<BoneName, THREE.Object3D>;
  sockets: Partial<Record<SocketName, THREE.Object3D>>;
  isPlaceholder: boolean;
  /** Rest quaternions of the thumb chain (IK limits are measured from these). */
  rest: Record<'thumb_cmc' | 'thumb_mcp' | 'thumb_ip', THREE.Quaternion>;
  setTeam(team: 'you' | 'opp'): void;
};

/** Pure contract check: names missing from a loaded rig (empty = valid). */
export function missingContractNames(names: Iterable<string>): string[] {
  const have = new Set(names);
  return [...BONE_NAMES, ...SOCKET_NAMES].filter((n) => !have.has(n));
}

// ---------------- stand-in ----------------

const capsule = (r: number, len: number) => {
  const g = new THREE.CapsuleGeometry(r, Math.max(0.0001, len), 4, 12);
  g.translate(0, len / 2, 0); // segment runs along local +Y from the bone origin
  return g;
};

function bone(name: string, parent: THREE.Object3D, pos: [number, number, number]): THREE.Bone {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(...pos);
  parent.add(b);
  return b;
}

/**
 * PLACEHOLDER hand. Hand-local frame: origin at the wrist, +Z toward the opponent, +Y up.
 * A right hand: the thumb is on +X (the player's left when seen from behind).
 */
export function createStandInHand(team: 'you' | 'opp', tone: number): HandRig {
  const root = new THREE.Group();
  root.name = `hand_standin_${team}`;
  const skin = skinMaterial(tone, team);
  // Skin parts are collected per bone and merged into ONE skinned mesh (rigid weights), exactly
  // like the contract's final hand: 1 mesh + 1 ink hull per hand keeps the draw-call budget.
  const parts: { bone: THREE.Object3D; geo: THREE.BufferGeometry }[] = [];
  const part = (b: THREE.Object3D, geo: THREE.BufferGeometry) => parts.push({ bone: b, geo });
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, outline = 0.0024) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    inkHull(m, outline);
    return m;
  };

  const wrist = bone('wrist', root, [0, 0, 0]);
  // palm (fist) + forearm in one mesh: rounded, chunky, no visible joints
  {
    const palm = new THREE.SphereGeometry(1, 24, 16);
    palm.scale(0.043, 0.036, 0.034);
    palm.translate(0, 0.036, 0.042);
    const arm = new THREE.CylinderGeometry(0.03, 0.034, 0.2, 18, 1, true);
    arm.rotateX(Math.PI / 2 - 0.25);
    arm.translate(0, -0.012, -0.08);
    part(wrist, palm);
    part(wrist, arm);
  }
  // wristband (team colour; socket_wrap)
  const band = add(wrist, new THREE.TorusGeometry(0.0315, 0.009, 10, 32), toon(team === 'you' ? PALETTE.you : PALETTE.opp), 0.0018);
  band.rotation.x = Math.PI / 2 - 0.25;
  band.position.set(0, 0.006, -0.004);
  const wrap = new THREE.Object3D();
  wrap.name = 'socket_wrap';
  band.add(wrap);

  // four fingers hooking forward and down (interlock with the opponent's) — pose is a guess
  const bones = { wrist } as Record<BoneName, THREE.Object3D>;
  const xs = [0.024, 0.008, -0.008, -0.023];
  FINGERS.forEach((f, i) => {
    const s = i === 3 ? 0.85 : 1;
    const r = 0.0105 * s;
    const b1 = bone(`${f}_01`, wrist, [xs[i], 0.058 - (i === 3 ? 0.004 : 0), 0.058]);
    b1.rotation.x = Math.PI / 2 - 0.15; // +Y now points forward (+Z), slightly up
    const b2 = bone(`${f}_02`, b1, [0, 0.022 * s, 0]);
    b2.rotation.x = 1.25;
    const b3 = bone(`${f}_03`, b2, [0, 0.019 * s, 0]);
    b3.rotation.x = 1.05;
    part(b1, capsule(r, 0.022 * s));
    part(b2, capsule(r * 0.97, 0.019 * s));
    part(b3, capsule(r * 0.93, 0.013 * s));
    bones[`${f}_01` as BoneName] = b1;
    bones[`${f}_02` as BoneName] = b2;
    bones[`${f}_03` as BoneName] = b3;
  });
  const ring = new THREE.Object3D();
  ring.name = 'socket_ring';
  bones.index_01.add(ring);

  // thumb chain: CMC sits inside the fist on the +X side; rest pose points up
  const L = { cmc: 0.03, mcp: 0.028, ip: 0.024 };
  const R = 0.0118;
  const cmc = bone('thumb_cmc', wrist, [0.03, 0.036, 0.036]);
  cmc.rotation.z = 0.25;
  const mcp = bone('thumb_mcp', cmc, [0, L.cmc, 0]);
  const ip = bone('thumb_ip', mcp, [0, L.mcp, 0]);
  const tip = bone('thumb_tip', ip, [0, L.ip, 0]);
  part(cmc, capsule(R * 1.12, L.cmc));
  part(mcp, capsule(R * 1.04, L.mcp));
  part(ip, capsule(R, L.ip));
  // nail on the back of the tip (socket_nail)
  const nailSock = new THREE.Object3D();
  nailSock.name = 'socket_nail';
  nailSock.position.set(0, L.ip * 0.72, -R * 0.78);
  ip.add(nailSock);
  const nailGeo = new THREE.SphereGeometry(1, 16, 10);
  nailGeo.scale(R * 0.7, R * 0.85, R * 0.28);
  add(nailSock, nailGeo, toon(0xfbd9cb), 0.0012);
  const tipSock = new THREE.Object3D();
  tipSock.name = 'socket_tip';
  tip.add(tipSock);

  Object.assign(bones, { thumb_cmc: cmc, thumb_mcp: mcp, thumb_ip: ip, thumb_tip: tip });

  root.updateMatrixWorld(true);
  const boneList = BONE_NAMES.map((n) => bones[n] as THREE.Bone);
  const geos = parts.map(({ bone: b, geo }) => {
    const g = geo.clone().applyMatrix4(b.matrixWorld); // root is at the origin: world = hand space
    const n = g.getAttribute('position').count, bi = boneList.indexOf(b as THREE.Bone);
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : bi)), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
    return g;
  });
  const body = new THREE.SkinnedMesh(mergeGeometries(geos)!, skin);
  body.name = 'hand_skin';
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  root.add(body);
  root.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton(boneList));
  inkHull(body).frustumCulled = false;
  const rig: HandRig = {
    root,
    bones,
    sockets: { socket_tip: tipSock, socket_nail: nailSock, socket_ring: ring, socket_wrap: wrap },
    isPlaceholder: true,
    rest: { thumb_cmc: cmc.quaternion.clone(), thumb_mcp: mcp.quaternion.clone(), thumb_ip: ip.quaternion.clone() },
    setTeam(t) {
      skin.userData.rim.rimColor.value.set(t === 'you' ? PALETTE.you : PALETTE.opp);
      ((band.material as THREE.MeshToonMaterial).color as THREE.Color).set(t === 'you' ? PALETTE.you : PALETTE.opp);
    },
  };
  return rig;
}

// ---------------- final .glb ----------------

/** Wraps a loaded hand_v1.glb scene as a HandRig. Throws with the missing names if it breaks the contract. */
export function adoptHandRig(scene: THREE.Object3D, team: 'you' | 'opp', tone: number): HandRig {
  const found = new Map<string, THREE.Object3D>();
  scene.traverse((o) => found.set(o.name, o));
  const missing = missingContractNames(found.keys());
  if (missing.length) throw new Error(`hand .glb breaks the rig contract (§12.4); missing: ${missing.join(', ')}`);
  applyHandStyle(scene, tone, team);
  const bones = Object.fromEntries(BONE_NAMES.map((n) => [n, found.get(n)!])) as Record<BoneName, THREE.Object3D>;
  const sockets = Object.fromEntries(SOCKET_NAMES.map((n) => [n, found.get(n)!])) as Record<SocketName, THREE.Object3D>;
  return {
    root: scene,
    bones,
    sockets,
    isPlaceholder: false,
    rest: { thumb_cmc: bones.thumb_cmc.quaternion.clone(), thumb_mcp: bones.thumb_mcp.quaternion.clone(), thumb_ip: bones.thumb_ip.quaternion.clone() },
    setTeam() {
      /* team colour is a material uniform set by applyHandStyle */
    },
  };
}

// ---------------- procedural thumb (CCD IK) ----------------

const _j = new THREE.Vector3(), _e = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _q = new THREE.Quaternion(), _pw = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const CHAIN = ['thumb_ip', 'thumb_mcp', 'thumb_cmc'] as const;

/** Bends the thumb chain so `thumb_tip` reaches `targetWorld` (or as close as the limits allow). */
export function solveThumb(rig: HandRig, targetWorld: THREE.Vector3, iterations = 8): number {
  const tip = rig.bones.thumb_tip;
  for (let it = 0; it < iterations; it++) {
    for (const name of CHAIN) {
      const j = rig.bones[name];
      j.updateWorldMatrix(true, false);
      tip.updateWorldMatrix(true, false);
      j.getWorldPosition(_j);
      tip.getWorldPosition(_e);
      _a.subVectors(_e, _j).normalize();
      _b.subVectors(targetWorld, _j).normalize();
      if (_a.lengthSq() < 1e-12 || _b.lengthSq() < 1e-12) continue;
      _q.setFromUnitVectors(_a, _b); // world-space delta
      j.parent!.getWorldQuaternion(_pw);
      _qi.copy(_pw).invert();
      // local = parent⁻¹ · delta · parent · local
      j.quaternion.premultiply(_pw).premultiply(_q).premultiply(_qi);
      // joint limit: clamp the angle away from rest
      const rest = rig.rest[name];
      const ang = rest.angleTo(j.quaternion);
      const max = THREE.MathUtils.degToRad(THUMB_LIMITS_DEG[name]);
      if (ang > max) j.quaternion.copy(rest).slerp(j.quaternion, max / ang);
    }
  }
  tip.updateWorldMatrix(true, false);
  return tip.getWorldPosition(_e).distanceTo(targetWorld);
}
