// The three great moments of `streetlamps`, in an order the seed picks: all the city's lamps dance one round dance, the road becomes a ribbon over
// the roofs through rings of green light, and the two float among the houses in a sky of stars.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./streetlamps-light.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, {sin, cos} = Math;
export const PLACE_OF = {lights: "square", green: "air", sky: "air"}, HOUR_OF = {lights: "violet", green: "green", sky: "blue"};

// 1. the crowd: 1,100 lamps that come down the streets and dance in rings; each has its lantern's glow and its own pool of light
function buildCrowd(light, own, random) {
  const MOST = 1100, seeds = new Float32Array(MOST * 4), group = new THREE.Group();
  // the ring it dances in, its place in it, how high it is, its own colour
  for (let n = 0, ring = 0, left = 0; n < MOST; n += 1) { if (!left) { ring += 1; left = Math.round((6.6 + ring * 3.1) * 1.75); } const count = Math.round((6.6 + ring * 3.1) * 1.75); left -= 1; seeds.set([ring, left / count, 0.72 + random() * 0.6, random()], n * 4); }
  const GLSL_PLACE = `attribute vec4 aSeed; uniform float uCome, uTurn, uBeat, uTime; vec4 placeOf() { float ring = aSeed.x, r = 6.6 + ring * 3.1, way = mod(ring, 2.0) * 2.0 - 1.0, a = aSeed.y * 6.28318 + way * uTurn * (3.4 / (2.0 + ring * 0.42)), late = smoothstep(aSeed.w * 0.35, 0.65 + aSeed.w * 0.35, uCome); r += (1.0 - late) * (70.0 + 130.0 * aSeed.w) + 0.9 * sin(uBeat * 3.14159 + ring * 0.8); a = mix(floor(a / 0.7854 + 0.5) * 0.7854 + (a - floor(a / 0.7854 + 0.5) * 0.7854) * 0.12, a, late); return vec4(cos(a) * r, sin(a) * r, a + way * 1.5708, late); }`;
  const body = [new THREE.CylinderGeometry(0.07, 0.12, 3.0, 8).translate(0, 3.1, 0), new THREE.CylinderGeometry(0.1, 0.07, 1.5, 7).translate(0.0, 0.85, 0.16), new THREE.CylinderGeometry(0.1, 0.07, 1.5, 7).translate(0.0, 0.85, -0.16), new THREE.CylinderGeometry(0.2, 0.32, 0.16, 8).translate(0.05, 0.08, 0.16), new THREE.CylinderGeometry(0.2, 0.32, 0.16, 8).translate(0.05, 0.08, -0.16), new THREE.ConeGeometry(0.48, 0.4, 6).translate(0, 5.6, 0), new THREE.CylinderGeometry(0.4, 0.24, 0.75, 6).translate(0, 5.0, 0)];
  const place = [], normal = [], part = [];
  body.forEach((one, n) => { const flat = one.toNonIndexed(); place.push(...flat.attributes.position.array); normal.push(...flat.attributes.normal.array); part.push(...Array(flat.attributes.position.count).fill(n === 6 ? 1 : n === 0 || n === 5 ? 0 : n % 2 ? 2 : 3)); });
  const lamps = new THREE.InstancedBufferGeometry();
  lamps.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); lamps.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)); lamps.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1)); lamps.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4)); lamps.instanceCount = MOST;
  const uniforms = {...light, ...own}, warm = "mix(vec3(1.0, 0.72, 0.36), mix(vec3(1.0, 0.52, 0.3), vec3(1.0, 0.86, 0.6), fract(vSeed * 7.0)), 0.7)";
  group.add(new THREE.Mesh(lamps, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `${GLSL_PLACE} attribute float aPart; varying vec3 vAt, vNormal_; varying float vPart, vSeed; void main() { vec4 one = placeOf(); vSeed = aSeed.w; vPart = aPart; vec3 p = position; float step_ = uBeat * 3.14159 + aSeed.w * 0.6, hop = abs(sin(step_)) * 0.32;
      if (aPart > 1.5) { float s = aPart > 2.5 ? -1.0 : 1.0, up = 1.6 - p.y; p.x += sin(step_) * s * up * 0.32; p.y += max(0.0, cos(step_) * s) * up * 0.12; } else p.z += sin(step_) * 0.07 * (p.y - 1.6);
      p *= aSeed.z; float c = cos(one.z), s2 = sin(one.z); p.xz = mat2(c, s2, -s2, c) * p.xz; vNormal_ = normal; vNormal_.xz = mat2(c, s2, -s2, c) * normal.xz; if (cameraPosition.y < 12.0) p *= smoothstep(6.0, 9.0, distance(one.xy, cameraPosition.xz)); vAt = p + vec3(one.x, hop * aSeed.z, one.y); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_; varying float vPart, vSeed; void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; vec3 warm = ${warm}, c = vPart > 0.5 && vPart < 1.5 ? warm * 1.25 : lit(vec3(0.04, 0.2, 0.14), n, vAt, view, 0.35, 0.8) + vec3(0.03, 0.1, 0.07) * warm * 1.4; gl_FragColor = vec4(hazed(c, vAt), 1.0); }`})));
  for (const kind of ["pool", "halo"]) {
    const quad = new THREE.InstancedBufferGeometry(); quad.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]); quad.setAttribute("aSeed", lamps.attributes.aSeed); quad.instanceCount = MOST;
    const mesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `${GLSL_PLACE} varying vec2 vUv; varying float vSeed, vArm; void main() { vec4 one = placeOf(); vUv = position.xy; float out_ = length(one.xy); vArm = mix(1.0, 0.16 + 1.25 * smoothstep(-0.25, 0.95, cos(2.0 * atan(one.y, one.x) - out_ * 0.105 + uTurn * 0.8)), one.w * smoothstep(8.0, 20.0, out_)) * (0.55 + 0.75 * exp(-out_ * 0.03)); if (cameraPosition.y < 12.0) vArm *= smoothstep(6.0, 9.0, distance(one.xy, cameraPosition.xz)); vSeed = aSeed.w; float hop = abs(sin(uBeat * 3.14159 + aSeed.w * 0.6)) * 0.32; ${kind === "pool" ? "gl_Position = projectionMatrix * viewMatrix * vec4(one.x + position.x * 2.5 * aSeed.z, 0.05 + 0.02 * aSeed.w, one.y + position.y * 2.5 * aSeed.z, 1.0);" : "vec4 seen = viewMatrix * vec4(one.x, (5.0 + hop) * aSeed.z, one.y, 1.0); seen.xy += position.xy * (1.5 + 0.4 * uGlow); seen.z += 0.4; gl_Position = projectionMatrix * seen;"} }`.replace("uniform float uCome", "uniform float uGlow, uCome"),
      fragmentShader: `varying vec2 vUv; varying float vSeed, vArm; uniform float uGlow; void main() { float r = length(vUv); if (r > 1.0) discard; gl_FragColor = vec4(mix(vec3(1.0, 0.36, 0.22), ${warm}, clamp(vArm, 0.0, 1.0)) * vec3(1.0, 0.76, 0.5) * vArm * ${kind === "pool" ? "smoothstep(1.0, 0.62, r) * 0.13 * (0.8 + 0.5 * uGlow)" : "(0.26 * pow(1.0 - r, 3.0) + 0.6 * exp(-r * r * 60.0)) * (0.75 + 0.5 * uGlow)"}, 1.0); }`}));
    mesh.renderOrder = kind === "pool" ? 3 : 9;
    group.add(mesh);
  }
  for (const mesh of group.children) mesh.frustumCulled = false;
  return group;
}

