// Echo Eats Echo: a dancer in a deep sandstone canyon at night. The rock is the equalizer: the grooves between its thin layers glow from inside, the deep sounds at the foot,
// the high ones under the sky, and the right wall answers the left one a beat later. Her echoes step out of the dark, and each larger one swallows the one before it.
import * as THREE from "three";
import {buildDancer, findMoveSize, findMoveStep, loadDances} from "../kit/dancing-dancer.js";
import {buildCircle, change, findShot, one, readAt, row, trail} from "../kit/dancing-plan.js";
import {ADDED, buildFootShade, buildGroundName, loadSurface, NOISE} from "../kit/dancing-stage.js";
import {SCENE_DICT} from "../kit/echocanyon-scenes.js";
import {buildRandom, clamp, findBeatShare, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const DANCERS = 40;          // the most that are seen at once
const LAYERS = 40;           // the bands of rock that are heard one by one, each LAYER_HIGH metres high
const LAYER_HIGH = 0.24;
const FEET = 8;              // so many dancers throw up sand with each kick
const CURTAINS = 5;

// The moves: the seconds of a clip in which one begins and ends, and the beats of the song it lasts
const MOVE_DICT = {
  clap: {clip: "eva-clap", from: 3.50, to: 4.21, beats: 2},                    // both arms thrown wide to the side, then folded before the chest
  squat: {clip: "eva-clap", from: 0.71, to: 1.25, beats: 2, isBack: true},     // deep in the knees with the arms wide on the beat, then up to stand
  reach: {clip: "eva-low", from: 0.33, to: 1.42, beats: 4, isBack: true},      // low on one knee with an arm stretched to the side, then the arms fall
  wings: {clip: "eva-low", from: 2.25, to: 2.83, beats: 2, isBack: true},      // arms wide like wings, then both hands up beside the head
  sway: {clip: "eva-low", from: 2.83, to: 3.62, beats: 4, isBack: true},       // knees soft, one hand before the mouth, the body sways
  rock: {clip: "eva-push", from: 1.46, to: 2.33, beats: 4, isBack: true},      // from the side: deep in the knees with an elbow drawn back, then both arms shoot forward
  push: {clip: "eva-push", from: 2.88, to: 3.50, beats: 2},                    // from the side: both arms stretched forward, a step on each beat
  drift: {clip: "eva-waves", from: 0.17, to: 0.67, beats: 2, isBack: true},    // a light step to the front while both arms float out to the sides
  snap: {clip: "eva-waves", from: 1.75, to: 2.33, beats: 2},                   // hips from side to side, a hand snaps up on each beat
  spin: {clip: "eva-waves", from: 3.75, to: 4.38, beats: 4, isBack: true},     // out of a turn: arms and a leg fly wide, the hair after them; an arm leaves the picture from 4.42
  fold: {clip: "eva-near", from: 0.42, to: 1.0, beats: 2, isBack: true},
  lean: {clip: "eva-near", from: 2.42, to: 3.38, beats: 4, isBack: true},
  stamp: {clip: "eva-stamp", from: 2.29, to: 2.92, beats: 2},
  toss: {clip: "eva-stamp", from: 3.46, to: 4.38, beats: 4, isBack: true},
  lunge: {clip: "eva-throw", from: 0.75, to: 1.75, beats: 4, isBack: true},    // a low wide lunge that shifts from one knee to the other
  throw: {clip: "eva-throw", from: 3.42, to: 4.21, beats: 2},                  // one long arm thrown up and out, over her head and out again
  // she hops away from the camera in this clip, so each of its moves has a size of its own
  kick: {clip: "eva-kicks", from: 0.92, to: 2.0, beats: 4, isBack: true, high: 2.97, foot: 0.145},      // one leg flies back, a hop with flying hair, and back again
  hop: {clip: "eva-kicks", from: 2.12, to: 2.83, beats: 2, high: 3.15, foot: 0.160},                    // light hops with both hands before her chin
  solo: {clip: "eva-solo", from: 0.01, to: 14.57, beats: 32,                   // the long solo, filmed in one take: [beat, second of the clip] for each strong point
         onBeat: [[1, 0.46], [1.5, 0.71], [2, 0.92], [4, 1.83], [5, 2.25], [6, 2.75], [6.5, 3.00], [8, 3.67], [10, 4.46], [11, 4.92], [12, 5.33], [14, 6.38], [16, 7.21], [18, 8.17],
                  [19, 8.67], [20.5, 9.38], [22, 9.92], [23.5, 10.67], [24, 10.92], [26, 11.88], [27, 12.38], [28, 12.75], [28.5, 13.00], [30, 13.67], [31, 14.12]]},
};

// `low`, `high`: the glow of the deepest and of the highest layer; `sand`: the light on falling sand; `night`: the air and the sky
const COLOUR_DICT = {
  dusk: {low: [1.55, 0.36, 0.05], high: [1.45, 0.95, 0.38], sand: [1.5, 0.95, 0.45], night: [0.010, 0.016, 0.042]},
  agate: {low: [0.04, 0.62, 1.10], high: [0.35, 1.35, 1.05], sand: [0.75, 1.20, 1.15], night: [0.016, 0.010, 0.036]},
  rose: {low: [1.35, 0.10, 0.42], high: [1.45, 0.62, 0.95], sand: [1.4, 0.75, 0.85], night: [0.012, 0.012, 0.044]},
  moon: {low: [0.24, 0.36, 0.95], high: [0.85, 0.98, 1.45], sand: [0.95, 1.05, 1.35], night: [0.010, 0.014, 0.040]},
  gold: {low: [1.45, 0.58, 0.05], high: [1.60, 1.20, 0.35], sand: [1.6, 1.15, 0.45], night: [0.022, 0.010, 0.040]},
};

// ---- the light of the rock ----

function buildLights() {
  return {low: {value: new THREE.Color()}, high: {value: new THREE.Color()}, sandLight: {value: new THREE.Color()}, night: {value: new THREE.Color()},
          levels: {value: new Float32Array(LAYERS)}, echoes: {value: new Float32Array(LAYERS)}, loudOne: {value: 0}, loudTwo: {value: 0},
          rings: {value: [0, 1].map(() => new THREE.Vector2(9, 0))}, feet: {value: Array.from({length: FEET}, () => new THREE.Vector3())}, footCount: {value: 1},
          now: {value: 0}, dim: {value: 1}, moon: {value: 1}};
}

// How far the middle of the canyon has turned aside, and how wide it is on each side, at a place along it: it bends away behind the dancers, so that one never sees its end
const PATH_CODE = `
  float middleAt(float z) { float past = max(0.0, -z - 11.0); return -past * past * 0.045; }
  float wideAt(float z) { return 4.9 - 1.5 * smoothstep(4.0, 15.0, -z); }`;

const LIGHT_CODE = `
  uniform vec3 low, high, sandLight, night; uniform float levels[${LAYERS}], echoes[${LAYERS}]; uniform float loudOne, loudTwo, now, dim, moon;
  uniform vec2 rings[2]; uniform vec3 feet[${FEET}]; uniform int footCount;
  float levelAt(int number, float isRight) { int id = clamp(number, 0, ${LAYERS - 1}); return mix(levels[id], echoes[id], isRight); }
  vec3 glowAt(float share) { return mix(low, high, clamp(share, 0.0, 1.0)); }
  vec3 intoNight(vec3 colour, vec3 p) { return mix(night * 0.9, colour, exp(-max(0.0, distance(p, cameraPosition) - 6.0) * 0.062)) * dim; }`;

// ---- the place ----

function buildSky(parent, lights) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({uniforms: lights, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vWay; ${NOISE} ${LIGHT_CODE}
      void main() {
        vec3 way = normalize(vWay); vec2 field = vec2(atan(way.x, -way.z), asin(way.y)) * 60.0, spot = floor(field);
        float star = step(0.955, chance(spot)) * smoothstep(0.24, 0.02, length(fract(field) - 0.5)) * (0.35 + 0.65 * chance(spot + 5.0)) * (0.75 + 0.25 * sin(now * 3.0 + chance(spot + 2.0) * 40.0));
        gl_FragColor = vec4((night * 2.6 + vec3(0.6, 0.68, 0.9) * star * moon) * dim, 1.0);
      }`}));
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  parent.add(mesh);
}

const WALL_HIGH = 15, WALL_FROM = 11, WALL_LONG = 42;

// The two walls: water has hollowed them out in long waves, and they lean towards each other under the sky
function buildWalls(parent, lights, picture) {
  for (const side of [-1, 1]) {
    const shape = new THREE.PlaneGeometry(1, 1, 220, 110), place = shape.attributes.position;
    for (let point = 0; point < place.count; point += 1) {
      const along = place.getX(point) + 0.5, y = (place.getY(point) + 0.5) * WALL_HIGH, z = WALL_FROM - along * WALL_LONG, past = Math.max(0, -z - 11);
      const wide = 4.9 - 1.5 * smooth(4, 15, -z), swing = Math.sin(y * 0.62 + z * 0.34 + side * 1.4) * 0.62 + Math.sin(y * 1.45 - z * 0.62 + side * 2.2) * 0.26 + Math.sin(z * 1.25 + y * 0.5 + side) * 0.17;
      const lean = 0.10 * y + 0.012 * y * y, foot = 0.5 * Math.exp(-y * 1.6);
      place.setXYZ(point, -past * past * 0.045 + side * (wide + swing * smooth(0, 1.5, y) - lean - foot), y - 0.05, z);
    }
    shape.computeVertexNormals();
    const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: {...lights, picture: {value: picture}, isRight: {value: side > 0 ? 1 : 0}}, side: THREE.DoubleSide,
      vertexShader: "varying vec3 vWhere, vNormal_; void main() { vWhere = position; vNormal_ = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform sampler2D picture; uniform float isRight; varying vec3 vWhere, vNormal_; ${NOISE} ${LIGHT_CODE}
        void main() {
          // the layers run in long waves along the canyon; the photo is bent with them
          float along = vWhere.z + isRight * 17.0, bent = vWhere.y + 0.26 * sin(along * 0.42) + 0.11 * sin(along * 1.05 + 2.0) + 0.03 * sin(along * 2.6);
          vec2 at = vec2(along / 5.6, bent / 3.2 + isRight * 0.37); vec3 own = texture2D(picture, at).rgb; float light = dot(own, vec3(0.4, 0.4, 0.2));
          float lay = (bent + 0.09 * cloud(vec2(along * 1.6, bent * 2.0))) / ${LAYER_HIGH}, inside = fract(lay); int id = int(floor(lay));
          float here = levelAt(id, isRight), near_ = (levelAt(id - 1, isRight) + levelAt(id + 1, isRight)) * 0.5, wide = (levelAt(id - 3, isRight) + levelAt(id - 2, isRight) + levelAt(id + 2, isRight) + levelAt(id + 3, isRight)) * 0.25;
          vec3 glow = glowAt(float(id) / ${LAYERS}.0);

          // the rough surface of the photo, seen by light that comes from below and from the sky
          vec3 n = normalize(vNormal_); if (dot(n, cameraPosition - vWhere) < 0.0) n = -n;
          float step_ = 0.0012, rise = dot(texture2D(picture, at + vec2(0.0, step_ * 1.75)).rgb, vec3(0.4, 0.4, 0.2)) - light, run = dot(texture2D(picture, at + vec2(step_, 0.0)).rgb, vec3(0.4, 0.4, 0.2)) - light;
          n = normalize(n - vec3(0.0, rise, run) * 3.2);
          float up = n.y * 0.5 + 0.5, skyLight = up * up * smoothstep(-2.0, 13.0, vWhere.y) * moon;
          float loud = mix(loudOne, loudTwo, isRight), other = mix(loudTwo, loudOne, isRight);
          vec3 colour = own * vec3(0.30, 0.42, 0.95) * skyLight * 0.42;
          colour += own * mix(low, high, 0.35) * (0.015 + other * 0.16 * exp(-vWhere.y * 0.16) + (near_ * 0.16 + wide * 0.18) * (0.3 + 0.7 * (1.0 - up)));

          // the glow in the dark grooves, uneven along the rock as embers are
          float groove = smoothstep(0.34, 0.06, light), ember = 0.30 + 1.1 * smoothstep(0.30, 0.78, cloud(vec2(along * 0.75 + float(id) * 3.7, float(id) * 1.9 + now * 0.16)));
          float belly = 0.35 + 0.65 * smoothstep(0.0, 0.25, inside) * smoothstep(1.0, 0.75, inside);
          colour += glow * here * ember * belly * (groove * 1.8 + own.r * own.r * 0.12) + glow * glow * here * here * groove * ember * 1.0;
          gl_FragColor = vec4(intoNight(colour, vWhere), 1.0);
        }`}));
    mesh.frustumCulled = false;
    parent.add(mesh);
  }
}

