// "Lauter": an old block of flats seen cut open, in which every thing has a part in the band. It starts in one room with
// one stack of loudspeakers; room after room joins until the house swings. Three times it does more: it jumps one house
// number further, its rooms come loose and build it anew, and the sound goes out as a wave that wakes the whole town.
// Every moment is drawn from its own time alone.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {buildDust, buildWave, jumpAt, mixAt} from "../kit/houseparty-events.js";
import {LOW, PITCH_Y, buildHouse, roomHome} from "../kit/houseparty-house.js";
import {buildLamps, buildMaterials} from "../kit/houseparty-materials.js";
import {PLOT, buildFronts, buildRoof, buildRoots, buildSky, buildStreet, buildTown} from "../kit/houseparty-outside.js";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CUT_BEATS = 6;
// the calm views, in this order: [kind, which room or side, the guest that is there]
const CALM = [
  ["room", 12], ["broom", 8], ["cups", 8], ["floor", 8], ["front"], ["room", 14], ["dog", 15], ["lift", 0], ["room", 11], ["corner", 1],
  ["room", 10, "cat"], ["room", 2], ["moon"], ["plate", 5],["room", 15], ["jars", 1], ["front"], ["room", 19, "pigeons"], ["floor", 2], ["room", 4],
  ["eq", -1], ["room", 17], ["lift", 2], ["room", 9], ["room", 18], ["cups", 8], ["room", 6, "fish"], ["lift", 1], ["room", 16], ["corner", -1],
  ["room", 0], ["floor", 10], ["room", 3], ["broom", 8], ["eq", 1], ["room", 12],
];
// when each room joins the party, in seconds
const JOIN = {12: 0, 8: 3.5, 14: 14, 15: 19, 11: 22, 10: 25, 2: 29, 4: 33.9, 17: 33.9, 18: 35, 16: 36, 19: 37, 6: 38, 7: 39, 1: 40, 0: 41, 3: 42, 9: 34.6, 13: 34.6, 5: 43};

