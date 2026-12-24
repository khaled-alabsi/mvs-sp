// "Letzte Bahn": two old street lamps miss the last tram, pull their feet out of the pavement and walk home through the city.
import * as THREE from "three";
import {buildCity} from "../kit/streetlamps-city.js";
import {HOUR_OF, PLACE_OF, buildEvents, roadAt} from "../kit/streetlamps-events.js";
import {buildLamp} from "../kit/streetlamps-lamp.js";
import {MORE_LIGHTS, buildLight, setHour} from "../kit/streetlamps-light.js";
import {CALM, GAY, MOVES, buildWalk} from "../kit/streetlamps-moves.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The way home: each place with its hour
const WAY = [["shops", "blue"], ["chips", "violet"], ["bridge", "late"], ["park", "green"], ["fair", "late"], ["roofs", "blue"], ["shops", "green"], ["bridge", "violet"], ["park", "early"], ["chips", "blue"], ["roofs", "violet"]];
// Views: `x` the middle of the two, `u` the share of the view, `s` the side it looks from
const VIEWS = {
  side: (x, u) => ({eye: V(x + mix(-1.6, 1.8, u), 2.7, 10.2), aim: V(x + 0.3, 3.0, 0), fov: 42}),
  low: (x, u) => ({eye: V(x + mix(7.4, 6.2, u), 0.55, -1.1), aim: V(x + 0.6, 3.3, 0), fov: 58}),
  behind: (x, u) => ({eye: V(x - mix(8.6, 7.4, u), 3.5, 2.6), aim: V(x + 6, 1.9, 0), fov: 48}),
  front: (x, u) => ({eye: V(x + mix(12.5, 10.5, u), 1.8, -1.2), aim: V(x, 3.1, 0), fov: 36}),
  above: (x, u) => ({eye: V(x - mix(4, 1, u), 14.5, 9.5), aim: V(x + 0.8, 0.8, 0), fov: 42}),
  wide: (x, u) => ({eye: V(x - mix(11, 8, u), 4.4, 13.4), aim: V(x + 3, 4.6, -3), fov: 54}),
  puddle: (x, u) => ({eye: V(x + mix(4.2, 3.0, u), 0.24, 3.4), aim: V(x + 0.2, 3.0, 0), fov: 66}),
  close: (x, u) => ({eye: V(x + mix(3.6, 2.8, u), 3.9, 6.0), aim: V(x + 0.1, 4.0, 0), fov: 46}),
};
const ORDER = ["wide", "low", "side", "behind", "close", "above", "front", "puddle", "side", "wide", "behind", "low"];
// the lights each place gives: [x, y, z, strength, colour]
const LIGHTS = {stop: [[-5, 2.5, -4.4, 0.9, 0xcfe8ff], [6.5, 2.2, -3.6, 0.35, 0xffc890]], chips: [[0, 2.4, -5.6, 1.7, 0xffa040], [-10, 6, -5, 0.4, 0xffb54a], [10, 6, -5, 0.4, 0xff8a5a]], fair: [[9, 12, -18, 3.0, 0xffa04a], [-12, 5, -8, 1.8, 0xffb860], [14, 3, 11, 0.8, 0xff7a4a]], roofs: [], hill: [], bridge: [], park: [], square: [[0, 8, 0, 3.4, 0xffb860]], air: []};

