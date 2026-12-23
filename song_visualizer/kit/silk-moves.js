// How the two silks behave: where the spine of each lies in each pose. 0 is the rose one (the woman), 1 the midnight one (the man).
// A spot is [x, y, z, width, turn]. Who sings unrolls wider; who listens only breathes.
import {SPOTS} from "./silk-cloth.js";
import {CHAIR_TOP, WINDOW_FLOOR} from "./silk-garden.js";
import {clamp, mix, smooth} from "./song.js";

const along = (read) => Array.from({length: SPOTS}, (_, place) => read(place / (SPOTS - 1), place));
const taper = (u) => 0.22 + 0.78 * Math.sin(Math.PI * (0.08 + 0.84 * u)) ** 0.8;
const {sin, cos, PI} = Math;

// `way`: the time that drives the slow motion of this silk
const POSES = {
  // Two long waves that pass each other
  pair: (who, way) => along((u) => (who === 0
    ? [-13 + u * 25, 2.4 + 2.6 * sin(u * 5.4 - way * 0.42) - u * 0.8, 1.8 * sin(u * 4.2 + way * 0.31), 5 * taper(u), 0.75 * sin(u * 4.5 - way * 0.3)]
    : [13 - u * 25, -1.2 + 2.3 * sin(u * 4.8 - way * 0.37 + 2.4) + u * 1.4, -1.6 + 1.8 * cos(u * 3.6 + way * 0.27), 4.8 * taper(u), 0.8 * sin(u * 3.8 - way * 0.26 + 2)])),
  // She waits, he circles her
  circle: (who, way) => along((u) => {
    if (who === 0) return [1.7 * sin(u * 5 - way * 0.35), 8 - u * 13.5, 0.9 * cos(u * 4 + way * 0.3), 5 * taper(u), 0.9 * sin(u * 3 - way * 0.22)];
    const turn = u * PI * 1.7 + way * 0.3;
    const far = 7.5 - u * 2;
    return [cos(turn) * far, 4.5 - u * 8 + sin(turn * 0.8) * 1.4, sin(turn) * far * 0.62, 3.8 * taper(u), 0.5 + 0.5 * sin(u * 4 + way * 0.2)];
  }),
  // She lays herself over his edge like an arm
  drape: (who, way) => {
    if (who === 1) return along((u) => [-13 + u * 26, -2.2 + 1.3 * sin(u * 3.4 - way * 0.3) + (u - 0.5) * 2.4, sin(u * 5 + way * 0.25), 5.2 * taper(u), 0.4 * sin(u * 3 - way * 0.2)]);
    const line = [[-13, 7.5, -3], [-9.5, 7.2, -2.4], [-6, 5.8, -1.5], [-3.2, 3.7, -0.4], [-1.2, 1.6, 0.9], [0.6, 0.1, 2], [2.4, -1.4, 2.5], [4.4, -2.6, 2.3], [6.4, -3.1, 1.6], [8.4, -2.5, 0.8], [10.4, -1.2, 0], [12.5, 0.4, -0.8]];
    return along((u, place) => [line[place][0] + 0.4 * sin(way * 0.4 + place), line[place][1] + 0.7 * sin(way * 0.5 - place * 0.6), line[place][2], 4.4 * taper(u), 0.55 * sin(u * 4 - way * 0.25 + 1)]);
  },
  // Both hang from above and their lower ends find each other
  hang: (who, way) => along((u) => {
    const side = who === 0 ? -1 : 1;
    const near = 0.5 + 0.5 * sin(way * 0.33);
    return [side * (5.6 - u * u * (4 + near * 1.6)) + 1.2 * sin(u * 5 - way * 0.4 + who * 2) * u, 11 - u * 15.5, (who ? -0.8 : 0.8) + 1.3 * sin(u * 4.4 - way * 0.35 + who) * u,
            4.3 * (0.35 + 0.65 * sin(PI * (0.1 + 0.8 * u))), side * (0.3 + 0.8 * sin(u * 3.4 - way * 0.28))];
  }),
  // A fold to fly through: both wind round the way of the eye
  tunnel: (who, way) => along((u) => {
    const turn = u * PI * 2.6 + who * PI + way * 0.16;
    const far = 4.6 + 0.6 * sin(u * 7 - way * 0.4);
    return [cos(turn) * far, sin(turn) * far, 12 - u * 30, 4.2 * (0.5 + 0.5 * taper(u)), 1.45];
  }),
  // At the end both lie over the back of one chair
  chair: (who) => {
    const x = who === 0 ? -1.25 : 1.3;
    const top = CHAIR_TOP + 0.55 + who * 0.06;
    const line = [[-0.5, WINDOW_FLOOR + 1.1, -2.7], [-0.2, -3.4, -2.3], [0, -1.4, -2], [0, top - 0.25, -1.95], [0, top, -1.45], [0, top - 0.4, -0.85], [0.1, -1.6, -0.75], [0.1, -2.35, 0.1],
                  [0.2, -2.35, 1.7], [0.35, -3, 3], [0.7, -5.2, 3.3], [1.4, WINDOW_FLOOR + 0.12, 5]];
    const swing = who === 0 ? -1 : 1;
    return along((u, place) => [x + swing * (line[place][0] + (place > 8 ? (place - 8) * 0.55 : 0) + (place < 2 ? 0.8 : 0)), line[place][1], line[place][2] + who * 0.05,
                                (place > 2 && place < 8 ? 3.1 : 3.9) * (0.6 + 0.4 * sin(PI * (0.1 + 0.8 * u))), swing * 0.08]);
  },
};

