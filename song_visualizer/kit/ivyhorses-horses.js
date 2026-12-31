// The riders of Old Carousel, Slow Stars: horses and lions carved out of wood, with flaking paint, golden harness and locks cut with a knife. As long as they hang on their poles they stand in
// their carved leap; when they come alive (`alive`) they walk, turn their heads, and their paint is whole again.
import * as THREE from "three";
import {AIR, HIDE, NOISE} from "./ivyhorses-air.js";
import {awayFromLines, buildSmoothSkin, findLegShare, joinSoftly} from "./smooth-skin.js";

// Everything is in metres: x ahead, y up, z to the side; `METRE` is how many units of the scene one is (a dancer of 1.75 m stands 7.5 units high)
export const METRE = 4.3;
const mixed = (a, b, share) => a.map((one, axis) => one + (b[axis] - one) * share);
const bothSides = (list) => list.flatMap(([a, b, ...thick]) => [[a, b, ...thick], [[a[0], a[1], -a[2]], [b[0], b[1], -b[2]], ...thick]]);
const strand = (pointList, thickList) => pointList.slice(1).map((point, number) => [pointList[number], point, thickList[number], thickList[number + 1]]);

const KIND_DICT = {
  horse: {
    hip: {y: 1.06, x: [0.40, 0.40, -0.56, -0.56], z: [0.155, -0.155, 0.16, -0.16]}, knee: 0.56, neck: [0.46, 1.25], low: [-1.34, -0.05, -0.42], high: [1.40, 2.12, 0.42],
    body: [[[-0.44, 1.14, 0], [0.34, 1.13, 0], 0.255, 0.265], [[-0.56, 1.19, 0.05], [-0.42, 1.16, 0.05], 0.225, 0.22], [[-0.56, 1.19, -0.05], [-0.42, 1.16, -0.05], 0.225, 0.22], [[0.38, 1.10, 0], [0.54, 1.16, 0], 0.235, 0.20], [[0.50, 1.22, 0], [0.72, 1.56, 0], 0.205, 0.140], [[0.72, 1.56, 0], [0.90, 1.80, 0], 0.138, 0.105],
      [[0.90, 1.81, 0], [1.20, 1.52, 0], 0.108, 0.066], [[1.20, 1.52, 0], [1.27, 1.45, 0], 0.066, 0.058], [[0.98, 1.64, 0], [1.10, 1.52, 0], 0.088, 0.052], ...bothSides([[[0.86, 1.90, 0.05], [0.90, 2.03, 0.065], 0.034, 0.010]])],
    legs: (x, z, isHind) => [[[x, 1.11, z], [x, 0.56, z], isHind ? 0.150 : 0.118, isHind ? 0.062 : 0.058], [[x, 0.56, z], [x, 0.16, z], 0.054, 0.038], [[x, 0.16, z], [x + 0.045, 0.045, z], 0.042, 0.066]],
    hair: () => {
      const crest = (s) => (s < 0.55 ? mixed([0.93, 1.93, 0], [0.62, 1.68, 0], s / 0.55) : mixed([0.62, 1.68, 0], [0.32, 1.40, 0], (s - 0.55) / 0.45)), list = [];
      for (let lock = 0; lock < 11; lock += 1) { const s = lock / 10, at = crest(s), long = 0.30 + 0.07 * Math.sin(lock * 2.3); for (const side of [1, -1]) { const short = side > 0 ? 1 : 0.55, [x, y] = at; list.push(...strand([[x, y, 0], [x - 0.07, y + 0.012, side * 0.075], [x - 0.13 * short, y - 0.42 * long * short, side * 0.165], [x - 0.10 - 0.13 * short, y - long * short, side * 0.150]], [0.036, 0.040, 0.032, 0.010])); } }
      for (const side of [-1, 0, 1]) list.push(...strand([[0.90, 1.92, side * 0.02], [1.01, 1.88, side * 0.035], [1.07, 1.75, side * 0.04]], [0.030, 0.024, 0.008]));
      for (const side of [-1, 0, 1]) list.push(...strand([[-0.76, 1.28, 0], [-0.92, 1.30, side * 0.03], [-1.08, 1.12, side * 0.08], [-1.12, 0.84, side * 0.10], [-1.24, 0.55 + 0.06 * side, side * 0.13]], [0.045, 0.060, 0.068, 0.055, 0.012]));
      return list;
    },
    eye: [1.005, 1.755], nose: [1.262, 1.475],
  },
  lion: {
    hip: {y: 0.88, x: [0.38, 0.38, -0.52, -0.52], z: [0.150, -0.150, 0.15, -0.15]}, knee: 0.47, neck: [0.42, 1.05], low: [-1.36, -0.05, -0.50], high: [1.24, 1.74, 0.50],
    body: [[[-0.44, 0.96, 0], [0.34, 0.97, 0], 0.215, 0.245], [[-0.54, 0.98, 0], [-0.44, 0.96, 0], 0.205, 0.21], [[0.40, 1.00, 0], [0.70, 1.25, 0], 0.225, 0.185], [[0.72, 1.30, 0], [0.86, 1.28, 0], 0.165, 0.130], [[0.86, 1.24, 0], [1.02, 1.205, 0], 0.096, 0.080], [[0.86, 1.33, 0], [1.02, 1.27, 0], 0.055, 0.042], ...bothSides([[[0.70, 1.43, 0.11], [0.70, 1.48, 0.135], 0.050, 0.036]]),
      ...strand([[-0.72, 1.04, 0], [-0.94, 1.02, 0], [-1.10, 0.78, 0], [-1.16, 0.62, 0]], [0.045, 0.034, 0.028, 0.026])],
    legs: (x, z, isHind) => [[[x, 0.94, z], [x, 0.47, z], isHind ? 0.150 : 0.125, 0.074], [[x, 0.47, z], [x, 0.11, z], 0.068, 0.056], [[x - 0.01, 0.062, z], [x + 0.095, 0.052, z], 0.068, 0.060]],
    hair: () => {
      const list = [];
      for (let ring = 0; ring < 4; ring += 1) for (let lock = 0; lock < 15; lock += 1) { const way = (lock + (ring % 2) * 0.5) / 15 * Math.PI * 2, back = ring * 0.115, r = 0.155 + 0.018 * ring, middle = [0.74 - back, 1.31 - back * 0.72], up = Math.cos(way), side = Math.sin(way), long = 0.15 + 0.045 * ring + 0.05 * Math.max(0, -up); list.push(...strand([[middle[0], middle[1] + up * r, side * r], [middle[0] - 0.045, middle[1] + up * (r + long * 0.62) - 0.02, side * (r + long * 0.55)], [middle[0] - 0.13, middle[1] + up * (r + long) - 0.07 * (1 + ring * 0.3), side * (r + long * 0.62)]], [0.048, 0.046, 0.010])); }
      list.push(...strand([[-1.14, 0.68, 0], [-1.20, 0.54, 0], [-1.26, 0.38, 0]], [0.034, 0.062, 0.010]));
      return list;
    },
    eye: [0.915, 1.345], nose: [1.075, 1.255],
  },
};