// 2. the road that leaves the ground: a ribbon over the roofs, with a signal's green rings round it
export const roadAt = (d, out) => out.set(d, 9 + 13* sin(d * 0.026 + 0.6) + 5 * sin(d * 0.061), 24 * sin(d * 0.0165) + 7 * sin(d * 0.047 + 1));
const LONG = 520;
function buildRibbon(light, own) {
  const place = [], face = [], index = [], ALONG = 900, ACROSS = 12, a = V(0, 0, 0), b = V(0, 0, 0), way = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0);
  for (let n = 0; n <= ALONG; n += 1) { const d = (n / ALONG) * LONG - 60; roadAt(d, a); frameAt(d, way, side, up, b); for (let k = 0; k <= ACROSS; k += 1) { const s = (k / ACROSS) * 2 - 1, spot = a.clone().addScaledVector(side, s * 4.2).addScaledVector(up, 0.9 * Math.abs(s) ** 6); place.push(spot.x, spot.y, spot.z); face.push(d, s * 4.2); if (n < ALONG && k < ACROSS) { const p = n * (ACROSS + 1) + k; index.push(p, p + 1, p + ACROSS + 1, p + 1, p + ACROSS + 2, p + ACROSS + 1); } } }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); geometry.setAttribute("aRoad", new THREE.Float32BufferAttribute(face, 2)); geometry.setIndex(index); geometry.computeVertexNormals();
  const road = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...light, ...own}, side: THREE.DoubleSide,
    vertexShader: "attribute vec2 aRoad; varying vec2 vRoad; varying vec3 vAt, vNormal_; void main() { vRoad = aRoad; vAt = position; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uRide, uGlow; varying vec2 vRoad; varying vec3 vAt, vNormal_; void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; vec2 p = vRoad; vec3 tone = vec3(0.075, 0.08, 0.09) * (0.7 + 0.6 * noise(vec3(p * 14.0, 1.0))); float mark = smoothstep(0.12, 0.08, abs(p.y)) * step(fract(p.x / 5.0), 0.55), rail = smoothstep(0.1, 0.06, abs(abs(p.y) - 1.5)); tone = mix(tone, vec3(0.75), max(mark, rail * 0.6));
      vec3 c = lit(tone, n, vAt, view, 0.4, 0.5) + smears(vAt, n, view, 0.8) + skyOf(reflect(-view, n), 0.0) * 0.12; float edge = smoothstep(3.75, 3.95, abs(p.y)), run = exp(-pow(fract((p.x - uRide) / 16.0) - 0.5, 2.0) * 30.0); c += vec3(0.12, 1.0, 0.5) * edge * (0.5 + 1.2 * run + 0.8 * uGlow); gl_FragColor = vec4(hazed(c, vAt), 1.0); }`}));
  // the rings, each a signal's hood with its light, one every twenty metres
  const hoops = new THREE.Group(), COUNT = 22;
  for (let n = 0; n < COUNT; n += 1) { const d = n * 20 + 6, hoop = new THREE.Group(); roadAt(d, a); frameAt(d, way, side, up, b); const mine = {uAt: {value: d}};
    for (const [geometry2, kind] of [[new THREE.TorusGeometry(7.2, 0.36, 14, 72), 1], [new THREE.CylinderGeometry(7.75, 7.75, 1.5, 72, 1, true).rotateX(Math.PI / 2), 0]]) hoop.add(new THREE.Mesh(geometry2, new THREE.ShaderMaterial({uniforms: {...light, ...own, ...mine, uKind: {value: kind}}, side: THREE.DoubleSide, vertexShader: "varying vec3 vAt, vNormal_; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * at; }", fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uKind, uAt, uRide, uGlow; varying vec3 vAt, vNormal_; void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; float on = smoothstep(75.0, 55.0, uAt - uRide), gone = smoothstep(0.0, 10.0, uRide - uAt); vec3 c; if (uKind > 0.5) c = mix(vec3(0.5, 0.05, 0.03), vec3(0.1, 1.0, 0.5) * (0.8 + 0.5 * uGlow), on) * (0.6 + 0.5 * max(dot(n, view), 0.0)); else c = lit(vec3(0.045, 0.05, 0.055), n, vAt, view, 0.35, 0.7) + vec3(0.03, 0.3, 0.15) * on * 0.5; gl_FragColor = vec4(hazed(c, vAt), 1.0); }`})));
    hoop.position.copy(a).addScaledVector(up, 2.6); hoop.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, way.clone().negate())); hoops.add(hoop); }
  const group = new THREE.Group();
  group.add(road, hoops);
  return group;
}
function frameAt(d, way, side, up, spare) { roadAt(d + 0.5, way); roadAt(d - 0.5, spare); way.sub(spare).normalize(); side.set(-way.z, 0, way.x).normalize(); up.crossVectors(side, way).normalize(); if (up.y < 0) up.negate(); }

