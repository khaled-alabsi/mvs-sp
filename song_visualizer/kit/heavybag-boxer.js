// The boxer of `heavybag`, who exists only as a shadow: his joints in one flat plane, side view, facing the bag at +x. He stands `STANCE_X` from the middle
// of the room, and his glove meets the bag's leather exactly at the moment of each blow. Everything follows from the time alone.
import {clamp, mix, smooth} from "./song.js";

export const STANCE_X = -0.42;            // where he stands, in metres on the bag's own plane
export const BAG = {x: 0.6, y: 1.36, hang: 3.95, radius: 0.24, half: 0.6};   // the bag's middle at rest, the height it hangs from, its size

const ARM = [0.31, 0.3], LEG = [0.47, 0.47];                  // upper arm and forearm, thigh and shin of a man 1.8 m tall
const WIND_UP = 0.2, STRIKE = 0.085, HOLD = 0.05, BACK = 0.24; // seconds of a blow: the hand goes back, shoots out, rests in the leather, returns
const SWING_TIME = 2.9, SWING_FADE = 0.55;                    // seconds of one swing of a bag on 2.6 m of chain, and how fast the swing dies
const PUSH = 0.062;                                           // how far one full blow turns the bag, in radians

// Each blow: the hand, where it lands (height), how far the body leans in and sinks, and where the hand comes from
const BLOWS = {
  jab: {hand: "lead", y: 1.5, lean: 0.07, sink: 0.01, from: [0.22, 1.46], elbow: -1, force: 0.6},
  cross: {hand: "rear", y: 1.47, lean: 0.17, sink: 0.03, from: [-0.06, 1.44], elbow: -1, force: 1},
  hook: {hand: "lead", y: 1.43, lean: 0.11, sink: 0.04, from: [0.02, 1.32], elbow: 1, force: 0.95},
  body: {hand: "rear", y: 1.07, lean: 0.19, sink: 0.17, from: [-0.1, 1.08], elbow: -1, force: 0.9},
  uppercut: {hand: "rear", y: 1.28, lean: 0.1, sink: 0.09, from: [0.06, 0.86], elbow: -1, force: 1.1},
  low: {hand: "lead", y: 1.02, lean: 0.15, sink: 0.19, from: [0.05, 1.0], elbow: -1, force: 0.75},
};
const COMBOS = [["jab", "cross"], ["jab", "cross", "hook", "cross"], ["jab", "jab", "cross", "hook"], ["low", "uppercut", "hook", "cross"], ["jab", "body", "hook", "uppercut"], ["hook", "body", "hook", "cross"]];

// Two bones from `from` to `to`: where the joint between them lies. `side` says to which side it bends
function bend(from, to, [one, two], side) {
  const dx = to[0] - from[0], dy = to[1] - from[1], far = clamp(Math.hypot(dx, dy), 0.02, (one + two) * 0.999);
  const along = (one * one - two * two + far * far) / (2 * far), off = Math.sqrt(Math.max(0, one * one - along * along)) * side;
  const ux = dx / Math.max(1e-4, Math.hypot(dx, dy)), uy = dy / Math.max(1e-4, Math.hypot(dx, dy));
  return {joint: [from[0] + ux * along - uy * off, from[1] + uy * along + ux * off], end: [from[0] + ux * far, from[1] + uy * far]};
}

