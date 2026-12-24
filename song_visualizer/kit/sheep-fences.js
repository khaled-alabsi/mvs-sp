// The fences of the effect `sheep`, one kind for each land. Each has 64 parts across the middle whose heights follow the
// 64 bands of the song, so the fence is the equalizer the flock jumps over. A fence builds itself: its parts fly up from
// the ground on the snares. The fence runs along x at z = 0.
import * as THREE from "three";
import {SURFACE, buildBlock, buildLeaf, buildLump, buildPale, buildPost} from "./sheep-props.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

export const PARTS = 64, ALL = 112, GAP = 0.18;
export const partX = (n) => (n - (ALL - 1) / 2) * GAP;
// which band a part follows: the low ones in the middle, mirrored to both sides
const bandOf = (n) => Math.min(1, Math.abs(partX(n)) / (PARTS / 2 * GAP));

export const FENCE_HIGH = {planks: 0.48, picket: 0.55, hedge: 0.62, wire: 0.68, stone: 0.66, signs: 0.8, scaffold: 0.92, house: 3.2, cloud: 0.66, endless: 14, tower: 5.2};

// How high the part `n` of a fence of `top` stands now: from a quarter of its height to 1.6 times it, by its band.
// The two walls that reach out of the picture move less.
export function partHigh(song, top, t, n) {
  const level = clamp(song.bandAt(t, bandOf(n)) * 1.3) ** 1.25;
  return top * (top > 3 ? 0.7 + 0.5 * level : 0.25 + 1.35 * level);
}

