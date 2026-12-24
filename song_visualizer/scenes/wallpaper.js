// A grand old bedroom at night whose wallpaper is alive. The walls breathe with the bass, the print wakes, something goes behind the paper and
// the print comes off the wall into a wood of silk and gold. The house goes on, one room deeper each time. In the loudest parts one breath does
// not end and draws everything through the wall into a vast hall, the pattern bursts into a jungle, or the house folds up like a paper house.
// In the grey morning all is in its place but one leaf.
import * as THREE from "three";
import {paintBorder, paintBrocade, paintMark, paintPaper, paintPieces, paintRug, paintWood, PALETTES} from "../kit/wallpaper-print.js";
import {buildLiving, swellAt, TAU} from "../kit/wallpaper-paper.js";
import {buildAir} from "../kit/wallpaper-light.js";
import {buildMatter} from "../kit/wallpaper-things.js";
import {buildBedroom, ROOM} from "../kit/wallpaper-bedroom.js";
import {buildDining, buildHeart, buildPassage, buildStair, buildWinter} from "../kit/wallpaper-rooms.js";
import {buildFold, buildHall, buildJungle, buildThroat, buildToyHouse, jungleShot} from "../kit/wallpaper-events.js";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";

export function buildWallpaper({renderer, song, random, study}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMappingExposure = 1.0;
  const stage = buildStage(renderer, {fov: 45, glow: 0.2, glowRadius: 0.45, glowFrom: 0.92, background: 0x0a1020, contrast: 0.22});
  const {scene, camera, isTall} = stage;
  const size = renderer.getSize(new THREE.Vector2());
  scene.environment = buildAir(renderer);
  scene.fog = new THREE.Fog(0x0c1226, 16, 70);

  const house = buildLiving();
  const palette = PALETTES.bedroom;
  const woodPaint = paintWood(3);
  const matter = buildMatter({wood: woodPaint, board: paintWood(9, {base: "#4a2c18", light: "#7a4c28", dark: "#1e0f07", rough: 0.4}), brocade: paintBrocade(palette)});
  const maps = {paper: paintPaper(palette), border: paintBorder(palette), mark: paintMark(palette), pieces: paintPieces(palette), rug: paintRug(palette), woodPaint};
  const bedroom = buildBedroom(matter, house, maps, size);
  scene.add(bedroom);

  // the other rooms, each papered in its own colours, and the sets of the events. All are built at once, so any moment can be drawn alone
  const dressed = (name) => {
    const colours = PALETTES[name];
    return {paper: paintPaper(colours), border: paintBorder(colours), pieces: paintPieces(colours), woodPaint, rug: maps.rug};
  };
  const mapDict = Object.fromEntries(["passage", "stair", "dining", "winter", "heart"].map((name) => [name, dressed(name)]));
  const papers = {bedroom: maps.paper, white: paintPaper(PALETTES.white), black: paintPaper(PALETTES.black), silver: paintPaper(PALETTES.silver)};
  const rooms = {passage: buildPassage(matter, house, mapDict.passage), stair: buildStair(matter, house, mapDict.stair), dining: buildDining(matter, house, mapDict.dining),
    winter: buildWinter(matter, house, mapDict.winter), heart: buildHeart(matter, house, mapDict.heart)};
  const throat = buildThroat(matter, mapDict.passage);
  const hall = buildHall(matter, {...maps, night: mapDict.stair.paper});
  const jungle = buildJungle(matter, maps);
  const fold = buildFold(matter, papers);
  const toyHouse = buildToyHouse(matter, papers);
  toyHouse.position.set(-0.3, 1.075, 2.55);
  toyHouse.rotation.y = 0.35;
  bedroom.add(toyHouse);
  const setList = [bedroom, ...Object.values(rooms).map((room) => room.group), throat.group, hall.group, jungle.group, fold.group];
  for (const group of setList.slice(1)) scene.add(group);

  // ---- the light: the moon from the window's side, warm lamps from the other ----
  const moon = new THREE.DirectionalLight(0x9db8ff, 3);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, {left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34});
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.02;
  const high = new THREE.SpotLight(0xffb468, 60, 16, 1.35, 0.7, 1.5);
  high.castShadow = true;
  high.shadow.mapSize.set(1024, 1024);
  high.shadow.bias = -0.0008;
  high.shadow.normalBias = 0.02;
  const lampLight = new THREE.PointLight(0xffa24a, 14, 12, 1.6);
  const roomLight = new THREE.PointLight(0xffb870, 16, 16, 1.5);
  const coolLight = new THREE.PointLight(0x7a9cff, 14, 16, 1.5);
  const hemi = new THREE.HemisphereLight(0x6c82c8, 0x3a2012, 0.8);
  scene.add(moon, moon.target, high, high.target, lampLight, roomLight, coolLight, hemi);

  // ---- the beat ----
  const pulseList = song.buildPulse();
  const beatNumber = (t) => {
    let low = 0, upper = pulseList.length;
    while (low < upper) { const middle = (low + upper) >> 1; if (pulseList[middle].t <= t) low = middle + 1; else upper = middle; }
    return low - 1;
  };
  const beatAt = (t) => {
    const number = beatNumber(t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.441;
    const power = pulseList[number]?.s ?? 0.3;
    const age = number < 0 ? 9 : t - start;
    return {number, share: clamp((t - start) / (end - start)), age, power, hit: power * Math.exp(-age * 8)};
  };
  const onBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), 0);
  // how many beats have gone by, with the share of the one now
  const counted = (t) => { const beat = beatAt(t); return Math.max(0, beat.number) + beat.share; };

  // The breath of the house: one in eight beats, in faster than out, and a jolt on each beat
  const breathAt = (t) => {
    const strong = smooth(1.5, 11, t) * (0.75 + 0.35 * clamp(song.read(song.intensity, t) * 1.5) + 0.3 * (1 - smooth(52, 62, t))) * (1 - 0.6 * smooth(112, 116, t) * (1 - smooth(125.5, 127.6, t))) * (1 - smooth(169, 172, t));
    // in the first minute, while the room is still the only one, the walls also start out at every kick
    const kicked = song.pulse(song.kicks, t, 8) * 0.2 * smooth(1.5, 6, t) * (1 - smooth(60, 63, t));
    const long = t > 113.4 && t < 127.6;
    const phase = long ? (t - 113.4) / 7.1 : (counted(t) / 8) % 1;
    const wave = phase < 0.42 ? smooth(0, 0.42, phase) : 1 - smooth(0.42, 1, phase);
    const last = Math.exp(-(((t - 175.3) / 1.2) ** 2)) * 0.8;          // the last breath
    return strong * (wave * 1.08 - 0.22) + beatAt(t).hit * 0.09 * smooth(12, 26, t) * (1 - smooth(160, 170, t)) + kicked + last;
  };

  // ---- the three events, only in the loudest parts ----
  const spanList = song.findExtremeSpans(0.9).filter((span) => span.to - span.from >= 9).sort((one, two) => (two.to - two.from) - (one.to - one.from));
  const slotList = [];
  for (const [place, span] of spanList.entries()) {
    const room = Math.min(3 - slotList.length, place === 0 ? Math.floor((span.to - span.from) / 11) || 1 : 1);
    const long = Math.min(12.4, (span.to - span.from) / Math.max(1, room));
    const spare = (span.to - span.from - long * room) / 2;
    for (let k = 0; k < room; k += 1) slotList.push({from: onBeat(span.from + spare + k * long), to: onBeat(span.from + spare + (k + 1) * long)});
    if (slotList.length >= 3) break;
  }
  slotList.sort((one, two) => one.from - two.from);
  const kindList = ["inhale", "bloom", "fold"].map((kind) => [random(), kind]).sort().map(([, kind]) => kind);
  const eventList = slotList.map((slot, number) => ({kind: kindList[number], ...slot}));
  const candleFirst = random() < 0.5;

  // ---- what each moment shows: [from which second, the view, its guest] ----
  const PROGRAM = [
    [0, "paper"], [7.2, "room"], [10.6, "mark"], [14.6, "along"],[21.4, "pillow", "moth"],
    [28, "above"], [33.1, "boards"], [38, "vine"], [42.3, "birds"], [48.1, "mirror", candleFirst ? "candle" : "toy"],
    [52.6, "behind"], [56.5, "turned"], [63.6, "passage"], [70.7, "peel"], [74.8, "wood"],
    [80, "above", "spider"], [84, "along"], [90, "wood"], [94.4, "stair"], [98.3, "stair2"], [102.2, "dining"], [108, "dining2"],
    [113.4, "still"], [119, "clock"], [123.4, "moonbed", candleFirst ? "toy" : "candle"],
    [127.6, "behind"], [134, "along"], [141, "wood"], [147, "birds"],
    [152.6, "heart"], [156.1, "winter"], [162, "winter2"], [165.6, "heart"], [168.05, "morning"], [172.4, "leaf"], [176.2, "last"],
  ];
  const planList = PROGRAM.map(([from, view, guest]) => ({from: from ? onBeat(from) : 0, view, guest}));
  const free = planList.filter((entry) => !eventList.some((event) => entry.from >= event.from - 0.3 && entry.from < event.to - 0.3));
  for (const event of eventList) {
    free.push({from: event.from, view: "event", event});
    const under = planList.findLast((entry) => entry.from <= event.to + 0.3);
    const taken = [...free, ...eventList].some((entry) => entry !== event && entry.from >= event.to - 0.3 && entry.from - event.to < 2.2);
    if (!taken && under) free.push({...under, from: event.to});
  }
  const timeline = free.sort((one, two) => one.from - two.from);
  timeline.forEach((entry, number) => { entry.to = timeline[number + 1]?.from ?? song.seconds; });

  // ---- the camera ----
  const eye = new THREE.Vector3(), aim = new THREE.Vector3();
  const look = (from, to, fov, up = null) => {
    camera.position.set(...from);
    aim.set(...to);
    if (up) camera.up.set(...up);
    camera.lookAt(aim);
    camera.fov = fov;
  };
  const lerp = (a, b, share) => a.map((value, k) => mix(value, b[k], share));
  const move = (share, from, to, aimFrom, aimTo, fov) => look(lerp(from, to, share), lerp(aimFrom, aimTo, share), fov);

  // Where the thing behind the paper is: it goes a step on each beat, stops while the lamp's light is on it, and goes on
  const bulgeAt = (t) => {
    const stepped = (time) => { const beat = beatAt(time); return beat.number + smooth(0, 0.55, beat.share); };
    const stopFrom = 58.2, stopTo = 61.4;
    const gone = t < stopFrom ? stepped(t) : t < stopTo ? stepped(stopFrom) : stepped(stopFrom) + stepped(t) - stepped(stopTo);
    // (it walks left of the painting and above the bed's head, so it swallows neither)
    const x = -0.8 + Math.sin((gone - stepped(52)) * 0.19 - 0.5) * 1.4;
    return {x, y: 3.2 + Math.sin(gone * 0.55) * 0.22, turn: gone * 1.4,stopped: smooth(stopFrom - 0.5, stopFrom, t) * (1 - smooth(stopTo, stopTo + 0.4, t))};
  };

  // what the bedroom does at a moment, for all its views
  function bedroomState(ctx, guest) {
    const {t, breath, beat} = ctx;
    const waking = t > 37 && t < 172;
    // the birds turn their heads at once: "it knows I am awake"
    const turnAt = onBeat(44.4);
    const looking = Math.max(smooth(turnAt, turnAt + 0.16, t) * (1 - smooth(52, 52.2, t)), smooth(onBeat(96), onBeat(96) + 0.16, t) * (1 - smooth(113.4, 113.5, t)),
      smooth(onBeat(147), onBeat(147) + 0.16, t) * (1 - smooth(156, 156.2, t)));
    const lift = t < 70.7 ? 0 : t < 113.4 ? smooth(70.9, 80, t) * (0.82 + 0.18 * Math.sin(t * 0.55)) : t > 140 && t < 154 ? 0.85 + 0.15 * Math.sin(t * 0.7) : 0;
    const lifting = t > 134 && t < 140 ? smooth(134, 139, t) * 0.55 : lift;
    const stir = waking ? (one) => {
      if (one.name !== "leaf") return 0;
      // a leaf here and there turns over on its stalk and back
      const own = Math.sin(one.mark * 91) * 0.5 + 0.5;
      if (own > 0.055) return 0;
      const round = ((t - 38) * 0.23 + one.mark * 7.3) % 1;
      return smooth(0, 0.14, round) * (1 - smooth(0.45, 0.62, round));
    } : null;
    return {breath, bands: ctx.now.bands, beat: beat.hit, guest, look: looking, lift: lifting, stir,
      vine: smooth(36.5, 42.5, t) * (t < 168 ? 1 : 0), clockTime: t > 116.2 && t < 127.6 ? 116.2 : t,
      boards: counted(t) * Math.PI / 4, floorLift: smooth(30, 35, t) * (1 - smooth(112, 114, t) + smooth(127, 128, t) * (1 - smooth(154, 157, t))) * (0.07 + ctx.now.kick * 0.09),
      lean: Math.sin(breath * 2.4) * 0.5 + breath * 0.3, keep: null, hangWrong: t >= 168};
  }

  // ---- the views ----
  const views = {
    // the wall alone, close, in the moon: the paper, its gold, and the first slow swell
    paper(ctx) {
      const s = smooth(0, 1, ctx.share);
      if (isTall) move(s, [-2.35, 1.9, 2.6], [-1.55, 2.9, 3.2], [-1.95, 2.2, 0], [-1.45, 2.95, 0], 40);
      else move(s, [-2.9, 2.35, 1.75], [-0.7, 2.85, 2.7], [-2.1, 2.55, 0], [0.25, 2.85, 0], 40);
    },
    room(ctx) {
      const s = ctx.share;
      move(s, isTall ? [0.6, 2.7, 9.0] : [1.5, 2.55, 9.05], isTall ? [0.1, 2.5, 8.6] : [0.5, 2.4, 8.0], [-0.2, isTall ? 2.0 : 2.05, 1.5], [-0.3, 1.95, 1.2], isTall ? 52 : 46);
    },
    along(ctx) {                                            // close along the far wall, the ribs rise under the paper
      const s = ctx.share;
      move(s, [-4.05, 3.25, 1.5], [-2.5, 2.8, 1.75], [0.3, 2.75, 0.15], [2.3, 2.7, 0], isTall ? 46 : 48);
    },
    mark(ctx) {                                             // up to the frieze, where the maker's name is woven in
      const s = smooth(0, 1, ctx.share * 1.4);
      const y = ROOM.high - 0.345;
      const z = swellAt(bedroom.back, ctx.breath, 2.15, y);
      move(s, [1.4, 3.75, z + 2.5], [2.05, 4.02, z + 1.55], [2.1, y - 0.12, z], [2.15, y - 0.02, z], isTall ? 34 : 32);
    },
    pillow(ctx) {                                           // from the pillow, up the bed to the chandelier and the walls
      const s = ctx.share;
      move(s, [-1.05, 2.05, 1.35], [-0.5, 2.2, 1.6], [0.9, 2.1, 6.5], isTall ? [0.3, 2.0, 6.5] : [-0.6, 2.35, 6.5], isTall ? 58 : 62);
    },
    above(ctx) {                                            // from the ceiling down, past the drops
      const turn = -0.5 + ctx.age * 0.11;
      const far = isTall ? 1.5 : 2.2;
      look([Math.sin(turn) * far + 0.2, 4.75, 4.6 + Math.cos(turn) * far], [-0.1, 0.4, isTall ? 3.6 : 3.3], isTall ? 58 : 60, [0, 0, -1]);
    },
    boards(ctx) {
      const s = ctx.share;
      move(s, [1.9, 0.42, 8.3], [0.9, 0.6, 6.9], [-0.6, 1.0, 2], [-0.7, 1.25, 1.5], isTall ? 54 : 52);
    },
    vine(ctx) {
      const s = smooth(0, 1, ctx.share);
      move(s, [1.7, 2.75, 2.2], [3.0, 3.05, isTall ? 3.5 : 2.75], [2.7, 2.95, 0], [2.75, isTall ? 2.7 : 2.95, 0], 40);
    },
    birds(ctx) {
      const s = ctx.share;
      move(s, [-0.3, 2.75, 2.6], [0.05, 2.7, isTall ? 2.35 : 1.9], [0.0, 2.65, 0], [0.05, 2.65, 0], 44);
    },
    mirror(ctx) {                                           // the far wall, and what moves on it, seen in the glass
      const s = ctx.share;
      move(s, [1.25, 2.5, 6.0], [1.85, 2.65, 5.35], [4.5, 2.6, 4.7], [4.5, 2.65, 4.75], isTall ? 42 : 46);
    },
    behind(ctx) {                                           // the thing behind the paper, seen from the side so its bulk stands out
      const bulge = bulgeAt(ctx.t);
      look([bulge.x * 0.45 - 3.0 + ctx.share, 2.5 - ctx.share * 0.3, isTall ? 6.2 : 4.3], [bulge.x * 0.85 + 0.2, isTall ? 2.3 : 2.65, 0], isTall ? 44 : 46);
    },
    turned(ctx) {                                           // the light turns to it; it stops
      const s = ctx.share;
      const bulge = bulgeAt(60);
      move(s, [bulge.x + 1.6, 1.9, 5.4], [bulge.x + 0.9, 2.0, 4.5], [bulge.x * 0.7, 2.4, 0], [bulge.x * 0.85, 2.55, 0], isTall ? 50 : 46);
    },
    peel(ctx) {                                             // the print comes off, seen from the side so each sheet throws its shadow
      const s = ctx.share;
      move(s, [-3.7, 2.5, 3.4], [-3.0, 2.3, 4.3], [0.4, 2.7, 0.4], [0.3, 2.55, 0.9], isTall ? 52 : 48);
    },
    wood(ctx) {                                             // among the leaves of silk and gold
      const s = ctx.share;
      move(s, [1.6, 1.9, 7.2], [-0.5, 2.5, 4.6], [-0.3, 2.45, 0], [0.1, 2.7, 0], isTall ? 55 : 58);
    },
    still(ctx) {                                            // moonlight, all calm, too calm
      const s = ctx.share;
      move(s, isTall ? [1.8, 2.4, 8.6] : [3.2, 2.4, 8.4], isTall ? [1.4, 2.3, 7.8] : [2.4, 2.25, 7.4], [-0.7, 1.9, 2], [-0.8, 1.85, 1.8], isTall ? 52 : 48);
    },
    clock(ctx) {
      const s = ctx.share;
      move(s, [0.9, 3.0, 4.6], [2.0, 2.85, 3.7], [4.45, 2.75, 2.0], [4.45, 2.65, 2.0], isTall ? 54 : 42);
    },
    moonbed(ctx) {
      const s = ctx.share;
      move(s, [3.3, 2.7, 4.8], [2.9, 2.35, 3.9], [-0.4, 1.3, 1.4], [0.4, 1.3, 1.2], isTall ? 56 : 46);
    },
    morning(ctx) {
      const s = ctx.share;
      move(s, isTall ? [0.6, 2.8, 9.0] : [1.4, 2.6, 9.0], isTall ? [0.2, 2.6, 8.4] : [0.8, 2.5, 8.2], [-0.2, 2.05, 1.4], [-0.1, 2.15, 1], isTall ? 52 : 46);
    },
    leaf(ctx) {                                             // one leaf hangs the wrong way
      const s = smooth(0, 1, ctx.share);
      const {x, y} = bedroom.wrong;
      move(s, [x - 1.5, y - 0.2, 4.0], [x - 0.3, y - 0.05, isTall ? 2.0 : 1.6], [x - 0.4, y - 0.3, 0], [x, y, 0], 40);
    },
    last(ctx) {
      const {x, y} = bedroom.wrong;
      move(ctx.share, [x - 0.3, y - 0.05, isTall ? 2.0 : 1.6], [x - 0.7, y - 0.2, isTall ? 3.0 : 2.6], [x, y, 0], [x - 0.3, y - 0.15, 0], 40);
    },
  };

  // Every light is set anew for every picture, so no picture depends on the one before
  const colourOf = (from, to, share) => new THREE.Color(from).lerp(new THREE.Color(to), share);
  function light({fog = [0x0c1226, 16, 70], moonAt = [-8, 7.5, 6.5], moonTo = [0, 1.5, 2.5], moonColour = 0x9db8ff, moonPower = 2.7,
    top = [[0.3, 4, 4.6], [0.3, 0, 2.4], 22], topReach = 16, lamp = [[2.05, 1.72, 1.4], 4, 0xffa24a], room = [[3.2, 3.3, 4.2], 9], cool = [[-3.6, 3, 3.4], 13],
    reach = 16, sky = 0x6c82c8, ground = 0x3a2012, hemiPower = 0.62}) {
    scene.fog.color.set(fog[0]);
    scene.fog.near = fog[1];
    scene.fog.far = fog[2];
    scene.background.set(fog[0]);
    moon.color.set(moonColour);
    moon.intensity = moonPower;
    moon.position.set(...moonAt);
    moon.target.position.set(...moonTo);
    high.position.set(...top[0]);
    high.target.position.set(...top[1]);
    high.intensity = top[2];
    high.distance = topReach;
    high.angle = 1.35;
    lampLight.position.set(...lamp[0]);
    lampLight.intensity = lamp[1];
    lampLight.color.set(lamp[2] ?? 0xffa24a);
    lampLight.distance = reach * 0.75;
    roomLight.position.set(...room[0]);
    roomLight.intensity = room[1];
    roomLight.distance = reach;
    coolLight.position.set(...cool[0]);
    coolLight.intensity = cool[1];
    coolLight.distance = reach;
    hemi.color.set(sky);
    hemi.groundColor.set(ground);
    hemi.intensity = hemiPower;
  }

  // the light of the bedroom: night, the long calm breath, or the grey morning
  function lightBedroom(ctx, state) {
    const {t, beat} = ctx;
    const calm = smooth(113.4, 115, t) * (1 - smooth(125.5, 127.6, t));
    const dawn = smooth(167.5, 169.5, t);
    const candle = state.guest === "candle";
    light({fog: [colourOf(0x0c1226, 0x98a0a8, dawn), mix(16, -4, dawn), mix(70, 34, dawn)], moonColour: colourOf(0x9db8ff, 0xe4e8ee, dawn), moonPower: 2.7 * (1 + calm * 0.35 + dawn * 0.5),
      top: [[0.3, 4, 4.6], [0.3, 0, 2.4], 22 * (1 - calm * 0.75) * (1 - dawn * 0.92) * (1 + beat.hit * 0.45)],
      ground: colourOf(0x3a2012, 0x807a74, dawn).getHex(),
      lamp: [candle ? [1.78, 1.6, 1.6] : [2.05, 1.72, 1.4], 4 * (1 - dawn * 0.8) * (1 + beat.hit * 0.8) * (1 - calm * 0.4) * (candle ? 0.45 + 0.55 * bedroom.burns : 1)],
      room: [[3.2, 3.3, 4.2], 9 * (1 - calm * 0.8) * (1 - dawn * 0.9) * (1 + beat.hit * 0.3)], cool: [[-3.6, 3, 3.4], 13 + calm * 8 + dawn * 6],
      sky: colourOf(0x6c82c8, 0xd4dce8, dawn).getHex(), hemiPower: 0.62 + dawn * 2.3});
    if (state.view === "pillow") {                          // the eye looks at the near wall: the lamps beside its arch light it
      coolLight.position.set(-0.6, 3.7, 7.4);
      coolLight.intensity = 30;
      roomLight.position.set(1.9, 3.1, 8.0);
      roomLight.intensity = 24 * (1 + beat.hit * 0.3);
      hemi.intensity = 0.95;
    }
    if (state.view === "mark") {
      roomLight.position.set(1.7, 4.3, 1.7);
      roomLight.intensity = 5;
    }
  }
  const show = (group) => { for (const one of setList) one.visible = one === group; };

  function drawBedroom(entry, ctx, change = {}) {
    const state = {...bedroomState(ctx, entry.guest ?? ""), ...change, view: entry.view};
    const {t} = ctx;
    const bulge = bulgeAt(t);
    const there = ((t > 50.5 && t < 63.6) || (t > 127.6 && t < 134)) && !change.pull;
    for (const wall of bedroom.walls) wall.living.uBulge.value.z = 0;
    bedroom.back.living.uHole.value.set(0, 0, 0, 0);
    house.uNight.value = t >= 113.4 && t < 168 ? 1 : 0;
    toyHouse.visible = false;
    // the walls and the things stand in their places again
    const [, left, right] = bedroom.walls;
    left.position.x = -ROOM.wide / 2;
    left.rotation.y = Math.PI / 2;
    right.position.x = ROOM.wide / 2;
    right.rotation.y = -Math.PI / 2;
    for (const thing of bedroom.movers) {
      thing.position.set(thing.home.x, thing.home.y, thing.home.z);
      thing.rotation.set(0, thing.home.turn, 0);
      thing.scale.setScalar(1);
    }
    for (const name of ["painting", "clock", "mirror"]) {
      bedroom.things[name].scale.setScalar(1);
      bedroom.things[name].rotation.set(0, 0, 0);
    }
    // how strong the stripes push (lower while the bulge walks, so that it stands out of a smooth wall); the things on the wall stand on them
    const walking = smooth(50.5, 52.5, t) * (1 - smooth(63, 64, t)) + smooth(127.4, 127.8, t) * (1 - smooth(134, 135, t));
    house.uPipe.value = 0.1 * smooth(27.5, 30, t) * (1 - smooth(112, 114, t) + smooth(127, 128, t) * (1 - smooth(157, 160, t))) * (1 - walking * 0.75);
    if (there) bedroom.back.living.uBulge.value.set(bulge.x, bulge.y, 0.82 * smooth(50.5, 52.5, t) * (1 + ctx.beat.hit * 0.12), bulge.turn);
    state.dawn = smooth(167.5, 169.5, t);
    views[entry.view](ctx);
    if (entry.view === "wood") state.keep = [camera.position.x, camera.position.y];
    show(bedroom);
    bedroom.set(t, {...state, eye: camera.position});
    lightBedroom(ctx, state);
    // the light turns to the bulge
    if (bulge.stopped > 0 && t < 64) {
      high.position.set(mix(0.3, bulge.x + 2.6, bulge.stopped), mix(4, 4.4, bulge.stopped), mix(4.6, 2.4, bulge.stopped));
      moon.intensity *= 1 - bulge.stopped * 0.45;
      roomLight.intensity *= 1 - bulge.stopped * 0.7;
      high.target.position.set(mix(0.3, bulge.x, bulge.stopped), mix(0, bulge.y, bulge.stopped), mix(2.4, 0, bulge.stopped));
      // the lamp's light gathers to one round spot on it
      high.angle = mix(1.35, 0.27, bulge.stopped);
      high.intensity *= 1 + bulge.stopped * 5;
    }
  }

  // ---- the other rooms: each its set, its light and two ways to see it ----
  const roomViews = {
    passage: ["passage", (s) => look([0.55 - s * 0.9, 2.35 - s * 0.4, 11.6 - s * 5.2], [-0.1, 2.2, 0], 56)],
    stair: ["stair", (s) => look([mix(3.6, 2.2, s), mix(1.7, 3.0, s), mix(11.6, 10.4, s)], [-0.5, 2.9, 2.5], isTall ? 58 : 56)],
    stair2: ["stair", (s) => look([mix(-4.1, -3.3, s), mix(5.8, 4.6, s), mix(10.4, 8.8, s)], [0.5, 1.7, 4], 54)],
    dining: ["dining", (s) => look([mix(3.3, 1.5, s), mix(2.9, 2.2, s), mix(12.4, 10.8, s)], [-0.2, 1.3, 4.5], isTall ? 56 : 50)],
    dining2: ["dining", (s) => look([mix(-0.9, 0.5, s), mix(2.3, 3.4, s), mix(10.6, 9.6, s)], [0, 1.0, 4.6], 52)],
    winter: ["winter", (s) => look([mix(2.0, 0.4, s), 2.1, mix(11.2, 8.6, s)], [-0.6, 2.3, 0], 50)],
    winter2: ["winter", (s) => look([mix(-3.8, -2.4, s), mix(0.8, 1.3, s), mix(8.6, 7.6, s)], [0.4, 2.6, 1.5], 56)],
    heart: ["heart", (s, t) => {
      const turn = 0.5 + (t - 160) * 0.16;
      look([Math.sin(turn) * 4.6, mix(1.2, 2.6, s), Math.cos(turn) * 4.6], [0, 3.4, 0], isTall ? 64 : 62);
    }],
  };

  function drawRoom(entry, ctx) {
    const [name, view] = roomViews[entry.view];
    const room = rooms[name];
    const {t, breath, beat, now, share} = ctx;
    show(room.group);
    const fall = song.read(song.travelled, t);
    room.set(t, {breath, bands: now.bands, beat: beat.hit, kick: now.kick, phase: counted(t) * Math.PI / 2, lean: Math.sin(breath * 2.4) * 0.5, fall});
    view(share, t);
    const set = room.light(breath, beat.hit);
    const pump = 1 + beat.hit * 0.4;
    light({fog: set.fog, moonPower: set.moon, moonAt: [-6, 9, 12], moonTo: [0, 1, 4], top: [set.high[0], set.high[1], set.high[2] * pump], topReach: 22,
      lamp: [set.lamp[0], set.lamp[1] * pump, set.lamp[2]], room: [set.room[0], set.room[1] * pump], cool: set.cool, reach: 18, hemiPower: set.hemi});
    house.uPipe.value = 0.11;
  }

  // ---- the three events ----
  // 1. One breath that does not end: the room's things are drawn into the far wall, the eye goes through a throat and is blown into a vast hall
  function drawInhale(event, ctx) {
    const {t, beat, now} = ctx;
    const passed = t - event.from;
    const long = event.to - event.from;
    const through = long * 0.33, out = long * 0.64;
    if (passed < through) {
      const pull = smooth(0.15, through, passed);
      const drawn = Math.pow(pull, 1.6);
      drawBedroom({view: "room"}, {...ctx, breath: -pull * 1.1}, {pull, lift: smooth(0, 1.5, passed) * 0.5, floorLift: 0.1 + pull * 0.35, boards: passed * 9});
      const back = bedroom.back;
      back.living.uHole.value.set(0, 2.7 * smooth(0.05, 0.75, pull), 2.5, -1);
      back.traverse((part) => { if (part.isInstancedMesh) part.visible = false; });
      const [, left, right] = bedroom.walls;
      left.position.x = -ROOM.wide / 2 + drawn * 1.5;
      left.rotation.y = Math.PI / 2 - drawn * 0.32;
      right.position.x = ROOM.wide / 2 - drawn * 1.5;
      right.rotation.y = -Math.PI / 2 + drawn * 0.32;
      bedroom.movers.forEach((thing, number) => {
        const own = Math.pow(clamp(pull * 1.35 - number * 0.09), 2);
        thing.position.set(mix(thing.home.x, thing.home.x * 0.15, own), thing.home.y + own * (1.2 + number * 0.25), mix(thing.home.z, -2.5, own));
        thing.rotation.set(-own * (0.6 + number * 0.2), thing.home.turn + own * (number % 2 ? 1.4 : -1.1), own * (number % 2 ? -0.8 : 0.9));
        thing.scale.setScalar(1 - own * 0.35);
      });
      const chandelier = bedroom.things.chandelier;
      chandelier.position.set(0, ROOM.high - 1.45 - drawn * 1.0, mix(4.3, 0.6, drawn));
      chandelier.rotation.x = pull * 1.2;
      for (const name of ["painting", "clock", "mirror"]) {
        const thing = bedroom.things[name];
        thing.position.lerp(new THREE.Vector3(0, 2.5, -1), drawn);
        thing.rotation.z = drawn * 4;
        thing.scale.setScalar(1 - drawn * 0.7);
      }
      throat.group.visible = true;
      const mouth = throat.way(0);
      throat.group.position.set(-mouth.x, 2.5 - mouth.y, -0.7);
      throat.set(t, 0);
      look([mix(0.9, 0, pull), mix(2.5, 2.45, pull), mix(9.1, 5.2, drawn)], [0, 2.4, 0], mix(46, 72, pull));
      high.intensity *= 1 + pull;
      house.uPipe.value = 0.05;
    } else if (passed < out) {
      const share = (passed - through) / (out - through);
      const gone = Math.pow(share, 1.35) * 66 + share * 6;
      show(throat.group);
      throat.group.position.set(0, 0, 0);
      throat.set(t, gone);
      const here = throat.way(-gone), ahead = throat.way(-gone - 9);
      const roll = passed * 0.9;
      look([here.x + Math.sin(roll) * 0.5, here.y - 0.2, -gone], [ahead.x, ahead.y, -gone - 9], 74 + share * 10, [Math.sin(roll * 0.7) * 0.5, 1, 0]);
      light({fog: [0x2a0c10, 8, 46], moonPower: 0.6, top: [[here.x, here.y + 2, -gone - 2], [here.x, here.y, -gone - 9], 60 * (1 + beat.hit)], topReach: 26,
        lamp: [[here.x, here.y, -gone - 7], 30 * (1 + beat.hit * 2), 0xffa050], room: [[here.x - 1.5, here.y - 1, -gone - 18], 80], cool: [[ahead.x, ahead.y + 1.5, -gone - 32], 160], reach: 30, hemiPower: 0.9});
    } else {
      const share = clamp((passed - out) / (long - out));
      show(hall.group);
      hall.set(t, beat.hit);
      const blown = 1 - Math.pow(1 - share, 2.6);
      look([mix(0, 9, blown), mix(3.4, 17, blown), mix(-52, 6, blown)], [mix(0, -2, blown), mix(17, 9, blown), -70], mix(84, 66, share), [Math.sin((1 - blown) * 2.2) * 0.6, 1, 0]);
      light({fog: [0x1a2448, 40, 170], moonAt: [-14, 30, -10], moonTo: [6, 0, -50], moonPower: 3.0 + now.kick, top: [[0, 26, -30], [0, 0, -34], 500 * (1 + beat.hit * 0.6)], topReach: 90,
        lamp: [[0, 5, -22], 110 * (1 + beat.hit), 0xffa24a], room: [[12, 14, -55], 900 * (1 + beat.hit * 0.5)], cool: [[-12, 20, -20], 900], reach: 110, sky: 0x88a0e8, ground: 0x6a3018, hemiPower: 1.15});
    }
    stage.bloom.strength = 0.22 + 0.2 * now.kick;
  }

  // 2. The pattern bursts out of every wall: a jungle of wallpaper that beats as one heart
  function drawBloom(event, ctx) {
    const {t, beat, now} = ctx;
    const passed = t - event.from;
    const long = event.to - event.from;
    const burst = 1.5;
    if (passed < burst) {
      const share = passed / burst;
      drawBedroom({view: "room"}, {...ctx, breath: Math.sin(share * Math.PI) * 1.3}, {lift: share * share * 1.1, deepOut: 7, look: 1});
      look([mix(0.8, 0.2, share), 2.6, mix(9.1, 6.4, share * share)], [-0.2, 2.6, 0], mix(52, 70, share));
      return;
    }
    const grown = passed - burst;
    const rest = long - burst;
    show(jungle.group);
    const shot = Math.min(3, Math.floor(grown / (rest / 4)));
    const share = (grown - shot * rest / 4) / (rest / 4);
    const view = jungleShot(shot, share);
    look(view.from, view.to, view.fov, view.up);
    jungle.set(t, grown + 1.1, beat.hit, camera.position, {shot, aspect: camera.aspect, widen: isTall ? 1.45 : 1});       // it has already begun to grow as the walls go
    light({fog: [0x06231c, 22, 110], moonColour: 0x8ff0c0, moonPower: 1.9, moonAt: [-14, 20, 10], moonTo: [0, 0, 0], top: [[10, 22, 14], [0, 4, 0], 420 * (1 + beat.hit * 0.8)], topReach: 70,
      lamp: [[0, 6, 5], 40 * (1 + beat.hit * 2.5), 0xff3a20], room: [[14, 8, -10], 380 * (1 + beat.hit * 0.8)], cool: [[-16, 2, 8], 420], reach: 60, sky: 0xa0e8b8, ground: 0x6a1418, hemiPower: 0.85});
    stage.bloom.strength = 0.13 + 0.16 * now.kick;
  }

  // 3. The house folds like a paper house: room after room, each in another paper, down to a small thing on the bed's cover
  function drawFold(event, ctx) {
    const {t, beat, now} = ctx;
    const passed = t - event.from;
    const long = event.to - event.from;
    const home = long - 2.6;
    if (passed >= home) {
      const share = (passed - home) / (long - home);
      drawBedroom({view: "room"}, ctx, {guest: "", lift: 0, look: 0, stir: null, floorLift: 0});
      toyHouse.visible = true;
      toyHouse.scale.setScalar(1 + 0.12 * beat.hit);
      look([mix(0.55, 1.7, share), mix(2.05, 2.5, share), mix(4.2, 7.6, share)], [mix(-0.3, -0.3, share), mix(1.25, 1.8, share), mix(2.55, 1.6, share)], mix(38, 46, share));
      return;
    }
    show(fold.group);
    const step = clamp((passed - 0.1) / ((home - 1.5) / 3.1), 0, 3.05);
    const gather = smooth(home - 1.6, home - 0.15, passed);
    fold.set(t, step, gather, beat.hit);
    const turn = 0.45 + passed * 0.17 + 0.4 * smooth(0, 1.4, passed);
    // the eye goes up first, over the walls, and only then out
    const climb = smooth(0.2, 1.5, passed);
    const rise = smooth(0.9, 2.8, passed) * (1 - gather * 0.2);
    // three ways of seeing it: from inside, from above and turning, and low beside the standing sheets
    const low = smooth(5.6, 5.8, passed) * (1 - smooth(7.6, 7.8, passed));
    const far = mix(mix(3.6, 13.5, rise), 18.5, low);
    look([Math.sin(turn) * far, mix(mix(2.7, 10.5, climb), 8.6, low), Math.cos(turn) * far - 0.4], [0, mix(mix(1.7, 0.9, climb), 2.2, low), -0.6], isTall ? 58 : 54);
    light({fog: [0x141034, 24, 80], moonAt: [-9, 14, 6], moonTo: [0, 0, 0], moonPower: 2.3, top: [[3, 12, 4], [0, 0, 0], 110 * (1 + beat.hit * 0.7)], topReach: 40,
      lamp: [[2.1, 1.7, -0.7], 4 * (1 + beat.hit), 0xffa24a], room: [[5, 5, 5], 36 * (1 + beat.hit)], cool: [[-7, 6, 2], 100], reach: 34, sky: 0x8c90e0, hemiPower: 0.85});
    stage.bloom.strength = 0.2 + 0.14 * now.kick;
  }
  const events = {inhale: drawInhale, bloom: drawBloom, fold: drawFold};

  function draw(t, now) {
    const beat = beatAt(t);
    const entry = timeline.findLast((one) => one.from <= t) ?? timeline[0];
    const long = entry.to - entry.from;
    const ctx = {t, now, beat, age: t - entry.from, long, share: clamp((t - entry.from) / long), breath: breathAt(t)};
    camera.up.set(0, 1, 0);
    // (the quiet parts have low bands: lifted, so the stripes are read there too)
    house.uBands.value.set(Array.from(now.bands, (band) => Math.min(1, Math.pow(Math.max(0, band), 0.62))));
    house.uNight.value = 0;                                  // only the first room's paper is changed by the night
    house.uBreath.value = ctx.breath;
    house.uGlow.value = 0.55 + now.kick * 0.55 + 0.5 * smooth(30, 40, t) * (1 - smooth(62, 64, t));
    house.uPeel.value = 0;

    stage.bloom.strength = 0.18 + 0.14 * now.kick;
    if (entry.view === "event") events[entry.event.kind](entry.event, ctx);
    else if (roomViews[entry.view]) drawRoom(entry, ctx);
    else drawBedroom(entry, ctx);

    // the picture kicks in on each beat, and shakes in an event
    camera.fov *= 1 - beat.hit * (entry.event ? 0.05 : 0.028) * smooth(20, 30, t);
    if (entry.event) camera.rotateZ(Math.sin(t * 37) * 0.01 * now.kick);
    stage.render(t, now.snare * 0.22 + (entry.event ? now.kick * 0.4 : 0));
  }

  return {draw, facts: () => ({
    events: eventList.map((event) => ({kind: event.kind, from: +event.from.toFixed(2), to: +event.to.toFixed(2)})),
    program: timeline.map((entry) => `${entry.from.toFixed(1)} ${entry.event ? entry.event.kind.toUpperCase() : entry.view}${entry.guest ? "+" + entry.guest : ""}`),
  })};
}
