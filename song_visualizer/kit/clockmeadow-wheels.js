// The works of the fallen clock in Grass in the Clocks: brass wheels that stand and lean in the meadow, the great one with 64 teeth that carries the artist's name on its plate, the
// pendulum in its iron frame, two clock hands that stick in the earth, small dials full of earth, and the seeds of the dandelions.
import * as THREE from "three";
import {AIR, NOISE, THROUGH_GLASS} from "./clockmeadow-air.js";
import {BRASS} from "./clockmeadow-land.js";
import {buildRandom} from "./song.js";

const TAU = Math.PI * 2;

// ---------- one way to draw everything of brass and iron ----------
// `own`: the code that sets `own` and `gloss` from the place on the thing (`q`), its normal `n` and `at`, the place in the world. The thing stands where `mesh.position` and
// `mesh.rotation` say; `spin` turns it round its own axis z, `swing` round its top. Returns the upright mesh and the mirrored one
function buildMetal(air, geometry, {own, uniforms = {}, code = "", mossy = 1}) {
  const spin = {value: 0}, meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...uniforms, spin, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: "uniform float flip, spin; varying vec3 vWorld, vNormal_, vOwn, vSide; void main() { float c = cos(spin), s = sin(spin); mat2 turn = mat2(c, s, -s, c); vec3 p = position, n = normal; p.xy = turn * p.xy; n.xy = turn * n.xy; vOwn = position; vSide = normal; vWorld = (modelMatrix * vec4(p, 1.0)).xyz * vec3(1.0, flip, 1.0); vNormal_ = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${BRASS} ${THROUGH_GLASS} uniform float flip, wild, spin; varying vec3 vWorld, vNormal_, vOwn, vSide; const float mossy = ${mossy.toFixed(2)}; ${code}
        void main() {
          if (flip < 0.0 && !isInGlass(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), q = vOwn, shine = vec3(0.0); if (dot(n, view) < 0.0) n = -n; float gloss = 0.5; vec3 own = vec3(0.5);
          ${own}
          // the meadow takes it: moss on what looks up, and a green stain that rises from the ground
          float low = smoothstep(3.5, 0.0, at.y - 5.0 * wild * noise2(at.xz * 0.7)), moss = smoothstep(0.58, 0.72, fbm2(at.xz * 1.1 + at.y * 0.9) + 0.22 * max(n.y, 0.0) + 0.22 * low + 0.20 * wild - 0.20) * mossy; own = mix(own, mix(vec3(0.12, 0.22, 0.06), vec3(0.42, 0.54, 0.18), noise2(at.xy * 7.0 + at.z * 5.0)), moss * 0.92); n = normalize(n + (noise2(at.xy * 5.0 + at.z) - 0.5) * vec3(0.3, 0.2, 0.3) * moss);
          own *= 0.55 + 0.45 * smoothstep(0.0, 1.6, at.y); gl_FragColor = vec4(intoAir(metalAt(own, gloss * (1.0 - moss), n, view, at) + shine, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });

  return {meshList, spin, stand({x, y, z, yaw = 0, lean = 0, roll = 0}) { for (const mesh of meshList) { mesh.position.set(x, y, z); mesh.rotation.set(lean, yaw, roll, "YXZ"); } }};
}

// ---------- the cog wheels ----------
// The flat shape of a wheel: teeth with round shoulders, a rim, spokes that bend a little and a hub
function drawWheel({half, teeth, spokes, hub, rim = 0.80, bow = 0.16}) {
  const at = (r, way) => new THREE.Vector2(Math.cos(way) * r, Math.sin(way) * r), root = half - Math.min(0.62, 2.0 * half / teeth * 1.15), shape = new THREE.Shape(), points = [];
  for (let tooth = 0; tooth < teeth; tooth += 1) for (const [share, far] of [[0.02, root], [0.26, root], [0.31, root + (half - root) * 0.45], [0.38, half * 0.996], [0.50, half], [0.74, half], [0.86, half * 0.996], [0.93, root + (half - root) * 0.45], [0.98, root]]) points.push(at(far, (tooth + share - 0.62) / teeth * TAU));
  shape.setFromPoints(points);
  const gap = 0.050 + 0.035 * hub, inner = half * hub, outer = half * rim;
  for (let spoke = 0; spoke < spokes; spoke += 1) {
    const from = spoke / spokes * TAU, to = (spoke + 1) / spokes * TAU, line = [], bend = (share) => bow * Math.sin(share * Math.PI), STEPS = 10, half_ = (r) => gap * half * 0.62 / r;
    for (let step = 0; step <= STEPS; step += 1) { const share = step / STEPS, r = inner + (outer - inner) * share; line.push(at(r, from + half_(r) + bend(share))); }
    for (let step = 1; step < 14; step += 1) line.push(at(outer, from + half_(outer) + (to - from - 2 * half_(outer)) * step / 14));
    for (let step = STEPS; step >= 0; step -= 1) { const share = step / STEPS, r = inner + (outer - inner) * share; line.push(at(r, to - half_(r) + bend(share))); }
    for (let step = 13; step > 0; step -= 1) line.push(at(inner, from + half_(inner) + (to - from - 2 * half_(inner)) * step / 14));
    shape.holes.push(new THREE.Path(line));
  }

  return shape;
}

function drawName() {
  const pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 1024}).getContext("2d");
  pen.fillStyle = "#fff"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = "700 300px Georgia, serif"; pen.letterSpacing = "22px";
  pen.fillText("PJ", 523, 370, 800);
  pen.fillText("ABSI", 523, 672, 800);
  const sheet = new THREE.CanvasTexture(pen.canvas);
  Object.assign(sheet, {anisotropy: 8, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});

  return sheet;
}

