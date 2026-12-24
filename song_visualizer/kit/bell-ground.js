// The height of the lands of `bell` for the camera: the same sums as in the land's shader, so no view stands inside a hill.
import {FLOOR, LANDS} from "./bell-land.js";
import {clamp, mix, smooth} from "./song.js";

const fract = (v) => v - Math.floor(v), {sin, hypot, abs, floor} = Math;
function hash(x, y, z) { let a = fract(x * 0.3183099 + 0.11) * 17, b = fract(y * 0.3183099 + 0.17) * 17, c = fract(z * 0.3183099 + 0.13) * 17; return fract(a * b * c * (a + b + c)); }
function noise(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z), ease = (f) => f * f * (3 - 2 * f), u = ease(x - i), v = ease(y - j), w = ease(z - k);
  const row = (b, c) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.13 + 3.1, y * 2.13 + 3.1, z * 2.13 + 3.1) * 0.3 + noise(x * 4.41 + 7.7, y * 4.41 + 7.7, z * 4.41 + 7.7) * 0.15;

/** The height of the ground of a land at a place, water counted as flat. */
export function groundAt(name, x, z) {
  const {kind} = LANDS[name], r = hypot(x, z);
  let h = 0;
  if (kind === 0) h = smooth(34, 190, abs(x - 20 * sin(z * 0.012))) * (55 + 90 * fbm(x * 0.008, z * 0.008, 1)) + 3;
  else if (kind === 1) h = smooth(150, 480, r) * (30 + 150 * fbm(x * 0.0048, z * 0.0048, 2));
  else if (kind === 2) h = smooth(60, 420, r) * (40 + 230 * (1 - abs(noise(x * 0.0075, z * 0.0075, 4) * 2 - 1)) * fbm(x * 0.006, z * 0.006, 5)) + 5 * noise(x * 0.025, z * 0.025, 6);
  else if (kind === 3) h = (0.5 + 0.5 * sin(x * 0.035 + z * 0.012 + noise(x * 0.011, z * 0.011, 8) * 3.2)) ** 1.7 * (3 + 20 * smooth(45, 300, r)) + smooth(300, 700, r) * 50 * noise(x * 0.006, z * 0.006, 3);
  else if (kind === 4) h = smooth(90, 420, r) * (24 + 95 * fbm(x * 0.007, z * 0.007, 9)) + 4 * noise(x * 0.03, z * 0.03, 1);
  else if (kind === 5) h = smooth(420, 700, r) * 70 * noise(x * 0.012, z * 0.012, 2) ** 2;
  else h = smooth(80, 460, r) * (20 + 110 * fbm(x * 0.0055, z * 0.0055, 7)) + 2 * noise(x * 0.04, z * 0.04, 1);
  return FLOOR + Math.max(0, h);
}

/** How far a place is from the nearer of the two rocks, below 0 inside it (the rough edge counted full). */
export function toRock(x, y, z) {
  const s = clamp((y - FLOOR + 8) / 59);
  return y > 27 ? 99 : hypot(abs(x) - 33, z) - (11 + 15 * (1 - s) ** 2.4) - 5;
}
