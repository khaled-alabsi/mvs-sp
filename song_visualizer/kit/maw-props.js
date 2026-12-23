// What the beast of "Devour" eats, and what of it grows on him afterwards: tin cans, bicycles, cars, a train, ships, a stadium, a mountain.
import * as THREE from "three";
import {addCable, addChain, addRod, box, buildForm, buildGear, buildPile, buildPlate, buildSaw, buildTooth, addScrapSkin} from "./maw-parts.js";
import {buildGlow} from "./maw-places.js";

const q = Math.PI / 2;
const lit = (hex, power) => new THREE.MeshBasicMaterial({color: new THREE.Color(hex).multiplyScalar(power), side: THREE.DoubleSide});

// The artist's name, painted on a plate or a hull
export function paintName(text, {back = "#e8e4d8", ink = "#141416", wide = 512, high = 128, rim = true} = {}) {
  const canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high});
  const pen = canvas.getContext("2d");
  pen.fillStyle = back;
  pen.fillRect(0, 0, wide, high);
  if (rim) {
    pen.strokeStyle = ink;
    pen.lineWidth = high * 0.07;
    pen.strokeRect(high * 0.08, high * 0.08, wide - high * 0.16, high * 0.84);
  }
  pen.fillStyle = ink;
  pen.font = `900 ${high * 0.68}px "Arial Black", "Arial", sans-serif`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(text, wide / 2, high * 0.54, wide * 0.9);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const nameBoard = (wide, high, options) => new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshStandardMaterial({map: paintName("PJ ABSI", options), roughness: 0.5, metalness: 0.1}));

// ---- meals ----

export function buildCan(material, tone) {
  const group = new THREE.Group(), pile = buildPile();
  pile.add(new THREE.CylinderGeometry(1.15, 1.15, 3.0, 24, 1, true), "bright");
  pile.add(new THREE.CylinderGeometry(1.18, 1.18, 1.9, 24, 1, true), tone);
  pile.add(new THREE.CylinderGeometry(1.19, 1.19, 0.32, 24, 1, true), "cream", {at: [0, 0.3, 0]});
  for (const y of [-1.5, 1.5]) {
    pile.add(new THREE.TorusGeometry(1.14, 0.1, 8, 24), "bright", {at: [0, y, 0], turn: [q, 0, 0]});
    for (const r of [0.45, 0.8]) pile.add(new THREE.TorusGeometry(r, 0.045, 6, 20), "steel", {at: [0, y * 0.99, 0], turn: [q, 0, 0]});
    pile.add(new THREE.CircleGeometry(1.12, 24), "steel", {at: [0, y * 0.98, 0], turn: [-q * Math.sign(y), 0, 0]});
  }
  group.add(pile.finish(material));
  group.userData.rest = 1.5;
  return group;
}

export function buildBike(material, tone) {
  const group = new THREE.Group(), pile = buildPile();
  for (const z of [-2.6, 2.6]) {
    pile.add(new THREE.TorusGeometry(1.8, 0.2, 8, 28), "rubber", {at: [0, 0, z], turn: [0, q, 0]});
    pile.add(new THREE.TorusGeometry(1.62, 0.07, 6, 28), "bright", {at: [0, 0, z], turn: [0, q, 0]});
    for (let k = 0; k < 12; k += 1) addRod(pile, [0, 0, z], [0, Math.sin(k * 0.524) * 1.6, z + Math.cos(k * 0.524) * 1.6], 0.025, "bright");
  }
  for (const [a, b] of [[[0, 0, -2.6], [0, 1.9, -0.9]], [[0, 0, -2.6], [0, 0, 0]], [[0, 0, 0], [0, 1.9, -0.9]], [[0, 0, 0], [0, 1.6, 1.8]], [[0, 1.9, -0.9], [0, 1.6, 1.8]], [[0, 1.6, 1.8], [0, 0, 2.6]], [[0, 1.6, 1.8], [0, 2.6, 1.6]], [[0, 1.9, -0.9], [0, 2.3, -1.1]]]) addRod(pile, a, b, 0.14, tone);
  addRod(pile, [-0.8, 2.65, 1.5], [0.8, 2.65, 1.5], 0.1, "rubber");
  pile.add(box(0.5, 0.2, 1.1), "rubber", {at: [0, 2.4, -1.15]});
  pile.add(buildGear(0.55, 0.1, 16), "iron", {turn: [0, q, 0]});
  group.add(pile.finish(material));
  group.userData.rest = 2;
  return group;
}