export function buildFences(props, song, snares) {
  const random = buildRandom(77);
  const jitter = Array.from({length: ALL * 12}, () => random() - 0.5);
  const group = new THREE.Group();
  const pale = props.row(buildPale(), SURFACE.wood, ALL * 2);
  const painted = props.row(buildPale(), SURFACE.paint, ALL);
  const rail = props.row(buildBlock(), SURFACE.wood, ALL * 3);
  const post = props.row(buildPost(), SURFACE.wood, ALL * 2);
  // a hewn stone: a box with its corners rubbed off, no face quite flat
  const hewn = new THREE.BoxGeometry(2, 2, 2, 5, 5, 5);
  const corner = new THREE.Vector3();
  for (let n = 0; n < hewn.attributes.position.count; n += 1) {
    corner.fromBufferAttribute(hewn.attributes.position, n);
    const rough = 1 + 0.07 * Math.sin(corner.x * 5 + corner.y * 3) * Math.sin(corner.z * 4 + corner.y * 7);
    corner.lerp(corner.clone().normalize().multiplyScalar(1.3), 0.28).multiplyScalar(rough);
    hewn.attributes.position.setXYZ(n, corner.x, corner.y, corner.z);
  }
  hewn.computeVertexNormals();
  const stone = props.row(hewn, SURFACE.stone, ALL * 9);
  const leaf = props.row(buildLeaf(), SURFACE.leaf, ALL * 70);
  const clump = props.row(buildLump(9, 0.45, 3), SURFACE.leaf, ALL * 5);
  const flower = props.row(buildLump(3, 0.6, 1), SURFACE.paint, ALL * 8);
  const wire = props.row(new THREE.CylinderGeometry(0.5, 0.5, 1, 6).rotateZ(Math.PI / 2), SURFACE.metal, ALL * 4);
  const sign = props.row(buildBlock(), SURFACE.sign, ALL * 3);
  const pipe = props.row(new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0), SURFACE.metal, ALL * 3);
  const rows = [pale, painted, rail, post, stone, leaf, clump, flower, wire, sign, pipe];
  group.add(...rows);

  // the snare on which the column `n` of a fence that starts at `from` arrives: the middle first, eight a hit
  const arrives = (from, n) => {
    const order = Math.floor(Math.abs(n - (ALL - 1) / 2) / 7);
    const first = snares.findIndex((hit) => hit.t >= from);
    return first < 0 ? from : snares[Math.min(snares.length - 1, first + order)].t;
  };

  /** `kind` one of FENCE_HIGH; `from` when it starts to build (null: it stands); `grown` when its top row arrives */
  group.draw = (kind, t, {from = null, grown = null, kick = 0, top = FENCE_HIGH[kind], wide = ALL} = {}) => {
    const used = new Map(rows.map((one) => [one, 0]));
    const put = (one, at, scale, turn, hex, glow) => {
      const n = used.get(one);
      if (n >= one.instanceMatrix.count) return;
      one.put(n, at, scale, turn, hex, glow);
      used.set(one, n + 1);
    };
    const skip = Math.round((ALL - wide) / 2);
    for (let n = skip; n < ALL - skip; n += 1) {
      const born = from === null ? 1 : smooth(0, 0.34, t - arrives(from, n));
      if (born <= 0) continue;
      const rise = from === null ? 0 : (1 - born) ** 2;
      const high = partHigh(song, top, t, n) * (grown !== null && t < arrives(grown, n) + 0.2 ? 0.8 : 1);
      const x = partX(n), a = jitter[n * 7], b = jitter[n * 7 + 1], c = jitter[n * 7 + 2];
      const y = -rise * (1.2 + a) + Math.sin(born * Math.PI) * 0.25;
      // a long part only turns a little as it rises, so that no two of them ever stand across each other
      const turns = Math.min(1, 0.3 / top);
      const spin = [rise * 3 * a * turns, rise * 4 * b, rise * 5 * c * turns];
      const lit = clamp((high / top - 0.4) / 1.1);
      const glow = lit * lit * 0.09 + kick * lit * 0.06;
      if (kind === "planks" || kind === "house" || kind === "endless" || kind === "tower") {
        put(pale, [x + a * 0.02, y, b * 0.03], [GAP * (0.78 + c * 0.14), high, 0.05], [spin[0] + b * 0.03, spin[1] + c * 0.2, spin[2] + a * 0.07], 0x8a6a48, glow);
        const heights = kind === "planks" ? [0.28] : kind === "endless" ? [0.03, 0.09] : Array.from({length: Math.ceil(top / 0.9)}, (_, k) => (k + 0.4) * 0.9 / top);
        for (const share of heights) {
          if (share * top < high * 0.92) put(rail, [x, y + share * top * (kind === "planks" ? 0.8 : 0.82), -0.06], [GAP * 1.04, kind === "planks" ? 0.05 : 0.11, 0.035], [spin[0], spin[1], spin[2]], 0x5a422c, 0);
        }
        if (n % 9 === 0) put(post, [x + GAP / 2, y, -0.1], [0.09, Math.min(top * 0.8, high), 0.09], spin, 0x55402c, 0);
      } else if (kind === "picket" || kind === "cloud") {
        put(painted, [x, y, 0], [GAP * 0.6, high, 0.045], [spin[0], spin[1], spin[2] + a * 0.03], 0xb9c4cc, glow);
        for (const share of [0.22, 0.46]) put(rail, [x, y + top * share, -0.05], [GAP * 1.04, 0.045, 0.03], spin, 0x8c96a0, 0);
        if (kind === "picket" && (n * 7) % 11 < 4) {
          for (let k = 0; k < 6; k += 1) {
            const j = jitter[n * 7 + k], i = jitter[n * 5 + k + 3];
            put(leaf, [x + j * 0.19, y + 0.09 + i * 0.1 + k * 0.012, 0.09 + j * i * 0.1], [0.11, 0.13, 0.11], [i * 2.4, j * 4, i * j * 6], 0x1f5a2c, 0);
          }
          for (let k = 0; k < 5; k += 1) {
            const j = jitter[n * 3 + k], i = jitter[n * 11 + k];
            put(flower, [x + j * 0.14, y + 0.23 + i * 0.06 + kick * 0.008, 0.13 + j * 0.04], [0.026, 0.022, 0.026], [i * 6, j * 6, 0], k % 2 ? 0xc8202c : 0xe0404a, 0.1);
          }
        }
      } else if (kind === "hedge") {
        for (let k = 0; k < 5 && k * 0.2 < high; k += 1) {
          const j = jitter[n * 7 + k], i = jitter[n * 5 + k + 1];
          put(clump, [x + j * 0.05, y + Math.min(high - 0.1, 0.1 + k * 0.2), i * 0.06], [0.13, 0.13, 0.19], [j * 6, i * 6, 0], 0x13361f, 0);
        }
        for (let k = 0; k < 66; k += 1) {
          const j = jitter[(n * 13 + k * 7) % jitter.length], i = jitter[(n * 3 + k * 11 + 5) % jitter.length], m = jitter[(n * 17 + k * 5 + 9) % jitter.length];
          const high_ = (k / 66 + j * 0.02) * high;
          put(leaf, [x + i * 0.2, y + high_, Math.sign(m) * (0.14 + Math.abs(m) * 0.12) * (high_ > high - 0.12 ? 0.5 : 1)], [0.07, 0.07, 0.07], [j * 3, i * 6, m * 6], k % 5 ? 0x2a6a3a : 0x3f8244, glow * 0.6);
        }
      } else if (kind === "wire") {
        if (n % 2 === 0) put(post, [x, y, 0], [0.13, high + 0.04, 0.13], [spin[0] + b * 0.05, spin[1], spin[2] + a * 0.05], 0x8a6a46, glow * 1.6);
        const next = partHigh(song, top, t, Math.min(ALL - 1, n + 1)) * 1;
        for (const share of [0.99, 0.7, 0.42]) {
          const one = high * share, two = next * share;
          // where the fence stands low, only its top wire is left, so that the wires never lie on each other
          if (share < 0.9 && one < 0.45) continue;
          put(wire, [x + GAP / 2, y + (one + two) / 2, 0.06], [Math.hypot(GAP, two - one), 0.022, 0.022], [0, 0, Math.atan2(two - one, GAP)], 0x93a6ba, glow * 0.5);
          if ((n * 5 + Math.round(share * 10)) % 7 === 0) put(wire, [x, y + one, 0.06], [0.1, 0.018, 0.018], [0, 0, 0.9], 0x93a6ba, 0);
        }
      } else if (kind === "stone") {
        let at = 0;
        for (let k = 0; at < high && k < 9; k += 1) {
          const j = jitter[(n * 9 + k * 7) % jitter.length], i = jitter[(n * 4 + k * 13 + 2) % jitter.length];
          const tall = Math.min(0.13 + j * 0.05, high - at + 0.03);
          // each stone over two parts of the fence, the courses set off against each other
          if (n % 2 === k % 2) put(stone, [x + GAP / 2 + i * 0.02, y + at + tall / 2, j * 0.02], [GAP * 0.94 + i * 0.02, tall * 0.47, 0.11 + j * 0.02], [j * 0.05, i * 0.12, i * 0.05], (k + n) % 3 ? 0x77777c : 0x8a7e70, at + tall >= high ? glow : 0);
          at += tall;
        }
      } else if (kind === "signs") {
        if (n % 3) continue;
        const column = n / 3;
        const tall = high;
        put(post, [x, y, -0.035], [0.055, tall - 0.08, 0.055], spin, 0x66503a, 0);
        let at = Math.max(tall - 0.2, 0.14);
        for (let k = 0; k < 4 && at > 0.1; k += 1) {
          const j = jitter[column * 5 + k], i = jitter[column * 3 + k + 40];
          put(sign, [x + i * 0.05, y + at, k * 0.018], [0.5 + j * 0.06, 0.31 + j * 0.03, 0.035], [spin[0], spin[1] + i * 0.2, spin[2] + j * 0.22], 0xcfcfcf, glow * 0.25);
          at -= 0.34;
        }
      } else if (kind === "scaffold") {
        if (n % 4 === 0) {
          put(pipe, [x, y, 0.12], [0.11, high + 0.14, 0.11], spin, 0xb4c2d0, glow + 0.04);
          put(pipe, [x, y, -0.3], [0.09, high, 0.09], spin, 0x7a8694, 0);
          for (let k = 0.5; k < high; k += 0.5) put(pipe, [x, y + k, -0.3], [0.06, 0.42, 0.06], [Math.PI / 2, 0, 0], 0x7a8694, 0);
          if (n % 8 === 0) put(pipe, [x, y + 0.05, 0.12], [0.06, Math.hypot(GAP * 4, high * 0.8), 0.06], [0, 0, -Math.atan2(GAP * 4, high * 0.8)], 0xb4c2d0, 0);
        }
        for (let k = 0.5; k < high - 0.2; k += 0.5) put(rail, [x, y + k + 0.03, -0.09], [GAP * 1.02, 0.07, 0.34], spin, 0x8a6a42, 0);
        put(rail, [x, y + high, -0.09], [GAP * 1.02, 0.1, 0.36], spin, 0x93703f, glow);
      }
    }
    for (const one of rows) {
      one.count = used.get(one);
      one.show();
    }
  };
  return group;
}

export {bandOf, mix};
