// The star of `campervan`: an old van of no known make, its nose to +x, its wheels on y = 0. A short round bonnet, one raked
// pane for a windscreen, two sun bleached colours, dents and stickers, a roof rack with a band's things, a back that opens
// into a small stage, a dog at the cab window.
import * as THREE from "three";
import {V, lump, mottle, paint, surface, tube} from "./campervan-stuff.js";
import {clamp, mix, smooth} from "./song.js";

const WHEEL = 0.44;
export const AXLES = [-1.62, 2.02];
const lerpList = (list, x, column) => {
  if (x <= list[0][0]) return list[0][column];
  for (let n = 1; n < list.length; n += 1) if (x <= list[n][0]) return mix(list[n - 1][column], list[n][column], (x - list[n - 1][0]) / (list[n][0] - list[n - 1][0]));
  return list.at(-1)[column];
};
// stations along the van: x, top, bottom, half width, how square the section is
const STATIONS = [[-2.62, 2.3, 0.7, 0.88, 4.5], [-2.45, 2.46, 0.6, 0.94, 5], [-2.0, 2.51, 0.57, 0.96, 6], [1.2, 2.5, 0.57, 0.96, 6], [1.48, 2.4, 0.57, 0.96, 5.5],
  [1.66, 2.16, 0.57, 0.96, 5], [1.98, 1.69, 0.57, 0.95, 4], [2.16, 1.59, 0.58, 0.92, 3.4], [2.5, 1.51, 0.6, 0.87, 3], [2.76, 1.37, 0.63, 0.79, 2.7],
  [2.91, 1.17, 0.69, 0.66, 2.5], [2.98, 0.99, 0.77, 0.46, 2.3], [3.0, 0.9, 0.86, 0.14, 2]];
function section(x) {
  const soft = (column) => (lerpList(STATIONS, x - 0.06, column) + 2 * lerpList(STATIONS, x, column) + lerpList(STATIONS, x + 0.06, column)) / 4;
  let bottom = soft(2);
  for (const axle of AXLES) if (Math.abs(x - axle) < 0.55) bottom = Math.max(bottom, WHEEL + Math.sqrt(0.55 ** 2 - (x - axle) ** 2));
  const top = soft(1);
  return {cy: (top + bottom) / 2, hy: Math.max(0.01, (top - bottom) / 2), hz: soft(3), n: soft(4)};
}
// dents: where, how wide, how deep
const DENTS = [[V(-1.0, 1.05, 0.96), 0.22, 0.055], [V(0.6, 1.3, 0.96), 0.13, 0.03], [V(2.5, 1.3, 0.8), 0.16, 0.04], [V(-2.1, 1.35, -0.96), 0.25, 0.05]];
function bodyPoint(x, angle) {
  const {cy, hy, hz, n} = section(x), c = Math.cos(angle), s = Math.sin(angle);
  const point = V(x, cy + hy * Math.sign(s) * Math.abs(s) ** (2 / n), hz * Math.sign(c) * Math.abs(c) ** (2 / n));
  for (const [at, wide, deep] of DENTS) {
    const push = deep * Math.exp(-point.distanceToSquared(at) / (wide * wide));
    point.z -= Math.sign(point.z) * push;
  }
  return point;
}
// a point on a side wall at height `y`, `lift` out of the paint
export function sidePoint(x, y, side, lift = 0) {
  const {cy, hy, hz, n} = section(x);
  const s = Math.min(0.999, Math.abs(y - cy) / hy);
  let z = hz * (1 - s ** n) ** (1 / n);
  for (const [at, wide, deep] of DENTS) if (Math.sign(at.z) === side) z -= deep * Math.exp(-((x - at.x) ** 2 + (y - at.y) ** 2) / (wide * wide));
  return V(x, y, side * (z + lift));
}
// a point on the slope in front, at `z` across
function topPoint(x, z, lift = 0) {
  const {cy, hy, hz, n} = section(x);
  const c = Math.min(0.999, Math.abs(z) / hz) ** (n / 2);
  return V(x + lift * 0.82, cy + hy * Math.sqrt(1 - c * c) ** (2 / n) + lift * 0.57, z);
}

function paintWear() {
  return paint((pen, random, w, h) => {
    mottle(pen, random, w, h, "#f4f2ee", ["#d8d0c4", "#ffffff", "#c8c0b0"], 900, 40, 0.3);
    // rust low on the sides, streaks of old rain, scratches
    for (let n = 0; n < 130; n += 1) {
      const x = random() * w, y = h * (random() < 0.5 ? 0.0 + random() * 0.1 : 0.4 + random() * 0.14);
      pen.globalAlpha = 0.25 + random() * 0.45;
      pen.fillStyle = random() < 0.5 ? "#8a4a22" : "#b06a30";
      pen.beginPath();
      pen.ellipse(x, y, 1 + random() ** 3 * 14, 1 + random() * 5, 0, 0, Math.PI * 2);
      pen.fill();
      pen.globalAlpha *= 0.35;
      pen.fillRect(x, y, 1.5, 8 + random() * 30);
    }
    pen.strokeStyle = "#8a847a";
    for (let n = 0; n < 160; n += 1) {
      pen.globalAlpha = 0.2 + random() * 0.3;
      pen.lineWidth = 0.6 + random();
      pen.beginPath();
      const x = random() * w, y = random() * h;
      pen.moveTo(x, y);
      pen.lineTo(x + (random() - 0.5) * 30, y + (random() - 0.5) * 8);
      pen.stroke();
    }
    pen.globalAlpha = 1;
  }, {width: 1024, height: 1024});
}

