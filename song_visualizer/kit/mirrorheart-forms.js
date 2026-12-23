// What the broken pieces become: a chandelier, a shoal of fish, a crown, a staircase, dancing shoes, butterflies. Each shape is made of
// real surfaces, and every mirror tile of the heart takes a spot on one of them. The same surfaces, tiled once, make the riders of the carousel.
import * as THREE from "three";
import {MeshSurfaceSampler} from "three/addons/math/MeshSurfaceSampler.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildTileShape} from "./mirrorheart-heart.js";

const UP = new THREE.Vector3(0, 1, 0);
const flat = (geometry) => { const plain = geometry.index ? geometry.toNonIndexed() : geometry; plain.deleteAttribute("uv"); return plain; };
const joined = (list) => mergeGeometries(list.map(flat));
const tube = (pointList, radius, segments = 48) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pointList.map((p) => new THREE.Vector3(...p))), segments, radius, 10, false);
const ball = (x, y, z, sx, sy, sz) => new THREE.SphereGeometry(1, 24, 16).scale(sx, sy, sz).translate(x, y, z);
const plate = (pointList, depth) => {
  const outline = new THREE.Shape();
  outline.moveTo(...pointList[0]);
  outline.splineThru(pointList.slice(1).map((p) => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(outline, {depth, bevelEnabled: false}).translate(0, 0, -depth / 2);
};

// A swan: a full body with a raised tail, a long S of a neck, a head with a bill, two wings. It looks along +x
export function buildSwanShape() {
  const wing = plate([[-0.2, 0], [0.5, 0.45], [-0.3, 0.9], [-1.5, 1.05], [-1.2, 0.55], [-1.75, 0.45], [-1.1, 0.05], [-0.2, 0]], 0.12);
  return joined([ball(0, 0, 0, 1.45, 0.72, 0.85), ball(-1.25, 0.35, 0, 0.75, 0.28, 0.42),
    tube([[0.9, 0.15, 0], [1.6, 0.6, 0], [1.55, 1.45, 0], [1.05, 2.0, 0], [1.25, 2.55, 0], [1.75, 2.5, 0]], 0.2),
    ball(1.85, 2.45, 0, 0.36, 0.26, 0.24), new THREE.ConeGeometry(0.13, 0.6, 10).rotateZ(-Math.PI / 2 - 0.35).translate(2.35, 2.3, 0),
    wing.clone().translate(0, 0, 0.82), wing.translate(0, 0, -0.82)]);
}

// A moon: a thick crescent
export function buildMoonShape() {
  const outline = new THREE.Shape();
  outline.absarc(0, 0, 1.7, 0.75, Math.PI * 2 - 0.75, false);
  outline.absarc(0.85, 0, 1.25, Math.PI * 2 - 1.3, 1.3, true);
  return new THREE.ExtrudeGeometry(outline, {depth: 0.5, bevelEnabled: true, bevelSize: 0.18, bevelThickness: 0.18, bevelSegments: 3, curveSegments: 40}).translate(0, 0, -0.25);
}

// A dancing shoe with a high heel: sole, pointed toe, ankle strap and a slim heel. It points along +x, its sole at y 0
export function buildShoeShape() {
  const sole = plate([[-1.6, 1.25], [-0.6, 0.8], [0.3, 0.15], [1.2, 0.02], [2.1, 0.12], [1.4, 0.55], [0.5, 0.72], [-0.3, 1.35], [-0.9, 1.9], [-1.55, 1.9], [-1.6, 1.25]], 0.95);
  return joined([sole, tube([[-1.35, 1.3, 0], [-1.45, 0.6, 0], [-1.4, 0, 0]], 0.13),
    new THREE.TorusGeometry(0.52, 0.09, 8, 32).rotateX(Math.PI / 2).translate(-1.05, 2.3, 0), tube([[-1.5, 1.8, 0], [-1.55, 2.3, 0]], 0.09, 8)]);
}

// A spot on a surface and the way it looks, for `count` tiles
function sample(geometry, count, random) {
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geometry)).setRandomGenerator(random).build();
  const out = [];
  for (let number = 0; number < count; number += 1) {
    const place = new THREE.Vector3(), normal = new THREE.Vector3();
    sampler.sample(place, normal);
    out.push({place, normal: normal.normalize()});
  }
  return out;
}

const facing = (normal) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);

// A shape already covered with mirror tiles, as one geometry, for things that are seen many times
export function bakeTiles(geometry, count, size, random) {
  const tile = buildTileShape(size, size * 0.25);
  const matrix = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  return mergeGeometries(sample(geometry, count, random).map(({place, normal}) => tile.clone().applyMatrix4(matrix.compose(place, facing(normal), one))));
}

