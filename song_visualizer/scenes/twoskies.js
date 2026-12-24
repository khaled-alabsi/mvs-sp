// Two lands lie face to face, and a herd of wild horses falls from one to the other. Sixty-four towers of rock grow from both
// lands toward each other: the first equalizer; columns of dust behind the herd are the second. In the loudest parts everything
// lets go at once, the two lands close on each other, or they bend into a ring and a ball.
//
// Every horse is placed in the frame of the land it runs on: x forward, y up from that land, z to the side. The land overhead is
// the same frame turned half about x, so every view works on either land.
import * as THREE from "three";
import {buildBoat, buildDust, buildEagle, buildGrass, buildLoneTree, buildRiverBridge, buildRoofs, buildSign, buildStreaks, buildTumbleweed,
  buildUmbrella, buildWoods} from "../kit/twoskies-props.js";
import {bendPoint, bendTurn, buildInnerSun, buildLooseRocks, buildWaterBalls, buildWaterWalls} from "../kit/twoskies-events.js";
import {GAITS} from "../kit/twoskies-gait.js";
import {buildHerd, buildHorseGeometry} from "../kit/twoskies-horses.js";
import {BIOME, MOST_SHADES, RIDGE_X, buildButtes, buildClouds, buildLand, buildShared, buildSkyDome, buildTowers, lowHeight, surfaceAt, upHeight} from "../kit/twoskies-land.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const TAU = Math.PI * 2;
const HERD = 40;
const GAP = 240;
const RING = 30;    // the radius of the ring the land bends into

// the light of each hour: where the sun stands, then sun, sky, haze, glow, cloud, the light the lower and the upper land throw back
const MOODS = {
  gold: [[-0.62, 0.17, 0.5], [1.35, 0.86, 0.52], [0.13, 0.22, 0.31], [0.5, 0.31, 0.22], [1.0, 0.5, 0.2], [0.55, 0.38, 0.33], [0.22, 0.09, 0.045], [0.07, 0.1, 0.05]],
  rain: [[0.55, 0.2, -0.55], [1.15, 1.0, 0.76], [0.14, 0.22, 0.28], [0.3, 0.36, 0.34], [0.85, 0.68, 0.4], [0.33, 0.36, 0.39], [0.2, 0.09, 0.05], [0.07, 0.11, 0.06]],
  storm: [[-0.55, 0.14, -0.55], [1.5, 0.88, 0.48], [0.055, 0.12, 0.18], [0.22, 0.2, 0.21], [1.0, 0.5, 0.18], [0.27, 0.23, 0.26], [0.2, 0.09, 0.05], [0.07, 0.11, 0.07]],
  snow: [[0.6, 0.15, 0.5], [1.3, 0.86, 0.62], [0.08, 0.19, 0.36], [0.4, 0.43, 0.53], [1.0, 0.55, 0.34], [0.5, 0.47, 0.55], [0.06, 0.12, 0.15], [0.2, 0.25, 0.34]],
  autumn: [[-0.55, 0.16, -0.6], [1.45, 0.78, 0.38], [0.11, 0.13, 0.28], [0.37, 0.2, 0.22], [1.0, 0.42, 0.18], [0.42, 0.26, 0.33], [0.13, 0.08, 0.09], [0.14, 0.08, 0.04]],
  dusk: [[-0.3, 0.1, -0.85], [1.2, 0.56, 0.45], [0.06, 0.08, 0.24], [0.27, 0.17, 0.3], [0.95, 0.36, 0.3], [0.3, 0.2, 0.36], [0.05, 0.1, 0.14], [0.07, 0.09, 0.08]],
  // the first minute's own hours, over the same two lands
  early: [[-0.8, 0.07, 0.35], [1.35, 0.6, 0.45], [0.1, 0.12, 0.28], [0.42, 0.24, 0.3], [1.0, 0.4, 0.3], [0.5, 0.3, 0.4], [0.16, 0.08, 0.07], [0.06, 0.08, 0.07]],
  noon: [[-0.4, 0.75, 0.5], [1.35, 1.14, 0.9], [0.09, 0.24, 0.48], [0.42, 0.45, 0.5], [0.8, 0.7, 0.5], [0.66, 0.66, 0.68], [0.24, 0.11, 0.05], [0.08, 0.12, 0.06]],
  blown: [[-0.62, 0.3, 0.5], [1.3, 0.72, 0.32], [0.3, 0.2, 0.14], [0.55, 0.28, 0.12], [1.0, 0.45, 0.14], [0.5, 0.27, 0.15], [0.3, 0.13, 0.05], [0.09, 0.09, 0.04]],
  shade: [[-0.62, 0.35, 0.5], [1.05, 1.02, 1.02],[0.1, 0.18, 0.31], [0.27, 0.29, 0.35], [0.6, 0.52, 0.45], [0.22, 0.25, 0.33], [0.12, 0.08, 0.08], [0.05, 0.09, 0.08]],
  ember: [[-0.75, 0.09, 0.45], [1.6, 0.66, 0.26], [0.1, 0.09, 0.22], [0.5, 0.2, 0.14], [1.15, 0.35, 0.1], [0.55, 0.22, 0.18], [0.22, 0.07, 0.035], [0.08, 0.07, 0.035]],
  last: [[-0.45, 0.12, 0.6],[1.35, 0.72, 0.55], [0.07, 0.12, 0.3], [0.38, 0.24, 0.36], [1.0, 0.45, 0.3], [0.45, 0.28, 0.4], [0.09, 0.11, 0.06], [0.2, 0.09, 0.06]],
};

// from which second the first minute takes which hour
const HOURS = [[0, "early"], [13, "gold"], [23, "noon"], [31, "blown"], [40, "shade"], [49, "gold"], [57, "ember"]];
const DUST = {[BIOME.desert]: [0.55, 0.27, 0.14], [BIOME.grass]: [0.34, 0.37, 0.28], [BIOME.snow]: [0.36, 0.42, 0.55], [BIOME.wood]: [0.42, 0.21, 0.08]};

