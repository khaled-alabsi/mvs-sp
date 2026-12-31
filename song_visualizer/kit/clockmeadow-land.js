// The land of Grass in the Clocks: a round dial of glass that lies in a meadow with rain on it, its brass hands under the water; the clock tower that has lain down behind it, half in the
// hill; small dials in the grass; and the long grass that rises over all of them. `wild` (0 to 1) is how far the meadow has come.
import * as THREE from "three";
import {AIR, DIAL, NOISE, THROUGH_GLASS} from "./clockmeadow-air.js";
import {buildRandom} from "./song.js";

const soft = (low, high, value) => { const share = Math.min(1, Math.max(0, (value - low) / (high - low))); return share * share * (3 - 2 * share); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Old brass: bright where hands and weather have rubbed it, brown in its folds, green where rain has stood. `q`: a place on the thing itself, `damp`: how much rain it has seen
export const BRASS = `
  vec3 brassAt(vec3 q, float damp, out float gloss) { float spot_ = fbm2(q.xy * 0.42 + q.z * 0.5) * 0.62 + fbm2(q.xy * 2.3 + q.z * 0.9 + 7.0) * 0.38, fine = noise2(q.xy * 21.0 + q.z * 17.0); float green = smoothstep(0.66 - 0.16 * damp, 0.80 - 0.14 * damp, spot_ + 0.05 * (fine - 0.5)); vec3 own = mix(vec3(0.44, 0.27, 0.10), vec3(0.95, 0.70, 0.31), smoothstep(0.32, 0.56, spot_)) * (0.86 + 0.22 * fine); gloss = mix(0.75, 0.15, green); return mix(own, mix(own, vec3(0.30, 0.52, 0.42), 0.72) * (0.85 + 0.3 * fine), green); }
  vec3 metalAt(vec3 own, float gloss, vec3 n, vec3 view, vec3 at) { vec3 back = reflect(-view, n); return lightIt(own, n, at) * (1.0 - 0.45 * gloss) + own * airAt(normalize(vec3(back.x, abs(back.y) + 0.02, back.z)), 0.2) * gloss * 0.85 + own * sunColour * shadeAt(at) * pow(max(dot(n, normalize(view + sunWay)), 0.0), 46.0) * gloss * 1.6; }`;

// ---------- the ground ----------
export function meadowAt(x, z) {
  const far = Math.hypot(x, z);

  return 0.06 + soft(DIAL, DIAL + 12, far) * (0.40 * Math.sin(x * 0.12 + 1) * Math.cos(z * 0.10) + 0.45) + 2.6 * Math.exp(-(((x + 36) / 26) ** 2) - ((z + 42) / 20) ** 2) + soft(40, 170, far) * 4.0 * (1 + Math.sin(x * 0.020 + 2) * Math.cos(z * 0.016));
}

const VERTEX = "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }";

// The dial: the mirrored sky, the mirror images over it, then the glass with its strokes, the works below it and a skin of rain. `hands` (hour, minute) are angles from the far side, turning
// to the right; `bend` lets both hands grow round as stems
export function buildDial(air) {
  const own = {hands: {value: new THREE.Vector2(-0.6, 0.5)}, bend: {value: 0}, below: {value: 0}}, disc = new THREE.CircleGeometry(DIAL, 160).rotateX(-Math.PI / 2);
  const SLOPE = `uniform float wet; float drops(vec2 p) { float sum = 0.0; for (int one = 0; one < 2; one++) { vec2 q = p * (0.9 + 0.5 * float(one)) + float(one) * 7.3, cell = floor(q); float own_ = hash2(cell), age = fract(time * 0.7 + own_ * 9.0), far = length(fract(q) - 0.5 - 0.22 * (vec2(own_, fract(own_ * 57.0)) - 0.5)); sum += sin((far - age * 0.5) * 60.0) * exp(-pow((far - age * 0.45) * 16.0, 2.0)) * (1.0 - age); } return sum * wet; }
    vec2 slopeAt(vec2 p) { float at = 0.06; vec2 run = vec2(time * 0.09, time * 0.07); float here = fbm2(p * 0.9 + run) * 0.030 + drops(p) * 0.0035; return vec2(fbm2((p + vec2(at, 0.0)) * 0.9 + run) * 0.030 + drops(p + vec2(at, 0.0)) * 0.0035 - here, fbm2((p + vec2(0.0, at)) * 0.9 + run) * 0.030 + drops(p + vec2(0.0, at)) * 0.0035 - here) / at; }`;
  const under = new THREE.Mesh(disc, new THREE.ShaderMaterial({uniforms: air, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${SLOPE} varying vec3 vWorld;
    void main() { vec2 slope = slopeAt(vWorld.xz); vec3 back = reflect(normalize(vWorld - cameraPosition), normalize(vec3(-slope.x, 1.0, -slope.y))); gl_FragColor = vec4(airAt(normalize(vec3(back.x, abs(back.y), back.z)), 0.6), 1.0); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(disc, new THREE.ShaderMaterial({uniforms: {...air, ...own}, depthWrite: true, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${BRASS} ${SLOPE} uniform vec2 hands; uniform float bend, below, wild; varying vec3 vWorld;
    // how far a place lies from a hand's middle line, and how far along the hand: the line starts at the pin and bends as a stem does
    vec2 handAt(vec2 p, float turn, float long_) { float r = length(p), way = atan(p.x, -p.y) - turn - bend * 2.3 * pow(r / 13.0, 1.4); way = mod(way + 3.14159, 6.28318) - 3.14159; return vec2(way * r, r / long_); }
    // a wheel under the glass, seen as a soft dark shape
    float wheelAt(vec2 p, vec2 at, float half_, float teeth, float turn) { vec2 q = p - at; float r = length(q) / half_, way = atan(q.x, q.y) + turn, rim = smoothstep(0.02, 0.0, abs(r - 0.86) - 0.09 - 0.045 * smoothstep(-0.3, 0.3, sin(way * teeth)) * step(0.86, r)), spoke = smoothstep(0.05, 0.02, abs(sin(way * 2.5)) * r) * step(r, 0.86); return max(max(rim, spoke), smoothstep(0.20, 0.17, r)); }
    void main() {
      vec2 p = vWorld.xz; vec3 look = normalize(vWorld - cameraPosition); vec2 slope = slopeAt(p); vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)); float glance = 0.05 + 0.95 * pow(clamp(1.0 + dot(look, n), 0.0, 1.0), 2.6); p += slope * 0.35;
      float r = length(p), way = atan(p.x, -p.y), hour = way / 0.5235988, off = (fract(hour + 0.5) - 0.5) * 0.5235988 * r, minute = (fract(way / 0.10471976 + 0.5) - 0.5) * 0.10471976 * r;
      // milk glass in panes between ribs of dark iron, with the slow works seen through it
      float works = max(max(wheelAt(p, vec2(-5.6, -2.5), 5.2, 30.0, time * 0.10 * below), wheelAt(p, vec2(3.9, -4.6), 4.3, 24.0, -time * 0.121 * below + 0.1)), max(wheelAt(p, vec2(2.0, 5.2), 6.0, 36.0, time * 0.087 * below), wheelAt(p, vec2(-7.6, 6.4), 3.2, 18.0, -time * 0.16 * below)));
      float cloud = fbm2(p * 0.7); vec3 glass = mix(vec3(0.52, 0.66, 0.70), vec3(0.86, 0.90, 0.86), cloud) * (0.92 + 0.10 * noise2(p * 9.0)); glass = mix(glass, vec3(0.34, 0.31, 0.24), works * 0.40);
      // moss and small roots come in from the edge
      float moss = smoothstep(0.50, 0.72, fbm2(p * 1.1 + 5.0) + 0.36 * wild * smoothstep(9.0, 15.0, r) - 0.24); glass = mix(glass, mix(vec3(0.16, 0.26, 0.09), vec3(0.40, 0.50, 0.18), noise2(p * 7.0)), moss * 0.75);
      float rib = max(max(smoothstep(0.07, 0.04, abs(r - 5.2)), smoothstep(0.07, 0.04, abs(r - 10.1))), smoothstep(0.06, 0.035, abs((fract(hour) - 0.5) * 0.5235988 * r)) * step(2.6, r) * step(r, 14.0)); glass = mix(glass, vec3(0.13, 0.12, 0.11), rib * 0.85);
      float gloss; vec3 brass = brassAt(vec3(p, 0.0), 0.55, gloss); bool isQuarter = abs(fract(hour / 3.0 + 0.5) - 0.5) < 0.17;
      float stroke = smoothstep(0.03, 0.0, abs(off) - (isQuarter ? 0.52 : 0.30) * (0.75 + 0.25 * smoothstep(10.6, 13.6, r))) * smoothstep(0.03, 0.0, abs(r - 12.05) - 1.45); if (isQuarter) stroke *= 1.0 - smoothstep(0.03, 0.0, abs(off) - 0.13) * smoothstep(0.03, 0.0, abs(r - 12.05) - 1.15);
      float track = max(smoothstep(0.03, 0.0, abs(r - 13.92) - 0.05), max(smoothstep(0.03, 0.0, abs(r - 14.62) - 0.05), smoothstep(0.03, 0.0, abs(minute) - 0.07) * smoothstep(0.03, 0.0, abs(r - 14.27) - 0.33)));
      vec3 colour = lightIt(glass, vec3(0.0, 1.0, 0.0), vWorld) + glass * skyLow * 0.10, metal = metalAt(brass, gloss * 0.7, vec3(0.0, 1.0, 0.0), -look, vWorld); float seat = smoothstep(0.12, 0.0, abs(off) - 0.62 * (isQuarter ? 1.0 : 0.62)) * smoothstep(0.12, 0.0, abs(r - 12.05) - 1.55); colour *= 1.0 - 0.62 * seat; colour = mix(colour, metal * 1.15, max(stroke, track));
      // the hands: an open leaf shape each; as they bend they turn green and put out small leaves
      for (int one = 0; one < 2; one++) {
        float long_ = one == 0 ? 8.2 : 12.6; vec2 h = handAt(p, one == 0 ? hands.x : hands.y, long_); if (h.y > 1.0) continue; float s = h.y, wide = (one == 0 ? 0.86 : 0.66) * (0.34 + 0.9 * smoothstep(0.42, 0.66, s) * smoothstep(1.0, 0.70, s)) * smoothstep(1.0, 0.93, s) + 0.05, hole = smoothstep(0.03, 0.0, abs(h.x) - wide * 0.45) * smoothstep(0.50, 0.58, s) * smoothstep(0.84, 0.78, s);
        float beat_ = s * (one == 0 ? 9.0 : 14.0), side_ = mod(floor(beat_), 2.0) * 2.0 - 1.0, leaf = smoothstep(0.02, -0.02, abs(fract(beat_) - 0.5 - 0.18 * h.x * side_) - 0.34 * sin(3.14159 * clamp(h.x * side_ / 1.15, 0.0, 1.0))) * step(0.0, h.x * side_) * step(h.x * side_, 1.15) * smoothstep(0.15, 0.7, bend) * step(0.12, s);
        float shape = smoothstep(0.03, 0.0, abs(h.x) - wide) * (1.0 - hole * (1.0 - smoothstep(0.1, 0.6, bend))), dark = smoothstep(0.55, 0.0, abs(h.x - 0.16) - wide) * 0.35; vec3 stem = lightIt(mix(vec3(0.24, 0.42, 0.10), vec3(0.62, 0.72, 0.24), 0.5 + 0.5 * h.x / wide), vec3(0.0, 1.0, 0.0), vWorld), blade = lightIt(mix(vec3(0.20, 0.44, 0.10), vec3(0.50, 0.70, 0.20), abs(fract(beat_) - 0.5) * 2.0), vec3(0.0, 1.0, 0.0), vWorld);
        colour *= 1.0 - dark * step(shape, 0.5); colour = mix(colour, mix(metal * (0.85 + 0.3 * smoothstep(0.0, wide, h.x)), stem, smoothstep(0.1, 0.7, bend)), shape); colour = mix(colour, blade, leaf * (1.0 - shape));
      }
      colour = mix(colour, metal * 1.1, smoothstep(0.03, 0.0, r - 0.95)); colour *= 1.0 - 0.5 * smoothstep(0.05, 0.0, abs(r - 0.95)); colour *= 0.72 + 0.28 * smoothstep(${DIAL.toFixed(1)}, ${(DIAL - 0.7).toFixed(1)}, r);
      vec3 back = reflect(look, n); colour += sunColour * pow(max(dot(back, sunWay), 0.0), 420.0) * 1.3;
      gl_FragColor = vec4(intoAir(colour, vWorld), clamp(1.0 - glance * 0.90, 0.08, 1.0));
    }`}));
  skin.renderOrder = -3.5;
  // the brass rim with a stud at each minute
  const profile = [[14.35, 0.02], [14.45, 0.16], [14.75, 0.30], [15.15, 0.36], [15.55, 0.30], [15.80, 0.12], [15.86, -0.6]], SIDES = 360, spot = [], list = [];
  profile.forEach(([far, y]) => { for (let side = 0; side <= SIDES; side += 1) { const round = side / SIDES * Math.PI * 2; spot.push(Math.sin(round) * far, y, Math.cos(round) * far); } });
  for (let row = 0; row < profile.length - 1; row += 1) for (let side = 0; side < SIDES; side += 1) { const at = row * (SIDES + 1) + side; list.push(at, at + 1, at + SIDES + 1, at + 1, at + SIDES + 2, at + SIDES + 1); }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  shape.setIndex(list);
  shape.computeVertexNormals();
  const rim = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide, vertexShader: "varying vec3 vWorld, vNormal_; void main() { vWorld = position; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} ${BRASS} uniform float wild; varying vec3 vWorld, vNormal_;
      void main() {
        vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vWorld); if (n.y < 0.0) n = -n; float r = length(vWorld.xz), way = atan(vWorld.x, vWorld.z), gloss; vec2 stud = vec2((fract(way / 0.10471976) - 0.5) * 0.10471976 * r, r - 15.15); float in_ = length(stud); n = normalize(n + vec3(stud.x * cos(way) + stud.y * sin(way), 0.0, stud.y * cos(way) - stud.x * sin(way)) * 5.0 * smoothstep(0.17, 0.13, in_));
        vec3 own = brassAt(vWorld, 0.45, gloss) * (1.0 - 0.5 * smoothstep(0.03, 0.0, abs(in_ - 0.17))); float moss = smoothstep(0.52, 0.70, fbm2(vWorld.xz * 0.9 + 3.0) + 0.30 * wild - 0.12) * smoothstep(0.3, 0.8, n.y); own = mix(own, mix(vec3(0.15, 0.25, 0.08), vec3(0.42, 0.52, 0.18), noise2(vWorld.xz * 6.0)), moss); gl_FragColor = vec4(intoAir(metalAt(own, gloss * (1.0 - moss), n, view, vWorld), vWorld), 1.0);
      }`}));
  for (const mesh of [under, wipe, skin, rim]) mesh.frustumCulled = false;

  return {meshList: [under, wipe, skin, rim], set({hour, minute, bend = 0, below = 0}) { own.hands.value.set(hour, minute); own.bend.value = bend; own.below.value = below; }};
}

// The ground under the grass, from the rim of the dial to the hills
export function buildMeadow(air) {
  const AROUND = 280, OUT = 110, spot = [], list = [];
  for (let out = 0; out <= OUT; out += 1) for (let around = 0; around <= AROUND; around += 1) { const way = around / AROUND * Math.PI * 2, far = DIAL + 0.2 + (out / OUT) ** 2.1 * 540, x = Math.sin(way) * far, z = Math.cos(way) * far; spot.push(x, meadowAt(x, z), z); }
  for (let out = 0; out < OUT; out += 1) for (let around = 0; around < AROUND; around += 1) { const at = out * (AROUND + 1) + around; list.push(at, at + AROUND + 1, at + AROUND + 2, at, at + AROUND + 2, at + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: air, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vWorld, vNormal_; void main() { vWorld = position; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} uniform float wild; varying vec3 vWorld, vNormal_;
      void main() {
        vec2 p = vWorld.xz; float away = length(vWorld - cameraPosition), wave = noise2(p * 0.12 + vec2(-time * 0.35, 0.0)), stroke = mix(noise2(vec2(p.x * 9.0 + wave * 2.0, p.y * 2.4)) * 0.6 + 0.4 * noise2(p * 14.0), 0.5, smoothstep(30.0, 110.0, away)), patch_ = fbm2(p * 0.07), gust = smoothstep(0.35, 0.8, noise2(p * vec2(0.05, 0.02) + vec2(-time * 0.14, 0.0)));
        vec3 grass = mix(vec3(0.10, 0.17, 0.05), vec3(0.42, 0.52, 0.18), stroke * (0.45 + 0.55 * patch_)); grass = mix(grass, vec3(0.56, 0.50, 0.24) * (0.6 + 0.5 * stroke), 0.45 * smoothstep(0.50, 0.70, patch_)) + vec3(0.05, 0.06, 0.02) * gust;
        // near the eye the ground lies in the shade of the tufts: short blades, moss and dark earth between them, never one pale green
        float close = smoothstep(34.0, 12.0, away), short_ = noise2(p * vec2(46.0, 17.0) + 3.0 * noise2(p * 5.0)) * 0.55 + noise2(p * vec2(19.0, 52.0)) * 0.45, moss = fbm2(p * 1.3 + 11.0); grass = mix(grass, mix(mix(vec3(0.07, 0.10, 0.04), vec3(0.26, 0.37, 0.11), smoothstep(0.25, 0.75, short_)), vec3(0.16, 0.13, 0.08), 0.65 * smoothstep(0.56, 0.72, moss)), 0.82 * close);
        // far flowers are only specks of colour
        vec2 seat = floor(p * 3.0); float which = hash2(seat + 3.0), speck = step(0.90 - 0.10 * wild, hash2(seat)) * smoothstep(0.34, 0.20, length(fract(p * 3.0) - 0.5)) * smoothstep(0.46, 0.66, fbm2(p * 0.12 + 5.0)) * smoothstep(20.0, 34.0, away) * smoothstep(150.0, 70.0, away); grass = mix(grass, which < 0.4 ? vec3(0.96, 0.95, 0.88) : which < 0.8 ? vec3(0.98, 0.78, 0.14) : vec3(0.86, 0.46, 0.70), speck * 0.8);
        vec3 n = normalize(vNormal_); if (n.y < 0.0) n = -n; gl_FragColor = vec4(intoAir(lightIt(grass, n, vWorld), vWorld), 1.0);
      }`}));
  mesh.frustumCulled = false;

  return mesh;
}

// Tufts of long grass round the dial, over the tower's foot and under the wheels; `wild` lets them grow. `keepList`: [{x, z, r}] places without any
export function buildGrass(air, keepList = [], count = 26000) {
  const random = buildRandom(12), BLADES = 9, spot = [], list = [], placeList = [];
  for (let blade = 0; blade < BLADES; blade += 1) { const start = spot.length / 3; for (let row = 0; row <= 5; row += 1) for (const v of [-1, 1]) spot.push(row / 5, v, blade); for (let row = 0; row < 5; row += 1) { const at = start + row * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); } }
  while (placeList.length < count * 4) {
    const way = random() * Math.PI * 2, far = DIAL + 0.9 + 48 * random() ** 1.9, x = Math.sin(way) * far, z = Math.cos(way) * far;
    if (keepList.some((one) => Math.hypot(one.x - x, one.z - z) < one.r)) continue;
    placeList.push(x, meadowAt(x, z) - 0.05, z, (0.55 + 1.1 * random()) * (0.7 + 0.5 * soft(DIAL, DIAL + 6, far)));
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(placeList), 4));
  geometry.setIndex(list);
  geometry.instanceCount = placeList.length / 4;

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} uniform float flip, wind, time, wild; attribute vec4 aPlace; varying vec3 vWorld, vNormal_; varying float vUp, vSeed, vTall;
        void main() {
          float seed = hash2(aPlace.xz), blade = position.z, turn = blade * 2.4 + seed * 40.0, own = fract(seed * 17.0 + blade * 0.618), high = aPlace.w * (0.6 + 0.6 * own) * (0.55 + 0.80 * wild), u = position.x; vec3 foot = aPlace.xyz, out_ = vec3(cos(turn), 0.0, sin(turn)); float gust = wind * (0.30 + 0.70 * noise2(foot.xz * 0.08 + vec2(-time * 0.8, 0.0))); high *= mix(smoothstep(2.5, 6.0, length(foot.xz - cameraPosition.xz)), 1.0, smoothstep(8.0, 12.0, cameraPosition.y - foot.y));
          vec3 p = foot + out_ * (0.26 * own + 0.45 * high * u * u * (0.4 + own)) + vec3(0.0, high * u * (1.0 - 0.20 * u) - (0.06 + 0.14 * own) * step(u, 0.01), 0.0) + vec3(0.40, 0.0, 0.14) * gust * high * u * u * (1.0 + 0.3 * sin(time * 2.4 + seed * 30.0)); vec3 to = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - p)); p += to * position.y * 0.030 * (1.0 + 0.02 * length(cameraPosition - p)) * (1.0 - u * 0.9);
          vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = normalize(cameraPosition - p + out_ * 2.0 + vec3(0.0, 3.0, 0.0)); vUp = u; vSeed = own; vTall = step(0.86, fract(seed * 91.0)); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_GLASS} uniform float flip; varying vec3 vWorld, vNormal_; varying float vUp, vSeed, vTall;
        void main() { if (flip < 0.0 && !isInGlass(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), own = mix(vec3(0.13, 0.22, 0.06), mix(vec3(0.46, 0.62, 0.20), vec3(0.74, 0.66, 0.34), vTall), vUp) * (0.75 + 0.5 * vSeed) * mix(0.45, 1.0, vUp); gl_FragColor = vec4(intoAir(lightIt(own, n, at) + throughIt(own, normalize(cameraPosition - at), at) * 1.3 * vUp, vWorld), 1.0); }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
}

// ---------- the tower that has lain down ----------
// From its broken foot (`from`) to the tip of its roof it lies along `way`, a little rolled, so that one dial looks at the eye and one at the sky
const TOWER = {from: V(-62, 6.4, -28), way: V(50, 1.4, -14).normalize(), roll: 0.30, big: 1.36};      // `big`: all measures of its profile are taken this many times
const STAGE = 30.5, FACE = 4.35;                      // where the middle of its dials lies along it, and their half width

export function buildTower(air) {
  // along the tower: [place, half width, kind], kind 0 stone, 1 a moulded band, 2 the copper roof
  const profile = [[0, 6.1, 0], [9, 5.7, 0], [9, 6.2, 1], [10, 6.2, 1], [10, 5.4, 0], [24, 5.3, 0], [24, 6.0, 1], [24.7, 6.2, 1], [25.4, 6.0, 1], [25.4, 5.35, 0], [35.6, 5.35, 0], [35.6, 6.1, 1], [36.3, 6.4, 1], [37, 6.1, 1], [37, 5.0, 0], [43.4, 5.0, 0], [43.4, 5.9, 1], [44.0, 6.2, 1], [44.5, 6.2, 1], [44.5, 5.9, 2], [48, 3.6, 2], [53, 2.0, 2], [60, 0.16, 2]];
  const up = V(0, 1, 0), side = new THREE.Vector3().crossVectors(TOWER.way, up).normalize(), over = new THREE.Vector3().crossVectors(side, TOWER.way).normalize(), c = Math.cos(TOWER.roll), s = Math.sin(TOWER.roll);
  // `front` looks at the eye, `top` at the sky
  const front = side.clone().multiplyScalar(c).addScaledVector(over, s), top = over.clone().multiplyScalar(c).addScaledVector(side, -s), faceList = [[front, top], [top, front.clone().negate()], [front.clone().negate(), top.clone().negate()], [top.clone().negate(), front]];
  const spot = [], part = [], normal = [], list = [], COLS = 10;
  faceList.forEach(([out, across], face) => profile.slice(1).forEach(([to, halfTo, kindTo], number) => {
    const [from, halfFrom] = profile[number], kind = Math.max(kindTo, profile[number][2] === 2 ? 2 : 0), rows = Math.max(1, Math.round((to - from) / 2)), start = spot.length / 3, lean = Math.atan2(halfFrom - halfTo, Math.max(to - from, 0.001)), n = out.clone().multiplyScalar(Math.cos(lean)).addScaledVector(TOWER.way, Math.sin(lean));
    for (let row = 0; row <= rows; row += 1) for (let col = 0; col <= COLS; col += 1) { const share = row / rows, u = from + (to - from) * share, half = halfFrom + (halfTo - halfFrom) * share, v = (col / COLS * 2 - 1) * half, at = TOWER.from.clone().addScaledVector(TOWER.way, u * TOWER.big).addScaledVector(out, half * TOWER.big).addScaledVector(across, v * TOWER.big); spot.push(at.x, at.y, at.z); part.push(u, v, half, kind + face * 10); normal.push(n.x, n.y, n.z); }
    for (let row = 0; row < rows; row += 1) for (let col = 0; col < COLS; col += 1) { const at = start + row * (COLS + 1) + col; list.push(at, at + 1, at + COLS + 1, at + 1, at + COLS + 2, at + COLS + 1); }
  }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 4));
  geometry.setIndex(list);

  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}, along: {value: TOWER.way}}, side: THREE.DoubleSide,
      vertexShader: "uniform float flip; attribute vec4 aPart; varying vec3 vWorld, vNormal_; varying vec4 vPart; void main() { vPart = aPart; vNormal_ = normal; vWorld = position * vec3(1.0, flip, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${BRASS} ${THROUGH_GLASS} uniform float flip, wild; uniform vec3 along; varying vec3 vWorld, vNormal_; varying vec4 vPart;
        void main() {
          if (flip < 0.0 && !isInGlass(vWorld)) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at); float u = vPart.x, v = vPart.y, half_ = vPart.z, face = floor((vPart.w + 0.5) / 10.0), kind = vPart.w - face * 10.0, away = length(at - cameraPosition), gloss = 0.0;
          vec3 across = cross(along, n); float chip = 1.6 * noise2(vec2(v * 0.7 + face * 9.0, 3.0)) + 0.8 * noise2(vec2(v * 2.1, face)); if (u < 0.6 + chip * 1.4) discard;      // the foot has broken off in blocks
          // blocks of honey coloured stone, larger at the corners
          float course = floor(u / 0.95), shift = 0.5 * mod(course, 2.0), corner = step(half_ - 1.35 + 0.5 * (shift - 0.25), abs(v)); vec2 cell = vec2(corner > 0.5 ? 40.0 + sign(v) : floor(v / 1.9 + shift), course), in_ = vec2(corner > 0.5 ? 0.5 : abs(fract(v / 1.9 + shift) - 0.5) * 1.9, abs(fract(u / 0.95) - 0.5) * 0.95); float own_ = hash2(cell + face * 3.0), joint = smoothstep(0.045, 0.015, 0.475 - in_.y) + (corner > 0.5 ? 0.0 : smoothstep(0.045, 0.015, 0.95 - in_.x)), weather = fbm2(vec2(u, v) * 0.35 + face * 7.0), fine = noise2(vec2(u, v) * 7.0);
          vec3 own = mix(vec3(0.52, 0.42, 0.28), vec3(0.86, 0.76, 0.56), 0.55 * own_ + 0.45 * weather) * (0.84 + 0.24 * fine) * (1.0 - 0.45 * min(joint, 1.0) * smoothstep(120.0, 40.0, away)); own = mix(own, own * vec3(0.52, 0.50, 0.46), 0.7 * smoothstep(0.55, 0.75, noise2(vec2(u * 0.25, v * 1.6 + face))));
          if (kind > 1.5) { float seam = smoothstep(0.10, 0.02, abs(fract(v / max(half_, 0.2) * 3.0 + 0.5) - 0.5)); own = mix(vec3(0.24, 0.48, 0.40), vec3(0.50, 0.72, 0.60), weather) * (0.85 + 0.25 * fine) * (1.0 - 0.4 * seam); own = mix(own, vec3(0.40, 0.24, 0.12), 0.6 * smoothstep(0.60, 0.78, fbm2(vec2(u * 0.8, v * 0.8) + 3.0))); gloss = 0.25; }
          else if (kind > 0.5) own = mix(own, vec3(0.90, 0.82, 0.64), 0.45);
          vec3 bump = along * (noise2(vec2(u, v) * 3.0) - 0.5) + across * (noise2(vec2(u, v) * 3.0 + 9.0) - 0.5); n = normalize(n + bump * 0.35);
          // tall round-headed openings of the bell room with dark slats, and slits in the shaft
          if (u > 37.2 && u < 43.2 && kind < 0.5) { float q = abs(abs(v) - 2.1), head = u - 41.0, gap = head > 0.0 ? length(vec2(q, head)) : q; if (gap < 1.55) own = mix(own * 0.55, vec3(0.07, 0.06, 0.06) + own * 0.30 * smoothstep(0.25, 0.75, abs(fract(u * 1.9) - 0.5) * 2.0), smoothstep(1.55, 1.40, gap) * smoothstep(38.0, 38.2, u)); }
          if (u > 12.0 && u < 23.0 && abs(v) < 0.42 && abs(fract(u / 5.5) - 0.5) < 0.17) own = vec3(0.05);
          // the dials: white enamel, black strokes, black hands that stand still at the time the tower fell
          vec2 q = vec2(v, u - ${STAGE.toFixed(1)}); float r = length(q); vec3 shine = vec3(0.0); if (kind < 0.5 && r < ${(FACE + 0.35).toFixed(2)}) {
            float way = atan(q.x, q.y), hour = (fract(way / 0.5235988 + 0.5) - 0.5) * 0.5235988 * r, minute = (fract(way / 0.10471976 + 0.5) - 0.5) * 0.10471976 * r, crack = smoothstep(0.03, 0.0, abs(noise2(q * 0.55 + face * 5.0) - 0.5)) * smoothstep(0.35, 0.6, noise2(q * 0.4 + 9.0)); own = mix(vec3(0.90, 0.88, 0.80), vec3(0.74, 0.70, 0.60), weather); n = normalize(vNormal_);
            float ink = max(max(smoothstep(0.03, 0.0, abs(hour) - 0.13) * smoothstep(0.03, 0.0, abs(r - 3.35) - 0.48), smoothstep(0.03, 0.0, abs(minute) - 0.03) * smoothstep(0.03, 0.0, abs(r - 4.05) - 0.12)), smoothstep(0.03, 0.0, abs(r - 4.2) - 0.03));
            for (int one = 0; one < 2; one++) { float turn = one == 0 ? 2.1 : 4.6, long_ = one == 0 ? 2.3 : 3.5; vec2 d = vec2(sin(turn), cos(turn)); float s = dot(q, d), t = abs(dot(q, vec2(d.y, -d.x))); ink = max(ink, smoothstep(0.03, 0.0, t - 0.16 * smoothstep(long_, long_ * 0.6, s) - 0.02) * step(-0.7, s) * step(s, long_)); } own = mix(own, vec3(0.08, 0.08, 0.09), max(ink, crack * 0.8)); gloss = 0.35;
            if (r > ${FACE.toFixed(2)}) own = brassAt(vec3(q, 1.0), 0.6, gloss); }
          // ivy and moss climb from the ground and from the joints
          float leaf = noise2(vec2(u, v) * 3.6), climb = smoothstep(0.50, 0.62, fbm2(vec2(u, v) * 0.22 + face * 3.0 + 20.0) + 0.24 * wild - 0.16 + 0.24 * smoothstep(6.0, 0.5, at.y) + 0.06 * max(n.y, 0.0) + 0.10 * (leaf - 0.5)); own = mix(own, mix(vec3(0.07, 0.15, 0.05), vec3(0.34, 0.48, 0.16), leaf) * (0.8 + 0.4 * fine), climb * 0.94); n = normalize(n + bump * climb * 1.4); gloss *= 1.0 - climb;
          own *= 0.62 + 0.38 * smoothstep(0.0, 3.0, at.y - 0.8); vec3 back = reflect(-view, n); gl_FragColor = vec4(intoAir(lightIt(own, n, at) + gloss * airAt(normalize(vec3(back.x, abs(back.y) + 0.02, back.z)), 0.3) * 0.22, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -6 : 0;

    return mesh;
  });
}
