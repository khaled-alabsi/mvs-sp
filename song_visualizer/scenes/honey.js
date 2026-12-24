// A hive as large as a mountain and a honey so dark that it is nearly night, with gold inside: drops and coils, curtains of comb,
// bees as jewels, a nave with falls of honey, a black lake, a hanging city. A wall of sixty-four cells and the falls in the nave are
// the equalizers. In the loudest parts the great cell bursts, the honey rises as one colossal bee, or the whole cathedral melts.
import * as THREE from "three";
import {buildBee} from "../kit/honey-bee.js";
import {buildComb, buildHoneyWall, buildWaxMaterial, foldsOf, waxed} from "../kit/honey-comb.js";
import {NOISE, TAU, addThickness, buildHoneyMaterial, buildMotes, buildShared, buildSky, buildTube, vec} from "../kit/honey-common.js";
import {buildBreach, buildDepth, buildMelt, buildQueen, buildWave} from "../kit/honey-events.js";
import {buildGlowCells, buildGrownComb, buildPillar, waxTube} from "../kit/honey-forms.js";
import {buildCoil, buildDrop, buildFalls, buildLake, buildRain} from "../kit/honey-liquid.js";
import {buildAnt, buildLeaf, buildSeal, buildSeed} from "../kit/honey-things.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

// What this song shows: from which second (moved to the nearest beat) which view
const PROGRAM = [
  [0, "drop"], [6.5, "dropFall"], [11.5, "coil"], [17.45, "first"], [23.4, "beeClose"], [28.4, "wall"], [34.9, "nave"],
  [50.4, "naveFar"], [56.7, "lake"], [61.2, "coilTop"], [65.6, "thread"], [71.8, "threadEnd"], [78.5, "nursery"], [85, "forge"],
  [91.6, "falls"], [107.1, "lakeRain"], [113.5, "dance"], [120.6, "beeBack"], [126, "seal"], [131.4, "city"], [135.8, "cityNear"],
  [148.4, "ride"], [153.2, "wallLow"], [156.7, "under"], [159.3, "streams"], [161.5, "cellThrough"], [166, "amberNear"], [171, "amber"],
];

// The light of each place. Gold and brown are the one family, the cold blue of the moon the second colour
const MOODS = {
  moon: {sun: [0xc8965c, -0.35, -0.12, -1], moon: [0x84a4f0, 0.3, 0.17, -1], high: 0x04061a, low: 0x141830, down: 0x050408, fog: 0x0c0c1c, near: 60, far: 300, disc: 1, comb: 0.25},
  gold: {sun: [0xffd9a4, 0.2, 0.18, -1], moon: [0x78a0ff, -0.8, 0.45, 0.25], high: 0x050718, low: 0x20160f, down: 0x060403, fog: 0x0b0910, near: 45, far: 220, disc: 0, comb: 0.45},
  nave: {sun: [0xffd28c, 0.0, 0.26, -1], moon: [0x80a8ff, -0.75, 0.35, 0.45], high: 0x040718, low: 0x1c130c, down: 0x050303, fog: 0x0a0a16, near: 55, far: 200, disc: 0, comb: 0.3},
  lake: {sun: [0xffca84, -0.35, 0.07, -1], moon: [0x90b0ff, 0.3, 0.36, -1], high: 0x050a24, low: 0x3c2418, down: 0x060404, fog: 0x1a1422, near: 90, far: 330, disc: 1, comb: 0.3},
  nursery: {sun: [0xe0b880, -0.6, 0.3, -0.7], moon: [0x6484e0, 0.8, 0.3, 0.4], high: 0x07081a, low: 0x120d0e, down: 0x050303, fog: 0x0a080c, near: 25, far: 120, disc: 0, comb: 0.35},
  forge: {sun: [0xffbc70, 0.3, -0.25, -0.9], moon: [0x749cff, -0.6, 0.6, 0.45], high: 0x050618, low: 0x1a0f0a, down: 0x0a0503, fog: 0x0b0809, near: 24, far: 100, disc: 0, comb: 0.3},
  dusk: {sun: [0xffc488, -0.5, 0.05, -0.85], moon: [0x90a8ff, 0.6, 0.42, -0.65], high: 0x0a1244, low: 0x6c4048, down: 0x0c0a14, fog: 0x2a1c38, near: 90, far: 360, disc: 1, comb: 0.3},
  quiet: {sun: [0xe8c490, 0.15, 0.3, -0.9], moon: [0x749cf0, -0.7, 0.5, 0.4], high: 0x05081a, low: 0x120e10, down: 0x050303, fog: 0x09080d, near: 25, far: 110, disc: 0, comb: 0.3},
};

