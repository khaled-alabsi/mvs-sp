// The six places of the glass palace, the water, the tiled floor, the sky and the long wall of 64 windows that fill with light by the bands.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {HALL_GLSL, LIGHT, buildGlass, buildLead, buildPlates} from "./glassjaw-glass.js";

export const FLOOR = -2.6, WATER = 0, WALL = 36;                    // heights of floor and water, the radius of the window wall

// each place: the light it has, the floor it stands on, the colours its windows fill with
export const PLACES = {
  // each floor and water has one calm dark colour, so that the crocodile is the brightest thing on it
  palm: {top: 0x74b8ff, horizon: 0xffd9a0, ground: 0x1f5a48, sun: 0xfff0c0, to: [0.45, 0.55, 0.45], windows: 1, key: 0xfff2d0, fill: 0x9adcc8, floor: 0, floorA: 0x5a3626, floorB: 0x4a2c20, water: 0x2e2a1e, ramp: [0x19a866, 0xf2b41c, 0xf06a1c], iron: 0x2f5a48, wall: 0xc9a67a},
  gallery: {top: 0x3f86d8, horizon: 0xa8e6dc, ground: 0x0d4050, sun: 0xd8f6ff, to: [-0.5, 0.6, 0.3], windows: 0.9, key: 0xd4f4ff, fill: 0x2fb0b8, floor: 1, floorA: 0x143a70, floorB: 0x103060, water: 0x0a2a54, ramp: [0x1558d8, 0x16b8c8, 0xc8fff0], iron: 0x1d4a66, wall: 0x7fb9b6},
  mirrors: {top: 0x8a4a9a, horizon: 0xffc2b4, ground: 0x4a1830, sun: 0xffdcc0, to: [0.3, 0.45, 0.7], windows: 0.7, key: 0xffe0d0, fill: 0xd86a90, floor: 2, floorA: 0x541a30, floorB: 0x421226, water: 0x3a0e24, ramp: [0x8c2fc0, 0xe0264a, 0xffb050], iron: 0xb9822c, wall: 0xa84a62},
  dome: {top: 0x2f7ef0, horizon: 0xcfeaff, ground: 0x1c4a66, sun: 0xffffe8, to: [0.25, 0.85, 0.35], windows: 0.85, key: 0xfffaf0, fill: 0x70c8e8, floor: 3, floorA: 0x283a78, floorB: 0x1e2e62, water: 0x141e54, ramp: [0x2a66f0, 0x22c48a, 0xfff06a], iron: 0x35506a, wall: 0xdfe8ee},
  cellar: {top: 0x27538c, horizon: 0x4a86b0, ground: 0x0f2a40, sun: 0xffb85a, to: [-0.35, 0.5, 0.6], windows: 0.35, key: 0xffc070, fill: 0x3a7cc0, floor: 4, floorA: 0x223448, floorB: 0x1c2a3a, water: 0x0c2438, ramp: [0x1a58a8, 0xd86a18, 0xffd060], iron: 0xa0642c, wall: 0x9a5236},
  garden: {top: 0x4a64c0, horizon: 0xeaa0b0, ground: 0x546494, sun: 0xffd0a8, to: [-0.6, 0.35, 0.45], windows: 0, key: 0xf0d0c8, fill: 0x6c88d0, floor: 5, floorA: 0x6676ac, floorB: 0x56649a, water: null, ramp: [0x2a7ad8, 0xff9a30, 0xfff0a8], iron: 0x2c3658, wall: 0xc0b0cc},
};

const colour = (value) => new THREE.Color(value);
const solid = (value, rough = 0.55, metal = 0.25) => new THREE.MeshStandardMaterial({color: value, roughness: rough, metalness: metal});
const place = (geometry, x, y, z, turn = 0) => geometry.rotateY(turn).translate(x, y, z);
const ringAt = (radius, angle) => [Math.sin(angle) * radius, Math.cos(angle) * radius];      // angle 0 towards +z, pi at the back
const mesh = (parts, material) => { const made = new THREE.Mesh(mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part))), material); made.frustumCulled = false; return made; };

// a flat shape with a round head, its foot at y 0
function archShape(width, high) {
  const shape = new THREE.Shape(), r = width / 2;
  shape.moveTo(-r, 0);
  shape.lineTo(r, 0);
  shape.lineTo(r, high - r);
  shape.absarc(0, high - r, r, 0, Math.PI, false);
  shape.lineTo(-r, 0);
  return shape;
}
function archFrame(width, high, thick, depth) {
  const outer = archShape(width + thick * 2, high + thick);
  outer.holes.push(archShape(width, high));
  return new THREE.ExtrudeGeometry(outer, {depth, bevelEnabled: false, curveSegments: 10}).translate(0, 0, -depth / 2);
}
// a slender column with foot and head
function column(high, radius) {
  const points = [[0, 0], [radius * 1.9, 0], [radius * 1.9, 0.3], [radius * 1.25, 0.6], [radius, 1], [radius * 0.82, high - 1.1], [radius * 1.4, high - 0.7], [radius * 1.05, high - 0.4], [radius * 1.8, high - 0.2], [radius * 1.8, high], [0, high]];
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 12);
}
const tube = (points, radius, segments = 40, sides = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, radius, sides);

// panes of glass set upright in a place
function glazing(list, random, group, born = () => 0) {
  const glass = [], lead = [];
  for (const {at, turn, width, high, tints, along = 5, across = 3} of list) {
    const flat = (u, v) => {
      const top = high - width / 2, y = u * high;
      const half = y < top ? width / 2 : Math.sqrt(Math.max(0.02, (width / 2) ** 2 - (y - top) ** 2));
      return new THREE.Vector3((v - 0.5) * 2 * half, y, 0);
    };
    const made = buildPlates(flat, {along, across, random, born, closed: false, paint: () => colour(tints[Math.floor(random() * tints.length)]), raise: 0.03, inset: 0.08});
    glass.push(made.glass.rotateY(turn).translate(...at));
    lead.push(made.lead.rotateY(turn).translate(...at));
  }
  const make = (parts, material) => { const made = new THREE.Mesh(mergeGeometries(parts), material); made.frustumCulled = false; group.add(made); };
  make(glass, buildGlass());
  make(lead, buildLead());
}

// the light that falls through the crocodile: patches of its own colours on whatever lies near its body
const SPOTS = {value: Array.from({length: 8}, () => new THREE.Vector3(0, 0, 0))};
const THROWN_GLSL = `
uniform vec3 uSpots[8];
vec3 thrownBy(vec2 p, float time) {
  float near = 0.0;
  for (int n = 0; n < 8; n++) near = max(near, smoothstep(uSpots[n].z * 3.4 + 0.01, uSpots[n].z * 0.7, length(p - uSpots[n].xy)) * step(0.01, uSpots[n].z));
  if (near <= 0.0) return vec3(0.0);
  vec2 q = p * 0.85 + vec2(sin(p.y * 0.7 + time * 0.9), cos(p.x * 0.6 - time * 0.7)) * 0.7;
  vec2 cell = floor(q), f = fract(q); float best = 9.0, second = 9.0, pick = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 other = cell + vec2(x, y); float h = fract(sin(dot(other, vec2(127.1, 311.7))) * 43758.5453);
    float d = length(vec2(x, y) + vec2(h, fract(h * 17.0)) - f);
    if (d < best) { second = best; best = d; pick = fract(h * 31.0); } else second = min(second, d);
  }
  vec3 tint = pick < 0.35 ? vec3(0.1, 1.0, 0.35) : pick < 0.55 ? vec3(1.0, 0.7, 0.05) : pick < 0.72 ? vec3(0.1, 0.45, 1.0) : pick < 0.86 ? vec3(1.0, 0.1, 0.15) : vec3(0.7, 0.3, 1.0);
  return tint * smoothstep(0.03, 0.2, second - best) * near;
}
// how far a point is from the outline of the body, seen from above
float bodyFar(vec2 p) {
  float far = 99.0;
  for (int n = 0; n < 7; n++) {
    vec3 a = uSpots[n], b = uSpots[n + 1];
    if (a.z < 0.01) continue;
    if (b.z < 0.01) b = a;
    vec2 along = b.xy - a.xy; float u = clamp(dot(p - a.xy, along) / max(dot(along, along), 1e-4), 0.0, 1.0);
    far = min(far, length(p - a.xy - along * u) - mix(a.z, b.z, u));
  }
  return far;
}`;

