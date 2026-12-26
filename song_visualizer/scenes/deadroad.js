// "Dead Straight Road": no bend, no tree, not a single light. The white line itself is the lamp, and its pieces jump away to the horizon on every kick; the glow of
// that horizon, which comes no nearer, is the equalizer. A post passes the eye on each beat. Trucks go by like a wall of sound, their sides full of loudspeakers.
// In the loudest parts the road stands up ahead and closes to a wheel overhead, a truck as high as a hill rolls over the eye, or the desert falls away and other
// dead straight roads burn far below. In the breakdown all stands still, and the prints of a man come running back, with nobody in them.
// Everything follows from the time alone.
import * as THREE from "three";
import {buildDesert} from "../kit/deadroad-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const {PI, abs, cos, exp, floor, max, min, sin} = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const POST = 24, SHOT_BEATS = 8;                 // a post every 24 m, so one passes on each beat at full speed
const WHEEL = (16 * POST) / (2 * PI);            // the rolled up road holds 16 posts, so its two ends meet without a step
const GIANT = 9, STEP_MAN = 1.18;
// [the horizon's glow, the sky and its high sounds, the line]
const LIGHT = {amber: [[1.0, 0.42, 0.1], [0.16, 0.34, 0.95], [1.0, 0.95, 0.86]], red: [[1.0, 0.09, 0.05], [0.42, 0.16, 0.9], [1.0, 0.93, 0.9]], ice: [[0.06, 0.62, 0.85], [0.5, 0.26, 1.0], [0.92, 0.98, 1.0]], gold: [[1.0, 0.5, 0.08], [0.95, 0.12, 0.3], [1.0, 0.96, 0.88]],
               violet: [[1.0, 0.16, 0.5], [0.12, 0.5, 1.0], [0.96, 0.93, 1.0]], still: [[0.32, 0.4, 0.62], [0.2, 0.36, 0.85], [0.9, 0.95, 1.0]]};

