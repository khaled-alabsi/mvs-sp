// The three great moments of `bell`, in an order the seed picks: a burning rock the bell strikes back into stars, a visit inside the bell while the
// clapper swings by, and the land that jumps with every blow. And the dew on the strings.
import * as THREE from "three";
import {buildStone} from "./bell-blows.js";
import {GLSL_LIGHT, GLSL_NOISE} from "./bell-light.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const KINDS_OF_EVENT = ["meteor", "inside", "land"];
export const LAND_OF = {meteor: "lake", inside: "meadow", land: "meadow"}, HOUR_OF_EVENT = {meteor: "night", inside: "gold", land: "storm"};
const STRUCK = 0.5, STILL = 0.55;                                    // the share of the moment when the rock is struck, and how long all stands still
const HIT = V(0, 1, -31), FROM = V(-70, 620, -600), BIG = 12;

// points that shine: each vertex shader gives `at`, `size` in the world's measure, and `shine`
const pointMaterial = (uniforms, body, colour) => new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `${GLSL_NOISE} attribute vec4 aSeed; uniform float uHigh, uTime; ${Object.entries(uniforms).filter(([name]) => !["uHigh", "uTime"].includes(name)).map(([name, {value}]) => (Array.isArray(value) ? `uniform float ${name}[${value.length}];` : `uniform ${value.isVector3 ? "vec3" : "float"} ${name};`)).join(" ")} varying float vShine, vTone; void main() { vec3 at = vec3(0.0); float size = 0.1, shine = 0.0; vTone = aSeed.w; ${body} vShine = shine; vec4 seen = modelViewMatrix * vec4(at, 1.0); gl_Position = shine < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen; gl_PointSize = clamp(size * uHigh / max(-seen.z, 0.5), 1.5, 90.0); }`,
  fragmentShader: `varying float vShine, vTone; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard; float core = pow(1.0 - r, 2.6) + 0.9 * smoothstep(0.24, 0.0, r); gl_FragColor = vec4((${colour}) * core * vShine, 1.0); }`});
function buildPoints(count, random, uniforms, body, colour) {
  const geometry = new THREE.BufferGeometry(), mesh = new THREE.Points(geometry, pointMaterial(uniforms, body, colour));
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(count * 4).map(() => random()), 4));
  mesh.frustumCulled = false;
  mesh.renderOrder = 22;
  return mesh;
}

