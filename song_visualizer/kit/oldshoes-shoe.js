// The two stars of `oldshoes`: high canvas shoes, once black, now grey, with red laces, a cracked rubber toe cap, silver
// tape round the left one and a hole in the right one that blows rings of smoke. A shoe stands on y = 0, its toe to +x.
import * as THREE from "three";
import {V, paint, surface, tube} from "./oldshoes-stuff.js";
import {clamp, mix, smooth} from "./song.js";

const FLOOR = 0.24;                    // where the canvas sits on the sole
const lerpList = (list, x) => {
  if (x <= list[0][0]) return list[0][1];
  for (let n = 1; n < list.length; n += 1) if (x <= list[n][0]) return mix(list[n - 1][1], list[n][1], (x - list[n - 1][0]) / (list[n][0] - list[n - 1][0]));
  return list.at(-1)[1];
};
const half = (x) => lerpList([[-1.25, 0.4], [-0.7, 0.5], [0.0, 0.43], [0.7, 0.57], [1.35, 0.46]], x);
// the outline of the sole, round the shoe: angle 0 at the toe, pi at the heel
const footprint = (angle) => {
  const c = Math.cos(angle), s = Math.sin(angle);
  const x = 0.05 + 1.3 * Math.sign(c) * Math.abs(c) ** 0.72;
  return V(x, 0, half(x) * Math.sign(s) * Math.abs(s) ** 0.7);
};
const spineHigh = (x) => lerpList([[-0.2, 1.48], [0.12, 1.08], [0.55, 0.75], [1.05, 0.55]], x);
// where the canvas ends on top: round the ankle at the back, along the lacing in front
const topLine = (angle) => {
  const c = Math.cos(angle), s = Math.sin(angle);
  const collar = V(-0.62 + 0.5 * c, 1.68 + 0.12 * Math.max(0, -c) - 0.06 * Math.abs(s), 0.33 * s);
  const x = clamp(footprint(angle).x * 0.9 - 0.08, -0.18, 1.02);
  const front = V(x, spineHigh(x), 0.2 * Math.sign(s) * Math.abs(s) ** 0.3 * (1 - smooth(0.55, 1.05, x) * 0.55));
  return collar.lerp(front, smooth(-0.05, 0.6, c));
};
// a point of the upper: `v` from the sole (0) to the top edge (1), pushed out by `lift`
export function skin(angle, v, lift = 0) {
  const at = (a, up) => {
    const low = footprint(a), high = topLine(a);
    const inward = (1 - Math.cos(up * Math.PI / 2)) ** 1.15;
    const rise = Math.sin(up * Math.PI / 2) ** 0.85;
    // the canvas has folds where the foot bends and at the ankle
    const fold = Math.sin(low.x * 21 + up * 7) * 0.02 * Math.exp(-((low.x - 0.25) ** 2) * 9) * Math.sin(up * Math.PI)
      + Math.sin(up * 29 + a * 3) * 0.014 * smooth(0.1, -0.5, low.x) * Math.sin(up * Math.PI);
    return V(mix(low.x * 0.985, high.x, inward), FLOOR + (high.y - FLOOR) * rise + fold * 0.5, mix(low.z * 0.97 * (1 + fold * 2), high.z, inward));
  };
  const point = at(angle, v);
  if (!lift) return point;
  const along = at(angle + 0.02, v).sub(at(angle - 0.02, v)), upward = at(angle, Math.min(1, v + 0.02)).sub(at(angle, Math.max(0, v - 0.02)));
  const normal = along.cross(upward).normalize();
  if (normal.dot(point.clone().sub(V(point.x > 0.2 ? point.x * 0.4 : -0.55, 0.45, 0))) < 0) normal.negate();
  return point.addScaledVector(normal, lift);
}

function paintName() {
  return paint((pen, random, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = "#16181f";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = "bold 76px 'Comic Sans MS', 'Trebuchet MS', sans-serif";
    // felt pen by hand: letter after letter, none quite straight
    [..."PJ ABSI"].forEach((letter, n) => {
      pen.save();
      pen.translate(90 + n * 56, h / 2 + (random() - 0.5) * 8);
      pen.rotate((random() - 0.5) * 0.16);
      pen.fillText(letter, 0, 0);
      pen.restore();
    });
  }, {width: 512, height: 96});
}

