// The glass of the palace and of its crocodile: what a hall looks like from any direction (so that glass has something bright to mirror and to
// show through), the glass and lead materials, and the builder that cuts a surface into glass plates with lead between them.
import * as THREE from "three";

// one look of the light, shared by every material so that a change of hall changes them all
export const LIGHT = {
  uTop: {value: new THREE.Color(0x6fb4ff)}, uHorizon: {value: new THREE.Color(0xffe2b0)}, uGround: {value: new THREE.Color(0x1d6a5a)},
  uSun: {value: new THREE.Vector3(0.45, 0.62, 0.35).normalize()}, uSunColour: {value: new THREE.Color(0xfff0c8)}, uWindows: {value: 1}, uTime: {value: 0},
};

export const HALL_GLSL = `
uniform vec3 uTop, uHorizon, uGround, uSun, uSunColour; uniform float uWindows, uTime;
float chance2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float chance3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float soft3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(chance3(i), chance3(i + vec3(1, 0, 0)), f.x), mix(chance3(i + vec3(0, 1, 0)), chance3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(chance3(i + vec3(0, 0, 1)), chance3(i + vec3(1, 0, 1)), f.x), mix(chance3(i + vec3(0, 1, 1)), chance3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 stain(float pick) { return pick < 0.2 ? vec3(1.0, 0.12, 0.1) : pick < 0.4 ? vec3(1.0, 0.62, 0.08) : pick < 0.6 ? vec3(0.1, 0.35, 1.0) : pick < 0.78 ? vec3(0.1, 0.8, 0.45) : vec3(0.85, 0.95, 1.0); }
// the hall seen in the direction d: sky above, green water light below, a row of tall coloured windows about, and the sun
vec3 hall(vec3 d) {
  vec3 colour = d.y > 0.0 ? mix(uHorizon, uTop, smoothstep(0.02, 0.75, d.y)) : mix(uHorizon * 0.6, uGround, smoothstep(0.0, 0.35, -d.y));
  float turn = atan(d.z, d.x) * 2.864789;                   // 18 window bays round
  float bay = fract(turn), high = d.y * 5.0;
  float pane = smoothstep(0.1, 0.16, bay) * smoothstep(0.9, 0.84, bay) * smoothstep(-0.2, 0.0, d.y) * smoothstep(0.62, 0.5, d.y);
  float leading = smoothstep(0.0, 0.07, abs(fract(high) - 0.5) - 0.02) * smoothstep(0.0, 0.07, abs(fract(bay * 3.0) - 0.5) - 0.02);
  vec3 lit = stain(chance2(vec2(floor(turn), floor(high)) + floor(bay * 3.0) * 7.0));
  colour = mix(colour * (1.0 - 0.45 * uWindows * smoothstep(-0.2, 0.0, d.y) * smoothstep(0.62, 0.5, d.y)), lit * 1.25, pane * leading * uWindows * 0.85);
  float toSun = clamp(dot(d, uSun), 0.0, 1.0);
  return colour + uSunColour * (pow(toSun, 600.0) * 9.0 + pow(toSun, 14.0) * 0.35);
}`;

// a surface may be bent along a spine: its position is then (share of the spine, aside, up) and the spine comes in a texture
const PLACE_GLSL = `
#ifdef SPINE
uniform sampler2D uSpine; uniform float uGirth;
vec3 spineRow(float s, float row) {
  float x = clamp(s, 0.0, 1.0) * 63.0, n = floor(x), u = x - n;
  return mix(texelFetch(uSpine, ivec2(int(n), int(row)), 0).xyz, texelFetch(uSpine, ivec2(int(min(n + 1.0, 63.0)), int(row)), 0).xyz, u);
}
void place(vec3 p, vec3 n, out vec3 at, out vec3 normalOut) {
  vec3 side = normalize(spineRow(p.x, 1.0)), up = normalize(spineRow(p.x, 2.0)), along = normalize(cross(up, side));
  at = spineRow(p.x, 0.0) + (side * p.y + up * p.z) * uGirth;
  normalOut = normalize(along * n.x + side * n.y + up * n.z);
}
#else
void place(vec3 p, vec3 n, out vec3 at, out vec3 normalOut) { at = (modelMatrix * vec4(p, 1.0)).xyz; normalOut = normalize(mat3(modelMatrix) * n); }
#endif`;

