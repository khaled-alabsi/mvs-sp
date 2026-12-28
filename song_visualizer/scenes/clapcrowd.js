// Ten Thousand Hands: one dancer in a black hall of light tubes. Each part of the song gives her another move, another view and more of herself: a row that dances
// one beat apart, a body of sparks, arms that fan out in light, a circle, and at the end a crowd that dances as one.
import * as THREE from "three";
import {SCENE_DICT} from "../kit/clapcrowd-scenes.js";
import {buildDancer, findMoveTime, loadDances} from "../kit/dancing-dancer.js";
import {clamp, findBeatShare, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const FRAME_HIGH = 2.32;           // how high the clip's whole frame is in the hall, so that she is about 1.75 high
const FOOT = 0.112;                // the share of the frame below her shoes, read off the clips
const DANCERS = 46;                // the most that are seen at once

// The moves: the seconds of a clip in which one begins and ends, and the beats of the song it lasts. A clip that shows her nearer has a `high` and a `foot` of its own,
// `foot` below 0 when the clip ends above the floor
const MOVE_DICT = {
  groove: {clip: "eva-arms", from: 3.083, to: 3.875, beats: 2, foot: 0.084},
  wide: {clip: "eva-arms", from: 0.708, to: 3.583, beats: 8, foot: 0.1},
  small: {clip: "eva-arms", from: 3.417, to: 4.125, beats: 2, foot: 0.08},
  sway: {clip: "eva-arms", from: 4.42, to: 5.1, beats: 4, isBack: true, foot: 0.074},
  hips: {clip: "eva-kicks", from: 0.542, to: 2.458, beats: 4, foot: 0.095},
  throw: {clip: "eva-kicks", from: 2.625, to: 3.5, beats: 2, foot: 0.095},
  kick: {clip: "eva-kicks", from: 3.5, to: 5.1, beats: 8, isBack: true, foot: 0.095},      // the leg is up on the fourth beat
  cross: {clip: "eva-chest", from: 2.333, to: 5.083, beats: 8, high: 1.5, foot: -0.13},      // only for the near views: this clip ends at her shins
  fold: {clip: "eva-chest", from: 0.375, to: 1.083, beats: 4, isBack: true, high: 1.5, foot: -0.13},
  swing: {clip: "eva-steps", from: 0.5, to: 4.458, beats: 8, foot: 0.055},
  reach: {clip: "eva-steps", from: 2.25, to: 3.25, beats: 4, isBack: true, foot: 0.055},      // before 2.25 her hand leaves the clip for some frames
  whip: {clip: "eva-steps", from: 3.375, to: 4.125, beats: 2, foot: 0.055},
  open: {clip: "eva-hips", from: 2.75, to: 3.5, beats: 2, foot: 0.11},
  duck: {clip: "eva-hips", from: 0.5, to: 1.25, beats: 4, isBack: true, foot: 0.075},
  head: {clip: "eva-hips", from: 3.958, to: 4.625, beats: 4, isBack: true, foot: 0.11},
};

// left light, right light, light from above, the tubes from low to high, the haze
const COLOUR_DICT = {
  ice: {left: [0.25, 0.75, 1.6], right: [0.9, 1.1, 1.5], top: [0.5, 0.7, 1.0], low: [0.05, 0.25, 1.0], high: [0.75, 0.95, 1.0], haze: [0.02, 0.06, 0.16]},
  acid: {left: [0.45, 1.6, 0.25], right: [1.1, 0.25, 1.6], top: [0.6, 0.5, 1.0], low: [0.55, 0.06, 1.0], high: [0.55, 1.0, 0.12], haze: [0.06, 0.02, 0.13]},
  rose: {left: [1.6, 0.2, 0.75], right: [0.2, 0.9, 1.6], top: [1.0, 0.5, 0.9], low: [1.0, 0.04, 0.40], high: [0.20, 0.80, 1.0], haze: [0.12, 0.01, 0.07]},
  fire: {left: [1.8, 0.45, 0.06], right: [1.5, 0.12, 0.25], top: [1.2, 0.7, 0.3], low: [1.0, 0.04, 0.02], high: [1.0, 0.60, 0.08], haze: [0.15, 0.025, 0.008]},
  white: {left: [1.2, 1.2, 1.35], right: [1.2, 1.2, 1.35], top: [1.0, 1.0, 1.1], low: [0.35, 0.40, 0.75], high: [1.0, 1.0, 1.0], haze: [0.05, 0.055, 0.08]},
};

const ADDED = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide};
const NOISE = `
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1.0, 0.0)), f.x), mix(chance(i + vec2(0.0, 1.0)), chance(i + vec2(1.0, 1.0)), f.x), f.y); }
  float cloud(vec2 p) { return grain(p) * 0.55 + grain(p * 2.1 + 7.0) * 0.3 + grain(p * 4.3 + 3.0) * 0.15; }`;

