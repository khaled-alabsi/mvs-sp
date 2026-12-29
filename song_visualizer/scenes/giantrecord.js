// Mirror Ball Heart: a dancer as small as a finger on a record that turns in a seventies living room at night. The grooves stand up round her as rings, each as high as its
// own sound is loud, and the silver arm shows how far the song is. In the quiet part the record stands still, she is made of small mirrors, and the camera flies into the
// mirror ball over her, through a world of mirror balls without end, and out of it onto the record full of dancers.
import * as THREE from "three";
import {buildDancer, findMoveSize, findMoveStep, loadDances} from "../kit/dancing-dancer.js";
import {buildDive} from "../kit/dancing-dive.js";
import {change, file, findShot, one, readAt, row, trail} from "../kit/dancing-plan.js";
import {ADDED, buildFootShade, buildGroundName, loadSurface, NOISE} from "../kit/dancing-stage.js";
import {buildFoldScene} from "../kit/foldworld-scene.js";
import {readMirrorWorld} from "../kit/giantrecord-dive.js";
import {SCENE_DICT} from "../kit/giantrecord-scenes.js";
import {buildRandom, clamp, findBeatShare, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const DANCERS = 40;                                        // the most that are seen at once
const LABEL = 3.5, FIRST_RING = 4.1, LAST_RING = 8.7, EDGE = 9.3;      // radius of the label, of the grooves and of the record, in metres; she is 1.75 m high
const RINGS = 22;
const TURN_BEATS = 32;                                     // one round of the record
const PIVOT = new THREE.Vector3(10.6, 2.6, -4.2), ARM_LONG = 9.4;

// The moves: the seconds of a clip in which one begins and ends, and the beats of the song it lasts
const MOVE_DICT = {
  point: {clip: "eva-point", from: 0.46, to: 1.50, beats: 4, isBack: true},
  spin: {clip: "eva-point", from: 3.29, to: 4.25, beats: 4, isBack: true},
  knee: {clip: "eva-knee", from: 1.54, to: 2.46, beats: 4, isBack: true},
  throw: {clip: "eva-knee", from: 3.17, to: 4.21, beats: 4, isBack: true},
  whirl: {clip: "eva-turn", from: 0.25, to: 1.21, beats: 4, isBack: true},
  open: {clip: "eva-open", from: 3.71, to: 4.79, beats: 4, isBack: true},
  lift: {clip: "eva-open", from: 0.96, to: 1.92, beats: 4, isBack: true},
  hips: {clip: "eva-hips", from: 0.12, to: 1.08, beats: 4, isBack: true},
  toss: {clip: "eva-hips", from: 2.08, to: 3.08, beats: 4, isBack: true},
  bounce: {clip: "eva-sway", from: 1.50, to: 2.50, beats: 4, isBack: true},
  side: {clip: "eva-sway", from: 2.71, to: 3.71, beats: 4, isBack: true},
  strut: {clip: "eva-stroll", from: 1.79, to: 2.92, beats: 4, isBack: true},
  step: {clip: "eva-stroll", from: 3.46, to: 4.58, beats: 4, isBack: true},
  roll: {clip: "eva-arms", from: 1.00, to: 2.04, beats: 4, isBack: true},
  archer: {clip: "eva-arms", from: 3.50, to: 4.29, beats: 4, isBack: true},
  solo: {clip: "eva-solo", from: 0.20, to: 13.59, beats: 28,                   // the long solo, filmed in one take: [beat, second of the clip] for each strong point
         onBeat: [[0.5, 0.46], [1, 0.67], [2, 1.17], [2.5, 1.42], [4, 2.08], [6, 2.92], [8.5, 4.00], [10, 4.67], [11, 5.21], [12, 5.83], [13, 6.33], [15, 7.17], [16, 7.67],
                  [18, 8.67], [19, 9.17], [20, 9.67], [21, 10.08], [22, 10.71], [23, 11.17], [24.5, 11.92], [27, 13.08]]},
};

// `lamp`: the light from the left, `window`: the light from the right, `low`, `high`: the tops of the rings from the label to the edge
const COLOUR_DICT = {
  amber: {lamp: [1.50, 0.72, 0.22], window: [0.20, 0.36, 0.95], low: [1.6, 0.62, 0.10], high: [1.5, 1.05, 0.35]},
  pink: {lamp: [1.45, 0.42, 0.55], window: [0.28, 0.30, 1.05], low: [1.6, 0.16, 0.48], high: [1.4, 0.72, 0.35]},
  green: {lamp: [1.35, 0.95, 0.30], window: [0.10, 0.62, 0.70], low: [0.12, 1.25, 0.55], high: [1.10, 1.25, 0.25]},
  gold: {lamp: [1.60, 0.98, 0.32], window: [0.50, 0.26, 0.95], low: [1.7, 0.85, 0.12], high: [1.6, 1.35, 0.62]},
  night: {lamp: [0.42, 0.26, 0.18], window: [0.30, 0.50, 1.25], low: [0.25, 0.42, 1.10], high: [0.70, 0.85, 1.35]},
};

const PATCH_COLOURS = [[1.0, 0.36, 0.06], [0.92, 0.70, 0.18], [0.60, 0.10, 0.08]];      // the label's paper: orange, mustard, dark red

// ---- the light of the room ----

function buildLights() {
  return {lamp: {value: new THREE.Color()}, windowLight: {value: new THREE.Color()}, low: {value: new THREE.Color()}, high: {value: new THREE.Color()},
          rings: {value: new Float32Array(RINGS)}, turn: {value: 0}, needle: {value: new THREE.Vector3()}, spots: {value: 0}, loud: {value: 0}, eyeTurn: {value: 0}, now: {value: 0}, dim: {value: 1}};
}

const LIGHT_CODE = `
  uniform vec3 lamp, windowLight, low, high, needle; uniform float rings[${RINGS}]; uniform float turn, spots, loud, eyeTurn, now, dim;
  const vec3 LAMP_AT = vec3(-13.0, 7.0, -12.0), WINDOW_AT = vec3(17.0, 9.0, -9.0);
  // the spots a mirror ball throws: rows of soft squares that wander over the ground
  float spotAt(vec2 p) {
    vec2 at = mat2(cos(now * 0.16), -sin(now * 0.16), sin(now * 0.16), cos(now * 0.16)) * p * 0.78 + vec2(now * 0.35, 0.0), cell = floor(at), off = fract(at) - 0.5 - 0.25 * (vec2(chance(cell + 3.0), chance(cell + 8.0)) - 0.5);
    return smoothstep(0.26, 0.10, max(abs(off.x), abs(off.y)) + 0.35 * length(off)) * step(0.30, chance(cell)) * spots;
  }`;

// ---- the room ----

// The photo of the room stands far away, bent round the table; its lamp breathes with the bass
function buildRoom(parent, lights, picture) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 84, 64, 1, true, Math.PI - 1.75, 3.5).translate(0, 25, 0), new THREE.ShaderMaterial({uniforms: {...lights, picture: {value: picture}}, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec2 vAt; varying vec3 vWhere; void main() { vAt = vec2((0.5 - uv.x) * 1.522 + 0.5, uv.y); vWhere = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D picture; varying vec2 vAt; varying vec3 vWhere; ${NOISE} ${LIGHT_CODE}
      void main() {
        vec3 own = texture2D(picture, vAt).rgb; float warm = smoothstep(0.0, 0.25, own.r - own.b), side = smoothstep(0.62, 0.30, vAt.x);
        vec3 light = mix(windowLight * 1.1, lamp * (0.75 + 0.5 * loud), max(warm * 0.8, side * 0.5));
        vec3 colour = own * light * 0.85 + (lamp * 0.5 + windowLight) * spotAt(vWhere.xy * 0.13) * 0.10;
        gl_FragColor = vec4(colour * dim, 1.0);
      }`}));
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  parent.add(mesh);
}

// ---- the record ----

function buildRecord(parent, lights) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(60, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: {...lights, paper: {value: PATCH_COLOURS.map((one_) => new THREE.Vector3(...one_))}}, depthWrite: false,
    vertexShader: "varying vec3 vWhere; void main() { vWhere = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 paper[3]; varying vec3 vWhere; ${NOISE} ${LIGHT_CODE}
      // black vinyl shines only where its grooves run across the light, which gives the two bright wedges one knows from a record
      float wedge(vec3 p, vec3 eye, vec3 lampAt, float sharp) {
        vec3 along = normalize(vec3(-p.z, 0.0, p.x)), to = normalize(lampAt - p), middle = normalize(to - eye); float across = dot(along, middle);
        return pow(max(0.0, 1.0 - across * across), sharp) * max(0.0, middle.y);
      }
      void main() {
        vec2 p = vWhere.xz; float r = length(p), at = atan(p.y, p.x) + turn; vec3 eye = normalize(vWhere - cameraPosition), colour; float away = distance(vWhere, cameraPosition);
        float slant = pow(1.0 - max(0.0, -eye.y), 4.0), spot = spotAt(p);
        if (r < ${LABEL.toFixed(2)}) {      // the paper label: a sun with twenty rays, rings, and the pressed edge
          float ray = smoothstep(-0.05, 0.05, sin(at * 12.0)), sunny = smoothstep(1.02, 1.0, r / 2.75);
          vec3 own = mix(paper[2], mix(paper[0], paper[1], ray), sunny); own = mix(own, paper[1], smoothstep(0.03, 0.01, abs(r - 2.95))); own = mix(own, paper[0], smoothstep(0.03, 0.01, abs(r - 3.15)));
          own *= 0.86 + 0.22 * cloud(vec2(cos(at), sin(at)) * r * 9.0); float press = smoothstep(0.05, 0.0, abs(r - 1.9)) + smoothstep(0.05, 0.0, abs(r - 3.35));
          colour = own * own * (lamp * (0.50 + 0.22 * loud) + windowLight * 0.34 + low * 0.10 * loud) * (1.0 - 0.35 * press) + (lamp * wedge(vWhere, eye, LAMP_AT, 14.0) + windowLight * wedge(vWhere, eye, WINDOW_AT, 14.0)) * 0.05;
          colour += (lamp + windowLight) * spot * own * 0.9;
        } else if (r < ${EDGE.toFixed(2)}) {
          float fine = 1.0 / (1.0 + away * 0.10), groove = grain(vec2(r * 46.0, 3.0)) * 0.6 + grain(vec2(r * 130.0, 9.0)) * 0.4, gapOne = min(abs(r - 5.4), min(abs(r - 7.0), min(abs(r - 3.8), abs(r - 9.0)))), plain = smoothstep(0.10, 0.04, gapOne);
          float worn = 0.75 + 0.5 * cloud(vec2(at * 3.0, r * 1.2)), strong = mix(0.25 + 1.2 * mix(0.5, groove, fine), 0.35, plain) * worn;
          colour = vec3(0.006) + (lamp * wedge(vWhere, eye, LAMP_AT, 26.0) + windowLight * wedge(vWhere, eye, WINDOW_AT, 26.0)) * 0.62 * strong + (lamp * 0.05 + windowLight * 0.07) * slant;
          int id = int(clamp((r - ${FIRST_RING.toFixed(2)}) / ${((LAST_RING - FIRST_RING) / (RINGS - 1)).toFixed(4)} + 0.5, 0.0, ${(RINGS - 1).toFixed(1)}));
          colour += mix(low, high, float(id) / ${RINGS}.0) * rings[id] * 0.05 * groove + (lamp + windowLight * 1.4) * spot * (0.05 + 0.22 * groove);
          colour += vec3(1.0, 0.85, 0.6) * exp(-pow(distance(p, needle.xz), 2.0) * 3.0) * loud * 0.8;
        } else {      // the platter's metal rim, then the wood of the player
          float rim = smoothstep(9.75, 9.65, r), dots = smoothstep(0.30, 0.42, abs(fract(at * 28.0) - 0.5)); vec3 wood = vec3(0.16, 0.065, 0.028) * (0.55 + 0.8 * cloud(vec2(p.x * 0.35, p.y * 5.0)));
          colour = mix(wood * (lamp * 0.62 + windowLight * 0.30) + (lamp + windowLight) * slant * 0.05 + (lamp + windowLight) * spot * 0.10, (lamp * 0.30 + windowLight * 0.22) * (0.35 + 0.65 * dots), rim);
          colour *= exp(-max(0.0, r - 12.0) * 0.045) * (1.0 - 0.75 * smoothstep(0.5, 0.0, abs(r - 9.9)));
        }
        gl_FragColor = vec4(colour * dim, 1.0);
      }`}));
  mesh.renderOrder = 0;
  parent.add(mesh);
}