// `place`: {x, y, z, yaw, lean}; `isGreat`: the wheel with the name and with teeth that shine at their pitches (`setLevels`, 64 of them)
export function buildWheel(air, {half, teeth, spokes = 5, hub = 0.22, thick = half * 0.09, isGreat = false, ...place}) {
  const bevel = Math.min(0.10, half * 0.018), geometry = new THREE.ExtrudeGeometry(drawWheel({half: half - bevel, teeth, spokes, hub}), {depth: thick, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6});
  geometry.translate(0, 0, -thick / 2);
  const levels = {value: new Float32Array(64)}, size = {value: new THREE.Vector4(half, teeth, hub, thick)};
  const metal = buildMetal(air, geometry, {uniforms: {size, ...(isGreat ? {levels, letters: {value: drawName()}, named: air.named} : {})}, code: `uniform vec4 size; ${isGreat ? "uniform float levels[64], named; uniform sampler2D letters;" : ""}`, own: `
    float r = length(q.xy) / size.x, way = atan(q.y, q.x), isFace = step(0.6, abs(vSide.z)); own = brassAt(q, 0.35, gloss);
    // turned grooves in its face, worn edges, and rivets on the hub
    float groove = smoothstep(0.35, 0.0, abs(fract(r * size.x * 1.8) - 0.5)) * 0.10 + smoothstep(0.006, 0.0, abs(r - 0.83)) * 0.5 + smoothstep(0.006, 0.0, abs(r - size.z * 0.92)) * 0.5; own *= 1.0 - groove * isFace; n = normalize(n + 0.10 * (noise2(vec2(r * size.x * 9.0, way * 2.0)) - 0.5) * vec3(cos(way + spin), sin(way + spin), 0.0) * isFace);
    vec2 rivet = vec2((fract(way / 6.28318 * 12.0) - 0.5) * 6.28318 / 12.0 * r, r - size.z * 0.80) * size.x; float in_ = length(rivet) / (size.x * 0.018); own *= 1.0 - 0.6 * smoothstep(0.35, 0.0, abs(in_ - 1.0)) * isFace; own = mix(own, own * 1.25, smoothstep(1.0, 0.6, in_) * isFace); if (r < 0.05) own = vec3(0.10, 0.09, 0.09);
    ${isGreat ? `float tooth = mod(floor(way / 6.28318 * size.y + 0.62), 64.0), level = levels[int(tooth)]; shine = vec3(1.0, 0.72, 0.28) * level * (1.1 * smoothstep(0.90, 0.955, r) + 0.18 * smoothstep(0.80, 0.90, r));
    // the plate does not turn with the wheel: blue enamel letters in bright brass
    if (r < size.z * 0.86 && abs(vSide.z) > 0.6) { float c = cos(spin), s = sin(spin); vec2 plate = (mat2(c, s, -s, c) * q.xy) / (size.x * size.z * 0.86); vec2 uv = plate * 0.5 + 0.5; float letter = texture2D(letters, uv).a * smoothstep(0.0, 1.0, named), edge = texture2D(letters, uv + vec2(-0.006, 0.006)).a * named; own = mix(own * (0.70 + 0.30 * named), vec3(0.98, 0.78, 0.40), 0.5 * named) * (1.0 - 0.35 * max(edge - letter, 0.0)); own = mix(own, vec3(0.03, 0.10, 0.26), letter); gloss = mix(gloss, 0.45, letter); float ring = abs(length(plate) - 0.93); own *= 1.0 - 0.6 * smoothstep(0.03, 0.015, ring); }` : ""}`});
  metal.stand(place);

  return {...metal, teeth, half, setLevels(list) { levels.value.set(list); }};
}