export function buildCar(material, tone, {plate = false} = {}) {
  const group = new THREE.Group(), pile = buildPile();
  const low = buildForm([{z: -5.4, w: 2.2, y: 1.5, top: 0.6, bot: 0.6}, {z: -4.4, w: 2.55, y: 1.55, top: 0.85, bot: 0.85}, {z: 0, w: 2.6, y: 1.6, top: 0.85, bot: 0.9},
    {z: 4.2, w: 2.5, y: 1.45, top: 0.65, bot: 0.75}, {z: 5.4, w: 1.9, y: 1.3, top: 0.35, bot: 0.55}], 0.42);
  const cab = buildForm([{z: -3.6, w: 2.0, y: 2.3, top: 0.3, bot: 0.3}, {z: -2.4, w: 2.15, y: 2.4, top: 1.55, bot: 0.3}, {z: 0.6, w: 2.1, y: 2.4, top: 1.55, bot: 0.3},
    {z: 2.4, w: 2.2, y: 2.3, top: 0.2, bot: 0.3}], 0.4);
  pile.add(buildPlate(low.surface, -5.4, 5.4, 0, Math.PI * 2, {thick: 0.08, nu: 20, nv: 28}), tone);
  pile.add(buildPlate(cab.surface, -3.6, 2.4, 0, Math.PI, {thick: 0.04, nu: 14, nv: 18}), "dark");
  pile.add(box(3.7, 0.22, 3.0), tone, {at: [0, 3.95, -0.9]});
  for (const x of [-1.95, 1.95]) for (const z of [-2.5, -0.8, 1.0]) addRod(pile, [x * 1.02, 2.4, z], [x * 0.92, 3.95, z < 0.5 ? z : 0.4], 0.12, tone);
  for (const x of [-2.35, 2.35]) for (const z of [-3.3, 3.3]) {
    pile.add(new THREE.CylinderGeometry(1.05, 1.05, 0.8, 20), "rubber", {at: [x, 0.95, z], turn: [0, 0, q]});
    pile.add(new THREE.CylinderGeometry(0.55, 0.55, 0.86, 10), "bright", {at: [x, 0.95, z], turn: [0, 0, q]});
  }
  pile.add(box(4.7, 0.55, 0.5), "iron", {at: [0, 1.05, -5.35]});
  pile.add(box(4.2, 0.45, 0.45), "iron", {at: [0, 0.95, 5.35]});
  group.add(pile.finish(material));
  for (const x of [-1.6, 1.6]) {
    const tail = new THREE.Mesh(box(0.9, 0.35, 0.15), lit(0xff1808, 2.6));
    tail.position.set(x, 1.8, -5.45);
    const front = new THREE.Mesh(box(0.8, 0.35, 0.15), lit(0xfff0c8, 3));
    front.position.set(x * 0.85, 1.45, 5.45);
    group.add(tail, front);
  }
  if (plate) {
    for (const [z, turn] of [[-5.66, Math.PI], [5.64, 0]]) {
      const board = nameBoard(2.7, 0.72, {back: "#f2c21a"});
      board.position.set(0, 1.12, z);
      board.rotation.y = turn;
      group.add(board);
    }
  }
  group.userData.rest = 0;
  return group;
}

