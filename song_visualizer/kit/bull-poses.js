// How the bull stands, stamps, takes a hit, gallops, roars and holds the earth: each gives the numbers `pose` of bull-body.js takes.
// Legs in order front left, front right, rear left, rear right, each [swing, bend, spread].
const LEGS = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];

// Blends two poses; a number the other lacks counts as 0
export function blendPose(from, to, share) {
  if (share <= 0) return from;
  const out = {};
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (key === "legs") out.legs = LEGS.map((_, leg) => [0, 1, 2, 3].map((part) =>(from.legs?.[leg]?.[part] ?? 0) * (1 - share) + (to.legs?.[leg]?.[part] ?? 0) * share));
    else out[key] = (from[key] ?? 0) * (1 - share) + (to[key] ?? 0) * share;
  }

  return out;
}

export const standPose = (t = 0) => ({neck: Math.sin(t * 0.7) * 0.025, head: -0.04 + Math.sin(t * 0.9 + 1) * 0.03, turn: Math.sin(t * 0.37) * 0.08,
                                      tail: Math.sin(t * 1.1) * 0.06, tailSide: Math.sin(t * 0.8) * 0.3, breath: 0.5 + 0.5 * Math.sin(t * 1.5), jaw: 0.02, legs: LEGS});

// One front leg scrapes the ground: `lift` 0 to 1
export const stampPose = (lift, side = 0) => ({neck: -0.14 * lift, head: -0.16 * lift, pitch: 0.012 * lift,
                                               legs: LEGS.map((leg, number) => (number === side ? [0.55 * lift, 1.1 * lift, 0] : leg))});

// Struck from the side `from` (1: from +z): he gives way, sinks into his legs, throws the head, and stands
export const hitPose = (force, from = 1) => ({roll: -from * 0.022 * force, y: -0.14 * force, turn: from * 0.3 * force,        // his hooves stay where they stand
                                              neck: 0.12 * force, head: 0.2 * force, tilt: from * 0.14 * force, jaw: 0, tail: 0.6 * force,
                                              legs: [[0.02, 0.08, 0], [0.02, 0.08, 0], [-0.02, 0.08, 0], [-0.02, 0.08, 0]].map((leg) => leg.map((part) => part * force))});

export const REACH = 0.42;          // how far a leg swings each way in the gallop, in radians
export const LEG_LONG = 7.4;        // from the joint a leg swings at down to the ground

// One stride of the gallop for each whole step of `phase`. A hoof touches down when the phase passes its own start, moves evenly back
// under him while it stands (half the stride), then folds and swings forward.
export function chargePose(phase) {
  const leg = (start) => {
    const at = (((phase - start) % 1) + 1) % 1;
    if (at < 0.5) {
      const swing = Math.asin(Math.sin(REACH) * (1 - 4 * at));
      return [swing, 0, 0, LEG_LONG * (1 - Math.cos(swing))];
    }
    const share = (at - 0.5) * 2;
    const swing = -REACH * Math.cos(share * Math.PI);
    return [swing, Math.sin(share * Math.PI) * 1.15, 0, LEG_LONG * (1 - Math.cos(swing))];
  };
  const turn = phase * Math.PI * 2;

  return {y: 0, pitch: Math.sin(turn * 2) * 0.018, neck: -0.2 - Math.sin(turn) * 0.05, head: -0.1, jaw: 0.14, tail: 1.0 + Math.sin(turn) * 0.25,
          legs: [leg(0), leg(0.09), leg(0.5), leg(0.59)]};
}

export const WALK_REACH = 0.2;      // how far a leg swings each way at a walk
export const WALK_STANCE = 0.72;    // the share of a stride in which a hoof stands

// One stride of a slow prowling walk for each whole step of `phase`: rear left, front left, rear right, front right. While a
// hoof stands it moves back under him at one even speed, so it holds its place on the ground when he moves on at that speed.
export function walkPose(phase) {
  const leg = (start) => {
    const at = (((phase - start) % 1) + 1) % 1;
    let swing, bend = 0;
    if (at < WALK_STANCE) swing = Math.asin(Math.sin(WALK_REACH) * (1 - (2 * at) / WALK_STANCE));
    else {
      const share = (at - WALK_STANCE) / (1 - WALK_STANCE);
      swing = -WALK_REACH * Math.cos(share * Math.PI);
      bend = Math.sqrt(Math.max(0, Math.sin(share * Math.PI))) * 0.75;       // the hoof leaves and meets the ground at once
    }
    return [swing, bend, 0, LEG_LONG * (1 - Math.cos(swing))];
  };
  const turn = phase * Math.PI * 4;

  return {neck: -0.1 + Math.sin(turn) * 0.025, head: -0.04, turn: Math.sin(phase * Math.PI * 2) * 0.05, tail: 0.1, tailSide: Math.sin(phase * Math.PI * 2) * 0.35, breath: 0.5,
          legs: [leg(0.25), leg(0.75), leg(0), leg(0.5)]};
}

// The ways he moves over the plain. `beats`: beats a stride; `reach`: how far a leg swings; `stance`: the share of a stride a hoof stands;
// `starts`: when each hoof comes down. The speed follows from them, so a hoof that stands never slips.
const WALK_ORDER = [0.25, 0.75, 0, 0.5];
const TROT_ORDER = [0, 0.5, 0.5, 0];
export const GAITS = {
  prowl: {beats: 8, reach: 0.2, stance: 0.72, starts: WALK_ORDER, fold: 0.75, low: -0.16},
  walk: {beats: 4, reach: 0.27, stance: 0.64, starts: WALK_ORDER, fold: 0.85, low: -0.06},
  trot: {beats: 4, reach: 0.34, stance: 0.5, starts: TROT_ORDER, fold: 1.05, low: -0.1},
  haste: {beats: 2, reach: 0.34, stance: 0.5, starts: TROT_ORDER, fold: 1.1, low: -0.14},
  run: {beats: 2, reach: REACH, stance: 0.5},
};
export const strideLong = ({reach, stance}) => (2 * LEG_LONG * Math.sin(reach)) / stance;

