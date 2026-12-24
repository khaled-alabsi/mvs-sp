// A night desert of pale dunes with ten thousand mirrors, and the moon lives in them: each shows another moon. The mirrors turn on
// the beat as one body. A crest of tall mirrors is the equalizer, and moonlight beams are the second. In the loudest parts all
// mirrors burst into splinters that make a new moon, the eye flies through mirror after mirror, or the moon comes down and wears them.
import * as THREE from "three";
import {buildPipeline, buildShared, duneAt, MOST_NEAR, PLACES, TAU, WORLDS} from "../kit/mirrormoon-common.js";
import {buildMirrorMaterial, buildMirrorSet, FRAMES, SHAPES} from "../kit/mirrormoon-mirrors.js";
import {buildBigMoon, buildGuests, buildSplinters} from "../kit/mirrormoon-things.js";
import {buildWorld, canyonSurface, canyonWall} from "../kit/mirrormoon-world.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";

// What this song shows: from which second (moved to the nearest beat), in which place, and which view
const PROGRAM = [
  [0, "dunes", "open"], [7.8, "dunes", "walk"], [15.6, "dunes", "wave"], [23.4, "dunes", "name"],
  [31.6, "salt", "lake"], [39, "salt", "crest"], [47, "salt", "above"], [54.5, "wood", "poles"],
  [66, "wood", "inside"], [74, "wood", "poles"], [78, "canyon", "canyon"], [85, "canyon", "walls"], [89, "canyon", "moth"],
  [92.8, "storm", "storm"], [99, "storm", "beams"], [105, "storm", "beams"], [110.5, "clear", "above"],
  [116.5, "clear", "giant"],
  [124.3, "dunes", "handTop"], [129.4, "dunes", "handSide"], [134.3, "dunes", "handFar"],
  [139.3, "clear", "along"], [144.3, "clear", "over"], [149.2, "storm", "beams"], [158.9, "storm", "storm"],
  [164.6, "clear", "halo"], [169, "dawn", "pale"], [174.2, "dawn", "last"],
];
const MOST_FIELD = 1700;
const CREST = 64;
const SCALES = 1500;

