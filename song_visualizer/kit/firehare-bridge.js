// The bridges of `firehare`. Each is one length of pieces, laid again and again along x. Every piece knows its own middle, so the graphics
// card itself lets it glow, char, break off and fall once the fire has passed it: any moment can be drawn alone.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {GLSL_LIGHT, GLSL_NOISE} from "./firehare-coat.js";
import {buildRandom} from "./song.js";

export const KIND = {wood: 0, rope: 1, stone: 2, iron: 3, plaster: 4, tile: 5, glass: 6, marble: 7, bark: 8, lamp: 9, moss: 10, pane: 11};
const LENGTHS = 34;                                  // how many lengths of a bridge stand at once

// Collects the pieces of one length. `band`: this piece grows with a band of the song from `foot` upward
class Pieces {
  constructor(seed) { this.list = []; this.random = buildRandom(seed); }

  add(geometry, kind, {band = 0, foot = 0, hold = 0, own = true} = {}) {
    const shape = geometry.index ? geometry.toNonIndexed() : geometry;
    shape.computeBoundingBox();
    const centre = shape.boundingBox.getCenter(new THREE.Vector3()), size = shape.boundingBox.getSize(new THREE.Vector3());
    const count = shape.attributes.position.count, seed = own ? this.random() : 0.5;
    const middle = new Float32Array(count * 3), look = new Float32Array(count * 4), grain = new Float32Array(count * 3);
    const long = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
    const place = shape.attributes.position;
    for (let n = 0; n < count; n += 1) {
      middle.set([centre.x, centre.y, centre.z], n * 3);
      look.set([kind, seed, band, foot], n * 4);
      const p = [place.getX(n) - centre.x, place.getY(n) - centre.y, place.getZ(n) - centre.z];
      grain.set([p[long], p[(long + 1) % 3], p[(long + 2) % 3]], n * 3);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", place);
    out.setAttribute("normal", shape.attributes.normal);
    out.setAttribute("aMiddle", new THREE.BufferAttribute(middle, 3));
    out.setAttribute("aLook", new THREE.BufferAttribute(look, 4));
    out.setAttribute("aGrain", new THREE.BufferAttribute(grain, 3));
    out.setAttribute("aHold", new THREE.BufferAttribute(new Float32Array(count).fill(hold), 1));
    this.list.push(out);
  }

  // a sawn or hewn block with worn edges and corners that are not quite square
  block(at, size, kind, {turn = [0, 0, 0], rough = 0.02, cuts = [2, 2, 2], ...rest} = {}) {
    const shape = new THREE.BoxGeometry(size[0], size[1], size[2], ...cuts);
    const place = shape.attributes.position, spot = new THREE.Vector3(), least = Math.min(...size), seed = this.random() * 100;
    for (let n = 0; n < place.count; n += 1) {
      spot.fromBufferAttribute(place, n);
      const share = [spot.x / size[0], spot.y / size[1], spot.z / size[2]].map((v) => Math.abs(v) * 2);
      const edges = share.filter((v) => v > 0.98).length;
      const pull = edges >= 3 ? 0.1 : edges === 2 ? 0.055 : -0.015;
      const jag = (axis) => Math.sin(spot.x * 7.1 + spot.y * 9.7 + spot.z * 8.3 + axis * 2.4 + seed) * rough;
      spot.set(spot.x - Math.sign(spot.x) * pull * least + jag(0), spot.y - Math.sign(spot.y) * pull * least + jag(1), spot.z - Math.sign(spot.z) * pull * least + jag(2));
      place.setXYZ(n, spot.x, spot.y, spot.z);
    }
    shape.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
    shape.computeVertexNormals();
    this.add(shape.translate(...at), kind, rest);
  }

  // a round thing through points: a rope, a pipe, a branch
  tube(points, radius, kind, {sides = 7, steps = 10, ...rest} = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    this.add(new THREE.TubeGeometry(curve, steps, radius, sides, false), kind, rest);
  }

  // a turned or cast round thing standing at `at`: [[radius, height], ...]
  turned(at, outline, kind, {sides = 12, ...rest} = {}) {
    this.add(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), sides).translate(...at), kind, rest);
  }

  beam(from, to, size, kind, rest = {}) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), way = b.clone().sub(a), long = way.length();
    const shape = new THREE.BoxGeometry(long, size[0], size[1], 4, 1, 1);
    const up = Math.abs(way.y) > long * 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const x = way.normalize(), z = new THREE.Vector3().crossVectors(x, up).normalize(), y = new THREE.Vector3().crossVectors(z, x);
    shape.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(a.add(b).multiplyScalar(0.5)));
    this.add(shape, kind, rest);
  }

  build() { return mergeGeometries(this.list); }
}