const VERTEX = `attribute vec3 colour; attribute vec3 aPlate; attribute float aEdge; varying vec3 vColour, vPlate, vNormal_, vWorld, vLocal; varying float vEdge;
uniform float uBorn, uLift[32];
#ifdef SHARDS
attribute vec3 aFrom, aTo; attribute vec4 aFlight; uniform float uNow, uGalaxy;   // aFlight: leaves at, flies for, turns, how high it bows
#endif
${PLACE_GLSL}
void main() {
  vColour = colour; vPlate = aPlate; vEdge = aEdge; vLocal = position;
  vec3 p = position;
  #ifdef SCUTE
    p.z += uLift[int(aPlate.z)] * aEdge;
  #endif
  vec3 at, turned;
  bool gone = aPlate.y > uBorn;
  #ifdef SHARDS
    float u = clamp((uNow - aFlight.x) / aFlight.y, 0.0, 1.0);
    gone = gone || u >= 1.0;
    // burst out of the pane, hang turning, then drawn faster and faster to its place
    float angle = aFlight.z * (1.0 - (1.0 - u) * (1.0 - u)) * 7.0;
    vec3 axis = normalize(vec3(fract(aFlight.z * 7.3) - 0.5, fract(aFlight.z * 13.7) - 0.5, fract(aFlight.z * 3.1) - 0.5) + 0.001);
    vec3 turnedPoint = p * cos(angle) + cross(axis, p) * sin(angle) + axis * dot(axis, p) * (1.0 - cos(angle));
    turned = normal * cos(angle) + cross(axis, normal) * sin(angle) + axis * dot(axis, normal) * (1.0 - cos(angle));
    float drawn = u * u * (3.0 - 2.0 * u) * u + u * (1.0 - u) * 0.35;
    vec3 burst = (normal * 1.4 + (aFrom - aTo) * 0.02 + axis * 1.6) * sin(3.14159 * u) * (1.0 - u);
    vec3 centre = mix(aFrom, aTo, drawn) + burst + vec3(0.0, sin(3.14159 * u) * aFlight.w, 0.0);
    at = centre + turnedPoint * (1.0 - 0.45 * u * u) * (u > 0.0 ? smoothstep(3.0, 11.0, distance(centre, cameraPosition)) : 1.0);
    if (uGalaxy > 0.5) {
      // the splinters hang as a turning wheel of three arms until they are drawn down
      float since = max(uNow - aFlight.x, 0.0), seed = aFlight.z;
      float far = 2.5 + 20.0 * sqrt(fract(seed * 7.31));
      float ang = floor(fract(seed * 3.7) * 3.0) * 2.0944 + far * 0.2 + fract(seed * 17.0) * 0.6 + since * 5.0 / (3.0 + far * 0.3);
      vec3 wheel = vec3(cos(ang) * far, 13.0 + (fract(seed * 11.3) - 0.5) * 5.0 * (1.0 - far / 24.0) + sin(ang) * far * 0.22, sin(ang) * far);
      float out_ = smoothstep(0.0, 1.6, since), down = smoothstep(aFlight.x + aFlight.y - 1.6, aFlight.x + aFlight.y, uNow);
      turnedPoint = p * cos(since * 3.0 * seed) + cross(axis, p) * sin(since * 3.0 * seed) + axis * dot(axis, p) * (1.0 - cos(since * 3.0 * seed));
      turned = normal * cos(since * 3.0 * seed) + cross(axis, normal) * sin(since * 3.0 * seed) + axis * dot(axis, normal) * (1.0 - cos(since * 3.0 * seed));
      vec3 hub = mix(mix(aFrom, wheel, out_), aTo, down * down);
      at = hub + turnedPoint * (1.0 - 0.4 * down) * (since > 0.0 ? smoothstep(3.0, 13.0, distance(hub, cameraPosition)) : 1.0);
    }
  #else
    place(p, normal, at, turned);
  #endif
  vNormal_ = turned; vWorld = at;
  gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

// coloured glass: it shows what stands behind it through its tint, mirrors the hall at a slant, has waves, bubbles, splinters that move inside
// and a ground edge that catches the light
export function buildGlass({spine = null, scute = false, clear = 0, shards = false} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {...LIGHT, uBorn: {value: 2}, uLift: {value: new Array(32).fill(0)}, uGlow: {value: 0}, uClear: {value: clear}, uGlint: {value: -99}, uNow: {value: 0}, uGalaxy: {value: 0}, uAlpha: {value: 1},
      ...(spine ? {uSpine: {value: spine}, uGirth: {value: 1}} : {})},
    defines: {...(spine ? {SPINE: ""} : {}), ...(scute ? {SCUTE: ""} : {}), ...(shards ? {SHARDS: ""} : {})},
    side: THREE.DoubleSide, vertexShader: VERTEX,
    fragmentShader: `${HALL_GLSL}
      uniform float uGlow, uClear, uBorn, uGlint, uAlpha; varying vec3 vColour, vPlate, vNormal_, vWorld, vLocal; varying float vEdge;
      void main() {
        vec3 look = normalize(vWorld - cameraPosition);
        vec3 normal = normalize(vNormal_);
        if (dot(normal, look) > 0.0) normal = -normal;
        vec3 wave = vec3(soft3(vWorld * 2.3 + vPlate.x * 17.0), soft3(vWorld * 2.3 + 11.0), soft3(vWorld * 2.3 + 23.0)) - 0.5;
        vec3 bent = normalize(normal + wave * 0.3);
        float facing = clamp(dot(-look, bent), 0.0, 1.0);
        vec3 behind = hall(normalize(refract(look, bent, 0.82) + bent * 0.04));
        vec3 mirrored = hall(reflect(look, bent));
        vec3 tint = mix(vColour, vec3(0.85, 0.95, 1.0), uClear);
        float lit = max(dot(normal, uSun), 0.0);
        // light that has come through the glass: the hall behind it, the sun caught inside, and a glow of its own depth
        vec3 colour = tint * (behind * 0.62 + 0.16 + uSunColour * (0.5 * lit + 0.9 * pow(max(dot(look, uSun), 0.0), 3.0)));
        colour *= 0.72 + 0.5 * soft3(vWorld * 0.9 - vPlate.x * 5.0);
        colour = mix(colour, mirrored, 0.06 + 0.75 * pow(1.0 - facing, 3.0));
        colour += uSunColour * pow(max(dot(reflect(look, bent), uSun), 0.0), 90.0) * 2.2;
        // where the sun stands behind a pane its light comes right through it, pane by pane
        float through = max(dot(normal, -uSun), 0.0) + pow(max(dot(look, uSun), 0.0), 2.0);
        colour += tint * uSunColour * through * (0.35 + 1.1 * fract(vPlate.x * 7.7)) * (1.0 - uClear * 0.75);
        colour *= 1.0 - uClear * 0.22;
        colour *= 0.78 + 0.5 * pow(0.5 + 0.5 * sin(vPlate.x * 40.0 + uTime * 1.3 + vWorld.x * 0.35 + vWorld.z * 0.35), 3.0);
        // needles of broken glass deep inside: they lie at two depths, so they shift against the surface as it turns
        for (int k = 1; k < 3; k++) {
          vec3 q = (vWorld + look * 0.45 * float(k)) * 1.7 + vec3(0.0, uTime * 0.22 * float(k), uTime * 0.15) + vPlate.x * 3.0;
          vec3 home = floor(q), f = fract(q) - 0.5;
          if (chance3(home + float(k) * 7.0) > 0.8) {
            vec3 way = normalize(vec3(chance3(home + 1.0), chance3(home + 2.0), chance3(home + 3.0)) - 0.5 + 0.01);
            float needle = smoothstep(0.1, 0.03, length(f - way * dot(f, way))) * smoothstep(0.48, 0.2, length(f));
            colour += mix(tint, vec3(1.0), 0.55) * needle * (1.2 / float(k));
          }
        }
        // splinters that move within, and bubbles
        vec3 cell = floor(vWorld * 4.0 + look * 1.7);
        float splinter = step(0.965, chance3(cell)) * pow(max(0.0, sin(chance3(cell + 3.0) * 40.0 + uTime * 3.0 + dot(look, cell) * 2.0)), 6.0);
        colour += mix(tint, vec3(1.0), 0.6) * splinter * 1.6;
        vec3 bubble = vWorld * 2.7; float ring = length(fract(bubble) - 0.5 - (vec3(chance3(floor(bubble)), chance3(floor(bubble) + 1.0), chance3(floor(bubble) + 2.0)) - 0.5) * 0.5);
        colour += vec3(0.5) * step(0.9, chance3(floor(bubble) + 9.0)) * smoothstep(0.05, 0.0, abs(ring - 0.13)) * behind;
        // the ground edge
        float edge = 1.0 - smoothstep(0.0, 0.16, vEdge);
        colour = mix(colour, tint * 0.6 + mirrored * 0.7 + uSunColour * lit * 0.35, edge * 0.7);
        colour += tint * uGlow;
        // one tooth after the other catches the sun (there the third number of a plate is the tooth's)
        colour += vec3(2.6, 2.3, 1.7) * exp(-(vPlate.z - uGlint) * (vPlate.z - uGlint) * 1.5);
        // a plate just born flashes
        colour += vec3(0.6) * smoothstep(0.008, 0.0, uBorn - vPlate.y) * step(uBorn, 1.5);
        // however much light falls on it, a pane keeps its colour and never burns out white
        float peak = max(colour.r, max(colour.g, colour.b));
        if (peak > 0.95) colour *= (0.95 + 0.25 * (1.0 - exp(-(peak - 0.95)))) / peak;
        gl_FragColor = vec4(colour, uAlpha);
      }`,
  });
}

// the dark lead between the plates, with a soft shine
export function buildLead({spine = null} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {...LIGHT, uBorn: {value: 2}, uLift: {value: new Array(32).fill(0)}, ...(spine ? {uSpine: {value: spine}, uGirth: {value: 1}} : {})},
    defines: spine ? {SPINE: ""} : {}, side: THREE.DoubleSide, vertexShader: VERTEX,
    fragmentShader: `${HALL_GLSL}
      varying vec3 vNormal_, vWorld;
      void main() {
        vec3 look = normalize(vWorld - cameraPosition), normal = normalize(vNormal_);
        if (dot(normal, look) > 0.0) normal = -normal;
        vec3 mirrored = hall(reflect(look, normal));
        gl_FragColor = vec4(vec3(0.045, 0.05, 0.06) * (0.6 + max(dot(normal, uSun), 0.0) * 2.0) + mirrored * 0.11, 1.0);
      }`,
  });
}

// ---------- plates ----------
// `surface(u, v)` gives a point; u along, v around or across. It is cut into `along` x `across` panes of uneven shape, each inset from its lead
// joint and domed. `paint(u, v)` gives a pane's colour, `born(u, v)` when it is there (0 to 1), `band(u)` its frequency. With `spine` the point
// is (share of the spine, aside, up). Returns {glass, lead} geometries.
export function buildPlates(surface, {along, across, paint, born = () => 0, band = () => 0, random, closed = true, raise = 0.06, inset = 0.09, spine = false, flip = false}) {
  const glass = {position: [], normal: [], colour: [], aPlate: [], aEdge: []};
  const lead = {position: [], normal: [], colour: [], aPlate: [], aEdge: []};
  const columns = closed ? across : across + 1;
  const grid = Array.from({length: along + 1}, (_, i) => Array.from({length: columns}, (_, j) => {
    const inner = i > 0 && i < along && (closed || (j > 0 && j < across));
    return [(i + (inner ? (random() - 0.5) * 0.55 : 0) + (i > 0 && i < along && j % 2 ? 0.25 : 0)) / along, (j + (inner ? (random() - 0.5) * 0.5 : 0)) / across];
  }));
  // a point, and the outward normal there; in the space of a spine one share of the length counts for `stretch` units
  const stretch = spine || 1;
  const world = (p) => new THREE.Vector3(spine ? p.x * stretch : p.x, p.y, p.z);
  const at = (u, v) => {
    const p = surface(u, v);
    const a = world(surface(Math.min(1, u + 0.004), v)).sub(world(surface(Math.max(0, u - 0.004), v)));
    const b = world(surface(u, v + 0.004)).sub(world(surface(u, v - 0.004)));
    const n = a.cross(b).normalize().multiplyScalar(flip ? -1 : 1);
    return {p, n};
  };
  const push = (into, point, lifted, colourValue, plate, edge) => {
    const p = point.p, n = point.n;
    into.position.push(p.x + n.x * lifted / stretch, p.y + n.y * lifted, p.z + n.z * lifted);
    into.normal.push(n.x, n.y, n.z);
    into.colour.push(colourValue.r, colourValue.g, colourValue.b);
    into.aPlate.push(...plate);
    into.aEdge.push(edge);
  };
  const dark = new THREE.Color(0x000000);
  for (let i = 0; i < along; i += 1) for (let j = 0; j < across; j += 1) {
    const next = closed ? (j + 1) % across : j + 1;
    const corners = [grid[i][j], grid[i + 1][j], grid[i + 1][next], grid[i][next]].map(([u, v], k) => [u, k > 1 && closed && next === 0 ? v + 1 : v]);
    const middle = corners.reduce((sum, [u, v]) => [sum[0] + u / 4, sum[1] + v / 4], [0, 0]);
    const plate = [random(), born(middle[0], middle[1]), band(middle[0])];
    const tint = paint(middle[0], middle[1]).clone().multiplyScalar(0.8 + random() * 0.45);
    // the lead: the whole cell just under the glass, split in two so that it follows the form
    const centre = at(...middle);
    for (let k = 0; k < 4; k += 1) {
      const a = corners[k], b = corners[(k + 1) % 4];
      const edgeMiddle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const [one, two] of [[a, edgeMiddle], [edgeMiddle, b]]) {
        const [p, q] = [at(...one), at(...two)];
        push(lead, p, -0.015, dark, plate, 0);
        push(lead, q, -0.015, dark, plate, 0);
        push(lead, centre, -0.015, dark, plate, 1);
        // the glass: inset towards the middle, raised at its edge and domed
        const pull = ([u, v]) => at(u + (middle[0] - u) * inset, v + (middle[1] - v) * inset);
        const [gp, gq] = [pull(one), pull(two)];
        push(glass, gp, raise * 0.5, tint, plate, 0);
        push(glass, gq, raise * 0.5, tint, plate, 0);
        push(glass, centre, raise * 1.8, tint, plate, 1);
      }
    }
  }
  const make = (data) => {
    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of [["position", 3], ["normal", 3], ["colour", 3], ["aPlate", 3], ["aEdge", 1]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size));
    return geometry;
  };
  return {glass: make(glass), lead: make(lead)};
}
