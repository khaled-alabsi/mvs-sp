// The garden's plants, drawn anew for any moment from how far each has grown. Stems, leaves and bark go into one writer, the sheets of
// living flame into another, so every kind of plant shares two materials and can be copied across the garden.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };

// A growing store of triangles. Every vertex has a place, a normal, a colour, a light of its own and two coordinates along its shape
export class Shapes {
  constructor(most) {
    const geometry = new THREE.BufferGeometry();
    const attribute = (name, size) => {
      const value = new THREE.BufferAttribute(new Float32Array(most * size), size).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, value);
      return value.array;
    };
    this.place = attribute("position", 3);
    this.normal = attribute("normal", 3);
    this.colour = attribute("color", 3);
    this.glow = attribute("glow", 1);
    this.along = attribute("along", 2);
    this.list = new Uint32Array(most * 6);
    geometry.setIndex(new THREE.BufferAttribute(this.list, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry = geometry;
    this.most = most;
    this.clear();
  }

  clear() { this.points = 0; this.corners = 0; }

  point(p, n, colour, glow, u, v) {
    const at = this.points;
    if (at >= this.most) return at - 1;
    this.place.set([p.x, p.y, p.z], at * 3);
    this.normal.set([n.x, n.y, n.z], at * 3);
    this.colour.set([colour.r, colour.g, colour.b], at * 3);
    this.glow[at] = glow;
    this.along.set([u, v], at * 2);
    this.points += 1;
    return at;
  }

  quad(a, b, c, d) {
    if (this.corners + 6 > this.list.length) return;
    this.list.set([a, b, c, b, d, c], this.corners);
    this.corners += 6;
  }

  finish() {
    for (const name of ["position", "normal", "color", "glow", "along"]) this.geometry.attributes[name].needsUpdate = true;
    this.geometry.index.needsUpdate = true;
    this.geometry.setDrawRange(0, this.corners);
  }

  // A round stem through `spine` points; `radius` by the share of the way
  tube(spine, radius, colour, {sides = 6, glow = () => 0, ridge = 0} = {}) {
    const start = this.points, side = V(), other = V(), way = V(), n = V(), p = V();
    let last = null;
    spine.forEach((point, step) => {
      const share = step / (spine.length - 1);
      way.subVectors(spine[Math.min(step + 1, spine.length - 1)], spine[Math.max(step - 1, 0)]).normalize();
      if (!last) side.set(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0); else side.copy(last);
      side.addScaledVector(way, -side.dot(way)).normalize();
      last = side.clone();
      other.crossVectors(way, side);
      const thick = radius(share);
      for (let around = 0; around <= sides; around += 1) {
        const turn = around / sides * 6.2832;
        n.copy(side).multiplyScalar(Math.cos(turn)).addScaledVector(other, Math.sin(turn));
        const rough = 1 + ridge * (hash(around % sides + step * 7.1) - 0.5);
        this.point(p.copy(point).addScaledVector(n, thick * rough), n, colour, glow(share), around / sides, share);
      }
    });
    for (let step = 0; step < spine.length - 1; step += 1) {
      for (let around = 0; around < sides; around += 1) {
        const a = start + step * (sides + 1) + around;
        this.quad(a, a + 1, a + sides + 1, a + sides + 2);
      }
    }
  }

  // A thin sheet: `at(u, v, into)` gives the place for u along 0..1 and v across -1..1
  sheet(rows, cols, at, colour, glow = () => 0) {
    const grid = [];
    for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) grid.push(at(i / rows, j / cols * 2 - 1, V()));
    const start = this.points, width = cols + 1, a = V(), b = V(), n = V();
    for (let i = 0; i <= rows; i += 1) {
      for (let j = 0; j <= cols; j += 1) {
        a.subVectors(grid[Math.min(i + 1, rows) * width + j], grid[Math.max(i - 1, 0) * width + j]);
        b.subVectors(grid[i * width + Math.min(j + 1, cols)], grid[i * width + Math.max(j - 1, 0)]);
        n.crossVectors(b, a).normalize();
        if (!Number.isFinite(n.x) || n.lengthSq() < 0.5) n.set(0, 1, 0);
        this.point(grid[i * width + j], n, colour, glow(i / rows, j / cols * 2 - 1), i / rows, j / cols * 2 - 1);
      }
    }
    for (let i = 0; i < rows; i += 1) for (let j = 0; j < cols; j += 1) { const q = start + i * width + j; this.quad(q, q + 1, q + width, q + width + 1); }
  }
}

