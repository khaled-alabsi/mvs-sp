// The two stars of `streetlamps`: old cast iron lamps with green paint, rust and a flame behind glass. The post bends like a back, its foot has come
// apart into two legs with heavy shoes. They have no face and no arms: all they feel is in how they stand, lean and shine.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./streetlamps-light.js";
import {clamp, mix} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
// `hip`: how high the legs begin, `neck`: how high the lantern sits, `wide`: between the feet, `thick`: the post
export const LOOKS = {tall: {hip: 1.75, neck: 5.1, wide: 0.27, thick: 0.115, shoe: 0.27, glass: 1, light: 0.62}, small: {hip: 0.98, neck: 2.55, wide: 0.24, thick: 0.135, shoe: 0.25, glass: 0.92, light: 0.44}};

const ironUniforms = () => ({uA: {value: V(0, 0, 0)}, uB: {value: V(0, 1, 0)}, uC: {value: V(0, 2, 0)}, uFace: {value: V(1, 0, 0)}});
const GLSL_IRON = `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_, vRest; uniform float uSeed;
  void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; vec3 q = vRest * 9.0 + uSeed * 5.0, bump = vec3(noise(q), noise(q + 5.0), noise(q + 9.0)) - 0.5; n = normalize(n + bump * 0.22);
    // many coats of green, chipped at the edges down to rust
    float chip = smoothstep(0.6, 0.67, fbm(vRest * 4.2 + uSeed * 3.0)), run = smoothstep(0.52, 0.72, fbm(vRest * vec3(7.0, 1.2, 7.0) + 4.0)), old = noise(vRest * 1.7);
    vec3 paint = mix(vec3(0.015, 0.1, 0.075), vec3(0.03, 0.17, 0.12), old), rust = mix(vec3(0.24, 0.1, 0.045), vec3(0.42, 0.2, 0.08), noise(vRest * 22.0)); paint = mix(paint, mix(paint, rust, 0.55), run * 0.6); vec3 c = mix(paint, rust, chip); float rough = mix(0.3, 0.85, chip);
    vec3 r = reflect(-view, n); float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
    // its own light falls on it from close by: held back, so the green stays deep
    c = lit(c * 1.5, n, vAt, view, rough, mix(1.0, 0.15, chip)); c = c / (1.0 + 1.5 * dot(c, vec3(0.3, 0.6, 0.1))); c = c + skyOf(vec3(r.x, abs(r.y), r.z), 0.0) * (0.05 + 0.4 * rim) * (1.0 - chip) + uMoon * rim * 0.12; gl_FragColor = vec4(hazed(c, vAt), 1.0); }`;