// One carriage, its length along x (the track crosses before him), empty, its windows lit
export function buildCarriage(material, tone, {engine = false} = {}) {
  const group = new THREE.Group(), pile = buildPile();
  const long = 17;
  pile.add(box(long, 3.5, 4.2, 0.7), tone, {at: [0, 3.2, 0]});
  pile.add(box(long * 0.96, 0.5, 3.4, 0.25), "iron", {at: [0, 5.1, 0]});
  pile.add(box(long, 0.45, 4.3), "cream", {at: [0, 2.3, 0]});
  pile.add(box(long * 0.9, 0.5, 3.2), "dark", {at: [0, 1.2, 0]});
  for (const x of [-long * 0.32, long * 0.32]) for (const dx of [-1.2, 1.2]) for (const z of [-1.8, 1.8]) {
    pile.add(new THREE.CylinderGeometry(0.78, 0.78, 0.4, 16), "steel", {at: [x + dx, 0.8, z], turn: [q, 0, 0]});
    pile.add(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 8), "brass", {at: [x + dx, 0.8, z], turn: [q, 0, 0]});
  }
  if (engine) {
    pile.add(box(2.6, 2.8, 4.0, 1.1), "yellow", {at: [long / 2 + 0.7, 2.85, 0], turn: [0, 0, 0.18]});
    pile.add(box(3, 1.2, 2.6), "dark", {at: [-2, 5.7, 0]});
  }
  group.add(pile.finish(material));
  const windows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.3, 1.25), lit(0xffd58a, 1.5), 16);
  const place = new THREE.Object3D();
  for (let k = 0; k < 16; k += 1) {
    place.position.set(-long * 0.4 + (k % 8) * long * 0.114, 3.65, k < 8 ? 2.13 : -2.13);
    place.rotation.y = k < 8 ? 0 : Math.PI;
    place.updateMatrix();
    windows.setMatrixAt(k, place.matrix);
  }
  windows.frustumCulled = false;
  group.add(windows);
  if (engine) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), lit(0xfff4d0, 4));
    lamp.position.set(long / 2 + 2.05, 3.0, 0);
    group.add(lamp);
  }
  group.userData.rest = 0;
  return group;
}

export function buildShip(material, {name = false, random}) {
  const group = new THREE.Group(), pile = buildPile();
  const hull = buildForm([{z: -12, w: 2.0, y: 1.4, top: 1.6, bot: 1.4}, {z: -9, w: 3.0, y: 1.4, top: 1.4, bot: 1.6}, {z: 5, w: 3.0, y: 1.4, top: 1.4, bot: 1.6},
    {z: 10, w: 1.8, y: 1.7, top: 1.7, bot: 1.6}, {z: 13, w: 0.15, y: 2.4, top: 1.3, bot: 0.5}], 0.45);
  pile.add(buildPlate(hull.surface, -12, 13, Math.PI - 0.12, Math.PI * 2 + 0.12, {thick: 0.15, nu: 24, nv: 14}), "red");
  pile.add(buildPlate(hull.surface, -12, 13, -0.14, 0.5, {thick: 0.2, lift: 0.02, nu: 24, nv: 3}), "dark");
  pile.add(buildPlate(hull.surface, -12, 13, Math.PI - 0.5, Math.PI + 0.14, {thick: 0.2, lift: 0.02, nu: 24, nv: 3}), "dark");
  pile.add(box(4.8, 0.3, 19), "iron", {at: [0, 2.3, -1.2]});
  const tones = ["blue", "yellow", "green", "orange", "cream", "red"];
  for (let z = -3; z < 9; z += 2.6) for (let x = -1.5; x <= 1.5; x += 1.5) {
    const stack = 1 + Math.floor(random() * 2.6);
    for (let h = 0; h < stack; h += 1) pile.add(box(1.4, 1.1, 2.4, 0.06), tones[Math.floor(random() * 6)], {at: [x, 3 + h * 1.15, z]});
  }
  pile.add(box(4.2, 4.4, 3.4), "cream", {at: [0, 4.6, -8]});
  pile.add(box(5.4, 1.0, 2.6), "cream", {at: [0, 7.3, -8]});
  pile.add(new THREE.CylinderGeometry(0.75, 0.95, 2.6, 14), "orange", {at: [0, 8.8, -9]});
  pile.add(new THREE.CylinderGeometry(0.8, 0.8, 0.5, 14), "dark", {at: [0, 10.2, -9]});
  group.add(pile.finish(material));
  const glow = new THREE.Mesh(box(5.5, 0.4, 2.7), lit(0xffc870, 1.6));
  glow.position.set(0, 7.3, -8);
  group.add(glow);
  if (name) {
    for (const side of [-1, 1]) {
      const board = nameBoard(9, 1.8, {back: "#17171a", ink: "#f4efe0", wide: 640, rim: false});
      board.position.set(side * 3.3, 2.3, -1);
      board.rotation.y = side * q;
      group.add(board);
    }
  }
  group.userData.rest = 0;
  return group;
}

