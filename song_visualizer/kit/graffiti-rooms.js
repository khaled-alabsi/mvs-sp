// The rooms of the white palace in `graffiti`. Each says where its surfaces lie, which way the crack runs through it, and from where one looks at it.
// A way is a list of [x, y, z, nx, ny, nz]: a place of the crack and where its surface faces.
import {V, abs, cos, floor, hypot, min, sin, PI} from "./graffiti-skin.js";

const plane = (ox, oy, oz, ax, ay, az, bx, by, bz) => (u, v) => V(ox + ax * u + bx * v, oy + ay * u + by * v, oz + az * u + bz * v), to = (x, y, z) => () => V(x, y, z);
const floorOf = (skin, x0, x1, z0, z1, cell = 0.8) => skin(plane(0, 0, 0, 1, 0, 0, 0, 0, 1), [x0, x1], [z0, z1], {cell, kind: 5, thick: 0.04, face: to(0, 1, 0)});
const wallZ = (skin, x0, x1, y0, y1, z, side, more = {}) => skin(plane(0, 0, z, 1, 0, 0, 0, 1, 0), [x0, x1], [y0, y1], {cell: 0.62, kind: 1, face: to(0, 0, side), ...more});
const wallX = (skin, z0, z1, y0, y1, x, side, more = {}) => skin(plane(x, 0, 0, 0, 0, 1, 0, 1, 0), [z0, z1], [y0, y1], {cell: 0.62, kind: 1, face: to(side, 0, 0), ...more});
/** A column with a foot and a head that opens. */
export function column(skin, x, z, r, high, {cell = 0.42, base = 0} = {}) {
  const wide = (v) => { const s = (v - base) / high; return r * (1 + 0.32 * Math.exp(-s * high * 5) + 0.62 * Math.max(0, (s - 0.9) / 0.1) ** 2 - 0.1 * s); };
  skin((u, v) => { const a = u / r, w = wide(v); return V(x + cos(a) * w, v, z + sin(a) * w); }, [0, 2 * PI * r], [base, base + high], {cell, kind: 2, u: x * 7.7 + z * 3.3, face: (P) => V(P.x - x, 0, P.z - z)});
}
const line = (from, to_, step = 0.5) => { const far = hypot(to_[0] - from[0], to_[1] - from[1], to_[2] - from[2]), n = Math.max(1, Math.ceil(far / step)); return Array.from({length: n}, (_, k) => { const s = k / n; return [...[0, 1, 2].map((m) => from[m] + (to_[m] - from[m]) * s), from[3], from[4], from[5]]; }); };
export const wayOf = (corners, wild, random) => { const list = []; for (let n = 1; n < corners.length; n += 1) list.push(...line(corners[n - 1], corners[n])); list.push(corners.at(-1)); let drift = 0; return list.map(([x, y, z, nx, ny, nz], n) => { drift = drift * 0.72 + (random() - 0.5) * wild * (n && n < list.length - 1 ? 1 : 0); const k = [abs(nx) > 0.5 ? 0 : 1, abs(ny) > 0.5 ? 0 : 1, abs(nz) > 0.5 ? 0 : 1]; return [x + drift * k[0], y + drift * 0.8 * k[1], z + drift * (abs(nz) > 0.5 ? 0 : abs(ny) > 0.5 ? 0.4 : 1), nx, ny, nz]; }); };