export function buildMirrormoon({renderer, song, random, study}) {
  renderer.shadowMap.enabled = false;
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const aspect = size.x / size.y;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 1500);
  const shared = buildShared();
  const world = buildWorld(shared);
  const material = buildMirrorMaterial(shared);
  const field = buildMirrorSet(material, MOST_FIELD, {round: 28, steps: 7});
  const heroes = buildMirrorSet(material, 320, {round: 128, steps: 30});
  const crest = buildMirrorSet(material, CREST, {round: 32, steps: 6});
  const scales = buildMirrorSet(material, SCALES, {round: 16, steps: 3});
  const splinters = buildSplinters(shared, 5200, 90);
  const moon = buildBigMoon(shared);
  const guests = buildGuests(shared);
  const extras = buildExtras(shared);
  scene.add(world.sky, world.ground, world.canyon, world.beams, world.sand, field, heroes, crest, scales, splinters, moon, guests, extras);
  const pipeline = buildPipeline(renderer, scene, camera);

  // ---- time ----
  const pulseList = song.buildPulse();
  const beatNumber = (t) => {
    let low = 0, high = pulseList.length;
    while (low < high) { const middle = (low + high) >> 1; if (pulseList[middle].t <= t) low = middle + 1; else high = middle; }
    return low - 1;
  };
  const beatAt = (t) => {
    const number = beatNumber(t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.488;
    const power = pulseList[number]?.s ?? 0.3;
    const age = number < 0 ? 9 : t - start;
    return {number, share: clamp((t - start) / (end - start)), age, hit: power * Math.exp(-age * 8)};
  };
  const onBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), 0);
  const travelAt = (t) => song.read(song.travelled, t);

  // ---- the extreme events: one in each long loud part, from its loudest place on ----
  const spanList = song.findExtremeSpans(0.8).filter((span) => span.to - span.from >= 13 && span.from > 20).slice(-3);
  const kindList = ["shatter", "through", "descend"].map((kind) => [random(), kind]).sort().map(([, kind]) => kind);
  const eventList = spanList.map((span, number) => {
    const loudest = song.parts.filter((part) => part.t >= span.from && part.t < span.to).sort((one, two) => two.level - one.level)[0];
    let from = Math.max(span.from, loudest.t);
    const to = Math.min(from + 12.2, span.to - 1.5);
    from = Math.min(from, to - 11);
    return {kind: kindList[number], from: onBeat(from), to: onBeat(to)};
  });

  const planList = PROGRAM.map(([from, place, view]) => ({from: from ? onBeat(from) : 0, place, view}));
  const free = planList.filter((entry) => !eventList.some((event) => entry.from >= event.from - 2.5 && entry.from < event.to - 0.3));
  for (const event of eventList) {
    const before = planList.findLast((entry) => entry.from <= event.from);
    // each event has its own night, whatever place it breaks into
    free.push({from: event.from, place: event.kind === "descend" ? "dunes" : event.kind === "shatter" ? "clear" : before.place, view: "event", event});
    const under = planList.findLast((entry) => entry.from <= event.to + 0.3);
    const next = free.filter((entry) => entry.from >= event.to - 0.01).sort((one, two) => one.from - two.from)[0];
    if (under && (!next || next.from - event.to > 2.5)) free.push({...under, from: event.to});
  }
  const timeline = free.sort((one, two) => one.from - two.from);
  timeline.forEach((entry, number) => { entry.to = timeline[number + 1]?.from ?? song.seconds; });

  // ---- where the field's mirrors stand, per place ----
  const layoutDict = {};
  // every kind of moon lives in every place; few glasses hold the one that fills them with craters
  const MOONS = [0, 1, 2, 3, 5, 6, 0, 1, 3, 6, 7, 4];
  function layoutOf(place) {
    if (layoutDict[place]) return layoutDict[place];
    const chance = buildRandom(place.length * 131 + place.charCodeAt(0));
    const mood = PLACES[place];
    const list = [];
    const put = (x, z, extra = {}) => {
      const kind = chance();
      const shape = kind < 0.3 ? SHAPES.round : kind < 0.72 ? SHAPES.tall : kind < 0.84 ? SHAPES.shard : SHAPES.scallop;
      const grow = 0.25 + Math.pow(chance(), 2.2) * 0.95;
      const wide = shape === SHAPES.tall ? grow * 0.62 : grow;
      const high = shape === SHAPES.tall ? grow * (1.2 + chance() * 0.7) : shape === SHAPES.round && chance() < 0.55 ? grow * (1.35 + chance() * 0.3) : grow;
      const frame = shape === SHAPES.shard ? FRAMES.bare : shape === SHAPES.scallop ? (chance() < 0.7 ? FRAMES.gold : FRAMES.silver) : Math.floor(chance() * 3);
      list.push({x, z, y: duneAt(x, z, mood.dune) + high * (0.62 + chance() * 0.35), wide, high, shape, frame, yaw: (chance() - 0.5) * 1.2,
        tilt: -0.04 - chance() * 0.22, roll: (chance() - 0.5) * 0.5, world: MOONS[Math.floor(chance() * MOONS.length)], rnd: chance(), free: 1, ...extra});
    };
    if (place === "canyon") {
      // large ones set into the rock in three rows, with rock between them
      for (const side of [-1, 1]) {
        for (const [row, level] of [2.4, 7.2, 12].entries()) {
          for (let n = 0; n < 15; n += 1) {
            const z = 28 - n * 8 - row * 2.7 - chance(), high = level + (chance() - 0.5) * 0.7, grow = 1.6 + chance() * 0.45;
            put(canyonSurface(side, z, high) - side * 1.8, z, {y: high, yaw: -side * (Math.PI / 2 - 0.62), tilt: (chance() - 0.5) * 0.08, roll: (chance() - 0.5) * 0.12,
              wide: grow * (row === 1 ? 1 : 0.8), high: grow * (row === 1 ? 1 : 1.12), free: 0});
          }
        }
      }
      for (let k = 0; k < 30; k += 1) {
        const side = k % 2 ? 1 : -1;
        put(side * (5 + chance() * 6), 20 - chance() * 100);
      }
    } else {
      const count = place === "salt" ? 900 : place === "wood" ? 1500 : 3600;
      for (let k = 0; k < count; k += 1) {
        const far = 7 + Math.pow(chance(), 0.85) * (place === "salt" ? 100 : 135), angle = chance() * TAU;
        const x = Math.cos(angle) * far, z = Math.sin(angle) * far - 14;
        // a way stays open before the eye, and a lane for the crest
        if (Math.abs(x) < 5.5 && z > -12) continue;
        if (Math.abs(x) < 34 && z > -34 && z < -19) continue;
        if (place === "wood") {
          const lift = 0.8 + chance() * 4.2;
          put(x, z, {pole: true});
          list.at(-1).y += lift;
        } else put(x, z);
      }
      // small ones as a hand lie in the sand, on the way too
      for (let k = 0; k < (place === "salt" ? 60 : 260); k += 1) {
        const x = (chance() - 0.5) * 36, z = 20 - chance() * 34, grow = 0.09 + chance() * 0.2;
        put(x, z, {shape: k % 3 === 0 ? SHAPES.shard : SHAPES.round, frame: k % 3, wide: grow, high: grow * (1 + chance() * 0.4), y: duneAt(x, z, mood.dune) + grow * 0.35,
          tilt: -0.5 - chance() * 0.8, yaw: (chance() - 0.5) * 3, free: 0});
      }
    }
    layoutDict[place] = list;
    return list;
  }

  // the turn the wave gives a mirror, as the card works it out
  function waveYaw(mirror, beats, wave) {
    const phase = beats * 0.5 - Math.hypot(mirror.x, mirror.z) / 22;
    const odd = ((Math.floor(phase) % 2) + 2) % 2;
    const go = smooth(0, 0.3, phase - Math.floor(phase));
    return wave * (mix(odd, 1 - odd, go) - 0.5);
  }

  // ---- what a view places ----
  let heroList = [], throughList = null;
  function hero(spec) {
    const made = {shape: SHAPES.round, frame: FRAMES.silver, world: 0, wide: 1.5, high: spec.wide ?? 1.5, yaw: 0, tilt: 0, roll: 0, rnd: 0.31, free: 0, ...spec};
    heroes.add_(made);
    heroList.push(made);
    return made;
  }
  const ground = (x, z) => duneAt(x, z, shared.uDune.value, shared.uShift.value);

  // frames a thing: `wide` and `high` are half its size, so it is whole in the wide and in the tall picture alike
  function frame(target, wide, high, azimuth, elevation, fov = 40) {
    const eff = isTall ? fov * 1.3 : fov;
    const tanV = Math.tan(eff * Math.PI / 360), tanH = tanV * aspect;
    const far = Math.max(high / tanV, wide / tanH);
    camera.position.set(target[0] + Math.sin(azimuth) * Math.cos(elevation) * far, target[1] + Math.sin(elevation) * far, target[2] + Math.cos(azimuth) * Math.cos(elevation) * far);
    camera.position.y = Math.max(ground(camera.position.x, camera.position.z) + 0.7, camera.position.y);
    camera.lookAt(...target);
    return eff;
  }
  function stand(from, to, fov = 44) {
    camera.position.set(...from);
    camera.position.y = Math.max(ground(from[0], from[2]) + 0.7, from[1]);
    camera.lookAt(...to);
    return isTall ? fov * 1.3 : fov;
  }

  // three mirrors in one dune, each with its own moon
  function three(ctx, spread = isTall ? 2.5 : 5) {
    // in a tall picture the great one stands in front and higher, the two others small before its foot, so none hides another
    const high = isTall ? 0.9 : 1, small = isTall ? 0.55 : 1, forward = isTall ? 3.4 : 0;
    const middle = isTall ? 1.3 : 0;
    hero({x: 0, z: -1.5, y: ground(0, -1.5) + 3.1 * high + middle, wide: 2.3 * high, high: 3.1 * high, frame: FRAMES.gold, shape: SHAPES.scallop, world: 3, yaw: -0.08, tilt: -0.08, rnd: 0.22});
    hero({x: -spread * (isTall ? 0.75 : 1), z: 0.6 + forward, y: ground(-spread, 0.6 + forward) + 1.7 * small, wide: 1.35 * small, high: 2.0 * small, shape: SHAPES.tall, world: 2, yaw: 0.38, tilt: -0.14, roll: 0.07, rnd: 0.61});
    hero({x: spread * (isTall ? 0.75 : 1), z: 1.2 + forward, y: ground(spread, 1.2 + forward) + 1.35 * small, wide: 1.45 * small, frame: FRAMES.wood, world: 1, yaw: -0.42, tilt: -0.18, rnd: 0.47});
  }

  const VIEWS = {
    open(ctx) {
      three(ctx);
      const near = smooth(0, ctx.long, ctx.age);
      return frame([0, mix(3.6, 3.2, near), -1], isTall ? 4.2 : mix(8.6, 6.4, near), mix(5.2, 3.9, near), mix(-0.34, 0.06, near), mix(0.015, 0.05, near), 42);
    },
    // round one mirror, so that the moon in it wanders
    walk(ctx) {
      const share = ctx.age / ctx.long;
      const y = ground(0, 0) + 2.9;
      hero({x: 0, z: 0, y, wide: 2.6, high: 2.9, world: 6, tilt: -0.05, rnd: 0.13});
      hero({x: -7, z: -7, y: ground(-7, -7) + 2, wide: 1.3, high: 2.2, shape: SHAPES.tall, frame: FRAMES.wood, world: 5, yaw: 0.6});
      hero({x: 6.5, z: -5, y: ground(6.5, -5) + 1.3, wide: 1.4, world: 1, frame: FRAMES.gold, yaw: -0.5});
      guests.spoon(2.4, ground(2.4, 3.6) + 0.18, 3.6, 0.7 + share);
      return frame([0, y - 0.2, 0], 3.7, 3.7, mix(-0.27, 0.25, share), mix(0.02, 0.11, share), 40);
    },
    // along the wave of turning mirrors, to the horizon
    wave(ctx) {
      const share = ctx.age / ctx.long;
      const x = mix(-5, 3, share), z = mix(24, 6, share);
      for (const [hx, hz, k] of [[-6, -6, 0], [7.5, -11, 1], [-3.5, -17, 2]]) {
        hero({x: hx, z: hz, y: ground(hx, hz) + 2.1, wide: 1.4, high: 2.2, world: [5, 2, 3][k], shape: k === 1 ? SHAPES.round : SHAPES.tall,
          frame: k, yaw: Math.sin(ctx.beats * Math.PI / 4 + k) * 0.7, tilt: -0.1, rnd: 0.2 + k * 0.2});
      }
      return stand([x, mix(6.5, 4.2, share), z], [x * 0.3, mix(3.4, 4.2, share), z - 30], 46);
    },
    // a silver mirror is seen as it turns, and on its back the name is scratched
    name(ctx) {
      const turn = smooth(1.7, 2.9, ctx.age) * Math.PI + smooth(6.6, 7.8, ctx.age) * Math.PI;
      const y = ground(0, 0) + 3.2;
      hero({x: 0, z: 0, y, wide: 2.7, high: 2.3, world: 1, yaw: turn, free: -1, rnd: 0.37, frame: FRAMES.silver});
      for (const [x, z, k] of [[-6.5, -6, 0], [6, -8, 1]]) hero({x, z, y: ground(x, z) + 2, wide: 1.2, high: 2, shape: SHAPES.tall, world: k ? 4 : 2, frame: 1 + k, yaw: 0.3 - k * 0.6});
      return frame([0, y, 0], 3.3, 3.2, 0.1 - ctx.age * 0.02, 0.03, 40);
    },
    // the salt lake, with a second sky
    lake(ctx) {
      const share = ctx.age / ctx.long;
      for (const [x, z, k] of [[isTall ? -2.6 : -6, -3, 0], [isTall ? 2.4 : 5, -8, 1], [0, -15, 2], [isTall ? -4 : -13, -13, 3], [isTall ? 5 : 14, -4, 4]]) {
        hero({x, z, y: 2.1 + (k % 3) * 0.4, wide: 1.25 + (k % 2) * 0.3, high: 2.0 + (k % 3) * 0.4, shape: k % 2 ? SHAPES.round : SHAPES.tall, frame: k % 3,
          world: [2, 5, 4, 1, 7][k], yaw: Math.sin(ctx.beats * Math.PI / 4 + k * 1.3) * 0.5, tilt: -0.03, rnd: 0.1 + k * 0.17});
      }
      guests.moth(ctx.t, -1.8, 2.2, 3, isTall ? 0.45 : 0.55);
      return stand([mix(-4, 4, share), mix(1.6, 3.4, share), mix(14, 11, share)], [0, 3.6, -10], 48);
    },
    // the crest of tall mirrors that rise by their band
    crest(ctx) {
      const share = ctx.age / ctx.long;
      return stand([mix(-9, 8, share), mix(8, 4.5, share), isTall ? 14 : 3], [mix(-2, 2, share), 5, -28], isTall ? 46 : 52);
    },
    // along the crest at the height of the sand, one tall mirror after the other
    along(ctx) {
      const share = ctx.age / ctx.long;
      const reach = isTall ? 13.5 : 31;
      const x = mix(-reach * 1.1, -reach * 0.35, share);
      return stand([x, 1.6, -20 - share], [x + reach * 0.85, 3.6, -29], 56);
    },
    // from above, along the wave of turning mirrors
    over(ctx) {
      const share = ctx.age / ctx.long;
      for (const [hx, hz, k] of [[-6, -1, 0], [5, -8, 1], [-2, -17, 2], [9, -21, 3]]) {
        hero({x: hx, z: hz, y: ground(hx, hz) + 2.6, wide: 2.2, high: 2.8, world: [0, 2, 6, 3][k], shape: k % 2 ? SHAPES.round : SHAPES.tall,
          frame: k % 3, yaw: Math.sin(ctx.beats * Math.PI / 2 + k) * 0.6, tilt: -0.4, rnd: 0.2 + k * 0.21});
      }
      return stand([mix(-9, 8, share), mix(11.5, 8.5, share), mix(17, 9, share)], [mix(-2, 2, share), 0.5, -11], 46);
    },
    // straight down on a field of light points
    above(ctx) {
      for (let k = 0; k < 8; k += 1) {
        const angle = k / 8 * TAU + ctx.beats * 0.05;
        const x = Math.cos(angle) * 7, z = Math.sin(angle) * 7 - 10;
        hero({x, z, y: ground(x, z) + 1.5, wide: 1.5, world: k, yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle)), tilt: -0.85, frame: k % 3, shape: k % 2 ? SHAPES.scallop : SHAPES.round, rnd: k / 8});
      }
      hero({x: 0, z: -10, y: ground(0, -10) + 0.9, wide: 3.2, world: 4, tilt: -1.4, frame: FRAMES.gold, shape: SHAPES.scallop});
      const fov = frame([0, 0, -10], isTall ? 10 : 17, isTall ? 17 : 11, 0.1, 1.2 - ctx.age * 0.015, 46);
      camera.rotateZ(-0.2 + ctx.age * 0.05);
      return fov;
    },
    // a wood of mirrors on thin poles
    poles(ctx) {
      const share = ctx.age / ctx.long;
      for (const [x, z, k] of [[-3.6, -2, 0], [3.8, -8, 1], [-4.5, -15, 2], [3, -23, 3]]) {
        const y = 3 + (k % 2) * 2.2 + Math.sin(ctx.beats * 0.3 + k) * 0.3;
        hero({x: isTall ? x * 0.6 : x, z, y, wide: 1.3, high: 1.3 + (k % 3) * 0.5, world: [4, 3, 6, 2][k], frame: k % 3, shape: k % 2 ? SHAPES.tall : SHAPES.round,
          yaw: Math.sin(ctx.beats * Math.PI / 4 + k) * 0.7, rnd: 0.3 + k * 0.1, pole: true});
      }
      guests.moth(ctx.t, 1.2, 3.4, mix(5, -3, share), 0.5);
      return stand([mix(1.2, -1.4, share), mix(2, 3.4, share), mix(13, 1, share)], [0, mix(4.4, 3.8, share), -18], 50);
    },
    // from inside a mirror outwards
    inside(ctx) {
      const share = smooth(0, ctx.long, ctx.age);
      const y = 4;
      hero({x: 0, z: 0, y, wide: isTall ? 3.1 : 5.2, high: isTall ? 5 : 3.7, frame: FRAMES.gold, empty: true, rnd: 0.8, roll: share * 0.12 - 0.06});
      for (const [x, z, k] of [[-2.2, -9, 0], [2.6, -13, 1], [0, -22, 2]]) {
        hero({x, z, y: y - 0.6 + k * 0.7, wide: 1.4, high: 1.4 + k * 0.5, world: [2, 4, 1][k], frame: (k + 1) % 3, yaw: Math.sin(ctx.beats * Math.PI / 4 + k) * 0.6, pole: true});
      }
      return stand([Math.sin(share * 2) * 0.5, y + 0.2, mix(3.4, 10.5, share)], [0, y, -8], 50);
    },
    // the canyon whose walls are set with mirrors
    canyon(ctx) {
      const share = ctx.age / ctx.long;
      const z = mix(22, 2, share);
      for (const [x, hz, k] of [[-4, -12, 0], [4.5, -22, 1]]) hero({x, z: hz, y: ground(x, hz) + 2.2, wide: 1.5, high: 2.3, shape: SHAPES.tall, world: k ? 3 : 2, frame: k * 2, yaw: 0.3 - k * 0.6});
      return stand([Math.sin(z * 0.035) * 5, mix(2.2, 5, share), z], [Math.sin((z - 30) * 0.035) * 5, mix(7, 6, share), z - 30], 52);
    },
    // close before one wall, its rows of mirrors going away
    walls(ctx) {
      const share = ctx.age / ctx.long;
      const z = mix(-2, -13, share);
      return stand([canyonWall(1, z, 4) * 0.2, mix(3.4, 8, share), z + 9], [canyonWall(-1, z - 9, 7) + 2, 7, z - 9], 48);
    },
    moth(ctx) {
      const y = ground(0, -18) + 2.6;
      hero({x: 0, z: -18, y, wide: 2.2, high: 2.5, world: 3, frame: FRAMES.wood, yaw: -0.2 + ctx.age * 0.08, rnd: 0.55});
      guests.moth(ctx.t * 0.7, -0.2, y, -14.5, 0.85);
      return frame([0, y, -18], 3.4, 3.2, 0.35 - ctx.age * 0.1, 0.04, 40);
    },
    // sand flies, with light in it
    storm(ctx) {
      const share = ctx.age / ctx.long;
      for (const [x, z, k] of [[-4.5, -4, 0], [4, -9, 1], [-1, -16, 2], [9, -2, 3]]) {
        hero({x: isTall ? x * 0.6 : x, z, y: ground(x, z) + 2.3, wide: 1.6, high: 2.2 + (k % 2) * 0.6, world: [4, 1, 7, 2][k], frame: k % 3, shape: k % 2 ? SHAPES.tall : SHAPES.scallop,
          yaw: Math.sin(ctx.beats * Math.PI / 2 + k) * 0.5, tilt: -0.14, roll: (k - 1.5) * 0.09, rnd: 0.2 + k * 0.15});
      }
      return stand([mix(5, -5, share), mix(3.6, 2, share), mix(13, 9, share)], [0, 3.8, -10], 48);
    },
    // moonlight beams that the round mirrors throw to the sky
    beams(ctx) {
      const share = ctx.age / ctx.long;
      return stand([mix(-14, 10, share), mix(3, 9, share), isTall ? 24 : 15], [mix(-3, 2, share), 8, -30], 52);
    },
    // never been nearer: the moon in this mirror is as large as a house; from one step beside it is empty
    giant(ctx) {
      const share = ctx.age / ctx.long;
      const y = ground(0, 0) + 4.6;
      const aside = smooth(0.52, 0.86, share);
      hero({x: 0, z: 0, y, wide: 4.4, high: 4.6, world: 4, frame: FRAMES.silver, tilt: -0.04, rnd: 0.045, yaw: -aside * 0.36});
      guests.moth(ctx.t, -4.2, 3, 3, 0.55);
      return frame([0, y - 0.3, 0], mix(5.9, 4.9, smooth(0, 0.5, share)), mix(5.9, 5.0, smooth(0, 0.5, share)), aside * 0.85, 0.01, 40);
    },
    // the quiet part: one hand mirror in the sand, the moon in it, a grain runs over the glass
    handTop(ctx) {
      const at = handMirror(ctx);
      return frame([0, at, 0.5], 2.0, 2.3, -0.15 + ctx.age * 0.05, 1.05 - ctx.age * 0.02, 36);
    },
    handSide(ctx) {
      const at = handMirror(ctx);
      return frame([0, at + 0.2, 0.2], 1.9, 1.6, 0.75 - ctx.age * 0.09, 0.4, 36);
    },
    handFar(ctx) {
      const at = handMirror(ctx);
      const share = ctx.age / ctx.long;
      // round it, mirrors that sleep half under the sand
      for (const [x, z, k] of [[-4.5, -5, 0], [5, -7, 1], [-2, -12, 2], [8, -15, 3], [-9, -13, 4], [1.5, -19, 5]]) {
        hero({x: isTall ? x * 0.55 : x, z, y: ground(x, z) + 0.6 + (k % 3) * 0.3, wide: 0.9 + (k % 2) * 0.4, high: 1.2 + (k % 3) * 0.3, shape: k % 2 ? SHAPES.tall : SHAPES.round,
          frame: k % 3, world: [0, 5, 1, 0, 6, 5][k], yaw: 0.4 - k * 0.15, tilt: -0.35, roll: (k - 2.5) * 0.12, rnd: k * 0.19});
      }
      guests.moth(ctx.t * 0.6, -1.2, 1.9, -1.5, 0.45);
      return frame([0, at + mix(0.4, 1.8, share), -1], mix(2.6, 7.5, share), mix(2.4, 6, share), -0.3 + share * 0.2, mix(0.36, 0.2, share), 40);
    },
    halo(ctx) {
      const share = ctx.age / ctx.long;
      for (const [x, z, k] of [[-5, -5, 0], [5.5, -8, 1]]) hero({x, z, y: ground(x, z) + 2, wide: 1.3, high: 2, shape: SHAPES.tall, world: k ? 5 : 2, frame: k, yaw: 0.3 - k * 0.6});
      return stand([mix(2, -3, share), mix(2.2, 3.2, share), 14], [mix(2, 4, share), 9, -20], 50);
    },
    // one mirror after the other turns pale and shows only sky
    pale(ctx) {
      const share = ctx.age / ctx.long;
      for (const [x, z, k] of [[-4.5, -3, 0], [4, -7, 1], [-1.5, -13, 2]]) {
        hero({x: isTall ? x * 0.65 : x, z, y: ground(x, z) + 2.1, wide: 1.5, high: 2.1, world: [2, 4, 0][k], frame: k, shape: k === 1 ? SHAPES.round : SHAPES.tall, rnd: 0.25 + k * 0.25, yaw: 0.25 - k * 0.2});
      }
      return stand([mix(-2, 2, share), mix(5, 3, share), mix(17, 12, share)], [0, 3, -10], 46);
    },
    // in the last and smallest the moon stays
    last(ctx) {
      const share = smooth(0, ctx.long, ctx.age);
      const y = ground(0, 2) + 0.75;
      hero({x: 0, z: 2, y, wide: 0.7, high: 0.85, world: 0, frame: FRAMES.silver, tilt: -0.16, free: 0.1, rnd: 0.5});
      return frame([0, y + mix(0.5, 0.15, share), 2], mix(2.2, 1.15, share), mix(2.4, 1.3, share), mix(0.3, -0.05, share), 0.09, 38);
    },
    // ---- single set-ups for work on the pictures ----
    frames(ctx) {
      for (const [x, kind, k] of [[-3.3, FRAMES.silver, 0], [0, FRAMES.wood, 1], [3.3, FRAMES.gold, 2]]) {
        hero({x, z: 0, y: 3, wide: 1.25, high: 1.6, frame: kind, world: [0, 2, 6][k], shape: k === 2 ? SHAPES.round : SHAPES.round, rnd: 0.2 + k * 0.2, yaw: 0.12});
      }
      return frame([0, 3, 0], 4.9, 2.1, 0.02 * ctx.t, 0.05, 36);
    },
    three(ctx) {
      three(ctx, 4.6);
      return frame([0, 3, -1], 7, 4, -0.8 + (ctx.t % 12) / 11 * 1.6, 0.06, 40);
    },
  };

  function handMirror(ctx) {
    const y = ground(0, 0) + 0.46;
    hero({x: 0, z: 0, y, wide: 1.15, high: 1.35, tilt: -1.42, world: 0, frame: FRAMES.silver, rnd: 0.07, free: 0.1});
    extras.hand(ctx.t, y);
    // splinters of older mirrors half under the sand round it, and a spoon someone lost
    const chance = buildRandom(555);
    for (let k = 0; k < 26; k += 1) {
      const angle = chance() * TAU, far = 2.2 + chance() * 5, grow = 0.1 + chance() * 0.22;
      const x = Math.cos(angle) * far, z = Math.sin(angle) * far - 0.5;
      hero({x, z, y: ground(x, z) + grow * 0.25, wide: grow, high: grow * 1.3, shape: k % 2 ? SHAPES.shard : SHAPES.round, frame: k % 3 ? FRAMES.bare : FRAMES.gold,
        world: [0, 5, 4, 0, 2][k % 5], yaw: chance() * TAU, tilt: -1.1 - chance() * 0.4, rnd: chance()});
    }
    guests.spoon(-2.1, ground(-2.1, 1.3) + 0.14, 1.3, 2.4, 0.55);
    return y;
  }

  // ---- the events ----
  const EVENTS = {
    shatter(ctx) {
      const a = ctx.age, age = a - 3;
      shared.uCrack.value = a < 3 ? smooth(0.1, 2.3, a) * 80 : 0;
      shared.uBurst.value = a < 3 ? 0 : age * 110 + 2;
      splinters.visible = a >= 3;
      splinters.uniforms.uAge.value = age;
      splinters.uniforms.uBall.value.set(0, 24, -55, 13);
      shared.uCaustic.value = smooth(6, 7.4, age);
      // the old moon goes while the splinters hang, long before the new one stands there
      shared.uMoonSize.value *= 1 - smooth(0.3, 2.8, age);
      if (a < 3) {
        for (const [x, z, k] of [[-5, -7, 0], [4.5, -10, 1], [0, -16, 2]]) {
          hero({x: isTall ? x * 0.6 : x, z, y: ground(x, z) + 2.3, wide: 1.6, high: 2.3, world: [2, 5, 4][k], frame: k, shape: k === 1 ? SHAPES.round : SHAPES.tall, yaw: 0.25 - k * 0.25, free: 1, rnd: 0.2 + k * 0.3});
        }
        const still = Math.min(a, 2.5);
        return stand([4.5 - still * 2.6, 6.5 - still * 0.9, 15 - still * 2.6], [0, 2.4, -12], 48);
      }
      // first step: the burst in slow time, seen from the sand
      if (age < 2.3) return stand([age * 0.4, 2.2, 14 - age * 0.8], [0, 9 + age, -14], 58);
      // second step: up through them
      if (age < 4.5) {
        const up = smooth(2.3, 4.5, age);
        return stand([mix(0.92, 0, up), mix(2.2, 22, up), mix(12.2, -4, up)], [0, mix(11.3, 19, up), mix(-14, -45, up)], 58);
      }
      // third step: back, as they stream together, and round the new moon
      const round = clamp((age - 6) / Math.max(1, ctx.long - 9));
      const fov = frame([0, 24, -55], 18, mix(24, 21, round), mix(0.6, -0.55, round), mix(0.02, 0.17, round), 46);
      const back = smooth(4.5, 6.2, age);
      camera.position.lerpVectors(new THREE.Vector3(0, 22, -4), camera.position.clone(), back);
      camera.lookAt(0, mix(19, 24, back), mix(-45, -55, back));
      return mix(isTall ? 75 : 58, fov, back);
    },
    // into one mirror and out of another, each time another desert under another moon
    through(ctx) {
      // the last step goes through an open frame into the row of all frames
      const STEPS = [4, 3, 3, 2, 2, 1, 1, 2];
      const ORDER = [2, 3, 4, 0, 1, 5, 7, 5];
      const LAST = STEPS.length - 1;
      const startBeat = beatNumber(ctx.from + 0.05);
      const gone = ctx.beat.number - startBeat + ctx.beat.share;
      let before = 0, step = 0;
      while (step < STEPS.length && gone >= before + STEPS[step]) before += STEPS[step++];
      field.visible = false;
      const night = (number) => {
        const one = WORLDS[number];
        shared.uTop.value.set(one.top);
        shared.uHor.value.set(one.hor);
        shared.uSand.value.set(one.sand);
        shared.uMoon.value.set(one.moon);
        shared.uKey.value.set(one.moon);
        shared.uMoonSize.value = one.size;
        shared.uMoonKind.value = one.kind;
        shared.uStars.value = 1;
        shared.uShift.value = number * 37;
      };
      shared.uDune.value = 0.4;
      shared.uMoonDir.value.set(0.06, 0.2, -1).normalize();
      const y = 4.6;
      // the mirrors that stand along the way in the world of one step
      const along = (number) => {
        const chance = buildRandom(number + 900);
        return Array.from({length: 22}, (_, k) => {
          const side = k % 2 ? 1 : -1, x = side * (4.6 + chance() * 9), z = 9 - (k / 22) * 34 - chance() * 3, big = 0.7 + chance() * 1.5;
          return {x, z, big, shape: chance() < 0.5 ? SHAPES.tall : SHAPES.round, world: Math.floor(chance() * 8), frame: k % 3, yaw: -side * 0.45, rnd: chance()};
        });
      };
      const stands = (one, shift) => ({...one, y: duneAt(one.x, one.z, 0.4, shift) + one.big * 1.1, wide: one.big * 0.75, high: one.big * 1.3, free: 0});
      const startAt = (number) => [Math.sin(number * 2.4) * 2.2, y + Math.cos(number * 1.7) * 1.2, 14];
      // the row: each frame behind the last mirror, rising clear of the sand, winding a little
      const rowAt = (z) => [Math.sin((z + 1) * 0.032) * 1.6, mix(y, 9, smooth(5, 45, -z))];
      const row = (number, turned) => {
        const z = -1 - number * 3.4, [x, high] = rowAt(z);
        hero({x, z, y: high, wide: 4.4, high: 4.4, world: number % 8, frame: [2, 0, 1, 0][number % 4], shape: number % 4 < 2 ? SHAPES.round : SHAPES.scallop, empty: true,
          rnd: (number * 0.618) % 1, roll: number * 0.13 * turned});
      };
      // the moon waits at the end of the row
      const endMoon = (z, size) => {
        const [x, high] = rowAt(z);
        moon.visible = size > 0.01;
        moon.position.set(x, high, z);
        moon.scale.setScalar(size * (1 + ctx.beat.hit * 0.12));
      };
      if (step === LAST) {
        const share = (gone - before) / STEPS[step];
        night(ORDER[step - 1]);
        const to = WORLDS[5], blend = smooth(0.1, 1, share);
        for (const [uniform, key] of [["uTop", "top"], ["uHor", "hor"], ["uSand", "sand"], ["uMoon", "moon"], ["uKey", "moon"]]) shared[uniform].value.lerp(new THREE.Color(to[key]), blend);
        shared.uMoonSize.value *= 1 - smooth(0, 0.6, share);
        shared.uDyed.value = blend;
        // the frames come to stand in the line one behind the other
        row(0, 0);
        for (let k = 1; k <= Math.min(40, share * 60); k += 1) row(k, 0);
        for (const one of along(step)) hero(stands(one, shared.uShift.value));
        endMoon(-70, smooth(0.2, 1, share) * 3);
        const way = Math.pow(share, 1.5), [sx, sy] = startAt(step);
        camera.position.set(sx * (1 - way), y + (sy - y) * (1 - way), mix(14, -0.8, way));
        camera.lookAt(0, y, -12);
        return isTall ? mix(66, 74, share) : mix(52, 62, share);
      }
      if (step < LAST) {
        if (step > 0) night(ORDER[step - 1]);
        const share = (gone - before) / STEPS[step];
        const way = Math.pow(share, 1.5);
        hero({x: 0, z: -1, y, wide: 4.3, high: 4.3, world: ORDER[step], frame: [2, 0, 1, 2, 0, 2, 0, 2][step], shape: step % 3 === 1 ? SHAPES.round : SHAPES.scallop, free: 2, rnd: 0.3 + step * 0.07});
        for (const one of along(step)) hero(stands(one, shared.uShift.value));
        // what the window shows: the next world's mirrors, which are seen in it but stand nowhere here
        const next = startAt(step + 1);
        shared.uPortal.value.set(next[0], next[1] - y, next[2] + 0.8);
        shared.uNext.value = ORDER[(step + 1) % STEPS.length];
        throughList = [...(step + 1 === LAST ? [] : [{x: 0, z: -1, y: y + 0.4, wide: 4.3, high: 4.3, yaw: 0}]),
          ...along(step + 1).filter((one) => one.z < -2).slice(0, MOST_NEAR - 1).map((one) => stands(one, ORDER[step] * 37))];
        const [sx, sy] = startAt(step);
        // it ends just before the glass, never nearer than what the eye can see
        camera.position.set(sx * (1 - way), y + (sy - y) * (1 - way), mix(14, -0.6, way));
        camera.lookAt(0, y, -12);
        camera.rotateZ((step % 2 ? 1 : -1) * (1 - share) * 0.14);
        return isTall ? 66 : 52;
      }
      // all frames stand in one line: down a shaft of a thousand moons
      const left = ctx.t - (pulseList[startBeat + before]?.t ?? ctx.from);
      night(5);
      shared.uDyed.value = 1;
      const far = left * 22 + left * left * 11;
      // on from where the last step came to, the same way and no cut: the eye only goes faster
      const camZ = -0.8 - far;
      const passed = Math.max(0, Math.floor((-camZ - 1) / 3.4));
      const turned = smooth(0, 0.8, left);
      for (let k = Math.max(0, passed - 1); k < passed + 42; k += 1) row(k, turned);
      for (const one of along(LAST)) hero(stands(one, ORDER[LAST - 1] * 37));
      shared.uShift.value = ORDER[LAST - 1] * 37;
      const [x, high] = rowAt(camZ), [bx, by] = rowAt(camZ - 24);
      camera.position.set(x, high, camZ);
      camera.lookAt(bx, mix(4.6, by, smooth(0, 0.5, left)), camZ - mix(11.2, 24, smooth(0, 0.5, left)));
      camera.rotateZ(left * left * 0.3);
      shared.uMoonSize.value = 0.001;
      endMoon(Math.min(-70, camZ - 34), 3 + left * 0.9);
      return mix(isTall ? 74 : 62, isTall ? 80 : 66, turned);
    },
    // the moon comes down, sand rises to it, and every mirror lays itself round it
    descend(ctx) {
      const a = ctx.age;
      // it falls fast: in two seconds it fills half the sky
      const near = smooth(0, 2.3, a);
      const radius = mix(26, 19, near);
      const at = new THREE.Vector3(0, mix(74, 22, near), mix(-150, -28, near));
      const beat = 1 + ctx.beat.hit * 0.045 * smooth(4, 6, a);
      moon.visible = true;
      moon.position.copy(at);
      moon.scale.setScalar(radius * beat);
      moon.rotation.y = a * 0.07;
      // there is one moon only: the sky's is this one now
      shared.uMoonSize.value = 0.001;
      world.sand.visible = true;
      world.sand.uniforms.uThreads.value = smooth(0.5, 1.7, a);
      world.sand.uniforms.uTo.value.set(at.x, at.y, at.z, radius);
      shared.uColumn.value.set(at.x, 16, at.z, smooth(0.8, 2.6, a));
      shared.uMoonDir.value.set(0, 0.55, -0.83).normalize();
      // the scales: from where they stood to their place on the ball
      const chance = buildRandom(311);
      const golden = Math.PI * (3 - Math.sqrt(5));
      scales.visible = true;
      for (let k = 0; k < SCALES; k += 1) {
        const angle = chance() * TAU, out = 5 + Math.sqrt(chance()) * 44, delay = chance(), big = 0.36 + chance() * 0.22, turnOf = chance();
        const sx = Math.cos(angle) * out, sz = Math.sin(angle) * out - 30;
        const high = 1 - 2 * (k + 0.5) / SCALES, round = Math.sqrt(1 - high * high), lon = k * golden + a * 0.3;
        const nx = Math.cos(lon) * round, nz = Math.sin(lon) * round;
        const p = smooth(1.9 + delay * 2.8, 4.7 + delay * 2.8, a);
        const lift = smooth(0.2, 0.75, p), side = smooth(0.1, 1, p);
        const toX = at.x + nx * radius * 1.09 * beat, toY = at.y + high * radius * 1.09 * beat, toZ = at.z + nz * radius * 1.09 * beat;
        const yaw = Math.atan2(nx, nz);
        const startYaw = (turnOf - 0.5) * 1.4;
        const turn = Math.atan2(Math.sin(yaw - startYaw), Math.cos(yaw - startYaw));
        const sy = duneAt(sx, sz, shared.uDune.value) + big * 1.4;
        // each beat a wave runs down the ball and lifts its scales a little
        const ripple = 1 + ctx.beat.hit * 0.09 * Math.max(0, Math.sin(high * 7 - ctx.beats * 3.14));
        scales.add_({x: mix(sx, at.x + (toX - at.x) * ripple, side), y: mix(sy, at.y + (toY - at.y) * ripple, lift), z: mix(sz, at.z + (toZ - at.z) * ripple, side),
          wide: mix(big * 1.3, 0.7 + big * 0.2, p), high: mix(big * 2, 0.7 + big * 0.2, p), yaw: startYaw + turn * p + Math.sin(p * Math.PI) * 0.7, tilt: mix(-0.12, -Math.asin(high), p),
          shape: p > 0.4 ? SHAPES.tall : SHAPES.round, frame: p > 0.5 ? FRAMES.bare : k % 3, world: k % 8, rnd: (turnOf * 7.31) % 1, free: p > 0.2 ? 3 : 0});
      }
      if (a < 4.4) return stand([mix(-7, 4, a / 4.4), 3, mix(32, 27, a / 4.4)], [0, mix(mix(26, 20, near), 17, smooth(2, 4.4, a)), -30], 58);
      if (a < 8.6) return frame([0, 22, -28], 25, 23, mix(0.75, 0.15, (a - 4.4) / 4.2), -0.03, 44);
      // under it, and round: it hangs over the eye and beats
      const share = (a - 8.6) / Math.max(1, ctx.long - 8.6);
      return stand([mix(-28, 17, share), mix(1.8, 4, share), (isTall ? 32 : 18) - Math.sin(share * Math.PI) * 5], [0, mix(17, 22, share), -28], 58);
    },
  };

  // ---- the night of a place ----
  function setPlace(name, ctx) {
    const mood = PLACES[name];
    for (const [uniform, key] of [["uTop", "top"], ["uHor", "hor"], ["uSand", "sand"], ["uMoon", "moon"], ["uKey", "key"], ["uWarm", "warm"]]) shared[uniform].value.set(mood[key]);
    // the moon comes nearer in each part of the song
    const near = smooth(8, 150, ctx.t);
    shared.uMoonSize.value = mix(0.078, 0.17, near);
    shared.uMoonKind.value = 2;
    shared.uStars.value = mood.stars;
    shared.uDune.value = mood.dune;
    shared.uShift.value = 0;
    shared.uLake.value = mood.lake;
    shared.uHaze.value = mood.haze;
    const az = {dunes: 0.16, salt: -0.18, wood: 0.12, canyon: 0.02, storm: 0.22, clear: -0.14, dawn: 0.1}[name] * (isTall ? 0.55 : 1.5);
    const high = 0.25 + near * 0.06;
    shared.uMoonDir.value.set(Math.sin(az) * Math.cos(high), Math.sin(high), -Math.cos(az) * Math.cos(high));
  }

  // ---- the equalizers ----
  function showCrest(ctx, shown) {
    const bands = song.bandsAt(ctx.t);
    crest.clear_();
    crest.visible = shown > 0;
    if (!crest.visible) return;
    const reach = isTall ? 13.5 : 31;
    for (let k = 0; k < CREST; k += 1) {
      const share = k / (CREST - 1), x = (share - 0.5) * 2 * reach, z = -28 + Math.pow(x / reach, 2) * 8;
      const band = bands[k];
      const wide = reach / CREST * 0.82, high = (0.9 + Math.pow(band, 1.5) * 4.6 + ctx.beat.hit * 0.25) * shown;
      const foot = shared.uLake.value > 0.5 ? 0 : ground(x, z) - 0.2;
      crest.add_({x, z, y: foot + high * (1.05 - 0.1), wide, high, shape: SHAPES.tall, frame: FRAMES.silver, world: [5, 6, 3, 4, 2, 1][Math.floor(share * 5.99)],
        yaw: -x / reach * 0.35, rnd: share, free: 0.3});
    }
  }
  const beamColour = new THREE.Color();
  function showBeams(ctx, power) {
    world.beams.visible = power > 0;
    if (!world.beams.visible) return;
    world.beams.children.forEach((beam, k) => {
      const side = k % 2 ? 1 : -1, x = side * (3.5 + Math.floor(k / 2) * (isTall ? 2.1 : 5.4)), z = -38 - Math.floor(k / 2) % 3 * 7;
      const band = song.bandAt(ctx.t, (k + 0.5) / 14);
      beam.position.set(x, ground(x, z) + 1.6, z);
      beam.rotation.set(-0.15, 0, -side * (0.06 + Math.floor(k / 2) * 0.035) + Math.sin(ctx.beats * 0.4 + k) * 0.08);
      beam.scale.set(0.5 + band * 1.3, 5 + Math.pow(band, 1.6) * 46, 0.5 + band * 1.3);
      beam.uniforms.uColour.value.copy(beamColour.setHSL((0.5 + k * 0.045) % 1, 0.75, 0.66));
      beam.uniforms.uPower.value = power * (0.14 + band * 0.55 + ctx.beat.hit * 0.25);
      hero({x, z: z + 0.05, y: ground(x, z) + 1.5, wide: 1.1, world: k % 8, tilt: -1.1, frame: FRAMES.silver, rnd: k / 14});
    });
  }

  // ---- the near mirrors: they are seen in each other, shade the sand and throw light on it ----
  const forward = new THREE.Vector3();
  function chooseNear(layout, beats, wave) {
    camera.getWorldDirection(forward);
    const fx = camera.position.x + forward.x * 9, fz = camera.position.z + forward.z * 9;
    const list = (throughList ?? heroList).filter((one) => !one.empty).map((one) => ({one, yaw: one.yaw ?? 0, far: Math.hypot(one.x - fx, one.z - fz) - 40}));
    if (layout) {
      for (const one of layout) {
        const far = Math.hypot(one.x - fx, one.z - fz);
        if (far < 16) list.push({one, yaw: one.yaw + waveYaw(one, beats, wave), far});
      }
    }
    list.sort((one, two) => one.far - two.far);
    const chosen = list.slice(0, MOST_NEAR);
    chosen.forEach(({one, yaw}, k) => {
      const tilt = one.tilt ?? 0;
      shared.uNear.value[k].set(one.x, one.y, one.z, one.wide);
      shared.uNearWay.value[k].set(Math.sin(yaw) * Math.cos(tilt), -Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt), one.high);
    });
    shared.uNears.value = chosen.length;
  }

  let shownLayout = null;
  function showField(place) {
    const list = layoutOf(place);
    if (shownLayout !== place) {
      shownLayout = place;
      field.clear_();
      for (const one of list) field.add_(one);
      field.finish();
    }
    return list;
  }

  const lookAt = (t) => timeline.findLast((one) => one.from <= t) ?? timeline[0];

  function draw(t, now) {
    const beat = beatAt(t);
    const entry = lookAt(t);
    const beats = beat.number + smooth(0, 1, beat.share);
    const ctx = {t, now, beat, beats, from: entry.from, to: entry.to, long: entry.to - entry.from, age: t - entry.from};
    const event = entry.event;
    const done = (kind) => eventList.some((one) => one.kind === kind && t >= one.to);
    const view = event ? EVENTS[event.kind] : VIEWS[study ?? entry.view];
    const calm = !event && (entry.view.startsWith("hand") || entry.view === "last");
    Object.assign(shared.uTime, {value: t});
    shared.uBeats.value = beat.number + beat.share;
    shared.uHit.value = beat.hit;
    shared.uKick.value = now.kick;

    const reset = () => {
      setPlace(entry.place, ctx);
      shared.uCrack.value = shared.uBurst.value = shared.uCaustic.value = 0;
      shared.uColumn.value.set(0, 0, 0, 0);
      shared.uDyed.value = done("through") ? 0.8 : 0;
      shared.uHalo.value = done("descend") ? 1 : 0;
      shared.uFacet.value = done("shatter") ? 1 : 0;
      shared.uPale.value = entry.view === "last" ? 1 : smooth(167.5, 176, t);
      field.visible = true;
      heroes.clear_();
      heroList = [];
      throughList = null;
      shared.uPortal.value.set(0, 0, 0);
      shared.uNext.value = -1;
      scales.clear_();
      scales.visible = splinters.visible = moon.visible = false;
      world.sand.visible = false;
      world.sand.uniforms.uThreads.value = 0;
      guests.hide();
      extras.hide();
      camera.up.set(0, 1, 0);
    };
    // where the eye stands in the middle of this view: the home from which each mirror's moon is set
    reset();
    if (!event || event.kind === "shatter") {
      view({...ctx, age: ctx.long * 0.5, t: entry.from + ctx.long * 0.5});
      shared.uAnchor.value.copy(camera.position);
    } else shared.uAnchor.value.set(0, 4, 14);
    reset();
    camera.fov = view(ctx);
    // the same home for a moon thrown far off while the eye flies down the shaft
    if (event?.kind === "through") shared.uAnchor.value.copy(camera.position);

    const place = entry.place;
    const showsField = field.visible && !calm && !(event?.kind === "descend" && ctx.age > 5);
    const layout = showsField ? showField(place) : null;
    field.visible = showsField;
    if (calm) {
      // only a few far mirrors stand round the quiet one
      field.visible = false;
    }
    const wave = calm || entry.view === "name" ? 0 : (0.35 + now.intensity * 0.9) * (entry.view === "over" ? 2.2 : ["wave", "storm"].includes(entry.view) ? 1.7 : 1);
    shared.uWave.value = wave;
    world.ground.visible = true;
    world.canyon.visible = place === "canyon" && !event;
    const lonely = calm || ["name", "walk", "giant", "inside", "moth", "open"].includes(entry.view);
    const rising = smooth(24, 40, t);
    showCrest(ctx, event || calm || t > 169 || ["name", "canyon", "walls", "above", "over", "inside", "giant", "moth"].includes(entry.view) ? 0 : rising);
    showBeams(ctx, event || calm || t > 169 || lonely || place === "canyon" || entry.view === "above" ? 0 : entry.view === "beams" ? 1 : now.intensity * 0.4 * rising);
    if (place === "storm" && !event) {
      world.sand.visible = true;
      world.sand.uniforms.uStorm.value = 0.5 + now.intensity * 0.5;
    }
    shared.uSpots.value = calm ? 0.15 : entry.view === "above" ? 1.6 : 0.35 + now.intensity * 0.65;
    if (heroList.some((one) => one.pole) || layout?.some((one) => one.pole)) extras.poles([...heroList, ...(layout ?? [])].filter((one) => one.pole), ground);

    heroes.finish();
    crest.finish();
    scales.finish();
    chooseNear(layout, beat.number + beat.share, wave);

    // the picture jumps on each beat
    camera.fov = Math.min(100, camera.fov) * (1 - beat.hit * 0.035);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    world.sky.position.copy(camera.position);
    pipeline.bloom.strength = 0.26 + 0.22 * now.kick;
    pipeline.render(t, {split: now.snare * 0.3 + (event ? now.kick * 0.6 : 0), dim: Math.max(1 - smooth(0, 1.2, t), smooth(song.seconds - 1.6, song.seconds - 0.1, t)),
      swirl: beat.hit * (event ? 0.05 : 0.012)});
  }

  return {draw, facts: () => ({
    events: eventList.map((event) => ({kind: event.kind, from: +event.from.toFixed(2), to: +event.to.toFixed(2)})),
    program: timeline.map((entry) => `${entry.from.toFixed(1)} ${entry.event ? entry.event.kind.toUpperCase() : entry.place + " " + entry.view}`),
  })};
}