// The grooves, pulled up: low walls of vinyl whose upper edge is the wave of their own sound. In front of her they stay flat, and beside the needle too
function buildRings(parent, lights) {
  const shape = new THREE.CylinderGeometry(1, 1, 1, 420, 1, true).translate(0, 0.5, 0), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = shape.index;
  geometry.setAttribute("position", shape.attributes.position);
  geometry.setAttribute("aRing", new THREE.InstancedBufferAttribute(Float32Array.from({length: RINGS}, (_, number) => number), 1));
  geometry.instanceCount = RINGS;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: lights, side: THREE.DoubleSide,
    vertexShader: `attribute float aRing; varying float vHigh, vTop, vShare; varying vec3 vWhere; ${NOISE} ${LIGHT_CODE}
      void main() {
        float share = aRing / ${(RINGS - 1).toFixed(1)}, wide = mix(${FIRST_RING.toFixed(2)}, ${LAST_RING.toFixed(2)}, share), at = atan(position.z, position.x), own = at + turn;
        float side = abs(atan(sin(at + eyeTurn + 1.5707963), cos(at + eyeTurn + 1.5707963))) / 3.1415927, byNeedle = 1.0 - exp(-pow(distance(vec2(cos(at), sin(at)) * wide, needle.xz) / 1.5, 2.0));
        float count = 9.0 + floor(aRing * 1.9), wave = 0.62 + 0.24 * sin(own * count + aRing * 2.0) + 0.14 * sin(own * (count * 2.0 + 1.0) - aRing), open = 1.0 - smoothstep(0.42, 0.66, side);
        vTop = max(0.012, rings[int(aRing)] * wave * open * byNeedle); vHigh = position.y * vTop; vShare = share;
        vWhere = vec3(position.x * wide, vHigh, position.z * wide); gl_Position = projectionMatrix * viewMatrix * vec4(vWhere, 1.0);
      }`,
    fragmentShader: `varying float vHigh, vTop, vShare; varying vec3 vWhere; ${NOISE} ${LIGHT_CODE}
      void main() {
        if (vTop < 0.02) discard;
        vec3 glow = mix(low, high, vShare) * smoothstep(0.02, 0.14, vTop), n = normalize(vec3(-vWhere.x, 0.0, -vWhere.z)), eye = normalize(vWhere - cameraPosition), bounce = reflect(eye, n);
        float under = vTop - vHigh, line = exp(-under * 34.0), soft = exp(-under * 4.2);
        vec3 colour = vec3(0.006) + (lamp * pow(max(0.0, dot(bounce, normalize(LAMP_AT - vWhere))), 10.0) + windowLight * pow(max(0.0, dot(bounce, normalize(WINDOW_AT - vWhere))), 10.0)) * 0.35;
        colour += glow * (line * 1.35 + soft * 0.20) + glow * 0.05 * (0.5 + 0.5 * sin(vHigh * 150.0));
        gl_FragColor = vec4(colour * dim, 1.0);
      }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 0.5;
  parent.add(mesh);
}

// ---- the arm ----

const METAL = (lights, own) => new THREE.ShaderMaterial({uniforms: {...lights, own: {value: new THREE.Color(...own)}},
  vertexShader: "varying vec3 vWhere, vNormal_; void main() { vec4 place = modelMatrix * vec4(position, 1.0); vWhere = place.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * place; }",
  fragmentShader: `uniform vec3 own; varying vec3 vWhere, vNormal_; ${NOISE} ${LIGHT_CODE}
    void main() {
      vec3 n = normalize(vNormal_), eye = normalize(vWhere - cameraPosition), bounce = reflect(eye, n);
      vec3 colour = own * (lamp * (0.10 + 0.42 * max(0.0, dot(n, normalize(LAMP_AT - vWhere)))) + windowLight * (0.06 + 0.42 * max(0.0, dot(n, normalize(WINDOW_AT - vWhere)))));
      // polished metal mirrors the room: warm on the lamp's side, blue on the window's, dark below, and a bright line where the lamp itself is seen
      colour += own * mix(lamp, windowLight, smoothstep(-0.5, 0.5, bounce.x)) * smoothstep(-0.10, 0.28, bounce.y) * smoothstep(0.75, 0.30, bounce.y) * 0.62;
      colour += (lamp * pow(max(0.0, dot(bounce, normalize(LAMP_AT - vWhere))), 40.0) + windowLight * pow(max(0.0, dot(bounce, normalize(WINDOW_AT - vWhere))), 40.0)) * 1.2;
      gl_FragColor = vec4(colour * dim, 1.0);
    }`});

function buildArm(parent, lights) {
  const silver = METAL(lights, [0.95, 0.95, 1.0]), dark = METAL(lights, [0.10, 0.10, 0.12]), arm = new THREE.Group(), add = (shape, material, place, target = arm) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(...place);
    target.add(mesh);
    return mesh;
  };
  // The arm lies along its own x axis, from the pivot at 0 to the needle
  add(new THREE.CylinderGeometry(0.13, 0.17, ARM_LONG - 0.8, 24).rotateZ(Math.PI / 2), silver, [(ARM_LONG - 0.8) / 2, 0, 0]);
  add(new THREE.BoxGeometry(1.5, 0.34, 0.85, 1, 1, 1), dark, [ARM_LONG - 0.35, -0.10, 0]);
  add(new THREE.BoxGeometry(0.7, 0.20, 0.55), silver, [ARM_LONG - 0.25, -0.32, 0]);
  add(new THREE.ConeGeometry(0.10, 0.34, 12).rotateX(Math.PI), silver, [ARM_LONG, -0.55, 0]);
  add(new THREE.TorusGeometry(0.42, 0.05, 10, 30, Math.PI).rotateY(Math.PI / 2), silver, [ARM_LONG - 1.0, 0.0, 0.42]);
  add(new THREE.CylinderGeometry(0.62, 0.62, 1.2, 40).rotateZ(Math.PI / 2), dark, [-1.5, 0, 0]);
  add(new THREE.CylinderGeometry(0.64, 0.64, 0.16, 40).rotateZ(Math.PI / 2), silver, [-1.0, 0, 0]);
  add(new THREE.CylinderGeometry(0.85, 0.95, PIVOT.y, 48), dark, [PIVOT.x, PIVOT.y / 2 - 0.1, PIVOT.z], parent);
  add(new THREE.CylinderGeometry(0.60, 0.70, 0.5, 48), silver, [PIVOT.x, PIVOT.y, PIVOT.z], parent);
  arm.position.copy(PIVOT);
  arm.rotation.order = "YZX";
  parent.add(arm);

  return {
    // `radius`: where on the record the needle stands, `lift`: metres above the groove. It returns the needle's place
    show(radius, lift) {
      const far = Math.hypot(PIVOT.x, PIVOT.z), flat = Math.sqrt(ARM_LONG * ARM_LONG - (PIVOT.y - 0.55 - lift) ** 2), between = Math.acos(clamp((far * far + radius * radius - flat * flat) / (2 * far * radius), -1, 1));
      const at = Math.atan2(PIVOT.z, PIVOT.x) - between, x = Math.cos(at) * radius, z = Math.sin(at) * radius;
      arm.rotation.set(0, Math.atan2(-(z - PIVOT.z), x - PIVOT.x), Math.asin((0.55 + lift - PIVOT.y) / ARM_LONG));
      lights.needle.value.set(x, lift, z);
    },
  };
}

const SPARKS = 420;

// Small sparks that jump out of the groove where the needle runs
function buildSparks(parent, lights) {
  const random = buildRandom(5), geometry = new THREE.BufferGeometry(), own = new Float32Array(SPARKS * 4);
  for (let number = 0; number < own.length; number += 1) own[number] = random();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  geometry.setAttribute("aOwn", new THREE.BufferAttribute(own, 4));
  const uniforms = {...lights, tall: {value: 1}, power: {value: 0}};
  const mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({...ADDED, uniforms,
    vertexShader: `attribute vec4 aOwn; varying float vBright; uniform vec3 needle; uniform float now, tall, power;
      void main() {
        float life = 0.35 + 0.65 * aOwn.y, age = fract(now / life + aOwn.x), at = aOwn.z * 6.2831853, fast = 0.6 + 2.6 * aOwn.w, t = age * life;
        vec4 seen = viewMatrix * vec4(needle + vec3(cos(at) * fast * t, 0.05 + (2.0 + 2.4 * aOwn.y) * t - 4.6 * t * t, sin(at) * fast * t), 1.0); gl_Position = projectionMatrix * seen;
        vBright = (1.0 - age) * step(aOwn.x, power); gl_PointSize = clamp(tall * 0.030 / max(0.4, -seen.z), 1.0, tall * 0.010);
      }`,
    fragmentShader: `varying float vBright; ${NOISE} ${LIGHT_CODE}
      void main() { gl_FragColor = vec4(mix(low, vec3(1.0, 0.95, 0.8), vBright) * smoothstep(1.0, 0.1, length(gl_PointCoord - 0.5) * 2.0) * vBright * 2.2 * dim, 0.0); }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3.6;
  parent.add(mesh);

  return {show(power, tall) { uniforms.power.value = power; uniforms.tall.value = tall; }};
}