export function buildEvents({scene, swing, light, random, spans, beatAt, high}) {
  const order = [...KINDS_OF_EVENT];
  for (let n = order.length - 1; n > 0; n -= 1) { const k = Math.floor(random() * (n + 1)); [order[n], order[k]] = [order[k], order[n]]; }
  const list = spans.map((span, n) => ({...span, kind: order[n % order.length]}));
  const uHigh = {value: high};

  // 1. the rock: dark crust, glowing cracks, and a coat of fire that it drags behind it
  const rockOwn = {uHot: {value: 1}}, stone = new THREE.Mesh(buildStone(random, 24, 26), new THREE.ShaderMaterial({uniforms: {...light, ...rockOwn}, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} varying vec3 vAt, vRest, vNormal_; void main() { vRest = position; vec3 p = position * (0.94 + 0.16 * fbm(position * 2.6)); vNormal_ = mat3(modelMatrix) * normal; vec4 at = modelMatrix * vec4(p, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uHot; varying vec3 vAt, vRest, vNormal_; void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt), q = vRest * 5.0; if (dot(n, view) < 0.0) n = -n; n = normalize(n + (vec3(fbm(q), fbm(q + 5.0), fbm(q + 9.0)) - 0.5) * 1.4);
      float vein = abs(fbm(vRest * 2.3 + 2.0) - 0.5), fine = abs(fbm(vRest * 6.0 + 8.0) - 0.5), crack = smoothstep(0.05, 0.0, vein) + 0.5 * smoothstep(0.035, 0.0, fine); vec3 c = lit(vec3(0.11, 0.085, 0.075) * (0.7 + 0.8 * fbm(vRest * 9.0)), n, vAt, 1.0); float edge = pow(1.0 - max(dot(n, view), 0.0), 2.0);
      c += (vec3(1.0, 0.2, 0.03) * (crack * 1.7 + edge * 0.7) + vec3(1.0, 0.7, 0.3) * pow(clamp(crack, 0.0, 1.0), 4.0) * 1.5) * uHot; gl_FragColor = vec4(c, 1.0); }`}));
  const fire = new THREE.Group();
  for (let n = 0; n < 5; n += 1) {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 40, true), new THREE.ShaderMaterial({uniforms: {...light, ...rockOwn, uShell: {value: n}}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `${GLSL_NOISE} uniform float uTime, uShell; varying vec2 vUv; varying vec3 vRest; varying float vEdge; void main() { float s = position.y + 0.5, tail = 3.2 + uShell * 1.7; vUv = vec2(uv.x, s); float r = (1.02 + 0.09 * uShell) * sqrt(clamp(1.0 - pow(max(0.32 - s, 0.0) / 0.32, 2.0), 0.0, 1.0)) * mix(1.0, 0.2, s * s); vec3 p = vec3(position.x * r, s * tail - 0.95, position.z * r); vRest = vec3(position.xz * 1.6, s * tail * 0.8 - uTime * 3.4); p.xz *= 1.0 + 0.4 * s * (noise(vRest * 1.5 + uShell * 9.0) - 0.4);
        vec4 at = modelMatrix * vec4(p, 1.0); vec3 n = normalize(mat3(modelMatrix) * vec3(position.x, 0.12, position.z)); vEdge = abs(dot(n, normalize(cameraPosition - at.xyz))); gl_Position = projectionMatrix * viewMatrix * at; }`,
      fragmentShader: `${GLSL_NOISE} uniform float uShell, uHot; varying vec2 vUv; varying vec3 vRest; varying float vEdge; void main() { float f = fbm(vRest * vec3(1.8, 1.8, 0.8) + uShell * 7.0), body = smoothstep(0.3 + vUv.y * 0.32, 0.72 + vUv.y * 0.2, f) * smoothstep(0.02, 0.5, vEdge) * smoothstep(1.0, 0.45, vUv.y) * smoothstep(0.0, 0.06, vUv.y); gl_FragColor = vec4(mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.72, 0.3), body * (1.0 - vUv.y)) * body * 0.75 * uHot, 1.0); }`}));
    shell.frustumCulled = false;
    shell.renderOrder = 18 + n * 0.1;
    fire.add(shell);
  }
  const meteor = new THREE.Group();
  meteor.add(stone, fire);
  fire.quaternion.setFromUnitVectors(V(0, 1, 0), FROM.clone().sub(HIT).normalize());

  // the stars it becomes: seven rings, each tilted its own way, that open over the whole night and hang there
  const starOwn = {uTime: light.uTime, uHigh, uAge: {value: -1}, uHit: {value: HIT}, uBeat: {value: 0}};
  const stars = buildPoints(5200, random, starOwn, `if (uAge >= 0.0) { float ring = floor(aSeed.x * 7.0), a = aSeed.y * 6.28318, tip = ring * 0.9, lie = 0.25 + ring * 0.21, far = (34.0 + ring * 27.0) * (1.0 + 0.05 * (aSeed.z - 0.5)) * (1.0 - exp(-uAge * 1.15)) + uAge * 5.0; if (aSeed.w > 0.82) far *= sqrt(aSeed.z);
      vec3 u = normalize(vec3(cos(tip), 0.0, sin(tip))), v = normalize(cross(u, vec3(sin(lie) * sin(tip), cos(lie), -sin(lie) * cos(tip)))); at = uHit + (u * cos(a) + v * sin(a)) * far + vec3(0.0, 8.0 * (1.0 - exp(-uAge)) - 0.35 * uAge * uAge, 0.0); size = 1.1 + 2.6 * pow(aSeed.z, 5.0); shine = (0.55 + 0.45 * sin(uTime * (4.0 + 7.0 * aSeed.z) + aSeed.y * 40.0) + 0.8 * uBeat) * exp(-uAge * 0.16) * smoothstep(0.0, 0.05, uAge); vTone = fract(ring * 0.37); }`,
    "mix(mix(vec3(1.0, 0.78, 0.5), vec3(1.0, 0.45, 0.62), smoothstep(0.2, 0.5, vTone)), vec3(0.6, 0.82, 1.0), smoothstep(0.55, 0.85, vTone)) * 1.1");
  scene.add(meteor, stars);

  // 2. inside: sparks of gold that fall from the crown after each blow
  const rainOwn = {uTime: light.uTime, uHigh, uBlows: {value: [0, 0, 0, 0].map(() => -1)}};
  const rain = buildPoints(1500, random, rainOwn, `int k = int(aSeed.w * 4.0); float age = uBlows[k] - aSeed.z * 0.5 - 0.5; if (uBlows[k] >= 0.0 && age > 0.0) { float a = aSeed.x * 6.28318, r = sqrt(aSeed.y) * (1.2 + min(age * 4.5, 8.6)); at = vec3(cos(a) * r, -6.0 - 1.2 * age - 5.0 * age * age, sin(a) * r); size = 0.13 + 0.16 * aSeed.z; shine = smoothstep(0.0, 0.1, age) * (0.6 + 0.4 * sin(uTime * 30.0 + aSeed.x * 60.0)) * exp(-age * 0.7) * 1.5; }`, "mix(vec3(1.0, 0.5, 0.12), vec3(1.0, 0.86, 0.5), vTone)");
  swing.add(rain);

  // 3. dew that lies on the strings and jumps off with each stroke of the guitar
  const dewOwn = {uTime: light.uTime, uHigh, uSince: {value: 9}, uHit: {value: 0}, uShow: {value: 0}};
  const dew = buildPoints(520, random, dewOwn, `float n = floor(aSeed.x * 6.0), s = aSeed.y, bow = sin(s * 3.14159), t = uSince; float leap = (2.0 + 5.0 * aSeed.z) * uHit * (0.3 + 0.7 * bow); at = vec3(mix(-29.0, 29.0, s) + (aSeed.w - 0.5) * 2.2 * t * uHit, 31.35 - 0.6 * bow + leap * t - 7.5 * t * t, (n - 2.5) * 1.5 + (fract(aSeed.z * 7.0) - 0.5) * 5.0 * t * uHit); size = 0.1 + 0.12 * aSeed.z; shine = uShow * exp(-t * 1.6) * 1.1;`, "vec3(1.0, 0.86, 0.72)");
  scene.add(dew);

  const path = (u) => { const s = clamp(u / STRUCK), k = s ** 1.7; return FROM.clone().lerp(HIT, k).add(V(0, Math.sin(k * Math.PI) * 26, 0)); };

  return {
    list, STRUCK, dewOwn, rainOwn,
    /** The time of the swing inside the meteor's moment: it stands still for a breath when the rock is struck. */
    leanOf(event, t) {
      const long = event.to - event.from, hit = event.from + STRUCK * long, before = t - hit, after = Math.max(0, t - hit - STILL);
      if (before < -4.4) return 0.05 * Math.sin((t - event.from) * 1.2) * smooth(0, 1, t - event.from);
      // back, further back, and through
      if (before < 0) { const k = [[-4.4, 0], [-3.4, -0.2], [-2.5, 0.2], [-1.15, -0.52], [-0.75, -0.54], [0, 0.2]], n = Math.max(0, k.findLastIndex(([at]) => at <= before)), [a, x] = k[n], [b, y] = k[Math.min(n + 1, k.length - 1)], s = clamp((before - a) / (b - a || 1)); return mix(x, y, n === 4 ? s * s : s * s * (3 - 2 * s)); }
      return after <= 0 ? 0.2 + 0.004 * Math.sin(t * 90) : 0.2 * Math.exp(-after * 0.5) * Math.cos(after * 2.1) + 0.34 * Math.sin(after * 2.1) * Math.exp(-after * 0.42);
    },
    /** Places everything of the moments; gives what the scene has to add to the light and to the bell. */
    set(t, now, event) {
      const isMeteor = event?.kind === "meteor", long = event ? event.to - event.from : 1, u = event ? (t - event.from) / long : 0, past = t - (event?.from ?? 0) - STRUCK * long;
      meteor.visible = isMeteor && past < STILL;
      stars.visible = isMeteor && past >= STILL;
      rain.visible = event?.kind === "inside";
      dew.visible = dewOwn.uShow.value > 0.01;
      const out = {glow: 0, heat: null, flash: 0, flashAt: HIT, beat: 0};
      if (!isMeteor) return out;
      const at = path(u), hold = clamp(past / STILL);
      meteor.position.copy(at);
      meteor.scale.setScalar(BIG * (past > 0 ? 1 - 0.1 * Math.sin(hold * Math.PI) : 1 + 1.7 * (1 - clamp(u / STRUCK) ** 1.7)));
      stone.rotation.set(Math.min(u, STRUCK) * 7, Math.min(u, STRUCK) * 4, 0);
      fire.scale.set(1, past > 0 ? mix(1, 0.35, hold) : 1, 1);
      rockOwn.uHot.value = 0.9 + 0.25 * now.kick + (past > 0 ? hold * 1.6 : 0);
      starOwn.uAge.value = past - STILL;
      starOwn.uBeat.value = now.kick;
      out.flashAt = at;
      out.flash = past < 0 ? 0.9 * smooth(0.12, STRUCK, u) : past < STILL ? 1 + hold * 1.4 : 2.4 * Math.exp(-(past - STILL) * 2.4) + 0.25 * now.kick;
      const shone = past < 0 ? 0 : past < STILL ? 0.25 * hold : 1.1 * Math.exp(-(past - STILL) * 0.42);
      out.glow = shone;
      out.heat = [1, mix(0.92, 0.42, smooth(0, 1.8, past - STILL)), mix(0.8, 0.45, smooth(0, 1.8, past - STILL))];
      out.burst = event.from + STRUCK * long + STILL;
      return out;
    },
    view(event, t, isTall, side) {
      const long = event.to - event.from, u = (t - event.from) / long, past = t - event.from - STRUCK * long, part = (a, b) => clamp((u - a) / (b - a));
      if (event.kind === "meteor") {
        if (u < 0.41) { const k = part(0, 0.41); return {eye: V(20 - 6 * k, -22 + 3 * k, 74 - 8 * k), aim: V(-8 + 6 * k, 42 - 5 * k, -30), fov: isTall ? 56 : 64}; }
        if (past < STILL + 0.9) { const k = part(0.41, STRUCK + 0.1); return {eye: V(24 - 5 * k, 37 - 3 * k, -94 + 8 * k), aim: V(-4, 1 + 2 * k, -14), fov: 50}; }
        const k = clamp((past - STILL - 0.9) / (long * (1 - STRUCK) - STILL - 0.9)); return {eye: V(side * mix(34, 62, k), mix(-10, 6, k), mix(96, 190, smooth(0, 1, k))), aim: V(0, mix(12, 30, k), -10), fov: 50};
      }
      if (event.kind === "inside") {
        if (u < 0.2) { const k = smooth(0, 1, part(0, 0.2)); return {eye: V(mix(4, 6.4, k), mix(-27, -7, k), mix(21, 1.5, k)), aim: V(0, mix(6, 14, k), 0), fov: 60}; }
        if (u > 0.86) { const k = part(0.86, 1); return {eye: V(side * mix(14, 18, k), mix(4, 7, k), mix(62, 78, k)), aim: V(0, 6, 0), fov: 46}; }
        const k = part(0.2, 0.86), a = side * (0.15 + k * 1.5); return {ride: true, eye: V(Math.cos(a) * 7.2, mix(-3.5, 1.5, smooth(0, 0.7, k)) - 25, Math.sin(a) * 7.2), aim: V(-Math.cos(a) * 3.4, mix(9, 5, k) - 25, -Math.sin(a) * 3.4), fov: isTall ? 62 : 74};
      }
      if (u < 0.26) { const k = part(0, 0.26); return {eye: V(side * mix(60, 40, k), mix(20, 34, k), mix(128, 118, k)), aim: V(0, -6, 0), fov: 48}; }
      if (u < 0.56) { const k = part(0.26, 0.56), a = side * mix(0.2, 0.75, k); return {eye: V(Math.sin(a) * 34, 124, Math.cos(a) * 34), aim: V(0, -20, 0), fov: 62}; }
      if (u < 0.78) { const k = part(0.56, 0.78); return {eye: V(side * mix(22, 15, k), mix(-14, -10, k), mix(72, 60, k)), aim: V(0, 0, -10), fov: 58}; }
      const k = part(0.78, 1); return {eye: V(side * mix(90, 130, k), mix(48, 84, k), mix(190, 235, k)), aim: V(0, -14, 0), fov: 46};
    },
  };
}
