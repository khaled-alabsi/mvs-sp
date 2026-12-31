// The camels of Caravan of Stars. Each is one smooth body whose legs swing from hip and knee and fold when it kneels. By day they are dark shapes with their loads; at night the body turns
// into deep blue glass, stars sit on it, and thin lines join the brightest ones like a drawn constellation.
import * as THREE from "three";
import {AIR, NOISE} from "./starcaravan-air.js";
import {THROUGH_LAKE} from "./starcaravan-land.js";
import {buildRandom} from "./song.js";

// Everything is in metres: x ahead, y up, z to the side; `METRE` is how many units of the scene one is (a dancer of 1.75 m stands 7.5 units high)
export const METRE = 4.3;
const HIP = {y: 1.25, x: [0.50, 0.50, -0.62, -0.62], z: [0.20, -0.20, 0.19, -0.19]}, KNEE = 0.64;

// Capsules: from, to, and how thick at both ends. The first list is the body, the second its load, the third the four legs
const BODY = [
  [[-0.62, 1.36, 0], [0.52, 1.36, 0], 0.35, 0.36], [[-0.50, 1.50, 0], [0.30, 1.52, 0], 0.26, 0.26], [[-0.10, 1.66, 0], [-0.12, 1.98, 0], 0.27, 0.10], [[0.55, 1.34, 0], [0.98, 1.16, 0], 0.27, 0.17], [[0.98, 1.16, 0], [1.26, 1.36, 0], 0.165, 0.125],
  [[1.26, 1.36, 0], [1.40, 1.92, 0], 0.120, 0.095], [[1.40, 1.98, 0], [1.58, 1.98, 0], 0.125, 0.105], [[1.58, 1.97, 0], [1.83, 1.87, 0], 0.095, 0.072], [[1.83, 1.87, 0], [1.88, 1.83, 0], 0.075, 0.062], [[1.36, 2.07, 0.075], [1.31, 2.17, 0.10], 0.030, 0.016], [[1.36, 2.07, -0.075], [1.31, 2.17, -0.10], 0.030, 0.016],
  [[-0.94, 1.44, 0], [-1.03, 1.10, 0], 0.035, 0.026], [[-1.03, 1.10, 0], [-1.05, 0.86, 0], 0.030, 0.045]];
const LOAD = [[[-0.42, 1.40, 0.40], [0.20, 1.40, 0.40], 0.17, 0.17], [[-0.42, 1.40, -0.40], [0.20, 1.40, -0.40], 0.17, 0.17], [[-0.36, 1.78, 0.18], [0.14, 1.78, 0.18], 0.10, 0.10], [[-0.36, 1.78, -0.18], [0.14, 1.78, -0.18], 0.10, 0.10]];
const LEGS = HIP.x.map((x, leg) => { const z = HIP.z[leg], isHind = leg > 1; return [[[x, HIP.y + 0.05, z], [x, KNEE, z], isHind ? 0.175 : 0.135, 0.068], [[x, KNEE, z], [x, 0.10, z], 0.066, 0.046], [[x - 0.01, 0.065, z], [x + 0.07, 0.060, z], 0.072, 0.066]]; });

const clamp = (value) => Math.min(1, Math.max(0, value));
function awayFrom([a, b, thickA, thickB], x, y, z) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], share = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * share, py - by * share, pz - bz * share) - thickA - (thickB - thickA) * share;
}
const joined = (one, two, soft) => { const share = clamp(0.5 + 0.5 * (two - one) / soft); return two + (one - two) * share - soft * share * (1 - share); };
const findBody = (x, y, z) => BODY.reduce((best, part) => joined(best, awayFrom(part, x, y, z), 0.09), 9), findLoad = (x, y, z) => LOAD.reduce((best, part) => joined(best, awayFrom(part, x, y, z), 0.06), 9);
const findLeg = (leg, x, y, z) => LEGS[leg].reduce((best, part) => joined(best, awayFrom(part, x, y, z), 0.05), 9);

