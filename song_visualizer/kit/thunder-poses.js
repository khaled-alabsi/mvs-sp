// The key poses of the two hands and the moves made of them. A hand is written as it stands on the LEFT of the picture (it is a right hand):
// `p` its wrist, `f` where the fingers point, `n` where the palm looks, `c` the curl of the four fingers, `s` their spread, `t` the thumb
// (across the palm, curl). The hand on the right of the picture takes the same, mirrored.
import * as THREE from "three";
import {clamp, mix} from "./song.js";

export const HAND_SIZE = 17;         // world units for one length of the model: a hand is some 33 units from wrist to fingertip

const hand = (p, f, n, c, s, t, more = {}) => ({p, f, n, c: typeof c === "number" ? [c, c, c, c] : c, s, t, h: [0, 0, 0, 0], ...more});

// 1. The storm held between them, fingers round it
const cradle = hand([-33, 33, 2], [0.12, 1, 0.02], [0.82, 0.02, 0.57], [0.2, 0.25, 0.3, 0.34], 0.85, [0.15, 0.12]);
// 2. Drawn wide before a blow
const wide = hand([-54, 41, 6], [-0.42, 0.9, 0.05], [0.7, 0.2, 0.68], [0.04, 0.06, 0.1, 0.14], 1.15, [-0.35, 0]);
// 3. Squeezing it
const squeeze = hand([-28, 36, 4], [0.3, 0.95, 0.05], [0.92, -0.05, 0.38], [0.34, 0.4, 0.45, 0.5], 0.7, [0.35, 0.25]);
// 4. A fist high up, and the same fist on the ground
const fistHigh = hand([-37, 55, 5], [0.2, 0.96, -0.2], [0.55, -0.1, 0.83], 0.97, 0.55, [0.34, 0.42]);
const fistDown = hand([-31, 13, 22], [0.3, 0.5, 0.81], [0.45, -0.8, 0.4], 0.97, 0.55, [0.34, 0.42]);
// 5. Snap: the thumb presses the middle finger, then the finger slaps into the palm
const snapReady = hand([-34, 40, 8], [0.22, 0.97, 0.05], [0.25, 0.05, 0.97], [0.24, 0.6, 0.85, 0.92], 0.7, [0.62, 0.34]);
const snapDone = hand([-34, 41, 8], [0.3, 0.95, 0.05], [0.35, 0.05, 0.94], [0.18, 0.94, 0.88, 0.94], 0.7, [0.05, 0.08]);
// 6. Over the strings: the fingers stand above them, then comb down through them
const strumHigh = hand([-35, 50, 9], [0.76, 0.65, -0.1], [0.45, -0.5, 0.74], [0.1, 0.18, 0.26, 0.34], 0.95, [0.1, 0.15]);
const strumLow = hand([-35, 29, 11], [0.95, 0.2, -0.05], [0.1, -0.35, 0.93], [0.34, 0.44, 0.54, 0.62], 0.75, [0.28, 0.3]);
// 7. Plucking with thumb and forefinger
const pluckReady = hand([-37, 38, 9], [0.62, 0.78, 0], [0.38, -0.18, 0.9], [0.46, 0.2, 0.26, 0.34], 0.85, [0.48, 0.28]);
const pluckAway = hand([-45, 45, 11], [0.42, 0.9, 0.05], [0.3, 0.1, 0.95], [0.05, 0.14, 0.24, 0.32], 1.0, [-0.2, 0]);
// 8. Catching a bolt out of the air, above
const reach = hand([-30, 49, 3], [0.3, 0.95, 0.02], [0.75, 0.25, 0.6], [0.02, 0.04, 0.08, 0.12], 1.2, [-0.35, 0]);
const caught = hand([-25, 46, 6], [0.5, 0.87, 0.05], [0.7, -0.1, 0.7], [0.82, 0.86, 0.9, 0.92], 0.6, [0.32, 0.34]);
// 9. Opening like a flower
const bud = hand([-25, 34, 5], [0.34, 0.94, 0], [0.6, 0.1, 0.8], [0.72, 0.76, 0.8, 0.84], 0.5, [0.3, 0.3]);
const flower = hand([-33, 34, 6], [-0.22, 0.97, 0.1], [0.28, 0.3, 0.91], [0.02, 0.1, 0.2, 0.3], 1.25, [-0.4, 0]);
// 10. Both raised, the crown of light between the fingers
const crown = hand([-30, 49, 2], [0.2, 0.98, 0], [0.9, -0.2, 0.4], [0.16, 0.2, 0.27, 0.34], 1.05, [-0.1, 0.1]);
// 11. A slow turn of the wrist: the back comes round
const turned = hand([-32, 37, 4], [0.16, 0.99, 0.02], [0.55, 0.05, -0.83], [0.18, 0.28, 0.38, 0.46], 0.9, [0.2, 0.2]);
// 12. Hammering the strings with the flat of curled fingers
const hammerUp = hand([-39, 50, 8], [0.7, 0.7, -0.14], [0.4, -0.65, 0.65], [0.45, 0.5, 0.55, 0.6], 0.7, [0.18, 0.22], {h: [0.12, 0.12, 0.12, 0.12]});
const hammerDown = hand([-35, 33, 10], [0.94, 0.3, -0.06], [0.2, -0.82, 0.54], [0.5, 0.55, 0.6, 0.65], 0.7, [0.18, 0.22]);
// 13. Gripping the sky like the wings of a door, and pulled open
const gripShut = hand([-22, 39, -4], [0.26, 0.95, -0.14], [0.35, 0.05, -0.93], [0.42, 0.46, 0.5, 0.54], 0.9, [0.1, 0.35], {h: [0.2, 0.2, 0.2, 0.2]});
const gripOpen = hand([-49, 41, 8], [-0.12, 0.99, -0.04], [-0.3, 0.02, -0.95], [0.48, 0.52, 0.56, 0.6], 0.9, [0.12, 0.38], {h: [0.2, 0.2, 0.2, 0.2]});
// 14. The bowl: the two open hands side by side, their little fingers near each other, rain gathering in them
const bowl = hand([-20.5, 31, 0], [0.26, 0.2, 0.94], [0.22, 0.95, -0.22], [0.2, 0.24, 0.3, 0.36], 0.62, [0.12, 0.18], {h: [0.12, 0.12, 0.14, 0.16]});
// 15. The clap: flat palms slap together level, one hand from below with its palm up, the other from above with its palm down,
// their spread fingers pointing across each other. Upright palms laid together read as prayer, so they never stand upright.
const clapLeft = hand([-12, 36, -5], [0.8, 0.12, 0.59], [-0.14, 0.99, -0.02], 0.02, 1.3, [-0.45, 0]);
const clapRight = hand([-12, 46, 9], [0.86, 0.14, -0.49], [-0.16, -0.99, -0.01], 0.06, 1.3, [-0.45, 0]);
// just before and just after it: apart from below and above, so no finger passes through the other hand
const apartLeft = hand([-20, 29, 0], [0.9, 0.3, 0.32], [-0.3, 0.95, 0.05], [0.04, 0.06, 0.08, 0.1], 0.7, [-0.15, 0.05]);
const apartRight = hand([-20, 57, 7], [0.92, 0.0, 0.4], [-0.05, -1, 0.05], [0.07, 0.09, 0.12, 0.15], 0.7, [-0.15, 0.05]);
// 16. A roll of the fingers, the little one first
const rollA = hand([-36, 38, 7], [0.5, 0.86, 0], [0.55, -0.1, 0.83], [0.05, 0.3, 0.55, 0.78], 1.0, [0, 0.15]);
const rollB = hand([-36, 38, 7], [0.5, 0.86, 0], [0.55, -0.1, 0.83], [0.78, 0.55, 0.3, 0.05], 1.0, [0.3, 0.3]);
// 17. The tower pulled long, and a thumb that rubs the bronze bright
const pinch = hand([-29, 38, 7], [0.82, 0.55, 0.05], [0.4, -0.2, 0.89], [0.5, 0.56, 0.72, 0.78], 0.7, [0.46, 0.28]);
const pull = hand([-48, 40, 8], [0.7, 0.7, 0.05], [0.4, -0.1, 0.91], [0.5, 0.56, 0.72, 0.78], 0.7, [0.46, 0.28]);
// 18. Drumming on the mountains that hang in the air
const drumDown = hand([-31, 32, 14], [0.3, 0.4, 0.87], [0.45, -0.86, 0.25], 0.97, 0.55, [0.34, 0.42]);
const drumHigh = hand([-41, 60, 4], [0.14, 0.97, -0.18], [0.55, -0.1, 0.83], 0.97, 0.55, [0.34, 0.42]);
// 19. The great clap: from far apart, fingers spread, sideways into the middle of the picture, and the flat palms stay together
const swingLeft = hand([-52, 32, 0], [0.62, 0.62, 0.47], [0.45, 0.72, -0.52], 0.0, 1.3, [-0.45, 0]);
const swingRight = hand([-52, 56, 7], [0.86, 0.22, 0.45], [0.2, -0.97, 0.1], 0.02, 1.3, [-0.45, 0]);
// Asleep in the ground, before they rise
const sleeping = hand([-33, 24, 0], [0.3, 0.95, 0.05], [0.9, 0, 0.44], [0.62, 0.68, 0.72, 0.76], 0.55, [0.45, 0.35]);