// `partList`: [geometry, share of the tiles, move(t, beat) -> {at, turn, size}, flap?]; `flap` bends the tiles of wings round the body's line
function buildForm(count, partList, size, random) {
  const spotList = [];
  partList.forEach((part, number) => {
    const share = number === partList.length - 1 ? count - spotList.length : Math.round(count * part.share);
    for (const spot of sample(part.shape, share, random)) spotList.push({...spot, turn: facing(spot.normal), part});
  });
  // Neighbouring tiles go to neighbouring spots, so each piece of the heart flies to one side of the new shape
  const order = spotList.map((spot, number) => number);
  const moveList = new Map();
  const bend = new THREE.Quaternion(), along = new THREE.Vector3(1, 0, 0);
  return {size, order, begin(t, beat) {
    for (const part of partList) moveList.set(part, part.move(t, beat));
  }, read(number, t, place, turn) {
    const spot = spotList[order[number]];
    const move = moveList.get(spot.part);
    place.copy(spot.place);
    turn.copy(spot.turn);
    if (move.flap) {
      const side = Math.sign(place.z) || 1;
      bend.setFromAxisAngle(along, -side * move.flap * Math.min(1, Math.abs(place.z) * 2));
      place.applyQuaternion(bend);
      turn.premultiply(bend);
    }
    place.multiplyScalar(move.size ?? 1).applyQuaternion(move.turn).add(move.at);
    turn.premultiply(move.turn);
    return size;
  }};
}

const still = (at = [0, 0, 0], turnY = 0, size = 1) => ({at: new THREE.Vector3(...at), turn: new THREE.Quaternion().setFromAxisAngle(UP, turnY), size});
const posed = (x, y, z, turnY, tilt = 0, size = 1, flap = 0) => ({at: new THREE.Vector3(x, y, z), size, flap,
  turn: new THREE.Quaternion().setFromAxisAngle(UP, turnY).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt))});

function buildChandelier() {
  const armList = [ball(0, -0.3, 0, 0.9, 1.5, 0.9), tube([[0, 0, 0], [0, 3.5, 0], [0, 6, 0]], 0.22), ball(0, 2.6, 0, 0.55, 0.55, 0.55), ball(0, -2.6, 0, 0.45, 0.7, 0.45)];
  const dropList = [];
  for (let arm = 0; arm < 8; arm += 1) {
    const turn = (arm / 8) * Math.PI * 2;
    const reach = (far, high) => [Math.cos(turn) * far, high, Math.sin(turn) * far];
    armList.push(tube([reach(0.5, -0.5), reach(2.4, -2.1), reach(4.4, -1.5), reach(5.2, 0.2)], 0.2),
                 new THREE.CylinderGeometry(0.55, 0.2, 0.45, 14).translate(...reach(5.2, 0.45)), ball(...reach(5.2, 1.35), 0.22, 0.6, 0.22));
    for (let drop = 0; drop < 3; drop += 1) dropList.push(new THREE.OctahedronGeometry(0.36).scale(1, 1.9, 1).translate(...reach(2 + drop * 1.5, -3.2 - (drop % 2) * 0.5)));
    dropList.push(tube([reach(5.2, 0), reach(3.6, -0.7), reach(1.6, 1.8), reach(0.2, 3.2)], 0.07));
  }
  return [{shape: joined(armList), share: 0.72, move: (t, beat) => still([0, 0.4, 0], t * 0.35)},
          {shape: joined(dropList), share: 0.28, move: (t, beat) => still([0, 0.4 - beat * 0.22, 0], t * 0.35)}];
}

function buildFish() {
  const tail = plate([[0, 0], [-0.85, 0.65], [-0.6, 0], [-0.85, -0.65], [0, 0]], 0.14).translate(-1.15, 0, 0);
  const fish = joined([ball(0, 0, 0, 1.35, 0.62, 0.34), tail, plate([[0.3, 0.5], [-0.5, 1.0], [-0.55, 0.45], [0.3, 0.5]], 0.1)]);
  return Array.from({length: 13}, (_, number) => ({shape: fish, share: 1 / 13, move: (t, beat) => {
    const round = t * 0.75 + number * 0.52 + (number % 3) * 0.12;
    const far = 6.4 + (number % 3) * 1.7;
    const high = (number % 5 - 2) * 1.55 + Math.sin(t * 1.4 + number) * 0.5;
    return posed(Math.cos(round) * far, high, Math.sin(round) * far, -round - Math.PI / 2 + Math.sin(t * 9 + number) * 0.13, 0, 1.0 + beat * 0.12);
  }}));
}

