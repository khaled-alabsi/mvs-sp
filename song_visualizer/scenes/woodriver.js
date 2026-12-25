// "River in My Wrist": the grain of an old table begins to flow. A valley is cut from the plank, clear water wells up in it and carries what was loved, each a small
// boat with a light: a pea pod, a cup, a letter, a spoon. A thumb's beat runs through wood and water as rings, 64 strings over the river play the song. Three great
// moments: a fall through the year rings of a tree, each a land in its own season; a guitar of wood and water as high as a hill; the plank splits, and under it is a
// night sea full of lights. It ends on the table, in the morning, with a bowl of peas. Everything follows from the time alone.
import * as THREE from "three";
import {buildWood} from "../kit/woodriver-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const {PI, abs, cos, exp, floor, hypot, max, min, sin} = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const EVENT_BEATS = 16, BOAT_STEP = 5.4;

// second of the song, way of the sun, its colour, the sky above and at the horizon, the air in the shade, the deep water, night, clouds
const HOURS = [
  [0, [0.62, 0.3, 0.55], [1.3, 0.8, 0.42], 0x6c5a78, 0xe8a868, 0x8c7088, 0x14606c, 0, 0.8],
  [26, [0.5, 0.42, 0.62], [1.3, 0.98, 0.66], 0x4a7cb4, 0xf0c890, 0x8890a8, 0x147480, 0, 0.8],
  [48, [-0.35, 0.5, 0.7], [1.25, 1.0, 0.74], 0x3c84c4, 0xd8dcc0, 0x88a0b0, 0x108088, 0, 0.7],
  [70, [-0.6, 0.24, 0.66], [1.4, 0.72, 0.36], 0x4c5ca0, 0xffa868, 0x9080a8, 0x14606c, 0, 1],
  [86, [-0.62, 0.1, 0.7], [1.05, 0.5, 0.42], 0x34407c, 0xd88088, 0x7068a0, 0x10505c, 0, 1],
  [98, [-0.6, 0.05, 0.75], [0.4, 0.35, 0.5], 0x10224c, 0x3c5c88, 0x44588c, 0x0a3c4c, 1, 0.6],
  [140, [0.5, 0.05, 0.8], [0.4, 0.35, 0.5], 0x142858, 0x4c6898, 0x485c90, 0x0a4050, 1, 0.6],
  [150, [0.62, 0.12, 0.7], [1.1, 0.6, 0.45], 0x4c68a8, 0xf4b0a0, 0x8880b0, 0x14606c, 0, 0.9],
  [168, [0.58, 0.36, 0.6], [1.35, 1.0, 0.68], 0x5c98d0, 0xffe0b0, 0xa0a8b8, 0x148088, 0, 0.7],
  [181, [0.55, 0.46, 0.6], [1.35, 1.05, 0.75], 0x64a0d4, 0xffe8c4, 0xa8b0bc, 0x148088, 0, 0.7],
];
const MOON = V(0.34, 0.42, 0.84).normalize();

const along = (keys, t) => { let n = 1; while (n < keys.length - 1 && keys[n][0] < t) n += 1; return mix(keys[n - 1][1], keys[n][1], smooth(keys[n - 1][0], keys[n][0], t)); };

// the same land as in the shader, for the eye
const part = (x) => x - floor(x), hash2 = (x, y) => { let a = part(x * 0.12334), b = part(y * 0.34545); const d = a * (a + 34.345) + b * (b + 34.345); a += d; b += d; return part(a * b); };
const noise2 = (x, y) => { const i = floor(x), j = floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(hash2(i, j), hash2(i + 1, j), f), mix(hash2(i, j + 1), hash2(i + 1, j + 1), f), g); };
const middleOf = (z) => 5 * sin(z * 0.05) + 2.2 * sin(z * 0.117 + 1), wideOf = (z) => 2.7 + 0.6 * sin(z * 0.09);
const groundOf = (x, z) => { const d = abs(x - middleOf(z)), w = wideOf(z), hill = noise2(x * 0.07, z * 0.07) * 0.65 + noise2(x * 0.17 + 9, z * 0.17 + 9) * 0.35; return mix(-1.25, 0.35, smooth(w - 1.5, w + 1, d)) + hill * hill * min(max(d - w - 2.2, 0) * 0.8, 17) * 1.7 + 0.15; };
const hash1 = (n) => part(sin(n * 78.233) * 43758.5453);