// ---------- the pendulum in its frame ----------
export function buildPendulum(air, {x, y, z, yaw = 0, high = 13}) {
  const add = (list) => { const spot = [], normal = []; for (const geometry of list) { const flat = geometry.index ? geometry.toNonIndexed() : geometry; spot.push(...flat.attributes.position.array); normal.push(...flat.attributes.normal.array); } const all = new THREE.BufferGeometry(); all.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3)); all.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)); return all; };
  const bar = (wide, tall, deep, ax, ay, az = 0, turn = 0) => new THREE.BoxGeometry(wide, tall, deep).rotateZ(turn).translate(ax, ay, az), ball = (r, ax, ay, az = 0) => new THREE.SphereGeometry(r, 20, 14).translate(ax, ay, az), arch = new THREE.TorusGeometry(3.4, 0.16, 10, 60, Math.PI).translate(0, high - 0.2, 0);
  const iron = buildMetal(air, add([...[-3.4, 3.4].flatMap((side) => [-0.9, 0.9].map((deep) => bar(0.30, high + 1, 0.30, side, high / 2 - 0.5, deep))), ...[0.2, high * 0.55, high].flatMap((tall) => [-3.4, 3.4].map((side) => bar(0.24, 0.24, 2.0, side, tall))), ...[-0.9, 0.9].flatMap((deep) => [bar(7.2, 0.42, 0.26, 0, high, deep), bar(4.6, 0.16, 0.12, -1.9, high - 1.2, deep, 0.75), bar(4.6, 0.16, 0.12, 1.9, high - 1.2, deep, -0.75)]), arch, ball(0.34, 0, high + 3.4), ...[-3.4, 3.4].flatMap((side) => [ball(0.28, side, high + 0.35, 0.9), ball(0.28, side, high + 0.35, -0.9)]), new THREE.CylinderGeometry(0.22, 0.22, 2.3, 16).rotateX(Math.PI / 2).translate(0, high, 0)]),
    {own: "own = mix(vec3(0.10, 0.10, 0.11), vec3(0.34, 0.20, 0.12), smoothstep(0.48, 0.70, fbm2(q.xy * 0.9 + q.z))) * (0.8 + 0.4 * noise2(q.xy * 9.0)); gloss = 0.22;"});
  // the rod and the round weight hang from the origin, so that `spin` swings them
  const profile = Array.from({length: 25}, (_, row) => { const share = row / 24; return new THREE.Vector2(1.55 * Math.sin(share * Math.PI) ** 0.62, 0.34 * Math.cos(share * Math.PI)); });
  const brass = buildMetal(air, add([bar(0.13, high - 3.2, 0.10, 0, -(high - 3.2) / 2), bar(0.13, high - 3.2, 0.10, 0.34, -(high - 3.2) / 2), bar(0.75, 0.22, 0.2, 0.17, -(high - 3.2) * 0.33), bar(0.75, 0.22, 0.2, 0.17, -(high - 3.2) * 0.66), new THREE.LatheGeometry(profile, 60).rotateX(Math.PI / 2).translate(0.17, -(high - 2.9), 0)]),
    {mossy: 0.3, own: "own = brassAt(q, 0.0, gloss); float r = length(q.xy - vec2(0.17, -" + (high - 2.9).toFixed(2) + ")); own *= 1.0 - 0.35 * smoothstep(0.03, 0.0, abs(r - 1.30)) - 0.35 * smoothstep(0.03, 0.0, abs(r - 0.52)); gloss = max(gloss, 0.6);"});
  iron.stand({x, y, z, yaw});
  brass.stand({x, y: y + high, z, yaw});

  return {meshList: [...iron.meshList, ...brass.meshList], weightAt: () => new THREE.Vector3(x, y + 2.9, z), set(swing) { brass.spin.value = swing; }};
}

