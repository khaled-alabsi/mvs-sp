// The hill of the effect `downhill`: a road like a dropped ribbon that only goes down. How far the car has come is a function of the time,
// the bends lie where the first beat of a bar is, and each part of the song has its own land. Every place is a formula, so any moment can be drawn.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

export const HALF_ROAD = 3.6;
const STEP = 1;                     // m between the samples of the road
const RATE = 60;                    // samples a second of the way travelled
// town in the morning, fields at noon, snow mountain, coast in the evening, city of lamps at night, the beach at the end
export const LANDS = ["town", "fields", "snow", "coast", "night", "beach"];
const SLOPES = [0.15, 0.12, 0.2, 0.11, 0.16, 0];

export function buildCourse(song, pulseList, {starts, breath, end}) {
  // 1. How far the car has come at each moment: fast where the song is loud, rolling in the breath, stopping at the end
  const travel = [0];
  for (let step = 1; step <= (song.seconds + 4) * RATE; step += 1) {
    const t = step / RATE;
    let speed = 9 + 25 * clamp(song.read(song.intensity, t)) ** 1.2;
    if (breath) speed = mix(speed, 7, smooth(breath.from - 0.4, breath.from + 0.8, t) * smooth(breath.to + 0.3, breath.to - 0.6, t));
    speed *= smooth(end.stop, end.from, t) ** 0.8;
    travel.push(travel.at(-1) + speed / RATE);
  }
  const wayAt = (t) => {
    const at = clamp(t * RATE, 0, travel.length - 2);
    const low = Math.floor(at);
    return mix(travel[low], travel[low + 1], at - low) + Math.min(0, t) * 12;
  };

  // 2. Where the bends, the jumps and the lands lie, in metres
  const landFrom = [...starts, end.from].map((t, number) => (number ? wayAt(t) : -200));
  const barList = pulseList.filter((_, number) => number % 4 === 0).map((pulse) => wayAt(pulse.t));
  const turnList = [];
  barList.forEach((s, number) => {
    if (turnList.length && s - turnList.at(-1).s < 26) return;
    const half = turnList.length % 2 ? -1 : 1;
    turnList.push({s, by: half * (number % 3 === 0 ? 0.95 : 0.55) * (turnList.length ? 1 : 0.5)});
  });
  const jumpList = [];
  // each kicker ends where the car is on a beat, so every small jump leaves the road with the music
  const beatNear = (t) => pulseList.reduce((best, one) => (Math.abs(one.t - t) < Math.abs(best - t) ? one.t : best), pulseList[0].t);
  for (const part of song.parts) if (part.t > 8 && part.t < end.from - 6 && (!jumpList.length || wayAt(part.t) - jumpList.at(-1) > 120)) jumpList.push(wayAt(beatNear(part.t)));

  // 3. The road itself, walked metre by metre
  const count = Math.ceil((travel.at(-1) + 320) / STEP);
  const FIRST = -80;
  const samples = [];
  let [x, y, z] = [0, 0, -FIRST];
  for (let number = 0; number <= count; number += 1) {
    const s = FIRST + number * STEP;
    const land = Math.max(0, landFrom.findLastIndex((from) => from <= s));
    let heading = 0;
    for (const turn of turnList) if (s > turn.s - 11) heading += turn.by * smooth(turn.s - 11, turn.s + 11, s);
    heading = heading * (1 - smooth(landFrom.at(-1) - 30, landFrom.at(-1) + 10, s)) - 0.12;
    let slope = 0;
    for (let other = 0; other < LANDS.length; other += 1) {
      const from = other ? landFrom[other] : -1e9;
      const to = landFrom[other + 1] ?? 1e9;
      slope += SLOPES[other] * smooth(from - 14, from + 14, s) * (1 - smooth(to - 14, to + 14, s));
    }
    samples.push({x, y, z, heading, land, slope});
    x += Math.sin(heading) * STEP;
    z -= Math.cos(heading) * STEP;
    y -= slope * STEP;
  }
  // a jump is a little kicker and then a drop
  const hump = (s) => jumpList.reduce((sum, at) => sum + (s < at ? 1.1 * smooth(at - 9, at, s) : 0) - 3.2 * smooth(at, at + 5, s), 0);

  // the road at `s`: its middle, which way it runs, its right side, its lean and its land
  const read = (s, into = {pos: new THREE.Vector3(), ahead: new THREE.Vector3(), side: new THREE.Vector3()}) => {
    const at = clamp((s - FIRST) / STEP, 0, samples.length - 2);
    const low = Math.floor(at);
    const share = at - low;
    const [a, b] = [samples[low], samples[low + 1]];
    const heading = mix(a.heading, b.heading, share);
    into.pos.set(mix(a.x, b.x, share), mix(a.y, b.y, share) + hump(s), mix(a.z, b.z, share));
    into.ahead.set(Math.sin(heading), -mix(a.slope, b.slope, share), -Math.cos(heading)).normalize();
    into.side.set(Math.cos(heading), 0, Math.sin(heading));
    into.heading = heading;
    into.turn = (samples[Math.min(low + 6, samples.length - 1)].heading - samples[Math.max(0, low - 6)].heading) / 12;
    into.land = a.land;
    return into;
  };
  // the place `off` metres to the side of the road at `s` and `up` above it
  const spot = (s, off, up = 0, into = new THREE.Vector3()) => {
    const here = read(s);
    return into.copy(here.pos).addScaledVector(here.side, off).setY(here.pos.y + up);
  };
  return {read, spot, wayAt, landFrom, jumpList, turnList, length: travel.at(-1), first: FIRST};
}

// Pieces of road where the ground is not the usual one: {from, to, deep, edge} in metres. Past `edge` from the road's middle the ground
// lies `deep` lower (over roofs, under the ski jump); the sea's side of the beach falls a little too
const pits = [];
export function setPits(list) {
  pits.length = 0;
  pits.push(...list);
}

// How the ground lies beside the road: flat at the verge, then rolling away, falling more on one side than on the other
export function groundAt(s, off) {
  const far = Math.max(0, Math.abs(off) - HALF_ROAD - 1.2);
  const roll = Math.sin(s * 0.021 + off * 0.09) * 1.4 + Math.sin(s * 0.047 - off * 0.043 + 2) * 0.9;
  const lie = (off < 0 ? 0.16 : -0.2) * far + Math.sin(s * 0.008 + (off < 0 ? 1 : 4)) * far * 0.12;
  let high = -0.12 + (lie + roll) * smooth(0, 16, far);
  for (const {from, to, deep, edge, half = 0} of pits) {
    if (s < from - 6 || s > to + 6 || (half && off * half < 0)) continue;
    const much = smooth(from - 5, from + 3, s) * smooth(to + 5, to - 3, s) * smooth(edge, edge + 0.9, Math.abs(off));
    high = mix(high, -deep + (half ? 0 : roll * 0.5), much);
  }
  return high;
}
