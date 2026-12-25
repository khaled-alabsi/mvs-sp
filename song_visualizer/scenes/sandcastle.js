// "The Tide Knows": a castle of sand on a wide beach, and the sea that takes it and gives it back. It grows tower by tower with the song, from a hill as high as
// a hand to a city; each long bar the sea draws out and comes in, and twice it takes the castle, softly. One day and one night pass over it. Three great moments:
// the sea goes out for miles and comes home as one wave; a castle of standing water rises beside the one of sand, and they change places; all sand of the bay
// winds itself into a shell over the sea, with the moon in its mouth. Everything follows from the time alone.
import * as THREE from "three";
import {buildBeach} from "../kit/sandcastle-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const {PI, abs, cos, exp, floor, max, min, sin} = Math, TAU = PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const EVENT_BEATS = 16;

// second of the song, way of the sun, its colour, the sky above and at the horizon, the air in the shade, the deep water, night, clouds
const HOURS = [
  [0, [0.72, 0.5, 0.3], [0.86, 0.76, 0.6], 0x2470c4, 0x9cc4dc, 0x6c8cac, 0x0f7f8c, 0, 0.7],
  [30, [0.72, 0.48, 0.4], [0.94, 0.79, 0.58], 0x2868bc, 0xb8ccd0, 0x7088a8, 0x0f7a88, 0, 0.8],
  [47, [0.78, 0.3, 0.42], [1.35, 0.85, 0.42], 0x3a68b0, 0xffc98a, 0x8c88b0, 0x14707c, 0, 0.9],
  [64, [0.72, 0.13, 0.62], [1.4, 0.62, 0.26], 0x34509c, 0xff9a5c, 0x7c70a8, 0x155c70, 0, 1],
  [80, [0.55, 0.07, 0.8], [1.0, 0.62, 0.5], 0x2c4a88, 0xb4c8b4, 0x6c80a4, 0x125868, 0, 0.9],
  [92, [0.4, 0.05, 0.9], [0.4, 0.4, 0.6], 0x0c2458, 0x3a6c9c, 0x3c5890, 0x083c58, 0.8, 0.6],
  [100, [0.4, 0.05, 0.9], [0.3, 0.36, 0.6], 0x0a1c50, 0x2f5890, 0x385490, 0x08385c, 1, 0.55],
  [138, [-0.5, 0.05, 0.85], [0.4, 0.4, 0.6], 0x102460, 0x4c6ca4, 0x445c98, 0x083c5c, 1, 0.6],
  [147, [-0.7, 0.08, 0.7], [1.1, 0.6, 0.5], 0x3a58a8, 0xf0a0a0, 0x7c78b4, 0x14607c, 0, 0.9],
  [160, [-0.72, 0.24, 0.5], [1.35, 0.85, 0.62], 0x4a80d0, 0xffc8b0, 0x98a0c8, 0x14788c, 0, 0.9],
  [180, [-0.6, 0.42, 0.45], [1.25, 0.95, 0.75], 0x3f86d4, 0xffe0c4, 0xa0b0cc, 0x128490, 0, 0.8],
];
const MOON = V(-0.42, 0.46, 0.78).normalize();

const along = (keys, t) => { let n = 1; while (n < keys.length - 1 && keys[n][0] < t) n += 1; return mix(keys[n - 1][1], keys[n][1], smooth(keys[n - 1][0], keys[n][0], t)); };
// how high the beach stands, near enough for the eye
const groundOf = (x, z) => { const h = z > 10.5 ? max(-0.052 * (z - 10.5), -7.5) : z < -15 ? 0.1 * (-15 - z) + 2.4 * smooth(6, 40, -15 - z) : 0; return h + 0.1 + 0.9 * smooth(22, 45, z); };

