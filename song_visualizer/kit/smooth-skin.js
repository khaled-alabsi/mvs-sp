// One smooth skin round an animal that is described by thick lines. The skin is worked out once, before the video starts, as a net of small faces.

const clamp = (value) => Math.min(1, Math.max(0, value));

// How far a point lies from a thick line `[from, to, thick at from, thick at to]`: below 0 inside it
export function awayFromLine([a, b, thickA, thickB], x, y, z) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], share = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * share, py - by * share, pz - bz * share) - thickA - (thickB - thickA) * share;
}
// Two shapes in one, with a soft joint as wide as `soft`
export const joinSoftly = (one, two, soft) => { const share = clamp(0.5 + 0.5 * (two - one) / soft); return two + (one - two) * share - soft * share * (1 - share); };
export const awayFromLines = (lineList, soft, x, y, z) => lineList.reduce((best, line) => joinSoftly(best, awayFromLine(line, x, y, z), soft), 9);

// `awayAt(x, y, z)`: the distance to the surface; `low` and `high`: the corners of a box round the animal; `step`: how wide a cell of the net is.
// `findBone(x, y, z)`: three numbers for a point of the skin (which leg moves it, how much of it, and which part it is). Returns {spot, normal, bone, list}
export function buildSmoothSkin({awayAt, low, high, step, findBone}) {
  const [wide, tall, deep] = low.map((one, axis) => Math.ceil((high[axis] - one) / step) + 1), value = new Float32Array(wide * tall * deep), at = (i, j, k) => (k * tall + j) * wide + i, placeOf = (i, j, k) => [low[0] + i * step, low[1] + j * step, low[2] + k * step];
  for (let k = 0; k < deep; k += 1) for (let j = 0; j < tall; j += 1) for (let i = 0; i < wide; i += 1) value[at(i, j, k)] = awayAt(...placeOf(i, j, k));
  // one point in each cell that the surface runs through: the middle of the places at which it crosses the cell's edges
  const numberOf = new Int32Array(value.length).fill(-1), spot = [], normal = [], bone = [], list = [], EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < deep - 1; k += 1) for (let j = 0; j < tall - 1; j += 1) for (let i = 0; i < wide - 1; i += 1) {
    const corner = []; for (let c = 0; c < 8; c += 1) corner.push(value[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]);
    const inside = corner.filter((one) => one < 0).length; if (!inside || inside === 8) continue;
    const sum = [0, 0, 0]; let many = 0;
    for (const [a, b] of EDGES) if ((corner[a] < 0) !== (corner[b] < 0)) { const share = corner[a] / (corner[a] - corner[b]); [0, 1, 2].forEach((axis) => { const one = (a >> axis) & 1, two = (b >> axis) & 1; sum[axis] += one + (two - one) * share; }); many += 1; }
    const [x0, y0, z0] = placeOf(i, j, k), x = x0 + sum[0] / many * step, y = y0 + sum[1] / many * step, z = z0 + sum[2] / many * step, e = step * 0.4;
    numberOf[at(i, j, k)] = spot.length / 3; spot.push(x, y, z);
    const slope = [awayAt(x + e, y, z) - awayAt(x - e, y, z), awayAt(x, y + e, z) - awayAt(x, y - e, z), awayAt(x, y, z + e) - awayAt(x, y, z - e)], long = Math.hypot(...slope) || 1; normal.push(...slope.map((one) => one / long)); bone.push(...findBone(x, y, z));
  }
  // a face for each edge of the net that the surface crosses, joining the four cells round it
  const face = (a, b, c, d, isTurned) => { const four = [a, b, c, d].map((one) => numberOf[one]); if (four.some((one) => one < 0)) return; const [p, q, r, s] = isTurned ? four.reverse() : four; list.push(p, q, r, p, r, s); };
  for (let k = 1; k < deep - 1; k += 1) for (let j = 1; j < tall - 1; j += 1) for (let i = 1; i < wide - 1; i += 1) {
    const here = value[at(i, j, k)] < 0;
    if (here !== value[at(i + 1, j, k)] < 0) face(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), !here);
    if (here !== value[at(i, j + 1, k)] < 0) face(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), !here);
    if (here !== value[at(i, j, k + 1)] < 0) face(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), !here);
  }

  return {spot, normal, bone, list};
}

// How strongly the nearest of the four legs moves a point: `findLeg(leg, x, y, z)` and `findBody(x, y, z)` are distances. Returns [leg, share]
export function findLegShare(findLeg, findBody, x, y, z, {reach = 0.10, soft = 0.24} = {}) {
  let best = 0; for (let leg = 1; leg < 4; leg += 1) if (findLeg(leg, x, y, z) < findLeg(best, x, y, z)) best = leg;
  const much = clamp((findBody(x, y, z) - findLeg(best, x, y, z) + reach) / soft);

  return [best, much * much * (3 - 2 * much)];
}