const STEM = new THREE.Color(0x1d4a32), LEAF = new THREE.Color(0x1f5c3c), VEIN = new THREE.Color(0xd09040), DARK = new THREE.Color(0x14241c);
const CAP = new THREE.Color(0x3a2350), GILL = new THREE.Color(0xffa040), HAIR = new THREE.Color(0x8fb8a0), DEW = new THREE.Color(0xbfe4ff);
const BARK = new THREE.Color(0x332418), ROOT = new THREE.Color(0x102a20);

const curve = (a, b, c, share) => V().copy(a).multiplyScalar((1 - share) ** 2).addScaledVector(b, 2 * share * (1 - share)).addScaledVector(c, share * share);
const spineOf = (a, b, c, reach, steps = 14) => Array.from({length: steps + 1}, (_, step) => curve(a, b, c, step / steps * reach));

// A long leaf with a raised middle vein, unfolding as `open` grows
function leaf(flesh, root, turn, length, wide, open, sway) {
  if (open <= 0.02) return;
  const out = V(Math.cos(turn), 0, Math.sin(turn)), side = V(-out.z, 0, out.x);
  const lift = mix(1.45, 0.55, open), size = length * smooth(0, 0.8, open);
  const at = (u, v, into) => {
    const bend = lift - u * u * 1.5 * open + sway * u;
    into.copy(root).addScaledVector(out, Math.cos(lift - u * 0.55 * open) * size * u);
    into.y += Math.sin(bend) * size * u;
    const across = wide * Math.sin(Math.PI * Math.min(0.98, u * 0.92 + 0.04)) * (0.3 + 0.7 * open);
    into.addScaledVector(side, v * across);
    into.y += (Math.abs(v) - 0.35) * across * 0.6 + Math.sin(u * 23 + v * 3) * across * 0.05;
    return into;
  };
  flesh.sheet(12, 6, at, LEAF, (u, v) => (Math.abs(v) < 0.1 ? 0.22 : Math.abs(((u * 7 - Math.abs(v) * 1.6) % 1) - 0.5) < 0.09 ? 0.07 : 0));
}

// A ring of petals of flame round `heart`. `open` from a closed bud to a wide flower
function petals(flame, heart, axis, count, length, wide, open, {closed = 0.12, spread = 1.25, cup = 0.55, turn = 0, curl = 0.35, shade = 0} = {}) {
  const up = axis.clone().normalize();
  const first = V(Math.abs(up.y) > 0.9 ? 1 : 0, Math.abs(up.y) > 0.9 ? 0 : 1, 0).addScaledVector(up, -first0(up)).normalize();
  const second = V().crossVectors(up, first);
  for (let number = 0; number < count; number += 1) {
    const round = turn + number / count * 6.2832;
    const out = first.clone().multiplyScalar(Math.cos(round)).addScaledVector(second, Math.sin(round));
    const side = V().crossVectors(up, out);
    const lean = mix(closed, spread, open) * (number % 2 ? 1 : 0.86);
    const spine = [heart.clone()];
    const steps = 12, piece = length / steps;
    for (let step = 1; step <= steps; step += 1) {
      const share = step / steps;
      const angle = lean * (0.55 + share * 0.75) - (1 - open) * share * share * 1.3 + curl * open * share ** 3;
      spine.push(spine[step - 1].clone().addScaledVector(up, Math.cos(angle) * piece).addScaledVector(out, Math.sin(angle) * piece));
    }
    flame.sheet(steps, 7, (u, v, into) => {
      const place = u * steps, low = Math.min(steps - 1, Math.floor(place));
      into.lerpVectors(spine[low], spine[low + 1], place - low);
      const across = wide * Math.pow(Math.sin(Math.PI * clamp(u * 0.86 + 0.06)), 0.8) * mix(0.75, 1, open);
      into.addScaledVector(side, v * across).addScaledVector(out, (v * v - 0.4) * across * cup * (1.3 - open));
      return into;
    }, {r: shade, g: hash(number + turn * 3), b: 0});
  }
}
const first0 = (up) => (Math.abs(up.y) > 0.9 ? up.x : up.y);