// How a point of the standing animal moves. `aStand`: place and turn; `aWalk`: the step it is in, how much it lives (0 the carved leap, 1 walking), its light, and how steep its way is;
// `aMore`: its own size, how far it turns its head, the number of its coat
const poseOf = ({hip, knee, neck}) => `
  attribute vec4 aStand, aWalk; attribute vec3 aMore; uniform float flip;
  vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
  vec3 findAnimal(vec3 p, vec3 bone, inout vec3 n) {
    float leg = bone.x, much = bone.y, side = mod(leg, 2.0), hind = step(1.5, leg), alive = aWalk.y, ph = aWalk.x + side * 3.14159 + hind * 0.85;
    float hip = mix(mix(1.02 - 0.44 * side, -0.62 - 0.22 * side, hind), 0.42 * sin(ph), alive), knee = mix(mix(1.62 - 0.36 * side, 0.52 + 0.20 * side, hind), 0.80 * max(cos(ph), 0.0), alive);
    vec2 hipAt = vec2(mix(${hip.x[0].toFixed(2)}, ${hip.x[2].toFixed(2)}, hind), ${hip.y.toFixed(2)}), kneeAt = vec2(hipAt.x, ${knee.toFixed(2)}); float low = smoothstep(0.08, -0.08, p.y - kneeAt.y) * much; p.xy = kneeAt + turned(p.xy - kneeAt, -knee * low); p.xy = hipAt + turned(p.xy - hipAt, hip * much); n.xy = turned(n.xy, hip * much - knee * low);
    // the neck: it nods with the step, and turns to the side it looks to
    vec2 neckAt = vec2(${neck[0].toFixed(2)}, ${neck[1].toFixed(2)}); float up_ = smoothstep(0.0, 0.62, dot(p.xy - neckAt, vec2(0.62, 0.78))) * step(neckAt.x - 0.25, p.x) * (1.0 - much), nod = alive * (0.055 * sin(aWalk.x * 2.0 + 0.6) + 0.03 * sin(time * 0.7 + aStand.x)) * up_, look = aMore.y * up_;
    p.xy = neckAt + turned(p.xy - neckAt, nod); n.xy = turned(n.xy, nod); p.xz = vec2(neckAt.x, 0.0) + turned(p.xz - vec2(neckAt.x, 0.0), look); n.xz = turned(n.xz, look);
    // locks and tail move only on a living one
    float hair = step(0.5, bone.z), tail = smoothstep(-0.70, -1.15, p.x); p.z += alive * (hair * 0.022 * sin(time * 2.6 + p.x * 9.0 + p.y * 5.0) + tail * 0.12 * sin(time * 1.3 + aStand.z + p.y * 2.0)); p.y += alive * 0.022 * cos(aWalk.x * 2.0);
    p *= aMore.x * ${METRE.toFixed(1)}; p.xy = turned(p.xy, aWalk.w); n.xy = turned(n.xy, aWalk.w); float c = cos(aStand.w), s = sin(aStand.w); p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz; return (aStand.xyz + p) * vec3(1.0, flip, 1.0);
  }`;

