// The dance of `tornado`. The storm is one long line from the ground to the clouds. Each figure of the dance says, for any share `s` of that
// line and any share `u` of the figure, how far the line leaves the upright there, how wide it is, and where its foot stands. Its upper parts
// follow the lower ones a little later, so a movement runs up through the whole body.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

export const HIGH = 100, SAMPLES = 41;
const TAU = Math.PI * 2;
const bump = (s, at, wide) => Math.exp(-(((s - at) / wide) ** 2));
const settle = (u) => 1 - (1 - clamp(u)) ** 3;                         // quick at first, then it comes to rest
// how wide she is: a point at the foot, a slender waist, a crown that opens into the clouds
const wideAt = (s, {foot = 3, waist = 5.2, chest = 9, crown = 30} = {}) => mix(mix(foot, waist, smooth(0, 0.3, s)), chest, smooth(0.25, 0.75, s)) + (crown - chest) * smooth(0.68, 1.04, s) ** 1.6;

/**
 * Every figure: `long` in beats, `go` how far its foot travels (in lengths of the direction the scene gives), and `at(s, u, k, side)` with
 * `u` its share, `k` the beats since it began, `side` 1 or -1. `at` returns {x, y, z, r, foot}: the line's place beside the upright, `r` its
 * width, `y` how much it is lifted, `skirt` how wide the dust spreads.
 */
