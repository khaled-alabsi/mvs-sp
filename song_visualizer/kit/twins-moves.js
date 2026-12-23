// The fight of the two giants of "War Inside" (kit/twins-giant.js) as choreography. Each move is a row of key poses of the whole body for the one who
// attacks and the one who answers. The moves are strung into chains: every contact falls on a beat, every move starts where the last one ended,
// between the chains the two circle each other with real steps. A foot that carries weight keeps its spot of the ground until it is lifted.
// Everything is a function of the time: the keys are laid out once, and any moment is read from them alone.
//
// Words used here: `side` is -1 for the one of light (left) and +1 for the one of embers (right); his sword hand is on the side of the camera.
// `out` points from a giant's middle to his sword side, `fwd` to his opponent.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {HIP_HIGH} from "./twins-giant.js";

const HOLD = 0.09;                       // s: both stand still at a contact
const LEG = 9.75;                        // reach from hip joint to ankle
const ANKLE = 0.75;
const BLADE_MET = 6.2;                   // from a fist to where its blade is met
// how much earlier than the blade each part of the body arrives: the foot lands first, then the hips turn, the shoulders, the arm
const LEAD = {feet: 0.16, pelvis: 0.1, chest: 0.06, wing: 0.05, hand: 0.025, blade: 0};

// ---- The key poses ----

// Guard, the pose every other one is written against. d: distance from the middle of the fight, w: towards the camera, face: turned to the camera,
// h: height off the ground, drop: hips lowered, hip and tw: hips and chest turned, the sword shoulder forward for a plus. f0 the foot of the sword
// side and f1 the other, [fwd, out]. hand: the sword fist from its shoulder [fwd, up, out]; blade: where the sword points; two: both hands on it;
// free: the other fist from its shoulder [fwd, up, out]; wing: [spread, raise, sweep, curl]
const GUARD = {d: 7.4, w: 0, face: 0.38, h: 0, drop: 1.2, hip: -0.15, tw: -0.1, lean: 0.1, roll: 0, nod: 0, tumble: 0, f0: [-2.2, 2.1], f1: [2.3, -1.7], lift0: 0, lift1: 0,
               hand: [3.8, -3.4, 0.8], blade: [0.5, 0.85, 0.1], two: 0, free: [2.6, -4.4, 1.6], wing: [0.72, 0.05, 0.5, 1.4]};
const pose = (more) => ({...GUARD, ...more});

