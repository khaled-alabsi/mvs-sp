// One house of the town, and the parts its legs are made of. A house is a house: no face, no arms, only lit windows.
// Its own space: the middle of its foot is at 0, 0, 0, its street front looks to +z.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {mix} from "./song.js";

const {PI, sin, cos, atan2, hypot} = Math;
const FLOOR = 2.3;

// Lays the texture by the place in the house, so a brick has one size on every wall
function mapByPlace(geometry, tile) {
  const place = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const uv = new Float32Array(place.count * 2);
  for (let index = 0; index < place.count; index += 1) {
    const [x, y, z] = [place.getX(index), place.getY(index), place.getZ(index)];
    const [nx, ny, nz] = [Math.abs(normal.getX(index)), Math.abs(normal.getY(index)), Math.abs(normal.getZ(index))];
    uv.set(ny > nx && ny > nz ? [x / tile, z / tile] : nx > nz ? [z / tile, y / tile] : [x / tile, y / tile], index * 2);
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

// Collects the pieces of one thing and joins them into one mesh per material
export function buildCollector(materialDict) {
  const listDict = {};
  const add = (name, geometry, {at = [0, 0, 0], turn = [0, 0, 0], keepUv = false} = {}) => {
    const piece = geometry.index ? geometry.toNonIndexed() : geometry;
    piece.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at));
    if (!keepUv) mapByPlace(piece, materialDict[name].userData.tile);
    (listDict[name] ??= []).push(piece);
  };
  const box = (name, wide, tall, deep, x, y, z, turn) => add(name, new THREE.BoxGeometry(wide, tall, deep), {at: [x, y, z], turn});
  const finish = (lean = [0, 0]) => {
    const group = new THREE.Group();
    for (const [name, list] of Object.entries(listDict)) {
      const geometry = mergeGeometries(list);
      // age: the whole thing sags a little to one side
      const place = geometry.attributes.position;
      for (let index = 0; index < place.count; index += 1) {
        const y = place.getY(index);
        place.setX(index, place.getX(index) + lean[0] * y);
        place.setZ(index, place.getZ(index) + lean[1] * y);
      }
      const mesh = new THREE.Mesh(geometry, materialDict[name]);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  };
  return {add, box, finish};
}

// One slope of a roof: rows of slates lying on each other, and some slates that sit askew
function addSlope(parts, random, slate, {half, rise, long, base, way, along}) {
  const slopeLength = hypot(half + 0.35, rise);
  const tilt = atan2(rise, half + 0.35);
  const rows = 9;
  for (let row = 0; row < rows; row += 1) {
    const share = (row + 0.5) / rows;
    const [out, up] = [(half + 0.35) * (1 - share), base + rise * share + 0.02 * row];
    const pieces = 5;
    for (let piece = 0; piece < pieces; piece += 1) {
      const slip = random() < 0.1 ? 0.07 : 0;
      const centre = ((piece + 0.5) / pieces - 0.5) * long;
      // each row is a little flatter than the slope, so its lower edge stands off the row below
      const geometry = new THREE.BoxGeometry(long / pieces - 0.02, 0.1, slopeLength / rows + 0.16)
        .rotateZ((random() - 0.5) * 0.03).rotateX(way * (tilt - 0.09 - slip)).translate(centre, up - slip, way * out);
      parts.add(slate, geometry, {turn: along ? [0, PI / 2, 0] : [0, 0, 0]});
    }
  }
}

// The three corners of a gable, with some thickness
function buildGable(half, rise, thick) {
  const shape = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]);
  return new THREE.ExtrudeGeometry(shape, {depth: thick, bevelEnabled: false}).translate(0, 0, -thick / 2);
}

export function chooseHouse(random, index) {
  const pick = (list) => list[(random() * list.length) | 0];
  const floors = random() < 0.62 ? 2 : 3;
  const brick = pick(["brickRed", "brickRed", "brickOchre", "brickDark"]);
  const plaster = pick(["plasterCream", "plasterCream", "plasterSage", "plasterRose", "plasterBlue"]);
  return {
    index, floors, brick, plaster,
    wide: mix(3.8, 5, random()), deep: mix(3.6, 4.6, random()),
    kind: ["timber", "brick", "plaster"][index % 3],
    slate: random() < 0.65 ? "slateBlue" : "slateRust",
    gableFront: random() < 0.45,
    pitch: mix(0.75, 1.25, random()),
    lean: [(random() - 0.5) * 0.03, (random() - 0.5) * 0.02],
    hasBay: random() < 0.3, hasBalcony: random() < 0.25, hasStair: random() < 0.3,
    legKind: ["pipe", "beam", "column"][(index + (random() < 0.3 ? 1 : 0)) % 3],
  };
}