// ---------- the floor ----------
function buildFloor() {
  const uniforms = {uKind: {value: 0}, uA: {value: colour(0x1fb4a4)}, uB: {value: colour(0xf4e3b4)}, uTime: LIGHT.uTime, uSunColour: LIGHT.uSunColour, uBeat: {value: 0}, uUnder: {value: 1}, uSpots: SPOTS};
  const material = new THREE.ShaderMaterial({uniforms,
    vertexShader: "varying vec3 vAt; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = position; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `uniform float uKind, uTime, uBeat, uUnder; uniform vec3 uA, uB, uSunColour; varying vec3 vAt;
      ${THROWN_GLSL}
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      float web(vec2 p) { vec2 q = p + vec2(soft(p * 0.7 + uTime * 0.35), soft(p * 0.7 + 9.0 - uTime * 0.3)) * 1.8;
        return pow(1.0 - abs(soft(q) * 2.0 - 1.0), 5.0) + pow(1.0 - abs(soft(q * 1.7 + 4.0) * 2.0 - 1.0), 7.0) * 0.6; }
      void main() {
        vec2 p = vAt.xz; float r = length(p), a = atan(p.y, p.x);
        vec3 base; float joint = 1.0;
        if (uKind < 4.5) {
          // rings of small tiles, their pattern another in each place
          float ring = floor(r / 1.7), count = max(6.0, floor(ring * 6.2832)), slot = floor((a / 6.2832 + 0.5) * count + ring * 0.5);
          float pick = chance(vec2(ring, slot));
          float pattern = uKind < 0.5 ? step(0.55, sin(a * 8.0) * sin(r * 0.55) + 0.55) : uKind < 1.5 ? step(0.5, fract((p.x + sin(p.y * 0.35) * 3.0) / 7.0))
            : uKind < 2.5 ? step(0.5, fract(floor(p.x / 3.6) * 0.5 + floor(p.y / 3.6) * 0.5) * 1.0 + 0.25) : uKind < 3.5 ? step(0.0, sin(a * 12.0 + r * 0.4)) * step(3.0, mod(r, 8.0)) : step(0.6, chance(floor(p / vec2(2.4, 1.1))));
          base = mix(uA, uB, pattern) * (0.9 + 0.18 * pick);
          joint = smoothstep(0.01, 0.05, fract(r / 1.7)) * smoothstep(0.01, 0.05, fract((a / 6.2832 + 0.5) * count + ring * 0.5));
        } else {
          base = mix(uA, uB, smoothstep(0.3, 0.75, soft(p * 0.14) * 0.7 + soft(p * 0.6) * 0.3));
          base += step(0.99, chance(floor(p * 7.0))) * 0.2 * (0.5 + 0.5 * sin(uTime * 3.0 + chance(floor(p * 7.0) + 3.0) * 30.0));
        }
        vec3 lit = base * (0.86 + 0.14 * joint);
        // where the sun falls through a window: slanted panes of light on about a sixth of the floor, coloured inside
        vec2 turned = vec2(p.x * 0.87 + p.y * 0.5, p.y * 0.87 - p.x * 0.5) / vec2(13.0, 17.0) + vec2(uTime * 0.004, 0.0);
        vec2 in_ = fract(turned) - 0.5;
        float sun = smoothstep(0.22, 0.19, abs(in_.x)) * smoothstep(0.29, 0.26, abs(in_.y)) * step(0.25, chance(floor(turned)));
        vec2 small = floor(vec2(in_.x * 7.0, in_.y * 9.0)); float tint = chance(small + floor(turned) * 7.0);
        vec3 thrown = tint < 0.3 ? vec3(0.5, 0.08, 0.06) : tint < 0.6 ? vec3(0.5, 0.32, 0.03) : tint < 0.8 ? vec3(0.05, 0.16, 0.5) : vec3(0.04, 0.34, 0.2);
        float bars = smoothstep(0.02, 0.1, abs(fract(in_.x * 7.0) - 0.0)) * smoothstep(0.02, 0.1, fract(in_.y * 9.0));
        lit += (thrown * 0.34 + base * 0.45) * sun * bars * (1.0 + 0.5 * uBeat) * (uKind > 4.5 ? 0.25 : 1.0);
        lit += uSunColour * pow(web(p * 0.42), 2.0) * (0.05 + 0.04 * uBeat) * uUnder * (0.4 + sun);
        // his shadow, and a little of the light that falls through him
        float far = bodyFar(p);
        lit *= 1.0 - 0.5 * smoothstep(1.8, 0.0, far);
        lit += thrownBy(p, uTime) * (0.14 + 0.1 * uBeat);
        gl_FragColor = vec4(mix(lit, uA * 0.75, smoothstep(28.0, 46.0, r) * 0.7), 1.0);
      }`});
  const floor = new THREE.Mesh(new THREE.CircleGeometry(110, 96).rotateX(-Math.PI / 2), material);
  floor.position.y = FLOOR;
  return {mesh: floor, uniforms};
}

// ---------- the water ----------
function buildWater() {
  // the water mirrors the windows only faintly, or it would be as gay as what stands on it
  const uniforms = {...LIGHT, uWindows: {value: 0.12}, uWater: {value: colour(0x1a9a80)}, uRing: {value: new THREE.Vector4(0, 0, 9, 0)}, uCalm: {value: 1}, uDeep: {value: 0}, uSpots: SPOTS, uEdge: {value: 35},
    // the places the head has been (x, z, seconds ago), the last four steps (the same), and the shaft of sun (x, z, strength)
    uWake: {value: Array.from({length: 12}, () => new THREE.Vector3(0, 0, -1))}, uStep: {value: Array.from({length: 4}, () => new THREE.Vector3(0, 0, -1))}, uShaft: {value: new THREE.Vector3()}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vAt, vHome; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vHome = position; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${HALL_GLSL}
      uniform vec3 uWater, uShaft; uniform vec3 uWake[12], uStep[4]; uniform vec4 uRing; uniform float uCalm, uDeep, uEdge; varying vec3 vAt, vHome;
      ${THROWN_GLSL}
      float foam;
      vec2 slope(vec2 p) {
        vec2 sum = vec2(0.0);
        for (int n = 0; n < 4; n++) { float k = float(n); vec2 way = vec2(cos(k * 2.3 + 0.4), sin(k * 2.3 + 0.4));
          sum += way * cos(dot(p, way) * (0.55 + k * 0.45) + uTime * (1.3 + k * 0.5) + sin(dot(p, way.yx) * 0.31) * 2.0) * (0.022 - k * 0.003); }
        sum *= uCalm;
        foam = 0.0;
        // rings from the last bite
        vec2 from = p - uRing.xy; float d = length(from) + 1e-3, age = uRing.z;
        sum += from / d * sin((d - age * 9.0) * 2.2) * exp(-abs(d - age * 9.0) * 0.5) * exp(-age * 1.3) * uRing.w;
        // the wake: each place the head has been throws a widening ring, and together they make its two arms
        float inside = bodyFar(p);
        for (int n = 0; n < 12; n++) {
          if (uWake[n].z < 0.0) continue;
          from = p - uWake[n].xy; d = length(from) + 1e-3;
          float off = d - 1.6 - uWake[n].z * 2.6, there = exp(-off * off * 3.0) * max(0.0, 1.0 - uWake[n].z / 3.2);
          sum += from / d * sin(off * 4.0) * there * 0.12;
          foam += there * 0.16 * smoothstep(0.1, 0.9, inside);
        }
        // two rings about every foot that has just been set down
        for (int n = 0; n < 4; n++) {
          if (uStep[n].z < 0.0) continue;
          from = p - uStep[n].xy; d = length(from) + 1e-3;
          for (int k = 0; k < 2; k++) {
            float off = d - 0.7 - uStep[n].z * 3.5 + float(k) * 1.1, there = exp(-off * off * 14.0) * exp(-uStep[n].z * 1.5);
            sum += from / d * off * there * 1.2;
            foam += there * 0.55;
          }
        }
        // the line where the water meets his sides
        foam += exp(-pow((inside - 0.2) * 3.5, 2.0)) * (0.5 + 0.2 * sin(p.x * 3.0 + p.y * 2.0 + uTime * 5.0));
        return sum;
      }
      void main() {
        vec2 s = slope(vHome.xz);
        vec3 normal = normalize(vec3(-s.x, 1.0, -s.y));
        vec3 look = normalize(vAt - cameraPosition);
        bool below = look.y > 0.0;
        if (below) normal.y = -normal.y;
        float facing = clamp(dot(-look, normal), 0.0, 1.0);
        float mirror = 0.1 + 0.8 * pow(1.0 - facing, 3.0);
        vec3 bent = reflect(look, normal);
        vec3 seen = min(hall(bent), vec3(0.72)) * 0.85;              // the sun's own image is laid on below, softly
        vec3 colour = below ? mix(uWater * 1.3 + hall(normalize(vec3(look.x, 0.6, look.z))) * 0.45, uWater, mirror) : mix(uWater, seen, mirror);
        // the tall windows stand mirrored in it, wavering, so that it is seen to be water from above as well
        vec2 lies = vec2((vHome.x + s.x * 26.0 + vHome.z * 0.25) / 11.0, (vHome.z + s.y * 26.0) / 19.0);
        vec2 in_ = fract(lies) - 0.5;
        float window_ = smoothstep(0.2, 0.17, abs(in_.x)) * smoothstep(0.4, 0.33, abs(in_.y)) * smoothstep(0.012, 0.035, abs(in_.x)) * smoothstep(0.02, 0.06, abs(fract(in_.y * 4.0) - 0.5));
        colour = mix(colour, uTop * 0.55 + uHorizon * 0.35, window_ * 0.15 * (1.0 - uDeep) * (below ? 0.0 : 1.0));
        // the sun in the water: soft at its edge and torn into pieces by the ripples
        float torn = smoothstep(-0.2, 0.7, sin(vHome.x * 3.1 + s.x * 90.0 + uTime * 2.3) * sin(vHome.z * 2.6 + s.y * 90.0 - uTime * 1.9) + 0.25);
        colour += uSunColour * pow(clamp(dot(bent, uSun), 0.0, 1.0), 60.0) * 0.5 * torn;
        float shaft = uShaft.z * exp(-dot(vHome.xz - uShaft.xy, vHome.xz - uShaft.xy) / 14.0);
        colour += vec3(0.9, 0.75, 0.4) * shaft * (0.1 + 0.2 * smoothstep(0.012, 0.03, length(s)));
        colour += vec3(0.75, 0.92, 1.0) * min(foam, 1.0) * (0.42 - 0.28 * uDeep);
        // nothing on the water burns out
        colour = min(colour, vec3(0.74));
        float alpha = clamp(0.56 + mirror * 0.6 + window_ * 0.12 + foam * 0.35, 0.0, 0.94);
        alpha = mix(alpha, 0.96, uDeep);
        alpha *= 1.0 - smoothstep(uEdge - 1.0, uEdge + 1.5, length(vHome.xz));
        gl_FragColor = vec4(colour, alpha);
      }`});
  const water = new THREE.Mesh(new THREE.CircleGeometry(70, 96).rotateX(-Math.PI / 2), material);
  water.position.y = WATER;
  return {mesh: water, uniforms};
}

