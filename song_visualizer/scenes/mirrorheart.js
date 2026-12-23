// A great heart of mirrors, its cracks filled with gold, hangs on a chain, swings round and opens its seams on every kick. Its tiles throw
// beams that draw pictures where they land. At each new part its mirrors fly off in streams and lie down on a new shape before they come
// back; the place changes with the song, each seen in a way of its own; in three of the best parts, in an order picked by chance,
// something far greater happens.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {buildCarousel, buildShatter, buildStarfloor, MOMENTS} from "../kit/mirrorheart-events.js";
import {buildForms, FORM_NAMES} from "../kit/mirrorheart-forms.js";
import {buildGuests, GUEST_NAMES} from "../kit/mirrorheart-guests.js";
import {buildHeart} from "../kit/mirrorheart-heart.js";
import {buildBeadCurtain, buildBeams, buildTubes, LIGHT_COLOURS} from "../kit/mirrorheart-light.js";
import {buildChain, buildCurtain, buildPlaces, buildSky, FLOOR} from "../kit/mirrorheart-places.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const TURN = Math.PI * 2;
const EVENT_BEATS = 20;              // an event lasts so long: about 10 s
const BREAK_BEATS = 18;              // and a break of the heart so long
const VIEW_BEATS = 16;               // a calm view
const BREAKS = 6;
const SWING = 0.7;                   // how far the heart turns to each side of the eye: never so far that it stands edge on
const EVENT_NAMES = ["shatter", "carousel", "starfloor"];
const PLACE_SHARES = [["theatre", 0], ["hall", 0.285], ["globe", 0.5], ["greenhouse", 0.62], ["desert", 0.88]];    // of the time before the bridge
// The calm views of each place in turn; its own comes first, but the theatre opens on the whole heart
const VIEWS = {theatre: ["wide", "seats", "floor"], hall: ["mirror", "floor"], globe: ["chain", "wide"], greenhouse: ["seam", "floor"], desert: ["low", "wide"], pool: ["inside", "wide"]};
const MIRROR_AT = new THREE.Vector3(2, 0.5, -16);
const MIRROR_EYE = new THREE.Vector3(15, 1.2, 9);
const EVENT_LOOKS = {
  shatter: {sky: [0x4a1060, 0x8a2468, 0x101458], key: 0xffd0a0, keyPower: 2.4, rim: 0x50c8ff, rimPower: 2.6, hemiSky: 0x7a40b0, hemiGround: 0x501838, fog: 0x2a0c40, fogThick: 0.002, stars: 1},
  carousel: {sky: [0xff8a50, 0x9a2a78, 0x1a1058], key: 0xffc070, keyPower: 2.4, rim: 0x70a0ff, rimPower: 2.2, hemiSky: 0x8a50a0, hemiGround: 0x60281c, fog: 0x7a2a60, fogThick: 0.0034, stars: 1},
  starfloor: {sky: [0x081858, 0x3a0c68, 0x10083c], key: 0xffc890, keyPower: 2.2, rim: 0xff4a90, rimPower: 2.6, hemiSky: 0x4a40b0, hemiGround: 0x401840, fog: 0x10083c, fogThick: 0.0015, stars: 1},
  bridge: {sky: [0x101640, 0x1c2660, 0x0a0e30], key: 0x9ab4ff, keyPower: 1.6, rim: 0xff70a0, rimPower: 1.8, hemiSky: 0x34407a, hemiGround: 0x181430, fog: 0x141a48, fogThick: 0.004, stars: 0.6},
};

