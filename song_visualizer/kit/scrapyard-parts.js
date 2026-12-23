// The things the yard is made of: wheels with tread and spokes, finned cylinders, gears, springs, pipes with flanges, holed rails,
// pressed cars, lamps, and the guests. Each comes back as a list of painted shapes, to be joined into one piece.
import * as THREE from "three";
import {KIND, PAINT, hash, part} from "./scrapyard-metal.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);

// A flat part cut from plate: its outline, what is cut out of it, and how thick, with bright bevelled edges
export function plate(points, deep, paint, {holes = [], bevel = 0.08, ...options} = {}) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x, y, radius] of holes) shape.holes.push(new THREE.Path().absarc(x, y, radius, 0, Math.PI * 2, true));
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: deep, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 12})
    .translate(0, 0, -deep / 2);
  return part(geometry, paint, options);
}

// Turned on a lathe: [radius, height] from bottom to top
export function turned(profile, paint, {sides = 28, ...options} = {}) {
  return part(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), paint, options);
}

// A round bar from one point to another
export function rod(from, to, radius, paint, {sides = 10, end = radius, ...options} = {}) {
  const a = V(...from), b = V(...to), way = b.clone().sub(a);
  const geometry = new THREE.CylinderGeometry(end, radius, way.length(), sides, 1);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, way.clone().normalize()));
  geometry.translate(...a.add(b).multiplyScalar(0.5).toArray());
  return part(geometry, paint, options);
}

export function bolt(at, normal, radius, {paint = PAINT.iron, seed = 0} = {}) {
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, V(...normal).normalize()));
  const options = {at, turn: [turn.x, turn.y, turn.z], kind: KIND.iron, seed};
  return [turned([[0, 0], [radius * 1.45, 0], [radius * 1.45, radius * 0.22], [radius * 1.1, radius * 0.3], [0, radius * 0.3]], paint, {sides: 14, ...options}),
          turned([[0, radius * 0.3], [radius, radius * 0.3], [radius, radius * 0.85], [radius * 0.82, radius * 1.02], [0, radius * 1.02]], paint, {sides: 6, ...options})];
}

// A pipe along a path, with a flange and bolts at each end
export function pipe(points, radius, paint, {flanges = true, seed = 0, kind = KIND.paint} = {}) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => V(...p)), false, "centripetal");
  const list = [part(new THREE.TubeGeometry(path, Math.max(12, points.length * 14), radius, 12), paint, {kind, seed})];
  if (flanges) {
    for (const share of [0, 1]) {
      const at = path.getPointAt(share), way = path.getTangentAt(share);
      const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, way));
      list.push(turned([[radius * 0.9, -radius * 0.35], [radius * 1.55, -radius * 0.35], [radius * 1.55, radius * 0.35], [radius * 0.9, radius * 0.35]], PAINT.iron,
                       {sides: 16, kind: KIND.iron, at: at.toArray(), turn: [turn.x, turn.y, turn.z], seed}));
    }
  }
  return list;
}

export function gear(radius, teeth, deep, paint, options = {}) {
  const points = [];
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    for (const [share, far] of [[0, 0.86], [0.18, 1], [0.45, 1], [0.63, 0.86]]) {
      const turn = (tooth + share) / teeth * Math.PI * 2;
      points.push([Math.cos(turn) * radius * far, Math.sin(turn) * radius * far]);
    }
  }
  const holes = [[0, 0, radius * 0.16], ...[0, 1, 2, 3, 4].map((n) => [Math.cos(n * 1.257) * radius * 0.48, Math.sin(n * 1.257) * radius * 0.48, radius * 0.19])];
  return plate(points, deep, paint, {holes, bevel: Math.min(0.07, deep * 0.2), kind: KIND.iron, ...options});
}

