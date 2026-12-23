// The living things of the yard, seen close: a crow of layered feathers, a sleeping tabby, a moth with bending wings, and the glass of the
// lamp the moth visits.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {hash} from "./scrapyard-metal.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// Gives a shape one colour, or a colour for every place on it
const coat = (geometry, paint) => {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!shape.attributes.normal) shape.computeVertexNormals();
  const spot = shape.attributes.position, tone = new Float32Array(spot.count * 3), colour = new THREE.Color();
  for (let n = 0; n < spot.count; n += 1) {
    colour.set(typeof paint === "function" ? paint(spot.getX(n), spot.getY(n), spot.getZ(n)) : paint);
    tone.set([colour.r, colour.g, colour.b], n * 3);
  }
  for (const name of Object.keys(shape.attributes)) if (name !== "position" && name !== "normal") shape.deleteAttribute(name);
  shape.setAttribute("color", new THREE.BufferAttribute(tone, 3));
  return shape;
};
const mould = (shapes, material) => {
  const mesh = new THREE.Mesh(mergeGeometries(shapes, false), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};
const ball = (at, radii, paint, turn = [0, 0, 0], fine = 40) => {
  const geometry = new THREE.SphereGeometry(1, fine, Math.round(fine * 0.7)).scale(...radii);
  geometry.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)));
  geometry.translate(...at);
  return coat(geometry, paint);
};
const stick = (from, to, thick, thin, paint, sides = 8) => {
  const a = V(...from), way = V(...to).sub(a);
  const geometry = new THREE.CylinderGeometry(thin, thick, way.length(), sides);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize()));
  geometry.translate(...a.addScaledVector(way, 0.5).toArray());
  return coat(geometry, paint);
};
const cord = (points, radius, paint, sides = 6) => coat(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), points.length * 8, radius, sides), paint);

// Short hairs standing out of a shape, lying back the way `comb` points. They give it a soft edge
const fuzz = (mesh, count, long, thick, comb, seed) => {
  const spot = mesh.geometry.attributes.position, normal = mesh.geometry.attributes.normal, tone = mesh.geometry.attributes.color;
  const hair = new THREE.ConeGeometry(thick, long, 3, 1, true).translate(0, long / 2, 0);
  const hairs = new THREE.InstancedMesh(hair, new THREE.MeshStandardMaterial({roughness: 0.9, side: THREE.DoubleSide}), count);
  const dummy = new THREE.Object3D(), way = V(), colour = new THREE.Color(), faces = spot.count / 3;
  for (let n = 0; n < count; n += 1) {
    const face = Math.floor(hash(seed + n) * faces) * 3;
    let a = hash(seed + n + 0.3), b = hash(seed + n + 0.7);
    if (a + b > 1) { a = 1 - a; b = 1 - b; }
    const mixOf = (get) => get(face) * (1 - a - b) + get(face + 1) * a + get(face + 2) * b;
    dummy.position.set(mixOf((i) => spot.getX(i)), mixOf((i) => spot.getY(i)), mixOf((i) => spot.getZ(i)));
    way.set(mixOf((i) => normal.getX(i)), mixOf((i) => normal.getY(i)), mixOf((i) => normal.getZ(i))).multiplyScalar(0.55).add(comb).normalize();
    dummy.quaternion.setFromUnitVectors(UP, way);
    dummy.scale.setScalar(0.6 + hash(seed + n + 0.9) * 0.8);
    dummy.updateMatrix();
    hairs.setMatrixAt(n, dummy.matrix);
    hairs.setColorAt(n, colour.setRGB(tone.getX(face), tone.getY(face), tone.getZ(face)).multiplyScalar(0.85 + hash(seed + n + 1.3) * 0.5));
  }
  return hairs;
};