export const FIGURES = {
  // she stands on one point and turns slowly; hip and shoulder lean to opposite sides, as a standing dancer's do
  stand: {long: 8, at: (s, u, k, side) => {
    const turn = k * TAU / 16, a = 9 * Math.sin(s * Math.PI * 1.9 + 0.3) * smooth(0, 0.3, s);
    return {x: side * a * Math.cos(turn), z: a * Math.sin(turn) * 0.6, y: 0, r: wideAt(s), skirt: 0.8};
  }},
  // the body goes down backwards until its middle almost touches the ground, waits, and rises
  bend: {long: 8, at: (s, u, k, side) => {
    const down = smooth(0.05, 0.42, u) * (1 - smooth(0.62, 0.95, u)), arch = Math.sin(clamp(s / 0.86) * Math.PI) ** 1.15;
    return {x: side * down * (46 * arch + 6 * Math.sin(k * TAU / 4) * s), z: down * 12 * bump(s, 0.45, 0.25), y: -down * 34 * bump(s, 0.5, 0.24), r: wideAt(s, {waist: mix(5.2, 4.2, down), chest: mix(9, 7.5, down)}), skirt: 0.8 + down * 0.6};
  }},
  // the foot leaves the ground, the body gathers, flies and comes down far away
  leap: {long: 4, go: 1, at: (s, u, k, side) => {
    const air = Math.sin(clamp((u - 0.22) / 0.56) * Math.PI), crouch = bump(u, 0.13, 0.09) + bump(u, 0.86, 0.07) * 0.8;
    const lag = Math.sin(clamp((u - 0.2) / 0.7) * Math.PI) * -side;
    return {x: lag * 18 * bump(s, 0.3, 0.3) + side * crouch * 12 * Math.sin(s * TAU), z: 0, y: air * 30 * (1 - s) ** 1.3 - crouch * 4 * bump(s, 0.3, 0.2), r: wideAt(s, {foot: 3 + air * 1.6}) * (1 + crouch * 0.3), skirt: 0.8 - air * 0.5 + bump(u, 0.88, 0.1) * 1.8};
  }, travel: (u) => smooth(0.2, 0.8, u)},
  // a wave that starts at the foot on each second beat and cracks at the crown
  whip: {long: 8, at: (s, u, k, side) => {
    let x = 0, z = 0;
    for (let n = Math.floor(k / 2); n >= Math.max(0, Math.floor(k / 2) - 1); n -= 1) {
      const run = (k - n * 2) / 2.2, way = n % 2 ? -1 : 1, on = bump(s, run * 1.05, 0.13) * smooth(0, 0.12, run);
      x += side * way * 25 * on * (0.6 + s * 0.6); z += way * 10 * bump(s, run * 1.05 - 0.12, 0.12) * smooth(0, 0.1, run);
    }
    return {x, z, y: 0, r: wideAt(s, {waist: 4.6, chest: 8}), skirt: 0.9};
  }},
  // up on the off beat, down on the beat: a ring runs through the fields each time
  stamp: {long: 8, stamps: true, at: (s, u, k, side) => {
    const now = k % 2, up = now < 1.9 ? Math.sin(clamp((now - 0.75) / 1.15) * Math.PI * 0.62) : 1 - (now - 1.9) / 0.1 * 1, hit = Math.exp(-now * 3.2);
    const lean = Math.floor(k / 2) % 2 ? 1 : -1;
    return {x: side * lean * (10 * Math.sin(s * Math.PI * 1.5) * (1 - hit * 0.5) - 8 * hit * bump(s, 0.35, 0.18)), z: 4 * Math.sin(s * 5 + k), y: Math.max(0, up) * 13 * (1 - s) ** 1.5 - hit * 5 * bump(s, 0.45, 0.25), r: wideAt(s, {foot: 3 + hit * 3}) * (1 + 0.28 * hit * bump(s, 0.3, 0.3)), skirt: 0.7 + 1.8 * hit};
  }},
  // she runs in a wide bow, her body laid into the curve, her skirt swept out behind
  sweep: {long: 8, go: 1, at: (s, u, k, side) => {
    const on = Math.sin(clamp(u) * Math.PI) ** 0.7;
    return {x: -30 * on * smooth(0, 0.9, 1 - s) + 14 * on * Math.sin(s * Math.PI), z: side * 16 * on * Math.sin(s * Math.PI * 1.2), y: 0, r: wideAt(s, {foot: 3 + on * 2.5, chest: 9 + on * 2}), skirt: 0.9 + on * 1.5};
  }, travel: (u) => smooth(0, 1, u), arc: 0.55},
  // thin as a string, so fast that she hums
  spin: {long: 8, at: (s, u, k, side) => {
    const on = smooth(0, 0.3, u) * (1 - smooth(0.85, 1, u)), turn = k * TAU / 1;
    return {x: on * 2.2 * Math.cos(turn - s * 9), z: on * 2.2 * Math.sin(turn - s * 9), y: 0, r: wideAt(s, {foot: 2.2, waist: mix(5.2, 2.6, on), chest: mix(9, 4.2, on), crown: mix(30, 38, on)}), skirt: 0.8 + on * 1.5, spin: 1 + on * 2.2};
  }},
  // a spring: she winds herself up, holds, and lets go
  coil: {long: 8, at: (s, u, k, side) => {
    const wound = smooth(0, 0.45, u) * (1 - settle((u - 0.6) / 0.12) * (u > 0.6 ? 1 : 0)), ring = u > 0.6 ? Math.exp(-(u - 0.6) * 9) * Math.cos((u - 0.6) * 60) : 0, a = side * (s * TAU * 2.2 + k * TAU / 8);
    const wide = 19 * wound * Math.sin(clamp(s / 0.9) * Math.PI) ** 0.8;
    return {x: wide * Math.cos(a) + ring * 16 * Math.sin(s * Math.PI * 2), z: wide * Math.sin(a), y: -wound * 8 * bump(s, 0.5, 0.3), r: wideAt(s, {waist: 4.8, chest: 7.5}) * (1 + 0.15 * wound), skirt: 0.8 + Math.max(0, ring) * 2};
  }},
  // from one side to the other, one bar each, like seaweed
  sway: {long: 8, at: (s, u, k, side) => {
    const a = Math.sin((k / 4) * Math.PI), late = Math.sin((k / 4 - s * 0.35) * Math.PI);
    return {x: side * (24 * late * Math.sin(s * Math.PI * 0.95) + 6 * a * Math.sin(s * TAU)), z: 7 * Math.cos((k / 4 - s * 0.4) * Math.PI) * Math.sin(s * Math.PI), y: 0, r: wideAt(s), skirt: 1 + 0.4 * Math.abs(a)};
  }},
  // she bows deep to one side with her foot drawn far out to the other
  lunge: {long: 4, at: (s, u, k, side) => {
    const on = settle(u / 0.35) * (1 - smooth(0.72, 1, u));
    return {x: side * on * (38 * (1 - s) ** 2 - 30 * bump(s, 0.55, 0.22)), z: on * 6 * Math.sin(s * 6), y: -on * 16 * bump(s, 0.5, 0.26), r: wideAt(s, {foot: 3 + on, chest: 8}), skirt: 0.8 + on * 1.4};
  }},
  // everything stops: a thin straight column
  hold: {long: 4, at: (s) => ({x: 1.2 * Math.sin(s * 5), z: 0, y: 0, r: wideAt(s, {foot: 2, waist: 3.6, chest: 6.5}), skirt: 0.35, spin: 0.25})},
};

