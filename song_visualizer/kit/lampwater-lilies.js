// The lamp lilies of Lanterns Under the Lake: water lilies of many pointed petals that open layer by layer and hold a small light in their heart, on round pads with
// veins and a raised rim, each with a stem down to the drowned town. The graphics card bends every petal for any moment from the second a flower begins to open.
import * as THREE from "three";
import {DEPTH, NOISE, SINK} from "./lampwater-lake.js";

const PART = {pad: 0, stem: 1, petal: 2, stamen: 3, heart: 4};
const LAYERS = [9, 9, 8, 7, 6];                   // petals of each layer, from the widest one outside to the smallest one inside
// How finely a lily is cut, for one the camera nearly touches and for one further off
const DETAIL_DICT = {near: {rows: 16, cols: 8, stamens: 90, ring: 96, spokes: 14}, middle: {rows: 7, cols: 4, stamens: 34, ring: 40, spokes: 6}};

function buildLilyGeometry({rows, cols, stamens, ring, spokes}) {
  const spotList = [], kindList = [], cornerList = [];
  const addSheet = (part, turn, own, layer, rowCount, colCount) => {
    const start = spotList.length / 3;
    for (let row = 0; row <= rowCount; row += 1) for (let col = 0; col <= colCount; col += 1) { spotList.push(row / rowCount, col / colCount * 2 - 1, turn); kindList.push(part, own, layer); }
    for (let row = 0; row < rowCount; row += 1) for (let col = 0; col < colCount; col += 1) {
      const at = start + row * (colCount + 1) + col;
      cornerList.push(at, at + 1, at + colCount + 1, at + 1, at + colCount + 2, at + colCount + 1);
    }
  };
  addSheet(PART.pad, 0, 0, 0, spokes, ring);
  addSheet(PART.stem, 0, 0, 0, 14, 5);
  LAYERS.forEach((petals, layer) => {
    for (let petal = 0; petal < petals; petal += 1) addSheet(PART.petal, (petal + layer * 0.5) / petals * 6.283 + layer * 0.21, (petal * 0.618 + layer * 0.37) % 1, layer / (LAYERS.length - 1), rows, cols);
  });
  for (let stamen = 0; stamen < stamens; stamen += 1) addSheet(PART.stamen, stamen * 2.399, (stamen + 0.5) / stamens, 0, 5, 2);
  addSheet(PART.heart, 0, 0, 0, 5, 16);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(kindList, 3));
  geometry.setIndex(cornerList);

  return geometry;
}