// ---------- the crow ----------
// one feather, lying along -z from its quill: pointed, a little cupped, with a paler shaft
const feather = (long, wide) => {
  const rows = 10, list = [], tones = [];
  const at = (row, side) => {
    const s = row / rows;
    const half = wide / 2 * Math.sin(Math.PI * Math.min(0.96, 0.12 + s * 0.86)) ** 0.7 * (s > 0.82 ? (1 - s) / 0.18 * 0.8 + 0.2 : 1);
    return [side * half, -Math.abs(side) * wide * 0.12 + 0.02 * wide, -s * long];
  };
  for (let row = 0; row < rows; row += 1) {
    for (const [left, right] of [[-1, 0], [0, 1]]) {
      const quad = [at(row, left), at(row, right), at(row + 1, right), at(row, left), at(row + 1, right), at(row + 1, left)];
      const sides = [left, right, right, left, right, left];
      quad.forEach((p, n) => { list.push(...p); tones.push(...(sides[n] === 0 ? [0.022, 0.024, 0.038] : [0.0035, 0.004, 0.0075])); });
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
  geometry.computeVertexNormals();
  return geometry;
};
// lays a feather with its quill at `at`, its length along `back`, its face toward `out`
const lay = (at, back, out, long, wide) => {
  const z = back.clone().normalize().negate(), y = out.clone().addScaledVector(z, -out.dot(z)).normalize(), x = y.clone().cross(z);
  return feather(long, wide).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(at));
};

export function buildCrow() {
  const plume = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.55, metalness: 0, clearcoat: 0.1, clearcoatRoughness: 0.4, iridescence: 0.2, iridescenceIOR: 1.4, side: THREE.DoubleSide, envMapIntensity: 0.16, specularIntensity: 0.22});
  const horn = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.4, metalness: 0, clearcoat: 0.5, envMapIntensity: 0.6});
  const group = new THREE.Group();
  // the body under the feathers, breast up, tail down
  const tilt = 0.42, centre = V(0, 0.02, -0.05), radii = V(0.46, 0.5, 0.86);
  const lean = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -tilt);
  const skin = ball([0, 0, 0], [radii.x * 0.94, radii.y * 0.94, radii.z * 0.94], 0x07080d, [0, 0, 0]).applyQuaternion(lean).translate(...centre.toArray());
  const feathers = [skin];
  // small feathers in rows from the breast back over all the body
  for (let row = 0; row < 17; row += 1) {
    const along = 0.92 - row / 17 * 1.75, round = Math.sqrt(Math.max(0, 1 - along * along));
    const many = Math.max(6, Math.round(round * 28));
    for (let n = 0; n < many; n += 1) {
      const turn = (n + (row % 2) * 0.5) / many * Math.PI * 2;
      const local = V(Math.cos(turn) * radii.x * round, Math.sin(turn) * radii.y * round, along * radii.z);
      const out = V(local.x / radii.x ** 2, local.y / radii.y ** 2, local.z / radii.z ** 2).normalize();
      const back = V(0, 0, -1).addScaledVector(out, out.z).normalize().addScaledVector(out, 0.13 + hash(row * 40 + n) * 0.08);
      feathers.push(lay(local.applyQuaternion(lean).add(centre), back.applyQuaternion(lean), out.applyQuaternion(lean), 0.27 + hash(row + n * 9) * 0.1, 0.13));
    }
  }
  // folded wings: three layers on each flank, the longest crossing over the tail
  for (const hand of [-1, 1]) {
    const flank = (s, drop) => V(hand * (0.47 - s * s * 0.34), 0.25 - drop - s * 0.62, 0.34 - s * 1.0);
    const back = V(-hand * 0.13, -0.42, -1).normalize(), out = V(hand, 0.22, 0);
    for (let n = 0; n < 9; n += 1) feathers.push(lay(flank(n * 0.035, n * 0.048).add(V(hand * 0.04, 0, -n * 0.02)), back, out, 0.45 + n * 0.015, 0.17));
    for (let n = 0; n < 8; n += 1) feathers.push(lay(flank(0.22 + n * 0.03, n * 0.047).add(V(hand * 0.05, 0.02, 0)), back, out, 0.72 + n * 0.03, 0.15));
    for (let n = 0; n < 7; n += 1) feathers.push(lay(flank(0.42 + n * 0.045, 0.02 + n * 0.042).add(V(hand * 0.035, 0, 0)), V(-hand * 0.22, -0.36 + n * 0.015, -1).normalize(), out, 1.25 - n * 0.075, 0.12));
  }
  for (let n = -3; n <= 3; n += 1) feathers.push(lay(V(n * 0.05, -0.26 - Math.abs(n) * 0.012, -0.72), V(n * 0.085, -0.5, -1).normalize(), V(n * 0.05, 1, -0.45), 1.15 - Math.abs(n) * 0.08, 0.2));
  group.add(mould(feathers, plume));
  // the legs, scaled and gripping
  const legs = [];
  for (const hand of [-1, 1]) {
    const knee = [hand * 0.19, -0.42, -0.02], ankle = [hand * 0.22, -0.74, -0.14], foot = [hand * 0.23, -1.09, 0.08];
    legs.push(stick(knee, ankle, 0.1, 0.055, 0x14141a), stick(ankle, foot, 0.052, 0.042, 0x23222a));
    for (let n = 0; n < 7; n += 1) legs.push(ball([hand * (0.22 + n * 0.0015), -0.77 - n * 0.046, -0.12 + n * 0.029], [0.052, 0.024, 0.052], 0x2e2c34, [0, 0, 0], 8));
    for (const [dx, dz] of [[-0.14, 0.27], [0.01, 0.33], [0.16, 0.25], [0.02, -0.26]]) {
      const knuckle = [foot[0] + dx * 0.6, -1.105, foot[2] + dz * 0.6], tip = [foot[0] + dx, -1.14, foot[2] + dz];
      legs.push(stick(foot, knuckle, 0.04, 0.032, 0x23222a, 6), stick(knuckle, tip, 0.032, 0.022, 0x23222a, 6), stick(tip, [tip[0] + dx * 0.25, -1.23, tip[2] + dz * 0.3], 0.024, 0.002, 0x0c0b10, 5));
    }
  }
  group.add(mould(legs, horn));
  // the neck stays with the body; the head turns on it
  const neck = [ball([0, 0.47, 0.5], [0.27, 0.34, 0.3], 0x07080d, [0.55, 0, 0])];
  for (let row = 0; row < 6; row += 1) {
    for (let n = 0; n < 18; n += 1) {
      const turn = (n + (row % 2) * 0.5) / 18 * Math.PI * 2, share = row / 6;
      const at = V(Math.cos(turn) * (0.29 - share * 0.04), 0.68 - share * 0.42, 0.64 - share * 0.24 + Math.sin(turn) * 0.27);
      const out = V(Math.cos(turn), 0.25, Math.sin(turn)).normalize();
      neck.push(lay(at, V(0, -0.72, -0.62).addScaledVector(out, 0.2), out, 0.24 + hash(row * 7 + n) * 0.08, 0.09));
    }
  }
  group.add(mould(neck, plume));
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0.62);
  const skull = [ball([0, 0.08, 0.08], [0.25, 0.25, 0.31], 0x07080d)];
  for (let row = 0; row < 9; row += 1) {
    const along = 0.85 - row / 9 * 1.7, round = Math.sqrt(1 - along * along);
    for (let n = 0; n < 18; n += 1) {
      const turn = (n + (row % 2) * 0.5) / 18 * Math.PI * 2;
      const out = V(Math.cos(turn) * round, Math.sin(turn) * round, along).normalize();
      if (Math.abs(out.x) > 0.8 && out.z > 0.1 && out.y > -0.1) continue;                  // the eyes stay clear
      skull.push(lay(V(out.x * 0.25, 0.08 + out.y * 0.25, 0.08 + out.z * 0.31), V(0, 0, -1).addScaledVector(out, 0.03 + out.z), out, 0.11 + hash(row * 11 + n) * 0.03, 0.07));
    }
  }
  // the ragged beard under the chin, and bristles over the root of the beak
  for (let n = 0; n < 34; n += 1) {
    const x = (hash(n + 3) - 0.5) * 0.3, z = 0.3 - hash(n + 7) * 0.34;
    skull.push(lay(V(x, -0.1 - hash(n) * 0.05, z), V(x * 0.4, -0.55 - hash(n + 11) * 0.45, -0.55), V(x, -0.2, 1), 0.2 + hash(n + 13) * 0.2, 0.035));
  }
  for (let n = 0; n < 12; n += 1) skull.push(lay(V((hash(n + 21) - 0.5) * 0.16, 0.17 + hash(n + 22) * 0.03, 0.34), V((hash(n + 23) - 0.5) * 0.2, 0.05, 1), UP, 0.17 + hash(n + 24) * 0.09, 0.022));
  head.add(mould(skull, plume));
  // a heavy beak, its ridge curving down to a point
  const mandible = (ridge, belly, broad) => {
    const geometry = new THREE.SphereGeometry(1, 20, 24);
    const spot = geometry.attributes.position;
    for (let n = 0; n < spot.count; n += 1) {
      const x = spot.getX(n), y = spot.getY(n), z = spot.getZ(n), s = (z + 1) / 2;
      const fine = (1 - s ** 1.7) * 0.96 + 0.04;
      spot.setXYZ(n, x * broad * fine, (y > 0 ? y * ridge : y * belly) * fine - 0.085 * s ** 2.4, z * 0.33);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const beak = [coat(mandible(0.13, 0.04, 0.1).translate(0, 0.045, 0.64), 0x17161c), coat(mandible(0.04, 0.085, 0.085).translate(0, -0.015, 0.6), 0x121117),
                cord([[0.096, 0.035, 0.36], [0.08, 0.015, 0.62], [0.045, -0.02, 0.82], [0.008, -0.052, 0.95]], 0.008, 0x35323c), cord([[-0.096, 0.035, 0.36], [-0.08, 0.015, 0.62], [-0.045, -0.02, 0.82], [-0.008, -0.052, 0.95]], 0.008, 0x35323c)];
  head.add(mould(beak, horn));
  for (const hand of [-1, 1]) {
    head.add(mould([ball([hand * 0.222, 0.125, 0.22], [0.062, 0.062, 0.062], 0x1c120a, [0, 0, 0], 20)], horn));
    const ringOf = mould([coat(new THREE.TorusGeometry(0.068, 0.014, 8, 24).rotateY(Math.PI / 2).translate(hand * 0.268, 0.125, 0.22), 0x0b0a0e)], horn);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 2.4, 2.6)}));
    spark.position.set(hand * 0.287, 0.147, 0.243);
    head.add(ringOf, spark);
  }
  group.add(head);
  return {group, head};
}

