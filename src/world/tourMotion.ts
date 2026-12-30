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

// The mesh has become a complete particle silhouette at this phase.
// Only the remaining part of the transition moves it off its mark.
export const dustFormed = 0.62;
const dissolveSeconds = 1.05;
const reformSeconds = 1.15;
const cruiseSeconds = 1.05;
const marks = tour.map((room) => room.landing);
const { lerp, smoothstep: smooth, clamp } = M;
export function floorAt(z: number) {
  const room = clamp(Math.floor((12 - z) / pitch), 0, marks.length - 1);
  return rise * (room + smooth(-z - room * pitch, 6.35, 11.75));
}

export class TourMotion {
  state: State = 'IDLE';
  room = -1;
  time = 0;
  since = 0;
  gesture = 'idle';
  private queued = '';
  private lastCall = -Infinity;
  private phase = 1;
  private duration = 0;
  private start = new Vector3();
  private startZ = 0;
  private startDust = 0;
  dust = 0;
  flow = 0;
  private startScale = 1;
  private heading = new Quaternion();
  private angles = new Euler(0, 0, 0, 'YXZ');
  private up = false;
  private intro = false;
  home = 1;
  private startHome = 1;
  z = 11.2;
  lift = 0;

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
      index < this.room &&
      marks[index][1] - index * pitch > actor.position.z + 0.01;
    this.start.copy(actor.position);
    this.startHome = this.home;
    this.startZ = this.z;
    this.startDust = this.dust;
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
          : dissolveSeconds * (1 - this.startDust) +
            cruiseSeconds +
            reformSeconds +
            Math.min(1.75, 0.34 * (gap - 1));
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
    const prepare = dissolveSeconds * (1 - this.startDust);
    const path = !this.travel
      ? 1
      : this.intro
        ? u
        : Math.min(
            1,
            M.smootherstep(
              seconds,
              Math.max(0, prepare - 0.24),
              this.duration - reformSeconds + 0.25,
            ),
          );
    this.home = lerp(this.startHome, i === 0 ? 1 : 0, path);
    // Retargeting resumes at the current degree of dissolution. Never
    // materialise the guide in a doorway to start a new transition.
    this.dust =
      this.intro || !this.travel
        ? 0
        : Math.min(
            1,
            this.startDust + seconds / dissolveSeconds,
            remaining / reformSeconds,
          );
    const air = (this.lift = smooth(this.dust, dustFormed, 1));
    if (this.dust > 0)
      this.flow += dt * (marks[i][1] - i * pitch > this.start.z ? -1 : 1);
    this.compression =
      0.25 * Math.sin(Math.PI * smooth(this.dust, 0, dustFormed)) ** 2;
    const depart = smooth(
        seconds,
        Math.max(0, prepare - dissolveSeconds * (1 - dustFormed)),
        Math.max(0.27, prepare + 0.12),
      ),
      land =
        1 - smooth(remaining, reformSeconds * dustFormed, reformSeconds + 0.12);
    const [x, z] = marks[i],
      endZ = z - i * pitch;
    this.z = lerp(
      this.startZ,
      (i ? 6.35 : 8.45) - i * pitch,
      this.intro ? 1 - (1 - u) ** 3 : path,
    );
    const anchor = narrow
      ? Math.min(0.54, aspect * 0.93)
      : x * clamp((aspect - 0.36) / 1.22, 0.46, 1.3);
    const endScale = narrow ? 0.65 : i ? 0.79 : 0.95;
    if (moving && !this.intro) {
      const depth = lerp(this.start.z, endZ, path);
      const lane =
        (narrow ? 0.12 : 0.16) +
        (narrow ? 0.16 : 0.39) * Math.sin(2 * Math.PI * path);
      actor.position.set(
        lerp(lerp(this.start.x, lane, depart), anchor, land),
        floorAt(depth) +
          lerp(this.start.y - floorAt(this.start.z), 0.86, depart) *
            (1 - land) +
          air * 0.15 * Math.sin(Math.PI * path),
        depth,
      );
      actor.scale.setScalar(lerp(this.startScale, endScale, path));
    } else {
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
          : u > 0.83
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
