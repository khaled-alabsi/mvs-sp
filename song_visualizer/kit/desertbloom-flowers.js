// The flowers of the desert after rain. One flower is a set of numbers (which petal, how far along it), and the graphics card bends it into shape for any moment
// from the second it was born, so that thousands open one after another. Three kinds: a wide cup, a daisy with many rays, and a tall tower of small bells.
import * as THREE from "three";

const PART = {stem: 0, leaf: 1, petal: 2, heart: 3, stamen: 4};

// `floretList`: [{high, turn, size}], where on the stem a blossom sits; a flower with one blossom has one at the top. `rows`, `cols`: into how many pieces a petal is cut
function buildFlowerGeometry({petals, layers = 1, leaves, floretList = [{high: 1, turn: 0, size: 1}], stamens = 0, rows = 8, cols = 4, sides = 5, steps = 6, heart = true}) {
  const spotList = [], kindList = [], floretData = [], cornerList = [];
  // position holds (u, v, turn); aKind (part, petal's own chance, layer)
  const addSheet = (part, turn, floret, own, layer, rowCount, colCount) => {
    const start = spotList.length / 3;
    for (let row = 0; row <= rowCount; row += 1) for (let col = 0; col <= colCount; col += 1) {
      spotList.push(row / rowCount, col / colCount * 2 - 1, turn);
      kindList.push(part, own, layer);
      floretData.push(floret.high, floret.turn, floret.size);
    }
    for (let row = 0; row < rowCount; row += 1) for (let col = 0; col < colCount; col += 1) {
      const at = start + row * (colCount + 1) + col;
      cornerList.push(at, at + 1, at + colCount + 1, at + 1, at + colCount + 2, at + colCount + 1);
    }
  };
  const top = {high: 1, turn: 0, size: 1};
  addSheet(PART.stem, 0, top, 0, 0, steps, sides);
  for (let leaf = 0; leaf < leaves; leaf += 1) addSheet(PART.leaf, leaf / leaves * 6.283 + (leaf % 3) * 0.35, top, (leaf * 0.618) % 1, 0, Math.max(3, rows - 2), 2);
  floretList.forEach((floret, number) => {
    for (let layer = 0; layer < layers; layer += 1) for (let petal = 0; petal < petals; petal += 1) {
      addSheet(PART.petal, (petal + layer * 0.5) / petals * 6.283 + number, floret, (petal * 0.618 + layer * 0.37 + number * 0.23) % 1, layer, rows, cols);
    }
    if (heart) addSheet(PART.heart, 0, floret, 0, 0, 3, 7);
    for (let stamen = 0; stamen < stamens; stamen += 1) addSheet(PART.stamen, stamen * 2.399, floret, (stamen + 0.5) / stamens, 0, 3, 1);
  });
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(kindList, 3));
  geometry.setAttribute("aFloret", new THREE.Float32BufferAttribute(floretData, 3));
  geometry.setIndex(cornerList);

  return geometry;
}

