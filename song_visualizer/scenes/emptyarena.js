// "Nobody Claps": an arena with tens of thousands of folding seats and nobody in them, one lamp, one bar that lifts itself and falls on the beat, again and again. The
// seats do the clapping: they fold down and light up as the equalizer, and snap on every snare. In the loudest parts a wave runs round the stands, the rows come
// apart to turning rings, or the stands close to a sphere overhead. In the breakdown all is dark, and the seats clap with a heart. Everything follows from the time.
import * as THREE from "three";
import {buildPlatform} from "../kit/emptyarena-platform.js";
import {buildStands, roundPlace, rowPlace} from "../kit/emptyarena-seats.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage, buildStars} from "../kit/stage.js";

const {PI, abs, cos, exp, floor, max, min, sin} = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SHOT_BEATS = 8, LIFT_BEATS = 4, TOP = 1.75;                // one lift takes four beats: up on two, a hold, and the fall that lands on the first beat of the next
const LIGHT = [[[1.0, 0.36, 0.06], [1.0, 0.08, 0.2]], [[0.1, 0.5, 1.0], [0.62, 0.16, 1.0]], [[1.0, 0.12, 0.3], [0.3, 0.3, 1.0]], [[0.1, 0.85, 0.8], [0.15, 0.3, 1.0]]];

