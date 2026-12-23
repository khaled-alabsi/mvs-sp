// The key poses of the girl of `orbit`, and how one flows into the next. Every number is a place or a turn of her body, so two poses
// are mixed number by number. She rides sideways: her front looks to +x of the board, her right foot leads towards the nose (+z).
import {clamp, mix, smooth} from "./song.js";

const RIDE = {
  hip: [0.02, 0.83, -0.02], turn: 1.12, lean: 0.24, side: 0, twist: -0.42, look: -0.56, nod: 0.02,
  footL: [0, 0, -0.31], footR: [0.01, 0, 0.3], footTurnL: 1.42, footTurnR: 1.05, tipL: 0, tipR: 0, kneeUp: 0,
  // hands from the middle of her ribs, in the turn of her chest
  handL: [0.52, -0.16, 0.1], handR: [-0.5, -0.08, 0.2], elbowL: [0.2, -0.5, -1], elbowR: [-0.2, -0.6, -1], curlL: 0.45, curlR: 0.35,
  board: [0, 0, 0], boardPitch: 0, boardYaw: 0, boardRoll: 0, hasBoard: 1, guitar: 0, strum: 0, fret: 0, neck: 0, float: 0,
};

const change = (more, base = RIDE) => ({...base, ...more});

export const POSES = {
  ride: RIDE,
  carve: change({hip: [0.1, 0.74, 0], lean: 0.42, side: -0.2, handL: [0.55, 0.02, -0.02], handR: [-0.38, -0.34, 0.3], boardRoll: 0.18}),
  stand: change({hip: [0, 0.93, 0], lean: 0.02, turn: 0.45, twist: -0.1, look: -0.25, footL: [0.13, 0, -0.06], footR: [-0.13, 0, 0.08], footTurnL: 0.55, footTurnR: 0.3,
                 handL: [0.29, -0.36, 0.04], handR: [-0.29, -0.36, 0.04], curlL: 0.6, curlR: 0.6}),
  crouch: change({hip: [-0.04, 0.5, -0.03], lean: 0.72, twist: -0.3, look: -0.7, nod: -0.34, handL: [0.3, -0.2, 0.36], handR: [-0.55, 0.02, -0.14]}),
  launch: change({hip: [0, 0.91, 0.1], lean: 0.08, side: 0.08, look: -0.75, nod: -0.22, handL: [0.4, 0.48, 0.1], handR: [-0.55, -0.12, -0.12], boardPitch: -0.34, curlL: 0.1}),
  tuck: change({hip: [0, 0.55, 0], lean: 0.5, footL: [0.02, 0.07, -0.27], footR: [0, 0.07, 0.27], board: [0, 0.07, 0], handL: [0.55, 0.12, 0.08], handR: [-0.55, 0.16, 0.12]}),
  grab: change({hip: [-0.04, 0.53, 0.04], lean: 0.66, side: 0.14, twist: -0.1, nod: -0.25, footL: [0.04, 0.16, -0.3], footR: [0, 0.16, 0.28], board: [0, 0.16, 0], boardRoll: -0.22,
                handL: [0.42, 0.3, -0.1], handR: [-0.18, -0.47, 0.33], elbowR: [-1, 0, -0.2], curlR: 1.2}),
  stretch: change({hip: [0, 0.95, 0], lean: -0.14, turn: 0.8, look: -0.4, nod: -0.25, handL: [0.55, 0.34, -0.06], handR: [-0.55, 0.36, -0.04], elbowL: [0, -1, -0.3], elbowR: [0, -1, -0.3], curlL: 0, curlR: 0}),
  land: change({hip: [0.02, 0.56, -0.04], lean: 0.55, side: 0.05, nod: -0.2, handL: [0.6, 0.06, 0.2], handR: [-0.62, 0.1, 0.16], curlL: 0.1, curlR: 0.1}),
  grind: change({hip: [-0.06, 0.66, 0], lean: 0.3, side: 0.16, boardPitch: -0.1, boardRoll: 0.12, handL: [0.58, 0.16, 0.12], handR: [-0.54, 0.22, 0]}),
  kick: change({hip: [-0.08, 0.88, -0.08], turn: 0.5, lean: -0.32, side: 0.18, twist: -0.2, look: -0.2, footL: [0.02, 0, -0.2], footR: [0.02, 0.74, 0.8], footTurnR: 0.2, tipR: -0.9, kneeUp: 0.5,
                handL: [0.55, 0.1, -0.2], handR: [-0.55, 0.22, -0.1], board: [0, 0, -0.2], boardPitch: -0.1}),
  windup: change({hip: [-0.02, 0.7, -0.06], turn: 1.35, lean: 0.3, side: -0.14, twist: 0.3, look: -1.1, footL: [0.02, 0, -0.2], footR: [-0.04, 0.3, -0.34], footTurnR: 0.45, tipR: 0.5, kneeUp: 0.15,
                  handL: [0.42, 0.24, 0.3], handR: [-0.45, -0.2, -0.24], board: [0, 0, -0.2]}),
  rope: change({hip: [-0.02, 0.66, -0.22], turn: 0.12, lean: -0.42, twist: 0.1, look: 0.0, nod: 0.1, footL: [0.2, 0, -0.08], footR: [-0.18, 0, 0.3], footTurnL: 0.5, footTurnR: -0.2,
                handL: [0.06, 0.04, 0.5], handR: [-0.08, -0.02, 0.36], elbowL: [1, -0.4, -0.3], elbowR: [-1, -0.4, -0.3], curlL: 1.4, curlR: 1.4}),
  play: change({hip: [0, 0.76, 0], turn: 0.5, lean: -0.16, side: 0.06, twist: -0.14, look: -0.1, nod: 0.3, footL: [0.23, 0, -0.16], footR: [-0.2, 0, 0.3], footTurnL: 0.9, footTurnR: 0.1,
                elbowL: [1, -1, -0.2], elbowR: [-1, -0.2, -0.6], guitar: 1}),
  playHigh: change({hip: [0, 0.64, -0.08], turn: 0.3, lean: -0.46, side: -0.08, twist: 0.12, look: 0.1, nod: -0.25, footL: [0.3, 0, -0.14], footR: [-0.26, 0, 0.34], footTurnL: 1.0, footTurnR: 0,
                    elbowL: [1, -0.6, -0.2], elbowR: [-1, -0.2, -0.6], guitar: 1, neck: -0.42}),
  playLow: change({hip: [0.02, 0.6, 0], turn: 0.7, lean: 0.46, side: 0.1, twist: -0.2, look: -0.3, nod: 0.2, footL: [0.26, 0, -0.2], footR: [-0.22, 0, 0.32], footTurnL: 1.0, footTurnR: 0.2,
                   elbowL: [1, -1, 0], elbowR: [-1, 0, -0.6], guitar: 1, neck: 0.25}),
  swim: change({hip: [0, 0.82, 0], turn: 0, lean: 0.08, twist: 0, look: 0, nod: -0.45, footL: [0.14, 0.04, -0.14], footR: [-0.13, 0.12, 0.22], footTurnL: 0.15, footTurnR: -0.15, tipL: 0.8, tipR: 0.7,
                handL: [0.45, 0.45, 0.3], handR: [-0.5, -0.2, 0.05], elbowL: [1, -0.3, -0.5], elbowR: [-1, -0.3, -0.5], curlL: 0.1, curlR: 0.1, hasBoard: 0, float: 1}),
  // sitting on an edge: the seat is at y = 0, her legs hang before it
  sit: change({hip: [0, 0.09, 0], turn: 0, lean: -0.08, twist: 0.05, look: 0.3, nod: -0.06, footL: [0.14, -0.66, 0.42], footR: [-0.13, -0.56, 0.5], footTurnL: 0.15, footTurnR: -0.1, tipL: 0.35, tipR: 0.2,
               handL: [0.3, -0.34, -0.14], handR: [-0.3, -0.34, -0.14], elbowL: [0.4, -0.2, -1], elbowR: [-0.4, -0.2, -1], curlL: 0.3, curlR: 0.3, hasBoard: 0}),
  // lying on her back, described standing: the whole figure is laid down by the scene
  lie: change({hip: [0, 0.93, 0], turn: 0, lean: -0.03, twist: 0, look: 0.14, nod: -0.12, footL: [0.19, 0.04, 0.02], footR: [-0.12, 0.32, 0.26], footTurnL: 0.35, footTurnR: -0.1, tipL: -0.3, tipR: 0.4,
               handL: [0.16, 0.34, -0.14], handR: [-0.5, -0.24, -0.05], elbowL: [1, 0.3, 0.1], elbowR: [-1, -0.3, -0.2], curlL: 0.5, curlR: 0.2, hasBoard: 0}),
};

