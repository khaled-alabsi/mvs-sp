// How every flower of the dream dances is built: petals, leaves and stems are bent sheets, set by numbers and shaped by the graphics card. A scene's own file names its kinds.
import * as THREE from "three";

const TAU = Math.PI * 2;

const TIP = 1.7;                          // the rows of a sheet lie closer the nearer they are to its tip, where a petal's edge turns round fastest: even rows give it corners

// Sheets of the size rows x cols. `kind`: which part of the plant, `number`: which one of its kind, `own`: its own chance
function buildSheetGeometry(sheetList) {
  const spot = [], part = [], list = [];
  for (const {kind, number = 0, own = 0, rows, cols} of sheetList) {
    const start = spot.length / 3;
    for (let row = 0; row <= rows; row += 1) for (let col = 0; col <= cols; col += 1) { spot.push(1 - (1 - row / rows) ** TIP, col / cols * 2 - 1, number); part.push(kind, own); }
    for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) { const at = start + row * (cols + 1) + col; list.push(at, at + 1, at + cols + 1, at + 1, at + cols + 2, at + cols + 1); }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 2));
  geometry.setIndex(list);

  return geometry;
}

const BEND = `
  // a place on a bent arc of length one that starts with the lean a: x along the axis, y away from it
  vec2 arc(float a, float k, float u) { k = abs(k) < 0.01 ? 0.01 : k; return vec2(sin(a + k * u) - sin(a), cos(a) - cos(a + k * u)) / k; }
  float leafWidth(float u, float root, float tip) { return pow(u + 0.003, root) * pow(max(1.0 - u, 0.0), tip); }`;

// Seen from near, every sheet is velvet: short fibres that lie along it, each a little lighter or darker, and a bright down where one looks along the surface
const VELVET = `
  float fibreChance(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float fibreAt(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fibreChance(i), fibreChance(i + vec2(1.0, 0.0)), f.x), mix(fibreChance(i + vec2(0.0, 1.0)), fibreChance(i + vec2(1.0, 1.0)), f.x), f.y); }
  vec3 layVelvet(vec3 colour, vec3 own, vec2 at, float along, float near_) {
    vec2 thin_ = at * vec2(34.0, 130.0), short_ = at * vec2(110.0, 60.0); vec2 stepThin = fwidth(thin_), stepShort = fwidth(short_);
    float fibre = (fibreAt(thin_) - 0.5) * (1.0 - smoothstep(0.35, 1.0, max(stepThin.x, stepThin.y))) + (fibreAt(short_ + 9.0) - 0.5) * (1.0 - smoothstep(0.35, 1.0, max(stepShort.x, stepShort.y)));
    // on a pale sheet dark fibres look like coarse cloth: there they are finer and only just seen
    vec2 fine_ = at * vec2(26.0, 330.0), stepFine = fwidth(fine_); float pale = smoothstep(0.30, 0.65, dot(own, vec3(0.3, 0.5, 0.2)));
    fibre = mix(fibre, 0.55 * (fibreAt(fine_ + 5.0) - 0.5) * (1.0 - smoothstep(0.35, 1.0, max(stepFine.x, stepFine.y))) + 0.12 * fibre, pale);
    float light = dot(colour, vec3(0.3, 0.5, 0.2)), down = pow(1.0 - along, 2.5) * (0.75 + 0.8 * fibre);
    return colour * (1.0 + 0.42 * fibre * near_) + mix(own, vec3(1.0), 0.25) * down * near_ * (0.05 + 0.75 * light);
  }`;