export function spring(from, to, radius, wire, paint, seed = 0) {
  const a = V(...from), way = V(...to).sub(a), length = way.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(Y, way.normalize());
  const path = new THREE.CatmullRomCurve3(Array.from({length: 90}, (_, n) => {
    const s = n / 89;
    return V(Math.cos(s * 44) * radius, s * length, Math.sin(s * 44) * radius).applyQuaternion(turn).add(a);
  }));
  return part(new THREE.TubeGeometry(path, 200, wire, 7), paint, {kind: KIND.iron, seed});
}

// A tyre with blocks of tread, a dished rim, spokes and lug bolts. It lies round the x axis
export function wheel(radius, wide, rimPaint, seed = 0) {
  const r = radius * 0.64, list = [];
  const tyre = [[r, -wide * 0.46], [radius * 0.82, -wide * 0.55], [radius * 0.95, -wide * 0.47], [radius * 0.98, -wide * 0.3], [radius * 0.98, wide * 0.3], [radius * 0.95, wide * 0.47], [radius * 0.82, wide * 0.55], [r, wide * 0.46]];
  const flat = [0, 0, -Math.PI / 2];
  list.push(turned(tyre, PAINT.rubber, {sides: 48, kind: KIND.rubber, turn: flat, seed}));
  const blocks = Math.round(radius * 11);
  for (let n = 0; n < blocks; n += 1) {
    const turn = n / blocks * Math.PI * 2;
    for (const hand of [-1, 1]) {
      const block = plate([[-wide * 0.2, -radius * 0.045], [wide * 0.2, -radius * 0.075], [wide * 0.2, radius * 0.02], [-wide * 0.2, radius * 0.06]], radius * 0.07, PAINT.rubber, {bevel: radius * 0.015, kind: KIND.rubber, seed});
      block.rotateX(-Math.PI / 2).translate(hand * wide * 0.23, radius * 0.985, 0).rotateX(turn + hand * 0.5 / blocks * 3);
      list.push(block);
    }
  }
  const rim = [[0, wide * 0.05], [r * 0.3, wide * 0.08], [r * 0.45, -wide * 0.12], [r * 0.82, -wide * 0.14], [r * 0.9, wide * 0.3], [r * 1.04, wide * 0.42], [r * 1.04, wide * 0.48], [r * 0.92, wide * 0.48]];
  list.push(turned(rim, rimPaint, {sides: 40, turn: flat, seed: seed + 1}));
  list.push(turned([[r * 0.92, -wide * 0.48], [r * 1.04, -wide * 0.48], [r * 1.04, -wide * 0.4], [r * 0.85, -wide * 0.1], [0, -wide * 0.1]], PAINT.dark, {sides: 32, turn: flat, seed}));
  for (let n = 0; n < 6; n += 1) {
    const spoke = plate([[r * 0.22, -r * 0.09], [r * 0.9, -r * 0.14], [r * 0.9, r * 0.14], [r * 0.22, r * 0.09]], wide * 0.1, rimPaint, {bevel: wide * 0.03, seed: seed + 2});
    spoke.rotateZ(n / 6 * Math.PI * 2).rotateY(Math.PI / 2).translate(wide * 0.16, 0, 0);
    list.push(spoke);
    const at = n / 6 * Math.PI * 2 + 0.5;
    list.push(bolt([wide * 0.25, Math.cos(at) * r * 0.27, Math.sin(at) * r * 0.27], [1, 0, 0], radius * 0.035, {seed}));
  }
  list.push(turned([[0, 0], [r * 0.2, 0], [r * 0.2, wide * 0.16], [r * 0.14, wide * 0.3], [0, wide * 0.34]], PAINT.iron, {sides: 20, kind: KIND.iron, turn: flat, at: [wide * 0.1, 0, 0], seed}));
  return list;
}