const H = 9;
// `sun`: which way it stands; `views`: [eye, aim, fov] each as a function of (tip, u), where tip is {at, out, way}; the word "chase" is the common one
export const ROOMS = {
  // one great wall with frames of stucco, new, without a fault
  wall: {hour: 0, sun: [0.55, 0.5, 0.68], reach: 13, slow: 2.6, out: true, rails: "wall",
    build(skin) { wallZ(skin, -13, 13, 0, 7.6, 0, 1, {named: 1}); skin((u, v) => V(u, 7.6 + 0.9 * sin(v / 0.9), 0.9 - 0.9 * cos(v / 0.9)), [-13, 13], [0, 0.45 * PI], {cell: 0.6, kind: 0, face: to(0, -0.4, 1)}); wallZ(skin, -13, 13, 8.5, 10.6, 0.9, 1, {kind: 4}); floorOf(skin, -13, 13, 0, 13); for (const x of [-9.6, 9.6]) column(skin, x, 1.3, 0.55, 8.4); },
    way: [[-8.2, 1.2, 0, 0, 0, 1], [-6.6, 3.0, 0, 0, 0, 1], [-4.6, 5.3, 0, 0, 0, 1], [-1.4, 3.6, 0, 0, 0, 1], [1.8, 5.6, 0, 0, 0, 1], [5.2, 3.2, 0, 0, 0, 1], [8.2, 5.2, 0, 0, 0, 1]], name: [0, 4.4, 5.2, 1.65],
    views: {wide: (tip, u) => [V(-3 + 5 * u, 2.2, 11.6 - 1.4 * u), V(0.3, 4.2, 0), 50], side: (tip, u) => [V(-10.4 + 2 * u, 1.5, 3.8), V(-1, 4.2, 0), 52], low: (tip, u) => [V(3.6, 0.5, 5.4 - 0.7 * u), V(0.6 - 0.6 * u, 4.6, 0), 58]}},
  // the great hall: two rows of columns, windows on one side, a vault
  hall: {hour: 1, sun: [0.78, 0.55, 0.3], reach: 17, slow: 2.2, out: false,
    build(skin) { floorOf(skin, -8, 8, -40, 6, 0.95); for (let n = 0; n < 8; n += 1) for (const x of [-4.2, 4.2]) column(skin, x, -n * 5.4, 0.62, H, {cell: 0.5}); wallX(skin, -40, 6, 0, H + 1, -8, 1, {cell: 0.85}); for (let n = 0; n < 9; n += 1) wallX(skin, -n * 5.4 + 1.4, -n * 5.4 + 4, 0, H + 1, 8, -1, {cell: 0.8, kind: 0}); wallX(skin, -40, 6, 7.4, H + 1, 7.95, -1, {cell: 0.8, kind: 4});
      skin((u, v) => { const a = u / 4.6; return V(cos(a) * 4.6, H + 0.9 + sin(a) * 4.1, v); }, [0, PI * 4.6], [-40, 6], {cell: 1.0, kind: 0, face: (P) => V(-P.x, H - P.y, 0)}); for (const x of [-1, 1]) { wallX(skin, -40, 6, H, H + 0.95, x * 4.6, -x, {cell: 0.7, kind: 4}); skin(plane(0, H, 0, 1, 0, 0, 0, 0, 1), x < 0 ? [-8, -4.6] : [4.6, 8], [-40, 6], {cell: 1.0, kind: 0, face: to(0, -1, 0)}); }
      wallZ(skin, -8, 8, 0, 14.2, -40, 1, {cell: 1.0}); },
    way: [[0.4, 0, 4, 0, 1, 0], [-0.6, 0, -6, 0, 1, 0], [1.2, 0, -14, 0, 1, 0], [-0.8, 0, -24, 0, 1, 0], [0.3, 0, -39, 0, 1, 0]],
    views: {wide: (tip, u) => [V(1.4, 2.0, 5.4 - 3 * u), V(-0.2, 3.6, -16), 62], side: (tip, u) => [V(-2.9, 1.7, tip.at.z + 4.6), V(2.4, 2.9, tip.at.z - 5), 60], low: (tip, u) => [V(-1.6 + u, 0.4, tip.at.z + 4.4), V(1.6, 5.4, tip.at.z - 8), 66], up: (tip, u) => [V(0.6, 1.0, -6 - 5 * u), V(0, 10, -13 - 5 * u), 70]}},
  // a stair as wide as a street; the crack climbs it step by step
  stairs: {hour: 3, sun: [-0.55, 0.62, 0.5], reach: 15, slow: 2.4, out: true, rails: "stairs",
    build(skin) { floorOf(skin, -9, 9, 0, 9); for (let n = 0; n < 16; n += 1) { const y = n * 0.3, z = -n * 0.52; wallZ(skin, -5, 5, y, y + 0.3, z, 1, {cell: 0.5, kind: 0}); skin(plane(0, y + 0.3, 0, 1, 0, 0, 0, 0, 1), [-5, 5], [z - 0.52, z], {cell: 0.5, kind: 0, face: to(0, 1, 0)}); } const top = 4.8, end = -8.32; skin(plane(0, top, 0, 1, 0, 0, 0, 0, 1), [-9, 9], [end - 4, end], {cell: 0.8, kind: 0, face: to(0, 1, 0)});
      wallZ(skin, -9, 9, top, top + 8.4, end - 4, 1, {cell: 0.8}); for (const x of [-1, 1]) { wallX(skin, end - 4, 0, 0, top + 8.4, x * 9, -x, {cell: 0.95, kind: 0}); wallX(skin, end, 0, 0, top, x * 5, -x, {cell: 0.7, kind: 0}); wallZ(skin, x < 0 ? -9 : 5, x < 0 ? -5 : 9, 0, top, -0.02, 1, {cell: 0.7, kind: 1}); column(skin, x * 7, -1.2, 0.6, 8.4, {base: top}); column(skin, x * 7, end - 1.6, 0.6, 8.4, {base: top}); skin(plane(0, top, 0, 1, 0, 0, 0, 0, 1), x < 0 ? [-9, -5] : [5, 9], [end, 0], {cell: 0.9, kind: 0, face: to(0, 1, 0)}); } },
    way: [[1.8, 0, 6, 0, 1, 0], [0.4, 0, 0.1, 0, 1, 0], ...Array.from({length: 16}, (_, n) => [[0.4 + 1.3 * sin(n * 0.8), n * 0.3 + 0.02, -n * 0.52 + 0.01, 0, 0, 1], [0.4 + 1.3 * sin(n * 0.8 + 0.4), n * 0.3 + 0.3, -n * 0.52 - 0.3, 0, 1, 0]]).flat(), [0, 4.8, -12.2, 0, 1, 0], [0, 4.9, -12.3, 0, 0, 1], [0, 10, -12.3, 0, 0, 1]],
    views: {wide: (tip, u) => [V(-2 + 1.6 * u, 1.7, 8.6 - u), V(0, 4.9, -6), 56], side: (tip, u) => [V(-6.6, 2.2 + 1.2 * u, 3.4), V(1.4, 2.6 + u, -4), 52], low: (tip, u) => [V(2.8, 0.45, 3.2), V(-0.6, 4.6, -6), 62], down: (tip, u) => [V(3.6, 8.6, -10.8), V(-0.4, 1.2, 0.6), 54]}},
  // a round room under a dome with an open eye
  dome: {hour: 4, sun: [0.32, 0.9, 0.25], reach: 12, slow: 2.4, out: false,
    build(skin) { floorOf(skin, -9, 9, -9, 9); const R = 8.6; skin((u, v) => V(cos(u / R) * R, v, sin(u / R) * R), [0, 2 * PI * R], [0, 7], {cell: 0.8, kind: 1, named: 0, face: (P) => V(-P.x, 0, -P.z)}); skin((u, v) => { const r = R - 0.5 * sin((v / 0.9) * PI); return V(cos(u / R) * r, 7 + v, sin(u / R) * r); }, [0, 2 * PI * R], [0, 0.9], {cell: 0.6, kind: 4, face: (P) => V(-P.x, 0, -P.z)});
      skin((u, v) => { const a = v / R, w = cos(a) * R; return V(cos(u / R) * w, 7.9 + sin(a) * R, sin(u / R) * w); }, [0, 2 * PI * R], [0, 1.33 * R], {cell: 0.95, kind: 0, face: (P) => V(-P.x, 7.9 - P.y, -P.z)}); for (let n = 0; n < 10; n += 1) { const a = ((n + 0.5) / 10) * 2 * PI; column(skin, cos(a) * 7.2, sin(a) * 7.2, 0.42, 6.9, {cell: 0.42}); } },
    way: Array.from({length: 26}, (_, n) => { const a = -0.6 + n * 0.3, w = n < 6 ? 1.2 + n * 1.2 : 8.6, y = n < 6 ? 0 : (n - 6) * 0.36, up = n >= 6; return [cos(a) * w, y, sin(a) * w, up ? -cos(a) : 0, up ? 0 : 1, up ? -sin(a) : 0]; }),
    views: {wide: (tip, u) => [V(cos(1.2 + 0.5 * u) * 6.2, 1.5, sin(1.2 + 0.5 * u) * 6.2), V(-1.6, 5.4, -3.6), 72], side: (tip, u) => [V(-3.4, 1.4, 5.2), V(4.6, 3.2 + u, -3), 60], low: (tip, u) => [V(0.8 * cos(u), 0.6, 0.8 * sin(u)), V(1.6 * cos(1 + u), 12, 1.6 * sin(1 + u)), 78]}},
  // a round court under the open sky, a ring of columns with a rail between them
  court: {hour: 5, sun: [0.5, 0.62, 0.35], reach: 18, slow: 2.0, out: true, rails: "court",
    build(skin) { const R = 15; floorOf(skin, -R, R, -R, R, 1.15); skin((u, v) => V(cos(u / R) * R, v, sin(u / R) * R), [0, 2 * PI * R], [0, 6.4], {cell: 0.95, kind: 1, face: (P) => V(-P.x, 0, -P.z)}); skin((u, v) => V(cos(u / R) * (R - 0.4 * sin(v * PI)), 6.4 + v, sin(u / R) * (R - 0.4 * sin(v * PI))), [0, 2 * PI * R], [0, 1], {cell: 0.8, kind: 4, face: (P) => V(-P.x, 0, -P.z)});
      for (let n = 0; n < 16; n += 1) { const a = ((n + 0.5) / 16) * 2 * PI; column(skin, cos(a) * 13.2, sin(a) * 13.2, 0.46, 6.3, {cell: 0.5}); } },
    way: Array.from({length: 30}, (_, n) => { const a = 0.4 + n * 0.24, r = n < 8 ? 2 + n * 1.65 : 14.9, y = n < 8 ? 0 : (n - 8) * 0.28, up = n >= 8; return [cos(a) * r, y, sin(a) * r, up ? -cos(a) : 0, up ? 0 : 1, up ? -sin(a) : 0]; }),
    views: {wide: (tip, u) => [V(-9.4 + 2 * u, 2.6, 6.4), V(5, 2.6, -4), 62], side: (tip, u) => [V(-3, 1.3, 9.4 - u), V(9, 3.0, 2), 56], low: (tip, u) => [V(-6.5, 0.5, -4 + 2 * u), V(6, 5.4, 2), 66]}},
  // a wall of stucco roses, near: the quiet room
  roses: {hour: 2, sun: [-0.82, 0.42, 0.4], reach: 7, slow: 3.4, out: true,
    build(skin) { wallZ(skin, -6.6, 6.6, 0, 6.6, 0, 1, {cell: 0.36, kind: 3}); floorOf(skin, -6.6, 6.6, 0, 6, 0.6); column(skin, -5.4, 0.9, 0.42, 6.6); column(skin, 5.4, 0.9, 0.42, 6.6); },
    way: [[-3.6, 1.0, 0, 0, 0, 1], ...Array.from({length: 11}, (_, n) => { const a = -2.6 + n * 0.52; return [-1.1 + 0.95 * cos(a), 2.2 + 0.95 * sin(a), 0, 0, 0, 1]; }), [0.1, 3.6, 0, 0, 0, 1], ...Array.from({length: 9}, (_, n) => { const a = 2.9 - n * 0.5; return [1.1 + 0.95 * cos(a), 4.4 + 0.95 * sin(a), 0, 0, 0, 1]; }), [3.6, 3.2, 0, 0, 0, 1]],
    views: {wide: (tip, u) => [V(-1.4 + u, 2.5, 5.2 - 0.4 * u), V(0.1, 3.2, 0), 46], side: (tip, u) => [V(-3.6 + 0.6 * u, 2.4, 1.7), V(0.3, 2.9, 0), 46], low: (tip, u) => [V(2.8, 1.1, 2.4), V(0, 3.5, 0), 54]}},
  // curtains of stone, folded as if a wind stood still in them
  curtain: {hour: 5, sun: [0.7, 0.48, 0.5], reach: 10, slow: 2.4, out: true,
    build(skin) { const fold = (u, v) => 0.5 * sin(u * 2.3 + 0.7 * sin(u * 0.9) + 0.16 * v) * (0.5 + 0.5 * min(1, abs(v - 8.2) / 3)) + 0.12 * sin(u * 5.9 + v * 0.5); skin((u, v) => V(u, v, fold(u, v)), [-9, 9], [0.02, 8.2], {cell: 0.32, kind: 0, thick: 0.05, face: to(0, 0, 1)}); wallZ(skin, -9, 9, 8.2, 9.8, 1.0, 1, {kind: 4}); skin(plane(0, 8.2, 0, 1, 0, 0, 0, 0, 1), [-9, 9], [-0.8, 1.0], {cell: 0.5, kind: 0, face: to(0, -1, 0)}); floorOf(skin, -9, 9, -0.6, 9); for (const x of [-7.2, 7.2]) column(skin, x, 2.0, 0.55, 8.6); },
    way: [[-0.4, 8.0, 0.3, 0, 0, 1], [0.6, 6.0, 0.3, 0, 0, 1], [-1.0, 4.2, 0.3, 0, 0, 1], [1.4, 2.4, 0.3, 0, 0, 1], [0.2, 0.2, 0.4, 0, 0, 1], [-0.6, 0, 3.4, 0, 1, 0], [1.0, 0, 7.5, 0, 1, 0]],
    views: {wide: (tip, u) => [V(3.2 - 1.6 * u, 1.9, 8.2), V(0, 4.0, 0), 52], side: (tip, u) => [V(-5.8, 2.2, 3.0 - 0.6 * u), V(1.2, 3.8, 0.2), 56], low: (tip, u) => [V(1.6 * (1 - u), 0.5, 3.6), V(0.2, 5.2, 0), 62]}},
};
// the house from outside, in the morning on a white plain
export const HOUSE = {hour: 3, sun: [0.55, 0.5, 0.65], reach: 34, slow: 1.4, out: true,
  build(skin) {
    const box = (x0, x1, y0, y1, z0, z1, cell, kind = 1) => { wallZ(skin, x0, x1, y0, y1, z1, 1, {cell, kind}); wallZ(skin, x0, x1, y0, y1, z0, -1, {cell, kind}); wallX(skin, z0, z1, y0, y1, x0, -1, {cell, kind}); wallX(skin, z0, z1, y0, y1, x1, 1, {cell, kind}); skin(plane(0, y1, 0, 1, 0, 0, 0, 0, 1), [x0, x1], [z0, z1], {cell: cell * 1.2, kind: 0, face: to(0, 1, 0)}); };
    box(-9, 9, 0, 9, -7, 6, 1.0); box(-20, -9, 0, 6.6, -5, 3, 1.1); box(9, 20, 0, 6.6, -5, 3, 1.1); for (let n = 0; n < 8; n += 1) column(skin, -7.7 + n * 2.2, 8.2, 0.42, 8, {cell: 0.6});
    skin(plane(0, 8.1, 0, 1, 0, 0, 0, 0, 1), [-9, 9], [6, 9], {cell: 1, kind: 0, face: to(0, -1, 0)}); wallZ(skin, -9, 9, 8.1, 9.2, 9, 1, {cell: 0.7, kind: 4}); skin((u, v) => V(u * (1 - v / 3.4), 9.2 + v, 9), [-9, 9], [0, 3.3], {cell: 0.8, kind: 0, face: to(0, 0, 1)}); for (const x of [-1, 1]) skin((u, v) => V(x * (9.3 - 9.3 * (u / 9.9)), 9.2 + 3.4 * (u / 9.9), v), [0, 9.9], [6, 9.2], {cell: 1, kind: 0, face: to(x * 0.4, 1, 0)});
    const R = 5; skin((u, v) => V(cos(u / R) * R, 9 + v, sin(u / R) * R), [0, 2 * PI * R], [0, 3.6], {cell: 0.9, kind: 1, face: (P) => V(P.x, 0, P.z)}); skin((u, v) => { const a = v / R, w = cos(a) * (R + 0.25); return V(cos(u / R) * w, 12.6 + sin(a) * (R + 1), sin(u / R) * w); }, [0, 2 * PI * R], [0, 1.5 * R], {cell: 0.9, kind: 0, face: (P) => V(P.x, P.y - 12.6, P.z)}); skin((u, v) => { const a = v; const w = 0.7 * sin(a) + 0.02; return V(cos(u / 0.7) * w, 19.2 - 0.9 * cos(a), sin(u / 0.7) * w); }, [0, 2 * PI * 0.7], [0.1, PI - 0.05], {cell: 0.5, kind: 0, face: (P) => V(P.x, P.y - 19.2, P.z)});
    // trees of plaster, cut as cones, in two rows before the house
    for (const [x, z] of [[-6, 15], [6, 15], [-13, 14], [13, 14], [-20, 11], [20, 11], [-7, 22], [7, 22], [-15, 20], [15, 20]]) skin((u, v) => { const w = 1.25 * (1 - v / 4.6) ** 0.8 * (1 + 0.1 * sin(v * 7)) + 0.03; return V(x + cos(u / 1.25) * w, 0.3 + v, z + sin(u / 1.25) * w); }, [0, 2 * PI * 1.25], [0, 4.5], {cell: 0.6, kind: 0, u: x * 3 + z, face: (P) => V(P.x - x, 0.3, P.z - z)});
  },
  way: [[0, 0.5, 6, 0, 0, 1], [0, 8, 6, 0, 0, 1]]};