const VERTEX = `
  uniform float now, wind, flip, stemHigh, stemThick, leafLong, petalLong, petalWide, heartWide, floretOut;
  uniform vec4 closed_, open_;       // the lean of a petal at its root, its bend, its cup and its twist, as a bud and in full flower
  attribute vec3 aKind, aFloret; attribute vec4 aSpot, aOwn; attribute float aLevel;
  varying vec2 vAlong; varying vec3 vNormal_, vWorld; varying float vPart, vOwnTone, vChance, vOpen, vLayer, vLevel;
  // a place on a bent arc of length one that starts with the lean a: x along the axis, y away from it
  vec2 arc(float a, float k, float u) { k = abs(k) < 0.01 ? 0.01 : k; return vec2(sin(a + k * u) - sin(a), cos(a) - cos(a + k * u)) / k; }
  void main() {
    float u = position.x, v = position.y, turn = position.z, part = aKind.x, own = aKind.y, size = aSpot.w, born = aOwn.y, seed = aOwn.z;
    float age = now - born;
    float grow = smoothstep(0.0, 3.0, age); grow = 1.0 - (1.0 - grow) * (1.0 - grow);
    // a tower opens from its lowest bell to its highest; the level of its pitch lifts it and opens it further
    float wait = aFloret.x < 0.999 ? aFloret.x * 3.0 : 0.0;
    float open = smoothstep(1.6 + wait, 5.6 + wait, age);
    open = clamp(open * (0.94 + 0.06 * sin(now * 0.7 + seed * 40.0)) + aLevel * 0.12, 0.0, 1.05);
    float high = stemHigh * (0.75 + 0.5 * fract(seed * 7.3)) * grow * (1.0 + aLevel * 0.55);
    vec2 bend = vec2(sin(seed * 31.0), cos(seed * 47.0)) * 0.22 * stemHigh;
    vec2 sway = vec2(sin(now * 1.1 + aSpot.x * 0.35 + aSpot.z * 0.2), cos(now * 0.9 + aSpot.z * 0.3)) * wind * stemHigh;
    #define STEM(s) vec3((bend.x + sway.x) * (s) * (s), high * (s), (bend.y + sway.y) * (s) * (s))
    vec3 place, normal_;
    if (part < 0.5) {
      float round_ = v * 3.14159;
      vec3 out_ = vec3(cos(round_), 0.0, sin(round_));
      place = STEM(u) + out_ * stemThick * (1.15 - 0.55 * u) * (0.3 + 0.7 * grow);
      normal_ = out_;
    } else if (part < 1.5) {
      // leaves lie round the foot like a rosette
      vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x);
      float long_ = leafLong * (0.7 + 0.6 * own) * smoothstep(0.0, 2.4, age), a = mix(0.3, 0.85 + own * 0.35, grow), k = 0.9;
      vec2 at = arc(a, k, u) * long_; float across = long_ * 0.17 * sin(3.14159 * min(0.97, u * 0.9 + 0.05));
      place = STEM(0.03) + out_ * at.y + vec3(0.0, at.x, 0.0) + side * v * across + vec3(0.0, abs(v) * across * 0.7, 0.0);
      vec3 along = vec3(0.0, cos(a + k * u), 0.0) + out_ * sin(a + k * u);
      normal_ = normalize(cross(side * 1.0 + vec3(0.0, sign(v) * 0.7, 0.0), along)); normal_ *= normal_.y < 0.0 ? -1.0 : 1.0;
    } else {
      // the blossom's own axis: up for one flower on its stem, outward for the bells of a tower
      float s = aFloret.x, isTower = step(s, 0.999); vec3 root = STEM(s);
      vec3 off = vec3(cos(aFloret.y), 0.0, sin(aFloret.y));
      vec3 tilt = normalize(vec3(sin(seed * 91.0) * 0.35, 1.0, cos(seed * 77.0) * 0.35 + 0.12));
      vec3 axis = normalize(mix(tilt, off + vec3(0.0, 0.25 - 0.55 * open, 0.0), isTower));
      vec3 first = normalize(cross(axis, abs(axis.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), second = cross(axis, first);
      root += off * isTower * floretOut * grow;
      float big = aFloret.z * grow * (1.0 + aLevel * 0.25);
      if (part < 2.5) {
        vec4 shape = mix(closed_, open_, open);
        float inner = aKind.z, a = shape.x * (1.0 - inner * 0.35) + (own - 0.5) * 0.16 * open, k = shape.y + (own - 0.5) * 0.3 * open;
        float round_ = turn + shape.w * u; vec3 out_ = first * cos(round_) + second * sin(round_), side = normalize(cross(axis, out_));
        float long_ = petalLong * big * (1.0 - inner * 0.18) * (0.93 + 0.14 * own);
        vec2 at = arc(a, k, u) * long_;
        vec3 along = axis * cos(a + k * u) + out_ * sin(a + k * u), up_ = normalize(cross(side, along));
        float across = petalWide * big * pow(sin(3.14159 * clamp(u * 0.80 + 0.055, 0.0, 1.0)), 0.75) * mix(0.62, 1.0, open);
        float notch = 1.0 - 0.07 * smoothstep(0.8, 1.0, u) * (1.0 - abs(v));      // the tip is a little indented
        place = root + (axis * at.x + out_ * at.y) * notch + side * v * across - up_ * (v * v - 0.35) * across * shape.z;
        place += up_ * sin(v * 5.0 + own * 20.0 + u * 4.0) * long_ * 0.022 * u * u * (0.3 + open);
        normal_ = normalize(up_ + side * 2.0 * v * shape.z);
      } else if (part < 3.5) {
        float round_ = v * 3.14159, polar = u * 1.45; vec3 out_ = first * cos(round_) + second * sin(round_);
        normal_ = axis * cos(polar) + out_ * sin(polar);
        place = root + (normal_ - axis * (0.12 + 0.3 * dot(normal_, axis))) * heartWide * big * (0.35 + 0.65 * open);
      } else {
        float round_ = turn, far = sqrt(own); vec3 out_ = first * cos(round_) + second * sin(round_), side = normalize(cross(axis, out_));
        float a = far * mix(0.12, 0.85, open), k = -0.35, long_ = heartWide * big * (1.7 + 0.5 * fract(own * 17.0)) * (0.35 + 0.65 * open);
        vec2 at = arc(a, k, u) * long_; float across = heartWide * big * mix(0.035, 0.11, smoothstep(0.72, 0.9, u));
        place = root + axis * (at.x + heartWide * big * 0.25) + out_ * (at.y + far * heartWide * big * 0.55) + side * v * across;
        normal_ = normalize(axis + out_ * far);
      }
      vOpen = open;
    }
    if (part < 1.5) vOpen = grow;
    float c = cos(aOwn.x), s_ = sin(aOwn.x); mat2 spin = mat2(c, s_, -s_, c);
    place *= size; place.xz = spin * place.xz; normal_.xz = spin * normal_.xz;
    vec3 world = aSpot.xyz + place * vec3(1.0, 1.0, 1.0);
    world.y *= flip; normal_.y *= flip;
    if (age <= 0.0) world = vec3(0.0, -900.0, 0.0);
    vAlong = vec2(u, v); vNormal_ = normal_; vWorld = world; vPart = part; vOwnTone = aOwn.w; vChance = own; vLayer = aKind.z; vLevel = aLevel;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`;

