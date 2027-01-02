import { tour } from '../data/tour';
import {
  Euler,
  MathUtils as M,
  Quaternion,
  Vector3,
  type Object3D,
} from 'three';
import { pitch, rise } from './stone';

type State =
  | 'IDLE'
  | 'MOVING_DOWN'
  | 'MOVING_UP'
  | 'TURNING'
  | 'BECKONING'
  | 'GREETING'
  | 'INTERACTING'
  | 'SETTLING';

// The camera crosses the castle only while the guide is fully absent.
// Equal speed both ways. Reserve the last 14% for clearing the smoke.
const transformSeconds = 1.1;
export const smokeOnly = .86;
export function smokeFront(phase: number) {
  // Linear travel over the 1.924-unit rig, with a small margin for noise.
  return 2.05 - 2.18 * Math.min(1, phase / smokeOnly);
}
const cruiseSeconds = 1.25;
const marks = tour.map((room) => room.landing);
const { lerp, smoothstep: smooth, clamp } = M;
export function floorAt(z: number) {
  const room = clamp(Math.floor((12 - z) / pitch), 0, marks.length - 1);
  return rise * (room + smooth(-z - room * pitch, 6.35, 11.75));
}

export class TourMotion {
  state: State = 'IDLE';
  room = -1;
  // The destination changes on input, but the guide stays on his old mark
  // until relocation under full smoke, including on interrupted trips.
  private guideRoom = -1;
  get roomHasGuide() {
    const id = tour[this.guideRoom]?.id;
    return !!id && id !== 'developers' && id !== 'register';
  }
  time = 0;
  since = 0;
  gesture = 'idle';
  private queued = '';
  private lastCall = -Infinity;
  private phase = 1;
  private duration = 0;
  private start = new Vector3();
  private startZ = 0;
  private startPhase = 0;
  smoke = 0;
  // Ease the view and exhibits independently of the short smoke tail.
  // Reversing the same progress keeps both continuous on a quick scroll back.
  get lift() {
    return M.smootherstep(this.smoke, .58, 1);
  }
  get exhibit() {
    return 1 - M.smootherstep(this.smoke, .26, .98);
  }
  get panel() {
    if (!this.travel || !this.duration) return 'settled';
    const elapsed = this.phase * this.duration;
    if (this.duration - elapsed <= (this.intro ? .5 : .78)) return 'arriving';
    if (!this.intro && elapsed < .3 && this.startPhase < .6) return 'leaving';
    return 'crossing';
  }
  get concealed() {
    return this.smoke >= smokeOnly;
  }
  private startScale = 1;
  private heading = new Quaternion();
  private angles = new Euler(0, 0, 0, 'YXZ');
  private up = false;
  private intro = false;
  home = 1;
  private startHome = 1;
  z = 11.2;

  compression = 0;