// ---------- the wall of 64 windows ----------
function buildWall() {
  const COUNT = 64, FROM = Math.PI * 0.36, TO = Math.PI * 1.64, HIGH = 13, step = (TO - FROM) / COUNT, width = step * WALL * 0.78;
  const uniforms = {uTime: LIGHT.uTime, uLow: {value: colour(0x19a866)}, uMid: {value: colour(0xf2b41c)}, uHigh: {value: colour(0xf06a1c)}};
  const pane = new THREE.ShapeGeometry(archShape(width, HIGH), 10);
  const levels = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1);
  pane.setAttribute("aLevel", levels);
  pane.setAttribute("aNumber", new THREE.InstancedBufferAttribute(Float32Array.from({length: COUNT}, (_, n) => n), 1));
  const material = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: "attribute float aLevel, aNumber; varying vec2 vAt; varying float vLevel, vNumber; void main() { vAt = position.xy; vLevel = aLevel; vNumber = aNumber; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uTime; uniform vec3 uLow, uMid, uHigh; varying vec2 vAt; varying float vLevel, vNumber;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float high = vAt.y / ${HIGH.toFixed(1)};
        // tall pieces of glass, a row above a row
        vec2 lattice = vec2(vAt.x / ${width.toFixed(3)} + 0.5, high * 9.0);
        float joint = smoothstep(0.02, 0.09, fract(lattice.y)) * smoothstep(0.02, 0.07, abs(vAt.x));
        float pick = chance(floor(vec2(step(0.0, vAt.x), lattice.y)) + vNumber * 3.1);
        vec3 ramp = high < 0.45 ? mix(uLow, uMid, high / 0.45) : mix(uMid, uHigh, clamp((high - 0.45) / 0.4, 0.0, 1.0));
        float full = smoothstep(vLevel + 0.012, vLevel - 0.012, high);
        vec3 dim = mix(uLow, vec3(0.6, 0.72, 0.85), 0.55) * (0.3 + 0.14 * pick);
        vec3 glow = ramp * (0.8 + 0.35 * pick) + 0.03;
        vec3 colour = mix(dim, glow, full);
        colour += (ramp * 0.6 + 0.6) * exp(-abs(high - vLevel) * 70.0) * step(0.03, vLevel);
        gl_FragColor = vec4(colour * (0.25 + 0.75 * joint), 1.0);
      }`});
  const panes = new THREE.InstancedMesh(pane, material, COUNT);
  const frames = new THREE.InstancedMesh(archFrame(width, HIGH, step * WALL * 0.11, 0.5), solid(0x2f5a48, 0.45, 0.4), COUNT);
  const dummy = new THREE.Object3D();
  // the same 64 windows stand in another outline in each place: [x, z, y, turn, wide, high]
  const arc = (n, from, to, radius) => { const angle = from + (n + 0.5) * (to - from) / COUNT, [x, z] = ringAt(radius, angle); return {x, z, angle}; };
  const LAYOUTS = {
    // a glasshouse: its gables rise and fall
    palm: (n) => { const {x, z, angle} = arc(n, FROM, TO, WALL); return [x, z, -0.4, angle + Math.PI, 1, 0.55 + 0.5 * Math.abs(Math.sin((n + 0.5) / 16 * Math.PI))]; },
    // a long gallery: two straight walls running away
    gallery: (n) => { const side = n < 32 ? -1 : 1, k = n < 32 ? n : 63 - n; return [side * 31, -70 + k * 3.1, -0.4, -side * Math.PI / 2, 1.45, 0.75]; },
    // low under the tall mirrors
    mirrors: (n) => { const {x, z, angle} = arc(n, FROM, TO, WALL); return [x, z, -0.4, angle + Math.PI, 0.8, 0.4]; },
    // all round the foot of the dome
    dome: (n) => { const {x, z, angle} = arc(n, 0, Math.PI * 2, WALL); return [x, z, -0.4, angle + Math.PI, 1.6, 0.38]; },
    cellar: (n) => { const {x, z, angle} = arc(n, FROM, TO, WALL - 2); return [x, z, -0.4, angle + Math.PI, 0.95, 0.4]; },
    // the front of the palace, far off across the snow
    garden: (n) => [(n % 32 - 15.5) * 2.5, -52, n < 32 ? -1.6 : 7.4, 0, 1.15, n < 32 ? 0.62 : 0.3 + 0.3 * Math.exp(-(((n % 32) - 15.5) ** 2) / 60)],
  };
  const group = new THREE.Group();
  panes.frustumCulled = frames.frustumCulled = false;
  group.add(panes, frames);
  let laid = "";
  return {group, frames: frames.material, uniforms,
    arrange(name) {
      if (name === laid) return;
      laid = name;
      for (let n = 0; n < COUNT; n += 1) {
        const [x, z, y, turn, wide, high] = LAYOUTS[name](n);
        dummy.position.set(x, y, z);
        dummy.rotation.y = turn;
        dummy.scale.set(wide, high, 1);
        dummy.updateMatrix();
        panes.setMatrixAt(n, dummy.matrix);
        frames.setMatrixAt(n, dummy.matrix);
      }
      panes.instanceMatrix.needsUpdate = frames.instanceMatrix.needsUpdate = true;
    },
    show(level) { for (let n = 0; n < COUNT; n += 1) levels.array[n] = level(n / COUNT); levels.needsUpdate = true; }};
}

// ---------- the places ----------
// the ledge round the basin, where the basin is round
function surround(group, look) {
  const curb = new THREE.LatheGeometry([[36.2, -2.7], [36.2, 0.35], [36.9, 0.6], [38.6, 0.6], [38.8, -2.7]].map(([x, y]) => new THREE.Vector2(x, y)), 96);
  group.add(mesh([curb], solid(look.wall, 0.85, 0.05)));
}

// a palm frond: a rib with many narrow leaflets, running out along x
export function frondGeometries(random, long, rise, wide = 1) {
  const spot = (u) => new THREE.Vector3(u * long, Math.sin(u * 2.6) * rise * 2 - u * u * 2.2, 0);
  const parts = [tube([0, 0.25, 0.5, 0.75, 1].map((u) => spot(u).toArray()), 0.06, 12, 4)];
  for (let m = 1; m < 16; m += 1) for (const side of [1, -1]) {
    const u = m / 16, from = spot(u), tip = spot(Math.min(1.08, u + 0.14));
    tip.z = side * (1.5 * (1 - u * u) + 0.25) * wide;
    tip.y -= 0.5;
    const blade = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([...from.toArray(), ...spot(u + 0.05 * wide).toArray(), ...tip.toArray()], 3));
    blade.computeVertexNormals();
    blade.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(6).fill(0), 2));
    parts.push(blade);
  }
  return parts;
}
// the windows of the front half, where no band is shown
function frontWindows(group, look, random, tints) {
  const list = [], iron = [];
  for (let n = 0; n < 11; n += 1) {
    const angle = (n - 5) / 11 * Math.PI * 0.72, [x, z] = ringAt(WALL + 0.2, angle);
    list.push({at: [x, -0.2, z], turn: angle + Math.PI, width: 6.2, high: 12.5, tints, along: 7, across: 4});
    iron.push(place(archFrame(6.2, 12.5, 0.45, 0.7), x, -0.2, z, angle + Math.PI));
  }
  glazing(list, random, group);
  group.add(mesh(iron, solid(look.iron, 0.45, 0.45)));
}

function palmHouse(group, random, sway) {
  const look = PLACES.palm, trunkWood = solid(0x9a6a34, 0.9, 0), leaf = [solid(0x2f9a3a, 0.7, 0), solid(0x5ab82c, 0.7, 0), solid(0x1f7a48, 0.7, 0)];
  leaf.forEach((material) => { material.side = THREE.DoubleSide; });
  const trunks = [], crowns = [];
  [2.0, 2.45, 2.8, 3.5, 3.9, 4.3, 0.95, -0.95].forEach((angle, k) => {
    const [x, z] = ringAt(k > 5 ? 32 : 30 + (k % 3) * 1.8, angle), high = 9 + random() * 8, lean = (random() - 0.5) * 3.5;
    for (let n = 0; n < 14; n += 1) {
      const u = n / 14;
      trunks.push(new THREE.CylinderGeometry(0.42 - u * 0.17, 0.62 - u * 0.2, high / 13, 9, 1, true).translate(x + lean * u * u, FLOOR + u * high + high / 28, z));
    }
    const crown = new THREE.Group();
    crown.position.set(x + lean, FLOOR + high, z);
    const blades = [[], [], []];
    for (let n = 0; n < 11; n += 1) {
      const long = 5 + random() * 2.5, turn = n / 11 * Math.PI * 2 + random() * 0.3, rise = 0.5 + random() * 1.2;
      for (const part of frondGeometries(random, long * 1.25, rise, 1.4)) blades[n % 3].push(part.rotateY(turn));
    }
    blades.forEach((parts, n) => crown.add(mesh(parts, leaf[n])));
    group.add(crown);
    crowns.push(crown);
  });
  group.add(mesh(trunks, trunkWood));
  // tiled basins with a fountain in the middle
  const bowl = (radius, y) => new THREE.LatheGeometry([[0.2, y], [radius * 0.5, y + 0.15], [radius, y + 0.7], [radius + 0.2, y + 0.85], [radius * 0.55, y + 0.95], [0.3, y + 0.6]].map(([x, h]) => new THREE.Vector2(x, h)), 32);
  group.add(mesh([column(6.4, 0.55).translate(0, FLOOR, 0), bowl(3.2, -0.3), bowl(2, 1.6), bowl(1.1, 3.1)], solid(0xf0d8a8, 0.5, 0.1)));
  // the great arch with the name cast into it
  const canvas = document.createElement("canvas");
  canvas.width = 1024; canvas.height = 220;
  const paint = canvas.getContext("2d");
  paint.fillStyle = "#3d6a52"; paint.fillRect(0, 0, 1024, 220);
  paint.strokeStyle = "#d9a94a"; paint.lineWidth = 12; paint.strokeRect(14, 14, 996, 192);
  paint.font = "bold 138px Georgia, serif"; paint.textAlign = "center"; paint.textBaseline = "middle";
  paint.fillStyle = "#24402f"; paint.fillText("PJ ABSI", 518, 122);
  paint.fillStyle = "#ffd878"; paint.fillText("PJ ABSI", 512, 114);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.15), new THREE.MeshStandardMaterial({map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25, roughness: 0.4, metalness: 0.5}));
  plate.position.set(0, 12.2, -27.3);
  group.add(plate);
  const arch = [];
  for (const side of [-1, 1]) arch.push(column(13, 0.5).translate(side * 9, FLOOR, -27.6));
  for (const r of [9, 7.9]) arch.push(new THREE.TorusGeometry(r, 0.3, 8, 48, Math.PI).translate(0, 10.4, -27.6));
  for (let n = 1; n < 12; n += 1) { const a = n / 12 * Math.PI; arch.push(new THREE.TorusGeometry(0.45, 0.1, 6, 16).translate(Math.cos(a) * 8.45, 10.4 + Math.sin(a) * 8.45, -27.6)); }
  group.add(mesh(arch, solid(look.iron, 0.4, 0.5)));
  frontWindows(group, look, random, [0xcfeee0, 0xe89a14, 0xdfeaf0, 0x2fa878]);
  sway.push((t, beat) => crowns.forEach((crown, n) => { crown.rotation.z = Math.sin(t * 0.8 + n) * 0.04 + beat * 0.03 * (n % 2 ? 1 : -1); crown.rotation.y = Math.sin(t * 0.3 + n * 2) * 0.1; }));
}

function gallery(group, random, sway) {
  const look = PLACES.gallery, stone = [], iron = [], steps = [];
  // two long rows of columns that run away from the eye, arches along them and great arches across the water
  for (let n = 0; n < 14; n += 1) {
    const z = 30 - n * 8;
    for (const x of [-27, 27]) {
      stone.push(column(12, 0.66).translate(x, FLOOR, z));
      if (n < 13) stone.push(place(new THREE.TorusGeometry(4, 0.42, 8, 28, Math.PI), x, FLOOR + 12, z - 4, Math.PI / 2));
    }
    if (z <= -26) {
      stone.push(new THREE.TorusGeometry(27, 0.55, 8, 64, Math.PI).scale(1, 0.55, 1).translate(0, FLOOR + 12, z));
      iron.push(new THREE.TorusGeometry(27, 0.14, 6, 64, Math.PI).scale(1, 0.62, 1).translate(0, FLOOR + 13, z));
    }
  }
  // the far end: a tall arch of light
  stone.push(new THREE.TorusGeometry(9, 0.8, 10, 40, Math.PI).translate(0, FLOOR + 14, -76));
  for (const x of [-9, 9]) stone.push(column(14, 0.8).translate(x, FLOOR, -76));
  const end = new THREE.Mesh(new THREE.ShapeGeometry(archShape(17, 23), 24), new THREE.MeshBasicMaterial({color: colour(0xbff4ff).multiplyScalar(0.9)}));
  end.position.set(0, FLOOR, -77);
  group.add(end);
  // two spiral stairs going down into the water
  for (const [cx, cz, way] of [[-20, -30, 1], [20, -38, -1]]) {
    stone.push(column(16, 0.45).translate(cx, FLOOR, cz));
    for (let n = 0; n < 40; n += 1) {
      const a = way * n * 0.33, y = FLOOR + 0.3 + n * 0.36;
      const tread = new THREE.CylinderGeometry(3.6, 3.6, 0.22, 4, 1, false, 0, 0.34).rotateY(a).translate(cx, y, cz);
      steps.push(tread);
      iron.push(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 5).translate(cx + Math.sin(a + 0.17) * 3.45, y + 1, cz + Math.cos(a + 0.17) * 3.45));
    }
    iron.push(tube(Array.from({length: 21}, (_, n) => { const a = way * n * 2 * 0.33 + 0.17; return [cx + Math.sin(a) * 3.45, FLOOR + 2.25 + n * 2 * 0.36, cz + Math.cos(a) * 3.45]; }), 0.11, 80, 6));
  }
  group.add(mesh(stone, solid(0xd6ece4, 0.6, 0.05)), mesh(steps, solid(0x8fc4bc, 0.6, 0.1)), mesh(iron, solid(look.iron, 0.4, 0.5)));
  // glass lanterns that swing
  const lanterns = [];
  for (let n = 0; n < 7; n += 1) {
    const [x, z] = ringAt(22, Math.PI * (0.55 + n * 0.15)), lantern = new THREE.Group();
    lantern.position.set(x, 13, z);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 5).translate(0, -2, 0), solid(look.iron));
    const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0).scale(1, 1.4, 1).translate(0, -4.8, 0), new THREE.MeshBasicMaterial({color: colour([0x4ad8ff, 0xffd060, 0x70ffc0][n % 3]).multiplyScalar(1.25)}));
    lantern.add(chain, bulb);
    group.add(lantern);
    lanterns.push(lantern);
  }
  sway.push((t, beat) => lanterns.forEach((lantern, n) => { lantern.rotation.z = Math.sin(t * 1.4 + n * 1.3) * (0.08 + beat * 0.1); }));
}

function mirrorHall(group, random, sway) {
  const look = PLACES.mirrors, gold = solid(0xd9a036, 0.3, 0.75), frames = [], glass = [];
  const cracks = (() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 512;
    const paint = canvas.getContext("2d");
    paint.strokeStyle = "#ffffff";
    for (const [cx, cy] of [[90, 170], [190, 380]]) for (let n = 0; n < 11; n += 1) {
      let x = cx, y = cy, a = n / 11 * Math.PI * 2 + random();
      paint.lineWidth = 2.4;
      paint.beginPath(); paint.moveTo(x, y);
      for (let k = 0; k < 6; k += 1) { a += (random() - 0.5) * 0.9; x += Math.cos(a) * 26; y += Math.sin(a) * 26; paint.lineTo(x, y); }
      paint.stroke();
    }
    return new THREE.CanvasTexture(canvas);
  })();
  const mirror = new THREE.ShaderMaterial({uniforms: {...LIGHT, uCracks: {value: cracks}, uBeat: {value: 0}}, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vAt, vNormal_, vHome; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vHome = position; vNormal_ = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${HALL_GLSL}
      uniform sampler2D uCracks; uniform float uBeat; varying vec3 vAt, vNormal_, vHome;
      void main() {
        vec3 look = normalize(vAt - cameraPosition), normal = normalize(vNormal_);
        if (dot(normal, look) > 0.0) normal = -normal;
        vec3 seen = reflect(look, normal);
        seen = normalize(seen + 0.12 * vec3(sin(vAt.y * 0.7 + uTime), 0.0, sin(vAt.x * 0.5)));
        float shine = pow(max(0.0, sin(vAt.y * 0.35 + vAt.x * 0.2 - uTime * 0.9)), 12.0);
        float crack = texture2D(uCracks, vec2(fract((vAt.x + vAt.z) * 0.14), vAt.y / 15.0)).a;
        vec3 colour = hall(seen) * vec3(0.92, 0.84, 0.92) + 0.1 + shine * 0.3;
        colour += crack * (0.55 + uBeat * 0.6);
        gl_FragColor = vec4(colour, 1.0);
      }`});
  for (let n = 0; n < 9; n += 1) {
    const angle = Math.PI * (0.48 + n * 0.13), [x, z] = ringAt(30 + (n % 2) * 2, angle), high = 17 + (n % 2) * 5;
    glass.push(place(new THREE.ShapeGeometry(archShape(8, high), 20), x, 1.2, z, angle + Math.PI));
    frames.push(place(archFrame(8, high, 0.9, 0.9), x, 1.2, z, angle + Math.PI));
    frames.push(place(new THREE.TorusGeometry(1.7, 0.36, 8, 30), x, high + 2.6, z, angle + Math.PI));
  }
  group.add(mesh(glass, mirror), mesh(frames, gold));
  // chandeliers of cut drops
  const chandeliers = [], drop = new THREE.OctahedronGeometry(0.22, 0).scale(1, 1.9, 1);
  for (const [x, y, z] of [[-13, 15, -12], [12, 16.5, -15], [0, 18, -24], [-21, 13, 6], [21, 13, 5]]) {
    const hang = new THREE.Group();
    hang.position.set(x, y + 6, z);
    const drops = new THREE.InstancedMesh(drop, buildGlass({clear: 0.5}), 90);
    drops.material.uniforms.uGlow.value = 0.35;
    const count = drops.geometry.attributes.position.count;
    drops.geometry.setAttribute("colour", new THREE.Float32BufferAttribute(new Array(count * 3).fill(0.95), 3));
    drops.geometry.setAttribute("aPlate", new THREE.Float32BufferAttribute(new Array(count * 3).fill(0), 3));
    drops.geometry.setAttribute("aEdge", new THREE.Float32BufferAttribute(new Array(count).fill(1), 1));
    const dummy = new THREE.Object3D();
    for (let n = 0; n < 90; n += 1) {
      const tier = Math.floor(n / 30), a = (n % 30) / 30 * Math.PI * 2, r = [2.8, 1.9, 0.9][tier];
      dummy.position.set(Math.cos(a) * r, -6 - tier * 0.9 - Math.abs(Math.sin(a * 5)) * 0.6, Math.sin(a) * r);
      dummy.updateMatrix();
      drops.setMatrixAt(n, dummy.matrix);
    }
    // the glass shader reads the model matrix only, so each drop is put into the geometry itself
    const whole = mergeGeometries(Array.from({length: 90}, (_, n) => { const one = new THREE.Matrix4(); drops.getMatrixAt(n, one); return drops.geometry.clone().applyMatrix4(one); }));
    const crystal = new THREE.Mesh(whole, drops.material);
    const metal = mesh([2.8, 1.9, 0.9].map((r, tier) => new THREE.TorusGeometry(r, 0.1, 6, 40).rotateX(Math.PI / 2).translate(0, -5.6 - tier * 0.9, 0)).concat(new THREE.CylinderGeometry(0.08, 0.08, 6, 6).translate(0, -3, 0)), gold);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12).translate(0, -6.4, 0), new THREE.MeshBasicMaterial({color: colour(0xffc070).multiplyScalar(1.6)}));
    hang.add(crystal, metal, flame);
    group.add(hang);
    chandeliers.push(hang);
  }
  frontWindows(group, look, random, [0xc81838, 0xf0a0b0, 0xe89a14, 0x8a3ab0]);
  sway.push((t, beat) => { mirror.uniforms.uBeat.value = beat; chandeliers.forEach((hang, n) => { hang.rotation.z = Math.sin(t * 1.1 + n * 2) * (0.04 + beat * 0.05); hang.rotation.y = t * 0.15; }); });
}