// An air-cooled cylinder along +y: a foot, a stack of thin fins, a head with four bolts
export function cylinder(radius, high, paint, seed = 0, fins = 9) {
  const profile = [[0, 0], [radius * 1.12, 0], [radius * 1.12, high * 0.08]];
  for (let n = 0; n < fins; n += 1) {
    const y = high * (0.12 + n / fins * 0.66);
    profile.push([radius * 0.74, y], [radius * (1.16 - n * 0.008), y + high * 0.012], [radius * (1.16 - n * 0.008), y + high * 0.03], [radius * 0.74, y + high * 0.042]);
  }
  profile.push([radius * 0.95, high * 0.82], [radius * 0.95, high * 0.96], [radius * 0.8, high], [0, high]);
  const list = [turned(profile, paint, {sides: 30, kind: KIND.iron, seed})];
  for (let n = 0; n < 4; n += 1) list.push(bolt([Math.cos(n * 1.571 + 0.78) * radius * 0.66, high, Math.sin(n * 1.571 + 0.78) * radius * 0.66], [0, 1, 0], radius * 0.13, {seed}));
  return list;
}

// A frame rail along z, with round holes to save weight and rivets
export function rail(length, high, paint, seed = 0) {
  const holes = [];
  for (let n = 1; n < Math.floor(length / 2.2); n += 1) holes.push([-length / 2 + n * 2.2, 0, high * 0.24]);
  const list = [plate([[-length / 2, -high / 2], [length / 2 - 1, -high / 2], [length / 2, -high * 0.1], [length / 2, high / 2], [-length / 2 + 0.6, high / 2], [-length / 2, high * 0.1]], 0.3, paint, {holes, seed})];
  for (const y of [-high / 2, high / 2]) list.push(plate([[-length / 2, -0.09], [length / 2 - 0.6, -0.09], [length / 2 - 0.6, 0.09], [-length / 2, 0.09]], 0.95, paint, {seed, bevel: 0.04, at: [0, y, 0]}));
  for (let n = 0; n < length / 1.1; n += 1) list.push(bolt([-length / 2 + 0.5 + n * 1.1, high * 0.34, 0.16], [0, 0, 1], 0.1, {seed}));
  for (const shape of list.flat()) shape.rotateY(-Math.PI / 2);
  return list;
}

// A plate that has lived: corners knocked off, rivets round the rim, a rib pressed into it
export function scrap(wide, high, paint, seed) {
  const jag = (n) => (hash(seed + n) - 0.5) * 0.3;
  const points = [[-wide / 2, -high / 2 + jag(1) + 0.2], [-wide / 2 + 0.3, -high / 2], [wide / 2 - 0.1, -high / 2 + jag(2)], [wide / 2, high / 2 - 0.4], [wide / 2 - 0.45, high / 2 + jag(3)], [jag(4) * 3, high / 2 - 0.1], [-wide / 2 + jag(5), high / 2]];
  const list = [plate(points, 0.14, paint, {seed, bevel: 0.04, holes: hash(seed) > 0.6 ? [[wide * 0.2, 0, Math.min(wide, high) * 0.16]] : []})];
  for (let n = 0; n < 6; n += 1) list.push(bolt([(n % 3 - 1) * wide * 0.36, (n < 3 ? -1 : 1) * high * 0.33, 0.07], [0, 0, 1], 0.09, {seed}));
  list.push(rod([-wide * 0.3, high * jag(6), 0.1], [wide * 0.3, high * jag(7), 0.1], 0.08, paint, {seed}));
  return list;
}

export function lampHead(radius, paint, seed = 0) {
  return [turned([[0, -radius * 0.9], [radius * 0.55, -radius * 0.75], [radius * 0.92, -radius * 0.3], [radius * 1.05, radius * 0.25], [radius * 1.16, radius * 0.3], [radius * 1.16, radius * 0.42], [radius * 0.98, radius * 0.42]], paint, {turn: [Math.PI / 2, 0, 0], seed}),
          rod([0, 0, -radius * 0.7], [0, -radius * 1.7, -radius], radius * 0.14, PAINT.iron, {kind: KIND.iron, seed})];
}

