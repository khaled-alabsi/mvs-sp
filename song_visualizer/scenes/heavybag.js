// "Shadow Boxer": one bulb, one bag, a brick cellar. On the wall boxes a man who is not there: only his shadow, in the light of the swinging bulb, and the real bag
// takes each of his blows on the beat. The bricks behind him glow as the equalizer. In the loudest parts the bulb drops and his shadow grows over wall and roof; he
// steps off the wall as black smoke with embers in it; the bag bursts and its sand stands still in the air, and from then on it is held by tape. When the song says
// that he is gone, the light goes out and only the bag still swings. Everything follows from the time alone.
import * as THREE from "three";
import {buildBoxer} from "../kit/heavybag-boxer.js";
import {buildRoom} from "../kit/heavybag-render.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks} from "../kit/stage.js";

const {PI, cos, exp, floor, max, min, sin} = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SHOT_BEATS = 8, EVENT_BEATS = 20;
const CEILING = 4.3;
const LAMP = {x: -2.15, y: 1.62, z: 3.0}, LOW_LAMP = {x: -1.0, y: 0.56, z: 0.86};     // where the bulb hangs, and where it hangs for the giant shadow
const LAMP_POWER = 26, LOW_LAMP_POWER = 12;                                          // set by eye on stills: brick lit, bulb not burnt out

