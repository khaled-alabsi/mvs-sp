// Two long silks, one deep rose and one midnight blue with a copper back, talk to each other in a world that has all the time there is.
// The one who sings moves and glows. The places change with the song: a crossing at night, an old listening room, a greenhouse in warm rain,
// a lake at dusk, a window in early light. Every finger snap lights a candle that stays lit; the curtain of glass beads and the record's
// grooves are the equalizer. In the best three parts, in an order picked by chance: the silks weave into a flower as large as the room,
// they grow into a sea under a huge moon, or time nearly stops and only they go on.
import * as THREE from "three";
import {buildCloth, MIDNIGHT, ROSE} from "../kit/silk-cloth.js";
import {buildBloom, buildSilkSea, buildStill, seaHigh, SEA_FLOOR} from "../kit/silk-events.js";
import {buildGreenhouse, buildLake, buildWindowRoom, GARDEN_FLOOR, LAKE_FLOOR, WINDOW_FLOOR} from "../kit/silk-garden.js";
import {buildGuests} from "../kit/silk-guests.js";
import {buildBeads, buildCandles} from "../kit/silk-lamps.js";
import {buildLight, setLight} from "../kit/silk-light.js";
import {hemAt, keepApart, readPose, spotAt} from "../kit/silk-moves.js";
import {buildCrossing, buildRoom, CROSSING_FLOOR, ROOM_FLOOR} from "../kit/silk-places.js";
import {buildMotes, buildSky} from "../kit/silk-things.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

// The order of the words, in bars of four beats: who sings from which bar on
const VOICES = [[0, "close"], [6, "woman"], [14, "both"], [24, "man"], [32, "both"], [42, "turns"], [47, "both"], [55, "close"]];
// Where the calm places end, in bars
const PLACE_BARS = [["crossing", 14], ["room", 24], ["garden", 32], ["lake", 53]];
const VIEW_BARS = 4;
const EVENT_LEAST_S = 9;
const EVENT_MOST_S = 12;
const EVENTS = 3;

