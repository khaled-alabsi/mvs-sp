// The large things of the six places, between the boots' way and the walls: the hall's clock, ticket machines and departure
// board, the pool's water and diving tower, the museum's great paintings and golden rings, the parade's grandstand and horns,
// the runway's aircraft and control tower, the palace's fountains and thrones.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {hash, meshOf, slab, turned, tubeOf} from "./boots-world.js";

const canvas = (wide, high) => Object.assign(document.createElement("canvas"), {width: wide, height: high});
const textureOf = (picture) => {
  const map = new THREE.CanvasTexture(picture);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};
const box = (w, h, d, material, at, turn) => meshOf(new THREE.BoxGeometry(w, h, d), material, at, turn);
const rod = (from, to, radius, material) => {
  const a = new THREE.Vector3(...from), way = new THREE.Vector3(...to).sub(a);
  const mesh = meshOf(new THREE.CylinderGeometry(radius, radius, way.length(), 8), material, a.clone().addScaledVector(way, 0.5).toArray());
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  return mesh;
};
const thing = (copy, x, z, turn = 0) => {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = turn;
  copy.add(group);
  return group;
};

// ---------- the paintings ----------
// before the boots pass: a grey sheet ruled into boxes; after: the colour has broken out of them
const paintingPair = (seed) => [false, true].map((free) => {
  const picture = canvas(512, 640), pen = picture.getContext("2d");
  const sky = pen.createLinearGradient(0, 0, 0, 640);
  if (free) { sky.addColorStop(0, ["#241a6a", "#0e4a5c", "#5a1048", "#1a3a7a"][seed % 4]); sky.addColorStop(0.62, ["#ff6a3a", "#ffc61a", "#ff2a86", "#22d67a"][seed % 4]); sky.addColorStop(1, "#2a0a1a"); }
  else { sky.addColorStop(0, "#8a8d94"); sky.addColorStop(1, "#4c4f57"); }
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 512, 640);
  if (free) {
    pen.fillStyle = "#ffe9a8"; pen.beginPath(); pen.arc(130 + seed * 61 % 260, 190, 66, 0, 7); pen.fill();
    for (let hill = 0; hill < 3; hill += 1) {
      pen.fillStyle = ["#7a2a6a", "#3a1a58", "#170a2a"][hill];
      pen.beginPath(); pen.moveTo(0, 640);
      for (let x = 0; x <= 512; x += 16) pen.lineTo(x, 390 + hill * 72 + Math.sin(x * 0.012 * (1 + hill * 0.4) + seed + hill * 2) * 46);
      pen.lineTo(512, 640); pen.fill();
    }
    pen.lineCap = "round";
    for (let n = 0; n < 240; n += 1) {
      const x = hash(n + seed) * 512, y = hash(n + seed + 0.4) * 640;
      pen.strokeStyle = ["#ff2a86", "#ff8416", "#22d67a", "#2a8cff", "#fff2d0"][n % 5];
      pen.globalAlpha = 0.55;
      pen.lineWidth = 3 + hash(n + 0.7) * 9;
      pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + 22, y - 18 + hash(n) * 30, x + 30 + hash(n + 2) * 30, y + (hash(n + 3) - 0.5) * 34); pen.stroke();
    }
    pen.globalAlpha = 1;
  } else {
    pen.strokeStyle = "#2c2e34";
    pen.lineWidth = 7;
    for (let x = 64; x < 512; x += 96) { pen.beginPath(); pen.moveTo(x, 40); pen.lineTo(x, 600); pen.stroke(); }
    for (let y = 72; y < 640; y += 110) { pen.beginPath(); pen.moveTo(30, y); pen.lineTo(482, y); pen.stroke(); }
    pen.lineWidth = 16;
    pen.beginPath(); pen.arc(256, 320, 150, 0, 7); pen.moveTo(150, 426); pen.lineTo(362, 214); pen.stroke();
  }
  // the canvas's weave and its varnish
  for (let n = 0; n < 5000; n += 1) { pen.fillStyle = hash(n) > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.1)"; pen.fillRect(hash(n + 1) * 512, hash(n + 2) * 640, 4, 2); }
  return textureOf(picture);
});
let pairs = null;
// a canvas in a frame that changes once passed: the plane itself, and what to call with 0 before and 1 after
export const buildPainting = (wide, high, seed) => {
  pairs ??= [0, 1, 2, 3].map(paintingPair);
  const [grey, colour] = pairs[seed % 4];
  const material = new THREE.MeshStandardMaterial({map: grey, emissiveMap: grey, emissive: 0x777777, roughness: 0.5});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), material);
  const react = (share) => { const map = share > 0.5 ? colour : grey; material.map = material.emissiveMap = map; };
  return {mesh, react};
};

