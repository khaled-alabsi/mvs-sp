// What the sets of `oldshoes` are filled with: trees of brushes, clouds of cotton wool on their threads, tins, spools,
// buttons, match boxes, silver tape. Each function adds to a group and, where the thing moves, gives it back.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {V, lump, paint, surface, tube} from "./oldshoes-stuff.js";
import {mix} from "./song.js";

export const box = (w, h, d, round = 0.04) => new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.2, h / 2.2, d / 2.2));
export const cylinder = (top, bottom, high, sides = 24, open = false) => new THREE.CylinderGeometry(top, bottom, high, sides, 1, open);
export const lathe = (profile, sides = 32) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
export const ball = (r, wide = 20, high = 14) => new THREE.SphereGeometry(r, wide, high);
export const ring = (r, thick, arc = Math.PI * 2) => new THREE.TorusGeometry(r, thick, 10, 36, arc);

export function group(parent, at = [0, 0, 0]) {
  const one = new THREE.Group();
  one.position.set(...at);
  parent.add(one);
  return one;
}

// a strip of silver tape laid on something flat: its ends torn
export function tapeStrip(stuff, parent, at, long, wide, turn = 0, tilt = 0, random = null) {
  const shape = surface(16, 3, (u, v) => {
    const torn = (u < 0.001 || u > 0.999) && random ? (random() - 0.5) * 0.12 : 0;
    return V((u - 0.5) * long + torn, Math.sin(u * 23 + v * 7) * 0.008 + 0.01, (v - 0.5) * wide);
  });
  const mesh = stuff.part(parent, shape, "tape", 0xffffff, at, [tilt, turn, 0]);
  mesh.castShadow = false;
  return mesh;
}

