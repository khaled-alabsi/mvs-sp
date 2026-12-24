// The glass of the neon: bent tubes merged into one mesh, grey and dusty when dark, a burning gas when lit, and the drawings the signs show.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

export const TINTS = {red: 0xff2a20, blue: 0x2a7dff, green: 0x2dff7a, pink: 0xff3ca8, amber: 0xffa022, ice: 0x6fd0ff, violet: 0x9a50ff};

// One bent tube through `points` (arrays or vectors). `id` is the sign it belongs to, `along` a number the shader may switch it off by
export function buildTube(points, radius, tint, {id = 0, along = 0, sharp = false, closed = false, detail = 1} = {}) {
  const list = points.map((point) => (Array.isArray(point) ? new THREE.Vector3(point[0], point[1], point[2] ?? 0) : point.clone()));
  const curve = new THREE.CatmullRomCurve3(list, closed, "catmullrom", sharp ? 0.08 : 0.5);
  const geometry = new THREE.TubeGeometry(curve, Math.max(6, Math.round(list.length * (sharp ? 8 : 6) * detail)), radius, detail < 1 ? 4 : 6, closed);
  const count = geometry.attributes.position.count, colour = new THREE.Color(tint);
  const tintList = new Float32Array(count * 3), dataList = new Float32Array(count * 3);
  for (let n = 0; n < count; n += 1) {
    tintList.set([colour.r, colour.g, colour.b], n * 3);
    const share = geometry.attributes.uv.getX(n);
    dataList.set([closed ? 1 : Math.min(share, 1 - share) * curve.getLength(), id, typeof along === "function" ? along(geometry.attributes.position, n) : along], n * 3);
  }
  geometry.setAttribute("aTint", new THREE.BufferAttribute(tintList, 3));
  geometry.setAttribute("aData", new THREE.BufferAttribute(dataList, 3));    // from the nearer end, the sign, along
  geometry.deleteAttribute("uv");
  return geometry;
}

export const mergeTubes = (list) => mergeGeometries(list, false);

// `state`: a texture with one texel a sign, its alpha the power. Without it the whole mesh takes `power`; `cut` switches off what lies below it
export function buildGlassMaterial({state = null, signs = 1, mirror = false} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {state: {value: state}, signs: {value: signs}, power: {value: 1}, cut: {value: -1e9}, time: {value: 0}, shift: {value: new THREE.Color(1, 1, 1)}, shiftShare: {value: 0},
      fade: {value: 1}, haze: {value: new THREE.Color(0x000000)}, hazy: {value: 0}},
    defines: {...(state ? {BY_SIGN: ""} : {}), ...(mirror ? {MIRROR: ""} : {})},
    transparent: mirror, depthWrite: !mirror, blending: mirror ? THREE.AdditiveBlending : THREE.NormalBlending, side: mirror ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: `attribute vec3 aTint, aData; varying vec3 vTint, vData, vNormal_, vLook, vWorld;
      uniform float time;
      void main() {
        vTint = aTint; vData = aData;
        vec4 world = modelMatrix * instanceOr(vec4(position, 1.0));
        #ifdef MIRROR
          world.x += sin(world.y * 2.3 + time * 3.0) * 0.12 * min(-world.y, 3.0);
        #endif
        vWorld = world.xyz;
        vec4 seen = viewMatrix * world;
        vNormal_ = normalize(normalMatrix * instanceTurn(normal)); vLook = -seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`.replace("void main() {", `
      vec4 instanceOr(vec4 p) {
        #ifdef USE_INSTANCING
          return instanceMatrix * p;
        #else
          return p;
        #endif
      }
      vec3 instanceTurn(vec3 n) {
        #ifdef USE_INSTANCING
          return mat3(instanceMatrix) * n;
        #else
          return n;
        #endif
      }
      void main() {`),
    fragmentShader: `uniform sampler2D state; uniform float signs, power, cut, time, shiftShare, fade, hazy; uniform vec3 shift, haze;
      varying vec3 vTint, vData, vNormal_, vLook, vWorld;
      void main() {
        #ifdef BY_SIGN
          vec4 own = texture2D(state, vec2((vData.y + 0.5) / signs, 0.5));
          if (own.r > 0.5) discard;                             // the sign has blown
          float lit = own.a * power; vec3 tint = vTint;
        #else
          float lit = vData.z >= cut ? power : 0.0; vec3 tint = mix(vTint, shift, shiftShare);
        #endif
        float facing = clamp(abs(dot(normalize(vNormal_), normalize(vLook))), 0.0, 1.0);
        float rim = pow(1.0 - facing, 3.0);
        vec3 off = vec3(0.07, 0.09, 0.13) * (0.5 + facing) + vec3(0.3, 0.4, 0.58) * rim * 0.55;
        float gas = 0.9 + 0.1 * sin(vData.x * 7.0 - time * 17.0 + vData.y);
        float ends = smoothstep(0.0, 0.28, vData.x);
        vec3 on = (tint * (0.55 + 1.5 * facing) + vec3(1.0) * pow(facing, 5.0) * 0.45) * gas * (0.25 + 0.75 * ends);
        vec3 colour = mix(off, on, clamp(lit, 0.0, 1.0)) + on * max(lit - 1.0, 0.0);
        #ifdef MIRROR
          float wave = 0.55 + 0.45 * sin(vWorld.z * 2.1 + sin(vWorld.x * 1.3 + time) * 2.0) * sin(vWorld.x * 1.7 - time * 0.7);
          colour = on * lit * 1.1 * wave * smoothstep(-34.0, -1.0, vWorld.y)    // the half-clear ground lies over it and takes most of it
            * (1.0 - smoothstep(55.0, 85.0, length(vLook)));    // and no image of what a hill hides on the far side of the valley
        #endif
        // air between the near, the middle and the far
        colour = mix(colour, haze, hazy * smoothstep(45.0, 220.0, length(vLook)));
        gl_FragColor = vec4(colour * fade, 1.0);
      }`,
  });
}