// The surface as a net of small faces: one point in each cell that the surface runs through, joined with its neighbours
function buildSkin(isLoad) {
  const STEP = 0.030, LOW = [-1.17, -0.06, -0.66], COUNT = [106, 78, 45], [wide, tall, deep] = COUNT, value = new Float32Array(wide * tall * deep), at = (i, j, k) => (k * tall + j) * wide + i, placeOf = (i, j, k) => [LOW[0] + i * STEP, LOW[1] + j * STEP, LOW[2] + k * STEP];
  const awayAt = isLoad ? findLoad : (x, y, z) => { let legs = 9; for (let leg = 0; leg < 4; leg += 1) legs = Math.min(legs, findLeg(leg, x, y, z)); return joined(findBody(x, y, z), legs, 0.10); };
  for (let k = 0; k < deep; k += 1) for (let j = 0; j < tall; j += 1) for (let i = 0; i < wide; i += 1) value[at(i, j, k)] = awayAt(...placeOf(i, j, k));
  const numberOf = new Int32Array(value.length).fill(-1), spot = [], normal = [], bone = [], list = [];
  for (let k = 0; k < deep - 1; k += 1) for (let j = 0; j < tall - 1; j += 1) for (let i = 0; i < wide - 1; i += 1) {
    const corner = []; for (let c = 0; c < 8; c += 1) corner.push(value[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]);
    const inside = corner.filter((one) => one < 0).length; if (!inside || inside === 8) continue;
    let sum = [0, 0, 0], many = 0;
    for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) if ((corner[a] < 0) !== (corner[b] < 0)) { const share = corner[a] / (corner[a] - corner[b]); [0, 1, 2].forEach((axis) => { const one = (a >> axis) & 1, two = (b >> axis) & 1; sum[axis] += one + (two - one) * share; }); many += 1; }
    const [x0, y0, z0] = placeOf(i, j, k), x = x0 + sum[0] / many * STEP, y = y0 + sum[1] / many * STEP, z = z0 + sum[2] / many * STEP, e = 0.012;
    numberOf[at(i, j, k)] = spot.length / 3; spot.push(x, y, z);
    const slope = [awayAt(x + e, y, z) - awayAt(x - e, y, z), awayAt(x, y + e, z) - awayAt(x, y - e, z), awayAt(x, y, z + e) - awayAt(x, y, z - e)], long = Math.hypot(...slope) || 1; normal.push(...slope.map((one) => one / long));
    // which leg moves this point, how much of it, and whether it is load
    let best = 0; for (let leg = 1; leg < 4; leg += 1) if (findLeg(leg, x, y, z) < findLeg(best, x, y, z)) best = leg;
    const much = isLoad ? 0 : clamp((findBody(x, y, z) - findLeg(best, x, y, z) + 0.10) / 0.24); bone.push(best, much * much * (3 - 2 * much), isLoad ? 1 : 0);
  }
  const face = (a, b, c, d, isTurned) => { const four = [a, b, c, d].map((one) => numberOf[one]); if (four.some((one) => one < 0)) return; const [p, q, r, s] = isTurned ? four.reverse() : four; list.push(p, q, r, p, r, s); };
  for (let k = 1; k < deep - 1; k += 1) for (let j = 1; j < tall - 1; j += 1) for (let i = 1; i < wide - 1; i += 1) {
    const here = value[at(i, j, k)] < 0;
    if (here !== value[at(i + 1, j, k)] < 0) face(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), !here);
    if (here !== value[at(i, j + 1, k)] < 0) face(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), !here);
    if (here !== value[at(i, j, k + 1)] < 0) face(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), !here);
  }

  return {spot, normal, bone, list};
}