// ---------- the hall ----------
const clockFace = () => {
  const picture = canvas(512, 512), pen = picture.getContext("2d");
  pen.fillStyle = "#efe8d8"; pen.beginPath(); pen.arc(256, 256, 256, 0, 7); pen.fill();
  pen.strokeStyle = "#1a181c";
  for (let n = 0; n < 60; n += 1) {
    const turn = n / 60 * 6.283, inner = n % 5 ? 228 : 196;
    pen.lineWidth = n % 5 ? 4 : 17;
    pen.beginPath(); pen.moveTo(256 + Math.cos(turn) * inner, 256 + Math.sin(turn) * inner); pen.lineTo(256 + Math.cos(turn) * 240, 256 + Math.sin(turn) * 240); pen.stroke();
  }
  return textureOf(picture);
};
function hall(copy, rule, materials) {
  const face = new THREE.MeshStandardMaterial({map: clockFace(), roughness: 0.3, emissive: 0x666055});
  face.emissiveMap = face.map;
  for (const [hand, z] of [[-1, 26], [1, 70]]) {
    const clock = thing(copy, hand * 18, z, -hand * 1.05);
    clock.add(meshOf(turned([[0, 0], [2.2, 0], [2.0, 0.6], [0.8, 1.2], [0.6, 11], [1.3, 11.8], [0, 12]], 20), materials.iron),
      meshOf(new THREE.CylinderGeometry(5.3, 5.3, 1.6, 64).rotateX(Math.PI / 2), materials.dark, [0, 17, 0]),
      meshOf(new THREE.CircleGeometry(4.8, 64), face, [0, 17, 0.83]), meshOf(new THREE.TorusGeometry(5.1, 0.42, 14, 72), materials.brass, [0, 17, 0.8]),
      meshOf(new THREE.SphereGeometry(0.8, 16, 10), materials.brass, [0, 22.8, 0]));
    const hands = [[2.7, 0.42], [4.1, 0.22]].map(([long, thick], n) => {
      const arm = thing(clock, 0, 1.0 + n * 0.14);
      arm.position.y = 17;
      arm.add(box(thick, long, 0.1, materials.dark, [0, long / 2 - 0.5, 0]));
      return arm;
    });
    clock.add(meshOf(new THREE.SphereGeometry(0.36, 14, 10), materials.red, [0, 17, 1.2]));
    // once passed, the clock runs wild
    rule(z, (share, t) => { hands[0].rotation.z = -(t * 0.05 + share * t * 0.9); hands[1].rotation.z = -(t * 0.6 + share * t * 9); });
  }
  const screen = new THREE.MeshBasicMaterial({color: new THREE.Color(0.5, 1.5, 2.0)});
  for (const [hand, z] of [[1, 14], [-1, 60]]) {
    for (let n = 0; n < 3; n += 1) {
      const machine = thing(copy, hand * 17, z + n * 5, -hand * 1.25);
      machine.add(meshOf(slab([[-1.8, 0], [1.8, 0], [1.8, 6.4], [1.1, 7.5], [-1.1, 7.5], [-1.8, 6.4]], 2.6, 0.22), [materials.red, materials.yellow, materials.red][n]),
        box(2.8, 0.5, 2.9, materials.dark, [0, 0.25, 0]), box(2.6, 2.0, 0.16, materials.dark, [0, 5.0, 1.45]), box(2.2, 1.6, 0.1, screen, [0, 5.0, 1.56]),
        box(1.3, 0.22, 0.3, materials.dark, [0.3, 2.3, 1.5]), box(1.0, 1.1, 0.06, materials.white, [0.3, 1.75, 1.56], [0.25, 0, 0.05]),
        meshOf(new THREE.CylinderGeometry(0.55, 0.55, 0.25, 24).rotateX(Math.PI / 2), materials.gold, [-1.0, 2.6, 1.45]),
        ...Array.from({length: 9}, (_, k) => meshOf(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 12).rotateX(Math.PI / 2), k === 8 ? materials.red : materials.steel, [-0.55 + (k % 3) * 0.55, 3.7 - Math.floor(k / 3) * 0.42, 1.48])),
        box(2.0, 0.55, 0.1, materials.warm, [0, 6.75, 1.45]));
    }
  }
  // departure boards on two legs, their flaps rattling over once passed
  const flap = new THREE.BoxGeometry(0.82, 0.62, 0.12);
  for (const [hand, z] of [[-1, 84], [1, 44]]) {
    const board = thing(copy, hand * 19, z, -hand * 1.1);
    board.add(box(15, 8.4, 0.8, materials.dark, [0, 10.5, -0.1]), rod([-6.5, 0, 0], [-6.5, 6.4, 0], 0.3, materials.steel), rod([6.5, 0, 0], [6.5, 6.4, 0], 0.3, materials.steel));
    const tiles = new THREE.InstancedMesh(flap, new THREE.MeshBasicMaterial(), 16 * 9);
    const one = new THREE.Object3D(), colour = new THREE.Color();
    board.add(tiles);
    rule(z, (share, t) => {
      for (let n = 0; n < 144; n += 1) {
        const col = n % 16, row = Math.floor(n / 16), lit = hash(n + 3) < 0.62 && col < 6 + hash(row + 9) * 10;
        const turning = share > 0 && Math.sin(t * 7 + col * 0.7 + row * 2.1) > 0.75;
        one.position.set(-6.9 + col * 0.92, 7.4 + row * 0.76, 0.42);
        one.rotation.set(turning ? Math.PI * 0.42 : 0, 0, 0);
        one.updateMatrix();
        tiles.setMatrixAt(n, one.matrix);
        tiles.setColorAt(n, colour.set(!lit ? 0x20222a : share > 0.5 ? [0xff2a86, 0xff8416, 0x22d67a, 0x2a8cff][(row + Math.floor(col / 4)) % 4] : 0xe8b860).multiplyScalar(lit ? 1.3 : 1));
      }
      tiles.instanceMatrix.needsUpdate = tiles.instanceColor.needsUpdate = true;
    });
  }
}