const FRAGMENT = `
  uniform float now, glow, flip, fogNear, fogFar, wet; uniform vec3 sunWay, sunColour, skyColour, groundColour, fog, tone0, tone1, tone2, heartTone;
  varying vec2 vAlong; varying vec3 vNormal_, vWorld; varying float vPart, vOwnTone, vChance, vOpen, vLayer, vLevel;
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    if (flip < 0.0 && vWorld.y > 0.0) discard;
    // between the corners of a far, coarse petal the direction can shrink to nothing, and would then flare up as a point of light
    vec3 view = normalize(cameraPosition - vWorld), n = length(vNormal_) > 0.05 ? normalize(vNormal_) : view; vec3 sun = sunWay * vec3(1.0, flip, 1.0);
    if (dot(n, view) < 0.0) n = -n;
    float u = vAlong.x, v = vAlong.y, away = length(cameraPosition - vWorld), near_ = 1.0 - smoothstep(14.0, 45.0, away);
    vec3 own; float thin = 0.0, shine = 0.0, warm = 0.0;
    if (vPart < 0.5) { own = mix(vec3(0.10, 0.17, 0.07), vec3(0.17, 0.22, 0.10), u); }
    else if (vPart < 1.5) {
      own = mix(vec3(0.13, 0.20, 0.12), vec3(0.24, 0.31, 0.20), u * 0.6 + 0.3 * noise2(vec2(u * 9.0, v * 4.0 + vChance * 9.0)));
      own *= 1.0 - 0.25 * near_ * smoothstep(0.14, 0.0, abs(v)); thin = 0.35; shine = 0.25;
    } else if (vPart < 2.5) {
      vec3 tone = vOwnTone < 0.5 ? mix(tone0, tone1, vOwnTone * 2.0) : mix(tone1, tone2, vOwnTone * 2.0 - 1.0);
      tone *= 0.88 + 0.24 * vChance;
      own = mix(tone * vec3(0.55, 0.42, 0.62), tone, smoothstep(0.05, 0.55, u));
      own = mix(own, mix(tone, vec3(1.0), 0.28), smoothstep(0.55, 1.0, u) * 0.55 + 0.25 * v * v);
      // fine veins that fan out from the root, and a throat in the colour of the heart
      float fan = v * (5.5 - 2.0 * u), vein = smoothstep(0.16, 0.02, abs(fract(fan + 0.15 * sin(u * 9.0) + 0.5) - 0.5)) * smoothstep(0.98, 0.3, u);
      own *= 1.0 - 0.30 * vein * (0.35 + 0.65 * near_);
      own = mix(own, heartTone, smoothstep(0.26, 0.04, u) * 0.85);
      thin = 0.75; shine = 0.35; warm = exp(-u * 4.5);
    } else if (vPart < 3.5) { float grain = noise2(vec2(v * 22.0, u * 13.0)); own = heartTone * mix(0.35, 1.0, grain) * vec3(0.8, 0.62, 0.4); warm = 0.8; }
    else { own = mix(heartTone * vec3(0.75, 0.7, 0.45), heartTone * 1.15, smoothstep(0.7, 0.9, u)); warm = 0.4 + 0.6 * smoothstep(0.7, 0.9, u); thin = 0.3; }
    float day = dot(n, sun), low = clamp(0.35 + 0.65 * smoothstep(-0.2, 1.4, abs(vWorld.y)), 0.0, 1.0);
    vec3 light = skyColour * (0.62 + 0.38 * n.y * flip) + groundColour * (0.45 - 0.35 * n.y * flip);
    light += sunColour * max(day * 0.85 + 0.15, 0.0);
    vec3 colour = own * light * low;
    // the low sun shines through a petal, and most when one looks towards it
    colour += own * sunColour * thin * (max(-day, 0.0) * 0.75 + pow(max(dot(-view, sun), 0.0), 3.0) * 0.9);
    vec3 half_ = normalize(sun + view);
    colour += sunColour * shine * pow(max(dot(n, half_), 0.0), 28.0) * (0.25 + wet) + skyColour * shine * pow(1.0 - max(dot(n, view), 0.0), 4.0) * (0.3 + wet * 0.5);
    // drops of rain that stand on petal and leaf
    if (near_ > 0.01 && vPart > 0.5 && vPart < 2.5) {
      vec2 field = vec2(u * 11.0, v * 4.0 + vChance * 31.0), spot = floor(field), in_ = fract(field) - 0.5 - 0.5 * (vec2(hash2(spot), hash2(spot + 4.0)) - 0.5);
      float drop = smoothstep(0.24, 0.17, length(in_ * vec2(1.0, 0.8))) * step(0.72, hash2(spot + vChance * 7.0)) * wet * near_;
      colour = mix(colour, colour * 0.75 + skyColour * 0.35 * smoothstep(0.2, -0.2, in_.y), drop * 0.8);
      colour += (sunColour + skyColour) * smoothstep(0.09, 0.03, length(in_ - vec2(-0.07, 0.07))) * drop * 0.9;
    }
    colour += heartTone * vec3(1.0, 0.72, 0.4) * warm * glow * vOpen * (0.5 + vLevel);
    colour = mix(colour, fog, smoothstep(fogNear, fogFar, away) * 0.96);
    gl_FragColor = vec4(clamp(colour, 0.0, 6.0), 1.0);
  }`;