// A car pressed to a third of its height: crushed body, torn roof, broken glass, two tyres squeezed out
export function pressedCar(seed, paint) {
  const points = [[-4.6, -0.7], [-3.9, -0.95], [-2.9, -0.5], [-2.2, -0.95], [2.1, -0.95], [2.9, -0.45], [3.8, -0.95], [4.6, -0.6], [4.5, 0.35], [3.0, 0.5], [2.0, 1.05], [-1.3, 0.95], [-2.4, 0.45], [-4.5, 0.3]];
  const crush = (shape) => {
    const spot = shape.attributes.position;
    for (let index = 0; index < spot.count; index += 1) {
      const x = spot.getX(index), y = spot.getY(index), z = spot.getZ(index);
      const wave = Math.sin(x * 2.3 + z * 1.7 + seed * 9) * 0.5 + Math.sin(x * 5.1 - z * 3.3 + seed * 4) * 0.3;
      spot.setXYZ(index, x + wave * 0.16, y * (1 + 0.22 * Math.sin(x * 1.3 + seed)) + wave * 0.24 * (y > 0 ? 1 : 0.35), z + Math.sin(x * 3.1 + y * 4 + seed) * 0.22);
    }
    shape.computeVertexNormals();
    return shape;
  };
  const list = [crush(plate(points, 3.7, paint, {bevel: 0.22, seed}))];
  for (const side of [-1, 1]) {
    list.push(crush(plate([[-1.7, 0.2], [-0.9, 0.82], [0.1, 0.84], [0.1, 0.2]], 0.1, PAINT.glass, {kind: KIND.glass, at: [0, 0, side * 1.9], seed})));
    list.push(crush(plate([[0.35, 0.2], [0.35, 0.85], [1.5, 0.82], [2.1, 0.22]], 0.1, PAINT.glass, {kind: KIND.glass, at: [0, 0, side * 1.9], seed})));
    for (const x of [-2.9, 2.9]) list.push(turned([[0, -0.3], [0.62, -0.34], [0.78, -0.16], [0.78, 0.16], [0.62, 0.34], [0, 0.3]], PAINT.rubber, {sides: 20, kind: KIND.rubber, at: [x, -0.72, side * 1.7], turn: [Math.PI / 2, 0, 0], seed}));
    list.push(rod([-4.4, -0.2, side * 1.92], [4.3, -0.05, side * 1.92], 0.09, PAINT.iron, {kind: KIND.iron, seed}));
  }
  return list;
}

// ---------- the guests ----------
export function radio() {
  const list = [plate([[-1.7, -1], [1.7, -1], [1.7, 0.7], [1.3, 1.05], [-1.3, 1.05], [-1.7, 0.7]], 0.9, PAINT.teal, {bevel: 0.2})];
  // the case is 0.65 deep to the front with its bevel, so everything on its face stands before that
  for (let n = 0; n < 7; n += 1) list.push(rod([-1.35, -0.6 + n * 0.19, 0.7], [0.1, -0.6 + n * 0.19, 0.7], 0.055, PAINT.brass, {kind: KIND.brass}));
  list.push(turned([[0, 0], [0.6, 0], [0.6, 0.08], [0.46, 0.12], [0.42, 0.04], [0, 0.04]], PAINT.cream, {turn: [Math.PI / 2, 0, 0], at: [0.9, 0.25, 0.66]}));
  for (const x of [0.6, 1.2]) list.push(turned([[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.22]], PAINT.brass, {sides: 14, kind: KIND.brass, turn: [Math.PI / 2, 0, 0], at: [x, -0.55, 0.66]}));
  list.push(rod([1.4, 1, -0.2], [2.6, 2.9, -0.2], 0.045, PAINT.iron, {end: 0.02, kind: KIND.iron}));
  list.push(pipe([[-1.1, 1, 0], [-0.7, 1.55, 0], [0.5, 1.55, 0], [0.9, 1, 0]], 0.09, PAINT.iron, {flanges: false, kind: KIND.iron}));
  return list;
}