// ---------- a clock hand that sticks in the earth ----------
// Its line rises from the ground to its tip; `ringAt`: where the open ring sits
export function buildStandingHand(air, {x, y, z, yaw = 0, lean = 0, roll = 0, high = 11, wide = 0.42}) {
  const shape = new THREE.Shape(), ring = high * 0.68, far = high * 0.095, left = [], half = (tall) => wide * (0.95 - 0.45 * tall / high);
  for (let step = 0; step <= 10; step += 1) { const tall = -1.5 + (ring - far + 1.5) * step / 10; left.push([half(Math.max(0, tall)), tall]); }
  for (let step = 1; step < 20; step += 1) { const way = -Math.PI / 2 + Math.PI * step / 20; left.push([Math.max(half(ring) * 0.8, Math.cos(way) * far), ring + Math.sin(way) * far]); }
  left.push([half(ring) * 1.0, ring + far * 1.06], [far * 0.62, ring + far * 1.5], [half(ring) * 0.9, ring + far * 2.0], [0.02, high]);
  shape.setFromPoints([...left, ...left.slice().reverse().map(([a, b]) => [-a, b])].map(([a, b]) => new THREE.Vector2(a, b)));
  shape.holes.push(new THREE.Path().absarc(0, ring, far * 0.60, 0, TAU, true));
  const metal = buildMetal(air, new THREE.ExtrudeGeometry(shape, {depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 24}), {own: "own = mix(vec3(0.05, 0.09, 0.20), vec3(0.16, 0.26, 0.48), smoothstep(0.25, 0.75, fbm2(q.xy * 1.2))) * (0.85 + 0.3 * noise2(q.xy * 12.0)); own = mix(own, vec3(0.42, 0.24, 0.12), 0.7 * smoothstep(0.58, 0.74, fbm2(q.xy * 0.8 + 6.0))); gloss = 0.75;"});
  metal.stand({x, y, z, yaw, lean, roll});
  const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lean, yaw, roll, "YXZ")).setPosition(x, y, z);

  return {...metal, high, wide, pointAt: (a, tall, deep = 0) => new THREE.Vector3(a, tall, deep).applyMatrix4(place)};
}