const hairs = (flesh, spine, radius, count, seed) => {
  for (let number = 0; number < count; number += 1) {
    const place = 1 + Math.floor(hash(seed + number) * (spine.length - 2));
    const turn = hash(seed + number + 50) * 6.28;
    const out = V(Math.cos(turn), 0.5, Math.sin(turn)).normalize();
    const root = spine[place].clone().addScaledVector(out, radius * 0.7);
    flesh.tube([root, root.clone().addScaledVector(out, radius * 2.2)], (share) => radius * 0.09 * (1 - share * 0.8), HAIR, {sides: 3, glow: (share) => share * 0.5});
  }
};

const drop = (flesh, at, radius) => flesh.sheet(5, 8, (u, v, into) => into.set(Math.sin(u * 3.1416) * Math.cos(v * 3.1416) * radius,
  -Math.cos(u * 3.1416) * radius * 1.15, Math.sin(u * 3.1416) * Math.sin(v * 3.1416) * radius).add(at), DEW, () => 0.75);

// Each kind: (flesh, flame, grow 0..1, t, seed). A plant stands at the origin and is about 1 unit of its `HEIGHT` tall
export const PLANTS = {
  lily(flesh, flame, grow, t, seed) {
    const tall = 10, reach = smooth(0, 0.62, grow);
    const sway = Math.sin(t * 0.55 + seed) * 0.35;
    const spine = spineOf(V(), V(1.3, tall * 0.55, 0), V(sway + 0.4, tall, sway * 0.6), Math.max(0.02, reach));
    flesh.tube(spine, (share) => mix(0.24, 0.11, share) * (0.5 + 0.5 * reach), STEM, {sides: 7, ridge: 0.14});
    hairs(flesh, spine, 0.2, 14, seed);
    for (let number = 0; number < 4; number += 1) {
      leaf(flesh, curve(V(), V(1.3, tall * 0.55, 0), V(0.4, tall, 0), Math.min(reach, 0.08 + number * 0.14)), seed + number * 2.4, 4.6 - number * 0.6, 0.75 - number * 0.08,
           smooth(0.1 + number * 0.1, 0.55 + number * 0.1, grow), Math.sin(t * 0.7 + number) * 0.06);
    }
    const head = spine.at(-1), axis = V().subVectors(head, spine.at(-3)).normalize().add(V(0.25, 0, 0.55));
    const bud = smooth(0.45, 0.68, grow), open = smooth(0.66, 1, grow);
    if (bud <= 0) return head;
    petals(flame, head, axis, 6, 3.4 * bud, 0.85 * bud, open, {spread: 1.0, curl: 0.9, turn: seed});
    for (let number = 0; number < 5; number += 1) {
      const turn = number * 1.26 + seed;
      const tip = head.clone().addScaledVector(axis.clone().normalize(), 1.9 * open).add(V(Math.cos(turn) * 0.6 * open, 0, Math.sin(turn) * 0.6 * open));
      flesh.tube([head.clone(), head.clone().lerp(tip, 0.6).add(V(0, 0.15, 0)), tip], () => 0.03, VEIN, {sides: 3, glow: () => 0.5});
      if (open > 0.5) drop(flesh, tip, 0.11 * open);
    }
    return head;
  },

  poppy(flesh, flame, grow, t, seed) {
    const tall = 7, reach = smooth(0, 0.6, grow);
    const sway = Math.sin(t * 0.8 + seed) * 0.3;
    const nod = 1 - smooth(0.5, 0.72, grow);
    const spine = spineOf(V(), V(-0.9, tall * 0.6, 0.4), V(sway - 0.2 + nod * 1.6, tall * (1 - nod * 0.14), 0), Math.max(0.02, reach));
    flesh.tube(spine, (share) => mix(0.13, 0.07, share), STEM, {sides: 6});
    hairs(flesh, spine, 0.11, 34, seed + 9);
    for (let number = 0; number < 3; number += 1) leaf(flesh, V(0, 0.3 + number * 0.5, 0), seed + number * 2.1, 2.6, 0.55, smooth(0.08 * number, 0.45 + 0.08 * number, grow), 0);
    const head = spine.at(-1), axis = V().subVectors(head, spine.at(-3)).normalize().add(V(0, 0.2, 0.45));
    const bud = smooth(0.42, 0.66, grow), open = smooth(0.66, 1, grow);
    if (bud <= 0) return head;
    petals(flame, head, axis, 5, 2.1 * bud, 1.35 * bud, open, {spread: 1.2, cup: 0.8, curl: -0.3, turn: seed, shade: 0.5});
    flesh.tube([head, head.clone().addScaledVector(axis.clone().normalize(), 0.45 * bud)], (share) => 0.3 * bud * (1 - share * 0.5), DARK, {sides: 8});
    for (let number = 0; number < 16; number += 1) {
      const turn = number / 16 * 6.28;
      const tip = head.clone().add(V(Math.cos(turn) * 0.55 * open, 0.45 + 0.2 * hash(number), Math.sin(turn) * 0.55 * open));
      flesh.tube([head, tip], () => 0.022, VEIN, {sides: 3, glow: (share) => share * 1.1 * open});
    }
    return head;
  },

  thistle(flesh, flame, grow, t, seed) {
    const tall = 8, reach = smooth(0, 0.62, grow);
    const spine = spineOf(V(), V(0.5, tall * 0.5, -0.4), V(Math.sin(t * 0.6 + seed) * 0.25, tall, 0), Math.max(0.02, reach));
    flesh.tube(spine, (share) => mix(0.3, 0.17, share), STEM, {sides: 7, ridge: 0.3});
    for (let number = 0; number < 6; number += 1) leaf(flesh, curve(V(), V(0.5, tall * 0.5, -0.4), V(0, tall, 0), Math.min(reach, 0.06 + number * 0.12)), seed + number * 2.4, 2.8 - number * 0.25, 0.4, smooth(0.08 * number, 0.4 + 0.08 * number, grow), 0);
    const head = spine.at(-1), bud = smooth(0.45, 0.7, grow), open = smooth(0.68, 1, grow);
    if (bud <= 0) return head;
    flesh.tube([head.clone(), head.clone().add(V(0, 0.5 * bud, 0)), head.clone().add(V(0, 1.15 * bud, 0))], (share) => bud * 0.72 * Math.sin(Math.PI * (share * 0.72 + 0.12)), STEM,
               {sides: 12, ridge: 0.45, glow: (share) => share * share * 0.3});
    const crown = head.clone().add(V(0, 1.0 * bud, 0));
    for (let number = 0; number < 90; number += 1) {
      const round = number * 2.399, high = 1 - (number + 0.5) / 90 * 0.85;
      const flat = Math.sqrt(Math.max(0, 1 - high * high));
      const out = V(Math.cos(round) * flat * (0.25 + 0.75 * open), high + (1 - open) * 0.9, Math.sin(round) * flat * (0.25 + 0.75 * open)).normalize();
      const long = bud * (1.0 + open * (1.0 + hash(number) * 0.8));
      const middle = crown.clone().addScaledVector(out, long * 0.55);
      middle.y += 0.25;
      const tip = crown.clone().addScaledVector(out, long);
      tip.x += Math.sin(t * 1.3 + number) * 0.08 * open;
      flesh.tube([crown, middle, tip], (share) => 0.028 * (1 - share * 0.5), VEIN, {sides: 3, glow: (share) => share ** 3 * (1.1 + Math.sin(t * 3 + number * 1.7) * 0.5) * (0.3 + open)});
    }
    return crown;
  },

  bells(flesh, flame, grow, t, seed) {
    const tall = 7.5, reach = smooth(0, 0.65, grow);
    const a = V(), b = V(-0.4, tall * 1.25, 0), c = V(4.6, tall * 0.68, 0.4);
    const spine = spineOf(a, b, c, Math.max(0.02, reach), 20);
    flesh.tube(spine, (share) => mix(0.17, 0.04, share), STEM, {sides: 6});
    for (let number = 0; number < 2; number += 1) leaf(flesh, V(), seed + number * 3.3, 5.2, 0.6, smooth(0.05, 0.6, grow), 0);
    for (let number = 0; number < 6; number += 1) {
      const share = 0.45 + number * 0.11;
      const size = smooth(0.38 + number * 0.06, 0.62 + number * 0.06, grow) * (1 - number * 0.07);
      if (reach < share || size <= 0.03) continue;
      const root = curve(a, b, c, share);
      const swing = Math.sin(t * 1.4 + number * 1.9 + seed) * 0.16;
      const neck = root.clone().add(V(swing * 0.7, -0.75, 0));
      flesh.tube([root, root.clone().add(V(0.2, -0.2, 0)), neck], () => 0.035, STEM, {sides: 3});
      const open = smooth(0.68 + number * 0.04, 0.9 + number * 0.02, grow);
      // the bell, upside down: five sheets that together make its round wall, their rims curling out
      for (let part = 0; part < 5; part += 1) {
        flame.sheet(10, 5, (u, v, into) => {
          const round = (part + v * 0.56) / 5 * 6.2832;
          const wide = size * (0.16 + Math.sin(u * 1.5) * 0.55 + open * u ** 4 * 0.45);
          return into.set(Math.cos(round) * wide + swing * u, -u * 1.55 * size + open * u ** 6 * 0.3, Math.sin(round) * wide).add(neck);
        }, {r: 0.25, g: hash(part + number), b: 0});
      }
      if (open > 0.3) drop(flesh, neck.clone().add(V(swing * 1.5, -1.9 * size, 0)), 0.12 * open);
    }
    return spine.at(-1);
  },

  fern(flesh, flame, grow, t, seed) {
    for (let frond = 0; frond < 6; frond += 1) {
      const turn = seed + frond * 1.047 + hash(frond + seed);
      const out = V(Math.cos(turn), 0, Math.sin(turn)), side = V(-out.z, 0, out.x);
      const open = smooth(frond * 0.07, 0.55 + frond * 0.07, grow);
      if (open <= 0.01) continue;
      const length = 7.5 * (0.7 + 0.3 * hash(frond + 3)) * smooth(0, 0.5, open);
      const spine = [V()], steps = 30;
      for (let step = 1; step <= steps; step += 1) {
        const share = step / steps;
        // rolled up tight at the tip, unrolling from the root
        const roll = Math.max(0, share - open * 0.95) * 17;
        const angle = 1.35 - share * 1.55 * open + roll + Math.sin(t * 0.6 + frond) * 0.04 * share;
        spine.push(spine[step - 1].clone().addScaledVector(out, Math.cos(angle) * length / steps).add(V(0, Math.sin(angle) * length / steps, 0)));
      }
      flesh.tube(spine, (share) => mix(0.15, 0.025, share), STEM, {sides: 5, glow: (share) => (share > 0.9 ? 0.25 : 0)});
      for (let step = 3; step < steps; step += 1) {
        const share = step / steps;
        const size = 1.35 * Math.sin(Math.PI * share) * smooth(share - 0.1, share + 0.25, open);
        if (size < 0.08) continue;
        for (const hand of [-1, 1]) {
          const root = spine[step];
          flesh.sheet(4, 2, (u, v, into) => into.copy(root).addScaledVector(side, hand * u * size).addScaledVector(out, u * u * size * 0.45 + v * size * 0.13 * Math.sin(Math.PI * Math.min(0.95, u + 0.05)))
            .add(V(0, -u * u * size * 0.25, 0)), LEAF, (u) => u ** 3 * 0.35);
        }
      }
    }
    return V(0, 3, 0);
  },

  vine(flesh, flame, grow, t, seed) {
    const reach = smooth(0, 0.85, grow);
    const spine = [];
    for (let step = 0; step <= 60; step += 1) {
      const share = step / 60 * Math.max(0.02, reach);
      const turn = share * 17 + seed;
      spine.push(V(Math.cos(turn) * (1.3 - share * 0.7), share * 12, Math.sin(turn) * (1.3 - share * 0.7)));
    }
    flesh.tube(spine, (share) => mix(0.2, 0.04, share), STEM, {sides: 5, ridge: 0.2});
    flesh.tube([V(), V(0.1, 6 * reach, 0), V(0, 11.5 * reach, 0)], () => 0.14, BARK, {sides: 6, ridge: 0.5});
    for (let number = 0; number < 12; number += 1) {
      const share = 0.08 + number * 0.075;
      if (reach < share) break;
      const place = spine[Math.min(60, Math.floor(share / Math.max(0.02, reach) * 60))];
      const turn = share * 17 + seed;
      leaf(flesh, place, turn + 0.5, 1.7, 0.6, smooth(share, share + 0.2, reach), 0);
      if (number % 3 === 1) {
        const open = smooth(0.62 + number * 0.015, 0.95, grow);
        petals(flame, place, V(Math.cos(turn), 0.5, Math.sin(turn)), 5, 1.25 * smooth(share, share + 0.25, reach), 0.55, open, {spread: 1.3, turn: number, shade: 0.75});
      }
    }
    return spine.at(-1);
  },

  mushroom(flesh, flame, grow, t, seed) {
    let top = V(0, 1, 0);
    for (let number = 0; number < 4; number += 1) {
      const size = smooth(number * 0.12, 0.6 + number * 0.12, grow) * [1, 0.65, 0.48, 0.36][number];
      if (size <= 0.03) continue;
      const root = V([0, 2.2, -1.5, 0.8][number], 0, [0, 0.7, 1.1, -1.9][number]);
      const head = root.clone().add(V(Math.sin(number * 2 + seed) * 0.5 * size, 3.4 * size, 0));
      flesh.tube([root, root.clone().lerp(head, 0.5).add(V(0.25 * size, 0, 0)), head], (share) => size * mix(0.45, 0.24, share), HAIR, {sides: 9, ridge: 0.12, glow: (share) => 0.04 + share * share * 0.18});
      const wide = 2.3 * size * mix(0.45, 1, smooth(0.5, 0.95, grow)), dome = mix(1.9, 0.95, smooth(0.5, 0.95, grow)) * size;
      const pulse = 1 + Math.sin(t * 1.5 + number * 2 + seed) * 0.02;
      flesh.sheet(9, 30, (u, v, into) => into.set(Math.cos(v * 3.14159) * wide * u * pulse, dome * (1 - u * u) - 0.1 * u ** 6, Math.sin(v * 3.14159) * wide * u * pulse).add(head), CAP,
                  (u, v) => (hash(Math.floor(v * 15) * 3.7 + Math.floor(u * 7)) > 0.9 && u < 0.85 ? 0.45 : u > 0.93 ? 0.3 : 0.02));
      // the gills, thin blades of light under the cap
      for (let blade = 0; blade < 34; blade += 1) {
        const round = blade / 34 * 6.2832;
        flesh.sheet(5, 1, (u, v, into) => into.set(Math.cos(round) * wide * u, -0.1 * u ** 6 - (v + 1) * 0.5 * Math.sin(u * 3.14) * 0.42 * size + dome * 0.1 * (1 - u), Math.sin(round) * wide * u).add(head), GILL,
                    (u) => 0.35 + 0.65 * Math.sin(u * 2.6));
      }
      if (number === 0) top = head.clone().add(V(0, dome, 0));
    }
    return top;
  },
};