// ---------- the cat ----------
// asleep, curled like a loaf: chin on its paws, the tail drawn round to the front
export function buildCat() {
  const FUR = 0x7d6650, DARK = 0x33251a, CREAM = 0xcbb799, PINK = 0x9c6258;
  const soft = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.92});
  const group = new THREE.Group();
  const stripes = (x, y, z) => (y > 0.55 && Math.sin(x * 8.5 + Math.sin(y * 5 + z * 3) * 1.3) > 0.45 ? DARK : y < 0.3 && z > 0.3 ? CREAM : FUR);
  const body = mould([ball([0, 0.66, -0.05], [1.18, 0.7, 0.8], stripes, [0, 0, 0.06], 80), ball([-0.72, 0.64, 0.12], [0.72, 0.66, 0.74], stripes, [0, 0, 0], 64), ball([0.55, 0.52, 0.2], [0.62, 0.55, 0.6], stripes, [0, 0, 0], 48)], soft);
  group.add(body, fuzz(body, 9000, 0.085, 0.011, V(-0.75, -0.25, 0), 4));
  // the head, turned a little to the side, resting low
  const head = new THREE.Group();
  head.position.set(1.02, 0.66, 0.62);
  head.rotation.set(0.12, 0.34, -0.1);
  const brow = (x, y, z) => (z > 0.36 && y < -0.05 ? CREAM : y > 0.16 && Math.abs(Math.sin(x * 17)) > 0.72 && Math.abs(x) < 0.34 ? DARK : FUR);
  const skull = mould([ball([0, 0, 0], [0.52, 0.46, 0.44], brow, [0, 0, 0], 72), ball([-0.3, -0.14, 0.1], [0.27, 0.23, 0.27], FUR), ball([0.3, -0.14, 0.1], [0.27, 0.23, 0.27], FUR)], soft);
  head.add(skull, fuzz(skull, 2600, 0.06, 0.008, V(0, -0.2, -0.6), 9));
  const face = [ball([-0.1, -0.19, 0.41], [0.14, 0.11, 0.1], CREAM), ball([0.1, -0.19, 0.41], [0.14, 0.11, 0.1], CREAM), ball([0, -0.29, 0.37], [0.13, 0.08, 0.09], CREAM),
                ball([0, -0.11, 0.505], [0.062, 0.042, 0.035], PINK), cord([[0, -0.14, 0.52], [0, -0.21, 0.515]], 0.011, DARK), cord([[0, -0.21, 0.515], [-0.06, -0.25, 0.49], [-0.13, -0.22, 0.47]], 0.01, DARK),
                cord([[0, -0.21, 0.515], [0.06, -0.25, 0.49], [0.13, -0.22, 0.47]], 0.01, DARK)];
  for (const hand of [-1, 1]) {
    // shut eyes: a long curve with lashes turned down, a pale lid over it
    face.push(cord([[hand * 0.09, 0.015, 0.435], [hand * 0.18, -0.035, 0.425], [hand * 0.3, 0.035, 0.37]], 0.019, 0x0e0906));
    face.push(cord([[hand * 0.09, 0.055, 0.43], [hand * 0.19, 0.04, 0.428], [hand * 0.31, 0.085, 0.36]], 0.022, CREAM));
    face.push(cord([[hand * 0.3, 0.035, 0.37], [hand * 0.39, 0.02, 0.3]], 0.011, DARK));
    for (let n = 0; n < 4; n += 1) face.push(cord([[hand * 0.13, -0.18 - n * 0.025, 0.49], [hand * 0.42, -0.15 - n * 0.055, 0.47], [hand * 0.7, -0.19 - n * 0.09, 0.36]], 0.0042, 0xe8dcc8, 4));
    // ears: a furred triangle, pink inside
    const ear = (size, deep, lift, paint) => coat(new THREE.ConeGeometry(size, size * 1.9, 24).scale(1, 1, deep).translate(0, size * 0.95, lift), paint);
    const pair = mould([ear(0.21, 0.45, 0, FUR), ear(0.13, 0.3, 0.07, PINK)], soft);
    pair.position.set(hand * 0.3, 0.27, 0.02);
    pair.rotation.set(0.05, 0, -hand * 0.34);
    head.add(pair);
  }
  head.add(mould(face, soft));
  group.add(head);
  // two paws under the chin, the toes marked
  const paws = [];
  for (const [x, z] of [[0.86, 1.0], [1.36, 0.94]]) {
    paws.push(ball([x, 0.16, z], [0.21, 0.15, 0.3], CREAM, [0, 0.25, 0]));
    for (const dx of [-0.07, 0.07]) paws.push(cord([[x + dx + 0.07, 0.24, z + 0.2], [x + dx + 0.08, 0.17, z + 0.29], [x + dx + 0.085, 0.07, z + 0.275]], 0.012, DARK, 4));
  }
  const pawMesh = mould(paws, soft);
  group.add(pawMesh, fuzz(pawMesh, 800, 0.035, 0.006, V(0, -0.2, -0.3), 17));
  // the tail round the front, ringed, its tip dark
  const path = new THREE.CatmullRomCurve3([V(-1.3, 0.5, 0.1), V(-1.38, 0.24, 0.7), V(-0.75, 0.17, 1.02), V(0.05, 0.15, 1.1), V(0.55, 0.14, 1.08)]);
  const tube = new THREE.TubeGeometry(path, 90, 1, 18);
  const spot = tube.attributes.position, normal = tube.attributes.normal;
  for (let n = 0; n < spot.count; n += 1) {
    const s = Math.floor(n / 19) / 90, centre = path.getPointAt(Math.min(1, s)), thick = 0.19 - s * 0.075;
    spot.setXYZ(n, centre.x + normal.getX(n) * thick, centre.y + normal.getY(n) * thick, centre.z + normal.getZ(n) * thick);
  }
  tube.computeVertexNormals();
  const tail = mould([coat(tube, (x) => (x > 0.3 || Math.sin(x * 11) > 0.55 ? DARK : FUR)), ball([0.55, 0.14, 1.08], [0.12, 0.115, 0.115], DARK)], soft);
  group.add(tail, fuzz(tail, 2200, 0.065, 0.009, V(0.7, 0, 0), 23));
  return {group, head};
}