// 3. the sky: a tram made of stars, and more stars near by
function buildStarTram(light, own, tram, random) {
  const from = tram.geometry.attributes.position, COUNT = 11000, place = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT * 4), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), areas = [];
  let sum = 0;
  for (let n = 0; n < from.count; n += 3) { a.fromBufferAttribute(from, n); b.fromBufferAttribute(from, n + 1).sub(a); c.fromBufferAttribute(from, n + 2).sub(a); sum += b.cross(c).length() ** 0.62; areas.push(sum); }
  for (let n = 0; n < COUNT; n += 1) { const pick = random() * sum, k = areas.findIndex((one) => one >= pick) * 3; let u = random(), v = random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } a.fromBufferAttribute(from, k); b.fromBufferAttribute(from, k + 1).sub(a).multiplyScalar(u); c.fromBufferAttribute(from, k + 2).sub(a).multiplyScalar(v); a.add(b).add(c); place.set(a.toArray(), n * 3); seed.set([random(), random(), random(), random()], n * 4); }
  const make = (body, colour, points, seeds) => { const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.BufferAttribute(points, 3)); geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4)); const mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({uniforms: {...light, ...own}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `${GLSL_NOISE} attribute vec4 aSeed; uniform float uTime, uHigh, uGlow; varying float vShine, vSeed; void main() { vec3 p = position; float size = 0.1; vSeed = aSeed.w; ${body} vShine = 0.6 + 0.4 * sin(uTime * (3.0 + 5.0 * aSeed.x) + aSeed.y * 40.0) + 0.4 * uGlow; vec4 seen = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * seen; gl_PointSize = clamp(size * uHigh / max(-seen.z, 0.5), 1.5, 40.0); }`, fragmentShader: `varying float vShine, vSeed; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard; gl_FragColor = vec4(${colour} * (pow(1.0 - r, 2.6) + smoothstep(0.25, 0.0, r)) * vShine, 1.0); }`})); mesh.frustumCulled = false; mesh.renderOrder = 10; return mesh; };
  const tail = "p.x -= aSeed.z > 0.8 ? pow(aSeed.x, 2.0) * 16.0 : 0.0; p += (vec3(noise(p * 2.0 + uTime), noise(p * 2.0 + 5.0 + uTime), noise(p * 2.0 + 9.0 + uTime)) - 0.5) * 0.05; size = 0.115 + 0.2 * pow(aSeed.y, 6.0);";
  const near = new Float32Array(900 * 3).map((_, n) => (random() - 0.5) * [70, 50, 60][n % 3]);
  return [make(tail, "mix(vec3(1.0, 0.82, 0.5), vec3(0.6, 0.8, 1.0), step(0.6, vSeed))", place, seed), make("size = 0.12 + 0.25 * pow(aSeed.x, 5.0); p.y += sin(uTime * 0.4 + aSeed.z * 20.0) * 0.6;", "mix(vec3(0.7, 0.85, 1.0), vec3(1.0, 0.85, 0.6), step(0.5, vSeed)) * 0.8", near, new Float32Array(900 * 4).map(() => random()))];
}