export function buildDeadroad({renderer, song, random}) {
  const desert = buildDesert(renderer), {uniforms, isTall} = desert, end = song.seconds, W = isTall ? 1 : 0;
  const beats = song.buildPulse().map((one) => one.t), loudest = max(...song.parts.map((part) => part.level));
  const levelAt = (t) => song.parts[max(0, song.parts.findLastIndex((part) => part.t <= t))].level / loudest, isLoud = (t) => levelAt(t) > 0.84;
  const beatFrom = (t) => max(0, beats.findIndex((beat) => beat >= t - 0.06));

  // 1. The breakdown is the quietest part of the middle; the drops are the beats on which the music lifts
  const liftList = song.findLiftBeats(0.2).map((one) => one.t);
  const quiet = song.parts.filter((part) => part.t > end * 0.25 && part.t < end * 0.85).reduce((least, part) => (part.level < least.level ? part : least));
  const wake = liftList.find((t) => t > quiet.t + 1), stop = quiet.t - 0.6;

  // 2. The great moments, one drop between two of them: two before the breakdown, one on the drop after it, one more, and at the end two at once
  const kindList = ["wheel", "giant", "abyss"];
  for (let n = 2; n > 0; n -= 1) { const m = floor(random() * (n + 1)); [kindList[n], kindList[m]] = [kindList[m], kindList[n]]; }
  const early = liftList.filter((t) => t > 20 && t < stop - 14), late = liftList.filter((t) => t > wake + 20 && t < end - 14);
  const nextLift = (t) => liftList.find((one) => one > t + 1) ?? end - 6;
  const eventList = [[early[0], kindList[0]], [early[2] ?? early.at(-1), kindList[1]], [wake, kindList[2]], [late[0], kindList[0] === "giant" ? kindList[1] : kindList[0]], [late.at(-1), "ring"]]
    .filter(([from], n, list) => from && list.findIndex((one) => one[0] === from) === n).map(([from, kind]) => ({from, to: nextLift(from), kind}));
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);

  // 3. How fast the road runs: a post on each beat while it is loud, on every second one else, and not at all in the breakdown
  const wayList = [0];
  beats.forEach((t, n) => {
    const slow = t > stop - 2.6 && t < wake - 0.1 ? clamp((stop - t) / 5.2) : t > end - 3.4 ? clamp((end - 0.4 - t) / 6) : isLoud(t + 0.1) || t < 3.4 ? 1 : 0.5;
    wayList.push(wayList.at(-1) + POST * slow);
  });
  const wayAt = (t) => { const n = max(0, beats.findLastIndex((beat) => beat <= t)), to = beats[n + 1] ?? beats[n] + 0.4; return mix(wayList[n], wayList[n + 1] ?? wayList[n], clamp((t - beats[n]) / (to - beats[n]))); };

  // 4. The views. `u` runs from 0 to 1 over a shot. The road runs to -z
  const VIEW = {
    low: ({u}) => ({eye: V(mix(1.5, 0.9, u), 0.6, 0), to: V(0.1, mix(2.2, 1.7, u) + W, -20), fov: isTall ? 78 : 62}),
    line: ({u}) => ({eye: V(mix(0.5, 0.2, u), mix(0.5, 1.6, u), 0), to: V(0, 1.5 + W, -20), fov: isTall ? 80 : 66}),
    high: ({u}) => ({eye: V(mix(-7, 6, u), mix(11, 15, u), 0), to: V(0, 1 + W * 3, -46), fov: isTall ? 74 : 58}),
    side: ({u}) => ({eye: V(mix(9.5, 7.6, u), 1.3, 0), to: V(-3, 2.2 + W, -17), fov: isTall ? 78 : 62}),
    beside: ({u}) => ({eye: V(mix(2.6, 1.7, u), mix(1.4, 2.0, u), 0), to: V(-3.4, 2.5, mix(-5.5, -4.0, u)), fov: isTall ? 74 : 62}),
    chase: ({u}) => ({eye: V(mix(-0.8, 1.6, u), mix(2.2, 3.4, u), 0), to: V(-1.6, 2.5 + W * 0.5, -16), fov: isTall ? 66 : 50}),
    pass: ({u}) => ({eye: V(mix(1.3, 0.9, u), 1.0, 0), to: V(-0.6, 2.4 + W, -20), fov: isTall ? 74 : 56}),
    giant0: ({u}) => ({eye: V(mix(5.5, 2.5, u), 1.0, 0), to: V(0, mix(15, 19, u) + W * 2, -46), fov: isTall ? 84 : 70}),
    giant1: ({u}) => ({eye: V(mix(-1.8, 0, u), 1.4, 0), to: V(0, mix(13, 7, smooth(0.3, 0.75, u)) + W * 3, -30), fov: isTall ? 88 : 78}),
    wheel0: ({u}) => ({eye: V(mix(1.6, 0.6, u), 1.0, 0), to: V(0, mix(6, 23, u), -34), fov: isTall ? 92 : 82}),
    wheel1: ({u}) => ({eye: V(mix(9, -6, u), mix(9, 26, u), 0), to: V(0, mix(30, 52, u), -52), fov: isTall ? 92 : 84}),
    abyss0: ({u}) => ({eye: V(mix(15, 11, u), mix(9, 6, u), 0), to: V(-3, mix(-6, -9, u) + W * 3, -30), fov: isTall ? 84 : 70}),
    abyss1: ({u}) => ({eye: V(mix(-9, 3, u), mix(17, 26, u), 0), to: V(0, mix(-14, -8, u), -42), fov: isTall ? 84 : 72}),
    ring0: ({u}) => ({eye: V(mix(16, 9, u), mix(6, 14, u), 0), to: V(0, mix(16, 34, u), -46), fov: isTall ? 94 : 86}),
    ring1: ({u}) => ({eye: V(mix(-12, 2, u), mix(24, 40, u), 0), to: V(0, mix(46, 60, u), -54), fov: isTall ? 94 : 86}),
    still: ({u}) => ({eye: V(mix(1.75, 1.45, u), mix(1.25, 0.8, u), 0), to: V(0.75, mix(0.35, 0.2, u) + W * 0.2, -5), fov: isTall ? 64 : 50}),
    last: ({u}) => ({eye: V(mix(0.3, 0, u), mix(3.4, 2.6, u), 0), to: V(0, mix(0.6, 1.0, u), -15), fov: isTall ? 72 : 54}),
  };
  const PAIR = {giant: ["giant0", "giant1"], wheel: ["wheel0", "wheel1"], abyss: ["abyss0", "abyss1"], ring: ["ring0", "ring1"]};
  const shotList = [], cut = (from, to, view) => { if (to > from + 0.02) shotList.push({from, to, view}); };
  const fill = (from, to) => {
    let n = beatFrom(from), at = from;
    while (at < to - 0.1) {
      // a change of view waits for the drop when one is near
      const lift = liftList.find((t) => t > at + 1.5 && t < at + 4.6), next = min(lift ?? beats[n + SHOT_BEATS] ?? to, to), until = to - next < 1.7 ? to : next;
      const pool = isLoud(at + 0.2) ? ["low", "beside", "line", "pass", "chase", "side"] : ["high", "chase", "side", "low", "line"];
      const fresh = pool.filter((view) => !shotList.slice(-3).some((shot) => shot.view === view));
      cut(at, until, fresh[floor(random() * fresh.length)]);
      at = until;
      n = beatFrom(at);
    }
  };
  const nameFrom = beats[beatFrom(end - 4.4)] ?? end - 4;
  cut(0, liftList[0], "line");
  const blockList = [...eventList.map(({from, to, kind}) => ({from, to, views: PAIR[kind]})), {from: beats[beatFrom(stop - 0.3)], to: wake, views: ["still"]}].sort((a, b) => a.from - b.from);
  for (const {from, to, views} of blockList) {
    fill(shotList.at(-1).to, from);
    const half = views.length > 1 ? beats[floor((beatFrom(from) + beatFrom(to)) / 2)] : to;
    cut(from, half, views[0]);
    cut(half, to, views.at(-1));
  }
  fill(shotList.at(-1).to, nameFrom);
  cut(nameFrom, end + 1, "last");
  const nameAt = wayAt(end - 0.2) + 7.5;

  // 5. Where the truck is: [x, distance to its middle, size, 1 when it drives with us and -1 when it comes]
  const passAt = (shot) => beats[min(beatFrom(shot.from) + 6, beatFrom(shot.to) - 1)];
  function truckFor(t, shot, u, event) {
    if (event?.kind === "giant") {
      const over = event.to - 3.6, before = 134 - 30 * clamp((t - event.from) / (over - event.from));
      return [0, t < over ? before : 104 - 74 * (t - over) - 9 * (t - over) ** 2, GIANT, -1];
    }
    if (shot.view === "beside") return [-3.3, mix(9, -3.5, u), 1, 1];
    if (shot.view === "chase") return [-2.4, mix(24, 19.5, u), 1, 1];
    if (shot.view === "pass") return [-2.9, 9 - 118 * (t - passAt(shot)), 1, -1];
    return [0, 0, 0, 1];
  }

  const kickList = song.pickHits(song.kicks, 0.2, 0.2);
  const colourAt = (t) => {
    if (t > stop - 1 && t < wake) return LIGHT.still;
    const event = eventAt(t);
    if (event) return {giant: LIGHT.red, wheel: LIGHT.violet, abyss: LIGHT.gold, ring: LIGHT.violet}[event.kind];
    return [LIGHT.amber, LIGHT.violet, LIGHT.red, LIGHT.ice][max(0, liftList.findLastIndex((one) => one <= t)) % 4];
  };

  function draw(t, now) {
    const shot = shotList.find((item) => t < item.to) ?? shotList.at(-1), u = clamp((t - shot.from) / (shot.to - shot.from)), event = eventAt(t), way = wayAt(t);
    const strength = clamp((song.read(song.intensity, t) + song.read(song.intensity, t - 0.3) + song.read(song.intensity, t + 0.3)) / 3), isStill = t > stop && t < wake;
    const grown = (kind) => eventList.reduce((most, one) => (one.kind === kind || one.kind === "ring" ? max(most, smooth(one.from - 0.26, one.from + 0.2, t) * (1 - smooth(one.to - 0.26, one.to, t))) : most), 0);

    uniforms.time.value = t;
    uniforms.way.value = way;
    uniforms.bend.value = grown("wheel") / WHEEL;
    uniforms.fall.value = grown("abyss");
    uniforms.moonlight.value = 1 + 1.4 * smooth(stop, stop + 2, t) * (t < wake ? 1 : 0) + 1.2 * grown("wheel");
    const [x, along, size, dir] = truckFor(t, shot, u, event);
    uniforms.truck.value.set(x, 0, along); uniforms.truckSize.value = size; uniforms.truckWay.value = dir;
    const rush = size ? exp(-(((along - 4) / (16 * size)) ** 2)) : 0;           // the air a truck pushes when it goes by

    const colours = colourAt(t), before = colourAt(t - 0.25);
    ["hot", "high_", "lineColour"].forEach((name, n) => uniforms[name].value.set(...colours[n].map((value, k) => mix(before[n][k], value, 0.7))));
    uniforms.moon.value.set(0.62, 0.36, 0.7).normalize();                         // in the road's measure, where z runs ahead
    const lists = [0, 0.035, 0.07].map((back) => song.bandsAt(max(0, t - back)));
    for (let k = 0; k < 64; k += 1) { const m = floor((k * lists[0].length) / 64); uniforms.bands.value[k] = clamp((lists[0][m] * 3 + lists[1][m] * 2 + lists[2][m]) / 6); }
    const last = kickList.findLastIndex((hit) => hit.t <= t);
    [0, 1, 2, 3].forEach((n) => { const hit = kickList[last - n]; uniforms.kicks.value[n].set(hit ? t - hit.t : 9, hit && !isStill ? 0.45 + 0.55 * hit.s : 0); });
    uniforms.kick.value = now.kick;
    uniforms.line.value = isStill ? mix(0.5, 0.12, smooth(stop, stop + 2.5, t)) * (1 + 0.25 * now.bass) : 0.55 + 0.35 * strength + 0.55 * now.kick;
    uniforms.sky_.value = isStill ? 0.45 : (0.75 + 0.35 * strength) * (1 - 0.5 * grown("abyss"));
    uniforms.shake.value = clamp(now.kick * (0.25 + 0.5 * strength) + (event?.kind === "giant" ? 0.6 : 0) + rush * 0.8) * (isStill ? 0 : 1);
    uniforms.dust.value = isStill ? 0.35 : 0.5 + 0.5 * strength + rush * 2.2;
    uniforms.cover.value = smooth(stop - 0.6, stop + 1.2, t) * (t < wake ? 1 : 0);
    // the man who runs back: a foot lands on each half beat, from far off to past the eye
    const beat = (t - stop) / (wake - stop), rest = wayAt(stop + 1.5), steps = floor(((t - stop) * 2) / 0.4);
    uniforms.runner.value = isStill && beat > 0.12 ? rest + 26 - (steps - 6) * STEP_MAN * 0.62 : -1e5;
    uniforms.nameAt.value = t > nameFrom - 6 ? nameAt : -1e5;

    const view = VIEW[shot.view]({u}), hard = isStill ? 0 : now.kick * (0.012 + 0.03 * strength) + rush * 0.12 * min(size, 3) + (event ? 0.02 * now.kick + 0.1 * exp(-(t - event.from) * 5) : 0);
    view.eye.add(V(sin(t * 71) * hard + 0.05 * sin(t * 0.7), abs(cos(t * 83)) * hard, 0));
    view.fov *= 1 - (isStill ? 0 : 0.022 * now.kick * (0.4 + strength));
    view.roll = 0.018 * sin(t * 0.5) + hard * 0.3 * sin(t * 53) + (event?.kind === "wheel" || event?.kind === "ring" ? 0.22 * sin((t - event.from) * 0.42) : 0);
    desert.stage.bloom.strength = 0.36 + 0.16 * now.kick * strength + (event ? 0.6 * exp(-(t - event.from) * 5) : 0);
    desert.render(t, view, isStill ? 0.04 : 0.08 + 0.3 * now.kick * strength + rush * 0.5 + (event ? exp(-(t - event.from) * 4) : 0));
  }

  return {draw, facts: () => ({stop, wake, eventList: eventList.map(({kind, from, to}) => [kind, +from.toFixed(2), +to.toFixed(2)]), shotList: shotList.map(({from, view}) => `${from.toFixed(1)} ${view}`)})};
}