// a rod whose middle line is a bow through three points; `outline` is a list of [share of its length, thickness]
function buildRod(light, outline, seed, ribs = 0) {
  const LONG = 90, ROUND = 28, place = [], index = [];
  const wideAt = (s) => { const n = Math.max(1, outline.findIndex(([at]) => at >= s)), [a, x] = outline[n - 1], [b, y] = outline[n]; return mix(x, y, clamp((s - a) / (b - a || 1))); };
  for (let n = 0; n <= LONG; n += 1) for (let k = 0; k <= ROUND; k += 1) { const s = n / LONG, flute = ribs && s > 0.1 && s < 0.86 ? 1 - 0.09 * Math.max(0, Math.cos((k / ROUND) * TAU * ribs)) : 1; place.push(s, k / ROUND, wideAt(s) * flute); if (n < LONG && k < ROUND) { const p = n * (ROUND + 1) + k; index.push(p, p + 1, p + ROUND + 1, p + 1, p + ROUND + 2, p + ROUND + 1); } }
  const geometry = new THREE.BufferGeometry(), own = {...ironUniforms(), uSeed: {value: seed}};
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...light, ...own}, side: THREE.DoubleSide,
    vertexShader: `uniform vec3 uA, uB, uC, uFace; varying vec3 vAt, vNormal_, vRest; void main() { float s = position.x, a = position.y * 6.28318, r = position.z; vec3 mid = mix(mix(uA, uB, s), mix(uB, uC, s), s), way = normalize(mix(uB - uA, uC - uB, s) + 1e-6), side = normalize(cross(way, uFace)), front = cross(side, way);
      vNormal_ = side * cos(a) + front * sin(a); vAt = mid + vNormal_ * r; vRest = vec3(cos(a) * 0.2, s * distance(uA, uC), sin(a) * 0.2); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: GLSL_IRON}));
  mesh.frustumCulled = false;
  return Object.assign(mesh, {own});
}

function join(list) {
  const place = [], normal = [], spot = V(0, 0, 0), matrix = new THREE.Matrix4();
  for (const [geometry, {at = [0, 0, 0], rotate = [0, 0, 0], size = [1, 1, 1]} = {}] of list) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    matrix.makeRotationFromEuler(new THREE.Euler(...rotate)).scale(V(...size)).setPosition(...at);
    const upright = new THREE.Matrix3().getNormalMatrix(matrix);
    for (let n = 0; n < flat.attributes.position.count; n += 1) { place.push(...spot.fromBufferAttribute(flat.attributes.position, n).applyMatrix4(matrix)); normal.push(...spot.fromBufferAttribute(flat.attributes.normal, n).applyMatrix3(upright).normalize()); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  return geometry;
}
const lathe = (list, round = 32) => new THREE.LatheGeometry(list.map(([r, y]) => new THREE.Vector2(r, y)), round), rod = (r0, r1, long, round = 10) => new THREE.CylinderGeometry(r0, r1, long, round), ball = (r) => new THREE.SphereGeometry(r, 16, 12);
const RIGID = "varying vec3 vAt, vNormal_, vRest; void main() { vRest = position; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * at; }";

// the shoe: the lamp's old foot plate, cast with steps and a toe
function buildShoe(size) {
  return join([[lathe([[0, 0], [1.0, 0], [1.04, 0.06], [1.0, 0.2], [0.86, 0.26], [0.82, 0.42], [0.62, 0.5], [0.52, 0.78], [0.36, 0.9], [0.3, 1.2], [0, 1.2]], 8), {size: [size * 1.32, size * 0.78, size * 0.92], at: [size * 0.22, 0, 0]}], ...[0.75, -0.75, 2.35, -2.35].map((a) => [ball(0.09 * size), {at: [size * (0.22 + 1.1 * Math.cos(a)), size * 0.24, size * 0.76 * Math.sin(a)]}])]);
}

function buildLantern(kind) {
  const iron = [], glass = [];
  if (kind === "tall") {
    // six panes that open upwards, a stepped roof with a chimney and a spike
    const LOW = 0.2, WIDE = 0.36, HIGH = 0.68, corner = (k, r, y) => V(Math.cos((k / 6) * TAU) * r, y, Math.sin((k / 6) * TAU) * r);
    iron.push([lathe([[0, -0.12], [0.08, -0.12], [0.1, -0.02], [0.24, 0.03], [0.25, 0.09], [0.2, 0.11], [0, 0.11]], 24)], [lathe([[0.42, 0.78], [0.44, 0.82], [0.36, 0.9], [0.2, 1.03], [0.16, 1.05], [0.17, 1.14], [0.21, 1.15], [0.2, 1.19], [0.07, 1.27], [0.05, 1.32], [0.075, 1.36], [0.05, 1.41], [0.012, 1.54], [0, 1.55]], 6)], [lathe([[0.43, 0.76], [0.43, 0.79], [0.36, 0.79], [0.36, 0.76], [0.43, 0.76]], 6)]);
    for (let k = 0; k < 6; k += 1) { const a = corner(k, LOW + 0.012, 0.1), b = corner(k, WIDE + 0.012, HIGH + 0.1), mid = a.clone().add(b).multiplyScalar(0.5), way = b.clone().sub(a), turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.clone().normalize())); iron.push([rod(0.018, 0.016, way.length(), 8), {at: mid.toArray(), rotate: [turn.x, turn.y, turn.z]}], [ball(0.032), {at: corner(k, 0.44, 0.83).toArray()}]); }
    glass.push([new THREE.CylinderGeometry(WIDE, LOW, HIGH, 6, 1, true).rotateY(Math.PI / 6 + Math.PI / 6), {at: [0, 0.1 + HIGH / 2, 0]}]);
    iron.push([rod(0.03, 0.03, 0.9, 8), {at: [0, -0.3, 0], rotate: [Math.PI / 2, 0, 0]}], [ball(0.055), {at: [0, -0.3, 0.46]}], [ball(0.055), {at: [0, -0.3, -0.46]}]);
  } else {
    // a round globe in four iron ribs, with a flat hat
    iron.push([lathe([[0, -0.1], [0.09, -0.1], [0.12, 0.0], [0.24, 0.05], [0.26, 0.11], [0.18, 0.13], [0, 0.13]], 24)], [lathe([[0.4, 0.62], [0.42, 0.65], [0.3, 0.72], [0.16, 0.78], [0.13, 0.86], [0.17, 0.88], [0.15, 0.92], [0.05, 0.97], [0.06, 1.01], [0.03, 1.05], [0, 1.06]], 28)]);
    for (let k = 0; k < 4; k += 1) iron.push([new THREE.TorusGeometry(0.352, 0.015, 8, 28, Math.PI * 0.8), {at: [0, 0.4, 0], rotate: [0, (k / 4) * TAU, -Math.PI * 0.4]}]);
    glass.push([new THREE.SphereGeometry(0.335, 36, 24), {at: [0, 0.4, 0]}]);
  }
  return [join(iron), join(glass)];
}

export function buildLamp(kind, light, seed) {
  const look = LOOKS[kind], own = {uWarm: {value: new THREE.Color(1, 0.72, 0.36)}, uShine: {value: 1}, uSeed: {value: seed}}, group = new THREE.Group(), {thick} = look;
  const post = buildRod(light, [[0, thick * 1.5], [0.03, thick * 1.75], [0.055, thick * 1.75], [0.075, thick * 1.25], [0.1, thick * 1.12], [0.42, thick * 0.9], [0.44, thick * 1.2], [0.47, thick * 1.2], [0.49, thick * 0.86], [0.86, thick * 0.66], [0.87, thick * 1.0], [0.895, thick * 1.05], [0.91, thick * 0.68], [0.96, thick * 0.7], [0.985, thick * 1.1], [1, thick * 0.9]], seed, 7);
  const legs = [0, 1].map((n) => buildRod(light, [[0, thick * 1.12], [0.08, thick * 1.02], [0.45, thick * 0.78], [0.5, thick * 0.92], [0.55, thick * 0.76], [0.92, thick * 0.6], [0.95, thick * 0.86], [1, thick * 0.8]], seed + 1 + n));
  const iron = new THREE.ShaderMaterial({uniforms: {...light, uSeed: {value: seed + 4}}, side: THREE.DoubleSide, vertexShader: RIGID, fragmentShader: GLSL_IRON}), shoeForm = buildShoe(look.shoe), shoes = [0, 1].map(() => new THREE.Mesh(shoeForm, iron));
  const [frame, pane] = buildLantern(kind), lantern = new THREE.Group(), glass = new THREE.Mesh(pane, new THREE.ShaderMaterial({uniforms: {...light, ...own}, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: RIGID,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform vec3 uWarm; uniform float uShine; varying vec3 vAt, vNormal_, vRest; void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; float rim = pow(1.0 - max(dot(n, view), 0.0), 2.0), dust = fbm(vRest * 7.0), low = smoothstep(0.75, 0.05, vRest.y); vec3 r = reflect(-view, n);
      vec3 c = uWarm * uShine * (0.42 + 0.5 * low + 0.25 * dust + 0.35 * rim) + skyOf(vec3(r.x, abs(r.y), r.z), 1.0) * (0.12 + 0.5 * rim); gl_FragColor = vec4(c, 0.4 + 0.3 * rim + 0.18 * dust); }`}));
  glass.renderOrder = 6;
  // the flame: three soft tongues, always turned to the eye
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({uniforms: {...light, ...own}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; vec3 mid = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, toEye = normalize(cameraPosition - mid), up = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0)), across = normalize(cross(up, toEye)); gl_Position = projectionMatrix * viewMatrix * vec4(mid + across * position.x * 0.62 + up * position.y * 0.8 + toEye * 0.05, 1.0); }",
    fragmentShader: `${GLSL_NOISE} uniform float uTime, uShine, uSeed; uniform vec3 uWarm; varying vec2 vUv; void main() { vec2 p = vUv; float sway = (noise(vec3(p.y * 1.6 - uTime * 3.6, uSeed, uTime * 0.7)) - 0.5) * 0.5 * (p.y + 1.0); p.x += sway; float s = (p.y + 0.72) / 1.35, wide = 0.42 * sqrt(clamp(s * 3.0, 0.0, 1.0)) * pow(clamp(1.0 - s, 0.0, 1.0), 0.75), body = smoothstep(wide, wide * 0.35, abs(p.x)) * step(0.0, s) * step(s, 1.0), core = smoothstep(wide * 0.6, 0.0, abs(p.x)) * smoothstep(0.75, 0.2, s) * step(0.0, s);
      vec3 c = uWarm * body * 1.3 + vec3(1.0, 0.86, 0.6) * core * 1.6 + vec3(0.2, 0.35, 1.0) * smoothstep(0.18, 0.0, s) * body * 0.5; gl_FragColor = vec4(c * uShine, 1.0); }`}));
  flame.position.y = look.light - 0.06;
  flame.renderOrder = 7;
  // the light round it, and the faint beam that falls through the damp air
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: own, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = position.xy; vec3 mid = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vec4 seen = viewMatrix * vec4(mid, 1.0); seen.xy += position.xy * 2.5; seen.z += 0.5; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "uniform vec3 uWarm; uniform float uShine; varying vec2 vUv; void main() { float r = length(vUv); if (r > 1.0) discard; gl_FragColor = vec4(uWarm * uShine * (0.32 * pow(1.0 - r, 3.0) + 0.5 * exp(-r * r * 60.0)), 1.0); }"}));
  halo.position.y = look.light;
  halo.renderOrder = 8;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.95, 1, 40, 12, true).translate(0, -0.5, 0), new THREE.ShaderMaterial({uniforms: {...light, ...own}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vAt, vNormal_; varying float vDown; void main() { vDown = -position.y; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${GLSL_NOISE} uniform vec3 uWarm; uniform float uShine, uTime; varying vec3 vAt, vNormal_; varying float vDown; void main() { vec3 view = normalize(cameraPosition - vAt); float facing = abs(dot(normalize(vNormal_), view)), mist = fbm(vec3(vAt.xz * 0.5, vAt.y * 0.35 - uTime * 0.12)); gl_FragColor = vec4(uWarm * uShine * pow(facing, 1.6) * (0.03 + 0.1 * mist) * pow(1.0 - vDown, 1.4) * smoothstep(0.0, 0.12, vDown), 1.0); }`}));
  beam.renderOrder = 5;
  lantern.add(new THREE.Mesh(frame, iron), glass, flame, halo);
  group.add(post, ...legs, ...shoes, lantern, beam);
  for (const mesh of [flame, halo, beam]) mesh.frustumCulled = false;

  const up = V(0, 1, 0), front = V(1, 0, 0), side = V(0, 0, 1), hip = V(0, 0, 0), knee = V(0, 0, 0), neck = V(0, 0, 0), middle = V(0, 0, 0), end = V(0, 0, 0), turn = new THREE.Quaternion(), tip = new THREE.Quaternion(), way = V(0, 0, 0), lightAt = V(0, 0, 0);
  /**
   * Puts the lamp into a pose. `root`: where it stands, `turn`: the way it faces, `feet`: two of {at, pitch, turn}, `drop`: how deep the hip sinks, and the back:
   * `fwd` and `side` lean the head by that many metres, `bow` bends the back further, `tilt`, `nod` and `spin` turn the lantern on its neck.
   */
  const pose = ({root, turn: facing, feet, drop = 0, fwd = 0, side: over = 0, bow = 0, tilt = 0, nod = 0, spin = 0, shine = 1, warm}) => {
    front.set(Math.cos(facing), 0, -Math.sin(facing)); side.set(Math.sin(facing), 0, Math.cos(facing));
    hip.copy(root).addScaledVector(up, look.hip - drop).addScaledVector(front, -fwd * 0.08).addScaledVector(side, -over * 0.08);
    const long = look.neck - look.hip, off = Math.hypot(fwd, over), high = Math.sqrt(Math.max(0.2, long * long - off * off * 0.8));
    neck.copy(hip).addScaledVector(up, high).addScaledVector(front, fwd).addScaledVector(side, over);
    middle.copy(hip).addScaledVector(up, high * 0.55).addScaledVector(front, fwd * 0.12 - bow).addScaledVector(side, over * 0.12);
    post.own.uA.value.copy(hip); post.own.uB.value.copy(middle); post.own.uC.value.copy(neck); post.own.uFace.value.copy(front);
    feet.forEach((foot, n) => {
      const shoe = shoes[n];
      shoe.position.copy(foot.at);
      shoe.rotation.set(0, foot.turn ?? facing, foot.pitch ?? 0, "YXZ");
      end.set(-0.06, look.shoe * 0.86, 0).applyQuaternion(shoe.quaternion).add(foot.at);
      const start = way.copy(hip).addScaledVector(side, (n ? 1 : -1) * look.wide * 0.42).clone(), reach = start.distanceTo(end), full = (look.hip - look.shoe * 0.86) * 1.012, bend = Math.sqrt(Math.max(0, full * full - Math.min(reach, full) ** 2)) * 0.95;
      knee.copy(start).add(end).multiplyScalar(0.5).addScaledVector(front, bend).addScaledVector(up, bend * 0.12);
      legs[n].own.uA.value.copy(start); legs[n].own.uB.value.copy(knee); legs[n].own.uC.value.copy(end); legs[n].own.uFace.value.copy(front);
    });
    // the lantern sits on the neck's own way, turned a little further by its mood
    way.copy(neck).sub(middle).normalize();
    turn.setFromUnitVectors(up, way).multiply(tip.setFromAxisAngle(up, facing + spin));
    lantern.position.copy(neck);
    lantern.quaternion.copy(turn).multiply(tip.setFromEuler(new THREE.Euler(tilt, 0, -nod)));
    lantern.scale.setScalar(look.glass);
    lightAt.set(0, look.light, 0).applyQuaternion(lantern.quaternion).multiplyScalar(look.glass).add(neck);
    beam.position.copy(neck);
    way.set(0, 1, 0).applyQuaternion(lantern.quaternion).lerp(up, 0.35).normalize();
    beam.quaternion.setFromUnitVectors(up, way);
    beam.scale.setScalar(neck.y - root.y + 0.2);
    own.uShine.value = shine;
    if (warm) own.uWarm.value.setRGB(...warm);
    const n = kind === "tall" ? 0 : 1;
    light.uLamp.value[n].set(lightAt.x, lightAt.y, lightAt.z, shine * (kind === "tall" ? 1 : 0.72));
    light.uDown.value[n].copy(way).negate();
    light.uLampCol.value[n].copy(own.uWarm.value);
    feet.forEach((foot, k) => light.uFeet.value[n * 2 + k].set(foot.at.x, foot.at.y, foot.at.z, look.shoe * 1.35));
    return {neck: neck.clone(), hip: hip.clone(), lightAt: lightAt.clone()};
  };
  return Object.assign(group, {pose, look, own, post, lantern, beam});
}