// ---------- a dial that lies in the grass, its middle broken and full of earth ----------
export function buildFallenDial(air, {x, y, z, half = 3.8, lean = 0.32, yaw = 0}) {
  const profile = [[0, -0.30], [half * 0.60, -0.26], [half * 0.66, 0.02], [half * 0.67, 0.10], [half * 0.97, 0.10], [half * 0.98, 0.30], [half * 1.02, 0.38], [half * 1.07, 0.30], [half * 1.08, -0.9]].map(([a, b]) => new THREE.Vector2(a, b));
  const metal = buildMetal(air, new THREE.LatheGeometry(profile, 96), {mossy: 0.12, uniforms: {half_: {value: half}}, code: "uniform float half_;", own: `
    float r = length(q.xz) / half_, way = atan(q.x, -q.z), edge = 0.655 + 0.05 * sin(way * 5.0) + 0.035 * sin(way * 13.0 + 1.0);
    if (r > 0.975) own = brassAt(q, 0.6, gloss);
    else if (r < edge) { own = mix(vec3(0.10, 0.07, 0.04), vec3(0.26, 0.18, 0.10), noise2(q.xz * 5.0)); own = mix(own, vec3(0.20, 0.34, 0.10), smoothstep(0.45, 0.65, noise2(q.xz * 2.6 + 4.0))); gloss = 0.02; n = normalize(n + 0.6 * vec3(noise2(q.xz * 5.0) - 0.5, 0.0, noise2(q.xz * 5.0 + 8.0) - 0.5)); }
    else { float hour = (fract(way / 0.5235988 + 0.5) - 0.5) * 0.5235988 * r, minute = (fract(way / 0.10471976 + 0.5) - 0.5) * 0.10471976 * r; own = mix(vec3(0.93, 0.91, 0.84), vec3(0.72, 0.66, 0.54), fbm2(q.xz * 0.9)); float ink = max(smoothstep(0.008, 0.0, abs(hour) - 0.030) * smoothstep(0.008, 0.0, abs(r - 0.79) - 0.075), max(smoothstep(0.006, 0.0, abs(minute) - 0.007) * smoothstep(0.006, 0.0, abs(r - 0.92) - 0.026), smoothstep(0.006, 0.0, abs(r - 0.955) - 0.004))), crack = smoothstep(0.02, 0.0, abs(noise2(q.xz * 0.9 + 3.0) - 0.5)); own = mix(own, vec3(0.07, 0.07, 0.09), max(ink, crack * 0.6)); gloss = 0.35; }`});
  metal.stand({x, y, z, yaw, lean});
  const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lean, yaw, 0, "YXZ")).setPosition(x, y, z);

  return {...metal, half, pointAt: (a, b) => new THREE.Vector3(a, -0.22, b).applyMatrix4(place)};
}