// `hitList`: [{t, s}], the beats he strikes on. `isQuietAt(t)` says when he drops his hands
export function buildBoxer(hitList, random, isQuietAt) {
  // 1. A blow for every hit, in combinations that a trained boxer would throw
  const blowList = [];
  let combo = [], turn = 0;
  hitList.forEach((hit, place) => {
    const isFresh = !place || hit.t - hitList[place - 1].t > 0.8;
    if (isFresh || turn >= combo.length) { combo = COMBOS[Math.floor(random() * COMBOS.length)]; turn = 0; }
    const kind = combo[turn];
    turn += 1;
    blowList.push({t: hit.t, s: hit.s, kind, ...BLOWS[kind], twist: random() - 0.5});
  });

  // 2. The bag as a pendulum that every blow pushes on: the swings of all blows added up
  const recentAt = (t, reach) => {
    let last = blowList.length - 1;
    while (last >= 0 && blowList[last].t > t) last -= 1;
    const found = [];
    for (let place = last; place >= 0 && t - blowList[place].t < reach; place -= 1) found.push(blowList[place]);
    return found;
  };
  function bagAt(t) {
    let angle = 0, jolt = 0, sway = 0, twist = 0;
    for (const blow of recentAt(t, 7)) {
      const age = t - blow.t, push = PUSH * blow.force * (0.55 + 0.45 * blow.s), low = clamp((blow.y - 0.7) / 0.9, 0.4, 1);
      const swing = Math.sin((age * 2 * Math.PI) / SWING_TIME) * Math.exp(-age * SWING_FADE);
      angle += push * swing * low;
      sway += push * 0.7 * blow.twist * Math.sin(age * 2.6) * Math.exp(-age * 0.8);
      twist += blow.twist * 0.5 * Math.sin(age * 1.7) * Math.exp(-age * 0.7);
      jolt += push * 0.3 * Math.sin(age * 34) * Math.exp(-age * 8);
    }
    return {angle: angle + jolt, sway, twist};
  }
  // where the leather is on his side, at a height, in the plane he stands in
  const faceAt = (t, y) => BAG.x + Math.sin(bagAt(t).angle) * (BAG.hang - y) - BAG.radius;

  // 3. His body at a moment
  function poseAt(t) {
    const near = blowList.filter((blow) => t > blow.t - WIND_UP - 0.02 && t < blow.t + HOLD + BACK);
    const quiet = isQuietAt(t), beat = recentAt(t, 1)[0], bounce = Math.sin(t * 5.6) * 0.012 + (beat ? Math.exp(-(t - beat.t) * 9) * 0.02 : 0);
    let lean = 0, sink = 0;
    const hands = {lead: [mix(0.33, 0.2, quiet), mix(1.5, 1.02, quiet) + bounce], rear: [mix(0.19, 0.02, quiet), mix(1.47, 0.98, quiet) + bounce]};
    const elbows = {lead: -1, rear: -1}, turnOf = {lead: 0, rear: 0};
    for (const blow of near) {
      const age = t - blow.t;
      const wind = smooth(-WIND_UP, -STRIKE, age) * (1 - smooth(-STRIKE, 0, age));
      const strike = age < 0 ? clamp((age + STRIKE) / STRIKE) ** 2 : 1 - smooth(HOLD, HOLD + BACK, age);
      const target = [faceAt(Math.min(t, blow.t + HOLD), blow.y) - STANCE_X - 0.045, blow.y], hand = hands[blow.hand];
      hands[blow.hand] = [0, 1].map((axis) => mix(mix(hand[axis], blow.from[axis], wind), target[axis], strike));
      if (blow.elbow > 0) hands[blow.hand][1] += Math.sin(clamp(strike) * Math.PI) * 0.07;
      elbows[blow.hand] = blow.elbow > 0 && strike + wind > 0.05 ? mix(-1, 0.85, Math.max(strike, wind)) : elbows[blow.hand];
      turnOf[blow.hand] = Math.max(turnOf[blow.hand], strike);
      lean += blow.lean * (strike - wind * 0.45);
      sink += blow.sink * Math.max(strike, wind);
    }
    lean = clamp(lean, -0.1, 0.24);
    sink = clamp(sink, 0, 0.22);

    const rise = bounce * 0.8 - sink;
    const hip = [lean * 0.35 - 0.02, 0.95 + rise], neck = [0.05 + lean, 1.47 + rise * 1.25 - lean * 0.12];
    const head = [neck[0] + 0.045 + lean * 0.12, neck[1] + 0.165 - quiet * 0.015];
    const shoulders = {lead: [neck[0] + 0.06 + turnOf.lead * 0.09 - turnOf.rear * 0.12, neck[1] - 0.065], rear: [neck[0] - 0.08 + turnOf.rear * 0.19 - turnOf.lead * 0.04, neck[1] - 0.06]};
    const feet = {lead: [0.27, 0.05], rear: [-0.31 + turnOf.rear * 0.03, 0.07 + turnOf.rear * 0.03]};
    const arm = {}, leg = {};
    for (const side of ["lead", "rear"]) {
      arm[side] = bend(shoulders[side], hands[side], ARM, elbows[side]);
      leg[side] = bend([hip[0] + (side === "lead" ? 0.05 : -0.05), hip[1] - 0.04], feet[side], LEG, 1);
    }
    const at = ([x, y]) => [x + STANCE_X, y];
    return [head, neck, hip, shoulders.lead, arm.lead.joint, arm.lead.end, shoulders.rear, arm.rear.joint, arm.rear.end,
            leg.lead.joint, leg.lead.end, leg.rear.joint, leg.rear.end].map(at);
  }

  // The last blows, for the dents they leave in the leather: [{height, age, force}]
  const dentsAt = (t) => recentAt(t, 1.6).slice(0, 3).map((blow) => ({y: blow.y, age: t - blow.t, force: blow.force * (0.5 + 0.5 * blow.s)}));

  return {blowList, bagAt, faceAt, poseAt, dentsAt};
}