const lantern = (p, x, y, z, band, foot, size = 1) => {
  p.turned([x, y, z], [[0.001, 0], [0.05 * size, 0.01], [0.062 * size, 0.09 * size], [0.05 * size, 0.17 * size], [0.001, 0.2 * size]], KIND.lamp, {band, foot, sides: 8});
};

const BUILDERS = {
  // planks on two ropes, a rope rail through posts
  rope(p) {
    const long = 4, wide = 0.82;
    for (let n = 0; n < 13; n += 1) {
      const x = (n + 0.5) * (long / 13);
      p.block([x, -0.045 + p.random() * 0.015, (p.random() - 0.5) * 0.1], [0.235 + p.random() * 0.05, 0.06, wide * 2 + p.random() * 0.25], KIND.wood, {turn: [0, (p.random() - 0.5) * 0.07, 0], cuts: [1, 1, 6], rough: 0.008});
    }
    for (const side of [-1, 1]) {
      const z = side * (wide + 0.06);
      p.tube([[0, -0.1, z * 0.75], [2, -0.11, z * 0.75], [4, -0.1, z * 0.75]], 0.045, KIND.rope, {hold: 0.6});
      for (const x of [1, 3]) {
        p.block([x, 0.45, z], [0.1, 1.15, 0.1], KIND.wood, {band: 1, foot: 0.0, cuts: [1, 5, 1], rough: 0.012});
        lantern(p, x, 1.03, z, 1, 0);
        p.tube([[x - 0.02, 0.62, z], [x + 0.5, 0.2, z], [x + 1, -0.08, z]], 0.012, KIND.rope, {steps: 5, sides: 5});
        p.tube([[x - 1, 0.62, z], [x - 0.5, 0.52, z], [x, 0.72, z], [x + 0.5, 0.52, z], [x + 1, 0.62, z]], 0.026, KIND.rope, {steps: 14, hold: 0.4});
      }
    }
    return long;
  },

  // an old stone bridge: a paved way, low walls, wide arches on piers that stand in the river
  stone(p) {
    const long = 8;
    for (let a = 0; a < 13; a += 1) for (let b = 0; b < 4; b += 1) {
      p.block([(a + 0.5 + (b % 2) * 0.4) * (long / 13), -0.09 + p.random() * 0.03, (b - 1.5) * 0.56], [long / 13 - 0.03, 0.2, 0.53], KIND.stone, {cuts: [2, 1, 2], rough: 0.014});
    }
    for (const side of [-1, 1]) {
      const z = side * 1.28;
      for (let n = 0; n < 8; n += 1) {
        p.block([(n + 0.5), 0.12, z], [0.96, 0.44, 0.3], KIND.stone, {rough: 0.02});
        p.block([(n + 0.5), 0.52, z], [0.52, 0.42, 0.27], KIND.stone, {band: 1, foot: 0.3, rough: 0.02});
        lantern(p, n + 0.5, 0.73, z, 1, 0.3, 0.8);
      }
      // the arch: wedge stones on a half circle, and the wall between arch and way
      for (let n = 0; n < 17; n += 1) {
        const turn = ((n + 0.5) / 17) * Math.PI;
        p.block([4 - Math.cos(turn) * 3.35, -3.85 + Math.sin(turn) * 3.25, side * 0.98], [0.62, 0.56, 0.42], KIND.stone, {turn: [0, 0, Math.PI / 2 - turn + Math.PI / 2], rough: 0.02, hold: 0.8});
      }
      for (let n = 0; n < 16; n += 1) {
        const x = (n + 0.5) * 0.5, top = -0.2, low = Math.abs(x - 4) < 3.6 ? -3.85 + Math.sqrt(3.6 ** 2 - (x - 4) ** 2) : -4.2;
        const rows = Math.max(1, Math.round((top - low) / 0.42)), high = (top - low) / rows;
        for (let k = 0; k < rows; k += 1) p.block([x + ((k % 2) - 0.5) * 0.12, low + (k + 0.5) * high, side * 1.0], [0.5, high - 0.02, 0.36], KIND.stone, {cuts: [1, 1, 1], rough: 0.012, hold: 0.5});
      }
    }
    for (let k = 0; k < 20; k += 1) p.block([0, -4.4 - k * 0.8, 0], [1.25 + k * 0.03, 0.78, 2.5 + k * 0.03], KIND.stone, {rough: 0.03, hold: 1.4});
    return long;
  },

  // a railway bridge of riveted iron: sleepers, rails, and sides of slanted struts
  iron(p) {
    const long = 6;
    for (let n = 0; n < 11; n += 1) p.block([(n + 0.5) * (long / 11), -0.12, 0], [0.24, 0.15, 2.4], KIND.wood, {cuts: [1, 1, 5], rough: 0.012});
    for (let n = 0; n < 6; n += 1) p.block([n + 0.5, -0.055, 0], [0.97, 0.03, 0.62], KIND.wood, {cuts: [4, 1, 1], rough: 0.006});
    for (const side of [-1, 1]) {
      p.beam([0, 0.02, side * 0.72], [6, 0.02, side * 0.72], [0.09, 0.06], KIND.iron, {hold: 0.7});
      const z = side * 1.45;
      p.beam([0, -0.25, z], [6, -0.25, z], [0.34, 0.16], KIND.iron, {hold: 1});
      p.beam([0, 2.6, z], [6, 2.6, z], [0.26, 0.2], KIND.iron, {hold: 0.6});
      for (let n = 0; n < 3; n += 1) {
        p.beam([n * 2, -0.2, z], [n * 2 + 1, 2.55, z], [0.13, 0.1], KIND.iron, {hold: 0.4});
        p.beam([n * 2 + 1, 2.55, z], [n * 2 + 2, -0.2, z], [0.13, 0.1], KIND.iron, {hold: 0.2});
        p.block([n * 2 + 1, 2.45, z], [0.5, 0.36, 0.05], KIND.iron, {cuts: [1, 1, 1], rough: 0});
        p.block([n * 2 + 1, 0.2, z * 0.93], [0.1, 0.85, 0.07], KIND.iron, {band: 1, foot: -0.2, cuts: [1, 3, 1], rough: 0});
        lantern(p, n * 2 + 1, 0.62, z * 0.93, 1, -0.2);
        for (const [x, y] of [[-0.18, 2.36], [0, 2.36], [0.18, 2.36], [-0.18, 2.54], [0, 2.54], [0.18, 2.54]]) p.add(new THREE.SphereGeometry(0.025, 6, 4).translate(n * 2 + 1 + x, y, z + side * 0.03), KIND.iron);
      }
    }
    p.beam([1, 2.72, -1.45], [1, 2.72, 1.45], [0.14, 0.1], KIND.iron);
    p.beam([4, 2.72, -1.45], [4, 2.72, 1.45], [0.14, 0.1], KIND.iron);
    for (const side of [-1, 1]) p.beam([0, -0.4, side * 1.3], [0, -18, side * 2.6], [0.3, 0.3], KIND.iron, {hold: 1.4});
    for (let k = 0; k < 5; k += 1) p.beam([0, -1.5 - k * 3.2, -1.4 - k * 0.24], [0, -4.3 - k * 3.2, 1.55 + k * 0.24], [0.14, 0.1], KIND.iron, {hold: 1.2});
    return long;
  },

  // a town that lives on its bridge: narrow timbered houses on both sides, lit windows, crooked roofs
  houses(p) {
    const long = 9;
    for (let a = 0; a < 15; a += 1) for (let b = 0; b < 4; b += 1) p.block([(a + 0.5 + (b % 2) * 0.4) * (long / 15), -0.08 + p.random() * 0.03, (b - 1.5) * 0.52], [long / 15 - 0.03, 0.18, 0.49], KIND.stone, {cuts: [2, 1, 2], rough: 0.016});
    p.block([4.5, -0.5, 0], [9, 0.6, 5.4], KIND.wood, {cuts: [8, 1, 2], hold: 1.2});
    let x = 0;
    for (const side of [-1, 1]) {
      x = side > 0 ? 0 : -0.7;
      for (let n = 0; n < 3; n += 1) {
        const wide = 2.55 + p.random() * 0.45, deep = 1.5, high = 2.3 + p.random() * 1.5, z = side * (1.32 + deep / 2), at = x + wide / 2;
        const front = z - side * deep / 2;
        p.block([at, high / 2 - 0.1, z], [wide - 0.06, high, deep], KIND.plaster, {cuts: [4, 4, 2], rough: 0.02, hold: 0.7});
        for (const px of [-0.5, -0.17, 0.17, 0.5]) p.block([at + px * (wide - 0.12), high / 2 - 0.1, front], [0.12, high, 0.1], KIND.wood, {cuts: [1, 5, 1], rough: 0.012});
        for (const py of [0.02, 0.5, 1]) p.block([at, py * high - 0.1, front - side * 0.01], [wide, 0.12, 0.12], KIND.wood, {cuts: [5, 1, 1], rough: 0.012});
        p.beam([at - 0.5 * (wide - 0.2), 0.05, front], [at - 0.18 * wide, high * 0.48, front], [0.1, 0.08], KIND.wood);
        p.beam([at + 0.5 * (wide - 0.2), 0.05, front], [at + 0.18 * wide, high * 0.48, front], [0.1, 0.08], KIND.wood);
        for (const px of [-0.33, 0, 0.33]) p.block([at + px * wide, high * 0.72, front - side * 0.02], [0.42, 0.55, 0.05], KIND.pane, {cuts: [1, 1, 1], rough: 0});
        // the roof, two slopes that hang over the lane
        const rise = 1.1 + p.random() * 0.5;
        for (const slope of [-1, 1]) for (let k = 0; k < 6; k += 1) {
          const s = (k + 0.5) / 6;
          p.block([at, high - 0.1 + rise * (1 - s) + 0.05, z + slope * s * (deep / 2 + 0.28)], [wide + 0.12, 0.08, 0.27], KIND.tile, {turn: [slope * Math.atan2(rise, deep / 2 + 0.28), 0, 0], cuts: [9, 1, 1], rough: 0.02});
        }
        p.block([at + 0.6, high + rise + 0.1, z], [0.34, 1.2, 0.34], KIND.stone, {band: 1, foot: high + rise - 0.6, cuts: [1, 3, 1]});
        p.beam([at, 1.75, front], [at, 1.75, front - side * 0.42], [0.04, 0.04], KIND.iron);
        lantern(p, at, 1.52, front - side * 0.38, 0, 0, 1.2);
        x += wide + 0.02;
      }
    }
    for (let k = 0; k < 14; k += 1) p.block([0.5, -1.2 - k * 0.95, 0], [1.7, 0.93, 4.4], KIND.stone, {rough: 0.04, hold: 1.5});
    return long;
  },

  // glass plates hung on a harp of steel strings
  glass(p) {
    const long = 6;
    for (let n = 0; n < 4; n += 1) for (const b of [-0.5, 0.5]) p.block([(n + 0.5) * 1.5, -0.05, b * 1.14], [1.46, 0.09, 1.1], KIND.glass, {cuts: [2, 1, 2], rough: 0.003});
    for (let n = 0; n < 4; n += 1) p.block([n * 1.5, -0.17, 0], [0.07, 0.14, 2.6], KIND.iron, {cuts: [1, 1, 4], rough: 0, hold: 0.5});
    for (const side of [-1, 1]) {
      const z = side * 1.26;
      p.beam([0, -0.12, z], [6, -0.12, z], [0.12, 0.08], KIND.iron, {hold: 0.8});
      for (let n = 0; n < 12; n += 1) {
        p.tube([[n * 0.5 + 0.25, -0.1, z], [n * 0.5 + 0.25, 0.8, z * 1.02]], 0.011, KIND.iron, {steps: 1, sides: 5, band: 1, foot: -0.1});
        lantern(p, n * 0.5 + 0.25, 0.8, z * 1.02, 1, -0.1, 0.55);
      }
    }
    return long;
  },

  // a white bridge with a turned balustrade
  marble(p) {
    const long = 5;
    for (let n = 0; n < 5; n += 1) for (const b of [-0.5, 0.5]) p.block([n + 0.5, -0.09, b * 1.2], [0.985, 0.18, 1.185], KIND.marble, {cuts: [2, 1, 2], rough: 0.004});
    p.block([2.5, -0.34, 0], [5, 0.32, 2.9], KIND.marble, {cuts: [5, 1, 2], rough: 0.006, hold: 0.9});
    for (const side of [-1, 1]) {
      const z = side * 1.28;
      p.block([2.5, 0.06, z], [5, 0.13, 0.26], KIND.marble, {cuts: [6, 1, 1], rough: 0.004, hold: 0.5});
      for (let n = 0; n < 10; n += 1) {
        const x = n * 0.5 + 0.25;
        p.turned([x, 0.12, z], [[0.075, 0], [0.075, 0.04], [0.045, 0.07], [0.085, 0.2], [0.07, 0.3], [0.035, 0.42], [0.05, 0.47], [0.075, 0.5], [0.075, 0.54]], KIND.marble, {sides: 12, band: 1, foot: 0.12});
        lantern(p, x, 0.66, z, 1, 0.12, 0.6);
      }
      p.turned([0, 0.12, z], [[0.17, 0], [0.17, 0.85], [0.2, 0.88], [0.2, 0.94], [0.08, 0.98], [0.06, 1.05], [0.17, 1.15], [0.24, 1.32], [0.25, 1.4], [0.21, 1.42], [0.001, 1.36]], KIND.marble, {sides: 18, hold: 0.7});
    }
    for (let k = 0; k < 16; k += 1) p.block([2.5, -0.9 - k * 0.95, 0], [1.1 + k * 0.03, 0.93, 2.3], KIND.marble, {rough: 0.01, hold: 1.4});
    return long;
  },
};