function domeHall(group, random, sway) {
  const look = PLACES.dome, iron = [], stone = [];
  for (let n = 0; n < 16; n += 1) {
    const angle = n / 16 * Math.PI * 2 + 0.2;
    iron.push(tube(Array.from({length: 9}, (_, k) => { const a = k / 8 * 1.45, [x, z] = ringAt(36.5 * Math.cos(a), angle); return [x, 4.4 + Math.sin(a) * 24, z]; }), 0.55, 32, 7));
  }
  for (const a of [0.02, 0.36, 0.7, 1.04, 1.38]) iron.push(new THREE.TorusGeometry(36.5 * Math.cos(a), 0.4, 8, 96).rotateX(Math.PI / 2).translate(0, 4.4 + Math.sin(a) * 24, 0));
  // statue bases round the basin, some of them empty, some carrying a globe of glass
  const globes = [];
  for (let n = 0; n < 8; n += 1) {
    const angle = n / 8 * Math.PI * 2 + 0.4, [x, z] = ringAt(24, angle);
    stone.push(new THREE.LatheGeometry([[0, 0], [2, 0], [2, 0.6], [1.3, 1], [1.2, 4], [1.7, 4.4], [1.7, 5], [0, 5]].map(([px, py]) => new THREE.Vector2(px, py)), 8).translate(x, FLOOR, z));
    if (n % 2 === 0) {
      const ball = new THREE.SphereGeometry(1.25, 18, 12);
      const made = buildPlates((u, v) => { const lat = (u - 0.5) * Math.PI * 0.98, lon = v * Math.PI * 2; return new THREE.Vector3(Math.cos(lat) * Math.cos(lon) * 1.3, Math.sin(lat) * 1.3, Math.cos(lat) * Math.sin(lon) * 1.3); },
        {along: 6, across: 10, random, flip: true, paint: () => colour([0x2a62d8, 0xc81828, 0xe89a14, 0x1d9a6a][(n / 2) % 4]), raise: 0.02});
      ball.dispose();
      const globe = new THREE.Group();
      for (const [geometry, material] of [[made.glass, buildGlass()], [made.lead, buildLead()]]) {
        if (material.uniforms.uGlow) material.uniforms.uGlow.value = 0.45;
        globe.add(new THREE.Mesh(geometry, material));
      }
      globe.position.set(x, FLOOR + 6.3, z);
      group.add(globe);
      globes.push(globe);
    }
  }
  group.add(mesh(iron, solid(look.iron, 0.4, 0.55)), mesh(stone, solid(0x9c968a, 0.7, 0.05)));       // dim stone: seen from above a pale disc burns white
  // the fountain: a jet in the middle
  const bowl = new THREE.LatheGeometry([[0.2, -0.4], [2.4, -0.1], [3.4, 0.7], [3.6, 0.95], [2.8, 1], [0.4, 0.3]].map(([x, h]) => new THREE.Vector2(x, h)), 40);
  group.add(mesh([column(3, 0.7).translate(0, FLOOR, 0), bowl], solid(0x9c968a, 0.6, 0.05)));
  const DROPS = 500, data = new Float32Array(DROPS * 3), seeds = Array.from({length: DROPS}, () => [random(), random() * Math.PI * 2, random()]);
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(data, 3));
  const spray = new THREE.Points(geometry, new THREE.PointsMaterial({color: 0xe8fcff, size: 0.2, transparent: true, opacity: 0.85, depthWrite: false}));
  spray.frustumCulled = false;
  group.add(spray);
  frontWindows(group, look, random, [0xdfeaf0, 0x9ac8f0, 0xf4e2a0, 0x2a62d8]);
  sway.push((t, beat, state) => {
    const push = 6 + state.bass * 5 + beat * 2;
    seeds.forEach(([share, a, wide], n) => {
      const u = (t * 0.8 + share) % 1, out = 0.3 + wide * 2.6;
      data.set([Math.cos(a) * out * u, 1 + u * push - u * u * push * 0.98, Math.sin(a) * out * u], n * 3);
    });
    geometry.attributes.position.needsUpdate = true;
    globes.forEach((globe, n) => { globe.rotation.y = t * 0.25 + n; });
  });
}