export function buildEmptyarena({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {glow: 0.5, glowRadius: 0.55, glowFrom: 0.8, contrast: 0.4, tallWider: 1, background: 0x010205}), {isTall} = stage, W = isTall ? 1 : 0, end = song.seconds;
  const beats = song.buildPulse().map((one) => one.t), loudest = max(...song.parts.map((part) => part.level));
  const levelAt = (t) => song.parts[max(0, song.parts.findLastIndex((part) => part.t <= t))].level / loudest, isLoud = (t) => levelAt(t) > 0.8;
  const beatFrom = (t) => max(0, beats.findIndex((beat) => beat >= t - 0.06));

  // 1. The breakdown: from where the middle of the song falls quiet to the drop after its quietest part
  const liftList = song.findLiftBeats(0.2).map((one) => one.t);
  const quiet = song.parts.filter((part) => part.t > end * 0.3 && part.t < end * 0.85).reduce((least, part) => (part.level < least.level ? part : least));
  const wake = liftList.find((t) => t > quiet.t + 1), dark = [...song.parts].reverse().find((part) => part.t < quiet.t && part.level > loudest * 0.5), stop = song.parts[song.parts.indexOf(dark) + 1].t;

  // 2. The great moments, in an order chance picks
  const kindList = ["wave", "rings", "ball"];
  for (let n = 2; n > 0; n -= 1) { const m = floor(random() * (n + 1)); [kindList[n], kindList[m]] = [kindList[m], kindList[n]]; }
  const spanList = song.findExtremeSpans(0.85), dropOf = (span) => liftList.find((t) => abs(t - span.from) < 1.2) ?? span.from;
  const early = spanList.filter((span) => span.to < stop && span.to - span.from > 5), late = spanList.filter((span) => span.from > wake + 6 && span.to - span.from > 5);
  const eventList = [[early[1] ?? early[0], kindList[0]], [early.at(-1), kindList[1]], [spanList.find((span) => abs(span.from - wake) < 1.5), kindList[2]], [late.at(-1), kindList[2] === "ball" ? "all" : "ball"]]
    .filter(([span]) => span).map(([span, kind]) => ({kind, from: dropOf(span), to: beats[beatFrom(min(span.to, end - 5))]}));
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);
  const grown = (kinds, t) => eventList.reduce((most, one) => (kinds.includes(one.kind) ? max(most, smooth(one.from - 0.1, one.from + 0.24, t) * (1 - smooth(one.to - 0.3, one.to, t))) : most), 0);

  // 3. The bar's work. The slam sits on the first beat of the song's own bars, which the drops give
  const first = beatFrom(liftList[0]) % LIFT_BEATS, isStill = (t) => t > stop + 0.2 && t < wake - 0.1 || t > end - 2.6;
  const slamList = beats.map((t, n) => ({t, n, s: clamp(0.4 + 0.6 * song.read(song.loudness, t + 0.05))})).filter(({t, n}) => n % LIFT_BEATS === first && !isStill(t - 0.5));
  const barAt = (t) => {
    const n = slamList.findLastIndex((slam) => slam.t <= t), from = slamList[n]?.t ?? 0, to = slamList[n + 1]?.t ?? end + 9, long = to - from, age = t - from, share = age / long;
    const bounce = 0.16 * exp(-age * 7) * abs(sin(age * 17)), ring = n < 0 ? 0 : 0.06 * exp(-age * 5.5) * cos(age * 46);
    if (long > 3.2 || n < 0) return {high: bounce, bend: ring, tilt: 0.02 * exp(-age * 6) * sin(age * 30), turn: 0};
    // the pull bends the bar before the plates leave the floor, the hold shakes, the fall is free
    const up = smooth(0.24, 0.56, share), fallFor = 0.42, fall = clamp((age - (long - fallFor)) / fallFor), high = TOP * up * (1 - fall * fall);
    const pull = 0.075 * smooth(0.12, 0.26, share) * (1 - smooth(0.42, 0.6, share)), whip = 0.035 * exp(-max(share - 0.54, 0) * 16) * sin((share - 0.54) * 60) * (share > 0.54 ? 1 : 0);
    return {high: max(high, bounce * (1 - up)), bend: (ring + pull + whip) * (1 - fall), tilt: 0.02 * exp(-age * 6) * sin(age * 30) + 0.012 * up * (1 - fall) * sin(t * 23), turn: up * (1 - fall) * 0.5};
  };

  const platform = buildPlatform(renderer, random, slamList), stands = buildStands(random), {uniforms} = stands, stars = buildStars(1600, random, {spread: 260, depth: 520, size: 1.3});
  stars.position.set(0, 150, 0);
  stage.scene.add(platform.group, ...stands.parts, stars);

  // 4. The views. `u` runs from 0 to 1 over a shot. `a` is the shot's own side of the arena
  const seatEye = (row, angle, over = 1.15) => { const {far, high} = rowPlace(row); return roundPlace(angle, far - 0.25, high + over); };
  const VIEW = {
    bar: ({u, b, h}) => ({eye: roundPlace(b + mix(-0.25, 0.25, u), mix(4.6, 3.9, u) + W * 1.9, mix(0.55, 0.8, u)), to: V(0, 0.85 + 0.45 * h + W * 0.4, 0), fov: isTall ? 62 : 50}),
    plate: ({u, h}) => ({eye: V(mix(2.7, 2.3, u) + W * 0.5, mix(0.5, 0.9, u) + 0.25 * h, mix(1.9, 1.5, u) + W * 0.7), to: V(0.45, 0.62 + 0.8 * h, -0.2), fov: isTall ? 64 : 54}),
    under: ({u, a}) => ({eye: V(mix(-0.7, 0.7, u), 0.24, 1.75 + W * 1.7), to: V(0, 2.0 + W * 1.1, -1.2), fov: isTall ? 84 : 78}),
    stands: ({u, a}) => ({eye: roundPlace(a + PI, 5.5, mix(1.0, 2.4, u)), to: roundPlace(a + mix(-0.12, 0.12, u), 30, 9 + W * 4), fov: isTall ? 82 : 66}),
    sitting: ({u, a}) => ({eye: seatEye(mix(24, 20, u), a, 1.5), to: V(0, 3 + W * 2, 0), fov: isTall ? 74 : 60}),
    close: ({u, a}) => ({eye: seatEye(9, a + mix(-0.03, 0.05, u), 1.0).multiplyScalar(0.985), to: seatEye(13, a + 0.16, 0.9), fov: isTall ? 62 : 48}),
    fly: ({u, a}) => ({eye: roundPlace(a + u * 0.9, mix(52, 40, u), mix(33, 24, u)), to: V(0, 4 + W * 2, 0), fov: isTall ? 74 : 56}),
    down: ({u, a}) => ({eye: roundPlace(a + u * 0.6, 7, mix(46, 34, u)), to: V(0, 0, 0), fov: isTall ? 84 : 74}),
    wave0: ({u, a}) => ({eye: roundPlace(a + PI + u * 0.7, 10, mix(3, 9, u)), to: roundPlace(a + u * 1.3, 34, 12 + W * 3), fov: isTall ? 90 : 78}),
    wave1: ({u, a}) => ({eye: roundPlace(a + u * 0.8, mix(70, 58, u), mix(44, 36, u)), to: V(0, 5, 0), fov: isTall ? 80 : 60}),
    rings0: ({u, a}) => ({eye: roundPlace(a + u * 0.5, mix(6, 9, u) + W * 2, 1.2), to: V(0, mix(7, 12, u), 0).add(roundPlace(a + PI, 8, 0)), fov: isTall ? 96 : 88}),
    rings1: ({u, a}) => ({eye: roundPlace(a + u * 0.9, mix(98, 82, u) + W * 26, mix(52, 38, u)), to: V(0, 16, 0), fov: isTall ? 78 : 60}),
    ball0: ({u, a}) => ({eye: roundPlace(a + u * 0.5, 8.5, 0.9), to: V(0, mix(9, 24, u), 0).add(roundPlace(a + PI, 6, 0)), fov: isTall ? 98 : 92}),
    ball1: ({u, a}) => ({eye: roundPlace(a + u * 1.1, mix(30, 22, u), mix(20, 10, u)), to: V(0, mix(4, 7, u), 0), fov: isTall ? 98 : 90}),
    heart0: ({u, b}) => ({eye: roundPlace(b + mix(0, 0.3, u), mix(5.2, 3.4, u) + W * 1.3, mix(1.1, 0.62, u)), to: V(0, 0.75 + W * 0.4, 0), fov: isTall ? 62 : 50}),
    heart1: ({u, a}) => ({eye: roundPlace(a + PI + mix(0, 0.2, u), 9, mix(2, 4, u)), to: roundPlace(a, 26, 8 + W * 3), fov: isTall ? 88 : 74}),
    last: ({u, b}) => ({eye: roundPlace(b, mix(6.5, 16, u * u) + W, mix(1.2, 5.5, u * u)), to: V(0, 0.8 + u, 0), fov: isTall ? 62 : 48}),
  };
  const PAIR = {wave: ["wave0", "wave1"], rings: ["rings0", "rings1"], ball: ["ball0", "ball1"], all: ["ball1", "ball0"]};
  const shotList = [], cut = (from, to, view) => { if (to > from + 0.02) shotList.push({from, to, view, a: random() * 2 * PI, b: (random() < 0.5 ? 0 : PI) + (random() - 0.5) * 1.1}); };      // `b`: a side from which one sees the bar's whole length
  const fill = (from, to) => {
    let n = beatFrom(from), at = from;
    while (at < to - 0.1) {
      const lift = liftList.find((t) => t > at + 1.6 && t < at + 4.4), next = min(lift ?? beats[n + SHOT_BEATS] ?? to, to), until = to - next < 1.7 ? to : next;
      const pool = isLoud(at + 0.2) ? ["stands", "bar", "fly", "under", "sitting", "down", "plate"] : ["plate", "sitting", "bar", "close", "under", "fly"];
      const fresh = pool.filter((view) => !shotList.slice(-4).some((shot) => shot.view === view));
      cut(at, until, fresh[floor(random() * fresh.length)]);
      at = until;
      n = beatFrom(at);
    }
  };
  const lastFrom = beats[beatFrom(end - 4.2)] ?? end - 4;
  cut(0, liftList[0], "plate");
  const blockList = [...eventList.map(({from, to, kind}) => ({from, to, views: PAIR[kind]})), {from: beats[beatFrom(stop)], to: wake, views: ["heart0", "heart1"]}].sort((a, b) => a.from - b.from);
  for (const {from, to, views} of blockList) {
    fill(shotList.at(-1).to, from);
    const half = beats[floor((beatFrom(from) + beatFrom(to)) / 2)];
    cut(from, half, views[0]);
    cut(half, to, views[1]);
  }
  fill(shotList.at(-1).to, lastFrom);
  cut(lastFrom, end + 1, "last");

  // 5. The heart of the breakdown: two thumps, a rest, quicker towards the drop
  const heartList = [];
  for (let t = stop + 1.6; t < wake - 0.5; t += mix(1.55, 0.78, (t - stop) / (wake - stop))) heartList.push({t, s: 1}, {t: t + 0.27, s: 0.6});
  const clapList = song.pickHits(song.snares, 0.24, 0.3);

  function draw(t, now) {
    const shot = shotList.find((item) => t < item.to) ?? shotList.at(-1), u = clamp((t - shot.from) / (shot.to - shot.from)), event = eventAt(t), still = t > stop && t < wake;
    const strength = clamp((song.read(song.intensity, t) + song.read(song.intensity, t - 0.3) + song.read(song.intensity, t + 0.3)) / 3), calm = smooth(stop - 0.3, stop + 0.9, t) * (t < wake ? 1 : 0);

    uniforms.time.value = t;
    uniforms.ball.value = grown(["ball", "all"], t);
    uniforms.rings.value = grown(["rings"], t);
    uniforms.turned.value = event ? (t - event.from) * 0.85 : 0;
    uniforms.wave.value = grown(["wave", "all"], t);
    uniforms.waveAt.value = event ? (t - event.from) * 1.9 : 0;
    uniforms.quiet.value = calm;
    uniforms.all_.value = (event ? {wave: 0.1, rings: 1.2, ball: 1.1, all: 0.7}[event.kind] : 0) + 0.3 * now.kick;
    const lists = [0, 0.035, 0.07].map((back) => song.bandsAt(max(0, t - back)));
    for (let k = 0; k < 64; k += 1) { const m = floor((k * lists[0].length) / 64); uniforms.bands.value[k] = clamp((lists[0][m] * 3 + lists[1][m] * 2 + lists[2][m]) / 6); }
    const last = clapList.findLastIndex((hit) => hit.t <= t), beat = heartList.findLastIndex((hit) => hit.t <= t);
    [0, 1, 2, 3].forEach((n) => { const hit = clapList[last - n]; uniforms.claps.value[n].set(hit ? t - hit.t : 9, hit && !still ? 0.4 + 0.5 * hit.s : 0); });
    [0, 1, 2].forEach((n) => { const hit = heartList[beat - n]; uniforms.hearts.value[n].set(hit && still ? t - hit.t : 9, hit && still ? hit.s : 0, 0); });
    const [low, high] = LIGHT[max(0, liftList.findLastIndex((one) => one <= t)) % 4];
    uniforms.low.value.set(...low);
    uniforms.high_.value.set(...high);
    const thump = still ? song.pulse(heartList, t, 6) : 0, power = still ? mix(1, 0.32, calm) + 0.4 * thump : 0.8 + 0.3 * now.kick, fade = 1 - smooth(end - 1.6, end - 0.1, t) * 0.75;
    uniforms.spot.value = power * fade * 0.7;
    uniforms.cold.value.set(0.1, 0.16, 0.3).multiplyScalar(still ? 0.25 : 0.55 + 0.6 * strength);
    // the stands' own light on the iron
    platform.cool.color.setRGB(...high);
    platform.warm.color.setRGB(...(still ? [1, 0.06, 0.05] : low));
    platform.cool.intensity = still ? 0.1 : 0.5 + 0.5 * now.bass;
    platform.warm.intensity = still ? 0.1 + thump * 1.2 : 0.5 + 0.6 * now.kick;

    const bar = barAt(t), slam = slamList.findLast((hit) => hit.t <= t), hit = slam ? slam.s * exp(-(t - slam.t) * 8) : 0;
    platform.show(t, bar, power * fade);
    stars.visible = uniforms.ball.value < 0.6;

    const view = VIEW[shot.view]({u, a: shot.a, b: shot.b, h: bar.high}), hard = still ? 0.004 * thump : 0.016 * hit + now.kick * (0.004 + 0.008 * strength) * (event ? 1.8 : 1), far = clamp(view.eye.length() / 12, 0.5, 4);
    view.eye.add(V(sin(t * 71) * hard * far + 0.01 * sin(t * 0.8), abs(cos(t * 83)) * hard * far, 0));
    const {camera} = stage, roll = 0.015 * sin(t * 0.5) + hard * 0.5 * sin(t * 53) + (event && event.kind !== "wave" ? 0.14 * sin((t - event.from) * 0.5) : 0);
    camera.position.copy(view.eye);
    camera.up.set(sin(roll), cos(roll), 0);
    camera.lookAt(view.to);
    camera.fov = view.fov * (1 - (still ? 0.006 * thump : 0.018 * now.kick * (0.4 + strength)));
    stage.bloom.strength = 0.42 + 0.16 * now.kick * strength + (event ? 0.5 * exp(-(t - event.from) * 5) : 0);
    stage.render(t, still ? 0.05 + 0.2 * thump : 0.06 + 0.24 * now.kick * strength + 0.2 * hit + (event ? exp(-(t - event.from) * 4) : 0));
  }

  return {draw, facts: () => ({seats: stands.count, stop, wake, slams: slamList.length, eventList: eventList.map(({kind, from, to}) => [kind, +from.toFixed(2), +to.toFixed(2)]), shotList: shotList.map(({from, view}) => `${from.toFixed(1)} ${view}`)})};
}
