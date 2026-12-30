// Velvet Breath: a dancer in a high white hall full of low sun, between long hanging lengths of silk. The song breathes into the silk: each length billows as far as its own
// sound is loud, and the sun shines through it. In the breakdown she is made of silk threads, and at the last climax the lengths come loose and fly in a ring round a crowd.
import * as THREE from "three";
import {buildDancer, findMoveSize, findMoveStep, loadDances} from "../kit/dancing-dancer.js";
import {buildCircle, buildCrowd, file, findShot, one, readAt, row, trail} from "../kit/dancing-plan.js";
import {ADDED, buildFootShade, buildGroundName, loadSurface, NOISE} from "../kit/dancing-stage.js";
import {buildDive} from "../kit/dancing-dive.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";
import {readBubbleWorld} from "../kit/silkhall-dive.js";
import {SCENE_DICT} from "../kit/silkhall-scenes.js";
import {buildRandom, clamp, findBeatShare, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const DANCERS = 40;                       // the most that are seen at once
const SILKS = 20, SILK_WIDE = 1.15,SILK_TOP = 9.6, SILK_FOOT = 0.35;
const BEATS_A_BREATH = 4;

// The moves: the seconds of a clip in which one begins and ends, and the beats of the song it lasts. Both ends show her face: a move that turns round while
// her flying hair hides the head stays there twice as long, and she looks like a dress with a hat
const MOVE_DICT = {
  skirt: {clip: "eva-skirt", from: 0.79, to: 2.0, beats: 4, isBack: true},       // never before 0.75 s: her raised knee parts the skirt there
  fly: {clip: "eva-skirt", from: 3.65, to: 4.45, beats: 4, isBack: true},        // before 3.6 s the skirt flies above her knees
  leap: {clip: "eva-leap", from: 1.5, to: 2.25, beats: 4, isBack: true},
  low: {clip: "eva-leap", from: 3.5, to: 4.33, beats: 4, isBack: true},
  spin: {clip: "eva-spin", from: 1.2, to: 2.75, beats: 4, isBack: true},
  // never after 3.35 s: she kicks high there, and the skirt rises with her leg
  lift: {clip: "eva-spin", from: 2.54, to: 3.3, beats: 4, isBack: true},
  sway: {clip: "eva-bow", from: 2.5, to: 3.6, beats: 4, isBack: true},          // her hands open before her face. Before 1.8 s she hangs bent over, and one sees no head
  bend: {clip: "eva-bow", from: 3.67, to: 4.54, beats: 4, isBack: true},
  crown: {clip: "eva-crown", from: 2.92, to: 4.08, beats: 4, isBack: true},
  turn: {clip: "eva-crown", from: 1.85, to: 2.65,beats: 4, isBack: true},
  wide: {clip: "eva-close", from: 1.29, to: 3.5, beats: 4},                    // the only one that comes back to its own beginning
  face: {clip: "eva-close", from: 2.92, to: 3.62, beats: 4, isBack: true},
  float: {clip: "eva-float", from: 1.46, to: 2.25,beats: 4, isBack: true},
  drift: {clip: "eva-float", from: 2.92, to: 4.08, beats: 4, isBack: true},
  swing: {clip: "eva-swing", from: 0.7, to: 1.7, beats: 4, isBack: true},
  sweep: {clip: "eva-swing", from: 2.58, to: 3.88, beats: 4, isBack: true},
  solo: {clip: "eva-solo", from: 0.26, to: 13.32, beats: 24,                   // the long solo, filmed in one take: [beat, second of the clip] for each strong point
         onBeat: [[0.5, 0.54], [1.5, 1.00], [3, 1.75], [4, 2.38], [5, 2.83], [6.5, 3.62], [8, 4.33], [10.5, 5.88], [12, 6.71], [13, 7.25], [15, 8.25], [20, 11.08], [22, 12.12], [23, 12.75]]},
};

// `sun`: the low light from the left, `sky`: the light from the right, `low`, `high`: the silk from the middle of the hall to its sides
const COLOUR_DICT = {
  dawn: {sun: [1.15, 0.62, 0.34], sky: [0.30, 0.36, 0.62], low: [0.90, 0.46, 0.26], high: [0.86, 0.66, 0.50]},
  gold: {sun: [1.45, 0.98, 0.50], sky: [0.42, 0.50, 0.66], low: [0.95, 0.56, 0.16], high: [0.92, 0.80, 0.58]},
  noon: {sun: [1.30, 1.14, 0.90], sky: [0.50, 0.66, 0.86], low: [0.36, 0.62, 0.72], high: [0.88, 0.86, 0.78]},
  rose: {sun: [1.40, 0.66, 0.52], sky: [0.52, 0.36, 0.72], low: [0.88, 0.22, 0.34], high: [0.92, 0.56, 0.52]},
  storm: {sun: [0.36, 0.44, 0.62], sky: [0.26, 0.36, 0.66], low: [0.14, 0.24, 0.52], high: [0.44, 0.52, 0.68]},
};

// ---- the light of the hall ----

function buildLights() {
  return {sun: {value: new THREE.Color()}, sky: {value: new THREE.Color()}, low: {value: new THREE.Color()}, high: {value: new THREE.Color()}, levels: {value: new Float32Array(SILKS)},
          wind: {value: 0}, loose: {value: 0}, ring: {value: 0}, now: {value: 0}, dim: {value: 1}, kick: {value: 0}, beams: {value: 1}};
}

const LIGHT_CODE = "uniform vec3 sun, sky, low, high; uniform float now, dim, kick, beams;";

// ---- the hall ----

function buildHall(parent, lights, picture) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(48, 48, 58, 64, 1, true, Math.PI - 1.75, 3.5).translate(0, 15, 0), new THREE.ShaderMaterial({uniforms: {...lights, picture: {value: picture}}, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = vec2((0.5 - uv.x) * 1.522 + 0.5, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D picture; varying vec2 vAt; ${LIGHT_CODE}
      void main() { vec3 own = texture2D(picture, vAt).rgb; float bright = dot(own, vec3(0.3, 0.59, 0.11));
        gl_FragColor = vec4(own * mix(sky, sun, smoothstep(0.15, 0.75, bright)) * (0.42 + 0.06 * kick) * dim, 1.0); }`}));
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  parent.add(mesh);
}

// The polished floor: its own stone, the sun that falls on it through the windows, and what stands on it seen through it, upside down
function buildFloor(parent, lights, picture) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(46, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: {...lights, picture: {value: picture}}, transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vWhere; void main() { vWhere = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D picture; varying vec3 vWhere; ${NOISE} ${LIGHT_CODE}
      void main() {
        vec3 eye = normalize(vWhere - cameraPosition); vec3 own = texture2D(picture, vWhere.xz * vec2(0.115, 0.20) + 0.31).rgb; float away = length(vWhere.xz), slant = pow(1.0 - max(0.0, -eye.y), 3.0);
        // long slanting panes of sun, one for each window
        vec2 p = vec2(vWhere.x + vWhere.z * 0.55, vWhere.z); float pane = smoothstep(0.62, 0.50, abs(fract(p.y / 3.4 + 0.5) - 0.5) * 3.4 * 0.62 + 0.10 * grain(p * 0.7 + now * 0.05)) * smoothstep(-9.0, -4.0, p.x) * smoothstep(7.0, 0.5, p.x);
        vec3 colour = own * own * (sky * 0.34 + sun * 0.20 + low * 0.08 + sun * pane * beams * (0.62 + 0.18 * kick));
        gl_FragColor = vec4(colour * exp(-max(0.0, away - 9.0) * 0.035) * dim, mix(0.86, 0.46, slant));
      }`}));
  mesh.renderOrder = 0;
  parent.add(mesh);
}