// ---------- the pool ----------
function pool(copy, rule, materials, period) {
  const water = new THREE.MeshPhysicalMaterial({color: 0x1f8fb0, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.86, envMapIntensity: 1.6, clearcoat: 1, emissive: 0x06303c});
  for (const hand of [-1, 1]) {
    const surface = new THREE.PlaneGeometry(16, period, 40, 220).rotateX(-Math.PI / 2);
    const sheet = meshOf(surface, water, [hand * 21.5, 0.55, period / 2]);
    sheet.castShadow = false;
    copy.add(sheet, box(0.9, 0.9, period, materials.marble, [hand * 13.2, 0.35, period / 2]), box(0.5, 0.5, period, materials.night, [hand * 13.75, 0.3, period / 2]));
    rule(period / 2, (share, t) => {
      const spot = surface.attributes.position;
      for (let n = 0; n < spot.count; n += 1) {
        const x = spot.getX(n), z = spot.getZ(n);
        spot.setY(n, Math.sin(x * 0.9 + t * 2.3) * 0.16 + Math.sin(z * 0.65 - t * 1.9 + x * 0.35) * 0.22 + Math.sin((x + z) * 1.7 + t * 3.4) * 0.05);
      }
      spot.needsUpdate = true;
      surface.computeVertexNormals();
    });
  }
  for (const [hand, z] of [[-1, 30], [1, 74]]) {
    const tower = thing(copy, hand * 20, z, -hand * Math.PI / 2);
    for (const x of [-2.2, 2.2]) tower.add(meshOf(slab([[-0.7, 0], [0.7, 0], [0.45, 17], [-0.45, 17]], 1.2, 0.12), materials.marble, [x, 0, -2.5]));
    // three platforms reaching out over the water, each with its rail and ladder
    for (const [y, out] of [[6.5, 3.4], [11.5, 4.6], [17, 5.8]]) {
      tower.add(box(6, 0.55, out + 3, materials.marble, [0, y, -2.5 + out / 2]), box(1.8, 0.12, out + 2.6, materials.night, [0, y + 0.33, -2.3 + out / 2]));
      for (const x of [-2.85, 2.85]) {
        tower.add(rod([x, y + 2.2, -4], [x, y + 2.2, -2.5 + out], 0.13, materials.steel), rod([x, y + 1.2, -4], [x, y + 1.2, -2.5 + out], 0.08, materials.steel));
        for (let k = 0; k <= 3; k += 1) tower.add(rod([x, y, -4 + k * (out + 1.5) / 3], [x, y + 2.2, -4 + k * (out + 1.5) / 3], 0.1, materials.steel));
      }
    }
    for (const x of [-0.8, 0.8]) tower.add(rod([x, 0, -5.4], [x, 18.6, -4.1], 0.14, materials.steel));
    for (let y = 1; y < 18; y += 1) tower.add(rod([-0.8, y, -5.4 + y / 18.6 * 1.3], [0.8, y, -5.4 + y / 18.6 * 1.3], 0.09, materials.steel));
  }
}