const VERTEX = `
  uniform float time, flip, closing; attribute vec3 aKind; attribute vec4 aSpot, aOwn; attribute float aLevel;      // aSpot: x, z, size of the flower, size of the pad. aOwn: turn, born, seed, tone
  varying vec2 vAlong; varying vec3 vNormal_, vWorld, vOwn; varying float vPart, vTone, vChance, vOpen, vLayer, vLevel, vSeed;
  float open_; vec2 seedLean;
  vec2 arc(float a, float k, float u) { k = abs(k) < 0.01 ? 0.01 : k; return vec2(sin(a + k * u) - sin(a), cos(a) - cos(a + k * u)) / k; }
  float swell(vec2 p) { return sin(p.x * 0.7 + time * 0.8) * 0.5 + sin(p.y * 0.9 - time * 0.63 + p.x * 0.3) * 0.5; }

  // where the point (u, v) of a sheet lies, in the flower's own measure: its axis is y
  vec3 findPlace(float u, float v) {
    float part = aKind.x, own = aKind.y, layer = aKind.z, turn = position.z, seed = aOwn.z;
    if (part < 0.5) {
      // the pad: a disc with a narrow slit, a raised and wavy rim, and a dent where the stem holds it
      float round_ = v * 3.06, far = u * (1.0 + 0.030 * sin(round_ * 3.0 + seed * 30.0) + 0.018 * sin(round_ * 7.0 + seed * 50.0));
      float rim = smoothstep(0.86, 1.0, u), wave = sin(round_ * 9.0 + seed * 40.0) * 0.5 + sin(round_ * 5.0 + seed * 11.0) * 0.5;
      return vec3(cos(round_) * far, 0.012 + rim * (0.055 + 0.035 * wave) - 0.02 * exp(-u * u * 30.0) + 0.006 * sin(round_ * 21.0) * smoothstep(0.2, 0.7, u), sin(round_) * far);
    }
    if (part < 2.5) {
      // the outer petals open first and lie nearly flat, the inner ones stay a cup round the light
      float open = smoothstep(layer * 0.42, layer * 0.42 + 0.58, open_ + (own - 0.5) * 0.12 * open_);
      float lean = mix(0.56 - layer * 0.16, mix(1.38, 0.62, layer) + (own - 0.5) * 0.16, open), bend = mix(-1.02 + layer * 0.26, mix(-0.62, -0.30, layer) + (own - 0.5) * 0.22, open);
      float long_ = mix(1.0, 0.60, layer) * (0.95 + 0.10 * own), across = 0.205 * mix(1.0, 0.72, layer) * mix(0.86, 1.0, open) * 2.05 * pow(u + 0.004, 0.62) * pow(max(1.0 - u, 0.0), 0.60);
      vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x);
      vec2 at = arc(lean, bend, u) * long_; float a = lean + bend * u; vec3 inner = vec3(0.0, sin(a), 0.0) - out_ * cos(a);
      vec3 place = out_ * (at.y + 0.055 * (1.0 - layer * 0.6)) + vec3(0.0, at.x + 0.02 + layer * 0.03, 0.0) + side * v * across;
      place += inner * (v * v * across * mix(0.85, 0.42, open) - 0.018 * exp(-v * v * 26.0) * (1.0 - u));                  // hollow like a boat, with a groove along its middle
      place += inner * 0.012 * sin(u * 9.0 + own * 40.0 + v * 2.0) * u * open;
      return place;
    }
    if (part < 3.5) {
      // a crown of flat stamens that bend in over the light
      vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); float far = sqrt(own), open = smoothstep(0.35, 1.0, open_);
      float lean = far * mix(0.12, 0.92, open), long_ = mix(0.20, 0.34, far) * (0.9 + 0.2 * fract(own * 17.0)) * mix(0.35, 1.0, open); far *= mix(0.4, 1.0, open); vec2 at = arc(lean, mix(-0.4, -1.25, far) + 0.3 * sin(time * 0.9 + own * 40.0) * 0.12, u) * long_;
      return out_ * (at.y + 0.05 + far * 0.075) + vec3(0.0, at.x + 0.05, 0.0) + side * v * mix(0.014, 0.007, u) * (1.0 + 0.5 * smoothstep(0.70, 0.82, u) * smoothstep(1.02, 0.9, u));
    }
    float round_ = v * 3.14159, polar = u * 1.5;
    return vec3(cos(round_) * sin(polar) * 0.092, 0.075 + 0.045 * cos(polar) - 0.02 * exp(-polar * polar * 9.0), sin(round_) * sin(polar) * 0.092);
  }

  void main() {
    float part = aKind.x, seed = aOwn.z, size = aSpot.z, u = position.x, v = position.y;
    float age = time - aOwn.y; open_ = smoothstep(0.0, 6.5, age) * (1.0 - closing * (0.80 + 0.2 * fract(seed * 9.0)));
    open_ = clamp(open_ * (0.95 + 0.05 * sin(time * 0.6 + seed * 40.0)) + aLevel * 0.08 * step(0.0, age), 0.0, 1.04);
    float c = cos(aOwn.x), s = sin(aOwn.x); mat2 spin = mat2(c, s, -s, c); vec3 local, world, normal_;
    vec2 float_ = vec2(sin(time * 0.31 + seed * 20.0), cos(time * 0.27 + seed * 33.0)) * 0.10; float lift = swell(aSpot.xy) * 0.035;
    if (part > 0.5 && part < 1.5) {
      // the stem winds down through the water
      float round_ = v * 3.14159; vec3 out_ = vec3(cos(round_), 0.0, sin(round_)); float down = u;
      vec2 wind_ = vec2(sin(down * 4.0 + seed * 40.0 + time * 0.35), cos(down * 3.3 + seed * 20.0 + time * 0.3)) * 1.1 * down * (1.2 - down);
      world = vec3(aSpot.x + float_.x * (1.0 - down) + wind_.x, mix(-0.02, ${DEPTH.toFixed(1)}, down), aSpot.y + float_.y * (1.0 - down) + wind_.y) + out_ * 0.017 * (size + aSpot.w * 0.4);
      local = vec3(0.0); normal_ = out_;
    } else {
      float isPad = 1.0 - step(0.5, part), big = mix(size, aSpot.w, isPad), e = 0.02;
      local = findPlace(u, v);
      float up = u > 0.5 ? -e : e, across = v > 0.0 ? -e : e;
      vec3 one = (findPlace(u + up, v) - local) / up, two = (findPlace(u, v + across) - local) / across; normal_ = cross(two, one);
      normal_ = length(normal_) > 1e-9 ? normalize(normal_) : vec3(0.0, 1.0, 0.0);
      // the flower stands beside the pad's middle, a little tilted
      vec2 tilt = vec2(sin(seed * 91.0), cos(seed * 77.0)) * 0.16 * (1.0 - isPad); vec3 p = local; p.x += p.y * tilt.x; p.z += p.y * tilt.y; p.y -= (p.x * tilt.x + p.z * tilt.y) * 0.8;
      p.xz = spin * p.xz; normal_.xz = spin * normal_.xz;
      world = vec3(aSpot.x + float_.x, lift, aSpot.y + float_.y) + p * big;
      world.y += mix(0.03 * size, swell(aSpot.xy + p.xz * big) * 0.030 - lift * 0.9, isPad);
      if (isPad < 0.5) world.xz += spin * vec2(aSpot.w * 0.34, 0.0);
      if (size < 0.01 && isPad < 0.5) world = vec3(0.0, -900.0, 0.0);
    }
    world.y *= flip; normal_.y *= flip;
    vAlong = vec2(u, v); vNormal_ = normal_; vWorld = world; vOwn = local; vPart = part; vTone = aOwn.w; vChance = aKind.y; vOpen = open_; vLayer = aKind.z; vLevel = aLevel; vSeed = seed;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`;