const point = new THREE.Vector3(), before = new THREE.Vector3(), after = new THREE.Vector3(), along = new THREE.Vector3(), side = new THREE.Vector3();
/** One storm's line as numbers a shader reads: `line` holds place and width, `side` a direction across it that never twists. */
export const buildLine = () => ({line: Array.from({length: SAMPLES}, () => new THREE.Vector4()), side: Array.from({length: SAMPLES}, () => new THREE.Vector3())});

export function finishLine(one) {
  side.set(1, 0, 0);
  for (let n = 0; n < SAMPLES; n += 1) {
    before.copy(one.line[Math.max(0, n - 1)]); after.copy(one.line[Math.min(SAMPLES - 1, n + 1)]);
    along.subVectors(after, before).normalize();
    side.addScaledVector(along, -side.dot(along)).normalize();
    one.side[n].copy(side);
  }
  return one;
}

/** Turns a list of steps into the dance: each step {from, to, name, side, start, end, count}, its places on the ground given by the scene. */
export function buildDance(stepList, beatAt) {
  const at = (t) => { const n = stepList.findLastIndex((step) => step.from <= t); return stepList[Math.max(0, n)]; };
  const footOf = (step, t, out) => {
    const u = clamp((t - step.from) / (step.to - step.from)), figure = FIGURES[step.name], go = figure.travel ? figure.travel(u) : smooth(0.1, 0.9, u);
    out.lerpVectors(step.start, step.end, go);
    if (figure.arc) { const long = step.start.distanceTo(step.end), dx = (step.end.z - step.start.z) / (long || 1), dz = -(step.end.x - step.start.x) / (long || 1), off = Math.sin(go * Math.PI) * long * figure.arc * step.side; out.x += dx * off; out.z += dz * off; }
    return out;
  };
  const read = (step, s, t) => FIGURES[step.name].at(s, clamp((t - step.from) / (step.to - step.from)), beatAt(t) - beatAt(step.from), step.side);
  const foot = new THREE.Vector3(), low = new THREE.Vector3();

  return {stepList, at, foot: (t, out = new THREE.Vector3()) => footOf(at(t), t, out),
    /** Writes the storm at `t` into `one`; `grown` 0 to 1 lets her come down out of the clouds. */
    write(t, one, {grown = 1, scale = 1} = {}) {
      const look = {skirt: 0, spin: 0};
      for (let n = 0; n < SAMPLES; n += 1) {
        const s = n / (SAMPLES - 1), late = t - s * 0.42, step = at(late), place = stepList.indexOf(step), join = place > 0 ? smooth(0, 0.55, late - step.from) : 1;
        let now = read(step, s, late);
        if (join < 1) { const was = read(stepList[place - 1], s, late); now = Object.fromEntries(["x", "y", "z", "r"].map((key) => [key, mix(was[key], now[key], join)])); }
        footOf(step, late, foot);
        // the crown is bound to the cloud, so it only follows the foot slowly
        if (s > 0.5) { footOf(at(late - 0.8), late - 0.8, low); foot.lerp(low, smooth(0.5, 1, s)); }
        const hangs = smooth(0, 1, s);
        point.set(foot.x + now.x * scale, foot.y + (s * HIGH + now.y * (1 - smooth(0.85, 1, s))) * scale, foot.z + now.z * scale);
        if (grown < 1) { const tip = 1 - grown; point.y = mix(foot.y + tip * HIGH, foot.y + HIGH, s); point.x += Math.sin(s * 7 + t) * 5 * tip * (1 - hangs); }
        one.line[n].set(point.x, point.y, point.z, now.r * scale * (grown < 1 ? mix(smooth(0, 0.5, s), 1, grown) : 1));
      }
      const step = at(t), place = stepList.indexOf(step), join = place > 0 ? smooth(0, 0.55, t - step.from) : 1, now = read(step, 0, t), was = join < 1 ? read(stepList[place - 1], 0, t) : now;
      look.skirt = mix(was.skirt, now.skirt, join) * grown;
      look.spin = mix(was.spin ?? 1, now.spin ?? 1, join);
      return Object.assign(finishLine(one), look);
    },
  };
}