// Broad beams of low sun from the windows on the left, with dust that swims in them
function buildBeams(parent, lights) {
  const count = 6, mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({...ADDED, uniforms: lights,
    vertexShader: "varying vec2 vAt; varying float vOwn; void main() { vAt = uv; vOwn = float(gl_InstanceID); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vAt; varying float vOwn; ${NOISE} ${LIGHT_CODE}
      void main() {
        float across = smoothstep(0.0, 0.32, vAt.y) * smoothstep(1.0, 0.68, vAt.y), along = smoothstep(0.0, 0.10, vAt.x) * smoothstep(1.0, 0.25, vAt.x);
        float dust = 0.55 + 0.6 * cloud(vec2(vAt.x * 7.0 - now * 0.05, vAt.y * 3.0 + vOwn * 3.1 + now * 0.03));
        gl_FragColor = vec4(sun * across * along * dust * beams * (0.060 + 0.018 * kick) * dim, 0.0);
      }`}), count);
  const place = new THREE.Object3D();
  for (let number = 0; number < count; number += 1) {
    place.position.set(-3.6 + number * 0.35, 4.6, -9.5 + number * 2.1);
    place.rotation.set(0, 0, -0.66);
    place.scale.set(17, 2.1, 1);
    place.updateMatrix();
    mesh.setMatrixAt(number, place.matrix);
  }
  mesh.frustumCulled = false;
  mesh.renderOrder = 2.2;
  parent.add(mesh);
}

const MOTES = 900;

function buildMotes(parent, lights) {
  const random = buildRandom(31), geometry = new THREE.BufferGeometry(), where = new Float32Array(MOTES * 3), own = new Float32Array(MOTES);
  for (let number = 0; number < MOTES; number += 1) {
    where.set([(random() - 0.5) * 13, random() * 6.5, 3.4 - random() * 12], number * 3);
    own[number] = random();
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(where, 3));
  geometry.setAttribute("aOwn", new THREE.BufferAttribute(own, 1));
  const uniforms = {...lights, tall: {value: 1}}, mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({...ADDED, uniforms,
    vertexShader: `attribute float aOwn; varying float vBright; uniform float now, tall, wind;
      void main() {
        vec3 at = position + vec3(sin(now * 0.21 + aOwn * 40.0) * 0.5 + wind * 0.25, sin(now * 0.17 + aOwn * 70.0) * 0.4, cos(now * 0.19 + aOwn * 20.0) * 0.4); vec4 seen = viewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * seen; gl_PointSize = clamp(tall * 0.016 / max(0.5, -seen.z), 1.0, tall * 0.006); vBright = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(now * (0.8 + aOwn) + aOwn * 90.0), 3.0);
      }`,
    fragmentShader: `varying float vBright; ${LIGHT_CODE} void main() { gl_FragColor = vec4(sun * vBright * smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0) * 0.55 * beams * dim, 0.0); }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3.5;
  parent.add(mesh);

  return {show(tall) { uniforms.tall.value = tall; }};
}