export function buildWoodriver({renderer, song, random, study = ""}) {
  const wood = buildWood(renderer), {uniforms, isTall} = wood, end = song.seconds, share = end / 180, beats = song.buildPulse().map((one) => one.t);
  const beatAt = (t) => beats.reduce((best, one) => (abs(one - t) < abs(best - t) ? one : best), beats[0]), placeAt = (t) => beats.indexOf(beatAt(t));

  // ---- the great moments: the loudest place of three windows, in an order chance picks ----
  const kinds = ["rings", "guitar", "sea"]; for (let n = 2; n > 0; n -= 1) { const m = floor(random() * (n + 1)); [kinds[n], kinds[m]] = [kinds[m], kinds[n]]; }
  const events = [[46, 64], [76, 93], [103, 131]].map(([from, to], k) => { let best = -1, place = placeAt(from * share); beats.forEach((t, n) => { const until = beats[n + EVENT_BEATS]; if (t < from * share || !until || until > to * share) return; let sum = 0; for (let m = 0; m < EVENT_BEATS; m += 1) sum += song.read(song.loudness, beats[n + m]); if (sum > best) { best = sum; place = n; } }); return {kind: kinds[k], n: place, from: beats[place], to: beats[place + EVENT_BEATS]}; });
  const eventAt = (t) => events.find((one) => t >= one.from && t < one.to);

  // ---- the life of the land ----
  const tableTo = beatAt(9 * share), tableFrom = beatAt(168 * share);
  const growOf = (t) => smooth(8 * share, 24 * share, t) * (1 - smooth(162 * share, tableFrom + 0.2, t));
  const waterOf = (t) => along([[0, -9], [26.9, -9], [27, -1.35], [40, 0], [158, 0], [166, -1.4], [167, -9], [180, -9]].map(([s, h]) => [s * share, h]), t);
  const flowOf = (t) => 1.35 * song.read(song.travelled, t) + 0.5 * t;
  const boatsFrom = beatAt(36 * share), boatsTo = beatAt(160 * share);
  const boatAt = (c, t) => { const z = (c + 0.5) * BOAT_STEP + flowOf(t) + 1.2 * (hash1(c + 0.7) - 0.5); return V(middleOf(z) + (0.55 * wideOf(z) - 0.35) * sin(c * 2.4 + t * 0.21), waterOf(t), z); };

  // ---- the views: `z` is where on the river the shot begins, `s` its age ----
  const wide = isTall ? 1.35 : 1, zoneFrom = (z) => (floor(z / 96) + 1) * 96;
  const VIEW = {
    table: ({u}) => ({eye: V(-2.6 + 0.8 * u, 1.5 + 0.7 * u, -5.4 * wide), to: V(0.3, 0.5, 2 + 3 * u), fov: 42}),
    grain: ({z, s}) => ({eye: V(middleOf(z + 1.3 * s) + 1.2, 2.0, z + 1.3 * s), to: V(middleOf(z + 1.3 * s + 9), 0, z + 1.3 * s + 9), fov: 50}),
    river: ({z, s}) => ({eye: V(middleOf(z + 2.2 * s) + 0.5, 2.7, z + 2.2 * s), to: V(middleOf(z + 2.2 * s + 13), 0.5, z + 2.2 * s + 13), fov: 52}),
    low: ({z, s}) => ({eye: V(middleOf(z + 1.6 * s) - 0.9, 0.6, z + 1.6 * s), to: V(middleOf(z + 1.6 * s + 10), 0.9, z + 1.6 * s + 10), fov: 54}),
    above: ({z, s}) => ({eye: V(middleOf(z + 8) - 9 + 0.4 * s, 17, z + 1.8 * s), to: V(middleOf(z + 14 + 1.8 * s), 0, z + 14 + 1.8 * s), fov: 50}),
    bank: ({z, s, a}) => ({eye: V(middleOf(z) + a * 6.4, 0, z + 1.2 * s), low: 2.2, to: V(middleOf(z + 10), 0.2, z + 9 + 1.6 * s), fov: 50}),
    strings: ({z, s}) => { const at = zoneFrom(z) + 1 + 2.4 * s; return {eye: V(middleOf(at) - 1.6, 2.75, at), to: V(middleOf(at + 9) + 0.6, 1.0, at + 9), fov: 54}; },
    under: ({z, s}) => { const at = zoneFrom(z) + 6 + 2.0 * s; return {eye: V(middleOf(at) + 0.7, 0.55, at), to: V(middleOf(at + 7), 1.75, at + 7), fov: 58}; },
    across: ({z, s}) => { const at = zoneFrom(z) + 14 + 1.8 * s; return {eye: V(middleOf(at) + 5.4, 0, at), low: 2.6, to: V(middleOf(at + 5) - 1.5, 0.9, at + 6), fov: 52}; },
    boat: ({s, t, c, a}) => { const b = boatAt(c, t), w = 0.5 + 0.09 * s; return {eye: V(b.x + a * 2.5 * cos(w) * wide, b.y + 1.0, b.z - 2.5 * sin(w) * wide - 0.3), to: V(b.x, b.y + 0.35, b.z + 0.3), fov: 44}; },
    home: ({u}) => ({eye: V(2.2 - 1.2 * u, 2.6 - 0.2 * u, -6.2 * wide), to: V(0, 0.55, 0.2), fov: 42}),
    name: ({u}) => ({eye: V(0.3 - 0.3 * u, 3.1, -6.6 * wide), to: V(0, 0.15, -0.9), fov: 44}),
    rings: ({s}) => ({eye: V(0.16 * sin(s * 0.5), 1.32, 0.16 * cos(s * 0.5)), to: V(0.12 * cos(s * 0.4), 0, 0.12 * sin(s * 0.4)), up: V(sin(s * 0.16), 0, cos(s * 0.16)), fov: isTall ? 84 : 78}),
    guitar0: ({z, s}) => ({eye: V(middleOf(z) + 1 + 0.5 * s, 2.2 + 0.25 * s, z + 1.2 * s), to: V(middleOf(z + 52), 13, z + 52), fov: isTall ? 54 : 58}),
    guitar1: ({z, s}) => ({eye: V(middleOf(z + 52) + 15 - 2.6 * s, 14, z + 52 - 31), to: V(middleOf(z + 52), 18.5, z + 52), fov: isTall ? 58 : 64}),
    sea0: ({s}) => ({eye: V(1.5, 5.4 + 0.75 * s, -6 + 1.2 * s), to: V(0, 1.0 + 0.2 * s, 18 + 2 * s), fov: 56}),
    sea1: ({s}) => ({eye: V(-5 + 0.8 * s, 6.2 - 0.25 * s, 24 + 2.6 * s), to: V(6, 2.6, 62 + 3 * s), fov: 54}),
  };
  const shots = [], cut = (from, to, view, a = 1) => { if (to > from + 0.01) shots.push({from, to, view, a, z: view === "table" ? 0 : 30 + flowOf(from) * 1.6, c: 8 + floor(random() * 24)}); };
  const nameFrom = beatAt(174.6 * share);
  const pool = (t) => { const s = t / share; return s < 27 ? ["grain", "river", "bank"] : s < 36 ? ["river", "low", "above"] : s < 60 ? ["boat", "strings", "bank", "low", "across", "above"] : ["boat", "strings", "under", "across", "river", "above", "bank", "low"]; };
  cut(0, tableTo, "table");
  const fill = (from, to) => { let n = beats.indexOf(from), until = beats.indexOf(to); while (n < until) { const loud = song.read(song.loudness, beats[n] + 2); let next = n + (loud > 0.45 ? 8 : 10); if (until - next < 5) next = until; const list = pool(beats[n] + 0.1), fresh = list.filter((one) => !shots.slice(-3).some((shot) => shot.view === one)), free = fresh.length ? fresh : list.filter((one) => one !== shots.at(-1).view); cut(beats[n], beats[next], free[floor(random() * free.length)], random() < 0.5 ? -1 : 1); n = next; } };
  let at = tableTo; const names = {rings: ["rings"], guitar: ["guitar0", "guitar1"], sea: ["sea0", "sea1"]};
  for (const one of events) { fill(at, one.from); const half = beats[one.n + 8], [first, second] = names[one.kind]; if (second) { cut(one.from, half, first); cut(half, one.to, second); shots.at(-1).z = shots.at(-2).z; } else cut(one.from, one.to, first); at = one.to; }
  fill(at, tableFrom); cut(tableFrom, nameFrom, "home"); cut(nameFrom, end + 1, "name");

  const colour = {a: new THREE.Color(), b: new THREE.Color()}, matrix = new THREE.Matrix4();
  function setHour(t, hour = null) {
    const s = t / share; let n = 1; while (n < HOURS.length - 1 && HOURS[n][0] < s) n += 1; let a = HOURS[n - 1], b = HOURS[n], u = smooth(a[0], b[0], s); if (hour !== null) { a = b = HOURS[hour]; u = 0; }
    uniforms.sun.value.set(...a[1].map((one, k) => mix(one, b[1][k], u))).normalize(); uniforms.sunCol.value.setRGB(...a[2].map((one, k) => mix(one, b[2][k], u))); [["zenith", 3], ["horizon", 4], ["airCol", 5], ["deepCol", 6]].forEach(([name, k]) => uniforms[name].value.copy(colour.a.set(a[k]).lerp(colour.b.set(b[k]), u)));
    uniforms.night.value = mix(a[7], b[7], u); uniforms.clouds.value = mix(a[8], b[8], u); uniforms.lamps.value = 0.35 + 0.65 * uniforms.night.value; uniforms.moonWay.value.copy(MOON);
  }

  function draw(t, now) {
    const shot = shots.find((one) => t < one.to) ?? shots.at(-1), s = t - shot.from, u = clamp(s / (shot.to - shot.from)), e = eventAt(t), kind = e?.kind, D = e ? e.to - e.from : 1, age = e ? t - e.from : 0, isTable = ["table", "home", "name"].includes(shot.view);
    const pose = VIEW[shot.view]({u, s, t, z: shot.z, a: shot.a, c: shot.c});
    setHour(t, kind === "sea" ? 6 : kind === "rings" ? 1 : null);
    const {eye, to, fov, low = 0, up = V(0, 1, 0)} = pose; if (low) eye.y = max(groundOf(eye.x, eye.z) + low, eye.y);
    for (const [name, value] of Object.entries({time: t, grow: isTable ? 0 : growOf(t), water: isTable ? -9 : waterOf(t), swell: 0.6 + now.loud, drift: flowOf(t), boatsOn: t >= boatsFrom && t < boatsTo ? 1 : 0, kick: now.kick, loud: now.loud, share: kind === "guitar" ? clamp(age / D) : 0,
      closeUp: shot.view === "boat" ? 1 : 0, bowlOn: isTable ? 1 : 0, flowing: smooth(3 * share, 14 * share, t) * (1 - smooth(168 * share, 176 * share, t)), nameOn: shot.view === "name" ? 1 : 0, nameWide: isTall ? 3.0 : 4.2, passes: 2})) uniforms[name].value = value;
    if (e || isTable) uniforms.lamps.value = max(uniforms.lamps.value, kind === "sea" ? 1 : 0);

    // the thumb's beat: the last four touches, each where the eye looks
    const last = max(0, beats.findLastIndex((beat) => beat <= t)); for (let k = 0; k < 4; k += 1) { const n = last - k, beat = beats[n]; if (n < 0 || beat > t) { uniforms.taps.value[k].set(0, 0, 9, 0); continue; } let x = 0, z = 0; const old = shots.find((one) => beat < one.to) ?? shots.at(-1);
      if (isTable) { x = -1.6 + 0.5 * sin(n * 2.1); z = 1.2 + 0.8 * cos(n * 1.7); if (shot.view === "home") { x = isTall ? 0.75 : 1.7; z = -1.4; } else if (shot.view === "name") { x = isTall ? 0.6 : 1.9; z = 4.6; } } else if (shot.view.startsWith("sea")) { x = 10 * sin(n * 2.4); z = eye.z + 24 + 9 * cos(n * 1.9); } else if (kind === "guitar") { z = shot.z + 48; x = middleOf(z); } else { const ahead = VIEW[shot.view]({u, s: max(beat - shot.from, 0), t: beat, z: shot.z, a: shot.a, c: shot.c}); x = ahead.to.x + 1.5 * sin(n * 2.4); z = ahead.to.z - 1 + 1.5 * cos(n * 1.9); }
      uniforms.taps.value[k].set(x, z, t - beat, old === shot ? (0.7 + 0.5 * song.read(song.loudness, beat)) : 0); }
    const one = song.bandsAt(t), two = song.bandsAt(max(0, t - 0.035)), three = song.bandsAt(max(0, t - 0.07)); for (let k = 0; k < 64; k += 1) { const m = floor((k * one.length) / 64); uniforms.bands.value[k] = clamp((one[m] * 3 + two[m] * 2 + three[m]) / 6); }

    let place = "valley";
    if (kind === "rings") { place = "rings"; uniforms.water.value = -99; uniforms.fall.value = age * 0.62 + 0.35 * (song.read(song.travelled, t) - song.read(song.travelled, e.from)); uniforms.seedBig.value = 0.006 * exp(4.35 * clamp(age / D) ** 1.5); }
    if (kind === "guitar") { place = "guitar"; const z = shot.z + 52; uniforms.guitarAt.value.set(middleOf(z), mix(-34, 7.2, smooth(0, 4.2, age)) - 30 * smooth(D - 0.8, D + 0.6, age), z); }
    if (kind === "sea") { place = "sea"; uniforms.water.value = 0; uniforms.swell.value = 0.35 + 0.55 * smooth(2, 6, age); uniforms.gap.value = 0.6 + 26 * smooth(0.2, 5.2, age) + 90 * smooth(4.6, 5.2, age); }
    // a bowl of peas; one rolls out, and lies still
    const bowlX = isTall ? 0.6 : 1.9; uniforms.bowlAt.value.set(bowlX, 0, 2.2); { const from = shot.view === "table" ? 99 : tableFrom + 1.0, go = clamp((t - from) / 3.4), way = 1 - (1 - go) ** 2; uniforms.peaAt.value.set(mix(bowlX - 0.9, isTall ? 0.75 : 1.75, way), go > 0 ? 0.15 + 0.95 * max(0, 1 - go * 9) : -5, mix(1.2, -1.35, way)); }
    uniforms.nameAt.value.set(0, 0, -2.5);

    eye.y += 0.02 * sin(t * 0.9); matrix.lookAt(eye, to, up); uniforms.turn.value.setFromMatrix4(matrix); uniforms.eye.value.copy(eye); uniforms.lens.value = Math.tan((min(92, fov * (isTall && kind !== "rings" ? 1.3 : 1)) * PI) / 360);
    wood.render(t, place, 0.08 + 0.12 * now.kick);
    return hypot(eye.x, eye.z);
  }

  return {
    draw(t, now) { draw(t, now); return now; },
    facts: () => ({events: events.map(({kind, from, to}) => [kind, +from.toFixed(2), +to.toFixed(2)]), shots: shots.map(({from, view}) => `${from.toFixed(2)} ${view}`)}),
    check: (t) => ({t, lens: 9, head: 1, paw: 1}),
    study,
  };
}
