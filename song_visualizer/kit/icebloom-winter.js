// The place of Warm Hands, White Winter: a waterfall that froze between snowy rocks, a floor of snow, and a frozen pool of clear black ice in which all of it is mirrored and
// on which feathers of frost grow. The height of the ice is 0, and what stands above it is drawn a second time upside down below it.
import * as THREE from "three";

export const POOL = 13.5;                   // how far the ice of the pool runs from the middle

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

// The edge of the pool and the height of the snow, the same numbers here and in the shaders
const edgeAt = (way) => POOL + 1.1 * Math.sin(way * 2 + 0.6) + 0.7 * Math.sin(way * 5 + 2.1);
const soft = (low, high, value) => { const share = Math.min(1, Math.max(0, (value - low) / (high - low))); return share * share * (3 - 2 * share); };
export function snowAt(x, z) {
  const far = Math.hypot(x, z), edge = edgeAt(Math.atan2(x, z));
  return 0.55 * soft(edge - 0.2, edge + 2.2, far) + 1.5 * soft(edge, edge + 12, far) * (0.5 + 0.25 * (Math.sin(x * 0.27 + z * 0.13 + 1) + Math.sin(z * 0.31 - x * 0.18)));
}
const SNOW = `
  float edgeAt(float way) { return ${POOL.toFixed(1)} + 1.1 * sin(way * 2.0 + 0.6) + 0.7 * sin(way * 5.0 + 2.1); }
  float snowAt(vec2 p) { float far = length(p), edge = edgeAt(atan(p.x, p.y)); return 0.55 * smoothstep(edge - 0.2, edge + 2.2, far) + 1.5 * smoothstep(edge, edge + 12.0, far) * (0.5 + 0.25 * (sin(p.x * 0.27 + p.y * 0.13 + 1.0) + sin(p.y * 0.31 - p.x * 0.18))); }`;

// `airAt` is the sky with its northern lights, `lightIt` lights a surface: blue from above, the low sun from behind the fall, and gold from the hearts of the flowers
export const AIR = `
  uniform vec3 skyTop, skyLow, mistColour, warmColour, auroraColour, sunColour; uniform float time, beat, glow, murk, stars, aurora, sun;
  const vec3 SUN_WAY = vec3(0.30, 0.20, -0.93);
  vec3 airAt(vec3 w, float fine) {
    float h = max(abs(w.y), 0.0), round_ = atan(w.x, -w.z); vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.55, h));
    vec2 cell = vec2(round_ * 140.0, asin(clamp(h, 0.0, 1.0)) * 140.0); float one = hash2(floor(cell));
    colour += vec3(0.88, 0.94, 1.0) * step(0.972, one) * smoothstep(0.32, 0.03, length(fract(cell) - 0.5)) * stars * smoothstep(0.1, 0.3, h) * (0.5 + 0.5 * sin(time * 1.5 + one * 90.0)) * fine;
    // curtains of northern light that wander slowly
    for (int i = 0; i < 3; i++) {
      float f = float(i), fold = round_ * (2.2 + f * 0.7) + 1.4 * noise2(vec2(round_ * 1.7 + f * 9.0, time * 0.05)) + time * 0.02 * (f - 1.0), foot = 0.30 + 0.10 * f + 0.10 * sin(fold * 1.7 + f * 2.0), ray = 0.45 + 0.55 * noise2(vec2(fold * 14.0, time * 0.25 + f * 5.0));
      colour += mix(auroraColour, vec3(0.34, 0.10, 0.80), smoothstep(0.0, 0.35, h - foot)) * smoothstep(foot - 0.03, foot + 0.02, h) * exp(-max(h - foot, 0.0) * 5.5) * ray * smoothstep(0.15, 0.75, noise2(vec2(fold * 0.9, f * 3.0 + time * 0.03))) * aurora * 0.55;
    }
    vec3 way = normalize(vec3(w.x, abs(w.y), w.z)); float to_ = max(dot(way, normalize(SUN_WAY)), 0.0);
    return colour + sunColour * sun * (pow(to_, 900.0) * 3.0 + pow(to_, 40.0) * 0.35 + pow(to_, 6.0) * 0.18);
  }
  vec3 lightIt(vec3 own, vec3 n, vec3 world) {
    float far = length(world.xz); vec3 inward = normalize(vec3(-world.x, 5.0 - abs(world.y), -world.z) + 0.001), low = mix(skyLow, skyTop, 0.4);
    return own * (low * (0.55 + 0.85 * max(n.y, 0.0)) + mistColour * 0.28 + auroraColour * aurora * 0.16 * max(n.y, 0.0) + sunColour * sun * max(dot(n, normalize(vec3(0.5, 0.45, -0.75))), 0.0) * 0.9
      + warmColour * glow * (1.0 + beat * 0.3) * (0.30 * exp(-far * 0.05) + 0.55 * max(dot(n, inward), 0.0) * exp(-far * 0.045)) * exp(-abs(world.y) * 0.06));
  }
  vec3 intoAir(vec3 colour, vec3 world) { float away = length(world - cameraPosition); return clamp(mix(mix(skyLow, mistColour, 0.6), colour, exp(-away * murk)), 0.0, 4.0); }
  vec3 lean(vec3 n, vec3 world, float height) {
    vec3 px = dFdx(world), py = dFdy(world), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1); vec3 leant = abs(det) * n - sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
    return leant / max(length(leant), 1e-9);
  }`;

