// The effect `silentfilm` for the song Kill the Silence: a silent film of a hundred years ago on a stage builder's stage, and sound breaks
// into it. Sound is colour: each shout is a wave that runs out from the middle of the stage, where it passes the grey turns to burning colour
// and the card thing turns into the real one. The source of it all is one brass horn that grows to a tree of horns. At the loudest parts, in
// an order picked by chance: the frame burns through to a real storm sea, the whole stage falls like dominoes to the horizon, and horns as
// large as towers blow all that stands into confetti.
import * as THREE from "three";
import {alive, buildFilm, WAVES} from "../kit/silentfilm-film.js";
import {buildBrass, buildGramophone} from "../kit/silentfilm-horn.js";
import {buildBurn} from "../kit/silentfilm-burn.js";
import {buildCollapse, buildHorns} from "../kit/silentfilm-events.js";
import {buildBlossom, buildGuests} from "../kit/silentfilm-guests.js";
import {buildLights} from "../kit/silentfilm-lights.js";
import {buildSeaSet} from "../kit/silentfilm-sea.js";
import {buildBalloons, buildCircus, buildTown, buildVolcano, buildWinter} from "../kit/silentfilm-sets.js";
import {buildStageHouse} from "../kit/silentfilm-stage.js";
import {canvas} from "../kit/silentfilm-paint.js";
import {clamp, mix, smooth} from "../kit/song.js";

const EVENT_S = 12.3;
// eye, what it looks at, the upright angle
const VIEWS = {
  hall: {eye: [0, 7.2, 29], look: [0, 6.2, -2], fov: 35},
  stage: {eye: [-7, 5.2, 17], look: [0.5, 4.2, -4], fov: 40},
  stageRight: {eye: [8.5, 4.4, 15], look: [-1.5, 4, -4], fov: 40},
  low: {eye: [6.5, 1.7, 9.5], look: [-1.5, 3.6, -5], fov: 46},
  bridge: {eye: [3.5, 13.2, 6.4], look: [0, 0.5, -3.5], fov: 54},
  near: {eye: [-3, 4.2, 9.5], look: [2.5, 4.6, -6], fov: 44},
  ropes: {eye: [13, 7.5, -2.5], look: [-3, 3.2, -4.5], fov: 50},
  beam: {eye: [1.5, 13, 40], look: [0, 5.5, -3], fov: 28},
  mouth: {horn: true, fov: 36},
  into: {horn: true, isInto: true, fov: 30},
  end: {eye: [4.5, 4.2, 23], look: [-1, 6.4, -3], fov: 39},
  townNear: {eye: [-4, 4.6, 9], look: [0.5, 4.8, -6], fov: 44},
  townRight: {eye: [7.5, 3.6, 7.5], look: [-2, 4.8, -6], fov: 46},
};
const SET_VIEWS = {sea: ["hall", "low", "mouth", "stage", "near"], town: ["townNear", "near", "hall", "townRight", "ropes"], circus: ["low", "hall", "bridge", "stageRight", "near"],
  winter: ["stageRight", "near", "beam", "low"], balloons: ["hall", "near", "stage", "low"], volcano: ["stage", "low", "beam", "near"], open: ["hall", "end", "hall", "end"]};