// `kind`: {sheets(isFine), place, paint}. `place` is the code of `vec3 findPlace(float u, float v)`, which bends the point (u, v) of the part `aPart.x` (its number in
// `position.z`, its chance in `aPart.y`) into the plant's own measure, with `grown` and `open_` from 0 to 1. `paint` sets `own` (the colour), `thin` (how much light goes
// through), `gloss`, `shine` (light of its own) and `velvet` (0 for bark and stone, which have no fibres) from `u`, `v`, `vPart`, `vNumber`, `own_`, `tone`, `inside` and `near_`.
// `spotList`: [{x, y, z, size, turn, way, seed, tone}]: `size` is about how high the plant grows, `way` the moment at which it begins to grow (compared with `light.bloom`).
// `world`: {code: the scene's noise and light, hide: leaves out what its mirror does not show, colour: `vec3 colour` of a lit point, order: when the mirror image is drawn}.
// There `vFoot` says how high a point stands over the foot of its own plant.
// `carry`: for plants that ride on something: the code of `void carryAlong(inout vec3 place, inout vec3 n, float carrier)`, which takes a point from the carrier's own measure into the
// world. The `x` of such a spot is the carrier's number times 100, plus the place on it.
// Returns {meshList, setLevels}: upright, and upside down in the mirror; `setLevels(list)` lets each plant shine with its pitch
export function buildPlants(air, {sheets, place, paint}, spotList, light, {world, isFine = true, tones = [0x5a62f0, 0xb07cf0], growing = 7, opening = [4, 14], carry = ""}) {
  const geometry = buildSheetGeometry(sheets(isFine)), levels = new Float32Array(spotList.length);
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(spotList.flatMap(({x, y, z, size}) => [x, y, z, size])), 4));
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(new Float32Array(spotList.flatMap(({turn, way, seed, tone}) => [turn, way, seed, tone])), 4));
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = spotList.length;
  const [tone0, tone1] = tones.map((tone) => ({value: new THREE.Color(tone)}));
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...light, tone0, tone1, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `uniform float flip, time, bloom; attribute vec2 aPart; attribute vec4 aSpot, aOwn; attribute float aLevel; varying vec3 vWorld, vNormal_; varying vec2 vAt, vPart; varying float vNumber, vOpen, vLevel, vTone, vFoot; float grown, open_; ${carry} ${BEND} ${place}
        void main() {
          float come = bloom - aOwn.y; grown = smoothstep(0.0, ${growing.toFixed(1)}, come); grown = 1.0 - (1.0 - grown) * (1.0 - grown); open_ = clamp(smoothstep(${opening[0].toFixed(1)}, ${opening[1].toFixed(1)}, come) + aLevel * 0.08 * step(6.0, come), 0.0, 1.0);
          float u = position.x, v = position.y, du = u > 0.5 ? -0.02 : 0.02, dv = v > 0.0 ? -0.02 : 0.02; vec3 p = findPlace(u, v), n = cross((findPlace(u, v + dv) - p) / dv, (findPlace(u + du, v) - p) / du);
          n = length(n) > 1e-9 ? normalize(n) : vec3(0.0, 1.0, 0.0); float c = cos(aOwn.x), s = sin(aOwn.x); mat2 spin = mat2(c, s, -s, c); p.xz = spin * p.xz; n.xz = spin * n.xz;
          ${carry ? "float carrier = floor(aSpot.x / 100.0 + 0.5); vWorld = aSpot.xyz - vec3(carrier * 100.0, 0.0, 0.0) + p * aSpot.w; carryAlong(vWorld, n, carrier);" : "vWorld = aSpot.xyz + p * aSpot.w;"} if (come <= 0.0) vWorld = vec3(0.0, -900.0, 0.0);
          vWorld.y *= flip; vNormal_ = n * vec3(1.0, flip, 1.0); vAt = vec2(u, v); vPart = aPart; vNumber = position.z; vOpen = open_; vLevel = aLevel; vTone = aOwn.w; vFoot = p.y * aSpot.w; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${world.code} ${VELVET} uniform float flip, lit; uniform vec3 tone0, tone1; varying vec3 vWorld, vNormal_; varying vec2 vAt, vPart; varying float vNumber, vOpen, vLevel, vTone, vFoot;
        void main() {
          ${world.hide}
          vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_); bool isBack = dot(n, view) < 0.0; if (isBack) n = -n;
          // at the rim of a thin sheet the card reads the place outside of it, far beyond 0 and 1, and a colour worked out from there is a white blot in the picture
          float u = clamp(vAt.x, 0.0, 1.0), v = clamp(vAt.y, -1.0, 1.0), own_ = vPart.y, near_ = 1.0 - smoothstep(8.0, 30.0, length(cameraPosition - vWorld)), thin = 0.0, gloss = 0.0, velvet = 1.0; vec3 tone = mix(tone0, tone1, vTone), own, shine = vec3(0.0);
          vec3 inside = mix(vec3(1.0, 0.90, 0.62), tone * 1.6 + 0.25, 0.42) * lit * smoothstep(0.15, 0.8, vOpen) * (0.55 + 0.30 * beat + 1.5 * vLevel);
          ${paint}
          ${world.colour}
          if (flip > 0.0) colour = layVelvet(colour, own, vAt, dot(n, view), near_ * velvet);
          gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? world.order : 0;

    return mesh;
  });

  return {meshList, setLevels(list) { levels.set(list); geometry.attributes.aLevel.needsUpdate = true; }};
}

// `bloom`: the moment that the plants compare their own with, `lit`: how strongly they shine by themselves
export const buildFlowerLight = () => ({bloom: {value: 0}, lit: {value: 1}});
export const turnTo = (x, z, eyeX, eyeZ) => Math.atan2(-(eyeZ - z), eyeX - x) % TAU;