// A tall picture stands the wide poses up
const stand = (pose, spot) => {
  if (pose === "chair" || pose === "tunnel") return spot;
  const [x, y, z, width, turn] = spot;
  if (pose === "hang" || pose === "circle") return [x * 0.72, y * 1.15 + 0.5, z, width, turn];
  const lean = 1.12;
  return [(x * cos(lean) - y * sin(lean)) * 0.82, (x * sin(lean) + y * cos(lean)) * 0.98 + 0.8, z, width * 0.95, turn];
};

// `voice`: 0 listens to 1 sings. `lift` raises the pose, `shift` moves it away or aside
export function readPose(pose, who, {now, voice, kick, beat, tall, lift = 0, shift = [0, 0], size = 1, floor = -1e3}) {
  const way = now + who * 3.1;
  const isStill = pose === "chair";
  const breath = sin(now * 1.15 + who * 2);
  const wide = isStill ? 1 : 0.8 + 0.3 * voice + 0.025 * breath * (1 - voice);
  const spots = POSES[pose](who, way).map((spot) => {
    const [x, y, z, width, turn] = tall ? stand(pose, spot) : spot;
    // Over a floor or a water the cloth bends up softly and never dips into it
    const high = y * size + lift;
    const over = floor + 1.9;
    return [x * size + shift[0], isStill || high >= over + 1.4 ? high : over + 1.4 * Math.exp((high - over - 1.4) / 1.4), z * size + shift[1], width * wide * size, turn];
  });

  return {spots, level: isStill ? 1 : 0, wave: isStill ? 0.02 : 0.14 + voice * 0.34 + kick * 0.05, fold: isStill ? 0.36 : 0.66, curl: isStill ? 0.2 : 0.8,
          belly: isStill ? beat * 0.03 : kick * 0.45 + beat * 0.3 * (0.4 + voice), glow: voice * (0.06 + beat * 0.16), widest: 5 * size};
}

const CLEAR = 2.6;            // between the two spines where they lie over each other: the room their folds and waves need
const SAMPLES = 44;