const COAT = `
  vec3 coatOf(float number) { return number < 0.5 ? vec3(0.93, 0.90, 0.84) : number < 1.5 ? vec3(0.34, 0.47, 0.50) : number < 2.5 ? vec3(0.80, 0.43, 0.23) : number < 3.5 ? vec3(0.46, 0.55, 0.38) : number < 4.5 ? vec3(0.80, 0.52, 0.48) : number < 5.5 ? vec3(0.88, 0.76, 0.52) : vec3(0.86, 0.60, 0.26); }
  vec3 clothOf(float number) { return number < 0.5 ? vec3(0.52, 0.09, 0.12) : number < 1.5 ? vec3(0.78, 0.44, 0.22) : number < 2.5 ? vec3(0.10, 0.28, 0.30) : number < 3.5 ? vec3(0.62, 0.16, 0.18) : number < 4.5 ? vec3(0.14, 0.26, 0.40) : number < 5.5 ? vec3(0.13, 0.32, 0.24) : vec3(0.42, 0.10, 0.20); }`;

// `most`: how many there can be at once. `set(list)`: [{x, y, z, turn, step, alive, level, steep, size, look, coat}]. `flaked`: how much of the paint has come off, from 0 to 1
export function buildRiders(air, kind, {most = 16} = {}) {
  const own = KIND_DICT[kind], legList = own.hip.x.map((x, leg) => own.legs(x, own.hip.z[leg], leg > 1)), hairList = own.hair(), isLion = kind === "lion";
  const findBody = (x, y, z) => awayFromLines(own.body, 0.07, x, y, z), findLeg = (leg, x, y, z) => awayFromLines(legList[leg], 0.04, x, y, z), findAll = (x, y, z) => joinSoftly(findBody(x, y, z), Math.min(...[0, 1, 2, 3].map((leg) => findLeg(leg, x, y, z))), 0.09);
  const body = buildSmoothSkin({awayAt: findAll, low: own.low, high: own.high, step: 0.025, findBone: (x, y, z) => [...findLegShare(findLeg, findBody, x, y, z, {reach: 0.09, soft: 0.20}), 0]});
  const hair = buildSmoothSkin({awayAt: (x, y, z) => awayFromLines(hairList, 0.012, x, y, z), low: own.low, high: own.high, step: 0.021, findBone: () => [0, 0, 1]});
  const start = body.spot.length / 3, geometry = new THREE.InstancedBufferGeometry(), live = (wide) => new THREE.InstancedBufferAttribute(new Float32Array(most * wide), wide).setUsage(THREE.DynamicDrawUsage), stand = live(4), walk = live(4), more = live(3), flaked = {value: 0.5};
  for (const name of ["spot", "normal", "bone"]) geometry.setAttribute({spot: "position", normal: "normal", bone: "aBone"}[name], new THREE.Float32BufferAttribute([...body[name], ...hair[name]], 3));
  geometry.setIndex([...body.list, ...hair.list.map((one) => one + start)]);
  geometry.setAttribute("aStand", stand); geometry.setAttribute("aWalk", walk); geometry.setAttribute("aMore", more);
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flaked, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `uniform float time; attribute vec3 aBone; ${poseOf(own)} varying vec3 vWorld, vNormal_, vOwn; varying float vHair, vLevel, vAlive, vCoat; void main() { vec3 n = normal; vWorld = findAnimal(position, aBone, n); vNormal_ = n; vOwn = position; vHair = aBone.z; vLevel = aWalk.z; vAlive = aWalk.y; vCoat = aMore.z; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${COAT} uniform float flip, flaked; varying vec3 vWorld, vNormal_, vOwn; varying float vHair, vLevel, vAlive, vCoat;
        void main() {
          ${HIDE} vec3 at = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n; vec3 q = vOwn; float side = abs(q.z), near_ = smoothstep(40.0, 8.0, length(cameraPosition - vWorld)), seed = floor(vCoat + 0.5) * 7.0;
          vec3 coat = coatOf(vCoat), cloth = clothOf(vCoat), paint = coat * (0.90 + 0.14 * noise2(q.xy * 5.0 + seed)), gold = mix(vec3(0.58, 0.34, 0.11), vec3(1.0, 0.76, 0.34), 0.35 + 0.65 * noise2(q.xy * 16.0 + q.z * 9.0)); float gilt = 0.0, jewel = 0.0;
          float shade = vHair > 0.5 ? 1.0 : 0.0; paint = mix(paint, ${isLion ? "vec3(0.42, 0.17, 0.07)" : "mix(coat * vec3(0.52, 0.36, 0.28), vec3(0.97, 0.90, 0.74), step(0.5, mod(floor(vCoat + 0.5), 2.0)))"}, shade); if (vHair > 0.5) paint *= 0.72 + 0.45 * noise2(vec2(q.x * 26.0 + q.z * 12.0, q.y * 7.0));
          if (vHair < 0.5) {
            ${isLion ? "float dark = smoothstep(0.22, 0.05, q.y); paint = mix(paint, vec3(0.96, 0.84, 0.60), smoothstep(0.84, 0.74, q.y) * step(0.45, q.y) * 0.5 + smoothstep(1.24, 1.18, q.y) * step(0.86, q.x) * 0.6);"
    : "paint = mix(paint, paint * vec3(0.62, 0.60, 0.62), smoothstep(0.42, 0.16, q.y) * 0.8); paint = mix(paint, mix(paint * 0.80, vec3(1.0), 0.5), smoothstep(0.45, 0.62, noise2(q.xy * 11.0 + seed)) * smoothstep(-0.1, -0.5, q.x) * smoothstep(0.85, 1.05, q.y) * 0.5); paint = mix(paint, gold * 0.75, smoothstep(0.098, 0.090, q.y)); gilt = smoothstep(0.098, 0.090, q.y);"}
            // saddle cloth with a golden border, girth, and the straps over breast and rump with their round jewels
            float back_ = ${isLion ? "0.98" : "1.14"}, rideX = (q.x + 0.07) / 0.27, rideY = (back_ + 0.02 - q.y) / 0.22, ride = max(abs(rideX), rideY + 0.18 * rideX * rideX), inside_ = smoothstep(1.02, 0.98, ride), border = smoothstep(0.80, 0.84, ride) * inside_, seat = smoothstep(0.62, 0.56, max(abs(rideX) * 1.05, (back_ + ${isLion ? "0.14" : "0.17"} - q.y) / 0.10)); paint = mix(paint, cloth * (0.75 + 0.45 * noise2(q.xy * 40.0)), inside_); paint = mix(paint, vec3(0.25, 0.12, 0.06) * (0.8 + 0.5 * noise2(q.xz * 9.0)), seat); gilt = max(gilt, border); jewel = max(jewel, border * smoothstep(0.30, 0.18, length(vec2(fract(q.x * 14.0) - 0.5, (ride - 0.91) * 5.0))));
            float girth = smoothstep(0.030, 0.024, abs(q.x + 0.05)) * step(q.y, back_ - 0.16), breast = smoothstep(0.034, 0.027, abs(q.y - back_ + 0.05 + 0.32 * (q.x - 0.30))) * step(0.16, q.x) * step(q.x, 0.80) * step(q.y, back_ + 0.12), rump = smoothstep(0.032, 0.025, abs(q.y - back_ - 0.02 + 0.10 * (q.x + 0.4))) * step(q.x, -0.30) * step(-0.90, q.x); gilt = max(gilt, max(girth * 0.8, max(breast, rump))); jewel = max(jewel, max(breast * smoothstep(0.36, 0.24, abs(fract(q.x * 9.0 + side * 4.0) - 0.5) * 2.0), rump * smoothstep(0.36, 0.24, abs(fract(q.x * 9.0 + side * 5.0) - 0.5) * 2.0)));
            ${isLion ? "" : "vec2 h = q.xy - vec2(0.90, 1.81); float along = dot(h, vec2(0.719, -0.695)), across = dot(h, vec2(0.695, 0.719)), strap = step(0.0, along) * step(abs(across), 0.16) * max(smoothstep(0.016, 0.011, abs(along - 0.075)), smoothstep(0.016, 0.011, abs(along - 0.30))) + smoothstep(0.014, 0.009, abs(across + 0.030)) * step(0.07, along) * step(along, 0.31); gilt = max(gilt, clamp(strap, 0.0, 1.0));"}
            // the face: eye with a lid and a spark, nostril, mouth
            vec2 e = q.xy - vec2(${own.eye.map((one) => one.toFixed(3)).join(", ")}); float isSide = step(0.035, side), eye_ = smoothstep(0.026, 0.020, length(e * vec2(0.85, 1.25))) * isSide, lid = smoothstep(0.044, 0.034, length(e * vec2(0.80, 1.1) - vec2(0.0, 0.006))) * isSide, nose = smoothstep(0.018, 0.010, length((q.xy - vec2(${own.nose.map((one) => one.toFixed(3)).join(", ")})) * vec2(1.2, 0.8))); paint = mix(paint, vec3(0.16, 0.08, 0.05), lid * 0.8); paint = mix(paint, vec3(0.20, 0.10, 0.04), eye_); paint = mix(paint, vec3(0.02), smoothstep(0.013, 0.009, length(e))* isSide); paint = mix(paint, vec3(0.95), smoothstep(0.007, 0.004, length(e - vec2(0.006, 0.009))) * isSide); paint = mix(paint, vec3(0.13, 0.06, 0.05), nose * 0.9); gilt *= 1.0 - lid;
          }
          paint = mix(paint, gold, gilt);
          // where the paint has come off: first the pale ground, then grey wood with its grain and long cracks
          float chip = 0.50 * noise2(q.xy * 7.0 + q.z * 5.0 + seed) + 0.32 * noise2(q.xy * 19.0 + q.z * 13.0 + seed) + 0.18 * noise2(q.xy * 47.0 + q.z * 31.0), limit = mix(1.1, 0.40, flaked * (1.0 - vAlive)), off_ = smoothstep(limit + 0.010, limit + 0.022, chip), ground = smoothstep(limit - 0.012, limit, chip) * (1.0 - off_); float grain = noise2(vec2(q.x * 5.0 + q.z * 3.0, q.y * 60.0 + 4.0 * noise2(q.xy * 3.0))), crack = smoothstep(0.055, 0.02, abs(fract(q.y * 6.5 + 0.35 * noise2(vec2(q.x * 2.2, q.y * 3.0)) + side) - 0.5)) * smoothstep(0.45, 0.6, noise2(vec2(q.x * 3.0 + 4.0, q.y * 5.0))); vec3 wood = mix(vec3(0.36, 0.27, 0.20), vec3(0.70, 0.58, 0.45), grain) * (1.0 - 0.6 * crack);
          vec3 color = mix(mix(paint, vec3(0.88, 0.83, 0.72), ground), wood, off_); float gloss = (1.0 - off_) * (0.35 + 0.65 * gilt); n = normalize(n + 0.30 * near_ * vec3(chip - 0.5, ground - off_ * 0.4, 0.5 - chip) + 0.10 * (vHair > 0.5 ? 1.0 : 0.0) * vec3(noise2(q.xy * 30.0) - 0.5));
          // a little light of their own side: they hang between the bulbs and the bright floor, which throws light up at them
          vec3 back = reflect(-view, n), lit_ = lightIt(color, n, at) * 1.25 + color * (mix(skyLow, vec3(dot(skyLow, vec3(0.333))), 0.5) * (0.30 + 0.16 * max(dot(n, view), 0.0)) + vec3(1.0, 0.74, 0.50) * lamps * (0.30 + 0.25 * max(dot(n, view), 0.0))); lit_ = mix(lit_, color * 1.6 * airAt(normalize(vec3(back.x, abs(back.y), back.z)), 0.0) + color * vec3(1.0, 0.66, 0.34) * lamps * 0.55, gilt * (1.0 - off_) * 0.55); lit_ += sunColour * gloss * pow(max(dot(back, sunWay), 0.0), 26.0) * 0.5 + vec3(1.0, 0.72, 0.42) * lamps * gloss * 0.35 * pow(max(dot(normalize(back.xz + 1e-4), normalize(at.xz + 1e-4)), 0.0) * smoothstep(0.0, 0.5, back.y), 6.0);
          float edge = pow(1.0 - max(dot(n, view), 0.0), 2.6); lit_ += jewel * (1.0 - off_) * mix(vec3(1.0, 0.34, 0.16), vec3(0.30, 0.86, 0.74), step(0.5, fract(q.x * 4.5))) * (0.10 + 0.9 * vLevel); lit_ += edge * vAlive * mix(vec3(0.40, 0.58, 1.0), vec3(1.0, 0.72, 0.46), smoothstep(0.5, 1.7, q.y)) * stars * (0.20 + 0.65 * vLevel);
          gl_FragColor = vec4(intoAir(lit_, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });

  return {meshList, flaked, set(list) {
    list.slice(0, most).forEach(({x, y, z, turn = 0, step = 0, alive = 0, level = 0, steep = 0, size = 1, look = 0, coat = 0}, number) => { stand.setXYZW(number, x, y, z, turn); walk.setXYZW(number, step, alive, level, steep); more.setXYZ(number, size, look, coat); });
    stand.needsUpdate = walk.needsUpdate = more.needsUpdate = true;
    geometry.instanceCount = Math.min(most, list.length);
    meshList.forEach((mesh) => { mesh.visible = list.length > 0; });
  }};
}

// The step an animal is in after so many units of way, so that its feet stay where they stand
export const stepAfter = (units, size = 1) => units / (0.42 * 1.02 * METRE * size);