// How a point of the resting camel moves. `aStand`: place and turn; `aWalk`: the step it is in, how far it stands (0 kneels, 1 stands), its light, and how steep its way is; `aSize`: its own size
const POSE = `
  attribute vec4 aStand, aWalk; attribute float aSize; uniform float flip;
  vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
  vec3 findCamel(vec3 p, vec3 bone, inout vec3 n) {
    float leg = bone.x, much = bone.y, side = mod(leg, 2.0), hind = step(1.5, leg), fold = 1.0 - aWalk.y, ph = aWalk.x + side * 3.14159 + hind * 0.85, hip = 0.33 * sin(ph) * (1.0 - fold), knee = 0.62 * max(cos(ph), 0.0) * (1.0 - fold); hip += 1.22 * fold; knee += 2.46 * fold;
    vec2 hipAt = vec2(mix(0.50, -0.62, hind), ${HIP.y.toFixed(2)}), kneeAt = vec2(hipAt.x, ${KNEE.toFixed(2)}); float low = smoothstep(0.08, -0.08, p.y - kneeAt.y) * much; p.xy = kneeAt + turned(p.xy - kneeAt, -knee * low); p.xy = hipAt + turned(p.xy - hipAt, hip * much); n.xy = turned(n.xy, hip * much - knee * low);
    p.y -= ${(HIP.y - KNEE).toFixed(2)} + 0.60 - (${(HIP.y - KNEE).toFixed(2)} * cos(1.22 * fold) + 0.60 * cos(1.24 * fold)); float neck = smoothstep(0.65, 1.5, p.x); p.y += neck * (0.045 * sin(aWalk.x * 2.0 + 0.6) * (1.0 - fold) + 0.02 * sin(time * 0.8 + aStand.x)) - 0.018 * cos(aWalk.x * 2.0) * (1.0 - fold); p.z += neck * 0.03 * sin(time * 0.6 + aStand.z);
    p *= aSize * ${METRE.toFixed(1)}; p.xy = turned(p.xy, aWalk.w); n.xy = turned(n.xy, aWalk.w); float c = cos(aStand.w), s = sin(aStand.w); p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz; return (aStand.xyz + p) * vec3(1.0, flip, 1.0);
  }`;

// The stars that are joined by lines, each with the leg that moves it
const JOINT_LIST = [[1.86, 1.85, 0], [1.46, 2.05, 0], [1.33, 1.64, 0], [1.12, 1.20, 0], [0.72, 1.30, 0], [0.34, 1.68, 0], [-0.12, 2.06, 0], [-0.52, 1.72, 0], [-0.92, 1.45, 0], [-1.04, 0.88, 0]].map((place) => ({place, bone: [0, 0, 0]}));
const LEG_JOINTS = HIP.x.map((x, leg) => [[x, 1.22, HIP.z[leg]], [x, KNEE, HIP.z[leg]], [x + 0.03, 0.06, HIP.z[leg]]].map((place, number) => ({place, bone: [leg, number ? 1 : 0.4, 0]})));
const LINE_LIST = [...JOINT_LIST.slice(1).map((joint, number) => [JOINT_LIST[number], joint]), ...LEG_JOINTS.flatMap(([hip, knee, foot], leg) => [[leg < 2 ? JOINT_LIST[4] : JOINT_LIST[8], hip], [hip, knee], [knee, foot]]), [LEG_JOINTS[0][0], LEG_JOINTS[2][0]]];