// The great tree: a trunk that forks six times, each fork coming out as the tree grows. Its veins light from the root
export function buildTreeShape(random) {
  const branches = [];
  const grow = (from, way, length, thick, depth, order, start) => {
    const bendWay = V(random() - 0.5, random() * 0.4, random() - 0.5).multiplyScalar(length * 0.42);
    const to = from.clone().addScaledVector(way, length);
    const middle = from.clone().addScaledVector(way, length * 0.5).add(bendWay);
    branches.push({from, middle, to, thick, depth, start, far: order});
    if (depth >= 6) return;
    const forks = depth < 1 ? 4 : depth < 3 ? 3 : 2;
    for (let number = 0; number < forks; number += 1) {
      const round = number / forks * 6.2832 + random() * 1.4;
      const lean = (depth < 1 ? 0.75 : 0.62) + random() * 0.4;
      const next = way.clone().multiplyScalar(Math.cos(lean)).add(V(Math.cos(round), 0.2, Math.sin(round)).normalize().multiplyScalar(Math.sin(lean))).normalize();
      grow(to, next, length * (0.68 + random() * 0.14), thick * (forks > 2 ? 0.55 : 0.64), depth + 1, order + length, start + 0.1 + random() * 0.04);
    }
  };
  grow(V(), V(0.05, 1, 0).normalize(), 15, 2.6, 0, 0, 0);
  const longest = Math.max(...branches.map((branch) => branch.far + 6));
  return {branches, longest};
}

