// The star of the effect `lipstick`: a heavy gold case with fine ridges, scratches and a chrome sleeve, and in it a slanted stick of deep
// black wax with a satin shine, a soft worn edge and a fine grain. It turns up out of its case and its cap snaps down over it.
// Units: the case has radius 1; the foot of the case is at y 0 and its mouth at y 3.4.
import * as THREE from "three";
import {canvas, scratches} from "./lipstick-light.js";
import {clamp} from "./song.js";

export const SLANT = 0.62;                  // the cut of the wax, in radians from level
const WAX_R = 0.74;
const WAX_HIGH = 3.1;                       // from the sleeve's mouth to the middle of the cut, fully out
const MOUTH = 3.4;

// a turned part: `profile` [[radius, y]], with `flutes` fine ridges of `deep` round it
function turned(profile, material, {flutes = 0, deep = 0, round = 192} = {}) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), round);
  if (flutes) {
    const at = geometry.attributes.position;
    for (let number = 0; number < at.count; number += 1) {
      const [x, z] = [at.getX(number), at.getZ(number)];
      const by = 1 + deep * (Math.abs(Math.cos(Math.atan2(z, x) * flutes / 2)) - 0.5);
      at.setX(number, x * by);
      at.setZ(number, z * by);
    }
    geometry.computeVertexNormals();
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// the black wax: the side up to the cut, a soft round edge, and the slanted face, a little domed
function waxGeometry(high) {
  const ROUND = 160;
  const top = (a, r) => high + Math.tan(SLANT) * r * Math.cos(a);
  const EDGE = 0.085;
  const rows = [];
  for (let n = 0; n <= 14; n += 1) rows.push((a) => [WAX_R, mixY(-0.2, top(a, WAX_R) - EDGE * 1.6, n / 14)]);
  for (let n = 1; n <= 8; n += 1) {
    const u = (n / 8) * (Math.PI / 2);
    rows.push((a) => [WAX_R - EDGE * (1 - Math.cos(u)), top(a, WAX_R - EDGE * (1 - Math.cos(u))) - EDGE * 1.6 * (1 - Math.sin(u))]);
  }
  for (let n = 1; n <= 12; n += 1) {
    const r = (WAX_R - EDGE) * (1 - n / 12);
    rows.push((a) => [r, top(a, r) + 0.07 * (1 - (r / (WAX_R - EDGE)) ** 2)]);
  }
  const [spots, uvs, index] = [[], [], []];
  rows.forEach((row, i) => {
    for (let n = 0; n <= ROUND; n += 1) {
      const a = (n / ROUND) * Math.PI * 2;
      const [r, y] = row(a);
      spots.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uvs.push(n / ROUND, y / 5);
    }
    if (i) for (let n = 0; n < ROUND; n += 1) {
      const a = (i - 1) * (ROUND + 1) + n;
      const b = a + ROUND + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
const mixY = (from, to, share) => from + (to - from) * share;

export function buildWax(random) {
  // the grain of the wax and the faint lines the mould left
  const grain = canvas(512, 512, (pen) => {
    pen.fillStyle = "#808080";
    pen.fillRect(0, 0, 512, 512);
    for (let number = 0; number < 16000; number += 1) {
      pen.fillStyle = random() < 0.5 ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.14)";
      pen.fillRect(random() * 512, random() * 512, 1 + random() * 2, 1 + random() * 2);
    }
    for (let number = 0; number < 40; number += 1) {
      pen.fillStyle = `rgba(255,255,255,${random() * 0.07})`;
      pen.fillRect(random() * 512, 0, 1 + random() * 3, 512);
    }
  }, {isColour: false, repeat: 2});
  return new THREE.MeshPhysicalMaterial({color: 0x050408, roughness: 0.34, bumpMap: grain, bumpScale: 0.6, clearcoat: 1, clearcoatRoughness: 0.12,
    iridescence: 0.45, iridescenceIOR: 1.7, iridescenceThicknessMinimum: 260, iridescenceThicknessMaximum: 520,sheen: 0.3, sheenColor: new THREE.Color(0x6a2a8a), sheenRoughness: 0.4, envMapIntensity: 1.25});
}

export function buildTubePaint(random) {
  const worn = scratches(random, 66);
  const metal = (colour, more = {}) => new THREE.MeshPhysicalMaterial({color: colour, metalness: 1, roughness: 0.75, roughnessMap: worn, envMapIntensity: 1.35, ...more});
  return {gold: metal(0xe8b868), deep: metal(0x8a6030), chrome: metal(0xdfe4ee, {roughness: 0.4}), black: metal(0x242028, {roughness: 0.6, clearcoat: 1}), wax: buildWax(random)};
}

// `show({out, open})`: `out` 0 to 1 how far the wax is turned up; `open` 1 the cap is away, 0 it sits on the case.
// The group's `tip` is the middle of the slanted face, in the group's own measure.
export function buildLipstick(random, paint, {hasCap = true} = {}) {
  const group = new THREE.Group();
  group.add(turned([[0, 0], [0.9, 0], [1.02, 0.1], [1.05, 0.28], [1, 0.36], [1.02, 0.42]], paint.gold),
    turned([[1, 0.42], [1, 1.85]], paint.black, {flutes: 72, deep: 0.05}),
    turned([[1.02, 1.85], [1.08, 1.93], [1.08, 2.07], [1.02, 2.15]], paint.gold),
    turned([[1, 2.15], [1, MOUTH - 0.14]], paint.gold, {flutes: 96, deep: 0.022}),
    turned([[1, MOUTH - 0.14], [1.04, MOUTH - 0.08], [1.02, MOUTH], [0.9, MOUTH + 0.02], [0.87, MOUTH - 0.3]], paint.gold));
  // the chrome sleeve that carries the wax up
  const sleeve = new THREE.Group();
  sleeve.add(turned([[0.85, -1.7], [0.85, 0.42], [0.83, 0.5], [0.77, 0.52], [0.75, 0.1]], paint.chrome));
  const slot = turned([[0.853, -0.5], [0.853, -0.46]], paint.deep);
  sleeve.add(slot);
  const wax = new THREE.Mesh(waxGeometry(1), paint.wax);
  wax.castShadow = wax.receiveShadow = true;
  sleeve.add(wax);
  group.add(sleeve);
  const cap = new THREE.Group();
  if (hasCap) {
    cap.add(turned([[1.05, 0], [1.16, 0.06], [1.16, 0.5], [1.12, 0.56]], paint.gold),
      turned([[1.12, 0.56], [1.12, 4.1], [1.05, 4.3], [0.9, 4.4], [0, 4.46]], paint.black),
      turned([[1.13, 3.6], [1.16, 3.66], [1.13, 3.72]], paint.gold));
    group.add(cap);
  }
  const tip = new THREE.Vector3();
  let shownHigh = 1;
  group.show = ({out = 1, open = 1} = {}) => {
    // the wax turns up out of the case
    const high = 0.55 + clamp(out) * (WAX_HIGH - 0.55);
    if (Math.abs(high - shownHigh) > 1e-4) {
      wax.geometry.dispose();
      wax.geometry = waxGeometry(high);
      shownHigh = high;
    }
    sleeve.position.y = MOUTH - 0.5 + clamp(out) * 0.45;
    sleeve.rotation.y = -clamp(out) * Math.PI * 4;
    wax.rotation.y = -sleeve.rotation.y;                        // the cut keeps facing the same way
    tip.set(0, sleeve.position.y + high + 0.07, 0);
    cap.visible = hasCap && open < 0.999;
    cap.position.y = MOUTH + 0.02 + open * 9;
    cap.rotation.z = open * open * 0.6;
    group.tip = tip;
  };
  group.show({});
  return group;
}