export function buildStadium(material, random) {
  const group = new THREE.Group(), pile = buildPile();
  const ring = (r0, r1, y0, y1, tone) => pile.add(new THREE.LatheGeometry([new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)], 40), tone);
  ring(8.6, 9.2, 0, 2.8, "cream");
  ring(5.0, 8.8, 0.5, 2.7, "iron");
  ring(9.2, 8.4, 2.8, 3.3, "steel");
  for (let k = 0; k < 40; k += 1) pile.add(box(0.3, 3, 0.5), "steel", {at: [Math.sin(k * 0.157) * 9.1, 1.5, Math.cos(k * 0.157) * 9.1], turn: [0, k * 0.157, 0]});
  for (const turn of [0.7, 2.45, 3.85, 5.6]) {
    const x = Math.sin(turn) * 9.6, z = Math.cos(turn) * 9.6;
    addRod(pile, [x, 0, z], [x, 6.4, z], 0.22, "steel");
    pile.add(box(2.2, 1.1, 0.4), "dark", {at: [x, 6.8, z], turn: [0, turn, 0]});
  }
  group.add(pile.finish(material));
  const pitch = new THREE.Mesh(new THREE.CircleGeometry(5.1, 40).rotateX(-q), new THREE.MeshStandardMaterial({color: 0x1d6b30, roughness: 0.9, emissive: 0x0a3014}));
  pitch.position.y = 0.5;
  group.add(pitch);
  const lampShape = new THREE.PlaneGeometry(2, 0.9);
  for (const turn of [0.7, 2.45, 3.85, 5.6]) {
    const lamp = new THREE.Mesh(lampShape, lit(0xeaf4ff, 3.5));
    lamp.position.set(Math.sin(turn) * 9.3, 6.8, Math.cos(turn) * 9.3);
    lamp.rotation.y = turn + Math.PI;
    group.add(lamp);
  }
  const seats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.3, 0.35), lit(0xffffff, 1), 320);
  const place = new THREE.Object3D(), colour = new THREE.Color();
  for (let k = 0; k < 320; k += 1) {
    const turn = (k % 80) / 80 * Math.PI * 2, row = Math.floor(k / 80);
    const r = 5.6 + row * 0.85;
    place.position.set(Math.sin(turn) * r, 0.85 + row * 0.5, Math.cos(turn) * r);
    place.updateMatrix();
    seats.setMatrixAt(k, place.matrix);
    seats.setColorAt(k, colour.setHSL(random() < 0.6 ? 0.08 : 0.55, 0.9, 0.2 + random() * 0.4));
  }
  seats.frustumCulled = false;
  group.add(seats);
  group.userData.rest = 0;
  return group;
}

// ---- what grows on him ----

// paint that keeps its own colour under any light, for what he carries of what he ate
const paint = (hex, glow = 0.3) => new THREE.MeshStandardMaterial({color: hex, emissive: hex, emissiveIntensity: glow, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide});
function addLamp(group, x, y, z, hex = 0xffd27a, size = 1) {
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14 * size, 10, 8), lit(hex, 3));
  const glow = buildGlow(hex, 0.75 * size, 0.3);
  bulb.position.set(x, y, z);
  glow.position.copy(bulb.position);
  group.add(bulb, glow);
}

function buildRoof(material, hex) {
  const group = new THREE.Group(), tiles = buildPile(), lines = buildPile(), walls = buildPile(), chimney = buildPile();
  const wide = 2.5, deep = 3.0;
  for (const side of [-1, 1]) for (let row = 0; row < 5; row += 1) {
    const s = (row + 0.5) / 5;
    for (let k = 0; k < 6; k += 1) (row % 2 ? tiles : lines).add(box(0.36, 0.12, deep / 6.3, 0.05), "rust",{at: [side * wide / 2 * (1 - s), 0.75 + s * 1.25, -deep / 2 + (k + 0.5) * deep / 6], turn: [0, 0, -side * 0.78], size: [1.4, 1, 1]});
  }
  walls.add(box(wide * 0.82, 0.9, deep * 0.9), "cream", {at: [0, 0.4, 0]});
  addRod(walls, [0, 2.05, -deep / 2], [0, 2.05, deep / 2], 0.12, "iron");
  chimney.add(box(0.45, 1.2, 0.45), "red", {at: [0.65, 1.9, -0.6]});
  // the two gable ends close the roof, each with a lit window
  for (const z of [-deep * 0.45, deep * 0.45]) {
    const shape = new THREE.Shape([new THREE.Vector2(-wide * 0.41, 0.85), new THREE.Vector2(wide * 0.41, 0.85), new THREE.Vector2(0, 1.92)]);
    const gable = new THREE.Mesh(new THREE.ShapeGeometry(shape), paint(0xb8a888, 0.06));
    gable.position.z = z;
    const round = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14), new THREE.MeshBasicMaterial({color: new THREE.Color(0xffc86a).multiplyScalar(1.3), side: THREE.DoubleSide}));
    round.position.set(0, 1.25, z * 1.02);
    group.add(gable, round);
    for (const x of [-0.5, 0.5]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), round.material);
      pane.position.set(x, 0.45, z * 1.02);
      group.add(pane);
    }
  }
  group.add(tiles.finish(paint(hex, 0.34)), lines.finish(paint(hex, 0.2)), walls.finish(paint(0xd8ceb0, 0.18)), chimney.finish(paint(0x9a3a24)));
  addLamp(group, 0, 2.35, deep / 2);
  for (const z of [-0.6, 0.6]) {
    const window = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.45), lit(0xffc86a, 2.2));
    window.position.set(wide * 0.42, 0.45, z);
    window.rotation.y = q;
    const other = window.clone();
    other.position.x = -wide * 0.42;
    group.add(window, other);
  }
  return group;
}