// ---- the silk ----

// Where a length hangs: in four rows behind her, with the hall and its windows seen between them. The middle ones get the deepest sounds, the outer ones the highest
const HANG_LIST = [[-2.6, [-5.6, 5.0]], [-4.2, [-6.9, -4.2, -2.0, 2.4, 6.6]], [-6.4, [-8.4, -5.6, -3.1, -0.5, 3.6, 5.4, 8.6]], [-9.2, [-10.6, -6.9, -4.2, 1.2, 7.2, 10.8]]]
  .flatMap(([z, xList]) => xList.map((x) => ({x, z}))).map(({x, z}, number) => ({x, z, turn: -x * 0.035, share: clamp(Math.abs(x) / (6.2 - z * 0.45)), number}));

const SILK_VERTEX = `attribute vec4 aHang; attribute vec2 aOwn; varying vec3 vWhere, vNormal_; varying vec2 vAt; varying float vLevel, vShare, vFold; uniform float levels[${SILKS}], wind, loose, ring, now, upside;
  // a point of one length, \`at\` from 0 to 1 across it and from 0 at the floor to 1 at the ceiling
  vec3 findPlace(vec2 at) {
    float own = aOwn.x, level = levels[int(own)], down = 1.0 - at.y, free = smoothstep(0.0, 0.35, down);
    // it hangs from its upper edge, and the air from the windows blows it to the right like a flag: the louder its sound, the further it leans. Waves run down it
    float lean = min(1.25, level) * 0.78 * (0.85 + 0.3 * aOwn.y), away = ${(SILK_TOP - SILK_FOOT).toFixed(2)} * lean * pow(down, 2.3) / 2.3, lifted = ${(SILK_TOP - SILK_FOOT).toFixed(2)} * lean * lean * pow(down, 3.6) / 7.2;
    float sail = level * sin(down * 3.0) * 0.45 * (1.0 - 0.5 * pow(abs(at.x * 2.0 - 1.0), 2.0));
    float wave = sin(down * 7.0 - now * 2.1 + own * 1.7) * (0.05 + 0.16 * level) * free + sin(down * 15.0 - now * 3.3 + at.x * 3.0 + own * 2.9) * (0.015 + 0.05 * level) * free;
    // no two lengths fall in the same folds, and each fold wanders and opens on its way down
    float many = 8.0 + 11.0 * aOwn.y, drift = sin(down * 2.7 + now * 0.4 + own) * 1.3 + sin(down * 5.3 - now * 0.7 + own * 3.0) * 0.8 * free;
    float fold = (sin(at.x * many + own * 2.3 + drift) * 0.07 + sin(at.x * many * 1.9 - drift * 1.4) * 0.028) * (1.15 - 0.55 * min(1.0, level)) * (0.6 + 0.6 * down);
    // it is gathered at the ceiling and wider below, its two edges flutter each by itself, and a corner of the hem turns up
    float wide = ${SILK_WIDE.toFixed(2)} * (0.62 + 0.50 * smoothstep(0.0, 0.6, down)), edge = at.x * 2.0 - 1.0;
    float flutter = sin(down * 9.0 - now * 3.1 + own * 5.0 + edge * 1.4) * (0.03 + 0.13 * level) * free * free, curl = pow(max(0.0, down - 0.80) * 5.0, 2.0) * (0.15 + 0.5 * level) * sin(own * 4.0 + edge * 1.8 + now * 0.9);
    float x = edge * 0.5 * wide + sin(down * 4.0 - now * 1.3 + own) * 0.10 * free + flutter, z = sail + wave + fold + curl * 0.6;
    vec3 hung = vec3(aHang.x + x * cos(aHang.z) + z * sin(aHang.z) + away * 0.94, mix(${SILK_FOOT.toFixed(2)} + 1.1 * aOwn.y, ${SILK_TOP.toFixed(2)}, at.y) + lifted + (at.x - 0.5) * lean * down * 0.7, aHang.y - x * sin(aHang.z) + z * cos(aHang.z) + away * 0.22);
    // torn loose, it flies lengthwise in a ring round the dancers
    float mine = smoothstep(aOwn.y * 0.45, 0.55 + aOwn.y * 0.45, loose), rank = mod(own, 3.0), round = own / ${SILKS.toFixed(1)} * 18.849556 + ring * (0.8 + 0.25 * rank) + at.y * 1.25;
    float far = 5.0 + rank * 1.15 + 0.22 * sin(round * 2.0 + now * 1.1) + 0.07 * sin(at.x * 9.0 + own), high = 1.6 + rank * 1.45 + 0.35 * sin(round * 2.0 - now * 0.9 + rank) + (at.x - 0.5) * ${SILK_WIDE.toFixed(2)} * (0.75 + 0.25 * sin(at.y * 9.0 + now * 2.0 + own));
    vec3 flown = vec3(sin(round) * far * 1.25, high + 0.14 * sin(at.y * 13.0 - now * 4.0 + own), -cos(round) * far - 1.6);
    // the ring is tilted: it rises towards the camera, so that nothing passes between the camera and her
    flown.y += 4.6 * smoothstep(-0.2, 1.0, -cos(round));
    return mix(hung, flown, mine);
  }
  void main() {
    vec2 at = uv; vec3 here = findPlace(at), across = findPlace(at + vec2(0.012, 0.0)) - here, along = findPlace(at + vec2(0.0, 0.006)) - here;
    vNormal_ = normalize(cross(across, along)); vAt = uv; vLevel = levels[int(aOwn.x)]; vShare = aHang.w; vFold = sin(at.x * (8.0 + 11.0 * aOwn.y) + aOwn.x * 2.3 + (1.0 - at.y) * 2.0); vWhere = here;
    gl_Position = projectionMatrix * viewMatrix * vec4(here * vec3(1.0, upside, 1.0), 1.0);
  }`;