export function buildSilentfilm({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, size.x / size.y, 0.3, 500);
  const film = buildFilm(renderer);

  // ---- the song's shape ----
  const pulseList = song.buildPulse();
  const snap = (t) => pulseList.reduce((best, one) => (Math.abs(one.t - t) < Math.abs(best - t) ? one.t : best), pulseList[0].t);
  const partAt = (t) => song.parts.reduce((best, part) => (Math.abs(part.t - t) < Math.abs(best - t) ? part.t : best), 0);
  const [first, calm, verse, climb, loud, quiet, last] = [45.9, 71.2, 78.6, 90.9, 111.3, 137, 153.8].map(partAt);
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((one) => one.t <= t);
    return {number, age: number < 0 ? 9 : t - pulseList[number].t, power: pulseList[number]?.s ?? 0};
  };

  // ---- the three events, at the loudest parts only: two in the longest, one at the end of the other ----
  let share = 0.9;
  let spanList = [];
  while (spanList.length < 2 && share > 0.5) {
    spanList = song.findExtremeSpans(share).filter(({from, to}) => to - from > 11);
    share -= 0.05;
  }
  const [main, other] = [...spanList].sort((one, two) => (two.to - two.from) - (one.to - one.from));
  const slots = [other && [snap(other.to - EVENT_S - 1.6), snap(other.to - 1.6)], [snap(main.from), snap(main.from + EVENT_S)], [snap(main.from + EVENT_S + 0.4), snap(Math.min(main.to, main.from + 2 * EVENT_S + 0.4))]]
    .filter(Boolean).sort((one, two) => one[0] - two[0]);
  const names = ["burn", "collapse", "horns"];
  for (let number = names.length - 1; number > 0; number -= 1) {
    const pick = Math.floor(random() * (number + 1));
    [names[number], names[pick]] = [names[pick], names[number]];
  }
  const events = slots.map(([from, to], number) => ({name: names[number], from, to}));
  const eventAt = (t) => events.find(({from, to}) => t >= from && t < to);

  // ---- the sets, and when each is pushed in ----
  const setList = [[0, "sea"], [song.parts[2]?.t ?? 12.4, "town"], [partAt(36), "sea"], [first, "circus"], [calm, "winter"], [climb, "balloons"], [partAt(101.5), "town"], [loud, "volcano"],
    [quiet, "sea"], [last, "volcano"], [snap(last + 9), "balloons"], [snap(song.seconds - 13), "open"]].map(([t, name]) => ({t: snap(t), name}));
  setList[0].t = 0;
  const setAt = (t) => setList.findLast((one) => one.t <= t);
  // the quiet part: a frozen frame, the white screen, the little horn that asks, twice
  const still = [quiet, snap(quiet + 4)];
  const whites = [[snap(quiet + 4), snap(quiet + 8.5)], [snap(quiet + 11.8), snap(quiet + 13.6)]];
  const asks = [[whites[0][1], whites[1][0]], [whites[1][1], last]];

  // ---- the waves of colour ----
  const waveList = [];
  pulseList.forEach(({t, s}, number) => {
    if (t >= quiet && t < last) return;
    if (t < first) { if (t > 6 && number % 8 === 4) waveList.push({t, speed: 13, reach: 9 + (t > 27) * 3, long: 4, hold: 0.25, fade: 2.4, much: 0.95}); return; }
    const isLoud = song.read(song.intensity, t) > 0.55;
    if (number % (isLoud ? 4 : 8)) return;
    const [hold, fade] = t < calm ? [0.7, 1.7] : t < loud ? [1.2, 0.9] : t < last ? [2.2, 0.5] : [99, 0];
    waveList.push({t, speed: 24 + s * 8, reach: 80, long: t < calm ? 9 : 20, hold, fade, much: 1});
  });
  // the first shout, and the one that brings the colour back for good
  waveList.push({t: first, speed: 20, reach: 80, long: 24, hold: 1.6, fade: 1.2, much: 1}, {t: last, speed: 17, reach: 90, long: 90, hold: 99, fade: 0, much: 1},
    ...asks.map(([from]) => ({t: snap(from + 1.3), speed: 11, reach: 14, long: 3, hold: 0.4, fade: 1.8, much: 1})));
  waveList.sort((one, two) => one.t - two.t);
  const stayAt = (t) => (t < calm ? 0 : t < verse ? 0.06 : t < loud ? 0.2 : t < quiet ? 0.5 : t < last ? 0 : smooth(last + 1, last + 4.5, t));
  function colourAt(t) {
    alive.uStay.value = stayAt(t);
    const live = [];
    for (const wave of waveList) {
      const age = t - wave.t;
      if (age < 0) break;
      const much = wave.much * (wave.fade ? Math.exp(-Math.max(0, age - wave.hold) * wave.fade) : 1);
      if (much > 0.03) live.push([Math.min(wave.reach, age * wave.speed), wave.long, much]);
    }
    const chosen = live.slice(-WAVES);
    alive.uWave.value.forEach((one, number) => one.set(...(chosen[number] ?? [0, 0, 0]), 0));
  }

  // ---- what is on the stage ----
  const lights = buildLights(renderer, scene);
  const house = buildStageHouse(random);
  const brass = buildBrass(random);
  const gramophone = buildGramophone(random, brass);
  gramophone.position.set(-9.4, 0, 3.4);
  gramophone.rotation.y = 0.72;
  const sets = {sea: buildSeaSet(random), town: buildTown(random), circus: buildCircus(random), winter: buildWinter(random), balloons: buildBalloons(random), volcano: buildVolcano(random)};
  const moonMap = canvas(1024, 512, (pen) => {
    pen.fillStyle = "#f0e6cc"; pen.fillRect(0, 0, 1024, 512);
    for (let number = 0; number < 500; number += 1) {
      const [x, y, r] = [random() * 1024, random() * 512, 3 + random() ** 3 * 46];
      pen.fillStyle = `rgba(130,116,110,${0.06 + random() * 0.14})`; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill();
      pen.strokeStyle = "rgba(255,250,232,0.6)"; pen.lineWidth = r * 0.14; pen.beginPath(); pen.arc(x, y, r, 2.2, 5.4); pen.stroke();
    }
  });
  const collapse = buildCollapse(random, moonMap);
  const horns = buildHorns(random, brass);
  const burn = buildBurn(renderer, random);
  const guests = buildGuests(random);
  const blossom = buildBlossom(random);
  scene.add(house, gramophone, ...Object.values(sets), collapse, horns, guests, blossom);

  // ---- the cuts, on the beat, and who is seen from where ----
  // every change of set, event and screen is a cut; the cuts on the beat fill the gaps and keep clear of them, so no view of one set
  // is left looking at the next
  const marks = [...new Set([0, ...setList.map(({t}) => t), ...events.flatMap(({from, to}) => [from, to]), ...asks.flat(), ...whites.flat(), snap(first + 3.2)])];
  pulseList.forEach(({t}, number) => { if (number && number % (song.read(song.intensity, t) > 0.55 ? 12 : 16) === 0 && marks.every((mark) => Math.abs(mark - t) > 1.8)) marks.push(t); });
  marks.sort((one, two) => one - two);
  const turns = {};
  let lastGuest = null;
  const segments = marks.map((from, number) => {
    const to = marks[number + 1] ?? song.seconds;
    const {name} = setAt(from + 0.01);
    turns[name] = (turns[name] ?? -1) + 1;
    let view = SET_VIEWS[name][turns[name] % SET_VIEWS[name].length];
    if (from === 0) view = "hall";
    if (Math.abs(from - first) < 0.01) view = "mouth";
    if (asks.some(([a]) => Math.abs(from - a) < 0.01)) view = "into";
    const list = ["gull", "fish", "cat", "spot"].filter((guest) => guest !== lastGuest);
    const isAlone = eventAt(from + 0.01) || (from >= quiet && from < last) || view === "mouth" || view === "into";
    const guest = !isAlone && random() < 0.6 ? list[Math.floor(random() * list.length)] : null;
    lastGuest = guest ?? lastGuest;
    return {from, to, view, guest};
  });
  const segmentAt = (t) => segments[Math.max(0, segments.findLastIndex((one) => one.from <= t))];

  // ---- the camera ----
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const mouth = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  function placeCamera(t, segment, pulse) {
    const view = VIEWS[segment.view];
    const u = (t - segment.from) / (segment.to - segment.from);
    let fov = view.fov;
    if (view.horn) {
      gramophone.updateMatrixWorld(true);
      mouth.copy(gramophone.main.userData.mouth);
      gramophone.main.localToWorld(mouth);
      ahead.set(Math.sin(gramophone.rotation.y), 0.05, Math.cos(gramophone.rotation.y));
      if (view.isInto) {
        // the little horn turns to the lens
        eye.set(mouth.x + 3.5, mouth.y + 0.6, mouth.z + mix(10, 7.6, u));
        look.copy(mouth);
      } else {
        eye.copy(mouth).addScaledVector(ahead, mix(7.5, 9.5, smooth(0, 1, u))).add(new THREE.Vector3(3.2, 1.2, 2.5));
        look.set(mouth.x + 2.2, mouth.y - 0.2, mouth.z - 1);
      }
    } else {
      eye.set(...view.eye);
      look.set(...view.look);
      // a slow drift through the view
      eye.x += (u - 0.5) * (segment.view === "beam" || segment.view === "hall" ? 1.6 : 3);
      eye.lerp(look, u * 0.08);
    }
    if (isTall) {
      // the tall picture stands further in and sees more upwards
      fov = Math.min(78, fov * 1.62);
      if (!view.horn) look.y += 0.6;
    }
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.fov = fov * (1 - 0.035 * pulse);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // the narrow picture: the little horn is set down where its mouth stands whole, left of the middle of this view
  const heading = new THREE.Vector3();
  const offset = new THREE.Vector3();
  function standInPicture(grow) {
    camera.getWorldDirection(heading);
    heading.y = 0;
    heading.normalize();
    const [rightX, rightZ] = [-heading.z, heading.x];
    const share = -0.34 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    gramophone.position.set(0, 0, 0);
    gramophone.updateMatrixWorld(true);
    offset.copy(gramophone.main.userData.mouth);
    gramophone.main.localToWorld(offset);
    // on the stage, about 16 ahead of the lens
    const deep = 16 + grow * 5;
    const x = camera.position.x + (heading.x + share * rightX) * deep;
    const z = camera.position.z + (heading.z + share * rightZ) * deep;
    gramophone.position.set(clamp(x - offset.x, -11, 11), 0, clamp(z - offset.z, -8, 6.5));
  }

  const uniforms = film.uniforms;
  const snareList = song.pickHits(song.snares, 0.5, 0.45);
  let info = {white: 0, t: 0};
  function arrange(t) {
    const event = eventAt(t);
    const age = event ? t - event.from : 0;
    const long = event ? event.to - event.from : 1;
    const isStill = t >= still[0] && t < still[1];
    // the frame that burns, and the one that trembles, stand still
    const frozen = event?.name === "burn" ? event.from : isStill ? still[0] + 0.3 : t;
    const beat = beatAt(frozen);
    const pulse = frozen === t ? (0.35 + beat.power * 0.65) * Math.exp(-beat.age * 7) : 0;
    const segment = segmentAt(frozen);
    const set = setAt(t);
    colourAt(frozen);

    // the sets: the one before is pulled up, the next is pushed in from the side on its rails
    const next = setList[setList.indexOf(set) + 1];
    const isCollapsed = event?.name === "collapse" && age > 0;
    const shownName = set.name === "open" ? "sea" : set.name;
    const enter = set.t ? 1 - smooth(set.t, set.t + 1.1, t) : 0;
    const leave = next ? smooth(next.t - 0.7, next.t, t) : 0;
    const gone = event?.name === "horns" ? age - 3 : -1;
    for (const [name, own] of Object.entries(sets)) {
      own.visible = name === shownName && !isCollapsed && !(gone > 0.15 && age < long - 0.8);
      if (!own.visible) continue;
      own.position.set(enter * enter * 34 * (setList.indexOf(set) % 2 ? 1 : -1), leave * leave * 24, 0);
      own.show(frozen, song, pulse);
    }
    house.show(frozen, song, pulse);
    house.visible = true;

    // the horn: stuffed until the first shout, then it grows with the song
    const grow = t < first ? 0 : t >= quiet && t < last ? 0 : clamp((t - first) / (loud - first) * 0.85 + (t > last ? 0.3 : 0));
    const voice = song.read(song.loudness, frozen) * 0.6 + pulse * 0.5;
    // while the tower horns stand, the tree on the little stage is drawn in, or nothing would be seen between them
    gramophone.show(frozen, {grow: event?.name === "horns" ? 0 : grow, voice, out: t - first});
    gramophone.rotation.y = 0.72;
    const ask = asks.find(([a, b]) => t >= a && t < b);
    if (ask) gramophone.rotation.y = mix(1.9, 0.3, smooth(ask[0], ask[0] + 1.2, t));
    gramophone.visible = !isCollapsed || age < 1.5;

    collapse.visible = isCollapsed;
    if (isCollapsed) {
      const front = collapse.show(age, long, pulse);
      alive.uStay.value = 0.12;
      alive.uWave.value[0].set(front, 200, 1, 0);
      for (let number = 1; number < WAVES; number += 1) alive.uWave.value[number].set(0, 0, 0, 0);
    }
    // in the two stage events the hung sky is taken away, once the fall is under way, and the painted night stands all round
    for (const part of house.children) part.visible = !(isCollapsed && age > 1.4 && (part.position.y > 3 || part === house.sky));
    // the tower horns rise past the front curtain, so that is drawn up too
    if (event?.name === "horns") for (const part of [...house.front, house.sky]) part.visible = false;
    gramophone.position.set(-9.4, 0, 3.4);

    horns.visible = event?.name === "horns";
    if (horns.visible && horns.show(age, long, t, pulse)) alive.uStay.value = Math.max(alive.uStay.value, smooth(3, 3.6, age));

    const open = smooth(song.seconds - 13, song.seconds - 7, t);
    blossom.show(t > song.seconds - 13 ? open : 0, t, pulse);
    guests.show(segment.guest, (frozen - segment.from) / (segment.to - segment.from), frozen, pulse);
    guests.visible = !event && !isStill;

    // the camera
    placeCamera(frozen, segment, pulse);
    if (isTall && !event && !VIEWS[segment.view].horn) standInPicture(grow);
    if (isCollapsed) collapse.place(age, long, camera, isTall);
    if (horns.visible) {
      horns.place(age, long, camera, isTall);
      camera.fov *= 1 - 0.05 * pulse;
      horns.fly(age, long, t, pulse, camera);
    }
    const shake = event && event.name !== "burn" ? pulse * 0.18 + (event.name === "horns" && age > 3 ? 0.06 : 0) : pulse * 0.03;
    camera.position.x += Math.sin(t * 57) * shake;
    camera.position.y += Math.sin(t * 71) * shake;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // the light and the film
    const colour = alive.uStay.value;
    const sun = smooth(song.seconds - 14, song.seconds - 8, t);
    lights.show({colour, sun, burst: Math.max(0, 1 - Math.abs(t - first) * 3) + Math.max(0, 1 - Math.abs(t - last) * 2)});
    uniforms.time.value = t;
    uniforms.grain.value = t > last ? mix(0.8, 0.3, smooth(last, last + 6, t)) : 1;
    uniforms.flicker.value = 1;
    const snare = snareList.findLastIndex((hit) => hit.t <= t);
    const since = snare < 0 ? 9 : t - snareList[snare].t;
    uniforms.jump.value = snare % 7 === 3 && since < 0.13 && colour < 0.6 ? (snare % 2 ? 0.035 : -0.035) * (1 - since / 0.13) : 0;
    uniforms.holes.value = beat.number % 32 === 17 && colour < 0.6 ? 1 - smooth(0.2, 0.42, beat.age) : 0;
    uniforms.hair.value = Math.floor(t / 3.7) % 5 === 2 && colour < 0.5 ? 1 : 0;
    uniforms.flare.value = beat.number % 48 === 30 && beat.age < 0.3 && t < quiet ? (1 - beat.age / 0.3) * 0.8 : 0;
    const white = whites.find(([a, b]) => t >= a && t < b);
    uniforms.white.value = white ? smooth(white[0], white[0] + 0.25, t) * smooth(white[1], white[1] - 0.25, t) : 0;
    if (white) {
      const u = (t - whites[0][0]) / (whites.at(-1)[1] - whites[0][0]);
      uniforms.drop.value.set(0.36 + u * 0.28 + Math.sin(u * 9) * 0.04, 0.74 - u * 0.44, 0.11 + u * 0.17 + beat.power * Math.exp(-beat.age * 6) * 0.03);
    }
    if (isStill) {
      uniforms.jump.value = Math.sin(t * 47) * 0.008;
      uniforms.holes.value = 1;
    }
    // the burning: a brown spot, the hole that eats the frame, and at the end the whole frame is gone
    uniforms.hole.value = 0;
    let through = null;
    if (event?.name === "burn") {
      // open early, so the storm fills the frame for most of the event
      const eaten = age < 1 ? 0.02 + smooth(0, 1, age) * 0.06 : 0.08 + smooth(1, 2.8, age) * 0.55 + smooth(2.8, 4, age) * 1.75;
      uniforms.hole.value = Math.max(0.001, eaten * (1 - smooth(long - 0.7, long, age)));
      uniforms.holeAt.value.set(0.56, 0.52);
      uniforms.jump.value = 0;
      burn.show(age, long, t, song, (0.35 + beatAt(t).power * 0.65) * Math.exp(-beatAt(t).age * 7));
      through = burn;
    }
    uniforms.frame.value = smooth(song.seconds - 1.4, song.seconds - 0.5, t);
    info = {white: uniforms.white.value + uniforms.frame.value, t, event: event?.name, view: segment.view};
    film.render(scene, camera, through);
  }

  const covered = events.reduce((sum, event) => sum + event.to - event.from, 0);
  console.log(`silentfilm: extreme events ${events.map((event) => `${event.name} ${event.from.toFixed(1)}-${event.to.toFixed(1)}`).join(", ")}; ${covered.toFixed(1)} s covered`);
  const gl = renderer.getContext();
  const pixels = new Uint8Array(size.x * size.y * 4);
  return {
    plan: {events, covered, spans: spanList, sets: setList.map(({t, name}) => [+t.toFixed(2), name]), first, quiet, whites, segments: segments.map(({from, view, guest}) => [+from.toFixed(2), view, guest ?? ""])},
    draw(t) { arrange(t); },
    // of the picture just drawn: nearly black, or flat white where no white screen is meant
    check() {
      gl.readPixels(0, 0, size.x, size.y, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let [dark, white, count] = [0, 0, 0];
      for (let number = 0; number < pixels.length; number += 4 * 37) {
        const light = pixels[number] * 0.3 + pixels[number + 1] * 0.56 + pixels[number + 2] * 0.14;
        if (light < 28) dark += 1;
        if (light > 242) white += 1;
        count += 1;
      }
      const faults = [];
      if (dark / count > 0.55) faults.push(`dark ${(dark / count).toFixed(2)}`);
      if (white / count > 0.3 && info.white < 0.05) faults.push(`white ${(white / count).toFixed(2)}`);
      return {faults};
    },
  };
}