// How many seconds ago the fire reached the place `x`: read from a row of times, one for each half unit of the way
export const GLSL_AGE = `
  uniform highp sampler2D uArrive; uniform float uTime, uLate;
  float ageAt(float x) {
    float at = clamp(x * 2.0, 0.0, float(textureSize(uArrive, 0).x) - 2.0); int one = int(at);
    return uTime - uLate - mix(texelFetch(uArrive, ivec2(one, 0), 0).r, texelFetch(uArrive, ivec2(one + 1, 0), 0).r, fract(at)) - min(x, 0.0) * 0.2;
  }`;

const VERTEX = `${GLSL_AGE} attribute vec3 aMiddle, aGrain; attribute vec4 aLook; attribute float aHold, aShift;
  uniform float uFalls, uFrom, uTo; uniform float uBands[64]; uniform vec3 uOffset;
  varying vec3 vAt, vNormal_, vGrain, vRest; varying float vAge, vKind, vSeed, vBand;
  float chance(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  mat3 around(vec3 axis, float angle) {
    float c = cos(angle), s = sin(angle), o = 1.0 - c;
    return mat3(o * axis.x * axis.x + c, o * axis.x * axis.y + axis.z * s, o * axis.z * axis.x - axis.y * s,
                o * axis.x * axis.y - axis.z * s, o * axis.y * axis.y + c, o * axis.y * axis.z + axis.x * s,
                o * axis.z * axis.x + axis.y * s, o * axis.y * axis.z - axis.x * s, o * axis.z * axis.z + c);
  }
  void main() {
    vec3 at = position + vec3(aShift, 0.0, 0.0), middle = aMiddle + vec3(aShift, 0.0, 0.0);
    float seed = chance(aLook.y * 91.0 + aShift * 0.73);
    // a post stands on a band of the song that stays its own: low sounds on the left, high ones on the right
    float place = mod(floor(middle.x * 1.0 + 0.01), 32.0);
    int band = int(middle.z < 0.0 ? place : 63.0 - place);
    vBand = uBands[band];
    if (aLook.z > 0.5) {
      float grow = 0.55 + vBand * 1.75;
      float isLamp = step(8.5, aLook.x) * step(aLook.x, 9.5);
      float lifted = isLamp > 0.5 ? (middle.y - 0.08 - aLook.w) * grow + aLook.w + (at.y - middle.y + 0.08) : aLook.w + (at.y - aLook.w) * grow;
      middle.y += lifted - at.y; at.y = lifted;
    }
    vAge = ageAt(middle.x) - seed * 0.35;
    float fallen = max(0.0, vAge - 0.7 - aHold * 1.1 - seed * 1.6) * uFalls;
    vec3 off = at - middle, n = normal;
    if (fallen > 0.0) {
      vec3 axis = normalize(vec3(chance(seed * 3.1) - 0.5, chance(seed * 5.7) * 0.4 - 0.2, chance(seed * 9.3) - 0.5) + 1e-4);
      mat3 r = around(axis, fallen * (0.7 + chance(seed * 7.7) * 2.2));
      off = r * off; n = r * n;
      middle += vec3((chance(seed * 2.3) - 0.35) * 1.4, 0.0, (chance(seed * 4.9) - 0.5) * 2.2) * fallen;
      middle.y -= 4.4 * fallen * fallen - 0.5 * min(fallen, 0.4);
    }
    middle.y -= 0.1 * smoothstep(0.2, 2.0, vAge) * uFalls;                    // it sags before it breaks
    at = middle + off + uOffset;
    vAt = at; vNormal_ = n; vGrain = aGrain; vRest = position + vec3(aShift, 0.0, 0.0); vKind = aLook.x; vSeed = seed;
    bool gone = middle.y < -40.0 || aMiddle.x + aShift < uFrom || aMiddle.x + aShift > uTo;
    gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
  }`;

