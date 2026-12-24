// A city of raw concrete, and a wild garden under it that breaks through on the beat. Every kick heaves the street from under one
// crossing; on chosen strong beats a patch of it breaks open and a giant thistle stands up; cracks jump on slab by slab; vines, fern,
// poppies and foxglove take the grey city, and what is broken or grown stays. The long house at the end is the equalizer.
import * as THREE from "three";
import {buildBreak} from "../kit/concrete-break.js";
import {buildCity} from "../kit/concrete-city.js";
import {buildDust} from "../kit/concrete-dust.js";
import {buildCarpet, buildUproot} from "../kit/concrete-events.js";
import {buildPour} from "../kit/concrete-pour.js";
import {buildShoot} from "../kit/concrete-shoot.js";
import {buildCracks, buildGrowth, buildRootBreak} from "../kit/concrete-growth.js";
import {buildGuests, buildNameWall} from "../kit/concrete-guests.js";
import {buildUnder} from "../kit/concrete-under.js";
import {buildThistleKind} from "../kit/concrete-plants.js";
import {buildStone} from "../kit/concrete-stone.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const COLUMNS = 64;
const VIEW_BEATS = 16;
// The light of each part of the song: [from second, sky low, sky high, sun, its power, sun height, fog, fog thickness, sky light,
// rain, flower light, colour of the sky light (it fills the shadows), colour thrown up from the ground, wetness of the street]
const SKIES = [
  [0, 0xb8c0ca, 0x5a6882, 0xdce6f4, 2.3, 34, 0x8e96a4, 0.0085, 1.5, 1, 0.08, 0xc8d6ee, 0x76767c, 1],
  [28, 0xd4e8fa, 0x2c68c8, 0xfff0d8, 4.8, 54, 0xb8cce6, 0.0022, 1.25, 0, 0.1, 0xa6c8ff, 0x8c8478, 0.55],
  // Evening: gold only where the sun falls; the shade is blue, so stone stays grey and leaves green
  [88, 0xd8c8cc, 0x3562b0, 0xffca8c, 4.6, 22, 0x808cb4, 0.0028, 1.75, 0, 0.16, 0x7ea2ff, 0x525a72, 0.7],
  [143, 0x5a50b8, 0x0e163c, 0xc0d0ff, 3, 36, 0x2a3470, 0.004, 1.6, 0, 1.1, 0x8a9cf0, 0x56506c, 0.75],
  [167.5, 0xffdcba, 0x6490dc, 0xffd8a8, 4, 22, 0xc0b8bc, 0.0035, 1.35, 0, 0.1, 0xaecaff, 0x827870, 0.85],
];
// How far the garden has taken the city, by the second
const GROWTH = [[0, 0], [19, 0.02], [30, 0.12], [75, 0.45], [90, 0.52], [130, 0.74], [145, 0.82], [166, 1], [999, 1]];
// Where the street breaks open, and about when
const SITES = [[21, -3.5, 2, 6.5], [32, 4, -13, 8], [41, -5, -26, 9], [53, 3, 8, 6], [64, -2, -44, 11], [93, 5, -33, 10], [106, -5.5, -8, 8.5], [119, 1.5, -58, 12], [150, -1, -17, 11]];

