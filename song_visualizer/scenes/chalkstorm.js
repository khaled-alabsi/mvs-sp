// "Chalk and Thunder": a white desert of chalk under a black thunder sky with one burning slit of light at its edge. Two hands of chalk as large as hills come out of
// the ground and lift a bar of iron: they grip and pull while the music holds its breath, on the drop the bar flies up, every bar of the music is one more rep, and at
// the end of the part it falls back on the beat and sends a ring through the desert. The ribs of the plates and the lights in the clouds are the equalizer, lightning
// strikes on the snare. In the loudest parts the hands clap the chalk out of them, the plates roll alone through the storm as wheels, or the sky falls as white powder;
// the last lift is the highest. In the quiet part the bar lies alone until the hands come back out of the chalk. Everything follows from the time alone.
import * as THREE from "three";
import {buildChalkDesert} from "../kit/chalkstorm-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const {abs, cos, exp, floor, max, min, sin} = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const REST = 14, TOP = 46, HIGHEST = 64;          // how high the bar's middle is on the ground, over the heads, and in the last lift
const PALM = 9.2, HOLD = 25;                      // the bar lies so far over a hand's middle; the hands hold it here on both sides
const PREP_BEATS = 4, SHOT_BEATS = 8, FALL = 0.24;
// [the burning slit, the storm]
const LIGHT = [[[1.0, 0.4, 0.12], [0.42, 0.58, 1.0]], [[1.0, 0.2, 0.1], [0.62, 0.4, 1.0]], [[1.0, 0.58, 0.16], [0.25, 0.75, 0.95]], [[1.0, 0.24, 0.3], [0.45, 0.5, 1.0]]];