export function buildHeavybag({renderer, song, random}) {
  const room = buildRoom(renderer, random), {uniforms, sand, isTall} = room, end = song.seconds;
  const beats = song.buildPulse().map((one) => one.t), partAt = (t) => song.parts[max(0, song.parts.findLastIndex((part) => part.t <= t))];
  const loudest = max(...song.parts.map((part) => part.level)), isLoud = (t) => partAt(t).level > loudest * 0.85;
  const beatFrom = (t) => max(0, beats.findIndex((beat) => beat >= t - 0.05));

  // 1. "Lights off / He's gone": the quiet part right before the last long loud one
  const loudSpans = song.findExtremeSpans(0.85), lastLong = loudSpans.filter((span) => span.to - span.from > 12).at(-1) ?? loudSpans.at(-1);
  const goneTo = lastLong.from, gonePart = song.parts.findLast((part) => part.t < goneTo - 0.1) ?? song.parts[0], goneFrom = max(gonePart.t, goneTo - 15);

  // 2. The great moments: giant and smoke in an order chance picks, the burst bag at the end, then giant and smoke at once
  const [one, two] = random() < 0.5 ? ["giant", "smoke"] : ["smoke", "giant"];
  const eventList = [];
  const place = (kind, from, until) => { const n = beatFrom(from), last = min(n + EVENT_BEATS, beats.length - 1); if (beats[last] <= until + 1) eventList.push({kind, from: beats[n], to: beats[last]}); };
  const early = loudSpans.filter((span) => span.to <= goneFrom && span.to - span.from > 9);
  // each starts on the very beat on which the music lifts
  const liftList = song.findLiftBeats(), dropOf = (span) => liftList.filter((lift) => Math.abs(lift.t - span.from) < 2.5).reduce((best, lift) => (lift.lift > (best?.lift ?? 0) ? lift : best), null)?.t ?? span.from;
  if (early.length > 1) { place(one, dropOf(early[0]), early[0].to); place(two, dropOf(early.at(-1)), early.at(-1).to); if (early.at(-1).to - early.at(-1).from > 24) place(one, early.at(-1).from + 14, early.at(-1).to); }
  else if (early.length) { place(one, dropOf(early[0]), early[0].to); place(two, early[0].from + 12, early[0].to); }
  place("sand", dropOf(lastLong), lastLong.to);
  const burst = eventList.at(-1), late = loudSpans.filter((span) => span.from > burst.to && span.to - span.from > 6);
  place("both", burst.to + 4, lastLong.to);
  for (const span of late) place("both", dropOf(span), span.to + 3);
  const giantList = eventList.filter(({kind}) => kind === "giant" || kind === "both");
  const eventAt = (t) => eventList.find((event) => t >= event.from && t < event.to);

  // 3. His blows: on every beat while it is loud, on every second one else, none while he is gone or the sand stands still
  const hitList = beats.map((t, n) => ({t, n, s: clamp(0.35 + 0.65 * song.read(song.loudness, t + 0.04))}))
    .filter(({t, n}) => t > 0.3 && t < end - 4 && (t < goneFrom - 0.2 || t >= goneTo - 0.05) && !(t > burst.from + 0.1 && t < burst.to - 0.1) && (isLoud(t) || t < 7 || n % 4 !== 3 && n % 2 === 0));
  const quietAt = (t) => max(smooth(goneFrom - 1.6, goneFrom - 0.4, t) * (t < goneTo ? 1 : 0), smooth(burst.from + 0.5, burst.from + 1.4, t) * (1 - smooth(burst.to - 0.7, burst.to - 0.25, t)), smooth(end - 3.8, end - 2.8, t));
  const boxer = buildBoxer(hitList, random, quietAt);

  // 4. Dust and sweat that jump from the leather at each blow
  const spray = buildSparks(boxer.blowList.filter((blow) => blow.s > 0.45).map((blow) => ({t: blow.t, x: boxer.faceAt(blow.t, blow.y) + 0.02, y: blow.y, z: 0.05, colour: 0xc98a52,
    count: floor(16 + 34 * blow.s * blow.force), speed: 1.1 + blow.force * 1.3, life: 0.9, size: 0.0085, lift: 1.1})), random, {drag: 3.4, fall: 1.7});
  spray.renderOrder = 3;
  room.stage.scene.add(spray);

  // 5. The views. `u` runs from 0 to 1 over a shot, `s` counts its seconds
  const W = isTall ? 1 : 0;
  const VIEW = {
    front: ({u}) => ({eye: V(mix(1.75, 1.35, u), 1.3, mix(4.3, 3.7, u) + W * 0.9), to: V(1.3 - W * 0.1, 1.32 + W * 0.2, -1), fov: isTall ? 58 : 46}),
    wall: ({u}) => ({eye: V(mix(1.0, 1.6, u), 1.05, 1.0 + W * 0.7), to: V(mix(1.3, 1.6, u), 1.45, -2.2), fov: isTall ? 66 : 58}),
    leather: ({u}) => ({eye: V(mix(-0.35, 0.05, u), mix(1.25, 1.5, u), 1.45 + W * 0.35), to: V(0.62, 1.4, 0), fov: isTall ? 50 : 42}),
    low: ({u}) => ({eye: V(mix(2.35, 1.9, u), 0.2, 2.7 + W * 0.5), to: V(1.0, 1.55 + W * 0.25, -0.9), fov: isTall ? 70 : 58}),
    behind: ({u}) => ({eye: V(mix(2.6, 2.1, u), 1.15, -1.85), to: V(mix(-0.3, -0.1, u), 1.45, 1.3), fov: isTall ? 72 : 60}),
    chain: ({u}) => ({eye: V(mix(1.25, 0.95, u), 3.35, mix(0.95, 1.2, u)), to: V(0.62, 1.25, -0.15), fov: isTall ? 62 : 54}),
    side: ({u}) => ({eye: V(mix(-1.5, -1.25, u), 1.35, mix(1.9, 1.5, u) + W * 0.3), to: V(1.1, 1.4, -0.8), fov: isTall ? 62 : 50}),
    stool: ({u}) => ({eye: V(mix(4.7, 4.4, u), 0.95, mix(0.4, 0.8, u)), to: V(1.9, 1.35, -1.5), fov: isTall ? 66 : 54}),
    giant0: ({u}) => ({eye: V(mix(2.7, 2.3, u), 0.42, mix(3.7, 4.2, u) + W * 0.6), to: V(1.25, 1.95, -1.6), fov: isTall ? 74 : 66}),
    giant1: ({u}) => ({eye: V(mix(0.2, 1.1, u), 0.6, 2.7 + W * 0.7), to: V(1.5, 2.05, -2.2), fov: isTall ? 78 : 72}),
    smoke0: ({u}) => ({eye: V(mix(1.0, 0.5, u), 1.15, mix(3.3, 2.6, u) + W * 0.9), to: V(0.12, 1.12, 0), fov: isTall ? 50 : 44}),
    smoke1: ({u}) => ({eye: V(mix(-1.5, -0.7, u), 0.75, mix(1.9, 2.3, u) + W * 0.6), to: V(0.15, 1.22, 0), fov: isTall ? 62 : 54}),
    sand0: ({u}) => ({eye: V(0.6 + 2.7 * sin(0.7 - u * 0.7), 1.25, 2.7 * cos(0.7 - u * 0.7) + W * 0.7), to: V(0.6, 1.35, 0), fov: isTall ? 62 : 52}),
    sand1: ({u}) => ({eye: V(0.6 + 1.9 * sin(-0.1 - u * 0.9), mix(0.7, 1.5, u), 1.9 * cos(-0.1 - u * 0.9) + W * 0.5), to: V(0.6, 1.4, 0), fov: isTall ? 70 : 62}),
    dark: ({u}) => ({eye: V(mix(2.2, 1.5, u), 1.1, mix(3.6, 2.9, u) + W * 0.7), to: V(0.95, 1.4, -0.6), fov: isTall ? 58 : 48}),
    last: ({u}) => ({eye: V(mix(0.95, 0.75, u), 1.36, mix(2.0, 1.35, u) + W * 0.25), to: V(0.62, 1.35, 0), fov: isTall ? 50 : 44}),
  };
  const shotList = [], cut = (from, to, view) => { if (to > from + 0.02) shotList.push({from, to, view}); };
  const fill = (from, to) => {
    let n = beatFrom(from), last = "";
    while (beats[n] < to - 0.1) {
      let next = n + SHOT_BEATS;
      if (!beats[next] || beats[next] > to - 1.6) next = beats.length;
      const pool = isLoud(beats[n] + 0.2) ? ["front", "wall", "low", "side", "leather", "stool"] : ["front", "leather", "wall", "chain", "behind", "stool", "side"];
      const fresh = pool.filter((view) => view !== last && !shotList.slice(-2).some((shot) => shot.view === view));
      last = fresh[floor(random() * fresh.length)];
      cut(shotList.length ? max(beats[n], shotList.at(-1).to) : 0, min(beats[next] ?? to, to), last);
      n = next;
    }
  };
  const nameFrom = beats[beatFrom(end - 5.2)] ?? end - 5;
  const fixedList = [...eventList.map((event) => ({from: event.from, to: event.to, views: {giant: ["giant0", "giant1"], smoke: ["smoke0", "smoke1"], sand: ["sand0", "sand1"], both: ["giant1", "smoke0"]}[event.kind]})),
                     {from: goneFrom, to: goneTo, views: ["dark", "chain"]}].sort((a, b) => a.from - b.from);
  cut(0, beats[beatFrom(3.4)], "front");
  let at = shotList.at(-1).to;
  for (const {from, to, views} of fixedList) { fill(at, from); const n = beatFrom(from), m = beatFrom(to), half = beats[floor((n + m) / 2)]; cut(from, half, views[0]); cut(half, to, views[1]); at = to; }
  fill(at, nameFrom);
  cut(nameFrom, end + 1, "last");

  function draw(t, now) {
    const shot = shotList.find((item) => t < item.to) ?? shotList.at(-1), u = clamp((t - shot.from) / (shot.to - shot.from)), event = eventAt(t);
    const strength = clamp((song.read(song.intensity, t) + song.read(song.intensity, t - 0.3) + song.read(song.intensity, t + 0.3)) / 3), loud = isLoud(t) ? 1 : 0;
    const isGiant = event && (event.kind === "giant" || event.kind === "both"), isSmoke = event && (event.kind === "smoke" || event.kind === "both");
    const isGone = t >= goneFrom && t < goneTo, near = (from, to, fade) => smooth(from, from + fade, t) * (1 - smooth(to - fade, to, t));

    // the bulb on its cable: it swings wider when it is loud, and falls low right before a giant shadow, which stands at full size on the first beat of the drop
    const low = giantList.reduce((most, giant) => max(most, smooth(giant.from - 0.45, giant.from + 0.06, t) * (1 - smooth(giant.to - 0.35, giant.to, t))), 0);
    const wide = (0.1 + 0.2 * strength) * mix(1, 0.45, low), hang = V(mix(LAMP.x, LOW_LAMP.x, low), CEILING, mix(LAMP.z, LOW_LAMP.z, low)), high = mix(LAMP.y, LOW_LAMP.y, low);
    uniforms.bulbHome.value.copy(hang);
    uniforms.bulb.value.set(hang.x + wide * sin(t * 1.93) * 0.8, high + 0.05 * wide * cos(t * 3.86) + 0.012 * now.kick, hang.z + wide * 0.55 * cos(t * 1.93));
    const flicker = t > goneFrom - 0.1 && t < goneFrom + 1.7 ? (sin(t * 61) + sin(t * 37 + 1) > 0.2 ? 0.75 : 0.12) * (1 - smooth(goneFrom + 1.1, goneFrom + 1.7, t)) : isGone ? 0 : 1;
    uniforms.power.value = mix(LAMP_POWER, LOW_LAMP_POWER, low) * flicker * (0.86 + 0.24 * now.kick + 0.12 * strength);
    uniforms.cold.value = isGone ? mix(0.5, 1.7, smooth(goneFrom + 0.8, goneFrom + 2.4, t)) : 0.5;
    uniforms.dust.value = (0.0042 + 0.0022 * strength) * mix(1, 0.4, low);

    // the man and the bag
    const swing = boxer.bagAt(t), pose = boxer.poseAt(t), dentList = boxer.dentsAt(t);
    pose.forEach((point, n) => uniforms.J.value[n].set(...point));
    [0, 1, 2].forEach((n) => { const dent = dentList[n]; uniforms.dents.value[n].set(dent?.y ?? 1.4, dent?.age ?? 9, dent?.force ?? 0); });
    uniforms.angle.value = swing.angle; uniforms.sway.value = swing.sway; uniforms.twist.value = swing.twist;
    uniforms.manOn.value = isGone && t > goneFrom + 1.2 || t > end - 2.4 ? 0 : 1;
    uniforms.smoke.value = isSmoke ? near(event.from, event.to, 0.5) : 0;
    const age = t - burst.from, isSand = age >= 0 && t < burst.to;
    uniforms.torn.value = isSand ? 1 : 0;
    uniforms.taped.value = t >= burst.to ? 1 : 0;
    uniforms.burst.value = isSand ? smooth(0, 0.12, age) : 0;
    sand.age.value = age >= 0 && t < burst.to + 60 ? age : -1;
    if (t >= burst.to) sand.age.value = -1;
    sand.falling.value = max(0, t - (burst.to - 0.62));

    // the sounds: hot bricks, sand
    const lists = [0, 0.035, 0.07].map((back) => song.bandsAt(max(0, t - back)));
    for (let k = 0; k < 64; k += 1) { const m = floor((k * lists[0].length) / 64); uniforms.bands.value[k] = clamp((lists[0][m] * 3 + lists[1][m] * 2 + lists[2][m]) / 6) * (isGone ? 0.55 : 1); sand.bands.value[k] = uniforms.bands.value[k]; }
    // after the dark the bricks burn blue
    uniforms.blue.value = t >= goneTo - 0.02 ? 1 : 0;
    uniforms.heat.value = 0.12 + 0.5 * strength; uniforms.kick.value = now.kick; uniforms.time.value = t;
    sand.kick.value = now.kick; sand.bulb.value.copy(uniforms.bulb.value); sand.power.value = uniforms.power.value;
    const top = V(uniforms.bulb.value.x, 0, 0); top.set(0.6 + sin(swing.angle) * 2.1, 1.85, 0); sand.high_.value.copy(top); sand.low_.value.set(0.6 + sin(swing.angle) * 3.1, 0.88, 0);
    spray.show(t);

    // the eye: every blow shakes it a little, the great moments more
    const view = VIEW[shot.view]({u, s: t - shot.from}), shake = now.kick * (0.006 + 0.012 * loud + (event ? 0.012 : 0)) + (isSand ? 0.09 * exp(-age * 7) : 0);
    view.eye.add(V(sin(t * 71) * shake + 0.02 * sin(t * 0.7), cos(t * 83) * shake + 0.012 * sin(t * 0.9), 0));
    view.fov *= 1 - 0.018 * now.kick * (0.4 + loud);
    view.roll = 0.012 * sin(t * 0.5) + (isGiant ? 0.05 * sin((t - event.from) * 0.6) : 0) + shake * 0.4 * sin(t * 53);
    room.stage.bloom.strength = 0.34 + 0.14 * now.kick * strength + (isSand ? 0.9 * exp(-age * 6) : 0);
    room.render(t, view, 0.06 + 0.22 * now.kick * strength + (isSand ? exp(-age * 5) : 0));
  }

  return {draw, facts: () => ({goneFrom, goneTo, blows: boxer.blowList.length, eventList: eventList.map(({kind, from, to}) => [kind, +from.toFixed(2), +to.toFixed(2)]), shotList: shotList.map(({from, view}) => `${from.toFixed(1)} ${view}`)})};
}