// A window: frame, sill, bars, curtain and pots around one pane of lit glass. `front` says which wall: 0 front, 1 back, 2 and 3 the sides
function addWindow(parts, random, paneList, {x, y, z, side, wide, tall, floorShare, shutters, pots}) {
  const turn = [0, [0, PI, PI / 2, -PI / 2][side], 0];
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(x, y, z);
  const place = (name, width, height, depth, dx, dy, dz, spin = 0) => {
    const geometry = new THREE.BoxGeometry(width, height, depth).rotateZ(spin).translate(dx, dy, dz).applyMatrix4(matrix);
    parts.add(name, geometry);
  };
  for (const way of [-1, 1]) {
    place("paint", 0.1, tall + 0.2, 0.16, way * (wide / 2 + 0.05), 0, 0.05);
    place("paint", wide + 0.1, 0.1, 0.16, 0, way * (tall / 2 + 0.05), 0.05);
  }
  place("paint", 0.045, tall, 0.06, 0, 0, 0.07);
  place("paint", wide, 0.045, 0.06, 0, tall * 0.18, 0.07);
  place("stone", wide + 0.36, 0.13, 0.34, 0, -tall / 2 - 0.14, 0.13);
  place("stone", wide + 0.26, 0.16, 0.2, 0, tall / 2 + 0.17, 0.06);
  if (shutters) {
    for (const way of [-1, 1]) {
      const swing = (random() - 0.5) * 0.14;
      place("shutter", wide * 0.46, tall + 0.04, 0.07, way * (wide * 0.73 + 0.13), 0, 0.09, swing);
      for (const bar of [-0.3, 0.3]) place("timber", wide * 0.46, 0.06, 0.04, way * (wide * 0.73 + 0.13), bar * tall, 0.14, swing);
    }
  }
  if (pots) {
    for (let pot = 0; pot < 2; pot += 1) {
      const at = [(pot - 0.5) * wide * 0.55 + (random() - 0.5) * 0.1, -tall / 2 + 0.03, 0.2];
      parts.add("pot", new THREE.CylinderGeometry(0.11, 0.075, 0.2, 9).translate(...at).applyMatrix4(matrix));
      for (let leaf = 0; leaf < 6; leaf += 1) {
        const tuft = new THREE.IcosahedronGeometry(0.075 + random() * 0.05, 0).translate(at[0] + (random() - 0.5) * 0.18, at[1] + 0.17 + random() * 0.16, at[2] + (random() - 0.5) * 0.1);
        parts.add("leaf", tuft.applyMatrix4(matrix));
      }
    }
  }
  const pane = new THREE.PlaneGeometry(wide, tall).translate(0, 0, 0.02).applyMatrix4(matrix).toNonIndexed();
  const seed = random();
  const about = new Float32Array(pane.attributes.position.count * 3);
  for (let index = 0; index < pane.attributes.position.count; index += 1) about.set([floorShare, seed, paneList.length], index * 3);
  pane.setAttribute("aAbout", new THREE.BufferAttribute(about, 3));
  paneList.push(pane);
}