export function gaitPose(name, phase) {
  if (name === "run") return chargePose(phase);
  const {reach, stance, starts, fold, low} = GAITS[name];
  const legs = starts.map((start) => {
    const at = (((phase - start) % 1) + 1) % 1;
    if (at < stance) {
      const swing = Math.asin(Math.sin(reach) * (1 - (2 * at) / stance));
      return [swing, 0, 0, LEG_LONG * (1 - Math.cos(swing))];
    }
    const share = (at - stance) / (1 - stance);
    const swing = -reach * Math.cos(share * Math.PI);
    return [swing, Math.sqrt(Math.max(0, Math.sin(share * Math.PI))) * fold, 0, LEG_LONG * (1 - Math.cos(swing))];
  });
  const turn = phase * Math.PI * 4;        // two steps a stride: the shoulders sink as a pair of hooves takes the weight
  const heavy = reach * 0.6;

  return {y: -Math.abs(Math.sin(turn / 2)) * heavy, neck: low + Math.sin(turn) * 0.05, head: -0.05, roll: Math.sin(turn / 2) * heavy * 0.12, pitch: Math.sin(turn) * heavy * 0.06,
          turn: Math.sin(turn / 2) * 0.05, tail: reach, tailSide: Math.sin(turn / 2) * 0.35, breath: 0.6, legs};
}

// A heavy blow from the side `from` throws him: for a moment all stands still, then he is flung aside on the hooves of the far side, crashes
// down on all four, sinks, and works his way back. `power` 1 is a rock, 3 the wrecking ball.
export const HOLD_S = 0.07;
export function knockPose(age, power, from) {
  const since = Math.max(0, age - HOLD_S);
  const out = 1 - Math.exp(-since * 9);
  const back = 1 - smoothShare((age - 1.0) / 1.5);
  const up = Math.sin(Math.min(1, since / 0.5) * Math.PI) * (since < 0.5 ? 1 : 0);        // the hooves on the struck side leave the ground
  const land = since > 0.5 ? Math.exp(-(since - 0.5) * 4.5) : 0;                              // and come down with all his weight
  const roll = -from * (0.03 + 0.05 * power) * up;
  const near = from > 0 ? 0 : 1;

  return {z: -from * 0.95 * power * out * back, yaw: from * 0.045 * power * out * back, roll, y: Math.abs(roll) * 2.2 - (0.12 + 0.22 * power) * land,
          neck: 0.12 * power * up - 0.12 * power * land, head: 0.16 * power * up - 0.05 * power * land, turn: -from * 0.16 * power * out * Math.exp(-since * 2.2), tilt: from * 0.1 * power * up,
          tail: 0.4 * power * Math.exp(-since * 2), jaw: 0.16 + 0.08 * power * up,
          legs: [0, 1, 2, 3].map((leg) => (leg % 2 === near ? [(leg < 2 ? 0.16 : -0.14) * up, 0.42 * up * Math.min(power, 2.4), 0.12 * up] : [0, 0.16 * land, 0.05 * power * out * back]))};
}
const smoothShare = (share) => { const x = Math.min(1, Math.max(0, share)); return x * x * (3 - 2 * x); };

// He meets a blow himself: the head goes down and back, and the horns hook up through it on the beat
export function hookPose(age, from) {
  const wind = age < 0 ? smoothShare((age + 0.9) / 0.7) : Math.exp(-age * 30);
  const lift = age < 0 ? 0 : Math.min(1, age / 0.09) * Math.exp(-Math.max(0, age - 0.12) * 2.6);
  return {neck: -0.34 * wind + 0.5 * lift, head: -0.3 * wind + 0.42 * lift, turn: from * (0.32 * wind + 0.2 * lift), tilt: from * 0.2 * lift, pitch: -0.05 * wind + 0.075 * lift, y: -0.55 * wind + 0.1 * lift,
          jaw: 0.3 * lift, tail: 0.6 * lift};
}

// Head up and mouth wide
export const roarPose = (much, t = 0) => ({neck: 0.3 * much, head: 0.34 * much, jaw: 0.34 * much, pitch: 0.035 * much, tail: 0.75 * much, breath: much,
                                           turn: Math.sin(t * 9) * 0.04 * much, legs: LEGS.map(([a], number) => [number < 2 ? 0.09 * much : -0.09 * much, 0, 0.05 * much])});

// Legs braced wide over a tearing earth, head low, the horns set against it
export const holdPose = (much, shake = 0) => ({y: -0.45 * much, neck: -0.28 * much, head: -0.14 * much + shake * 0.04, jaw: 0.12 * much, tail: 0.8 * much, turn: shake * 0.05, breath: much,
                                               legs: [[0.14, 0.1, 0.36], [0.14, 0.1, 0.36], [-0.14, 0.08, 0.34], [-0.14, 0.08, 0.34]].map((leg) => leg.map((part) => part * much))});

export const POSES = {stand: standPose(0), stamp: stampPose(1), hit: hitPose(1), charge: chargePose(0.05), roar: roarPose(1)};