function cellar(group, random, sway) {
  const look = PLACES.cellar;
  const bricks = (() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const paint = canvas.getContext("2d");
    paint.fillStyle = "#c8a890"; paint.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row += 1) for (let n = -1; n < 4; n += 1) {
      const tone = 110 + random() * 70;
      paint.fillStyle = `rgb(${tone + 40}, ${tone * 0.55}, ${tone * 0.38})`;
      paint.fillRect(n * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 28);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
  })();
  const brick = new THREE.MeshStandardMaterial({map: bricks, roughness: 0.9});
  const vaults = [], piers = [], copper = [], wheels = [];
  for (let n = 0; n < 12; n += 1) {
    const angle = Math.PI * (0.42 + n * 0.106), [x, z] = ringAt(31, angle), [x2, z2] = ringAt(31, angle + Math.PI * 0.106), span = Math.hypot(x2 - x, z2 - z);
    const pier = new THREE.LatheGeometry([[0, 0], [1.5, 0], [1.5, 0.8], [1.05, 1.2], [1.05, 9], [1.45, 9.5], [1.45, 10], [0, 10]].map(([px, py]) => new THREE.Vector2(px, py)), 12);
    piers.push(pier.translate(x, FLOOR, z));
    const arch = new THREE.TorusGeometry(span / 2, 0.85, 8, 24, Math.PI);
    vaults.push(place(arch, (x + x2) / 2, FLOOR + 10, (z + z2) / 2, Math.atan2(-(z2 - z), x2 - x)));
  }
  for (const part of [...vaults, ...piers]) part.attributes.uv.array.forEach((value, n, all) => { all[n] = value * (n % 2 ? 3 : 4); });
  // the low vault: a brick drum that shuts the sky out, broad arches of brick across, and pipes running under them
  const drum = new THREE.CylinderGeometry(37.5, 37.5, 34, 64, 1, true);
  drum.attributes.uv.array.forEach((value, n, all) => { all[n] = value * (n % 2 ? 7 : 40); });
  const shade = new THREE.MeshStandardMaterial({map: bricks, color: 0x8a6a70, roughness: 0.95, side: THREE.BackSide});
  group.add(new THREE.Mesh(drum.translate(0, 4.4 + 17, 0), shade));
  for (const [z, wide] of [[-30, 20], [-18, 31], [-4, 36]]) {
    const vault = new THREE.TorusGeometry(wide, 1.1, 8, 64, Math.PI);
    vault.attributes.uv.array.forEach((value, n, all) => { all[n] = value * (n % 2 ? 3 : 30); });
    vaults.push(vault.scale(1, 13 / wide, 1).translate(0, 2.5, z));
  }
  for (const [z, y, r] of [[-24, 9.4, 0.9], [-12, 12.2, 0.55]]) copper.push(tube([[-35, y, z], [-12, y - 0.5, z], [10, y + 0.3, z], [35, y, z]], r, 60, 12));
  // the water works: fat pipes along the wall, down into the water, with valve wheels
  for (const [y, r, radius] of [[3.2, 1.0, 33], [6.4, 0.6, 33.5]]) {
    copper.push(tube(Array.from({length: 25}, (_, n) => { const [x, z] = ringAt(radius, Math.PI * (0.4 + n / 24 * 1.2)); return [x, y + Math.sin(n * 0.9) * 0.3, z]; }), r, 120, 10));
  }
  for (let n = 0; n < 5; n += 1) {
    const angle = Math.PI * (0.6 + n * 0.2), [x, z] = ringAt(28.5, angle), [x2, z2] = ringAt(33.5, angle);
    copper.push(tube([[x2, 3.2, z2], [(x + x2) / 2, 3.8, (z + z2) / 2], [x, 2.6, z], [x, FLOOR, z]], 0.55, 40, 10));
    const wheel = new THREE.Group();
    wheel.position.set(x * 0.96, 2.9, z * 0.96);
    const spokes = [new THREE.TorusGeometry(1.25, 0.17, 8, 28)];
    for (let k = 0; k < 3; k += 1) spokes.push(new THREE.CylinderGeometry(0.1, 0.1, 2.5, 6).rotateZ(k * Math.PI / 3));
    wheel.add(mesh(spokes, solid(0xc82a20, 0.4, 0.4)));
    wheel.rotation.y = angle + Math.PI;
    group.add(wheel);
    wheels.push(wheel);
  }
  group.add(mesh(vaults, brick), mesh(piers, brick), mesh(copper, solid(look.iron, 0.3, 0.75)));
  // lamps in cages
  const lamps = [];
  for (let n = 0; n < 9; n += 1) {
    const [x, z] = ringAt(n % 2 ? 22 : 27, Math.PI * (0.5 + n * 0.125)), lamp = new THREE.Group();
    lamp.position.set(x, 12, z);
    lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5, 5).translate(0, -2.5, 0), solid(0x3a4a5a)));
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 10).translate(0, -5.6, 0), new THREE.MeshBasicMaterial({color: colour(0xffb050).multiplyScalar(2)}));
    const cage = mesh([0, 1, 2, 3].map((k) => new THREE.TorusGeometry(0.85, 0.06, 5, 20).rotateY(k * Math.PI / 4).translate(0, -5.6, 0)).concat(new THREE.ConeGeometry(1.2, 0.7, 12, 1, true).translate(0, -4.5, 0)), solid(0x2c3a48, 0.4, 0.6));
    lamp.add(glow, cage);
    group.add(lamp);
    lamps.push(lamp);
  }
  sway.push((t, beat, state) => {
    lamps.forEach((lamp, n) => { lamp.rotation.z = Math.sin(t * 1.7 + n) * (0.05 + beat * 0.08); lamp.children[1].scale.setScalar(1 + state.mid * 0.3); });
    wheels.forEach((wheel, n) => { wheel.children[0].rotation.z = t * (n % 2 ? 1.2 : -0.8) + beat; });
  });
}