// The light and the far wall of each place
const LOOKS = {
  crossing: {keyDir: [-0.7, 0.45, 0.55], key: 0xffa860, keyPower: 2.1, rimDir: [0.65, 0.3, -0.7], rim: 0x6a7cff, rimPower: 2.4, fill: 0x70305a, sky: 0x1c2250, ground: 0x2a1014,
             fog: 0x1a0e26, fogThick: 0.0035, low: 0x160a14, middle: 0x6a2a3c, high: 0x0c1440, lampOne: 0xffa040, lampTwo: 0xff4a78, lamps: 0.75, stars: 0.5, city: 1},
  room: {keyDir: [0.65, 0.5, 0.55], key: 0xffb45a, keyPower: 2.2, rimDir: [-0.7, 0.35, -0.6], rim: 0x9a52ff, rimPower: 2.2, fill: 0x8a3018, sky: 0x2a1424, ground: 0x2a1008,
         fog: 0x1c0a10, fogThick: 0.004, low: 0x1c0a08, middle: 0x4a1c16, high: 0x180a22, lampOne: 0xffa040, lampTwo: 0xc05a20, lamps: 0.35},
  garden: {keyDir: [-0.55, 0.6, 0.6], key: 0xffc284, keyPower: 2, rimDir: [0.4, 0.45, -0.8], rim: 0x70c8b0, rimPower: 1.6, fill: 0x7a2a50, sky: 0x123028, ground: 0x2a140c,
           fog: 0x0a1614, fogThick: 0.004, low: 0x0c100c, middle: 0x1c3a30, high: 0x101a2c},
  lake: {keyDir: [-0.55, 0.2, -0.8], key: 0xff8a48, keyPower: 2.4, rimDir: [0.7, 0.45, 0.45], rim: 0x8aa0ff, rimPower: 2, fill: 0xa03c50, sky: 0x3a2c78, ground: 0x2a0e20,
         fog: 0x3a1a38, fogThick: 0.0022, low: 0x3a1430, middle: 0xd0643c, high: 0x141450, stars: 1, mist: 1},
  window: {keyDir: [-0.75, 0.45, 0.45], key: 0xffc890, keyPower: 1.7, rimDir: [-0.4, 0.4, -0.8], rim: 0xff9a78, rimPower: 1.3, fill: 0x8a5070, sky: 0x6a4a90, ground: 0x4a241a,
           fog: 0x1a0c14, fogThick: 0.001, low: 0x2a1418, middle: 0x6a3a40, high: 0x2a2048},
  late: {keyDir: [-0.5, 0.75, 0.3], key: 0x9ab4ff, keyPower: 1.9, rimDir: [0.75, 0.25, -0.6], rim: 0xff5a8a, rimPower: 2.4, fill: 0x20307a, sky: 0x161c48, ground: 0x0a0c1c,
         fog: 0x0a0c22, fogThick: 0.004, low: 0x080a18, middle: 0x1c2450, high: 0x0a0a2a, lampOne: 0x50a0ff, lampTwo: 0x9060ff, lamps: 0.45, stars: 0.6},
  bloom: {keyDir: [-0.75, 0.55, 0.35], key: 0xffd098, keyPower: 0.95, rimDir: [0.5, -0.2, -0.85], rim: 0xff8a50, rimPower: 1.4,fill: 0x6a2a90, sky: 0x40204a, ground: 0x2a0c18,
          fog: 0x1a0820, fogThick: 0.001, low: 0x2a0a24, middle: 0x7a2c40, high: 0x1a1050, lampOne: 0xffb050, lampTwo: 0xff5080, lamps: 0.7, stars: 1, mist: 1},
  flood: {keyDir: [-0.6, 0.45, 0.45], key: 0xffc890, keyPower: 1.4, rimDir: [0.03, 0.16, -1], rim: 0xffb478, rimPower: 1.8, fill: 0x403080, sky: 0x1c2460, ground: 0x140818,
          fog: 0x3a1c44, fogThick: 0.0032, low: 0x3a1c44, middle: 0x8a3c54, high: 0x0c1040, stars: 1, mist: 1},
  slow: {keyDir: [-0.6, 0.55, 0.55], key: 0xffb070, keyPower: 1.8, rimDir: [0.65, 0.2, -0.7], rim: 0x60c0ff, rimPower: 2.0, fill: 0x4a30b0, sky: 0x183868, ground: 0x0c1830,
         fog: 0x081428, fogThick: 0.006, low: 0x040c1c, middle: 0x10485a, high: 0x0a0c34, lampOne: 0x40ffc0, lampTwo: 0x8a60ff, lamps: 1.6, stars: 1, mist: 1},
};

