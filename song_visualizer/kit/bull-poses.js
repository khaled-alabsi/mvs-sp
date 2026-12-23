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

// Head up and mouth wide
export const roarPose = (much, t = 0) => ({neck: 0.3 * much, head: 0.34 * much, jaw: 0.34 * much, pitch: 0.035 * much, tail: 0.75 * much, breath: much,
                                           turn: Math.sin(t * 9) * 0.04 * much, legs: LEGS.map(([a], number) => [number < 2 ? 0.09 * much : -0.09 * much, 0, 0.05 * much])});

// Legs braced wide over a tearing earth, head low, the horns set against it
export const holdPose = (much, shake = 0) => ({y: -0.45 * much, neck: -0.28 * much, head: -0.14 * much + shake * 0.04, jaw: 0.12 * much, tail: 0.8 * much, turn: shake * 0.05, breath: much,
                                               legs: [[0.14, 0.1, 0.36], [0.14, 0.1, 0.36], [-0.14, 0.08, 0.34], [-0.14, 0.08, 0.34]].map((leg) => leg.map((part) => part * much))});

export const POSES = {stand: standPose(0), stamp: stampPose(1), hit: hitPose(1), charge: chargePose(0.05), roar: roarPose(1)};