// ---------- the drawings, each in a square from -5 to 5: a list of {points, tint, sharp, closed} ----------
const ring = (cx, cy, rx, ry = rx, from = 0, to = Math.PI * 2, steps = 14) =>
  Array.from({length: steps + 1}, (_, n) => [cx + Math.cos(from + (to - from) * n / steps) * rx, cy + Math.sin(from + (to - from) * n / steps) * ry]);
const path = (points, tint, sharp = false, closed = false) => ({points, tint, sharp, closed});

export const DRAWINGS = {
  bird: (a, b) => [path([[-4.6, 1.2], [-2.8, 2.9], [-1.2, 1.6], [-0.2, 0.1], [0.8, 1.9], [2.6, 3.5], [4.6, 2.4]], a),
    path([[-3.4, -0.6], [-1.4, 0.2], [-0.2, 0.1], [1.4, -0.4], [2.4, 0.2], [3.4, 0.4], [4.3, -0.1], [3.2, -0.5], [2.4, -1.2], [0.4, -1.7], [-1.6, -1.2], [-3.4, -0.6], [-4.7, -1.9], [-3.2, -1.6]], b),
    path(ring(2.7, -0.1, 0.18), a, false, true)],
  palm: (a, b) => [path([[-0.3, -4.6], [0.3, -2], [0.1, 0.4], [-0.7, 2.2]], b), path([[0.5, -4.6], [1.1, -2], [0.9, 0.4], [-0.1, 2.2]], b),
    ...[[-4.6, 1.2, -2.8, 3.6], [-3.6, 4.4, -2.2, 4.4], [1.4, 4.8, -0.2, 4.4], [3.6, 3.4, 1.4, 4.0], [3.2, 0.8, 1.8, 2.8]].map(([x, y, mx, my]) => path([[-0.4, 2.3], [mx, my], [x, y]], a))],
  star: (a, b) => [path(Array.from({length: 11}, (_, n) => { const r = n % 2 ? 1.8 : 4.5, w = Math.PI / 2 + n * Math.PI / 5; return [Math.cos(w) * r, Math.sin(w) * r]; }), a, true),
    path(ring(0, 0, 0.85), b, false, true)],
  waves: (a, b) => [2.2, 0, -2.2].map((y, row) => path(Array.from({length: 17}, (_, n) => [-4.6 + n * 0.575, y + Math.sin(n * 0.8 + row * 1.3) * 0.75]), row === 1 ? b : a)),
  dice: (a, b) => [path([[-4, -2.6], [0.4, -2.6], [0.4, 1.8], [-4, 1.8], [-4, -2.6]], a, true), path([[-4, 1.8], [-2.4, 3.4], [2, 3.4], [0.4, 1.8]], a, true), path([[2, 3.4], [2, -1], [0.4, -2.6]], a, true),
    ...[[-2.9, 0.7], [-1.8, -0.4], [-0.7, -1.5], [-0.8, 2.6]].map(([x, y]) => path(ring(x, y, 0.34), b, false, true))],
  comet: (a, b) => [path(ring(2.4, 2, 1.5), a, false, true), path([[1.2, 3], [-1, 1.8], [-4.6, -0.6]], b), path([[1.4, 1], [-1, -0.8], [-4, -3.6]], b), path([[2.4, 0.4], [0.4, -2], [-1.8, -4.4]], a)],
  guitar: (a, b) => [path([[-0.4, 0.9], [-1.7, 0.6], [-2.2, -0.4], [-1.5, -1.3], [-2.9, -2.4], [-2.7, -3.9], [-1, -4.6], [0.9, -4.3], [1.9, -3], [1.3, -1.8], [2, -0.6], [1.4, 0.6], [0.4, 0.9]], a),
    path([[-0.45, -1.4], [-0.45, 3.5], [-1, 3.9], [-0.7, 4.8], [0.7, 4.8], [1, 3.9], [0.45, 3.5], [0.45, -1.4]], b, true), path(ring(0, -2.4, 0.75), b, false, true)],
  moon: (a, b) => [path([...ring(0, 0, 4.2, 4.2, 1.1, 5.2, 18), ...ring(1.9, 0.1, 3.3, 3.5, 4.55, 1.73, 14), [Math.cos(1.1) * 4.2, Math.sin(1.1) * 4.2]], a),
    path([[2.6, 2.2], [2.9, 1.1], [4, 0.8], [2.9, 0.5], [2.6, -0.6], [2.3, 0.5], [1.2, 0.8], [2.3, 1.1], [2.6, 2.2]], b, true)],
  lips: (a, b) => [path([[-4.6, 0], [-2.6, 1.9], [-1.2, 2.3], [0, 1.4], [1.2, 2.3], [2.6, 1.9], [4.6, 0]], a), path([[-4.6, 0], [-2.2, -2.2], [0, -2.8], [2.2, -2.2], [4.6, 0]], a),
    path([[-4.4, 0], [-2, 0.3], [0, -0.1], [2, 0.3], [4.4, 0]], b)],
  wheel: (a, b) => [path(ring(0, 0, 4.5, 4.5, 0, Math.PI * 2, 24), a, false, true), path(ring(0, 0, 1, 1), b, false, true),
    ...Array.from({length: 5}, (_, n) => { const w = n * Math.PI * 0.4 + 0.3; return path([[Math.cos(w) * 1.3, Math.sin(w) * 1.3], [Math.cos(w + 0.25) * 2.7, Math.sin(w + 0.25) * 2.7], [Math.cos(w + 0.1) * 4.1, Math.sin(w + 0.1) * 4.1]], b); })],
};