export function buildConcrete({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 46, glow: 0.28, glowRadius: 0.4, glowFrom: 0.92, tallWider: 1.35, contrast: 0.14, contactShade: 0.8});
  const {scene, camera, isTall} = stage;
  const seed = Math.floor(random() * 1e6);
  const pulseList = song.buildPulse();
  const beatsAt = (t) => {
    const number = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const from = pulseList[number].t, to = pulseList[number + 1]?.t ?? from + 0.41;
    return number + clamp((t - from) / (to - from), -1, 1);
  };
  const timeOf = (beat) => pulseList[clamp(Math.round(beat), 0, pulseList.length - 1)].t;
  const nearBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), 0);

  const stone = buildStone(buildRandom(seed + 1));
  const thistleOf = buildThistleKind(buildRandom(seed + 2));
  const city = buildCity({stone, random: buildRandom(seed + 3), keepClear: [...SITES.map(([, x, z]) => [x, z, 6]), [2.5, 14, 3.9]]});
  const growth = buildGrowth({city, random: buildRandom(seed + 4)});
  scene.add(city.group, growth);

  // The breaks
  const lid = stone.make("asphalt", {scale: 8, depth: 0.9, rough: 0.8, pieces: true, wet: true});
  const torn = stone.make("slab", {tone: 0xe6e0d6, scale: 2.5, depth: 2.4, rough: 1});
  const soil = stone.make("earth", {scale: 4, depth: 2});
  const sites = SITES.map(([about, x, z, high], number) => {
    const time = nearBeat(about);
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const patch = buildBreak({wide: 9.6, deep: 9.6, count: 40, reach: 4.1, lidMaterial: lid, tornMaterial: torn, random: buildRandom(seed + 20 + number)});
    const pit = new THREE.Mesh(new THREE.CircleGeometry(5.6, 32).rotateX(-Math.PI / 2).translate(0, -1.5, 0), soil);
    pit.receiveShadow = true;
    const thistle = thistleOf(high);
    const tip = buildShoot();
    group.add(patch, pit, thistle, tip);
    scene.add(group);
    // A little smaller than the slab, so no seam of sky shows round it
    stone.street.holes.value[number].set(x, z, 4.76, time);
    return {time, x, z, high, group, patch, thistle, tip};
  });
  // A warm green light under the slabs, so what comes out of them reads against the dark of the pit
  const glow = new THREE.PointLight(0xe4ffb0, 0, 18, 1.4);
  scene.add(glow);
  const dust = buildDust(buildRandom(seed + 15));
  scene.add(dust);

  // Cracks: from each site a run that jumps on by one slab on every fourth strong beat after it
  const crackRandom = buildRandom(seed + 5);
  const runs = sites.flatMap((site) => [0.4, 2.5, 4.4].map((way, number) => {
    const first = Math.round(beatsAt(site.time)) + number * 2;
    return {x: site.x + Math.cos(way) * 4.6, z: site.z + Math.sin(way) * 4.6, way, times: Array.from({length: 7}, (_, step) => timeOf(first + step * 4))};
  }));
  const cracks = buildCracks(runs, crackRandom);
  scene.add(cracks);

  // The sky, its sun and the rain
  const skyUniforms = {low: {value: new THREE.Color()}, high: {value: new THREE.Color()}, sunWay: {value: new THREE.Vector3()}, sun: {value: new THREE.Color()}, now: {value: 0}};
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 40, 24), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 low, high, sun, sunWay; uniform float now; varying vec3 way;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 dir = normalize(way);
        vec3 colour = mix(low, high, smoothstep(0.0, 0.55, dir.y));
        vec2 at = dir.xz / (abs(dir.y) + 0.18) + vec2(now * 0.012, 0.0);
        float cloud = soft(at * 1.3) * 0.55 + soft(at * 3.1) * 0.3 + soft(at * 8.0) * 0.15;
        colour = mix(colour, low * 1.12 + sun * 0.12, smoothstep(0.45, 0.8, cloud) * smoothstep(0.02, 0.2, dir.y) * 0.8);
        float near = max(dot(dir, sunWay), 0.0);
        colour += sun * (pow(near, 600.0) * 1.3 + pow(near, 12.0) * 0.22);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  sky.frustumCulled = false;
  scene.add(sky);
  scene.fog = new THREE.FogExp2(0x808080, 0.006);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -40, right: 40, top: 45, bottom: -40, near: 1, far: 160});
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.07;
  const fill = new THREE.DirectionalLight(0x7a90ff, 1.1);
  fill.position.set(18, 12, -10);
  const hemi = new THREE.HemisphereLight(0xc4d0ec, 0x5a4638, 0.8);
  scene.add(sun, sun.target, fill, hemi);
  // What the glass and the dew mirror: the sky of each part, made once
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envList = SKIES.map(([, low, high, sunColour, power, height]) => {
    skyUniforms.low.value.set(low);
    skyUniforms.high.value.set(high);
    skyUniforms.sun.value.set(sunColour);
    skyUniforms.sunWay.value.set(-0.7, height / 40, 0.4).normalize();
    const mirrored = new THREE.Scene();
    mirrored.add(sky.clone());
    return pmrem.fromScene(mirrored, 0, 1, 1000).texture;
  });

  const rainRandom = buildRandom(seed + 6);
  const DROPS = 2400;
  const drops = Array.from({length: DROPS}, () => [rainRandom() * 40 - 20, rainRandom() * 30, rainRandom() * 40 - 20, 26 + rainRandom() * 14]);
  const rain = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 3), new THREE.MeshBasicMaterial({color: 0xcdd8ea, transparent: true, opacity: 0.35, depthWrite: false}), DROPS);
  rain.frustumCulled = false;
  scene.add(rain);

  // The ground cut open stands far to the side, with towers of the city above it
  const under = buildUnder({stone, random: buildRandom(seed + 7)});
  under.position.x = 600;
  city.towers.slice(0, 7).forEach((tower, number) => {
    const copy = tower.group.clone();
    copy.position.set(-34 + number * 11.5, 0, -15 - (number % 3) * 5);
    copy.rotation.y = -Math.PI / 2;
    under.add(copy);
  });
  scene.add(under);
  const guests = buildGuests(buildRandom(seed + 8));
  const nameWall = buildNameWall({stone, random: buildRandom(seed + 9)});
  nameWall.position.set(-9.3, 0.25, -5.5 - 14);
  nameWall.rotation.y = 0.62;
  scene.add(guests, nameWall);
  // The first drop: one small shoot in a crack, with a drop of rain on it
  const sprout = new THREE.Group();
  sprout.position.set(2.5, 0, 14);
  const shoot = thistleOf(1.5);
  const rainDrop = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 18), new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0, metalness: 0, transmission: 1, thickness: 0.14, ior: 1.33, envMapIntensity: 2}));
  sprout.add(shoot, rainDrop);
  sprout.add(buildCracks([{x: 0, z: 0, way: 0.3, times: [0, 0, 0]}, {x: 0, z: 0, way: 3.4, times: [0, 0, 0]}], buildRandom(seed + 10)));
  sprout.children.at(-1).position.y = -0.22;
  scene.add(sprout);

  // The three great things, at the loudest free places of the song, their order by chance
  const loudOf = (from, to) => {
    let sum = 0, count = 0;
    for (let t = from; t < to; t += 0.25) { sum += song.read(song.loudness, t); count += 1; }
    return sum / count;
  };
  const windows = [];
  for (let beat = 0; beat + 26 < pulseList.length; beat += 2) {
    const from = timeOf(beat), to = timeOf(beat + 26);
    windows.push({from, to, loud: loudOf(from, to)});
  }
  windows.sort((one, two) => two.loud - one.loud);
  const picked = [];
  for (const window of windows) {
    if (picked.length === 3) break;
    if (window.from > 29 && window.to < song.seconds - 4 && picked.every((other) => window.from > other.to + 14 || window.to < other.from - 14)) picked.push(window);
  }
  picked.sort((one, two) => one.from - two.from);
  const names = ["pour", "uproot", "carpet"].map((name) => [random(), name]).sort().map(([, name]) => name);
  const events = picked.map((window, number) => ({...window, name: names[number]}));
  const pour = buildPour({stone, random: buildRandom(seed + 11)});
  const uproot = buildUproot({stone, random: buildRandom(seed + 12)});
  const carpet = buildCarpet({stone, random: buildRandom(seed + 13)});
  scene.add(pour, uproot, carpet);
  // The tall tower among low neighbours, built for this
  const taken = city.tallTower;
  // The street tears open round its foot
  const uprooting = events.find((event) => event.name === "uproot");
  stone.street.holes.value[9].set(taken.x, taken.z, 6.9, uprooting.from);

  const matrix = new THREE.Matrix4(), eye = new THREE.Vector3(), look = new THREE.Vector3(), sunOff = new THREE.Vector3(), other = new THREE.Color(), spot = new THREE.Vector3();
  const growthAt = (t) => {
    const next = GROWTH.findIndex(([at]) => at > t);
    const [a, from] = GROWTH[next - 1] ?? GROWTH[0], [b, to] = GROWTH[next] ?? GROWTH.at(-1);
    return mix(from, to, clamp((t - a) / (b - a)));
  };

  // The views between the breaks, and the breaks themselves seen close
  const KINDS = ["avenue", "between", "cut", "down", "house", "sign", "crack", "tunnel", "square", "shoot"];
  const shotList = [{from: 0, kind: "avenue"}];
  for (let beat = VIEW_BEATS, number = 0; beat < pulseList.length; beat += VIEW_BEATS, number += 1) shotList.push({from: timeOf(beat), kind: KINDS[(number + 1) % KINDS.length]});
  const breakViews = ["near", "low", "high"];
  // What is fixed: the breaks seen close, the two drops, the events and the quiet end
  const fixed = [...sites.map((site, number) => ({from: site.time - 1.2, until: site.time + 4.6, kind: breakViews[number % 3], site})),
                 {from: nearBeat(80), until: nearBeat(86), kind: "sprout"}, {from: nearBeat(130), until: nearBeat(141), kind: "dark"},
                 {from: nearBeat(167.5), until: song.seconds + 1, kind: "morning"}]
    .filter((one) => one.kind === "sprout" || one.kind === "dark" || !events.some((event) => one.from < event.to + 0.5 && one.until > event.from - 0.5))
    .concat(events.map((event) => ({from: event.from, until: event.to, kind: event.name, event})));
  const isTaken = (t) => fixed.some((one) => t > one.from - 2.2 && t < one.until - 0.01);
  const shots = shotList.filter((shot) => !isTaken(shot.from))
    .concat(fixed, fixed.filter((one) => one.until < song.seconds && !fixed.some((two) => Math.abs(two.from - one.until) < 2.5)).map((one, number) => ({from: one.until, kind: ["avenue", "between", "house", "down"][number % 4]})))
    .sort((one, two) => one.from - two.from);
  // One guest a view at most, in the views that have room for one
  const HOSTS = {avenue: ["swifts", "bus", "fox"], between: ["swifts"], square: ["fox", "snail"], house: ["swifts"], down: ["fox", "bus"], morning: ["fox"]};
  shots.forEach((shot, number) => {
    shot.to = shots[number + 1]?.from ?? song.seconds;
    shot.turn = random() < 0.5 ? -1 : 1;
    const hosts = HOSTS[shot.kind];
    if (hosts && (shot.kind === "morning" || random() < 0.7)) shot.guest = hosts[Math.floor(random() * hosts.length)];
  });
  // The first low and high views at a break would show much bare road: a root has broken through before the eye there,
  // outside the hole the break tears, and it stays
  const dressings = shots.filter((shot) => shot.site && (shot.kind === "high" || shot.kind === "low")).map((shot, number) => {
    const way = shot.turn * (shot.kind === "high" ? 0.7 : 0.18);
    const piece = buildRootBreak({stone, random: buildRandom(seed + 20 + number)});
    const aside = shot.turn * 0.9;
    piece.position.set(shot.site.x + Math.sin(way) * 5.7 + Math.cos(way) * aside, 0.02, shot.site.z + Math.cos(way) * 5.7 - Math.sin(way) * aside);
    piece.rotation.y = way;
    scene.add(piece);
    return {piece, from: shot.from};
  });

  const VIEWS = {
    avenue: (u, shot) => { eye.set(shot.turn * (4 - u * 2), 3.2 + u * 3, 40 - u * 16); look.set(0, 9, -55); return 48; },
    house: (u, shot) => { eye.set(shot.turn * mix(-10, 8, u), mix(8, 13, u), mix(-58, -50, u)); look.set(shot.turn * mix(-5, 5, u), 14, city.houseZ); return 52; },
    between: (u, shot) => { eye.set(shot.turn * (-6 + u * 3), 2.2 + u * 5, mix(18, 2, u) - 8); look.set(shot.turn * 16, 12 + u * 6, -30); return 62; },
    down: (u, shot) => { eye.set(shot.turn * 2, mix(24, 18, u), -10 - u * 8 + 4);look.set(0, 0, -10 - u * 8); camera.up.set(Math.sin(u * 0.7 * shot.turn), 0, -Math.cos(u * 0.7 * shot.turn)); return 50; },
    square: (u) => { eye.set(-4 - u * 5, 6.5 - u * 2, -4 - u * 8); look.set(-23, 3.5, -27); return 50; },
    crack: (u, shot, t) => {
      const site = sites.findLast((one) => one.time < t) ?? sites[0];
      const way = 2.5;
      const far = 4.6 + u * 16;
      eye.set(site.x + Math.cos(way) * (far - 4) + shot.turn * 1.4, 2.2, site.z + Math.sin(way) * (far - 4));
      look.set(site.x + Math.cos(way) * (far + 6), 0.4, site.z + Math.sin(way) * (far + 6));
      return 56;
    },
    shoot: (u, shot, t) => {
      const site = sites.findLast((one) => one.time < t) ?? sites[0];
      const angle = shot.turn * (0.5 + u * 0.8);
      const grown = smooth(site.time, site.time + 4, t);
      eye.set(site.x + Math.sin(angle) * 9, mix(3, site.high * 0.9, u), site.z + Math.cos(angle) * 9);
      look.set(site.x, mix(1.5, site.high * 0.62, grown), site.z);
      return 50;
    },
    sign: (u) => { eye.set(mix(-3.2, -4.4, u), mix(2.1, 2.9, u), mix(-13, -13.8, u)); look.set(-9.3, 1.8, -19.5); return isTall ? 56 : 46; },
    cut: (u, shot) => {
      // From the deep of the cut ground up through the street
      const rise = smooth(0.15, 0.95, u);
      eye.set(600 + shot.turn * (-7 + u * 8), mix(-22, 6, rise), mix(34, 40, u));
      look.set(600 + shot.turn * u * 3, mix(-15, 0, rise), 0);
      return 48;
    },
    tunnel: (u) => { const floor = under.tunnel.floor; eye.set(600 - 16 + u * 14, floor + 3, 9 - u * 2); look.set(600 + 6 + u * 8, floor + 2.6, -5); return 58; },
    dark: (u) => { const floor = under.tunnel.floor; eye.set(600 - 9 + u * 7, floor + 2.6 + u * 3.4, mix(8, 15, u)); look.set(600 + u * 3, floor + 4 + u * 4, -3); return 58; },
    sprout: (u, shot, t) => {
      const pulse = Math.exp(-(t - timeOf(Math.floor(beatsAt(t)))) * 6);
      eye.set(2.5 + mix(1.5, 0.95, u), mix(1.1, 1.45, u) + pulse * 0.02, 14 + mix(2.4, 1.6, u));
      look.set(2.5, 0.72 + u * 0.18, 14);
      return isTall ? 30 : 34;
    },
    morning: (u) => { eye.set(2 - u * 2, 2.4 + u * 5, 2 + u * 9); look.set(-1, 4 + u * 5, -30); return 52; },
    pour: (u, shot) => {
      const front = shot.front ?? -40;
      // First the eye stands past the thistles, so the wave rises whole with one of them at the side
      if (u < 0.28) { const v = u / 0.28; eye.set(8, mix(6, 7.5, v), mix(-13, -17, v)); look.set(0, mix(9, 12, v), front); return 66; }
      if (u < 0.44) { eye.set(shot.turn * 5,mix(4, 2.2, u / 0.44), mix(20, 12, u / 0.44)); look.set(0, mix(8, 13, u / 0.44), front); return 66; }
      // Over the thistles that still stand before the wave, so the crack is seen from foot to crest
      if (u < 0.66) { const v = (u - 0.44) / 0.22; eye.set(shot.turn * mix(9, -6, v), mix(19, 14, v), mix(19, 14, v)); look.set(0, 8, front); return 58; }
      const v = (u - 0.66) / 0.34;
      // It stays short of the bridge behind it
      eye.set(shot.turn * mix(-6, -10, v), mix(14, 15.5, v), mix(16, 22, v));
      look.set(0, mix(8, 10, v), front);
      return 66;
    },
    uproot: (u) => {
      const lift = uproot.lift ?? 6;
      // Three places of the eye, one gliding into the next: at the torn foot, climbing along the root, and far back for the whole
      const climb = smooth(0.2, 0.42, u), back = smooth(0.62, 0.86, u);
      const eyeX = mix(mix(-22, -19, climb), -25, back), eyeZ = mix(mix(3, 13, climb), 40, back);
      // High at first, over the thistles, so the ground is seen to tear open
      eye.set(taken.x + taken.side * eyeX, mix(mix(25, lift * 0.62 + 3, climb), 17, back), taken.z + eyeZ);
      look.set(taken.x - taken.side * 2, mix(mix(2 + lift * 0.4, lift - 7, climb), lift * 0.72 + 7, back), taken.z);
      return mix(mix(60, 64, climb), 62, back);
    },
    carpet: (u, shot) => {
      const {edge = 52} = shot;
      // First before the roll, as the street rears up toward the eye; then up and over it, to see the field it has laid bare
      const over = smooth(0.48, 0.66, u);
      // It never rises into the bridges, so the whole roll is seen under them
      // First beside one end of the roll, where its spiral is read and the flat road runs into it
      const aside = 1 - smooth(0.27, 0.46, u);
      const front = mix(mix(9, 11, smooth(0, 0.46, u)), 13.5, over) + Math.sin(Math.PI * over) * 4;
      eye.set(shot.turn * mix(mix(mix(10, 8, u), -10.6, over), 12.6, aside), mix(front, 5.2, aside), edge + mix(mix(mix(-24, -28, u), 32, over), isTall ? -16 : -11, aside));
      look.set(shot.turn * 2.5 * aside, mix(mix(mix(4, 6, u), 2.5, over), 2.8, aside), edge + mix(mix(2, -18, over), -0.5, aside));
      return mix(58, 62, over);
    },
    // Close and low while the slab gives way, then back and up as the thistle stands
    near: (u, shot) => { const {site} = shot, a = shot.turn * (0.4 + u * 0.4), back = smooth(0.5, 0.95, u), away = 7.5 + back * 8; eye.set(site.x + Math.sin(a) * away, 2.5 + back * 4.5, site.z + Math.cos(a) * away); look.set(site.x, mix(0.7, site.high * 0.5, smooth(0.45, 0.9, u)), site.z); return 50; },
    low: (u, shot) => { const {site} = shot, a = shot.turn * (0.3 - u * 0.5); eye.set(site.x + Math.sin(a) * (10 + u * 4), 1.3 + u, site.z + Math.cos(a) * (10 + u * 4)); look.set(site.x, mix(1.2, site.high * 0.62, smooth(0.2, 0.85, u)), site.z); return 54; },
    high: (u, shot) => { const {site} = shot, a = shot.turn * (0.9 - u * 0.4); eye.set(site.x + Math.sin(a) * (8 + u * 7), 6 + u * 2, site.z + Math.cos(a) * (8 + u * 7)); look.set(site.x, mix(0, site.high * 0.45, smooth(0.25, 0.85, u)), site.z); return 50; },
  };

  const levels = new Float32Array(COLUMNS);
  const pose = (t) => {
    const moment = song.at(t);
    const beats = beatsAt(t);
    const last = timeOf(Math.floor(beats));
    const age = Math.max(0, t - last);
    const beat = Math.exp(-age * 7) * (0.35 + 0.65 * (pulseList[clamp(Math.floor(beats), 0, pulseList.length - 1)].s));
    const grown = growthAt(t);

    // 1. The light of this part
    let part = 0;
    while (part + 1 < SKIES.length && t >= SKIES[part + 1][0]) part += 1;
    const now = SKIES[part], then = SKIES[Math.max(0, part - 1)];
    const turned = part ? smooth(now[0], now[0] + 2.5, t) : 1;
    const blend = (target, place) => target.set(then[place]).lerp(other.set(now[place]), turned);
    const value = (place) => mix(then[place], now[place], turned);
    blend(skyUniforms.low.value, 1);
    blend(skyUniforms.high.value, 2);
    blend(skyUniforms.sun.value, 3);
    blend(sun.color, 3);
    sun.intensity = value(4) * (1 + beat * 0.08);
    blend(scene.fog.color, 6);
    scene.fog.density = value(7);
    hemi.intensity = value(8);
    blend(hemi.color, 11);
    blend(hemi.groundColor, 12);
    stone.street.wet.value = value(13);
    skyUniforms.now.value = t;
    scene.environment = envList[turned > 0.5 ? part : Math.max(0, part - 1)];
    // The evening's mirrored horizon would gild every shaded wall, so it is held back then
    scene.environmentIntensity = 0.85 - 0.35 * smooth(87, 90, t) * (1 - smooth(142, 145, t));

    // 2. The camera
    const shot = shots.findLast((item) => item.from <= t) ?? shots[0];
    const u = clamp((t - shot.from) / Math.max(1, shot.to - shot.from));
    camera.up.set(0, 1, 0);

    // The great things first: the camera of the wave asks where it stands
    const event = shot.event;
    const eventShare = event ? clamp((t - event.from) / (event.to - event.from)) : 0;
    let eventShake = 0;
    pour.visible = event?.name === "pour";
    uproot.visible = event?.name === "uproot";
    carpet.visible = event?.name === "carpet";
    city.floor.visible = city.streetLamps.visible = !carpet.visible;
    for (const {piece, from} of dressings) piece.visible = t >= from && !carpet.visible;
    for (const part of city.house) part.visible = !carpet.visible;
    taken.group.position.set(taken.x, 0, taken.z);
    taken.group.rotation.set(0, taken.side > 0 ? Math.PI : 0, 0, "XYZ");
    if (pour.visible) { const state = pour.show(t, eventShare, beat); shot.front = state.front; eventShake = state.shake; }
    if (uproot.visible) { const state = uproot.show(t, eventShare, beat, taken); uproot.lift = state.lift; eventShake = state.shake; }
    if (carpet.visible) { const state = carpet.show(t, eventShare, beat, shot.turn); shot.edge = state.edge; eventShake = state.shake; }

    const fov = VIEWS[shot.kind](u, shot, t);
    const isBelow = shot.kind === "cut" || shot.kind === "tunnel" || shot.kind === "dark";
    // The eye keeps clear of what has grown: it moves round a thistle and climbs over a great root
    if (!isBelow && !event && shot.kind !== "sprout") {
      for (const site of sites) {
        const out = smooth(site.time, site.time + 3, t);
        const away = Math.hypot(eye.x - site.x, eye.z - site.z), room = site.high * 0.65 + 2.5;
        if (out <= 0 || away < 0.01) continue;
        const wanted = (away + room + Math.sqrt((away - room) ** 2 + 1)) / 2;
        const push = ((wanted - away) / away) * out;
        eye.x += (eye.x - site.x) * push;
        eye.z += (eye.z - site.z) * push;
      }
      let lift = 0;
      for (const spot of growth.userData.rootSpots) {
        const near = 1 - smooth(3.5, 7, Math.hypot(eye.x - spot.x, eye.z - spot.z));
        lift = Math.max(lift, (spot.y + 4 - eye.y) * near * smooth(spot.born - 0.04, spot.born, grown));
      }
      eye.y += lift;
    }
    // The eye stays in the street: beside it stand the towers
    if (!isBelow && !event) {
      eye.x = clamp(eye.x, -12.2, 12.2);
      eye.z = Math.max(eye.z, city.houseZ + 16);
    }
    const shake = shot.kind === "sprout" ? 0 : eventShake + moment.kick * 0.08 + sites.reduce((most, site) => Math.max(most, t >= site.time ? Math.exp(-((t - site.time - 1.2) ** 2) * 3) : 0), 0) * 0.22;
    eye.x += Math.sin(t * 57) * shake;
    eye.y += Math.sin(t * 71 + 1) * shake;
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.fov = fov * (1 - beat * 0.02);

    const height = value(5);
    skyUniforms.sunWay.value.set(-0.7, height / 40, -0.35).normalize();
    sun.target.position.set(look.x, 0, (look.z + eye.z) / 2);
    // In the evening the sun stands further to the side, so half of every house is in blue shade
    const sideways = smooth(87, 90, t) * (1 - smooth(142, 145, t));
    sun.position.copy(sun.target.position).add(sunOff.set(mix(-26, -38, sideways), height, mix(30, 12, sideways)));
    sky.position.copy(eye);

    // 3. The street: the wave of the last kick from under a crossing, the glow in its cracks
    stone.street.waveAge.value = age;
    stone.street.waveHigh.value = beat * 0.42 * (0.4 + moment.kick);
    stone.street.shine.value = beat * (0.6 + moment.bass);
    stone.street.waveFrom.value.set(0, -10);
    stone.street.now.value = t;
    dust.visible = !isBelow && !carpet.visible;
    if (dust.visible) dust.show(t, {age, strength: clamp((0.35 + 0.65 * pulseList[clamp(Math.floor(beats), 0, pulseList.length - 1)].s) * (0.4 + moment.kick)), eye, evening: smooth(88, 91, t) * (1 - smooth(142, 145, t))});
    cracks.show(t, 0.12 + beat * 0.8 + value(10) * 0.4);

    // 4. What breaks and what grows
    let newest = null;
    for (const site of sites) {
      const since = t - site.time;
      site.group.visible = since >= 0 && !carpet.visible;
      if (since < 0) continue;
      // Shown again each frame: the wave of another frame may have hidden it
      site.thistle.visible = true;
      site.patch.show(clamp(since / 2.6), beat * 0.12);
      // First the slab gives way; a green tip comes up and uncurls; only then the thistle swells out of it
      const swell = smooth(3.3, 5.6, since);
      site.thistle.show(swell * 0.75 + smooth(5.6, 40, since) * 0.25, t, beat);
      site.tip.show(smooth(1.1, 2.7, since) * (1 - smooth(4.1, 5, since)), smooth(2.1, 3.9, since), site.high * 0.42, t);
      if (!newest || site.time > newest.time) newest = site;
    }
    glow.intensity = 0;
    if (newest) {
      glow.position.set(newest.x + 1.2, 1.1, newest.z + 1.6);
      // It fades once the thistle stands, or it glares off the wet road
      glow.intensity = (7 + beat * 3) * smooth(0.5, 1.2, t - newest.time) * (1 - smooth(5, 8, t - newest.time));
    }
    for (const material of [city.materials.wall, city.materials.wallWarm, city.materials.wallDark]) {
      // Moss climbs from the foot of each tower, and never takes all of it: the concrete stays seen
      material.userData.uniforms.mossReach.value = 4 + grown * 22;
      material.userData.uniforms.moss.value = 0.15 + grown * 0.45;
    }
    for (let column = 0; column < COLUMNS; column += 1) {
      const share = Math.abs((column / (COLUMNS - 1)) * 2 - 1);
      levels[column] = 0.05 + song.bandAt(t, share) ** 1.3 * (0.75 + grown * 0.35) + beat * 0.05;
    }
    const flowerLight = value(10);
    city.group.show(t, {levels, beat, sway: moment.kick, glow: 0.05 + flowerLight * 0.5});
    // Where the tower was torn out nothing stands again; while it goes, no great root arches before the eye
    const torn = t >= uprooting.from ? {x: taken.x, z: taken.z, radius: 13.5, open: uproot.visible ? 30 : 13.5} : null;
    const busAt = shot.guest === "bus" ? {x: -shot.turn * 5, z: 19} : null;
    growth.show(grown, t, {beat, glow: flowerLight, bass: moment.bass, torn, clear: busAt});

    cracks.visible = growth.visible = nameWall.visible = !carpet.visible;
    // The quiet drops and the dark
    sprout.visible = shot.kind === "sprout";
    if (sprout.visible) {
      const pulse = Math.exp(-(t - timeOf(Math.floor(beats))) * 6);
      shoot.show(0.5 + u * 0.3, t, pulse);
      rainDrop.position.set(0.12, 0.93 + u * 0.12 - Math.max(0, u - 0.8) * 1.6 + pulse * 0.02, 0.22);
      rainDrop.scale.set(1 - pulse * 0.06, 1 + pulse * 0.1, 1 - pulse * 0.06);
    }
    under.visible = isBelow;
    if (isBelow) {
      const isDark = shot.kind === "dark";
      under.show(t, {song, beat, shine: isDark ? 1.8 : 0.2, dark: isDark});
      if (isDark) {
        sun.intensity = 0.12;
        hemi.intensity = 0.16;
        scene.environmentIntensity = 0.1;
      }
    }
    fill.intensity = shot.kind === "dark" ? 0.15 : 1.1;
    // The great rolling street is lit as by a large moon, so it is seen at night
    if (carpet.visible) {
      sun.intensity *= 1.4;
      hemi.intensity *= 1.8;
    }
    // What the wave has passed over is gone under it
    for (const site of sites) site.thistle.visible &&= !(pour.visible && site.z < shot.front + 14) && !(uproot.visible && Math.hypot(site.x - taken.x, site.z - taken.z) < 34);
    // The last beat lifts the kerb
    if (shot.kind === "morning") stone.street.waveHigh.value = beat * 0.3 + Math.exp(-Math.max(0, t - nearBeat(169.6)) * 1.5) * (t >= nearBeat(169.6) ? 0.9 : 0);
    spot.set(0, 0, 0);
    if (shot.guest === "fox") spot.set(0, 0, look.z * 0.4 + eye.z * 0.6 - 4);
    if (shot.guest === "swifts") spot.set(0, 17, (look.z + eye.z) / 2 - 10);
    if (shot.guest === "snail") spot.set(shot.kind === "sign" ? -6.4 : -9, shot.kind === "sign" ? 0.2 : 1.2, shot.kind === "sign" ? -17.5 : -20);
    if (busAt) spot.set(busAt.x, 0.1, busAt.z);
    guests.show(t, carpet.visible || isBelow ? null : shot.guest, {since: t - shot.from, beat, at: spot});

    const wet = value(9);
    rain.visible = wet > 0.02 && !isBelow;
    if (rain.visible) {
      rain.material.opacity = 0.38 * wet;
      drops.forEach(([x, y, z, fall], number) => {
        const high = 30 - ((y + t * fall) % 30);
        // A drop just before the eye would be drawn as a long white line, so none falls there
        const isAtTheEye = Math.hypot(x, z - 8) < 7;
        rain.setMatrixAt(number, matrix.makeTranslation(eye.x + x, isAtTheEye ? -50 : high, eye.z + z - 8));
      });
      rain.instanceMatrix.needsUpdate = true;
    }
    return {moment, beat, shot};
  };

  return {
    plan: {events: events.map((item) => [item.name, +item.from.toFixed(1), +item.to.toFixed(1)]), sites: sites.map((site) => +site.time.toFixed(1)), shots: shots.map((shot) => [shot.kind, +shot.from.toFixed(1), shot.guest ?? ""])},
    probe: {scene, camera},
    draw(t) {
      const {moment} = pose(t);
      stage.render(t, moment.kick * 0.2 + moment.drop * 0.3);
    },
  };
}