// Each move: what the attacker does before, at and after the contact, and what the other does. `wind`, `mid`, `hit`, `after`, `later` in that order.
// `meet` [ahead of the middle towards the defender, height, towards the camera]: both blades go through this spot at the contact
export const MOVES = {
  overhead: {name: "cut from above with both hands, into a high block that drives the other down",
    att: {wind: pose({d: 9.4, drop: 1.0, hip: -0.45, tw: -0.6, lean: -0.3, f0: [-2.8, 2.2], f1: [1.0, -1.7], hand: [-1.4, 4.6, 0.9], blade: [-0.9, 0.35, 0.1], two: 1, wing: [1, 0.45, 0.35, 0.8]}),
          mid: pose({d: 8.0, drop: 1.0, tw: 0, lean: 0.05, f1: [4.2, -1.7], hand: [2.2, 5.4, 0.2], blade: [-0.05, 1, 0], two: 1, wing: [1, 0.3, 0.3, 0.9]}),
          hit: pose({d: 6.6, drop: 2.2, hip: 0.3, tw: 0.4, lean: 0.34, nod: 0.1, f1: [4.2, -1.7], hand: [5.2, 0.2, -1.4], blade: [0.86, 0.45, -0.16], two: 1, wing: [0.9, -0.05, 0.6, 1]}),
          after: pose({d: 6.2, drop: 2.8, hip: 0.45, tw: 0.65, lean: 0.55, f1: [4.2, -1.7], hand: [4.6, -4.6, -1.8], blade: [0.66, -0.62, -0.42], two: 1})},
    def: {wind: pose({d: 7.4, drop: 1.6, lean: 0, hand: [3, -1, 1.6], blade: [0.3, 0.75, -0.6], nod: -0.25}),
          hit: pose({d: 7.2, drop: 4.0, lean: 0.02, nod: -0.2, f0: [-3, 2.6], f1: [3, -2.4], hand: [2.6, 3.4, 1.8], blade: [0.22, 0.2, -0.95], free: [3.4, 2.4, -0.6], wing: [0.95, -0.2, 0.3, 1]}),
          after: pose({d: 7.9, drop: 4.4, lean: -0.12, f0: [-3, 2.6], f1: [3, -2.4], hand: [2.4, 2.2, 1.8], blade: [0.2, 0.25, -0.95], free: [3, 1.4, -0.4]})},
    meet: [0.2, 17.6, 0.2], power: 1.0},
  waist: {name: "flat cut at the waist, turned aside by a low parry",
    att: {wind: pose({d: 9.0, drop: 2.0, hip: -0.7, tw: -0.9, f0: [-3, 2.4], hand: [-2.6, -3.2, 3.6], blade: [-0.85, 0.05, 0.5], free: [4, -2, 0]}),
          mid: pose({d: 7.8, drop: 2.3, hip: -0.1, tw: -0.1, f1: [4.3, -1.8], hand: [2.8, -3.8, 4.6], blade: [0.2, 0, 1], free: [2, -3, 3]}),
          hit: pose({d: 6.6, drop: 2.5, hip: 0.45, tw: 0.55, lean: 0.2, f1: [4.3, -1.8], hand: [5.4, -3.6, 0.6], blade: [0.82, -0.02, -0.56], free: [-1, -4, 3.4], wing: [0.95, 0.05, 0.6, 1]}),
          after: pose({d: 6.6, drop: 2.5, hip: 0.8, tw: 1.1, lean: 0.25, f1: [4.3, -1.8], hand: [1.6, -3.4, -3.6], blade: [-0.3, 0.05, -0.95], free: [-2.4, -3, 3]})},
    def: {wind: pose({d: 7.2, drop: 1.8}),
          hit: pose({d: 7.6, drop: 2.6, hip: 0.3, tw: 0.4, lean: 0.14, f0: [-3, 2.4], hand: [3.6, -3.2, -1.6], blade: [0.4, 0.7, 0.55], free: [1, -3, 3]}),
          after: pose({d: 8.0, drop: 2.0, tw: -0.5, f0: [-3.4, 2.4], hand: [2.4, -0.6, 3.6], blade: [0.3, 0.6, 0.74]})},
    meet: [0, 12.6, 1.0], power: 0.8},
  rising: {name: "cut from below, escaped by a jump back",
    att: {wind: pose({d: 8.8, drop: 3.8, hip: -0.5, tw: -0.8, lean: 0.38, f0: [-3, 2.4], f1: [2.6, -2], hand: [-1.6, -5.8, 2.6], blade: [-0.72, -0.55, 0.4], two: 1}),
          mid: pose({d: 7.6, drop: 3.6, tw: 0, lean: 0.3, f1: [4.4, -1.8], hand: [3.6, -5.6, 1.2], blade: [0.8, -0.55, 0], two: 1}),
          hit: pose({d: 6.6, drop: 1.8, hip: 0.35, tw: 0.5, lean: -0.05, f1: [4.4, -1.8], hand: [5.6, -1.2, -0.8], blade: [0.72, 0.6, -0.35], two: 1, wing: [1, 0.2, 0.5, 1]}),
          after: pose({d: 6.6, drop: 0.6, hip: 0.55, tw: 0.75, lean: -0.25, nod: -0.2, f1: [4.4, -1.8], hand: [2.4, 4.4, -2.2], blade: [-0.2, 0.95, -0.24], two: 1, wing: [1, 0.4, 0.4, 0.8]})},
    def: {wind: pose({d: 7.0, drop: 3.0, lean: 0.25}),
          hit: pose({d: 11.0, h: 3.6, drop: 1.0, lean: -0.34, nod: 0.2, f0: [0.4, 2], f1: [2.6, -1.6], lift0: 1.4, lift1: 2.6, hand: [1.6, -1.4, 3.4], blade: [0.5, 0.75, 0.45], free: [1, -1, 4], wing: [1, 0.7, 0.1, 0.6]}),
          after: pose({d: 12.0, drop: 4.2, lean: 0.34, f0: [-3, 2.4], f1: [2.8, -2], free: [2, -6, 3], wing: [0.9, 0.2, 0.5, 1]})},
    meet: [2.4, 14, 0.2], power: 0.6, land: true},
  thrust: {name: "thrust, turned aside by a parry",
    att: {wind: pose({d: 9.8, drop: 2.0, hip: -0.55, tw: -0.85, lean: 0.05, f0: [-3.4, 2.2], f1: [1.6, -1.7], hand: [-2.8, -2.0, 1.6], blade: [0.96, 0.06, 0.28], free: [6, -0.6, -1]}),
          hit: pose({d: 6.8, drop: 3.2, hip: 0.5, tw: 0.75, lean: 0.34, f0: [-3.4, 2.2], f1: [5.2, -1.6], hand: [6.0, -0.9, 1.8], blade: [0.8, 0.05, 0.6], free: [-3.4, -1, 2.6], wing: [1, 0.1, 0.85, 0.8]}),
          after: pose({d: 6.3, drop: 3.3, hip: 0.6, tw: 0.8, lean: 0.46, f0: [-3.4, 2.2], f1: [5.2, -1.6], hand: [4.8, -2.0, 3.8], blade: [0.55, -0.05, 0.84], free: [-3, -2, 2.4]})},
    def: {wind: pose({d: 7.0, hand: [3, -2.6, 2.4], blade: [0.4, 0.7, 0.6]}),
          hit: pose({d: 7.6, drop: 1.8, hip: 0.3, tw: 0.55, lean: -0.1, f0: [-3.2, 2.2], hand: [3.6, -2.4, -2.2], blade: [0.42, 0.55, 0.72], free: [1, -4, 3]}),
          after: pose({d: 8.0, drop: 1.6, tw: -0.45, lean: -0.05, f0: [-3.2, 2.2], hand: [2.8, -0.8, 3.4], blade: [0.3, 0.5, 0.82]})},
    meet: [0.6, 15.0, 3.2], power: 0.7},
  spin: {name: "full turn with the blade held out",
    att: {wind: pose({d: 9.4, face: -0.3, drop: 2.4, tw: -0.5, f0: [-2.6, 2.6], f1: [2.2, -2.2], hand: [0, -1.2, 4.8], blade: [-0.35, 0.05, 0.94], free: [2, -3, -1]}),
          mid: pose({d: 8.0, face: 3.5, drop: 1.6, tw: -0.3, f0: [1.6, 2.0], f1: [-1.6, -1.8], lift0: 0.8, hand: [0.8, -0.6, 5.6], blade: [0.1, 0, 1], free: [0, -2, 4.6], wing: [0.4, -0.1, 1.2, 1]}),
          hit: pose({d: 7.0, face: 2 * Math.PI + 0.38, drop: 2.2, hip: 0.3, tw: 0.4, lean: 0.14, f0: [-2, 2.6], f1: [4, -2], hand: [5.2, -0.8, 2], blade: [0.7, 0.08, -0.71], free: [-2, -2, 4], wing: [1, 0.15, 0.4, 0.8]}),
          after: pose({d: 7.0, face: 2 * Math.PI + 1.0, drop: 2.4, tw: 0.9, lean: 0.2, f0: [-2, 2.6], f1: [4, -2], hand: [2.2, -1.6, -2.8], blade: [-0.35, 0.05, -0.94]})},
    def: {wind: pose({d: 7.0, drop: 1.8}),
          hit: pose({d: 7.4, drop: 2.6, lean: -0.06, roll: 0.12, f0: [-3, 2.6], f1: [2.6, -2], hand: [4.2, -2.4, 0.4], blade: [0.12, 0.98, -0.16], free: [4, -1.4, -0.4]}),
          after: pose({d: 9.0, drop: 2.6, lean: -0.22, roll: 0.2, f0: [-4, 2.6], f1: [1.4, -2.2], hand: [3, -2, 2.4], blade: [0.2, 0.9, 0.3], free: [1, -1.6, 4]})},
    meet: [0.4, 15.6, 0.6], power: 1.0, spins: 1, heavy: true, push: 1.6},
  leap: {name: "leap with a cut from the air, the other falls to one hand and gets up",
    att: {wind: pose({d: 12.5, drop: 5.0, lean: 0.45, f0: [-1.8, 2.2], f1: [1.8, -1.8], hand: [-2.4, -2, 2.4], blade: [-0.95, -0.1, 0.2], two: 1, wing: [1, 0.85, 0.2, 0.6]}),
          mid: pose({d: 9.4, h: 9.5, drop: 0, lean: -0.34, f0: [-2.6, 1.8], f1: [2.2, -1.4], lift0: 3.6, lift1: 4.6, hand: [-1.0, 5.6, 0.9], blade: [-0.8, 0.6, 0], two: 1, wing: [1, 0.55, 0.15, 0.6]}),
          hit: pose({d: 6.6, h: 2.6, drop: 0.4, lean: 0.45, nod: 0.2, f0: [-2.8, 2], f1: [2.6, -1.6], lift0: 2, lift1: 0.6, hand: [5.4, 0.4, -1.2], blade: [0.78, -0.35, -0.2], two: 1, wing: [1, 0.3, 0.3, 0.8]}),
          after: pose({d: 6.0, drop: 5.4, lean: 0.62, f0: [-3.2, 2.6], f1: [3.4, -2.2], hand: [5.0, -4.4, -0.8], blade: [0.72, -0.68, -0.1], two: 1, wing: [0.9, -0.1, 0.6, 1]})},
    def: {wind: pose({d: 7.0, drop: 1.4, lean: -0.18, nod: -0.45, hand: [2.6, 0.6, 1.8], blade: [0.2, 0.7, -0.7]}),
          hit: pose({d: 7.4, drop: 4.2, lean: -0.3, nod: -0.3, f0: [-3, 2.4], f1: [2.4, -2], hand: [3, 3.0, 1.6], blade: [0.3, 0.35, -0.9], free: [3, 2, -0.4]}),
          after: pose({d: 10.0, drop: 6.8, lean: 0.62, roll: 0.22, nod: -0.3, f0: [-4.4, 2.8], f1: [2.2, -2.2], hand: [3.4, -6.2, 3.4], blade: [0.4, 0.08, 0.91], free: [3.6, -7.4, 1.4], wing: [0.85, -0.25, 0.8, 1.6]}),
          later: pose({d: 9.6, drop: 3.4, lean: 0.36, f0: [-3, 2.4], f1: [2.2, -2], hand: [3.4, -4.4, 1.4], blade: [0.7, 0.3, 0.3], free: [2.4, -6, 2.4]})},
    meet: [0.2, 17.8, 0.3], power: 1.25, heavy: true, push: 2.4, land: true},
  charge: {name: "shoulder charge, the other slides back and tears the ground",
    att: {wind: pose({d: 12.0, drop: 3.2, hip: 0.2, tw: 0.3, lean: 0.42, f0: [-3.2, 2.2], f1: [1.6, -1.7], hand: [-1, -3.4, 3], blade: [-0.6, 0.5, 0.6], wing: [0.5, 0.2, 1.0, 1]}),
          mid: pose({d: 7.6, drop: 2.8, tw: -0.5, lean: 0.55, f0: [3.0, 2], f1: [-1.6, -1.6], hand: [-2.4, -3, 3], blade: [-0.8, 0.3, 0.52], free: [2.4, -4.4, -2], wing: [0.35, 0.1, 1.3, 1]}),
          hit: pose({d: 3.0, face: 0.5, drop: 2.8, hip: -0.4, tw: -0.95, lean: 0.62, nod: 0.2, f0: [-2.6, 2.2], f1: [3.4, -1.6], hand: [-2.6, -2.8, 3.2], blade: [-0.75, 0.4, 0.53], free: [1.4, -5, -2.6], wing: [1, 0.3, 0.9, 0.8]}),
          after: pose({d: 2.6, drop: 2.6, tw: -0.8, lean: 0.4, f0: [-2.6, 2.2], f1: [3.4, -1.6], hand: [-1.6, -3.4, 3.2], blade: [-0.6, 0.6, 0.5]})},
    def: {wind: pose({d: 6.6, drop: 2.2, lean: 0.2, hand: [3.6, -2.8, 0.6], blade: [0.2, 0.9, -0.38]}),
          hit: pose({d: 4.2, drop: 2.6, lean: -0.42, nod: 0.3, f0: [-3, 2.4], f1: [2.2, -2], hand: [2, -0.6, 4], blade: [0.1, 0.8, 0.6], free: [0.6, 0.4, 4], wing: [1, 0.5, 0.1, 0.5]}),
          after: pose({d: 10.6, drop: 3.8, lean: -0.2, nod: 0.1, f0: [-3, 2.4], f1: [2.2, -2], hand: [3, -3, 3.4], blade: [0.5, -0.4, 0.75], free: [2.4, -2, 3.6], wing: [1, 0.3, 0.3, 0.8], slide: true})},
    meet: [1.4, 13.6, 0.6], power: 1.1, body: true, heavy: true, push: 3.0},
  kick: {name: "kick to the chest, the other staggers with one arm swinging",
    att: {wind: pose({d: 8.6, drop: 1.4, hip: -0.2, lean: 0.12, f0: [2.2, 1.4], lift0: 8.2, f1: [0.4, -1.4], hand: [1.4, -2.4, 3.4], blade: [-0.2, 0.75, 0.62], free: [3, -2, 2.6], wing: [1, 0.3, 0.3, 0.8]}),
          hit: pose({d: 6.4, drop: 1.0, hip: 0.35, tw: -0.2, lean: -0.55, f0: [8.0, 0.4], lift0: 12.8, f1: [-0.8, -1.4], hand: [-1.6, -2.6, 4], blade: [-0.6, 0.45, 0.66], free: [1, -1, 4.6], wing: [1, 0.45, 0.2, 0.6]}),
          after: pose({d: 7.0, drop: 2.6, lean: 0.14, f0: [3.6, 1.8], f1: [-1.2, -1.6], hand: [1.6, -3.4, 3], blade: [0.2, 0.9, 0.4]})},
    def: {wind: pose({d: 2.6, drop: 1.4, hand: [3, -3, 0], blade: [0.5, 0.8, -0.3]}),
          hit: pose({d: 3.4, drop: 2.0, lean: -0.5, nod: 0.45, f0: [-2.6, 2.2], f1: [2.2, -1.8], hand: [1, -0.4, 4.4], blade: [-0.3, 0.6, 0.74], free: [-0.6, 1.6, 3.8], wing: [1, 0.6, 0.1, 0.5]}),
          after: pose({d: 9.6, face: -0.25, drop: 2.6, tw: -0.8, lean: -0.3, roll: -0.18, nod: 0.3, f0: [-4.6, 2.4], f1: [0.4, -2.6], hand: [-3.2, 1.4, 3.6], blade: [-0.85, 0.4, 0.34], free: [3, 2.4, 3], wing: [0.9, 0.4, 0.2, 0.7]}),
          later: pose({d: 9.2, drop: 2.6, lean: 0.22, f0: [-2.8, 2.2], f1: [2, -1.8], hand: [2.4, -4.6, 2], blade: [0.6, 0.5, 0.4]})},
    meet: [1.2, 14.6, 1.0], power: 1.0, body: true, heavy: true, push: 2.2},
  sweep: {name: "wing sweep that knocks the other off his feet",
    att: {wind: pose({d: 9.0, face: -0.55, drop: 2.6, hip: -0.5, tw: -0.8, lean: 0.2, f0: [-2.8, 2.6], f1: [2.2, -2], hand: [0.6, -5.4, 2.8], blade: [0.3, -0.75, 0.6], free: [2, -5, 2], wing: [1, 0.15, 1.35, 0.4]}),
          hit: pose({d: 6.4, face: 1.0, drop: 2.4, hip: 0.55, tw: 0.7, lean: 0.36, f0: [-2.8, 2.6], f1: [4.4, -2], hand: [-2.2, -4.6, 3.6], blade: [-0.6, -0.55, 0.58], free: [-1.6, -4, 3], wing: [1, -0.12, -1.15, 0.2]}),
          after: pose({d: 6.2, face: 1.3, drop: 2.6, hip: 0.7, tw: 0.9, lean: 0.42, f0: [-2.8, 2.6], f1: [4.4, -2], hand: [-2.6, -4, 3.4], blade: [-0.7, -0.4, 0.6], wing: [1, -0.35, -1.0, 0.8]})},
    def: {wind: pose({d: 6.6, drop: 2.4, hand: [3.4, -1.8, 0.4], blade: [0.3, 0.9, -0.3]}),
          hit: pose({d: 7.2, h: 1.6, drop: 1.6, roll: 0.3, tumble: -0.45, nod: 0.3, f0: [2.8, 2], f1: [4.2, -1.6], lift0: 1.8, lift1: 2.6, hand: [1, 0.8, 4], blade: [0.2, 0.5, 0.85], free: [-1, 1.8, 3.6], wing: [1, 0.6, 0.2, 0.4]}),
          after: pose({d: 10.6, drop: 7.9, tumble: -1.1, lean: -0.2, nod: 0.6, f0: [4.6, 2.4], f1: [3.6, -2.2], lift0: 0.3, hand: [-0.6, -3.2, 5], blade: [0.2, 0.05, 0.98], free: [-3, -5, 3], wing: [1, -0.1, -0.2, 0.2]}),
          later: pose({d: 10.0, drop: 5.6, lean: 0.55, nod: -0.2, f0: [-1.6, 2.4], f1: [3, -2], hand: [3, -5.2, 2.6], blade: [0.6, -0.2, 0.6], free: [3, -7, 1.6]})},
    meet: [1.6, 11.5, 1.2], power: 1.15, body: true, heavy: true, push: 2.6, land: true},
  throw: {name: "grab of the sword arm and a throw",
    att: {wind: pose({d: 8.4, drop: 2.6, tw: -0.5, lean: 0.3, f1: [3.6, -1.8], hand: [-1.6, -3.6, 3.4], blade: [-0.4, 0.55, 0.73], free: [6.6, 0.4, -1.4]}),
          hit: pose({d: 5.0, drop: 2.8, hip: 0.3, tw: -0.55, lean: 0.34, f1: [4.0, -1.8], hand: [-2, -3, 3.6], blade: [-0.6, 0.4, 0.7], free: [6.2, 0.8, -2.4], wing: [1, 0.25, 0.5, 0.8]}),
          after: pose({d: 4.6, face: 1.7, drop: 4.0, hip: 0.6, tw: 0.9, lean: 0.5, f0: [-2.6, 3], f1: [2.4, -2.4], hand: [-1.6, -3.4, 4], blade: [-0.3, 0.3, 0.9], free: [0.4, -3.6, 3.8], wing: [1, 0.4, 0.3, 0.6]})},
    def: {wind: pose({d: 6.2, drop: 1.4, hand: [3.6, 0.4, 0.4], blade: [-0.2, 0.95, -0.25]}),
          hit: pose({d: 5.0, drop: 1.6, lean: 0.24, f1: [3, -1.6], hand: [6.4, 0.2, -0.4], blade: [0.2, 0.8, 0.56]}),
          mid: pose({d: 1.0, w: 6.4, h: 7.5, drop: 0, tumble: 1.5, roll: 0.5, f0: [-3, 2], f1: [0.6, -1.8], lift0: 3, lift1: 5, hand: [5, 2.4, 1], blade: [0.6, 0.4, 0.7], free: [2, 2, 3], wing: [1, 0.5, 0.3, 0.5]}),
          after: pose({d: 11.0, w: 1.5, drop: 7.6, tumble: -0.9, roll: 0.2, nod: 0.5, f0: [4.4, 2.4], f1: [3.4, -2.2], hand: [-0.4, -3.6, 4.8], blade: [0.3, 0.05, 0.95], free: [-2.6, -5, 3], wing: [1, -0.1, 0, 0.2]}),
          later: pose({d: 10.0, drop: 5.4, lean: 0.55, f0: [-1.6, 2.4], f1: [3, -2], hand: [3, -5.2, 2.6], blade: [0.6, -0.2, 0.6], free: [3, -7, 1.6]})},
    meet: [0.6, 16.4, 0.8], power: 0.9, body: true, heavy: true, push: 2.0, land: true, throws: true},
  neck: {name: "flat cut at the neck, ducked",
    att: {wind: pose({d: 9.0, drop: 1.4, hip: -0.6, tw: -1.0, f0: [-3, 2.2], hand: [-2.4, 1.0, 3.8], blade: [-0.75, 0.15, 0.65], free: [4, 0, -0.6]}),
          hit: pose({d: 6.6, drop: 1.6, hip: 0.45, tw: 0.55, lean: 0.14, f1: [4.6, -1.8], hand: [5.6, 1.8, 0.4], blade: [0.76, 0.06, -0.65], free: [-1.4, -3, 3.6], wing: [1, 0.3, 0.5, 0.9]}),
          after: pose({d: 6.6, drop: 1.8, hip: 0.8, tw: 1.15, lean: 0.2, f1: [4.6, -1.8], hand: [1.4, 1.2, -3.4], blade: [-0.34, 0.08, -0.94], free: [-2.6, -2.6, 3]})},
    def: {wind: pose({d: 7.2, drop: 2.0, lean: 0.2}),
          hit: pose({d: 7.2, drop: 5.8, hip: 0.2, lean: 0.86, nod: 0.25, f0: [-3, 2.6], f1: [3, -2.2], hand: [1.6, -5.4, 3], blade: [0.55, -0.1, 0.83], free: [2, -6, 2], wing: [0.85, -0.3, 1.0, 1.4]}),
          after: pose({d: 7.0, drop: 4.4, lean: 0.5, f0: [-3, 2.6], f1: [3, -2.2], hand: [3, -4.6, 2.4], blade: [0.7, 0.2, 0.68]})},
    meet: [1.0, 18.4, 0.8], power: 0.5, miss: true},
  bind: {name: "blades locked, both pushing",
    att: {wind: pose({d: 8.0, drop: 2.0, lean: 0.1, hand: [2.8, -1.6, 1.4], blade: [0.3, 0.9, 0.2], two: 1}),
          hit: pose({d: 5.2, face: 0.3, drop: 2.8, lean: 0.36, f0: [-4.2, 2.2], f1: [2.6, -1.8], hand: [4, -1.4, -1.2], blade: [0.62, 0.76, -0.2], two: 1, wing: [1, 0.55, 0.35, 0.8]}),
          after: pose({d: 5.6, face: 0.3, drop: 3.0, lean: 0.4, f0: [-4.2, 2.2], f1: [2.6, -1.8], hand: [4, -1.8, -1.2], blade: [0.62, 0.76, -0.2], two: 1, wing: [1, 0.6, 0.3, 0.8]})},
    def: {wind: pose({d: 8.0, drop: 2.0, lean: 0.1, hand: [2.8, -1.6, 1.4], blade: [0.3, 0.9, 0.2], two: 1}),
          hit: pose({d: 5.2, face: 0.3, drop: 2.8, lean: 0.36, f0: [-4.2, 2.2], f1: [2.6, -1.8], hand: [4, -1.4, -1.2], blade: [0.62, 0.76, -0.2], two: 1, wing: [1, 0.55, 0.35, 0.8]}),
          after: pose({d: 5.6, face: 0.3, drop: 3.0, lean: 0.4, f0: [-4.2, 2.2], f1: [2.6, -1.8], hand: [4, -1.8, -1.2], blade: [0.62, 0.76, -0.2], two: 1, wing: [1, 0.6, 0.3, 0.8]})},
    meet: [0, 16.6, 0], power: 0.8},
};
const LIGHT = ["overhead", "waist", "rising", "thrust", "neck"];
const HEAVY = ["kick", "charge", "leap", "sweep", "throw", "spin"];