// ---------- the museum ----------
function museum(copy, rule, materials) {
  for (const [hand, z, seed] of [[-1, 22, 0], [1, 40, 1], [-1, 60, 2], [1, 86, 3]]) {
    const stand = thing(copy, hand * 22, z, -hand * 1.12);
    const {mesh, react} = buildPainting(11.4, 14.2, seed);
    mesh.position.set(0, 10.4, 0.15);
    stand.add(mesh, box(14, 2.2, 3.2, materials.marble, [0, 1.1, 0]), box(12.4, 15.2, 0.4, materials.dark, [0, 10.4, -0.2]));
    for (const [w, h, x, y] of [[13.4, 1.1, 0, 18], [13.4, 1.1, 0, 2.8], [1.1, 16.2, 6.2, 10.4], [1.1, 16.2, -6.2, 10.4]]) {
      stand.add(box(w, h, 0.9, materials.gold, [x, y, 0.1]), box(Math.max(0.3, w - 0.7), Math.max(0.3, h - 0.7), 0.5, materials.brass, [x, y, 0.6]));
    }
    for (const x of [-6.2, 6.2]) for (const y of [2.8, 18]) stand.add(meshOf(new THREE.TorusKnotGeometry(0.62, 0.22, 64, 10, 2, 5), materials.gold, [x, y, 0.5]));
    stand.add(meshOf(new THREE.CapsuleGeometry(0.34, 7, 4, 10).rotateZ(Math.PI / 2), materials.warm, [0, 19.6, 1.6]));
    rule(z, (share) => react(share));
  }
  for (const [hand, z] of [[1, 12], [-1, 76]]) {
    const globe = thing(copy, hand * 17, z);
    globe.add(meshOf(turned([[0, 0], [3, 0], [3, 0.5], [2, 1.2], [1.6, 4.6], [2.4, 5.2], [2.5, 5.6], [0, 5.6]], 32), materials.marble));
    const rings = [4.4, 3.7, 3.0].map((radius, n) => {
      const ring = meshOf(new THREE.TorusGeometry(radius, 0.22 - n * 0.03, 10, 80), materials.gold, [0, 10.2, 0]);
      globe.add(ring);
      return ring;
    });
    const heart = meshOf(new THREE.IcosahedronGeometry(1.4, 3), materials.night, [0, 10.2, 0]);
    globe.add(heart, rod([-2.4, 6.4, 0], [2.4, 14, 0], 0.14, materials.brass));
    rule(z, (share, t) => rings.forEach((ring, n) => ring.rotation.set(t * (0.2 + n * 0.17) * (1 + share * 4) + n, n * 1.1 + t * share * (n + 1) * 0.7, n * 0.6)));
  }
}

