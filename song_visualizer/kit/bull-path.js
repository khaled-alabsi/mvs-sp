// How far the bull has come at each moment. Between two blows he goes on at a new speed: he prowls, walks, trots, hurries or runs, faster where the
// song is louder, and each blow stops him. The way is worked out once, in small steps, so any moment can be drawn alone.
import {GAITS, strideLong} from "./bull-poses.js";
import {clamp, smooth} from "./song.js";

const STEP = 1 / 120;
const SPEED_UP = 0.7;          // seconds from standing to full speed
const STOPPED = 0.16;          // seconds in which a blow stops him
const CHOICES = [[0.6, ["prowl", "stand", "walk"]], [0.8, ["walk", "trot", "prowl", "haste"]], [9, ["run", "trot", "haste", "walk"]]];

// `stopList`: {t, rest} the blows, in order, and how long each holds him; `levelAt` how loud the song is; `isHeld` true where something else moves him
export function buildPath({stopList, levelAt, isHeld, beatLong, from, to, seconds, random}) {
  const bags = {};
  let last = "";
  const draw = (level) => {
    const [limit, choices] = CHOICES.find(([most]) => level < most);
    if (!bags[limit]?.length) bags[limit] = choices.map((name) => [random(), name]).sort().map(([, name]) => name);
    if (bags[limit][0] === last && bags[limit].length > 1) bags[limit].push(bags[limit].shift());
    last = bags[limit].shift();
    return last;
  };
  const speedOf = Object.fromEntries(Object.entries(GAITS).map(([name, gait]) => [name, strideLong(gait) / (gait.beats * beatLong)]));

  // 1. One way of moving for each time between two blows; a long one is parted, so he changes his speed in it too
  const wayList = [];
  stopList.forEach(({t, rest}, number) => {
    const end = Math.min(stopList[number + 1]?.t ?? to, to);
    let start = t + rest;
    while (end - start > 0.9) {
      const long = end - start > 6 ? (end - start) / 2 : end - start;
      const gait = draw(levelAt(start + 0.2));
      const isStopped = start + long >= end - 0.01 && end < to;        // a blow ends it; else he slows down by himself
      wayList.push({from: start, to: start + long, gait, isStopped});
      start += long;
    }
  });

  // 2. The way itself
  const count = Math.ceil(seconds / STEP) + 2;
  const [xList, phaseList, muchList] = [new Float32Array(count), new Float32Array(count), new Float32Array(count)];
  const gaitList = new Array(count).fill("stand");
  let [x, phase, place] = [0, 0, 0];
  for (let index = 0; index < count; index += 1) {
    const t = index * STEP;
    while (wayList[place] && t > wayList[place].to + STOPPED) place += 1;
    const way = wayList[place];
    let much = 0;
    if (way && way.gait !== "stand" && t >= Math.max(way.from, from)) {
      much = smooth(way.from, way.from + SPEED_UP, t) * (way.isStopped ? smooth(way.to + STOPPED, way.to, t) : smooth(way.to, way.to - 0.6, t));
      if (isHeld(t)) much = 0;
      x += speedOf[way.gait] * much * STEP;
      phase += (speedOf[way.gait] / strideLong(GAITS[way.gait])) * much * STEP;
    }
    xList[index] = x;
    phaseList[index] = phase;
    muchList[index] = much;
    if (way) gaitList[index] = way.gait;
  }
  const read = (list, t) => {
    const at = clamp(t / STEP, 0, count - 1.001);
    const index = Math.floor(at);
    return list[index] + (list[index + 1] - list[index]) * (at - index);
  };

  return {wayList,
    xAt: (t) => read(xList, t),
    at: (t) => ({x: read(xList, t), phase: read(phaseList, t), much: read(muchList, t), gait: gaitList[Math.floor(clamp(t / STEP, 0, count - 1))]}),
    // where a camera on a heavy cart would be: it comes after him softly, so a blow that stops him is seen
    softAt: (t) => [-0.45, -0.3, -0.15, 0, 0.15, 0.3].reduce((sum, late) => sum + read(xList, t + late), 0) / 6,
  };
}
