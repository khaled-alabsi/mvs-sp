// The sea of Slow Train Across the Water: a calm shallow sea without a shore, over pale sand, with a railway lying a hand's breadth under its mirror. The rails run on a wide round, and in
// the view from above on a spiral. A silver noon, an amber evening, a violet dusk with the moon, a blue night and a rose morning pass over it.
import * as THREE from "three";

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

// ---------- the railway ----------
// The wide round: its half width and its middle on the z axis. It passes the stage 21 units behind the dancers and bends away on both sides. The spiral winds round the stage
const ROUND = 150, MIDDLE = -21 - ROUND, INNER = 16.5, STEP = 15.5, TAU = Math.PI * 2;

// Where the rails lie after `s` units: the place and the way a wagon looks there. `isSpiral`: from the inside to the outside
export function trackAt(s, isSpiral) {
  if (!isSpiral) { const way = s / ROUND; return {x: Math.sin(way) * ROUND, z: MIDDLE + Math.cos(way) * ROUND, yaw: way}; }
  const way = (Math.sqrt(INNER * INNER + STEP * Math.max(0, s) / Math.PI) - INNER) * TAU / STEP, r = INNER + STEP * way / TAU;

  return {x: Math.sin(way) * r, z: Math.cos(way) * r, yaw: way - Math.atan(STEP / TAU / r)};
}

// The same for the card: how far a place lies beside the rails, and how far along them
const TRACK = `
  uniform float spiral;
  vec2 trackAt(vec2 p) {
    if (spiral < 0.5) { vec2 off = p - vec2(0.0, ${MIDDLE.toFixed(1)}); return vec2(length(off) - ${ROUND.toFixed(1)}, atan(off.x, off.y) * ${ROUND.toFixed(1)}); }
    float r = length(p), turn = atan(p.x, p.y) / 6.2831853; turn = turn < 0.0 ? turn + 1.0 : turn; float round_ = max(floor((r - ${INNER.toFixed(1)}) / ${STEP.toFixed(1)} - turn + 0.5), 0.0) + turn, way = round_ * 6.2831853; return vec2(r - ${INNER.toFixed(1)} - ${STEP.toFixed(1)} * round_, ${INNER.toFixed(1)} * way + ${STEP.toFixed(1)} * way * way / 12.5663706);
  }`;