export function buildHouse(spec, materialDict, paneMaterial, random) {
  const {wide, deep, floors, kind, brick, plaster, slate} = spec;
  const parts = buildCollector(materialDict);
  const paneList = [];
  const [halfW, halfD, height] = [wide / 2, deep / 2, floors * FLOOR];

  // 1. The walls, floor by floor: stone foot, brick or plaster, a timber frame where the house has one
  parts.box("stone", wide + 0.3, 0.45, deep + 0.3, 0, 0.22, 0);
  for (let floor = 0; floor < floors; floor += 1) {
    const jut = kind === "timber" && floor ? 0.16 : 0;
    const wall = kind === "brick" || (kind === "timber" && !floor) ? brick : plaster;
    const y = floor * FLOOR;
    parts.box(wall, wide + jut * 2, FLOOR, deep + jut * 2, 0, y + FLOOR / 2 + 0.2, 0);
    if (kind === "timber" && floor) {
      const [w, d] = [halfW + jut, halfD + jut];
      for (const z of [-d, d]) {
        parts.box("timber", wide + jut * 2 + 0.1, 0.2, 0.12, 0, y + 0.28, z);
        parts.box("timber", wide + jut * 2 + 0.1, 0.18, 0.12, 0, y + FLOOR + 0.12, z);
        for (let post = 0; post < 4; post += 1) parts.box("timber", 0.16, FLOOR, 0.11, -w + (post * w * 2) / 3, y + FLOOR / 2 + 0.2, z);
        for (const way of [-1, 1]) parts.box("timber", 0.13, FLOOR * 1.05, 0.09, way * w * 0.67, y + FLOOR / 2 + 0.2, z + Math.sign(z) * 0.01, [0, 0, way * 0.55]);
        for (let joist = 0; joist < 6; joist += 1) parts.box("timber", 0.18, 0.18, 0.34, -w + 0.3 + (joist * (w * 2 - 0.6)) / 5, y + 0.14, z - Math.sign(z) * 0.08);
      }
      for (const x of [-w, w]) {
        parts.box("timber", 0.12, 0.2, deep + jut * 2, x, y + 0.28, 0);
        for (const way of [-1, 0, 1]) parts.box("timber", 0.11, FLOOR, 0.15, x, y + FLOOR / 2 + 0.2, way * (d - 0.08));
      }
    } else if (floor) parts.box("stone", wide + 0.16, 0.14, deep + 0.16, 0, y + 0.22, 0);
  }
  if (kind === "brick") {
    for (const x of [-halfW, halfW]) for (const z of [-halfD, halfD]) {
      for (let course = 0; course < height / 0.5 - 1; course += 1) parts.box("stone", course % 2 ? 0.4 : 0.26, 0.3, course % 2 ? 0.26 : 0.4, x, 0.62 + course * 0.5, z);
    }
  }

  // 2. The roof: two slopes of slates, the gables, a ridge, boards under the eaves
  const top = height + 0.2;
  const along = spec.gableFront;
  const lid = buildCollector(materialDict);      // the roof is its own thing, so a blow from below can lift it
  const [half, long] = along ? [halfW, deep] : [halfD, wide];
  const rise = half * spec.pitch;
  for (const way of [-1, 1]) addSlope(lid, random, slate, {half, rise, long: long + 0.55, base: top - 0.12, way, along});
  for (const way of [-1, 1]) {
    const gable = buildGable(half, rise, 0.14);
    if (along) parts.add(kind === "brick" ? brick : plaster, gable, {at: [0, top, way * (halfD - 0.04)]});
    else parts.add(kind === "brick" ? brick : plaster, gable, {at: [way * (halfW - 0.04), top, 0], turn: [0, PI / 2, 0]});
    const beam = hypot(half + 0.3, rise);
    for (const side of [-1, 1]) {
      const at = [side * (half + 0.3) / 2, top + rise / 2 - 0.06, way * (long / 2 + 0.22)];
      const board = new THREE.BoxGeometry(beam, 0.16, 0.1).rotateZ(-side * atan2(rise, half + 0.3)).translate(...at);
      parts.add("timber", board, {turn: along ? [0, 0, 0] : [0, PI / 2, 0]});
    }
  }
  lid.add("iron", new THREE.CylinderGeometry(0.11, 0.11, long + 0.6, 8).rotateZ(PI / 2), {at: [0, top + rise + 0.14, 0], turn: along ? [0, PI / 2, 0] : [0, 0, 0]});

  // 3. Chimneys, with their caps and pots. Their mouths are kept for the flames
  const mouthList = [];
  const chimneys = random() < 0.4 ? 2 : 1;
  for (let number = 0; number < chimneys; number += 1) {
    const x = (number ? -1 : 1) * halfW * mix(0.45, 0.7, random());
    const z = -halfD * mix(0.2, 0.55, random());
    const tall = rise + mix(0.7, 1.5, random());
    parts.box(brick, 0.62, tall, 0.5, x, top + tall / 2, z);
    parts.box("stone", 0.82, 0.14, 0.7, x, top + tall + 0.06, z);
    for (const shift of [-0.15, 0.15]) parts.add("pot", new THREE.CylinderGeometry(0.1, 0.13, 0.36, 10, 1, true), {at: [x + shift, top + tall + 0.3, z]});
    mouthList.push([x + spec.lean[0] * (top + tall), top + tall + 0.52, z + spec.lean[1] * (top + tall)]);
  }

  // 4. Windows on every wall, floor by floor
  for (let floor = 0; floor < floors; floor += 1) {
    const jut = kind === "timber" && floor ? 0.16 : 0;
    const y = floor * FLOOR + 1.45;
    const floorShare = (floor + 0.5) / floors;
    const shutters = kind !== "timber" && random() < 0.4;
    const acrossList = wide > 4.3 ? [-0.62, 0, 0.62] : [-0.48, 0.48];
    for (const [side, z] of [[0, halfD + jut], [1, -halfD - jut]]) {
      for (const across of acrossList) {
        const isDoor = !floor && !side && across === acrossList[acrossList.length - 1];
        if (isDoor) {
          const x = across * halfW;
          parts.box("shutter", 0.84, 1.7, 0.1, x, 1.3, z + 0.02);
          parts.box("stone", 1.14, 0.18, 0.28, x, 2.25, z + 0.06);
          parts.box("stone", 1.1, 0.16, 0.5, x, 0.36, z + 0.2);
          parts.add("iron", new THREE.SphereGeometry(0.05, 6, 5), {at: [x + 0.28, 1.25, z + 0.1]});
          continue;
        }
        addWindow(parts, random, paneList, {x: across * halfW * (side ? -1 : 1), y, z, side, wide: acrossList.length > 2 ? 0.68 : 0.86, tall: 1.05,
                                            floorShare, shutters: shutters && acrossList.length < 3, pots: random() < 0.3});
      }
    }
    for (const [side, x] of [[2, halfW + jut], [3, -halfW - jut]]) {
      addWindow(parts, random, paneList, {x, y, z: (random() - 0.5) * deep * 0.3, side, wide: 0.72, tall: 1.0, floorShare, shutters: false, pots: random() < 0.15});
    }
  }

  // 5. What one house has and the next has not: a bay window's little roof, a balcony, a fire stair, pipes and cables
  if (spec.hasBay) {
    parts.box("timber", wide * 0.55, 0.1, 0.8, -halfW * 0.2, FLOOR + 0.25, halfD + 0.38, [0.32, 0, 0]);
    parts.box(slate, wide * 0.58, 0.07, 0.85, -halfW * 0.2, FLOOR + 0.33, halfD + 0.38, [0.32, 0, 0]);
    for (const way of [-1, 1]) parts.box("iron", 0.06, 0.06, 0.8, -halfW * 0.2 + way * wide * 0.25, FLOOR + 0.05, halfD + 0.34, [-0.55, 0, 0]);
  }
  if (spec.hasBalcony) {
    const y = (floors - 1) * FLOOR + 0.5;
    parts.box("timber", wide * 0.8, 0.12, 0.8, 0, y, halfD + 0.5);
    parts.box("iron", wide * 0.8, 0.07, 0.07, 0, y + 0.75, halfD + 0.88);
    for (let bar = 0; bar <= 12; bar += 1) parts.box("iron", 0.045, 0.75, 0.045, (bar / 12 - 0.5) * wide * 0.8, y + 0.38, halfD + 0.88);
    for (const way of [-1, 1]) parts.box("timber", 0.12, 0.12, 1, way * wide * 0.3, y - 0.36, halfD + 0.36, [-0.75, 0, 0]);
  }
  if (spec.hasStair) {
    for (let step = 0; step < 12; step += 1) parts.box("iron", 0.7, 0.07, 0.3, -halfW - 0.45, 0.5 + step * 0.34, halfD - 0.4 - step * 0.28);
    parts.box("iron", 0.06, 0.06, 5.2, -halfW - 0.8, 3.2, halfD - 2, [0.88, 0, 0]);
    parts.box("iron", 0.9, 0.08, 0.9, -halfW - 0.45, 4.6, -halfD + 0.3);
  }
  const pipeX = halfW + 0.14;
  parts.add("copper", new THREE.CylinderGeometry(0.075, 0.075, height, 8), {at: [pipeX, height / 2 + 0.25, halfD + 0.1]});
  parts.add("copper", new THREE.CylinderGeometry(0.08, 0.08, long + 0.55, 8).rotateZ(PI / 2), {at: [0, top - 0.02, halfD + 0.36]});
  for (let clip = 1; clip < floors * 2; clip += 1) parts.box("iron", 0.22, 0.07, 0.22, pipeX, clip * 1.15, halfD + 0.1);
  const cable = new THREE.CatmullRomCurve3([new THREE.Vector3(-halfW, height - 0.3, halfD + 0.05), new THREE.Vector3(0, height - 0.9, halfD + 0.3),
                                           new THREE.Vector3(halfW, height - 0.45, halfD + 0.05)]);
  parts.add("iron", new THREE.TubeGeometry(cable, 14, 0.022, 4), {});

  const group = parts.finish(spec.lean);
  const panes = mergeGeometries(paneList);
  const place = panes.attributes.position;
  for (let index = 0; index < place.count; index += 1) {
    place.setX(index, place.getX(index) + spec.lean[0] * place.getY(index));
    place.setZ(index, place.getZ(index) + spec.lean[1] * place.getY(index));
  }
  const glass = new THREE.Mesh(panes, paneMaterial);
  const roof = lid.finish(spec.lean);
  group.add(roof);
  const house = {group, roof, mouthList, height: top + rise, eave: top, spec, column: 0, awake: 1, single: 0};
  glass.onBeforeRender = () => {
    for (const name of ["column", "awake", "single"]) paneMaterial.uniforms[name].value = house[name];
    paneMaterial.uniformsNeedUpdate = true;
  };
  group.add(glass);

  return house;
}