export function buildMirrorheart({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 48, glow: 0.36, glowRadius: 0.32, glowFrom: 0.93, tallWider: 1.45, contrast: 0.3});
  const {scene, camera, isTall} = stage;
  const seed = Math.floor(random() * 1e6);
  const shuffled = (list) => {
    const out = [...list];
    for (let place = out.length - 1; place > 0; place -= 1) {
      const other = Math.floor(random() * (place + 1));
      [out[place], out[other]] = [out[other], out[place]];
    }
    return out;
  };

  // 1. The beat, counted: `beatsAt` says how many beats have passed, `timeOf` when a beat falls
  const pulseList = song.buildPulse();
  const beatsAt = (t) => {
    const number = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const from = pulseList[number].t, to = pulseList[number + 1]?.t ?? from + 0.51;
    return number + clamp((t - from) / (to - from), -1, 1);
  };
  const timeOf = (beat) => pulseList[clamp(Math.round(beat), 0, pulseList.length - 1)].t;
  const barBeat = (t) => Math.round(beatsAt(t) / 4) * 4;
  const swingOf = (t) => SWING * Math.sin((beatsAt(t) / 16) * TURN);

  // 2. The song's own shape: the bridge is its quietest part late in the song, and the last cloth falls two thirds through what follows
  const inner = song.parts.slice(1, -1).map((part, place) => ({...part, to: song.parts[place + 2].t})).filter((part) => part.t > song.seconds * 0.5);
  const quiet = inner.reduce((best, part) => (part.level < best.level ? part : best), inner[0] ?? {t: song.seconds * 0.75, to: song.seconds * 0.8, level: 0});
  const bridge = {from: quiet.t, to: quiet.to};
  const curtainFrom = timeOf(barBeat(bridge.to + (song.seconds - bridge.to) * 0.66));
  const partNear = (t) => song.parts.reduce((best, part) => (Math.abs(part.t - t) < Math.abs(best - t) ? part.t : best), 0);
  const placeList = [...PLACE_SHARES.map(([name, share]) => ({name, from: partNear(share * bridge.from)})),
                     {name: "bridge", from: bridge.from}, {name: "pool", from: bridge.to}, {name: "curtain", from: curtainFrom}];

  // 3. Three events at the loudest parts that are free, each on the beat, their order by chance
  const loudOf = (from, to) => {
    let sum = 0, count = 0;
    for (let t = from; t < to; t += 0.25) { sum += song.read(song.loudness, t); count += 1; }
    return sum / count;
  };
  const windowList = [];
  for (let beat = 32; beat + EVENT_BEATS < pulseList.length; beat += 4) {
    const from = timeOf(beat), to = timeOf(beat + EVENT_BEATS);
    if ((to < bridge.from - 1) || (from > bridge.to + 1 && to < curtainFrom)) windowList.push({from, to, loud: loudOf(from, to)});
  }
  windowList.sort((one, two) => two.loud - one.loud);
  const eventList = [];
  const nameList = shuffled(EVENT_NAMES);
  for (const window of windowList) {
    if (eventList.length === nameList.length) break;
    if (eventList.every((other) => window.from > other.to + 8 || window.to < other.from - 8)) eventList.push({...window, name: nameList[eventList.length]});
  }

  // 4. The breaks: at each new part where there is room, else soon after
  const formNames = shuffled(FORM_NAMES);
  const breakList = [];
  const isFree = (from, to) => from > 6 && to < curtainFrom - 1 && (to < bridge.from - 0.5 || from > bridge.to + 0.5)
    && eventList.every((event) => to < event.from - 0.3 || from > event.to + 0.3) && breakList.every((other) => to < other.from - 3 || from > other.to + 3);
  const wishList = [...song.parts.map((part) => part.t), ...Array.from({length: 24}, (_, number) => (number * song.seconds) / 24)];
  for (const wish of wishList) {
    if (breakList.length === BREAKS) break;
    for (let later = 0; later <= 8; later += 4) {
      const beat = barBeat(wish) + later;
      const from = timeOf(beat), to = timeOf(beat + BREAK_BEATS);
      if (beat >= 0 && isFree(from, to)) { breakList.push({from, to, beat}); break; }
    }
  }
  breakList.sort((one, two) => one.from - two.from);
  breakList.forEach((item, number) => { item.name = formNames[number % formNames.length]; });

  // 5. The calm views: what is left between the events, the breaks, the bridge and the curtain, cut at each change of place
  const shotList = [];
  const busy = [...eventList, ...breakList, bridge, {from: curtainFrom, to: song.seconds}].sort((one, two) => one.from - two.from);
  const viewCount = {};
  let free = 0;
  for (const taken of busy) {
    const edges = [free, ...placeList.map((item) => item.from).filter((from) => from > free + 0.2 && from < taken.from - 0.2), taken.from];
    for (let part = 0; part + 1 < edges.length; part += 1) {
      const from = edges[part], to = edges[part + 1];
      if (to - from < 0.2) continue;
      const beats = beatsAt(to) - beatsAt(from);
      const count = Math.max(1, Math.round(beats / VIEW_BEATS));
      for (let number = 0; number < count; number += 1) {
        const shot = {from: number ? timeOf(beatsAt(from) + (beats * number) / count) : from, to: number + 1 < count ? timeOf(beatsAt(from) + (beats * (number + 1)) / count) : to};
        const place = placeList.findLast((item) => item.from <= shot.from + 0.01).name;
        // Too short a view to take in a new way of looking shows the whole heart
        const isShort = beatsAt(shot.to) - beatsAt(shot.from) < 4.5;
        shot.kind = isShort ? "wide" : VIEWS[place][(viewCount[place] ?? 0) % VIEWS[place].length];
        if (!isShort) viewCount[place] = (viewCount[place] ?? 0) + 1;
        shotList.push(shot);
      }
    }
    free = Math.max(free, taken.to);
  }

  // 6. The things
  const heart = buildHeart(buildRandom(seed + 1));
  const formDict = buildForms(heart.tileList, buildRandom(seed + 2), isTall);
  const cloudRandom = buildRandom(seed + 3);
  const cloudList = heart.tileList.map(() => {
    const y = cloudRandom() * 2 - 1, round = cloudRandom() * TURN, flat = Math.sqrt(1 - y * y), far = 7 + cloudRandom() * 14;
    // The cloud stays nearer to the middle than the eye of the bridge ever comes
    return {place: new THREE.Vector3(Math.cos(round) * flat * far, y * far * 0.6, Math.sin(round) * flat * far).clampLength(0, 9),
            turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(cloudRandom() * 6, cloudRandom() * 6, cloudRandom() * 6)), rank: cloudRandom()};
  });
  // Out of the dark the mirrors come from all sides
  const cloud = {begin() {}, stream: (number) => ({id: number % 7, rank: cloudList[number].rank}),
    bend: (id, out) => out.set(Math.sin(id * 0.9) * 7, (id - 3) * 1.2, Math.cos(id * 0.9) * 7),
    read(number, t, place, turn, size) {
      place.copy(cloudList[number].place);
      turn.copy(cloudList[number].turn);
      size.setScalar(1);
    }};
  const places = buildPlaces(seed + 4);
  const sky = buildSky(buildRandom(seed + 5));
  const chain = buildChain(), curtain = buildCurtain();
  const beams = buildBeams(buildRandom(seed + 6), heart.count);
  const tubes = buildTubes(), beads = buildBeadCurtain();
  const guests = buildGuests(buildRandom(seed + 7));
  const sheet = new THREE.WebGLRenderTarget(2048, 1152, {type: THREE.HalfFloatType});
  const events = {shatter: buildShatter(buildRandom(seed + 8), sheet.texture), carousel: buildCarousel(buildRandom(seed + 9)), starfloor: buildStarfloor(buildRandom(seed + 10))};
  // The thread of the last tile, and the one thin beam that crosses the dark room
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 30, 5).translate(0, 16.6, 0), new THREE.MeshBasicMaterial({color: 0x8a94c0}));
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 70, 8, 1, true), new THREE.MeshBasicMaterial({color: 0xd8e4ff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending}));
  // Its haze: two wider, fainter sleeves round it
  for (const [radius, opacity] of [[0.16, 0.13], [0.45, 0.05]]) {
    ray.add(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 70, 16, 1, true), new THREE.MeshBasicMaterial({color: 0x9ab4ff, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending})));
  }
  ray.rotation.set(0.25, 0, 1.3);
  // The one mirror of the hall that the eye looks into: tilted so that the heart stands in its middle
  const mirror = new THREE.Group();
  const size = renderer.getSize(new THREE.Vector2());
  mirror.add(new Reflector(new THREE.PlaneGeometry(13, 15), {textureWidth: Math.min(1024, size.x), textureHeight: Math.min(1024, size.y), color: 0xb8c0e0}));
  const brass = new THREE.MeshStandardMaterial({color: 0xd9a24a, metalness: 1, roughness: 0.24});
  for (const [wide, high, x, y] of [[14, 0.6, 0, 7.7], [14, 0.6, 0, -7.7], [0.6, 16, 6.8, 0], [0.6, 16, -6.8, 0]]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(wide, high, 0.5), brass);
    rail.position.set(x, y, 0.15);
    mirror.add(rail);
  }
  mirror.position.copy(MIRROR_AT);
  mirror.lookAt(MIRROR_AT.clone().add(MIRROR_EYE.clone().sub(MIRROR_AT).normalize().add(MIRROR_AT.clone().negate().normalize()).normalize()));
  const heartLamp = new THREE.PointLight(0xffa050, 0, 60, 1.6);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1.1);
  const key = new THREE.DirectionalLight(0xffffff, 2), rim = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(-6, 8, 9);
  rim.position.set(8, 3, -7);
  scene.fog = new THREE.FogExp2(0x000000, 0.004);
  scene.add(sky.group, hemi, key, rim, heartLamp, heart.group, chain, curtain, thread, ray, mirror, beams.group, tubes.group, beads, guests.group,
            ...Object.values(places).map((place) => place.group), ...Object.values(events).map((event) => event.group), ...FORM_NAMES.map((name) => formDict[name].body));
  brass.envMapIntensity = 1;

  // A small mirror that catches a lamp full on returns many times white, and the glow would spread that over the whole picture:
  // every solid thing's brightness is capped
  scene.traverse((part) => {
    for (const material of [part.material].flat()) {
      if (!material?.isMeshStandardMaterial || material.userData.isCapped) continue;
      material.userData.isCapped = true;
      const patch = material.onBeforeCompile;
      const isOwn = Object.hasOwn(material, "onBeforeCompile");
      material.onBeforeCompile = (shader, context) => {
        if (isOwn) patch(shader, context);
        shader.fragmentShader = shader.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(2.1));");
      };
      material.customProgramCacheKey = () => (isOwn ? "capped-core" : "capped");
    }
  });
  const setLook = (look) => {
    ["low", "middle", "high"].forEach((name, number) => sky.uniforms[name].value.set(look.sky[number]));
    sky.stars.visible = Boolean(look.stars);
    key.color.set(look.key);
    key.intensity = look.keyPower;
    rim.color.set(look.rim);
    rim.intensity = look.rimPower;
    hemi.color.set(look.hemiSky);
    hemi.groundColor.set(look.hemiGround);
    scene.fog.color.set(look.fog);
    scene.fog.density = look.fogThick;
  };
  const hideAll = () => {
    for (const thing of [heart.group, chain, curtain, thread, ray, mirror, beams.group, tubes.group, beads, guests.group]) thing.visible = false;
    for (const name of FORM_NAMES) formDict[name].body.visible = false;
    for (const one of [...Object.values(places), ...Object.values(events)]) one.group.visible = false;
  };

  // 7. What the mirrors see: each place once, from the heart's spot, with lamps of all colours that only the mirrors see
  const studio = new THREE.Group();
  const studioRandom = buildRandom(seed + 11);
  for (let number = 0; number < 70; number += 1) {
    const y = studioRandom() * 1.6 - 0.55, round = number * 2.39996, flat = Math.sqrt(Math.max(0, 1 - y * y));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.7 + studioRandom() * 1.6, 0.7 + studioRandom() ** 2 * 5),
                                 new THREE.MeshBasicMaterial({color: new THREE.Color(LIGHT_COLOURS[number % 6]).multiplyScalar(0.8 + studioRandom() * 1.3), side: THREE.DoubleSide, fog: false}));
    panel.position.set(Math.cos(round) * flat, y, Math.sin(round) * flat).multiplyScalar(17);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  // Over the room, faintly: a dome of many facets, each its own brightness, so neighbouring mirrors never look alike
  const dome = new THREE.IcosahedronGeometry(16, 4);
  const shades = new Float32Array(dome.attributes.position.count * 3);
  const shade = new THREE.Color();
  for (let face = 0; face < shades.length / 9; face += 1) {
    shade.set(LIGHT_COLOURS[studioRandom() < 0.55 ? 0 : Math.floor(studioRandom() * 6)]).multiplyScalar(studioRandom() ** 2.2 * 0.95);
    for (let corner = 0; corner < 3; corner += 1) shades.set([shade.r, shade.g, shade.b], face * 9 + corner * 3);
  }
  dome.setAttribute("color", new THREE.BufferAttribute(shades, 3));
  studio.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false})));
  scene.add(studio);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envOf = (group, look) => {
    hideAll();
    setLook(look);
    group.visible = studio.visible = true;
    const texture = pmrem.fromScene(scene, 0, 0.1, 200).texture;
    group.visible = studio.visible = false;
    return texture;
  };
  const envDict = Object.fromEntries(Object.entries(places).map(([name, place]) => [name, envOf(place.group, place.look)]));
  envDict.curtain = envDict.theatre;
  envDict.bridge = envOf(new THREE.Group(), EVENT_LOOKS.bridge);
  events.carousel.show(20, {u: 0.3, beat: 0, beatNumber: 0});
  for (const name of EVENT_NAMES) {
    const texture = envOf(name === "carousel" ? events.carousel.group : new THREE.Group(), EVENT_LOOKS[name]);
    events[name].setEnvironment(texture);
    envDict[name] = texture;
  }
  studio.visible = false;

  // 8. The eye of a calm view. `u` runs through the view
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), way = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const round = (angle, far, high) => eye.set(Math.sin(angle) * far, high, Math.cos(angle) * far);
  const further = isTall ? 1.06 : 1;
  const baseList = Array.from({length: 64}, () => (random() - 0.5) * 1.3);
  const seamList = heart.findSeam();
  const seamTurn = -Math.atan2(seamList[12].x, seamList[12].z);
  // The piece that is out while the eye is inside: one that lies at the side, at the height of the heart's middle
  const gapPiece = heart.seedList.reduce((best, one, number) => (Math.abs(one.y) < Math.abs(heart.seedList[best].y) ? number : best), 0);
  const seamAt = (share, out) => {
    const at = clamp(share) * (seamList.length - 1), low = Math.min(Math.floor(at), seamList.length - 2);
    return out.copy(seamList[low]).lerp(seamList[low + 1], at - low).applyAxisAngle(up, seamTurn);
  };
  // Sets the eye for the view `kind`; gives its opening, and what the view asks of the heart
  const calmView = (kind, u, base) => {
    if (kind === "floor") {
      const angle = base - (u - 0.5) * 0.6;
      round(angle, mix(13.5, 12.5, u) * further, mix(-8.4, -6.8, u));
      look.set(0, -0.2, 0);
      return {fov: 58};
    }
    if (kind === "seats") {
      // From the stalls, over the rows of red seats
      const angle = base * 0.2 + (u - 0.5) * 0.12;
      round(angle, mix(35, 32, u), mix(-6.6, -5.2, u));
      look.set(0, -1.6, 0);
      return {fov: isTall ? 40 : 44};
    }
    if (kind === "mirror") {
      // Into one mirror, where the heart hangs a second time
      eye.copy(MIRROR_EYE).multiplyScalar(mix(1.04, 0.94, u));
      look.copy(MIRROR_AT).multiplyScalar(isTall ? 1 : 0.7);
      return {fov: isTall ? 40 : 46};
    }
    if (kind === "chain") {
      // Down along the chain onto the heart and the little town
      const angle = base + u * 0.7;
      round(angle, mix(11.5, 13.5, u) * further, mix(14, 10.5, u));
      look.set(0, -1.2, 0);
      return {fov: 54};
    }
    if (kind === "seam") {
      // Close along one seam of gold, as it glows
      seamAt(0.12 + u * 0.6, eye);
      eye.addScaledVector(way.copy(eye).normalize(), mix(4.4, 3.8, u));
      eye.y += 0.5;
      seamAt(0.26 + u * 0.6, look);
      return {fov: isTall ? 34 : 40, turn: seamTurn, isClose: true};
    }
    if (kind === "low") {
      // Low over the sand under the spots of light
      const angle = base + (u - 0.5) * 0.45;
      round(angle, mix(14, 13, u), FLOOR + mix(1.3, 2.1, u));
      look.set(0, -3.4, 0);
      return {fov: 64};
    }
    if (kind === "inside") {
      // In the heart, looking out through the gap one piece has left
      const seed_ = heart.seedList[gapPiece];
      const angle = Math.atan2(seed_.x, seed_.z) + (u - 0.5) * 0.5;
      eye.set(Math.sin(angle) * -2, -0.2, Math.cos(angle) * -2);
      look.set(Math.sin(angle) * 6, seed_.y * 6 + Math.sin(u * 3) * 0.6, Math.cos(angle) * 6);
      return {fov: 66, turn: 0, isInside: true};
    }
    const angle = base + (u - 0.5) * 0.7;
    round(angle, mix(19.5, 17, u) * further, mix(1.5, 4.5, u));
    look.set(0, -1, 0);
    return {fov: 48};
  };

  const probe = {scene, camera, guest: null};
  const guestOffset = Math.floor(random() * 3);

  // The whole picture at the moment `t`
  const pose = (t) => {
    const moment = song.at(t);
    const beats = beatsAt(t);
    const age = t - timeOf(Math.floor(beats));
    const beat = age >= 0 ? Math.exp(-age * 6) * (0.4 + 0.6 * pulseList[clamp(Math.floor(beats), 0, pulseList.length - 1)].s) : 0;
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const broken = breakList.find((item) => t >= item.from && t < item.to);
    const place = placeList.findLast((item) => item.from <= t).name;
    const mode = event?.name ?? place;
    hideAll();
    const lookNow = EVENT_LOOKS[mode] ?? places[mode === "curtain" ? "theatre" : mode].look;
    setLook(lookNow);
    const texture = envDict[mode];
    if (heart.tiles.material.envMap !== texture) heart.setEnvironment(texture);
    beams.prisms.children[0].material.envMap = texture;
    brass.envMap = texture;

    const state = {at: new THREE.Vector3(), turn: null, open: 0.03 + moment.kick * 0.5 + beat * 0.14, pulse: beat, gone: 0, form: null, formAt: t, fill: 1, size: 1 + beat * 0.025, inside: false, lone: -1, missing: -1};
    // The gold runs back into the seams after every break
    const ended = breakList.findLast((item) => item.to <= t);
    if (ended) state.fill = clamp((t - ended.to) / 1.6);
    let beamShare = 1, beamPower = 1, spotPower = 1, roomRadius = 25, surfaces = {}, guest = null, showHeart = true, sceneFov = 48, isCurtain = false, board = null, formBeat = 0;

    if (event) {
      const u = (t - event.from) / (event.to - event.from);
      const thing = events[event.name];
      thing.group.visible = true;
      beads.visible = true;
      beads.show(t, {song, radius: event.name === "shatter" ? 58 : 64, shine: 1.15});
      if (event.name === "shatter") {
        const out = u < 0.7 ? 1 - (1 - clamp(u / 0.22)) ** 3 : 1 - smooth(0.7, 0.83, u);
        const size = 1 + smooth(0.64, 0.72, u);
        const isWhole = u >= 0.83;
        thing.group.visible = !isWhole;
        thing.show(t, {out, flip: clamp((u - 0.6) / 0.11), size, beat});
        showHeart = isWhole;
        Object.assign(state, {size: 2 * (1 + beat * 0.06), open: moment.kick * 0.5 + (1 - smooth(0.83, 0.95, u)) * 0.6, fill: clamp((u - 0.83) / 0.1)});
        const fly = smooth(0.14, 0.62, u);
        eye.set(Math.sin(u * 9) * 1.6 * fly, 1.5 + Math.cos(u * 7) * 1.2 * fly, mix(24, -13, fly));
        look.set(0, 0, eye.z - 14);
        // At the far end the eye turns back to see them all turn and rush home
        const back = smooth(0.58, 0.72, u);
        eye.lerp(way.set(-9, 3, -30), back);
        look.lerp(way.set(0, 0, 0), back);
        const home = smooth(0.72, 0.9, u);
        if (home > 0) {
          const angle = mix(Math.atan2(-9, -30), 0.15, home);
          round(angle, mix(Math.hypot(9, 30), 29, home) * further, mix(3, -4, home));
          look.set(0, 0.5 * home, 0);
        }
        sceneFov = mix(62, 48, home);
        beamShare = isWhole ? 1 : 0;
        roomRadius = 45;
        chain.visible = isWhole;
      } else if (event.name === "carousel") {
        thing.show(t, {u, beat, beatNumber: beats});
        const spin = u * 4 + u * u * 9;
        if (u < 0.34) {
          round(0.3 + u * 1.2, mix(50, 40, u / 0.34), mix(17, 11, u / 0.34));
          look.set(0, -4, 0);
          sceneFov = 52;
        } else if (u < 0.64) {
          // Riding between the swans and the moons, the heart beside
          const angle = spin * 1.03 + 0.2;
          if (isTall) {
            // A tall picture has no room for the heart beside: it stands in the middle, the riders passing before it
            round(angle, 24, -0.5 + beat * 0.3);
            look.set(0, -2.6, 0);
            sceneFov = 52;
          } else {
            // The eye looks past the heart, near enough to it that all of it stays in the picture
            round(angle, 14.2, -1.6 + beat * 0.3);         // between the swans' ring and the moons'
            look.set(Math.sin(angle + 1.25) * 4.5, -0.9, Math.cos(angle + 1.25) * 4.5);
            sceneFov = 68;
          }
        } else {
          const rise = smooth(0.64, 1, u);
          round(2 + u * 2, mix(30, 44, rise), mix(26, 40, rise));
          look.set(0, -5 + rise * 6, 0);
          sceneFov = 62;
        }
        state.open += 0.12;
        chain.visible = false;
        roomRadius = 30;
        surfaces = {floor: 29};
      } else {
        state.size = 1.15 + beat * 0.08;
        if (u < 0.3) {
          round(u * 2, 25, mix(17, 13, u / 0.3));
          look.set(0, -6, 0);
          sceneFov = 58;
        } else if (u < 0.66) {
          // Out beyond the mirror balls, under the dance floor that has taken the sky's place
          const out = smooth(0.3, 0.48, u);
          round(u * 2, mix(30, 47, out), mix(14, -3, out));
          look.set(0, mix(-1, 8, out), 0);
          sceneFov = 62;
        } else {
          round(u * 2 + 1, mix(30, 27, smooth(0.66, 1, u)), mix(-21, -17, smooth(0.66, 1, u)));
          look.set(0, 8, 0);
          sceneFov = 70;
        }
        thing.show(t, {u, beat, bass: moment.bass, beats, camera: (camera.position.copy(eye), camera.lookAt(look), camera)});
        roomRadius = 40;
      }
    } else if (mode === "bridge") {
      const v = (t - bridge.from) / (bridge.to - bridge.from);
      const home = smooth(0.56, 0.96, v);
      thread.visible = v < 0.56;
      ray.visible = v < 0.75;
      ray.material.opacity = 0.35 + 0.4 * smooth(0.05, 0.4, v) + moment.kick * 0.25;
      if (v < 0.56) Object.assign(state, {lone: 7, turn: Math.sin(t * 0.7) * 0.5, size: 1});
      else Object.assign(state, {gone: 1 - home, form: cloud, fill: home, open: (1 - home) * 0.3 + moment.kick * 0.4});
      // A crack: one beam, a second, a hundred
      beamShare = v < 0.45 ? 0 : v < 0.56 ? 0.015 : 0.02 + home;
      beamPower = 1.2;
      chain.visible = v > 0.92;
      round(0.25 - v * 0.5, mix(11, 21, smooth(0.3, 0.9, v)) * further, mix(0.5, 2.5, v));
      look.set(0, v < 0.56 ? 0.3 : -0.8, 0);
      sceneFov = 46;
      roomRadius = 27;
    } else {
      const thing = places[mode === "curtain" ? "theatre" : mode];
      thing.group.visible = true;
      roomRadius = thing.roomRadius;
      surfaces = thing.surfaces;
      tubes.group.visible = true;
      beads.visible = mode !== "curtain";         // at the end the eye draws back through where the strings would hang
      // While the heart is in pieces the tubes sink, so its new shape stands free above them
      const sunk = broken ? Math.min(smooth(broken.from, broken.from + 2, t), 1 - smooth(broken.to - 2, broken.to, t)) : 0;
      tubes.show(t, {song, beat, lift: -2.6 * sunk});
      beads.show(t, {song, radius: thing.roomRadius - 0.8, shine: mode === "desert" ? 0.8 : 1});
      chain.visible = true;
      if (mode === "curtain") {
        curtain.show((t - curtainFrom - 1) / 4);
        isCurtain = (t - curtainFrom - 1) / 4 > 0.85;
        round(Math.sin((t - curtainFrom) * 0.2) * 0.2, mix(23, 31, smooth(0, 6, t - curtainFrom)) * further, 2.5);
        look.set(0, -0.2, 0);
        spotPower = 1.4;
        sceneFov = 50;
        // Once the cloth comes down over the name, the sign is taken away: whole or not at all
        board = (t - curtainFrom - 1) / 4 < 0.2 ? {high: 21, size: isTall ? 0.5 : 0.76} : null;
      } else if (broken) {
        const length = broken.to - broken.from;
        const u = (t - broken.from) / length;
        const index = breakList.indexOf(broken);
        state.form = formDict[broken.name];
        state.gone = Math.min(smooth(0, 0.34, u), 1 - smooth(0.76, 0.99, u));
        state.fill = 1 - smooth(0, 0.08, state.gone);          // the gold drains as the first mirrors leave
        state.formAt = t - broken.from;
        chain.visible = state.gone < 0.15;
        const angle = baseList[index] * 0.5 + (u - 0.5) * 0.7;
        const eyeHigh = {chandelier: mix(-3, 0, u), shoes: mix(3.5, 1.5, u), butterflies: mix(2.5, 1, u), fish: mix(3.5, 2, u), stairs: mix(7, 5, u), crown: mix(6.5, 3.5, u)}[broken.name];
        // Each shape as large in the picture as it can be: a wide one is seen from farther off in a tall picture
        const wideness = {chandelier: 0.95, shoes: 1, butterflies: 1.06, fish: 1.05, stairs: 0.98, crown: 1}[broken.name];
        round(angle, mix(17.5, 18.5, smooth(0, 0.3, u)) * wideness * (isTall ? 1.22 : 1), eyeHigh);
        // The shape rises over the tubes
        state.at.y = 1.6 * smooth(0, 0.3, u) * (1 - smooth(0.76, 0.99, u));
        look.set(0, state.at.y * 0.6 - 0.2, 0);
        sceneFov = 50;
        beamShare = 0.5;
        beamPower = 0.6;
        spotPower = 0.7;
        formBeat = beat;
      } else {
        const shot = shotList.findLast((item) => item.from <= t + 1e-6) ?? shotList[0];
        const number = shotList.indexOf(shot);
        const view = calmView(shot.kind, clamp((t - shot.from) / (shot.to - shot.from)), baseList[number % baseList.length]);
        sceneFov = view.fov;
        if (view.turn !== undefined) state.turn = view.turn;
        // Seen twice, by the eye and in the mirror, the heart turns halfway between them, so neither sees it edge on
        if (shot.kind === "mirror") state.turn = (Math.atan2(MIRROR_EYE.x, MIRROR_EYE.z) + Math.atan2(MIRROR_AT.x, MIRROR_AT.z) - Math.PI) / 2 + swingOf(t) * 0.15;
        if (view.isInside) Object.assign(state, {inside: true, open: 0.35 + moment.kick * 0.5, fill: 1, size: 1.25, missing: gapPiece});
        if (view.isClose) state.open = 0.05 + moment.kick * 0.3;
        if (view.isInside || view.isClose) beamPower = 0.45;
        if (view.isClose) beamShare = 0.3;
        chain.visible = !view.isInside && !view.isClose;
        mirror.visible = shot.kind === "mirror";
        if (mode === "theatre" && (shot.kind === "wide" || shot.kind === "seats")) {
          board = shot.kind === "seats" ? {high: 23.6, size: isTall ? 0.62 : 0.85} : {high: 21, size: isTall ? 0.5 : 0.76};
          if (shot.kind === "wide") { look.y = 0.9; eye.y -= 1; }
        }
        if (shot.kind === "wide" || shot.kind === "low") {
          const elsewhere = GUEST_NAMES.filter((name) => name !== "glove");
          guest = mode === "theatre" ? (number ? "glove" : "broom") : elsewhere[(number + guestOffset) % elsewhere.length];
        }
        if (shot.kind === "seats") guest = "glove";
      }
    }

    // An eye near the strings of beads or outside them would see them as great blots across the picture
    if (!event && mode !== "bridge" && Math.hypot(eye.x, eye.z) > places[mode === "curtain" ? "theatre" : mode].roomRadius - 5) beads.visible = false;

    // The heart turns its face to the eye, a little to one side and the other: it is never seen edge on
    const around = Math.atan2(eye.x, eye.z);
    if (state.turn === null) state.turn = around + swingOf(t);
    if (broken && !event && mode !== "bridge" && mode !== "curtain") state.form.begin(state.formAt, formBeat, smooth(0.86, 1, state.gone), around);
    if (broken && state.form) state.form.body.position.copy(state.at);
    if (mode === "theatre" || mode === "curtain") places.theatre.show(t, {beat, beatNumber: Math.floor(beats), board: board && {...board, angle: around}});
    else if (!event && mode !== "bridge") places[mode].show(t, {beat, beatNumber: Math.floor(beats)});

    heart.group.visible = showHeart;
    if (showHeart) heart.show(t, state);
    if (mode === "bridge") thread.visible = thread.visible && state.lone >= 0;
    beams.group.visible = showHeart && beamShare > 0 && !state.inside;
    beams.prisms.visible = !event && !broken && mode !== "bridge" && !mirror.visible;
    if (beams.group.visible) {
      beams.show(t, {song, readTile: heart.readTile, radius: roomRadius, power: beamPower * (0.55 + moment.intensity * 0.6 + beat * 0.3), many: beamShare, spotPower, curtain: isCurtain,
                     middle: state.at, prismPower: beams.prisms.visible ? 1 : 0, surfaces});
    }
    probe.guest = guest;
    // The lamp inside the heart: out while the heart is in pieces, or it would glare on their inner sides
    heartLamp.intensity = showHeart ? (30 + beat * 90 + moment.kick * 60) * (1 - smooth(0.02, 0.3, state.gone)) * (state.lone >= 0 ? 0 : 1) + 4 : 30;
    chain.show(state.at, state.turn, state.size);
    if (state.inside) heartLamp.intensity = 5 + beat * 8;
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.fov = sceneFov;
    sky.group.position.copy(eye);
    if (guest) {
      // The stage widens a tall picture's view; the guest is placed by what is seen
      guests.group.visible = true;
      const seenFov = isTall ? Math.min(95, sceneFov * 1.45) : sceneFov;
      guests.show(t, guest, {beats, beat, camera, halfTan: Math.tan((seenFov * Math.PI) / 360), isTall});
    }
    return {moment, beat};
  };

  // 9. The moments the flung pieces hold: sixteen pictures of the song, drawn once
  const keep = {target: renderer.getRenderTarget(), auto: renderer.autoClear};
  renderer.autoClear = true;
  renderer.setRenderTarget(sheet);
  sheet.scissorTest = true;
  const momentList = Array.from({length: 400}, (_, number) => (number / 400) * song.seconds).filter((t) => eventList.every((event) => t < event.from || t >= event.to) && (t < bridge.from || t >= bridge.to));
  for (let number = 0; number < MOMENTS; number += 1) {
    pose(momentList[Math.floor(((number + 0.5) / MOMENTS) * momentList.length)]);
    const x = (number % 4) * 512, y = Math.floor(number / 4) * 288;
    sheet.viewport.set(x, y, 512, 288);
    sheet.scissor.set(x, y, 512, 288);
    renderer.setRenderTarget(sheet);
    camera.aspect = 16 / 9;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  renderer.setRenderTarget(keep.target);
  renderer.autoClear = keep.auto;
  camera.aspect = size.x / size.y;
  camera.updateProjectionMatrix();

  // One shape alone on a plain ground, for the test that a stranger can name it
  probe.showForm = (name) => {
    hideAll();
    setLook(EVENT_LOOKS.bridge);
    heart.setEnvironment(envDict.hall);
    const form = formDict[name];
    form.begin(1, 0, 1, 0);
    form.body.position.set(0, 0, 0);
    heart.group.visible = true;
    heart.show(1, {at: new THREE.Vector3(), turn: 0, gone: 1, form, formAt: 1, fill: 0});
    heartLamp.intensity = 4;
    eye.set(0, name === "stairs" || name === "crown" ? 6 : name === "chandelier" ? -1 : 2.5, 17.5);
    camera.position.copy(eye);
    camera.lookAt(0, 0, 0);
    camera.fov = 48;
    sky.group.position.copy(eye);
    stage.render(1, 0);
  };

  return {
    plan: {events: eventList.map((item) => [item.name, +item.from.toFixed(1), +item.to.toFixed(1)]), breaks: breakList.map((item) => [item.name, +item.from.toFixed(1), +item.to.toFixed(1)]),
           shots: shotList.map((item) => [item.kind, +item.from.toFixed(1), +item.to.toFixed(1)]), places: placeList.map((item) => [item.name, +item.from.toFixed(1)]), tiles: heart.count},
    probe,
    draw(t) {
      const {moment} = pose(t);
      stage.render(t, moment.kick * 0.18 + moment.drop * 0.3);
    },
  };
}
