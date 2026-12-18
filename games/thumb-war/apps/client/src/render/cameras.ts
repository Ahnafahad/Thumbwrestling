// Camera rigs (bible §6, ART_DIRECTION §8). Presentation only: reads sim views, never writes back.
// Values come from config/framing.ts. Dynamic behaviour (§6.2): gentle follow of the contact
// midpoint, push-in on pins, a short dutch tilt on parries, trauma shake. The rig holds still for
// 4 frames after any local input so a swipe is never read against a moving frame.

import * as THREE from 'three';
import { CAMERAS, CAMERA_FEEL, type CameraKey, type CameraPreset } from '../config/framing';

export type Pose = { pos: THREE.Vector3; look: THREE.Vector3; fov: number };

/** Pure: the pose of a preset for a given aspect ratio; `mirror` flips X for left-hand mode. */
export function presetPose(p: CameraPreset, aspect: number, mirror: boolean, distMul = 1): Pose {
  const yaw = THREE.MathUtils.degToRad(mirror ? -p.yaw : p.yaw);
  const pitch = THREE.MathUtils.degToRad(p.pitch);
  const look = new THREE.Vector3(mirror ? -p.look[0] : p.look[0], p.look[1], p.look[2]);
  // Portrait: widen the vertical FOV so the horizontal coverage stays close to landscape's.
  let fov = p.fov;
  if (aspect < 1.2) {
    const hHalf = Math.atan(Math.tan(THREE.MathUtils.degToRad(p.fov) / 2) * 1.2);
    fov = Math.min(p.portraitFovMax, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hHalf) / Math.max(aspect, 0.3))));
  }
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch) * -1, Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  return { pos: look.clone().addScaledVector(dir, p.dist * distMul), look, fov };
}

const ease = (t: number) => t * t * (3 - 2 * t);

export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
  private preset: CameraKey = 'side';
  private from: Pose | null = null;
  private blendT = 1;
  private cur: Pose;
  private trauma = 0;
  private dutch = 0;
  private freeze = 0;
  private focus = new THREE.Vector3();
  private focusTarget = new THREE.Vector3();
  private pushIn = 1;
  private pushTarget = 1;
  aspect = 1;
  mirror = false;
  reducedMotion = false;

  constructor() {
    this.cur = presetPose(CAMERAS.side, 1, false);
    this.apply(this.cur);
  }

  get presetKey(): CameraKey {
    return this.preset;
  }

  set(preset: CameraKey, instant = false): void {
    if (preset === this.preset && !instant) return;
    this.from = instant ? null : { pos: this.camera.position.clone(), look: this.cur.look.clone(), fov: this.camera.fov };
    this.blendT = instant ? 1 : 0;
    this.preset = preset;
    this.focus.set(0, 0, 0);
    this.focusTarget.set(0, 0, 0);
  }

  addTrauma(amount: number): void {
    if (this.reducedMotion) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }
  parryTilt(): void {
    if (!this.reducedMotion) this.dutch = CAMERA_FEEL.parryDutchDeg;
  }
  /** Call on every local input: holds the rig still for 4 sim frames (§6.2). */
  holdForInput(): void {
    this.freeze = CAMERA_FEEL.freezeFramesAfterInput / 60;
  }
  /** Contact midpoint in world space, and whether a pin is on (push-in). */
  track(mid: THREE.Vector3, pinned: boolean): void {
    this.focusTarget.copy(mid);
    this.pushTarget = pinned && !this.reducedMotion ? CAMERA_FEEL.pinPushIn : 1;
  }

  update(dt: number, t: number): void {
    const p = CAMERAS[this.preset];
    if (this.freeze > 0) this.freeze -= dt;
    else {
      const k = 1 - Math.exp(-3 * dt);
      this.focus.lerp(this.focusTarget, k);
      this.pushIn += (this.pushTarget - this.pushIn) * (1 - Math.exp(-4 * dt));
    }
    const target = presetPose(p, this.aspect, this.mirror, this.pushIn);
    const f = this.reducedMotion ? p.follow * 0.5 : p.follow;
    // follow only along the plane (x, z); keep the framing height stable
    const off = new THREE.Vector3(this.focus.x * f, 0, this.focus.z * f);
    target.pos.add(off);
    target.look.add(off);
    if (this.blendT < 1 && this.from) {
      this.blendT = Math.min(1, this.blendT + dt / (this.reducedMotion ? 0.35 : CAMERA_FEEL.blendSeconds));
      const k = ease(this.blendT);
      this.cur = {
        pos: this.from.pos.clone().lerp(target.pos, k),
        look: this.from.look.clone().lerp(target.look, k),
        fov: THREE.MathUtils.lerp(this.from.fov, target.fov, k),
      };
    } else this.cur = target;
    this.apply(this.cur);
    // trauma shake (squared), dutch decay
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    this.dutch *= Math.exp(-6 * dt);
    const s = this.trauma * this.trauma;
    if (s > 0) {
      const n = (k: number) => Math.sin(t * 61.3 + k * 17.1) * Math.sin(t * 37.7 + k * 3.3);
      this.camera.position.x += n(1) * CAMERA_FEEL.maxShakeM * s;
      this.camera.position.y += n(2) * CAMERA_FEEL.maxShakeM * s;
    }
    this.camera.rotateZ(THREE.MathUtils.degToRad(this.dutch + n3(t) * CAMERA_FEEL.maxShakeRollDeg * s));
  }

  private apply(p: Pose): void {
    this.camera.position.copy(p.pos);
    this.camera.lookAt(p.look);
    if (Math.abs(this.camera.fov - p.fov) > 1e-4 || this.camera.aspect !== this.aspect) {
      this.camera.fov = p.fov;
      this.camera.aspect = this.aspect;
      this.camera.updateProjectionMatrix();
    }
  }
}

function n3(t: number) {
  return Math.sin(t * 47.9) * Math.sin(t * 23.3 + 1.7);
}