export function buildEvents({scene, light, city, random, spans, beatAt, high}) {
  const order = ["lights", "green", "sky"];
  for (let n = 2; n > 0; n -= 1) { const k = Math.floor(random() * (n + 1)); [order[n], order[k]] = [order[k], order[n]]; }
  const list = spans.map((span, n) => ({...span, kind: order[n]})), own = {uCome: {value: 1}, uTurn: {value: 0}, uBeat: {value: 0}, uGlow: {value: 0}, uRide: {value: 0}, uHigh: {value: high}};
  const crowd = buildCrowd(light, own, random), ribbon = buildRibbon(light, own), [starTram, nearStars] = buildStarTram(light, own, city.tram, random);
  // no house stands in the way of the road over the roofs
  const {spots, sizes} = city;
  for (let n = 0; n < spots.length / 4; n += 1) { const spot = roadAt(spots[n * 4], V(0, 0, 0)); if (Math.abs(spot.z - spots[n * 4 + 2]) < 24) sizes[n * 4 + 1] = Math.min(sizes[n * 4 + 1], Math.max(7, 38 + spot.y - 11)); }
  scene.add(crowd, ribbon, starTram, nearStars);
  const way = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0), spare = V(0, 0, 0), at = V(0, 0, 0), SPEED = 27;
  const feetOf = (root, turn, wide, tiptoe = 0, swing = [0, 0], over = V(0, 1, 0)) => [1, -1].map((s, n) => ({at: V(root.x + sin(turn) * s * wide + cos(turn) * swing[n], root.y - tiptoe, root.z + cos(turn) * s * wide - sin(turn) * swing[n]).addScaledVector(over, 0), turn, pitch: 0}));

  return {
    list,
    /** Shows what belongs to the moment, and gives how the two stand in it, or nothing when they walk by themselves. */
    set(t, now, event) {
      const kind = event?.kind, u = event ? clamp((t - event.from) / (event.to - event.from)) : 0, b = beatAt(t), since = t - (event?.from ?? 0);
      crowd.visible = kind === "lights"; ribbon.visible = kind === "green"; starTram.visible = nearStars.visible = kind === "sky";
      light.uAllSky.value = kind === "sky" ? 1 : 0; light.uHaze.value = kind === "sky" ? 0.55 : 1;
      if (!event) return null;
      own.uBeat.value = b; own.uGlow.value = now.kick;
      if (kind === "lights") {
        own.uCome.value = smooth(-0.22, 0.36, u); own.uTurn.value = since * 0.42 + 0.02 * sin(b * Math.PI);
        // the two turn round each other beside the fountain
        const a = b * 0.42, hop = (x) => 0.22 * Math.abs(sin(x * Math.PI)), one = V(cos(a) * 4.9, 0, sin(a) * 4.9), two = V(cos(a + 0.42) * 5.1, 0, sin(a + 0.42) * 5.1), step = b * Math.PI;
        const pose = (root, facing, wide, x) => { const s = [0.34 * sin(x), -0.34 * sin(x)], feet = feetOf(root, facing, wide, 0, s); feet[0].at.y += Math.max(0, cos(x)) * 0.25; feet[1].at.y += Math.max(0, -cos(x)) * 0.25; return feet; };
        const up1 = hop(b * 0.5), up2 = hop(b);
        return {tall: {root: one.clone().setY(up1), turn: -a - Math.PI / 2, feet: pose(one, -a - Math.PI / 2, 0.14, step), drop: 0.16 + 0.05 * cos(step * 2), side: 0.35 * sin(step), fwd: 0.3, tilt: 0.25 * sin(step), nod: 0.1, glow: 0.3}, small: {root: two.clone().setY(up2), turn: -a - Math.PI / 2, feet: pose(two, -a - Math.PI / 2, 0.12, step * 2), drop: 0.1 + 0.03 * cos(step * 4), side: 0.25 * sin(step), fwd: 0.2, tilt: -0.3 * sin(step), nod: 0.12 * sin(step * 2), glow: 0.6}};
      }
      if (kind === "green") {
        const ride = since * SPEED + 2 * sin(since * 0.9), stand = (d, over, look) => { roadAt(d, at); frameAt(d, way, side, up, spare); const root = at.clone().addScaledVector(side, over), turn = Math.atan2(-way.z, way.x); return {root, turn, feet: [[0.42, 0.16], [-0.34, -0.16]].map(([ahead, wide]) => ({at: roadAt(d + ahead * look, V(0, 0, 0)).addScaledVector(side, over + wide), turn, pitch: Math.asin(clamp(way.y, -0.9, 0.9))})), way: way.clone(), bend: way.z}; };
        own.uRide.value = ride;
        const bank = (sin(ride * 0.0165 + 0.35) * -0.9), one = stand(ride, -1.0, 1.3), two = stand(ride + 1.4, 1.0, 0.9);
        return {ride, tall: {...one, drop: 0.42 + 0.1 * sin(b * Math.PI), fwd: -0.55 + 0.2 * sin(b * Math.PI), side: bank + 0.25 * sin(b * Math.PI * 0.5), tilt: 0.3 * bank, nod: -0.3, bow: -0.15, glow: 0.3}, small: {...two, drop: 0.22 + 0.06 * sin(b * TAU), fwd: -0.3, side: bank * 0.6 - 0.2 * sin(b * Math.PI * 0.5), tilt: 0.3 * bank, nod: -0.4, glow: 0.6}};
      }
      city.own.uFloat.value = 1; city.own.uSink.value = 0; city.own.uHole.value = 26; city.ground.visible = false; city.own.uAllLit.value = 0.8;
      const s = smooth(0.05, 0.9, u), a = since * 0.55, pass = clamp((u - 0.36) / 0.4);
      // the tram of stars crosses behind them, always with its side to the eye
      const eyeAt = 0.5 + smooth(0, 1, u) * 1.3, over = mix(-46, 50, pass);
      starTram.position.set(cos(eyeAt) * over - sin(eyeAt) * 7, 1.5 + 3.6 * sin(pass * Math.PI), -sin(eyeAt) * over - cos(eyeAt) * 7); starTram.rotation.set(0, eyeAt, 0.16 * cos(pass * Math.PI)); starTram.scale.setScalar(1.35);
      const drift = (sign, r, wide, tiptoe) => { const root = V(cos(a) * r * sign, 1.2 * sin(since * 0.8 + sign) + 1.5 * sin(s * Math.PI) - 2, sin(a) * r * sign), turn = -a * 0.7 + (sign > 0 ? 0 : 0.6); return {root, turn, feet: feetOf(root, turn, wide, tiptoe, [0.5 * sin(since * 1.7 + sign), 0.5 * sin(since * 1.7 + sign + 2.2)])}; };
      return {tall: {...drift(1, 1.5, 0.2, 0.0), drop: 0.12 + 0.08 * sin(since * 1.7), side: 0.8 * sin(since * 0.9), fwd: 0.5 * sin(since * 0.7 + 1), tilt: 0.4 * sin(since * 0.8), nod: 0.2 * sin(since * 0.6), glow: 0.4}, small: {...drift(-1, 1.7, 0.18, -1.3), drop: 0.06 + 0.05 * sin(since * 2.1), side: 0.5 * sin(since * 1.1 + 2), fwd: 0.35 * sin(since * 0.9), tilt: 0.5 * sin(since * 1.0 + 1), nod: -0.3, glow: 0.8}};
    },
    view(event, t, state, isTall) {
      const u = clamp((t - event.from) / (event.to - event.from)), part = (a, b) => clamp((u - a) / (b - a)), one = state.tall.root;
      if (event.kind === "lights") {
        if (u < 0.3) { const k = part(0, 0.3); return {eye: V(mix(-13, -10, k), mix(4.4, 6.2, k), mix(15, 13, k)), aim: V(4, 3.4, -10), fov: 52}; }
        if (u < 0.52) { const k = part(0.3, 0.52); return {eye: V(one.x * 1.75 + 2, 1.6, one.z * 1.75 + 2), aim: V(one.x * 0.9, 3.2, one.z * 0.9), fov: 56 - 4 * k}; }
        const k = smooth(0, 1, part(0.52, 1)), a = 1.57 + k * 0.9; return {eye: V(cos(a) * mix(26, 34, k), mix(20, 118, k), sin(a) * mix(26, 34, k)), aim: V(0, 0, 0), fov: mix(56, 50, k)};
      }
      if (event.kind === "green") {
        const d = state.ride, eye = V(0, 0, 0), aim = V(0, 0, 0); roadAt(d, spare.clone());
        if (u < 0.34) { const k = part(0, 0.34); roadAt(d - mix(8.5, 6.4, k), eye); eye.y += 3.6; roadAt(d + 6, aim); aim.y += 2.6; return {eye, aim, fov: 58}; }
        if (u < 0.6) { const k = part(0.34, 0.6); roadAt(d + mix(8.6, 6.6, k), eye); eye.y += 1.7; roadAt(d, aim); aim.y += 3.1; eye.z += 0.8; return {eye, aim, fov: 56}; }
        if (u < 0.8) { const k = part(0.6, 0.8); roadAt(d + 3, eye); eye.add(V(0, mix(13, 10, k), 26)); roadAt(d + 1.8, aim); aim.y += 2.2; return {eye, aim, fov: 27}; }
        roadAt(d - 5.6, eye); eye.y += 1.8; eye.z += 1.2; roadAt(d + 7, aim); aim.y += 3.4; return {eye, aim, fov: 66};
      }
      const k = smooth(0, 1, u), a = 0.5 + k * 1.3; return {eye: V(sin(a) * mix(9.5, 15, sin(k * Math.PI)), mix(-2, 4, k), cos(a) * mix(9, 14, sin(k * Math.PI))), aim: V(0, 1.6, 0), fov: isTall ? 48 : 52};
    },
  };
}
