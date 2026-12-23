// The garden's own places for `serpent`, each with the way the snake lies or moves there and the lens that looks at it: a long basin with a
// colonnade, open water, a stair, a round tower, a bridge of its own coil, a row of arches, a far stretch of mist, a fallen colossal column, and a
// gate whose chains burst. A way is a track the body crawls along: the head at `head` units from its start, the body behind it.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";
import {buildMarble} from "./serpent-glsl.js";
import {buildArch, buildColumn, lathe} from "./serpent-world.js";

export const PLACE_AT = {
  glide: [125, 55], swim: [-20, 175], rest: [78, 80], tower: [-100, 20], bridge: [-82, 110], arches: [0, -140], mist: [135, -85], column: [-72, -85], gate: [82, -40],
};
export const PLACE_NAMES = Object.keys(PLACE_AT);

// A track through `spotList` (from the tail's side to the head's), read by the length along it; before its start it dives into the water
function buildTrack(spotList) {
  const curve = new THREE.CatmullRomCurve3(spotList.map((spot) => new THREE.Vector3(...spot)), false, "centripetal");
  curve.arcLengthDivisions = 600;
  const points = curve.getSpacedPoints(500);
  const long = curve.getLength();
  const first = points[0];
  const before = first.clone().sub(points[6]).setY(0).normalize();
  const end = points[500].clone().sub(points[494]).normalize();

  return {long, at(u, into) {
    if (u < 0) return into.copy(first).addScaledVector(before, -u * 0.6).setY(first.y + u * 0.5);
    if (u > long) return into.copy(points[500]).addScaledVector(end, u - long);
    const place = (u / long) * 500;
    const low = Math.min(499, Math.floor(place));
    return into.lerpVectors(points[low], points[low + 1], place - low);
  }};
}

const wavy = (from, to, step, spot) => Array.from({length: Math.floor((to - from) / step) + 1}, (_, number) => spot(from + number * step));

// `lift`: how high the head is raised out of the way, over the first `neck` units. `speed`: how fast it crawls. `dir`: where the head looks, if
// not along its way. `wave`: how much the body sways from side to side as it goes
const WAYS = {
  glide: {track: wavy(-260, 60, 13, (x) => [x, 1.6 + 1.4 * Math.max(0, Math.sin(x * 0.11)), 8 * Math.sin(x * 0.075)]), head: 270, speed: 7, lift: 6.5, neck: 14, wave: 0.6, dir: null},
  swim: {track: wavy(-260, 90, 12, (x) => [x, -1.7, 8 * Math.sin(x * 0.06)]), head: 262, speed: 9, lift: 3, neck: 9, wave: 0.9, dir: null, hump: 2.2},
  rest: {track: [[-70, -4, -70], [-48, -1, -46], [-30, 1, -30], [-20, 2.4, -12], [-6, 6, -10], [9, 6.2, -8], [12, 6, 0], [4, 5.6, 1], [0, 5.4, 3], [0, 5.4, 8]], head: null, speed: 0.5, lift: 0, neck: 1, wave: 0, dir: [0, -0.02, 1]},
  bridge: {track: [[-60, -4, -70], [-30, -1, -44], [-12, 1.5, -22], [10, 1.8, -15], [22, 2, 2], [19, 4, 18], [10, 13, 24], [-4, 16, 25], [-16, 11, 21], [-20, 3.5, 8], [-13, 4, -4], [-5, 6.5, -3], [0, 7.5, 2]], head: null, speed: 2.2, lift: 0, neck: 1, wave: 0.3, dir: [0, -0.08, 1]},
  arches: {track: wavy(-260, 44, 8, (x) => [x, 7 + 2.6 * Math.sin(x * 0.224), 3.5 * Math.sin(x * 0.19)]), head: 268, speed: 5, lift: 1.5, neck: 10, wave: 0.3, dir: null},
  mist: {track: wavy(-270, 20, 12, (z) => [13 * Math.sin(z * 0.055), 6 + 1.5 * Math.sin(z * 0.09), z]), head: 232, speed: 9, lift: 4, neck: 16, wave: 0.5, dir: [0, -0.06, 1]},
  column: {track: [[-90, -4, -60], [-60, -1, -34], [-34, 1.5, -12], [-22, 2, 8], [-14, 8, 10], [-8, 13.5, 1], [0, 13, -9], [11, 6, -11], [17, 2.5, 0], [15, 4, 10], [9, 9, 13], [6, 10.5, 16]], head: null, speed: 1.6, lift: 0, neck: 1, wave: 0.3, dir: [-0.25, -0.1, 1]},
  gate: {track: [[-80, -4, -130], [-40, 0, -96], [6, 2, -74], [-14, 2.2, -52], [10, 2.6, -34], [-4, 4, -20], [0, 7, -10], [0, 8, 0], [0, 8.5, 12], [0, 9, 24]], head: null, speed: 7.5, lift: 0, neck: 1, wave: 0.2, dir: [0, -0.04, 1]},
};
// the tower's way goes twice round it and leaves it at the front, the head hanging down
WAYS.tower = {track: [[-50, -4, -34], [-24, -1, -26], ...Array.from({length: 41}, (_, number) => {
  const angle = -Math.PI / 2 + (number / 40) * (Math.PI * 4 - 0.45);
  const radius = 11.6;
  return [Math.cos(angle) * radius, 0.5 + number * 0.72, Math.sin(angle) * radius];
}), [6, 29.5, 13], [4, 25, 16], [2, 20.5, 17.5]], head: null, speed: 0.8, lift: 0, neck: 1, wave: 0, dir: [0, -0.55, 0.85]};
// the head starts so far before its way's end that it can crawl on in the view
const BACK_FROM_END = {rest: 2, tower: 4, bridge: 9, column: 7, gate: 30};