/** Where the 64 posts of a room's rails stand, and the runs of the beam on them. */
export const RAILS = {
  wall: () => ({feet: Array.from({length: 64}, (_, n) => [-12.6 + 0.4 * n, 0.1, 2.4]), runs: [[[-12.9, 0.1, 2.4], [12.9, 0.1, 2.4]]]}),
  stairs: () => { const feet = [], runs = []; for (const x of [-1, 1]) { for (let n = 0; n < 16; n += 1) feet.push([x * 4.7, n * 0.3 + 0.32, -n * 0.52 - 0.26]); for (let n = 0; n < 16; n += 1) feet.push([x * 5.25, 4.9, -0.2 - n * 0.52]); runs.push([[x * 4.7, 0.32, -0.1], [x * 4.7, 4.95, -8.2]], [[x * 5.25, 4.9, 0], [x * 5.25, 4.9, -8.2]]); } return {feet, runs}; },
  court: () => { const R = 12.2, at = (n) => [cos((n / 64) * 2 * PI) * R, 0.1, sin((n / 64) * 2 * PI) * R]; return {feet: Array.from({length: 64}, (_, n) => at(n + 0.5)), runs: Array.from({length: 64}, (_, n) => [at(n), at(n + 1.04)])}; },
};
export {floor, floorOf, plane};