const TILES = 520;

// Small mirrors in the air round her. `out` 0 lays them on her body, 1 lets them hang in a wide cloud
function buildTiles(parent, lights) {
  const random = buildRandom(23), geometry = new THREE.InstancedBufferGeometry(), shape = new THREE.PlaneGeometry(0.052, 0.052);
  geometry.index = shape.index;
  geometry.setAttribute("position", shape.attributes.position);
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(Float32Array.from({length: TILES * 4}, random), 4));
  geometry.instanceCount = TILES;
  const uniforms = {...lights, out_: {value: 0}, power: {value: 0}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({...ADDED, uniforms,
    vertexShader: `attribute vec4 aOwn; varying vec3 vNormal_, vWhere; varying float vOwn; uniform float now, out_;
      mat3 turnBy(vec3 a) { vec3 s = sin(a), c = cos(a); return mat3(c.y * c.z, c.y * s.z, -s.y, s.x * s.y * c.z - c.x * s.z, s.x * s.y * s.z + c.x * c.z, s.x * c.y, c.x * s.y * c.z + s.x * s.z, c.x * s.y * s.z - s.x * c.z, c.x * c.y); }
      void main() {
        float at = aOwn.x * 6.2831853 + now * 0.10 * (0.4 + aOwn.w), come = smoothstep(aOwn.w * 0.45, 0.55 + aOwn.w * 0.45, out_), wide = mix(0.16, 0.7 + 3.0 * aOwn.y * aOwn.y, come), high = mix(0.25 + 1.4 * aOwn.z, 0.15 + 2.9 * aOwn.z + 0.10 * sin(now * 0.7 + aOwn.x * 20.0), come);
        mat3 own = turnBy(aOwn.yzx * 6.2831853 + now * (0.35 + 0.5 * aOwn.zxy)); vNormal_ = own * vec3(0.0, 0.0, 1.0); vOwn = aOwn.x;
        vWhere = vec3(cos(at) * wide, high, sin(at) * wide) + own * position; gl_Position = projectionMatrix * viewMatrix * vec4(vWhere, 1.0);
      }`,
    fragmentShader: `varying vec3 vNormal_, vWhere; varying float vOwn; uniform float power; ${NOISE} ${LIGHT_CODE}
      void main() {
        vec3 eye = normalize(vWhere - cameraPosition), n = dot(vNormal_, eye) > 0.0 ? -vNormal_ : vNormal_, bounce = reflect(eye, n);
        vec3 colour = mix(lamp, windowLight, smoothstep(-0.6, 0.6, bounce.x)) * (0.10 + 0.30 * smoothstep(-0.2, 0.6, bounce.y));
        colour += lamp * pow(max(0.0, dot(bounce, normalize(LAMP_AT - vWhere))), 24.0) * 5.0 + windowLight * pow(max(0.0, dot(bounce, normalize(WINDOW_AT - vWhere))), 24.0) * 5.0;
        gl_FragColor = vec4(colour * power * dim, 0.0);
      }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3.4;
  parent.add(mesh);

  return {show(power, out) { mesh.visible = power > 0.002; uniforms.power.value = power; uniforms.out_.value = out; }};
}

// ---- what is danced ----

// The moves of one part of the song, danced side by side or in turn. No move comes in more than three parts (check_dance_plan.mjs counts them)
const FIRST = ["whirl", "knee", "spin"], SECOND = ["strut", "lift", "throw"], FULL = ["knee", "toss", "throw"], LAST = ["point", "hips", "step"], AFAR = ["whirl", "roll"];
const COME = ["strut", "side", "bounce", "side", "strut"], COME_AGAIN = ["point", "hips", "bounce", "toss", "step"];

// One in the middle, then one more beside or behind her with each four beats, each carried in by the record
function stepIn(beat, isTall, moveList) {
  const placeList = [[0, 0], [-1, -0.5], [1, -0.5], [-0.5, -1.6], [0.5, -1.6]], gap = isTall ? 0.72 : 1.35;

  return placeList.map(([x, z], number) => {
    const age = beat - number * 4 + 4, come = 1 - smooth(0, 3, age), at = come * 1.3;      // she comes round with the turning label
    const wide = x * gap - (number ? come * 1.6 * Math.sign(x) : 0), away = z - come * 1.2;
    return {x: number ? wide * Math.cos(at) - away * Math.sin(at) * 0.4 : 0, z: number ? away * Math.cos(at) : 0, move: moveList[number], body: smooth(0.2, 2.5, age), rim: smooth(0, 1.5, age), whole: smooth(0, 0.6, age), isTurned: number % 2 === 1};
  });
}

// A circle that the record carries round; `way` -1 turns it against the record
const carry = (count, radius, turned, own, way = 1) => Array.from({length: count}, (_, number) => {
  const at = turned * way + (number / count) * Math.PI * 2;
  return {x: Math.sin(at) * radius, z: Math.cos(at) * radius * 0.9 - (radius < 3 ? 0.9 : 0), ...own(number)};
});

// The whole record full of dancers: she in the middle, a circle on the label, one on the grooves, turning against each other
const fullRecord = (turned, isTall, own = () => ({})) => [
  {x: 0, z: 0, move: "spin", ...own(0)},
  ...carry(8, 2.5, turned, (number) => ({z: undefined, move: FULL[number % 3], ...own(number)})).map((entry, number) => ({...entry, z: Math.cos(turned + (number / 8) * Math.PI * 2) * 2.5})),
  ...carry(16, isTall ? 4.8 : 5.6, turned, (number) => ({move: FULL[(number + 1) % 3], late: number % 2, ...own(number)}), -1),
];

// The mirror ball hangs over the middle of the record, and in it one sees the world the camera flies into in the quiet part
const BALL = new THREE.Vector3(0, 3.1, 0), BALL_SIZE = 0.45;

// Where the camera is: how far away, how high, what height it looks at, and how far it has gone round her
const EYES = {
  far: ({share, isTall}) => ({away: mix(9.6, 8.0, share) * (isTall ? 0.95 : 1), high: mix(1.5, 1.1, share), look: 1.6, turn: mix(-0.25, 0.05, share)}),
  whole: ({share, isTall}) => ({away: mix(4.7, 4.2, share) * (isTall ? 1.12 : 1), high: 0.95, look: 1.02, turn: mix(0.22, -0.12, share)}),
  near: ({share, isTall}) => ({away: mix(2.9, 2.6, share) * (isTall ? 1.12 : 1), high: 1.32, look: 1.30, turn: mix(-0.18, 0.12, share)}),
  low: ({share, isTall}) => ({away: mix(4.5, 3.9, share) * (isTall ? 1.2 : 1), high: 0.28, look: 1.20, turn: mix(-0.28, 0.10, share)}),
  round: ({share, isTall}) => ({away: isTall ? 4.9 : 4.4, high: mix(0.5, 1.7, share), look: 1.02, turn: mix(-0.85, 0.85, share)}),
  wide: ({share, isTall}) => ({away: mix(7.2, 6.3, share) * (isTall ? 1.22 : 1), high: mix(0.7, 1.5, share), look: 1.35, turn: mix(0.22, -0.22, share)}),
  rise: ({share, isTall}) => ({away: isTall ? mix(7.6, 9.4, share) : mix(6.2, 8.6, share), high: mix(0.5, 4.4, smooth(0, 1, share)), look: mix(1.15, 0.6, share), turn: mix(-0.2, 0.3, share)}),
  ride: ({share, isTall}) => ({away: mix(isTall ? 12.5 : 11.5, isTall ? 7.6 : 6.2, smooth(0, 1, share)), high: mix(0.75, 0.9, share), look: mix(1.5, 1.05, share), turn: mix(0.55, 0.0, smooth(0, 1, share))}),      // over the grooves towards her
  solo: ({share, isTall}) => ({away: isTall ? mix(5.4, 4.6, smooth(0, 1, share)) : mix(4.2, 3.55, smooth(0, 1, share)), high: mix(1.35, 0.5, share), look: 1.04, turn: mix(0.6, -0.6, smooth(0, 1, share))}),      // one slow way round her, sinking
  ball: ({share, isTall}) => ({away: 4.6 * Math.pow(0.62 / 4.6, share) * (isTall ? mix(1.12, 1, share) : 1), high: mix(1.2, BALL.y, smooth(0, 0.85, share)), look: mix(1.6, BALL.y, smooth(0, 0.5, share)), turn: mix(0.4, 0, smooth(0, 1, share))}),      // up into the mirror ball
  back: ({share, isTall}) => ({away: mix(24, 10.5, share) * (isTall ? 1.15 : 1), high: mix(7.5, 3.2, share), look: 0.9, turn: mix(-0.7, -0.25, share)}),      // seen through the opening, ends where `above` begins
  above: ({share, isTall}) => ({away: mix(10.5, 14.5, share) * (isTall ? 1.15 : 1), high: mix(3.2, 6.8, smooth(0, 1, share)), look: mix(0.9, 0.2, share), turn: mix(-0.25, 0.35, share)}),
};

// `rings`: how high the grooves rise; `spots`: the light of the mirror ball; `arm`: metres between needle and groove; `spin`: how fast the record turns
const PART_LIST = [
  {from: 0, colours: "night", rings: 0.12, arm: (beat) => 1.6 * (1 - smooth(9, 15.5, beat)), spin: (beat) => smooth(11, 16, beat), shots: [
    {eye: "far", lay: () => one({move: "open", pace: 0.5, isSoft: true, body: 0.03, rim: 0.6})}, {eye: "whole", lay: ({inShot}) => one({move: "open", pace: 0.5, isSoft: true, body: 0.05 + 0.05 * inShot, rim: 0.9})}]},
  {from: 16, colours: "amber", rings: 0.7, shots: [
    {eye: "whole", lay: () => one({move: "strut"})},
    {eye: "near", lay: ({beat}) => one({move: change(["roll", "toss"], beat, 4)})},
    {eye: "wide", lay: ({isTall}) => row(3, isTall ? 0.95 : 1.6, (number) => ({move: "point", late: number, isTurned: number === 2}))}]},
  {from: 40, colours: "green", rings: 0.75, shots: [
    {eye: "round", lay: ({colours}) => [...trail(5, 0.3, colours, {move: "hips"}), ...one({move: "hips"})]},
    {eye: "whole", lay: ({isTall}) => row(2, isTall ? 0.95 : 1.7, (number) => ({move: number ? "side" : "bounce", isTurned: number === 1}))},
    {eye: "low", lay: () => one({move: "bounce"})}]},
  {from: 64, colours: "pink", rings: 0.45, shots: [{eye: "wide", beats: 9, lay: ({beat, isTall}) => stepIn(beat * 1.8, isTall, COME)}]},
  {from: 73, colours: "gold", rings: 1.15, spots: 1, shots: [      // great moment 1: the first chorus
    {eye: "rise", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: FIRST[(number + 1) % 3], late: Math.abs(number - 2)}))},
    {eye: "whole", lay: () => one({move: "whirl"})},
    {eye: "low", lay: ({isTall}) => row(isTall ? 2 : 3, isTall ? 0.85 : 1.6, (number) => ({move: "knee", late: number * 0.5}))},
    {eye: "wide", lay: ({turned, isTall}) => carry(isTall ? 6 : 8, isTall ? 1.2 : 2.3, turned, (number) => ({move: FIRST[number % 3]}))},
    {eye: "near", lay: ({colours}) => [...trail(6, 0.18, colours, {move: "archer"}), ...one({move: "archer"})]}]},
  {from: 113, colours: "amber", rings: 0.85, shots: [      // the second verse
    {eye: "low", lay: ({colours}) => [...trail(6, 0.22, colours, {move: "step"}), ...one({move: "step"})]},
    {eye: "whole", lay: () => one({move: "open", isTurned: true})},
    {eye: "wide", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: "side", late: number * 0.5, isTurned: number > 2}))}]},
  {from: 137, colours: "green", rings: 0.85, spots: 0.4, shots: [
    {eye: "round", lay: ({isTall}) => row(isTall ? 2 : 3, isTall ? 0.85 : 1.6, (number) => ({move: SECOND[number], isTurned: number === 0}))},
    {eye: "near", lay: ({beat, colours}) => [...trail(6, 0.18, colours, {move: change(["archer", "roll"], beat, 4)}), ...one({move: change(["archer", "roll"], beat, 4)})]},
    {eye: "whole", lay: ({beat}) => one({move: change(SECOND, beat, 4)})}]},
  {from: 161, colours: "pink", rings: 0.5, shots: [
    {eye: "wide", lay: ({beat, isTall}) => stepIn(beat, isTall, COME_AGAIN)}, {eye: "low", lay: ({beat, isTall}) => stepIn(beat, isTall, COME_AGAIN)}, {eye: "wide", beats: 4, lay: ({beat, isTall}) => stepIn(beat, isTall, COME_AGAIN)}]},
  {from: 181, colours: "gold", rings: 1.2, spots: 1, shots: [      // the second chorus
    {eye: "ride", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: "spin", late: Math.abs(number - 2) * 0.5}))},
    {eye: "whole", beats: 4, lay: () => one({move: "lift"})},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(7, 0.16, colours, {move: "throw"}), ...one({move: "throw"})]},
    {eye: "low", lay: ({isTall}) => file(6, (number) => ({move: "knee", x: number % 2 ? 0.55 : -0.55, isTurned: number % 2 === 1}))},
    {eye: "wide", lay: ({turned, isTall}) => carry(isTall ? 6 : 8, isTall ? 1.2 : 2.3, turned, (number) => ({move: FIRST[number % 3], late: number % 2}), -1)}]},
  {from: 217, colours: "pink", rings: 1.1, spots: 0.6, shots: [      // the strings are hers: one dance without a loop and without a cut
    {eye: "solo", beats: 28, lay: () => one({move: "solo"})},
    {eye: "rise", beats: 8, lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: "lift", late: Math.abs(number - 2)}))},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(7, 0.16, colours, {move: "archer", isTurned: true}), ...one({move: "archer", isTurned: true})]}]},
  // great moment 2: the record stands still, she is made of mirrors, and the camera flies up into the mirror ball and through the world in it. A round opening shows the
  // record again from afar, and one is through it on the drop
  {from: 257, colours: "night", rings: 0.06, spots: 0.5, arm: (beat) => 1.5 * smooth(0, 2, beat) * (1 - smooth(33, 36, beat)), spin: (beat) => 1 - smooth(0, 3, beat) + smooth(32, 36, beat), tiles: (beat) => smooth(1, 6, beat), dive: {from: 12, opening: 25, to: 36}, shots: [
    {eye: "round", beats: 5, lay: ({beat}) => one({move: "whirl", pace: 0.25, isSoft: true, body: 0, rim: 0.3, mirrors: 1, missing: 0.4 * smooth(1, 6, beat)})},
    {eye: "ball", beats: 7, lay: ({beat}) => one({move: "roll", pace: 0.25, isSoft: true, body: 0, rim: 0.3, mirrors: 1, missing: 0.4 * smooth(1, 6, beat)})},
    {eye: "back", beats: 24, lay: ({beat, turned, isTall}) => (beat < 25 ? [] : fullRecord(turned, isTall, (number) => ({move: AFAR[number % 2], pace: 0.5, isSoft: true})))}]},
  {from: 293, colours: "gold", rings: 1.2, spots: 1.2, shots: [      // great moment 3: the whole record full of dancers
    {eye: "above", lay: ({turned, isTall}) => fullRecord(turned, isTall)},
    {eye: "whole", beats: 4, lay: () => one({move: "throw"})},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.15, colours, {move: "toss", isTurned: true}), ...one({move: "toss", isTurned: true})]}]},
  {from: 309, colours: "pink", rings: 1.2, spots: 1, shots: [
    {eye: "low", lay: ({colours}) => [...trail(8, 0.22, colours, {move: "point"}), ...one({move: "point"})]},
    {eye: "wide", lay: ({turned, isTall}) => carry(isTall ? 6 : 9, isTall ? 1.2 : 2.4, turned, (number) => ({move: LAST[number % 3], late: (number % 3) * 0.5}))},
    {eye: "rise", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: "hips", late: Math.abs(number - 2) * 0.5, isTurned: number > 2}))},
    {eye: "round", lay: ({isTall}) => row(isTall ? 2 : 3, isTall ? 0.85 : 1.6, (number) => ({move: LAST[number]}))}]},
  {from: 341, colours: "amber", rings: (beat) => 0.4 * (1 - smooth(0, 2, beat)), arm: (beat) => 1.6 * smooth(0, 2, beat), spin: (beat) => 1 - smooth(0, 3, beat), shots: [
    {eye: "whole", beats: 99, lay: () => one({move: "open", body: 0.8})}]},
];
const LAST_BEAT = 341, NAME_BEAT = 333;      // the song ends a second and a half after the last beat: the name lies there four seconds before it, so it can be read

// `parts.study` names one circle of kit/foldworld-circles.js: the world in the mirror ball is then seen alone
export async function buildGiantrecord(parts) {
  const {renderer, song} = parts;
  if (parts.study) return buildFoldScene({...parts, study: null}, readMirrorWorld(renderer, parts.study));
  const stage = buildStage(renderer, {fov: 35, glow: 0.20, glowRadius: 0.45, glowFrom: 0.95, tallWider: 1});
  const [danceDict, roomPicture] = await Promise.all([loadDances("giantrecord", SCENE_DICT), loadSurface("giantrecord", "lounge")]);
  const lights = buildLights(), tall = renderer.getSize(new THREE.Vector2()).y;
  buildRoom(stage.scene, lights, roomPicture);
  buildRecord(stage.scene, lights);
  buildRings(stage.scene, lights);
  const arm = buildArm(stage.scene, lights), sparks = buildSparks(stage.scene, lights), tiles = buildTiles(stage.scene, lights), footShade = buildFootShade(stage.scene, DANCERS), name = buildGroundName(stage.scene, {colour: "#fff2d8"});
  const dancerList = Array.from({length: DANCERS}, () => buildDancer(stage.scene));
  const dive = buildDive(stage.scene, parts, readMirrorWorld(renderer)), thread = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 12, 6).translate(BALL.x, BALL.y + BALL_SIZE + 6, BALL.z), new THREE.MeshBasicMaterial({color: 0x17120f}));
  thread.renderOrder = -4;
  stage.scene.add(thread);
  const beatList = song.buildPulse().map((beat) => beat.t);
  const {isTall} = stage;

  // How far the record has turned at each beat: it slows down where a part says so
  const turnedList = [0];
  beatList.forEach((_, beat) => {
    const part = PART_LIST.findLast((entry) => entry.from <= beat);
    turnedList.push(turnedList.at(-1) + ((Math.PI * 2) / TURN_BEATS) * readAt(part.spin, beat - part.from, 1));
  });

  const draw = (t, now) => {
    const beat = findBeatShare(beatList, t), part = PART_LIST[Math.max(0, PART_LIST.findLastIndex((entry) => entry.from <= beat + 1e-3))], inPart = beat - part.from, isEnd = part === PART_LIST.at(-1);
    const {shot, inShot, share} = findShot(part.shots, inPart), colours = COLOUR_DICT[part.colours], kick = now.kick, rise = readAt(part.rings, inPart, 0), strong = clamp(rise);
    const dark = smooth(0, 1.5, t) * (1 - smooth(song.seconds - 1.3, song.seconds - 0.15, t)), turned = mix(turnedList[Math.floor(beat)], turnedList[Math.floor(beat) + 1], beat % 1);

    // 1. the camera: it comes a little closer on each kick
    const view = EYES[shot.eye]({share: isEnd ? clamp(inPart / 5) : share, isTall}), away = view.away * (1 - 0.014 * kick * strong);
    stage.camera.position.set(Math.sin(view.turn) * away, view.high, Math.cos(view.turn) * away);
    stage.camera.lookAt(0, view.look, 0);

    // 2. the record: the deep sounds in the rings beside her, the high ones at the edge
    const levelList = Array.from({length: RINGS}, (_, number) => Math.max(song.bandAt(t, (number / (RINGS - 1)) * 0.96), song.bandAt(t - 0.05, (number / (RINGS - 1)) * 0.96) * 0.85)), loudest = Math.max(0.05, ...levelList);
    levelList.forEach((level, number) => { lights.rings.value[number] = rise * (0.10 + Math.pow(level / loudest, 1.9) * Math.min(1, loudest * 1.4) * (0.95 + 0.75 * (number / RINGS)) + kick * 0.10); });
    lights.lamp.value.setRGB(...colours.lamp.map((value) => value * (0.80 + 0.28 * kick * strong)));
    lights.windowLight.value.setRGB(...colours.window);
    lights.low.value.setRGB(...colours.low);
    lights.high.value.setRGB(...colours.high);
    lights.turn.value = turned;
    lights.spots.value = readAt(part.spots, inPart, 0) * (0.65 + 0.5 * kick);
    lights.loud.value = strong * (0.45 + 0.55 * kick);
    lights.eyeTurn.value = view.turn;
    lights.now.value = t;
    lights.dim.value = dark;
    const lift = readAt(part.arm, inPart, 0);
    arm.show(mix(LAST_RING, FIRST_RING - 0.1, clamp((beat - 16) / (LAST_BEAT - 16))), lift);
    sparks.show(lift > 0.05 ? 0 : strong * (0.25 + 0.75 * kick), tall);

    // 3. who dances; those in front are drawn last
    const light = {left: colours.lamp, right: colours.window.map((value, place) => value * 0.9 + colours.low[place] * 0.25)};
    const danceList = shot.lay({beat: inPart, inShot, share, isTall, colours: {left: colours.low, right: colours.window}, turned}).map((entry) => ({...entry, deep: Math.hypot(entry.x - stage.camera.position.x, entry.z - stage.camera.position.z)}))
      .sort((first, second) => second.deep - first.deep).slice(-DANCERS);
    dancerList.forEach((dancer, number) => {
      const entry = danceList[number];
      if (!entry) return dancer.hide();
      const {move, late = 0, pace = 1, body = 1, rim = 1, ...own} = entry, step = MOVE_DICT[move], onVinyl = smooth(LABEL - 0.4, LABEL + 0.2, Math.hypot(entry.x, entry.z));
      return dancer.show({clip: danceDict[step.clip], ...findMoveStep(step, inPart * pace - late * pace), ...findMoveSize(step, danceDict[step.clip]), ...light, top: colours.high,
                          body: body * (0.66 + 0.10 * strong + 0.18 * kick * strong) * dark, rim: rim * (0.30 + 0.16 * strong + 0.16 * kick * strong) * dark, flash: 0.18 * lights.spots.value * now.snare * dark, mirror: mix(0.10, 0.36, onVinyl), seed: t,
                          eye: stage.camera.position, ...own});
    });
    footShade.show(danceList.filter(({ghost = 0}) => !ghost));
    const out = readAt(part.tiles, inPart, 0);
    tiles.show(part.tiles ? 0.9 * smooth(0.02, 0.2, out) : 0, out);

    // 4. the mirror ball, and the world in it
    const glow = {light: colours.lamp.map((value, place) => (value * 0.5 + colours.window[place] * 0.3) * (0.7 + 0.5 * lights.spots.value)), edge: colours.high.map((value) => value * (0.7 + 0.5 * kick)), dim: dark};
    if (part.dive && inPart >= part.dive.from) dive.showWorld(t, clamp((inPart - part.dive.opening) / (part.dive.to - part.dive.opening)), glow);
    else dive.showBall(t, stage.camera, BALL, BALL_SIZE, {...glow, turn: t * 0.35});

    // 5. the picture
    name.material.opacity = smooth(NAME_BEAT, NAME_BEAT + 1.5, beat) * 0.9 * dark;
    name.rotation.y = view.turn;       // it lies before the camera, also while the camera goes round
    name.scale.setScalar(isTall ? 1 : 0.78);       // nearer to her feet in the wide picture, whose lower edge would cut it
    stage.render(t, rise > 1 ? kick * 0.10 : 0);
  };

  return {draw, facts: () => ({beats: beatList.length, parts: PART_LIST.map((part) => `${part.from}:${beatList[part.from]?.toFixed(2)}`).join(" ")})};
}