// ---- Laying out the keys ----

const vec = (list) => new THREE.Vector3(...list);
const UP = new THREE.Vector3(0, 1, 0);

// Where a giant of `side` stands and looks for a key pose round the middle `at` = {x, z, turn}
function placeKey(shape, side, at) {
  const cos = Math.cos(at.turn);
  const sin = Math.sin(at.turn);
  const x = at.x + side * shape.d * cos + shape.w * sin;
  const z = at.z - side * shape.d * sin + shape.w * cos;
  const yaw = Math.atan2(-side * cos, side * sin) + side * (shape.face + 2 * Math.PI * (at.spins ?? 0));

  return {x, z, yaw};
}

const footFrom = (key, side, [fwd, out], out2 = new THREE.Vector3()) =>
  out2.set(key.x + Math.sin(key.yaw) * fwd + Math.cos(key.yaw) * out * side, 0, key.z + Math.cos(key.yaw) * fwd - Math.sin(key.yaw) * out * side);

// A direction [fwd, up, out] of a giant in the world
const turnOut = (side, yaw, pitch, [fwd, up, out], into) => {
  const cos = Math.cos(pitch);
  const sin = Math.sin(pitch);
  const y = up * cos - fwd * sin;
  const z = up * sin + fwd * cos;
  const x = out * side;

  return into.set(Math.cos(yaw) * x + Math.sin(yaw) * z, y, -Math.sin(yaw) * x + Math.cos(yaw) * z);
};
const chestYaw = (yaw, side, shape) => yaw - side * (shape.hip + shape.tw);
const shoulderOf = (spot, yaw, side, sword, shape, into) => {
  turnOut(side, chestYaw(yaw, side, shape), shape.lean + shape.tumble, [0, 5.75, 3.0 * sword], into);

  return into.add(spot).addScaledVector(UP, HIP_HIGH - shape.drop);
};