// The floor of fine sand. Each kick sends a low wave through it, away from every dancer's shoes
function buildSand(parent, lights, picture) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 60, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: {...lights, picture: {value: picture}},
    vertexShader: "varying vec3 vWhere; void main() { vWhere = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D picture; varying vec3 vWhere; ${NOISE} ${LIGHT_CODE} ${PATH_CODE}
      void main() {
        vec2 at = vWhere.xz / vec2(4.2, 2.4); vec3 own = texture2D(picture, at).rgb; float light = dot(own, vec3(0.4, 0.4, 0.2)), step_ = 0.0016;
        vec2 slope = vec2(dot(texture2D(picture, at + vec2(step_, 0.0)).rgb, vec3(0.4, 0.4, 0.2)) - light, dot(texture2D(picture, at + vec2(0.0, step_)).rgb, vec3(0.4, 0.4, 0.2)) - light) * 5.0;
        float wave = 0.0;
        for (int k = 0; k < footCount; k++) for (int r = 0; r < 2; r++) {
          vec2 off = vWhere.xz - feet[k].xy; float away = length(off), line = (away - rings[r].x * feet[k].z) * 9.0 / feet[k].z, own_ = exp(-line * line) * rings[r].y;
          wave += own_; slope -= off / max(away, 0.05) * line * own_ * 0.8;
        }
        vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
        float middle = middleAt(vWhere.z), wide = wideAt(vWhere.z), left = max(0.15, vWhere.x - middle + wide), right = max(0.15, middle + wide - vWhere.x);
        vec3 one = mix(low, high, 0.25), colour = own * vec3(0.30, 0.40, 0.85) * 0.05 * moon;
        colour += own * one * (loudOne * (0.35 + max(0.0, dot(n, normalize(vec3(-1.0, 0.55, 0.1))))) / (0.6 + left * 0.42) + loudTwo * (0.35 + max(0.0, dot(n, normalize(vec3(1.0, 0.55, 0.1))))) / (0.6 + right * 0.42)) * 0.72;
        colour += own * sandLight * wave * 0.22;
        gl_FragColor = vec4(intoNight(colour, vWhere), 1.0);
      }`}));
  mesh.renderOrder = 0;
  parent.add(mesh);
}

// ---- the sand in the air ----

const GRAINS = 2600;

// Grains that each kick throws up in a low ring round the shoes
function buildKickedSand(parent, lights) {
  const random = buildRandom(11), geometry = new THREE.BufferGeometry(), own = new Float32Array(GRAINS * 4);
  for (let number = 0; number < own.length; number += 1) own[number] = random();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(GRAINS * 3), 3));
  geometry.setAttribute("aOwn", new THREE.BufferAttribute(own, 4));
  const uniforms = {...lights, tall: {value: 1}};
  const mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({...ADDED, uniforms,
    vertexShader: `attribute vec4 aOwn; varying float vBright; uniform float tall; uniform vec2 rings[2]; uniform vec3 feet[${FEET}]; uniform int footCount;
      void main() {
        vec3 foot = feet[int(aOwn.x * float(footCount) * 0.999)]; vec2 ring = rings[aOwn.w < 0.5 ? 0 : 1]; float age = clamp(ring.x / 1.7, 0.0, 1.0), at = aOwn.y * 6.2831853, wide = ring.x * (0.35 + 0.8 * aOwn.z), jump = fract(aOwn.y * 57.0);
        float up = (0.02 + 0.42 * jump * jump) * 4.0 * age * (1.0 - age) * (0.4 + 0.6 * ring.y);
        vec4 seen = viewMatrix * vec4(vec3(foot.x + sin(at) * wide * foot.z, 0.02 + up * foot.z, foot.y + cos(at) * wide * foot.z), 1.0); gl_Position = projectionMatrix * seen;
        vBright = ring.y * (1.0 - age) * smoothstep(0.0, 0.06, age) * (0.35 + 0.65 * fract(aOwn.x * 77.0));
        gl_PointSize = clamp(tall * 0.0105 / max(0.4, -seen.z), 1.0, tall * 0.006);
      }`,
    fragmentShader: `varying float vBright; ${LIGHT_CODE}
      void main() { gl_FragColor = vec4(sandLight * smoothstep(1.0, 0.3, length(gl_PointCoord - 0.5) * 2.0) * vBright * 0.75 * dim, 0.0); }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3.6;
  parent.add(mesh);

  return {show(tall) { uniforms.tall.value = tall; }};
}