// more drawings, so that no slope repeats itself; none has crossed bars
Object.assign(DRAWINGS, {
  fish: (a, b) => [path([[-4.6, 2.2], [-2.6, 0], [-0.5, 2], [2, 2.2], [4.6, 0], [2, -2.2], [-0.5, -2], [-2.6, 0], [-4.6, -2.2], [-4.6, 2.2]], a), path(ring(2.6, 0.5, 0.35), b, false, true), path([[0.8, 1.6], [0.2, 0], [0.8, -1.6]], b)],
  swan: (a, b) => [path([[-4.4, -0.5], [-3, -2.6], [0.5, -3], [2.6, -2], [2.2, 0], [1.2, 1.4], [1.6, 3], [3, 3.4], [4.4, 2.2]], a), path([[-4.4, -0.5], [-2, 0.6], [0.4, -0.2], [-1.6, -1.6]], a),
    path([[-4.6, -3.8], [-1.6, -3.4], [1.4, -4], [4.6, -3.4]], b)],
  sun: (a, b) => [path(ring(0, 0, 2.2), a, false, true), ...Array.from({length: 9}, (_, n) => { const w = n * Math.PI * 2 / 9 + 0.2; return path([[Math.cos(w) * 3, Math.sin(w) * 3], [Math.cos(w) * 4.8, Math.sin(w) * 4.8]], b); })],
  cherry: (a, b) => [path(ring(-2.2, -2.4, 1.8), a, false, true), path(ring(2.2, -3, 1.8), a, false, true), path([[-2.2, -0.6], [-0.6, 2.4], [1.4, 4.4]], b), path([[2.2, -1.2], [2, 2], [1.4, 4.4]], b), path([[1.4, 4.4], [3.4, 4.4], [4.4, 3], [2.6, 3], [1.4, 4.4]], b)],
  heart: (a, b) => [path([[0, -4.2], [-3.6, -0.8], [-4.4, 1.8], [-2.8, 3.6], [-0.8, 3], [0, 1.6], [0.8, 3], [2.8, 3.6], [4.4, 1.8], [3.6, -0.8], [0, -4.2]], a), path([[0, -2.4], [-2.2, 0], [-2.4, 1.6], [-1.2, 1.8]], b)],
  note: (a, b) => [path(ring(-2.4, -3, 1.5, 1.1), a, false, true), path(ring(2.6, -2, 1.5, 1.1), a, false, true), path([[-0.9, -3], [-0.9, 3.2], [4.1, 4.4], [4.1, -2]], b, true)],
  rocket: (a, b) => [path([[-1.4, -2.4], [-1.6, 1], [0, 4.8], [1.6, 1], [1.4, -2.4], [-1.4, -2.4]], a), path([[-1.4, -0.6], [-3.4, -3.2], [-1.4, -2.4]], b), path([[1.4, -0.6], [3.4, -3.2], [1.4, -2.4]], b), path(ring(0, 0.8, 0.8), b, false, true), path([[-0.8, -3], [0, -4.8], [0.8, -3]], a)],
  bolt: (a, b) => [path([[1.4, 4.8], [-2.6, 0], [0, 0.2], [-1.6, -4.8], [2.8, 0.8], [0.2, 0.8], [1.4, 4.8]], a, true), path([[-4.4, 2.6], [-3, 1.6]], b), path([[4.4, -2.4], [3, -1.4]], b)],
  umbrella: (a, b) => [path([[-4.6, 0.6], [-3.2, 3], [0, 4.4], [3.2, 3], [4.6, 0.6]], a), path([[-4.6, 0.6], [-3, 1.6], [-1.5, 0.6], [0, 1.6], [1.5, 0.6], [3, 1.6], [4.6, 0.6]], b), path([[0, 1.4], [0, -3.4], [-0.6, -4.4], [-1.6, -3.8]], a)],
  butterfly: (a, b) => [path([[0, 1.4], [-1.6, 3.8], [-4.4, 4], [-4.2, 1.2], [-2, 0], [-3.6, -1.8], [-2.8, -4], [-0.8, -3], [0, -1]], a), path([[0, 1.4], [1.6, 3.8], [4.4, 4], [4.2, 1.2], [2, 0], [3.6, -1.8], [2.8, -4], [0.8, -3], [0, -1]], a), path([[-1.4, 4.6], [0, 2], [1.4, 4.6]], b)],
  diamond: (a, b) => [path([[-4.4, 1.2], [-2.2, 3.6], [2.2, 3.6], [4.4, 1.2], [0, -4.4], [-4.4, 1.2], [4.4, 1.2]], a, true), path([[-2.2, 3.6], [-1.4, 1.2], [0, -4.4], [1.4, 1.2], [2.2, 3.6]], b, true)],
  flower: (a, b) => [path(Array.from({length: 49}, (_, n) => { const w = n / 48 * Math.PI * 2, r = 2.2 + 1.4 * Math.abs(Math.sin(w * 3)); return [Math.cos(w) * r, Math.sin(w) * r + 1]; }), a), path(ring(0, 1, 0.9), b, false, true), path([[0, -2], [0.3, -3.4], [0, -4.8]], b), path([[0.2, -3.6], [2, -2.8], [2.6, -3.6], [0.2, -4]], b)],
  mountain: (a, b) => [path([[-4.8, -3.4], [-1.6, 2.6], [0, 0], [1.8, 3.8], [4.8, -3.4]], a, true), path([[-2.6, 0.8], [-1.6, 1.4], [-0.8, 0.8]], b), path([[0.9, 2], [1.8, 2.6], [2.8, 1.8]], b), path(ring(-3, 3.4, 0.9), b, false, true)],
  balloon: (a, b) => [path(ring(0, 1.4, 3, 3.4), a, false, true), path(ring(0, 1.4, 1.3, 3.4), b, false, true), path([[-1.6, -1.4], [-0.8, -3.2], [0.8, -3.2], [1.6, -1.4]], b), path([[-0.8, -3.2], [-0.8, -4.6], [0.8, -4.6], [0.8, -3.2]], a, true)],
  spiral: (a, b) => [path(Array.from({length: 40}, (_, n) => { const w = n * 0.42, r = 0.4 + n * 0.11; return [Math.cos(w) * r, Math.sin(w) * r]; }), a), path(ring(3.6, 3.6, 0.7), b, false, true)],
  leaf: (a, b) => [path([[-3.6, -3.6], [-3.4, 0.6], [0, 3.6], [4.4, 4.4], [3.6, 0], [0.6, -3.4], [-3.6, -3.6]], a), path([[-4.6, -4.6], [-1, -1], [2.8, 2.8]], b), path([[-1, -1], [-1.2, 1.2]], b), path([[0.6, 0.6], [2.6, 0.4]], b)],
  planet: (a, b) => [path(ring(0, 0, 2.4), a, false, true), path(Array.from({length: 30}, (_, n) => { const w = n / 29 * Math.PI * 1.86 - 0.3, x = Math.cos(w) * 4.6, y = Math.sin(w) * 1.3; return [x * 0.92 - y * 0.38, x * 0.38 + y * 0.92]; }), b), path(ring(-3.4, 3.6, 0.4), b, false, true)],
  icecream: (a, b) => [path([[-2, 0], [0, -4.8], [2, 0]], a, true), path([[-2.6, 0], [-2.8, 1.8], [-1.2, 2.2], [-1, 3.8], [0.8, 4.2], [1.4, 2.6], [2.8, 2], [2.4, 0], [-2.6, 0]], b), path([[-1.2, -1.6], [1.2, -0.8]], b)],
  flame: (a, b) => [path([[0, -4.6], [-3, -2.6], [-3.2, 0.4], [-1.6, 2], [-1.6, 0.6], [-0.2, 1.8], [0.2, 4.8], [2.2, 2.4], [3.2, -0.6], [2.6, -3], [0, -4.6]], a), path([[0, -3.8], [-1.3, -2.4], [-0.8, -0.6], [0.2, -1.6], [1, 0], [1.6, -2.2], [0, -3.8]], b)],
  shell: (a, b) => [path([[-1.4, -3.6], [-4.6, 0.8], [-3.4, 3.2], [-1.4, 4], [0, 4.4], [1.4, 4], [3.4, 3.2], [4.6, 0.8], [1.4, -3.6], [-1.4, -3.6]], a), ...[-2.8, -1, 1, 2.8].map((x) => path([[x * 0.3, -3.2], [x, 2.8]], b))],
});

// One drawing as tubes, `size` across
export const drawingTubes = (name, size, tintA, tintB, more = {}) => DRAWINGS[name](tintA, tintB).map(({points, tint, sharp, closed}) =>
  buildTube((closed ? points.slice(0, -1) : points).map(([x, y]) => [x * size / 10, y * size / 10, 0]), more.radius ?? Math.max(0.07, size * 0.011), tint, {...more, sharp, closed}));
