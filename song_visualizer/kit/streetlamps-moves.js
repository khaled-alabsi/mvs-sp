// How the two lamps of `streetlamps` move. A move says where each one goes and how it leans; the feet follow by themselves: each foot is put down on
// a beat at the place the body will be over, and stays there until it is lifted, so no foot ever slides.
import * as THREE from "three";
import {LOOKS} from "./streetlamps-lamp.js";
import {clamp, mix, smooth} from "./song.js";

const {sin, cos, abs, PI, max, min, floor} = Math, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const wave = (b, long = 2) => sin((b / long) * TAU);
const hop = (b, long, up) => { const s = ((b % long) + long) % long / long; return up * 4 * s * (1 - s); };
const inOut = (u, edge = 0.14) => smooth(0, edge, u) * (1 - smooth(1 - edge, 1, u));
const STILL = {x: 0, z: 0, y: 0, turn: 0, fwd: 0, side: 0, bow: 0, tilt: 0, nod: 0, spin: 0, glow: 0, pace: 1, drop: 0};

// Each move: `u` its share, `b` the beats since it began, `long` its beats. Gives the tall and the small one's way off their places, and their leaning.
// All ways off are nothing at both ends (`inOut`), so moves join without a jump. `side` of the small one is towards the tall one when it is below 0.
export const MOVES = {
  stroll: {long: 8, at: (u, b) => ({tall: {side: 0.1 * wave(b), nod: 0.06 * wave(b, 1), fwd: 0.12}, small: {side: 0.12 * wave(b, 1), nod: 0.1 * wave(b, 1), fwd: 0.1}})},
  talk: {long: 8, at: (u, b) => ({tall: {side: 0.75 * inOut(u, 0.3), fwd: 0.1, tilt: 0.35 * inOut(u, 0.3), nod: 0.12 * wave(b, 2)}, small: {side: -0.3 * inOut(u, 0.3), fwd: -0.1, tilt: -0.42 * inOut(u, 0.3), nod: 0.1 * wave(b, 1), glow: 0.35 * inOut(u)}})},
  skip: {long: 8, at: (u, b) => ({tall: {y: hop(b, 1, 0.3) * inOut(u, 0.1), fwd: 0.25, side: 0.3 * wave(b), nod: 0.2 * wave(b, 1)}, small: {y: hop(b, 0.5, 0.26) * inOut(u, 0.1), fwd: 0.18, side: 0.24 * wave(b), nod: 0.25 * wave(b, 1), glow: 0.3}})},
  waltz: {long: 12, at: (u, b) => { const a = u * TAU * 2, r = 1.35 * inOut(u, 0.18); return {tall: {x: -cos(a) * r * 0.75, z: -sin(a) * r * 0.75 + 0.6 * inOut(u, 0.18), turn: -a, side: -0.35 * inOut(u), fwd: 0.2, tilt: 0.12 * wave(b, 3)}, small: {x: cos(a) * r, z: sin(a) * r - 0.6 * inOut(u, 0.18), turn: -a + PI * smooth(0, 0.18, u) * (1 - smooth(0.82, 1, u)), side: -0.3 * inOut(u), fwd: 0.18, tilt: -0.12 * wave(b, 3), glow: 0.5}}; }},
  round: {long: 12, at: (u, b) => { const a = smooth(0.04, 0.96, u) * TAU; return {tall: {turn: 0, side: 0.35 * sin(a), fwd: 0.35 * cos(a) - 0.2, spin: -a * 0, tilt: 0.3 * sin(a), nod: 0.15 * wave(b, 1)}, small: {x: sin(a) * 2.4, z: (cos(a) - 1) * 1.75, y: hop(b, 0.5, 0.14), turn: a, side: -0.3 * inOut(u), fwd: 0.35, glow: 0.4, pace: 1}}; }},
  bow: {long: 8, at: (u) => { const k = inOut(u, 0.32); return {tall: {fwd: 1.9 * k, bow: 0.35 * k, turn: -0.9 * k, nod: 0.75 * k, drop: 0.25 * k}, small: {turn: 0.9 * k, fwd: -0.35 * k, nod: -0.4 * k, glow: 0.8 * k, y: 0}}; }},
  shoulder: {long: 8, at: (u, b) => { const k = inOut(u, 0.25); return {tall: {z: -0.12 * k, side: 0.55 * k, tilt: 0.24 * k, fwd: 0.1}, small: {z: -0.75 * k, side: -0.5 * k, tilt: -0.34 * k, fwd: 0.08, nod: 0.06 * wave(b, 2), glow: 0.6 * k}}; }},
  leap: {long: 8, at: (u, b) => { const jump = (at) => { const s = clamp((b - at) / 1.3); return 4 * s * (1 - s); }, low = (at) => max(0, 1 - abs(b - at) * 2.2); return {tall: {y: 1.05 * (jump(2) + jump(6)), drop: 0.45 * (low(1.8) + low(3.4) + low(5.8) + low(7.4)), fwd: 0.5 * (jump(2) + jump(6)), nod: -0.3 * (jump(2) + jump(6)), glow: 0.5 * (jump(2) + jump(6))}, small: {y: 1.15 * (jump(3) + jump(6)), drop: 0.26 * (low(2.8) + low(4.4) + low(5.8) + low(7.4)), fwd: 0.35 * (jump(3) + jump(6)), nod: -0.4 * (jump(3) + jump(6)), glow: 0.7 * (jump(3) + jump(6))}}; }},
  swing: {long: 8, at: (u, b) => ({tall: {side: 0.95 * wave(b) * inOut(u), tilt: 0.5 * wave(b) * inOut(u), drop: 0.14 * abs(wave(b, 2)), spin: 0.5 * wave(b, 4)}, small: {side: 0.6 * wave(b) * inOut(u), tilt: 0.6 * wave(b) * inOut(u), drop: 0.1 * abs(wave(b, 2)), glow: 0.2 + 0.2 * wave(b, 1)}})},
  stamp: {long: 8, at: (u, b) => { const down = abs(sin(b * PI)) ** 0.6; return {tall: {fwd: 0.5 * wave(b, 1) * inOut(u, 0.1), bow: 0.18, drop: 0.3 * (1 - down), nod: 0.5 * wave(b, 1) * inOut(u, 0.1), glow: 0.4 * (1 - down)}, small: {fwd: 0.35 * wave(b, 1) * inOut(u, 0.1), drop: 0.2 * (1 - down), nod: 0.6 * wave(b, 1) * inOut(u, 0.1), glow: 0.5 * (1 - down)}}; }},
  twirl: {long: 8, at: (u, b) => ({tall: {turn: TAU * smooth(0.1, 0.46, u), side: 0.3 * wave(b, 1) * inOut(u), y: 0}, small: {turn: -TAU * 2 * smooth(0.5, 0.95, u), y: hop(b, 1, 0.2) * smooth(0.5, 0.6, u) * (1 - smooth(0.9, 1, u)), glow: 0.6 * smooth(0.5, 0.7, u) * (1 - smooth(0.9, 1, u))}})},
  tiptoe: {long: 8, at: (u, b) => ({tall: {side: 0.5 * wave(b, 3) * inOut(u), bow: -0.1, drop: -0.02, tilt: -0.3 * wave(b, 3), fwd: 0.05}, small: {side: 0.4 * wave(b + 0.7, 2) * inOut(u), tilt: -0.4 * wave(b + 0.7, 2), fwd: 0.05, glow: 0.2}})},
  chase: {long: 8, at: (u, b) => { const k = inOut(u, 0.3); return {tall: {x: -1.5 * k, fwd: 0.75 * k + 0.1, nod: 0.15 * wave(b, 1)}, small: {x: 2.0 * k, z: 0.8 * wave(b, 4) * k, fwd: 0.55 * k + 0.1, y: hop(b, 0.5, 0.12) * k, spin: PI * k * 0.6, glow: 0.4 * k}}; }},
  wait: {long: 8, at: (u, b) => ({tall: {nod: 0.05 * wave(b, 4), side: 0.06 * wave(b, 8)}, small: {nod: 0.06 * wave(b, 4), side: 0.05 * wave(b, 4)}})},
};
export const CALM = ["stroll", "talk", "shoulder", "tiptoe", "bow"], GAY = ["skip", "swing", "stroll", "leap", "twirl", "round", "waltz", "stamp", "chase"];

