// The queen of wreckage, a chess piece and nothing else: a turned foot made of a tractor's wheel rim, a waist of one great
// spring wound with cables, a flaring body of bent painted sheets, a collar of gear wheels and a crown of spark plugs, forks
// and spoons. About 23 high, she stands on y 0. `set(pose)` tips her on the edge of her rim, turns her and works her spring.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {fbm, hash} from "./chess-mat.js";

export const FOOT = 5.8;                                                       // how far her rim reaches, the edge she tips on
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

const add = (parent, geometry, material, at = [0, 0, 0], turn = [0, 0, 0], size = null) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  if (size) mesh.scale.set(...size);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};
const turned = (points, sides = 64) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const tube = (points, thick, parts = 80, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), parts, thick, sides);
// many small things of one shape and material, drawn as one
const many = (parent, geometry, material, places) => {
  const list = places.map(([at, turn = [0, 0, 0], size = 1]) => geometry.clone().applyMatrix4(new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(size, size, size))));
  return add(parent, mergeGeometries(list), material);
};
const bolt = new THREE.CylinderGeometry(0.2, 0.2, 0.22, 6);
const rivet = new THREE.SphereGeometry(0.11, 8, 6);

const gearShape = (radius, teeth, high) => {
  const shape = new THREE.Shape();
  for (let n = 0; n <= teeth * 4; n += 1) {
    const a = n / (teeth * 4) * TAU, r = n % 4 === 1 || n % 4 === 2 ? radius * 1.09 : radius * 0.95;
    shape[n ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(shape, {depth: high, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1}).rotateX(-Math.PI / 2);
};

// the flare of her body: its radius at a height above the collar
const flare = (h) => 1.75 + 1.9 * Math.pow(Math.max(0, h) / 5.4, 1.7);

// one bent sheet: a piece of the flaring body from angle `a0` to `a1`, dented, and lying a little off the true round
const sheet = (a0, a1, low, high, out, seed) => {
  const cols = 14, rows = 18, geometry = new THREE.PlaneGeometry(1, 1, cols, rows), spot = geometry.attributes.position;
  for (let n = 0; n < spot.count; n += 1) {
    const u = spot.getX(n) + 0.5, v = spot.getY(n) + 0.5, a = a0 + (a1 - a0) * u;
    const ragged = (v > 0.99 ? (hash(seed + Math.round(u * cols)) - 0.5) * 0.5 : 0);
    const h = low + (high - low) * v + ragged;
    const r = flare(h) + out + (fbm(u * 3 + seed, v * 3, 64) - 0.5) * 0.55 + (u - 0.5) * 0.12;
    spot.setXYZ(n, Math.sin(a) * r, h, Math.cos(a) * r);
  }
  geometry.computeVertexNormals();
  return geometry;
};

const numberPlate = () => {
  const picture = Object.assign(document.createElement("canvas"), {width: 768, height: 256}), pen = picture.getContext("2d");
  pen.fillStyle = "#e8dcb6"; pen.fillRect(0, 0, 768, 256);
  pen.strokeStyle = "#1c1712"; pen.lineWidth = 16; pen.strokeRect(18, 18, 732, 220);
  pen.fillStyle = "#1c1712"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = "900 128px Arial Black, Arial";
  pen.fillText("PJ ABSI", 384, 136);
  for (let n = 0; n < 1500; n += 1) { pen.fillStyle = hash(n) > 0.6 ? "rgba(120,60,20,0.5)" : "rgba(80,50,30,0.16)"; pen.beginPath(); pen.arc(hash(n + 1) * 768, hash(n + 2) ** 3 * 120 * (n % 2 ? 1 : -1) + (n % 2 ? 0 : 256), 1 + hash(n + 3) * 7, 0, TAU); pen.fill(); }
  const map = new THREE.CanvasTexture(picture);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({map, roughness: 0.45, metalness: 0.4});
};

const buildFoot = (group, m) => {
  // the tyre that is left of the wheel, with its chevron lugs
  add(group, turned([[4.2, 0], [5.2, 0], [5.65, 0.3], [5.75, 0.9], [5.5, 1.55], [4.6, 1.75], [4.4, 1.2]]), m.rubber);
  many(group, new THREE.BoxGeometry(0.55, 0.42, 1.7), m.rubber, Array.from({length: 26}, (_, n) => {
    const a = n / 26 * TAU;
    return [[Math.sin(a) * 5.5, 0.95, Math.cos(a) * 5.5], [0.65, a, 0]];
  }));
  // the rim's dish, painted once, with its ring of bolts and hand holes
  add(group, turned([[4.6, 1.6], [4.9, 2.0], [4.55, 2.2], [4.3, 1.95], [3.6, 2.1], [3.2, 2.9], [2.55, 3.15], [2.35, 3.7], [1.9, 3.85]]), m.paints[2]);
  add(group, new THREE.TorusGeometry(4.72, 0.2, 10, 80).rotateX(Math.PI / 2), m.rust, [0, 2.05, 0]);
  many(group, bolt, m.iron, Array.from({length: 14}, (_, n) => [[Math.sin(n / 14 * TAU) * 3.9, 2.12, Math.cos(n / 14 * TAU) * 3.9]]));
  many(group, new THREE.TorusGeometry(0.42, 0.13, 8, 20).rotateX(Math.PI / 2), m.iron, Array.from({length: 7}, (_, n) => { const a = (n + 0.5) / 7 * TAU; return [[Math.sin(a) * 3.05, 2.98, Math.cos(a) * 3.05], [0.6 * Math.cos(a), 0, -0.6 * Math.sin(a)]]; }));
};

const buildWaist = (group, m) => {
  const coil = [];
  for (let n = 0; n <= 200; n += 1) {
    const s = n / 200, a = s * TAU * 6.5, r = 2.25 - Math.sin(s * Math.PI) * 0.6 - s * 0.55;
    coil.push(V(Math.sin(a) * r, s * 6.3, Math.cos(a) * r));
  }
  add(group, tube(coil, 0.34, 520, 10), m.iron);
  add(group, new THREE.CylinderGeometry(0.7, 1.0, 6.4, 20), m.rust, [0, 3.15, 0]);
  for (let k = 0; k < 8; k += 1) {
    const from = k / 8 * TAU, points = Array.from({length: 7}, (_, n) => {
      const s = n / 6, a = from + s * 1.9 + (hash(k) - 0.5), r = 2.55 - Math.sin(s * Math.PI) * (0.9 - hash(k + 3) * 0.7) - s * 0.5;
      return V(Math.sin(a) * r, s * 6.3, Math.cos(a) * r);
    });
    add(group, tube(points, 0.13 + hash(k + 1) * 0.07, 40, 7), m.cableList[k % 4]);
  }
};

const buildBody = (group, m) => {
  add(group, gearShape(3.5, 26, 0.55), m.rust, [0, 0, 0]);
  add(group, turned([[2.3, 0.5], [2.95, 0.65], [2.9, 1.0], [2.0, 1.15], [1.6, 1.0]]), m.brass);
  many(group, bolt, m.iron, Array.from({length: 12}, (_, n) => [[Math.sin(n / 12 * TAU) * 2.55, 1.05, Math.cos(n / 12 * TAU) * 2.55]]));
  const flaring = new THREE.Group();
  flaring.position.y = 1.0;
  group.add(flaring);
  // the dark core behind the sheets, so no gap looks through her
  add(flaring, turned(Array.from({length: 12}, (_, n) => [flare(n / 11 * 5.2) - 0.45, n / 11 * 5.2]), 48), m.rubber);
  const tones = [0, 1, 3, 4, 2, 0, 1, 5, 3];
  const wide = TAU / 9, panels = [];
  tones.forEach((tone, n) => {
    const a0 = n * wide - 0.08, a1 = a0 + wide + 0.16, high = 4.5 + hash(n + 20) * 1.1, out = (n % 2) * 0.14;
    // one sheet with its rivets and welds, so a blow can tear it off whole
    const panel = new THREE.Group();
    flaring.add(panel);
    panels.push({panel, angle: (a0 + a1) / 2});
    add(panel, sheet(a0, a1, 0.05 + hash(n) * 0.4, high, out, n * 7), m.paints[tone]);
    many(panel, rivet, m.iron, Array.from({length: 9}, (_, k) => {
      const h = 0.5 + k * (high - 0.9) / 8, r = flare(h) + out + 0.14;
      return [[Math.sin(a0 + 0.1) * r, h, Math.cos(a0 + 0.1) * r]];
    }));
    // a bead of weld along every other seam
    if (n % 2) many(panel, new THREE.SphereGeometry(0.13, 7, 5), m.steel, Array.from({length: 34}, (_, k) => {
      const h = 0.3 + k * (high - 0.5) / 34, r = flare(h) + out + 0.1;
      return [[Math.sin(a1) * r + (hash(k + n) - 0.5) * 0.09, h, Math.cos(a1) * r], [0, 0, 0], 0.7 + hash(k * 3 + n) * 0.6];
    }));
  });
  // PJ ABSI, once in the world: an old number plate screwed onto a sheet
  const r = flare(2.7) + 0.55;
  add(flaring, new THREE.BoxGeometry(3.5, 1.2, 0.14), numberPlate(), [0, 2.7, r], [0.3, 0, 0.04]);
  many(flaring, bolt.clone().rotateX(Math.PI / 2), m.iron, [-1.55, 1.55].map((x) => [[x, 2.72 + x * 0.04, r + 0.12]]));
  add(flaring, new THREE.TorusGeometry(flare(5.1) + 0.1, 0.24, 12, 90).rotateX(Math.PI / 2), m.iron, [0, 5.1, 0]);
  return panels;
};

const sparkPlug = (m) => {
  const plug = new THREE.Group();
  add(plug, turned([[0, 0], [0.34, 0], [0.34, 0.7], [0.3, 0.75], [0, 0.75]], 20), m.steel);
  add(plug, new THREE.CylinderGeometry(0.52, 0.52, 0.5, 6), m.iron, [0, 1.0, 0]);
  add(plug, turned([[0.36, 1.25], [0.42, 1.45], [0.3, 1.55], [0.42, 1.7], [0.3, 1.8], [0.42, 1.95], [0.3, 2.05], [0.4, 2.2], [0.24, 2.35], [0.2, 2.9], [0, 2.9]], 20), m.china);
  add(plug, new THREE.CylinderGeometry(0.15, 0.15, 0.45, 8), m.brass, [0, 3.1, 0]);
  add(plug, new THREE.SphereGeometry(0.17, 10, 8), m.brass, [0, 3.4, 0]);
  return plug;
};
// a fork or a spoon, its handle in the crown and its end in the air
const cutlery = (m, fork) => {
  const piece = new THREE.Group();
  add(piece, tube([V(0, 0, 0), V(0, 1.2, 0.06), V(0, 2.3, -0.08)], 0.17, 16, 8), m.steel);
  if (fork) {
    add(piece, new THREE.BoxGeometry(0.85, 0.35, 0.16), m.steel, [0, 2.45, -0.08]);
    for (const x of [-0.34, -0.11, 0.11, 0.34]) add(piece, new THREE.ConeGeometry(0.09, 1.2, 8), m.steel, [x, 3.15, -0.08]);
  } else add(piece, new THREE.SphereGeometry(0.62, 24, 14), m.steel, [0, 2.9, -0.08], [0, 0, 0], [0.75, 1.15, 0.22]);
  return piece;
};

const buildCrown = (group, m) => {
  add(group, turned([[2.9, 0], [3.35, 0.15], [3.15, 0.9], [3.55, 1.15], [3.45, 1.35], [2.7, 1.1]]), m.brass);
  many(group, new THREE.OctahedronGeometry(0.3), m.red, Array.from({length: 9}, (_, n) => { const a = (n + 0.5) / 9 * TAU; return [[Math.sin(a) * 3.25, 0.55, Math.cos(a) * 3.25], [0, a, 0]]; }));
  const tips = [];
  for (let n = 0; n < 9; n += 1) {
    const a = (n + 0.5) / 9 * TAU, plug = n % 3 !== 2 ? sparkPlug(m) : cutlery(m, n % 2 === 0);
    const holder = new THREE.Group();
    holder.position.set(Math.sin(a) * 3.15, 1.0, Math.cos(a) * 3.15);
    holder.rotation.order = "YXZ";
    holder.rotation.set(0.34, a, 0);
    plug.scale.setScalar(n % 3 === 1 ? 0.86 : 1.02);
    holder.add(plug);
    group.add(holder);
    const tip = new THREE.Object3D();
    tip.position.y = 3.5;
    holder.add(tip);
    tips.push(tip);
  }
  for (let n = 0; n < 9; n += 1) {
    const a = (n + 0.5) / 9 * TAU, b = (n + 1.5) / 9 * TAU, mid = (a + b) / 2;
    add(group, tube([V(Math.sin(a) * 3.7, 2.8, Math.cos(a) * 3.7), V(Math.sin(mid) * 3.5, 1.5 + hash(n) * 0.5, Math.cos(mid) * 3.5), V(Math.sin(b) * 3.7, 2.8, Math.cos(b) * 3.7)], 0.09, 24, 6), m.cableList[n % 4]);
  }
  // the head of the piece: a ball of wound cable under a knob of brass, as every queen ends
  add(group, new THREE.CylinderGeometry(1.1, 2.2, 1.6, 32), m.rust, [0, 1.6, 0]);
  add(group, new THREE.SphereGeometry(1.45, 32, 20), m.rubber, [0, 3.4, 0]);
  for (let k = 0; k < 14; k += 1) add(group, new THREE.TorusGeometry(1.52, 0.12, 8, 60), m.cableList[k % 4], [0, 3.4, 0], [hash(k) * 3.1, hash(k + 1) * 3.1, hash(k + 2) * 3.1]);
  add(group, turned([[0.55, 4.8], [0.75, 5.0], [0.35, 5.15], [0.25, 5.4], [0.55, 5.75], [0.4, 6.05], [0, 6.1]], 24), m.brass);
  return tips;
};

export const buildQueen = (m) => {
  const group = new THREE.Group();                      // stands where she stands
  const tipper = new THREE.Group();                     // tips on the edge of her rim
  const spinner = new THREE.Group();                    // turns about her own axis
  const foot = new THREE.Group(), waist = new THREE.Group(), body = new THREE.Group(), crown = new THREE.Group();
  group.add(tipper);
  tipper.add(spinner);
  spinner.add(foot, waist, body);
  body.add(crown);
  buildFoot(foot, m);
  waist.position.y = 3.7;
  buildWaist(waist, m);
  const panels = buildBody(body, m);
  // the end of a broken spring, standing out of her waist once it has snapped
  const snapped = add(waist, tube([V(1.6, 3.0, 0.4), V(3.4, 3.7, 1.0), V(3.9, 2.6, 1.9), V(3.2, 1.6, 2.6), V(4.1, 0.9, 2.9)], 0.3, 60, 9), m.iron);
  snapped.visible = false;
  crown.position.y = 6.2;
  const tips = buildCrown(crown, m);

  // `tip`: lean angle toward `toward` (a unit vector on the floor), standing on that edge; `spin`; `squash` of her spring
  // (-0.3 stretched to 0.5 pressed); `bend` [x, z] of what sits on the spring, `nod` of the crown, `hop` off the floor
  const set = ({x = 0, z = 0, hop = 0, tip = 0, toward = V(1, 0, 0), spin = 0, squash = 0, bend = [0, 0], nod = [0, 0]}) => {
    group.position.set(x, hop, z);
    const lean = Math.abs(tip), way = toward.clone().multiplyScalar(Math.sign(tip) || 1), pivot = way.clone().multiplyScalar(FOOT);
    const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0).cross(way).normalize(), lean);
    tipper.quaternion.copy(turn);
    tipper.position.copy(pivot).sub(pivot.clone().applyQuaternion(turn));
    spinner.rotation.y = spin;
    const high = 1 - squash * 0.42;
    waist.scale.set(1 + squash * 0.22, high, 1 + squash * 0.22);
    // the bend is given on the floor's axes, so it is turned back into her own
    const own = (pair) => V(pair[0], 0, pair[1]).applyAxisAngle(V(0, 1, 0), -spin);
    const b = own(bend), c = own(nod);
    body.position.set(b.x * 2.2, 3.7 + 6.3 * high, b.z * 2.2);
    body.rotation.set(b.z * 0.35, 0, -b.x * 0.35);
    crown.rotation.set(c.z * 0.5, 0, -c.x * 0.5);
    group.updateMatrixWorld(true);
  };
  set({});
  return {group, set, tips, body, panels, snapped, spinner};
};