const FRAGMENT = `${GLSL_NOISE} ${GLSL_LIGHT}
  uniform vec3 uHareAt; uniform float uHareGlow, uWet, uLampGlow;
  varying vec3 vAt, vNormal_, vGrain, vRest; varying float vAge, vKind, vSeed, vBand;
  void main() {
    vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt);
    float dist = distance(cameraPosition, vAt), near = 1.0 - smoothstep(6.0, 26.0, dist);
    int kind = int(vKind + 0.5);
    vec3 g = vGrain + vSeed * 17.0, albedo = vec3(0.2); float gloss = 0.05, sharp = 20.0, height = 0.0, through = 0.0;
    float broad = fbm(vRest * 1.7), fine = noise(g * 26.0);
    vec3 shine = vec3(0.0);
    if (kind == 0) {                                                             // weathered wood: long grain, knots, splits
      float rings = noise(vec3(g.x * 1.1, g.y * 24.0, g.z * 24.0) + noise(g * vec3(1.6, 5.0, 5.0)) * 2.2);
      float line = noise(vec3(g.x * 3.0, g.y * 90.0, g.z * 90.0));
      float split = smoothstep(0.7, 0.78, noise(vec3(g.x * 0.9, g.y * 17.0, g.z * 17.0) + 5.0));
      albedo = mix(vec3(0.17, 0.115, 0.075), vec3(0.34, 0.27, 0.2), rings) * (0.7 + 0.5 * line * near + 0.2) * (0.75 + 0.45 * vSeed);
      albedo = mix(albedo, vec3(0.27, 0.27, 0.26), broad * 0.45) * (1.0 - split * 0.75);
      height = rings * 0.6 + line * 0.3 - split;
    } else if (kind == 1) {
      float twist = sin(g.x * 70.0 + atan(g.y, g.z) * 2.0);
      albedo = vec3(0.3, 0.22, 0.13) * (0.7 + 0.35 * twist) * (0.7 + fine * 0.5); height = twist * 0.5;
    } else if (kind == 2) {
      float grit = noise(g * 58.0), pit = smoothstep(0.62, 0.8, noise(g * 13.0));
      albedo = mix(vec3(0.2, 0.19, 0.175), vec3(0.36, 0.33, 0.29), broad) * (0.7 + grit * 0.35 * near + vSeed * 0.3) * (1.0 - pit * 0.35);
      albedo = mix(albedo, vec3(0.1, 0.13, 0.05), smoothstep(0.52, 0.74, noise(vRest * 2.3 + 9.0)) * smoothstep(0.1, 0.8, n.y + 0.35) * 0.65);     // moss where rain stays
      height = grit * 0.35 - pit + broad;
    } else if (kind == 3) {
      float rust = smoothstep(0.42, 0.62, noise(vRest * 4.0) * 0.6 + noise(vRest * 17.0) * 0.4);
      albedo = mix(vec3(0.06, 0.068, 0.075), vec3(0.24, 0.09, 0.035), rust) * (0.7 + fine * 0.5);
      gloss = mix(0.55, 0.06, rust); sharp = 40.0; height = rust * 0.5 + fine * 0.2;
    } else if (kind == 4) {
      float stain = fbm(vRest * vec3(1.5, 0.5, 1.5));
      albedo = mix(mix(vec3(0.5, 0.42, 0.3), vec3(0.42, 0.24, 0.16), step(0.5, fract(vSeed * 3.7))), vec3(0.2, 0.17, 0.14), stain * 0.6) * (0.75 + fine * 0.3);
      albedo *= 1.0 - 0.6 * smoothstep(0.66, 0.7, noise(vRest * 2.7 + 3.0)); height = stain + fine * 0.3;
    } else if (kind == 5) {
      float tile = floor(vRest.x * 5.0), round_ = abs(fract(vRest.x * 5.0) - 0.5);
      albedo = mix(vec3(0.3, 0.11, 0.06), vec3(0.2, 0.12, 0.09), fract(sin(tile * 7.1 + vSeed * 40.0) * 43.7)) * (0.55 + 0.9 * (0.5 - round_)) * (0.8 + broad * 0.4);
      height = -round_ * 2.0;
    } else if (kind == 6) {
      albedo = vec3(0.05, 0.11, 0.12); gloss = 1.6; sharp = 260.0; through = 0.75;
    } else if (kind == 7) {
      float vein = smoothstep(0.05, 0.0, abs(fbm(vRest * 1.9 + fbm(vRest * 3.0) * 1.2) - 0.5));
      albedo = mix(vec3(0.33, 0.325, 0.32), vec3(0.13, 0.135, 0.155), vein * 0.75) * (0.85 + broad * 0.2); gloss = 0.35; sharp = 50.0;
    } else if (kind == 8) {
      float bark = noise(vec3(g.x * 2.4, g.y * 15.0, g.z * 15.0) + noise(g * 4.0) * 1.7);
      albedo = mix(vec3(0.05, 0.036, 0.026), vec3(0.23, 0.17, 0.12), bark); height = bark * 2.0;
      albedo = mix(albedo, vec3(0.1, 0.15, 0.035) * (0.6 + fine * 0.9), smoothstep(0.35, 0.8, n.y + broad * 0.6 - 0.2));
    } else if (kind == 11) {
      vec2 pane = abs(fract(vec2(vGrain.x, vGrain.y + vGrain.z) * 5.2) - 0.5);
      float lead = smoothstep(0.42, 0.47, max(pane.x, pane.y));
      albedo = mix(vec3(0.05), vec3(0.02), lead); gloss = 0.6; sharp = 90.0;
      shine = vec3(1.0, 0.55, 0.2) * (1.0 - lead) * step(0.35, vSeed) * (0.35 + 0.5 * noise(vRest * 2.0)) * (0.7 + 0.5 * vBand);
    }
    { // the bump of its surface, near the eye only
      vec3 sx = dFdx(vAt), sy = dFdy(vAt), r1 = cross(sy, n), r2 = cross(n, sx);
      float det = dot(sx, r1);
      n = normalize(abs(det) * n - sign(det) * (dFdx(height) * r1 + dFdy(height) * r2) * 0.012 * near + 1e-6 * n);
    }
    float key = max(dot(n, uKeyDir), 0.0), fire = smoothstep(-0.35, 1.0, dot(n, uFireDir));
    float closeToFire = exp(vAge * 0.5) * step(vAge, 0.0) + step(0.0, vAge);
    vec3 light = uKeyCol * key * 1.8 + uFireCol * fire * (0.05 + 0.4 * closeToFire) + mix(uLandCol, uSkyCol, n.y * 0.5 + 0.5) * 1.25;
    // the hare's own embers light what it runs on, and its body keeps the sky from the boards under it
    vec3 toHare = uHareAt - vAt; float far2 = dot(toHare, toHare);
    light += vec3(1.0, 0.33, 0.07) * uHareGlow * max(dot(n, normalize(toHare)), 0.0) / (0.35 + far2 * 1.7);
    vec2 under = (vAt.xz - uHareAt.xz) / vec2(0.75, 0.27);
    light *= 1.0 - 0.72 * exp(-dot(under, under)) * smoothstep(0.55, 0.0, abs(vAt.y)) * step(vAge, 0.4);
    albedo *= 1.0 - 0.35 * uWet; gloss += uWet * 0.35 * smoothstep(0.2, 0.9, n.y);
    vec3 colour = albedo * light + shine;
    vec3 mirror = reflect(-view, n); float glance = pow(1.0 - max(dot(n, view), 0.0), 4.0);
    colour += (uKeyCol * pow(max(dot(mirror, uKeyDir), 0.0), sharp) + uFireCol * pow(max(dot(mirror, uFireDir), 0.0), sharp) * closeToFire) * gloss;
    colour += mix(uHazeBehind, uHazeAhead, smoothstep(-0.6, 0.6, mirror.x)) * smoothstep(-0.2, 0.3, mirror.y) * (0.04 + glance) * gloss * 0.7;
    if (kind == 9 && dist < 1.5) discard;                                        // no glass stands right before the eye
    if (kind == 9) {                                                          // a small glass with a flame in it, as bright as its band
      float inside = pow(max(dot(n, view), 0.0), 2.5);
      colour = vec3(0.02, 0.03, 0.035) + uHazeAhead * glance * 0.6 * smoothstep(2.6, 5.0, dist) + mix(vec3(1.0, 0.3, 0.05), vec3(1.0, 0.72, 0.36), inside) * (0.12 + inside) * (0.1 + vBand * vBand * 4.2) * uLampGlow;
    }

    // fire: a bright seam that eats its way over the piece, behind it black char with cracks that glow and slowly go out
    if (vAge > -0.4) {
      float eaten = vAge * 1.5 - fbm(vRest * 3.4 + 2.0) * 1.3;
      float seam = exp(-pow((eaten + 0.05) * 5.0, 2.0)), burnt = smoothstep(-0.05, 0.18, eaten);
      vec3 cell = g * vec3(3.2, 7.0, 7.0);
      float crack = smoothstep(0.11, 0.0, abs(noise(cell) - 0.5)) * 0.7 + smoothstep(0.075, 0.0, abs(noise(cell * 2.7 + 3.0) - 0.5)) * 0.6;
      crack = mix(0.16, crack, smoothstep(34.0, 9.0, dist));                     // from afar the cracks run into one dull glow
      float live = exp(-max(vAge - 0.6, 0.0) * 0.55) * (0.65 + 0.35 * noise(vec3(vRest.xz * 3.0, uTime * 3.0))) * (0.8 + 0.5 * uKick);
      vec3 charred = vec3(0.013, 0.011, 0.011) * light * 1.3 + vec3(1.0, 0.24, 0.035) * crack * live * 1.9 + vec3(1.0, 0.13, 0.02) * live * 0.09;
      colour = mix(colour, charred, burnt * (kind == 9 ? 0.0 : 1.0));
      colour += mix(vec3(1.0, 0.3, 0.04), vec3(1.0, 0.72, 0.3), seam) * seam * 2.6;
      through *= 1.0 - burnt;
    }
    gl_FragColor = vec4(hazed(colour, vAt), 1.0 - through * (1.0 - glance));
  }`;