// The views of each calm place. `from` and `to` are [round, up, far] of the eye round `look`; the eye glides from one to the other
const VIEWS = {
  crossing: [{pose: "pair", from: [-0.12, 0.08, 34], to: [0.08, 0.02, 24], look: [0, 0, 0]},
             {close: 0, from: [-0.5, 0.15, 8.7], to: [0.15, -0.05, 6.2]},
             {pose: "hang", from: [0.3, -0.12, 25], to: [-0.12, 0.0, 21], look: [0, 1.5, 0]},
             {pose: "drape", from: [0.42, 0.14, 24], to: [0.1, 0.05, 19], look: [0, 0.5, 0]}],
  room: [{pose: "circle", from: [-0.25, 0.2, 31], to: [0.15, 0.13, 26], look: [0, 0, 0]},
         {pose: "pair", grooves: true, lift: 4.5, from: [0.5, 0.12, 20], to: [0.12, 0.09, 17], look: [0, -2.6, 7]},
         {pose: "drape", from: [0.35, 0.3, 27], to: [-0.1, 0.16, 21], look: [0, 0, 0]}],
  garden: [{pose: "hang", from: [-0.25, 0.05, 25], to: [0.15, -0.06, 20], look: [0, 1.5, 0]},
           {close: 1, from: [0.8, 0.14, 12], to: [0.25, 0.04, 8.7]},
           {pose: "circle", from: [0.3, 0.1, 27], to: [-0.1, 0.02, 23], look: [0, 0.5, 0]}],
  lake: [{pose: "pair", lift: 2.2, from: [0.12, 0.04, 31], to: [-0.1, 0.02, 27], look: [0, -0.5, 0]},
         {pose: "drape", lift: 2.5, from: [-0.3, 0.1, 24], to: [0.05, 0.05, 20], look: [0, 0, 0]},
         {pose: "hang", lift: 0.4, from: [0.15, 0.02, 31], to: [-0.2, -0.01, 26], look: [0, 1, 0]},
         {pose: "circle", lift: 2, from: [0.1, 0.06, 46], to: [-0.12, 0.08, 40], look: [0, 0, 0]},
         {close: 0, lift: 1.5, from: [-0.4, 0.2, 9.3], to: [0.2, 0.05, 6.4]},
         {pose: "tunnel", lift: 1.5, tunnel: true}],
  // The room again: seen from high over the record, then low from behind its rings
  late: [{pose: "drape", grooves: false, from: [-0.5, 0.72, 34], to: [-0.1, 0.55, 27], look: [1, -2.5, 1]},
         {pose: "circle", from: [0.75, 0.05, 30], to: [0.35, 0.16, 25], look: [1.5, -0.5, 1]}],
  window: [{pose: "chair", from: [0.65, 0.18, 26],to: [0.05, 0.14, 14], look: [-1.3, -0.3, 0]},
           {pose: "chair", from: [-0.5, 0.3, 15], to: [-0.2, 0.2, 12.5], look: [0, -1.4, 0]},
           {pose: "chair", from: [0.15, 0.08, 27], to: [0.25, 0.1, 32], look: [-2, 1, 0]}],
};
const GUESTS = {crossing: ["train", "moth", null], room: ["cup", "moth", null], garden: ["moth", null, "plane"], lake: ["plane", "train", "moth"], window: ["cup", "moth"], late: [null, "moth"]};
const FLOORS = {crossing: CROSSING_FLOOR, room: ROOM_FLOOR + 0.14, late: ROOM_FLOOR + 0.14,garden: GARDEN_FLOOR, lake: LAKE_FLOOR, window: WINDOW_FLOOR};

// The best parts for the events, by their level between the song's own quiet and loud: the loudest first, each widened by its louder
// neighbour until it lasts long enough, and no two near each other
function findPeaks(song) {
  const partList = song.parts.map((part, place) => ({...part, to: song.parts[place + 1]?.t ?? song.seconds, place}));
  const peakList = [];
  for (const part of [...partList].sort((one, two) => two.level - one.level)) {
    if (peakList.length === EVENTS) break;
    let [first, last] = [part.place, part.place];
    while (partList[last].to - partList[first].t < EVENT_LEAST_S) {
      const before = partList[first - 1]?.level ?? -1;
      const after = partList[last + 1]?.level ?? -1;
      if (before < 0 && after < 0) break;
      if (before >= after) first -= 1;
      else last += 1;
    }
    let from = partList[first].t;
    let to = partList[last].to;
    if (to - from > EVENT_MOST_S) {                        // as much of the loud part itself as fits
      from = clamp(part.t + (part.to - part.t) / 2 - EVENT_MOST_S / 2, from, to - EVENT_MOST_S);
      to = from + EVENT_MOST_S;
    }
    if (peakList.every((other) => from > other.to + 6 || to < other.from - 6)) peakList.push({from, to});
  }

  return peakList.sort((one, two) => one.from - two.from);
}