// ---------- the moth ----------
export function buildMoth() {
  const group = new THREE.Group();
  const paint = (hind) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const pen = canvas.getContext("2d");
    const fade = pen.createRadialGradient(0, 256, 30, 0, 256, 540);
    for (const [s, ink] of hind ? [[0, "#5a3c22"], [0.35, "#c08a48"], [0.7, "#d8a860"], [0.82, "#4a2c18"], [1, "#e0c898"]] : [[0, "#4a3220"], [0.3, "#8a6840"], [0.55, "#b89668"], [0.8, "#6a4a2c"], [1, "#d8c4a0"]]) fade.addColorStop(s, ink);
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 512, 512);
    // wavy bands across, veins outward, a dust of scales, and an eye
    pen.lineWidth = 9;
    for (const [far, ink] of [[190, "#2c1a0c"], [215, "#e8d4ac"], [330, "#2c1a0c"], [346, "#d8bc88"]]) {
      pen.strokeStyle = ink;
      pen.beginPath();
      for (let a = -1.4; a <= 1.4; a += 0.04) { const r = far + Math.sin(a * 17) * 9; pen[a === -1.4 ? "moveTo" : "lineTo"](Math.cos(a) * r, 256 + Math.sin(a) * r); }
      pen.stroke();
    }
    pen.strokeStyle = "rgba(40, 22, 10, 0.55)";
    pen.lineWidth = 3.5;
    for (let a = -1.1; a <= 1.1; a += 0.22) { pen.beginPath(); pen.moveTo(6, 256); pen.quadraticCurveTo(Math.cos(a) * 250, 256 + Math.sin(a) * 200, Math.cos(a) * 520, 256 + Math.sin(a) * 520); pen.stroke(); }
    for (let n = 0; n < 4200; n += 1) { pen.fillStyle = hash(n) > 0.5 ? "rgba(255, 235, 190, 0.28)" : "rgba(30, 16, 6, 0.3)"; pen.fillRect(hash(n + 0.2) * 512, hash(n + 0.4) * 512, 4, 2); }
    const [x, y] = hind ? [270, 300] : [300, 196];
    for (const [r, ink] of [[46, "#1c1008"], [35, "#e8a830"], [22, "#141018"], [8, "#f4f0ff"]]) { pen.fillStyle = ink; pen.beginPath(); pen.arc(x - (r === 8 ? 8 : 0), y - (r === 8 ? 8 : 0), r, 0, 7); pen.fill(); }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  };
  const wings = [];
  const outlines = [[[0.02, 0.1], [0.34, 0.37], [0.72, 0.54], [0.98, 0.5], [0.93, 0.28], [0.74, 0.04], [0.42, -0.04], [0.04, -0.02]],
                    [[0.02, -0.03], [0.36, -0.06], [0.62, -0.18], [0.66, -0.4], [0.48, -0.58], [0.26, -0.56], [0.1, -0.34]]];
  outlines.forEach((outline, hind) => {
    const material = new THREE.MeshStandardMaterial({map: paint(hind), emissiveMap: paint(hind), emissive: 0xffffff, emissiveIntensity: 0.34, roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.96});
    const rim = new THREE.CatmullRomCurve3(outline.map(([x, y]) => V(x, y, 0)), true, "centripetal").getPoints(80);
    for (const hand of [-1, 1]) {
      const RINGS = 12, list = [], uv = [], index = [];
      for (let ring = 0; ring <= RINGS; ring += 1) {
        for (let k = 0; k < rim.length; k += 1) {
          const s = ring / RINGS, scallop = 1 + (ring === RINGS && rim[k].length() > 0.45 ? Math.sin(k * 1.9) * 0.018 : 0);
          const x = 0.03 + (rim[k].x - 0.03) * s * scallop, y = rim[k].y * s * scallop;
          list.push(x * hand, 0, -y);
          uv.push(x, 0.5 + y * 0.8);
          if (ring < RINGS && k < rim.length - 1) { const a = ring * rim.length + k; index.push(a, a + rim.length, a + 1, a + 1, a + rim.length, a + rim.length + 1); }
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.position.y = hind ? -0.006 : 0.008;
      group.add(mesh);
      wings.push({mesh, flat: list.slice(), hind});
    }
  });
  const down = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1});
  const trunk = mould([ball([0, 0.02, -0.08], [0.115, 0.11, 0.17], 0x8a6a48), ball([0, 0, 0.26], [0.095, 0.09, 0.28], (x, y, z) => (Math.sin(z * 34) > 0.3 ? 0x4a3420 : 0x9a7a52)), ball([0, 0.035, -0.27], [0.08, 0.075, 0.08], 0x6a4c30)], down);
  group.add(trunk, fuzz(trunk, 2600, 0.07, 0.006, V(0, 0, 0.55), 31));
  const limbs = [];
  for (const hand of [-1, 1]) {
    limbs.push(ball([hand * 0.06, 0.055, -0.31], [0.034, 0.034, 0.034], 0x100a06, [0, 0, 0], 12));
    // feathered feelers: a stem with fine teeth along both sides
    const stem = new THREE.CatmullRomCurve3([V(hand * 0.035, 0.07, -0.32), V(hand * 0.17, 0.19, -0.5), V(hand * 0.34, 0.24, -0.63)]);
    limbs.push(cord(stem.getPoints(8).map((p) => p.toArray()), 0.009, 0x4a3420, 5));
    for (let n = 1; n < 17; n += 1) {
      const p = stem.getPointAt(n / 17), long = 0.075 * Math.sin(Math.PI * n / 18) + 0.012;
      for (const side of [-1, 1]) limbs.push(stick(p.toArray(), [p.x + hand * 0.55 * long * side + hand * 0.2 * long, p.y - 0.1 * long, p.z - 0.8 * long * side], 0.0045, 0.0015, 0xa88a60, 4));
    }
    for (let n = 0; n < 3; n += 1) limbs.push(cord([[hand * 0.07, -0.05, -0.17 + n * 0.12], [hand * 0.2, -0.13, -0.2 + n * 0.15], [hand * 0.24, -0.27, -0.16 + n * 0.19]], 0.011, 0x3a2818, 5));
  }
  group.add(mould(limbs, down));
  // `beat`: -1 to 1, the stroke; the wing bends along its length, the tip trailing the root
  const flap = (beat, late) => {
    for (const {mesh, flat, hind} of wings) {
      const spot = mesh.geometry.attributes.position, now = hind ? late : beat;
      for (let n = 0; n < spot.count; n += 1) {
        const x = flat[n * 3], out = Math.abs(x), angle = now * 0.62 + 0.16;
        spot.setXYZ(n, x * Math.cos(angle * 0.8), out * Math.sin(angle) + out * out * (late - beat * 0.4) * 0.34 + Math.sin(flat[n * 3 + 2] * 7) * out * 0.035, flat[n * 3 + 2]);
      }
      spot.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  };
  return {group, flap};
}