const out = {};

// The pose `share` of the way from one to the other, into `into`
export function mixPose(from, to, share, into = {...RIDE}) {
  for (const key of Object.keys(RIDE)) {
    const one = from[key];
    if (Array.isArray(one)) into[key] = [mix(one[0], to[key][0], share), mix(one[1], to[key][1], share), mix(one[2], to[key][2], share)];
    else into[key] = mix(one, to[key], share);
  }
  return into;
}

// A move as key poses at shares of its time: [[0, "ride"], [0.2, "crouch"], ...]. Between two keys she eases from one into the next.
export function readMove(keyList, share) {
  let place = 0;
  while (place < keyList.length - 2 && keyList[place + 1][0] <= share) place += 1;
  const [from, to] = [keyList[place], keyList[place + 1]];
  const part = smooth(0, 1, clamp((share - from[0]) / (to[0] - from[0])));
  return mixPose(POSES[from[1]], POSES[to[1]], part, out);
}

// What the beat does to any pose: the knees give and the arms answer
export function addBeat(pose, beat, t, much = 1) {
  const give = beat * much;
  pose.hip = [pose.hip[0], pose.hip[1] - give * 0.07, pose.hip[2]];
  pose.lean += give * 0.09;
  pose.handL = [pose.handL[0], pose.handL[1] + give * 0.07 + Math.sin(t * 2.3) * 0.025, pose.handL[2]];
  pose.handR = [pose.handR[0], pose.handR[1] + give * 0.05 + Math.sin(t * 1.9 + 2) * 0.025, pose.handR[2]];
  pose.nod += give * 0.1;
  return pose;
}