// The lines across a cloth, as its shader lays them: from one edge to the other at places along its spine
function crossLines(spots) {
  return Array.from({length: SAMPLES}, (_, number) => {
    const share = number / (SAMPLES - 1);
    const [before, after, middle] = [spotAt(spots, Math.max(0, share - 0.02)), spotAt(spots, Math.min(1, share + 0.02)), spotAt(spots, share)];
    const way = after.map((value, axis) => value - before[axis]);
    const long = Math.hypot(...way) || 1;
    const [ax, ay, az] = way.map((value) => value / long);
    const flat = Math.hypot(ax, ay) || 1;
    const side = [-ay / flat, ax / flat, 0];
    const front = [ay * side[2] - az * side[1], az * side[0] - ax * side[2], ax * side[1] - ay * side[0]];
    const [width, turn] = [3, 4].map((part) => {
      const at = share * (SPOTS - 1);
      const one = Math.min(SPOTS - 2, Math.floor(at));
      return mix(spots[one][part], spots[one + 1][part], at - one);
    });
    const half = side.map((value, axis) => (value * cos(turn) + front[axis] * sin(turn)) * width * 0.5);
    return {share, middle, half};
  });
}

// Where the two cloths lie over each other, one bends to the front and the other to the back, so neither passes through.
// `frontAt(z)`: 1 where the rose one belongs in front of the midnight one, -1 where behind, by how deep the midnight one lies there
export function keepApart(rose, blue, frontAt) {
  const [lineList, otherList] = [crossLines(rose), crossLines(blue)];
  // Forward and back are gathered apart and then added, so the strongest of one never takes over from the other in a jump
  const pushList = [0, 1].map(() => ({ahead: new Float64Array(SPOTS), back: new Float64Array(SPOTS)}));
  for (const one of lineList) {
    for (const two of otherList) {
      if (Math.hypot(one.middle[0] - two.middle[0], one.middle[1] - two.middle[1]) > 9) continue;
      // The nearest places of the two cross lines, seen from the front
      let [best, share_, depthOne, depthTwo] = [1e9, 0, 0, 0];
      for (let across = -1; across <= 1; across += 0.25) {
        const [x, y, z] = one.middle.map((value, axis) => value + one.half[axis] * across);
        const [hx, hy, hz] = two.half;
        const at = clamp(((x - two.middle[0]) * hx + (y - two.middle[1]) * hy) / (hx * hx + hy * hy || 1), -1, 1);
        const far = Math.hypot(x - two.middle[0] - hx * at, y - two.middle[1] - hy * at);
        best = Math.min(best, far);
        // The depths are those of the places near each other, the nearer the more: no one place is picked
        const near = Math.exp(-far * 2.5);
        share_ += near;
        depthOne += near * z;
        depthTwo += near * (two.middle[2] + hz * at);
      }
      const weight = smooth(3.2, 0.6, best);
      if (!weight) continue;
      const side = frontAt(two.middle[2]);
      const need = Math.max(0, CLEAR - side * ((depthOne - depthTwo) / share_)) * weight * side;
      for (const [push, share] of [[pushList[0], one.share], [pushList[1], two.share]]) {
        for (let place = 0; place < SPOTS; place += 1) {
          const reach = need * smooth(2.4, 0.5, Math.abs(share * (SPOTS - 1) - place));
          push.ahead[place] = Math.max(push.ahead[place], reach);
          push.back[place] = Math.min(push.back[place], reach);
        }
      }
    }
  }
  rose.forEach((spot, place) => { spot[2] += (pushList[0].ahead[place] + pushList[0].back[place]) * 0.55; });
  blue.forEach((spot, place) => { spot[2] -= (pushList[1].ahead[place] + pushList[1].back[place]) * 0.55; });
}

// The upper hem at a share of the length, where a close look is turned
export function hemAt(spots, share) {
  const line = crossLines(spots)[Math.round(share * (SAMPLES - 1))];
  const side = line.half[1] < 0 ? -0.8 : 0.8;
  return line.middle.map((value, axis) => value + line.half[axis] * side);
}

// The place on the spine at a share of its length
export function spotAt(spots, share) {
  const at = share * (SPOTS - 1);
  const one = Math.min(SPOTS - 2, Math.floor(at));
  return [0, 1, 2].map((axis) => spots[one][axis] + (spots[one + 1][axis] - spots[one][axis]) * (at - one));
}