// ---------- the parade ----------
function parade(copy, rule, materials) {
  const seat = mergeGeometries([new THREE.BoxGeometry(1.1, 0.25, 1.0).translate(0, 0.5, 0), new THREE.BoxGeometry(1.1, 1.1, 0.2).translate(0, 1.1, -0.5), new THREE.BoxGeometry(0.2, 0.5, 0.2).translate(0, 0.25, 0)], false);
  for (const [hand, z] of [[-1, 28], [1, 72]]) {
    const stand = thing(copy, hand * 18.5, z, -hand * Math.PI / 2);                 // its front, +z, toward the way
    for (let row = 0; row < 5; row += 1) stand.add(box(28, 1.3 * (row + 1), 1.9, materials.wall, [0, 0.65 * (row + 1), -row * 1.9]));
    const seats = new THREE.InstancedMesh(seat, materials.red, 5 * 18);
    const one = new THREE.Object3D();
    for (let n = 0; n < 90; n += 1) {
      one.position.set(-12.8 + (n % 18) * 1.5, 1.3 * (Math.floor(n / 18) + 1), -Math.floor(n / 18) * 1.9);
      one.updateMatrix();
      seats.setMatrixAt(n, one.matrix);
    }
    seats.castShadow = true;
    stand.add(seats, box(30, 0.5, 11, materials.dark, [0, 14.2, -4.6], [0.14, 0, 0]), box(30, 1.0, 0.4, materials.red, [0, 13.4, 0.85]));
    for (const x of [-14.2, 0, 14.2]) stand.add(rod([x, 0, -8.6], [x, 15, -8.6], 0.3, materials.steel));
    for (let k = 0; k < 12; k += 1) stand.add(meshOf(new THREE.SphereGeometry(0.42, 12, 8), materials.tube, [-13 + k * 2.36, 13.2, 0.6]));
  }
  const horn = turned([[0.25, 0], [0.4, 0.6], [0.7, 1.5], [1.25, 2.2], [1.9, 2.6], [2.0, 2.65]], 28).rotateX(Math.PI / 2);
  for (const [hand, z] of [[1, 24], [-1, 66]]) {
    const mast = thing(copy, hand * 17, z);
    for (const [x, k] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) mast.add(rod([x, 0, k], [x * 0.45, 19, k * 0.45], 0.2, materials.steel));
    for (let y = 2.5; y < 18; y += 3) {
      const s = 1 - y / 19 * 0.55, next = 1 - (y + 3) / 19 * 0.55;
      for (const k of [-1.3, 1.3]) mast.add(rod([-1.3 * s, y, k * s], [1.3 * next, y + 3, k * next], 0.08, materials.iron), rod([k * s, y, -1.3 * s], [k * next, y + 3, 1.3 * next], 0.08, materials.iron));
    }
    const horns = [0, 1, 2, 3].map((n) => {
      const one = meshOf(horn, new THREE.MeshStandardMaterial({color: 0xb8bcc6, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide}), [0, 19.6, 0], [-0.12, n * Math.PI / 2 + 0.4, 0]);
      one.rotation.order = "YXZ";
      mast.add(one);
      return one;
    });
    mast.add(meshOf(new THREE.SphereGeometry(0.7, 16, 10), materials.warm, [0, 21.6, 0]));
    rule(z, (share, t, beat) => horns.forEach((one) => one.scale.setScalar(1 + share * beat * 0.22)));
  }
}