const towerFlorets = (count) => Array.from({length: count}, (_, number) => { const share = number / (count - 1); return {high: 0.30 + 0.69 * share, turn: number * 2.399, size: 0.52 * (1 - share * 0.66)}; });

// The numbers of each kind: its shape as a bud and in full flower, and its sizes in the world at scale one
const KIND_DICT = {
  cup: {shape: {petals: 5, layers: 1, leaves: 6, stamens: 26}, numbers: {stemHigh: 1.9, stemThick: 0.035, leafLong: 0.95, petalLong: 0.95, petalWide: 0.50, heartWide: 0.15, floretOut: 0},
        closed: [0.62, -1.15, 0.55, 1.15], open: [0.62, 0.75, 0.30, 0.10]},
  daisy: {shape: {petals: 13, layers: 2, leaves: 7, stamens: 34}, numbers: {stemHigh: 1.35, stemThick: 0.03, leafLong: 0.8, petalLong: 0.86, petalWide: 0.135, heartWide: 0.24, floretOut: 0},
          closed: [0.35, -0.55, 0.5, 0.35], open: [1.30, 0.30, 0.22, 0.0]},
  tower: {shape: {petals: 5, layers: 1, leaves: 9, stamens: 0, floretList: towerFlorets(38)}, numbers: {stemHigh: 5.2, stemThick: 0.06, leafLong: 1.7, petalLong: 0.98, petalWide: 0.42, heartWide: 0.16, floretOut: 0.05},
          closed: [0.4, -0.7, 0.5, 0.5], open: [0.42, 0.95, 0.45, 0.0]},
};
// How finely a flower is cut, for one the camera nearly touches, one beside the dancer, and one far off
const DETAIL_DICT = {
  near: {rows: 14, cols: 8, sides: 9, steps: 12},
  middle: {rows: 6, cols: 3, sides: 4, steps: 4, stamenShare: 0.4, floretShare: 0.8},
  far: {rows: 3, cols: 1, sides: 3, steps: 2, stamenShare: 0, floretShare: 0.4, leaves: 3, isLayerOne: true},
};

