// "Wolf Hour": a steep old town at three at night, in which only the shadows move. The clock stands still, nobody is awake, and over the moonlit walls runs a pack
// that nothing throws: it bends over sills and steps, gathers on the beat, sits and turns its head. 64 gables' shadows on the long wall of the square play the song.
// Three great moments: the moon comes down to the roofs and the pack runs round on it; all shadows let go of their houses and one stands up over the square and
// howls; the eye itself runs with the pack, along lanes and over roofs. It ends at one minute past three. Everything follows from the time alone.
import * as THREE from "three";
import {buildNight} from "../kit/clocktown-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const {PI, abs, cos, floor, max, min, sin} = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const EVENT_BEATS = 24, RUN_SPEED = 21;

// second of the song, the moon's colour, its light, the sky above and at the horizon, the air in the shade
const HOURS = [
  [0, [1.0, 0.97, 0.88], [0.62, 0.78, 1.1], 0x050b1e, 0x1c3a62, 0x1b2c4c],
  [38, [1.0, 0.95, 0.82], [0.62, 0.80, 1.05], 0x04101c, 0x174a5c, 0x16343f],
  [60, [1.0, 0.92, 0.72], [0.70, 0.82, 0.98], 0x0a0c24, 0x2c3a6c, 0x232a4c],
  [92, [1.0, 0.84, 0.58], [0.95, 0.80, 0.66], 0x130a22, 0x54304e, 0x33243e],
  [111, [0.9, 0.96, 1.0], [0.55, 0.75, 1.1], 0x040c1c, 0x16385c, 0x182c48],
  [128, [1.0, 0.72, 0.50], [1.0, 0.66, 0.50], 0x160818, 0x5c2a38, 0x36202c],
  [150, [1.0, 0.90, 0.72], [0.80, 0.82, 0.95], 0x0a0c26, 0x2e3a70, 0x24284a],
  [172, [1.0, 0.97, 0.88], [0.62, 0.78, 1.1], 0x050b1e, 0x1c3a62, 0x1b2c4c],
];

const bendOf = (z) => 4 * sin(z * 0.045) * smooth(0, -30, z);

