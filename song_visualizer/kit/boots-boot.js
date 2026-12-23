// One high punk boot with nobody in it. Every part is placed on one surface, so seams, eyelets and laces sit on the leather
// and bend with it. The boot stands on y = 0, its toe toward +z, the middle of its ankle over the origin.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

const hash = (number) => { const value = Math.sin(number * 127.1 + 0.31) * 43758.5453; return value - Math.floor(value); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const HEEL_Z = -1.55, BALL_Z = 1.9, TOE_Z = 3.75;

// the side view of the upper, station by station: the front line, the back line and the half width
const STATIONS = [
  [0.95, 10.0, -1.5, 10.0, 1.3], [0.86, 8.55, -1.44, 8.6, 1.27], [0.74, 6.9, -1.14, 6.9, 1.07], [0.72, 5.4, -1.05, 5.2, 0.99],
  [0.95, 4.2, -1.3, 3.9, 1.06], [1.38, 3.45, -1.72, 2.65, 1.18], [2.0, 2.92, -1.78, 1.45, 1.25], [2.55, 2.65, -1.25, 0.72, 1.32],
  [2.98, 2.52, 0.75, 0.72, 1.4], [3.38, 2.35, 2.2, 0.72, 1.42], [3.74, 2.02, 3.0, 0.72, 1.3], [3.98, 1.52, 3.55, 0.74, 1.0], [4.0, 1.06, 3.85, 0.82, 0.3],
];
const LAST = STATIONS.length - 1;
const LIFT = 0.4;                                                            // the platform sole carries the upper this much higher

const spline = (s, column) => {
  const place = clamp(s, 0, LAST), n = Math.min(LAST - 1, Math.floor(place)), u = place - n;
  const at = (k) => STATIONS[clamp(k, 0, LAST)][column];
  const a = at(n - 1), b = at(n), c = at(n + 1), d = at(n + 2);
  return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
};
const rounded = (value, power) => Math.sign(value) * Math.abs(value) ** power;
// the folds where the leather gives: deep in front of the ankle, small over the toes, a padded collar, raised panels at toe and heel
const relief = (s, turn) => {
  const front = Math.max(0, Math.cos(turn)) ** 2;
  const ankle = Math.exp(-(((s - 4.5) / 0.85) ** 2)), toes = Math.exp(-(((s - 7.6) / 0.6) ** 2));
  let off = ankle * front * (Math.sin(s * 8.2 + Math.sin(turn * 2.3) * 1.2) * 0.12 - 0.035);
  off += toes * front * Math.sin(s * 10 + Math.sin(turn * 2.1)) * 0.022;
  off += ankle * (1 - front) * Math.abs(Math.sin(turn)) * Math.sin(s * 8 + turn * 3) * 0.022;
  off += Math.exp(-(((s - 2.2) / 0.7) ** 2)) * front * Math.sin(s * 9 + turn * 4) * 0.018;
  off += smooth(0.42, 0.3, s) * 0.09;
  off += smooth(9.05, 9.12, s) * 0.045;
  off += smooth(1.95, 2.15, Math.abs(turn)) * smooth(3.6, 3.75, s) * smooth(7.9, 7.6, s) * 0.05;
  return off;
};
const base = (s, turn, out) => {
  const fz = spline(s, 0), fy = spline(s, 1), bz = spline(s, 2), by = spline(s, 3), wide = spline(s, 4);
  const square = s > 6 ? 0.82 : 0.95;
  const along = rounded(Math.cos(turn), square);
  return out.set(wide * rounded(Math.sin(turn), square), LIFT + (fy + by) / 2 + (fy - by) / 2 * along, (fz + bz) / 2 + (fz - bz) / 2 * along);
};
const one = V(), two = V(), three = V(), four = V();
const normalAt = (s, turn, out) => {
  base(Math.min(LAST, s + 0.02), turn, one).sub(base(Math.max(0, s - 0.02), turn, two));
  base(s, turn + 0.02, three).sub(base(s, turn - 0.02, four));
  return out.crossVectors(one, three).normalize();                           // down the boot, then round it: points outward
};
// a point on the leather, `off` above it
export const skin = (s, turn, off = 0) => {
  const out = base(s, turn, V());
  return out.addScaledVector(normalAt(s, turn, V()), relief(s, turn) + off);
};

// a strip of the surface between two turns and two stations; `shade` gives the colour of a point
const sheet = (from, to, turnFrom, turnTo, rows, cols, off, shade, closed = false) => {
  const spot = [], tone = [], index = [];
  const colour = new THREE.Color();
  const columns = closed ? cols : cols + 1;
  for (let row = 0; row <= rows; row += 1) {
    const s = mix(from, to, row / rows);
    for (let col = 0; col < columns; col += 1) {
      const turn = mix(turnFrom, turnTo, col / cols);
      const p = skin(s, turn, typeof off === "function" ? off(row / rows, col / cols) : off);
      spot.push(p.x, p.y, p.z);
      shade(colour, s, turn, p, row * 977 + col);
      tone.push(colour.r, colour.g, colour.b);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const a = row * columns + col, b = row * columns + (col + 1) % columns, c = a + columns, d = b + columns;
      index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(tone, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};
const plain = (geometry, hex) => {
  const colour = new THREE.Color(hex), count = geometry.attributes.position.count;
  const list = new Float32Array(count * 3);
  for (let n = 0; n < count; n += 1) list.set([colour.r, colour.g, colour.b], n * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(list, 3));
  geometry.deleteAttribute("uv");
  if (!geometry.index) geometry.setIndex([...Array(count).keys()]);
  return geometry;
};
// a small part laid on the leather: its z along the normal, its y down the boot
const lay = (geometry, s, turn, off, hex, spin = 0) => {
  const out = normalAt(s, turn, V());
  const down = base(Math.min(LAST, s + 0.05), turn, V()).sub(base(Math.max(0, s - 0.05), turn, V())).normalize();
  const side = down.clone().cross(out).normalize();
  const place = new THREE.Matrix4().makeBasis(side, out.clone().cross(side), out).setPosition(skin(s, turn, off));
  return plain(geometry.rotateZ(spin), hex).applyMatrix4(place);
};
const tube = (points, radius, hex, sides = 6) => plain(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.max(6, points.length * 5), radius, sides, false), hex);

// the sole's outline: how far to each side, along its length
const EDGE = [[-1.95, 0.05], [-1.82, 0.85], [-1.5, 1.3], [-0.9, 1.45], [0, 1.28], [0.6, 1.2], [1.3, 1.48], [2.2, 1.66], [3.0, 1.62], [3.6, 1.34], [3.98, 0.92], [4.18, 0.05]];
const edgeAt = (z) => {
  let n = 0;
  while (n < EDGE.length - 2 && EDGE[n + 1][0] < z) n += 1;
  const [a, b] = [EDGE[n], EDGE[n + 1]];
  return mix(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0])));
};
const lowAt = (z) => smooth(2.7, 4.3, z) ** 1.6 * 0.42 + smooth(-0.15, 0.15, z) * smooth(1.05, 0.75, z) * 0.24;
const soleSide = (rows) => {
  const spot = [], tone = [], index = [];
  const colour = new THREE.Color();
  // round the section: under the foot, up the right side with its two ribs, over the welt, and back down the left
  const rise = [[0.86, 0], [1.0, 0.07], [1.02, 0.2], [0.93, 0.26], [0.93, 0.33], [1.03, 0.39], [1.02, 0.54], [0.95, 0.6], [1.07, 0.65], [1.07, 0.75], [0.9, 0.79]];
  const section = [...rise.map(([share, high]) => [share, high]), ...rise.slice().reverse().map(([share, high]) => [-share, high])];
  for (let row = 0; row <= rows; row += 1) {
    const z = mix(-1.95, 4.18, row / rows);
    const teeth = smooth(-0.35, 0.35, Math.sin(z * 11.5));
    section.forEach(([share, high], n) => {
      const low = lowAt(z), y = low + high * (0.76 + LIFT - low * 0.55) / 0.76;
      const cleat = high > 0.02 && high < 0.22 ? (teeth - 0.5) * 0.18 : 0;
      spot.push(edgeAt(z) * share + Math.sign(share) * cleat, y, z);
      colour.set(high > 0.63 ? 0x2a2624 : 0x141213).multiplyScalar(0.8 + hash(row * 31 + n) * 0.4 + (high < 0.1 ? 0.35 : 0));
      tone.push(colour.r, colour.g, colour.b);
    });
  }
  const around = section.length;
  for (let row = 0; row < rows; row += 1) {
    for (let n = 0; n < around; n += 1) {
      const a = row * around + n, b = row * around + (n + 1) % around, c = a + around, d = b + around;
      if (n === around - 1) continue;                                        // under the foot is the tread
      index.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(tone, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};

// the underside: rows of lugs round a plate that carries the name, pressed into the rubber
const treadPicture = () => {
  const picture = Object.assign(document.createElement("canvas"), {width: 512, height: 1024});
  const pen = picture.getContext("2d");
  pen.fillStyle = "#6c6866";
  pen.fillRect(0, 0, 512, 1024);
  const lug = (x, y, wide, high, lean) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(lean);
    pen.fillStyle = "#1b191a";
    pen.fillRect(-wide / 2 - 6, -high / 2 - 6, wide + 12, high + 12);
    pen.fillStyle = "#b9b3ae";
    pen.fillRect(-wide / 2, -high / 2, wide, high);
    pen.restore();
  };
  for (let row = 0; row < 17; row += 1) {
    const y = 36 + row * 60;
    if (row > 4 && row < 9) continue;                                        // the plate with the name
    lug(92, y, 110, 34, 0.45);
    lug(420, y, 110, 34, -0.45);
    lug(256, y + 14, 130, 30, 0);
  }
  pen.fillStyle = "#1b191a";
  pen.fillRect(36, 310, 440, 236);
  pen.fillStyle = "#8d8884";
  pen.fillRect(52, 326, 408, 204);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "900 92px Arial Black, Arial";
  pen.fillStyle = "#151314";
  pen.fillText("PJ ABSI", 260, 432, 380);
  pen.fillStyle = "#efe9e2";
  pen.fillText("PJ ABSI", 256, 428, 380);
  // wear: paint caught in the grooves, the rubber scratched and pitted, its edges rubbed paler
  const groove = (x, y) => !(y > 310 && y < 546) && (Math.abs(x - 92) > 70 && Math.abs(x - 420) > 70 && Math.abs(x - 256) > 76 || (y - 36 + 600) % 60 > 34);
  for (let n = 0; n < 900; n += 1) {
    const x = hash(n + 11) * 512, y = hash(n + 12) * 1024;
    if (!groove(x, y)) continue;
    pen.fillStyle = ["#ff2a86", "#ff8416", "#22d67a", "#2a8cff"][Math.floor(hash(Math.floor(y / 170) + Math.floor(x / 190) * 7) * 4)];
    pen.globalAlpha = 0.45 + hash(n + 13) * 0.4;
    pen.beginPath(); pen.ellipse(x, y, 3 + hash(n + 14) * 11, 2 + hash(n + 15) * 6, hash(n + 16) * 3, 0, Math.PI * 2); pen.fill();
  }
  for (let n = 0; n < 2600; n += 1) {
    const x = hash(n + 41) * 512, y = hash(n + 42) * 1024;
    pen.globalAlpha = 0.18 + hash(n + 43) * 0.35;
    pen.fillStyle = pen.strokeStyle = hash(n + 44) > 0.62 ? "#d8d2cc" : "#0e0c0d";
    if (n % 9) pen.fillRect(x, y, 1 + hash(n + 45) * 3, 1 + hash(n + 46) * 3);
    else { pen.lineWidth = 1 + hash(n + 47); pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + (hash(n + 48) - 0.5) * 46, y + (hash(n + 49) - 0.5) * 20); pen.stroke(); }
  }
  pen.globalAlpha = 1;
  const map = new THREE.CanvasTexture(picture);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};
// the same tread as a print: white where the rubber touches, with the name, for the last two marks on the floor
export const buildPrintMap = () => {
  const picture = Object.assign(document.createElement("canvas"), {width: 512, height: 1024});
  const pen = picture.getContext("2d");
  const toRow = (z) => (z + 1.95) / 6.13 * 1024, toColumn = (x) => (x + 1.6) / 3.2 * 512;
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 512, 1024);
  pen.save();
  pen.beginPath();
  for (let row = 0; row <= 60; row += 1) { const z = mix(-1.95, 4.18, row / 60); pen.lineTo(toColumn(edgeAt(z) * 0.86), toRow(z)); }
  for (let row = 60; row >= 0; row -= 1) { const z = mix(-1.95, 4.18, row / 60); pen.lineTo(toColumn(-edgeAt(z) * 0.86), toRow(z)); }
  pen.closePath();
  pen.lineWidth = 14;
  pen.strokeStyle = "#aaa";
  pen.stroke();
  pen.clip();
  pen.fillStyle = "#e8e8e8";
  for (let row = 0; row < 17; row += 1) {
    const y = 36 + row * 60;
    if (row > 4 && row < 9) continue;
    for (const [x, dy, wide, lean] of [[92, 0, 110, 0.45], [420, 0, 110, -0.45], [256, 14, 130, 0]]) {
      pen.save(); pen.translate(x, y + dy); pen.rotate(lean); pen.fillRect(-wide / 2, -16, wide, 32); pen.restore();
    }
  }
  pen.fillRect(44, 318, 424, 220);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "900 92px Arial Black, Arial";
  pen.fillStyle = "#000";
  pen.fillText("PJ ABSI", 256, 428, 384);
  // the print breaks up in small places, as paint does
  for (let n = 0; n < 1500; n += 1) pen.fillRect(hash(n + 71) * 512, hash(n + 72) * 1024, 1 + hash(n + 73) * 5, 1 + hash(n + 74) * 5);
  pen.restore();
  const map = new THREE.CanvasTexture(picture);
  map.flipY = false;
  map.anisotropy = 8;
  return map;
};
const tread = () => {
  const rows = 70, spot = [], uv = [], index = [];
  for (let row = 0; row <= rows; row += 1) {
    const z = mix(-1.95, 4.18, row / rows);
    for (let col = 0; col <= 8; col += 1) {
      const x = mix(-1, 1, col / 8) * edgeAt(z) * 0.86;
      spot.push(x, lowAt(z), z);
      uv.push((x + 1.6) / 3.2, (z + 1.95) / 6.13);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const a = row * 9 + col, b = a + 1, c = a + 9, d = c + 1;
      index.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};

// bends a rest point the way the boot is bent: the shaft leans at the ankle, the toes turn up at the ball
export const bend = (p, flex, lean) => {
  if (lean && p.y > 3.0) {
    const a = lean * smooth(3.0, 5.6, p.y), y = p.y - 3.4, z = p.z + 0.2;
    p.y = 3.4 + y * Math.cos(a) - z * Math.sin(a);
    p.z = -0.2 + y * Math.sin(a) + z * Math.cos(a);
  }
  if (flex && p.z > 1.0) {
    const a = -flex * smooth(1.0, 2.8, p.z), y = p.y - 0.5, z = p.z - BALL_Z;
    p.y = 0.5 + y * Math.cos(a) - z * Math.sin(a);
    p.z = BALL_Z + y * Math.sin(a) + z * Math.cos(a);
  }
  return p;
};

let shared = null;
const materials = () => shared ??= {
  patent: new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.34, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.25, specularIntensity: 0.6, side: THREE.DoubleSide}),
  matte: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.62, side: THREE.DoubleSide}),
  rubber: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.66, side: THREE.DoubleSide}),
  steel: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.24, metalness: 1, envMapIntensity: 1.3}),
  lining: new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide}),
  tread: (() => { const map = treadPicture(); return new THREE.MeshStandardMaterial({map, bumpMap: map, bumpScale: 3, emissiveMap: map, emissive: 0x555050, roughness: 0.6, side: THREE.DoubleSide}); })(),
};