const buildSpots = (random, count, read) => Array.from({length: count}, (_, number) => read(random, number));
// Where candles can stand in each place. In the room they are behind and beside the record, none before the lens
const CANDLE_SPOTS = {
  crossing: (random) => { const x = (random() - 0.5) * 74, z = -28 + random() * 44; return [x, CROSSING_FLOOR + 0.6, Math.abs(z) < 8 && Math.abs(x) < 20 ? z - 18 : z, 0.55 + random() * 0.5]; },
  room: (random) => { const round = Math.PI * (0.88 + random() * 1.24), far = 19 + random() * 16; return [Math.cos(round) * far, ROOM_FLOOR + 0.2 + (random() < 0.2 ? random() * 5 : 0), Math.sin(round) * far * 0.9 - 2, 0.6 + random() * 0.55]; },
  garden: (random) => [(random() - 0.5) * 60, GARDEN_FLOOR + 0.6 + random() * 0.3, -25 + random() * 33, 0.55 + random() * 0.6],
  lake: (random) => { const far = random() ** 1.6; return [(random() - 0.5) * (50 + far * 120), LAKE_FLOOR + 0.25, 16 - far * 90, 0.55 + random() * 0.6]; },
  window: (random) => { const x = (random() - 0.5) * 38, z = -11 + random() * 22; return [Math.abs(x) < 6 && z > -4 && z < 7 ? x + Math.sign(x || 1) * 6 : x, WINDOW_FLOOR + 0.55, z, 0.4 + random() * 0.45]; },
};