// ---------- the lamp's glass, for the close view ----------
export function buildLampGlass() {
  const group = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({color: 0x9a7430, metalness: 0.9, roughness: 0.34});
  const iron = new THREE.MeshStandardMaterial({color: 0x201c1a, metalness: 0.8, roughness: 0.45});
  const profile = [[0.2, -0.16], [0.24, -0.32], [0.45, -0.5], [0.55, -0.75], [0.5, -0.98], [0.3, -1.16], [0.02, -1.22]].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 n, v; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `varying vec3 n, v;
      void main() {
        vec3 a = normalize(n), b = normalize(v);
        a *= sign(dot(a, b) + 0.0001);
        float rim = pow(1.0 - abs(dot(a, b)), 2.0), high = pow(max(dot(a, normalize(vec3(-0.5, 0.5, 0.7))), 0.0), 60.0);
        gl_FragColor = vec4(mix(vec3(0.75, 0.42, 0.14), vec3(1.0, 0.8, 0.5), rim) + high, clamp(0.09 + rim * 0.55 + high, 0.0, 0.85));
      }`}));
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.26, 0.24, 24), brass);
  collar.position.y = -0.07;
  group.add(collar);
  for (let n = 0; n < 5; n += 1) {
    const turn = n / 5 * Math.PI * 2 + 0.3;
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(profile.map((p) => V(Math.cos(turn) * (p.x + 0.04), p.y - 0.02, Math.sin(turn) * (p.x + 0.04)))), 24, 0.014, 6), iron));
  }
  // the filament: two stems and a small coil that glows
  const wire = new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 1.25, 0.3)});
  const coil = new THREE.CatmullRomCurve3(Array.from({length: 70}, (_, n) => V(-0.16 + n / 69 * 0.32, -0.74 + Math.sin(n * 1.15) * 0.045, Math.cos(n * 1.15) * 0.045)));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(coil, 200, 0.012, 5), wire));
  for (const x of [-0.16, 0.16]) group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(V(x * 0.5, -0.2, 0), V(x, -0.74, 0)), 1, 0.009, 5), brass));
  group.add(glass);
  return group;
}