export const POSES = {cradle, wide, squeeze, fistHigh, fistDown, snapReady, snapDone, strumHigh, strumLow, pluckReady, pluckAway, reach, caught, bud, flower, crown, turned, hammerUp, hammerDown,
                      gripShut, gripOpen, bowl, clapLeft, clapRight, apartLeft, apartRight, drumDown, drumHigh, swingLeft, swingRight, rollA, rollB, pinch, pull, sleeping};

// The moves: a list of steps of [beats it takes, pose of the left hand of the picture, pose of the right one, how it goes there]
const one = (name) => POSES[name];
const step = (beats, left, right, ease = "soft") => ({beats, left: one(left), right: one(right), ease});
export const MOVES = {
  squeeze: [step(2, "cradle", "cradle"), step(1, "wide", "wide"), step(1, "squeeze", "squeeze", "hit"), step(2, "cradle", "cradle"), step(1, "squeeze", "squeeze", "hit"), step(1, "cradle", "cradle")],
  strum: [step(1, "pinch", "strumHigh"), step(1, "pluckReady", "strumLow", "hit"), step(1, "pluckReady", "strumHigh"), step(1, "pluckAway", "strumLow", "hit"), step(1, "pinch", "strumHigh"), step(1, "pluckReady", "strumLow", "hit"),
          step(1, "rollA", "strumHigh"), step(1, "rollB", "strumLow", "hit")],
  pluck: [step(1, "pluckReady", "cradle"), step(1, "pluckAway", "pluckReady", "hit"), step(1, "pluckReady", "pluckAway", "hit"), step(1, "pluckAway", "pluckReady", "hit"), step(2, "cradle", "pluckAway", "hit"), step(2, "cradle", "cradle")],
  hammer: [step(1, "hammerUp", "strumHigh"), step(1, "hammerDown", "hammerUp", "hit"), step(1, "hammerUp", "hammerDown", "hit"), step(1, "hammerDown", "hammerUp", "hit"), step(1, "hammerUp", "hammerDown", "hit"),
           step(1, "hammerUp", "hammerUp"), step(1, "hammerDown", "hammerDown", "hit"), step(1, "cradle", "cradle")],
  stomp: [step(2, "fistHigh", "cradle"), step(1, "fistDown", "cradle", "hit"), step(1, "fistDown", "fistHigh"), step(1, "cradle", "fistDown", "hit"), step(1, "fistHigh", "fistDown"), step(1, "fistDown", "fistHigh", "hit"), step(2, "cradle", "cradle")],
  snap: [step(2, "snapReady", "cradle"), step(0.5, "snapDone", "cradle", "hit"), step(1.5, "snapDone", "snapReady"), step(0.5, "snapDone", "snapDone", "hit"), step(1.5, "snapReady", "snapReady"), step(0.5, "snapDone", "snapDone", "hit"), step(1.5, "cradle", "cradle")],
  roll: [step(1, "rollA", "rollA"), step(1, "rollB", "rollB"), step(1, "rollA", "rollA"), step(1, "rollB", "rollB"), step(1, "rollA", "rollB"), step(1, "rollB", "rollA"), step(2, "cradle", "cradle")],
  catch: [step(2, "cradle", "reach"), step(1, "cradle", "caught", "hit"), step(2, "reach", "caught"), step(1, "caught", "caught", "hit"), step(2, "cradle", "cradle")],
  flower: [step(2, "bud", "bud"), step(2, "bud", "bud"), step(3, "flower", "flower"), step(1, "flower", "flower")],
  raise: [step(2, "cradle", "cradle"), step(3, "crown", "crown"), step(1, "flower", "flower", "hit"), step(2, "crown", "crown", "hit")],
  turn: [step(3, "turned", "cradle"), step(2, "turned", "cradle"), step(3, "cradle", "turned"), step(2, "cradle", "turned")],
  pull: [step(1, "pinch", "pinch"), step(3, "pull", "pull"), step(1, "pinch", "pinch", "hit"), step(2, "pull", "pull"), step(1, "squeeze", "squeeze", "hit")],
  cradle: [step(4, "cradle", "cradle"), step(4, "flower", "flower")],
};