export function buildSilk({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 42, glow: 0.5, glowRadius: 0.6, glowFrom: 0.82, tallWider: 1.45, contrast: 0.22});
  const {scene, camera, isTall} = stage;
  const tallPixels = renderer.getSize(new THREE.Vector2()).y;
  const pulseList = song.buildPulse();
  const beatS = 60 / song.tempo;
  const barS = beatS * 4;
  const onBar = (bar) => pulseList.reduce((best, {t}) => (Math.abs(t - bar * barS) < Math.abs(best - bar * barS) ? t : best), pulseList[0].t);
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);

  // 1. The finger snaps: every second beat, the two of the bar on which the snares are stronger
  const snareAt = (t) => song.snares.reduce((most, hit) => (Math.abs(hit.t - t) < 0.08 ? Math.max(most, hit.s) : most), 0);
  const sums = [0, 1].map((half) => pulseList.filter((_, number) => number % 2 === half).reduce((sum, {t}) => sum + snareAt(t), 0));
  const snapList = pulseList.filter((_, number) => number % 2 === (sums[0] >= sums[1] ? 0 : 1)).map(({t}) => t);

  // 2. The events, then the calm views between them
  const order = ["bloom", "flood", "slow"].map((name) => [random(), name]).sort().map(([, name]) => name);
  const eventList = findPeaks(song).map((peak, place) => ({kind: order[place], from: snapTo(peak.from), to: snapTo(peak.to)}));
  const lastEnd = eventList.at(-1)?.to ?? 0;
  const windowFrom = lastEnd > song.seconds - 30 ? lastEnd : song.seconds - 14;
  const edgeList = [...PLACE_BARS.map(([place, bar]) => ({place, to: onBar(bar)})), {place: "late", to: windowFrom},{place: "window", to: song.seconds + 1}];
  const placeAt = (t) => (t >= windowFrom ? "window" : edgeList.find(({to}) => t < to).place);
  const shotList = [];
  const used = {};
  const marks = [0, ...edgeList.map(({to}) => to).filter((to) => to < windowFrom), windowFrom, song.seconds, ...eventList.flatMap(({from, to}) => [from, to])].sort((one, two) => one - two);
  marks.slice(0, -1).forEach((from, number) => {
    const to = marks[number + 1];
    if (to - from < 0.1) return;
    const event = eventList.find((item) => from >= item.from - 0.05 && from < item.to - 0.05);
    if (event) { shotList.push({from, to, event}); return; }
    if (to - from < 4.5 && shotList.length) { shotList.at(-1).to = to; return; }       // too short for a view of its own
    const place = placeAt(from + 0.05);
    const count = Math.max(1, Math.round((to - from) / (VIEW_BARS * barS)));
    for (let part = 0; part < count; part += 1) {
      const turn = used[place] ?? 0;
      used[place] = turn + 1;
      const [start, end] = [part, part + 1].map((one) => (one === 0 ? from : one === count ? to : snapTo(mix(from, to, one / count))));
      shotList.push({from: start, to: end, place, view: VIEWS[place][turn % VIEWS[place].length], guest: GUESTS[place][turn % GUESTS[place].length]});
    }
  });

  // 3. The world
  const light = buildLight();
  const sky = buildSky();
  scene.add(sky);
  const places = {crossing: buildCrossing(light, random), room: buildRoom(light, random), garden: buildGreenhouse(light, random), lake: buildLake(light, random), window: buildWindowRoom(light)};
  const bloom = buildBloom(light, random);
  const sea = buildSilkSea(light);
  const still = buildStill(light, random);
  const beads = buildBeads(light);
  const guests = buildGuests(light, random);
  const dust = buildMotes(900, random, {spread: [46, 24, 30], middle: [0, 2, -4], colour: 0xffcf90, size: 0.055});
  scene.add(...Object.values(places), bloom, sea, still, beads, guests, dust);
  const candleDict = Object.fromEntries(Object.entries(CANDLE_SPOTS).map(([name, read]) => {       // one set for each place that is built
    const spotList = buildSpots(random, snapList.length + 6, read);
    const candles = buildCandles(light, spotList, snapList, buildRandom(11), {wax: name !== "crossing" && name !== "lake"});
    scene.add(candles);
    if (name !== "lake") return [name, [candles]];
    const mirrored = buildCandles(light, spotList, snapList, buildRandom(11), {pool: 0, wax: false});
    scene.add(mirrored);
    return [name, [candles, mirrored]];
  }));
  const silks = [ROSE, MIDNIGHT].map((dye, who) => buildCloth(light, dye, {seed: who * 3 + 1}));
  scene.add(...silks);
  const groupOf = (place) => (place === "late" ? "room" : place);      // the second visit to the room is the same room in another light
  // The lake shows everything twice
  const mirrorList = [...silks.map((silk) => new THREE.Mesh(silk.geometry, silk.material)), buildBeads(light), candleDict.lake[1]];
  for (const mirrored of mirrorList) {
    mirrored.scale.y = -1;
    mirrored.position.y = 2 * LAKE_FLOOR;
    mirrored.frustumCulled = false;
    scene.add(mirrored);
  }
  const [roseTwin, blueTwin, beadTwin] = mirrorList;
  // Lamps that float on the sea of silk
  const glow = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const pen = glow.getContext("2d");
  const fall = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, tint] of [[0, "rgba(255,240,200,1)"], [0.1, "rgba(255,180,80,0.9)"], [0.3, "rgba(255,110,30,0.25)"], [1, "rgba(255,80,20,0)"]]) fall.addColorStop(at, tint);
  pen.fillStyle = fall;
  pen.fillRect(0, 0, 128, 128);
  const glowMap = new THREE.CanvasTexture(glow);
  const boatList = buildSpots(random, 90, () => {
    const boat = new THREE.Sprite(new THREE.SpriteMaterial({map: glowMap, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(1.6, 1.4, 1.2)}));
    boat.userData = {x: (random() - 0.5) * 150, z: 30 - random() ** 1.4 * 150, size: 1.6 + random() * 1.6, born: random()};
    scene.add(boat);
    return boat;
  });

  // 4. Who sings, and how strongly
  const readVoices = (t) => {
    const bar = t / barS;
    const place = VOICES.findLastIndex(([from]) => from <= bar + 0.1);
    const sung = smooth(0.08, 0.34, song.bandAt(t, 0.45) * 0.5 + song.bandAt(t, 0.55) * 0.5);
    const read = (number) => {
      const kind = VOICES[Math.max(0, number)][1];
      if (kind === "woman") return [1, 0];
      if (kind === "man") return [0, 1];
      if (kind === "both") return [0.85, 0.85];
      if (kind === "turns") return Math.floor(bar - VOICES[number][0]) % 2 ? [0.1, 0.9] : [0.9, 0.1];
      return [0.4, 0.4];
    };
    const eased = smooth(0, 0.6, (bar - VOICES[place][0]) * barS);
    return read(place).map((value, who) => mix(read(place - 1)[who], value, eased) * (0.35 + 0.65 * sung));
  };

  // Where the streaks stand: the cars drive on, but each snap holds them a moment
  const wayAt = (t) => t - snapList.reduce((sum, snap) => sum + clamp(t - snap, 0, 0.42), 0);
  const ringList = song.pickHits(song.kicks, 0.6, 0.35).map((hit, number) => ({t: hit.t, power: hit.s, x: Math.sin(number * 2.4) * 11, z: Math.cos(number * 1.7) * 7 + 1}));

  const eye = camera.position;
  const look = new THREE.Vector3();
  const orbit = (middle, from, to, share) => {
    const [round, up, far] = [0, 1, 2].map((axis) => mix(from[axis], to[axis], share));
    look.set(...middle);
    eye.set(middle[0] + Math.sin(round) * Math.cos(up) * far, middle[1] + Math.sin(up) * far, middle[2] + Math.cos(round) * Math.cos(up) * far);
  };

  function draw(t, now) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beatAge = Math.max(0, t - pulseList[beatNumber].t);
    const beat = pulseList[beatNumber].s * Math.exp(-beatAge * 5);
    const halfAge = t - pulseList[beatNumber].t - beatS / 2;
    const bow = halfAge < 0 ? 0 : Math.exp(-halfAge * 5) * smooth(0, 0.08, halfAge);
    const shot = shotList.findLast((item) => item.from <= t) ?? shotList[0];
    const since = t - shot.from;
    const share = clamp(since / (shot.to - shot.from));
    const glide = mix(share, share * share * (3 - 2 * share), 0.45);
    const event = shot.event?.kind;
    const place = shot.place;
    const voices = readVoices(t);
    const lookName = event ?? place;
    const stillAt = event === "slow" ? shot.from + (t - shot.from) * 0.03 : t;        // time nearly stops
    setLight(light, {...LOOKS[lookName], keyPower: LOOKS[lookName].keyPower * (1 + beat * 0.12), rimPower: LOOKS[lookName].rimPower * (1 + beat * 0.2)});
    sky.paint(LOOKS[lookName], stillAt, event === "slow" ? 0 : beat);

    for (const [name, group] of Object.entries(places)) group.visible = name === groupOf(place) || (event === "slow" && name === "room");
    bloom.visible = event === "bloom";
    sea.visible = event === "flood";
    still.visible = event === "slow";
    for (const boat of boatList) boat.visible = event === "flood";
    for (const [name, list] of Object.entries(candleDict)) {
      for (const [number, candles] of list.entries()) {
        candles.visible = name === groupOf(place) || (event === "slow" && name === "room");
        candles.show(stillAt, event === "slow" ? 0.3 : bow, (number ? 0.45 : place === "late" ? 0.3 : 1) * (1 + beat * 0.3));       // by moonlight they stay low
      }
    }
    for (const mirrored of mirrorList) mirrored.visible = place === "lake" && mirrored.visible !== undefined;

    // 1. The silks
    const view = shot.view;
    const poseName = event === "flood" ? "pair" : event === "slow" ? "circle" : view?.close !== undefined ? "pair" : view?.pose;
    // A tall picture stands the poses up, so over the water they hang higher
    const raised = isTall && place === "lake" && !view.close && !view.tunnel ? 3.5 : 0;
    // Over the sea the two are twice as large as elsewhere
    const lift = event === "flood" ? (isTall ? 14 : 11) : (view?.lift ?? 0) + raised;
    const poseList = silks.map((silk, who) => (poseName ? readPose(poseName, who, {now: t, voice: voices[who], kick: now.kick, beat, tall: isTall, lift, floor: view?.tunnel ? undefined : FLOORS[place],
                                                                                   shift: event === "flood" ? [0, -since * 2.2 - 8] : [0, 0], size: event === "flood" ? (isTall ? 1.35 : 1.7) : 1}) : null));
    // Where they cross, one bends round the other. In the circle she is in front while he goes behind her
    const [rose, blue] = poseList;
    // In a close look the other one stands well back, so it never swings between the eye and the hem
    if (view?.close !== undefined) for (const spot of poseList[1 - view.close].spots) spot[2] -= 8;
    else if (rose && blue && poseName !== "chair" && poseName !== "tunnel") {
      keepApart(rose.spots, blue.spots, poseName === "circle" ? (depth) => clamp(-depth / 2.5, -1, 1) : poseName === "hang" ? () => -1 : () => 1);
    }
    silks.forEach((silk, who) => {
      const pose = poseList[who];
      silk.visible = Boolean(pose);
      if (!pose) return;
      const seenClose = view?.close !== undefined || (event === "slow" && share >= 0.52 && share < 0.76);
      silk.show(t, event === "flood" ? {...pose, thin: 0.3, glow: pose.glow * 0.4} : seenClose ? {...pose, near: 1, fold: 1.05, edgeLight: 0.35, glow: pose.glow * 0.4} : pose);
    });
    for (const twin of [roseTwin, blueTwin]) twin.visible = place === "lake";

    // 2. The curtain of beads
    // As the flower begins, the curtain that was the wall parts and gives way
    const givesWay = event === "bloom" ? smooth(0.3, 5, since) : 0;
    const showBeads = event === "slow" || (event === "bloom" && givesWay < 0.99) || (place && place !== "window" && !view.tunnel && !view.grooves);
    beads.visible = Boolean(showBeads);
    beadTwin.visible = place === "lake" && beads.visible;
    if (beads.visible) {
      const hung = {wide: isTall ? 17 : 36, high: isTall ? 17 : 13, floor: (FLOORS[place] ?? ROOM_FLOOR) + 1, deep: -8, bend: 4, part: 0.6 + 0.4 * Math.sin(t * 0.3)};
      beads.show(stillAt, song, event === "bloom" ? {...hung, wide: hung.wide * (1.2 + givesWay * 1.6), floor: -15 - givesWay * 12, high: 22, deep: -9 - givesWay * 8, part: givesWay * 9} : hung);
      if (beadTwin.visible) beadTwin.show(t, song, {...hung, shine: 0.6});
    }

    // 3. What belongs to the place
    if (place === "crossing") places.crossing.show(t, wayAt(t));
    if (groupOf(place) === "room" || event === "slow") places.room.show(song, stillAt, event ? 0 : beat, beat, view?.grooves ? 1 : 0.55, event === "slow", place === "late" ? t / beatS - pulseList[0].t / beatS : null);
    if (place === "garden") places.garden.show(t, t, beat);
    if (place === "lake") places.lake.show(t, t, ringList.filter((ring) => ring.t <= t).slice(-12));
    if (place === "window") places.window.show(t);
    guests.visible = Boolean(shot.guest);
    if (shot.guest) guests.show(shot.guest, t, since, FLOORS[place], isTall);
    dust.visible = !event;
    dust.show(t, 0.7 + beat * 0.6, tallPixels);

    // 4. The events and the camera
    let fov = 42;
    camera.up.set(0, 1, 0);
    if (event === "bloom") {
      const beats = beatNumber - pulseList.findIndex((pulse) => pulse.t >= shot.from - 0.02) + smooth(0, 0.4, beatAge);
      bloom.show(t, since, beats, beat, tallPixels);
      // First beside it, where it stands open like a cup; then round before it; then down into its heart
      const front = smooth(0.12, 0.55, share);
      const round = mix(-0.75, 0, front), up = mix(-0.2, 0, front);
      const far = mix(isTall ? 26 : 17, isTall ? 46 : 36, smooth(0.08, 0.5, share)) *(1 - smooth(0.55, 1, share) ** 1.6) + 8.5 * smooth(0.55, 1, share) ** 1.6;
      eye.set(Math.sin(round) * Math.cos(up) * far, Math.sin(up) * far, Math.cos(round) * Math.cos(up) * far);
      look.set(0, 0, 0);
      camera.up.set(Math.sin(since * 0.05), Math.cos(since * 0.05), 0);
    } else if (event === "flood") {
      const swell = 1.3 + 0.8 * smooth(0, 4, since) + beat * 0.12;
      sea.show(t * 1.25, swell, beat);
      // High over it as it begins, down to skim the crests, then up to the two above the whole sea
      const ahead = -since * 2.6;
      const low = smooth(1, 4.5, since) * (1 - smooth(6.5, 10, since));
      eye.set(Math.sin(since * 0.16) * 6 + mix(0, -10, low), SEA_FLOOR + mix(24, 8.5, low) + Math.sin(since * 0.6), 34 + ahead - low * 6);
      look.set(low * 6, mix(-2, 4, smooth(0, 5, since)) - smooth(6.5, 10, since) * 3, -40 + ahead);
      sea.moon.position.z = -300 + ahead;
      sea.moon.position.x = isTall ? 4 : 72;
      for (const boat of boatList) {
        const {x, z, size, born} = boat.userData;
        const at = z + ahead * 0.5;
        boat.position.set(x, seaHigh(x, at, t * 1.25, swell) + 0.9, at);
        boat.scale.setScalar(size * (1 + beat * 0.25 + 0.1 * Math.sin(t * 6 + born * 9)));
      }
      fov = 48;
    } else if (event === "slow") {
      still.position.set(0, 0, 0);
      still.rotation.y = since * 0.004;
      // Four looks at the held moment, each a slow glide: among the drops, from above, close by the cloth, far off
      if (share < 0.28) orbit([0, 0.3, 0], [-0.6, 0.1, 30], [-0.2, 0.06, 21], share / 0.28);
      else if (share < 0.52) orbit([0, -1, 0], [0.5, 0.85, 27], [0.15, 0.7, 23], (share - 0.28) / 0.24);
      else if (share < 0.76) orbit(hemAt(poseList[1].spots, 0.3), [0.5, -0.1, 14.5], [0.05, 0.05, 10.5], (share - 0.52) / 0.24);
      else orbit([0, 1, 0], [-0.3, 0.02, 34], [0.25, -0.08, 40], (share - 0.76) / 0.24);
    } else if (view.close !== undefined) {
      const spot = hemAt(poseList[view.close].spots, mix(0.42, 0.56, share));          // on the hem: cloth on one side of it, the place on the other
      orbit(spot, view.from, view.to, glide);
      if (isTall) eye.sub(look).multiplyScalar(1.7).add(look);
    } else if (view.tunnel) {
      eye.set(Math.sin(since * 0.3) * 0.5, lift + Math.cos(since * 0.23) * 0.4, mix(24, 3, glide));
      look.set(0, lift, -12);
      camera.up.set(Math.sin(since * 0.06), Math.cos(since * 0.06), 0);
      fov = 55;
    } else {
      const wider = isTall ? 1.06 : 1;
      orbit(view.look, view.from, view.to, glide);
      eye.sub(look).multiplyScalar(wider).add(look);
      look.y += raised * 0.7;
    }
    camera.fov = fov * (1 - beat * 0.02);
    camera.lookAt(look);
    stage.bloom.strength = 0.5 + beat * 0.18;
    stage.render(t, 0);
  }

  // What the test of the camera's way needs: the spines of the silks that are seen, and the sea's height under the eye
  const readSolid = (t) => {
    const shot = shotList.findLast((item) => item.from <= t) ?? shotList[0];
    const spineList = silks.filter((silk) => silk.visible).map((silk) => silk.material.uniforms.spots.value.map((spot) => [spot.x, spot.y, spot.z, spot.w]));
    const swell = 1.3 + 0.8 * smooth(0, 4, t - shot.from);
    return {spineList, seaUnder: sea.visible ? seaHigh(eye.x, eye.z, t * 1.25, swell) : null, names: {skip: new Set(silks.map((silk) => silk.geometry))}};
  };

  return {draw, probe: {scene, camera, readSolid}, plan:{events: eventList, shots: shotList.map(({from, to, place, event, view, guest}) => ({from: +from.toFixed(2), to: +to.toFixed(2), name: event?.kind ?? `${place} ${view.pose ?? "close"}`, guest})), snaps: snapList.length}};
}