const FRAGMENT = `${NOISE} ${SINK}
  uniform float time, flip, moon, beat, glow; uniform vec3 moonWay, skyTop, skyLow, lampColour, tone0, tone1, tone2;
  varying vec2 vAlong; varying vec3 vNormal_, vWorld, vOwn; varying float vPart, vTone, vChance, vOpen, vLayer, vLevel, vSeed;
  void main() {
    bool isStem = vPart > 0.5 && vPart < 1.5;
    if (flip < 0.0 && (vWorld.y > 0.0 || isStem) || isStem && length(cameraPosition - vWorld) < 5.5 && cameraPosition.y < 0.0) discard;            // no stem stands right before a diving eye
    vec3 view = normalize(cameraPosition - vWorld), n = length(vNormal_) > 0.05 ? normalize(vNormal_) : view, moonAt = moonWay * vec3(1.0, flip, 1.0);
    bool isBack = dot(n, view) < 0.0; if (isBack) n = -n;
    float u = vAlong.x, v = vAlong.y, away = length(cameraPosition - vWorld), near_ = 1.0 - smoothstep(9.0, 34.0, away), alpha = 1.0;
    vec3 own, shine = vec3(0.0); float thin = 0.0, gloss = 0.0;
    vec3 lamp = lampColour * vec3(1.0, 0.92, 0.70); float lit = glow * smoothstep(0.25, 0.9, vOpen) * (0.85 + 0.35 * beat + 0.9 * vLevel);
    if (vPart < 0.5) {
      // the pad: veins that fork towards the rim, a red edge, and water standing on it
      float round_ = v * 3.06, rays = 13.0, one = abs(fract(round_ / 6.12 * rays) - 0.5) * u, fork = abs(fract(round_ / 6.12 * rays * 2.0 + 0.5) - 0.5) * u * 0.5;
      float vein = smoothstep(0.045, 0.006, 0.5 * u - one - 0.0) * 1.0 + smoothstep(0.03, 0.004, 0.25 * u - fork) * smoothstep(0.38, 0.55, u) * 0.7 + smoothstep(0.10, 0.0, abs(fract(u * 9.0 + 0.4 * noise2(vec2(round_ * 14.0, u * 5.0))) - 0.5)) * 0.18;
      float spots = fbm2(vOwn.xz * 5.0 + vSeed * 30.0);
      own = mix(vec3(0.045, 0.115, 0.070), vec3(0.115, 0.205, 0.095), spots); own = mix(own, vec3(0.20, 0.070, 0.075), smoothstep(0.80, 1.0, u) * 0.75 + 0.35 * smoothstep(0.62, 0.8, spots));
      own = mix(own, own * 1.9 + vec3(0.02, 0.03, 0.01), clamp(vein, 0.0, 1.0) * (0.35 + 0.5 * near_));
      if (isBack) own = mix(own, vec3(0.16, 0.06, 0.075), 0.7);
      gloss = 0.9; thin = 0.25;
      // the lily's light falls on its own pad
      shine += own * lamp * lit * 2.2 * exp(-length(vOwn.xz - vec2(0.34, 0.0)) * 3.2);
      if (near_ > 0.02 && flip > 0.0) {
        vec2 field = vOwn.xz * 13.0 + vSeed * 20.0, cell = floor(field), in_ = fract(field) - 0.5 - 0.45 * (vec2(hash2(cell), hash2(cell + 5.0)) - 0.5); float wide = 0.10 + 0.20 * hash2(cell + 9.0) * hash2(cell + 9.0);
        float drop = smoothstep(wide, wide * 0.8, length(in_)) * step(0.62, hash2(cell + 3.0)) * near_;
        own *= 1.0 - 0.35 * drop; vec3 bead = normalize(vec3(in_.x / wide, 1.1, in_.y / wide)); n = normalize(mix(n, bead * vec3(1.0, flip, 1.0), drop * 0.8)); gloss += 2.2 * drop;
        shine += (skyLow * 0.8 + vec3(0.05)) * drop * smoothstep(0.3, 1.0, length(in_) / wide) * 0.45;
      }
    } else if (vPart < 1.5) own = mix(vec3(0.17, 0.10, 0.08), vec3(0.07, 0.15, 0.08), u);
    else if (vPart < 2.5) {
      vec3 tone = vTone < 0.5 ? mix(tone0, tone1, vTone * 2.0) : mix(tone1, tone2, vTone * 2.0 - 1.0);
      own = mix(tone, vec3(0.97, 0.96, 0.92), 0.30 * vLayer + 0.16 * smoothstep(0.35, 0.0, u)) * (0.92 + 0.12 * vChance);
      // long fine veins from the root to the tip, and a warmer root
      float fan = v * 7.0 * (1.0 - 0.25 * u), vein = smoothstep(0.20, 0.03, abs(fract(fan + 0.12 * sin(u * 7.0 + vChance * 9.0) + 0.5) - 0.5)) * smoothstep(1.0, 0.55, u) * smoothstep(0.0, 0.1, u);
      own *= 1.0 - (0.05 + 0.08 * near_) * vein; own *= 0.95 + 0.10 * noise2(vec2(u * 30.0, v * 5.0 + vChance * 20.0));
      // the outermost petals are green on their backs, as those of a real bud
      if (isBack) own = mix(own * 0.88, vec3(0.20, 0.27, 0.13) * (0.8 + 0.4 * noise2(vec2(u * 6.0, v * 16.0))), smoothstep(0.30, 0.0, vLayer) * smoothstep(1.05, 0.15, u + 0.25 * v * v) * 0.92);
      own = mix(own, own * vec3(1.05, 0.82, 0.84), smoothstep(0.78, 1.0, u) * 0.5);
      thin = 0.85; gloss = 0.30;
      // the lamp in the heart: it lies on the inner side, and glows through the petal where the petal is thin
      float from = length(vOwn - vec3(0.0, 0.13, 0.0)), reach = exp(-from * 3.1);
      shine += own * lamp * lit * reach * (isBack ? 1.15 * (1.0 - 0.5 * vein) : 2.3) * (0.75 + 0.25 * abs(v));
      gloss += 0.4 * smoothstep(0.80, 1.0, abs(v)) * near_;
    } else if (vPart < 3.5) {
      float anther = smoothstep(0.66, 0.74, u); own = mix(vec3(0.86, 0.66, 0.20), vec3(0.95, 0.52, 0.10), anther); thin = 0.6; shine = own * lamp * lit * mix(1.5, 0.75, u);
    } else { own = vec3(0.72, 0.58, 0.20) * (0.7 + 0.5 * step(0.5, fract(v * 8.0))); shine = own * lamp * lit * 1.7; }
    float day = dot(n, moonAt);
    vec3 moonlight = vec3(0.62, 0.76, 1.0) * 0.95 * moon, light = mix(skyLow, skyTop, 0.35) * 1.15 * (0.55 + 0.45 * n.y * flip) + vec3(0.030, 0.045, 0.060) + moonlight * max(day * 0.9 + 0.1, 0.0);
    // petals and pads shade each other: the deeper in the flower, the darker
    if (vPart > 1.5 && vPart < 2.5) light *= mix(1.0, 0.42 + 0.58 * smoothstep(0.0, 0.55, u), 0.8);
    vec3 colour = own * light + own * moonlight * thin * (max(-day, 0.0) * 0.55 + pow(max(dot(-view, moonAt), 0.0), 3.0) * 0.8);
    vec3 half_ = normalize(moonAt + view);
    colour += moonlight * gloss * pow(max(dot(n, half_), 0.0), 60.0) * 0.55 + skyLow * gloss * pow(1.0 - max(dot(n, view), 0.0), 4.0) * 0.55 + shine;
    if (flip < 0.0) { float down = clamp(view.y, 0.0, 1.0); alpha = clamp(0.05 + 0.95 * pow(1.0 - down, 3.4), 0.0, 0.9); }
    gl_FragColor = vec4(clamp(flip < 0.0 ? colour : sink(colour, vWorld), 0.0, 5.0), alpha);
  }`;