// The glass of every window. Each pane knows its column along the town and its floor: together the windows are the equalizer.
// `uniforms.column` is set per house just before it is drawn
export function buildPaneMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: {bandList: shared.bandList, equalizer: shared.equalizer, strength: shared.strength,column: {value: 0}, awake: {value: 1}, single: {value: 0}, skyTint: shared.skyTint},
    vertexShader: `attribute vec3 aAbout; uniform float column; varying vec2 vUv; varying vec3 vAbout; varying float vAcross, vFacing;
      void main() {
        vUv = uv; vAbout = aAbout;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vAcross = column + position.x * 0.7;
        vec3 way = normalize(mat3(modelMatrix) * normal);
        vFacing = abs(dot(way, normalize(cameraPosition - world.xyz)));
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float bandList[64]; uniform float equalizer, strength, awake,single, column; uniform vec3 skyTint;
      varying vec2 vUv; varying vec3 vAbout; varying float vAcross, vFacing;
      float chance(float n) { vec3 q = fract(vec3(n) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec2 uv = fract(vUv);
        float floorShare = vAbout.x, seed = vAbout.y;
        float band = bandList[int(clamp(column, 0.0, 63.0))];
        float byBand = smoothstep(floorShare - 0.12, floorShare + 0.04, band * 1.15);
        float asleep = step(0.82, chance(seed * 91.0)) * 0.75;
        float lit = mix(asleep, mix(0.07, 1.25, byBand), equalizer) * awake;
        if (single > 0.5) lit = step(vAbout.z, 0.5) * 0.7;      // the one window where somebody is still up
        vec3 warm = mix(vec3(1.0, 0.5, 0.14), vec3(1.0, 0.74, 0.36), chance(seed * 7.0));
        // a lamp somewhere in the room, the curtain drawn to the sides, the room darker at the floor
        float lamp = exp(-length((uv - vec2(0.3 + seed * 0.4, 0.55)) * vec2(1.6, 1.2)) * 2.2);
        float fold = sin(uv.x * 38.0 + seed * 9.0) * 0.5 + 0.5;
        float open = 0.12 + chance(seed * 3.0) * 0.26;
        float curtain = smoothstep(open + 0.02, open - 0.02, min(uv.x, 1.0 - uv.x) - (1.0 - uv.y) * 0.07 * (seed - 0.3));
        vec3 room = warm * (0.34 + lamp * 0.95) * (0.55 + 0.45 * uv.y);
        vec3 cloth = warm * mix(vec3(1.0, 0.45, 0.3), vec3(0.7, 0.75, 0.55), chance(seed * 5.0)) * (0.55 + fold * 0.45);
        vec3 glow = mix(room, cloth, curtain) * lit;
        // dark glass with the sky in it
        float glint = smoothstep(0.12, 0.0, abs(uv.x + uv.y * 0.6 - 0.9 - seed * 0.3)) * 0.35;
        vec3 glass = skyTint * (0.16 + 0.22 * uv.y + glint) * (1.3 - vFacing * 0.5);
        gl_FragColor = vec4(glass * (1.0 - min(lit, 1.0) * 0.75) + glow * 0.72 * strength, 1.0);
      }`,
    side: THREE.FrontSide,
  });
}