export function buildHouseparty({renderer, song, random, study = ""}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 40, glow: 0.28, glowRadius: 0.45, glowFrom: 1.0, contrast: 0.12, tallWider: 1.3, contactShade: 0.22});
  const {scene, camera, isTall} = stage;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const seed = Math.floor(random() * 1e6);
  const lamps = buildLamps();
  const materials = buildMaterials(lamps);
  const house = buildHouse(materials, lamps, seed);
  const roof = buildRoof(materials, seed), fronts = buildFronts(materials), roots = buildRoots(materials, seed);
  const street = buildStreet(materials, seed), town = buildTown(seed), sky = buildSky();
  const speakerAt = roomHome(0, 3).add(V(0, 1.5, 0.2));
  const wave = buildWave(materials, seed, speakerAt);
  // the house with all that belongs to it moves as one
  const whole = new THREE.Group();
  whole.add(house.group, roof.group, fronts.group, roots);
  const dust = buildDust(seed);
  scene.add(whole, street.group, town.group, sky.dome, sky.moon, wave.group, dust);
  const pulse = song.buildPulse();

  const hemisphere = new THREE.HemisphereLight(0x8fa4e0, 0x5a3a2a, 0.6);
  const key = new THREE.DirectionalLight(0xbcccff, 0.85);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, {left: -19, right: 19, top: 19, bottom: -19, near: 5, far: 90});
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  // the lamp of the room the eye is in, with its true shadow
  const spot = new THREE.SpotLight(0xffb870, 0, 9, 1.25, 0.7, 1.6);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0006;
  spot.shadow.normalBias = 0.015;
  spot.shadow.radius = 4;
  scene.add(hemisphere, key, key.target, spot, spot.target);

  // ---------- when things happen ----------
  const beatAt = (t) => Math.max(0, pulse.findLastIndex((beat) => beat.t <= t));
  const onBeat = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const names = ["jump", "mix", "wave"].map((name) => [random(), name]).sort((one, two) => one[0] - two[0]).map(([, name]) => name);
  const eventList = [[48, 59], [85.5, 97.5], [144, 156]].map(([from, to], n) => ({name: names[n], from: onBeat(from), to: onBeat(to)}));
  const WHISPERS = [{from: onBeat(119.3), to: onBeat(124.3)}, {from: onBeat(133.4), to: onBeat(141.2)}];
  const DUSK = onBeat(167.3), MORNING = onBeat(170.8);
  const jumpEvent = eventList.find((event) => event.name === "jump");

  // ---------- the views ----------
  const cuts = [];
  {
    let at = 0, turn = 0;
    const marks = [...eventList.flatMap((event) => [event.from, event.to]), ...WHISPERS.flatMap((one) => [one.from, one.to]), DUSK, song.seconds].sort((one, two) => one - two);
    const fixed = [
      [WHISPERS[0].from, [["slippers", 7, 2.6, "tortoise"], ["drop", 8, 9]]],
      // the last of it: the whole house holds its breath
      [WHISPERS[1].from, [["saucer", 8, 2.4], ["peek", 8, 3.3], ["corner", 1, 9]]],
    ];
    while (at < DUSK - 0.05) {
      const event = eventList.find((one) => at >= one.from - 0.05 && at < one.to - 0.05);
      if (event) { cuts.push({from: at, to: event.to, kind: "event", event}); at = event.to; continue; }
      const whisper = WHISPERS.findIndex((one) => at >= one.from - 0.05 && at < one.to - 0.05);
      if (whisper >= 0) {
        let from = at;
        for (const [kind, room, long, guest] of fixed[whisper][1]) {
          const to = Math.min(from + long, WHISPERS[whisper].to);
          if (to - from > 0.4) cuts.push({from, to, kind, room, guest});
          from = to;
        }
        at = WHISPERS[whisper].to;
        continue;
      }
      let to = pulse[beatAt(at + 0.05) + CUT_BEATS]?.t ?? song.seconds;
      const mark = marks.find((one) => one > at + 0.2);
      if (to > mark - 1.8) to = mark;
      // out of the second whisper all of it at once: the whole front
      const burst = Math.abs(at - WHISPERS[1].to) < 0.1;
      const [kind, room, guest] = burst ? ["front"] : CALM[turn++ % CALM.length];
      cuts.push({from: at, to, kind, room, guest, burst, hand: turn % 2 ? 1 : -1});
      at = to;
    }
    cuts.push({from: DUSK, to: MORNING, kind: "corner", room: 1, hand: 1}, {from: MORNING, to: MORNING + 3.6, kind: "dawn"},
      {from: MORNING + 3.6, to: song.seconds + 1, kind: "last", room: 8, guest: null});
  }
  const cutAt = (t) => cuts.findLast((cut) => cut.from <= t + 1e-4) ?? cuts[0];

  // ---------- the moment as the things hear it ----------
  const momentAt = (t) => {
    const n = beatAt(t), next = pulse[n + 1]?.t ?? pulse[n].t + 0.71;
    const phase = clamp((t - pulse[n].t) / (next - pulse[n].t));
    const now = song.at(t);
    return {t, clock: t, beatIndex: n, phase, beats: n + phase, beat: pulse[n].s * Math.exp(-(t - pulse[n].t) * 8),
      kick: Math.max(now.kick, pulse[n].s * Math.exp(-(t - pulse[n].t) * 9)), snare: now.snare, hat: now.hat, bass: now.bass, loud: now.loud, way: now.way,
      intensity: now.intensity, band: (share) => song.bandAt(t, share), whisper: null, tap: 0, float: 0, frozen: false};
  };
  // in a whisper all of it stands still where it was
  const heard = (t) => {
    const whisper = WHISPERS.find((one) => t >= one.from && t < one.to);
    if (!whisper) return momentAt(t);
    const still = momentAt(whisper.from - 0.02);
    return {...still, clock: t, whisper: t - whisper.from, frozen: true, kick: 0, snare: 0, hat: 0, beat: 0, bass: 0, band: () => 0.03};
  };

  const eye = V(), aim = V(), subject = V();
  let fov = 40, focus = null;
  const tallFov = (own) => (isTall ? Math.min(95, own * 1.3) : own);
  // looks at (x, y, z) from the front so that `wide` by `high` metres there are seen; `yaw` and `pitch` go round it
  const fit = (x, y, z, wide, high, {yaw = 0, pitch = 0, view = 40} = {}) => {
    const half = Math.tan(tallFov(view) * Math.PI / 360);
    const far = Math.max(high / 2 / half, wide / 2 / (half * camera.aspect));
    aim.set(x, y, z);
    eye.set(x + Math.sin(yaw) * Math.cos(pitch) * far, y + Math.sin(pitch) * far, z + Math.cos(yaw) * Math.cos(pitch) * far);
    fov = view;
  };
  const roomSpot = (index) => roomHome(index % 4, Math.floor(index / 4));

  // ---------- the camera of each calm view; returns what must be seen ----------
  const calm = (cut, t, m) => {
    const u = t - cut.from, share = clamp(u / Math.max(1, cut.to - cut.from)), hand = cut.hand ?? 1;
    const home = cut.room === undefined || ["lift", "corner", "eq"].includes(cut.kind) ? null : roomSpot(cut.room);
    const inRoom = (x, y, z) => V(x, y, z).add(home);
    const within = (from, to, view) => { eye.copy(inRoom(...from)); aim.copy(inRoom(...to)); fov = view; };
    if (cut.kind === "front" || cut.kind === "dawn") {
      const near = cut.kind === "dawn" ? 1.12 - share * 0.1 : 1.05 - share * 0.09 - (cut.burst ? Math.exp(-u * 2) * 0.2 : 0);
      fit(0, isTall ? 6.8 : 6.3, 0, (isTall ? 17.6 : 22) * near, (isTall ? 20 : 19.6) * near, {yaw: hand * (0.1 - share * 0.16), pitch: isTall ? 0.02 : -0.03, view: 38});
      subject.set(0, 6, 0);
    } else if (cut.kind === "room") {
      focus = cut.room;
      // a room with a guest is seen nearer
      const near = (1.02 - share * 0.14 - m.beat * 0.012) * (cut.guest ? 0.86 : 1);
      // the dog's room takes its balcony along
      const dog = cut.room === 15;
      fit(home.x + hand * (share - 0.5) * 0.3, home.y + (dog ? 1.25 : 1.5), dog ? -0.5 : -1.3, (isTall ? 3.75 : 5.6) * near, (dog ? 4.2 : 3.45) * near,
        {yaw: hand * (0.2 - share * 0.22), pitch: dog ? 0.1 : 0.07, view: 36});
      subject.copy(inRoom(0, 1.1, -1.6));
    } else if (cut.kind === "cups") {
      focus = 8;
      if (isTall) within([-0.55 + share * 0.3, 1.95, 0.5 - share * 0.3], [-0.9, 1.72, -2.8], 44);
      else within([-0.35 + share * 0.25, 1.95, -0.6 - share * 0.35], [-0.92, 1.7, -2.8], 42);
      subject.copy(inRoom(-0.92, 1.72, -2.79));
    } else if (cut.kind === "broom") {
      focus = 8;
      // in a tall picture the eye stands higher, so the chair does not cover the broom
      if (isTall) within([-1.5 + share * 0.3, 1.25 + share * 0.25, 1.0], [-0.1, 1.8, -1.55], 52);
      else within([-1.25 + share * 0.35, 0.55 + share * 0.3, 0.15], [-0.05, 1.9, -1.55], 52);
      subject.copy(inRoom(-0.05, 1.7, -1.55));
    } else if (cut.kind === "floor") {
      // from one room through the floor into the one above
      const rise = smooth(0.12, 0.88, share);
      focus = rise < 0.5 ? cut.room : cut.room + 4 < 20 ? cut.room + 4 : cut.room;
      const y = home.y + 1.45 + rise * PITCH_Y;
      fit(home.x, y, -0.9, isTall ? 3.6 : 5.2, 3.2, {yaw: hand * 0.34, pitch: 0.05 - rise * 0.1, view: 42});
      subject.set(home.x, y, -1.5);
    } else if (cut.kind === "lift") {
      // a ride past the rooms like a lift, a floor every second beat
      const x = roomHome(cut.room, 0).x, steps = m.beats - (beatAt(cut.from + 0.05));
      const floor = clamp(steps / 1.45 + smooth(0, 1, share) * 0.3, 0, 4);
      const y = LOW + 0.125 + floor * PITCH_Y + 1.5;
      focus = Math.round(floor) * 4 + cut.room;
      fit(x, y, -0.8, isTall ? 4.0 : 6.4, isTall ? 5.2 : 4.0, {yaw: hand * 0.22, pitch: -0.04, view: 44});
      subject.set(x, y, -1.3);
    } else if (cut.kind === "corner") {
      fit(cut.room * -1.0, isTall ? 6.5 : 6, -1, isTall ? 16 : 19, isTall ? 19 : 16.5, {yaw: cut.room * (0.62 - share * 0.2), pitch: -0.13 + share * 0.05, view: 42});
      subject.set(0, 6, -1);
    } else if (cut.kind === "moon") {
      // from beside the moon: the roof with its chimneys, the front below, the town behind
      eye.set(17 - share * 4, 29 - share * 2, isTall ? 36 : 28);
      aim.set(0, 7.5, -3);
      fov = isTall ? 36 : 38;
      subject.set(0, 9, 0);
    } else if (cut.kind === "plate") {
      // the bell plate by the way in, with the one name among the empty ones
      focus = 5;
      within([0.75 + share * 0.35, 1.5, (isTall ? 1.9 : 1.25) - share * 0.25], [1.33, 1.17, -0.4], 34);
      subject.copy(inRoom(1.33, 1.2, -0.37));
    } else if (cut.kind === "dog") {
      focus = 15;
      within([1.5 - share * 0.5, 0.85 + share * 0.25, isTall ? 3.9 : 2.9], [0.3, 1.0, 0.2], 36);
      subject.copy(inRoom(0.35, 0.8, 0.45));
    } else if (cut.kind === "jars") {
      focus = 1;
      within([-0.9 + share * 1.8, 1.45 + share * 0.2, isTall ? 2.6 : 0.6], [-0.3 + share * 0.6, 1.4, -2.7], isTall ? 46 : 50);
      subject.copy(inRoom(0, 1.4, -2.7));
    } else if (cut.kind === "eq") {
      const side = cut.room;
      fit(side * (isTall ? 8 : 6.6), 3 + share * 6, 0, isTall ? 8.6 : 12, isTall ? 13 : 9.5, {yaw: -side * 0.3, pitch: -0.05, view: 42});
      subject.set(side * 9.7, 3 + share * 6, 0);
    } else if (cut.kind === "slippers") {
      focus = 7;
      within([-0.9 + share * 0.5, isTall ? 1.0 : 0.7, isTall ? 0.9 : 0.35], [-0.15, 0.15, -1.2], 38);
      subject.copy(inRoom(-0.15, 0.1, -1.4));
    } else if (cut.kind === "drop") {
      focus = 8;
      within([0.95 - share * 0.25, 1.35, isTall ? -0.9 : -1.55], [0.45, 1.05, -2.75], 34);
      subject.copy(inRoom(0.45, 0.98, -2.75));
    } else if (cut.kind === "saucer") {
      focus = 8;
      within([0.05 - share * 0.12, 1.25, isTall ? 0.55 : 0.1], [0.53, 0.87, -0.95], 30);
      subject.copy(inRoom(0.53, 0.88, -0.95));
    } else if (cut.kind === "peek") {
      focus = 8;
      within([0.35, 1.3, isTall ? 3.4 : 1.7], [-0.45, 1.2, -1.6], 44);
      subject.copy(inRoom(-0.3, 1.5, -1.55));
    } else if (cut.kind === "last") {
      focus = 8;
      within([-0.15 + share * 0.2, 1.55, (isTall ? 1.7 : 0.8) + share * 0.5], [0.3, 1.25, -1.8], 40);
      subject.copy(inRoom(0.53, 0.88, -0.95));
    }
  };

  // ---------- the camera of an event ----------
  const eventShot = (name, u, long, place) => {
    if (name === "jump") {
      const land = long - 4;
      // on the ground close and low as it bends; then from the gutter of the street, the whole house high over our heads
      if (u < 1.9) fit(0, 2.5, 0, isTall ? 14 : 20, isTall ? 11 : 11.5, {yaw: -0.34 + u * 0.07, pitch: -0.04, view: 52});
      else if (u < 4.4) {
        eye.set(10 + place.x * 0.5, -2.9, isTall ? 30 : 21);
        aim.set(place.x, place.y * 0.85 + 3.5, -1);
        fov = isTall ? 58 : 62;
      } else if (u < land - 0.5) {
        eye.set(place.x - 15 + (u - 4.4) * 2.4, -3.0, isTall ? 24 : 16);
        aim.set(place.x, place.y + 3.2, -1);
        fov = isTall ? 66 : 70;
      } else if (u < land + 0.8) fit(PLOT, 5.5, 0, isTall ? 19 : 27, isTall ? 21 : 18, {yaw: 0.2, pitch: -0.12, view: 46});
      // along the street from beyond the nearest neighbour: one house behind the other goes up and down like keys
      // a tall picture stands in the empty lot and looks up the old street, house behind house
      else if (isTall) fit(-24, 10, 0, 28, 37, {yaw: 0.72 - (u - land) * 0.04, pitch: -0.26, view: 46});
      else fit(4, 10.5, 0, 76, 30, {yaw: -0.24 + (u - land) * 0.06, pitch: -0.18, view: 42});
      // once it has landed, a tall picture follows the old street, whose houses are what moves
      if (isTall && u >= land + 0.8) subject.set(-20.65, 9, 0);
      else subject.set(place.x, place.y + 5, 0);
    } else if (name === "mix") {
      const share = u / long;
      // [share of the event, height looked at, width, height seen, yaw]
      const way = [[0, 6, 22, 20, 0], [0.14, 6, 29, 24, 0.3], [0.3, 10.5, 29, 30, 0.05], [0.44, 10.5, 29, 30, -0.4], [0.55, 12.5, 14, 36, 0.05], [0.63, 13.5, 15, 36, 0.38],
        [0.74, 5.5, 28, 21, 0], [0.84, 5.5, 28, 21, -0.34], [1, 6, 22, 20, 0]];
      let n = 0;
      while (n < way.length - 2 && share > way[n + 1][0]) n += 1;
      const k = smooth(way[n][0], way[n + 1][0], share);
      const value = (i) => mix(way[n][i], way[n + 1][i], k);
      fit(0, value(1), 0, value(2) * (isTall ? 0.86 : 1), value(3), {yaw: value(4), pitch: -0.05, view: 46});
      subject.set(0, value(1), 0);
    } else {
      if (u < 2.4) {
        focus = 12;
        const home = roomSpot(12);
        fit(home.x + 0.2, home.y + 1.5, -1, isTall ? 3.8 : 5.4, 3.4, {yaw: 0.35 - u * 0.1, pitch: 0.04, view: 40});
        subject.copy(home).add(V(0, 1.3, -1.3));
      } else if (u < 4.6) {
        fit(-1.5, 8, 0, isTall ? 19 : 26, isTall ? 24 : 21, {yaw: -0.45, pitch: -0.08, view: 46});
        subject.copy(speakerAt);
      } else {
        // high over our side of the street: the roof in front, the town up the hill behind, lighting up as the sound arrives
        const k = smooth(4.6, long, u);
        eye.set(-13 + k * 24, 27 + k * 9, (isTall ? 44 : 33) + k * 6);
        aim.set(k * 3, 9.5 + k * 2, -22 - k * 8);
        fov = isTall ? 40 : 44;
        subject.set(0, 9, 0);
      }
    }
  };

  // ---------- one moment ----------
  let state = null;
  const draw = (t) => {
    const cut = study ? {from: 0, to: 10, kind: "study"} : cutAt(t);
    const event = cut.event ?? eventList.find((one) => t >= one.from && t < one.to);
    const u = event ? t - event.from : 0, long = event ? event.to - event.from : 1;
    const m = heard(t);
    const morning = smooth(DUSK + 1.5, MORNING + 1.5, t);
    const asleep = smooth(DUSK, MORNING, t);
    const quiet = m.whisper === null ? 0 : 1;

    // ----- the house in its place -----
    let place = {x: 0, y: 0, squash: 0, tilt: 0, float: 0, air: false};
    if (event?.name === "jump") place = jumpAt(u, long);
    else if (jumpEvent && t >= jumpEvent.to) place.x = PLOT;
    whole.position.set(place.x, place.y, 0);
    whole.rotation.z = place.tilt;
    // all the house dips on the beat when the party is on
    const stamp = smooth(34, 40, t) * (1 - asleep) * (quiet ? 0 : 1) * m.beat;
    whole.scale.set(1 + place.squash * 0.35 + stamp * 0.006, 1 - place.squash - stamp * 0.012, 1);
    whole.position.y += -3.3 * place.squash * -1;
    roots.visible = place.y > 0.3;

    // ----- the things -----
    // in the air time runs slowly
    let things = m;
    if (place.air) {
      const slow = momentAt(event.from + 1.9 + (u - 1.9) * 0.3);
      things = {...slow, t, clock: t};
    }
    if (t >= DUSK) {
      const tap = t >= MORNING + 4.6 ? Math.max(0, Math.sin(clamp((t - MORNING - 4.6) / 0.3) * Math.PI), Math.sin(clamp((t - MORNING - 5.3) / 0.3) * Math.PI)) : 0;
      things = {...momentAt(DUSK), clock: t, kick: 0, snare: 0, hat: 0, beat: 0, bass: 0, band: () => 0.02, tap};
    }
    const wild = event?.name === "wave" ? smooth(0, 1, u) * (1 - smooth(long - 1, long, u)) : 0;
    house.move((room) => {
      const on = study || room.index === 12 ? 1 : smooth(JOIN[room.index], JOIN[room.index] + 0.8, t);
      return {...things, on: on * (t >= DUSK ? 0 : 1), float: place.float, kick: things.kick * (1 + wild * 1.2)};
    });
    for (const room of house.rooms) {
      if (event?.name === "mix") {
        const at = mixAt(u / long, room.col, room.row, m.beats);
        room.group.position.set(at.x, at.y, at.z);
        room.group.rotation.set(0, 0, at.turn);
        const pop = 1 + m.beat * 0.03 * smooth(0.1, 0.2, u / long) * (1 - smooth(0.85, 0.95, u / long));
        room.group.scale.set(pop, pop, 1);
      } else {
        // the floors give like a trampoline, each a little after the one below
        const bend = smooth(40, 46, t) * (quiet ? 0 : 1) * (1 - asleep) * Math.sin(Math.PI * Math.min(1, m.phase * 1.7)) * (m.beatIndex % 2 === room.row % 2 ? 1 : 0.25) * (0.4 + m.intensity * 0.6);
        room.group.position.copy(room.home);
        room.group.position.y += bend * 0.07 * (room.col % 3 === 0 ? 0.6 : 1);
        // at the end the house sleeps crooked
        room.group.rotation.set(0, 0, asleep * Math.sin(room.index * 7.3) * 0.022);
        room.group.scale.set(1, 1, 1);
      }
    }
    const loose = event?.name === "mix" ? smooth(0.03, 0.14, u / long) * (1 - smooth(0.88, 0.97, u / long)) : 0;
    fronts.move({...m, on: smooth(1, 3, t) * (1 - asleep)}, loose * 30);
    roof.group.position.set(0, loose * 42, -loose * 12);
    roof.move({...things, on: smooth(34, 36, t) * (quiet || t >= DUSK ? 0 : 1)});

    // ----- the camera -----
    focus = null;
    if (study === "rooms") {
      focus = clamp(Math.floor(t) - 100, 0, 19);
      const home = roomSpot(focus);
      fit(home.x, home.y + 1.55, -1.5, isTall ? 3.9 : 5, 3.3, {pitch: 0.08});
      subject.copy(home).add(V(0, 1, -1.5));
    } else if (cut.kind === "event") eventShot(event.name, u, long, place);
    else {
      calm(cut, t, things);
      // a view goes with the house to its new number
      if (place.x) { eye.x += place.x; aim.x += place.x; subject.x += place.x; }
    }
    house.guest(study === "rooms" ? ["", "", "", "", "", "", "fish", "tortoise", "", "", "cat", "", "", "", "", "", "", "", "", "pigeons"][focus] : cut.guest ?? "");

    // ----- the light -----
    // the lamps move with the house
    whole.updateMatrixWorld(true);
    // seen from across the street the rooms need more of their lamps
    const across = 1 + smooth(14, 30, eye.distanceTo(aim)) * 0.45;
    const party = smooth(12, 40, t) * (1 - quiet) * (1 - asleep);
    house.light((room) => {
      const on = study || room.index === 12 ? 1 : smooth(JOIN[room.index], JOIN[room.index] + 0.8, t);
      const awake = mix(2.0, 3.1 + m.beat * 1.0, on);
      const much = quiet ? 1.25 : mix(awake, 0.3, asleep);
      const swing = on * party * (0.22 + 0.22 * Math.sin((m.beatIndex * Math.PI) / 2 + room.index * 2.1));
      return [(room.index === focus ? much * 0.72 : much) * across, swing];
    });
    if (focus !== null) {
      const room = house.rooms[focus];
      spot.position.copy(room.lamp).add(V(0, -0.14, 0.25)).applyMatrix4(room.group.matrixWorld);
      spot.target.position.set(-0.2, 0, -1.9).applyMatrix4(room.group.matrixWorld);
      spot.color.copy(room.light);
      spot.intensity = (quiet ? 5 : mix(10 + m.beat * 4, 3, asleep));
    } else {
      spot.intensity = 0;
      spot.position.set(0, -20, 0);
      spot.target.position.set(0, -30, 0);
    }
    hemisphere.color.setHex(quiet ? 0x6a80d0 : 0x8fa4e0).lerp(new THREE.Color(0xffd8c0), morning);
    hemisphere.intensity = mix(quiet ? 0.45 : 0.6, 1.0, morning);
    key.color.setHex(0xbcccff).lerp(new THREE.Color(0xffc890), morning);
    key.intensity = mix(quiet ? 0.6 : 0.85, 1.7, morning);
    const centre = event?.name === "mix" ? 0 : place.x;
    key.position.set(centre + mix(-11, 30, morning), mix(26, 12, morning), 28);
    key.target.position.set(centre, 5, -1);

    // ----- sky, town, street, wave -----
    const reach = event?.name === "wave" ? Math.max(0, u - 3.4) * 24 * (1 - smooth(long - 0.6, long, u)) : 0;
    town.move(t, t > 60 && event?.name !== "wave" ? 0 : reach, m.beat * (reach > 0 ? 1 : 0), morning);
    // the moon holds the note: every other eight beats it pulls long
    const held = (quiet || t >= DUSK) ? 0 : smooth(20, 24, t) * Math.max(0, Math.sin(((m.beats % 16) / 16) * Math.PI * 2)) ** 2;
    const moonAt = isTall ? V(place.x + 4.2, 19.6, -7) : V(place.x + 13.2, 16.2, -8);
    sky.move(t, {morning, party, quiet, at: moonAt, stretch: held, swing: (quiet ? 0.015 : 0.03 + wild * 0.16) * Math.sin(m.beats * Math.PI / 2)});
    sky.moon.visible = morning < 0.98;
    const landed = jumpEvent && t >= jumpEvent.from && t < jumpEvent.to ? t - jumpEvent.from - (jumpEvent.to - jumpEvent.from - 4) : null;
    street.move(landed !== null && landed > 0.7 ? landed - 0.7 : null, t);
    street.glow(m, 0.35 + party * 0.65 - asleep * 0.35, landed !== null && landed > 0.7 ? -PLOT * 0.5 : place.x);
    dust.visible = event?.name === "jump";
    if (dust.visible) dust.draw(u, long);
    wave.group.visible = event?.name === "wave";
    if (wave.group.visible) {
      wave.group.position.x = place.x;
      wave.move(u, long, m.beats, m.kick);
    }

    // ----- the lens -----
    camera.fov = fov - m.beat * 1.3 * (quiet ? 0 : 1);
    camera.near = 0.08;
    camera.far = 900;
    camera.position.copy(eye);
    camera.lookAt(aim);
    const reachOf = eye.distanceTo(aim);
    camera.translateY(-m.beat * reachOf * 0.007);
    camera.translateX(Math.sin(m.beatIndex * 2.4) * m.beat * reachOf * 0.003);
    camera.rotateZ(Math.sin(m.beatIndex * Math.PI) * m.beat * 0.006 * smooth(34, 40, t));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // the eye never goes under the street
    if (camera.position.y < -3.25) { camera.position.y = -3.25; camera.lookAt(aim); camera.updateMatrixWorld(); }
    state = {cut, event};
    stage.render(t, m.beat * 0.12 * (quiet ? 0 : 1));
  };

  const facts = () => ({
    events: eventList.map((event) => `${event.name} ${event.from.toFixed(2)}-${event.to.toFixed(2)}`),
    whispers: WHISPERS.map((one) => `${one.from.toFixed(2)}-${one.to.toFixed(2)}`),
    cuts: cuts.map((cut) => `${cut.from.toFixed(1)} ${cut.event ? cut.event.name : cut.kind}${cut.room ?? ""}${cut.guest ? `+${cut.guest}` : ""}`),
  });

  // what a moment does wrong: `near`, how far the first solid thing stands before the lens, along five rays of the picture;
  // `seen`, 1 when what plays is inside the picture
  const ray = new THREE.Raycaster();
  const solid = () => {
    const list = [];
    scene.traverseVisible((one) => {
      if (one.isMesh && !one.isInstancedMesh && one.material.transparent !== true && one !== sky.dome && one.parent !== sky.moon && !one.geometry.type.startsWith("Icosahedron")) list.push(one);
    });
    return list;
  };
  const check = (t) => {
    draw(t);
    scene.updateMatrixWorld(true);
    const list = solid();
    let near = 99, what = "";
    for (const [x, y] of [[0, 0], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      const hit = ray.intersectObjects(list, false)[0];
      if (hit && hit.distance < near) { near = hit.distance; what = `${x},${y}`; }
    }
    const at = subject.clone().project(camera);
    const seen = at.z < 1 && Math.abs(at.x) < 0.92 && Math.abs(at.y) < 0.92 ? 1 : 0;
    // inside the house's walls or floors
    const local = eye.clone().sub(whole.position);
    if (local.z < 0.05 && local.z > -3.2 && Math.abs(local.x) < 10.8 && local.y > LOW && local.y < 13) {
      const x = ((local.x + 8.5) % 4.25) - 2.125, y = (local.y - LOW) % PITCH_Y - 0.125;
      if (Math.abs(x) > 1.96 || y < 0.04 || y > 2.96 || local.z < -2.95 || Math.abs(local.x) > 8.5) near = 0;
    }
    return {t, near, seen, view: `${state.cut.kind === "event" ? state.event.name : state.cut.kind}${state.cut.room ?? ""} ${what}`};
  };

  return {draw, facts, check};
}