/** All bridges, one shown at a time: `show(name, {x, front, pace})` puts its lengths round the place `x`. */
export function buildBridges(light, {only = null} = {}) {
  const shared = {uFront: {value: -1e4}, uArrive: {value: null}, uLate: {value: 0.3}, uFalls: {value: 1}, uFrom: {value: -1e5}, uTo: {value: 1e5}, uBands: {value: new Float32Array(64)},
    uHareAt: {value: new THREE.Vector3()}, uHareGlow: {value: 1}, uWet: {value: 0}, uLampGlow: {value: 1}};
  const group = new THREE.Group(), byName = {};
  Object.entries(BUILDERS).forEach(([name, build], number) => {
    if (only && !only.includes(name)) return;
    const pieces = new Pieces(number * 31 + 7), long = build(pieces);
    const merged = pieces.build();
    const makeOne = (offset, lengths) => {
      const geometry = new THREE.InstancedBufferGeometry();
      for (const [key, attribute] of Object.entries(merged.attributes)) geometry.setAttribute(key, attribute);
      const shift = new THREE.InstancedBufferAttribute(new Float32Array(lengths), 1);
      geometry.setAttribute("aShift", shift);
      geometry.instanceCount = lengths;
      const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...light, ...shared, uOffset: {value: offset}}, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: name === "glass", side: THREE.DoubleSide}));
      mesh.frustumCulled = false;
      mesh.put = (x, behind) => {
        const first = Math.floor(x / long) - behind;
        for (let n = 0; n < lengths; n += 1) shift.array[n] = (first + n) * long;
        shift.needsUpdate = true;
      };
      return mesh;
    };
    byName[name] = {long, makeOne, mesh: makeOne(new THREE.Vector3(), LENGTHS)};
    byName[name].mesh.visible = false;
    group.add(byName[name].mesh);
  });
  return Object.assign(group, {shared, byName, names: Object.keys(byName), show(name, x) {
    for (const [one, {mesh, long}] of Object.entries(byName)) {
      mesh.visible = one === name;
      if (mesh.visible) mesh.put(x, Math.ceil(34 / long));
    }
  }});
}