// ---------- the light ----------
// `airAt`: the sky in a direction; `lightIt` lights a surface; `throughIt`: the light that comes through a thin leaf; `intoAir` lays the haze over it. `lamps`: how strongly the train's
// lamps burn; `trainNear` holds the middle of the train, whose light falls on what stands near it
export const AIR = `
  uniform vec3 skyTop, skyLow, mistColour, cloudColour, sunColour, sunWay, discColour; uniform vec4 trainNear; uniform float time, beat, murk, clouds, stars, wind, lamps, discSize, isMoon;
  vec3 airAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), round_ = atan(w.x, -w.z), toSun = max(dot(w, sunWay), 0.0); vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.75, pow(h, 0.72)));
    colour += sunColour * (0.20 * pow(toSun, 5.0) + 0.35 * pow(toSun, 40.0));
    if (stars > 0.0) {
      float up_ = asin(clamp(w.y, 0.0, 1.0)); vec2 at = vec2(round_ * 40.0, up_ * 40.0), cell = floor(at); float own = hash2(cell); vec2 off = fract(at) - 0.5 - 0.6 * (vec2(fract(own * 31.0), fract(own * 57.0)) - 0.5);
      // the milky way: a slanting band of dust with darker lanes in it
      vec3 pole = normalize(vec3(0.62, 0.55, 0.56)); float band = dot(w, pole), dust = fbm2(vec2(round_ * 5.0, up_ * 6.0) + 3.0), lane = smoothstep(0.42, 0.66, fbm2(vec2(round_ * 9.0 + 7.0, up_ * 12.0))), way = exp(-band * band * 22.0) * (0.35 + 0.95 * dust) * (1.0 - 0.60 * lane * exp(-band * band * 120.0));
      colour += stars * smoothstep(0.02, 0.22, h) * way * mix(vec3(0.17, 0.20, 0.38), vec3(0.44, 0.34, 0.42), smoothstep(0.45, 0.75, dust)) * 0.72;
      colour += vec3(1.0, 0.95, 0.90) * stars * smoothstep(0.03 + 0.09 * pow(fract(own * 73.0), 3.0), 0.0, length(off * vec2(cos(up_), 1.0))) * step(0.70 - 0.25 * way, own) * (0.35 + 0.65 * fract(own * 41.0)) * (0.75 + 0.25 * sin(time * 1.7 + own * 90.0)) * smoothstep(0.02, 0.20, h);
    }
    // the sun, or a full moon with its dark seas
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), sunWay)), over = cross(sunWay, side); vec2 on = vec2(dot(w, side), dot(w, over)) / discSize; float disc = smoothstep(1.03, 0.97, length(on)) * step(0.0, dot(w, sunWay)), sea = smoothstep(0.42, 0.62, fbm2(on * 1.5 + 4.0)); vec3 body = discColour * mix(1.0, (0.86 - 0.30 * sea) * (1.0 - 0.14 * dot(on, on)), isMoon); colour = mix(colour, mix(max(body, colour * 1.12), body, isMoon), disc * fine);
    // long still clouds that lie flat over the horizon, and a few high thin ones
    vec2 q = vec2(round_ * 1.4 + time * 0.0022, h * 8.0); float heap = fbm2(q * vec2(1.3, 1.5) + 4.0) * 0.70 + fbm2(q * vec2(4.6, 4.2) + 9.0) * 0.30, cover = smoothstep(0.62 - 0.20 * clouds, 0.78 - 0.20 * clouds, heap) * smoothstep(0.015, 0.09, h) * smoothstep(0.95, 0.30, h), under = clamp(0.5 + 5.0 * (heap - fbm2((q + vec2(0.0, 0.18)) * vec2(1.3, 1.5) + 4.0) * 0.70 - fbm2((q + vec2(0.0, 0.10)) * vec2(4.6, 4.2) + 9.0) * 0.30), 0.0, 1.0);
    colour = mix(colour, mix(cloudColour, cloudColour * 0.70 + sunColour * (0.35 + 0.8 * pow(toSun, 4.0)), under), cover * 0.80);
    // low islands far away, each a low green back under an uneven line of trees, half lost in the haze
    for (int row = 0; row < 2; row++) {
      float r = float(1 - row), way = round_ * (1.6 - 0.4 * r) + r * 2.3, isle = smoothstep(0.56, 0.72, noise2(vec2(way * 2.2 + 11.0, r * 7.0))), seat = way * 26.0, own = noise2(vec2(seat * 1.7 + 30.0 * w.y, r + 3.0)), ridge = isle * (0.003 + 0.010 * isle * (0.45 + 0.85 * noise2(vec2(way * 7.0 + 5.0, r))) + 0.0070 * pow(noise2(vec2(seat * 1.1, r)), 1.5) + 0.0034 * noise2(vec2(seat * 4.3, r + 1.0)) + 0.0018 * noise2(vec2(seat * 13.0, r + 2.0)));
      vec3 green = mix(vec3(0.10, 0.20, 0.14), vec3(0.24, 0.34, 0.18), own) * (skyLow * 0.55 + sunColour * 0.5); colour = mix(colour, mix(green, mistColour, 0.38 + r * 0.26), smoothstep(ridge + 0.0010, ridge - 0.0010, w.y) * step(0.001, ridge));
    }
    return mix(colour, mistColour + sunColour * 0.12 * pow(toSun, 4.0), 0.55 * exp(-h * 40.0));
  }
  vec3 lampLight(vec3 world) { float off = length((world.xz - trainNear.xz) * vec2(0.55, 1.0)), up_ = world.y - 9.0; return vec3(1.0, 0.62, 0.28) * lamps * trainNear.w * exp(-off * 0.075) * exp(-up_ * up_ * 0.012); }
  vec3 lightIt(vec3 own, vec3 n, vec3 world) { return own * (mix(skyLow, skyTop, 0.45 + 0.35 * n.y) * (0.46 + 0.22 * n.y) + sunColour * (0.10 + 1.20 * max(dot(n, sunWay), 0.0)) + lampLight(world) * 0.42); }
  vec3 throughIt(vec3 own, vec3 n, vec3 world) { return own * sunColour * (0.12 + 0.95 * max(-dot(n, sunWay), 0.0)); }
  vec3 intoAir(vec3 colour, vec3 world) { vec3 to = world - cameraPosition; float away = length(to), warm = pow(max(dot(to / max(away, 0.001), sunWay), 0.0), 6.0); return clamp(mix(mistColour + sunColour * 0.20 * warm, colour, exp(-away * murk)), 0.0, 4.0); }`;