// Turns the meeting spot of a key into where its sword fist is from the shoulder, so that both blades go through that one spot
function handToMeet(key, side, meet) {
  const spot = new THREE.Vector3(key.x, key.y + key.shape.h, key.z);
  const shoulder = shoulderOf(spot, key.yaw, side, 1, key.shape, new THREE.Vector3());
  const way = turnOut(side, chestYaw(key.yaw, side, key.shape), key.shape.tumble, key.shape.blade, new THREE.Vector3()).normalize();
  const grip = meet.clone().addScaledVector(way, -BLADE_MET);
  // the blade leans from the far side towards the meeting spot, the fist where the arm reaches
  const arm = grip.sub(shoulder);
  if (arm.length() > 7.6) arm.setLength(7.6);
  const yaw = chestYaw(key.yaw, side, key.shape);
  const x = arm.x * Math.cos(yaw) - arm.z * Math.sin(yaw);
  const z = arm.x * Math.sin(yaw) + arm.z * Math.cos(yaw);
  const pitch = key.shape.tumble + key.shape.lean * 0.5;
  key.shape = {...key.shape, hand: [z * Math.cos(pitch) - arm.y * Math.sin(pitch), arm.y * Math.cos(pitch) + z * Math.sin(pitch), x * side]};
}

// ---- Reading the keys ----

const EASE = {
  strike: (s) => s ** 2.3,                              // ever faster, fastest just before it lands
  out: (s) => 1 - (1 - s) ** 2.2,                       // carried on and caught
  slow: (s) => s * s * (3 - 2 * s),
};

