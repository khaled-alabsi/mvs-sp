// The sums behind an endless dive into a folded world, shared by the scenes that use the kit `foldworld` and by the search for such worlds (search/fold-search.mjs).
// A step folds the space at a box, turns it inside out in a ball, grows, turns and moves it. Round a place that this step leaves where it is, the goal, the world is
// the same again after each step. The same step stands in GLSL in foldworld-forms.js: change both together.
export const SMALL = 0.004;            // how small the eye's world is against the whole

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const scaled = (a, k) => a.map((value) => value * k);
export const unit = (a) => scaled(a, 1 / Math.hypot(...a));
export const turnRound = (v, axis, angle) => { const [c, s] = [Math.cos(angle), Math.sin(angle)]; return add(add(scaled(v, c), cross(axis, v), s), axis, dot(axis, v) * (1 - c)); };

// One step of the world w; grown: how much larger all is after it
export function step(w, z) {
  const fold = (value) => Math.min(w.box, Math.max(-w.box, value)) * 2 - value;
  const p = [fold(z[0]), fold(z[1]), w.flat < 0.5 ? fold(z[2]) : z[2]], two = dot(p, p);
  const k = two < w.inner ? w.outer / w.inner : two < w.outer ? w.outer / two : 1;
  return {z: add(scaled(turnRound(p, w.axis, w.angle), k * w.grow), w.move), grown: k * Math.abs(w.grow)};
}

// Where a step leaves a place, by Newton's way from a first guess; null when it runs away
export function findGoal(w, first) {
  let z = first;
  for (let turn = 0; turn < 24; turn += 1) {
    const at = step(w, z).z, e = 1e-5;
    const wrong = add(at, z, -1);
    if (Math.hypot(...wrong) < 1e-9) return z;
    const m = [0, 1, 2].map((i) => { const moved = [...z]; moved[i] += e; const d = scaled(add(step(w, moved).z, at, -1), 1 / e); d[i] -= 1; return d; });       // columns
    const det = dot(m[0], cross(m[1], m[2]));
    if (Math.abs(det) < 1e-9) return null;
    const by = [dot(wrong, cross(m[1], m[2])), dot(m[0], cross(wrong, m[2])), dot(m[0], cross(m[1], wrong))].map((value) => value / det);
    z = add(z, by, -1);
    if (!(Math.hypot(...z) < 8)) return null;
  }
  return null;
}

// How a step grows and turns the world close to its goal; null when it does not do the same to all sides, or mirrors it
export function readTurn(w) {
  const e = 1e-5, at = step(w, w.goal).z;
  const m = [0, 1, 2].map((i) => { const moved = [...w.goal]; moved[i] += e; return scaled(add(step(w, moved).z, at, -1), 1 / e); });
  const sizes = m.map((one) => Math.hypot(...one)), grow = sizes[0];
  if (sizes.some((size) => Math.abs(size - grow) > 0.01 * grow) || dot(m[0], cross(m[1], m[2])) < 0) return null;
  const n = m.map((one) => scaled(one, 1 / grow)), cos = (n[0][0] + n[1][1] + n[2][2] - 1) / 2, angle = Math.acos(Math.min(1, Math.max(-1, cos)));
  if (angle > 3) return null;
  const axis = angle < 1e-4 ? [0, 0, 1] : scaled([n[1][2] - n[2][1], n[2][0] - n[0][2], n[0][1] - n[1][0]], 1 / (2 * Math.sin(angle)));
  return {grow, axis: unit(axis), angle};
}

// How far the next form is from a place x near the goal, `deep` steps down in the world; [distance, the size of that form, the place on it in the form's own size, the step
// it belongs to], as in map() of foldworld-forms.js
function form(w, z) {
  const [x, y, h] = z.map(Math.abs);
  if (w.kind === 0) return Math.hypot(...z) - w.big;
  if (w.kind === 1) return Math.hypot(x, y) - w.big * 0.55;
  if (w.kind === 2) return Math.max(x, y, h) - w.big * 0.8;
  if (w.kind === 3) return Math.hypot(Math.hypot(x, y) - w.big * 1.3, h) - w.big * 0.32;
  return Math.max(h - w.big * 0.16, Math.hypot(x, y) - w.big * 2.4);
}
export function mapAt(w, x, deep) {
  const size = w.turn.grow ** -deep;
  let z = add(w.goal, turnRound(x, w.turn.axis, -w.turn.angle * deep), size), scale = size, d = 9, met = 0, own = [0, 0, 0], level = 0;
  for (let i = 0; i < 26; i += 1) {
    const one = form(w, z) / scale;
    if (one < d) [d, met, own, level] = [one, w.big / scale, scaled(z, 1 / w.big), i];
    if (0.3 / scale < 0.002) break;
    const next = step(w, z);
    z = next.z;
    scale *= next.grown;
    if (dot(z, z) > 1e4) break;
  }
  return [d, met, own, level];
}
export const stepsInto = (grow) => Math.max(2, Math.round(Math.log(1 / SMALL) / Math.log(grow)));

const MIXED = ["grow", "box", "inner", "outer", "axis", "angle", "move", "big"];
// A world between two of the same kind; its goal is looked for from `near`, the goal of a world close to it
export function mixWorlds(one, two, share, near) {
  const w = {...one};
  for (const name of MIXED) w[name] = Array.isArray(one[name]) ? add(scaled(one[name], 1 - share), two[name], share) : one[name] * (1 - share) + two[name] * share;
  w.axis = unit(w.axis);
  w.goal = near && findGoal(w, near);
  w.turn = w.goal && readTurn(w);
  return w.turn ? w : null;
}
