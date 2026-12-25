// "Sugar Lightning": the eye flies along a street without end through a town of cake and glazed sugar, under a storm sky of pink clouds. The houses bounce like jelly
// on the beat, first one side and then the other, the bass runs through the street as a wave, 64 sprinkles along each kerb stand up and play the song, and lightning
// of sugar comes with the snare. Three great moments: the sky winds itself into one ball of candy floss; the street melts and the houses sail on a river of
// chocolate; sweets rain down and tumble through the air. At the end the storm opens, and one big sweet stands in the street. Everything follows from the time alone.
import * as THREE from "three";
import {buildTown} from "../kit/candy-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const {PI, abs, atan2, cos, exp, floor, max, min, sin} = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const EVENT_BEATS = 24;

// second of the song, the light, the sky above and at the horizon, the clouds, the air in the shade
const HOURS = [
  [0, 0xffc49a, 0x241a66, 0xe06a96, 0xf48cc0, 0x5a50b0],
  [32, 0xffd8a8, 0x17408e, 0xe88cb0, 0xffa4cc, 0x4a64b8],
  [50, 0xffe0b0, 0x0f5ca4, 0xf2a8b4, 0xffb4d4, 0x4a7cc0],
  [72, 0xffa890, 0x34125e, 0xc8487c, 0xe070b8, 0x5e3ea0],
  [94, 0xffe2b4, 0x0a6a8c, 0xa8d8c8, 0xffc0cc, 0x3f8cac],
  [124, 0xd8c4ff, 0x120f48, 0x5a48b0, 0x9078e8, 0x3c409c],
  [142, 0xffc098, 0x2a1a70, 0xe87090, 0xf488c4, 0x584cac],
  [172, 0xffdcac, 0x1c4c9c, 0xf0a0b0, 0xffb0cc, 0x5068b8],
  [179, 0xffecc4, 0x2a86d0, 0xffd0b4, 0xffd8e0, 0x6a9cd4],
];
const bendOf = (z) => 5 * sin(z * 0.035), hillOf = (z) => 0.7 * sin(z * 0.06);