// The two keys that a part of the body is between at `t`, and how far it is on the way; `lead`: the part arrives that much before the blade
function findSpot(keyList, t, lead) {
  // when the part gets to key `number`: before its blade, but after a contact it has most of the gap to get there
  const reached = (number) => {
    const key = keyList[number];
    const before = keyList[number - 1];
    if (!before?.hold) return key.t - lead;
    return Math.max(key.t - lead, before.t + before.hold + (key.t - before.t - before.hold) * 0.85);
  };
  let low = 0;
  let high = keyList.length - 1;
  while (low < high) {                                  // the last key this part has reached
    const middle = (low + high + 1) >> 1;
    if (reached(middle) <= t) low = middle;
    else high = middle - 1;
  }
  const from = keyList[low];
  const next = Math.min(low + 1, keyList.length - 1);
  const to = keyList[next];
  const arrive = reached(next);
  const leave = Math.min(from.hold ? from.t + from.hold : reached(low), arrive - 0.05);       // nothing leaves a contact before its hold is over
  const share = from === to ? 0 : clamp((t - leave) / Math.max(0.01, arrive - leave));

  return {from, to, share, eased: EASE[to.ease](share), leave, arrive};
}

const axisScratch = new THREE.Vector3();
const oneWay = new THREE.Vector3();
const twoWay = new THREE.Vector3();
// Between two directions along the arc that joins them
function arcBetween(one, two, share, into) {
  oneWay.fromArray(one).normalize();
  twoWay.fromArray(two).normalize();
  const angle = oneWay.angleTo(twoWay);
  if (angle < 1e-4) return into.copy(twoWay);
  axisScratch.crossVectors(oneWay, twoWay);
  if (axisScratch.lengthSq() < 1e-8) axisScratch.copy(UP);

  return into.copy(oneWay).applyAxisAngle(axisScratch.normalize(), angle * share);
}

const readNumber = (spot, name) => mix(spot.from.shape[name], spot.to.shape[name], spot.eased);
const readList = (spot, name) => spot.from.shape[name].map((value, place) => mix(value, spot.to.shape[name][place], spot.eased));
const readArc = (spot, name, into) => {
  const one = spot.from.shape[name];
  const two = spot.to.shape[name];
  const long = mix(Math.hypot(...one), Math.hypot(...two), spot.eased);

  return arcBetween(one, two, spot.eased, into).multiplyScalar(long).toArray();
};

// ---- The fight ----