// a tree: a scrubbing or bottle brush stood on a cotton reel
export function brushTree(stuff, parent, random, at, high, tint) {
  const tree = group(parent, at);
  stuff.part(tree, lathe([[0.001, 0], [0.34, 0], [0.34, 0.08], [0.17, 0.12], [0.17, 0.34], [0.34, 0.38], [0.34, 0.46], [0.001, 0.46]]), "wood", 0xe8c090);
  stuff.part(tree, cylinder(0.035, 0.05, high, 8), "tin", 0x9a8a70, [0, 0.4 + high / 2, 0]);
  const bristles = 520;
  const shape = new THREE.ConeGeometry(0.016, 1, 4).translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(shape, stuff.of("matte", tint), bristles);
  const dummy = new THREE.Object3D(), up = V(0, 1, 0);
  for (let n = 0; n < bristles; n += 1) {
    const share = n / bristles, angle = n * 2.39996;
    const reach = (0.2 + Math.sin(Math.min(1, share * 1.25) * Math.PI * 0.62) * 0.55) * (1 - share * 0.35) * (high * 0.36) * (0.8 + random() * 0.4);
    const way = V(Math.cos(angle), 0.15 + share * 0.5 + (random() - 0.5) * 0.3, Math.sin(angle)).normalize();
    dummy.position.set(0, 0.4 + high * (0.3 + share * 0.72), 0);
    dummy.quaternion.setFromUnitVectors(up, way);
    dummy.scale.set(1, reach, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(n, dummy.matrix);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  tree.add(mesh);
  return tree;
}

// a cloud of cotton wool hung on two threads
export function cottonCloud(stuff, parent, random, at, size) {
  const cloud = group(parent, at);
  for (let n = 0; n < 11; n += 1) {
    const x = (n / 10 - 0.5) * 2.4 * size, r = size * (0.32 + random() * 0.26) * (1 - Math.abs(n - 5) * 0.07);
    stuff.part(cloud, lump(r, 0.14, random), "cotton", 0xf4f2ee, [x + (random() - 0.5) * 0.2, (random() - 0.3) * 0.22 * size + (n % 2) * r * 0.3, (random() - 0.5) * 0.5 * size]);
  }
  for (const x of [-0.6, 0.6]) stuff.part(cloud, cylinder(0.006, 0.006, 24, 4), "matte", 0xc8c0b0, [x * size, 12, 0]).castShadow = false;
  return cloud;
}

let labelCount = 0;
const LABELS = [["#b8322a", "#f0e2c0"], ["#2a5a8a", "#e8d8a0"], ["#3a7a4a", "#f4ead0"], ["#e0a030", "#7a2a20"], ["#6a3a70", "#e8c8d8"], ["#207a7a", "#f0f0e0"]];
const labels = [];
// a painted paper label round a tin: bands and a picture of fruit or fish, no letters
function label(n) {
  if (!labels[n]) labels[n] = paint((pen, random, w, h) => {
    const [base, mark] = LABELS[n];
    pen.fillStyle = base; pen.fillRect(0, 0, w, h);
    pen.fillStyle = mark;
    pen.fillRect(0, 14, w, 12); pen.fillRect(0, h - 26, w, 12);
    for (let k = 0; k < 4; k += 1) {
      pen.beginPath(); pen.ellipse(64 + k * 128, h / 2, 38, 26, (k % 2) * 0.5, 0, 6.3); pen.fill();
      pen.fillStyle = base; pen.beginPath(); pen.arc(52 + k * 128, h / 2 - 6, 6, 0, 6.3); pen.fill(); pen.fillStyle = mark;
    }
    for (let k = 0; k < 400; k += 1) { pen.fillStyle = `rgba(40,25,10,${random() * 0.25})`; pen.fillRect(random() * w, random() * h, 3, 2); }
  }, {width: 512, height: 160, seed: 11 + n});
  return labels[n];
}

export function tin(stuff, parent, at, radius, high, which = labelCount++ % 6) {
  const can = group(parent, at);
  stuff.part(can, cylinder(radius, radius, high, 28, true), "tin", 0xffffff, [0, high / 2, 0]);
  const paper = new THREE.Mesh(cylinder(radius * 1.012, radius * 1.012, high * 0.74, 28, true), new THREE.MeshStandardMaterial({map: label(which % 6), roughness: 0.8}));
  paper.position.y = high / 2;
  paper.castShadow = paper.receiveShadow = true;
  can.add(paper);
  stuff.part(can, new THREE.CircleGeometry(radius * 0.97, 28), "tin", 0xd8d8d0, [0, high * 0.985, 0], [-Math.PI / 2, 0, 0]);
  for (const y of [0.02, high]) stuff.part(can, ring(radius, radius * 0.045), "tin", 0xc8c8c0, [0, y, 0], [Math.PI / 2, 0, 0]);
  stuff.part(can, ring(radius * 0.6, radius * 0.02), "tin", 0xa8a8a0, [0, high * 0.99, 0], [Math.PI / 2, 0, 0]);
  return can;
}

export function spool(stuff, parent, at, radius, high, tint) {
  const reel = group(parent, at);
  stuff.part(reel, lathe([[0.001, 0], [radius, 0], [radius, high * 0.1], [radius * 0.62, high * 0.14], [radius * 0.001, high * 0.15]]), "wood", 0xf0c890);
  stuff.part(reel, cylinder(radius * 0.82, radius * 0.82, high * 0.74, 28), "cloth", tint, [0, high * 0.5, 0]);
  for (let n = 0; n < 9; n += 1) stuff.part(reel, ring(radius * 0.825, 0.012), "plastic", tint, [0, high * (0.18 + n * 0.08), 0], [Math.PI / 2 + Math.sin(n * 3) * 0.04, 0, 0]);
  stuff.part(reel, lathe([[0.001, high * 0.86], [radius * 0.62, high * 0.86], [radius, high * 0.9], [radius, high], [radius * 0.2, high], [radius * 0.18, high * 0.96], [0.001, high * 0.96]]), "wood", 0xf0c890);
  return reel;
}

export function button(stuff, parent, at, radius, tint, turn = [0, 0, 0]) {
  const one = group(parent, at);
  one.rotation.set(...turn);
  stuff.part(one, lathe([[0.001, 0], [radius * 0.92, 0], [radius, radius * 0.14], [radius * 0.9, radius * 0.26], [radius * 0.74, radius * 0.2], [0.001, radius * 0.16]]), "plastic", tint);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) stuff.part(one, new THREE.CircleGeometry(radius * 0.09, 10), "matte", 0x1a1410, [x * radius * 0.17, radius * 0.185, z * radius * 0.17], [-Math.PI / 2, 0, 0]);
  stuff.part(one, tube([[-radius * 0.17, radius * 0.19, -radius * 0.17], [0, radius * 0.27, 0], [radius * 0.17, radius * 0.19, radius * 0.17]], radius * 0.04, 5, 8), "matte", 0xd8cfb0);
  return one;
}

export function matchBox(stuff, parent, at, size, tint, turn = 0) {
  const one = group(parent, at);
  one.rotation.y = turn;
  const [w, h, d] = size;
  stuff.part(one, box(w, h, d, 0.03), "kraft", 0xe8d8b8, [0, h / 2, 0]);
  stuff.part(one, box(w * 1.015, h * 0.94, d * 0.82, 0.02), "cloth", tint, [0, h / 2, 0]);
  stuff.part(one, box(w * 0.08, h * 0.8, d * 0.84, 0.01), "matte", 0x5a3020, [w * 0.48, h / 2, 0]);
  return one;
}

// a sheet of stuff over a form given by `high(x, z)`, its edge lying on the table
export function cloth(stuff, parent, kind, tint, from, to, high, repeat = 1) {
  const [x0, z0] = from, [x1, z1] = to;
  const across = Math.round((x1 - x0) * 5), up = Math.round((z1 - z0) * 5);
  const shape = surface(across, up, (u, v) => { const x = mix(x0, x1, u), z = mix(z0, z1, v); return V(x, high(x, z), z); });
  const uv = shape.attributes.uv.array;
  for (let n = 0; n < uv.length; n += 2) { uv[n] *= (x1 - x0) * repeat / 6; uv[n + 1] *= (z1 - z0) * repeat / 6; }
  shape.computeVertexNormals();
  // the surface runs so that its upper side looks up
  const index = shape.index.array;
  if (shape.attributes.normal.getY(Math.floor(shape.attributes.normal.count / 2)) < 0) {
    for (let n = 0; n < index.length; n += 3) { const keep = index[n]; index[n] = index[n + 1]; index[n + 1] = keep; }
    shape.computeVertexNormals();
  }
  return stuff.part(parent, shape, kind, tint);
}