export function buildChalkstorm({renderer, song, random}) {
  const desert = buildChalkDesert(renderer), {uniforms, isTall} = desert, end = song.seconds;
  const beats = song.buildPulse().map((one) => one.t), loudest = max(...song.parts.map((part) => part.level));
  const levelAt = (t) => song.parts[max(0, song.parts.findLastIndex((part) => part.t <= t))].level / loudest;
  const beatFrom = (t) => max(0, beats.findIndex((beat) => beat >= t - 0.06));
  const beatShare = (t) => { const n = max(0, beats.findLastIndex((beat) => beat <= t)), to = beats[n + 1] ?? beats[n] + 0.476; return n + clamp((t - beats[n]) / (to - beats[n])); };

  // 1. The lifts are the beats on which the music rises; the quiet part is the lowest one in the middle, and the lift after it wakes everything
  const liftList = song.findLiftBeats(0.1).map((one) => one.t).filter((t) => t > 6 && t < end - 8);
  const quiet = song.parts.filter((part) => part.t > end * 0.25 && part.t < end * 0.85).reduce((least, part) => (part.level < least.level ? part : least));
  const wake = liftList.find((t) => t > quiet.t + 3) ?? end;

  // 2. What each part is: `reps` with the bar, or a great moment, at least one other part between two of them; the last lift is the highest
  const kindList = ["clap", "wheels", "white"];
  for (let n = 2; n > 0; n -= 1) { const m = floor(random() * (n + 1)); [kindList[n], kindList[m]] = [kindList[m], kindList[n]]; }
  const early = liftList.filter((t) => t > 24 && t < quiet.t - 12), late = liftList.filter((t) => t > wake + 1 && t < end - 20);
  const greatFrom = [early[0], early.find((t) => t > early[0] + 20), late.at(-1)];
  const partList = [{from: 0, kind: "clap"}, ...liftList.map((from) => ({from, kind: from === liftList.at(-1) ? "top" : kindList[greatFrom.indexOf(from)] ?? "reps"})), {from: quiet.t, kind: "quiet"}].sort((one, two) => one.from - two.from);
  partList.forEach((part, n) => {
    part.next = partList[n + 1]?.from ?? end + 1;
    part.to = partList[n + 1] ? beats[max(0, beatFrom(part.next) - PREP_BEATS)] : beats[beatFrom(end - 4.6)] ?? end - 4.6;        // here the bar strikes the ground
    if (partList[n + 1]?.kind === "quiet") part.to = beats[beatFrom(part.next)];
    part.hasBar = part.kind === "reps" || part.kind === "white" || part.kind === "top";
  });
  const partAt = (t) => partList.findLast((part) => part.from <= t) ?? partList[0];

  // 3. What strikes the ground: the falling bar, the clapping hands, and in the parts between them each strong kick a little
  const clapAt = (part) => { const first = beatFrom(part.from), last = beatFrom(part.to); return Array.from({length: max(0, Math.ceil((last - first) / 4))}, (_, n) => beats[first + n * 4]); };
  const slamList = [...partList.filter((part) => part.hasBar).map((part) => ({t: part.to, power: part.kind === "top" ? 1.4 : 1.1, x: 47})),
                    ...partList.filter((part) => part.kind === "clap").flatMap((part) => clapAt(part).map((t) => ({t, power: 0.8, x: 0}))),
                    ...song.pickHits(song.kicks, 0.4, 0.4).filter((hit) => partAt(hit.t).kind !== "quiet").map((hit) => ({t: hit.t, power: 0.16 * hit.s, x: HOLD}))].sort((one, two) => one.t - two.t);
  const boltList = [...song.pickHits(song.snares, 0.3, 0.8).filter((hit) => partAt(hit.t).kind !== "quiet" || hit.t > wake - 3).map((hit) => ({t: hit.t, power: 0.35 + 0.5 * hit.s, x: (random() - 0.5) * 330, y: 0, z: -110 - random() * 170})),
                    ...liftList.flatMap((t) => [-1, 1].map((side) => ({t, power: 1.2, x: side * 47, y: 40, z: -14})))].sort((one, two) => one.t - two.t);

  // 4. Where bar and hands are at a moment
  function poseAt(t) {
    const part = partAt(t), beat = beatShare(t), isLast = part === partList.at(-1);
    const pose = {lift: REST, bend: 0, bars: 1, handX: HOLD, handY: REST - PALM, face: 0, curl: 1, wheels: 0, roll: 0, white: 0, part};
    if (t >= part.to - FALL && part.hasBar && t < part.to) {
      const high = poseAt(part.to - FALL - 0.001), share = (t - part.to + FALL) / FALL;
      return {...high, lift: mix(high.lift, REST, share * share), handY: mix(high.lift, REST, share * share) - PALM, bend: -3 * share};
    }
    if (t >= part.to) {
      // the pull before the drop: the hands close, the bar bends up in the middle and its plates still lie on the ground
      const share = clamp((t - part.to) / max(0.1, min(part.next, end) - part.to)), age = t - part.to;
      if (isLast) return {...pose, curl: 1 - smooth(0.25, 0.8, share), handY: REST - PALM - 60 * smooth(0.3, 0.95, share), bend: 1.6 * exp(-age * 4) * cos(age * 22)};
      const pull = 5.5 * smooth(0.5, 1, share) + (part.hasBar ? 2.0 * exp(-age * 5) * cos(age * 22) : 0);
      return {...pose, bend: pull, lift: REST + pull * 0.75, handY: REST + pull * 0.75 - PALM, curl: part.hasBar ? 1 : smooth(0, 0.35, share)};
    }
    if (part.kind === "quiet") {
      const come = smooth(part.next - 7.5, part.to, t), gone = 1 - smooth(part.from + 0.4, part.from + 3.4, t);
      return {...pose, handY: mix(-44, REST - PALM, max(come, gone)), curl: mix(0.05, gone > come ? 1 : 0.2, max(come, gone)) * (gone > come ? smooth(0.6, 1, gone) : 1)};
    }
    if (part.kind === "clap") {
      const inBar = (beat - beatFrom(part.from) + 4) % 4, open = smooth(0.35, 2.5, inBar) * (1 - smooth(3.5, 4, inBar) ** 2);
      return {...pose, bars: 0, handX: 4 + 30 * open, handY: 27 + 5 * open - 22 * exp(-max(0, t - part.from) * 4) * (part.from ? 0 : 1), face: 1.5 - 0.35 * open, curl: 0.04 + 0.12 * open};
    }
    if (part.kind === "wheels") return {...pose, bars: 0, wheels: smooth(part.from - 0.01, part.from + 0.45, t), roll: 62 * (t - part.from), handY: -44};
    // a rep a bar: up on its first beat with a whip of the bar, and down through its last two
    const inBar = (beat - beatFrom(part.from)) % 4, seconds = inBar * 0.476, age = t - part.from, isHeld = part.kind !== "reps";
    const top = part.kind === "top" ? HIGHEST : part.kind === "white" ? 54 : TOP, dip = isHeld ? 3 : 17;
    const first = (top - REST) * exp(-age * 10), down = age < 1.7 && !isHeld ? dip * smooth(2.2, 3.95, inBar) : dip * max(smooth(2.2, 3.95, inBar), age > 1.7 ? exp(-seconds * 11) : 0);
    const lift = top - first - down, whip = (age < 1.7 ? 7 : isHeld ? 1.5 : 4.5) * exp(-seconds * 4.5) * cos(seconds * 17);
    return {...pose, lift, bend: whip + 1.2, handY: lift - PALM, white: part.kind === "white" ? smooth(part.from, part.from + 0.7, t) : 0};
  }

  // 5. The views. `u` runs from 0 to 1 over a shot, `y` is the bar's height
  const far = isTall ? 1.36 : 1, wide = isTall ? 20 : 0;
  const VIEW = {
    front: ({u}) => ({eye: V(mix(-16, 12, u), isTall ? 27 : 15, 122 * far), to: V(0, 35, 0), fov: 50 + wide}),
    low: ({u}) => ({eye: V(mix(17, 6, u), 8, mix(72, 64, u) * far), to: V(0, 42, 0), fov: 66 + wide * 0.8}),
    grip: ({u, y}) => ({eye: V(mix(47, 38, u), y - 6, 47), to: V(27, y - 4, 2), fov: 46 + wide}),
    plate: ({u, y}) => ({eye: V(mix(100, 86, u), 14, 52), to: V(42, mix(26, y, 0.5), 2), fov: 52 + wide}),
    over: ({u}) => ({eye: V(mix(-62, -30, u), 82, 72 * far), to: V(4, 28, 0), fov: 54 + wide}),
    wideView: ({u}) => ({eye: V(mix(-84, -50, u), 24, 176 * far), to: V(-4, 44, 0), fov: 44 + wide}),
    clap0: ({u}) => ({eye: V(mix(-9, 9, u), 12, mix(96, 84, u) * far), to: V(0, 33, 0), fov: 54 + wide * 0.6}),
    clap1: ({u}) => ({eye: V(mix(66, 48, u), 40, mix(58, 66, u) * far), to: V(0, 31, 0), fov: 52 + wide * 0.7}),
    wheels0: ({u}) => ({eye: V(mix(-6, 5, u), 10, 70), to: V(mix(5, -5, u), 18, -60), fov: 72 + wide * 0.6}),
    wheels1: ({u}) => ({eye: V(mix(-20, -14, u), mix(10, 38, u), 90), to: V(30, 14, -40), fov: 62 + wide * 0.8}),
    white0: ({u}) => ({eye: V(mix(34, 12, u), 12, mix(104, 88, u) * far), to: V(0, 44, 0), fov: 56 + wide}),
    white1: ({u}) => ({eye: V(mix(-78, -48, u), mix(46, 66, u), 84 * far), to: V(0, 40, 0), fov: 54 + wide}),
    top0: ({u}) => ({eye: V(mix(10, -8, u), 8, mix(82, 74, u) * far), to: V(0, 54, 0), fov: 68 + wide * 0.8}),
    top1: ({u}) => ({eye: V(mix(76, 44, u), mix(64, 74, u), 104 * far), to: V(0, 48, 0), fov: 52 + wide}),
    still0: ({u}) => ({eye: V(mix(92, 78, u), mix(20, 15, u), 58), to: V(40, 12, 0), fov: 48 + wide}),
    still1: ({u}) => ({eye: V(mix(50, 40, u), mix(17, 13, u), mix(58, 50, u)), to: V(22, 13, 0), fov: 48 + wide}),
    last: ({u}) => ({eye: V(mix(134, 122, u), 17, mix(24, 9, u)), to: V(48, 15, 5), fov: 32 + wide}),
  };
  const PAIR = {clap: ["clap0", "clap1"], wheels: ["wheels0", "wheels1"], white: ["white0", "white1"], top: ["top0", "top1"], quiet: ["still0", "still1"]};
  const shotList = [], cut = (from, to, view) => { if (to > from + 0.02) shotList.push({from, to, view}); };
  for (const part of partList) {
    if (part.kind === "reps") {
      for (let at = part.from, n = beatFrom(part.from); at < part.to - 0.1;) {
        const next = min(beats[n + SHOT_BEATS] ?? part.to, part.to), until = part.to - next < 1.7 ? part.to : next;
        const fresh = ["front", "low", "grip", "plate", "over", "wideView"].filter((view) => !shotList.slice(-3).some((shot) => shot.view === view));
        cut(at, until, at === part.from ? (fresh.includes("low") ? "low" : "front") : fresh[floor(random() * fresh.length)]);
        at = until;
        n = beatFrom(at);
      }
    } else {
      const [first, second] = PAIR[part.kind], half = beats[floor((beatFrom(part.from) + beatFrom(part.to)) / 2)];
      cut(part.from, half, first);
      cut(half, part.to, second);
    }
    // the pull is seen close; the end shows the plate with the name
    if (part === partList.at(-1)) cut(part.to, end + 1, "last");
    else cut(part.to, part.next, "grip");
  }

  const colourAt = (t) => LIGHT[max(0, liftList.findLastIndex((one) => one <= t)) % LIGHT.length];

  function draw(t, now) {
    const shot = shotList.find((item) => t < item.to) ?? shotList.at(-1), u = clamp((t - shot.from) / (shot.to - shot.from)), pose = poseAt(t), {part} = pose;
    const strength = clamp((song.read(song.intensity, t) + song.read(song.intensity, t - 0.3) + song.read(song.intensity, t + 0.3)) / 3), isStill = part.kind === "quiet" && t < part.to;
    for (const name of ["lift", "bend", "bars", "handX", "handY", "face", "curl", "wheels", "roll", "white"]) uniforms[name].value = pose[name];
    uniforms.time.value = t;
    uniforms.kick.value = isStill ? 0.2 * now.bass : now.kick * (0.5 + 0.5 * strength);
    uniforms.spin.value = pose.lift * 0.035;
    uniforms.isNamed.value = shot.view === "last" ? 1 : 0;
    const calm = isStill ? smooth(part.from, part.from + 1.5, t) * (1 - smooth(part.to - 1, part.to, t)) : 0;
    uniforms.dust.value = mix(0.45 + 0.6 * strength, 0.25, calm);

    // the last blows on the ground and the last strokes of lightning
    const blowList = slamList.filter((one) => one.t <= t && t - one.t < 3).sort((one, two) => two.power * exp(two.t - t) - one.power * exp(one.t - t)).slice(0, 3);
    [0, 1, 2].forEach((n) => { const one = blowList[n]; uniforms.slams.value[n].set(one ? t - one.t : 9, one ? one.power : 0, one ? one.x : 0); });
    const strokeList = boltList.filter((one) => one.t <= t && t - one.t < 0.6).slice(-3);
    let flash = 0;
    [0, 1, 2].forEach((n) => {
      const one = strokeList[n], power = one ? one.power * exp(-(t - one.t) * 6.5) * (0.75 + 0.25 * sin((t - one.t) * 60)) * (1 - 0.8 * pose.white) : 0;
      flash = max(flash, power);
      if (one) uniforms.bolts.value[n].set(one.x, one.y, one.z, power); else uniforms.bolts.value[n].set(0, 0, -200, 0);
    });
    uniforms.flash.value = flash;

    const [fire, storm] = colourAt(t), dim = 1 - 0.55 * calm;
    uniforms.fire.value.set(...fire).multiplyScalar(dim * (1 + 0.25 * now.kick * strength));
    uniforms.storm.value.set(...storm).multiplyScalar(dim * (0.8 + 0.4 * strength));
    uniforms.sun.value.set(-0.9, 0.17, isTall ? -0.7 : -0.5).normalize();
    const lists = [0, 0.035, 0.07].map((back) => song.bandsAt(max(0, t - back)));
    for (let k = 0; k < 64; k += 1) { const m = floor((k * lists[0].length) / 64); uniforms.bands.value[k] = clamp((lists[0][m] * 3 + lists[1][m] * 2 + lists[2][m]) / 6); }

    // the eye: a blow throws it, and it never follows the bar's own shaking
    const blow = blowList.reduce((sum, one) => sum + one.power * exp(-(t - one.t) * 6), 0), view = VIEW[shot.view]({u, y: part.hasBar && t < part.to ? (part.kind === "reps" ? TOP - 6 : pose.lift) : REST + 2});
    // a tall picture shows the storm over the bar, and little of the empty ground before it
    if (isTall && !["grip", "plate", "still0", "still1", "last"].includes(shot.view)) view.to.y += 15;
    const hard = blow * 0.7 + (isStill ? 0 : now.kick * 0.16 * strength);
    view.eye.add(V(sin(t * 71) * hard + 0.5 * sin(t * 0.6), abs(cos(t * 83)) * hard, sin(t * 57) * hard * 0.5));
    view.fov *= 1 - (isStill ? 0 : 0.02 * now.kick * strength);
    view.roll = 0.014 * sin(t * 0.5) + 0.012 * blow * sin(t * 53);
    desert.stage.bloom.strength = 0.3 + 0.14 * now.kick * strength + 0.25 * flash;
    desert.render(t, view, (isStill ? 0.04 : 0.08 + 0.25 * now.kick * strength) + min(1, blow * 0.6));
  }

  return {draw, facts: () => ({quiet: quiet.t, wake, levels: song.parts.map((part) => `${part.t.toFixed(1)} ${levelAt(part.t + 0.01).toFixed(2)}`), partList: partList.map(({from, to, kind}) => `${from.toFixed(2)} to ${to.toFixed(2)} ${kind}`),
                               shotList: shotList.map(({from, view}) => `${from.toFixed(1)} ${view}`)})};
}