function buildCrown() {
  const list = [new THREE.CylinderGeometry(4.6, 4.3, 1.5, 64, 1, true), new THREE.TorusGeometry(4.3, 0.28, 8, 64).rotateX(Math.PI / 2).translate(0, -0.75, 0),
                new THREE.TorusGeometry(4.6, 0.22, 8, 64).rotateX(Math.PI / 2).translate(0, 0.75, 0)];
  const topList = [];
  for (let point = 0; point < 7; point += 1) {
    const turn = (point / 7) * Math.PI * 2;
    list.push(new THREE.ConeGeometry(1.15, 3.6, 4).scale(1, 1, 0.35).rotateY(-turn + Math.PI / 2).translate(Math.cos(turn) * 4.5, 2.45, Math.sin(turn) * 4.5));
    topList.push(ball(Math.cos(turn) * 4.5, 4.75, Math.sin(turn) * 4.5, 0.55, 0.55, 0.55));
  }
  return [{shape: joined(list), share: 0.84, move: (t, beat) => posed(0, -0.6 + beat * 0.35, 0, t * 0.55, 0.07)},
          {shape: joined(topList), share: 0.16, move: (t, beat) => posed(0, -0.6 + beat * 0.9, 0, t * 0.55, 0.07)}];
}

function buildStairs() {
  return Array.from({length: 16}, (_, number) => {
    const turn = number * 0.46;
    const step = joined([new THREE.BoxGeometry(3.4, 0.45, 1.6), tube([[1.6, 0, 0], [1.6, 1.5, 0]], 0.11, 6)]);
    return {shape: step, share: 1 / 16, move: (t, beat) => {
      const round = turn + t * 0.25;
      const hop = Math.max(0, Math.cos((number - t * 3.9) * 0.8)) ** 6;
      return posed(Math.cos(round) * 4.1, -6.2 + number * 0.8 + hop * 0.7, Math.sin(round) * 4.1, -round, 0, 1 + hop * 0.12);
    }};
  });
}

function buildShoes() {
  const shoe = buildShoeShape();
  return [-1, 1].map((side) => ({shape: shoe, share: 0.5, move: (t, beat) => {
    // Step, heel, turn: each shoe lifts on its own beat while the other stands
    const phase = t * 1.958 + (side > 0 ? 0 : 1);
    const lift = Math.max(0, Math.sin(phase * Math.PI)) * 2.1;
    const swing = Math.sin(t * 0.98) * 0.7;
    return posed(side * 3.3 + Math.sin(phase * Math.PI * 0.5) * 0.8, -4.3 + lift, side * Math.cos(t * 1.96) * 1.4, swing + side * 0.25, lift * 0.2 - 0.04, 2.0);
  }}));
}

function buildButterflies() {
  const wing = [[0.15, 0], [1.3, 1.9], [0.2, 2.5], [-0.3, 1.2], [-1.2, 1.5], [-1.25, 0.55], [-0.1, 0]];
  const half = plate(wing, 0.08).rotateX(Math.PI / 2);
  const butterfly = joined([half, half.clone().scale(1, 1, -1), ball(0, 0, 0, 0.95, 0.17, 0.17), tube([[0.8, 0, 0], [1.3, 0.35, 0.3]], 0.05, 6), tube([[0.8, 0, 0], [1.3, 0.35, -0.3]], 0.05, 6)]);
  return Array.from({length: 11}, (_, number) => ({shape: butterfly, share: 1 / 11, move: (t, beat) => {
    const round = t * 0.28 + number * 0.571 * Math.PI;
    const far = 3.2 + ((number * 3) % 5) * 1.35;
    const high = ((number * 7) % 11 - 5) * 0.95 + Math.sin(t * 2.2 + number * 2) * 0.7;
    const flap = 0.25 + 0.75 * Math.sin(t * 11 + number * 1.7);
    return posed(Math.cos(round) * far, high, Math.sin(round) * far, -round - Math.PI / 2, 0.45, 1.05 + beat * 0.1, flap);
  }}));
}

export const FORM_NAMES = ["chandelier", "fish", "crown", "stairs", "shoes", "butterflies"];

export function buildForms(count, random) {
  const partDict = {chandelier: [buildChandelier(), 0.95], fish: [buildFish(), 0.82], crown: [buildCrown(), 1.05], stairs: [buildStairs(), 0.95], shoes: [buildShoes(), 1.2], butterflies: [buildButterflies(), 0.82]};
  return Object.fromEntries(Object.entries(partDict).map(([name, [partList, size]]) => [name, buildForm(count, partList, size, random)]));
}
