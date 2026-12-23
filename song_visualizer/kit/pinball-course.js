// The table of the effect `pinball`, in its own flat measure (x across, z along, the player's end at +z), and the car's way over it.
// Five quarters lie one behind the other, each with a loop of bends; at every bend stands a bumper that kicks the car on a beat.
// Behind them runs the long main street of the extreme events.
import * as THREE from "three";
import {clamp, mix} from "./song.js";

export const HALF_WIDE = 60;
export const FRONT = 28;                                     // z of the player's end
export const BACK = -790;                                    // and of the far end
export const QUARTERS = 5;
export const QUARTER_LONG = 100;
export const quarterMiddle = (number) => -44 - number * QUARTER_LONG;
export const AVENUE = [-505, -780];                          // z from and to of the main street behind the quarters
export const BUMPER = 4.3;                                   // radius of a bumper
export const ROAD = 4.6;                                     // half width of the road

const BENDS = [[-16, 36], [5, 23], [23, 31], [24, 3], [6, -9], [22, -31], [-2, -40], [-25, -25], [-9, -5], [-27, 13]];
const HILL = [0, 0, 0, 4.5, 8.5, 6, 0, 0, 0, 0];             // the fourth quarter's road climbs over itself
export const HILL_QUARTER = 3;
export const JUMPS = [2, 6];                                  // the pieces of a loop with a jump
export const LIGHTS = [1, 5, 8];                              // and those with a crossing

const bendCount = BENDS.length;
const wrap = (number) => ((number % bendCount) + bendCount) % bendCount;

function spline(one, two, three, four, share) {
  const [s2, s3] = [share * share, share * share * share];
  return 0.5 * (2 * two + (three - one) * share + (2 * one - 5 * two + 4 * three - four) * s2 + (3 * two - one - 3 * three + four) * s3);
}

// The place on a quarter's loop at `along`: a whole number is a bend, between them lies the piece to the next
export function readLoop(quarter, along, into = new THREE.Vector3()) {
  const number = Math.floor(along);
  const share = along - number;
  const [a, b, c, d] = [-1, 0, 1, 2].map((off) => wrap(number + off));
  const x = spline(BENDS[a][0], BENDS[b][0], BENDS[c][0], BENDS[d][0], share);
  const z = spline(BENDS[a][1], BENDS[b][1], BENDS[c][1], BENDS[d][1], share);
  const y = quarter === HILL_QUARTER ? Math.max(0, spline(HILL[a], HILL[b], HILL[c], HILL[d], share)) : 0;
  return into.set(x, y, z + quarterMiddle(quarter));
}

// Which way the loop runs there, level
export function readWay(quarter, along, into = new THREE.Vector3()) {
  const ahead = readLoop(quarter, along + 0.02, new THREE.Vector3());
  return readLoop(quarter, along - 0.02, into).sub(ahead).negate().setY(0).normalize();
}

// The bumper of each bend: outside the bend, and only where it leaves the road free
export function findBumpers(quarter) {
  const list = [];
  const spot = new THREE.Vector3();
  for (let number = 0; number < bendCount; number += 1) {
    const here = readLoop(quarter, number);
    const out = here.clone().multiplyScalar(2).sub(readLoop(quarter, number - 0.45)).sub(readLoop(quarter, number + 0.45)).setY(0).normalize();
    let place = null;
    for (const [far, size] of [[1, 1], [1.12, 1], [1, 0.75], [1.15, 0.6]]) {
      const radius = BUMPER * size;
      const middle = here.clone().addScaledVector(out, (radius + 2.5) * far).setY(0);
      let isFree = Math.abs(middle.x) < 38 - radius && list.every((other) => other.middle.distanceTo(middle) > other.radius + radius + 1);
      for (let along = 0; isFree && along < bendCount; along += 0.04) {
        readLoop(quarter, along, spot);
        isFree = Math.hypot(spot.x - middle.x, spot.z - middle.z) > radius + 2;
      }
      if (isFree) { place = {middle, radius, bend: number, out}; break; }
    }
    if (place) list.push(place);
  }
  return list;
}

// How far a place is from the roads of a quarter
export function buildRoadFinder() {
  const spotList = [];
  for (let quarter = 0; quarter < QUARTERS; quarter += 1) for (let along = 0; along < bendCount; along += 0.05) spotList.push(readLoop(quarter, along));
  return (x, z) => {
    let near = z < AVENUE[0] + 6 && z > AVENUE[1] ? Math.abs(x) - 3 : 1e9;
    for (const spot of spotList) near = Math.min(near, Math.abs(spot.z - z) < 30 ? Math.hypot(spot.x - x, spot.z - z) : 30);
    return near;
  };
}

// The times of the bends: every fourth beat, every third where the song is loud
export function planBends(song, pulseList, isLoud) {
  const list = [{t: 0, number: 0}];
  for (let place = 0; place < pulseList.length;) {
    const t = pulseList[place].t;
    if (t > list.at(-1).t + 0.5) list.push({t, number: place});
    place += isLoud(t) ? 3 : 4;
  }
  while (list.at(-1).t < song.seconds + 3) list.push({t: list.at(-1).t + 1.4, number: 0});
  return list;
}

// Where the car is on the loop at a time: `along` as for readLoop, pushed on hard after each kick
export function readAlong(bendList, t) {
  const number = Math.max(0, bendList.findLastIndex((bend) => bend.t <= t));
  const next = bendList[number + 1] ?? {t: bendList[number].t + 1.4};
  const long = next.t - bendList[number].t;
  const share = clamp((t - bendList[number].t) / long);
  return {number, share, long, age: t - bendList[number].t, along: number + mix(share, 1 - (1 - share) ** 1.6, 0.45)};
}