// ---------- the runway ----------
function runway(copy, rule, materials) {
  for (const [hand, z] of [[1, 38], [-1, 88]]) {
    const plane = thing(copy, hand * 25, z - 4);
    plane.add(meshOf(new THREE.CapsuleGeometry(2.6, 19, 12, 32).rotateX(Math.PI / 2), materials.white, [0, 5.4, 0]),
      meshOf(new THREE.CylinderGeometry(2.63, 2.63, 15, 32, 1, true).rotateX(Math.PI / 2), materials.red, [0, 5.4, -1]));
    // the upper half of the body stays white, over the red belly band
    plane.add(meshOf(new THREE.CylinderGeometry(2.66, 2.66, 15, 32, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), materials.white, [0, 5.4, -1]));
    for (const side of [-1, 1]) {
      const wing = meshOf(slab([[0, -2.6], [11, 1.8], [11, 3.0], [0, 2.4]], 0.35, 0.12).rotateX(Math.PI / 2), materials.white, [side * 2.2, 4.6, 0]);
      wing.scale.x = side;
      wing.rotation.z = side * 0.08;
      plane.add(wing, meshOf(new THREE.CylinderGeometry(1.1, 0.95, 3.6, 24).rotateX(Math.PI / 2), materials.steel, [side * 6, 3.6, 0.2]),
        meshOf(new THREE.TorusGeometry(1.1, 0.16, 8, 28), materials.dark, [side * 6, 3.6, 2.0]), meshOf(new THREE.CircleGeometry(1.0, 24), materials.dark, [side * 6, 3.6, 1.9]),
        meshOf(slab([[0, -1], [4.6, 1.2], [4.6, 2.0], [0, 1.4]], 0.24, 0.08).rotateX(Math.PI / 2), materials.white, [side * 1.2, 6.2, -10.4]));
      plane.children.at(-1).scale.x = side;
      for (let k = 0; k < 16; k += 1) plane.add(meshOf(new THREE.SphereGeometry(0.34, 10, 8).scale(0.3, 1.2, 1), materials.warm, [side * 2.56, 6.1, -7.6 + k * 1.0]));
      plane.add(meshOf(new THREE.SphereGeometry(0.3, 8, 6), side > 0 ? materials.night : materials.warm, [side * 13.2, 5.5, 2.4]));
    }
    plane.add(meshOf(slab([[-1.2, 0], [2.6, 0], [-0.4, 6.4], [-2.6, 6.4]], 0.4, 0.14), materials.red, [0, 7.4, -9.8], [0, -Math.PI / 2, 0]),
      meshOf(new THREE.SphereGeometry(1.4, 24, 12, 0, Math.PI * 2, 0, 1.2).rotateX(1.0).scale(1.3, 0.8, 1), materials.night, [0, 6.6, 10.4]));
    for (const [x, k] of [[0, 8], [-2.6, -1.5], [2.6, -1.5]]) plane.add(rod([x, 0.9, k], [x, 3.6, k], 0.26, materials.steel), meshOf(new THREE.TorusGeometry(0.75, 0.34, 10, 20).rotateY(Math.PI / 2), materials.dark, [x, 1.0, k]));
  }
  for (const [hand, z] of [[-1, 40], [1, 82]]) {
    const tower = thing(copy, hand * 26, z);
    tower.add(meshOf(turned([[3, 0], [2.0, 1], [1.5, 17], [3.6, 18.4], [0, 18.4]], 16), materials.wall),
      meshOf(turned([[3.3, 18.4], [4.0, 22]], 16), materials.night), meshOf(turned([[4.3, 22], [3.8, 22.8], [1, 23.4], [0, 23.5]], 16), materials.white));
    for (let n = 0; n < 8; n += 1) tower.add(rod([Math.cos(n * 0.785) * 3.4, 18.4, Math.sin(n * 0.785) * 3.4], [Math.cos(n * 0.785) * 4.1, 22, Math.sin(n * 0.785) * 4.1], 0.14, materials.dark));
    const dish = thing(tower, 0, 0);
    dish.position.y = 24.6;
    dish.add(meshOf(new THREE.SphereGeometry(2.2, 24, 8, 0, Math.PI * 2, 0, 0.9).rotateX(-Math.PI / 2).scale(1.3, 0.6, 1), materials.steel, [0, 0.6, 1.4]), rod([0, -1.2, 0], [0, 0.6, 0], 0.2, materials.steel));
    rule(z, (share, t) => { dish.rotation.y = t * (0.8 + share * 4); });
  }
}

