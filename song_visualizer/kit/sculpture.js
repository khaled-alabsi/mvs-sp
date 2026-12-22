// A living body as one smooth skin: simple pieces (round limbs and egg shapes) that melt into each other, turned into a mesh, and tied to bones so
// that it bends at its joints.
//
// Only the right half (+x) is described; the left half is its mirror. A piece is {bone, from, to, wide: [atFrom, atTo]} for a limb or
// {bone, middle, size} for an egg. `soft` is how far it melts into the others, `kind`, 0 or 1, tells the material two stuffs apart (skin and hair). A bone whose name
// ends in R has its twin with L.
import * as THREE from "three";
import {clamp, mix} from "./song.js";

const GRIP = 60;             // how fast a bone loses its hold on the skin with the distance to its pieces

function measure({from, to, wide, middle, size}, x, y, z) {
  if (middle) {
    const [a, b, c] = [x - middle[0], y - middle[1], z - middle[2]];
    const near = Math.hypot(a / size[0], b / size[1], c / size[2]);
    const slope = Math.hypot(a / size[0] ** 2, b / size[1] ** 2, c / size[2] ** 2);
    return slope < 1e-6 ? -Math.min(...size) : (near * (near - 1)) / slope;
  }
  const [a, b, c] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const share = clamp(((x - from[0]) * a + (y - from[1]) * b + (z - from[2]) * c) / (a * a + b * b + c * c));

  return Math.hypot(x - from[0] - a * share, y - from[1] - b * share, z - from[2] - c * share) - mix(wide[0], wide[1], share);
}

function melt(one, two, soft) {
  const share = clamp(0.5 + (0.5 * (two - one)) / soft);
  return mix(two, one, share) - soft * share * (1 - share);
}

const readField = (pieceList, x, y, z) => {
  let far = 9;
  for (const piece of pieceList) far = melt(far, measure(piece, Math.abs(x), y, z), piece.soft ?? 0.03);
  return far;
};

// `low` and `high` are the corners of the box that holds the body, `cell` how fine the mesh is, `boneList` the names in the order of the skeleton
export function sculpt(pieceList, boneList, {low, high, cell}) {
  const [wide, tall, deep] = low.map((value, axis) => Math.ceil((high[axis] - value) / cell) + 1);
  const at = (x, y, z) => x + wide * (y + tall * z);
  const field = new Float32Array(wide * tall * deep);
  for (let z = 0; z < deep; z += 1) for (let y = 0; y < tall; y += 1) for (let x = 0; x < wide; x += 1) {
    const twin = wide - 1 - x;                                   // the box is as wide to the left as to the right
    field[at(x, y, z)] = twin < x ? field[at(twin, y, z)] : readField(pieceList, low[0] + x * cell, low[1] + y * cell, low[2] + z * cell);
  }

  // 1. One point in each cell that the skin runs through, in the middle of where it cuts the cell's edges
  const numberAt = new Int32Array(field.length).fill(-1);
  const spotList = [];
  for (let z = 0; z < deep - 1; z += 1) for (let y = 0; y < tall - 1; y += 1) for (let x = 0; x < wide - 1; x += 1) {
    const sum = [0, 0, 0];
    let cuts = 0;
    for (let axis = 0; axis < 3; axis += 1) for (let edge = 0; edge < 4; edge += 1) {
      const start = [0, 0, 0];
      start[(axis + 1) % 3] = edge & 1;
      start[(axis + 2) % 3] = edge >> 1;
      const end = [...start];
      end[axis] = 1;
      const [one, two] = [start, end].map(([a, b, c]) => field[at(x + a, y + b, z + c)]);
      if ((one < 0) === (two < 0)) continue;
      start[axis] = one / (one - two);
      start.forEach((value, place) => { sum[place] += value; });
      cuts += 1;
    }
    if (!cuts) continue;
    numberAt[at(x, y, z)] = spotList.length / 3;
    spotList.push(low[0] + (x + sum[0] / cuts) * cell, low[1] + (y + sum[1] / cuts) * cell, low[2] + (z + sum[2] / cuts) * cell);
  }

  // 2. A square across each edge that goes through the skin
  const faceList = [];
  for (let z = 1; z < deep - 1; z += 1) for (let y = 1; y < tall - 1; y += 1) for (let x = 1; x < wide - 1; x += 1) {
    const isInside = field[at(x, y, z)] < 0;
    for (const [next, cornerList] of [[at(x + 1, y, z), [[0, -1, -1], [0, 0, -1], [0, 0, 0], [0, -1, 0]]], [at(x, y + 1, z), [[-1, 0, -1], [-1, 0, 0], [0, 0, 0], [0, 0, -1]]],
                                      [at(x, y, z + 1), [[-1, -1, 0], [0, -1, 0], [0, 0, 0], [-1, 0, 0]]]]) {
      if (isInside === field[next] < 0) continue;
      const [a, b, c, d] = cornerList.map(([toX, toY, toZ]) => numberAt[at(x + toX, y + toY, z + toZ)]);
      if (isInside) faceList.push(a, b, c, a, c, d);
      else faceList.push(a, c, b, a, d, c);
    }
  }

  // 3. Its sides, its kind, and which bones move each point
  const count = spotList.length / 3;
  const sideList = new Float32Array(count * 3);
  const kindList = new Float32Array(count);
  const boneNumbers = new Uint16Array(count * 4);
  const boneShares = new Float32Array(count * 4);
  const reach = cell * 0.7;
  for (let index = 0; index < count; index += 1) {
    const [x, y, z] = spotList.slice(index * 3, index * 3 + 3);
    const slope = [readField(pieceList, x + reach, y, z) - readField(pieceList, x - reach, y, z), readField(pieceList, x, y + reach, z) - readField(pieceList, x, y - reach, z),
                   readField(pieceList, x, y, z + reach) - readField(pieceList, x, y, z - reach)];
    const long = Math.hypot(...slope) || 1;
    sideList.set(slope.map((value) => value / long), index * 3);
    const holdDict = {};
    const nearest = [Infinity, Infinity];
    for (const piece of pieceList) {
      const far = measure(piece, Math.abs(x), y, z);
      nearest[piece.kind ?? 0] = Math.min(nearest[piece.kind ?? 0], far);
      for (const half of piece.bone.endsWith("R") ? [1, -1] : [1]) {
        const name = half > 0 ? piece.bone : `${piece.bone.slice(0, -1)}L`;
        holdDict[name] = Math.max(holdDict[name] ?? 0, Math.exp(-GRIP * Math.max(-0.02, piece.bone.endsWith("R") ? measure(piece, x * half, y, z) : far)));
      }
    }
    kindList[index] = nearest[1] === Infinity ? 0 : clamp(0.5 + (nearest[0] - nearest[1]) / (cell * 2));
    const strongest =Object.entries(holdDict).sort((one, two) => two[1] - one[1]).slice(0, 4);
    const sum = strongest.reduce((total, [, hold]) => total + hold, 0) || 1;
    strongest.forEach(([name, hold], place) => {
      boneNumbers[index * 4 + place] = boneList.indexOf(name);
      boneShares[index * 4 + place] = hold / sum;
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(sideList, 3));
  geometry.setAttribute("aKind", new THREE.BufferAttribute(kindList, 1));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(boneNumbers, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(boneShares, 4));
  geometry.setIndex(faceList);

  return geometry;
}