// `strikeList`: the contacts, {t, power, kind: "sword" | "wing" | "wave" | "bind"}; `airAt(t)`: {y, z, air} of the ground the two stand on (a wave,
// the sky); `calmAt(t)`: the calm part at `t` or nothing; `only`: the name of one move, for looking at it alone; `skip(t)`: no chain there
export function buildFight({strikeList, pulseList, random, seconds, only = null, airAt = () => ({y: 0, z: 0, air: 0}), calmAt = () => null, skyList = []}) {
  const keyList = [[], []];
  const eventList = [];
  const chainList = [];
  const centreList = [{t: 0, x: 0}];
  const spins = [0, 0];
  const sideOf = (index) => (index ? 1 : -1);
  let centre = 0;
  let turn = 0;

  // one more key of giant `index`; a key that would come too soon after the last one replaces nothing and is left out unless it is a contact
  const add = (index, t, shape, ease = "slow", more = {}) => {
    const list = keyList[index];
    const before = list.at(-1);
    if (before && t < before.t + before.hold + 0.1) {
      if (!more.isContact) return null;
      while (list.length && !list.at(-1).isContact && list.at(-1).t + list.at(-1).hold + 0.1 > t) list.pop();
    }
    const at = {x: more.x ?? centre, z: more.z ?? 0, turn: more.turn ?? turn, spins: spins[index]};
    const key = {t, hold: more.hold ?? 0, ease, shape: {...shape}, ...placeKey(shape, sideOf(index), at), y: 0, isContact: Boolean(more.isContact)};
    // the turn of the axis is carried on from key to key, so that a giant never whips round the long way
    const axis = Math.atan2(-sideOf(index) * Math.cos(at.turn), sideOf(index) * Math.sin(at.turn));
    const last = list.at(-1)?.axis ?? axis;
    key.axis = last + Math.atan2(Math.sin(axis - last), Math.cos(axis - last));
    key.yaw += key.axis - axis;
    key.slide = Boolean(shape.slide);
    list.push(key);

    return key;
  };

  // ---- the contacts in chains ----
  const groupList = [];
  for (const strike of strikeList) {
    const group = groupList.at(-1);
    const gap = group ? strike.t - group.at(-1).t : 99;
    if (!group || gap > 2.4 || group.length >= group.size) {
      const next = [strike];
      next.size = only ? 1 : 2 + Math.floor(random() * 3);
      groupList.push(next);
    } else group.push(strike);
  }

  let leader = random() < 0.5 ? 0 : 1;
  let run = 0;
  let bag = {light: [], heavy: []};
  const draw = (name, list, last) => {
    if (!bag[name].length) bag[name] = list.map((move) => [random(), move]).sort().map(([, move]) => move);
    const found = bag[name].findIndex((move) => move !== last);
    return bag[name].splice(Math.max(found, 0), 1)[0];
  };
  let lastMove = "";
  let freeFrom = 0;                                    // from when nothing of the last chain is left to do

  // circle each other from `from` to `to`: a step at every beat, one foot and then the other, the blades up
  const circle = (from, to) => {
    const beats = pulseList.filter((pulse) => pulse.t > from && pulse.t < to - 0.25);
    let count = 0;
    let lastT = Math.max(from, ...keyList.map((list) => list.at(-1)?.t ?? 0));      // nobody is called away before he has caught himself
    beats.forEach((pulse) => {
      const calm = calmAt(pulse.t);
      if (pulse.t - lastT < (calm ? 0.8 : 0.4)) return;
      lastT = pulse.t;
      count += 1;
      const share = clamp((pulse.t - from) / Math.max(1, to - from));
      const swing = Math.sin(Math.PI * Math.min(1, share * 1.1)) * (0.55 * Math.sin(count * 0.32 + from));
      for (const index of [0, 1]) {
        const even = (count + index) % 2;
        const sway = Math.sin(count * 1.7 + index * 2.3);
        const lowered = calm && calm.way !== "fly";
        add(index, pulse.t, pose({d: 8.6 + sway * 0.5, face: calm?.way === "fly" ? 1.0 : GUARD.face, w: Math.sin(count * 0.9 + index) * 0.6, drop: 1.3 + even * 0.5, hip: even ? -0.25 : 0.05, tw: even ? -0.2 : 0.08,
                                  f0: even ? [-2.6, 2.3] : [-1.0, 2.6], f1: even ? [1.4, -2.2] : [3.0, -1.4],
                                  hand: lowered ? [3.6, -5.6, 2] : [3.4 + sway * 0.6, -2.8 + sway * 0.9, 1.6], blade: lowered ? [0.45, -0.85, 0.25] : [0.45 + sway * 0.14, 0.85, 0.2 + sway * 0.24],
                                  wing: [0.7 + sway * 0.1, 0.05 + even * 0.1, 0.5, 1.4], h: calm?.way === "fly" ? 6 + sway : 0}), "slow", {turn: turn + swing, z: 0});
      }
    });
  };

  if (!only) for (const index of [0, 1]) add(index, 0, pose({hand: [3.6, -5.6, 2], blade: [0.45, -0.85, 0.25]}));

  // ---- the fight in the sky: they take off, one flees and is chased, a dive from above, a spin with locked blades, a throw that ends in a crater ----
  const flyUp = (span) => {
    const long = span.to - span.from;
    const beatNear = (share) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - span.from - share * long) < Math.abs(best - span.from - share * long) ? pulse.t : best), span.from + share * long);
    const [dive, hook, hurl] = [beatNear(0.4), beatNear(0.54), beatNear(0.76)];
    const who = leader;
    const flee = 1 - leader;
    const chain = {from: span.from, to: span.to, leader: who, moves: ["take off", "chase", "dive", "locked spin", "thrown down"], times: [dive, hurl], sky: true};
    chainList.push(chain);
    const put = (index, t, shape, ease, more) => add(index, t, pose(shape), ease, more);
    const wide = {wing: [1, 0.55, 0.2, 0.7]};
    const fly = {lift0: 1.6, lift1: 3.2, f0: [-1.4, 1.8], f1: [1.2, -1.6]};
    for (const index of [who, flee]) {
      put(index, span.from + 0.04 * long, {d: 8, drop: 4.2, lean: 0.3, wing: [1, 0.9, 0.1, 0.6]}, "slow");
    }
    // the chase: he turns his back and flies, the other comes after him
    put(flee, span.from + 0.14 * long, {...wide, ...fly, d: 8, h: 14, face: 3.0, lean: 0.55, hand: [-2, -4, 2], blade: [-0.9, -0.3, 0.3]}, "out");
    put(who, span.from + 0.16 * long, {...wide, ...fly, d: 8, h: 10, lean: 0.55, hand: [3, -3, 3], blade: [0.95, -0.1, 0.25]}, "out");
    put(flee, span.from + 0.27 * long, {...wide, ...fly, d: 16, h: 22, face: 3.2, lean: 0.7, wing: [1, 0.2, 0.5, 0.9], hand: [-2, -4, 2], blade: [-0.9, -0.2, 0.35]}, "slow");
    put(who, span.from + 0.27 * long, {...wide, ...fly, d: -3, h: 19, face: 0.1, lean: 0.75, wing: [1, 0.15, 0.8, 0.9], hand: [4, -2, 2], blade: [0.95, 0, 0.3]}, "slow");
    // he turns to meet the dive
    put(flee, dive - 0.45, {...wide, ...fly, d: 9, h: 19, lean: -0.1, nod: -0.4, hand: [3, -1, 1.6], blade: [0.3, 0.7, -0.6]}, "slow");
    put(who, dive - 0.5, {...wide, ...fly, d: 9, h: 34, drop: 0, lean: -0.3, wing: [1, 0.85, 0.15, 0.6], hand: [-1.2, 5.2, 0.9], blade: [-0.8, 0.55, 0], two: 1}, "slow");
    const meet = new THREE.Vector3(centre, 36, 0.3);
    for (const [index, shape] of [[who, {...fly, d: 5.6, h: 23, lean: 0.55, hand: [5.2, 0, -1.2], blade: [0.8, -0.2, -0.2], two: 1, wing: [1, 0.25, 0.6, 0.9]}],
                                  [flee, {...fly, d: 6.4, h: 17, lean: -0.2, nod: -0.3, hand: [2.6, 3.4, 1.8], blade: [0.25, 0.3, -0.92], wing: [1, -0.25, 0.3, 1]}]]) {
      const key = put(index, dive, shape, "strike", {isContact: true, hold: HOLD});
      if (key) {
        handToMeet(key, sideOf(index), meet);
        key.meet = meet;
      }
    }
    eventList.push({t: dive, kind: "blade", x: meet.x, y: meet.y, z: meet.z, power: 1.2, side: sideOf(flee), move: "dive", heavy: true, seed: 0.3});
    // blades locked, round each other once
    const locked = {...fly, lean: 0.36, hand: [4, -1.4, -1.2], blade: [0.62, 0.76, -0.2], two: 1, wing: [1, 0.55, 0.35, 0.8]};
    const lockEnd = hurl - 0.45;
    const steps = Math.max(4, Math.round((lockEnd - hook) / 0.24));
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps;
      for (const index of [who, flee]) {
        const spot = new THREE.Vector3(centre, 37.5, 0);
        const key = put(index, mix(hook, lockEnd, share), {...locked, d: 5.2, h: 21 + Math.sin(share * Math.PI) * 3}, "slow",
                        {turn: turn + 2 * Math.PI * smooth(0, 1, share), isContact: true});
        if (key) key.meet = spot;
      }
    }
    for (const share of [0, 0.5]) eventList.push({t: mix(hook, lockEnd, share), kind: "blade", x: centre, y: 37.5 + Math.sin(share * Math.PI) * 3, z: 0, power: 0.8, side: sideOf(flee), move: "locked spin", heavy: false, seed: 0.6});
    // and one is thrown down
    put(who, hurl - 0.22, {...fly, d: 7, h: 25, lean: -0.3, hand: [-1.2, 5, 1.4], blade: [-0.8, 0.5, 0.2], two: 1, wing: [1, 0.8, 0.2, 0.6]}, "slow", {turn: turn + 2 * Math.PI});
    put(who, hurl, {d: 6.2, h: 22, lean: 0.5, hip: 0.4, f0: [7.4, 0.6], lift0: 7, f1: [-1, -1.6], lift1: 2, hand: [-1.4, -2.6, 4], blade: [-0.6, 0.4, 0.7], free: [1, -1, 4.6], wing: [1, 0.6, 0.2, 0.5]}, "strike", {isContact: true, hold: HOLD, turn: turn + 2 * Math.PI});
    put(flee, hurl, {...fly, d: 5.0, h: 22, lean: -0.55, nod: 0.45, hand: [1, -0.4, 4.4], blade: [-0.3, 0.6, 0.74], wing: [1, 0.6, 0.1, 0.5]}, "strike", {isContact: true, hold: HOLD, turn: turn + 2 * Math.PI});
    eventList.push({t: hurl, kind: "body", x: centre, y: 34, z: 0.8, power: 1.3, side: sideOf(flee), move: "thrown down", heavy: true, seed: 0.8});
    const land = hurl + 0.62;
    put(flee, hurl + 0.34, {d: 9, h: 14, tumble: -0.8, roll: 0.3, nod: 0.5, lift0: 2, lift1: 3, f0: [3, 2], f1: [4, -1.8], hand: [0, 0, 4.6], blade: [0.2, 0.3, 0.93], free: [-1, 1, 4], wing: [1, 0.85, 0.1, 0.4]}, "out", {turn: turn + 2 * Math.PI});
    put(flee, land, {d: 11, drop: 7.8, tumble: -1.1, nod: 0.6, f0: [4.6, 2.4], f1: [3.6, -2.2], hand: [-0.6, -3.2, 5], blade: [0.2, 0.05, 0.98], free: [-3, -5, 3], wing: [1, -0.1, -0.2, 0.2]}, "strike", {turn: turn + 2 * Math.PI, hold: 0.25});
    eventList.push({t: land, kind: "ground", x: centre + sideOf(flee) * 11, y: 0, z: 0, power: 2.2, move: "crater", crater: true});
    put(who, hurl + 0.6, {...wide, ...fly, d: 8, h: 18, nod: 0.4}, "slow", {turn: turn + 2 * Math.PI});
    put(who, span.to - 0.25, {d: 8, drop: 4.6, lean: 0.4, f0: [-2.6, 2.4], f1: [2.8, -2], wing: [1, 0.3, 0.4, 0.9]}, "out", {turn: turn + 2 * Math.PI});
    put(flee, span.to + 0.1, {d: 10, drop: 5.4, lean: 0.55, f0: [-1.6, 2.4], f1: [3, -2], hand: [3, -5.2, 2.6], blade: [0.6, -0.2, 0.6], free: [3, -7, 1.6]}, "slow", {turn: turn + 2 * Math.PI});
    freeFrom = span.to + 0.2;
    leader = flee;                                        // the one who was thrown answers next
  };
  const waitingList = [...skyList].sort((one, two) => one.from - two.from);
  const flyBefore = (t) => {
    while (waitingList.length && waitingList[0].from < t) {
      const span = waitingList.shift();
      if (span.from - 0.2 > freeFrom) circle(freeFrom, span.from - 0.2);
      flyUp(span);
    }
  };

  groupList.forEach((group, chainNumber) => {
    flyBefore(group[0].t);
    // who leads this chain: by chance, never the same three times in a row
    let next = only ? 0 : random() < 0.5 ? 0 : 1;
    run = next === leader ? run + 1 : 0;
    if (run > 1) next = 1 - next;
    if (next !== leader) run = 0;
    leader = next;
    const first = group[0].t;
    const start = first - 0.62;
    if (!only && start - freeFrom > 0.7) circle(freeFrom, start);
    const chain = {from: start, to: group.at(-1).t + 0.5, leader, moves: [], times: group.map((strike) => strike.t)};
    chainList.push(chain);
    const nextStart = groupList[chainNumber + 1]?.[0].t ?? seconds;

    group.forEach((strike, place) => {
      const before = place ? strike.t - group[place - 1].t : Math.max(1.4, strike.t - freeFrom);
      const after = place < group.length - 1 ? group[place + 1].t - strike.t : nextStart - strike.t;
      const isLast = place === group.length - 1;
      let name = only;
      if (!name) {
        // never the same great move twice in a row, and a leap needs the time to get into the air
        if (strike.kind === "wing" && lastMove !== "sweep") name = "sweep";
        else if (strike.kind === "wave" && lastMove !== "leap" && before > 1.1) name = "leap";
        else if (strike.kind === "bind" && lastMove !== "bind") name = "bind";
        else if (isLast && after > 1.3) name = draw("heavy", HEAVY, lastMove);
        else name = draw("light", LIGHT, lastMove);
      }
      lastMove = name;
      chain.moves.push(name);
      const move = MOVES[name];
      const roles = [leader, 1 - leader];                 // who attacks, who answers
      const middle = centre;
      const towards = sideOf(roles[1]);                   // from the middle to the defender
      const windAt = strike.t - clamp(before * 0.44, 0.3, 0.66);
      const midAt = (windAt + strike.t) / 2 + 0.02;
      const meet = new THREE.Vector3(middle + towards * move.meet[0] * Math.cos(turn), move.meet[1], move.meet[2] - towards * move.meet[0] * Math.sin(turn));
      roles.forEach((index, role) => {
        const part = role ? move.def : move.att;
        add(index, windAt, part.wind, "slow");
        if (part.mid && !role) add(index, midAt, part.mid, "slow");
        const hit = add(index, strike.t, part.hit, "strike", {isContact: true, hold: HOLD});
        if (hit && !move.body && !move.miss) handToMeet(hit, sideOf(index), meet);
        if (hit) hit.meet = move.body || move.miss ? null : meet;
      });
      // the loser of a hard blow gives ground, and the middle of the fight goes with him
      const pushed = move.push ? clamp(middle + towards * move.push, -4.5, 4.5) : middle;
      // the follow-through ends early enough for the next wind-up
      const nextWind = isLast ? 9 : after - clamp(after * 0.44, 0.3, 0.66);
      const reach = Math.max(0.2, Math.min(0.42, after * 0.4, nextWind - HOLD - 0.16));
      roles.forEach((index, role) => {
        const part = role ? move.def : move.att;
        const room = after - Math.min(0.62, after * 0.46);
        if (part.mid && role) add(index, strike.t + Math.max(0.2, reach * 0.6), part.mid, "out", {x: (middle + pushed) / 2});
        const followAt = strike.t + HOLD + (part.mid && role ? Math.max(0.5, reach * 1.4) : reach);
        if (followAt < strike.t + Math.max(room, 0.36)) add(index, followAt, part.after, "out", {x: pushed});
        else add(index, strike.t + 0.34, part.after, "out", {x: pushed});
        const laterAt = followAt + Math.min(0.7, strike.t + room - followAt);
        const hasLater = Boolean(part.later) && laterAt - followAt > 0.4;
        if (hasLater) add(index, laterAt, part.later, "slow", {x: pushed});
        // each catches himself with a step and brings the blade up again
        const catchAt = hasLater ? laterAt + 0.5 : followAt + 0.42;
        if (catchAt < strike.t + room) {
          add(index, catchAt, pose({d: clamp(part.after.d, 5.8, 10) + 0.6, face: GUARD.face + (part.after.face > 5 ? 2 * Math.PI : 0), drop: 1.6, f0: [-1.0, 2.4], f1: [3.0, -1.6]}), "slow", {x: pushed});
        }
      });
      // a full turn leaves its giant one round further on: every later key counts it
      if (move.spins) spins[leader] += move.spins;
      if (move.land) {
        const who = name === "rising" ? roles[1] : name === "leap" ? roles[0] : roles[1];
        const land = keyList[who].findLast((key) => key.t <= strike.t + 1.2 && key.t > strike.t + 0.05);
        if (land) eventList.push({t: land.t, kind: "ground", x: land.x, y: land.y, z: land.z, power: move.power * strike.power, move: name});
      }
      centre = pushed;
      if (move.push) centreList.push({t: strike.t, x: pushed});
      eventList.push({t: strike.t, kind: move.miss ? "miss" : move.body ? "body" : name === "bind" ? "bind" : "blade", x: meet.x, y: meet.y, z: meet.z, power: move.power * strike.power, side: towards, move: name,
                      heavy: Boolean(move.heavy), seed: strike.seed ?? 0.5});
      if (name === "charge") for (let number = 1; number <= 5; number += 1) eventList.push({t: strike.t + HOLD + number * 0.06, kind: "tear", x: middle + towards * mix(4.2, 10.6, number / 5) + (pushed - middle) * number / 5, y: 0, z: 0, power: 0.7, side: towards});
      freeFrom = strike.t + Math.min(after - 0.6, isLast && move.heavy ? 1.5 : 0.55);
    });
    chain.to = freeFrom;
  });
  flyBefore(seconds);
  const lastKey = Math.max(...keyList.map((list) => list.at(-1)?.t ?? 0));
  if (!only && seconds - 2.5 > lastKey) circle(lastKey + 0.2, seconds - 2.5);
  if (!only) for (const index of [0, 1]) add(index, seconds, pose({d: 8.4, drop: 0.6, hip: 0, tw: 0, f0: [0, 2.4], f1: [1.2, -2.2], hand: [3.6, -5.6, 2], blade: [0.3, -0.95, 0.1], wing: [0.5, -0.15, 0.7, 1.6]}), "slow");

  // ---- planted feet ----
  // A foot that carries weight keeps the very same spot until it is lifted: a key asks for a new spot only when it is far enough from the old one
  for (const [index, list] of keyList.entries()) {
    const side = sideOf(index);
    const held = [null, null];
    for (const key of list) {
      key.feet = [0, 1].map((foot) => {
        const lift = key.shape[`lift${foot}`];
        const spot = footFrom(key, side, key.shape[`f${foot}`]);
        const before = held[foot];
        if (before && before.lift === 0 && lift === 0 && key.shape.h === 0 && !key.slide) {
          const moved = Math.hypot(spot.x - before.spot.x, spot.z - before.spot.z);
          const far = Math.hypot(before.spot.x - key.x, before.spot.z - key.z);
          if (moved < 1.5 && far < 5.6) spot.copy(before.spot);
        }
        const entry = {spot, lift: lift + key.shape.h, rel: key.shape[`f${foot}`]};
        held[foot] = {spot, lift: lift + key.shape.h};
        return entry;
      });
    }
    // a step shakes the ground when the foot comes down
    for (let place = 1; place < list.length; place += 1) {
      const [one, two] = [list[place - 1], list[place]];
      for (const foot of [0, 1]) {
        const moved = Math.hypot(two.feet[foot].spot.x - one.feet[foot].spot.x, two.feet[foot].spot.z - one.feet[foot].spot.z);
        const lands = two.shape[`lift${foot}`] + two.shape.h === 0 && !two.slide;
        if (lands && (moved > 0.8 || one.shape[`lift${foot}`] + one.shape.h > 1)) {
          eventList.push({t: two.t - LEAD.feet, kind: "step", x: two.feet[foot].spot.x, y: two.y, z: two.feet[foot].spot.z, power: clamp(0.25 + moved * 0.08 + (one.shape[`lift${foot}`] + one.shape.h) * 0.08, 0, 1.2)});
        }
      }
    }
  }
  eventList.sort((one, two) => one.t - two.t);
  for (const event of eventList) {                        // the events stand on the same ground as the two
    const ground = airAt(event.t);
    event.y += ground.y;
    event.z += ground.z;
  }

  // ---- a moment ----
  const buildState = () => ({spot: new THREE.Vector3(), yaw: 0, drop: 1, hip: 0, twist: 0, lean: 0, roll: 0, nod: 0, turn: 0, tumble: 0, air: 0,
                             feet: [new THREE.Vector3(), new THREE.Vector3()], footYaw: [0, 0],
                             hands: [0, 1].map(() => ({at: new THREE.Vector3(), way: new THREE.Vector3(), through: new THREE.Vector3(), pull: 0, holds: false})),
                             wing: {spread: 0.8, raise: 0, sweep: 0.5, curl: 1.4, size: 1}});
  const scratch = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  // Everything about giant `index` at `t`, written into `state`
  const read = (index, t, state) => {
    const list = keyList[index];
    const side = sideOf(index);
    const [body, chest, hand, blade, wing, step] = [LEAD.pelvis, LEAD.chest, LEAD.hand, LEAD.blade, LEAD.wing, LEAD.feet].map((lead) => findSpot(list, t, lead));
    const ground = airAt(t);
    const height = readNumber(body, "h") + ground.y;
    state.spot.set(mix(body.from.x, body.to.x, body.eased), height, mix(body.from.z, body.to.z, body.eased) + ground.z);
    let delta = body.to.yaw - body.from.yaw;
    if (Math.abs(delta) > 7) delta -= Math.sign(delta) * 2 * Math.PI * Math.round(Math.abs(delta) / (2 * Math.PI));
    state.yaw = body.from.yaw + delta * (Math.abs(delta) > 3 ? body.share : body.eased);
    // the hips of the key poses are eased up: these legs are long, and a small drop already bends the knees far
    const deep = readNumber(body, "drop");
    state.drop = deep < 4 ? deep * 0.55 : deep - 1.8;
    state.tumble = readNumber(body, "tumble");
    state.air = clamp(Math.max((readNumber(body, "h") - 0.2) / 1.5, ground.air));
    const hip = readNumber(body, "hip");
    const tw = readNumber(chest, "tw");
    state.hip = -side * hip;
    state.twist = -side * tw;
    state.lean = readNumber(chest, "lean");
    state.roll = readNumber(chest, "roll") * side;
    state.nod = readNumber(chest, "nod");

    // the feet: each stands, or is lifted over to its next spot
    for (const foot of [0, 1]) {
      const [one, two] = [step.from.feet[foot], step.to.feet[foot]];
      const moved = Math.hypot(two.spot.x - one.spot.x, two.spot.z - one.spot.z);
      const share = smooth(0, 1, step.share);
      const target = state.feet[side > 0 ? 1 - foot : foot];          // the sword side foot is on the side of the sword arm
      target.lerpVectors(one.spot, two.spot, share);
      const arc = moved > 0.05 && !step.to.slide ? Math.sin(Math.PI * share) * Math.min(2.2, 0.5 + moved * 0.28) : 0;
      target.y = mix(one.lift, two.lift, share) + arc + ground.y;
      target.z += ground.z;
      if (state.air > 0) {                                  // off the ground the legs hang with the body
        const rel = [mix(one.rel[0], two.rel[0], share), mix(one.rel[1], two.rel[1], share)];
        footFrom({x: state.spot.x, z: state.spot.z, yaw: state.yaw}, side, rel, scratch[0]);
        scratch[0].y = height + mix(step.from.shape[`lift${foot}`], step.to.shape[`lift${foot}`], share) + 0.8;
        target.lerp(scratch[0], state.air);
      }
      state.footYaw[side > 0 ? 1 - foot : foot] = 0;
    }

    // the hips sink as far as the planted feet need, so that no leg is pulled off its spot
    let low = HIP_HIGH - state.drop;
    if (state.air < 0.5 && Math.abs(state.tumble) < 0.3) {
      for (const [place, foot] of state.feet.entries()) {
        const out = (place ? 1 : -1) * 1.1;
        const flat = Math.hypot(foot.x - state.spot.x - Math.cos(state.yaw) * out, foot.z - state.spot.z + Math.sin(state.yaw) * out);
        if (foot.y - height > 1.6) continue;
        low = Math.min(low, foot.y - height + ANKLE + Math.sqrt(Math.max(4, LEG * LEG - flat * flat)) + 0.35);
      }
    }
    state.drop = HIP_HIGH - low;

    // the arms and the sword
    const armSide = side > 0 ? 1 : 0;
    const main = state.hands[armSide];
    const free = state.hands[1 - armSide];
    const at = {hip: readNumber(body, "hip"), tw, lean: state.lean, tumble: state.tumble, drop: state.drop};
    const yaw = chestYaw(state.yaw, side, at);
    shoulderOf(state.spot, state.yaw, side, 1, at, main.at);
    main.at.add(turnOut(side, yaw, state.tumble + state.lean * 0.5, readArc(hand, "hand", scratch[0]), scratch[1]));
    turnOut(side, chestYaw(state.yaw, side, {hip: at.hip, tw: readNumber(blade, "tw")}), state.tumble, arcBetween(blade.from.shape.blade, blade.to.shape.blade, blade.eased, scratch[2]).toArray(), main.way).normalize();
    main.holds = true;
    // outside a contact the blade stays out of the other's trunk: it passes beside him
    const theirs = findSpot(keyList[1 - index], t, LEAD.pelvis);
    const trunkX = mix(theirs.from.x, theirs.to.x, theirs.eased);
    const trunkZ = mix(theirs.from.z, theirs.to.z, theirs.eased) + ground.z;
    const hipY = readNumber(theirs, "h") + ground.y + HIP_HIGH - readNumber(theirs, "drop") * 0.55;
    let inside = 0;
    let aside = 0;
    for (let along = 2; along <= 10.5; along += 0.85) {
      scratch[3].copy(main.at).addScaledVector(main.way, along);
      const far = Math.hypot(scratch[3].x - trunkX, scratch[3].y - clamp(scratch[3].y, hipY, hipY + 6.6), scratch[3].z - trunkZ);
      const weight = 1 - smooth(1.2, 3.4, far);
      if (weight <= inside) continue;
      inside = weight;
      aside = clamp((scratch[3].z - trunkZ + 0.8) / 0.8, -1, 1);
    }
    main.way.z += inside * aside * 0.8;
    main.way.normalize();
    // at a contact both blades go through the one spot
    main.pull = 0;
    for (const key of [blade.from, blade.to]) {
      if (!key.meet) continue;
      const near = t < key.t ? smooth(key.t - 0.1, key.t, t) : 1 - smooth(key.t + HOLD, key.t + HOLD + 0.1, t);
      if (near > main.pull) {
        main.pull = near;
        main.through.copy(key.meet).setZ(key.meet.z - side * 0.22 + ground.z);
        main.through.y += ground.y;
      }
    }
    const two = readNumber(hand, "two");
    shoulderOf(state.spot, state.yaw, side, -1, at, free.at);
    const loose = readList(hand, "free");
    free.at.add(turnOut(side, yaw, state.tumble + state.lean * 0.5, [loose[0], loose[1], -loose[2]], scratch[3]));
    free.at.lerp(scratch[3].copy(main.at).addScaledVector(main.way, -1.5), two);
    free.way.copy(main.way);
    free.holds = two > 0.5;
    free.pull = 0;

    const [spread, raise, sweep, curl] = readList(wing, "wing");
    Object.assign(state.wing, {spread: clamp(spread), raise, sweep, curl});

    return state;
  };

  // The middle of the fight, where the tear stands
  const centreAt = (t) => {
    const place = centreList.findLastIndex((item) => item.t <= t);
    const now = centreList[place];
    const before = centreList[place - 1]?.x ?? 0;

    return mix(before, now.x, smooth(now.t + 0.05, now.t + 0.55, t));
  };

  return {read, buildState, centreAt, eventList, chainList, keyList};
}