const vector = (list, flip) => new THREE.Vector3(list[0] * flip, list[1], list[2]);
const EASES = {soft: (x) => x * x * (3 - 2 * x), hit: (x) => (x < 0.45 ? -0.07 * Math.sin((x / 0.45) * Math.PI) : ((x - 0.45) / 0.55) ** 2.2), slow: (x) => x * x * x * (x * (x * 6 - 15) + 10)};

// Between two poses of one hand. Each finger starts a little later than its neighbour, so no two joints move as one
export function between(from, to, share, ease = "soft") {
  const go = EASES[ease];
  const late = (delay) => go(clamp((share - delay) / (1 - delay)));
  const whole = go(clamp(share));
  const list = (name) => from[name].map((value, number) => mix(value, to[name][number], ease === "hit" ? whole : late(number * 0.05)));

  return {p: list("p").map((_, number) => mix(from.p[number], to.p[number], whole)), f: from.f.map((value, number) => mix(value, to.f[number], whole)),
          n: from.n.map((value, number) => mix(value, to.n[number], whole)), c: list("c"), s: mix(from.s, to.s, whole), t: from.t.map((value, number) => mix(value, to.t[number], late(0.08))), h: list("h")};
}

// What a hand of the scene takes: `side` -1 the left of the picture, 1 the right; `gap` draws both closer together for a tall picture
export function placeHand(state, side, gap = 1, lift = 0) {
  const flip = -side;
  // hands that are far apart come closer for a tall picture; hands that touch stay as they are
  const far = clamp((Math.abs(state.p[0]) - 12) / 20);
  const wrist = new THREE.Vector3(state.p[0] * flip * (1 - (1 - gap) * far), state.p[1] + lift, state.p[2]);

  // the arms come up wide apart and lean in to each other, however near the hands come
  return {wrist, fingers: vector(state.f, flip), palm: vector(state.n, flip), elbow: new THREE.Vector3(side * Math.max(Math.abs(wrist.x) * 1.55 + 9, 54 * gap), wrist.y - 58, wrist.z - 9),
          curl: state.c, spread: state.s, thumb: state.t, hook: state.h};
}