export function buildStreetlamps({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.38, glowRadius: 0.7, glowFrom: 0.88, tallWider: 1.35, contrast: 0.22});
  const {scene, camera, isTall} = stage, light = buildLight(), pulse = song.buildPulse(), step = 60 / song.tempo;
  camera.far = 1600;
  const beatAt = (t) => { const n = Math.max(0, pulse.findLastIndex((one) => one.t <= t)), next = pulse[n + 1]?.t ?? pulse[n].t + step; return n + clamp((t - pulse[n].t) / (next - pulse[n].t)) + Math.min(0, (t - pulse[0].t) / step) + Math.max(0, (t - next) / step); };
  const timeAt = (beat) => pulse[clamp(Math.round(beat), 0, pulse.length - 1)].t, snap = (t) => timeAt(beatAt(t));
  const city = buildCity(light, random), lamps = {tall: buildLamp("tall", light, 1), small: buildLamp("small", light, 8)};
  scene.add(city, lamps.tall, lamps.small);

  // 1. the song's shape: the missed tram, the quiet place on the hill, the first tram of the morning
  const start = snap(Math.max(9.5, song.parts[1].t)), end = song.parts.findLast((part) => part.t < song.seconds - 15).t;
  const inner = song.parts.map((part, n) => ({...part, to: song.parts[n + 1]?.t ?? song.seconds})).filter((part) => part.t > song.seconds * 0.45 && part.to < end), quiet = inner.reduce((best, part) => (part.level < best.level ? part : best));
  const hill = {from: quiet.t, to: snap(quiet.to + 3.6)};
  const events = buildEvents({scene, light, city, random, beatAt, high: renderer.getSize(new THREE.Vector2()).y,
    spans: [[mix(start, hill.from, 0.2 + random() * 0.04), 12], [mix(start, hill.from, 0.6 + random() * 0.06), 12.4], [Math.min(end - 14.5, hill.to + 5 + random() * 3), 12.6]].map(([from, long]) => ({from: snap(from), to: snap(from + long)}))});

  // 2. the parts of the way, each in a place of its own, and the views in it
  const marks = [0, start, ...events.list.flatMap((one) => [one.from, one.to]), hill.from, hill.to, end, song.seconds + 1].sort((a, b) => a - b), sceneList = [];
  let wayAt = 0;
  marks.slice(0, -1).forEach((from, n) => {
    const to = marks[n + 1], event = events.list.find((one) => one.from === from);
    if (to - from < 0.3) return;
    if (event) return sceneList.push({from, to, place: PLACE_OF[event.kind], hour: HOUR_OF[event.kind], event});
    if (from === 0) return sceneList.push({from, to, place: "stop", hour: "late", kind: "missed"});
    if (from === hill.from) return sceneList.push({from, to, place: "hill", hour: "blue", next: "early", kind: "hill"});
    if (from === end) return sceneList.push({from, to, place: "stop", hour: "early", next: "dawn", kind: "morning"});
    const count = Math.max(1, Math.round((to - from) / 11));
    for (let k = 0; k < count; k += 1) { const [place, hour] = WAY[wayAt % WAY.length]; wayAt += 1; sceneList.push({from: k ? snap(mix(from, to, k / count)) : from, to: k === count - 1 ? to : snap(mix(from, to, (k + 1) / count)), place, hour, kind: "walk"}); }
  });
  const cutList = [];
  let viewAt = 0;
  sceneList.forEach((one, number) => {
    const own = one.event ? ["event"] : {missed: ["tram", "look", "off"], hill: ["over", "rest"], morning: ["arrive", "stay", "sun"]}[one.kind];
    const views = own ?? Array.from({length: Math.max(1, Math.round((one.to - one.from) / 3.7))}, () => { viewAt += 1; return ORDER[(viewAt - 1) % ORDER.length]; });
    const share = {missed: [0.36, 0.68], morning: [0.33, 0.62]}[one.kind] ?? views.map((_, n) => (n + 1) / views.length);
    views.forEach((view, n) => cutList.push({from: n ? cutList.at(-1).to : one.from, to: n === views.length - 1 ? one.to : snap(mix(one.from, one.to, share[n])), scene: number, view}));
  });
  const cutAt = (t) => cutList.findLast((one) => one.from <= t) ?? cutList[0];

  // 3. how they walk: one move after the other, calm ones where the song is soft
  let before = "";
  for (const one of sceneList) {
    if (one.event) continue;
    const first = Math.floor(beatAt(one.from)) - 2, last = Math.ceil(beatAt(one.to)) + 2, list = [];
    if (one.kind !== "walk") list.push({from: first, to: last, name: "wait"});
    else for (let beat = first; beat < last;) {
      const loud = song.read(song.intensity, timeAt(beat + 4)), from = (loud < 0.53 ? CALM : GAY).filter((name) => name !== before && !((one.place === "roofs" || one.place === "bridge") && ["round", "waltz", "chase"].includes(name)));
      before = one.place === "roofs" && !list.length ? "tiptoe" : from[Math.floor(random() * from.length)];
      list.push({from: beat, to: beat + MOVES[before].long, name: before});
      beat += MOVES[before].long;
    }
    // in the first part they stand until the tram is gone, then set off; on the hill and in the morning they stay where they are
    const go = beatAt(mix(0, start, 0.62)), long = last - first, speed = one.kind === "walk" ? 1.12 : one.kind === "missed" ? 1 : 0;
    const way = one.kind === "missed" ? (d) => { const k = Math.max(0, d + first - go); return {x: 1.6 + 1.0 * (k * k) / (k + 1.2), z: 0, y: 0, turn: 0}; } : one.kind === "hill" ? () => ({x: 2, z: 1.2, y: 0, turn: 0.95}) : one.kind === "morning" ? () => ({x: 3, z: -0.4, y: 0, turn: -2.29}) : (d) => ({x: d - (long * speed) / 2, z: one.place === "roofs" ? 0.1 : 0, y: 0, turn: 0});
    one.walk = buildWalk({beatAt, timeAt, first, list, way, speed, ahead: one.kind === "walk" ? 0.62 : one.kind === "missed" ? 0.5 : 0, apart: {roofs: 0.62, hill: 0.95, morning: 0.85}[one.place === "roofs" ? "roofs" : one.kind] ?? 0.95});
    one.list = list;
  }

  const lookAt = V(0, 0, 0), signals = Array.from({length: 24}, (_, n) => ({x: -66 + n * 6, z: n % 2 ? -4.6 : 5.2})).filter((_, n) => n % 4);
  const viewOf = (cut, part, t, u, x, state) => {
    if (cut.view === "event") return events.view(part.event, t, state, isTall);
    if (cut.view === "tram") return {eye: V(-8.5, 2.5, 12.6), aim: V(mix(1, 5, u), 2.7, 1.5), fov: 48};
    if (cut.view === "look") return {eye: V(x + mix(3.4, 2.4, u), 3.1, 8.4), aim: V(x, 3.3, 0), fov: 44};
    if (cut.view === "off") return {eye: V(x + 6.4, 0.7, 5.2), aim: V(x + 0.4, 2.9, 0), fov: 56};
    if (cut.view === "over") return {eye: V(mix(-7, -5, u), 5.4, 11), aim: V(8, -1, -14), fov: 54};
    if (cut.view === "rest") return {eye: V(mix(3.4, 2.6, u), 3.4, 9.6), aim: V(2, 3.1, 0), fov: 44};
    if (cut.view === "arrive") return {eye: V(mix(1.0, 1.5, u), 2.1, -9.2), aim: V(2.4, 2.9, 2), fov: 54};
    if (cut.view === "stay") return {eye: V(2.0 + 0.4 * u, 2.9, -7.2), aim: V(2.8, 3.4, 1), fov: 46};
    if (cut.view === "sun") return {eye: V(mix(-6.4, -9.5, smooth(0, 1, u)), mix(2.2, 3.4, u), mix(4.2, 5.4, u)), aim: V(9, 3.6, -1.2), fov: 48};
    return VIEWS[cut.view](x, u);
  };

  return {
    draw(t, now) {
      const cut = cutAt(t), part = sceneList[cut.scene], {event} = part, share = clamp((t - part.from) / (part.to - part.from)), u = clamp((t - cut.from) / (cut.to - cut.from)), b = beatAt(t);
      setHour(light, part.hour, part.next ?? part.hour, part.next ? smooth(0.05, 0.75, share) : 0);
      light.uTime.value = t;
      city.set(part.place);
      city.own.uBands.value.set(now.bands.slice(0, 64));
      city.own.uAllLit.value = 0;
      city.own.uWake.value = part.kind === "missed" ? 0.55 : 1;
      city.own.uFair.value = part.place === "fair" ? smooth(0.05, 0.3, share) * (0.75 + 0.35 * now.kick) : 0;
      const given = events.set(t, now, event), state = given ?? part.walk.at(t);
      const mood = {tall: 1, small: 1};
      if (part.kind === "missed") { const pull = (at) => Math.max(0, 1 - Math.abs(t - start * at) * 1.7); state.tall.side += 0.7 * smooth(0.34, 0.42, share) * (1 - smooth(0.52, 0.6, share)); state.tall.tilt += 0.4 * smooth(0.34, 0.42, share) * (1 - smooth(0.52, 0.6, share)); state.small.tilt -= 0.5 * smooth(0.4, 0.46, share) * (1 - smooth(0.54, 0.62, share)); state.small.nod -= 0.25 * smooth(0.4, 0.46, share) * (1 - smooth(0.54, 0.62, share)); state.tall.drop += 0.35 * pull(0.6); state.small.drop += 0.2 * pull(0.63); mood.small = 1 + 0.5 * pull(0.47); }
      if (part.kind === "hill") { const k = smooth(0.1, 0.5, share); state.tall.side += 0.6 * k; state.tall.tilt += 0.25 * k; state.small.side -= 0.5 * k; state.small.tilt -= 0.35 * k; mood.tall = mood.small = 1 - 0.4 * k + 0.08 * now.kick; }
      if (part.kind === "morning") { const k = smooth(0.24, 0.42, share), off = 1 - smooth(0.84, 0.88, share); state.tall.side += 0.62 * k; state.tall.tilt += 0.22 * k; state.small.side -= 0.42 * k; state.small.tilt -= 0.3 * k; mood.tall = off * (0.85 + 0.1 * now.kick) + 0.015; mood.small = off * (0.85 + 0.2 * k) + 0.015; }
      for (const who of ["tall", "small"]) { const one = state[who], glow = one.glow ?? 0, blush = who === "small" ? glow : glow * 0.4; lamps[who].pose({...one, shine: mood[who] * (0.92 + glow * 0.45 + 0.14 * now.kick), warm: [1, 0.71 - 0.24 * blush, 0.35 + 0.04 * blush]}); }
      const x = (state.tall.root.x + state.small.root.x) / 2, middle = part.walk ? part.walk.middleAt(b) - (part.kind === "walk" ? (Math.ceil(beatAt(part.to)) + 2 - Math.floor(beatAt(part.from)) + 2) * 1.12 / 2 : 0) : x;

      // the trams: the last one leaves, the first one comes, waits and goes
      city.tram.visible = part.kind === "missed" || part.kind === "morning";
      if (part.kind === "missed") city.tram.position.set(5 + 1.35 * Math.max(0, t - 0.5) ** 2, 0, 5.62);
      if (part.kind === "morning") { const s = t - part.from, long = part.to - part.from, come = clamp(s / (long * 0.3)), leave = Math.max(0, s - long * 0.52); city.tram.position.set(mix(-62, 4, 1 - (1 - come) ** 2.2) + 1.5 * leave ** 2, 0, 5.62); }

      // the lights of the place
      const lights = [...(LIGHTS[part.place] ?? [])];
      if (part.place === "shops") signals.map((one) => [Math.abs(one.x - x - 5), one]).sort((p, q) => p[0] - q[0]).slice(0, 6).forEach(([, one]) => lights.push([one.x, 2.95, one.z + (one.z > 0 ? -0.4 : 0.4), 0.24 + 0.16 * now.snare, 0x30ff90]));
      if (city.tram.visible) lights.push([city.tram.position.x - 7.9, 1.0, 5.6, 0.9, 0xff3018], [city.tram.position.x + 8, 1.1, 5.6, 0.8, 0xfff0c4], [city.tram.position.x, 2.4, 4.0, 1.1, 0xffb868]);
      if (event?.kind === "green") for (let n = 0; n < 4; n += 1) { const d = Math.floor((state.ride - 6) / 20 + n) * 20 + 6; if (d >= 6) { const at = roadAt(d, V(0, 0, 0)); lights.push([at.x, at.y + 5, at.z, 1.5, 0x22ff88]); } }
      for (let n = 0; n < MORE_LIGHTS; n += 1) { const one = lights[n]; if (one) { light.uMore.value[n].set(one[0], one[1], one[2], one[3]); light.uMoreCol.value[n].set(one[4]); } else light.uMore.value[n].set(0, -99, 0, 0); }

      const seen = viewOf(cut, part, t, u, part.kind === "walk" ? middle : x, state), shake = event || part.kind !== "walk" ? 0 : now.kick * 0.012;
      camera.position.copy(seen.eye).add(V(Math.sin(t * 1.1) * 0.05, Math.sin(t * 1.7) * 0.04 + shake, 0));
      camera.fov = seen.fov - now.kick * 0.35;
      camera.lookAt(lookAt.copy(seen.aim));
      stage.render(t, 0);
      return state;
    },
    facts: () => ({start, hill, end, events: events.list.map((one) => `${one.kind} ${one.from.toFixed(1)} to ${one.to.toFixed(1)}`), scenes: sceneList.map((one) => `${one.from.toFixed(1)} ${one.place}/${one.hour} ${one.event?.kind ?? one.kind}: ${one.kind === "walk" ? one.list.map((move) => move.name).join(" ") : ""}`), cuts: cutList.map((one) => `${one.from.toFixed(1)} ${one.view}`)}),
    // `lens`: under 0.6 something stands right before the eye; `head`: 1 when both lanterns are in the picture; `paw`: below 0 a foot is under the ground
    check(t) {
      const state = this.draw(t, song.at(t)), cut = cutAt(t), part = sceneList[cut.scene];
      camera.updateMatrixWorld();
      const ray = new THREE.Raycaster();
      let lens = part.event ? 9 : camera.position.y / 0.3;
      const solid = [city.places[part.place], ...(city.tram.visible && cut.view !== "tram" ? [city.tram] : [])];
      for (const x of [-0.8, 0, 0.8]) for (const y of [-0.7, 0, 0.7]) { ray.setFromCamera(new THREE.Vector2(x, y), camera); const [hit] = ray.intersectObjects(solid, false); if (hit) lens = Math.min(lens, hit.distance / 2.4); }
      let seen = 0, low = 9;
      for (const who of ["tall", "small"]) { const at = lamps[who].lantern.position.clone().project(camera); if (Math.abs(at.x) < 0.97 && Math.abs(at.y) < 0.97 && at.z < 1) seen += 0.5; if (!part.event) for (const foot of state[who].feet) low = Math.min(low, foot.at.y); }
      return {t, lens, head: cut.view === "event" && part.event.kind === "lights" ? 1 : seen, paw: part.event ? 0 : low};
    },
  };
}