// `most`: how many camels there can be at once. `set(list)`: [{x, y, z, turn, step, stand, level, steep, size}], `starry`: 0 dark shapes with loads, 1 made of stars; `faint`: how far the
// morning has taken their bodies away, so that the stars alone are left
export function buildCamels(air, {most = 16, pixels = 1080} = {}) {
  const skin = buildSkin(false), load = buildSkin(true), random = buildRandom(77), stand = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage), walk = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage), size = new THREE.InstancedBufferAttribute(new Float32Array(most), 1).setUsage(THREE.DynamicDrawUsage);
  const own = {starry: {value: 0}, faint: {value: 0}, pixels: {value: pixels}}, geometryList = [];
  const buildShape = (partDict, list) => { const geometry = new THREE.InstancedBufferGeometry(); for (const [name, [values, wide]] of Object.entries(partDict)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, wide)); if (list) geometry.setIndex(list); geometry.setAttribute("aStand", stand); geometry.setAttribute("aWalk", walk); geometry.setAttribute("aSize", size); geometryList.push(geometry); return geometry; };
  // the load is a shape of its own, which vanishes as the camel turns into stars
  const start = skin.spot.length / 3, bodyShape = buildShape({position: [[...skin.spot, ...load.spot], 3], normal: [[...skin.normal, ...load.normal], 3], aBone: [[...skin.bone, ...load.bone], 3]}, [...skin.list, ...load.list.map((one) => one + start)]);

  // the stars on the skin: many small ones and few large, and the joints of the drawn constellation
  const star = {spot: [], normal: [], bone: [], own: []}, points = skin.spot.length / 3;
  for (let one = 0; one < 1500; one += 1) { const at = Math.floor(random() * points), isLeg = skin.bone[at * 3 + 1] > 0.5; if (isLeg && random() < 0.35) continue; star.spot.push(...skin.spot.slice(at * 3, at * 3 + 3)); star.normal.push(...skin.normal.slice(at * 3, at * 3 + 3)); star.bone.push(...skin.bone.slice(at * 3, at * 3 + 3)); star.own.push(0.25 + 0.75 * random() ** 6, random()); }
  for (const {place, bone} of [...JOINT_LIST, ...LEG_JOINTS.flat()]) { star.spot.push(...place); star.normal.push(0, 0, 0); star.bone.push(...bone); star.own.push(2.1 + 0.6 * random(), random()); }
  const starShape = buildShape({position: [star.spot, 3], normal: [star.normal, 3], aBone: [star.bone, 3], aOwn: [star.own, 2]});
  const line = {spot: [], other: [], bone: [], otherBone: [], own: []}, lineIndex = [];
  LINE_LIST.forEach(([a, b], number) => { for (const [one, two, way] of [[a, b, 1], [b, a, -1]]) for (const side of [-1, 1]) { line.spot.push(...one.place); line.other.push(...two.place); line.bone.push(...one.bone); line.otherBone.push(...two.bone); line.own.push(side * way, way > 0 ? 0 : 1); } const at = number * 4; lineIndex.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); });
  const lineShape = buildShape({position: [line.spot, 3], aOther: [line.other, 3], aBone: [line.bone, 3], aOtherBone: [line.otherBone, 3], aOwn: [line.own, 2]}, lineIndex);

  const HIDE = "if (flip < 0.0 && !isInLake(vWorld)) discard;", meshList = [1, -1].flatMap((flip) => {
    const uniforms = {...air, ...own, flip: {value: flip}}, order = flip < 0 ? -5 : 1;
    const body = new THREE.Mesh(bodyShape, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `uniform float time; attribute vec3 aBone; ${POSE} varying vec3 vWorld, vNormal_, vOwn; varying float vLoad, vLevel; void main() { vec3 n = normal; vWorld = findCamel(position, aBone, n); vNormal_ = n * vec3(1.0, flip, 1.0); vOwn = position; vLoad = aBone.z; vLevel = aWalk.z; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip, starry, faint; varying vec3 vWorld, vNormal_, vOwn; varying float vLoad, vLevel;
        void main() {
          ${HIDE} vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n; vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0); vec2 hair = vOwn.xy + 0.05 * vec2(noise2(vOwn.xy * 6.0), noise2(vOwn.yz * 6.0)); float fur = 0.55 * noise2(hair * vec2(95.0, 24.0) + vOwn.z * 30.0) + 0.45 * noise2(hair * vec2(38.0, 9.0) + vOwn.z * 12.0), edge = pow(1.0 - max(dot(n, view), 0.0), 2.6);
          // long dark wool on hump, throat and knees, a pale belly, and a face: eye, nostril and mouth
          float wool = max(smoothstep(1.72, 1.95, vOwn.y) * step(vOwn.x, 0.4), max(smoothstep(0.16, 0.02, abs(vOwn.y - 0.66)) * smoothstep(0.11, 0.05, abs(abs(vOwn.x + 0.06) - 0.56)), smoothstep(0.0, 0.10, vOwn.x - 0.95 - 0.42 * (vOwn.y - 1.2)) * smoothstep(1.9, 1.5, vOwn.y))); vec3 hide_ = mix(vec3(0.34, 0.22, 0.13), vec3(0.62, 0.46, 0.30), fur); hide_ = mix(hide_, hide_ * vec3(0.50, 0.42, 0.38), wool * (0.55 + 0.45 * fur)); hide_ = mix(hide_, vec3(0.70, 0.58, 0.43), smoothstep(1.16, 0.98, vOwn.y) * step(abs(vOwn.x), 0.55) * 0.4);
          vec2 face = vOwn.xy - vec2(1.505, 2.015); float side_ = step(0.05, abs(vOwn.z)), eye_ = smoothstep(0.030, 0.022, length(face * vec2(0.85, 1.25))) * side_, lid = smoothstep(0.052, 0.034, length(face * vec2(0.80, 1.1) - vec2(0.0, 0.010))) * side_, mouth = smoothstep(0.010, 0.004, abs(vOwn.y - 1.838 - 0.22 * (1.86 - vOwn.x) * step(vOwn.x, 1.86))) * smoothstep(1.66, 1.72, vOwn.x), nose = smoothstep(0.016, 0.008, length((vOwn.xy - vec2(1.885, 1.880)) * vec2(0.6, 1.3))); hide_ *= 1.0 - 0.45 * lid; hide_ = mix(hide_, vec3(0.05, 0.03, 0.02), max(eye_, max(mouth * 0.7, nose * 0.8))); vec3 glint = vec3(1.0) * eye_ * smoothstep(0.010, 0.004, length(face - vec2(0.006, 0.010))); up_ = normalize(up_ + 0.35 * (fur - 0.5) * (1.0 - vLoad));
          vec3 weave = mix(vec3(0.46, 0.10, 0.12), vec3(0.16, 0.14, 0.30), step(0.5, fract(vOwn.x * 7.0))); weave = mix(weave, vec3(0.86, 0.62, 0.26), step(0.80, fract(vOwn.x * 7.0)) * step(0.4, fract(vOwn.y * 18.0))); vec3 solid = lightIt(mix(hide_, weave * (0.7 + 0.5 * fur), vLoad), up_, at) * 0.86 + sunColour * edge * 0.75 * mix(hide_, weave, vLoad) + glint * 0.6;
          // the body of night: deep blue with clouds of far stars in it, and a thin cool edge
          float cloud = fbm2(vOwn.xy * 3.4 + vOwn.z * 2.0 + vec2(time * 0.03, 0.0)); vec3 night = mix(vec3(0.010, 0.020, 0.075), vec3(0.16, 0.13, 0.42), smoothstep(0.30, 0.75, cloud)) * (0.55 + 0.5 * vLevel) + mix(vec3(0.34, 0.52, 1.0), vec3(0.95, 0.70, 1.0), smoothstep(0.6, 1.9, vOwn.y)) * edge * (0.55 + 0.75 * vLevel);
          float solid_ = mix(1.0, vLoad > 0.5 ? 0.0 : clamp(0.62 + 0.38 * edge, 0.0, 1.0) * (1.0 - 0.86 * faint), starry); if (solid_ < 0.02) discard; gl_FragColor = vec4(mix(intoAir(solid, vWorld), night, starry) * solid_, solid_);
        }`}));
    const stars = new THREE.Points(starShape, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float time, pixels, starry; attribute vec3 aBone; attribute vec2 aOwn; ${POSE} varying vec3 vWorld; varying vec2 vOwn; varying float vMuch; void main() { vec3 n = normal; vWorld = findCamel(position + normal * 0.012, aBone, n); vec3 to = cameraPosition - vWorld; float away = length(to); vec4 seen = viewMatrix * vec4(vWorld + to / away * (aOwn.x > 1.9 ? 2.2 : 0.10) * aSize, 1.0); gl_Position = projectionMatrix * seen; float big = aOwn.x * aSize * 0.17 * projectionMatrix[1][1] * pixels / max(-seen.z, 0.1), least = pixels * 0.0022; vOwn = aOwn; vMuch = starry * min(big / least, 1.0) * (0.55 + 0.45 * sin(time * (1.0 + 2.0 * aOwn.y) + aOwn.y * 70.0)) * (0.65 + 0.9 * aWalk.z); gl_PointSize = max(big, least) * step(0.002, starry); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip; varying vec3 vWorld; varying vec2 vOwn; varying float vMuch; void main() { ${HIDE} vec2 p = gl_PointCoord * 2.0 - 1.0; float far = length(p), core = smoothstep(0.42, 0.0, far), ray = vOwn.x > 1.9 ? max(0.0, 1.0 - abs(p.x) * 9.0) * (1.0 - abs(p.y)) + max(0.0, 1.0 - abs(p.y) * 9.0) * (1.0 - abs(p.x)) : 0.0; gl_FragColor = vec4(mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.86, 0.70), step(0.66, vOwn.y)) * (core * 1.5 + 0.22 * exp(-far * 3.0) * smoothstep(1.0, 0.6, far) + ray * 0.55) * vMuch, 1.0); }`}));
    const lines = new THREE.Mesh(lineShape, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float time, pixels, starry; attribute vec3 aOther, aBone, aOtherBone; attribute vec2 aOwn; ${POSE} varying vec3 vWorld; varying vec2 vAt; varying float vMuch; vec4 seenAt(vec3 world) { vec3 to = cameraPosition - world; return projectionMatrix * viewMatrix * vec4(world + normalize(to) * 2.0 * aSize, 1.0); } void main() { vec3 n = vec3(0.0); vWorld = findCamel(position, aBone, n); vec4 here = seenAt(vWorld), there = seenAt(findCamel(aOther, aOtherBone, n)); vec2 wide = vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0), way = normalize((there.xy / there.w - here.xy / here.w) * wide + 1e-6); float thick = max(0.0016, 0.020 * aSize * projectionMatrix[1][1] / here.w); here.xy += vec2(-way.y, way.x) / wide * thick * aOwn.x * here.w; vAt = vec2(aOwn.y, aOwn.x); vMuch = starry * (0.24 + 0.55 * aWalk.z); gl_Position = here; }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip; varying vec3 vWorld; varying vec2 vAt; varying float vMuch; void main() { ${HIDE} gl_FragColor = vec4(vec3(0.55, 0.74, 1.0) * (1.0 - abs(vAt.y)) * vMuch, 1.0); }`}));
    [body, stars, lines].forEach((mesh, number) => { mesh.frustumCulled = false; mesh.renderOrder = order + number * 0.1; });

    return [body, stars, lines];
  });

  return {meshList, starry: own.starry, faint: own.faint, set(list) {
    list.slice(0, most).forEach(({x, y, z, turn = 0, step = 0, stand: up = 1, level = 0, steep = 0, size: big = 1}, number) => { stand.setXYZW(number, x, y, z, turn); walk.setXYZW(number, step, up, level, steep); size.setX(number, big); });
    stand.needsUpdate = walk.needsUpdate = size.needsUpdate = true;
    geometryList.forEach((geometry) => { geometry.instanceCount = Math.min(most, list.length); });
    meshList.forEach((mesh) => { mesh.visible = list.length > 0; });
  }};
}

// The step a camel is in after so many units of way, so that its feet stay where they stand
export const stepAfter = (units, size = 1) => units / (0.33 * 1.21 * METRE * size);
// Where a place on a camel (in metres) lies in the world: for the rope and the bells
export function placeOnCamel({x, y, z, turn = 0, steep = 0, size = 1}, [ahead, up, side]) {
  const a = (ahead * Math.cos(steep) - up * Math.sin(steep)) * METRE * size, b = (ahead * Math.sin(steep) + up * Math.cos(steep)) * METRE * size, c = side * METRE * size;
  return {x: x + a * Math.cos(turn) + c * Math.sin(turn), y: y + b, z: z - a * Math.sin(turn) + c * Math.cos(turn)};
}