// Sand that falls from the edge high above in shining curtains. `fallen` metres of it have come down
function buildCurtains(parent, lights) {
  const meshList = Array.from({length: CURTAINS}, (_, number) => {
    const uniforms = {...lights, fallen: {value: 0}, strength: {value: 0}, own: {value: number * 7.3}};
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 12, 1, 1).translate(0, 6, 0), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 vAt; uniform float fallen, strength, own; ${NOISE} ${LIGHT_CODE}
        void main() {
          float down = 12.0 - vAt.y, spread = 0.42 + down * 0.020, x = vAt.x / spread, sideways = x + (cloud(vec2(vAt.y * 0.5 + now * 2.0, own)) - 0.5) * 0.35;
          float veil = pow(max(0.0, 1.0 - abs(sideways)), 0.8) * (0.25 + 0.75 * cloud(vec2(sideways * 9.0 + own, vAt.y * 0.22 + now * 2.6)));
          float thread = smoothstep(0.55, 0.95, cloud(vec2(sideways * 26.0 + own, vAt.y * 0.5 + now * 5.5)));
          float grains = step(0.90, chance(floor(vec2(vAt.x * 95.0, vAt.y * 42.0 + now * 260.0)))) ;
          float come = smoothstep(fallen, fallen - 1.4, down + cloud(vec2(vAt.x * 5.0, own)) * 1.6), seen = veil * (0.40 + 0.75 * thread + 0.8 * grains) * come * strength;
          gl_FragColor = vec4(sandLight * seen * (0.22 + 0.26 * (loudOne + loudTwo)) * dim, seen * 0.55);
        }`}));
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  });

  return {show(list, eye) {      // [{x, z, fallen, strength}]
    meshList.forEach((mesh, number) => {
      const entry = list[number];
      mesh.visible = Boolean(entry) && entry.strength > 0.002;
      if (!mesh.visible) return;
      mesh.position.set(entry.x, 0, entry.z);
      mesh.rotation.y = Math.atan2(eye.x - entry.x, eye.z - entry.z);
      mesh.material.uniforms.fallen.value = entry.fallen;
      mesh.material.uniforms.strength.value = entry.strength;
    });
  }};
}

// ---- what is danced ----

// Each name in a trio is a step in other clothes: cobalt, rust, chalk. No move comes in more than three parts of the song (check_dance_plan.mjs)
const STORM = ["throw", "stamp", "kick"], CHORUS = ["lunge", "push", "hop"];

// She, and an echo more behind her with every four beats, each a beat later than the one before
function answer(beat, isTall, moveList, from = 1) {
  const placeList = [[0, 0], [1, -1.3], [-1, -1.9], [0.45, -3.2], [-1.6, -3.6]], gap = isTall ? 0.75 : 1.35;

  return placeList.map(([x, z], number) => {
    const age = beat - (number - from) * 4;
    return {x: x * gap, z, move: moveList[number % moveList.length], late: number, body: smooth(0.3, 3, age), rim: smooth(0, 2, age), sand: smooth(0, 0.6, age) * (1 - smooth(1.5, 4, age)), whole: smooth(0, 0.5, age), isTurned: number % 2 === 1};
  });
}

// The larger echo comes from behind, twice as large as the one that dances, steps over it and stands in its place, until the next one comes. One meal lasts `long` beats
function swallow(beat, moveList, isTall, long = 8) {
  const round = Math.floor(beat / long), share = beat / long - round, come = smooth(0.30, 1, share), meet = smooth(0.62, 0.92, share);
  const big = mix(2.5, 1, come), aside = (round % 2 ? 1 : -1) * (isTall ? 0.35 : 1.1) * (1 - come);

  return [
    {x: aside * 1.7, z: mix(-6.2, 0.15, come), size: big, move: moveList[(round + 1) % moveList.length], late: 1, whole: smooth(0, 0.14, share), rim: 1.1, isTurned: round % 2 === 1},
    {x: 0, z: 0, size: 1 - 0.25 * meet, move: moveList[round % moveList.length], body: 1 - meet, sand: meet, whole: 1 - smooth(0.88, 0.99, share), isTurned: round % 2 === 0},
  ];
}

// Rows up the canyon, each larger than the one before it, up to one dancer as tall as the walls. A row steps in every `pace` beats, a beat behind the row before
function giants(beat, isTall, pace = 2) {
  const rowList = [[isTall ? 3 : 5, 0.3, 1], [isTall ? 2 : 4, -2.0, 1.6], [3, -4.6, 2.5], [2, -7.6, 4.0], [1, -11.0, 6.2]], gap = isTall ? 0.85 : 1.35;

  return rowList.flatMap(([count, z, size], rank) => Array.from({length: count}, (_, place) => {
    const age = beat - rank * pace;
    return {x: (place - (count - 1) / 2) * gap * Math.pow(size, 0.72), z, size, move: STORM[(rank + place) % 3], late: rank, whole: smooth(0, 1, age), body: smooth(0.2, 2, age) * (1 - 0.06 * rank), sand: 1 - smooth(0.5, 2.5, age), isTurned: (rank + place) % 2 === 1, isBeforeAll: true};      // the rock's folds would cut into the largest heads
  }));
}

// All echoes run back into her
function comeHome(beat, isTall) {
  const share = smooth(8, 15, beat);
  return giants(99, isTall).filter(({size}) => size < 3).map((entry, number) => {
    const isHer = number === (isTall ? 1 : 2);
    return {...entry, x: entry.x * (1 - share), z: mix(entry.z, isHer ? 0 : -0.1, share), size: mix(entry.size, 1, share), move: "push", sand: isHer ? 0 : share, body: isHer ? 1 : 1 - share, whole: isHer ? 1 : 1 - smooth(13, 15.5, beat)};
  });
}

// Five of them step through five curtains of sand, those in the middle first
const CURTAIN_ROW = (isTall) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4);
const walkThrough = (beat, isTall) => CURTAIN_ROW(isTall).map((entry, number, list) => {
  const late = Math.abs(number - (list.length - 1) / 2), come = smooth(0.5 + late, 4 + late, beat);
  return {...entry, z: entry.z + mix(-2.6, 0, come), move: STORM[(number + 1) % 3], late, body: come, rim: 0.3 + 0.7 * come, sand: 1 - smooth(0.5, 1, come), whole: smooth(0, 1.5, beat - late)};
});

// Where the camera is: how far away, how high, what height it looks at, and how far it has gone round her
const EYES = {
  far: ({share, isTall}) => ({away: mix(7.6, 6.6, share) * (isTall ? 0.95 : 1), high: 1.1, look: 1.55, turn: mix(-0.10, 0.12, share)}),
  whole: ({share, isTall}) => ({away: mix(4.7, 4.2, share) * (isTall ? 1.12 : 1), high: 0.9, look: 1.05, turn: mix(0.22, -0.12, share)}),
  near: ({share, isTall}) => ({away: mix(2.9, 2.6, share) * (isTall ? 1.12 : 1), high: 1.32, look: 1.30, turn: mix(-0.20, 0.12, share)}),
  low: ({share, isTall}) => ({away: mix(4.5, 3.9, share) * (isTall ? 1.2 : 1), high: 0.24, look: 1.35, turn: mix(-0.26, 0.10, share)}),
  round: ({share, isTall}) => ({away: isTall ? 4.9 : 4.4, high: mix(0.5, 1.6, share), look: 1.05, turn: mix(-0.68, 0.68, share)}),
  wide: ({share, isTall}) => ({away: mix(7.0, 6.1, share) * (isTall ? 1.05 : 1), high: mix(0.6, 1.2, share), look: 1.45, turn: mix(0.20, -0.20, share)}),
  meal: ({share, isTall}) => ({away: (isTall ? 6.6 : 5.6) - 0.5 * share, high: 0.55, look: 1.45, turn: mix(-0.22, 0.22, share)}),
  rise: ({share, isTall}) => ({away: mix(5.2, 7.6, share) * (isTall ? 1.05 : 1), high: mix(0.5, 3.4, smooth(0, 1, share)), look: mix(1.15, 0.8, share), turn: mix(-0.2, 0.2, share)}),
  solo: ({share, isTall}) => ({away: mix(4.3, 3.2, smooth(0, 1, share)) * (isTall ? 1.3 : 1), high: mix(0.45, 1.25, share), look: mix(1.10, 0.98, share), turn: mix(-0.65, 0.65, smooth(0, 1, share))}),      // one slow way round her
  climb: ({share, isTall}) => ({away: mix(5.8, 9.9, share) * (isTall ? 1.05 : 1), high: mix(0.35, 0.5, share), look: mix(1.3, isTall ? 3.4 : 2.7, smooth(0, 0.9, share)), turn: mix(-0.14, 0.10, share)}),
  giant: ({share, isTall}) => ({away: mix(10.1, 9.7, share) * (isTall ? 1.02 : 1), high: 0.5, look: isTall ? 3.4 : 2.7, turn: mix(-0.13, 0.13, share)}),
};

// The parts count from the second beat of `buildPulse`. `glow`: how strong the rock glows; `lit`: how much of the rock is awake; `curtain`: the falling sand
const INTRO_BEATS = 1;
const PART_LIST = [
  {from: -99, colours: "dusk", glow: 0.9, lit: (beat) => 0.04 + 0.05 * Math.max(0, beat - 98), shots: [{eye: "far", beats: 999, lay: () => one({move: "clap", pace: 0.5, isSoft: true, body: 0.02, rim: 0.5})}]},
  {from: 0, colours: "dusk", glow: 0.95, lit: (beat) => 0.09 + 0.05 * Math.floor(beat) + 0.05 * smooth(0, 0.3, beat % 1), shots: [      // with each beat one more part of the rock wakes up
    {eye: "far", lay: ({beat}) => one({move: "clap", body: 0.05 + 0.02 * beat, rim: 0.9})}, {eye: "whole", lay: ({beat}) => one({move: "clap", body: 0.2 + 0.03 * beat})}, {eye: "near", beats: 99, lay: () => one({move: "fold", body: 0.75})}]},
  {from: 20, colours: "moon", glow: 0.7, shots: [
    {eye: "round", beats: 12, lay: () => one({move: "drift", pace: 0.5, isSoft: true, body: 0.75})}]},
  {from: 32, colours: "dusk", glow: 0.95, shots: [      // the verse: "I said a word, the word said me"
    {eye: "whole", lay: () => one({move: "sway"})},
    {eye: "wide", lay: ({isTall}) => [{x: isTall ? 0.55 : 1.5, z: -1.3, move: "sway", late: 1, isTurned: true, body: 0.75}, {x: isTall ? -0.4 : -0.6, z: 0, move: "sway"}]},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(3, 1, colours, {move: "lean"}), ...one({move: "lean"})]}]},
  {from: 52, colours: "dusk", glow: 0.75, shots: [{eye: "low", beats: 12, lay: ({beat, isTall}) => answer(beat, isTall, ["squat", "reach", "snap"])}]},      // one echo more with every four beats
  {from: 64, colours: "gold", glow: 1.15, curtain: (beat) => 1 - smooth(20, 30, beat), shots: [      // great moment 1: the sand falls, and her echoes come through it
    {eye: "wide", lay: ({beat, isTall}) => walkThrough(beat, isTall)},
    {eye: "low", lay: ({isTall}) => CURTAIN_ROW(isTall).map((entry, number) => ({...entry, move: "stamp", late: number * 0.5, isTurned: number > 2}))},
    {eye: "whole", lay: ({beat}) => one({move: change(STORM, beat, 2)})},
    {eye: "round", lay: ({colours}) => [...trail(6, 0.25, colours, {move: "spin"}), ...one({move: "spin"})]}]},
  {from: 96, colours: "agate", glow: 0.85, shots: [      // she on the left, her echo on the right, and they answer each other
    {eye: "whole", lay: ({beat, isTall}) => [{x: isTall ? -0.45 : -1.0, z: 0, move: "wings", body: Math.floor(beat / 2) % 2 ? 0.35 : 1}, {x: isTall ? 0.5 : 1.0, z: -0.5, move: "wings", late: 2, isTurned: true, body: Math.floor(beat / 2) % 2 ? 1 : 0.35}]},
    {eye: "near", lay: () => one({move: "fold", pace: 0.5, isSoft: true, body: 0.85})}]},
  {from: 112, colours: "agate", glow: 0.9, shots: [{eye: "low", lay: ({beat, isTall}) => answer(beat, isTall, ["squat", "rock", "snap"])}, {eye: "wide", lay: ({beat, isTall}) => answer(beat, isTall, ["squat", "rock", "snap"])}]},
  {from: 128, colours: "dusk", glow: 1.2, shots: [      // the chorus: echo eats echo
    {eye: "meal", beats: 16, lay: ({beat, isTall}) => swallow(beat, CHORUS, isTall)},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(7, 0.16, colours, {move: "lean"}), ...one({move: "lean"})]},
    {eye: "whole", beats: 4, lay: ({beat}) => one({move: change(CHORUS, beat, 1)})},
    {eye: "wide", lay: ({beat, isTall}) => buildCircle(isTall ? 6 : 8, isTall ? 1.15 : 2.2, beat, (number) => ({move: CHORUS[number % 3], late: number % 2}))}]},
  {from: 160, colours: "rose", glow: 1.15, shots: [
    {eye: "low", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: "toss", late: number * 0.5}))},
    {eye: "round", lay: ({colours}) => [...trail(6, 0.25, colours, {move: "spin"}), ...one({move: "spin"})]},
    {eye: "meal", lay: ({beat, isTall}) => swallow(beat, ["toss", "spin"], isTall)},
    {eye: "near", beats: 99, lay: ({colours}) => [...trail(7, 0.16, colours, {move: "lean", isTurned: true}), ...one({move: "lean", isTurned: true})]}]},
  {from: 192, colours: "agate", glow: 1.2, shots: [{eye: "solo", beats: 32, lay: () => one({move: "solo"})}]},      // the guitar solo is hers: one dance without a loop and without a cut
  {from: 224, colours: "gold", glow: 1.15, shots: [
    {eye: "meal", lay: ({beat, isTall}) => swallow(beat, ["rock", "squat"], isTall)},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(7, 0.16, colours, {move: "wings", isTurned: true}), ...one({move: "wings", isTurned: true})]},
    {eye: "low", beats: 99, lay: ({isTall}) => row(3, isTall ? 0.95 : 1.6, (number) => ({move: ["squat", "rock", "snap"][number], isTurned: number === 0}))}]},
  {from: 240, colours: "moon", glow: 0.5, shots: [      // great moment 2: "Was it you", nearly no time passes, and she is falling sand
    {eye: "round", lay: () => one({move: "spin", pace: 0.25, isSoft: true, body: 0, rim: 0.10, sand: 1})},
    {eye: "near", lay: ({share}) => one({move: "fold", pace: 0.25, isSoft: true, body: share * share * 0.6, rim: 0.12 + share * 0.4, sand: 1 - share * share * 0.8})}]},
  {from: 256, colours: "dusk", glow: 1.2, shots: [
    {eye: "wide", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: CHORUS[number % 3], late: Math.abs(number - 2)}))},
    {eye: "whole", lay: ({beat}) => one({move: change(CHORUS, beat, 1)})}]},
  {from: 272, colours: "moon", glow: 0.6, shots: [{eye: "low", beats: 16, lay: ({beat, isTall}) => answer(beat, isTall, ["reach", "drift"])}]},
  {from: 288, colours: "rose", glow: 1.25, shots: [
    {eye: "meal", lay: ({beat, isTall}) => swallow(beat, ["toss", "hop"], isTall)},
    {eye: "round", lay: ({colours}) => [...trail(8, 0.22, colours, {move: "hop"}), ...one({move: "hop"})]}]},
  {from: 304, colours: "agate", glow: 0.95, shots: [
    {eye: "near", lay: ({colours}) => [...trail(5, 0.3, colours, {move: "wings"}), ...one({move: "wings"})]},
    {eye: "whole", lay: ({isTall}) => row(2, isTall ? 0.95 : 1.8, (number) => ({move: "sway", late: number, isTurned: number === 1}))}]},
  {from: 320, colours: "dusk", glow: 1.35, shots: [      // great moment 3: the rows up to the one as tall as the walls
    {eye: "climb", beats: 16, lay: ({beat, isTall}) => giants(beat, isTall)},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.15, colours, {move: "throw", isTurned: true}), ...one({move: "throw", isTurned: true})]},
    {eye: "whole", beats: 4, lay: ({beat}) => one({move: change(STORM, beat, 1)})},
    {eye: "giant", lay: ({isTall}) => giants(99, isTall)}]},
  {from: 352, colours: "moon", glow: 0.8, shots: [
    {eye: "near", lay: () => one({move: "reach", pace: 0.5, isSoft: true, body: 0.85})},
    {eye: "round", lay: () => one({move: "drift", pace: 0.5, isSoft: true, body: 0.85})}]},
  {from: 368, colours: "gold", glow: 1.3, shots: [{eye: "wide", beats: 16, lay: ({beat, isTall}) => comeHome(beat, isTall)}]},
  {from: 384, colours: "dusk", glow: (beat) => 0.9 * (1 - smooth(11, 14.5, beat)), lit: (beat) => 1 - smooth(1, 14, beat), shots: [      // the rock goes out layer after layer; she claps, and nothing answers
    {eye: "whole", beats: 99, lay: ({beat}) => one({move: "clap", pace: 0.5, isSoft: true, body: 0.9 * (1 - 0.75 * smooth(6, 14, beat)), rim: 1})}]},
];

export async function buildEchocanyon({renderer, song}) {
  const stage = buildStage(renderer, {fov: 35, glow: 0.15, glowRadius: 0.45, glowFrom: 1.0, tallWider: 1});
  const [danceDict, rockPicture, sandPicture] = await Promise.all([loadDances("echocanyon", SCENE_DICT), loadSurface("echocanyon", "rock"), loadSurface("echocanyon", "sand")]);
  const lights = buildLights(), tall = renderer.getSize(new THREE.Vector2()).y;
  buildSky(stage.scene, lights);
  buildSand(stage.scene, lights, sandPicture);
  buildWalls(stage.scene, lights, rockPicture);
  const kickedSand = buildKickedSand(stage.scene, lights), curtains = buildCurtains(stage.scene, lights), footShade = buildFootShade(stage.scene, DANCERS), name = buildGroundName(stage.scene, {colour: "#ffe0b8"});
  const dancerList = Array.from({length: DANCERS}, () => buildDancer(stage.scene));
  const beatList = song.buildPulse().map((beat) => beat.t), gap = 60 / song.tempo;
  const {isTall} = stage;

  // How strong each layer glows, measured against the loudest one, so that in a loud part too the layers stand out from each other
  const listen = (t, glow, lit, target) => {
    const levelList = Array.from({length: LAYERS}, (_, number) => Math.max(song.bandAt(t, Math.min(0.98, number / (LAYERS - 4))), song.bandAt(t - 0.05, Math.min(0.98, number / (LAYERS - 4))) * 0.85));
    const loudest = Math.max(0.05, ...levelList);
    levelList.forEach((level, number) => {
      const awake = smooth(0, 0.05, lit * 1.06 - number / LAYERS);
      target[number] = t < 0 ? 0 : awake * glow * (0.05 + Math.pow(level / loudest, 2.6) * Math.min(1, loudest * 1.4) * 1.5);
    });
    return target.reduce((sum, value) => sum + value, 0) / LAYERS;
  };

  const draw = (t, now) => {
    const beat = findBeatShare(beatList, t) - INTRO_BEATS;
    const part = PART_LIST[Math.max(0, PART_LIST.findLastIndex((entry) => entry.from <= beat + 1e-3))], inPart = beat - part.from, isEnd = part === PART_LIST.at(-1);
    const {shot, inShot, share: ownShare} = findShot(part.shots, inPart), share = part === PART_LIST[0] ? 0 : isEnd ? clamp(inPart / 18) : ownShare, colours = COLOUR_DICT[part.colours], kick = now.kick;
    const glow = readAt(part.glow, inPart, 1), lit = readAt(part.lit, inPart, 1), dark = smooth(0, 1.2, t) * (isEnd ? 1 - smooth(15.5, 18.5, inPart) : 1), strong = clamp((glow - 0.5) / 0.7);

    // 1. the camera: it comes a little closer on each kick
    const view = EYES[shot.eye]({share, isTall}), away = view.away * (1 - 0.014 * kick * strong);
    stage.camera.position.set(Math.sin(view.turn) * away, view.high, Math.cos(view.turn) * away);
    stage.camera.lookAt(0, view.look, 0);

    // 2. the rock: the left wall plays the song, the right one the same a beat later
    lights.loudOne.value = listen(t, glow, lit, lights.levels.value) * 2.2 * (0.75 + 0.5 * kick);
    lights.loudTwo.value = listen(t - gap, glow, lit, lights.echoes.value) * 2.2 * (0.75 + 0.5 * kick);
    lights.low.value.setRGB(...colours.low);
    lights.high.value.setRGB(...colours.high);
    lights.sandLight.value.setRGB(...colours.sand);
    lights.night.value.setRGB(...colours.night);
    lights.now.value = t;
    lights.dim.value = dark;

    // 3. who dances; those in front are drawn last
    const light = {left: colours.low, right: colours.high};
    const danceList = shot.lay({beat: inPart, inShot, share, isTall, colours: light}).map((entry) => ({...entry, deep: Math.hypot(entry.x - stage.camera.position.x, entry.z - stage.camera.position.z)}))
      .sort((first, second) => second.deep - first.deep).slice(-DANCERS);
    dancerList.forEach((dancer, number) => {
      const entry = danceList[number];
      if (!entry) return dancer.hide();
      const {move, late = 0, pace = 1, body = 1, rim = 1, size = 1, ...own} = entry, step = MOVE_DICT[move];
      return dancer.show({clip: danceDict[step.clip], ...findMoveStep(step, inPart * pace - late * pace), ...findMoveSize(step, danceDict[step.clip], 1.75 * size), ...light, top: colours.sand,
                          body: body * (0.46 + 0.24 * strong + 0.24 * kick * strong) * dark, rim: rim * (0.42 + 0.30 * strong + 0.25 * kick * strong) * dark, mirror: 0, seed: t, eye: stage.camera.position, ...own});
    });
    const standList = danceList.filter(({ghost = 0, sand = 0}) => !ghost && sand < 0.6), nearList = [...standList].reverse().slice(0, FEET);
    footShade.show(standList);

    // 4. the sand: a ring from every dancer's shoes on each beat, the one of the beat before still running out
    const inBeat = beat - Math.floor(beat), hit = glow > 0.55 ? 0.35 + 0.65 * strong : 0;
    lights.rings.value.forEach((ring, number) => ring.set((1 - Math.exp(-(inBeat + number) * 1.5)) * 1.7, hit * Math.exp(-(inBeat + number) * 1.6)));
    nearList.forEach(({x, z, size = 1}, number) => lights.feet.value[number].set(x, z, size));
    lights.footCount.value = nearList.length;
    kickedSand.show(tall);
    const curtain = readAt(part.curtain, inPart, 0), seconds = (inPart * gap);
    curtains.show(curtain ? CURTAIN_ROW(isTall).map(({x, z}, number) => ({x: x * 1.08, z: z - 0.95, fallen: 4 + Math.max(0, seconds - 0.06 * number) * 14, strength: curtain})) : [], stage.camera.position);

    // 5. the picture
    name.material.opacity = isEnd ? smooth(4, 7, inPart) * (1 - smooth(13, 16.5, inPart)) * 0.85 : 0;
    stage.render(t, glow > 1.1 ? kick * 0.12 : 0);
  };

  return {draw, facts: () => ({beats: beatList.length, parts: PART_LIST.map((part) => `${part.from}:${beatList[part.from + INTRO_BEATS]?.toFixed(2)}`).join(" ")})};
}