export function buildShoe(stuff, {left, random}) {
  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  const add = (geometry, kind, tint, at, turn, size) => stuff.part(body, geometry, kind, tint, at, turn, size);

  // ---------- the sole: thick rubber, rounded, with its stripe and the tread under it ----------
  const ring = (out, y) => (u) => { const low = footprint(u * Math.PI * 2); return V(0.05 + (low.x - 0.05) * (1 + out / 1.3), y, low.z * (1 + out / 0.5)); };
  const profile = [[-0.1, 0.012], [-0.02, 0.0], [0.035, 0.045], [0.04, 0.12], [0.03, 0.19], [0.045, 0.235], [0.02, 0.27], [-0.03, 0.27], [-0.09, 0.245]];
  add(surface(120, profile.length - 1, (u, v) => { const [out, y] = profile[Math.round(v * (profile.length - 1))]; return ring(out, y)(u); }), "rubber", 0xffffff);
  add(surface(96, 1, (u, v) => ring(-0.09 * (1 - v) - v * 1.0, v ? 0.015 : 0.012)(u)), "rubber", 0x8a7a68);
  const stripe = (y, tint, thick) => add(tube(Array.from({length: 80}, (_, n) => ring(0.052, y)(n / 80)).concat([ring(0.052, y)(0)]), thick, 6, 160), "plastic", tint);
  stripe(0.165, 0x22242c, 0.012);
  stripe(0.2, 0xb0342c, 0.008);
  for (let n = 0; n < 44; n += 1) {
    const at = ring(-0.02, 0.012)(n / 44);
    add(new THREE.BoxGeometry(0.07, 0.035, 0.05), "rubber", 0x6a5c50, [at.x, 0.012, at.z], [0, -(n / 44) * Math.PI * 2, 0]);
  }

  // ---------- the canvas ----------
  const upper = add(surface(144, 22, (u, v) => skin(u * Math.PI * 2, v)), "canvas", left ? 0xc4c4c8 : 0xbcb6ae);
  upper.geometry.attributes.uv.array.forEach((value, n, list) => { list[n] = value * (n % 2 ? 1.6 : 5); });
  // the top of the front, between the two rows of eyelets
  const vamp = (x, w) => { const z = 0.2 * (1 - smooth(0.55, 1.05, x) * 0.55); return V(x, spineHigh(x) + 0.035 * Math.sin(w * Math.PI), mix(-z, z, w) * 1.02); };
  add(surface(20, 8, (u, v) => vamp(mix(-0.18, 1.02, u), v)), "canvas", 0xc8c8cc);
  // the lining inside, seen where the foot went in
  add(surface(60, 6, (u, v) => { const top = topLine(u * Math.PI * 2); return V(mix(top.x, -0.6 + (top.x + 0.6) * 0.62, v), mix(top.y - 0.015, 0.4, v), top.z * mix(0.95, 0.8, v)); }), "lining", 0xffffff);
  add(new THREE.CircleGeometry(0.34, 32), "lining", 0x8a7a70, [-0.6, 0.41, 0], [-Math.PI / 2, 0, 0], [1.1, 0.75, 1]);
  add(tube(Array.from({length: 49}, (_, n) => topLine((n / 48) * Math.PI * 1.5 + Math.PI * 0.25)), 0.04, 8, 96), "canvas", 0x9a9aa2);
  // stitches along the foot and under the top edge, and the seam up the heel
  const stitch = (from, to) => {
    const mid = from.clone().lerp(to, 0.5), way = to.clone().sub(from);
    const one = add(new THREE.CylinderGeometry(0.007, 0.007, way.length() * 0.62, 5), "matte", 0xd8cfb8, [mid.x, mid.y, mid.z]);
    one.quaternion.setFromUnitVectors(V(0, 1, 0), way.normalize());
  };
  for (const v of [0.07, 0.13]) for (let n = 0; n < 90; n += 1) stitch(skin((n / 90) * Math.PI * 2, v, 0.01), skin(((n + 1) / 90) * Math.PI * 2, v, 0.01));
  for (let n = 4; n < 56; n += 1) stitch(skin(Math.PI * 0.25 + (n / 60) * Math.PI * 1.5, 0.92, 0.012), skin(Math.PI * 0.25 + ((n + 1) / 60) * Math.PI * 1.5, 0.92, 0.012));
  for (let n = 0; n < 12; n += 1) stitch(skin(Math.PI, 0.15 + n * 0.068, 0.014), skin(Math.PI, 0.15 + (n + 1) * 0.068, 0.014));
  // a button sewn on at the ankle, low and off centre: each shoe has another colour and size
  const [size, colour, angle, height] = left ? [0.125, 0xd89a28, 2.18, 0.58] : [0.098, 0x2f9a96, 2.3, 0.55];
  for (const side of [-1, 1]) {
    const button = new THREE.Group(), at = skin(side * angle, height, 0.022);
    button.position.copy(at);
    button.lookAt(skin(side * angle, height, 1));
    button.rotateZ(side * (left ? 0.35 : -0.2));
    body.add(button);
    const sew = (geometry, kind, tint, where, turn) => stuff.part(button, geometry, kind, tint, where, turn);
    sew(new THREE.CylinderGeometry(size, size, 0.03, 28), "plastic", colour, [0, 0, 0], [Math.PI / 2, 0, 0]);
    sew(new THREE.TorusGeometry(size * 0.86, size * 0.13, 8, 28), "plastic", colour, [0, 0, 0.016]);
    const reach = size * 0.3;
    for (const x of [-1, 1]) for (const y of [-1, 1]) sew(new THREE.CircleGeometry(size * 0.13, 10), "matte", 0x140c08, [x * reach, y * reach, 0.017]);
    for (const slant of [-1, 1]) sew(new THREE.CylinderGeometry(size * 0.07, size * 0.07, reach * 2 * Math.SQRT2, 6), "matte", 0xe8dfc8, [0, 0, 0.022], [0, 0, slant * Math.PI / 4]);
  }

  // ---------- the toe cap and its crack ----------
  const capAt = (u, v, lift) => { const angle = mix(-1.12, 1.12, u); return skin(angle, v * (0.66 - 0.46 * (angle / 1.12) ** 4), lift); };
  add(surface(64, 14, (u, v) => capAt(u, v, 0.022 - (v > 0.93 ? 0.012 : 0))), "rubber", 0xf4eedc);
  add(tube(Array.from({length: 33}, (_, n) => capAt(n / 32, 1, 0.026)), 0.014, 6, 64), "rubber", 0xc8bea8);
  const crack = (list, thick) => add(tube(list.map(([u, v]) => capAt(u, v, 0.03)), thick, 4, 40), "matte", 0x2a2018);
  crack([[0.62, 0.02], [0.6, 0.2], [0.645, 0.34], [0.615, 0.5], [0.65, 0.68], [0.63, 0.86]], 0.009);
  crack([[0.645, 0.34], [0.69, 0.42], [0.71, 0.55], [0.745, 0.6]], 0.006);
  crack([[0.615, 0.5], [0.57, 0.58], [0.56, 0.7]], 0.005);

  // ---------- eyelets and the laced laces ----------
  const eyeAt = (side, n, lift = 0.015) => skin(side * mix(1.42, 0.62, n / 4), 0.95, lift);
  for (const side of [-1, 1]) for (let n = 0; n < 5; n += 1) {
    const eye = add(new THREE.TorusGeometry(0.038, 0.013, 8, 18), "tin", 0xd8d4c8);
    eye.position.copy(eyeAt(side, n, 0.02));
    eye.lookAt(skin(side * mix(1.42, 0.62, n / 4), 0.95, 1));
  }
  const thread = (a, b, arch) => add(tube([a, a.clone().lerp(b, 0.5).add(V(0, arch, 0)), b], 0.033, 8, 20), "lace", 0xffffff);
  for (let n = 0; n < 4; n += 1) for (const side of [-1, 1]) thread(eyeAt(side, n, 0.03), eyeAt(-side, n + 1, 0.03), 0.09 + (side > 0 ? 0.02 : 0));
  thread(eyeAt(-1, 0, 0.03), eyeAt(1, 0, 0.03), 0.07);
  const knot = eyeAt(1, 4, 0.05).lerp(eyeAt(-1, 4, 0.05), 0.5).add(V(0.0, 0.09, 0));
  add(new THREE.TorusKnotGeometry(0.05, 0.028, 48, 8), "lace", 0xffffff, [knot.x, knot.y, knot.z], [1.2, 0.3, 0]);
  for (const side of [-1, 1]) {
    add(tube([knot, knot.clone().add(V(0.02, 0.2, side * 0.18)), knot.clone().add(V(0.14, 0.17, side * 0.36)), knot.clone().add(V(0.14, -0.02, side * 0.26)), knot], 0.03, 8, 40), "lace", 0xffffff);
  }
  // the two loose ends: whips, lassos and arms; drawn anew for every pose
  const ends = [-1, 1].map((side) => {
    const mesh = add(new THREE.BufferGeometry(), "lace", 0xffffff);
    const tip = add(new THREE.CylinderGeometry(0.02, 0.028, 0.16, 8), "tin", 0xc8c4b8);
    mesh.frustumCulled = false;
    return {mesh, tip, side};
  });

  // ---------- the tongue ----------
  const tongue = new THREE.Group();
  tongue.position.set(-0.17, 1.36, 0);
  body.add(tongue);
  const flap = (u, v, lift) => {
    const wide = 0.2 * (1 + 0.25 * Math.sin(v * Math.PI)) * (v > 0.78 ? Math.sqrt(Math.max(0, 1 - ((v - 0.78) / 0.22) ** 2)) * 0.9 + 0.1 : 1);
    const z = mix(-wide, wide, u);
    return V(-0.34 * v - 0.16 * v * v + (z / wide) ** 2 * 0.06 + lift, 0.66 * v - 0.08 * v * v, z);
  };
  stuff.part(tongue, surface(16, 16, (u, v) => flap(u, v, 0)), "canvas", 0xdcdad6);
  stuff.part(tongue, surface(16, 16, (u, v) => flap(u, v, -0.045)), "lining", 0xffffff);
  stuff.part(tongue, tube([...Array.from({length: 12}, (_, n) => flap(0, (n / 11) * 0.99, -0.02)), ...Array.from({length: 12}, (_, n) => flap(1, 0.99 - (n / 11) * 0.99, -0.02))], 0.026, 6, 60), "canvas", 0x8a8a94);
  stuff.part(tongue, surface(4, 4, (u, v) => flap(0.28 + u * 0.44, 0.58 + v * 0.2, 0.012)), "matte", 0xc8b890);

  // ---------- what makes each of them itself ----------
  const hole = V();
  if (left) {
    const band = (side) => surface(12, 26, (u, v) => skin(side * mix(1.0, 1.42, u + Math.sin(v * 9) * 0.02), v, 0.034 + Math.sin(u * 17 + v * 41) * 0.008));
    add(band(1), "tape", 0xffffff);
    add(band(-1), "tape", 0xffffff);
    const x = topLine(1.2).x;
    add(surface(10, 12, (u, v) => { const p = vamp(x + (u - 0.5) * 0.3, v); p.y += 0.05 + Math.sin(u * 13 + v * 29) * 0.006; p.z *= 1.12; return p; }), "tape", 0xffffff);
    // a second short strip stuck on askew, its end lifting
    add(surface(8, 8, (u, v) => skin(mix(2.0, 2.5, u), mix(0.22, 0.4, v) + u * 0.12, 0.03 + Math.max(0, u - 0.75) * 0.25)), "tape", 0xe8e8f0);
    const name = new THREE.Mesh(surface(40, 2, (u, v) => ring(0.062, mix(0.04, 0.2, v))(mix(2.06, 1.06, u) / (Math.PI * 2))),
      new THREE.MeshStandardMaterial({map: paintName(), transparent: true, roughness: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2}));
    body.add(name);
  } else {
    hole.copy(skin(Math.PI * 0.86, 0.42, 0.02));
    const out = skin(Math.PI * 0.86, 0.42, 1);
    const inside = add(new THREE.CircleGeometry(0.17, 11), "matte", 0x140c08, [hole.x, hole.y, hole.z]);
    inside.lookAt(out);
    // the frayed edge: threads that stand round the hole
    for (let n = 0; n < 34; n += 1) {
      const angle = (n / 34) * Math.PI * 2, r = 0.15 + random() * 0.04;
      const one = add(new THREE.CylinderGeometry(0.004, 0.007, 0.05 + random() * 0.08, 4), "matte", n % 3 ? 0x9a98a0 : 0xd8d0c0);
      one.position.copy(hole).add(V(0, Math.sin(angle) * r, Math.cos(angle) * r));
      one.rotation.set(Math.PI / 2 - angle + (random() - 0.5), 0, (random() - 0.5) * 1.6);
    }
  }

  return {group, body, tongue, left, hole,
    // `ends(u)` of each loose lace: where it goes, `u` 0 at the knot to 1 at its tip; `side` -1 or 1
    pose({squash = 0, lean = 0, nod = 0, talk = 0, lace, long = 1}) {
      body.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
      body.rotation.set(lean, 0, nod);
      tongue.rotation.z = talk;
      for (const {mesh, tip, side} of ends) {
        const points = Array.from({length: 9}, (_, n) => knot.clone().add(lace(n / 8, side).multiplyScalar(long)));
        mesh.geometry.dispose();
        mesh.geometry = tube(points, 0.033, 8, 40);
        tip.position.copy(points[8]);
        tip.quaternion.setFromUnitVectors(V(0, 1, 0), points[8].clone().sub(points[7]).normalize());
      }
    },
    knot};
}

// how the loose ends lie when nothing else is asked: hanging down to the floor and curling there
export const hang = (sway = 0) => (u, side) => V(
  0.3 * u + Math.sin(u * 5 + side + sway) * 0.1 * u,
  0.16 * Math.sin(Math.min(1, u * 2.2) * Math.PI) - 1.02 * smooth(0.22, 0.88, u),
  side * (0.72 * smooth(0, 0.34, u) + 0.22 * u) + side * Math.sin(u * 7 + sway) * 0.07 * u);