  get travel() {
    return this.phase < 1;
  }
  get elapsed() {
    return this.time - this.since;
  }
  get pose() {
    if (this.travel) return this.state === 'SETTLING' ? 'land' : 'fly';
    return this.gesture;
  }
  private act(name: string) {
    this.gesture = name;
    this.since = this.time;
    this.state =
      name === 'idle'
        ? 'IDLE'
        : name === 'wave'
          ? 'GREETING'
          : name === 'beckon'
            ? 'BECKONING'
            : 'INTERACTING';
  }
  interact(name: string) {
    if (this.travel) this.queued = name;
    else this.act(name);
  }
  go(index: number, actor: Object3D, instant: boolean) {
    this.intro = this.room < 0;
    const skip = this.room === index;
    this.up =
      index < this.room && (index ? 6.35 : 8.45) - index * pitch > this.z + 0.01;
    this.start.copy(actor.position);
    this.startHome = this.home;
    this.startZ = this.z;
    this.startPhase = this.smoke;
    this.startScale = actor.scale.x;
    this.queued = '';
    this.act('idle');
    const gap = Math.abs(index - this.room);
    this.room = index;
    this.duration =
      instant || skip
        ? 0
        : this.intro
          ? 1.2
          : transformSeconds * (1 - this.startPhase) +
            cruiseSeconds + Math.min(1.75, .34 * (gap - 1)) + transformSeconds;
    this.phase = 0;
    this.state = 'TURNING';
  }
  // One playhead, two independent rails. Neither object parents the other.
  // A retarget snapshots the current pose and discards the previous arrival.
  tick(dt: number, actor: Object3D, aspect: number, still: boolean) {
    const narrow = aspect < 0.95;
    const step = still ? 1 : 1 - Math.exp(-12 * dt);
    if (!still) this.time += dt;
    const i = this.room;
    if (i < 0) return false;
    const moving = this.travel;
    const u = (this.phase =
      this.duration && !still
        ? Math.min(1, this.phase + dt / this.duration)
        : 1);
    const seconds = u * this.duration,
      remaining = this.duration - seconds;
    const prepare = transformSeconds * (1 - this.startPhase);
    const path = !this.travel ? 1 : this.intro ? u
      : M.smootherstep(seconds, prepare, this.duration - transformSeconds);
    this.home = lerp(this.startHome, i === 0 ? 1 : 0, path);
    // Retargeting resumes at the current degree of dissolution. Never
    // materialise the guide in a doorway to start a new transition.
    this.smoke =
      this.intro || !this.travel
        ? 0
        : Math.min(
            1,
            this.startPhase + seconds / transformSeconds,
            remaining / transformSeconds,
          );
    this.compression = .25 * Math.sin(Math.PI * Math.min(1, this.smoke * 2)) ** 2;
    const [x, z] = marks[i],
      endZ = z - i * pitch;
    this.z = lerp(
      this.startZ,
      (i ? 6.35 : 8.45) - i * pitch,
      this.intro ? 1 - (1 - u) ** 3 : path,
    );
    // Keep the guide clear of the three nameplates on portrait screens.
    const gallery = tour[i].id === 'developers';
    const anchor = narrow
      ? (gallery ? -.11 : Math.min(0.54, aspect * 0.93))
      : x * clamp((aspect - 0.36) / 1.22, 0.46, 1.3);
    const endScale = narrow ? (gallery ? .46 : .65) : i ? .79 : .95;
    if (moving && !this.intro) {
      // Relocate once, out of sight. Both plumes stay on their room marks.
      if (path < .5) {
        actor.position.copy(this.start);
        actor.scale.setScalar(this.startScale);
      } else {
        this.guideRoom = i;
        actor.position.set(anchor, rise * i, endZ);
        actor.scale.setScalar(endScale);
      }
    } else {
      this.guideRoom = i;
      const blend = this.intro ? 1 : step;
      actor.position.set(lerp(actor.position.x, anchor, blend), rise * i, endZ);
      actor.scale.setScalar(lerp(actor.scale.x, endScale, blend));
    }
    if (moving && !this.travel) {
      const beckon = this.up && this.time - this.lastCall > 1.8;
      this.act(
        still
          ? 'idle'
          : this.queued ||
              (this.up && !i ? 'wave' : beckon ? 'beckon' : 'idle'),
      );
      if (this.gesture === 'beckon') this.lastCall = this.time;
      this.intro = false;
    } else if (this.travel) {
      this.state =
        u < 0.11
          ? 'TURNING'
          : path === 1
            ? 'SETTLING'
            : this.up
              ? 'MOVING_UP'
              : 'MOVING_DOWN';
    } else if (this.gesture !== 'idle' && this.elapsed >= 3.2) this.act('idle');
    // Keep the chest towards the visitor through the reveal.
    const yaw =
      this.gesture === 'wave' || this.gesture === 'beckon' ? -0.055 : -0.21;
    this.angles.set(0.05 * this.compression, yaw, 0, 'YXZ');
    actor.quaternion.slerp(this.heading.setFromEuler(this.angles), step);
    return moving && !this.travel;
  }
}