// `spotList`: [{x, z, size, pad, turn, born, seed, tone}]; a `size` of 0 leaves the pad without a flower, `born` is the second at which it begins to open.
// `mesh.setLevels(list)` opens each one a little more with its pitch and lights it; `light.closing` 1 closes all of them. `isMirrored`: their image in the water
export function buildLilies(air, detail, spotList, light, {isMirrored = false, toneList = [0xf4f1e6, 0xcfe0f2, 0xf6dfa8]} = {}) {
  const geometry = buildLilyGeometry(DETAIL_DICT[detail]), place = new Float32Array(spotList.length * 4), own = new Float32Array(spotList.length * 4), levels = new Float32Array(spotList.length);
  spotList.forEach(({x, z, size, pad, turn, born, seed, tone}, number) => { place.set([x, z, size, pad], number * 4); own.set([turn, born, seed, tone], number * 4); });
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(place, 4));
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(own, 4));
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = spotList.length;
  const [tone0, tone1, tone2] = toneList.map((tone) => ({value: new THREE.Color(tone)}));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...light, tone0, tone1, tone2, flip: {value: isMirrored ? -1 : 1}}, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, transparent: isMirrored}));
  mesh.frustumCulled = false;
  mesh.renderOrder = isMirrored ? 1.6 : 0;                   // the image is laid on the water, after it
  mesh.setLevels = (list) => { levels.set(list); geometry.attributes.aLevel.needsUpdate = true; };

  return mesh;
}

export const buildLilyLight = () => ({closing: {value: 0}, glow: {value: 1}});