export function buildTwoskies({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.3, glowRadius: 0.55, glowFrom: 0.9, contrast: 0.18});
  const {scene, camera, isTall} = stage;
  camera.near = 0.15;
  camera.far = 9000;

  const shared = buildShared();
  const horseShared = {...shared, uSunDir: {value: new THREE.Vector3()}};
  const lead = buildHerd(horseShared, buildHorseGeometry(0.0145), 2,{mane: 1000, tail: 700, wide: 0.0032, seed: 5});
  const herd = buildHerd(horseShared, buildHorseGeometry(0.023), 44, {mane: 300, tail: 240, wide: 0.0058, seed: 6});
  const low = buildLand(shared, 1), up = buildLand(shared, -1);
  const towers = buildTowers(shared);
  const buttesLow = buildButtes(shared, 1, {seed: 7}), buttesUp = buildButtes(shared, -1, {seed: 19});
  const clouds = buildClouds(shared);
  const grassLow = buildGrass(shared, 1, {seed: 3}), grassUp = buildGrass(shared, -1, {seed: 4});
  const woodsLow = buildWoods(shared, 1, {seed: 9}), woodsUp = buildWoods(shared, -1, {seed: 29});
  const roofsLow = buildRoofs(shared, 1);
  const dust = buildDust(shared);
  const rain = buildStreaks(shared, 9000, {long: 1.5, wide: 0.02, box: [60, 34, 60], alpha: 0.34, colour: 0xc8d4dc});
  const grains = buildStreaks(shared, 3200, {seed: 8, long: 0.3, wide: 0.05, box: [40, 40, 40], alpha: 0.75, colour: 0xd08a55});
  scene.add(buildSkyDome(shared), low, up, towers, buttesLow, buttesUp, clouds, grassLow, grassUp, woodsLow, woodsUp, roofsLow, dust, rain, grains, herd, lead);

  const sign = buildSign(shared);
  const eagle = buildEagle(shared);
  const umbrella = buildUmbrella(shared);
  const boat = buildBoat(shared);
  const tree = buildLoneTree(shared);
  const weeds = [0, 1, 2].map((k) => buildTumbleweed(shared, 80 + k));
  const rocks = buildLooseRocks(shared, 1, 70);
  const balls = buildWaterBalls(shared);
  const walls = buildWaterWalls(shared);
  const sun = buildInnerSun(shared);
  const bridge = buildRiverBridge(shared, [[-230, 2, -150], [-120, 60, -120], [-20, 110, -135], [80, 160, -110], [190, 236, -140]], 7);
  // the lake that lies between both lands: a thin sheet of water, seen from above and from below
  const lake = new THREE.Mesh(new THREE.CircleGeometry(46, 128).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {...shared, uCentre: {value: new THREE.Vector3()}}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vAt; varying vec2 vOn; void main() { vOn = position.xz; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `uniform float uTime, uKick; uniform vec3 uSunDir, uSunCol, uSkyCol, uHazeCol, uGlowCol; varying vec3 vAt; varying vec2 vOn;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float waves(vec2 p) {
        float far = length(p);
        return n2(p * 0.35 + uTime * 0.4) * 0.5 + n2(p * 1.1 - uTime * 0.7) * 0.2 + sin(far * 3.2 - uTime * 5.0) * 0.05 * exp(-far * 0.1) * (0.4 + uKick * 1.4);
      }
      void main() {
        float here = waves(vOn);
        vec2 slope = vec2(waves(vOn + vec2(0.1, 0.0)) - here, waves(vOn + vec2(0.0, 0.1)) - here) / 0.1;
        float side = sign(cameraPosition.y - vAt.y);
        vec3 n = normalize(vec3(-slope.x * 0.25, side, -slope.y * 0.25));
        vec3 view = normalize(cameraPosition - vAt);
        float facing = clamp(dot(n, view), 0.0, 1.0);
        vec3 ray = reflect(-view, n);
        vec3 colour = mix(uSkyCol * 0.6, mix(uHazeCol, uGlowCol, pow(max(dot(ray, normalize(uSunDir)), 0.0), 6.0)), exp(-abs(ray.y) * 4.0));
        colour += uSunCol * pow(max(dot(ray, normalize(vec3(uSunDir.x, uSunDir.y * side, uSunDir.z))), 0.0), 120.0) * 2.0;
        colour += uGlowCol * smoothstep(0.58, 0.7, here) * 0.25;
        float edge = 1.0 - smoothstep(30.0, 46.0, length(vOn) + (n2(vOn * 0.2) - 0.5) * 12.0);
        gl_FragColor = vec4(colour, edge * mix(0.62, 0.22, facing));
      }`,
  }));
  lake.renderOrder = 2;
  scene.add(sign, eagle, umbrella, boat, tree, ...weeds, rocks, balls, walls, sun, bridge, lake);

  // ---- the beat and the program ----
  const pulse = song.buildPulse();
  const onBeat = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const beatStep = 60 / song.tempo;

  // the extreme events: three of them in the loudest parts, in an order chance picks
  const spans = song.findExtremeSpans(0.9).filter((span) => span.to - span.from >= 9);
  const rooms = spans.flatMap((span) => {
    const many = Math.min(2, Math.floor((span.to - span.from) / 9.6));
    const long = Math.min(12, (span.to - span.from - 0.2) / Math.max(1, many));
    return Array.from({length: many}, (_, k) => ({from: onBeat(span.from + 0.1 + k * long), to: onBeat(span.from + 0.1 + (k + 1) * long)}));
  }).slice(0, 3);
  const kinds = ["letgo", "collide", "ring"].map((kind) => [random(), kind]).sort().map(([, kind]) => kind);
  const eventList = rooms.map((room, k) => ({...room, kind: kinds[k]}));
  const whenOf = (kind) => eventList.find((event) => event.kind === kind);

  const program = [[0, "dawn"], [7.2, "mare"], [14.2, "trot"], [21.2, "beside"], [28.2, "over"], [35.2, "far"], [38.8, "above"], [42.6, "upward"], [47.2, "signpost"], [53.4, "ridge"], [59, "leap"],
    [64.6, "fall"], [70.6, "land"], [98.3, "snowRun"], [105.3, "snowUp"], [112.7, "snowFeet"], [133.3, "wood"], [138.5, "roofs"], [143, "woodMare"],
    [147.3, "lakeCome"], [154.3, "lakeDrink"], [160, "lakeBoth"], [165, "lakeUnder"], [170, "hill"]].map(([from, view]) => ({from: from ? onBeat(from) : 0, view}));
  const free = program.filter((entry) => !eventList.some((event) => entry.from >= event.from - 2.5 && entry.from < event.to + 2.5));
  for (const event of eventList) {
    free.push({from: event.from, view: event.kind, event});
    // the view that would be on goes on after the event
    const after = program.findLast((entry) => entry.from <= event.to + 0.5);
    if (!eventList.some((other) => Math.abs(other.from - event.to) < 1)) {
      const next = program.find((entry) => entry.from >= event.to + 2.5);
      const view = event.to >= 126 && event.to < 133 ? "snowRun" : after.view;
      if (!next || next.from - event.to > 1) free.push({from: event.to, view});
    }
  }
  const timeline = free.sort((one, two) => one.from - two.from);
  timeline.forEach((entry, k) => { entry.to = timeline[k + 1]?.from ?? song.seconds; });
  const entryAt = (t) => timeline.findLast((one) => one.from <= t) ?? timeline[0];

  // ---- the herd's places and coats ----
  const COAT_LIST = ["bay", "chestnut", "darkBay", "bay", "dun", "black", "grey", "chestnut", "palomino", "roan", "darkBay", "bay"];
  const band = Array.from({length: HERD}, (_, k) => {
    const row = k % 5, line = Math.floor(k / 5);
    return {dx: -3.5 - line * 4.4 - random() * 2.6 - (row % 2) * 1.6, dz: (row - 2) * 3.3 + (random() - 0.5) * 1.4, off: random(), size: 0.9 + random() * 0.14,
      coat: COAT_LIST[Math.floor(random() * COAT_LIST.length)], one: random(), two: random()};
  });

  // ---- placing horses ----
  const ringState = {bend: 0, ball: 0, radius: RING, cx: 0, cz: 0};
  let gap = GAP, ringSide = 0, shades = 0, dustSide = 1, dustColour = DUST[0];
  const eyeAt = new THREE.Vector3();
  const quat = new THREE.Quaternion(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), place = new THREE.Vector3(), size = new THREE.Vector3(), down = new THREE.Vector3();
  const matrix = new THREE.Matrix4(), flip = new THREE.Matrix4(), lowFlip = new THREE.Matrix4();
  // the drawn ground of a land, in that land's frame; the ring lays both its edges flat so that they meet
  const groundAt = (side, x, z) => {
    const high = side > 0 ? surfaceAt(lowHeight, x, z) : surfaceAt(upHeight, x, -z);
    if (ringSide !== side || ringState.bend < 0.7) return high;
    const round = Math.abs((x - ringState.cx) / RING * ringState.bend);
    return high * (1 - smooth(2.4, 3.14, round) * smooth(0.7, 1, ringState.bend));
  };
  const toWorld = (side, [x, y, z]) => (side > 0 ? [x, y, z] : [x, gap - y, -z]);

  const own = new THREE.Matrix4(), under = new THREE.Vector3();
  let record = null;    // while a check runs: how every horse of the frame stands

  // horse: {side, x, y (over the ground), z, yaw, pitch, roll, size, level (a height that is not the ground's), gait, phase or
  // walked (the way gone, in metres) with off, speed, coat}
  function put(horse, herdTo = herd) {
    const side = horse.side;
    const big = horse.size ?? 1;
    if (horse.walked !== undefined) horse.phase = horse.walked / (GAITS[horse.gait].long * big) + horse.off;
    const ground = horse.level ?? groundAt(side, horse.x, horse.z);
    const onLand = horse.level === undefined && !(horse.y > 0.001) && !horse.float && !(horse.leap >= 0);
    // the slope along the way the horse faces
    const ax = Math.cos(horse.yaw ?? 0) * 0.8, az = -Math.sin(horse.yaw ?? 0) * 0.8;
    const slope = onLand ? Math.atan2(groundAt(side, horse.x + ax, horse.z + az) - groundAt(side, horse.x - ax, horse.z - az), 1.6) : 0;
    euler.set(horse.roll ?? 0, horse.yaw ?? 0, (horse.pitch ?? 0) + slope, "YZX");
    quat.setFromEuler(euler);
    place.set(horse.x, ground + (horse.y ?? 0), horse.z);
    own.compose(place, quat, size.setScalar(big));
    // each hoof finds the ground that is under it
    if (onLand) horse.footing = (lx, lz) => { under.set(lx, 0, lz).applyMatrix4(own); return (groundAt(side, under.x, under.z) - under.y) / big; };
    down.set(0, -1, 0);
    if (ringSide === side && ringState.bend > 0.001) {
      bendTurn(ringState, horse.x, horse.z, turn);
      bendPoint(ringState, horse.x, place.y, horse.z, place);
      quat.premultiply(turn);
      down.applyQuaternion(turn);
    }
    if (horse.afloat) down.multiplyScalar(1 - horse.afloat * 0.93);
    size.setScalar(horse.size ?? 1);
    matrix.compose(place, quat, size);
    if (side < 0) { matrix.premultiply(flip); down.applyMatrix4(lowFlip); }
    const e = matrix.elements;
    herdTo.add_({...horse, matrix, down: down.toArray()});
    if (record) {
      const pose = herdTo.posed();
      record.push({herdTo, side, size: big, own: own.clone(), world: matrix.clone(), bones: pose.map((bone) => [...bone]), stands: [...pose.stands],
        level: horse.level, onLand});
    }
    if (shades < MOST_SHADES && !horse.level && !(ringState.bend > 0.001)) {
      shared.uShade.value[shades].set(e[12], e[14], horse.y ?? 0, Math.atan2(side * -Math.sin(horse.yaw ?? 0), Math.cos(horse.yaw ?? 0)));
      shared.uShadeSide.value[shades] = side;
      shades += 1;
    }
    // dust from the hooves
    const speed = horse.speed ?? 0;
    if (speed > 3 && horse.gait !== "stand" && !(horse.y > 0.4) && horse.level === undefined) {
      const many = speed > 8 ? 5 : 3;
      for (let k = 1; k <= many; k += 1) {
        const age = (k - (horse.phase * 1.7 % 1)) * 0.13;
        const x = horse.x - speed * age - 0.4, z = horse.z + Math.sin((horse.x - speed * age) * 1.7 + horse.z) * 0.35;
        place.set(x, groundAt(side, x, z) + 0.25 + age * 1.1, z);
        if (ringSide === side && ringState.bend > 0.001) bendPoint(ringState, x, place.y, z, place);
        const [wx, wy, wz] = toWorld(side, [place.x, place.y, place.z]);
        // thin at the hooves, so the legs stay whole
        dust.puff(wx, wy, wz, 0.5 + age * 4.2, dustColour, 0.42 * (1 - age / (many * 0.14)) * smooth(0.05, 0.4, age));
      }
    }
  }

  // a horse that goes at `speed` in `gait`, its hooves in step with the ground it covers
  const going = (gait, speed, t, off) => ({gait, speed, walked: speed * t, off});

  // the whole herd behind its mare at x
  function run(side, t, x, {gait = "gallop", speed = 11, wide = 1, deep = 1, count = HERD, z = 0, each = null, mare = {}} = {}) {
    const first = {side, x, z, coat: "mare", size: 1.05, ...going(gait, speed, t, 0), ...mare};
    put(first, lead);
    for (let k = 0; k < count; k += 1) {
      const one = band[k];
      const horse = {side, x: x + one.dx * deep, z: z + one.dz * wide, coat: one.coat, size: one.size, ...going(gait, speed, t, one.off)};
      put(each ? each(horse, one, k) : horse);
    }
    return first;
  }

  // columns of dust behind the herd, one for each sixty-fourth of the song's range, two by two
  function columns(side, t, x, z, {spread = 2.4, high = 13} = {}) {
    const bands = song.bandsAt(t);
    for (let k = 0; k < 32; k += 1) {
      const level = (bands[k * 2] + bands[k * 2 + 1]) / 2;
      if (dustColour === DUST[BIOME.snow]) {
        // on the snow the same bands lift low drifts that the wind lays along the ground
        const cz = z + (k - 15.5) * spread;
        for (let n = 0; n < 5; n += 1) {
          const at = x - n * 2.4 - ((t * 5 + k * 1.7) % 2.4);
          const [wx, wy, wz] = toWorld(side, [at, groundAt(side, at, cz) + 0.2 + level * 1.1 * (1 - n / 6), cz + Math.sin(n * 2.3 + k) * 0.7]);
          dust.puff(wx, wy, wz, 1.6 + n * 0.45 + level, dustColour, (0.1 + level * 0.3) * (1 - n / 6));
        }
        continue;
      }
      const top = 0.6 + Math.pow(level, 1.5) * high;
      const cz = z + (k - 15.5) * spread, ground = groundAt(side, x, cz);
      for (let y = 0.3, n = 0; y < top; y += 1.0, n += 1) {
        const share = y / high;
        const [wx, wy, wz] = toWorld(side, [x + Math.sin(n * 2.1 + k + t * 3) * 0.3, ground + y, cz]);
        dust.puff(wx, wy, wz, 1.7 + share * 1.6, [dustColour[0] * (1 + share), dustColour[1] * (1 + share * 1.3), dustColour[2] * (1 + share)], 0.75 - share * 0.3);
      }
    }
  }

  // a thing that flies or floats, placed in a land's frame
  function hang(thing, side, [x, y, z], [rx, ry, rz], scale = 1) {
    thing.visible = true;
    euler.set(rx, ry, rz, "YZX");
    quat.setFromEuler(euler);
    matrix.compose(place.set(x, y, z), quat, size.setScalar(scale));
    if (side < 0) matrix.premultiply(flip);
    matrix.decompose(thing.position, thing.quaternion, thing.scale);
  }

  // where the herd is on the upper land; an event may hold it back or send it on
  const moved = (t) => eventList.reduce((sum, event) => {
    const u = clamp(t - event.from, 0, event.to - event.from);
    if (event.kind === "letgo") return sum - (9 * clamp(u - 3, 0, 4.5));
    if (event.kind === "ring") return sum + 40 * smooth(2, event.to - event.from - 1, u);
    return sum;
  }, 0);
  const upperX = (t) => (t < 98.3 ? -120 + 11 * (t - 70.5) + moved(t) : t < 133.3 ? -150 + 11 * (t - 98.3) + moved(t) - moved(98.3) : -90 + 4 * (t - 133.3));
  const CREST = 60.4;    // when the mare leaves the crest
  const ridgeX = (t) => RIDGE_X - 11 * (CREST - t);
  const signX = 40;
  const lakeY = () => gap * 0.5;

  // ---- the views: each says where the eye is, then plays. `side` is the land whose frame it speaks in ----
  const VIEWS = {
    dawn: {side: 1, mood: "gold",
      cam: ({t, u}) => ({eye: [6 + u * 0.9, 2.6 + u * 0.12, 21 - u * 0.9], aim: [-6 + u * 1.3, 4.6, -4], fov: 46}),
      act({t}) { run(1, t, -2 + 1.7 * t, {gait: "walk", speed: 1.7, deep: 0.85}); }},
    mare: {side: 1, mood: "gold",
      cam: ({t, u}) => ({eye: [20 + 1.7 * t + 4.6 - u * 0.25, 1.5 + u * 0.06, 4.9 - u * 0.2], aim: [20 + 1.7 * t + 0.35, 1.55, 0], fov: 32, back: 1.45}),
      act({t}) { run(1, t, 20 + 1.7 * t, {gait: "walk", speed: 1.7, count: 24}); }},
    trot: {side: 1, mood: "gold",
      cam: ({t, u}) => ({eye: [4 * t - 2 - u * 1.2, 1.1, 13.5], aim: [4 * t - 7 - u * 0.6, 3.1, -6], fov: 42}),
      act({t}) { run(1, t, 4 * t, {gait: "trot", speed: 4, deep: 0.8}); }},
    beside: {side: 1, mood: "gold",
      cam: ({t, u}) => {
        const x = -215 + 11 * t, y = lowHeight(x, 2);
        return {eye: [x + 3.6 - u * 0.75, y + 1.35 + u * 0.05, 5.0], aim: [x - 0.2, y + 1.4, -0.4], fov: 40, back: 1.35};
      },
      act({t}) { const x = -215 + 11 * t; run(1, t, x); columns(1, t, x - 46, -26); }},
    over: {side: 1, mood: "gold",
      cam: ({u, dur}) => ({eye: [12, lowHeight(12, 5) + 0.4, 5.2], aim: [mix(-9, 5, smooth(1.5, dur, u)), mix(2.4, 3.6, u / dur), -2], fov: 62}),
      act({t, u}) { run(1, t, -15 + 7.5 * u, {speed: 7.5, z: -5});columns(1, t, -40, -16, {spread: 1.6}); }},
    far: {side: 1, mood: "gold",
      cam: ({u}) => ({eye: [-52 + 9 * u, 13 - u * 0.7, 44 - u * 2], aim: [-55 + 10 * u, 15 - u * 0.5, -12], fov: 54, back: 0.95}),
      act({t, u}) { const x = -40 + 10 * u; run(1, t, x, {speed: 10, deep: 1.2, wide: 1.6}); columns(1, t, x - 70, 0, {spread: 4.2, high: 34}); }},
    // straight down on the running herd and its long shadows
    above: {side: 1, mood: "gold",
      cam: ({t, u}) => {
        const x = -76 + 10 * (t - 35.2);
        return {eye: [x + 1 - u * 1.4, 27 - u * 1.2, 9], aim: [x - 14 - u * 0.6, 0, -1], fov: 48, roll: 0.05 * u - 0.1, back: 1.1};
      },
      act({t}) { run(1, t, -76 + 10 * (t - 35.2), {speed: 10, deep: 0.8, wide: 1.25}); }},
    upward: {side: 1, mood: "gold",
      cam: ({t, u, dur}) => ({eye: [-80 + 9 * u - 13, 2.0 + u * 0.35, 7.5], aim: [-80 + 9 * u + 9, mix(8, 23, smooth(0, dur, u)), -9], fov: 62, roll: -0.04 * u}),
      act({t, u}) {
        const x = -80 + 9 * u + 3;
        // the herd keeps to the far side of its track, so no rump runs past close to the eye
        run(1, t, x, {speed: 9, deep: 0.95, z: -7, mare: {z: 3}});
        columns(1, t, x + 22, -18, {spread: 1.8, high: 16});
        // the eagle, upside down, head first
        hang(eagle, 1, [-80 + 9 * u + 22 - u * 3.6, 10.5 + u * 0.7, -5 + u * 0.3], [Math.PI, Math.PI - 0.15, 0.04], 2.7);
        eagle.beat(t * 5);
      }},
    signpost: {side: 1, mood: "gold",
      cam: ({u}) => ({eye: [signX + 0.5 - u * 0.1, lowHeight(signX, 0) + 1.55, 6.8 - u * 0.13], aim: [signX, lowHeight(signX, 0) + 1.72, 0], fov: 34,
        roll: Math.PI * (1 - smooth(1.1, 2.3, u)), back: 1.22}),
      act({t, u}) {
        hang(sign, 1, [signX, lowHeight(signX, 0) - 0.05, 0], [0, 0.06, 0]);
        // behind the sign, short of the rocks beside the track
        run(1, t, signX - 34 + 11 * u, {z: -10.5, wide: 0.8, deep: 0.95, mare: {z: -7.5}});
      }},
    ridge: {side: 1, mood: "gold",
      cam: ({t, u}) => ({eye: [ridgeX(t) + 4.6 - u * 0.7, lowHeight(ridgeX(t), 6) + 1.2, 10.5 - u * 0.5], aim: [ridgeX(t) - 3, lowHeight(ridgeX(t), 0) + 2.2, -2], fov: 40}),
      act({t}) { leapRun(t); }},
    leap: {side: 1, mood: "gold",
      cam: ({t, u}) => {
        const rise = leapHeight(t - CREST);
        return {eye: [ridgeX(t) * 0.45 + RIDGE_X * 0.55 + 2, lowHeight(RIDGE_X, 9) + 0.9 + rise * 0.55, 13 - u * 0.4],
          aim: [ridgeX(t) - 2.5, lowHeight(Math.min(ridgeX(t), RIDGE_X), 0) + 1.8 + rise, -1], fov: 46, roll: 0.02 * u};
      },
      act({t}) { leapRun(t); grains.show([ridgeX(t), 8 + leapHeight(t - CREST) * 0.5, -4], t * 9, smooth(1, 3, t - CREST) * 0.8, 1); }},
    // between the lands: they turn feet first
    fall: {side: 1, mood: "gold",
      cam: ({t, u, dur}) => {
        const share = u / dur, at = fallAt(t);
        const angle = 0.9 - share * 1.5;
        return {eye: [at[0] + Math.sin(angle) * 9.5, at[1] + 1.6 - share * 2.2, at[2] + Math.cos(angle) * 9.5], aim: [at[0] - 0.5, at[1] + 1.1, at[2]], fov: 46,
          roll: Math.PI * smooth(0.25, 0.92, share)};
      },
      act({t, u, dur}) {
        const share = u / dur, at = fallAt(t);
        const over = smooth(0.1, 0.8, share);
        put({side: 1, x: at[0], level: at[1], z: at[2], roll: Math.PI * over, pitch: 0.25 * Math.sin(share * 3.14), coat: "mare", size: 1.05, gait: "gallop", phase: t * 1.15, speed: 6, float: 1, afloat: 0.8}, lead);
        band.forEach((one, k) => {
          const late = clamp(over * 1.4 - one.one * 0.4);
          put({side: 1, x: at[0] + one.dx * 1.05 + 8 * one.two,level: at[1] + ((k % 5) - 2) * 3.6 + (Math.floor(k / 5) % 2) * 3 + (one.one - 0.5) * 20 +(one.two - 0.3) * 8 * share, z: at[2] + one.dz * 1.6 - 7.6,
            roll: Math.PI * late + Math.sin(t * 0.7 + k) * 0.3, yaw: (one.two - 0.5) * 0.6, pitch: Math.sin(t * 0.5 + k) * 0.25, coat: one.coat, size: one.size, gait: "gallop",
            phase: t * (0.8 + one.one * 0.6) + one.off, speed: 5, float: 1, afloat: 0.8});
        });
        hang(umbrella, 1, [at[0] - 2.6 + u * 0.35, at[1] + 3.2 - u * 0.15, at[2] - 4], [0.5 + t * 0.3, t * 0.6, 0.7], 1.25);
        grains.show([at[0], at[1], at[2]], t * 7, 0.65, 1);
        tumble(t, [at[0] + 4, at[1] - 3, at[2] - 8]);
      }},
    land: {side: -1, mood: "rain",
      cam: ({t, u}) => {
        const x = upperX(t), drop = landing(t);
        return {eye: [x + 9.5 - u * 0.9, groundAt(-1, x, 8) + 1.0 + drop * 0.5, 8.6 - u * 0.25], aim: [x - 2.5, groundAt(-1, x, 0) + 3.2 + drop * 0.75, -1], fov: 50, back: 1.2};
      },
      act({t}) {
        const x = upperX(t), drop = landing(t);
        run(-1, t, x, {mare: {y: drop, float: clamp(drop), leap: drop > 0.05 ? 0.65 + 0.3 * (1 - clamp(drop / 6)) : -1},
          each: (horse, one) => { const high = landing(t - one.one * 1.3); return {...horse, y: high, float: clamp(high), pitch: -high * 0.012}; }});
        columns(-1, t, x - 44, -20, {high: 11});
      }},
    snowRun: {side: -1, mood: "snow",
      cam: ({t, u}) => ({eye: [upperX(t) + 7.5 - u * 0.5, groundAt(-1, upperX(t), 5) + 1.05, 6.4], aim: [upperX(t) - 1.2, groundAt(-1, upperX(t), 0) + 1.75, -1.5], fov: 42, back: 1.3}),
      act({t}) { const x = upperX(t); run(-1, t, x, {deep: 0.85}); columns(-1, t, x - 40, -22); }},
    snowUp: {side: -1, mood: "snow",
      cam: ({t, u, dur}) => ({eye: [upperX(t) - 11 + u * 0.6, groundAt(-1, upperX(t), 12) + 1.3 + u * 0.4, 12.5], aim: [upperX(t) + 5, mix(5, 24, smooth(1, dur, u)), -8], fov: 62, roll: 0.03 * u}),
      act({t, u}) {
        const x = upperX(t);
        run(-1, t, x, {wide: 1.1});
        columns(-1, t, x + 26, -20, {spread: 1.9, high: 15});
        hang(boat, -1, [x + 17 - u * 1.2, 13 + u * 0.4, -9], [0.5 + u * 0.12, u * 0.25 + 0.6, 0.25], 1.8);
      }},
    snowFeet: {side: -1, mood: "snow",
      cam: ({t, u}) => ({eye: [trotAt(t) + 1.7 - u * 0.35, groundAt(-1, trotAt(t), 3.6) + 0.42 + u * 0.05, 3.7], aim: [trotAt(t) + 0.15, groundAt(-1, trotAt(t), 0) + 0.85, 0], fov: 40, back: 1.45}),
      act({t}) { run(-1, t, trotAt(t), {gait: "trot", speed: 4.5, count: 24, wide: 0.9}); }},
    wood: {side: -1, mood: "autumn",
      cam: ({t, u}) => ({eye: [upperX(t) + 8.5 - u * 0.45, groundAt(-1, upperX(t), 3) + 1.5, 3.4], aim: [upperX(t) - 4, groundAt(-1, upperX(t), 0) + 2.1, -0.6], fov: 46, back: 1.15}),
      act({t}) { run(-1, t, upperX(t), {gait: "trot", speed: 4, wide: 0.62, deep: 0.8, count: 26}); }},
    roofs: {side: -1, mood: "autumn",
      cam: ({t, u, dur}) => ({eye: [upperX(t) - 9, groundAt(-1, upperX(t), 9) + 1.0, 10], aim: [upperX(t) + 2, mix(5, 26, smooth(0, dur, u)), -11], fov: 62, roll: -0.05 * u}),
      act({t, u}) {
        const x = upperX(t);
        run(-1, t, x, {gait: "trot", speed: 4, wide: 0.7, count: 30});
        hang(boat, -1, [x + 6 - u * 0.8, 8 + u * 0.7, -5], [-1.05 + u * 0.06, 0.3 + u * 0.12, 0.2], 1.9);
      }},
    woodMare: {side: -1, mood: "autumn",
      cam: ({t, u}) => {
        const x = strollAt(t, u);
        return {eye: [x + 3.5 - u * 0.2, groundAt(-1, x, 3) + 1.75, 3.5 - u * 0.12], aim: [x + 0.85, groundAt(-1, x, 0) + 1.68, 0], fov: 34, back: 1.35};
      },
      act({t, u}) { run(-1, t, strollAt(t, u), {gait: "walk", speed: 1.7, wide: 0.7, count: 20}); }},
    lakeCome: {side: 1, mood: "dusk",
      cam: ({u}) => ({eye: [34 - u * 1.6, lakeY() + 10 - u * 0.55, 36 - u * 1.2], aim: [-3, lakeY() + 0.5, -2], fov: 44}),
      act({t, u}) { lakeHerd(t, u - 7, 0); }},
    lakeDrink: {side: 1, mood: "dusk",
      cam: ({u}) => ({eye: [4.6 - u * 0.22, lakeY() + 0.75 + u * 0.03, 5.0 - u * 0.2], aim: [0.9, lakeY() + 0.75, 0], fov: 36, back: 1.35}),
      act({t}) { lakeHerd(t, 0, 1); }},
    lakeBoth: {side: 1, mood: "dusk",
      cam: ({u}) => ({eye: [-5 + u * 1.3, lakeY() + 0.9, 27 - u * 0.8], aim: [-5 + u * 1.1, lakeY() + 0.1, 0], fov: 40}),
      act({t}) { lakeHerd(t, 0, 1); }},
    lakeUnder: {side: 1, mood: "dusk",
      cam: ({u}) => ({eye: [-9 + u * 0.8, lakeY() - 5.5 - u * 0.3, 12 - u * 0.4], aim: [-1, lakeY() + 0.3, -1], fov: 52, roll: 0.06 * u}),
      act({t}) { lakeHerd(t, 0, 1); }},
    // the mare on her hill looks up, and the other herd stands over her and looks down
    hill: {side: 1, mood: "last",
      cam: ({u}) => {
        const x = RIDGE_X - 1, y = lowHeight(x, 0), lift = smooth(1.5, 7.5, u);
        return {eye: [x + mix(6.5, 4.5, lift), y + mix(1.3, 0.55, lift), mix(7.5, 9.5, lift)], aim: [x - 1.4, y + mix(1.9, 6.8, lift), -1], fov: mix(40, 68, lift), back: 1.1};
      },
      act({t, u}) {
        const x = RIDGE_X - 1;
        put({side: 1, x, z: 0, coat: "mare", size: 1.07, gait: "stand", neck: smooth(1, 3.5, u) * 0.34, headTurn: smooth(1.5, 4, u) * 0.42, breath: Math.sin(t * 1.9), speed: 7}, lead);
        band.slice(0, 26).forEach((one, k) => {
          put({side: -1, x: x - 3 + ((k % 6) - 2.5) * 3.6 + one.one, z: (Math.floor(k / 6) - 1.5) * 3.8 + one.two * 1.4, yaw: (one.two - 0.5) * 1.3, coat: one.coat, size: one.size * 1.5,
            gait: "stand", neck: -0.25 - one.one * 0.7, headTurn: (one.two - 0.6) * 0.4, breath: Math.sin(t * 1.7 + k), speed: 6});
        });
      }},

    // ---- the extreme events ----
    // everything lets go at once
    letgo: {side: -1, mood: "storm",
      cam: ({t, u, dur}) => {
        const x = upperX(t), y = lifted(u, 0), ground = groundAt(-1, x, 0);
        const rise = smooth(0, 3.2, u), back = smooth(dur - 3, dur - 0.3, u);
        const angle = mix(mix(1.0, 0.45, rise) - smooth(3.2, dur - 3, u) * 1.45, 0.75, back);
        const far = mix(mix(9.5, 11.5, rise) - smooth(3.5, dur - 3.2, u) * 2.5, 10, back);
        return {eye: [x + Math.sin(angle) * far, ground + 1.5 + y - rise * (1 - back) * 1.5, Math.cos(angle) * far], aim: [x - 1, ground + 1.4 + y + rise * (1 - back) * 1.2, -0.5],
          fov: mix(44, 56, rise * (1 - back)), roll: Math.sin(smooth(2.5, dur - 1, u) * Math.PI) * 0.42};
      },
      act({t, u, dur}) { letGo(t, u, dur); }},
    // the lands close on each other
    collide: {side: -1, mood: "storm",
      cam: ({t, u, dur}) => {
        const x = upperX(t), shut = smooth(0.1, 3.3, u), open = smooth(dur - 2.6, dur, u);
        const inside = shut * (1 - open);
        // a cut to the side: the two herds come from left and right and pass each other in the middle
        if (meeting.on(t)) {
          // it never stands still: it comes nearer and rolls a little all the way through
          const near = clamp((t - meeting.from) / (meeting.to - meeting.from));
          const middle = (surfaceAt(upHeight, meeting.x, 0) + gap - surfaceAt(lowHeight, meeting.x, 0)) / 2;
          return {eye: [meeting.x - 2.5 + near * 5, middle, 23.5 - near * 4], aim: [meeting.x, middle, -1], fov: 46, roll: mix(-0.08, 0.08, near), back: 1};
        }
        // behind the herd while the lands come, before the mare while they race, behind her again into the light
        const light = smooth(dur - 3.6, dur - 1.6, u);
        const front = smooth(2.2, 4.1, u) * (1 - light);
        const ground = groundAt(-1, x, 4);
        // while they race, the eye swings from floor to ceiling and from side to side with them
        const swing = Math.sin((u - 4) * 1.75), across = Math.sin((u - 4) * 1.15 + 1);
        // it starts close beside the mare and draws back off the herd
        const pull = smooth(0.2, 2.4, u);
        return {eye: [x + mix(mix(mix(2.5, -19, pull), -24, light), 4.0 + across * 1.2, front), mix(ground + 1.3 + pull * (3.7 - shut * 1.5) + light * 3, gap * (0.42 + swing * 0.24), front),
          mix(mix(mix(9.6, 17, pull), 10, shut), 1.0 + across * 4, front) + Math.sin(front * Math.PI) * 6 - light * 3],
          aim: [x + mix(mix(-0.5, -5, pull), -6, front), mix(ground + 1.2, gap * (0.45 - swing * 0.16), front), -0.5], fov: mix(mix(50, 58, shut), 60, front),
          roll: swing * 0.34 * front};
      },
      act({t, u, dur}) { collideRun(t, u, dur); }},
    // the lands bend into a ring, then into a ball
    ring: {side: -1, mood: "storm",
      cam: ({t, u, dur}) => ringCam(t, u, dur),
      act({t, u, dur}) { ringRun(t, u, dur); }},
  };

  // ---- what several views share ----
  function leapHeight(tau) { return tau <= 0 ? 0 : tau < 1 ? 2.6 * tau * tau * (3 - 2 * tau) : 2.6 + (tau - 1) * 1.2 + (tau - 1) ** 2 * 3.6; }
  function leapRun(t) {
    const one = (horse) => {
      const tau = (horse.x - RIDGE_X) / 11;
      if (tau <= -0.15) return horse;
      // after the crest it does not come down
      const flight = tau + 0.15;
      const over = smooth(1.6, 2.6, flight);
      return {...horse, y: leapHeight(flight), level: lowHeight(Math.min(horse.x, RIDGE_X), horse.z), leap: flight < 1.9 ? Math.min(0.6, flight * 0.45) : -1, float: over,
        walked: undefined, phase: flight < 1.9 ? 0 : t * 1.2 + horse.off, pitch: 0.1 * smooth(0, 1, flight) * (1 - over), speed: 8, afloat: smooth(0.5, 2, flight) * 0.7};
    };
    const x = ridgeX(t);
    const mare = one({side: 1, x, z: 0, coat: "mare", size: 1.05, ...going("gallop", 11, t, 0)});
    put(mare, lead);
    band.forEach((other) => put(one({side: 1, x: x + other.dx * 0.8, z: other.dz * 0.85, coat: other.coat, size: other.size, ...going("gallop", 11, t, other.off)})));
  }
  const fallStart = timeline.find((entry) => entry.view === "fall")?.from ?? 64.6;
  const fallAt = (t) => [RIDGE_X + 50 + (t - fallStart) * 5, 70 + (t - fallStart) * 13, -10];
  function landing(t) {
    const left = 72.6 - t;
    return left <= 0 ? 0 : left * left * 3.4 + left * 1.5;
  }
  // the herd slows to a walk in the wood, from where its trot left it
  const strollAt = (t, u) => upperX(t - u) + 1.7 * u;
  // the trot in the snow ends where the next event finds the herd
  const trotEnd = eventList.find((event) => event.from > 112 && event.from < 133)?.from ?? 118.4;
  const trotAt = (t) => upperX(trotEnd) - 4.5 * (trotEnd - t);

  function lakeHerd(t, walked, drink) {
    const speed = drink ? 0 : 1.5;
    lake.visible = true;
    lake.position.set(0, lakeY(), 0);
    for (const side of [1, -1]) {
      const down = drink ? -2.15 : 0;
      const gait = drink ? "stand" : "walk";
      const step = (off) => (drink ? {phase: 0} : {walked: speed * t, off});
      if (side > 0) put({side, x: walked * speed, z: 0, level: lakeY(), coat: "mare", size: 1.05, gait, ...step(0),neck: down * smooth(0, 1.5, Math.sin(t * 0.55) * 2 + 2), headTurn: drink * 0.35, speed: 1}, lead);
      band.slice(0, 19).forEach((one, k) => {
        const angle = k * 2.4 + (side > 0 ? 0 : 1.1), far = 4.5 + Math.sqrt(k) * 3.6;
        const x = Math.cos(angle) * far + walked * speed, z = Math.sin(angle) * far * 0.6 - 3;
        if (Math.abs(x - 2) < 7 && z > 0) return;
        const bowed = Math.sin(t * 0.5 + k * 1.7) > -0.5 ? 1 : 0.25;
        put({side, x, z, level: lakeY(), yaw: drink ? (x > 0 ? Math.PI : 0) + (one.two - 0.5) * 1.6 : 0, coat: one.coat, size: one.size, gait, ...step(one.off),
          neck: down * bowed, headTurn: drink * 0.35 * bowed, breath: Math.sin(t * 1.8 + k), speed: 1});
      });
      if (side < 0) put({side, x: walked * speed + 1.5, z: -2.5, level: lakeY(), yaw: drink ? 0.3 : 0, coat: "grey", gait, ...step(0.3),neck: down, headTurn: drink * 0.35, speed: 1});
    }
  }

  function tumble(t, [x, y, z]) {
    weeds.forEach((weed, k) => hang(weed, 1, [x + k * 2.4 - 3, y + Math.sin(t * 0.8 + k * 2) * 1.4 + k, z + k * 1.7], [t * 1.3 + k, t * 0.9, t * 0.7 + k * 2], 1 - k * 0.16));
  }

  // ---- everything lets go ----
  const loose = Array.from({length: 70}, (_, k) => ({x: (random() - 0.5) * 70, z: (random() - 0.5) * 46, size: k < 5 ? 2.2 + random() * 2.2 : 0.25 + Math.pow(random(), 2) * 1.3,
    one: random(), two: random()}));
  const lifted = (u, late) => gap * 0.5 * smooth(0.15 + late, 3.3 + late, u) * (1 - smooth(7.4, 10.1, u));
  function letGo(t, u, dur) {
    const x = upperX(t), ground = groundAt(-1, x, 0);
    const u0 = u * 10.4 / dur, weight = smooth(0.4, 2.4, u0) * (1 - smooth(8, 9.9, u0));
    // a horse lets go only as it rises: what stays on the ground keeps its place and its stride
    const loosed = (horse, up, off, pace) => {
      const free = weight * smooth(0, 3, up);
      return free < 0.001 ? {...horse, y: up, walked: 11 * t, off, speed: 11}
        : {...horse, y: up, float: free, afloat: free, level: groundAt(-1, horse.x, horse.z) * (1 - free), phase: free > 0.3 ? t * pace + off : (11 * t) / 4.8 + off, speed: 4};
    };
    const high = lifted(u0, 0), mareFree = weight * smooth(0, 3, high);
    put(loosed({side: -1, x, z: 0, coat: "mare", size: 1.05, gait: "gallop", roll: mareFree * Math.sin(u0 * 0.8) * 0.35, pitch: mareFree * Math.sin(u0 * 0.9 + 1) * 0.22,
      yaw: mareFree * Math.sin(u0 * 0.6) * 0.3}, high, 0, 0.9), lead);
    band.forEach((one, k) => {
      // as the pull comes back, every other one falls on to the far land
      const away = k % 2 ? smooth(7.4, 10.3, u0) : 0;
      const up = lifted(u0, one.one * 0.8);
      const free = weight * smooth(0, 3, up);
      // each has its own height and its own room, so that none goes through another
      const room = (k % 5 - 2) * 2.4, deck = Math.floor(k / 5) % 3 - 1;
      // the one that would drift up past the eye, its rump first, falls well behind instead
      const behind = k === 4 ? 20 * free : 0;
      put(loosed({side: -1, x: x + one.dx * 0.85 + (one.two - 0.5) * 4 * free - behind, z: one.dz * (1 + free * 0.7) - 4 * free, coat: one.coat, size: one.size, gait: "gallop",
        roll: free * Math.sin(u0 * (0.5 + one.one * 0.5) + k) * 0.8 + away * Math.PI, pitch: free * Math.sin(u0 * 0.6 + k * 2) * 0.35,
        yaw: free * Math.sin(u0 * 0.4 + k * 3) * 0.45}, up + (deck * 6 + room) * free + away * gap, one.off, 0.6 + one.one * 0.5));
    });
    // what stood on the ground let go from its own spot, not from under the herd
    const anchor = upperX(whenOf("letgo").from) + 36;
    rocks.visible = true;
    loose.forEach((one, k) => {
      const mesh = rocks.rocks[k];
      const high = lifted(u0, one.one * 1.3) * (0.55 + one.two * 0.9);
      // rocks keep clear of the herd's track
      const z = one.z < 0 ? one.z - 12 : one.z + 9;
      hang(mesh, -1, [anchor + one.x, groundAt(-1, anchor + one.x, z) - 0.6 + high, z],[t * (0.2 + one.two * 0.4) * weight + k, k * 2 + t * 0.2 * weight, t * 0.3 * weight + one.one], one.size);
    });
    const float = smooth(1.2, 3, u0) * (1 - smooth(7.6, 8.6, u0));
    const middle = ground + lifted(u0, 0);
    balls.visible = float > 0.01;
    const spots = [[6.5, 5, -1, 1.3], [-5.5, 3.4, 1.5, 1.1], [2.4, -2.2, 2.6, 0.65], [-2.2, 4.4, -3, 0.9], [11.5, -1.5, -6, 2], [-9, -1.5, -3, 1.6], [3.4, 4.2, 1.8, 0.5]];
    balls.balls.forEach((ball, k) => {
      const [bx, by, bz, r] = spots[k];
      hang(ball, -1, [x + bx + Math.sin(u0 * 0.5 + k) * 0.6, middle + 1.2 + by + Math.sin(u0 * 0.8 + k * 2) * 0.4, bz], [0, 0, 0], r * float * 0.85);
    });
    const carried = lifted(u0, 0.5);
    hang(tree, -1, [anchor - 8, groundAt(-1, anchor - 8, -22) + carried * 1.02 + 0.5, -22], [0.3 * weight + u0 * 0.12 * weight, u0 * 0.2 * weight, 0.35 * weight], 1.6);
    hang(boat, -1, [anchor + 14, groundAt(-1, anchor + 14, -18) + carried * 0.95 + 0.3, -18], [0.5 * weight + u0 * 0.05 * weight, 0.8 + u0 * 0.18 * weight, 0.3 * weight], 1.5);
    hang(umbrella, -1, [x + 3, lifted(u0, 0.9) + 4.5, -6], [0.4 + u0 * 0.3, u0 * 0.5, 0.6], 1.1);
    tumble(t, toWorld(-1, [x - 4, carried + 3, -5]));
    grains.show(toWorld(-1, [x, middle + 2, -4]), t * 8 * (1 - float * 0.7), smooth(0.2, 1.5, u0) * (1 - smooth(8.5, 10, u0)) * 0.9, -1);
    bridge.show(smooth(1, 6, u0));
  }

  // ---- the lands close, the herd races through between them ----
  // the middle of the event: two herds run at each other, one on the ground and one overhead, seen from the side
  const meeting = (() => {
    const from = onBeat((whenOf("collide")?.from ?? 0) + 5), to = onBeat((whenOf("collide")?.from ?? 0) + 9.3);
    const at = (from + to) / 2;
    // short of the leap's crest, so both herds run level
    return {from, to, at, x: upperX(at) - 75, on: (t) => t >= from && t < to};
  })();
  function herdsMeet(t) {
    // the two lead mares are level in the middle of the event, so they pass each other in the middle of the picture
    const gone = 7 * (t - meeting.at);
    for (const side of [-1, 1]) {
      for (let k = 0; k <= 13; k += 1) {
        // seven run ahead of the mare and six behind her, in three lanes, so her herd is in the picture from the first moment
        // and there is air between one horse and the next
        const along = k <= 7 ? k : 7 - k;
        const one = band[side < 0 ? k : k + 19];
        const lane = [1.2, -2.8, -6.8][((along % 3) + 3) % 3];
        put({side, x: meeting.x - side * (gone + along * 2.6),z: -side * lane, yaw: side > 0 ? Math.PI : 0, ...going("gallop", 7, t, one.off),
          coat: k === 0 ? "mare" : one.coat, size: k === 0 ? 1.95 : 1.65}, k === 0 ? lead : herd);
      }
    }
  }

  function collideRun(t, u, dur) {
    const x = upperX(t);
    const meet = meeting.on(t);
    const shut = smooth(0.1, 3.3, u) * (1 - smooth(dur - 2.6, dur, u));
    const beat = (t - eventList.find((event) => event.kind === "collide").from) / (beatStep * 2);
    const racing = u > 3.3 && u < dur - 2.8;
    const jumper = (horse, k, one) => {
      const turnAt = beat - one;
      const count = Math.floor(turnAt), share = smooth(0, 0.62, turnAt - count);
      const from = (k + count + 1) % 2, to = (k + count) % 2;
      const level = racing ? mix(from, to, share) * smooth(3.3, 4.1, u) * (1 - smooth(dur - 3.6, dur - 2.8, u)) : 0;
      if (level < 0.001) return horse;
      // on the other land it is that land's horse, and stands on its ground
      if (level > 0.999) return {...horse, side: 1, z: -horse.z};
      const floor = groundAt(-1, horse.x, horse.z);
      return {...horse, level: floor, y: level * (gap - floor - groundAt(1, horse.x, -horse.z)), roll: Math.PI * smooth(0.15, 0.85, level),
        leap: 0.35 + 0.45 * (from < to ? level : 1 - level), afloat: 0.6};
    };
    if (meet) herdsMeet(t);
    else {
      put(jumper({side: -1, x, z: 0, coat: "mare", size: 1.12, ...going("gallop", 11, t, 0)}, 0, 0.3), lead);
      // the fifth horse would push its muzzle past the eye as the event opens, so it runs at the back of its row
      band.forEach((one, k) => put(jumper({side: -1, x: x + one.dx - (k === 4 ? 36 : 0), z: one.dz * 0.95,coat: one.coat, size: one.size * 1.12, ...going("gallop", 11, t, one.off)}, k, one.one * 0.7)));
    }
    // the walls pour where the herd will pass, and stay there
    walls.show(upperX(whenOf("collide").from) + 55, gap, smooth(1.4, 3.4, u) * (1 - smooth(dur - 2, dur - 0.3, u)));
    // while the two herds meet, the air between them is clear: nothing pours or falls there
    for (const mesh of walls.children) mesh.visible = !meet;
    rocks.visible = shut > 0.05 && !meet;
    loose.forEach((one, k) => {
      // stone falls from where the mountains touch
      const fall = (t * (0.35 + one.two * 0.4) + one.one) % 1;
      const rx = upperX(whenOf("collide").from) + 70 + one.x * 2.4, rz = (one.z < 0 ? -1 : 1) * (19 + Math.abs(one.z) * 0.5);
      hang(rocks.rocks[k], -1, [rx, mix(gap, 0, fall * fall), rz], [t * 2 + k, k, t * 1.4], one.size * 0.7 * shut);
      rocks.rocks[k].visible = true;
    });
    grains.show(toWorld(-1, [x + 8, gap * 0.5, 0]), t * 14, shut * 0.55, 1);
  }

  // ---- ring and ball ----
  const ringShape = (u, dur) => {
    const u0 = u * 10.4 / dur;
    return {bend: smooth(0.25, 3.2, u0) * (1 - smooth(8.7, 10.2, u0)), ball: smooth(5.4, 7.2, u0) * (1 - smooth(8.1, 9.1, u0)), u0};
  };
  function ringCam(t, u, dur) {
    const {u0} = ringShape(u, dur);
    // the ring goes along with the herd, and the land streams round under its hooves
    const x = upperX(t), cx = x;
    const stops = [
      [0, [x - 13, 3.5, 7], [x + 6, 3.5, -2], 56],
      [1.7, [cx - 8, 7, 16], [cx + 5, 6, -3], 66],
      [2.6, [cx - 12, 7, 17], [cx + 7, 13, -3], 80],
      [3.9, [cx - 2, 6.5, 24], [cx + 1, 17, -4], 82],
      [5.4, [cx + 9, 5.5, 9], [cx - 9, 11, -4], 82],
      [7.0, [cx + 3, 10, 16], [cx - 7, 30, -8], 90],
      [8.3, [cx - 3, 13, 23], [cx + 4, 11, -4], 80],
      [9.5, [x - 8, 10, 15], [x + 3, 3, -2], 62],
      [10.4, [x + 8, 2.4, 9], [x - 2, 2, -1], 48],
    ];
    const k = Math.max(0, stops.findLastIndex((stop) => stop[0] <= u0));
    const a = stops[k], b = stops[Math.min(k + 1, stops.length - 1)];
    const share = smooth(0, 1, (u0 - a[0]) / Math.max(0.1, b[0] - a[0]));
    const blend = (one, two) => one.map((value, n) => mix(value, two[n], share));
    return {eye: blend(a[1], b[1]), aim: blend(a[2], b[2]), fov: mix(a[3], b[3], share), roll: Math.sin(clamp((u0 - 2.5) / 7) * Math.PI) * 0.55};
  }
  function ringRun(t, u, dur) {
    const {bend, ball, u0} = ringShape(u, dur);
    const x = upperX(t), round = TAU * RING, cx = x;
    const wrap = (value) => cx + ((value - cx + round * 20.5) % round) - round / 2;
    // the herd spreads round the ring and grows only while it is off the ground: as the pull goes, and as it comes back
    const changed = smooth(0.3, 2.2, u0) * (1 - smooth(8.4, 10.1, u0));
    const hop = Math.max(0, Math.max(Math.sin(Math.PI * clamp((u0 - 0.3) / 1.9)), Math.sin(Math.PI * clamp((u0 - 8.4) / 1.7))) - 0.03);
    const spread = 1 + changed * 2.6, great = 1 + 1.05 * changed, wide = 0.9 + changed * 1.2;
    const gallop = (ride, far, z, big, off, coat) => ({side: -1, x: wrap(ride), z, coat, size: big, gait: "gallop", walked: ride, off, speed: 11,
      y: hop * far, float: hop, afloat: hop * 0.7});
    put(gallop(x, 2.6, 0, 1.12 * great, 0, "mare"), lead);
    band.forEach((one, k) => put(gallop(x + one.dx * spread * 0.96, 1.6 + one.one * 2.4, one.dz * wide, one.size * great, one.off, one.coat)));
    if (bend > 0.02) {
      sun.visible = true;
      const [wx, wy, wz] = toWorld(-1, [cx, RING, 0]);
      sun.position.set(wx, wy, wz);
      sun.scale.setScalar(2.8 * smooth(0.05, 0.6, bend) * (1 + shared.uKick.value * 0.12));
      // the herd's dust runs round as a second ring
      for (let k = 0; k < 260; k += 1) {
        const at = k / 260 * TAU + t * 1.1;
        const r = RING - 7 - Math.sin(k * 7.7) * 0.8;
        const [dx, dy, dz] = toWorld(-1, [cx + Math.sin(at) * r, RING - Math.cos(at) * r, Math.sin(k * 3.3) * 1.5 - 8 - ball * 6 * Math.sin(at)]);
        dust.puff(dx, dy, dz, 2.6, dustColour, 0.42 * smooth(0.5, 1, bend) * (0.3 + 0.7 * Math.abs(Math.sin(k * 0.19))));
      }
    }
    // trees and rocks that ride the bent land
    rocks.visible = bend > 0.001;
    loose.forEach((one, k) => {
      // each rock has its own spot on the land, outside the herd's track
      const rx = wrap(k / 70 * round), rz = (k % 2 ? 1 : -1) * (19 + one.one * 18);
      bendPoint(ringState, rx, groundAt(-1, rx, rz), rz, SPOT);
      bendTurn(ringState, rx, rz, turn);
      const mesh = rocks.rocks[k];
      const [wx, wy, wz] = toWorld(-1, [SPOT.x, SPOT.y, SPOT.z]);
      mesh.position.set(wx, wy, wz);
      mesh.quaternion.copy(turn);
      mesh.quaternion.premultiply(quat.setFromAxisAngle(AXIS_X, Math.PI));
      const big = (0.35 + one.two * one.two * 1.5) * smooth(0, 0.3, bend);
      mesh.scale.set(big * 0.8, big * (1.2 + one.one * 2.4), big * 0.8);
      mesh.visible = bend > 0.001;
    });
  }
  const SPOT = new THREE.Vector3(), AXIS_X = new THREE.Vector3(1, 0, 0), HALF_TURN = new THREE.Quaternion().setFromAxisAngle(AXIS_X, Math.PI);

  // ---- the state of the world at a moment ----
  const biomesAt = (t) => {
    const spread = (from) => smooth(from - 0.3, from + 2.6, t);
    if (t < 98.3) return [[BIOME.desert, BIOME.desert, 1], [BIOME.grass, BIOME.grass, 1]];
    // as the lands close, the sea overhead freezes, so the herd has ground under it there too
    const frozen = whenOf("collide")?.from ?? 118.4;
    if (t < frozen) return [[BIOME.desert, BIOME.sea, spread(98.3)], [BIOME.grass, BIOME.snow, spread(98.3)]];
    if (t < 133.3) return [[BIOME.sea, BIOME.snow, smooth(frozen + 0.4, frozen + 3, t)], [BIOME.snow, BIOME.snow, 1]];
    if (t < 147.3) return [[BIOME.snow, BIOME.city, spread(133.3)], [BIOME.snow, BIOME.wood, spread(133.3)]];
    if (t < 170) return [[BIOME.sea, BIOME.sea, 1], [BIOME.grass, BIOME.grass, 1]];
    return [[BIOME.grass, BIOME.grass, 1], [BIOME.desert, BIOME.desert, 1]];
  };
  const weightOf = ([a, b, share], biome) => (a === biome ? 1 - share : 0) + (b === biome ? share : 0);

  function gapAt(t) {
    const collide = whenOf("collide"), ring = whenOf("ring");
    let value = collide && t >= collide.to ? 175 : GAP;
    // over the autumn wood the city comes near enough to see its windows
    if (t >= 133.3 && t < 147.3) value = mix(value, 115, smooth(133.3, 136.5, t));
    if (collide && t >= collide.from && t < collide.to) {
      const u = t - collide.from, dur = collide.to - collide.from;
      value = mix(mix(GAP, 17, smooth(0.1, 3.3, u)), 175, smooth(dur - 2.6, dur, u));
      // in the side view the lands are nearer each other, so the horses are large in the picture
      if (meeting.on(t)) value = 13.5 + surfaceAt(upHeight, meeting.x, 0) + surfaceAt(lowHeight, meeting.x, 0);
    }
    if (ring && t >= ring.from && t < ring.to) {
      const u = t - ring.from, dur = ring.to - ring.from;
      value += 800 * smooth(0, 2, u) * (1 - smooth(dur - 2, dur, u));
    }
    if (t >= 170) value = mix(value, 23, smooth(170.6, 175.5, t));
    return value;
  }

  const moodNow = MOODS.gold.map((part) => new THREE.Vector3(...part));
  const lerpMood = (from, to, share) => moodNow.forEach((value, k) => value.set(...from[k]).lerp(SPOT.set(...to[k]), share));

  const ctxOf = (entry, t) => ({t, u: t - entry.from, dur: entry.to - entry.from});

  // the eye of an entry at a moment, in the world
  function eyeOf(entry, t) {
    const view = VIEWS[entry.view];
    const shot = view.cam(ctxOf(entry, t));
    const own = [...shot.eye];
    if (isTall) {
      // the tall picture stands a little farther off, but never goes down for it into the ground
      const back = shot.back ?? 1.08;
      for (let n = 0; n < 3; n += 1) if (n !== 1 || shot.aim[1] <= own[1]) own[n] = shot.aim[n] + (own[n] - shot.aim[n]) * back;
    }
    const eye = new THREE.Vector3(...toWorld(view.side, own)), aim = new THREE.Vector3(...toWorld(view.side, shot.aim));
    const forward = aim.clone().sub(eye).normalize();
    const upward = new THREE.Vector3(0, view.side, 0).applyAxisAngle(forward, shot.roll ?? 0);
    const look = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, aim, upward));
    return {eye, look, fov: shot.fov, far: eye.distanceTo(aim)};
  }

  // an event is entered and left by a move of the eye, never a cut
  const BLEND = 1.3;
  function cameraAt(t) {
    const entry = entryAt(t);
    const shot = eyeOf(entry, t);
    const k = timeline.indexOf(entry);
    const before = timeline[k - 1];
    if (before && (entry.event || before.event) && t - entry.from < BLEND) {
      const old = eyeOf(before, t), share = smooth(0, BLEND, t - entry.from);
      shot.eye.lerpVectors(old.eye, shot.eye, share);
      shot.look.slerpQuaternions(old.look, shot.look, share);
      shot.fov = mix(old.fov, shot.fov, share);
      return {entry, shot, mood: [VIEWS[before.view].mood, VIEWS[entry.view].mood, share]};
    }
    return {entry, shot, mood: [VIEWS[entry.view].mood, VIEWS[entry.view].mood, 1]};
  }

  function draw(t, now, {silent = false} = {}) {
    const beat = pulse.findLast((one) => one.t <= t);
    const hit = beat ? beat.s * Math.exp(-(t - beat.t) * 8) : 0;
    const thump = Math.max(hit * 0.7, now.kick);

    gap = gapAt(t);
    flip.makeRotationX(Math.PI).setPosition(0, gap, 0);
    lowFlip.makeRotationX(Math.PI);
    shared.uH.value = gap;
    // what belongs to the land overhead is built about height 0 and hung at the gap
    for (const thing of [up, buttesUp, woodsUp]) thing.position.y = gap;
    shared.uTime.value = t;
    shared.uKick.value = thump;
    const [lowBiome, upBiome] = biomesAt(t);
    shared.uLowBiome.value.set(...lowBiome);
    shared.uUpBiome.value.set(...upBiome);

    // the ring
    const ring = whenOf("ring");
    const ringing = ring && t >= ring.from && t < ring.to;
    if (ringing) {
      const {bend, ball} = ringShape(t - ring.from, ring.to - ring.from);
      Object.assign(ringState, {bend, ball, cx: upperX(t), cz: 0});
    } else Object.assign(ringState, {bend: 0, ball: 0});
    ringSide = ringing ? -1 : 0;
    shared.uRing.value.set(ringState.bend, ringState.ball, RING, ringState.cx);
    shared.uRingSide.value.set(ringSide, 0);
    shared.uPlain.value = meeting.on(t) ? 1 : 0;

    const {entry, shot, mood} = cameraAt(t);
    const view = VIEWS[entry.view];
    lerpMood(MOODS[mood[0]], MOODS[mood[1]], mood[2]);
    // the light of the first minute turns with the song, over three seconds from one hour to the next
    let dusty = 0, cloudShadow = 0;
    if (t < 64.6) {
      const n = HOURS.findLastIndex(([from]) => from <= t);
      const share = n > 0 ? smooth(0, 3, t - HOURS[n][0]) : 1;
      lerpMood(MOODS[HOURS[Math.max(0, n - 1)][1]], MOODS[HOURS[n][1]], share);
      dusty = smooth(30, 33, t) * (1 - smooth(39, 42, t));
      cloudShadow = smooth(38.5, 41, t) * (1 - smooth(48, 51, t));
    }
    shared.uHaze.value = 0.0007 + dusty * 0.0024;
    shared.uShadow.value.set(cloudShadow, -230 + 28 * (t - 38));
    const [sunWay, sunCol, sky, haze, glow, cloud, landCol, upCol] = moodNow;
    shared.uSunDir.value.copy(sunWay).normalize();
    // at the end of the race through the gap, the light stands ahead
    const collide = whenOf("collide");
    const ahead = collide && t >= collide.from && t < collide.to ? smooth(collide.to - 4, collide.to - 2, t) * (1 - smooth(collide.to - 0.9, collide.to, t)) : 0;
    if (ahead > 0) shared.uSunDir.value.lerp(SPOT.set(1, -0.02, 0.05), ahead).normalize();
    // the horses take their light from the side the eye stands on, so no near one is a black shape
    horseShared.uSunDir.value.set(sunWay.x * 0.8, Math.max(sunWay.y, 0.3), Math.abs(sunWay.z) * view.side).normalize();
    shared.uSunCol.value.setRGB(sunCol.x, sunCol.y, sunCol.z).multiplyScalar(1 + hit * 0.13);
    shared.uSkyCol.value.setRGB(sky.x, sky.y, sky.z);
    shared.uHazeCol.value.setRGB(haze.x, haze.y, haze.z);
    shared.uGlowCol.value.setRGB(glow.x, glow.y, glow.z).multiplyScalar(1 + thump * 0.15);
    shared.uCloudCol.value.setRGB(cloud.x, cloud.y, cloud.z);
    shared.uLandCol.value.setRGB(landCol.x, landCol.y, landCol.z);
    shared.uUpCol.value.setRGB(upCol.x, upCol.y, upCol.z);

    camera.position.copy(shot.eye);
    camera.quaternion.copy(shot.look);
    camera.fov = shot.fov - hit * 1.3;
    // the picture jumps on each beat
    camera.translateY(-thump * shot.far * 0.006);
    camera.translateX(Math.sin(beat ? pulse.indexOf(beat) * 2.4 : 0) * thump * shot.far * 0.003);
    eyeAt.copy(camera.position);

    // what stands on the lands
    const ground = view.side > 0 ? lowBiome : upBiome;
    dustColour = DUST[ground[2] > 0.5 ? ground[1] : ground[0]] ?? DUST[0];
    for (const thing of [sign, eagle, umbrella, boat, tree, ...weeds, rocks, balls, walls, sun, lake, bridge]) thing.visible = false;
    for (const mesh of rocks.rocks) mesh.visible = true;
    rain.visible = grains.visible = false;
    shades = 0;
    herd.begin();
    lead.begin();
    dust.begin();

    const onLake = entry.view.startsWith("lake");
    const flat = 1 - smooth(0.01, 0.12, ringState.bend);
    const calm = !entry.event || entry.event.kind !== "ring" ? 1 : flat;
    // in the ring the bent land is the one overhead, and the other one falls far away
    up.visible = gap < 800 || ringSide < 0;
    towers.visible = gap < 800 && gap > 45;
    buttesUp.visible = up.visible && calm > 0.5;
    buttesLow.visible = true;
    towers.show(Array.from(song.bandsAt(t), (level, k) => level * 0.75 + song.bandsAt(Math.max(0, t - 0.07))[k] * 0.25), Math.min(gap, GAP), thump);
    grassLow.material.uniforms.uGrow.value = 1;
    grassUp.material.uniforms.uGrow.value = calm;
    const sway = (beat && pulse.indexOf(beat) % 2 ? 1 : -1) * thump;
    grassLow.material.uniforms.uSway.value = grassUp.material.uniforms.uSway.value = sway;
    grassUp.visible = up.visible;
    const green = (biome) => weightOf(biome, BIOME.grass) * 0.75 + weightOf(biome, BIOME.wood);
    woodsLow.show(green(lowBiome), weightOf(lowBiome, BIOME.wood));
    // the woods of the land that bends ride round with it
    const rides = ringState.bend > 0.001 ? (spot, height, outPlace, outTurn) => {
      const x = ringState.cx + ((((spot.x - ringState.cx) % (TAU * RING)) + TAU * RING * 1.5) % (TAU * RING)) - TAU * RING / 2;
      const z = -spot.z;    // the land's own z runs against the world's
      const wide = mix(900, 44, smooth(0.02, 0.45, ringState.bend));
      if (Math.abs(z) > wide) return false;
      bendPoint(ringState, x, height, z, outPlace);
      bendTurn(ringState, x, z, outTurn);
      outPlace.z = -outPlace.z;
      outTurn.premultiply(HALF_TURN).multiply(HALF_TURN);
      return true;
    } : null;
    woodsUp.show(green(upBiome) * (up.visible ? 1 : 0), weightOf(upBiome, BIOME.wood), rides);
    roofsLow.show(weightOf(lowBiome, BIOME.city));
    clouds.material.uniforms.uCover.value = (gap < 100 ? 0 : 1) * (1 - ringState.bend);

    view.act(ctxOf(entry, t));

    // what each event leaves behind for good
    const past = (kind) => { const event = whenOf(kind); return event && t >= event.to ? smooth(0, 3, t - event.to) : 0; };
    if (!entry.event) {
      if (past("letgo") > 0 && !onLake) {
        rocks.visible = true;
        loose.forEach((one, k) => {
          const rx = Math.round((eyeAt.x - one.x * 3) / 420) * 420 + one.x * 3;
          const rz = one.z * 4 - 60;
          hang(rocks.rocks[k], 1, [rx, gap * (0.22 + one.one * 0.5) + Math.sin(t * 0.3 + k) * 2, rz], [k + t * 0.03, k * 2, one.two], (one.size * 2.2 + 1) * past("letgo"));
        });
      }
      bridge.show(onLake ? 0 : past("letgo"));
      if (past("collide") > 0 && !onLake && t < 170) {
        walls.show(Math.round(eyeAt.x / 100) * 100, gap, past("collide") * 0.55);
        for (const mesh of walls.children) mesh.position.z = -Math.abs(mesh.userData.z) * 7;
      }
    } else if (entry.event.kind !== "letgo") bridge.show(past("letgo"));
    // after the ring its little sun stays in the sky for good
    if (!entry.event && !onLake && past("ring") > 0 && gap > 100) {
      sun.visible = true;
      sun.position.set(eyeAt.x + 110, gap * 0.6, -420);
      sun.scale.setScalar(8 * past("ring"));
    }

    if (entry.view === "land" || (entry.view === "snowRun" && t < 99)) rain.show(camera.position.toArray(), t * 26, 1 - smooth(75, 77.5, t) * 0.4, view.side < 0 ? 1 : -1);

    herd.end();
    lead.end();
    dust.end();
    shared.uShades.value = shades;

    if (balls.visible && !silent) {
      balls.mirror(renderer, scene, balls.balls[0].position);
    }
    if (!silent) stage.render(t, thump * 0.5 + now.drop * 0.3);
  }

  // ---- what the frame at `t` does wrong, in metres: how deep a hoof is under its ground (`deep`), how far a planted toe moves on its
  // land in 1/50 s (`slide`), how high a planted hoof is over it (`float`); how many horses near the eye touch another horse
  // (`touch`) or stand inside a rock, a tower or a ball (`inside`), and how near the eye the nearest horse is (`lens`) ----
  const probe = new THREE.Vector3(), seen = new THREE.Vector3(), inverse = new THREE.Matrix4(), rockAt = new THREE.Matrix4();
  const NEAR = 45;

  function stand(t) {
    record = [];
    draw(t, song.at(t), {silent: true});
    const horses = record;
    record = null;
    camera.updateMatrixWorld();
    for (const horse of horses) {
      const e = horse.world.elements;
      seen.set(e[12], e[13] + 1.1 * horse.size * horse.side, e[14]);
      horse.away = seen.distanceTo(camera.position);
      seen.project(camera);
      horse.inView = horse.away < NEAR && Math.abs(seen.x) < 1.05 && Math.abs(seen.y) < 1.05 && seen.z < 1;
      // on the lake's sheet they stand at its height; every other horse is measured against the land itself, also in the air
      const lying = entryAt(t).view.startsWith("lake");
      horse.onLand ||= lying;
      horse.legs = horse.herdTo.soles.map((soles, leg) => {
        let low = 9, under = -9, toe = null, front = -9;
        for (const point of soles) {
          horse.herdTo.skinned(point, horse.bones, probe);
          probe.applyMatrix4(horse.own);
          const ground = lying ? horse.level : groundAt(horse.side, probe.x, probe.z);
          low = Math.min(low, probe.y - ground);
          under = Math.max(under, ground - probe.y);
          // the toe is one and the same point of the sole
          if (point.at[0] > front) { front = point.at[0]; toe = probe.clone(); }
        }
        return {low, under, toe, stands: horse.stands[leg]};
      });
    }
    return horses;
  }

  // the solid things a horse could be inside of, as [matrix, is this point of the thing's own frame inside it]
  function solids() {
    const list = [];
    const rock = (matrixWorld) => list.push([matrixWorld.clone(), (p) => p.y > 0 && p.y < 1 && Math.hypot(p.x, p.z) < 0.95 - 0.35 * p.y]);
    if (rocks.visible) for (const mesh of rocks.rocks) if (mesh.visible) list.push([mesh.matrixWorld.clone(), (p) => Math.hypot(p.x, p.z) < 0.75 && Math.abs(p.y) < 0.42]);
    if (balls.visible) for (const mesh of balls.balls) list.push([mesh.matrixWorld.clone(), (p) => p.length() < 1]);
    for (const group of [buttesLow, buttesUp]) if (group.visible) for (const mesh of group.children) rock(mesh.matrixWorld);
    if (towers.visible) for (const mesh of towers.children) for (let k = 0; k < mesh.count; k += 1) { mesh.getMatrixAt(k, rockAt); rock(rockAt); }
    return list.filter(([at]) => Math.abs(at.determinant()) > 1e-6).map(([at, holds]) => [at.invert(), holds]);
  }

  // hips, back, chest, head, in the horse's own frame
  const BODY = [[-0.6, 1.25], [0, 1.25], [0.55, 1.2], [1.3, 1.75]];

  function check(t) {
    const later = stand(t + 0.02);
    const horses = stand(t);
    scene.updateMatrixWorld();
    const found = {t, deep: 0, slide: 0, float: 0, touch: 0, inside: 0, lens: 99, rear: 99, near: 0};
    // a horse near the eye that shows it its tail end, also one whose middle is just outside the picture
    horses.forEach((horse, n) => {
      const e = horse.world.elements;
      const back = seen.set(e[12], e[13] + 1.1 * horse.size * horse.side, e[14]).sub(camera.position);
      const turned = (e[0] * back.x + e[1] * back.y + e[2] * back.z) / (Math.hypot(e[0], e[1], e[2]) * back.length());
      const away = back.length();
      seen.add(camera.position).project(camera);
      if (turned > 0.35 && Math.abs(seen.x) < 1.35 && Math.abs(seen.y) < 1.35 && seen.z < 1 && away < found.rear) {
        found.rear = away;
      }
    });
    const bodies = [];
    const same = later.length === horses.length && entryAt(t) === entryAt(t + 0.02) && meeting.on(t) === meeting.on(t + 0.02);
    horses.forEach((horse, n) => {
      if (!horse.inView) return;
      found.near += 1;
      found.lens = Math.min(found.lens, horse.away);
      horse.legs.forEach((leg, l) => {
        found.deep = Math.max(found.deep, leg.under);
        if (!horse.onLand || !leg.stands) return;
        found.float = Math.max(found.float, leg.low);
        const next = same && later[n].side === horse.side && later[n].onLand ? later[n].legs[l] : null;
        // the same stance, not the next one
        if (next?.stands && next.toe.distanceTo(leg.toe) < 0.6) found.slide = Math.max(found.slide, next.toe.distanceTo(leg.toe));
      });
      bodies.push({r: 0.34 * horse.size, points: BODY.map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(horse.world))});
    });
    bodies.forEach((one, k) => bodies.slice(k + 1).forEach((other) => {
      if (one.points.some((p) => other.points.some((q) => p.distanceTo(q) < (one.r + other.r) * 0.8))) found.touch += 1;
    }));
    const solidList = solids();
    for (const body of bodies) {
      if (solidList.some(([at, holds]) => body.points.some((p) => holds(inverse.copy(at) && probe.copy(p).applyMatrix4(at))))) found.inside += 1;
    }
    return found;
  }

  return {draw, check, facts: () => ({events:eventList.map(({kind, from, to}) => ({kind, from: +from.toFixed(2), to: +to.toFixed(2)})),
    views: timeline.map(({from, view}) => `${from.toFixed(1)} ${view}`), font: "Georgia bold"})};
}