export function buildAir() {
  const colour = () => ({value: new THREE.Color(0x888888)}), number = (value) => ({value});

  return {time: number(0), beat: number(0), murk: number(0.003), clouds: number(0.4), stars: number(0), wind: number(0.5), lamps: number(0), discSize: number(0.03), isMoon: number(0), spiral: number(0), glow: number(0), pace: number(1),
    skyTop: colour(), skyLow: colour(), mistColour: colour(), cloudColour: colour(), sunColour: colour(), discColour: colour(), sunWay: {value: new THREE.Vector3(-0.4, 0.4, -0.8).normalize()},
    trainNear: {value: new THREE.Vector4(0, 0, -21, 0)}, trainSpan: {value: new THREE.Vector2(0, 0)}};
}

export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({uniforms: air, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }", fragmentShader: `${NOISE} ${AIR} varying vec3 vWay; void main() { gl_FragColor = vec4(airAt(normalize(vWay), 1.0), 1.0); }`}));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  return mesh;
}

// The sea: the mirrored sky, then the mirror images over it, then a skin of clear water with the sand and the rails below it. `trainSpan`: the last and the first point of the train along
// the rails, `pace`: how strongly its wheels part the water, `glow`: how much the sea shines by itself at night
export function buildSea(air) {
  const VERTEX = "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", shape = new THREE.CircleGeometry(880, 96).rotateX(-Math.PI / 2);
  const SLOPE = `uniform float pace; uniform vec2 trainSpan;
    float swellAt(vec2 p) { vec2 run = vec2(time * 0.10, time * 0.05); return fbm2(p * vec2(0.55, 0.85) + run) * 0.036 + noise2(p * vec2(2.1, 3.0) - run * 3.0) * 0.007; }
    vec2 slopeAt(vec2 p, vec2 track) {
      float at = 0.10, away = length(p - cameraPosition.xz), here = swellAt(p); vec2 slope = vec2(swellAt(p + vec2(at, 0.0)) - here, swellAt(p + vec2(0.0, at)) - here) / at;
      // the wheels part the water: short waves that run away from the rails beside the train and a little before it
      float beside = smoothstep(-4.0, 4.0, trainSpan.y + 5.0 - track.y) * (spiral > 0.5 ? smoothstep(-2.0, 14.0, track.y - trainSpan.x) : smoothstep(-30.0, 2.0, track.y - trainSpan.x)), far = abs(track.x) - 2.2; slope += vec2(0.55, 0.85) * sin(far * 2.6 - time * 4.2 + noise2(p * 0.7) * 3.0) * 0.055 * pace * beside * exp(-max(far, 0.0) * 0.24) * step(-0.8, far);
      return slope * mix(1.0, 0.02, smoothstep(10.0, 190.0, away)); }`;
  const under = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${TRACK} ${SLOPE} varying vec3 vWorld;
    void main() { vec2 slope = slopeAt(vWorld.xz, trackAt(vWorld.xz)); vec3 back = reflect(normalize(vWorld - cameraPosition), normalize(vec3(-slope.x, 1.0, -slope.y))); gl_FragColor = vec4(airAt(normalize(vec3(back.x, abs(back.y), back.z)), 0.85), 1.0); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide, depthWrite: false, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${TRACK} ${SLOPE} uniform float glow; varying vec3 vWorld;
    // round stones that lie close together: how light one is, and how near its rim
    vec2 stoneAt(vec2 p) { vec2 cell = floor(p); float near_ = 9.0, next = 9.0, own = 0.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 one = cell + vec2(x, y); float seed = hash2(one), off = length(one + 0.18 + 0.64 * vec2(seed, fract(seed * 57.0)) - p); if (off < near_) { next = near_; near_ = off; own = fract(seed * 13.0); } else next = min(next, off); } return vec2(own, smoothstep(0.02, 0.26, next - near_)); }
    void main() {
      vec2 p = vWorld.xz, track = trackAt(p), slope = slopeAt(p, track); vec3 look = normalize(vWorld - cameraPosition), n = normalize(vec3(-slope.x, 1.0, -slope.y)); float away = length(vWorld - cameraPosition), glance = 0.06 + 0.94 * pow(clamp(1.0 + dot(look, n), 0.0, 1.0), 2.4), near_ = smoothstep(110.0, 20.0, away);
      // the ground as the bent light shows it: sand in small ridges, paler where it is shallow
      vec2 q = p + slope * 2.4 + look.xz / max(-look.y, 0.12) * 0.55; vec2 rail = trackAt(q); float deep = smoothstep(0.34, 0.68, fbm2(q * 0.035 + 5.0)), ridge = sin(q.y * 3.1 + 2.2 * noise2(q * 0.55) + q.x * 0.7) * 0.5 + 0.5, grain = noise2(q * 9.0);
      vec3 bed = mix(vec3(0.70, 0.62, 0.47), vec3(0.88, 0.81, 0.66), 0.5 * ridge + 0.3 * grain) * mix(1.0, 0.80, near_ * smoothstep(0.62, 0.75, noise2(q * 1.3 + 20.0)));
      // the railway: a bank of small stones, sleepers with weed on them, and two rails worn bright
      float beside = abs(rail.x), stones = smoothstep(4.4, 3.2, beside + 0.8 * noise2(q * 0.9)), sleeper = smoothstep(0.52, 0.44, abs(fract(rail.y / 2.2) - 0.5) * 2.2) * smoothstep(3.05, 2.92, beside), line = smoothstep(0.24, 0.17, abs(beside - 1.9)), shadow = smoothstep(0.55, 0.15, abs(beside - 2.1));
      vec2 stone = stoneAt(q * 2.6); bed = mix(bed, mix(vec3(0.30, 0.27, 0.23), vec3(0.64, 0.58, 0.48), stone.x * 0.8 + 0.2 * grain) * (0.42 + 0.58 * stone.y), stones * 0.90); bed = mix(bed, mix(vec3(0.21, 0.145, 0.095), vec3(0.20, 0.25, 0.10), 0.7 * smoothstep(0.50, 0.75, noise2(q * 5.0) * 0.6 + noise2(q * 1.7) * 0.4)) * (0.75 + 0.4 * noise2(vec2(rail.x * 2.0, rail.y * 14.0))), sleeper); bed *= 1.0 - 0.45 * shadow * stones; bed = mix(bed, mix(vec3(0.42, 0.24, 0.14), vec3(0.86, 0.70, 0.52), smoothstep(0.10, 0.0, abs(beside - 1.87))), line);
      float web = pow(1.0 - abs(noise2(q * 0.85 + 0.8 * vec2(noise2(q * 0.6 + time * 0.12), noise2(q * 0.6 + 8.0 - time * 0.12))) * 2.0 - 1.0), 4.0) * smoothstep(80.0, 15.0, away);
      vec3 colour = lightIt(bed, vec3(0.0, 1.0, 0.0), vWorld) * (0.66 + 0.75 * web), water = mix(vec3(0.34, 0.74, 0.70), vec3(0.10, 0.46, 0.54), deep) * (mix(skyLow, skyTop, 0.5) * 0.62 + sunColour * 0.42); colour = mix(colour, water, mix(0.30, 0.74, deep) * (1.0 - 0.5 * stones) * (1.0 - 0.35 * spiral)); colour *= 1.0 + spiral * 2.2 * line;
      // at night small lights wake in the water where something moved
      float woke = pace * smoothstep(-4.0, 4.0, trainSpan.y + 4.0 - track.y) * (spiral > 0.5 ? smoothstep(-2.0, 14.0, track.y - trainSpan.x) : smoothstep(-70.0, 0.0, track.y - trainSpan.x)) * exp(-max(abs(track.x) - 2.0, 0.0) * 0.20); colour += vec3(0.05, 0.42, 0.46) * glow * (0.10 + 0.32 * web + 1.0 * woke * (0.35 + 0.9 * web));
      // white water at the wheels
      float foam = woke * smoothstep(4.6, 1.8, abs(track.x)) * step(trainSpan.x - 3.0, track.y) * smoothstep(0.50, 0.72, noise2(p * vec2(2.2, 1.6) + time * vec2(0.8, 0.3)) * 0.6 + noise2(p * 5.0 - time * 0.9) * 0.4 + 0.10 * pace); colour = mix(colour, (skyLow * 0.75 + sunColour * 0.35 + lampLight(vWorld + vec3(0.0, 6.0, 0.0)) * 0.6), foam * 0.75);
      vec3 back = reflect(look, n); colour += sunColour * pow(max(dot(back, sunWay), 0.0), 320.0) * 1.6 / max(1.0 - glance, 0.18);
      float alpha = clamp(1.0 - glance * mix(1.0, 0.82, glow), 0.02, 1.0); alpha = max(alpha, foam * 0.7); gl_FragColor = vec4(intoAir(colour, vWorld), alpha * smoothstep(860.0, 300.0, away));
    }`}));
  skin.renderOrder = -3.5;
  for (const mesh of [under, wipe, skin]) mesh.frustumCulled = false;

  return [under, wipe, skin];
}

// ---------- a bank of sand that looks out of the water ----------
// `place`: {x, z, long, wide, turn, high}. `heightAt(x, z)`: how high the sand lies there
export function buildBank(air, {x, z, long, wide, turn = 0, high = 1.1}) {
  const c = Math.cos(turn), s = Math.sin(turn), wave = (a, b) => Math.sin(a * 1.7 + b * 0.6) * 0.5 + Math.sin(a * 0.7 - b * 1.9 + 2) * 0.5;
  const heightAt = (px, pz) => { const a = ((px - x) * c + (pz - z) * s) / long, b = (-(px - x) * s + (pz - z) * c) / wide, r = Math.hypot(a, b) * (1 + 0.10 * wave(px * 0.3, pz * 0.3)); return high * (1 - r * r) * (0.86 + 0.14 * wave(px * 0.5, pz * 0.45)); };
  const RINGS = 40, SIDES = 96, spot = [], list = [];
  for (let ring = 0; ring <= RINGS; ring += 1) for (let side = 0; side <= SIDES; side += 1) { const r = ring / RINGS * 1.16, way = side / SIDES * TAU, a = Math.cos(way) * r * long, b = Math.sin(way) * r * wide, px = x + a * c - b * s, pz = z + a * s + b * c; spot.push(px, heightAt(px, pz), pz); }
  for (let ring = 0; ring < RINGS; ring += 1) for (let side = 0; side < SIDES; side += 1) { const at = ring * (SIDES + 1) + side; list.push(at, at + 1, at + SIDES + 1, at + 1, at + SIDES + 2, at + SIDES + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  geometry.computeVertexNormals();
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: "uniform float flip; varying vec3 vWorld, vNormal_; void main() { vWorld = position * vec3(1.0, flip, 1.0); vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} uniform float flip; varying vec3 vWorld, vNormal_; void main() { vec3 at = vWorld * vec3(1.0, flip, 1.0); float edge = 0.035 + 0.03 * sin(time * 0.9 + noise2(at.xz * 0.6) * 5.0); if (at.y < edge) discard; vec3 n = normalize(vNormal_); if (n.y < 0.0) n = -n; float wet = smoothstep(0.42, 0.08, at.y), ridge = sin(at.z * 4.3 + 2.4 * noise2(at.xz * 0.8) + at.x) * 0.5 + 0.5, grain = noise2(at.xz * 22.0), shell = step(0.965, hash2(floor(at.xz * 5.0))) * smoothstep(0.35, 0.2, length(fract(at.xz * 5.0) - 0.5));
        vec3 own = mix(vec3(0.66, 0.57, 0.42), vec3(0.90, 0.83, 0.68), 0.45 * ridge + 0.35 * grain + 0.2); own = mix(own, vec3(0.97, 0.94, 0.88), shell); own *= 1.0 - 0.45 * wet; n = normalize(n + 0.25 * vec3(noise2(at.xz * 6.0) - 0.5, 0.0, cos(at.z * 4.3) * 0.3)); vec3 colour = lightIt(own, n, at); colour = mix(colour, skyLow * 0.95, wet * 0.28); colour = mix(colour, skyLow * 0.8 + sunColour * 0.3, smoothstep(0.05, 0.0, at.y - edge) * 0.7); gl_FragColor = vec4(intoAir(colour, vWorld), 1.0); }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });

  return {meshList, heightAt};
}