/**
 * The walk of both through one part of the song. `beatAt` and `timeAt` turn seconds into beats and back; `way(d)` gives {x, z, y, turn} of the road after `d` metres;
 * `list` holds {from, to, name} in beats; `speed` is metres a beat; `apart` how far each stands from the middle of the road.
 */
export function buildWalk({beatAt, timeAt, first, list, way, speed, apart = 0.95, ahead = 0, begin = 0}) {
  const middleAt = (b) => begin + (b - first) * speed;
  const moveAt = (b) => list.findLast((one) => one.from <= b) ?? list[0];
  const bodyAt = (who, b) => {
    const move = moveAt(b), u = clamp((b - move.from) / (move.to - move.from)), one = {...STILL, ...(MOVES[move.name].at(u, b - move.from, move.to - move.from)[who] ?? {})}, road = way(middleAt(b)), turn = road.turn;
    // the small one runs a little ahead, so that from the side neither hides the other
    const x = one.x + (who === "tall" ? -ahead : ahead), z = one.z + (who === "tall" ? -apart : apart), at = V(road.x + cos(turn) * x + sin(turn) * z, 0, road.z - sin(turn) * x + cos(turn) * z);
    return {...one, at, ground: road.y, turn: turn + one.turn};
  };
  // the tall one takes a step a beat, the small one two; a foot stands from its beat until shortly before the same foot's next one
  const footAt = (who, foot, b) => {
    const look = LOOKS[who], step = who === "tall" ? 1 : 0.5, both = step * 2, last = floor((b - foot * step) / both) * both + foot * step, landing = (at) => {
      const body = bodyAt(who, at + step * 0.5), sideways = (foot ? 1 : -1) * look.wide * 0.5;
      return {at: V(body.at.x + sin(body.turn) * sideways, body.ground, body.at.z + cos(body.turn) * sideways), turn: body.turn};
    };
    const here = landing(last), next = landing(last + both), lift = clamp((b - last - step * 0.96) / (both - step * 0.96)), s = lift * lift * (3 - 2 * lift), far = here.at.distanceTo(next.at), turnBy = Math.atan2(sin(next.turn - here.turn), cos(next.turn - here.turn));
    const at = here.at.clone().lerp(next.at, s);
    // a lamp that stands leaves its feet down
    at.y += sin(lift * PI) * (0.1 + 0.16 * min(1, far)) * look.hip * smooth(0.02, 0.14, far + abs(turnBy) * 0.2);
    return {at, turn: here.turn + turnBy * s, pitch: far > 0.12 ? sin(lift * PI) * (lift < 0.45 ? -0.55 : 0.32) : 0, lift};
  };
  return {
    at(t) {
      const b = beatAt(t), out = {b};
      for (const who of ["tall", "small"]) {
        const body = bodyAt(who, b), feet = [footAt(who, 0, b), footAt(who, 1, b)], look = LOOKS[who], phase = who === "tall" ? b : b * 2;
        for (const foot of feet) foot.at.y += body.y;
        // the body sinks as a foot comes down and rises over it
        const sink = 0.02 * look.hip * (1 + cos(phase * TAU)) + body.drop, spread = max(...feet.map((foot) => Math.hypot(foot.at.x - body.at.x, foot.at.z - body.at.z)));
        const reach = look.hip - Math.sqrt(max(0.1, look.hip ** 2 - min(spread, look.hip * 0.8) ** 2));
        out[who] = {root: body.at.clone().setY(body.ground + body.y), turn: body.turn, feet, drop: max(sink, reach + 0.01), fwd: body.fwd, side: body.side + 0.05 * sin(phase * PI), bow: body.bow, tilt: body.tilt, nod: body.nod + 0.04 * cos(phase * TAU), spin: body.spin, glow: body.glow};
      }
      return out;
    },
    middleAt, moveAt, mix,
  };
}