function buildWheel(material, radius) {
  const group = new THREE.Group(), pile = buildPile();
  for (const x of [-0.35, 0.35]) {
    pile.add(new THREE.TorusGeometry(radius, 0.13, 8, 48), "yellow", {at: [x, 0, 0], turn: [0, q, 0]});
    pile.add(new THREE.TorusGeometry(radius * 0.72, 0.08, 6, 40), "bright", {at: [x, 0, 0], turn: [0, q, 0]});
    for (let k = 0; k < 14; k += 1) addRod(pile, [x, 0, 0], [x, Math.sin(k * 0.4488) * radius, Math.cos(k * 0.4488) * radius], 0.055, "bright");
  }
  for (let k = 0; k < 14; k += 1) pile.add(box(0.62, 0.52, 0.52, 0.2), ["red", "blue", "cream", "green"][k % 4], {at: [0, Math.sin(k * 0.4488) * (radius + 0.3), Math.cos(k * 0.4488) * (radius + 0.3)]});
  pile.add(new THREE.CylinderGeometry(0.55, 0.55, 1.2, 14), "brass", {turn: [0, 0, q]});
  group.add(pile.finish(material));
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 4), lit(0xffffff, 2.5), 28);
  const place = new THREE.Object3D(), colour = new THREE.Color();
  for (let k = 0; k < 28; k += 1) {
    place.position.set(0.5, Math.sin(k * 0.2244) * radius, Math.cos(k * 0.2244) * radius);
    place.updateMatrix();
    beads.setMatrixAt(k, place.matrix);
    beads.setColorAt(k, colour.setHSL((k % 4) * 0.22, 1, 0.55));
  }
  beads.frustumCulled = false;
  group.add(beads);
  return group;
}