export function buildClocktown({renderer, song, random, study = ""}) {
  const night = buildNight(renderer), {uniforms, isTall} = night, end = song.seconds, share = end / 180, beats = song.buildPulse().map((one) => one.t);
  const beatAt = (t) => beats.reduce((best, one) => (abs(one - t) < abs(best - t) ? one : best), beats[0]), placeAt = (t) => beats.indexOf(beatAt(t));

  // ---- the great moments: the loudest place of three windows, in an order chance picks ----
  const kinds = ["moon", "unhook", "run"]; for (let n = 2; n > 0; n -= 1) { const m = floor(random() * (n + 1)); [kinds[n], kinds[m]] = [kinds[m], kinds[n]]; }
  const events = [[59.7, 77.5], [90, 111], [147, 172.6]].map(([from, to], k) => { let best = -1, place = placeAt(from * share); beats.forEach((t, n) => { const until = beats[n + EVENT_BEATS]; if (t < from * share || !until || until > to * share) return; let sum = 0; for (let m = 0; m < EVENT_BEATS; m += 1) sum += song.read(song.loudness, beats[n + m]); if (sum > best) { best = sum; place = n; } }); return {kind: kinds[k], n: place, from: beats[place], to: beats[place + EVENT_BEATS]}; });
  const eventAt = (t) => events.find((one) => t >= one.from && t < one.to);
  const quiet = [[21.2, 28.2], [55.4, 59.7], [111, 128]].map(([from, to]) => [from * share, to * share]), isQuiet = (t) => quiet.some(([from, to]) => t >= from - 0.2 && t < to - 0.2);

  // ---- the views; `z` is where in the lane the shot begins, `s` its age ----
  const wide = isTall ? 1.3 : 1;
  const lane = (z, off = 0) => V(bendOf(z) + off, 0, z);
  const VIEW = {
    tower: ({s}) => ({eye: V(4.5 - 0.5 * s, 1.3 + 0.12 * s, 2 + 0.7 * s), to: V(-0.5, 12.5, 47), fov: isTall ? 50 : 56}),
    lane: ({z, s}) => { const at = lane(z + 2.4 * s, 1.6); return {eye: at.setY(1.5), to: lane(z + 2.4 * s + 12, -2.6).setY(3.4), fov: 60}; },
    low: ({z, s}) => { const at = lane(z + 1.6 * s, 2.4); return {eye: at.setY(0.42), to: lane(z + 1.6 * s + 8, -3.2).setY(2.4), fov: 64}; },
    wall: ({z, s}) => { const at = lane(z + 3.4 * s, 1.9); return {eye: at.setY(2.6), to: lane(z + 3.4 * s + 3.6, -4.3).setY(3.5), fov: isTall ? 58 : 64}; },
    up: ({z, s}) => { const at = lane(z + 1.2 * s, 2.0); return {eye: at.setY(1.1), to: lane(z + 1.2 * s + 7, -3.4).setY(7.5), fov: 66}; },
    roofs: ({z, s}) => ({eye: lane(z + 2.2 * s, 8 - 0.5 * s).setY(19 - 0.3 * s), to: lane(z + 13 + 2.2 * s, -6).setY(4.5), fov: 58}),
    gables: ({s}) => ({eye: V(3.5 - 0.3 * s, 2.4 + 0.1 * s, 7 + 0.7 * s), to: V(-15, 5.4, 21.5 + 0.3 * s), fov: isTall ? 60 : 66}),
    gables2: ({s}) => ({eye: V(-3.5 + 0.2 * s, 1.0, 34 - 0.9 * s), to: V(-14.5, 5.0, 14), fov: 66}),
    dial: ({s}) => ({eye: V(-5.5 + 0.7 * s, 15.5 + 0.2 * s, 30 + 0.5 * s), to: V(0, 19.4, 44), fov: isTall ? 40 : 42}),
    square: ({s}) => ({eye: V(11 - 0.5 * s, 8.5 - 0.3 * s, 3 + 0.6 * s), to: V(-6, 6.0, 38), fov: 60}),
    fountain: ({s}) => ({eye: V(9.4 - 0.4 * s, 1.2, 13 + 0.25 * s), to: V(-3, 4.8, 28), fov: 58}),
    sit: ({s, odd}) => (odd ? {eye: V(-3.5 - 0.2 * s, 1.1 + 0.05 * s, 4.5 + 0.25 * s), to: V(-14.5, 5.6, 15.5), fov: isTall ? 62 : 66} : {eye: V(0.5 - 0.3 * s, 1.6 + 0.05 * s, 23 - 0.25 * s), to: V(-14.5, 5.0, 14.5), fov: isTall ? 58 : 60}),
    moon0: ({s}) => ({eye: V(5.2 - 0.5 * s, 1.5 + 0.4 * s, 1 + 1.0 * s), to: V(0, 16.5, 46), fov: 66}),
    moon1: ({s}) => ({eye: V(-9 + 1.2 * s, 9.5 + 0.6 * s, 4 + 0.6 * s), to: V(3.0, 19, 46), fov: 64}),
    form0: ({s}) => ({eye: V(6.5 - 0.5 * s, 1.6, 0 + 0.7 * s), to: V(-3.5, 15.0, 46), fov: isTall ? 66 : 70}),
    form1: ({s}) => ({eye: V(9 - 0.6 * s, 9 + 0.3 * s, 3 + 0.4 * s), to: V(-3.5, 17.5, 46), fov: 68}),
    last: ({u}) => ({eye: V(3.2 - 0.6 * u, 16.8, 29.5 + 3.5 * u), to: V(0, 18.75, 44), fov: isTall ? 34 : 31}),
  };
  // the way of the eye that runs with the pack: low through the lane, up over the roofs, and down again
  const runWay = (s, D) => { const z = -260 + RUN_SPEED * s + 2 * sin(s * 1.3), lift = smooth(0.36 * D, 0.5 * D, s) * (1 - smooth(0.64 * D, 0.76 * D, s)); return V(bendOf(z) + 1.2 * sin(s * 1.9) * (1 - lift) + 5 * lift ** 6, 0.95 + 0.35 * sin(s * 3.1) + 18 * lift, z); };
  const shots = [], cut = (from, to, view, extra = {}) => { if (to > from + 0.01) shots.push({from, to, view, z: -150 + floor(random() * 15) * 7, ...extra}); };
  const lastFrom = beatAt(172.7 * share);
  const pool = (t) => { const s = t / share; return s < 39 ? ["lane", "wall", "gables", "low", "up", "dial"] : s < 60 ? ["wall", "gables", "roofs", "lane", "fountain", "low"] : s < 111 ? ["gables", "wall", "square", "low", "up", "gables2", "roofs"] : ["gables2", "wall", "low", "fountain", "roofs", "lane", "gables"]; };
  cut(0, beatAt(6.4 * share), "tower");
  const fill = (from, to) => { let n = beats.indexOf(from), until = beats.indexOf(to); while (n < until) { const t = beats[n], loud = song.read(song.loudness, t + 2), hush = isQuiet(t + 0.5); let next = n + (hush ? 14 : loud > 0.5 ? 8 : 12); if (until - next < 6) next = until; const list = hush && shots.at(-1).view !== "sit" ? ["sit"] : pool(t + 0.1), fresh = list.filter((one) => !shots.slice(-3).some((shot) => shot.view === one)), free = fresh.length ? fresh : list.filter((one) => one !== shots.at(-1).view); cut(t, beats[next], free[floor(random() * free.length)], {hush}); n = next; } };
  let at = shots[0].to; const names = {moon: ["moon0", "moon1"], unhook: ["form0", "form1"], run: ["run"]};
  for (const one of events) { fill(at, one.from); const half = beats[one.n + EVENT_BEATS / 2], [first, second] = names[one.kind]; if (second) { cut(one.from, half, first); cut(half, one.to, second); } else cut(one.from, one.to, first); at = one.to; }
  fill(at, lastFrom); cut(lastFrom, end + 1, "last");

  const colour = {a: new THREE.Color(), b: new THREE.Color()}, matrix = new THREE.Matrix4();
  function setHour(t) {
    const s = t / share; let n = 1; while (n < HOURS.length - 1 && HOURS[n][0] < s) n += 1; const a = HOURS[n - 1], b = HOURS[n], u = smooth(a[0], b[0], s);
    uniforms.moonCol.value.setRGB(...a[1].map((one, k) => mix(one, b[1][k], u))); uniforms.keyCol.value.setRGB(...a[2].map((one, k) => mix(one, b[2][k], u))); [["zenith", 3], ["horizon", 4], ["airCol", 5]].forEach(([name, k]) => uniforms[name].value.copy(colour.a.set(a[k]).lerp(colour.b.set(b[k]), u)));
  }
  // the pack runs faster while the song is loud, and each beat is a leap
  const beatsUntil = (t) => { const n = max(0, beats.findLastIndex((beat) => beat <= t)), to = beats[n + 1] ?? beats[n] + 0.44; return n + clamp((t - beats[n]) / (to - beats[n])); };

  function draw(t, now) {
    const shot = shots.find((one) => t < one.to) ?? shots.at(-1), s = t - shot.from, u = clamp(s / (shot.to - shot.from)), e = eventAt(t), kind = e?.kind, D = e ? e.to - e.from : 1, age = e ? t - e.from : 0;
    setHour(t);
    let pose, up = V(0, 1, 0);
    if (kind === "run") { const eye = runWay(age, D), to = runWay(age + 0.55, D), side = runWay(age + 0.3, D).x - runWay(age - 0.3, D).x; to.y = mix(to.y, to.y - 3.2, smooth(0.42 * D, 0.52 * D, age) * (1 - smooth(0.7 * D, 0.8 * D, age))); to.x -= 1.4; pose = {eye, to, fov: 82}; up = V(-0.06 * side, 1, 0).normalize(); } else pose = VIEW[shot.view]({u, s, z: shot.z, odd: shots.filter((one) => one.view === shot.view && one.from < shot.from).length % 2 === 1});
    const {eye, to, fov} = pose, hops = beatsUntil(t), way = 7.4 * song.read(song.travelled, t), isSquare = ["gables", "gables2"].includes(shot.view);

    // the moon's place: over the right hand roofs, and right behind the tower when it comes down
    const near = kind === "moon" ? smooth(0, 0.34 * D, age) * (1 - smooth(D - 0.7, D + 0.3, age)) : 0; uniforms.key.value.set(mix(0.46, 0.13, near), mix(0.64, 0.40, near), mix(0.62, 0.92, near)).normalize(); uniforms.moonSize.value = mix(0.06, isTall ? 0.40 : 0.44, near);
    const packs = kind === "moon" ? 0.35 : kind === "unhook" || shot.view === "last" || shot.view === "sit" ? 0 : kind === "run" ? 0.86 : isSquare ? 0.12 : shot.view === "tower" ? 0.3 : 0.3 + 0.5 * smooth(0.25, 0.6, song.read(song.loudness, shot.from + 1.5));
    const howls = kind === "unhook" ? smooth(0.40 * D, 0.5 * D, age) * (1 - smooth(D - 0.8, D, age)) : 0;
    for (const [name, value] of Object.entries({time: t, kick: now.kick, loud: now.loud, moonPack: kind === "moon" ? 0.92 * smooth(0.22 * D, 0.5 * D, age) : 0, packNear: packs, packRun: hops * 1.0, packWay: kind === "run" ? eye.z + 3 * sin(t * 1.1) + 2.2 * age : way * 1.6,
      eqOn: isSquare ? 1 : 0, sitOn: shot.view === "sit" ? smooth(0, 0.9, s) : 0, sitUp: shot.view === "sit" ? smooth(0.55, 0.75, u) : 0, shadows: kind === "unhook" ? 0 : 1, formOn: kind === "unhook" ? smooth(0.03 * D, 0.2 * D, age) * (1 - smooth(D - 0.35, D, age)) : 0, formUp: howls, howl: howls * (0.6 + 0.6 * now.loud),
      lampsOn: 1, lampsFrom: kind === "unhook" ? mix(-60, 130, smooth(0.42 * D, 0.8 * D, age)) : -900, hands: shot.view === "last" && t > beatAt(176.4 * share) ? 1 : 0, nameOn: shot.view === "last" ? smooth(1.2, 2.4, s) : 0, spin: hops * 0.16, passes: 2})) uniforms[name].value = value;
    uniforms.formAt.value.set(-6.5, mix(-26, 0.2, smooth(0.02 * D, 0.32 * D, age)), 40);
    const one = song.bandsAt(t), two = song.bandsAt(max(0, t - 0.035)), three = song.bandsAt(max(0, t - 0.07)); for (let k = 0; k < 64; k += 1) { const m = floor((k * one.length) / 64); uniforms.bands.value[k] = clamp((one[m] * 3 + two[m] * 2 + three[m]) / 6); }

    eye.y += 0.02 * sin(t * 0.9) + (kind === "unhook" ? 0.05 * now.kick * sin(t * 50) : 0); matrix.lookAt(eye, to, up); uniforms.turn.value.setFromMatrix4(matrix); uniforms.eye.value.copy(eye); uniforms.lens.value = Math.tan((min(96, fov * (isTall ? wide : 1)) * PI) / 360);
    night.render(t, 0.10 + 0.16 * now.kick);
  }

  return {
    draw(t, now) { draw(t, now); return now; },
    facts: () => ({events: events.map(({kind, from, to}) => [kind, +from.toFixed(2), +to.toFixed(2)]), shots: shots.map(({from, view}) => `${from.toFixed(2)} ${view}`)}),
    check: (t) => ({t, lens: 9, head: 1, paw: 1}),
    study,
  };
}