function paintPlate() {
  return paint((pen, random, w, h) => {
    mottle(pen, random, w, h, "#e8d890", ["#b09850", "#fff4c0"], 80, 16, 0.3);
    pen.strokeStyle = "#20242c";
    pen.lineWidth = 8;
    pen.strokeRect(8, 8, w - 16, h - 16);
    pen.fillStyle = "#181c24";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = "bold 96px 'Arial Narrow', 'Trebuchet MS', sans-serif";
    pen.fillText("PJ ABSI", w / 2, h / 2 + 6);
  }, {width: 448, height: 136});
}

// stickers with pictures and no words
function paintSticker(kind) {
  return paint((pen, random, w, h) => {
    pen.clearRect(0, 0, w, h);
    const round = (x, y, r, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.arc(x, y, r, 0, Math.PI * 2); pen.fill(); };
    const shape = (list, colour) => { pen.fillStyle = colour; pen.beginPath(); list.forEach(([x, y], n) => (n ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.closePath(); pen.fill(); };
    const star = (r, small) => Array.from({length: 10}, (_, n) => [64 + Math.sin((n * Math.PI) / 5) * (n % 2 ? small : r), 64 - Math.cos((n * Math.PI) / 5) * (n % 2 ? small : r)]);
    if (kind === 0) { shape(star(60, 27), "#f4ead0"); shape(star(48, 21), "#e8622c"); }
    if (kind === 1) { pen.strokeStyle = "#3a7a3a"; pen.lineWidth = 8; pen.beginPath(); pen.moveTo(40, 84); pen.quadraticCurveTo(52, 30, 92, 20); pen.quadraticCurveTo(84, 60, 88, 82); pen.stroke(); round(40, 92, 26, "#c8243c"); round(90, 92, 26, "#a81c34"); round(32, 84, 6, "#ffd0d0"); }
    if (kind === 2) { shape([[14, 64], [50, 34], [94, 58], [118, 38], [112, 64], [118, 92], [94, 72], [50, 96]], "#f0c030"); round(40, 58, 7, "#20242c"); }
    if (kind === 3) { pen.save(); pen.beginPath(); pen.rect(0, 0, 128, 80); pen.clip(); round(64, 80, 52, "#f4ead0"); round(64, 80, 42, "#f08a28"); pen.restore(); for (let n = 0; n < 3; n += 1) { pen.fillStyle = ["#e0442c", "#2f8a9a", "#20586a"][n]; pen.fillRect(8, 82 + n * 13, 112, 9); } }
    if (kind === 4) { round(64, 64, 60, "#2f8a9a"); pen.fillStyle = "#e8d890"; pen.fillRect(24, 88, 80, 12); shape([[60, 92], [70, 40], [76, 42], [68, 92]], "#8a5a30"); for (const [x, y] of [[30, 40], [46, 14], [100, 22], [112, 52], [94, 66]]) shape([[72, 42], [(72 + x) / 2, (42 + y) / 2 - 16], [x, y], [(72 + x) / 2, (42 + y) / 2 + 2]], "#3a9a4a"); }
    if (kind === 5) { pen.fillStyle = "#f4ead0"; pen.beginPath(); pen.moveTo(64, 112); pen.bezierCurveTo(-20, 56, 20, -4, 64, 40); pen.bezierCurveTo(108, -4, 148, 56, 64, 112); pen.fill(); pen.fillStyle = "#d8386a"; pen.beginPath(); pen.moveTo(64, 100); pen.bezierCurveTo(0, 56, 30, 14, 64, 52); pen.bezierCurveTo(98, 14, 128, 56, 64, 100); pen.fill(); }
    pen.globalCompositeOperation = "destination-out";
    for (let n = 0; n < 130; n += 1) { pen.globalAlpha = random() * 0.6; round(random() * w, random() * h, random() * 3, "#000"); }
    pen.globalCompositeOperation = "source-over";
    pen.globalAlpha = 1;
  }, {width: 128, height: 128});
}

export function buildVan(stuff, {random}) {
  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  const add = (geometry, kind, tint, at, turn, size, parent = body) => stuff.part(parent, geometry, kind, tint, at, turn, size);

  // ---------- the paint ----------
  const coat = new THREE.MeshPhysicalMaterial({map: paintWear(), roughness: 0.58, clearcoat: 0.28, clearcoatRoughness: 0.34, envMapIntensity: 0.85});
  coat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vanAt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvanAt = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vanAt;
      float vanHash(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5453); }
      float vanNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(vanHash(i), vanHash(i + vec3(1, 0, 0)), f.x), mix(vanHash(i + vec3(0, 1, 0)), vanHash(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(vanHash(i + vec3(0, 0, 1)), vanHash(i + vec3(1, 0, 1)), f.x), mix(vanHash(i + vec3(0, 1, 1)), vanHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        float line = 1.53 + 0.05 * smoothstep(1.4, 2.9, vanAt.x) * -2.0;
        vec3 low = vec3(0.035, 0.29, 0.29), high = vec3(0.83, 0.74, 0.52);
        low = mix(low, vec3(0.2, 0.44, 0.42), smoothstep(1.0, 1.5, vanAt.y));
        high = mix(high, vec3(0.9, 0.86, 0.72), smoothstep(2.0, 2.5, vanAt.y));
        vec3 coat = mix(low, high, step(line, vanAt.y));
        coat = mix(coat, vec3(0.72, 0.2, 0.05), step(line - 0.085, vanAt.y) * step(vanAt.y, line - 0.035));
        float worn = vanNoise(vanAt * 2.3) * 0.65 + vanNoise(vanAt * 7.0) * 0.35;
        coat = mix(coat, coat * 0.55 + vec3(0.32, 0.3, 0.24), smoothstep(0.5, 0.72, worn) * smoothstep(1.2, 2.3, vanAt.y));
        float rust = vanNoise(vanAt * 5.2 + 7.0) * 0.6 + vanNoise(vanAt * 17.0) * 0.4;
        coat = mix(coat, vec3(0.3, 0.11, 0.035), 0.85 * smoothstep(0.74, 0.86, rust + 0.2 * smoothstep(1.2, 0.65, vanAt.y)));
        coat = mix(coat, vec3(0.36, 0.25, 0.14), smoothstep(1.25, 0.55, vanAt.y) * (0.35 + 0.45 * vanNoise(vanAt * 9.0)));
        diffuseColor.rgb *= coat;`);
  };
  const shell = (from, to, cols) => {
    const geometry = surface(cols, 96, (u, v) => bodyPoint(mix(from, to, u), v * Math.PI * 2));
    geometry.index.array.reverse();
    geometry.computeVertexNormals();
    return geometry;
  };
  const uvTo = (geometry) => { geometry.attributes.uv.array.forEach((value, n, list) => { if (n % 2) list[n] = 1 - value; }); return geometry; };
  const hull = add(uvTo(shell(-2.62, 3.0, 150)), coat);
  coat.side = THREE.DoubleSide;
  // the flat back
  const back = new THREE.Shape(Array.from({length: 64}, (_, n) => { const p = bodyPoint(-2.62, (n / 64) * Math.PI * 2); return new THREE.Vector2(p.z, p.y); }));
  const backPlate = add(new THREE.ShapeGeometry(back), coat, 0, [-2.62, 0, 0], [0, -Math.PI / 2, 0]);
  // ShapeGeometry has its x and y as uv; the paint shader reads position, which lies flat here, so the plate gets its own
  backPlate.geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(-2.62, 0, 0));
  backPlate.geometry.attributes.uv.array.forEach((value, n, list) => { list[n] = value * 0.3 + 0.3; });
  backPlate.position.set(0, 0, 0);
  backPlate.rotation.set(0, 0, 0);
  // the chassis, so that nothing is seen through under the arches
  add(new THREE.BoxGeometry(4.9, 0.3, 1.34), "matte", 0x2a2522, [0.1, 0.62, 0]);
  // the bright strip between the colours, the seams of the cab, the rims of the arches
  for (const side of [-1, 1]) {
    add(tube(Array.from({length: 40}, (_, n) => { const x = mix(-2.6, 2.6, n / 39); return sidePoint(x, 1.53 - 0.1 * smooth(1.4, 2.9, x), side, 0.008); }), 0.018, 6, 100), "chrome", 0xe8e4dc);
    const seam = [[0.62, 0.66], [0.62, 2.28], [1.3, 2.3], [1.55, 2.1], [1.62, 1.5], [1.42, 0.9], [1.3, 0.66], [0.62, 0.66]];
    const fine = seam.flatMap(([x, y], n) => (n ? [0.25, 0.5, 0.75, 1].map((s) => sidePoint(mix(seam[n - 1][0], x, s), mix(seam[n - 1][1], y, s), side, 0.004)) : [sidePoint(x, y, side, 0.004)]));
    add(tube(fine, 0.008, 4, 120), "matte", 0x3a3a34);
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), "chrome", 0xe8e4dc, sidePoint(0.78, 1.38, side, 0.03).toArray(), [0, 0, Math.PI / 2]);
    for (const axle of AXLES) {
      add(tube(Array.from({length: 25}, (_, n) => { const a = mix(0.04, Math.PI - 0.04, n / 24); const x = axle - Math.cos(a) * 0.55; return sidePoint(x, WHEEL + Math.sin(a) * 0.55 + 0.02, side, 0.015); }), 0.035, 8, 48), "plastic", 0x5a5a54);
    }
  }

  // ---------- the glass ----------
  const glass = new THREE.MeshStandardMaterial({color: 0x8fb4c8, metalness: 0.92, roughness: 0.06, envMapIntensity: 1.5, side: THREE.DoubleSide});
  const seeThrough = new THREE.MeshStandardMaterial({color: 0x9ac0d0, metalness: 0.85, roughness: 0.06, envMapIntensity: 1.6, side: THREE.DoubleSide, transparent: true, opacity: 0.3, depthWrite: false});
  // the one pane in front mirrors the sky; no driver is seen
  const screen = add(surface(16, 40, (u, v) => topPoint(mix(1.56, 1.95, u), mix(-0.8, 0.8, v) * (1 - 0.04 * u), 0.014)), glass);
  screen.geometry.index.array.reverse();
  screen.geometry.computeVertexNormals();
  const rim = [];
  for (let n = 0; n <= 16; n += 1) rim.push(topPoint(1.55, mix(-0.78, 0.78, n / 16), 0.022));
  for (let n = 1; n <= 8; n += 1) rim.push(topPoint(mix(1.55, 1.96, n / 8), 0.81, 0.022));
  for (let n = 1; n <= 16; n += 1) rim.push(topPoint(1.96, mix(0.8, -0.8, n / 16), 0.022));
  for (let n = 1; n <= 8; n += 1) rim.push(topPoint(mix(1.96, 1.55, n / 8), -0.81, 0.022));
  add(tube(rim, 0.028, 8, 120), "chrome", 0xdcd8d0);
  for (const z of [-0.55, 0.18]) add(tube([topPoint(1.97, z, 0.04), topPoint(1.88, z + 0.2, 0.045), topPoint(1.79, z + 0.36, 0.045)], 0.012, 5, 16), "matte", 0x22221e);

  const windows = [[0.74, 1.42, 1.68, 2.2], [-0.5, 0.42, 1.68, 2.2], [-2.0, -0.78, 1.68, 2.2]];
  const cloths = [0xc8442c, 0xe0a030, 0x8a2a5a];
  const drapes = [];
  windows.forEach(([x0, x1, y0, y1], place) => {
    const corner = 0.12;
    const pane = (lift) => (u, v, side) => {
      const y = mix(y0, y1, v), near = Math.min(v, 1 - v) * (y1 - y0);
      const inset = near < corner ? corner - Math.sqrt(corner ** 2 - (corner - near) ** 2) : 0;
      return sidePoint(mix(x0 + inset, x1 - inset, u), y, side, lift);
    };
    for (const side of [-1, 1]) {
      add(surface(20, 14, (u, v) => pane(0.008)(u, v, side)), "matte", place ? 0x4a2a20 : 0x2c2420);
      const outline = [];
      for (let n = 0; n <= 12; n += 1) outline.push(pane(0.028)(0, n / 12, side));
      for (let n = 1; n <= 10; n += 1) outline.push(pane(0.028)(n / 10, 1, side));
      for (let n = 1; n <= 12; n += 1) outline.push(pane(0.028)(1, 1 - n / 12, side));
      for (let n = 1; n <= 10; n += 1) outline.push(pane(0.028)(1 - n / 10, 0, side));
      add(tube(outline, 0.024, 8, 140), "chrome", 0xe4e0d8);
      if (place) {
        // two halves that hang from a rod, part to the sides and blow
        add(tube(Array.from({length: 7}, (_, n) => pane(0.02)(n / 6, 0.95, side)), 0.012, 6, 12), "chrome", 0xd8d4cc);
        for (const end of [0, 1]) {
          const at = (u, v, time, wind) => {
            // meeting at the top, drawn to the side by a tie, a loose tail below it
            const wide = v > 0.3 ? mix(0.13, 0.49, ((v - 0.3) / 0.7) ** 1.7) : mix(0.2, 0.13, v / 0.3);
            const loose = Math.max(0, 0.55 - v);
            const sway = Math.sin(time * 11 + v * 8 + end * 2 + place) * loose * 0.09 * wind;
            const reach = Math.max(0.005, u * wide + sway * u);
            const point = pane(0.018)(end ? 1 - reach : reach, mix(0.05, 0.94, v), side);
            point.z += side * (Math.abs(Math.sin(u * 9.4)) * 0.022 + loose * loose * 0.22 * wind * (0.5 + 0.5 * Math.sin(time * 13 + u * 5 + place)));
            return point;
          };
          const drape = add(surface(20, 16, (u, v) => at(u, v, 0, 0)), "cloth", cloths[(place + (side > 0 ? 1 : 0)) % 3]);
          drape.userData.at = at;
          drapes.push(drape);
        }
      }
      // the cab window on the near side is wound down for the dog
      if (place || side < 0) add(surface(20, 14, (u, v) => pane(0.024)(u, v, side)), seeThrough);
    }
  });
  // a curtain that blows out of the rear window
  const flagShape = () => new THREE.PlaneGeometry(1, 1, 14, 8);
  const flag = add(flagShape(), "cloth", 0xe0a030);
  flag.frustumCulled = false;

  // ---------- the nose ----------
  const lampGlass = new THREE.MeshStandardMaterial({color: 0xfff4d8, emissive: 0xffd890, emissiveIntensity: 0.2, roughness: 0.1, metalness: 0.3});
  const lids = [];
  for (const z of [-0.47, 0.47]) {
    add(new THREE.CylinderGeometry(0.175, 0.13, 0.2, 24), "chrome", 0xe8e4dc, [2.89, 1.1, z], [0, 0, -Math.PI / 2]);
    add(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lampGlass, 0, [2.985, 1.1, z], [0, 0, -Math.PI / 2], [1, 0.5, 1]);
    add(new THREE.TorusGeometry(0.162, 0.024, 10, 32), "chrome", 0xf0ece4, [2.995, 1.1, z], [0, Math.PI / 2, 0]);
    add(new THREE.SphereGeometry(0.055, 12, 8), "plastic", 0xe8842c, [2.93, 0.86, z * 1.4], [0, 0, 0], [0.7, 1, 1]);
  }
  // one lid hangs: the squint
  lids.push(add(new THREE.SphereGeometry(0.182, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), coat, 0, [2.975, 1.135, 0.47], [0, 0, -0.12], [0.55, 0.75, 1]));
  for (let n = 0; n < 4; n += 1) add(tube([V(2.95, 0.76 + n * 0.075, -0.27), V(3.035, 0.76 + n * 0.075, 0), V(2.95, 0.76 + n * 0.075, 0.27)], 0.02, 8, 20), "chrome", 0xe0dcd0);
  for (const [x, y, deep] of [[3.12, 0.62, 1], [-2.78, 0.58, -1]]) {
    add(tube([V(x - deep * 0.55, y, -1.02), V(x - deep * 0.14, y, -0.86), V(x, y, -0.35), V(x, y, 0.35), V(x - deep * 0.14, y, 0.86), V(x - deep * 0.55, y, 1.02)], 0.065, 10, 60), "chrome", 0xd4cfc4);
  }
  for (const side of [-1, 1]) {
    add(tube([V(2.1, 1.45, side * 0.9), V(2.24, 1.66, side * 1.1), V(2.2, 1.82, side * 1.16)], 0.016, 6, 16), "chrome", 0xe0dcd0);
    add(new THREE.SphereGeometry(0.11, 16, 10), "chrome", 0xe8e4dc, [2.2, 1.9, side * 1.17], [0, 0, 0], [0.45, 1, 0.8]);
  }

  // ---------- stickers, the plate, the lamps at the back ----------
  const stickers = [0, 1, 2, 3, 4, 5].map((kind) => new THREE.MeshStandardMaterial({map: paintSticker(kind), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide}));
  for (const [kind, x, y, size, roll, side] of [[0, -0.32, 1.12, 0.3, 0.2, 1], [3, 0.1, 1.2, 0.36, -0.08, 1], [2, -2.3, 1.22, 0.28, 0.3, 1], [1, -0.62, 1.3, 0.22, -0.3, 1],
    [4, -2.28, 1.82, 0.26, 0.1, 1], [5, 0.98, 1.2, 0.2, -0.2, 1], [4, 0.1, 1.15, 0.3, 0.1, -1], [0, -0.6, 1.3, 0.22, -0.3, -1], [2, 0.95, 1.1, 0.3, 0, -1]]) {
    const sticker = add(surface(8, 8, (u, v) => sidePoint(x + (u - 0.5) * size * side, y + (v - 0.5) * size, side, 0.006)), stickers[kind]);
    sticker.geometry.translate(-x, -y, 0);
    sticker.position.set(x, y, 0);
    sticker.rotation.z = roll;
    sticker.castShadow = false;
  }
  const plate = add(new THREE.PlaneGeometry(0.66, 0.2), new THREE.MeshStandardMaterial({map: paintPlate(), roughness: 0.55}), 0, [-2.648, 0.88, 0], [0, -Math.PI / 2, 0]);
  const tail = new THREE.MeshStandardMaterial({color: 0xc83020, emissive: 0xff3a18, emissiveIntensity: 0.25, roughness: 0.2});
  for (const z of [-0.72, 0.72]) {
    add(new THREE.SphereGeometry(0.09, 16, 10), tail, 0, [-2.64, 0.94, z], [0, 0, 0], [0.5, 1, 1]);
    add(new THREE.TorusGeometry(0.09, 0.016, 8, 20), "chrome", 0xe0dcd0, [-2.65, 0.94, z], [0, Math.PI / 2, 0]);
  }

  // ---------- the roof rack and what rides on it ----------
  const bar = (a, b, thick = 0.028) => add(tube([a, b], thick, 8, 2), "chrome", 0xc8c4b8);
  for (const z of [-0.72, 0.72]) {
    bar(V(-2.25, 2.66, z), V(1.15, 2.66, z));
    for (const x of [-2.15, -0.95, 0.25, 1.05]) bar(V(x, 2.46, z), V(x, 2.66, z));
  }
  for (const x of [-2.2, -1.5, -0.75, 0, 0.75, 1.12]) bar(V(x, 2.66, -0.72), V(x, 2.66, 0.72), 0.022);
  const box = (w, h, d, r = 0.04) => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 + r, -h / 2); shape.lineTo(w / 2 - r, -h / 2); shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); shape.lineTo(w / 2, h / 2 - r);
    shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); shape.lineTo(-w / 2 + r, h / 2); shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    shape.lineTo(-w / 2, -h / 2 + r); shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const geometry = new THREE.ExtrudeGeometry(shape, {depth: d - r, bevelEnabled: true, bevelSize: r * 0.5, bevelThickness: r / 2, bevelSegments: 2});
    geometry.translate(0, 0, -(d - r) / 2);
    return geometry;
  };
  const amp = (w, h, d, at, parent, cover = 0x2e2a2c) => {
    const one = new THREE.Group();
    one.position.set(...at);
    parent.add(one);
    add(box(w, h, d), "plastic", cover, [0, 0, 0], [0, 0, 0], [1, 1, 1], one);
    for (const way of [1, -1]) add(new THREE.PlaneGeometry(w * 0.82, h * 0.62), "grille", 0xffffff, [0, -h * 0.09, way * (d / 2 + 0.026)], [0, way > 0 ? 0 : Math.PI, 0], [1, 1, 1], one);
    for (let n = 0; n < 5; n += 1) add(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 10), "chrome", 0xf0ece0, [-w * 0.32 + n * w * 0.16, h * 0.34, d / 2 + 0.03], [Math.PI / 2, 0, 0], [1, 1, 1], one);
    for (const x of [-1, 1]) for (const y of [-1, 1]) add(new THREE.SphereGeometry(0.04, 8, 6), "chrome", 0xc8c4b8, [x * (w / 2 - 0.02), y * (h / 2 - 0.02), d / 2 - 0.01], [0, 0, 0], [1, 1, 1], one);
    return one;
  };
  amp(0.82, 0.6, 0.55, [-1.72, 2.99, 0.14], body);
  amp(0.66, 0.34, 0.45, [-1.74, 3.47, 0.12], body, 0x6a2a20);
  // the drum, on its side
  const drum = new THREE.Group();
  drum.position.set(-0.78, 3.08, 0.05);
  body.add(drum);
  add(new THREE.CylinderGeometry(0.39, 0.39, 0.5, 36, 1, true), "plastic", 0xb83a28, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], drum);
  for (const z of [-0.25, 0.25]) {
    add(new THREE.CircleGeometry(0.385, 36), "cloth", 0xece4d0, [0, 0, z], [0, 0, 0], [1, 1, 1], drum);
    add(new THREE.TorusGeometry(0.39, 0.026, 8, 40), "chrome", 0xe0dcd0, [0, 0, z], [0, 0, 0], [1, 1, 1], drum);
  }
  for (let n = 0; n < 10; n += 1) add(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 6), "chrome", 0xd0ccc0, [Math.cos(n * 0.628 + 0.3) * 0.405, Math.sin(n * 0.628 + 0.3) * 0.405, 0], [Math.PI / 2, 0, 0], [1, 1, 1], drum);
  // the guitar with three strings, leaning on its edge along the near rail
  const guitar = new THREE.Group();
  guitar.position.set(0.06, 2.9, 0.52);
  guitar.rotation.set(-0.22, 0, 0.08);
  body.add(guitar);
  const shape = new THREE.Shape();
  shape.moveTo(0.3, 0.07);
  shape.bezierCurveTo(0.34, 0.2, 0.2, 0.2, 0.14, 0.13);
  shape.bezierCurveTo(0.05, 0.08, -0.02, 0.12, -0.08, 0.2);
  shape.bezierCurveTo(-0.26, 0.34, -0.46, 0.2, -0.46, 0);
  shape.bezierCurveTo(-0.46, -0.2, -0.26, -0.34, -0.08, -0.2);
  shape.bezierCurveTo(-0.02, -0.12, 0.05, -0.08, 0.14, -0.13);
  shape.bezierCurveTo(0.2, -0.2, 0.34, -0.2, 0.3, -0.07);
  shape.closePath();
  add(new THREE.ExtrudeGeometry(shape, {depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2}), "plastic", 0xe0762a, [0, 0, -0.035], [0, 0, 0], [1, 1, 1], guitar);
  add(new THREE.CircleGeometry(0.13, 24), "plastic", 0xf0e4c8, [-0.12, -0.03, 0.053], [0, 0, 0], [1.3, 0.9, 1], guitar);
  add(new THREE.BoxGeometry(0.85, 0.085, 0.05), "wood", 0x9a6a40, [0.66, 0, 0.02], [0, 0, 0], [1, 1, 1], guitar);
  add(new THREE.BoxGeometry(0.2, 0.13, 0.04), "wood", 0xc89060, [1.16, 0.02, 0.02], [0, 0, 0.15], [1, 1, 1], guitar);
  for (const y of [-0.026, 0, 0.026]) add(new THREE.CylinderGeometry(0.004, 0.004, 1.36, 4), "chrome", 0xffffff, [0.46, y, 0.064], [0, 0, Math.PI / 2], [1, 1, 1], guitar);
  for (const x of [1.1, 1.17, 1.23]) add(new THREE.SphereGeometry(0.022, 8, 6), "chrome", 0xe8e4dc, [x, 0.095, 0.02], [0, 0, 0], [1, 1, 1], guitar);
  add(new THREE.BoxGeometry(0.05, 0.16, 0.04), "chrome", 0xc8c4b8, [-0.3, 0, 0.065], [0, 0, 0], [1, 1, 1], guitar);
  // one string broke and curls
  const loose = add(tube([V(1.1, -0.03, 0.06), V(1.3, -0.12, 0.1), V(1.34, -0.3, 0.14), V(1.2, -0.36, 0.14), V(1.18, -0.24, 0.14)], 0.004, 4, 24), "chrome", 0xffffff, [0, 0, 0], [0, 0, 0], [1, 1, 1], guitar);
  // it hangs from the head of the guitar and goes on swinging
  loose.geometry.translate(-1.1, 0.03, -0.06);
  loose.position.set(1.1, -0.03, 0.06);
  // the surf board, on its edge at the far rail
  const board = new THREE.Group();
  board.position.set(-0.45, 3.02, -0.62);
  board.rotation.x = 0.3;
  body.add(board);
  const outline = new THREE.Shape(Array.from({length: 60}, (_, n) => {
    const a = (n / 60) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    return new THREE.Vector2(c * 1.75 + (c > 0.9 ? (c - 0.9) * 1.6 : 0), s * 0.34 * (1 - 0.25 * Math.max(0, c) ** 2));
  }));
  add(new THREE.ExtrudeGeometry(outline, {depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 3}), "plastic", 0xf2e8cc, [0, 0, 0], [0, 0, 0], [1, 1, 1], board);
  for (const [y, tint, thick] of [[0, 0xd8442c, 0.1], [0.11, 0x2f8a9a, 0.04], [-0.11, 0x2f8a9a, 0.04]]) add(new THREE.PlaneGeometry(3.0, thick), "plastic", tint, [-0.1, y, 0.082], [0, 0, 0], [1, 1, 1], board);
  // a rolled blanket, strapped
  add(new THREE.CylinderGeometry(0.19, 0.19, 1.2, 24), "cloth", 0x3a7a62, [0.82, 2.87, 0], [Math.PI / 2, 0, 0]);
  for (const z of [-0.34, 0.34]) add(new THREE.TorusGeometry(0.195, 0.022, 8, 28), "plastic", 0x6a3a22, [0.82, 2.87, z]);

  // ---------- the back that opens into a stage ----------
  const stage = new THREE.Group();
  body.add(stage);
  add(new THREE.PlaneGeometry(1.52, 1.18), "matte", 0x2a140c, [-2.626, 1.62, 0], [0, -Math.PI / 2, 0], [1, 1, 1], stage);
  const inside = new THREE.Group();
  stage.add(inside);
  for (const [y, tint] of [[1.45, 0x8a2a20], [1.95, 0x2f6a7a]]) for (let n = 0; n < 4; n += 1) add(box(0.1, 0.3, 0.3), "plastic", n % 2 ? tint : 0x3a3230, [-2.66, y, -0.54 + n * 0.36], [0, 0, 0], [1, 1, 1], inside);
  const lid = new THREE.Group();
  lid.position.set(-2.66, 2.24, 0);
  stage.add(lid);
  add(box(0.07, 0.72, 1.62), "plastic", 0xe0d4ac, [0, -0.36, 0], [0, 0, 0], [1, 1, 1], lid);
  add(new THREE.BoxGeometry(0.075, 0.6, 1.62), "plastic", 0x3f8a86, [0, -0.99, 0], [0, 0, 0], [1, 1, 1], lid);
  add(new THREE.PlaneGeometry(1.2, 0.4), seeThrough, 0, [-0.046, -0.38, 0], [0, -Math.PI / 2, 0], [1, 1, 1], lid);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 10), "chrome", 0xe0dcd0, [-0.06, -1.13, 0], [Math.PI / 2, 0, 0], [1, 1, 1], lid);
  const deck = new THREE.Group();
  stage.add(deck);
  for (let n = 0; n < 6; n += 1) add(new THREE.BoxGeometry(0.19, 0.07, 1.9), "wood", n % 2 ? 0xc89a68 : 0xa87a4c, [-0.1 - n * 0.2, 0, 0], [0, 0, 0], [1, 1, 1], deck);
  for (const z of [-0.95, 0.95]) add(new THREE.BoxGeometry(1.2, 0.1, 0.05), "chrome", 0xb8b4a8, [-0.6, 0, z], [0, 0, 0], [1, 1, 1], deck);
  const deckAmps = [-0.55, 0.55].map((z, n) => amp(0.5, 0.72, 0.4, [-0.75, 0.4, z], deck, n ? 0x7a2a1c : 0x2e2a2c));
  deckAmps.forEach((one, n) => { one.rotation.y = -Math.PI / 2 + (n ? 0.25 : -0.25); });
  const bulbs = new THREE.MeshStandardMaterial({color: 0xfff0c0, emissive: 0xffa830, emissiveIntensity: 1, roughness: 0.3});
  const lanterns = [-0.6, 0.6].map((z) => {
    const hang = new THREE.Group();
    hang.position.set(-3.45, 2.75, z);
    stage.add(hang);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 4), "matte", 0x22201c, [0, -0.2, 0], [0, 0, 0], [1, 1, 1], hang);
    add(new THREE.ConeGeometry(0.12, 0.1, 16, 1, true), "chrome", 0xc8a060, [0, -0.4, 0], [0, 0, 0], [1, 1, 1], hang);
    add(new THREE.SphereGeometry(0.07, 12, 8), bulbs, 0, [0, -0.47, 0], [0, 0, 0], [1, 1, 1], hang).castShadow = false;
    return hang;
  });

  // ---------- the dog at the cab window ----------
  const dog = new THREE.Group();
  dog.position.set(1.06, 1.86, 0.98);
  dog.scale.setScalar(1.05);
  body.add(dog);
  const fur = (radius, at, size, tint = 0xc88a3a, parent = dog) => add(lump(radius, 0.05, random, 4), "cloth", tint, at, [0, 0, 0], size, parent);
  fur(0.17, [-0.04, -0.12, -0.06], [1, 1.2, 0.9], 0xb87c34);
  fur(0.18, [0.02, 0.08, 0.06], [1.05, 0.95, 0.92]);
  fur(0.095, [0.24, 0.035, 0.07], [2.1, 0.8, 0.95], 0xe4b878);
  fur(0.06, [0.24, -0.06, 0.07], [2.0, 0.55, 0.9], 0xd8a868);
  add(new THREE.SphereGeometry(0.048, 14, 10), "plastic", 0x1c1410, [0.44, 0.06, 0.07], [0, 0, 0], [1, 0.8, 1.15], dog);
  add(new THREE.SphereGeometry(0.055, 14, 10), "plastic", 0xd85a68, [0.33, -0.1, 0.09], [0, 0, -0.7], [1.5, 0.28, 0.7], dog);
  for (const z of [-0.035, 0.172]) add(new THREE.SphereGeometry(0.028, 10, 8), "plastic", 0x140c08, [0.168, 0.13, z + 0.01], [0, 0, 0], [1, 1, 1], dog);
  for (let n = 0; n < 260; n += 1) {
    const way = V(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    if (way.x > 0.55) continue;
    const tuft = add(new THREE.ConeGeometry(0.012, 0.06, 4), "cloth", n % 3 ? 0xc88a3a : 0xe0a858, [0.02 + way.x * 0.195, 0.08 + way.y * 0.188, 0.06 + way.z * 0.18], [0, 0, 0], [1, 1, 1], dog);
    tuft.quaternion.setFromUnitVectors(V(0, 1, 0), way.clone().add(V(-1.4, -0.3, 0)).normalize());
    tuft.castShadow = false;
  }
  const ears = [-1, 1].map((side) => {
    const ear = new THREE.Group();
    ear.position.set(-0.06, 0.2, 0.06 + side * 0.14);
    dog.add(ear);
    add(surface(12, 8, (u, v) => V(-u * 0.46, Math.sin(u * 2.6) * 0.04 - u * u * 0.08, (v - 0.5) * 0.24 * Math.sin(Math.PI * (0.18 + u * 0.76)) + side * Math.sin(u * 3.1) * 0.04)), "cloth", 0x7a4418, [0, 0, 0], [Math.PI / 2.6 * side, 0, 0], [1, 1, 1], ear);
    return ear;
  });

  // ---------- the wheels ----------
  const wheels = [];
  for (const x of AXLES) for (const side of [-1, 1]) {
    const wheel = new THREE.Group();
    wheel.position.set(x, WHEEL, side * 0.87);
    group.add(wheel);
    const turn = new THREE.Group();
    wheel.add(turn);
    add(new THREE.TorusGeometry(0.32, 0.12, 16, 44), "rubber", 0x26221f, [0, 0, 0], [0, 0, 0], [1, 1, 1], turn);
    for (const z of [-0.055, 0, 0.055]) add(new THREE.TorusGeometry(0.437, 0.008, 6, 56), "rubber", 0x14110f, [0, 0, z], [0, 0, 0], [1, 1, 1], turn);
    add(new THREE.CylinderGeometry(0.25, 0.25, 0.16, 32), "steel", 0xb8b0a0, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], turn);
    add(new THREE.TorusGeometry(0.262, 0.045, 10, 44), "plastic", 0xf0e8d4, [0, 0, side * 0.082], [0, 0, 0], [1, 1, 0.45], turn);
    add(new THREE.SphereGeometry(0.17, 24, 12), "chrome", 0xf0ece4, [0, 0, side * 0.085], [0, 0, 0], [1, 1, 0.42], turn);
    for (let n = 0; n < 6; n += 1) add(new THREE.SphereGeometry(0.022, 8, 6), "steel", 0x6a6458, [Math.cos(n * 1.047) * 0.2, Math.sin(n * 1.047) * 0.2, side * 0.09], [0, 0, 0], [1, 1, 1], turn);
    wheels.push(turn);
  }

  const flagAt = sidePoint(-1.98, 2.12, 1, 0.05);
  return {group, body, plate, lampGlass, bulbs, tail, hull,
    // `travel`: how far the wheels have rolled; `open`: the back, 0 shut to 1 a stage; `wind` 0 to 1
    pose({t, travel = 0, bounce = 0, pitch = 0, roll = 0, open = 0, wind = 0, beat = 0}) {
      body.position.y = bounce;
      body.rotation.set(roll, 0, pitch);
      for (const wheel of wheels) wheel.rotation.z = -travel / WHEEL;
      lid.rotation.z = -open * 1.95;
      deck.visible = inside.visible = open > 0.02;
      deck.position.set(-2.62 + (1 - smooth(0, 0.7, open)) * 1.25, 0.72, 0);
      deckAmps.forEach((one, n) => {
        const up = smooth(0.45 + n * 0.12, 0.85 + n * 0.12, open);
        one.scale.setScalar(Math.max(0.01, up) * (1 + beat * 0.07));
        one.position.y = 0.4 * up;
      });
      lanterns.forEach((hang, n) => {
        hang.visible = open > 0.6;
        hang.rotation.set(Math.sin(t * 4.1 + n * 2) * 0.22, 0, Math.sin(t * 3.3 + n) * 0.3 + beat * 0.25 * (n ? 1 : -1));
      });
      ears.forEach((ear, n) => {
        ear.rotation.set(Math.sin(t * 17 + n * 2) * 0.12 * wind, 0, mix(1.15, -0.3, wind) + Math.sin(t * 23 + n * 3) * 0.16 * wind - 0.08 * beat);
      });
      dog.rotation.set(0, Math.sin(t * 0.7) * 0.16, Math.sin(t * 1.3) * 0.05 + beat * 0.06);
      drum.scale.setScalar(1 + beat * 0.05);
      loose.rotation.set(Math.sin(t * 3.1) * 0.3, 0, Math.sin(t * 4.4) * 0.45 + beat * 0.2);
      for (const drape of drapes) {
        // the same grid as `surface` made it, set again for this moment
        const at = drape.geometry.attributes.position, uv = drape.geometry.attributes.uv;
        for (let n = 0; n < at.count; n += 1) {
          const point = drape.userData.at(uv.getX(n), 1 - uv.getY(n), t, wind);
          at.setXYZ(n, point.x, point.y, point.z);
        }
        at.needsUpdate = true;
        drape.geometry.computeVertexNormals();
      }
      const out = clamp(wind);
      const shape2 = flag.geometry.attributes.position, uv = flag.geometry.attributes.uv;
      for (let n = 0; n < shape2.count; n += 1) {
        const u = uv.getX(n), v = uv.getY(n);
        const wave = Math.sin(u * 7 - t * 13) * 0.12 * u * out + Math.sin(u * 13 - t * 19 + v * 3) * 0.04 * u * out;
        shape2.setXYZ(n, flagAt.x - u * mix(0.12, 0.9, out), flagAt.y - (1 - v) * 0.4 - u * u * mix(0.7, 0.12, out) + wave, flagAt.z + u * 0.14 * out + wave * 0.5);
      }
      shape2.needsUpdate = true;
      flag.geometry.computeVertexNormals();
    }};
}