// The trophies, each with the meal that brings it: {meal, parts: [object, parent, size]}
export function buildTrophies(beast, material, random) {
  const list = [];
  const add = (meal, parent, object, x, y, z, rx = 0, ry = 0, rz = 0, size = 1) => {
    object.position.set(x, y, z);
    object.rotation.set(rx, ry, rz);
    object.userData.size = size;
    object.traverse((part) => { if (part.isMesh && part.material.isMeshStandardMaterial) part.castShadow = true; });
    parent.add(object);
    list.push({meal, object});
    return object;
  };
  const single = (fill) => { const group = new THREE.Group(), pile = buildPile(); fill(pile, group); group.add(pile.finish(material)); return group; };
  // the car doors on his flanks
  for (const side of [-1, 1]) {
    [[0xe02818, -2.7, 0.5], [0x1878e0, 0.6, 0.8]].forEach(([hex, z, y], k) => {
      const door = new THREE.Group(), panel = buildPile(), trim = buildPile();
      panel.add(box(0.22, 1.35, 2.5, 0.1), "red", {at: [0, -0.3, 0]});
      for (const dz of [-1.15, 0.25, 1.15]) addRod(panel, [0, 0.35, dz], [-side * 0.25, 1.35, dz < 1 ? dz : 0.6], 0.11, "red");
      addRod(panel, [-side * 0.25, 1.35, -1.15], [-side * 0.25, 1.35, 0.6], 0.11, "red");
      trim.add(box(0.14, 0.12, 0.5), "bright", {at: [side * 0.16, -0.05, -0.7]});
      trim.add(box(0.3, 0.45, 0.6, 0.15), "dark", {at: [side * 0.2, 0.3, 1.1]});
      addRod(trim, [side * 0.13, -0.55, -1.2], [side * 0.13, -0.55, 1.2], 0.05, "bright");
      door.add(panel.finish(paint(hex, 0.38)), trim.finish(material));
      addLamp(door, side * 0.3, -0.72, 1.0, 0xfff0c0, 1.1);
      add("cars", beast.torso, door, side * (k ? 3.3 : 2.65), y, z, 0, side * 0.08, -side * 0.1, 1.55);
    });
  }
  // bogie wheels at elbows and knees from the train
  beast.legs.forEach((leg) => {
    add("train", leg.lower, single((pile) => {
      for (const y of [-0.2, -1.55]) {
        pile.add(new THREE.CylinderGeometry(0.66, 0.66, 0.24, 18), "steel", {at: [leg.side * 0.95, y, -0.1], turn: [0, 0, q]});
        pile.add(new THREE.CylinderGeometry(0.22, 0.22, 0.45, 8), "brass", {at: [leg.side * 0.95, y, -0.1], turn: [0, 0, q]});
      }
      addRod(pile, [leg.side * 1.1, -0.2, -0.1], [leg.side * 1.1, -1.55, -0.1], 0.13, "red");
    }), 0, 0, 0);
    add("harbour", leg.upper, single((pile) => {
      pile.add(box(0.7, 2.6, 1.6, 0.12), leg.side > 0 ? "orange" : "blue", {at: [leg.side * 1.15, -1.4, 0]});
      for (let k = 0; k < 7; k += 1) pile.add(box(0.1, 2.4, 0.09), "dark", {at: [leg.side * 1.54, -1.4, -0.66 + k * 0.22]});
    }), 0, 0, 0);
  });
  // house roofs on his back
  // turned so that their gables look out to the sides: a house is known by that outline
  add("train", beast.torso, buildRoof(material, 0xe8401c), -2.2, 1.8, -4.4, 0, Math.PI / 2 + 0.2, 0, 1.3);
  add("train", beast.torso, buildRoof(material, 0x22b060), 2.4, 2.3, -0.4, 0, Math.PI / 2 - 0.2, 0, 1.2);
  add("train", beast.torso, buildRoof(material, 0x2a80f0), -2.6, 2.7, 1.3, 0, Math.PI / 2 + 0.1, 0, 1.05);
  // the ferris wheels in his shoulders, turning
  const wheels = [-1, 1].map((side) => add("power", beast.torso, buildWheel(material, 2.5), side * 3.95, 1.5, 3.7, 0, 0, -side * 0.06, 1));
  // the crane that becomes his tail
  beast.tail.forEach((part, i) => {
    if (i < 1) return;
    const r = 1.05 - i * 0.075;
    add("power", part, single((pile) => {
      for (const x of [-r, r]) for (const y of [-r, r]) addRod(pile, [x, y, -0.62], [x, y, 0.62], 0.11, "yellow");
      for (const x of [-r, r]) { addRod(pile, [x, -r, -0.6], [x, r, 0.6], 0.07, "yellow"); addRod(pile, [x, -r, -0.6], [x, r, -0.6], 0.07, "yellow"); }
      for (const y of [-r, r]) addRod(pile, [-r, y, -0.6], [r, y, 0.6], 0.07, "yellow");
      if (i === beast.tail.length - 1) {
        addChain(pile, [0, -r, 0], [0, -r - 2.4, 0.01], 0, 0.22);
        pile.add(new THREE.TorusGeometry(0.55, 0.18, 8, 20, Math.PI * 1.5), "red", {at: [0, -r - 2.9, 0], turn: [0, q, 0]});
      }
    }), 0, 0, 0);
  });
  // two chimneys of the power station on his hips
  for (const side of [-1, 1]) {
    add("power", beast.torso, single((pile, group) => {
      pile.add(new THREE.CylinderGeometry(0.52, 0.75, 4.2, 16), "cream", {at: [0, 2.1, 0]});
      for (const y of [2.5, 3.7]) pile.add(new THREE.CylinderGeometry(0.6, 0.66, 0.55, 16), "red", {at: [0, y, 0]});
      pile.add(new THREE.TorusGeometry(0.52, 0.12, 8, 20), "dark", {at: [0, 4.2, 0], turn: [q, 0, 0]});
      const fire = new THREE.Mesh(new THREE.CircleGeometry(0.48, 16).rotateX(-q), lit(0xff7020, 3));
      fire.position.y = 4.22;
      group.add(fire);
    }), side * 1.45, 1.1, -3.5, -0.3, 0, -side * 0.38, 1);
  }
  // ship hulls as ribs round his chest and belly
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k += 1) {
      const rib = add("harbour", beast.torso, single((pile, group) => {
        const hull = buildForm([{z: -3.2, w: 0.14, y: 0, top: 0.28, bot: 0.28}, {z: -2, w: 0.42, y: 0, top: 0.5, bot: 0.48}, {z: 2, w: 0.46, y: 0, top: 0.52, bot: 0.5}, {z: 3.4, w: 0.08, y: 0.15, top: 0.4, bot: 0.1}], 0.5);
        pile.add(buildPlate(hull.surface, -3.2, 3.4, 0, Math.PI * 2, {thick: 0.08, nu: 14, nv: 12}), k === 1 ? "dark" : "red");
        pile.add(box(0.8, 0.1, 5.2), "cream", {at: [0, 0.52, 0]});
        for (let p = 0; p < 7; p += 1) {
          const port = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), lit(0xffd27a, 2.4));
          port.position.set(side * 0.55, 0.05, -1.8 + p * 0.6);
          port.rotation.y = side * q;
          group.add(port);
        }
        if (k === 1) {
          const board = nameBoard(4.2, 0.78, {back: "#141416", ink: "#f6f0de", rim: false});
          board.position.set(side * 0.58, 0.04, 0);
          board.rotation.y = side * q;
          group.children.filter((child) => child.geometry?.type === "CircleGeometry").forEach((child) => { child.visible = false; });
          group.add(board);
        }
      }), side * (3.2 - k * 0.18), 0.45 - k * 1.05, 0.3 - k * 0.25, 0.05 * k, side * 0.02, -side * k * 0.25, 1);
      rib.renderOrder = 1;
    }
  }
  // the stadium on his hips, the mountain on his shoulders
  add("harbour", beast.torso, buildStadium(material, random), 0, 2.0, -3.9, -0.12, 0, 0, 0.27);
  const rock = new THREE.MeshStandardMaterial({color: 0x9a6a50, emissive: 0x2a1a14, roughness: 0.9, flatShading: true});
  const snow = new THREE.MeshStandardMaterial({color: 0xf0f6ff, emissive: 0x506080, roughness: 0.6, flatShading: true});
  for (const [x, y, z, size, turn] of [[-2.1, 3.1, 2.6, 1.5, 0.4], [2.2, 3.0, 2.9, 1.75, -0.35], [-1.7, 2.3, -0.9, 1.0, 0.3], [1.7, 2.2, -2.3, 0.9, -0.3], [-1.3, 3.2, 4.4, 0.85, 0.3]]) {
    const peak = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(1, 1.9, 7, 3), rock);
    const spots = body.geometry.attributes.position;
    for (let i = 0; i < spots.count; i += 1) {
      const px = spots.getX(i), py = spots.getY(i), pz = spots.getZ(i);
      const bump = 1 + 0.3 * Math.sin(px * 7 + py * 5) * Math.sin(pz * 6 + py * 3);
      spots.setXYZ(i, px * bump, py, pz * bump);
    }
    body.geometry.computeVertexNormals();
    body.position.y = 0.95;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.72, 7), snow);
    cap.position.y = 1.62;
    peak.add(body, cap);
    addLamp(peak, 0, 2.1, 0, 0xff5030, 0.6);
    add("mountain", beast.torso, peak, x * 1.15, y - 0.5, z, -0.08, turn * 3, turn, size * 1.5);
  }

  // show: `grown(meal)` gives 0..1 how far this meal's part has come out
  const show = (t, grown) => {
    for (const {meal, object} of list) {
      const share = grown(meal);
      object.visible = share > 0.001;
      const pop = share >= 1 ? 1 : 1 + 2.7 * (share - 1) ** 3 + 1.7 * (share - 1) ** 2;
      object.scale.setScalar(object.userData.size * Math.max(0.001, pop));
    }
    wheels.forEach((wheel, i) => { wheel.rotation.x = t * (i ? 0.7 : 0.9); });
  };

  return {list, show};
}