export function buildHoney({renderer, song, random, study}) {
  renderer.shadowMap.enabled = false;
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const shared = buildShared();
  const stage = buildStage(renderer, {fov: 40, glow: 0.34, glowRadius: 0.5, glowFrom: 0.93,tallWider: 1, contrast: 0.32});
  const {scene, camera} = stage;
  const back = new THREE.WebGLRenderTarget(Math.round(size.x / 2), Math.round(size.y / 2), {type: THREE.HalfFloatType});
  shared.uBack.value = back.texture;
  shared.uResolution.value.copy(size);
  const wax = buildWaxMaterial(shared);
  const sky = buildSky(shared);
  scene.add(sky);

  // ---- time ----
  const pulseList = song.buildPulse();
  const beatAt = (t) => {
    let low = 0, high = pulseList.length;
    while (low < high) { const middle = (low + high) >> 1; if (pulseList[middle].t <= t) low = middle + 1; else high = middle; }
    const number = low - 1, start = pulseList[number]?.t ?? 0, end = pulseList[number + 1]?.t ?? start + 0.545;
    const age = number < 0 ? 9 : t - start;
    return {number, share: clamp((t - start) / (end - start)), age, hit: (pulseList[number]?.s ?? 0.3) * Math.exp(-age * 8)};
  };
  const onBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), 0);

  // ---- the extreme events: in the loud parts that are long enough, the first two long ones and one after them ----
  const spans = song.findExtremeSpans(0.9).filter((span) => span.to - span.from >= 8.5 && span.from > 20);
  const long = spans.filter((span) => span.to - span.from >= 13).slice(0, 2);
  const chosen = [...long, ...spans.filter((span) => span.from > (long.at(-1)?.from ?? 20) && !long.includes(span))].slice(0, 3);
  const kindList = ["flood", "queen", "melt"].map((kind) => [random(), kind]).sort().map(([, kind]) => kind);
  const eventList = chosen.map((span, number) => {
    const isLong = span.to - span.from >= 13;
    const from = span.from + (isLong ? 3.5 : 0);
    // an event in a short loud part ends with it
    return {kind: kindList[number], from: onBeat(from), to: onBeat(isLong ? from + 12 : Math.min(from + 10.4, span.to))};
  });
  const planList = PROGRAM.map(([from, view]) => ({from: from ? onBeat(from) : 0, view}));
  const free = planList.filter((entry) => !eventList.some((event) => entry.from >= event.from - 2.5 && entry.from < event.to - 0.3));
  for (const event of eventList) {
    free.push({from: event.from, view: event.kind, event});
    const under = planList.findLast((entry) => entry.from <= event.to + 0.3);
    const next = free.filter((entry) => entry.from >= event.to - 0.01).sort((one, two) => one.from - two.from)[0];
    if (under && (!next || next.from - event.to > 2.5)) free.push({...under, from: event.to});
  }
  const timeline = free.sort((one, two) => one.from - two.from);
  timeline.forEach((entry, number) => { entry.to = timeline[number + 1]?.from ?? song.seconds; });
  const lookUp = (t) => timeline.findLast((one) => one.from <= t) ?? timeline[0];

  // ---- the places, each built when it is first seen ----
  const placeDict = {};
  const place = (name) => {
    if (!placeDict[name]) {
      placeDict[name] = BUILD[name]();
      scene.add(placeDict[name].group);
    }
    placeDict[name].group.visible = true;
    return placeDict[name];
  };
  const made = () => ({group: new THREE.Group()});
  const flatSurface = (x, y) => vec(x, y, Math.sin(x * 0.23) * 0.35 + Math.sin(y * 0.31 + x * 0.1) * 0.3);

  const BUILD = {
    drop() {
      const one = made();
      one.leaf = buildLeaf(shared, {long: 11, wide: 6.4});
      one.leaf.position.set(-4.6, 3.4, -0.3);
      one.leaf.rotation.set(0.85, 0.12, -0.02);
      const second = buildLeaf(shared, {long: 9, wide: 4});
      second.position.set(7.5, -3.4, -7);
      second.rotation.set(0.5, Math.PI + 0.5, 0.15);
      const third = buildLeaf(shared, {long: 8, wide: 3.2});
      third.position.set(-8, -5, -9);
      third.rotation.set(0.7, -0.4, 0.5);
      one.drop = buildDrop(shared);
      one.falling = buildDrop(shared);
      one.below = buildCoil(shared, {high: 12, radius: 0.15, turn: 0.7});
      // far off in the night, more leaves of the same bough
      const chance = buildRandom(12);
      const far = Array.from({length: 6}, (_, k) => {
        const leaf = buildLeaf(shared, {long: 16 + chance() * 8, wide: 8 + chance() * 3});
        leaf.position.set([-30, -19, -7, 15, 26, 36][k], [-6, -15, -19, -17, -9, 14][k], -28 - chance() * 20);
        leaf.rotation.set(0.5 + chance() * 0.7, chance() * 3 - 1.5, chance() - 0.5);
        return leaf;
      });
      one.motes = buildMotes(360, {size: 1.6, colour: 0xffc058, seed: 3});
      one.group.add(one.leaf, second, third, one.drop, one.falling, ...far, one.motes);
      return one;
    },
    coil() {
      const one = made();
      const floor = buildComb(shared, wax, {wide: 34, high: 34, cell: 1.15, seed: 4, tone: 1.1, honey: 0.24, capped: 0.14, ragged: false,
        surface: (x, y) => vec(x, Math.sin(x * 0.4) * 0.25 + Math.sin(y * 0.3) * 0.3, -y)});
      floor.position.y = -0.4;
      const curtain = buildComb(shared, wax, {wide: 56, high: 34, cell: 1.6, seed: 9, tone: 1.5, surface: foldsOf(9, {depth: 3.2})});
      curtain.position.set(0, 8, -18);
      one.coil = buildCoil(shared, {high: 16});
      one.group.add(floor, curtain, one.coil);
      return one;
    },
    first() {
      const one = made();
      const great = buildComb(shared, wax, {wide: 44, high: 40, cell: 1.9, seed: 21, tone: 0.8, toneSpread: 1.3, honey: 0.16,
        surface: (x, y) => vec(x, y, Math.sin(x * 0.2 + 1) * 3 + Math.sin(x * 0.47 + y * 0.12) * 1.1 - 3)});
      great.position.set(0, 2, -6);
      const behind = buildComb(shared, wax, {wide: 50, high: 50, cell: 2.3, seed: 22, tone: 2, surface: foldsOf(22, {depth: 4})});
      behind.position.set(-30, 0, -28);
      behind.rotation.y = 0.6;
      const other = buildComb(shared, wax, {wide: 40, high: 50, cell: 2.1, seed: 23, tone: 1.4, surface: foldsOf(23, {depth: 3.5})});
      other.position.set(32, -2, -24);
      other.rotation.y = -0.7;
      one.great = great;
      one.bees = [0, 1, 2, 3].map((k) => buildBee(shared, {hairs: 3000, seed: 20 + k}));
      one.hero = buildBee(shared, {hairs: 14000, seed: 3});
      one.seed = buildSeed();
      one.motes = buildMotes(300, {size: 0.8, colour: 0xffc050, seed: 4});
      one.group.add(great, behind, other, one.seed, one.motes, one.hero, ...one.bees);
      return one;
    },
    wall() {
      const one = made();
      one.wall = buildHoneyWall(shared, wax, {isTall});
      one.bees = buildMotes(160, {size: 1.6, colour: 0xffc860, seed: 7});
      const sides = [-1, 1].map((side) => {
        const curtain = buildComb(shared, wax, {wide: 34, high: 52, cell: 1.8, seed: 40 + side, tone: 1.9, surface: foldsOf(40 + side, {depth: 3})});
        curtain.position.set(side * (one.wall.wideness / 2 + 13), 13, 8);
        curtain.rotation.y = -side * 0.9;
        return curtain;
      });
      one.group.add(one.wall, one.bees, ...sides);
      return one;
    },
    nave() {
      const one = made();
      // few large forms: two rows of pillars, the vaults that spring from them, and one bright place at the end
      const PILLARS = [8, -15, -38, -61], HALF = isTall ? 14 : 19;
      const shapes = [0, 1].map((k) => buildPillar(shared, wax, {radius: 4.4, high: 48, cell: 1.7, seed: 50 + k, tone: [0.95, 1.7][k]}));
      for (const side of [-1, 1]) {
        PILLARS.forEach((z, k) => {
          const pillar = shapes[(k + (side > 0 ? 1 : 0)) % 2].clone();
          pillar.position.set(side * HALF, 21, z);
          pillar.rotation.y = k * 1.9 + side;
          one.group.add(pillar);
        });
        // along each row an arch from head to head
        PILLARS.slice(1).forEach((z, k) => {
          one.group.add(waxTube(wax, (s, out) => out.set(side * HALF, 42 + Math.sin(s * Math.PI) * 6, mix(PILLARS[k], z, s)),
            (s) => 1.5 + 1.6 * (Math.abs(s - 0.5) * 2) ** 3, {tone: 0.9, steps: 60}));
        });
      }
      for (const z of PILLARS) {
        one.group.add(waxTube(wax, (s, out) => out.set(mix(-HALF, HALF, s), 43 + Math.sin(s * Math.PI) * 11, z),
          (s) => 1.3 + 2 * (Math.abs(s - 0.5) * 2) ** 3, {tone: 0.45, steps: 90}));
      }
      // behind each row the dark side wall of the hive, curtain after curtain
      for (const side of [-1, 1]) {
        const curtain = buildComb(shared, wax, {wide: 130, high: 66, cell: 3, seed: 55 + side, tone: 2.2, honey: 0.14, ragged: false,
          surface: foldsOf(55 + side, {depth: 4})});
        curtain.position.set(side * (HALF + 17), 28, -32);
        curtain.rotation.y = -side * Math.PI / 2;
        one.group.add(curtain);
      }
      // one bridge of wax that the flood takes
      one.bridges = [waxTube(wax, (s, out) => out.set(mix(-HALF, HALF, s), 25 - Math.sin(s * Math.PI) * 6, -38),
        (s) => 1 + 1.4 * (Math.abs(s - 0.5) * 2) ** 4 + 0.15 * Math.sin(s * 40), {tone: 1.5, steps: 120})];
      one.group.add(...one.bridges);
      one.wall = buildHoneyWall(shared, wax, {isTall});
      one.wall.position.set(0, 1.5, -76);
      one.wall.scale.setScalar(isTall ? 1.05 : 0.8);
      // eight heavy falls of black honey between the pillars, each thick by its eighth of the song's range
      one.falls = buildFalls(shared, Array.from({length: 8}, (_, k) => {
        const side = k < 4 ? -1 : 1, n = k < 4 ? 3 - k : k - 4;
        return {x: side * (HALF * 0.56 - n * 0.4), y: 49, z: -3 - n * 19, long: 50, radius: 0.85};
      }));
      one.half = HALF;
      one.lake = buildLake(shared, {size: 500});
      one.motes = buildMotes(160, {size: 1.5, colour: 0xffc454, seed: 8});
      one.group.add(one.wall, one.falls, one.lake, one.motes);
      return one;
    },
    lake() {
      const one = made();
      one.lake = buildLake(shared, {size: 900});
      const chance = buildRandom(17);
      const shapes = [0, 1, 2].map((k) => buildGrownComb(shared, wax, {wide: [30, 24, 36][k], high: [46, 54, 36][k], cell: 2.3, seed: 80 + k, tone: [0.5, 1.5, 1.1][k]}));
      for (let k = 0; k < 9; k += 1) {
        const angle = -2.7 + k * 0.67 + chance() * 0.2, far = 95 + chance() * 45;
        if (Math.abs(angle) < 0.4) continue;
        const curtain = shapes[k % 3].clone();
        curtain.position.set(Math.sin(angle) * far, 10 + chance() * 30, -Math.cos(angle) * far);
        curtain.rotation.y = -angle;
        curtain.scale.setScalar(0.8 + chance() * 0.6);
        one.group.add(curtain);
      }
      one.coil = buildCoil(shared, {high: 70, radius: 0.55, turn: 2.6, pool: 6, wrinkle: 0.5, period: 2.2});
      one.coil.position.set(0, -0.15, 0);
      one.rain = buildRain(shared, 240, {seed: 44, size: 0.16});
      one.bees = buildMotes(220, {size: 1.8, colour: 0xffd070, seed: 9});
      one.group.add(one.lake, one.coil, one.rain, one.bees);
      return one;
    },
    thread() {
      const one = made();
      one.leaf = buildLeaf(shared, {long: 13, wide: 5.4, spoon: true});
      one.leaf.position.set(-4.4, 13.2, -0.4);
      one.leaf.rotation.set(0.55, 0.05, -0.1);
      one.tube = buildTube(buildHoneyMaterial(shared, {wrinkle: 0.9, thickness: 5, night: 0.95, bump: 0.08}), 320, 32);
      one.drop = buildDrop(shared);
      const chance = buildRandom(13);
      const far = Array.from({length: 6}, (_, k) => {
        const leaf = buildLeaf(shared, {long: 16 + chance() * 8, wide: 8 + chance() * 3});
        leaf.position.set([-32, -22, -10, 16, 28, 38][k], [6, -10, -14, -13, -3, 20][k], -30 - chance() * 22);
        leaf.rotation.set(0.5 + chance() * 0.7, chance() * 3 - 1.5, chance() - 0.5);
        return leaf;
      });
      one.coil = buildCoil(shared, {high: 3, radius: 0.09, turn: 0.45, pool: 1.5});
      one.coil.position.y = -6;
      const second = buildLeaf(shared, {long: 10, wide: 5});
      second.position.set(2.5, -7.4, -1.5);
      second.rotation.set(0.15, 2.8, 0.05);
      // the thread leaves the very tip of the leaf
      one.leaf.updateMatrixWorld();
      one.top = one.leaf.localToWorld(one.leaf.tip.clone());
      one.motes = buildMotes(320, {size: 1.5, colour: 0xffc058, seed: 10});
      one.group.add(one.leaf, one.tube, one.drop, ...far, second, one.motes);
      return one;
    },
    nursery() {
      const one = made();
      const comb = buildComb(shared, wax, {wide: 44, high: 44, cell: 1.6, seed: 31, tone: 1.9, toneSpread: 1.2, capped: 0.04, honey: 0.2, ragged: false, surface: flatSurface});
      const chance = buildRandom(32);
      const spots = Array.from({length: 22}, (_, k) => {
        const angle = k * 2.4, far = 1 + Math.sqrt(k) * 2.3;
        const x = Math.cos(angle) * far + (chance() - 0.5), y = Math.sin(angle) * far * 1.15 + (chance() - 0.5);
        return flatSurface(x, y).add(vec(0, 0, 0.55));
      });
      one.lamps = buildGlowCells(shared, wax, spots, {size: 1.4});
      one.spots = spots;
      one.bees = [0, 1, 2].map((k) => buildBee(shared, {hairs: 4000, seed: 30 + k}));
      one.motes = buildMotes(260, {size: 0.5, colour: 0xffc860, seed: 11});
      one.group.add(comb, one.lamps, one.motes, ...one.bees);
      return one;
    },
    forge() {
      const one = made();
      const floor = buildComb(shared, wax, {wide: 60, high: 60, cell: 1.8, seed: 35, tone: 2.1, honey: 0.14, ragged: false,
        surface: (x, y) => vec(x, Math.sin(x * 0.25) * 0.4 + Math.sin(y * 0.2) * 0.4, -y)});
      floor.position.y = -0.6;
      const curtain = buildComb(shared, wax, {wide: 80, high: 40, cell: 2.2, seed: 36, tone: 1.7, surface: foldsOf(36, {depth: 4})});
      curtain.position.set(0, 16, -30);
      const bowl = [[0.1, 0.1], [1.7, 0.2], [2.5, 1], [2.75, 2.2], [2.9, 2.7], [2.68, 2.85], [2.45, 2.55], [2.3, 1.9]].map(([x, y]) => new THREE.Vector2(x, y));
      const vat = waxed(new THREE.LatheGeometry(bowl, 8), {tone: 1.2});
      const melt = addThickness(new THREE.CircleGeometry(2.42, 48, 0, TAU).rotateX(-Math.PI / 2), 0.12);
      const gold = buildHoneyMaterial(shared, {wrinkle: 1.3, night: 0.2});
      one.vats = [[-4.4, -2, 1], [3.8, -5, 1.15], [-1, -11, 1.4], [9, -13, 1.2], [-11, -13, 1.1]].map(([x, z, big]) => {
        const holder = new THREE.Group();
        holder.add(new THREE.Mesh(vat, wax));
        const skin = new THREE.Mesh(melt.clone(), gold);
        skin.layers.set(1);
        skin.position.y = 2.35;
        const under = new THREE.Mesh(new THREE.CircleGeometry(2.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(0.7, 0.27, 0.012)}));
        under.position.y = 2.2;
        holder.add(skin, under);
        holder.position.set(x, 0, z);
        holder.scale.setScalar(big);
        one.group.add(holder);
        return {holder, skin, x, z, big};
      });
      one.pour = buildCoil(shared, {high: 14, radius: 0.22, turn: 0.55, pool: 1.3});
      one.pour.position.set(-4.4, 2.3, -2);
      one.bees = [0, 1, 2, 3].map((k) => buildBee(shared, {hairs: 2500, seed: 40 + k}));
      one.sparks = buildMotes(420, {size: 0.9, colour: 0xffa830, seed: 12});
      one.group.add(floor, curtain, one.pour, one.sparks, ...one.bees);
      return one;
    },
    dance() {
      const one = made();
      const comb = buildComb(shared, wax, {wide: 40, high: 46, cell: 1.25, seed: 37, tone: 1.35, toneSpread: 0.8, honey: 0.14, capped: 0.08, ragged: false, surface: flatSurface});
      one.hero = buildBee(shared, {hairs: 14000, seed: 5});
      one.others = [0, 1, 2, 3, 4].map((k) => buildBee(shared, {hairs: 2500, seed: 50 + k}));
      one.motes = buildMotes(240, {size: 0.45, colour: 0xffd890, seed: 13});
      one.group.add(comb, one.hero, one.motes, ...one.others);
      return one;
    },
    seal() {
      const one = made();
      const comb = buildComb(shared, wax, {wide: 46, high: 50, cell: 1.45, seed: 39, tone: 1.6, honey: 0.2, capped: 0.1, ragged: false, surface: flatSurface});
      one.seal = buildSeal(wax, {radius: 4.4});
      one.seal.position.set(0, 0, 0.55);
      one.ant = buildAnt(shared);
      one.group.add(comb, one.seal, one.ant);
      return one;
    },
    city() {
      const one = made();
      const chance = buildRandom(57);
      one.lake = buildLake(shared, {size: 700, resolution: 768});
      // a great bough, and lobes of comb that hang from it
      const bough = buildTube(new THREE.ShaderMaterial({uniforms: shared,
        vertexShader: "varying vec3 vN, vAt; void main() { vN = normal; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
        fragmentShader: `uniform vec3 uSunCol, uSunDir, uMoonCol, uMoonDir; varying vec3 vN, vAt;
          float grain(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9, 78.2, 37.7))) * 43758.5); }
          void main() { vec3 n = normalize(vN); float bark = 0.75 + 0.16 * sin(atan(n.y, n.z) * 11.0 + sin(vAt.x * 0.6) * 2.5) + 0.2 * (grain(vAt * vec3(0.7, 3.0, 3.0)) - 0.5);
            vec3 colour = vec3(0.07, 0.042, 0.03) * bark * (uSunCol * max(dot(n, uSunDir) + 0.2, 0.0) * 1.6 + uMoonCol * max(dot(n, uMoonDir), 0.0) * 2.6 + 0.25);
            gl_FragColor = vec4(colour, 1.0); }`}), 160, 28);
      bough.layers.set(0);
      bough.set((s, out) => out.set(mix(-75, 75, s), 52 + Math.sin(s * 7) * 2.5 + s * 6, Math.sin(s * 5) * 4 - 4), (s) => 3.6 - s * 1.6 + Math.sin(s * 40) * 0.25);
      one.group.add(bough);
      // grown pieces that hang from the bough, the last two below the others and reaching down towards the water
      const lobes = [[0, 52, -2, 30, 38], [-21, 51, -9, 19, 30], [21, 55, -7, 21, 32], [-39, 52, -3, 15, 23], [39, 57, -1, 14, 21], [9, 53, -18, 24, 36], [-10, 52, 8, 13, 19],
        [-8, 25, 5, 15, 25], [12, 27, 9, 11, 18]];
      lobes.forEach(([x, y, z, wide, high], k) => {
        const lobe = buildGrownComb(shared, wax, {wide, high, cell: 1.35, seed: 90 + k, tone: [0.5, 1.1, 1.7, 0.8, 1.5, 2, 0.3, 1.3, 0.7][k]});
        lobe.position.set(x, y - high / 2, z + chance());
        one.group.add(lobe);
      });
      one.bees = buildMotes(900, {size: 2, colour: 0xffc454, seed: 14});
      one.near = [0, 1, 2].map((k) => buildBee(shared, {hairs: 3000, seed: 60 + k}));
      one.group.add(one.lake, one.bees, ...one.near);
      return one;
    },
    amber() {
      const one = made();
      const comb = buildComb(shared, wax, {wide: 130, high: 100, cell: 2.8, seed: 43, tone: 2.5, toneSpread: 0.9, honey: 0.14, ragged: false, surface: foldsOf(43, {depth: 4})});
      comb.position.set(0, 4, -32);
      const shape = addThickness(new THREE.SphereGeometry(1, 128, 96), 0.075);
      const places = shape.attributes.position;
      for (let k = 0; k < places.count; k += 1) {
        const y = places.getY(k), pull = 1 + Math.max(0, y) ** 4 * 0.55;
        places.setXYZ(k, places.getX(k) * (1 - Math.max(0, y) ** 3 * 0.45), y * pull, places.getZ(k) * (1 - Math.max(0, y) ** 3 * 0.45));
      }
      shape.computeVertexNormals();
      one.big = new THREE.Mesh(shape, buildHoneyMaterial(shared, {wrinkle: 0.5, bend: 0.12, clear: 0.72, night: 0, drop: 1}));
      one.big.layers.set(1);
      one.big.scale.setScalar(3.1);
      one.thread = buildTube(buildHoneyMaterial(shared, {wrinkle: 2}), 80, 20);
      one.thread.set((s, out) => out.set(Math.sin(s * 3) * 0.08, 4.5 + s * 26, 0), (s) => 0.16 + 0.55 * Math.exp(-s * 26) + s * 0.25);
      one.bee = buildBee(shared, {hairs: 12000, seed: 6});
      one.rain = buildRain(shared, 130, {seed: 63, size: 0.22});
      one.motes = buildMotes(600, {size: 0.7, colour: 0xffd070, seed: 15});
      one.group.add(comb, one.big, one.thread, one.bee, one.rain, one.motes);
      return one;
    },
    breach() {
      const one = made();
      one.breach = buildBreach(shared, wax);
      one.group.add(one.breach);
      return one;
    },
    wave() {
      const one = made();
      one.wave = buildWave(shared, wax);
      one.group.add(one.wave);
      return one;
    },
    depth() {
      const one = made();
      one.depth = buildDepth(shared);
      one.group.add(one.depth);
      return one;
    },
    queen() {
      const one = made();
      one.queen = buildQueen(shared);
      one.group.add(one.queen);
      return one;
    },
    melt() {
      const one = made();
      one.melt = buildMelt(shared, wax);
      one.group.add(one.melt);
      return one;
    },
    // the skin of the lake seen from below, with the moon shining through it
    skin() {
      const one = made();
      const skin = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
        uniforms: shared, side: THREE.DoubleSide,
        vertexShader: "varying vec3 vAt; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
        fragmentShader: `uniform float uTime, uKick; uniform vec3 uSunCol; varying vec3 vAt; ${NOISE}
          float waves(vec2 p) {
            vec2 warp = vec2(fbm3(vec3(p * 0.11, uTime * 0.12)), fbm3(vec3(p * 0.11 + 5.0, uTime * 0.12))) * 6.0;
            float far = length(p - vec2(2.0, -16.0));
            return fbm3(vec3((p + warp) * 0.2, uTime * 0.16)) + sin(far * 1.3 - uTime * 3.0) * 0.07 * exp(-far * 0.08) * (0.5 + uKick);
          }
          void main() {
            vec2 p = vAt.xz;
            float here = waves(p);
            vec2 slope = vec2(waves(p + vec2(0.3, 0.0)) - here, waves(p + vec2(0.0, 0.3)) - here) / 0.3;
            // the moon as it comes through the moving skin: a disc torn into trembling pieces, a wide cold glow round it
            vec2 bent = p + slope * 9.0 - vec2(2.0, -16.0);
            float moon = 1.0 - smoothstep(3.6, 4.6, length(bent));
            float glow = exp(-length(bent) * 0.11);
            float thin = pow(clamp(1.0 - abs(here - 0.52) * 5.0, 0.0, 1.0), 3.0);
            vec3 colour = vec3(0.012, 0.0032, 0.0006);
            colour += vec3(0.5, 0.17, 0.004) * thin * (0.35 + glow * 1.6);
            colour += vec3(0.1, 0.17, 0.42) * glow * (0.5 + length(slope) * 2.0);
            colour = mix(colour, vec3(1.05, 1.1, 1.25), moon * 0.93);
            colour += vec3(1.0, 0.55, 0.06) * exp(-pow((length(bent) - 4.6) * 1.1, 2.0)) * 0.8;
            float fog = smoothstep(30.0, 110.0, length(cameraPosition - vAt));
            gl_FragColor = vec4(mix(colour, vec3(0.008, 0.004, 0.008), fog), 1.0);
          }`}));
      skin.position.y = 12;
      const chance = buildRandom(66);
      const bubble = addThickness(new THREE.SphereGeometry(1, 20, 14), 0.2);
      const glass = buildHoneyMaterial(shared, {night: 0.2, clear: 0.6});
      one.bubbles = Array.from({length: 26}, () => {
        const mesh = new THREE.Mesh(bubble, glass);
        mesh.layers.set(1);
        mesh.userData = {x: (chance() - 0.5) * 30, z: -chance() * 30 + 4, size: 0.1 + chance() ** 2 * 0.55, speed: 0.6 + chance(), phase: chance() * 18};
        one.group.add(mesh);
        return mesh;
      });
      one.motes = buildMotes(400, {size: 0.6, colour: 0xffc050, seed: 67});
      one.group.add(skin, one.motes);
      return one;
    },
  };

  // ---- the camera ----
  // `tall` may give the tall picture a view of its own: [eye, aim, fov]
  function look(eye, aim, fov, {tall = null, roll = 0} = {}) {
    const [from, to, wide] = isTall && tall ? tall : [eye, aim, isTall ? Math.min(82, fov * 1.6) : fov];
    camera.position.set(...from);
    camera.up.set(0, 1, 0);
    camera.lookAt(...to);
    camera.rotateZ(roll);
    return wide;
  }
  const lamp = (number, x, y, z, colour, power) => {
    shared.uLamp.value[number].set(x, y, z);
    // warm lamps burn towards cream, so that no orange lies over the picture
    shared.uLampCol.value[number].set(colour).lerp(new THREE.Color(0xfff0d8), colour >> 16 > 0x80 ? 0.4 : 0).multiplyScalar(power);
  };

  // a bee that walks on a surface which faces +z, its head towards `heading` (an angle in the picture's plane)
  const flatTurn = new THREE.Quaternion().setFromAxisAngle(vec(1, 0, 0), Math.PI / 2), spin = new THREE.Quaternion();
  function walkOnWall(bee, x, y, z, heading, scale = 1) {
    bee.position.set(x, y, z + 0.86 * scale);
    bee.scale.setScalar(scale);
    bee.quaternion.copy(spin.setFromAxisAngle(vec(0, 0, 1), heading)).multiply(flatTurn);
  }

  // drifting dots in a box
  const drift = (centre, wide, high, deep, rise = 0.4) => (k, t, out) => out.set(centre[0] + Math.sin(k * 12.9898) * wide + Math.sin(t * 0.3 + k) * 0.6,
    centre[1] + (((k * 0.6180339) + t * rise / high * (0.4 + (k % 7) * 0.14)) % 1 - 0.5) * high * 2, centre[2] + Math.cos(k * 78.233) * deep);

  // the falls of the nave, thick by their bands
  function showFalls(one, t, ctx) {
    const bands = song.bandsAt(t);
    one.falls.show(t, (k) => {
      let sum = 0;
      for (let step = 0; step < 8; step += 1) sum += bands[k * 8 + step];
      return 0.6 + Math.pow(sum / 8, 1.4) * 1.5 + ctx.beat.hit * 0.18;
    });
  }
  function nave(ctx, {falls = true} = {}) {
    const one = place("nave");
    shared.uDisc.value = 0;
    one.wall.show(song, ctx.t, ctx.beat.hit);
    one.falls.visible = falls;
    one.wall.visible = true;
    if (falls) showFalls(one, ctx.t, ctx);
    one.lake.show({rain: ctx.done.queen ? 0.8 : 0});
    one.motes.move(ctx.t, drift([0, 20, -30], 24, 22, 45, 1), 0.7 + ctx.now.intensity);
    for (const bridge of one.bridges) bridge.visible = !ctx.done.flood;
    lamp(0, -one.half + 6, 8, -12, 0xffd090, 1.6 + ctx.now.bass * 3);
    lamp(1, one.half + 2, 20, -26, 0x6a90ff, 2.6);
    lamp(2, 0, 30, -68, 0xffc870, 9);
    return one;
  }

  const VIEWS = {
    drop(ctx) {
      const one = place("drop");
      const swell = smooth(0, ctx.long, ctx.age);
      one.drop.visible = true;
      one.drop.show(vec(0.75, 3.42, 0), 0.62 + swell * 0.55 + ctx.beat.hit * 0.05, 0.7 + swell * 0.7, ctx.t);
      lamp(1, -3, 5, 6, 0xffd890, 1.6);
      one.falling.visible = false;
      one.motes.move(ctx.t, drift([0, 1, -6], 14, 9, 8), 0.5 + ctx.now.intensity);
      lamp(0, 2.5, 0.5, -3, 0xffa030, 2.2 + ctx.now.bass * 3);
      return look([mix(2.4, 0.9, swell), mix(1.2, 1.9, swell), mix(13, 9.6, swell)], [mix(-0.8, 0.1, swell), mix(1.8, 1.55, swell), 0], 34,
        {tall: [[mix(1.2, 0.7, swell), 1.6, mix(10.5, 8, swell)], [0, 1.7, 0], 46]});
    },
    // the drop lets go and the eye falls with it down to the coil it makes
    dropFall(ctx) {
      const one = place("drop");
      const share = ctx.age / ctx.long;
      const fallen = 13 * Math.pow(smooth(0.05, 1, share), 1.7);
      one.drop.visible = true;
      one.drop.show(vec(0.75, 3.42, 0), 0.3, 0.55 + share * 0.3, ctx.t);
      lamp(1, -3, 2 - fallen, 6, 0xffd890, 1.6);
      one.falling.visible = true;
      one.falling.show(vec(0.75, 1.7 - fallen, 0), 0.9 - share * 0.1, 0.4 + Math.sin(share * 9) * 0.2 + share, ctx.t * 2, true);
      one.motes.move(ctx.t, drift([0, -5, -6], 14, 14, 8), 0.5 + ctx.now.intensity);
      lamp(0, 3, -fallen, -3, 0xffa030, 3);
      return look([mix(3.5, 2.4, share), 2.6 - fallen * 0.92, mix(9.5, 7.5, share)], [0.6, 0.3 - fallen, 0], 36, {roll: share * 0.18});
    },
    coil(ctx) {
      const one = place("coil");
      const share = ctx.age / ctx.long;
      one.coil.show(ctx.t, {swell: 1 + ctx.beat.hit * 0.16});
      shared.uGlow.value = 0.45;
      lamp(0, -5, 2.5, 2, 0x5a80e8, 3.5);
      lamp(1, 4, 1.5, -5, 0xffa028, 1.4 + ctx.now.bass * 3);
      return look([mix(2.6, -1.4, share), mix(3.4, 4.6, share), mix(6.6, 5.6, share)], [0, mix(1.5, 0.9, share), 0], 36);
    },
    // steeply down on the coil as it lies down, never along the rope: from its end the rope looks like a finger
    coilTop(ctx) {
      const one = place("coil");
      const share = ctx.age / ctx.long;
      one.coil.show(ctx.t, {swell: 1.15 + ctx.beat.hit * 0.2});
      shared.uGlow.value = 0.32;
      lamp(0, -4, 3, -2, 0x5a80e8, 4.5);
      lamp(1, 3, 1.2, 3, 0xffc040, 1.2 + ctx.now.bass * 3);
      const turn = share * 1.1 - 0.4;
      return look([Math.sin(turn) * 4.3, mix(5.6, 4.2, share), Math.cos(turn) * 4.3], [0, 0.4, 0], 36, {roll: share * 0.5});
    },
    first(ctx) {
      const one = place("first");
      const share = ctx.age / ctx.long;
      showWorkers(one, ctx, 1);
      one.hero.visible = false;
      one.seed.visible = true;
      one.seed.position.set(mix(5, -1, share), mix(5.5, 7.5, share) + Math.sin(ctx.t) * 0.3, mix(8, 6, share));
      one.seed.rotation.set(0.15, ctx.t * 0.4, Math.sin(ctx.t * 0.9) * 0.3 - 0.2);
      one.seed.scale.setScalar(1.1);
      one.motes.move(ctx.t, drift([0, 4, 2], 14, 12, 8, 0.7), 0.6 + ctx.now.intensity);
      shared.uSunSize.value = 4;
      lamp(0, -10, 2, 0, 0x4a68c0, 4);
      lamp(1, 6, 8, -10, 0xffb848, 5 + ctx.now.bass * 5);
      return look([mix(-17, -6, share), mix(-7, 0, share), mix(12, 9, share)], [mix(-2, 1, share), mix(3, 4, share), -6], 46,
        {tall: [[mix(-10, -3, share), mix(-9, -2, share), mix(20, 16, share)], [0, 3, -6], 58]});
    },
    beeClose(ctx) {
      const one = place("first");
      const share = ctx.age / ctx.long;
      showWorkers(one, ctx, 0.6);
      one.seed.visible = false;
      one.hero.visible = true;
      const x = mix(-1.2, 1.1, share), y = 1.2 + share * 0.5;
      const at = one.great.surface(x, y - 2).add(one.great.position);
      walkOnWall(one.hero, at.x, at.y, at.z + 0.25, 0.42, 1.5);
      one.hero.pose(ctx.t, {walk: 0.8, fly: ctx.beat.number % 8 >= 6 ? 0.3 : 0, stopped: ctx.beat.hit});
      one.motes.move(ctx.t, drift([at.x, at.y, at.z + 2], 5, 4, 3, 0.4), 0.8);
      lamp(0, at.x - 4, at.y - 1, at.z + 3.5, 0x5a80e0, 2.6);
      lamp(1, at.x + 2.5, at.y + 3, at.z + 1.5, 0xffb850, 2.4 + ctx.now.bass * 3);
      const round = mix(-0.55, 0.35, share);
      return look([at.x + 1.3 + Math.sin(round) * 6.4, at.y - 1.6 + share, at.z + 2 + Math.cos(round) * 5.6], [at.x + 0.15, at.y + 0.1, at.z + 0.9], 33,
        {tall: [[at.x + 0.6 + Math.sin(round) * 5, at.y - 3.4, at.z + 9], [at.x, at.y + 0.1, at.z + 1], 46]});
    },
    // the equalizer: the wall of cells
    wall(ctx) {
      const one = place("wall");
      const share = ctx.age / ctx.long;
      one.wall.show(song, ctx.t, ctx.beat.hit);
      shared.uSunSize.value = 6;
      one.bees.move(ctx.t, (k, t, out) => out.set(((k * 0.618 + t * 0.03 * (1 + (k % 5) * 0.2)) % 1 - 0.5) * 70, 7 + Math.sin(k * 7 + t) * 9, 3 + Math.sin(k * 3.1 + t * 0.7) * 4), 0.8);
      const wide = one.wall.wideness;
      lamp(0, -wide * 0.3, 4, 8, 0xffa030, 1.5 + ctx.now.bass * 2.5);
      lamp(1, wide * 0.3, 9, 8, 0xffb040, 1.5 + ctx.now.high * 3);
      lamp(2, 0, 18, 10, 0x5070c8, 3);
      const open = smooth(0, 0.55, share);
      return look([mix(-wide * 0.34, wide * 0.05, open), mix(3.5, 8.5, open), mix(14, wide * 0.79, open)], [mix(-wide * 0.3, 0, open), mix(4, 6.2, open), 0], 42,
        {tall: [[mix(-9, 0, open), mix(9, 15, open), mix(27, 39, open)], [mix(-7, 0, open), mix(11, 14, open), 0], 58]});
    },
    // the same wall seen along from below, the columns passing
    wallLow(ctx) {
      const one = place("wall");
      const share = ctx.age / ctx.long;
      one.wall.show(song, ctx.t, ctx.beat.hit);
      shared.uSunSize.value = 6;
      one.bees.move(ctx.t, (k, t, out) => out.set(((k * 0.618 + t * 0.05) % 1 - 0.5) * 70, 5 + Math.sin(k * 7 + t) * 6, 4 + Math.sin(k * 3.1 + t) * 3), 0.9);
      const wide = one.wall.wideness;
      lamp(0, mix(wide * 0.4, -wide * 0.4, share), 5, 11, 0xffa030, 1.6 + ctx.now.bass * 1.8);
      lamp(1, -wide * 0.4, 16, 8, 0x5a78d0, 3);
      return look([mix(wide * 0.55, wide * 0.08, share), mix(-1.5, 1.5, share), mix(19, 24, share)], [mix(wide * 0.1, -wide * 0.2, share), 7, -1], 46,
        {tall: [[mix(14, -2, share), -2, 25], [mix(5, -3, share), 12, 0], 58], roll: -0.06});
    },
    nave(ctx) {
      const share = ctx.age / ctx.long;
      nave(ctx);
      return look([mix(3, -3, share), mix(5, 9, share), mix(36, 12, share)], [0, mix(20, 17, share), -55], 54,
        {tall: [[mix(2, -2, share), mix(6, 10, share), mix(40, 20, share)], [0, 21, -55], 76]});
    },
    // the nave from high up and far, after what has happened to it
    naveFar(ctx) {
      const share = ctx.age / ctx.long;
      nave(ctx);
      return look([mix(-12, -7, share), mix(36, 30, share), mix(20, 6, share)], [mix(8, 4, share), 6, mix(-36, -48, share)], 58, {roll: mix(0.14, 0.04, share)});
    },
    // from low over the black floor, up one row of falls to the vaults: they get thick by their bands
    falls(ctx) {
      const share = ctx.age / ctx.long;
      nave(ctx).wall.visible = false;
      lamp(3, 8, 6, -18, 0x6a90ff, 7);
      return look([mix(-6, -1, share), mix(1.8, 3, share), mix(12, 0, share)], [mix(9, 6, share), mix(27, 20, share), mix(-30, -46, share)], 62,
        {roll: mix(-0.12, 0.04, share), tall: [[mix(-2, 1, share), 2, mix(14, 4, share)], [5, mix(30, 24, share), -32], 76]});
    },
    // down along one falling rope of honey
    ride(ctx) {
      const share = ctx.age / ctx.long;
      // the second fall of the right row
      const x = nave(ctx).half * 0.56 - 0.4, z = -22;
      lamp(3, x - 5, mix(36, 4, share), z + 8, 0xffc060, 2.4);
      return look([x - mix(8, 5, share), mix(40, 5, share), z + mix(10, 12, share)], [x, mix(32, 2.5, share), z - 2], 52, {roll: mix(0.3, -0.1, share)});
    },
    lake(ctx) {
      const one = place("lake");
      const share = ctx.age / ctx.long;
      one.coil.visible = true;
      one.coil.show(ctx.t, {swell: 1 + ctx.beat.hit * 0.2});
      one.rain.visible = !!ctx.done.queen;
      one.lake.show({rain: ctx.done.queen ? 1 : 0, rings: 2});
      one.bees.move(ctx.t, streamAt, 0.8);
      lamp(0, 5, 2, 6, 0xffa030, 3 + ctx.now.bass * 5);
      return look([mix(-16, 8, share), mix(2.6, 6, share), mix(38, 28, share)], [0, mix(10, 7, share), 0], 46,
        {tall: [[mix(-9, 5, share), mix(4, 7, share), 40], [0, 9, 0], 66]});
    },
    // rain of honey on the lake, the eye low over the water
    lakeRain(ctx) {
      const one = place("lake");
      const share = ctx.age / ctx.long;
      one.coil.visible = false;
      one.rain.visible = true;
      one.rain.show(ctx.t * 17, {centre: vec(0, 14, -8), wide: 46, high: 30, long: 3});
      one.lake.show({rain: 1.4, rings: 2, rise: 0.5 - share * 0.4});
      one.bees.move(ctx.t, streamAt, 0.6);
      lamp(0, -8, 3, -6, 0xffa030, 4 + ctx.now.bass * 5);
      return look([mix(6, -6, share), mix(1.4, 4.5, share), mix(26, 34, share)], [0, mix(5, 7, share), -20], 52);
    },
    // under the skin of the lake, looking up to the light
    under(ctx) {
      const one = place("skin");
      const share = ctx.age / ctx.long;
      for (const bubble of one.bubbles) {
        const {x, z, size, speed, phase} = bubble.userData;
        const high = ((phase + ctx.t * speed * 1.6) % 19) - 7;
        bubble.position.set(x + Math.sin(ctx.t + phase) * 0.3, high, z);
        bubble.scale.setScalar(size * smooth(-7, -4, high) * (1 - smooth(11, 11.8, high)));
      }
      one.motes.move(ctx.t, drift([0, 2, -12], 16, 9, 14, 0.8), 0.7);
      // nothing but deep water below
      shared.uSunCol.value.multiplyScalar(0.12);
      shared.uSkyLow.value.multiplyScalar(0.15);
      shared.uComb.value = 0;
      return look([mix(3, -2, share), mix(-5, 0, share), mix(9, 4, share)], [mix(1, 2, share), isTall ? 22 : 12, -15], 58, {roll: mix(-0.3, 0.15, share)});
    },
    thread(ctx) {
      const one = place("thread");
      const share = ctx.age / ctx.long;
      showThread(one, ctx, smooth(0, 1, share) * 0.62);
      lamp(0, 3, -2, -3, 0xffa030, 2.5 + ctx.now.bass * 3);
      // close on the spoon of the leaf as the thread pours from it, then down with it
      const down = smooth(0.15, 0.95, share);
      return look([mix(6.5, 2.5, down), mix(13.5, 4, down), mix(9, 23, down)], [mix(0.2, -1, down), mix(10.6, 6, down), 0], 40,
        {tall: [[mix(3.5, 1.5, down), mix(13, 5, down), mix(11, 23, down)], [mix(0.8, -0.4, down), mix(10, 5.6, down), 0], 52]});
    },
    threadEnd(ctx) {
      const one = place("thread");
      const share = ctx.age / ctx.long;
      const at = showThread(one, ctx, 0.62 + share * 0.38);
      lamp(0, 3, at, -3, 0xffa030, 2.5 + ctx.now.bass * 3);
      return look([mix(-3.5, 2.5, share), at + mix(1.8, 0.4, share), mix(10.5, 8, share)], [mix(0.6, 0, share), at + 0.5, 0], 36);
    },
    nursery(ctx) {
      const one = place("nursery");
      const share = ctx.age / ctx.long;
      showNursery(one, ctx);
      return look([mix(-7, 4, share), mix(9, 5, share), mix(12, 10, share)], [mix(-1, 1, share), mix(-1, 0, share), 0], 46);
    },
    // through a full cell: the eye goes close over the lamps and honey
    cellThrough(ctx) {
      const one = place("nursery");
      const share = ctx.age / ctx.long;
      showNursery(one, ctx);
      // this close, a bee walks on top of the glowing domes, or only the tips of its feelers would stick out of one
      for (const bee of one.bees) bee.position.z += 0.65;
      const spot = one.spots[3];
      for (let k = 0; k < 3; k += 1) shared.uLampCol.value[k].multiplyScalar(0.4);
      return look([mix(spot.x + 5, spot.x + 0.8, share), mix(spot.y + 4, spot.y + 0.9, share), mix(8, 4.2, share)], [spot.x - 0.6, spot.y - 0.2, 0.4], 46,
        {roll: mix(0.25, -0.15, share)});
    },
    forge(ctx) {
      const one = place("forge");
      const share = ctx.age / ctx.long;
      one.pour.show(ctx.t, {swell: 1 + ctx.beat.hit * 0.3, source: 16});
      one.vats.forEach((vat, k) => { vat.skin.position.y = 2.35 + ctx.beat.hit * 0.12 * Math.sin(k * 2 + ctx.beat.number); });
      one.bees.forEach((bee, k) => {
        const vat = one.vats[k % 3];
        const angle = 0.7 + k * 1.9;
        bee.position.set(vat.x + Math.cos(angle) * 2.75 * vat.big, (2.85 + 0.55) * vat.big, vat.z + Math.sin(angle) * 2.75 * vat.big);
        bee.scale.setScalar(0.75);
        bee.rotation.set(0, Math.PI - angle, 0);
        bee.pose(ctx.t + k, {fly: 0.75, stopped: ctx.beat.hit});
      });
      one.sparks.move(ctx.t, drift([0, 7, -7], 13, 9, 9, 2.6), 0.5 + ctx.now.intensity);
      shared.uGlow.value = 0.6;
      lamp(0, -4.4, 4.5, -1, 0xff8a18, 2.4 + ctx.now.bass * 4);
      lamp(1, 4, 5, -4.5, 0xff9a20, 1.8 + ctx.now.mid * 4);
      lamp(2, -13, 9, 2, 0x5a84f0, 4 + ctx.now.high * 4);
      return look([mix(-10, 3, share), mix(7.5, 9, share), mix(12, 13, share)], [mix(-2, 0, share), mix(2.4, 2, share), -5], 46,
        {tall: [[mix(-7, 1, share), mix(12, 14, share), 15], [mix(-2, 0, share), 2, -5], 62]});
    },
    // the bee's dance in the light of one cell
    dance(ctx) {
      const one = place("dance");
      const share = ctx.age / ctx.long;
      showDance(one, ctx);
      return look([mix(-4, 2, share), mix(-9, -6, share), mix(15, 12.5, share)], [0, 0.2, 0.5], 40);
    },
    // from over the dancer's back
    beeBack(ctx) {
      const one = place("dance");
      const [x, y, heading] = showDance(one, ctx);
      const share = ctx.age / ctx.long;
      const far = mix(5.2, 4, share);
      camera.up.set(0, 0, 1);
      const wide = isTall ? 58 : 40;
      camera.position.set(x - Math.cos(heading) * far, y - Math.sin(heading) * far, mix(4.6, 3.8, share));
      camera.lookAt(x + Math.cos(heading) * 1.6, y + Math.sin(heading) * 1.6, 0.9);
      return wide;
    },
    seal(ctx) {
      const one = place("seal");
      const share = ctx.age / ctx.long;
      const round = mix(-1, 1, smooth(0, 1, share));
      // the ant walks round below the seal with its crumb
      const x = mix(-5.6, 0.4, share), y = -5 - Math.sin(share * 3) * 0.4;
      one.ant.position.set(x, y, 0.9);
      one.ant.quaternion.copy(spin.setFromAxisAngle(vec(0, 0, 1), -0.16 * Math.cos(share * 3))).multiply(flatTurn);
      one.ant.scale.setScalar(1.25);
      one.ant.pose(ctx.t);
      lamp(0, mix(-8, 7, share), 5, 5, 0xffc060, 2.6 + ctx.now.bass * 2.5);
      lamp(1, 8, -6, 4, 0x5a80e0, 3);
      return look([round * 3.4, mix(-3.4, -1.6, share), mix(19.5, 16.5, share)], [0, -0.9, 0.5], 36,
        {tall: [[round * 2, -2, mix(24, 21, share)], [0, -0.8, 0.5], 40]});
    },
    city(ctx) {
      const one = place("city");
      const share = ctx.age / ctx.long;
      showCity(one, ctx);
      // from low over the water, looking up, so the city fills the picture and the lake only its foot
      return look([mix(-36, -12, share), mix(-5, 0, share), mix(70, 58, share)], [0, mix(30, 32, share), 0], 44,
        {tall: [[mix(-22, -6, share), -5, mix(78, 68, share)], [0, 30, 0], 56]});
    },
    cityNear(ctx) {
      const one = place("city");
      const share = ctx.age / ctx.long;
      showCity(one, ctx);
      return look([mix(24, 10, share), mix(3, 13, share), mix(29, 23, share)], [mix(4, 0, share), mix(27, 32, share), -2], 52, {roll: -0.08});
    },
    // from a bee's back, along the streams over the lake
    streams(ctx) {
      const one = place("city");
      const share = ctx.age / ctx.long;
      showCity(one, ctx);
      const leader = one.near[0];
      const x = mix(34, 6, share), y = 10 + share * 11, z = mix(40, 22, share);
      leader.visible = true;
      leader.position.set(x, y, z);
      leader.scale.setScalar(1.7);
      leader.rotation.set(0.1, Math.atan2(18, -28), 0.2, "YZX");
      leader.pose(ctx.t, {fly: 1, stopped: ctx.beat.hit});
      lamp(0, x + 3, y + 3, z + 3, 0xffb050, 5);
      lamp(1, x - 4, y, z + 2, 0x6a8ae0, 3);
      return look([x + 5.6, y + 3.4, z + 6.4], [x - 4.5, y - 0.2, z - 4.5], 46);
    },
    amberNear(ctx) {
      const one = place("amber");
      const share = ctx.age / ctx.long;
      showAmber(one, ctx);
      return look([mix(8, 4, share), mix(2.5, 0.6, share), mix(10, 9, share)], [0, mix(0.6, 0.1, share), 0], 40, {tall: [[mix(5, 2, share), 1.5, mix(14, 13, share)], [0, 0.8, 0], 48]});
    },
    amber(ctx) {
      const one = place("amber");
      const share = smooth(0, 1, ctx.age / ctx.long);
      showAmber(one, ctx);
      return look([mix(-4, -1, share), mix(-1.5, 0.4, share), mix(11, 19, share)], [0, mix(0.4, 1.8, share), 0], 40);
    },
  };

  function streamAt(k, t, out) {
    const s = (k * 0.618 + t * 0.022 * (1 + (k % 3) * 0.3)) % 1, lane = k % 5;
    return out.set((s - 0.5) * 130, 7 + lane * 4 + Math.sin(s * 14 + lane) * 2.5 + Math.sin(k) * 0.8, -30 + lane * 8 + Math.sin(s * 9 + lane * 2) * 9);
  }
  function showWorkers(one, ctx, pace) {
    one.bees.forEach((bee, k) => {
      const phase = ctx.t * 0.05 * pace + k * 1.7;
      const x = -9 + k * 6 + Math.sin(phase) * 3, y = -2 + (k % 3) * 4 + Math.cos(phase * 0.7) * 2.5;
      const at = one.great.surface(x, y).add(one.great.position);
      walkOnWall(bee, at.x, at.y, at.z + 0.2, Math.atan2(-Math.sin(phase * 0.7) * 1.75, Math.cos(phase) * 3), 1.35);
      bee.pose(ctx.t + k, {walk: pace, fly: (ctx.beat.number + k * 3) % 12 > 8 ? 0.6 : 0, stopped: ctx.beat.hit});
    });
  }
  function showThread(one, ctx, gone) {
    const top = one.top;
    const long = mix(8, 16.5, smooth(0, 1, gone));
    const thick = mix(0.34, 0.04, smooth(0, 0.85, gone));
    const end = top.y - long;
    // one smooth round thread from the leaf's tip down
    one.tube.set((s, out) => out.set(top.x + Math.sin(ctx.t * 0.8) * 0.25 * s * s, top.y + 0.05 - s * long, top.z),
      // it gathers in a full neck at the tip, grows thin, and carries slow round beads down
      (s) => thick * (1.05 - 0.45 * s + 0.9 * Math.exp(-s * 8) + 0.14 * Math.sin(s * 14 - ctx.t * 3.4)) * (0.6 + 0.4 * smooth(0, 0.012, s)));
    one.drop.show(vec(top.x + Math.sin(ctx.t * 0.8) * 0.25, end + 0.15, top.z), 0.34 + gone * 0.34 + ctx.beat.hit * 0.07, 0.05, ctx.t);
    one.motes.move(ctx.t, drift([0, 3, -7], 13, 11, 8, 0.3), 0.5 + ctx.now.intensity);
    return end - 0.5;
  }
  function showNursery(one, ctx) {
    one.lamps.show(0.85 + ctx.beat.hit * 0.55);
    shared.uGlow.value = 0.35;
    one.bees.forEach((bee, k) => {
      const x = [-4.5, 3.5, 1][k] + Math.sin(ctx.t * 0.25 + k * 2) * 1.2, y = [2.6, -3, 5][k] + Math.cos(ctx.t * 0.2 + k) * 0.8;
      walkOnWall(bee, x, y, 0.45, Math.atan2(-Math.sin(ctx.t * 0.2 + k) * 0.16, Math.cos(ctx.t * 0.25 + k * 2) * 0.3), 0.85);
      bee.pose(ctx.t + k, {walk: 0.7, nod: Math.sin(ctx.t * 3 + k) * 0.15});
    });
    one.motes.move(ctx.t, drift([0, 0, 4], 12, 10, 4, 0.5), 0.6);
    for (const [number, index, colour] of [[0, 0, 0xffa030], [1, 4, 0xffb040], [2, 9, 0xff9828]]) {
      const spot = one.spots[index];
      lamp(number, spot.x, spot.y, spot.z + 1, colour, 1.4 + ctx.beat.hit * 1.6 + ctx.now.bass);
    }
    lamp(3, -10, 10, 8, 0x5070c8, 3);
  }
  // the figure the bee runs: a straight waggle up the middle and a half circle back, left and right in turn
  function danceAt(t) {
    const period = 4.36, turn = Math.floor(t / period), share = t / period - turn, side = turn % 2 ? 1 : -1;
    if (share < 0.42) {
      const s = share / 0.42;
      return [Math.sin(s * 30) * 0.12, mix(-2.2, 2.2, s), Math.PI / 2 + Math.sin(s * 40) * 0.18, 1];
    }
    const s = (share - 0.42) / 0.58;
    return [side * Math.sin(s * Math.PI) * 3, mix(2.2, -2.2, s) + Math.sin(s * TAU) * 0.3, Math.atan2(-4.4, side * Math.cos(s * Math.PI) * 9.4), 0];
  }
  function showDance(one, ctx) {
    const [x, y, heading, waggle] = danceAt(ctx.t);
    walkOnWall(one.hero, x, y, 0.3, heading, 1.35);
    one.hero.pose(ctx.t, {walk: 1, waggle, fly: waggle * 0.22, stopped: ctx.beat.hit});
    one.others.forEach((bee, k) => {
      const angle = k * 1.26 + 0.5, far = 4.3 + (k % 2) * 0.9;
      const bx = Math.cos(angle) * far, by = Math.sin(angle) * far;
      // each watcher turns its head to the dancer
      walkOnWall(bee, bx, by, 0.3, Math.atan2(y - by, x - bx), 0.95);
      bee.pose(ctx.t + k * 3, {walk: 0.15});
    });
    one.motes.move(ctx.t, drift([0, 0, 5], 8, 8, 3, 0.4), 0.8);
    shared.uGlow.value = 0.55;
    lamp(0, x * 0.3, y * 0.3 + 1, 3.6, 0xffc468, 2.2 + ctx.beat.hit * 2.5);
    lamp(1, 9, -7, 5, 0x5a80e0, 3);
    return [x, y, heading];
  }
  function showCity(one, ctx) {
    one.lake.position.y = -8;
    one.lake.show({rain: ctx.done.queen ? 0.6 : 0});
    one.bees.move(ctx.t, (k, t, out) => {
      // streams of far bees go to the city and round it
      const lane = k % 6, s = (k * 0.618 + t * (0.025 + lane * 0.004)) % 1, angle = s * TAU + lane;
      const wide = 34 + lane * 6 + Math.sin(s * 19 + k) * 1.5;
      return out.set(Math.cos(angle) * wide, 14 + lane * 5 + Math.sin(angle * 2 + lane) * 7 + Math.sin(k * 3.7) * 1.2, Math.sin(angle) * wide * 0.55);
    }, 0.7 + ctx.now.intensity * 0.6);
    one.near.forEach((bee, k) => {
      const angle = ctx.t * 0.22 + k * 2.1;
      bee.visible = true;
      bee.position.set(Math.cos(angle) * (20 + k * 4), 14 + k * 6 + Math.sin(angle * 2), Math.sin(angle) * 14 + 14);
      bee.rotation.set(0, -angle - Math.PI / 2, 0);
      bee.scale.setScalar(1.2);
      bee.pose(ctx.t + k, {fly: 1, stopped: ctx.beat.hit});
    });
    shared.uGlow.value = 1.35 + ctx.beat.hit * 0.5;
    lamp(0, -18, 20, 14, 0xffa030, 8 + ctx.now.bass * 10);
    lamp(1, 20, 34, 12, 0xffb848, 7 + ctx.now.mid * 10);
  }
  function showAmber(one, ctx) {
    // time runs thick and stops
    const since = ctx.t - 161.5;
    const slow = since < 0 ? ctx.t : 161.5 + 3.2 * (1 - Math.exp(-Math.min(since, 9) / 3.2));
    one.bee.position.set(0.1, -0.25 + Math.sin(slow * 2) * 0.1, 0.3);
    // seen from its side, so that head, coat, rings and wings all show
    one.bee.rotation.set(0.3, -0.15 + Math.sin(slow * 0.4) * 0.12, 0.3);
    one.bee.scale.setScalar(1.6);
    one.bee.pose(slow, {fly: 0.8, walk: 0.5, slow: Math.sin(slow * 4) * 0.6});
    one.rain.show(slow * 2.4, {centre: vec(0, 5, -6), wide: 34, high: 24, long: 2});
    one.motes.move(slow, drift([0, 1, -2], 11, 10, 9, 0.7), 0.8);
    shared.uTime.value = slow;
    shared.uSunSize.value = 5;
    shared.uKick.value *= 1 - smooth(165, 171, ctx.t);
    lamp(0, 6, 4, 4, 0xffb040, 3);
    lamp(1, -7, -3, 4, 0x5a80e0, 3);
    lamp(2, -3.6, 1.5, 1.6, 0xffc060, 1.6 * (1 - smooth(170, 176, ctx.t)) + 1);
  }

  // ---- the events ----
  const EVENTS = {
    // 1. the great cell bulges and bursts; 2. the wave comes through the nave; 3. the eye is inside it
    flood(ctx) {
      const share = ctx.age / ctx.long;
      if (share < 0.3) {
        const s = share / 0.3;
        const one = place("breach");
        const lake = nave({...ctx}, {falls: false});
        lake.group.visible = false;
        const burst = ctx.age - ctx.long * 0.23;
        // it pushes out at once, and jumps further on every beat
        one.breach.show(ctx.t, clamp(0.12 + 0.88 * smooth(-0.3, 0.75, s) + ctx.beat.hit * 0.14), burst);
        lamp(0, -12, 6, 20, 0xffc070, 2.4 + ctx.beat.hit * 3);
        lamp(1, -18, 8, 14, 0x5a80e0, 4);
        lamp(2, 16, -8, 14, 0x6a90ff, 3);
        return look([mix(-34, -2, s), mix(-17, 0, s), mix(52, 29, s)], [0, mix(2, -3, s), 0], 46, {roll: burst > 0 ? Math.sin(burst * 40) * 0.05 * Math.exp(-burst * 2) : mix(-0.16, 0, s),
          tall: [[mix(-18, -3, s), mix(-11, -3, s), mix(62, 44, s)], [0, -2, 0], 54]});
      }
      if (share < 0.7) {
        const s = (share - 0.3) / 0.4;
        const one = nave(ctx, {falls: false});
        const wave = place("wave");
        const z = mix(-52, -8, s * (0.65 + s * 0.35));
        wave.wave.position.set(0, 0, z);
        // it is there at once and stands to the vaults by the time a third of it is past; the light inside grows before the eye goes in
        const high = mix(36, 46, smooth(0, 0.34, s));
        wave.wave.show(ctx.t, {high, wide: 130, power: 0.04 + 1.5 * smooth(0.4, 1, s)});
        for (const bridge of one.bridges) bridge.visible = -38 > z + 4;
        one.wall.visible = false;
        one.lake.show({rings: 3, rise: 0.4 + s});
        // the hall grows dark before the wave
        shared.uSunCol.value.multiplyScalar(1 - s * 0.45);
        shared.uGlow.value = 0.55;
        shared.uMoonCol.value.multiplyScalar(0.5);
        lamp(0, -18, 6, z + 20, 0xff9018, 2 + ctx.beat.hit * 3);
        // warm light runs along the rolling edge and the cold moon along its side
        lamp(1, mix(-14, 14, s), high + 12, z + 16, 0xffc070, 5);
        lamp(2, 26, 24, z + 14, 0x6a90ff, 5);
        // it starts in among the pillars, so the wall is wide, and gives way before it so that nothing it carries fills the lens
        const cz = mix(0, 28, smooth(0.15, 0.95, s)) - smooth(0.9, 1, s) * 4;
        return look([mix(7, -2, s), mix(5, 14, smooth(0, 0.8, s)), cz], [mix(-2, 0, s), mix(17, 23, s), z], 68,
          {roll: Math.sin(ctx.t * 9) * 0.015 * s - (1 - s) * 0.08, tall: [[mix(6, -2, s), mix(6, 15, smooth(0, 0.75, s)), cz + 10], [0, mix(20, 26, s), z], 78]});
      }
      const s = (share - 0.7) / 0.3;
      const one = place("depth");
      one.depth.show(ctx.t, ctx.age - ctx.long * 0.7);
      shared.uSunCol.value.set(0xffc050);
      lamp(0, 4, 5, 3, 0xffb040, 5 + ctx.beat.hit * 5);
      lamp(1, -6, -2, 4, 0x5a80e0, 2);
      // carried round the swimmer, close up to it, then up towards the light
      const rise = smooth(0.65, 1, s), round = mix(-0.85, 0.8, s), far = mix(10, 5.2, smooth(0, 0.6, s)) + rise * 2;
      return look([mix(-1, 1, s) + Math.sin(round) * far, mix(2.2, -2, smooth(0, 0.6, s)) + rise * 3, -1.5 + Math.cos(round) * far],
        [mix(-1.6, 0.8, s), rise * 3.2, -1.8], 54, {roll: mix(0.55, -0.35, s)});
    },
    // 1. the lake heaves and honey climbs on itself; 2. the bee of honey beats her wings once a bar; 3. she falls back as rain
    queen(ctx) {
      const one = place("queen");
      const setting = place("lake");
      const share = ctx.age / ctx.long;
      const grow = smooth(0, 0.3, share), rise = smooth(0.04, 0.42, share), fall = (share - 0.78) * ctx.long;
      // a bar of four beats: one beat of her wings
      const bar = ((ctx.beat.number % 4) + ctx.beat.share) / 4;
      const stroke = rise < 0.99 ? 0.3 : Math.cos(bar * TAU);
      one.queen.show(ctx.t, {grow, rise, fall, stroke});
      setting.coil.visible = setting.rain.visible = false;
      setting.lake.show({rise: grow * (1 - smooth(0, 2, fall)) * 0.8, rings: 3, rain: fall > 0 ? 1.6 : 0, ring: rise > 0.99 && fall < 0 ? bar : -1});
      setting.bees.move(ctx.t, streamAt, 0.5);
      shared.uWind.value = smooth(0.8, 1, rise) * (1 - smooth(0, 1.5, fall)) * (0.4 + 5 * Math.pow(Math.max(0, Math.sin(bar * TAU)), 2));
      // under her the sky is darker, so her ropes stand black against it with gold in them
      shared.uSkyLow.value.multiplyScalar(0.55);
      lamp(0, -26, 34, 14, 0xffd090, 3.5 + ctx.beat.hit * 3);
      lamp(1, 26, 36, 10, 0x6a8ae8, 5);
      if (share < 0.3) {
        const s = share / 0.3, angle = mix(-0.9, -0.3, s);
        return look([Math.sin(angle) * mix(44, 56, s), mix(4, 10, s), Math.cos(angle) * mix(44, 56, s)], [0, mix(7, 17, s), 0], 50,
          {tall: [[Math.sin(angle) * mix(80, 96, s), mix(8, 12, s), Math.cos(angle) * mix(80, 96, s)], [0, mix(8, 18, s), 0], 62]});
      }
      if (share < 0.78) {
        const s = (share - 0.3) / 0.48, angle = mix(-0.3, 0.75, smooth(0, 1, s));
        const far = mix(56, 76, smooth(0, 0.35, s)) - smooth(0.6, 1, s) * 8;
        return look([Math.sin(angle) * far, mix(10, 6, s) + smooth(0.55, 1, s) * 30, Math.cos(angle) * far], [0, mix(19, 23, s), 0], 50,
          {tall: [[Math.sin(angle) * far * 1.25, mix(10, 36, smooth(0.5, 1, s)), Math.cos(angle) * far * 1.25], [0, 22, 0], 62]});
      }
      // down with the rain, and round; the moon hangs over it and catches every drop
      const s = (share - 0.78) / 0.22, angle = mix(0.75, 1.9, s), far = mix(68, 48, smooth(0, 1, s));
      lamp(0, 0, 36, 8, 0x6a90ff, 7);
      lamp(1, 20, 26, -10, 0x6a8ae8, 4);
      return look([Math.sin(angle) * far, mix(36, 10, smooth(0, 1, s)), Math.cos(angle) * far], [0, mix(23, 11, s), 0], 52, {roll: s * 0.2});
    },
    // 1. heat: the cathedral turns soft and hangs; 2. all turns in one great whirl; 3. the hive builds itself anew, ring after ring on the beat
    melt(ctx) {
      const one = place("melt");
      const share = ctx.age / ctx.long;
      shared.uMeltAt.value.set(0, 0, 0);
      shared.uMelt.value = smooth(-0.03, 0.26, share);
      // the front of the new comb jumps outwards with each beat
      const beats = ctx.beat.number - beatAt(ctx.from + ctx.long * 0.68).number + smooth(0, 0.45, ctx.beat.share);
      const front = share > 0.68 ? Math.max(0, beats) * 7.5 : 0;
      shared.uFront.value = front;
      shared.uSunDir.value.set(mix(-0.6, 0.5, share), 0.35, 0.55).normalize();
      lamp(0, mix(-20, 14, share), 12, 22, 0xffd090, 9 + ctx.beat.hit * 12);
      lamp(1, 20, -14, 18, 0x5a80e8, 16);
      lamp(2, -22, 16, 20, 0x6a90ff, 10);
      one.melt.show(ctx.t, {age: ctx.age, sag: smooth(-0.14, 0.24, share), open: smooth(0.27, 0.44, share) * 150, close: front, rebuilt: smooth(0.68, 0.9, share)});
      if (share < 0.3) {
        const s = share / 0.3;
        return look([mix(14, -6, s), mix(-4, -10, s), mix(62, 54, s)], [mix(2, 0, s), mix(6, -4, s), 0], 46,
          {roll: mix(-0.14, 0.04, s), tall: [[mix(8, -4, s), mix(-6, -10, s), mix(66, 58, s)], [0, mix(4, -4, s), 0], 56]});
      }
      if (share < 0.68) {
        const s = (share - 0.3) / 0.38;
        return look([mix(-6, 4, s), mix(-10, 0, s), mix(54, 40, s)], [0, mix(-4, 0, s), 0], 46,
          {roll: mix(0.04, 0.3, s), tall: [[mix(-4, 2, s), mix(-8, 0, s), mix(58, 46, s)], [0, 0, 0], 56]});
      }
      const s = (share - 0.68) / 0.32;
      // close on the first new cells, then drawn back and across the whole new wall
      return look([mix(4, -26, smooth(0.35, 1, s)), mix(0, -14, s), mix(40, 58, smooth(0, 1, s))], [mix(0, 8, smooth(0.5, 1, s)), mix(0, 6, smooth(0.5, 1, s)), 0], 46,
        {roll: mix(0.3, 1.0, s), tall: [[mix(2, -14, s), mix(0, -16, s), mix(46, 56, s)], [0, mix(0, 4, s), 0], 56]});
    },
  };

  function setMood(name, done) {
    const mood = MOODS[name];
    shared.uSunCol.value.set(mood.sun[0]);
    shared.uSunDir.value.set(mood.sun[1], mood.sun[2], mood.sun[3]).normalize();
    shared.uMoonCol.value.set(mood.moon[0]);
    shared.uMoonDir.value.set(mood.moon[1] * (isTall ? 0.5 : 1), mood.moon[2], mood.moon[3]).normalize();
    shared.uSkyHigh.value.set(mood.high);
    shared.uSkyLow.value.set(mood.low);
    shared.uSkyDown.value.set(mood.down);
    shared.uFog.value.set(mood.fog);
    shared.uFogNear.value = mood.near;
    shared.uFogFar.value = mood.far;
    shared.uDisc.value = mood.disc;
    shared.uComb.value = mood.comb;
    shared.uSunSize.value = 1;
    // after each event the night is deeper: the gold grows darker and the moon stronger
    const later = Object.keys(done).length;
    shared.uSunCol.value.lerp(new THREE.Color(0xd89850), later * 0.14);
    shared.uMoonCol.value.multiplyScalar(1 + later * 0.22);
    shared.uSkyHigh.value.lerp(new THREE.Color(0x0c1440), later * 0.28);
  }
  const MOOD_OF = {
    drop: "moon", dropFall: "moon", coil: "gold", coilTop: "gold", first: "gold", beeClose: "gold", wall: "gold", wallLow: "nave",
    nave: "nave", naveFar: "nave", falls: "nave", ride: "nave", lake: "lake", lakeRain: "lake", under: "gold", thread: "moon", threadEnd: "moon",
    nursery: "nursery", cellThrough: "nursery", forge: "forge", dance: "quiet", beeBack: "quiet", seal: "gold", city: "dusk", cityNear: "dusk", streams: "dusk",
    amberNear: "gold", amber: "lake", flood: "nave", queen: "lake", melt: "forge",
  };

  function draw(t, now) {
    const beat = beatAt(t);
    const entry = lookUp(t);
    const name = entry.event ? entry.event.kind : study ?? entry.view;
    const done = Object.fromEntries(eventList.filter((event) => t >= event.to).map((event) => [event.kind, true]));
    const ctx = {t, now, beat, from: entry.from, long: entry.to - entry.from, age: t - entry.from, done};
    shared.uTime.value = t;
    shared.uKick.value = Math.max(beat.hit, now.kick * 0.5);
    shared.uBeat.value = beat.number;
    shared.uMelt.value = shared.uWhirl.value = shared.uFront.value = shared.uWind.value = 0;
    shared.uSoaked.value = done.flood ? 1 : 0;
    shared.uMarble.value = done.melt ? 0.6 : 0;
    shared.uGlow.value = 1;
    for (let k = 0; k < 4; k += 1) lamp(k, 0, -999, 0, 0x000000, 0);
    for (const one of Object.values(placeDict)) one.group.visible = false;
    setMood(MOOD_OF[name], done);
    const fov = (entry.event ? EVENTS[name] : VIEWS[name])(ctx);

    // into and out of an event the eye whips round, so no cut is seen
    let whip = 0;
    for (const event of eventList) {
      // the flood changes its view twice on the way, and the eye whips round there too
      const inside = event.kind === "flood" ? [0.3, 0.7].map((share) => mix(event.from, event.to, share)) : [];
      for (const edge of [event.from, event.to, ...inside]) {
        const age = t - edge;
        if (Math.abs(age) < 0.45) whip = (age < 0 ? 1 : -1) * (1 - Math.abs(age) / 0.45) ** 2 * 0.36;
      }
    }
    camera.rotateOnWorldAxis(camera.up, whip * (isTall ? 0.6 : 1));
    // the picture jumps on each beat
    camera.fov = Math.min(100, fov) * (1 - beat.hit * 0.03);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // honey is drawn over what was drawn before it, which it bends
    const lakes = Object.values(placeDict).filter((one) => one.group.visible && one.lake).map((one) => one.lake);
    const seen = lakes.map((lake) => lake.visible);
    for (const lake of lakes) lake.visible = false;
    camera.layers.set(0);
    renderer.setRenderTarget(back);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    camera.layers.enableAll();
    lakes.forEach((lake, k) => { lake.visible = seen[k]; });
    stage.bloom.strength = 0.26 + 0.16 * now.kick;
    stage.render(t, now.snare * 0.25 + (entry.event ? now.kick * 0.5 : 0));
  }

  return {draw, facts: () => ({
    events: eventList.map((event) => ({kind: event.kind, from: +event.from.toFixed(2), to: +event.to.toFixed(2)})),
    program: timeline.map((entry) => `${entry.from.toFixed(1)} ${entry.event ? entry.event.kind.toUpperCase() : entry.view}`),
  })};
}