function buildSilk(parent, lights) {
  const random = buildRandom(12), shape = new THREE.PlaneGeometry(1, 1, 26, 70), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = shape.index;
  geometry.setAttribute("position", shape.attributes.position);
  geometry.setAttribute("uv", shape.attributes.uv);
  geometry.setAttribute("aHang", new THREE.InstancedBufferAttribute(new Float32Array(HANG_LIST.flatMap(({x, z, turn, share}) => [x, z, turn, share])), 4));
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(new Float32Array(HANG_LIST.flatMap(({number}) => [number, random()])), 2));
  geometry.instanceCount = SILKS;
  for (const upside of [-1, 1]) {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...lights, upside: {value: upside}}, side: THREE.DoubleSide, vertexShader: SILK_VERTEX,
      fragmentShader: `varying vec3 vWhere, vNormal_; varying vec2 vAt; varying float vLevel, vShare, vFold; ${NOISE} ${LIGHT_CODE}
        void main() {
          vec3 n = normalize(vNormal_), eye = normalize(vWhere - cameraPosition), toSun = normalize(vec3(-0.78, 0.55, -0.32)); if (dot(n, eye) > 0.0) n = -n;
          vec3 cloth = mix(low, high, vShare); cloth *= cloth * 0.35 + 0.75;
          float front = max(0.0, dot(n, toSun)), behind = max(0.0, dot(-n, toSun)), weave = 0.96 + 0.08 * grain(vAt * vec2(420.0, 2200.0));
          // silk shines along its folds, brightest where the cloth bends away from the light
          vec3 middle = normalize(toSun - eye), side = normalize(vec3(-0.35, 0.2, 0.9) - eye); float shine = pow(max(0.0, dot(n, middle)), 18.0), sheen = pow(max(0.0, dot(n, side)), 7.0);
          vec3 colour = cloth * (sun * front * 0.42 + sky * (0.26 + 0.20 * max(0.0, n.y + 0.4)) + sun * 0.08);
          // the sun behind it shines through the cloth, and more so where it is blown out and thin
          colour += cloth * cloth * sun * (behind * 0.75 + 0.16) * (0.35 + 1.05 * min(1.4, vLevel)) * (1.0 - 0.28 * vFold);
          colour += (sun * shine * 0.42 + sky * sheen * 0.22) * (0.5 + 0.5 * cloth);
          float hem = smoothstep(0.0, 0.025, vAt.x) * smoothstep(1.0, 0.975, vAt.x); colour *= (0.72 + 0.28 * hem) * weave * (0.72 + 0.28 * smoothstep(0.0, 0.30, vAt.y));
          gl_FragColor = vec4(colour * (1.0 + 0.10 * kick) * mix(1.0, 0.55, step(8.5, vWhere.y) * (vWhere.y - 8.5)) * dim, 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = upside < 0 ? -1 : 0.5;
    parent.add(mesh);
  }
}

// ---- what is danced ----

// The moves of one part of the song, danced side by side. No move comes in more than three parts (check_dance_plan.mjs counts them)
const FIRST = ["turn", "lift", "swing"], SECOND = ["low", "sweep", "lift"], FULL = ["skirt", "low", "lift", "sweep", "drift", "bend"];
const COME = ["float", "swing", "spin", "swing", "float"], COME_AGAIN = ["bend", "float", "swing", "float", "bend"];

const THREADS = {pace: 0.25, isSoft: true, left: [1.5, 0.95, 0.70], right: [0.75, 1.05, 1.7]};           // peach and light blue threads, in slow time

// One more dancer with every four beats, on the other side each time
const stepIn = (beat, isTall, moveList) => {
  const placeList = [[0, 0], [-1, -0.5], [1, -0.5], [-0.5, -1.6], [0.5, -1.6]], gap = isTall ? 0.95 : 2.1;
  return placeList.map(([x, z], number) => {
    const age = beat - number * 4 + 4;
    return {x: x * gap, z, move: moveList[number], body: smooth(0, 2.5, age), rim: smooth(0, 1.5, age), whole: smooth(0, 1.2, age), isTurned: number % 2 === 1};
  });
};

// Where the camera is: how far away, how high, what height it looks at, and how far it has gone round her
const EYES = {
  far: ({share, isTall}) => ({away: mix(9.0, 7.4, share) * (isTall ? 0.95 : 1), high: mix(1.7, 1.3, share), look: 2.1, turn: mix(-0.22, 0.06, share)}),
  whole: ({share, isTall}) => ({away: mix(4.8, 4.3, share) * (isTall ? 1.12 : 1), high: 1.0, look: 1.08, turn: mix(0.20, -0.12, share)}),
  near: ({share, isTall}) => ({away: mix(2.9, 2.6, share) * (isTall ? 1.12 : 1), high: 1.34, look: 1.30, turn: mix(-0.18, 0.12, share)}),
  breath: ({share, isTall}) => ({away: mix(2.5, 2.3, share) * (isTall ? 1.12 : 1), high: 1.42, look: 1.40, turn: mix(-0.10, 0.04, share)}),
  low: ({share, isTall}) => ({away: mix(4.7, 4.1, share) * (isTall ? 1.2 : 1), high: 0.30, look: 1.35, turn: mix(-0.26, 0.10, share)}),
  round: ({share, isTall}) => ({away: isTall ? 5.0 : 4.6, high: mix(0.6, 1.7, share), look: 1.08, turn: mix(-0.80, 0.80, share)}),
  wide: ({share, isTall}) => ({away: mix(7.4, 6.5, share) * (isTall ? 1.05 : 1), high: mix(0.8, 1.4, share), look: 1.7, turn: mix(0.22, -0.22, share)}),
  solo: ({share, isTall}) => ({away: mix(4.4, 5.2, smooth(0, 1, share)) * (isTall ? 1.12 : 1), high: mix(0.5, 1.5, share), look: 1.12, turn: mix(-0.6, 0.6, smooth(0, 1, share))}),      // one slow way round her, rising
  rise: ({share, isTall}) => ({away: mix(5.4, 9.0, share) * (isTall ? 1.05 : 1), high: mix(0.5, 3.6, smooth(0, 1, share)), look: mix(1.2, 1.7, share), turn: mix(-0.2, 0.3, share)}),
  crowd: ({share, isTall}) => ({away: mix(8.6, 10.2, share) * (isTall ? 1.08 : 1), high: mix(1.2, 3.2, smooth(0, 1, share)), look: mix(1.9, 2.1, share), turn: mix(-0.35, 0.35, share)}),
};

// `air`: how strongly the song blows into the silk; `loose`: how far the lengths have torn off; `beams`: the sun in the air
const PART_LIST = [
  {from: 0, colours: "dawn", air: (beat) => 0.10 + 0.12 * smooth(0, 12, beat), beams: (beat) => 0.4 + 0.6 * smooth(0, 10, beat), shots: [
    {eye: "far", beats: 6, lay: ({beat}) => one({move: "crown", pace: 0.5, isSoft: true, body: 0.10 + 0.05 * beat, rim: 0.8})},
    {eye: "whole", beats: 6, lay: ({beat}) => one({move: "crown", pace: 0.5, isSoft: true, body: 0.4 + 0.06 * (beat - 6)})}]},
  {from: 12, colours: "gold", air: 0.5, shots: [
    {eye: "whole", lay: () => one({move: "sway"})},
    {eye: "near", beats: 4, lay: () => one({move: "wide"})},
    {eye: "wide", lay: ({isTall}) => row(3, isTall ? 0.95 : 1.7, (number) => ({move: "skirt", late: number, isTurned: number === 2}))}]},
  {from: 32, colours: "gold", air: 0.6, shots: [
    {eye: "round", lay: ({colours}) => [...trail(5, 0.35, colours, {move: "spin"}), ...one({move: "spin"})]},
    {eye: "low", lay: () => one({move: "float"})},
    {eye: "whole", lay: ({isTall}) => row(2, isTall ? 0.95 : 1.8, (number) => ({move: number ? "crown" : "sway", isTurned: number === 1}))},
    {eye: "near", lay: () => one({move: "face"})}]},
  {from: 64, colours: "rose", air: (beat) => 0.4 * (1 - smooth(8, 12, beat)), shots: [{eye: "wide", beats: 16, lay: ({beat, isTall}) => stepIn(beat * 1.6, isTall, COME).map((entry) => ({...entry, pace: 1 - 0.7 * smooth(11, 13, beat)}))}]},
  {from: 80, colours: "gold", air: 1.25, shots: [      // great moment 1: the first drop blows every length up like a sail
    {eye: "rise", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.5, (number) => ({move: "fly", late: Math.abs(number - 2)}))},
    {eye: "low", beats: 4, lay: ({colours}) => [...trail(7, 0.24, colours, {move: "leap"}), ...one({move: "leap"})]},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(6, 0.2, colours, {move: "wide"}), ...one({move: "wide"})]},
    {eye: "wide", lay: ({beat, isTall}) => buildCircle(isTall ? 6 : 8, isTall ? 1.05 : 2.3, beat, (number) => ({move: FIRST[number % 3]}))},
    {eye: "whole", lay: () => one({move: "turn"})}]},
  {from: 112, colours: "noon", air: 1.1, shots: [
    {eye: "round", lay: ({isTall}) => row(3, isTall ? 0.95 : 1.7, (number) => ({move: "spin", late: number * 0.5}))},
    {eye: "wide", lay: ({isTall}) => file(6, (number) => ({move: "bend", x: (number % 2 ? 1 : -1) * (isTall ? 0.62 : 0.95 + 1.0 * Math.floor(number / 2)), isTurned: number % 2 === 1}))},
    {eye: "low", lay: ({colours}) => [...trail(7, 0.24, colours, {move: "skirt"}), ...one({move: "skirt"})]}]},
  {from: 136, colours: "rose", air: 0.45, shots: [{eye: "near", lay: () => one({move: "crown", pace: 0.5, isSoft: true})}]},
  {from: 144, colours: "rose", air: 1.2, shots: [
    {eye: "wide", lay: ({beat, isTall}) => buildCircle(isTall ? 6 : 8, isTall ? 1.05 : 2.3, -beat, (number) => ({move: SECOND[number % 3], late: number % 2}))},
    {eye: "whole", lay: ({colours}) => [...trail(7, 0.18, colours, {move: "low", isTurned: true}), ...one({move: "low", isTurned: true})]},
    {eye: "round", lay: ({colours}) => [...trail(6, 0.3, colours, {move: "lift"}), ...one({move: "lift"})]},
    {eye: "rise", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.5, (number) => ({move: "sweep", late: Math.abs(number - 2) * 0.5}))}]},
  {from: 176, colours: "storm", air: 0.18, beams: 0.35, shots: [      // great moment 2: no bass, time nearly stands, and she is made of threads. Then she breathes out the bubble (BUBBLE)
    {eye: "round", beats: 8, lay: () => one({...THREADS, move: "fly", body: 0, rim: 0.12, threads: 1})},
    {eye: "breath", beats: 6, lay: ({beat}) => one({...THREADS, move: "face", body: 0.75 * smooth(8, 9.5, beat), rim: 0.5, threads: 1 - 0.9 * smooth(8, 9.5, beat)})},
    {eye: "breath", beats: 18, lay: () => []}]},
  {from: 208, colours: "noon", air: 1.0, guitar: 1, shots: [      // the wah guitar solo runs through the lengths as a wave
    {eye: "solo", beats: 24, lay: () => one({move: "solo"})},      // and it is hers: one dance without a loop and without a cut
    {eye: "wide", beats: 8, lay: ({colours}) => [...trail(8, 0.28, colours, {move: "drift"}), ...one({move: "drift"})]}]},
  {from: 240, colours: "gold", air: 1.2, shots: [
    {eye: "rise", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.5, (number) => ({move: "leap", late: Math.abs(number - 2)}))},
    {eye: "whole", lay: () => one({move: "turn"})},
    {eye: "wide", lay: ({beat, isTall}) => stepIn(beat - 16 + 6, isTall, COME_AGAIN)},
    {eye: "low", lay: ({colours}) => [...trail(8, 0.22, colours, {move: "leap", isTurned: true}), ...one({move: "leap", isTurned: true})]}]},
  {from: 272, colours: "rose", air: 1.3, loose: (beat) => smooth(0, 5, beat) * (1 - smooth(19, 24, beat)), shots: [      // great moment 3: the lengths fly in a ring round a whole crowd
    {eye: "crowd", beats: 12, lay: ({isTall}) => buildCrowd(isTall, (rank, place) => ({move: FULL[(rank + place) % 6], late: rank * 0.5}))},
    {eye: "whole", beats: 4, lay: () => one({move: "skirt"})},
    {eye: "crowd", beats: 8, lay: ({isTall}) => buildCrowd(isTall, (rank) => ({move: "fly", late: rank * 0.5}))}]},
  {from: 296, colours: "dawn", air: 0.35, shots: [{eye: "near", lay: () => one({move: "face", pace: 0.5, isSoft: true})}]},
  {from: 304, colours: "dawn", air: (beat) => 0.6 * (1 - smooth(6, 13, beat)), shots: [{eye: "far", beats: 99, lay: () => one({move: "wide", pace: 0.5, isSoft: true, body: 0.9})}]},
];

// `parts.study` names one circle of kit/foldworld-circles.js: the world in the bubble is then seen alone
// The bubble with a world in it, in beats of the song: she breathes it out, it floats to the camera, one is inside, and it bursts on the first beat of the guitar solo
const BUBBLE = {born: 185.5, inside: 190, burst: 208, gone: 209.2}, MOUTH = new THREE.Vector3(0.185, 1.485, 0.10);

function showBubble(dive, camera, t, beat, glow) {
  if (beat < BUBBLE.born || beat >= BUBBLE.gone) return dive.hide();
  if (beat >= BUBBLE.burst) return dive.showBurst(t, (beat - BUBBLE.burst) / (BUBBLE.gone - BUBBLE.burst), glow);
  if (beat >= BUBBLE.inside) return dive.showWorld(t, 0, glow);

  // First it swells before her lips, then it comes loose and floats to the camera, faster the nearer it is
  const age = (beat - BUBBLE.born) / (BUBBLE.inside - BUBBLE.born), loose = smooth(0.28, 1, age), size = 0.012 + 0.10 * smooth(0, 0.32, age) + 0.16 * loose;
  const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), at = camera.position.clone().addScaledVector(ahead, size * 1.04).lerp(MOUTH, 1 - loose);
  at.x += 0.05 * Math.sin(t * 2.1) * loose * (1 - loose) * 4;
  at.y += 0.07 * Math.sin(t * 1.6) * loose * (1 - loose) * 4;

  return dive.showBall(t, camera, at, size, {...glow, mirrors: 0, film: 1 - smooth(0.75, 1, loose), turn: t * 0.6});
}

export async function buildSilkhall(parts) {
  const {renderer, song} = parts;
  if (parts.study) return buildFoldScene({...parts, study: null}, readBubbleWorld(renderer, parts.study));
  const stage = buildStage(renderer, {fov: 35, glow: 0.12, glowRadius: 0.5, glowFrom: 1.0, tallWider: 1});
  const [danceDict, hallPicture, stonePicture] = await Promise.all([loadDances("silkhall", SCENE_DICT), loadSurface("silkhall", "hall"), loadSurface("silkhall", "stone")]);
  const lights = buildLights(), tall = renderer.getSize(new THREE.Vector2()).y;
  buildHall(stage.scene, lights, hallPicture);
  buildFloor(stage.scene, lights, stonePicture);
  buildSilk(stage.scene, lights);
  buildBeams(stage.scene, lights);
  const motes = buildMotes(stage.scene, lights), footShade = buildFootShade(stage.scene, DANCERS), name = buildGroundName(stage.scene, {colour: "#ffe9c8", z: 0.55});
  const dancerList = Array.from({length: DANCERS}, () => buildDancer(stage.scene)), dive = buildDive(stage.scene, parts, readBubbleWorld(renderer));
  const beatList = song.buildPulse().map((beat) => beat.t);
  const {isTall} = stage;

  const draw = (t, now) => {
    const beat = findBeatShare(beatList, t), part = PART_LIST[Math.max(0, PART_LIST.findLastIndex((entry) => entry.from <= beat + 1e-3))], inPart = beat - part.from, isEnd = part === PART_LIST.at(-1);
    const {shot, inShot, share: ownShare} = findShot(part.shots, inPart), share = isEnd ? clamp(inPart / 14) : ownShare, colours = COLOUR_DICT[part.colours], kick = now.kick;
    const air = readAt(part.air, inPart, 0.5), strong = clamp(air), loose = readAt(part.loose, inPart, 0), dark = smooth(0, 1.4, t) * (1 - smooth(song.seconds - 1.5, song.seconds - 0.15, t));

    // 1. the camera: it comes a little closer on each kick
    const view = EYES[shot.eye]({share, isTall}), away = view.away * (1 - 0.012 * kick * strong);
    stage.camera.position.set(Math.sin(view.turn) * away, view.high, Math.cos(view.turn) * away);
    stage.camera.lookAt(0, view.look, 0);

    // 2. the silk: the song blows in with each sound, and the hall breathes in and out once in four beats
    const breath = 0.5 - 0.5 * Math.cos((beat / BEATS_A_BREATH) * Math.PI * 2), readLevel = (at, band) => song.bandAt(at, Math.min(0.96, band));
    const levelList = HANG_LIST.map(({share: band}) => [0, 0.05, 0.1, 0.15].reduce((most, late) => Math.max(most, readLevel(t - late, band) * (1 - late * 2)), 0)), loudest = Math.max(0.06, ...levelList);
    levelList.forEach((level, number) => {
      const wave = part.guitar ? 0.55 * Math.max(0, Math.sin(HANG_LIST[number].turn * 2.2 + beat * 0.8)) * readLevel(t, 0.55) * 1.6 : 0;
      lights.levels.value[number] = air * (0.14 + 0.16 * breath + 0.95 * Math.pow(level / loudest, 1.6) * Math.min(1, loudest * 1.4) + wave);
    });
    lights.sun.value.setRGB(...colours.sun);
    lights.sky.value.setRGB(...colours.sky);
    lights.low.value.setRGB(...colours.low);
    lights.high.value.setRGB(...colours.high);
    lights.wind.value = breath * strong;
    lights.loose.value = loose;
    lights.ring.value = beat * 0.16;
    lights.now.value = t;
    lights.dim.value = dark;
    lights.kick.value = kick * strong;
    lights.beams.value = readAt(part.beams, inPart, 1);
    motes.show(tall);

    // 3. who dances; those in front are drawn last
    const light = {left: colours.sun, right: colours.sky.map((value, place) => value * 0.8 + colours.low[place] * 0.3)};
    const danceList = shot.lay({beat: inPart, inShot, share, isTall, colours: {left: colours.low.map((value) => value * 1.4), right: colours.sun}}).map((entry) => ({...entry, deep: Math.hypot(entry.x - stage.camera.position.x, entry.z - stage.camera.position.z)}))
      .sort((first, second) => second.deep - first.deep).slice(-DANCERS);
    dancerList.forEach((dancer, number) => {
      const entry = danceList[number];
      if (!entry) return dancer.hide();
      const {move, late = 0, pace = 1, body = 1, rim = 1, ...own} = entry, step = MOVE_DICT[move];
      return dancer.show({clip: danceDict[step.clip], ...findMoveStep(step, inPart * pace - late * pace), ...findMoveSize(step, danceDict[step.clip]), ...light, top: colours.high,
                          body: body * (0.78 + 0.10 * kick * strong) * dark, rim: rim * (0.26 + 0.10 * kick * strong) * dark, mirror: 0.30, seed: t, eye: stage.camera.position, ...own});
    });
    footShade.show(danceList.filter(({ghost = 0}) => !ghost));

    // 4. the bubble she breathes out, and the world in it
    showBubble(dive, stage.camera, t, beat, {light: colours.sun.map((value) => value * 0.9 + 0.25), edge: [0.85 + 0.3 * kick, 0.92 + 0.3 * kick, 1.05 + 0.3 * kick], dim: dark});

    // 5. the picture
    name.material.opacity = isEnd ? smooth(2, 5, inPart) * 0.8 * dark : 0;
    stage.render(t, 0);
  };

  return {draw, facts: () => ({beats: beatList.length, parts: PART_LIST.map((part) => `${part.from}:${beatList[part.from]?.toFixed(2)}`).join(" ")})};
}