// The light and the clock that all flowers share. The scene sets their values at every moment
export function buildFlowerLight() {
  const colour = (value) => ({value: new THREE.Color(value)});
  return {now: {value: 0}, wind: {value: 0.02}, glow: {value: 0}, wet: {value: 1}, sunWay: {value: new THREE.Vector3(0.6, 0.35, -0.7).normalize()}, sunColour: colour(0xffd0a0), skyColour: colour(0x8fa8c8), groundColour: colour(0x9a7250),
          fog: colour(0xa09090), fogNear: {value: 60}, fogFar: {value: 260}};
}

// `spotList`: [{x, y, z, size, turn, born, seed, tone}], `tone` 0 to 1 through the three colours of `toneList`. `isMirrored`: the same flowers upside down under the water at height 0.
// `mesh.setLevels(list)` lifts each flower by its pitch
export function buildFlowers(kind, detail, spotList, light, {toneList, heartTone = 0xffb030, isMirrored = false}) {
  const own = KIND_DICT[kind], cut = DETAIL_DICT[detail], shape = {...own.shape};
  const florets = shape.floretList && shape.floretList.filter((_, number) => number % Math.round(1 / (cut.floretShare ?? 1)) === 0 || (cut.floretShare ?? 1) > 0.7);
  const geometry = buildFlowerGeometry({...shape, floretList: florets, rows: cut.rows, cols: cut.cols, sides: cut.sides, steps: cut.steps, stamens: Math.round(shape.stamens * (cut.stamenShare ?? 1)),
                                        leaves: cut.leaves ?? shape.leaves, layers: cut.isLayerOne ? 1 : shape.layers});
  const place = new Float32Array(spotList.length * 4), more = new Float32Array(spotList.length * 4), levels = new Float32Array(spotList.length);
  spotList.forEach(({x, y, z, size, turn, born, seed, tone}, number) => { place.set([x, y, z, size], number * 4); more.set([turn, born, seed, tone], number * 4); });
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(place, 4));
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(more, 4));
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = spotList.length;
  const uniforms = {...light, flip: {value: isMirrored ? -1 : 1}, closed_: {value: new THREE.Vector4(...own.closed)}, open_: {value: new THREE.Vector4(...own.open)}, heartTone: {value: new THREE.Color(heartTone)},
                    tone0: {value: new THREE.Color(toneList[0])}, tone1: {value: new THREE.Color(toneList[1])}, tone2: {value: new THREE.Color(toneList[2])}};
  for (const [name, value] of Object.entries(own.numbers)) uniforms[name] = {value};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide}));
  mesh.frustumCulled = false;
  mesh.setLevels = (list) => { levels.set(list); geometry.attributes.aLevel.needsUpdate = true; };

  return mesh;
}