// the thin poles of the wood, and what belongs to the hand mirror: its handle and the grain that runs over its glass
function buildExtras(shared) {
  const group = new THREE.Group();
  // chased silver: a bright horizon and a dark sand mirrored round it
  const silver = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: "varying vec3 vAt, vNormal_; void main() { vNormal_ = mat3(modelMatrix) * normal; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `uniform vec3 uTop, uHor, uKey, uSand; varying vec3 vAt, vNormal_;
      void main() {
        vec3 view = normalize(vAt - cameraPosition), n = normalize(vNormal_), way = reflect(view, n);
        vec3 colour = way.y > 0.0 ? mix(uHor * 1.3, uTop * 2.0, way.y) : uSand * 0.25;
        colour += uKey * (pow(clamp(dot(way, normalize(vec3(-0.6, 0.6, 0.4))), 0.0, 1.0), 14.0) + exp(-pow(way.y * 6.0, 2.0)) * 0.35);
        colour *= 0.7 + 0.3 * sin(vAt.z * 38.0) * sin(atan(n.y, n.x) * 9.0) + 0.15;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.06, 1, 6).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({color: 0x2c4c50}), 1800);
  poles.frustumCulled = false;
  const handle = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 1.5, 20).rotateX(Math.PI / 2), silver);
  stick.position.z = 2.2;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), silver);
  knob.position.z = 3.05;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.06, 10, 24), silver);
  collar.position.z = 1.55;
  handle.add(stick, knob, collar);
  const grain = new THREE.Mesh(new THREE.IcosahedronGeometry(0.065, 0), new THREE.MeshBasicMaterial({color: new THREE.Color(0xffc878).multiplyScalar(2.2)}));
  const tail = Array.from({length: 24}, () => new THREE.Mesh(grain.geometry, new THREE.MeshBasicMaterial({color: 0xcfe0ff, transparent: true, opacity: 0.3})));
  group.add(poles, handle, grain, ...tail);
  const dummy = new THREE.Object3D();
  group.hide = () => { poles.visible = handle.visible = grain.visible = false; for (const one of tail) one.visible = false; };
  group.poles = (list, ground) => {
    poles.visible = true;
    poles.count = Math.min(list.length, 1800);
    for (let k = 0; k < poles.count; k += 1) {
      const one = list[k];
      dummy.position.set(one.x, one.y - one.high, one.z);
      dummy.scale.set(1, Math.max(0.1, one.y - one.high - ground(one.x, one.z) + 0.3), 1);
      dummy.updateMatrix();
      poles.setMatrixAt(k, dummy.matrix);
    }
    poles.instanceMatrix.needsUpdate = true;
  };
  // the glass of the hand mirror lies almost flat at the height `y`
  group.hand = (t, y) => {
    handle.visible = grain.visible = true;
    handle.position.set(0, y - 0.04, 0);
    const where = (time) => {
      const x = Math.sin(time * 0.55) * 0.75 + Math.sin(time * 1.7) * 0.1, z = Math.cos(time * 0.41) * 0.8;
      return [x, y + 0.075 - z * 0.15, z];
    };
    grain.position.set(...where(t));
    grain.rotation.set(t * 5, t * 3, 0);
    tail.forEach((one, k) => {
      one.visible = true;
      one.position.set(...where(t - (k + 1) * 0.045));
      one.scale.setScalar(0.5 * (1 - k / 24));
    });
  };
  return group;
}