export function buildAir() {
  const colour = (value) => ({value: new THREE.Color(value)}), number = (value) => ({value});
  return {time: number(0), beat: number(0), glow: number(0), murk: number(0.008), stars: number(1), aurora: number(0), sun: number(0), skyTop: colour(0x071026), skyLow: colour(0x2a4a72), mistColour: colour(0x4a6c94), warmColour: colour(0xffb055), auroraColour: colour(0x3ce0a0), sunColour: colour(0xffc476)};
}

export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), new THREE.ShaderMaterial({
    uniforms: air, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} varying vec3 way; void main() { gl_FragColor = vec4(airAt(normalize(way), 1.0), 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return mesh;
}

function buildNameSheet() {
  const sheet = Object.assign(document.createElement("canvas"), {width: 2048, height: 512}), pen = sheet.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 2048, 512);
  pen.fillStyle = "#fff";
  pen.font = "600 300px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", 1024, 270, 1700);
  return Object.assign(new THREE.CanvasTexture(sheet), {generateMipmaps: false, minFilter: THREE.LinearFilter});
}

// The rocks round the back of the pool with the frozen fall in the middle and a small one on each side.
// Returns {meshList, climb, name}: `climb.value` is the height to which light has risen inside the ice, `name.value` 0 to 1 lets the letters shine in it
// `nameAt`: the place of the letters on the ice, [aside of the middle, height of their foot, size]
export function buildFall(air, nameAt) {
  const AROUND = 460, UP = 150, HIGH = 50, WIDE = 2.05, spot = [], list = [], climb = {value: 0}, name = {value: 0}, sheet = {value: buildNameSheet()};
  for (let up = 0; up <= UP; up += 1) for (let around = 0; around <= AROUND; around += 1) spot.push((around / AROUND * 2 - 1) * WIDE, (up / UP) ** 1.25 * HIGH, 0);
  for (let up = 0; up < UP; up += 1) for (let around = 0; around < AROUND; around += 1) { const at = up * (AROUND + 1) + around; list.push(at, at + 1, at + AROUND + 2, at, at + AROUND + 2, at + AROUND + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  const SHAPE = `
    float iceAt(float way, float high) { float bend = way + 0.030 * sin(high * 0.21) + 0.02 * sin(high * 0.5 + 2.0), wide = 0.40 + 0.05 * sin(high * 0.3) + 0.10 * exp(-high * 0.12); return max(smoothstep(wide + 0.05, wide - 0.05, abs(bend)), max(smoothstep(0.17, 0.11, abs(bend - 1.02)), smoothstep(0.13, 0.08, abs(bend + 0.90))) * smoothstep(34.0, 30.0, high)); }
    // columns of ice that ran together: thick ones, thinner ones on them, and drops that froze while they fell
    float columnAt(vec2 p) { float a = 1.0 - abs(noise2(vec2(p.x * 0.42 + 0.3 * sin(p.y * 0.12), p.y * 0.030)) * 2.0 - 1.0), b = 1.0 - abs(noise2(vec2(p.x * 1.15 + 7.0, p.y * 0.055 + 3.0)) * 2.0 - 1.0), c = 1.0 - abs(noise2(vec2(p.x * 2.9 + 1.0, p.y * 0.11)) * 2.0 - 1.0); return 1.9 * sqrt(a) + 0.95 * sqrt(b) + 0.34 * c; }`;
  const build = (flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: {...air, flip: {value: flip}, climb, name, sheet, nameSpot: {value: new THREE.Vector3(...nameAt)}}, side: THREE.DoubleSide,
      vertexShader: `${NOISE} ${SHAPE} uniform float flip; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vIce, vThick;
        vec3 on(float way, float high) {
          vec2 p = vec2(way * 28.0, high); float ice = iceAt(way, high), step_ = floor(high / 5.5 + noise2(vec2(way * 5.0, 1.0)) * 2.0);
          float rock = 2.6 * noise2(vec2(way * 5.0, step_ * 7.3)) + 1.8 * noise2(vec2(way * 14.0, high * 0.35)) + 0.7 * noise2(vec2(way * 40.0, high * 1.1)) - high * 0.10;
          float far = 29.0 + 2.5 * sin(way * 2.3 + 0.8) - mix(rock, columnAt(p) + 1.2 + 4.5 * exp(-high * 0.20) - high * 0.055, ice);
          return vec3(-sin(way + 3.14159) * far, high - 0.6, cos(way + 3.14159) * far);
        }
        void main() {
          float way = position.x, high = position.y; vec3 here = on(way, high), n = normalize(cross(on(way + 0.004, high) - here, on(way, high + 0.12) - here)); if (dot(n, vec3(-here.x, 0.0, -here.z)) < 0.0) n = -n;
          vWorld = here * vec3(1.0, flip, 1.0); vNormal_ = n * vec3(1.0, flip, 1.0); vAt = vec2(way * 28.0, high); vIce = iceAt(way, high); vThick = columnAt(vAt) / 3.19; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} uniform float flip, climb, name; uniform vec3 nameSpot; uniform sampler2D sheet; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vIce, vThick;
        void main() {
          if (flip < 0.0 && vWorld.y > 0.0) discard;
          vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vWorld); vec2 p = vAt; float high = p.y, ledge = n.y * flip;
          // rock with snow on every ledge and hoarfrost between
          float grain = fbm2(p * vec2(0.9, 1.4)), crack = 1.0 - abs(noise2(p * vec2(0.8, 0.5) + 5.0) * 2.0 - 1.0); vec3 nr = lean(n, vWorld, grain * 0.9 + 0.35 * crack);
          float fine = fbm2(p * vec2(3.2, 5.5) + 11.0), layer = fbm2(vec2(p.x * 0.35, p.y * 1.9 + 0.5 * sin(p.x * 0.4))), snow = 0.85 * smoothstep(0.30, 0.95, ledge * 1.25 + (fine - 0.5) * 1.5 + (layer - 0.5) * 0.9), hoar = 0.30 * smoothstep(0.42, 0.75, fine) * smoothstep(0.35, 0.75, layer);
          vec3 rock = lightIt(mix(mix(vec3(0.075, 0.085, 0.105), vec3(0.22, 0.23, 0.26), grain) * (1.0 - 0.5 * smoothstep(0.85, 1.0, crack)), vec3(0.86, 0.92, 1.0), clamp(snow + hoar, 0.0, 1.0)), mix(nr, n, snow), vWorld);
          // ice: dark and blue where it is thick, white where it is full of air, bright at its edges
          float run = noise2(p * vec2(5.0, 0.30)), air_ = smoothstep(0.45, 0.85, fbm2(p * vec2(1.3, 0.22) + 3.0)), bubble = smoothstep(0.80, 0.95, noise2(p * vec2(9.0, 4.0))); vec3 ni = lean(n, vWorld, run * 0.16 + 0.05 * noise2(p * 7.0));
          float edge = pow(1.0 - max(dot(ni, view), 0.0), 3.0); vec3 back = reflect(-view, ni);
          vec3 own = mix(vec3(0.10, 0.30, 0.46), vec3(0.74, 0.87, 0.96), clamp(air_ * 0.65 + 0.35 * bubble + 0.35 * vThick * run, 0.0, 1.0)), ice = lightIt(own, ni, vWorld) + airAt(back, 0.0) * (0.10 + 0.75 * edge) + (sunColour * sun + skyLow * 0.8) * pow(max(dot(back, normalize(vec3(0.35, 0.55, 0.55))), 0.0), 40.0) * 0.8;
          // light that climbs inside: it stands in the clear parts between the columns, with threads that run ahead of it
          float ahead = climb + 5.0 * (noise2(vec2(p.x * 0.9, 2.0)) - 0.5) + 2.5 * noise2(vec2(p.x * 3.0, 7.0)), inside = smoothstep(ahead, ahead - 7.0, high) * step(0.01, climb), front = exp(-pow((high - ahead) * 0.55, 2.0)) * step(0.5, climb) * smoothstep(48.0, 36.0, climb);
          float clear_ = 0.10 + 2.6 * pow(1.0 - vThick, 1.9) + 0.45 * bubble + 0.55 * smoothstep(0.62, 0.92, run); vec3 lit = mix(warmColour, vec3(1.0, 0.86, 0.62), air_) * (inside * clear_ * (0.62 + 0.20 * beat + 0.30 * noise2(vec2(p.x * 0.7, high * 0.35 - time * 0.6))) + front * 0.55);
          // the sun of the morning stands behind the fall and shines through its thin parts
          lit += sunColour * sun * pow(1.0 - vThick, 1.3) * 1.25 * exp(-pow((p.x + 6.0) * 0.07, 2.0));
          // the letters stand in clear dark ice, so they can be read against the morning
          if (name > 0.0) { vec2 at = vec2((p.x - nameSpot.x) / (4.0 * nameSpot.z), (high - nameSpot.y) / nameSpot.z); float shade = name * exp(-pow(at.x * 2.1, 4.0) - pow((at.y - 0.5) * 1.9, 4.0)); lit *= 1.0 - 0.85 * shade; ice *= 1.0 - 0.55 * shade; float ink = abs(at.x) < 0.5 && at.y > 0.0 && at.y < 1.0 ? texture2D(sheet, vec2(at.x + 0.5, at.y)).r : 0.0; ink *= smoothstep(0.0, 0.12, name * 1.12 - (at.x + 0.5)); ice = mix(ice, mix(warmColour, vec3(1.0, 0.93, 0.76), 0.6) * (1.55 + 0.2 * beat), ink * 0.95); rock = mix(rock, ice, ink); }
          gl_FragColor = vec4(intoAir(mix(rock, mix(ice + lit, vec3(0.86, 0.92, 1.0) * lightIt(vec3(1.0), n, vWorld), 0.75 * smoothstep(0.42, 0.62, ledge)), smoothstep(0.40, 0.60, vIce + (grain - 0.5) * 0.5)), vWorld), 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -1 : 0;

    return mesh;
  };

  return {meshList: [build(1), build(-1)], climb, name};
}

// Snow with soft dunes and grains that sparkle. It is open over the pool
export function buildSnow(air) {
  const AROUND = 220, OUT = 70, spot = [], list = [];
  for (let out = 0; out <= OUT; out += 1) for (let around = 0; around <= AROUND; around += 1) { const way = around / AROUND * Math.PI * 2, far = 11.2 + (out / OUT) ** 2.1 * 190; spot.push(Math.sin(way) * far, snowAt(Math.sin(way) * far, Math.cos(way) * far), Math.cos(way) * far); }
  for (let out = 0; out < OUT; out += 1) for (let around = 0; around < AROUND; around += 1) { const at = out * (AROUND + 1) + around; list.push(at, at + AROUND + 1, at + AROUND + 2, at, at + AROUND + 2, at + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: air, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} ${SNOW} varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz; float far = length(p), shore = far - edgeAt(atan(p.x, p.y)) + (noise2(p * 1.3) - 0.5) * 0.5; if (shore < 0.0) discard;
        vec2 e = vec2(0.2, 0.0); vec3 n = normalize(vec3(snowAt(p - e) - snowAt(p + e), 0.4, snowAt(p - e.yx) - snowAt(p + e.yx))); float drift = fbm2(p * 0.45 + vec2(0.0, 0.3 * sin(p.x * 0.4))), ripple = noise2(vec2(p.x * 0.9 + p.y * 0.4, p.y * 3.2));
        n = lean(n, vWorld, drift * 1.3 + ripple * 0.06 + noise2(p * 15.0) * 0.012);
        vec2 cell = floor(p * 7.0); float spark = step(0.95, hash2(cell)) * smoothstep(0.22, 0.05, length(fract(p * 7.0) - 0.5)) * pow(0.5 + 0.5 * sin(hash2(cell + 7.0) * 60.0 + dot(cameraPosition.xz, vec2(1.7, 1.1)) + time * 0.8), 8.0) * smoothstep(38.0, 10.0, length(vWorld - cameraPosition));
        // light goes a little into the snow, so its shadows are blue and never black
        vec3 own = vec3(0.88, 0.93, 1.0), colour = lightIt(own, n, vWorld) + vec3(0.10, 0.20, 0.34) * skyLow * 0.8;
        gl_FragColor = vec4(intoAir(colour + (skyLow * 2.0 + warmColour * glow * 0.6 + sunColour * sun) * spark, vWorld), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;

  return mesh;
}

// The ice of the pool over the mirrored world: clear and black, with white bubbles and long cracks deep in it, and frost that grows on it in feathers.
// `frost`: how far the feathers have grown from her feet; `flower` 0 to 1 opens the giant flower of frost, whose petals are as many as `petals`
export function buildIce(air, petals) {
  const uniforms = {...air, frost: {value: 0}, flower: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(POOL + 2, 128).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} uniform float frost, flower; varying vec3 vWorld;
      // one feather along +x from 0 to 1, y across it: a quill, side quills that lean forward, and small barbs on them
      float featherAt(vec2 q, float many) {
        float a = abs(q.y), in_ = step(0.0, q.x) * smoothstep(1.0, 0.93, q.x), wide = 0.30 * pow(max(sin(3.14159 * clamp(q.x * 0.92 + 0.06, 0.0, 1.0)), 0.0), 0.8) * (1.0 - 0.45 * q.x), along = (q.x - a * 0.75) * many, quill = smoothstep(0.012, 0.003, a);
        float side = smoothstep(0.30, 0.08, abs(fract(along) - 0.5)) * smoothstep(wide, wide * 0.7, a + 0.05 * hash2(vec2(floor(along), sign(q.y)))), barb = smoothstep(0.34, 0.10, abs(fract(a * many * 2.4 + abs(fract(along) - 0.5) * 1.6) - 0.5)) * smoothstep(wide, wide * 0.55, a);
        // between the side quills lies thin frost of small needles
        float needle = smoothstep(wide, wide * 0.4, a) * smoothstep(0.45, 0.85, noise2(vec2(along * 5.0, a * many * 9.0)));
        return in_ * max(quill, max(side * 0.85, max(barb * 0.14, needle * 0.30)));
      }
      void main() {
        vec2 p = vWorld.xz; vec3 look = normalize(vWorld - cameraPosition); float far = length(p), way = atan(p.x, p.y), glance = 0.07 + 0.93 * pow(clamp(1.0 + look.y, 0.0, 1.0), 2.6);
        // things in the ice lie deeper than its skin: they shift against it as the eye moves
        vec2 deep = p + look.xz / max(-look.y, 0.12) * 0.9; vec2 cell = floor(deep * 1.5), at = fract(deep * 1.5) - 0.5; float big = hash2(cell), bubble = step(0.72, big) * smoothstep(0.05 + 0.26 * fract(big * 9.0), 0.02, length(at - (vec2(hash2(cell + 2.0), hash2(cell + 5.0)) - 0.5) * 0.4)) * (0.35 + 0.65 * smoothstep(0.02, 0.24, length(at)));
        float crack = smoothstep(0.018, 0.0, abs(noise2(deep * 0.33 + 0.10 * noise2(deep * 2.0)) - 0.5)) * smoothstep(0.35, 0.65, noise2(deep * 0.21 + 9.0)), veil = 0.35 * smoothstep(0.55, 0.9, fbm2(deep * 0.5));
        vec3 colour = skyTop * 0.45 + vec3(0.02, 0.06, 0.10); float cover = mix(0.72, 0.16, glance); vec3 white = lightIt(vec3(0.86, 0.94, 1.0), vec3(0.0, 1.0, 0.0), vWorld);
        float inIce = clamp(bubble * 0.7 + crack * 0.8 + veil * 0.5, 0.0, 1.0) * (1.0 - 0.6 * glance); colour = mix(colour, white * 0.75, inIce); cover = max(cover, inIce * 0.8);
        // frost: feathers of different length grow outward from her feet, and shorter ones between them
        float grown = 0.0;
        if (frost > 0.01) for (int ring = 0; ring < 2; ring++) {
          float many = ring == 0 ? 9.0 : 14.0, turn = way / 6.28318 * many + float(ring) * 0.37, id = floor(turn), own = hash2(vec2(id, float(ring) + 3.0)), long_ = (ring == 0 ? 8.0 + 4.5 * own : 3.5 + 3.5 * own), r = far - (ring == 0 ? 0.7 : 1.4 + own);
          float off = (fract(turn) - 0.5) * 6.28318 / many * far + 0.35 * sin(r * 0.8 + own * 9.0) * smoothstep(0.0, 3.0, r), reach = min(1.0, max(0.0, frost * 1.15 - own * 0.25)); vec2 q = vec2(r, off) / long_; grown = max(grown, featherAt(q, 26.0) * step(q.x, reach) * (1.0 + 0.9 * smoothstep(reach - 0.12, reach, q.x) * step(reach, 0.99)));
        }
        grown = max(grown, 0.75 * smoothstep(0.0, 0.06, frost) * smoothstep(1.5, 0.3, far + 0.5 * noise2(p * 5.0)) * (0.45 + 0.55 * noise2(p * 14.0)));
        grown *= 1.0 - flower;
        // the giant flower: each petal is a great feather with a pointed outline, and a small star of six stands in the middle
        if (flower > 0.01) {
          float many = ${petals.toFixed(1)}, turn = way / 6.28318 * many, off = (fract(turn) - 0.5) * 6.28318 / many * far, open = smoothstep(0.0, 1.0, flower); vec2 q = vec2(far - 1.6, off) / 11.6; float reach = open * 1.05, line = featherAt(q, 34.0) * step(q.x, reach);
          float shape = 0.30 * sin(3.14159 * pow(clamp(q.x, 0.0, 1.0), 0.8)), rim = smoothstep(0.022, 0.0, abs(abs(q.y) - shape * 0.98)) * step(0.0, q.x) * step(q.x, min(reach, 1.0)), body = smoothstep(shape, shape - 0.03, abs(q.y)) * step(0.0, q.x) * step(q.x, reach) * 0.16;
          float turn2 = way / 6.28318 * 6.0, star = featherAt(vec2(far - 0.1, (fract(turn2) - 0.5) * 1.0472 * far) / 2.6, 14.0) * smoothstep(0.0, 0.3, flower); grown = max(grown, max(max(line, rim), max(body, star)));
          colour += warmColour * glow * (body * 0.8 + 0.25 * line) * (0.5 + 0.5 * beat);
        }
        grown = clamp(grown, 0.0, 1.6); vec3 shine = white * (0.85 + 0.35 * noise2(p * 20.0)) + warmColour * glow * 0.22 * exp(-far * 0.18);
        gl_FragColor = vec4(mix(colour, shine, min(grown, 1.0)) + shine * max(grown - 1.0, 0.0), max(cover, min(grown, 1.0) * 0.92));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1.5;

  return {mesh, uniforms};
}