export function buildSandcastle({renderer, song, random, study = ""}) {
  const beach = buildBeach(renderer), {uniforms, isTall} = beach, end = song.seconds, share = end / 178, beats = song.buildPulse().map((one) => one.t);
  const beatAt = (t) => beats.reduce((best, one) => (abs(one - t) < abs(best - t) ? one : best), beats[0]), placeAt = (t) => beats.indexOf(beatAt(t));

  // ---- the great moments: the loudest place of three windows, in an order chance picks ----
  const kinds = ["breathin", "castle", "spiral"]; for (let n = 2; n > 0; n -= 1) { const m = floor(random() * (n + 1)); [kinds[n], kinds[m]] = [kinds[m], kinds[n]]; }
  const events = [[48.6, 62], [104, 131], [153, 169.2]].map(([from, to], k) => { let best = -1, place = placeAt(from * share); beats.forEach((t, n) => { const until = beats[n + EVENT_BEATS]; if (t < from * share || !until || until > to * share) return; let sum = 0; for (let m = 0; m < EVENT_BEATS; m += 1) sum += song.read(song.loudness, beats[n + m]); if (sum > best) { best = sum; place = n; } }); return {kind: kinds[k], n: place, from: beats[place], to: beats[place + EVENT_BEATS]}; });
  const eventAt = (t) => events.find((one) => t >= one.from && t < one.to);

  // ---- the lives of the towers: [rises from, takes so long, falls from] twice; the sea takes what stands nearest to it first ----
  const rise = (from) => beatAt(from * share), sideOf = (k, many) => abs(((k / many - 0.25 + 1.5) % 1) - 0.5) * 2;
  const life = (t, lives) => { let g = 0; for (const [from, long_, falls] of lives) { const up = smooth(from, from + long_, t), down = smooth(falls, falls + 3.4, t); g = max(g, up * mix(1, 0.32, down) * (1 - 0.75 * smooth(falls + 5, falls + 11, t))); } return g; };
  const LAST = 169.6, coreLives = [[0.1, 7.5, 73.5 * share], [rise(79), 6, 172 * share]];
  const livesB = [0, 1, 2, 3, 4].map((k) => [[rise(6 + 2.6 * ((k * 2) % 5)), 2.6, (69 + 0.9 * k) * share], [rise(82 + 1.5 * k), 2.6, (LAST + 1.6) * share]]);
  const livesA = Array.from({length: 8}, (_, k) => [[rise(16 + 1.9 * ((k * 3) % 8)), 2.4, (65 + 4 * sideOf(k, 8)) * share], [rise(86 + 1.0 * ((k * 3) % 8)), 2.4, (LAST + 0.8 + sideOf(k, 8)) * share]]);
  const livesWall = Array.from({length: 64}, (_, k) => [[(29 + 13 * (((k + 32) % 64) / 64)) * share, 1.8, (62.2 + 5 * sideOf(k, 64)) * share], [(90 + 6 * (((k + 32) % 64) / 64)) * share, 1.8, (LAST - 0.4 + 2 * sideOf(k, 64)) * share]]);

  // ---- the sea ----
  const bar = (beats[8] - beats[0]) / 8, breathOf = (t) => 0.5 - 0.5 * cos((t / (bar * 8)) * TAU);
  const BASE = [[0, -0.6], [40, -0.52], [56, -0.4], [63, 0.02], [70, 0.42], [75, 0.25], [83, -0.62], [130, -0.55], [160, -0.45], [LAST - 2, -0.2], [LAST + 1.6, 0.36], [LAST + 3.4, 0.3], [175.6, -0.62], [180, -0.6]].map(([t, h]) => [t * share, h]);
  function seaOf(t) {
    let h = along(BASE, t) + 0.15 * breathOf(t); const e = eventAt(t); if (e?.kind === "breathin") { const s = t - e.from, D = e.to - e.from; h = mix(mix(h, -8.6, smooth(0, 3.6, s)), h, smooth(D - 2.6, D, s)); } return h;
  }
  // how far up the sand is still wet from the last waves
  const wetOf = (t) => { let high = -9; for (let k = 0; k < 14; k += 1) high = max(high, along(BASE, max(0, t - k)) + 0.15 * breathOf(t - k) - 0.012 * k); return high + 0.1; };

  // ---- the views ----
  const wide = isTall ? 1.3 : 1;
  const round = (a, r, y) => V(cos(a) * r, y, sin(a) * r);
  const VIEW = {
    hand: (u) => { const w = smooth(0.15, 0.95, u); return {eye: V(3.4 + 3.2 * w, 0.6 + 1.6 * w, 4.6 + 9.4 * w * wide), to: V(0, 0.55 + 3.8 * w, 0), fov: 44}; },
    hand2: (u) => ({eye: round(1.9 - 0.7 * u, 14.5 * wide, 3.0 + 1.6 * u), to: V(0, 4.6, 0), fov: 50}),
    mirror: (u) => ({eye: V(7 - 6 * u, 0, 22.5 * wide), low: 0.45, to: V(0.6, 3.9, 0), fov: 46}),
    orbit: (u, a) => ({eye: round(a + 0.5 * u, 20 * wide, 7.5 - 1.8 * u), to: V(0, 4.7, 0), fov: 46}),
    wallrun: (u, a) => ({eye: round(a + 0.28 * u, 11.7, 1.5 + 0.5 * u), to: round(a + 0.95 + 0.28 * u, 8.6, 1.5), fov: 56}),
    above: (u, a) => ({eye: round(a + 0.4 * u, 11 * wide, 19 - 3 * u), to: V(0, 1, 0), fov: 48}),
    court: (u, a) => ({eye: round(a + 0.3 * u, 8.2, 5.4 - 0.5 * u), to: round(a + 1.5 + 0.3 * u, 4.2, 3.7), fov: 58}),
    keep: (u, a) => ({eye: round(a + 1.0 * u, 6.0 * wide, 6.2 + 3.4 * u), to: V(0, 7.4 + 1.4 * u, 0), fov: 52}),
    foam: (u) => ({eye: V(-15 + 5 * u, 0, 17.5), low: 0.3, to: isTall ? V(-1.2, 2.6, 2) : V(1, 2.2, 5), fov: 50}),
    lookout: (u) => ({eye: V(-3.4 + 1.2 * u, 12.6 - 0.6 * u, -7.5), to: V(1, 3.5, 18), fov: 54}),
    far: (u) => ({eye: V(31 - 5 * u, 9 + u, 33 * wide), to: V(-3, 2.5, -9), fov: 46}),
    city: (u) => ({eye: V(-27 + 7 * u, 12.5, 3 - 3 * u), to: V(1, 2.6, -13), fov: 50}),
    shells: (u) => ({eye: V(-5.2 + 1.6 * u, 0, 18.6 - 0.5 * u), low: 0.55, to: V(-1.6 + u, 0.2, 9.5), fov: 46}),
    hills: (u) => ({eye: V(9 - 2 * u, 0, 17.5 * wide), low: 1.3, to: V(0, 0.9, 0), fov: 44}),
    taken: (u) => ({eye: V(12 - 2.5 * u, 4.2, 18.5 * wide), to: V(0, 2.4, 0), fov: 46}),
    name: (u) => ({eye: V(0.35 * u, 1.75 + 0.1 * u, (isTall ? 21.6 : 19.9) - 0.25 * u), to: V(0, -0.05, isTall ? 14.2 : 15.5), fov: isTall ? 48 : 42}),
    out0: (u) => ({eye: V(-3 + 5 * u, 0, 21 + 21 * u), low: 2.9, to: V(-9 + 4 * u, -5.5, 62 + 12 * u), fov: 58}),
    out1: (u) => ({eye: V(9 - 3 * u, 0, 25 - 4 * u), low: 3.6 - 1.2 * u, to: V(-2, 0.4 + 2.2 * u, 70), fov: 54}),
    twin0: (u) => (isTall ? {eye: V(-13 + 5 * u, 11, -19), to: V(1.5, 6.5, 26), fov: 50} : {eye: V(43 - 4 * u, 8, 6 + 3 * u), to: V(0, 6.5, 19), fov: 48}),
    twin1: (u) => (isTall ? {eye: V(13 - 4 * u, 13, -18), to: V(0, 6.5, 26), fov: 48} : {eye: V(-37 + 5 * u, 6.5 + 3 * u, 12), to: V(0, 6.6, 20), fov: 50}),
    wind0: (u) => ({eye: V(-9 + 4 * u, 0, 13), low: 3.4, to: V(1.5, 15.5, 46), fov: isTall ? 62 : 58}),
    wind1: (u) => ({eye: V(13 - 6 * u, 0, (isTall ? 4 : 13) + 3 * u), low: 3.2, to: V(2, 17, 46), fov: isTall ? 56 : 56}),
  };
  const shots = [], cut = (from, to, view, a = 0) => { if (to > from + 0.01) shots.push({from, to, view, a}); };
  const nameFrom = beatAt(174.9 * share), takenFrom = beatAt(169.4 * share), hillsFrom = beatAt(71.6 * share), hillsTo = beatAt(83 * share);
  const pool = (t) => { const s = t / share; return s < 17 ? ["hand2", "mirror"] : s < 44 ? ["orbit", "mirror", "above", "keep", "foam"] : s < 63 ? ["wallrun", "orbit", "court", "above", "mirror"] : s < 72 ? ["taken", "foam", "wallrun", "above"] : s < 83.2 ? ["shells", "hills", "foam"] : s < 97 ? ["orbit", "keep", "lookout", "mirror", "foam"] : s < 131 ? ["far", "city", "wallrun", "court", "lookout", "keep", "orbit"] : s < 143 ? ["shells", "mirror", "foam"] : ["city", "wallrun", "lookout", "far", "court", "above", "mirror"]; };
  cut(0, beatAt(8 * share), "hand");
  const fill = (from, to) => { let n = beats.indexOf(from), until = beats.indexOf(to); if (until < 0) until = placeAt(to); while (n < until) { const loud = song.read(song.loudness, beats[n] + 2); let next = n + (loud > 0.45 ? 8 : 10); if (until - next < 5) next = until; const list = pool(beats[n] + 0.1), fresh = list.filter((one) => !shots.slice(-2).some((shot) => shot.view === one)), free = fresh.length ? fresh : list.filter((one) => one !== shots.at(-1).view); cut(beats[n], beats[next], free[floor(random() * free.length)], 0.5 + 2.1 * random()); n = next; } };
  let at = shots[0].to; const names = {breathin: ["out0", "out1"], castle: ["twin0", "twin1"], spiral: ["wind0", "wind1"]};
  for (const one of events) { fill(at, one.from); const half = beats[one.n + 8]; cut(one.from, half, names[one.kind][0]); cut(half, one.to, names[one.kind][1]); at = one.to; } fill(at, takenFrom); cut(takenFrom, nameFrom, "taken"); cut(nameFrom, end + 1, "name");

  const colour = {a: new THREE.Color(), b: new THREE.Color()}, matrix = new THREE.Matrix4();
  function setHour(t, dark) {
    const s = t / share; let n = 1; while (n < HOURS.length - 1 && HOURS[n][0] < s) n += 1; let a = HOURS[n - 1], b = HOURS[n], u = smooth(a[0], b[0], s); if (dark) { a = b = HOURS[6]; u = 0; }
    uniforms.sun.value.set(...a[1].map((one, k) => mix(one, b[1][k], u))).normalize(); uniforms.sunCol.value.setRGB(...a[2].map((one, k) => mix(one, b[2][k], u))); [["zenith", 3], ["horizon", 4], ["airCol", 5], ["deepCol", 6]].forEach(([name, k]) => uniforms[name].value.copy(colour.a.set(a[k]).lerp(colour.b.set(b[k]), u)));
    uniforms.night.value = mix(a[7], b[7], u); uniforms.clouds.value = mix(a[8], b[8], u); uniforms.lamps.value = smooth(0.2, 0.9, uniforms.night.value) + 0.45 * smooth(76, 86, s) * (1 - smooth(88, 92, s)); uniforms.moonWay.value.copy(MOON);
  }

  function draw(t, now) {
    const shot = shots.find((one) => t < one.to) ?? shots.at(-1), u = clamp((t - shot.from) / (shot.to - shot.from)), pose = VIEW[shot.view](u, shot.a), e = eventAt(t), kind = e?.kind, s = e ? t - e.from : 0, D = e ? e.to - e.from : 1, sea = seaOf(t);
    setHour(t, kind === "spiral"); uniforms.time.value = t; uniforms.sea.value = sea; uniforms.swell.value = 0.3 + 0.5 * now.loud; uniforms.wetLine.value = kind === "breathin" ? 0.2 : wetOf(t); uniforms.kick.value = now.kick; uniforms.loud.value = now.loud; uniforms.passes.value = 2;

    // the castle: every tower in its own growth, a beat makes the young ones rise in steps
    const step = (g) => g; uniforms.core.value = step(life(t, coreLives)); livesB.forEach((one, k) => { uniforms.ringB.value[k] = life(t, one); }); livesA.forEach((one, k) => { uniforms.ringA.value[k] = life(t, one); }); livesWall.forEach((one, k) => { uniforms.wall.value[k] = life(t, one); });
    uniforms.terrace.value[0] = max(smooth(14, 22, t / share) * (1 - 0.8 * smooth(67, 74, t / share)), smooth(83, 90, t / share) * (1 - 0.8 * smooth(LAST + 1, LAST + 4, t / share))); uniforms.terrace.value[1] = max(smooth(4, 12, t / share) * (1 - 0.8 * smooth(70, 76, t / share)), smooth(79, 86, t / share) * (1 - 0.8 * smooth(LAST + 1.5, LAST + 4.5, t / share)));
    uniforms.city.value = smooth(93, 104, t / share) * (1 - smooth(LAST - 1, LAST + 3, t / share));
    const one = song.bandsAt(t), two = song.bandsAt(max(0, t - 0.035)), three = song.bandsAt(max(0, t - 0.07)); for (let k = 0; k < 64; k += 1) { const m = floor((min(k, 63) * one.length) / 64); uniforms.bands.value[k] = clamp((one[m] * 3 + two[m] * 2 + three[m]) / 6); }

    // the great moments
    uniforms.bay.value = kind === "breathin" ? 1 : 0; uniforms.waveHigh.value = 0;
    if (kind === "breathin") { const go = clamp((s - (D - 6.0)) / 6.0); uniforms.waveHigh.value = max(0, (mix(1, 8.5, smooth(0, 0.6, go)) - sea) * smooth(0, 0.15, go)); uniforms.waveZ.value = mix(125, 30, go ** 0.8); uniforms.swell.value *= 0.4; }
    const turnOver = smooth(D * 0.5, D * 0.74, s); uniforms.twin.value = kind === "castle" ? 1 : 0; uniforms.glass.value = kind === "castle" ? turnOver * (1 - smooth(D - 0.9, D, s)) : 0; uniforms.twinGlass.value = 1 - turnOver;
    if (kind === "castle") { const up = smooth(0, 4.2, s), down = smooth(D - 1.1, D + 0.4, s); uniforms.twinAt.value.set(0, sea - 0.4 - 16.5 * (1 - up) - 6 * down, 38); }
    uniforms.shellOn.value = kind === "spiral" ? 1 : 0; uniforms.ribbons.value = kind === "spiral" ? smooth(0, 1.5, s) * (1 - 0.6 * smooth(D - 2, D, s)) : 0;
    if (kind === "spiral") { uniforms.shellBig.value = 10.5 * (1 + 0.012 * now.kick); uniforms.shellWound.value = smooth(-1.6, D * 0.52, s); uniforms.shellGone.value = smooth(D - 3.0, D + 0.3, s); uniforms.shellAt.value.set(1, 18.5 - 7 * uniforms.shellGone.value + 0.4 * sin(t * 0.7), 46); }
    uniforms.nameOn.value = shot.view === "name" ? 1 : 0; uniforms.nameAt.value.set(0, 0, 16.6); uniforms.nameWide.value = isTall ? 3.0 : 4.4;

    // the eye, never in the sand and never in the sea but where the wave comes
    const {eye, to, fov, low = 0} = pose; const floor_ = max(groundOf(eye.x, eye.z), sea + 0.05); eye.y = low ? max(floor_ + low, eye.y) : max(eye.y, floor_ + 0.35);
    eye.y += 0.02 * sin(t * 0.9); matrix.lookAt(eye, to, V(0, 1, 0)); uniforms.turn.value.setFromMatrix4(matrix); uniforms.eye.value.copy(eye); uniforms.lens.value = Math.tan((min(88, fov * (isTall ? 1.3 : 1)) * PI) / 360);
    beach.render(t, 0.08 + 0.12 * now.kick);
    return shot;
  }

  return {
    draw(t, now) { draw(t, now); return now; },
    facts: () => ({events: events.map(({kind, from, to}) => [kind, +from.toFixed(2), +to.toFixed(2)]), shots: shots.map(({from, view}) => `${from.toFixed(2)} ${view}`)}),
    check: (t) => ({t, lens: 9, head: 1, paw: 1}),
    study,
  };
}