export function drawTree(flesh, flame, shape, grow, t, open) {
  const tips = [];
  for (const branch of shape.branches) {
    const out = smooth(branch.start, branch.start + 0.3, grow);
    if (out <= 0.001) continue;
    const sway = V(Math.sin(t * 0.45 + branch.depth * 1.3 + branch.to.x * 0.2), 0, Math.cos(t * 0.37 + branch.to.z * 0.2)).multiplyScalar(0.07 * branch.depth);
    const to = branch.to.clone().add(sway);
    const steps = branch.depth < 2 ? 10 : branch.depth < 4 ? 6 : 3;
    const spine = spineOf(branch.from, branch.middle, to, out, steps);
    const thick = branch.thick * smooth(branch.start, branch.start + 0.75, grow);
    flesh.tube(spine, (share) => Math.max(0.035, thick * mix(1, 0.66, share) * (branch.depth === 0 ? 1 + 0.9 * (1 - share) ** 6 : 1)), BARK,
               {sides: branch.depth < 2 ? 14 : branch.depth < 4 ? 7 : 4, ridge: branch.depth < 3 ? 0.3 : 0.1,
                // the light's way along the tree, for the veins
                glow: (share) => (branch.far + share * out * 6) / shape.longest});
    if (branch.depth === 6 && out > 0.6) tips.push(spine.at(-1));
    if (branch.depth === 0) {
      for (let number = 0; number < 7; number += 1) {
        const round = number * 0.9 + 0.3;
        const end = V(Math.cos(round) * (7 + hash(number) * 6), -0.5, Math.sin(round) * (7 + hash(number) * 6)).multiplyScalar(smooth(0, 0.5, grow));
        flesh.tube(spineOf(V(0, thick * 1.1, 0), end.clone().multiplyScalar(0.35).add(V(0, thick * 0.5, 0)), end, 1, 9), (share) => thick * 0.42 * (1 - share) + 0.03, BARK,
                   {sides: 6, ridge: 0.3, glow: (share) => 0.02 + share * 0.05});
      }
    }
  }
  return tips;
}

export const COLOURS = {STEM, LEAF, VEIN, DARK, BARK, ROOT, HAIR, DEW};