// `detail`: 1 for the two red boots, less for a boot seen among many; `top`: the station the shaft starts at, 0 for the high
// boot, more for a lower shoe
export function buildBoot(hand, red = 0x9a0610, {detail = 1, top = 0} = {}) {
  const inner = -hand;                                                       // the side that faces the other boot
  const listDict = {patent: [], matte: [], rubber: [], steel: [], lining: []};
  const fine = (count) => Math.max(3, Math.round(count * detail));
  const piece = (from, to, turnFrom, turnTo, rows, cols, off, shade, closed) => sheet(from, to, turnFrom, turnTo, fine(rows), fine(cols), off, shade, closed);
  const sides = detail < 0.5 ? 3 : 6, parts = detail < 0.5 ? 0.4 : 1;
  const cord = (points, radius, hex) => plain(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.max(4, Math.round(points.length * 5 * parts)), radius, sides, false), hex);
  const leather = (colour, s, turn, p, seed) => {
    colour.set(red);
    // scuffed through to a paler, greyer red at the toe tip and the heel, and darker in the folds
    const scuff = smooth(9.6, 11.4, s) * smooth(1.9, 0.9, p.y) + smooth(1.7, 0.8, p.y) * smooth(-0.9, -1.6, p.z);
    if (scuff * (0.35 + hash(seed)) > 0.62) colour.lerp(new THREE.Color(0x8a5a52), 0.45);
    colour.multiplyScalar(1 - Math.exp(-(((s - 4.5) / 0.9) ** 2)) * Math.max(0, Math.cos(turn)) * 0.22);
  };
  listDict.patent.push(piece(top, LAST, 0, Math.PI * 2, 210 * (LAST - top) / LAST, 110, 0, leather, true));
  // the tongue between the two lace facings
  const flat = (hex) => (colour) => colour.set(hex);
  listDict.matte.push(piece(top, 6.6, -0.34, 0.34, 70 * (6.6 - top) / 6.6, 12, 0.02, flat(0x2a0508)));
  for (const side of [-1, 1]) listDict.patent.push(piece(top + 0.05, 6.7, side * 0.3, side * 0.62, 90 * (6.65 - top) / 6.65, 6, (u, w) => 0.035 + Math.sin(w * Math.PI) * 0.055, leather));
  // eyelets, eight pairs, and the laces crossing between them
  const holes = Array.from({length: 8}, (_, n) => 0.75 + n * 0.78).filter((s) => s > top + 0.3);
  const round = detail < 0.5 ? [4, 8] : [8, 18];
  for (const s of holes) for (const side of [-1, 1]) listDict.steel.push(lay(new THREE.TorusGeometry(0.13, 0.05, ...round), s, side * 0.45, 0.12, 0xc9c4bc));
  const LACE = 0x17141a;
  for (let n = 0; n < holes.length - 1; n += 1) {
    for (const side of [-1, 1]) {
      const rise = side > 0 ? 0.3 : 0.22;
      const points = [0, 0.25, 0.5, 0.75, 1].map((u) => skin(mix(holes[n], holes[n + 1], u), mix(side * 0.45, -side * 0.45, u), 0.13 + Math.sin(u * Math.PI) * (rise - 0.13)));
      listDict.matte.push(cord(points, 0.075, LACE));
    }
  }
  listDict.matte.push(cord([skin(holes.at(-1), -0.45, 0.13), skin(holes.at(-1), 0, 0.22), skin(holes.at(-1), 0.45, 0.13)], 0.075, LACE));
  // the knot and its two loops at the top
  listDict.matte.push(lay(new THREE.SphereGeometry(0.17, fine(12), fine(10)).scale(1.3, 1, 0.8), holes[0], 0, 0.3, LACE));
  for (const side of [-1, 1]) {
    listDict.matte.push(cord([skin(holes[0], 0, 0.3), skin(Math.max(top, holes[0] - 0.4), side * 0.35, 0.55), skin(Math.max(top, holes[0] - 0.2), side * 0.75, 0.42), skin(holes[0] + 0.4, side * 0.6, 0.3), skin(holes[0] + 0.05, side * 0.08, 0.32)], 0.07, LACE));
  }
  // stitching: round the toe cap, down the facings, round the collar, round the heel counter
  const stitch = (s, turn, spin) => { if (detail > 0.5 && s > top) listDict.matte.push(lay(new THREE.CapsuleGeometry(0.016, 0.085, 2, 5), s, turn, 0.014, 0xe7b9a0, spin)); };
  for (let n = 0; n < 70; n += 1) {
    const turn = -2.6 + n * 0.0754;
    stitch(8.95, turn, Math.PI / 2);
    if (n % 2 === 0) stitch(9.22, turn, Math.PI / 2);
  }
  for (const side of [-1, 1]) for (let s = 0.2; s < 6.6; s += 0.13) stitch(s, side * 0.69, 0);
  for (let turn = 0.8; turn < Math.PI * 2 - 0.8; turn += 0.085) stitch(0.55, turn, Math.PI / 2);
  for (const side of [-1, 1]) for (let s = 3.7; s < 7.6; s += 0.14) stitch(s, side * 1.92, 0);
  for (let turn = 1.92; turn < Math.PI * 2 - 1.92; turn += 0.09) stitch(3.55, turn, Math.PI / 2);
  // the zip on the inner side: two rows of teeth, its tape and the pull
  if (detail > 0.5) {
    for (let n = 0; n < 62; n += 1) {
      const s = 0.55 + n * 0.072;
      if (s > top) listDict.steel.push(lay(new THREE.BoxGeometry(0.11, 0.045, 0.06), s, inner * (1.75 + (n % 2) * 0.035), 0.035, 0xa9a49c));
    }
  }
  if (top < 3) {
    listDict.matte.push(piece(Math.max(0.45, top), 5.1, inner * 1.68, inner * 1.86, 60, 3, 0.016, flat(0x0c0a0c)));
    listDict.steel.push(lay(new THREE.BoxGeometry(0.14, 0.42, 0.06), top + 1.0, inner * 1.77, 0.13, 0xd8d2c8), lay(new THREE.TorusGeometry(0.1, 0.03, 6, 14), top + 0.62, inner * 1.77, 0.12, 0xd8d2c8));
    // the ankle strap with its studs and buckle
    listDict.matte.push(piece(3.78, 4.3, 0.55, Math.PI * 2 - 0.55, 5, 70, (u) => 0.15 + Math.sin(u * Math.PI) * 0.03, flat(0x121013)));
    for (let turn = 1.1; turn < Math.PI * 2 - 0.7; turn += 0.34) listDict.steel.push(lay(new THREE.ConeGeometry(0.12, 0.2, fine(8)).rotateX(Math.PI / 2), 4.04, turn, 0.27, 0xd4cec4));
    const buckle = hand * 0.72;
    listDict.steel.push(lay(new THREE.TorusGeometry(0.36, 0.065, fine(8), 4).rotateZ(Math.PI / 4).scale(1.15, 1, 1), 4.04, buckle, 0.26, 0xc8b070),
                        lay(new THREE.CapsuleGeometry(0.035, 0.5, 3, fine(8)).rotateZ(Math.PI / 2), 4.04, buckle + 0.06, 0.29, 0xc8b070));
  }
  // studs round the collar
  if (detail > 0.5) for (let turn = 0.9; turn < Math.PI * 2 - 0.85; turn += 0.3) listDict.steel.push(lay(new THREE.SphereGeometry(0.085, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), top + 0.25, turn, 0.02, 0xd4cec4));
  // the open shaft: the rolled rim, and inside it the dark lining with a warm glow from deep down
  const rim = Array.from({length: 40}, (_, n) => skin(top + 0.02, n / 40 * Math.PI * 2, 0.02));
  listDict.patent.push(plain(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), fine(90), 0.12, fine(10), true), red));
  if (top < 3) listDict.lining.push(piece(top + 0.02, 3.4, 0, Math.PI * 2, 24, 56, -0.13, (colour, s) => colour.setRGB(1.5, 0.42, 0.1).multiplyScalar(smooth(0.1, 3.3, s) ** 1.8 * 1.3 + 0.012), true));
  listDict.lining.push(piece(Math.max(3.4, top + 0.02), Math.max(4.6, top + 1), 0, Math.PI * 2, 6, 56, (u) => -0.13 - u * 0.85, (colour) => colour.setRGB(2.4, 0.9, 0.28), true));
  listDict.rubber.push(soleSide(fine(190)));
  // small stones stuck between the lugs of the two red boots
  if (detail === 1) {
    for (let n = 0; n < 26; n += 1) {
      const z = mix(-1.6, 3.7, hash(n + 5)), x = (hash(n + 6) - 0.5) * 1.6 * edgeAt(z);
      const stone = new THREE.DodecahedronGeometry(0.05 + hash(n + 7) * 0.09).scale(1, 0.6, 1).rotateY(hash(n + 8) * 6).translate(x, lowAt(z) - 0.02, z);
      listDict.rubber.push(plain(stone, [0x8c8780, 0x5f5a55, 0xb0a89c][n % 3]));
    }
  }

  const group = new THREE.Group();
  const meshDict = Object.fromEntries(Object.entries(listDict).filter(([, list]) => list.length).map(([name, list]) => {
    const geometry = mergeGeometries(list.map((part) => { part.deleteAttribute("uv"); return part; }), false);
    return [name, new THREE.Mesh(geometry, materials()[name])];
  }));
  meshDict.tread = new THREE.Mesh(tread(), materials().tread);
  const meshList = Object.values(meshDict);
  const rest = meshList.map((mesh) => mesh.geometry.attributes.position.array.slice());
  for (const mesh of meshList) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  // the two loose ends of the lace, each swinging from the knot; a boot seen among many has none
  const knot = skin(holes[0], 0, 0.3);
  const ends = (detail < 1 ? [] : [-1, 1]).map((side) => {
    const points = [V(0, 0, 0), V(side * 0.35, -0.35, 0.4), V(side * 0.62, -1.3, 0.5), V(side * 0.55, -2.3, 0.45), V(side * 0.78, -3.0, 0.55)];
    const end = new THREE.Group();
    end.add(new THREE.Mesh(tube(points, 0.07, LACE), materials().matte));
    const tip = new THREE.Mesh(tube([points[4], V(side * 0.85, -3.36, 0.58)], 0.09, 0xc9c4bc), materials().steel);
    end.add(tip);
    for (const part of end.children) part.castShadow = true;
    group.add(end);
    return end;
  });

  const spot = V();
  let bent = "";
  // `whip`: how far the lace ends fly, to the side and to the front
  const pose = (flex, lean, whip = [0, 0]) => {
    ends.forEach((end, n) => {
      end.position.copy(bend(spot.copy(knot), flex, lean));
      end.rotation.set(-whip[1] - lean * 0.6, 0, whip[0] * (n ? 1 : 0.7) + (n ? 0.04 : -0.04));
    });
    const key = `${flex.toFixed(4)} ${lean.toFixed(4)}`;
    if (key === bent) return;
    bent = key;
    meshList.forEach((mesh, n) => {
      const list = mesh.geometry.attributes.position.array, from = rest[n];
      for (let index = 0; index < from.length; index += 3) {
        bend(spot.set(from[index], from[index + 1], from[index + 2]), flex, lean);
        list[index] = spot.x;
        list[index + 1] = spot.y;
        list[index + 2] = spot.z;
      }
      mesh.geometry.attributes.position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    });
  };

  return {group, pose, meshDict};
}