function garden(group, random, sway) {
  const look = PLACES.garden, bark = solid(0x5a3c50, 0.9, 0), snow = solid(0xf4f6ff, 0.75, 0);
  const wood = [], caps = [];
  const branch = (from, way, long, thick, depth) => {
    const mid = from.clone().addScaledVector(way, long * 0.5).add(new THREE.Vector3((random() - 0.5) * long * 0.2, (random() - 0.5) * long * 0.15, (random() - 0.5) * long * 0.2));
    const end = from.clone().addScaledVector(way, long);
    wood.push(tube([from.toArray(), mid.toArray(), end.toArray()], thick, 5, 5));
    caps.push(tube([from, mid, end].map((p) => [p.x, p.y + thick * 0.9, p.z]), thick * 0.55, 5, 4));
    if (depth > 0) for (let n = 0; n < 3; n += 1) {
      const turned = way.clone().add(new THREE.Vector3((random() - 0.5) * 1.7, random() * 0.8 - 0.2, (random() - 0.5) * 1.7)).normalize();
      branch(from.clone().addScaledVector(way, long * (0.55 + n * 0.22)), turned, long * 0.68, thick * 0.55, depth - 1);
    }
  };
  for (const angle of [2.1, 2.7, 3.6, 4.2, 1.2, -1.2]) {
    const [x, z] = ringAt(27 + random() * 4, angle);
    branch(new THREE.Vector3(x, FLOOR, z), new THREE.Vector3((random() - 0.5) * 0.3, 1, (random() - 0.5) * 0.3).normalize(), 6.5 + random() * 3, 0.55, 3);
  }
  group.add(mesh(wood, bark), mesh(caps, snow));
  // drifts of snow about the rim
  const drifts = [];
  for (let n = 0; n < 34; n += 1) {
    const angle = n / 34 * Math.PI * 2 + random() * 0.1, [x, z] = ringAt(31 + random() * 3, angle);
    const heap = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(6 + random() * 5, 0.3 + random() * 0.6, 2.4 + random() * 2.5);
    drifts.push(place(heap, x, FLOOR, z, angle));
  }
  group.add(mesh(drifts, snow));
  // hills of snow far off under the open sky
  const hills = [];
  for (let n = 0; n < 11; n += 1) {
    const [x, z] = ringAt(95 + (n % 3) * 14, n / 11 * Math.PI * 2);
    hills.push(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(36, 9 + (n % 4) * 4, 36).translate(x, FLOOR - 1, z));
  }
  group.add(mesh(hills, solid(0x8c98cc, 0.95, 0)));
  // lamp posts with warm glass
  const posts = [], lights = [];
  for (let n = 0; n < 6; n += 1) {
    const [x, z] = ringAt(31.5, Math.PI * (0.45 + n * 0.22));
    posts.push(column(7, 0.22).translate(x, FLOOR, z));
    posts.push(new THREE.ConeGeometry(0.95, 0.7, 6).translate(x, FLOOR + 8.5, z));
    lights.push(new THREE.CylinderGeometry(0.66, 0.45, 1.1, 6).translate(x, FLOOR + 7.6, z));
  }
  group.add(mesh(posts, solid(look.iron, 0.4, 0.6)), mesh(lights, new THREE.MeshBasicMaterial({color: colour(0xffc060).multiplyScalar(1.7)})));
  // the palace itself behind the wall: towers with round glass roofs
  const towers = [], roofs = [];
  for (const [angle, radius, wide, high] of [[Math.PI, 70, 12, 30], [Math.PI * 0.72, 66, 7, 20], [Math.PI * 1.28, 66, 7, 20], [Math.PI * 0.5, 62, 6, 15], [Math.PI * 1.5, 62, 6, 15]]) {
    const [x, z] = ringAt(radius, angle);
    towers.push(new THREE.CylinderGeometry(wide, wide, high, 16, 1, true).translate(x, FLOOR + high / 2, z));
    for (let n = 0; n < 8; n += 1) towers.push(place(new THREE.TorusGeometry(wide * 1.01, 0.3, 6, 24, Math.PI).translate(0, 0, 0), x, FLOOR + high, z, n * Math.PI / 8));
    roofs.push(new THREE.SphereGeometry(wide * 0.98, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, FLOOR + high, z));
  }
  const roofGlass = new THREE.MeshStandardMaterial({color: 0x8fb4e0, roughness: 0.15, metalness: 0.6, emissive: 0xffb070, emissiveIntensity: 0.18});
  group.add(mesh(towers, solid(0x8a7aa8, 0.6, 0.2)), mesh(roofs, roofGlass));
  // falling snow
  const FLAKES = 2200, data = new Float32Array(FLAKES * 3), seeds = Array.from({length: FLAKES}, () => [random() * 70 - 35, random() * 30, random() * 70 - 35, random() * 6.3]);
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(data, 3));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const paint = canvas.getContext("2d"), round = paint.createRadialGradient(16, 16, 2, 16, 16, 15);
  round.addColorStop(0, "#fff"); round.addColorStop(1, "rgba(255,255,255,0)");
  paint.fillStyle = round; paint.fillRect(0, 0, 32, 32);
  const flakes = new THREE.Points(geometry, new THREE.PointsMaterial({map: new THREE.CanvasTexture(canvas), size: 0.28, transparent: true, depthWrite: false}));
  flakes.frustumCulled = false;
  group.add(flakes);
  sway.push((t) => {
    seeds.forEach(([x, y, z, a], n) => data.set([x + Math.sin(t * 0.7 + a) * 0.8, FLOOR + ((y - t * 1.6) % 30 + 30) % 30, z + Math.cos(t * 0.5 + a) * 0.8], n * 3));
    geometry.attributes.position.needsUpdate = true;
  });
}