export function buildCandy({renderer, song, random, study = ""}) {
  const town = buildTown(renderer), {uniforms, isTall} = town, end = song.seconds, share = end / 180, beats = song.buildPulse().map((one) => one.t);
  const beatAt = (t) => beats.reduce((best, one) => (abs(one - t) < abs(best - t) ? one : best), beats[0]), placeAt = (t) => beats.indexOf(beatAt(t));

  // ---- the great moments: the loudest place of three windows, in an order chance picks ----
  const kinds = ["floss", "river", "rain"]; for (let n = 2; n > 0; n -= 1) { const m = floor(random() * (n + 1)); [kinds[n], kinds[m]] = [kinds[m], kinds[n]]; }
  const events = [[48.5, 72.4], [102.8, 127], [149.2, 173.5]].map(([from, to], k) => { let best = -1, place = placeAt(from * share); beats.forEach((t, n) => { const until = beats[n + EVENT_BEATS]; if (t < from * share || !until || until > to * share) return; let sum = 0; for (let m = 0; m < EVENT_BEATS; m += 1) sum += song.read(song.loudness, beats[n + m]); if (sum > best) { best = sum; place = n; } }); return {kind: kinds[k], n: place, from: beats[place], to: beats[place + EVENT_BEATS]}; });
  const eventAt = (t) => events.find((one) => t >= one.from && t < one.to);
  const lastFrom = beatAt(174 * share), wayAt = (t) => 20 + 5.2 * song.read(song.travelled, min(t, lastFrom)) + 0.55 * max(t - lastFrom, 0);

  // ---- the views: the eye always goes on along the street, \`z\` is how far it has come ----
  const at = (z, x, y) => V(bendOf(z) + x, hillOf(z) + y, z);
  const VIEW = {
    street: ({z, s}) => ({eye: at(z, 0.9 * sin(s * 0.5), 1.9), to: at(z + 14, 0, 3.0), fov: 64}),
    low: ({z, s, turn}) => ({eye: at(z, turn * (2.5 - 0.1 * s), 0.85), to: at(z + 7, turn * 3.4, 1.8), fov: 66}),
    side: ({z, turn}) => ({eye: at(z, -turn * 2.6, 2.1), to: at(z + 5.5, turn * 6.6, 3.0), fov: 62}),
    roofs: ({z, s, turn}) => ({eye: at(z, turn * (3.4 - 0.4 * s), 11.5 - 0.25 * s), to: at(z + 17, -turn * 1.5, 1.6), fov: 58}),
    up: ({z, turn}) => ({eye: at(z, -turn * 1.6, 1.0), to: at(z + 8, turn * 5.2, 5.6), fov: 68}),
    glide: ({z, u, turn}) => ({eye: at(z, turn * 1.2, mix(7.5, 2.2, u)), to: at(z + 13, -turn * 0.8, mix(3.0, 3.4, u)), fov: 60}),
    lolly: ({z, turn}) => ({eye: at(z, turn * 2.2, 3.6), to: at(z + 7, turn * 5.4, 4.1), fov: 54}),
    floss: ({z, u}) => ({eye: at(z, 1.5 * sin(u * 5), mix(1.6, 6.0, u)), to: at(z + 26, 0, mix(7.0, 10.5, u)), fov: 74}),
    river: ({z, s}) => ({eye: at(z, 1.3 * sin(s * 0.8), 1.45 + 0.22 * sin(s * 2.1)), to: at(z + 11, 0.8 * sin(s * 0.8 + 0.7), 2.7), fov: 74}),
    rain: ({z, u, s}) => ({eye: at(z, 1.6 * cos(s * 0.45), mix(1.5, 5.0, smooth(0, 1, u))), to: at(z + 12, 0, mix(4.2, 3.6, u)), fov: 72}),
    last: ({z, u}) => ({eye: at(z, mix(0.7, 0.05, u), mix(2.4, 2.75, u)), to: at(z + 9, 0, 3.0), fov: isTall ? 58 : 52}),
  };
  const shots = [], cut = (from, to, view) => { if (to > from + 0.01) shots.push({from, to, view, turn: random() < 0.5 ? -1 : 1}); };
  const pool = (t) => { const s = t / share; return s < 33 ? ["low", "side", "street", "lolly", "roofs"] : s < 90 ? ["side", "street", "up", "glide", "low", "roofs"] : ["roofs", "side", "low", "glide", "up", "street", "lolly"]; };
  cut(0, beatAt(8.9 * share), "glide");
  const fill = (from, to) => { let n = beats.indexOf(from); const until = beats.indexOf(to); while (n < until) { const t = beats[n], loud = song.read(song.loudness, t + 2); let next = n + (loud > 0.5 ? 8 : 12); if (until - next < 6) next = until; const list = pool(t + 0.1).filter((one) => !shots.slice(-3).some((shot) => shot.view === one)); cut(t, beats[next], list[floor(random() * list.length)]); n = next; } };
  let from = shots[0].to; for (const one of events) { fill(from, one.from); cut(one.from, one.to, one.kind); from = one.to; } fill(from, lastFrom); cut(lastFrom, end + 1, "last");

  const bolts = song.pickHits(song.snares, 1.9, 0.35).map((one) => ({...one, side: (random() - 0.5) * 0.9, seed: random() * 50}));
  const colour = {a: new THREE.Color(), b: new THREE.Color()}, matrix = new THREE.Matrix4();
  function setHour(t) {
    const s = t / share; let n = 1; while (n < HOURS.length - 1 && HOURS[n][0] < s) n += 1; const a = HOURS[n - 1], b = HOURS[n], u = smooth(a[0], b[0], s);
    ["keyCol", "zenith", "horizon", "cloudCol", "airCol"].forEach((name, k) => uniforms[name].value.copy(colour.a.set(a[k + 1]).lerp(colour.b.set(b[k + 1]), u)));
  }
  // one hop of jelly after a beat: pressed flat, then up, then still
  const wobble = (age, much) => -much * exp(-4.6 * age) * cos(13 * age);

  function draw(t, now) {
    const shot = shots.find((one) => t < one.to) ?? shots.at(-1), s = t - shot.from, u = clamp(s / (shot.to - shot.from)), e = eventAt(t), kind = e?.kind, D = e ? e.to - e.from : 1, age = e ? t - e.from : 0;
    setHour(t);
    const z = wayAt(t), {eye, to, fov} = VIEW[shot.view]({u, s, z, turn: shot.turn}), n = max(0, beats.findLastIndex((beat) => beat <= t)), after = t - (beats[n] ?? 0), step = (beats[n + 1] ?? beats[n] + 0.49) - beats[n], loud = song.read(song.loudness, t);
    const much = 0.07 + 0.24 * loud, hopNow = wobble(after, much), hopBefore = wobble(after + step, much);
    const swept = (from_, to_) => smooth(0, from_, age) * (1 - smooth(D - to_, D, age)), hit = bolts.findLast((one) => one.t <= t), since = hit ? t - hit.t : 9, aim = atan2(to.x - eye.x, to.z - eye.z);
    for (const [name, value] of Object.entries({time: t, kick: now.kick, loud: now.loud, swell: 0.10 + 0.30 * loud, beatWay: n + clamp(after / step), hopA: n % 2 ? hopBefore : hopNow, hopB: n % 2 ? hopNow : hopBefore,
      melt: kind === "river" ? swept(1.6, 1.2) : 0, rain: kind === "rain" ? 0.62 * swept(1.2, 0.8) : 0, fall: kind === "rain" ? 7.5 * age : 0, floss: kind === "floss" ? 0.3 + 11.7 * swept(4.5, 0.9) : 0, wind: kind === "floss" ? swept(2.0, 1.0) : 0,
      signOn: shot.view === "last" ? 1 : 0, nameOn: shot.view === "last" ? smooth(0.6, 1.6, s) : 0, spin: 0.34 * song.read(song.travelled, t), bolt: shot.view === "last" ? 0 : (hit?.s ?? 0) * exp(-since * 5.5) * (0.75 + 0.25 * cos(since * 60)), boltAt: aim + (hit?.side ?? 0), boltSeed: hit?.seed ?? 0, passes: 2})) uniforms[name].value = value;
    uniforms.key.value.set(-0.52, 0.50, 0.42).normalize();
    uniforms.flossAt.value.set(bendOf(z + 34), hillOf(z + 34) + mix(26, 15.5, smooth(0, 3.5, age)), z + 34); const sign = wayAt(lastFrom) + 9.5; uniforms.signAt.value.set(bendOf(sign), hillOf(sign) + 3.05, sign);
    const one = song.bandsAt(t), two = song.bandsAt(max(0, t - 0.035)), three = song.bandsAt(max(0, t - 0.07)); for (let k = 0; k < 64; k += 1) { const m = floor((k * one.length) / 64); uniforms.bands.value[k] = clamp((one[m] * 3 + two[m] * 2 + three[m]) / 6); }
    eye.y += 0.03 * sin(t * 1.1); matrix.lookAt(eye, to, V(0.05 * sin(t * 0.4), 1, 0).normalize()); uniforms.turn.value.setFromMatrix4(matrix); uniforms.eye.value.copy(eye); uniforms.lens.value = Math.tan((min(96, fov * (isTall ? 1.22 : 1)) * PI) / 360);
    town.render(t, 0.06 + 0.12 * now.kick);
  }

  return {
    draw(t, now) { draw(t, now); return now; },
    facts: () => ({events: events.map(({kind, from: one, to: two}) => [kind, +one.toFixed(2), +two.toFixed(2)]), bolts: bolts.length, shots: shots.map(({from: one, view}) => `${one.toFixed(2)} ${view}`)}),
    check: (t) => ({t, lens: 9, head: 1, paw: 1}),
    study,
  };
}