// ---------- the palace ----------
function palace(copy, rule, materials) {
  const water = new THREE.MeshPhysicalMaterial({color: 0x6cc4e0, roughness: 0.05, transparent: true, opacity: 0.66, emissive: 0x1a4a5a, clearcoat: 1});
  for (const [hand, z] of [[1, 58], [-1, 32]]) {
    const fountain = thing(copy, hand * 13.4, z);
    fountain.add(meshOf(turned([[0, 0], [4.2, 0], [4.4, 1.3], [4.0, 1.5], [3.7, 0.9], [0, 0.9]], 40), materials.marble),
      meshOf(new THREE.CircleGeometry(3.8, 40).rotateX(-Math.PI / 2), water, [0, 1.15, 0]),
      meshOf(turned([[0.8, 0.9], [0.5, 2.6], [0.7, 3.2], [2.3, 3.9], [2.4, 4.2], [0.5, 4.0], [0.35, 5.6], [1.2, 6.2], [1.3, 6.4], [0.2, 6.4], [0.25, 7.3], [0, 7.6]], 32), materials.gold),
      meshOf(new THREE.CircleGeometry(2.2, 32).rotateX(-Math.PI / 2), water, [0, 4.16, 0]));
    const jets = Array.from({length: 12}, (_, n) => {
      const turn = n / 12 * Math.PI * 2, high = n % 2 ? 1 : 0;
      const [r0, y0, r1, top] = high ? [0.2, 7.6, 2.0, 9.6] : [2.3, 4.1, 3.7, 6.0];
      const at = (r, y) => [Math.cos(turn) * r, y, Math.sin(turn) * r];
      const jet = meshOf(tubeOf([at(r0, y0), at(mix(r0, r1, 0.35), top), at(mix(r0, r1, 0.75), top - 0.6), at(r1, high ? 4.3 : 1.2)], 0.11, 24, 6), water);
      jet.castShadow = false;
      fountain.add(jet);
      return jet;
    });
    const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 8, 6), water, 120);
    const one = new THREE.Object3D();
    fountain.add(drops);
    rule(z, (share, t, beat) => {
      jets.forEach((jet, n) => { jet.scale.y = 1 + Math.sin(t * 9 + n * 2) * 0.02 + beat * 0.06 + share * 0.12; });
      for (let n = 0; n < 120; n += 1) {
        const turn = hash(n) * 6.283, u = (hash(n + 0.5) + t * 1.1) % 1;
        one.position.set(Math.cos(turn) * (0.2 + u * 3.4), 7.8 + u * 5 * (1 + share * 0.3) - u * u * 11, Math.sin(turn) * (0.2 + u * 3.4));
        one.updateMatrix();
        drops.setMatrixAt(n, one.matrix);
      }
      drops.instanceMatrix.needsUpdate = true;
    });
  }
  for (const [hand, z] of [[1, 14], [-1, 74]]) {
    const throne = thing(copy, hand * 14.5, z, -hand * 1.15);
    for (let n = 0; n < 3; n += 1) throne.add(meshOf(slab([[-4 + n * 0.6, 0], [4 - n * 0.6, 0], [4 - n * 0.6, 0.6], [-4 + n * 0.6, 0.6]], 6 - n * 1.1, 0.14), materials.marble, [0, n * 0.6, 0]));
    const chair = thing(throne, 0, 0);
    chair.position.y = 1.8;
    chair.add(box(3.6, 0.7, 3, materials.velvet, [0, 2.2, 0]), box(3.9, 0.4, 3.3, materials.gold, [0, 1.75, 0]),
      meshOf(slab([[-1.9, 0], [1.9, 0], [1.9, 5.4], [0.9, 7], [0, 7.6], [-0.9, 7], [-1.9, 5.4]], 0.6, 0.18), materials.gold, [0, 2, -1.6]),
      meshOf(slab([[-1.35, 0], [1.35, 0], [1.35, 4.6], [0, 5.8], [-1.35, 4.6]], 0.4, 0.2), materials.velvet, [0, 2.8, -1.25]));
    for (const x of [-1.7, 1.7]) {
      for (const k of [-1.3, 1.3]) chair.add(meshOf(turned([[0.34, 0], [0.18, 0.5], [0.34, 1.4], [0.26, 1.8]], 12), materials.gold, [x, 0, k]));
      chair.add(box(0.5, 0.45, 3, materials.gold, [x * 1.1, 3.7, 0]), rod([x * 1.1, 2.4, 1.3], [x * 1.1, 3.6, 1.3], 0.18, materials.gold), meshOf(new THREE.SphereGeometry(0.34, 14, 10), materials.gold, [x * 1.1, 3.75, 1.5]),
        meshOf(new THREE.SphereGeometry(0.4, 14, 10), materials.gold, [x, 7.5, -1.6]));
    }
    rule(z, (share, t) => { chair.rotation.y = share * Math.sin(t * 1.4) * 0.6; });
  }
}
const mix = (a, b, u) => a + (b - a) * u;

const PLACES = {hall, pool, museum, parade, runway, palace};
export const addBigThings = (name, copy, rule, materials, period) => PLACES[name](copy, rule, materials, period);