const BUILDERS = {palm: palmHouse, gallery, mirrors: mirrorHall, dome: domeHall, cellar, garden};

export function buildHalls(random) {
  const group = new THREE.Group();
  // the sky itself has no windows in it: what stands round the basin is each place's own
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 24), new THREE.ShaderMaterial({uniforms: {...LIGHT, uWindows: {value: 0}}, side: THREE.BackSide,
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${HALL_GLSL}\nvarying vec3 vAt; void main() { vec3 d = normalize(vAt);
      float cloud = soft3(d * 3.0 + uTime * 0.01) * 0.6 + soft3(d * 9.0) * 0.4;
      gl_FragColor = vec4(mix(hall(d) * 0.85, uHorizon + 0.12, smoothstep(0.55, 0.85, cloud) * step(0.0, d.y) * 0.6), 1.0); }`}));
  const floor = buildFloor(), water = buildWater(), wall = buildWall();
  group.add(sky, floor.mesh, water.mesh, wall.group);
  const places = {};
  for (const [name, build] of Object.entries(BUILDERS)) {
    const own = new THREE.Group(), sway = [];
    if (name !== "gallery" && name !== "garden") surround(own, PLACES[name]);
    build(own, random, sway);
    own.visible = false;
    group.add(own);
    places[name] = {group: own, sway};
  }
  const hemi = new THREE.HemisphereLight(0xffffff, 0x336655, 1.5), sun = new THREE.DirectionalLight(0xffffff, 2.2);
  // three coloured lamps inside its body, which light the stone and iron near it
  const inner = [0x30ff80, 0xffb020, 0x3080ff].map((value) => new THREE.PointLight(value, 90, 22, 1.6));
  return {group, lights: [hemi, sun, ...inner], inner, spots: SPOTS.value, water, floor, wall, places,
    // show the place `name` at time t; `beat` 0 to 1 is the last drum blow still ringing
    show(name, t, beat, state) {
      const look = PLACES[name];
      LIGHT.uTop.value.set(look.top);
      LIGHT.uHorizon.value.set(look.horizon);
      LIGHT.uGround.value.set(look.ground);
      LIGHT.uSunColour.value.set(look.sun);
      LIGHT.uSun.value.set(...look.to).normalize();
      LIGHT.uWindows.value = look.windows;
      LIGHT.uTime.value = t;
      hemi.color.set(look.horizon);
      hemi.groundColor.set(look.fill);
      sun.color.set(look.key);
      sun.position.copy(LIGHT.uSun.value).multiplyScalar(50);
      floor.uniforms.uKind.value = look.floor;
      floor.uniforms.uA.value.set(look.floorA);
      floor.uniforms.uB.value.set(look.floorB);
      floor.uniforms.uBeat.value = beat;
      floor.uniforms.uUnder.value = look.water === null ? 0 : 1;
      water.mesh.visible = look.water !== null;
      if (look.water !== null) water.uniforms.uWater.value.set(look.water);
      wall.uniforms.uLow.value.set(look.ramp[0]);
      wall.uniforms.uMid.value.set(look.ramp[1]);
      wall.uniforms.uHigh.value.set(look.ramp[2]);
      wall.frames.color.set(look.iron);
      wall.arrange(name);
      water.uniforms.uEdge.value = name === "gallery" ? 66 : 35;
      for (const [other, one] of Object.entries(places)) one.group.visible = other === name;
      for (const move of places[name].sway) move(t, beat, state);
    },
  };
}