// ---- the hall ----

// Light tubes that stand in three half circles behind her. Each plays one pitch: the lowest stand in the middle, the highest at both ends
function buildTubes(parent) {
  const footList = [], shareList = [];
  for (const [radius, count] of [[6.4, 18], [9.2, 24], [12.6, 30]]) {
    for (let number = 0; number < count; number += 1) {
      const side = (2 * number) / (count - 1) - 1, turn = side * 1.42;
      footList.push(Math.sin(turn) * radius, 0, -Math.cos(turn) * radius + 1.6);
      shareList.push(Math.abs(side));
    }
  }
  const count = shareList.length, geometry = new THREE.InstancedBufferGeometry();
  geometry.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1);
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
  geometry.setAttribute("aFoot", new THREE.InstancedBufferAttribute(new Float32Array(footList), 3));
  const levelAttribute = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);        // how high it burns, how bright
  geometry.setAttribute("aLevel", levelAttribute);
  geometry.setAttribute("aShare", new THREE.InstancedBufferAttribute(new Float32Array(shareList), 1));
  geometry.instanceCount = count;
  const shared = {low: {value: new THREE.Color()}, high: {value: new THREE.Color()}};
  for (const isMirror of [false, true]) {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({...ADDED, uniforms: {...shared, turn: {value: isMirror ? -1 : 1}, shine: {value: isMirror ? 0.5 : 1}},
      vertexShader: `attribute vec3 aFoot; attribute vec2 aLevel; attribute float aShare; uniform float turn; varying vec2 vAt; varying float vHigh, vBright, vShare;
        void main() {
          vec4 place = viewMatrix * vec4(aFoot + vec3(0.0, position.y * (aLevel.x + 0.5) * turn, 0.0), 1.0);
          place.x += position.x * 0.55;
          vAt = vec2(position.x, position.y * (aLevel.x + 0.5)); vHigh = aLevel.x; vBright = aLevel.y; vShare = aShare; gl_Position = projectionMatrix * place;
        }`,
      fragmentShader: `uniform vec3 low, high; uniform float shine; varying vec2 vAt; varying float vHigh, vBright, vShare;
        void main() {
          // the tube itself has a flat round end; its glow goes on a little above it
          float over = max(0.0, vAt.y - vHigh), inside = smoothstep(0.041, 0.019, length(vec2(vAt.x * 0.55, over)));
          float end_ = smoothstep(-0.02, 0.05, vAt.y), core = over > 0.0 ? inside : smoothstep(0.075, 0.035, abs(vAt.x));
          float halo = exp(-abs(vAt.x) * 6.5) * 0.10 * smoothstep(1.0, 0.6, abs(vAt.x)) * exp(-over * over * 60.0);
          float up = clamp(vAt.y / 6.0, 0.0, 1.0);
          vec3 colour = mix(low, high, clamp(up * 1.1 + vShare * 0.35, 0.0, 1.0));
          gl_FragColor = vec4((colour * (core * 1.5 + halo) + vec3(core * 0.16)) * vBright * end_ * shine, 0.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = isMirror ? 0 : 3;
    // the real tubes stand behind every dancer, so they are drawn before them
    if (!isMirror) mesh.renderOrder = 2.5;
    parent.add(mesh);
  }

  return {
    show(song, t, colours, {strength = 1, clap = 0, away = 0}) {
      shareList.forEach((share, number) => {
        const level = Math.max(song.bandAt(t, share), song.bandAt(t - 0.05, share) * 0.85), row = number < 18 ? 0 : number < 42 ? 1 : 2;
        const isOff = ((number * 37) % shareList.length) / shareList.length < away;
        levelAttribute.setXY(number, 0.35 + level * (2.6 + row * 1.7) * (0.6 + 0.4 * strength), isOff ? 0.02 : (0.14 + level * 0.8 + clap * 0.35) * (0.3 + 0.6 * strength));
      });
      levelAttribute.needsUpdate = true;
      shared.low.value.setRGB(...colours.low);
      shared.high.value.setRGB(...colours.high);
    },
  };
}

// Beams of light from lamps under the roof; they swing with the bars and flash on the snares
function buildBeams(parent) {
  const count = 10, geometry = new THREE.InstancedBufferGeometry();
  geometry.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1);
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
  const from = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3), way = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  geometry.setAttribute("aFrom", from);
  geometry.setAttribute("aWay", way);
  geometry.instanceCount = count;
  for (let number = 0; number < count; number += 1) from.setXYZ(number, (number - (count - 1) / 2) * 1.7, 6.6, -4.2 - (number % 2) * 1.5);
  const uniforms = {left: {value: new THREE.Color()}, right: {value: new THREE.Color()}, now: {value: 0}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({...ADDED, uniforms,
    vertexShader: `attribute vec3 aFrom; attribute vec4 aWay; varying vec2 vAt; varying float vBright, vSide; varying vec3 vWhere;
      void main() {
        vec3 place = aFrom + aWay.xyz * position.y * 13.0, across = normalize(cross(aWay.xyz, place - cameraPosition));
        place += across * position.x * (0.12 + 2.1 * position.y);
        vAt = position.xy; vBright = aWay.w; vSide = aFrom.x; vWhere = place; gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: `uniform vec3 left, right; uniform float now; varying vec2 vAt; varying float vBright, vSide; varying vec3 vWhere; ${NOISE}
      void main() {
        float body = exp(-vAt.x * vAt.x * 5.0) * smoothstep(1.0, 0.7, abs(vAt.x)), far_ = (1.0 - vAt.y) * (1.0 - vAt.y) + 0.03;
        float smoke = 0.35 + 1.1 * cloud(vWhere.xy * 0.9 + vec2(now * 0.25, vWhere.z));
        gl_FragColor = vec4(mix(left, right, step(0.0, vSide)) * body * far_ * smoke * vBright * smoothstep(-0.2, 0.6, vWhere.y), 0.0);
      }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2.4;
  parent.add(mesh);
  const direction = new THREE.Vector3();

  return {
    show(t, beat, colours, {strength, snare}) {
      for (let number = 0; number < count; number += 1) {
        const side = (number - (count - 1) / 2) / count, swing = Math.sin((beat * Math.PI) / 8 + number * 0.9);
        direction.set(side * 0.9 + swing * 0.42, -1, 0.35 + 0.35 * Math.cos((beat * Math.PI) / 16 + number * 1.7)).normalize();
        way.setXYZW(number, direction.x, direction.y, direction.z, strength * (0.22 + (Math.floor(beat * 2) % count === number || (Math.floor(beat * 2) + 5) % count === number ? 0.5 : 0) + snare * 0.45));
      }
      way.needsUpdate = true;
      uniforms.left.value.setRGB(...colours.left);
      uniforms.right.value.setRGB(...colours.right);
      uniforms.now.value = t;
    },
  };
}

const RINGS = 5;                   // the rings of the last kicks that are still seen

// The black wet floor over the mirror images, with a ring of light that runs out from her shoes on each kick, and the haze behind the tubes
function buildFloor(parent) {
  const uniforms = {ringList: {value: Array.from({length: RINGS}, () => new THREE.Vector2(9, 0))}, colour: {value: new THREE.Color()}, haze: {value: new THREE.Color()}, now: {value: 0}, middle: {value: new THREE.Vector2()}};
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec3 vWhere; void main() { vWhere = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec2 ringList[${RINGS}], middle; uniform vec3 colour, haze; varying vec3 vWhere; ${NOISE}
      void main() {
        // far off the wet spots are smaller than a pixel, and give way to their average
        float wet = mix(cloud(vWhere.xz * 0.8), 0.5, smoothstep(0.15, 0.6, fwidth(vWhere.z))), away = length(vWhere.xz - middle), fine = fwidth(away);
        vec3 light = haze * 0.22 * exp(-away * 0.12);
        for (int n = 0; n < ${RINGS}; n++) {
          float reach = away - ringList[n].x * 5.5, wide = 0.05 + ringList[n].x * 0.22 + fine;
          light += colour * ringList[n].y * exp(-reach * reach / (wide * wide)) * exp(-ringList[n].x * 3.2) * (0.35 + 0.9 * wet);
        }
        float dark = mix(0.90, 0.42, smoothstep(0.32, 0.68, wet));
        gl_FragColor = vec4(light, dark);
      }`}));
  floor.renderOrder = 2;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 34).translate(0, 8, -17), new THREE.ShaderMaterial({...ADDED, uniforms,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 haze; uniform float now; varying vec2 vAt; ${NOISE}
      void main() {
        float smoke = cloud(vAt * vec2(0.16, 0.24) + vec2(now * 0.05, -now * 0.03));
        gl_FragColor = vec4(haze * smoke * smoke * 2.6 * exp(-max(0.0, vAt.y) * 0.14) * smoothstep(-1.5, 0.5, vAt.y), 0.0);
      }`}));
  back.renderOrder = -1;
  parent.add(floor, back);

  return {
    show(song, t, colours, {strength, place = [0, 0]}) {
      const last = song.kicks.findLastIndex((kick) => kick.t <= t);
      uniforms.ringList.value.forEach((ring, number) => {
        const kick = song.kicks[last - number];
        ring.set(kick ? Math.min(t - kick.t, 9) : 9, kick ? kick.s * strength : 0);
      });
      uniforms.colour.value.setRGB(...colours.high.map((value, part) => value * 0.5 + colours.left[part] * 0.4));
      uniforms.haze.value.setRGB(...colours.haze.map((value) => value * (0.5 + strength)));
      uniforms.now.value = t;
      uniforms.middle.value.set(...place);
    },
  };
}

// The artist's name, small on the floor in the last seconds
function buildName(parent) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 256}), pen = canvas.getContext("2d");
  pen.font = "600 150px Helvetica, Arial, sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "#fff";
  pen.letterSpacing = "30px";
  pen.fillText("PJ ABSI", 527, 132);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375).rotateX(-Math.PI / 2).translate(0, 0.004, 0.95), new THREE.MeshBasicMaterial({map: texture, transparent: true, depthWrite: false, opacity: 0}));
  mesh.renderOrder = 2.6;
  parent.add(mesh);

  return mesh;
}

// ---- what is danced ----

// Each part begins on a lift of the song. Its shots last 8 beats, or their own `beats`, and come one after the other; `lay` says who dances where, `eye` where the camera is.
// In both: `beat` counts from the part's first beat, `inShot` from the shot's, `share` runs from 0 to 1 through the shot.
const one = (own) => [{x: 0, z: 0, ...own}];
const row = (count, gap, own = () => ({})) => Array.from({length: count}, (_, number) => ({x: (number - (count - 1) / 2) * gap, z: -Math.abs(number - (count - 1) / 2) * 0.45, ...own(number)}));
// Older pictures of her that stay in the air as light, the oldest the weakest
const trail = (count, step, colours, own = {}) => Array.from({length: count}, (_, number) => {
  const age = count - number, colour = age % 2 ? colours.left : colours.right;
  return {x: 0, z: -0.02 * age, late: age * step, body: 0, rim: 0, ghost: 0.5 * (1 - (age - 1) / count), ghostColour: colour, mirror: 0.15, ...own};
});

// She stands behind the hall as a giant made of light, taller than the tubes, and dances what the others dance
const giant = (colours, own) => ({x: 0, z: -11, high: 7.4, lift: 0.1, body: 1.3, rim: 0.8, ghost: 1.3, ghostColour: colours.high, mirror: 0.12, ...own});

const EYES = {
  far: ({share, isTall}) => ({away: mix(7.4, 6.6, share) * (isTall ? 0.95 : 1), high: 1.15, look: 1.05, turn: mix(-0.10, 0.10, share)}),
  whole: ({share, isTall}) => ({away: mix(4.7, 4.3, share) * (isTall ? 1.12 : 1), high: 1.0, look: 0.98, turn: mix(0.14, -0.06, share)}),
  near: ({share, isTall}) => ({away: mix(2.7, 2.45, share) * (isTall ? 1.1 : 1), high: 1.35, look: 1.30, turn: mix(-0.12, 0.06, share)}),
  low: ({share, isTall}) => ({away: mix(4.5, 3.9, share) * (isTall ? 1.2 : 1), high: 0.28, look: 1.05, turn: mix(-0.2, 0.05, share)}),
  round: ({share, isTall}) => ({away: isTall ? 4.8 : 4.4, high: mix(0.7, 1.7, share), look: 0.98, turn: mix(-0.55, 0.55, share)}),
  wide: ({share, isTall}) => ({away: mix(7.0, 6.2, share) * (isTall ? 1.05 : 1), high: mix(0.9, 1.5, share), look: 1.0, turn: mix(0.12, -0.12, share)}),
  rise: ({share, isTall}) => ({away: mix(5.5, 9.5, share) * (isTall ? 1.05 : 1), high: mix(1.2, 4.6, smooth(0, 1, share)), look: mix(1.0, 0.2, share), turn: mix(-0.15, 0.2, share)}),
};

const PART_LIST = [
  {at: 0, colours: "ice", lights: 0.35, shots: [
    {eye: "far", lay: () => one({move: "sway", body: 0.05, rim: 0.9})},
    {eye: "whole", lay: () => one({move: "sway", body: 0.12, rim: 1.1})}]},
  {at: 7.41, colours: "ice", lights: 0.5, shots: [
    {eye: "whole", lay: () => one({move: "open", body: 0.7})},
    {eye: "low", lay: () => one({move: "hips", body: 0.7})}]},
  {at: 14.79, colours: "acid", lights: 0.6, shots: [
    {eye: "near", lay: () => one({move: "throw"})},
    {eye: "round", lay: () => one({move: "wide"})}]},
  {at: 22.18, colours: "acid", lights: 0.7, shots: [
    {eye: "whole", lay: ({colours}) => [...trail(5, 0.16, colours, {move: "duck"}), ...one({move: "duck"})]},
    {eye: "whole", lay: ({colours}) => [...trail(7, 0.22, colours, {move: "kick"}), ...one({move: "kick"})]}]},
  {at: 29.56, colours: "rose", lights: 1.15, shots: [      // great moment 1: five who dance one beat apart
    {eye: "wide", lay: ({isTall}) => row(5, isTall ? 0.62 : 1.45, (number) => ({move: "wide", late: Math.abs(number - 2)}))},
    {eye: "whole", lay: ({colours}) => [...trail(6, 0.2, colours, {move: "swing"}), ...one({move: "swing"})]},
    {eye: "low", lay: ({isTall}) => row(3, isTall ? 0.8 : 1.5, (number) => ({move: "reach", isTurned: number % 2 === 1}))},
    {eye: "wide", lay: ({isTall}) => row(5, isTall ? 0.62 : 1.45, (number) => ({move: "throw", late: number * 0.25, isTurned: number > 2}))}]},
  {at: 44.33, colours: "white", lights: 0.3, shots: [      // great moment 2: time nearly stands still, and she is made of sparks
    {eye: "round", lay: () => one({move: "wide", pace: 0.25, isSoft: true, body: 0, rim: 0.1, sparks: 1})},
    {eye: "whole", lay: () => one({move: "kick", pace: 0.5, isSoft: true, body: 0, rim: 0.12, sparks: 1})},
    {eye: "round", lay: ({share}) => one({move: "wide", pace: 0.25, isSoft: true, body: share * 0.5, rim: 0.15 + share * 0.5, sparks: 1})},
    {eye: "whole", lay: ({share, colours}) => [...trail(6, 0.35, colours, {move: "wide", pace: 0.5, ghost: 0.12}), ...one({move: "wide", pace: 0.5, isSoft: true, body: 0.5 + share * 0.4, rim: 0.35 + share * 0.3, sparks: 0.6 * (1 - share)})]}]},
  {at: 59.1, colours: "acid", lights: 1.2, shots: [
    {eye: "whole", lay: ({isTall}) => row(2, isTall ? 0.85 : 1.7, (number) => ({move: "kick", isTurned: number === 1}))},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.13, colours, {move: "fold"}), ...one({move: "fold"})]},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.13, colours, {move: "throw"}), ...one({move: "throw"})]},
    {eye: "wide", lay: ({isTall}) => row(7, isTall ? 0.5 : 1.25, (number) => ({move: "reach", isTurned: number % 2 === 1}))},
    {eye: "low", lay: ({colours}) => [...trail(6, 0.25, colours, {move: "swing", isTurned: true}), ...one({move: "swing", isTurned: true})]}]},
  {at: 74.79, colours: "rose", lights: 1.25, shots: [
    {eye: "wide", lay: ({beat, colours}) => [giant(colours, {move: "wide"}), ...buildCircle(8, 2.3, beat, () => ({move: "wide"}))]},
    {eye: "whole", beats: 4, lay: ({colours}) => [...trail(8, 0.18, colours, {move: "throw"}), ...one({move: "throw"})]},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.18, colours, {move: "throw", isTurned: true}), ...one({move: "throw", isTurned: true})]},
    {eye: "rise", lay: ({beat}) => buildCircle(12, 3.0, beat, (number) => ({move: "swing", late: (number % 4) * 0.5}))},
    {eye: "low", lay: ({colours}) => [...trail(6, 0.3, colours, {move: "kick", isTurned: true}), ...one({move: "kick", isTurned: true})]}]},
  {at: 88.65, colours: "ice", lights: 0.35, shots: [
    {eye: "near", lay: () => one({move: "cross", body: 0.6, rim: 1.1})},
    {eye: "whole", lay: () => one({move: "hips", pace: 0.5, isSoft: true, body: 0.45, rim: 1.1})},
    {eye: "round", lay: ({colours}) => [...trail(5, 0.3, colours, {move: "head"}), ...one({move: "head", body: 0.7})]},
    {eye: "low", lay: () => one({move: "groove", body: 0.9})}]},
  {at: 103.41, colours: "fire", lights: 1.25, shots: [
    {eye: "low", lay: ({colours}) => [...trail(10, 0.18, colours, {move: "swing"}), ...one({move: "swing"})]},
    {eye: "wide", lay: ({isTall}) => row(5, isTall ? 0.62 : 1.45, (number) => ({move: "kick", late: Math.abs(number - 2) * 0.5, isTurned: number > 2}))},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.13, colours, {move: "throw", isTurned: true}), ...one({move: "throw", isTurned: true})]},
    {eye: "low", beats: 4, lay: ({isTall}) => row(3, isTall ? 0.8 : 1.5, (number) => ({move: "throw", isTurned: number === 2}))},
    {eye: "whole", lay: ({isTall}) => row(3, isTall ? 0.8 : 1.5, () => ({move: "whip"}))}]},
  {at: 118.17, colours: "white", lights: 0.4, shots: [     // with every four beats one more of her steps in
    {eye: "whole", lay: ({beat, isTall}) => stepIn(beat, isTall)}, {eye: "whole", lay: ({beat, isTall}) => stepIn(beat, isTall)},
    {eye: "wide", lay: ({beat, isTall}) => stepIn(beat, isTall)}, {eye: "wide", lay: ({beat, isTall}) => stepIn(beat, isTall)}]},
  {at: 132.95, colours: "fire", lights: 1.4, shots: [      // great moment 3: the crowd
    {eye: "rise", lay: ({isTall}) => buildCrowd(isTall, () => ({move: "wide"}))},
    {eye: "low", lay: ({isTall}) => buildCrowd(isTall, () => ({move: "kick"}))},
    {eye: "whole", beats: 4, lay: ({colours}) => [...trail(10, 0.2, colours, {move: "reach"}), ...one({move: "reach"})]},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.13, colours, {move: "throw"}), ...one({move: "throw"})]},
    {eye: "wide", lay: ({isTall, colours}) => [giant(colours, {move: "wide"}), ...buildCrowd(isTall, (rank) => ({move: "wide", late: rank * 0.5}))]}]},
  {at: 151.2, colours: "rose", lights: 1.4, shots: [
    {eye: "wide", lay: ({isTall, colours}) => [giant(colours, {move: "reach", high: 6.2}), ...buildCrowd(isTall, (rank, file) => ({move: "reach", isTurned: (rank + file) % 2 === 1}))]},
    {eye: "rise", lay: ({beat}) => buildCircle(16, 3.4, beat, () => ({move: "swing"}))},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.13, colours, {move: "fold", isTurned: true}), ...one({move: "fold", isTurned: true})]},
    {eye: "low", beats: 4, lay: ({isTall}) => row(3, isTall ? 0.8 : 1.5, () => ({move: "whip"}))},
    {eye: "low", lay: ({isTall}) => buildCrowd(isTall, () => ({move: "kick"}))},
    {eye: "wide", lay: ({isTall, colours}) => [giant(colours, {move: "wide"}), ...buildCrowd(isTall, () => ({move: "wide"}))]}]},
  {at: 169.4, colours: "ice", lights: 0.25, shots: [
    {eye: "whole", lay: ({beat}) => one({move: "sway", pace: 0.5, isSoft: true, body: 0.06, rim: 1.0 * (1 - smooth(6, 11, beat))})}]},
];

// A circle of dancers round the middle of the hall, which turns by a quarter each four beats
function buildCircle(count, radius, beat, own) {
  const turn = (beat / 16) * Math.PI;

  return Array.from({length: count}, (_, number) => {
    const at = turn + (number / count) * Math.PI * 2;
    return {x: Math.sin(at) * radius, z: Math.cos(at) * radius * 0.8 - 1.6, ...own(number)};
  });
}

// One in the middle, then one more beside or behind her with each four beats; each new one comes as sparks
function stepIn(beat, isTall) {
  const placeList = [[0, 0], [-1, -0.5], [1, -0.5], [-2, -1.1], [2, -1.1], [-0.5, -1.5], [0.5, -1.5], [-1.5, -1.9], [1.5, -1.9]], gap = isTall ? 0.62 : 1.4;

  return placeList.map(([x, z], number) => {
    const age = beat - number * 4;
    return {x: x * gap, z, move: "small", body: number ? smooth(0.5, 3, age) * 0.9 : 0.75, rim: number ? smooth(0, 2, age) : 1, sparks: number ? smooth(0, 0.4, age) * (1 - smooth(1.5, 4, age)) : 0,
            whole: number ? smooth(0, 0.5, age) : 1, isTurned: number % 2 === 1};
  });
}

// Rows of dancers that fill the hall up to the tubes
function buildCrowd(isTall, own) {
  const list = [], countList = isTall ? [3, 4, 5, 6, 7, 8] : [5, 6, 7, 8, 9, 10], gap = isTall ? 0.78 : 1.35;
  countList.forEach((count, rank) => {
    for (let file = 0; file < count; file += 1) list.push({x: (file - (count - 1) / 2) * gap, z: 0.4 - rank * 0.95, body: 1 - rank * 0.09, ...own(rank, file)});
  });

  return list;
}

// The shot of a part that is seen `beat` beats after its start, and how far it has come; after the last one the first comes again
function findShot(shotList, beat) {
  const longList = shotList.map((shot) => shot.beats ?? 8);
  let left = beat % longList.reduce((sum, long) => sum + long, 0);
  const number = longList.findIndex((long) => (left -= long) < 0);

  return {shot: shotList[number], share: 1 + left / longList[number]};
}

export async function buildClapcrowd({renderer, song}) {
  const stage = buildStage(renderer, {fov: 35, glow: 0.24, glowRadius: 0.4, glowFrom: 0.85, tallWider: 1});
  const danceDict = await loadDances("clapcrowd", SCENE_DICT);
  const tubes = buildTubes(stage.scene), beams = buildBeams(stage.scene), floor = buildFloor(stage.scene), name = buildName(stage.scene);
  const dancerList = Array.from({length: DANCERS}, () => buildDancer(stage.scene));
  const beatList = song.buildPulse().map((beat) => beat.t);
  // each part begins on the beat nearest to its second
  const partList = PART_LIST.map((part) => ({...part, beat: beatList.reduce((best, t, number) => (Math.abs(t - part.at) < Math.abs(beatList[best] - part.at) ? number : best), 0)}));
  const {isTall} = stage;

  const draw = (t, now) => {
    const beat = findBeatShare(beatList, t), part = partList[Math.max(0, partList.findLastIndex((entry) => entry.beat <= beat))], inPart = beat - part.beat;
    const {shot, share} = findShot(part.shots, inPart), colours = COLOUR_DICT[part.colours];
    const kick = now.kick, isEnd = part === partList.at(-1), dark = isEnd ? 1 - smooth(2, 12, inPart) : 1;

    // the camera: it comes a little closer on each kick
    const view = EYES[shot.eye]({share, isTall}), away = view.away * (1 - 0.018 * kick * part.lights);
    stage.camera.position.set(Math.sin(view.turn) * away, view.high, Math.cos(view.turn) * away);
    stage.camera.lookAt(0, view.look, 0);

    // who dances; those in front are drawn last
    const danceList = shot.lay({beat: inPart, share, isTall, colours}).map((entry) => ({...entry, deep: Math.hypot(entry.x - stage.camera.position.x, entry.z - stage.camera.position.z)}))
      .sort((first, second) => second.deep - first.deep).slice(-DANCERS);
    dancerList.forEach((dancer, number) => {
      const entry = danceList[number];
      if (!entry) return dancer.hide();
      const {move, late = 0, pace = 1, body = 1, rim = 1, ...own} = entry, step = MOVE_DICT[move];
      return dancer.show({clip: danceDict[step.clip], second: findMoveTime(step, inPart * pace - late * pace), high: step.high ?? FRAME_HIGH, foot: step.foot ?? FOOT, left: colours.left, right: colours.right, top: colours.top,
                          body: body * (0.72 + 0.4 * kick * part.lights) * dark, rim: rim * (0.5 + 0.2 * part.lights + 0.35 * kick) * (isEnd ? 1 : dark), seed: t, eye: stage.camera.position, ...own});
    });

    tubes.show(song, t, colours, {strength: part.lights * dark, clap: now.snare * 0.6, away: isEnd ? smooth(0, 9, inPart) : 0});
    beams.show(t, beat, colours, {strength: Math.max(0, part.lights - 0.35) * dark, snare: now.snare});
    floor.show(song, t, colours, {strength: (0.35 + part.lights * 0.8) * dark});
    name.material.opacity = isEnd ? smooth(3, 6, inPart) * 0.8 : 0;
    stage.render(t, part.lights > 1 ? kick * 0.35 : 0);
  };

  return {draw, facts: () => ({beats: beatList.length, parts: partList.map((part) => `${part.at}:${part.beat}:${beatList[part.beat].toFixed(2)}`).join(" ")})};
}