// ---------- the seeds of the dandelions ----------
// Each hangs under an umbrella of fine hairs. `seedList`: [{x, y, z, size, wait, speed}]; `set(seconds)`: how long they have been flying (below 0: none is seen). Speed 0 hangs still
export function buildSeeds(air, seedList) {
  const spot = [], list = [], RAYS = 40, ROWS = 6;
  // part 0: the hairs, part 1: the thread and the seed
  for (let row = 0; row <= ROWS; row += 1) for (let ray = 0; ray <= RAYS; ray += 1) spot.push(row / ROWS, ray / RAYS, 0);
  for (let row = 0; row < ROWS; row += 1) for (let ray = 0; ray < RAYS; ray += 1) { const at = row * (RAYS + 1) + ray; list.push(at, at + 1, at + RAYS + 1, at + 1, at + RAYS + 2, at + RAYS + 1); }
  const first = spot.length / 3;
  for (let row = 0; row <= 12; row += 1) for (let side = 0; side <= 5; side += 1) spot.push(row / 12, side / 5, 1);
  for (let row = 0; row < 12; row += 1) for (let side = 0; side < 5; side += 1) { const at = first + row * 6 + side; list.push(at, at + 1, at + 6, at + 1, at + 7, at + 6); }
  const geometry = new THREE.InstancedBufferGeometry(), random = buildRandom(7), fly = {value: -1};
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(seedList.flatMap(({x, y, z, size}) => [x, y, z, size])), 4));
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(new Float32Array(seedList.flatMap(({wait = 0, speed = 1}) => [wait, speed, random()])), 3));
  geometry.instanceCount = seedList.length;
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, fly, flip: {value: flip}}, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: `uniform float flip, fly, time; attribute vec4 aSpot; attribute vec3 aOwn; varying vec3 vWorld, vNormal_; varying vec3 vAt;
        void main() {
          float seconds = fly - aOwn.x, away = max(seconds, 0.0) * aOwn.y, seed = aOwn.z * 6.28318, a = position.y * 6.28318, u = position.x; vec3 foot = aSpot.xyz + vec3(1.7 * away + 1.4 * sin(away * 0.7 + seed), 2.1 * away * (0.7 + 0.6 * fract(seed * 7.0)) + 0.5 * sin(away * 1.1 + seed * 3.0), 1.1 * sin(away * 0.55 + seed * 2.0) + 0.3 * away) + vec3(0.0, 0.10 * sin(time * 1.3 + seed), 0.0) * step(aOwn.y, 0.01);
          float lean = 0.22 * sin(time * 1.4 + seed * 5.0), turn = time * 0.5 + seed; vec3 p, n; if (position.z < 0.5) { float up_ = 0.55 + 0.34 * u - 0.10 * u * u; p = vec3(cos(a) * u * 0.62, up_, sin(a) * u * 0.62); n = normalize(vec3(-cos(a) * 0.4, 1.0, -sin(a) * 0.4)); } else { float r = u > 0.82 ? 0.045 * sin(3.14159 * (u - 0.82) / 0.18) + 0.006 : 0.007; p = vec3(cos(a) * r, 0.55 - 1.05 * u, sin(a) * r); n = vec3(cos(a), 0.0, sin(a)); }
          float c = cos(turn), s = sin(turn), k = cos(lean), j = sin(lean); p = vec3(p.x * k - p.y * j, p.x * j + p.y * k, p.z); p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz; vWorld = foot + p * aSpot.w; if (seconds < 0.0) vWorld = vec3(0.0, -900.0, 0.0); vWorld.y *= flip; vNormal_ = n; vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_GLASS} uniform float flip; varying vec3 vWorld, vNormal_, vAt;
        void main() {
          if (vWorld.y * flip < 0.0 || (flip < 0.0 && !isInGlass(vWorld))) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), toSun_ = normalize(at - cameraPosition); float back = pow(max(dot(toSun_, sunWay), 0.0), 4.0), alpha; vec3 own;
          if (vAt.z < 0.5) { float ray = abs(fract(vAt.y * 40.0) - 0.5) * 2.0, u = vAt.x, thin = fwidth(vAt.y * 40.0) * 1.2, hair = smoothstep(0.13 + thin, 0.04, ray) / (1.0 + 0.5 * thin), down = smoothstep(0.55, 0.95, abs(fract(vAt.y * 40.0 + u * 9.0) - 0.5) * 2.0) * smoothstep(0.5, 1.0, u) * 0.16; alpha = max(hair * 0.80, down) * smoothstep(1.0, 0.80, u); own = vec3(1.0, 1.0, 1.0); }
          else { alpha = 1.0; own = vAt.x > 0.80 ? vec3(0.36, 0.24, 0.12) : vec3(0.86, 0.80, 0.66); }
          vec3 colour = lightIt(own, vec3(0.0, 1.0, 0.0), at) * 0.85 + own * (0.22 * skyLow + sunColour * (0.30 + 0.9 * back)); gl_FragColor = vec4(intoAir(colour, vWorld), min(alpha, 1.0));
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -4.4 : 5;

    return mesh;
  });

  return {meshList, set(seconds) { fly.value = seconds; for (const mesh of meshList) mesh.visible = seconds >= 0; }};
}