// The pieces a leg is made of, one unit long along -y from the joint, so a leg of any length is one of them stretched
export function buildLegParts(materialDict) {
  const kindDict = {};
  for (const kind of ["pipe", "beam", "column"]) {
    const build = (isShin) => {
      const parts = buildCollector(materialDict);
      const thick = isShin ? 0.8 : 1;
      if (kind === "pipe") {
        parts.add("copper", new THREE.CylinderGeometry(0.27 * thick, 0.25 * thick, 1, 12), {at: [0, -0.5, 0]});
        parts.add("iron", new THREE.CylinderGeometry(0.08, 0.08, 0.86, 7), {at: [0.34 * thick, -0.5, 0]});
        for (const y of [-0.07, -0.33, -0.66, -0.93]) parts.add("iron", new THREE.CylinderGeometry(0.34 * thick, 0.34 * thick, 0.055, 12), {at: [0, y, 0]});
      } else if (kind === "beam") {
        for (const x of [-0.17, 0.17]) parts.box("timber", 0.24 * thick, 1, 0.34 * thick, x * thick, -0.5, 0);
        for (const y of [-0.1, -0.5, -0.9]) {
          parts.box("iron", 0.68 * thick, 0.06, 0.42 * thick, 0, y, 0);
          for (const x of [-0.17, 0.17]) parts.add("iron", new THREE.SphereGeometry(0.055, 6, 5), {at: [x * thick, y, 0.22 * thick]});
        }
        parts.box("timber", 0.1, 0.5, 0.12, 0, -0.3, 0, [0, 0, 0.6]);
        parts.box("timber", 0.1, 0.5, 0.12, 0, -0.7, 0, [0, 0, -0.6]);
      } else {
        parts.box("brickDark", 0.58 * thick, 0.9, 0.58 * thick, 0, -0.5, 0);
        for (const y of [-0.06, -0.94]) parts.box("stone", 0.78 * thick, 0.11, 0.78 * thick, 0, y, 0);
        for (const x of [-1, 1]) for (const z of [-1, 1]) parts.box("iron", 0.07, 0.92, 0.07, x * 0.3 * thick, -0.5, z * 0.3 * thick);
      }
      // the joint: an axle with a bolted plate on each end
      parts.add("iron", new THREE.CylinderGeometry(0.2, 0.2, 0.86 * thick, 12).rotateX(PI / 2), {at: [0, 0, 0]});
      for (const z of [-0.45, 0.45]) {
        parts.add("iron", new THREE.CylinderGeometry(0.34 * thick, 0.34 * thick, 0.09, 8).rotateX(PI / 2), {at: [0, 0, z * thick]});
        for (let bolt = 0; bolt < 5; bolt += 1) {
          parts.add("copper", new THREE.SphereGeometry(0.05, 6, 4), {at: [cos(bolt * 1.257) * 0.22 * thick, sin(bolt * 1.257) * 0.06, z * thick * 1.14]});
        }
      }
      return parts.finish();
    };
    const foot = buildCollector(materialDict);
    foot.add("stone", new THREE.CylinderGeometry(0.46, 0.66, 0.36, 8), {at: [0, 0.18, 0]});
    foot.add("iron", new THREE.CylinderGeometry(0.5, 0.5, 0.12, 8), {at: [0, 0.4, 0]});
    foot.add("iron", new THREE.SphereGeometry(0.24, 10, 8), {at: [0, 0.54, 0]});
    for (let toe = 0; toe < 4; toe += 1) {
      foot.box(kind === "beam" ? "timber" : "stone", 0.5, 0.2, 0.32, cos(toe * PI / 2 + 0.4) * 0.64, 0.11, sin(toe * PI / 2 + 0.4) * 0.64, [0, -(toe * PI / 2 + 0.4), 0]);
    }
    kindDict[kind] = {thigh: build(false), shin: build(true), foot: foot.finish()};
  }
  return kindDict;
}