export function buildPlaces(random) {
  const group = new THREE.Group();
  const marble = buildMarble();
  const solidList = [];
  const placeDict = {};
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const site = (name) => {
    const [x, z] = PLACE_AT[name];
    const own = new THREE.Group();
    own.position.set(x, 0, z);
    group.add(own);
    placeDict[name] = own;
    return {own, solid: (atX, atZ, radius, top) => solidList.push([x + atX, z + atZ, radius, top])};
  };
  const column = (where, x, z, high, {radius = 1.4, broken = false, y = -0.4} = {}) => {
    add(where.own, buildColumn(radius, high, broken, random), marble, x, y, z).rotation.y = random() * 6;
    where.solid(x, z, radius * 1.9, y + high + (broken ? 4 : 6));
  };

  // the long basin: two low walls with a colonnade on each
  {
    const where = site("glide");
    for (const side of [-1, 1]) {
      const rim = lathe([[0, -1], [1.6, -1], [1.8, 0.6], [1.5, 1.1], [1.7, 1.5], [0, 1.6]], 10).scale(1, 1, 1);
      for (let x = -66; x <= 66; x += 4.2) add(where.own, rim, marble, x, 0, side * 17);
      for (let x = -60; x <= 60; x += 15) column(where, x + (side > 0 ? 7 : 0), side * 17, 13 + random() * 5, {broken: random() < 0.35, y: 1});
    }
  }
  // open water with a few drowned stumps far off
  {
    const where = site("swim");
    for (let number = 0; number < 10; number += 1) column(where, -44 + number * 13 + random() * 6, -34 - random() * 30, 3 + random() * 12, {radius: 1.2 + random(), broken: true});
  }
  // the stair: half round steps that rise from the water to a landing
  {
    const where = site("rest");
    for (let step = 0; step < 6; step += 1) {
      const wide = 19 - step * 1.9;
      add(where.own, lathe([[0, -1], [wide, -1], [wide + 0.15, step * 0.68 - 0.2], [wide - 0.25, step * 0.68 + 0.04], [0, step * 0.68 + 0.04]], 64), buildMarble({colour: step % 2 ? 0xb9bfc4 : 0xd0d3d4, lines: 0.6}), 0, 0, 1);
    }
    for (const [x, z, high, broken] of [[-14, -11, 15, false], [14, -11, 8, true], [-20, 3, 5, true], [21, 4, 16, false]]) column(where, x, z, high, {broken, y: 1});
  }
  // the round tower: a shaft with ledges, deep arched windows and a broken crown
  {
    const where = site("tower");
    const shaft = lathe([[10.6, -1], [10.2, 3], [8.9, 4], [8.7, 14], [9.5, 14.6], [9.5, 15.4], [8.5, 16], [8.3, 26], [9.1, 26.6], [9.1, 27.4], [8.1, 28], [7.9, 40], [8.9, 41], [8.6, 43], [7.6, 43.4]], 64);
    const spots = shaft.attributes.position;
    for (let number = 0; number < spots.count; number += 1) {
      if (spots.getY(number) < 40) continue;
      const angle = Math.atan2(spots.getZ(number), spots.getX(number));
      spots.setY(number, spots.getY(number) + Math.sin(angle * 3 + 1) * 2.6 + Math.sin(angle * 7) * 1.3);
    }
    shaft.computeVertexNormals();
    add(where.own, shaft, marble);
    const hollow = new THREE.MeshStandardMaterial({color: 0x141826, roughness: 0.6, emissive: 0x0a1020});
    const frame = new THREE.TorusGeometry(1.15, 0.28, 8, 20, Math.PI);
    for (const [y, count, turn] of [[9, 9, 0], [20.5, 9, 0.35], [34, 8, 0.1]]) {
      for (let number = 0; number < count; number += 1) {
        const angle = (number / count) * Math.PI * 2 + turn;
        const window_ = new THREE.Group();
        window_.position.set(Math.cos(angle) * (y > 30 ? 7.9 : y > 15 ? 8.3 : 8.7), y, Math.sin(angle) * (y > 30 ? 7.9 : y > 15 ? 8.3 : 8.7));
        window_.rotation.y = Math.PI / 2 - angle;
        add(window_, new THREE.CylinderGeometry(1.15, 1.15, 0.3, 20, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), hollow, 0, 1.4, 0);
        add(window_, new THREE.CylinderGeometry(1.15, 1.15, 2.8, 4, 1).scale(1, 1, 0.12).rotateY(Math.PI / 4).scale(1.4, 1, 1), hollow);
        add(window_, frame, marble, 0, 1.4, 0.1);
        where.own.add(window_);
      }
    }
    where.solid(0, 0, 10.6, 47);
  }
  // under the coil bridge: nothing but low drums, the body is the bridge
  {
    const where = site("bridge");
    for (const [x, z, high] of [[-30, -18, 16], [29, -20, 19], [-33, 12, 7], [33, 8, 11], [-14, -34, 21], [16, -36, 15]]) column(where, x, z, high, {broken: high < 18});
  }
  // the row of arches, along which the body weaves
  {
    const where = site("arches");
    for (let number = 0; number < 6; number += 1) {
      const x = -48 + number * 16;
      for (const side of [-1, 1]) column(where, x, side * 10.5, 9, {radius: 1.3});
      const arch = add(where.own, buildArch(21, number === 4 ? 0.6 : 1, random), marble, x, 13.4, 0);
      arch.rotation.y = Math.PI / 2;
    }
  }
  // the far stretch in the mist
  {
    const where = site("mist");
    for (let number = 0; number < 12; number += 1) column(where, (number % 2 ? 1 : -1) * (22 + random() * 14), -110 + number * 10, 14 + random() * 18, {broken: random() < 0.5});
  }
  // the fallen colossus of a column: fluted drums that lie where they broke
  {
    const where = site("column");
    const drum = (long) => {
      const geometry = new THREE.CylinderGeometry(6, 6, long, 96, 3).rotateZ(Math.PI / 2);
      const spots = geometry.attributes.position;
      for (let number = 0; number < spots.count; number += 1) {
        const y = spots.getY(number), z = spots.getZ(number), x = spots.getX(number);
        const angle = Math.atan2(z, y);
        const flute = 1 - 0.07 * Math.abs(Math.sin(angle * 12)) ** 0.6;
        const rough = Math.abs(x) > long / 2 - 0.01 ? Math.sin(angle * 5) * 0.6 + Math.sin(angle * 11 + 2) * 0.35 : 0;
        spots.setXYZ(number, x + rough, y * flute, z * flute);
      }
      geometry.computeVertexNormals();
      return geometry;
    };
    for (const [x, long, turn, lean] of [[-22, 14, 0.12, 0.05], [-4, 19, 0, 0], [17, 15, -0.1, -0.04]]) {
      const part = add(where.own, drum(long), marble, x, 4, x * 0.02);
      part.rotation.set(0, turn, lean);
      for (let along = -long / 2; along <= long / 2; along += 5) where.solid(x + along, x * 0.02, 6.4, 10.5);
    }
    add(where.own, mergeGeometries([lathe([[0, 0], [8, 0], [8.4, 1.4], [7, 2], [7.4, 2.8], [6.2, 3.6], [0, 3.6]], 48)]), marble, 33, -0.5, 7).rotation.z = 0.7;
    where.solid(33, 7, 9, 12);
    for (const [x, z, high] of [[-30, -28, 18], [-6, -34, 26], [22, -30, 14]]) column(where, x, z, high, {broken: true, radius: 2});
  }
  // the gate with its stone chains
  const links = [];
  const BURST_FROM = new THREE.Vector3(0, 8.5, 0);
  let chainMesh = null;
  {
    const where = site("gate");
    for (const side of [-1, 1]) {
      column(where, side * 12.5, 0, 17, {radius: 2.1});
      column(where, side * 24, 0, 9, {radius: 1.6, broken: true});
    }
    add(where.own, buildArch(25, 1, random), marble, 0, 22.5, 0);
    // three chains hang across the way, each a sagging line of links
    for (const [from, to, sag] of [[15.5, 14, 4.5], [10.5, 11, 3.2], [5.5, 6, 2.2]]) {
      const count = 24;
      for (let number = 0; number <= count; number += 1) {
        const share = number / count;
        const spot = new THREE.Vector3(mix(-11, 11, share), mix(from, to, share) - sag * 4 * share * (1 - share), 0);
        links.push({spot, turn: number % 2 ? Math.PI / 2 : 0, out: new THREE.Vector3((share - 0.5) * 2.4 + random() - 0.5, random() * 1.4 - 0.3, 0.5 + random() * 1.4), spin: [random() - 0.5, random() - 0.5]});
      }
    }
    chainMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.7, 0.24, 8, 18).scale(1, 0.72, 1), buildMarble({colour: 0x8d9298, roughness: 0.5, lines: 1.2}), links.length);
    chainMesh.castShadow = true;
    chainMesh.frustumCulled = false;
    where.own.add(chainMesh);
  }

  const trackDict = Object.fromEntries(Object.entries(WAYS).map(([name, way]) => [name, buildTrack(way.track)]));
  const part = new THREE.Object3D();

  // the chains hang whole until `broken` turns positive (seconds since they burst), then their links fly
  const showChains = (broken) => {
    links.forEach((link, number) => {
      const age = Math.max(0, broken);
      const gone = (1 - Math.exp(-age * 1.6)) / 1.6;
      part.position.copy(link.spot).addScaledVector(link.out, gone * 24);
      part.position.y -= age * age * 5;
      part.rotation.set(link.turn + age * link.spin[0] * 9, age * link.spin[1] * 9, 0);
      part.updateMatrix();
      chainMesh.setMatrixAt(number, part.matrix);
    });
    chainMesh.instanceMatrix.needsUpdate = true;
  };
  showChains(-1);

  // Where the head is and how the body lies, `since` seconds into a view of the place
  function readWay(name, since, t, {kick = 0, beats = 0} = {}) {
    const way = WAYS[name];
    const track = trackDict[name];
    const [x, z] = PLACE_AT[name];
    const start = way.head ?? track.long - (BACK_FROM_END[name] ?? 0);
    const head = start + way.speed * since;
    const spot = new THREE.Vector3(), tail = new THREE.Vector3();
    const pointAt = (s, into) => {
      const u = head - s;
      track.at(u, into);
      if (way.wave) {
        track.at(u - 2, tail);
        const acrossX = -(into.z - tail.z), acrossZ = into.x - tail.x;
        const long = Math.hypot(acrossX, acrossZ) || 1;
        const sway = Math.sin(u * 0.21 - t * 1.2) * way.wave * smooth(3, 16, s);
        into.x += (acrossX / long) * sway;
        into.z += (acrossZ / long) * sway;
      }
      into.y += way.lift * Math.exp(-((s / way.neck) ** 2)) + (way.hump ?? 0) * Math.max(0, Math.sin(u * 0.19)) ** 2 * smooth(10, 24, s);
      into.x += x;
      into.z += z;
      return into;
    };
    const pos = pointAt(0, new THREE.Vector3());
    const dir = way.dir ? new THREE.Vector3(...way.dir) : pos.clone().sub(pointAt(5, spot)).setY(0);
    dir.normalize();
    dir.x += Math.sin(beats * Math.PI / 4) * 0.16;
    dir.y -= kick * 0.12;
    pos.y += Math.sin(beats * Math.PI / 2) * 0.35 - kick * 0.8;
    pos.x += Math.sin(beats * Math.PI / 4) * 0.9 * (name === "rest" ? 0.2 : 1);

    return {pos, dir: dir.normalize(), pointAt};
  }

  // The lens of a place's view: `head` is where the head is now
  function readView(name, since, side, head, isTall) {
    const [x, z] = PLACE_AT[name];
    const eye = new THREE.Vector3(), look = new THREE.Vector3();
    const at = (into, atX, atY, atZ) => into.set(x + atX, atY, z + atZ);
    const by = (into, dx, dy, dz) => into.copy(head.pos).add(new THREE.Vector3(dx, dy, dz));
    let fov = 46;
    if (name === "glide") {
      by(eye, 19 - since * 2.6, -1.5, 25);
      by(look, -4, -3, 0);
      // it keeps inside the basin's colonnade
      eye.z = z + clamp(head.pos.z - z + 12.5, 11.5, isTall ? 13.8 : 13.5) + (isTall ? 0.3 : 0);
      fov = 62;
    } else if (name === "swim") {
      by(eye, 21 - since * 2, 3.2, 18 - since * 0.8);
      by(look, -4, -0.8, 0);
    } else if (name === "rest") {
      at(eye, 3.4 * side - since * 0.3 * side, 7.4, 29 - since * 0.8);
      by(look, 0, -0.2, 6);
      fov = 40;
    } else if (name === "tower") {
      at(eye, side * (12 - since), 3.5 + since * 0.4, 48 - since * 1.2);
      at(look, 0, 20, 8);
      fov = 52;
    } else if (name === "bridge") {
      at(eye, side * 2.5, 4.6 + since * 0.15, 29 - since * 1.1);
      by(look, 0, 0.6, 2);
      fov = 62;
    } else if (name === "arches") {
      by(eye, 25 - since * 2.4, 2, 30);
      by(look, -8, -0.6, 0);
      eye.z = z + 30;
      fov = 50;
    } else if (name === "mist") {
      at(eye, side * 6, 9, 52);
      by(look, 0, -1, 0);
      fov = 27;
    } else if (name === "column") {
      at(eye, side * (26 - since * 2.5), 13, 46 - since);
      at(look, 0, 9, 4);
      fov = 46;
    } else if (name === "gate") {
      at(eye, side * (9 - since), 5, 44 - since * 1.6);
      at(look, 0, 10, 0);
      fov = 48;
    }
    // the narrow picture looks at the head itself
    if (isTall) look.lerp(head.pos.clone().addScaledVector(head.dir, 6), name === "tower" ? 0.55 : 0.82);

    return {eye, look, fov};
  }

  return {group, solidList, readWay, readView, showChains, burstFrom: BURST_FROM, centre: (name, into) => into.set(PLACE_AT[name][0], 0, PLACE_AT[name][1])};
}
