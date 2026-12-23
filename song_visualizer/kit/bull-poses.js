// How the bull stands, stamps, takes a hit, gallops, roars and holds the earth: each gives the numbers `pose` of bull-body.js takes.
// Legs in order front left, front right, rear left, rear right, each [swing, bend, spread].
const LEGS = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];

// Blends two poses; a number the other lacks counts as 0
export function blendPose(from, to, share) {
  if (share <= 0) return from;
  const out = {};
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (key === "legs") out.legs = LEGS.map((_, leg) => [0, 1, 2].map((part) => (from.legs?.[leg]?.[part] ?? 0) * (1 - share) + (to.legs?.[leg]?.[part] ?? 0) * share));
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
export const hitPose = (force, from = 1) => ({z: -from * 0.55 * force, roll: -from * 0.035 * force, x: -0.25 * force, y: -0.12 * force, turn: from * 0.3 * force,
                                              neck: 0.12 * force, head: 0.2 * force, tilt: from * 0.14 * force, jaw: 0.25 * force, tail: 0.6 * force,
                                              legs: [[0.07, 0.05, 0.06], [0.07, 0.05, 0.03], [-0.07, 0.05, 0.06], [-0.07, 0.05, 0.03]].map((leg) => leg.map((part) => part * force))});

// One stride of the gallop for each whole step of `phase`
export function chargePose(phase) {
  const turn = phase * Math.PI * 2;
  const leg = (late, reach) => [Math.sin(turn + late) * reach, Math.max(0, Math.cos(turn + late)) * 1.15, 0];

  return {y: 0.45 * Math.max(0, Math.sin(turn + 1.2)) - 0.1, pitch: Math.sin(turn + 0.6) * 0.075, neck: -0.34 - Math.sin(turn) * 0.05, head: -0.2, jaw: 0.14, tail: 1.0 + Math.sin(turn) * 0.25,
          legs: [leg(0, 0.62), leg(0.7, 0.62), leg(3.3, 0.52), leg(4.0, 0.52)]};
}

// Head up and mouth wide
export const roarPose = (much, t = 0) => ({neck: 0.26 * much, head: 0.36 * much, jaw: 0.62 * much, pitch: 0.035 * much, tail: 0.75 * much, breath: much,
                                           turn: Math.sin(t * 9) * 0.04 * much, legs: LEGS.map(([a], number) => [number < 2 ? 0.09 * much : -0.09 * much, 0, 0.05 * much])});

// Legs braced wide over a tearing earth, head low, the horns set against it
export const holdPose = (much, shake = 0) => ({y: -0.45 * much, neck: -0.42 * much, head: -0.22 * much + shake * 0.04, jaw: 0.12 * much, tail: 0.8 * much, turn: shake * 0.05, breath: much,
                                               legs: [[0.14, 0.1, 0.36], [0.14, 0.1, 0.36], [-0.14, 0.08, 0.34], [-0.14, 0.08, 0.34]].map((leg) => leg.map((part) => part * much))});

export const POSES = {stand: standPose(0), stamp: stampPose(1), hit: hitPose(1), charge: chargePose(0.05), roar: roarPose(1)};
