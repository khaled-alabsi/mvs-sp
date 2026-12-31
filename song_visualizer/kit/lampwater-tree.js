// The drowned tree of Lanterns Under the Lake: an old trunk of twisted strands that stands on the ground of the lake, spreads its boughs over the water and lets long
// clusters of pale blossoms hang from every twig. It grows bough by bough, the clusters open from the top down, swing, and shine with the pitches of the song.
import * as THREE from "three";
import {DEPTH, NOISE, SINK} from "./lampwater-lake.js";

const PITCHES = 64;
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

function buildChance(seed) { let state = seed * 7919 + 17; return () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; }; }

// A bough is a line of points, each thinner than the one before it. `born` runs from 0 at the root of the tree to 1 at the last twig
function growTree(seed, {reach = 12, crown = 8.5, boughs = 7}) {
  const chance = buildChance(seed), boughList = [], spotList = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grow = (from, way, long, thick, level, born) => {
    const steps = [22, 18, 12, 7][level], pointList = [], at = from.clone(), heading = way.clone().normalize(), step = long / steps, turn = V(chance() - 0.5, chance() - 0.5, chance() - 0.5);
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps, end = [0.42, 0.30, 0.26, 0.35][level];
      pointList.push({at: at.clone(), thick: thick * (1 - share * (1 - end)), born: born + share * [0.34, 0.30, 0.18, 0.10][level]});
      turn.add(V(chance() - 0.5, chance() - 0.5, chance() - 0.5).multiplyScalar(0.55)).multiplyScalar(0.82);
      heading.addScaledVector(turn, [0.07, 0.22, 0.30, 0.34][level]);
      if (level === 0) heading.lerp(V(-at.x * 0.10, 1, -at.z * 0.10).normalize(), 0.25);           // the trunk finds back to its upright
      // a bough first climbs, then its own weight bends it down
      if (level === 1) heading.y += 0.13 * (0.62 - share) - 0.045 * Math.max(0, at.y - crown);
      if (level === 2) heading.y += 0.02 - 0.09 * share;
      if (level === 3) heading.y -= 0.07;
      heading.normalize();
      at.addScaledVector(heading, step);
    }
    boughList.push({pointList, level, seed: chance()});
    return pointList;
  };
  const trunk = grow(V(0, DEPTH, 0), V(0.05, 1, 0.03), -DEPTH + crown * 0.52, 1.25, 0, 0);
  for (let number = 0; number < boughs; number += 1) {
    const round = number / boughs * 6.283 + (chance() - 0.5) * 0.5, foot = trunk[trunk.length - 1 - (number % 3)], long = reach * (0.8 + 0.4 * chance());
    const bough = grow(foot.at, V(Math.cos(round), 0.85 + 0.5 * chance(), Math.sin(round)), long, foot.thick * 0.72, 1, 0.34);
    for (let side = 0; side < 7; side += 1) {
      const place = bough[Math.round(5 + side * 1.95)], next = bough[Math.min(bough.length - 1, Math.round(6 + side * 1.95))], along = next.at.clone().sub(place.at).normalize(), aside = V(-along.z, 0, along.x).multiplyScalar(side % 2 ? 1 : -1);
      const branch = grow(place.at, along.multiplyScalar(0.7).add(aside).add(V(0, 0.25 * chance(), 0)), long * (0.42 - side * 0.03), place.thick * 0.55, 2, place.born);
      for (let twig = 0; twig < 5; twig += 1) {
        const from = branch[3 + twig * 2], way = V(chance() - 0.5, 0.1 * chance(), chance() - 0.5).normalize().add(from.at.clone().sub(branch[0].at).normalize().multiplyScalar(0.8)), end = grow(from.at, way, 1.5 + chance(), from.thick * 0.5, 3, from.born);
        for (const spot of [3, 5, 7]) spotList.push({at: end[spot].at, born: end[spot].born});
      }
      for (let spot = 4; spot < branch.length; spot += 2) spotList.push({at: branch[spot].at, born: branch[spot].born});
    }
    for (let spot = 11; spot < bough.length; spot += 2) spotList.push({at: bough[spot].at, born: bough[spot].born});
  }
  // roots that grip the paving of the street
  for (let number = 0; number < 9; number += 1) {
    const round = number / 9 * 6.283 + chance() * 0.4, pointList = [];
    for (let step = 0; step <= 12; step += 1) {
      const share = step / 12, far = 0.5 + share * (4.2 + 2 * ((number * 0.37) % 1)), bent = round + Math.sin(share * 3 + number) * 0.28;
      pointList.push({at: V(Math.cos(bent) * far, DEPTH + 3.4 * (1 - share) ** 2.6 - 0.12, Math.sin(bent) * far), thick: 0.62 * (1 - share) + 0.09, born: 0});
    }
    boughList.push({pointList, level: 1, seed: chance()});
  }

  return {boughList, spotList};
}

// `folds`: how deep the thick strands of a trunk and its boughs are; `twist`: how far they wind round it on the way up, 0 for straight ones
export function buildWoodGeometry(boughList, {folds = 1, twist = 1} = {}) {
  const spot = [], out = [], more = [], list = [], up = new THREE.Vector3();
  for (const {pointList, level, seed} of boughList) {
    const sides = [40, 20, 10, 6][level], start = spot.length / 3, first = new THREE.Vector3(), second = new THREE.Vector3(), way = new THREE.Vector3();
    let along = 0;
    up.set(0.3, 0.1, 1).normalize();
    pointList.forEach(({at, thick, born}, number) => {
      way.copy(pointList[Math.min(number + 1, pointList.length - 1)].at).sub(pointList[Math.max(number - 1, 0)].at).normalize();
      first.copy(up).addScaledVector(way, -up.dot(way)).normalize();
      up.copy(first);
      second.crossVectors(way, first);
      if (number) along += at.distanceTo(pointList[number - 1].at);
      for (let side = 0; side <= sides; side += 1) {
        const round = side / sides * 6.28318, strands = level < 2 ? 1 + folds * (0.17 * Math.sin(round * 5 + twist * along * 0.75 + seed * 9) + 0.07 * Math.sin(round * 9 - twist * along * 0.5)) : 1, foot = level === 0 ? 1 + 0.9 * clamp(1 - along / 3.5) ** 2 : 1;
        const x = Math.cos(round), y = Math.sin(round), far = thick * strands * foot;
        spot.push(at.x + (first.x * x + second.x * y) * far, at.y + (first.y * x + second.y * y) * far, at.z + (first.z * x + second.z * y) * far);
        out.push((first.x * x + second.x * y) * far, (first.y * x + second.y * y) * far, (first.z * x + second.z * y) * far);
        more.push(along, side / sides, born, Math.max(3, Math.round(pointList[0].thick * 9)));          // the last one: how many ridges of bark lie round it
      }
    });
    for (let row = 0; row < pointList.length - 1; row += 1) for (let side = 0; side < sides; side += 1) { const at = start + row * (sides + 1) + side; list.push(at, at + sides + 1, at + 1, at + 1, at + sides + 1, at + sides + 2); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aOut", new THREE.Float32BufferAttribute(out, 3));
  geometry.setAttribute("aMore", new THREE.Float32BufferAttribute(more, 4));
  geometry.setIndex(list);
  geometry.computeVertexNormals();

  return geometry;
}

// One blossom like that of a pea: a round banner that folds back, two wings and a keel between them. A leaf uses the last sheet alone
function buildFloretGeometry(isFine) {
  const spot = [], list = [], addSheet = (kind, rows, cols) => {
    const start = spot.length / 3;
    for (let row = 0; row <= rows; row += 1) for (let col = 0; col <= cols; col += 1) spot.push(row / rows, col / cols * 2 - 1, kind);
    for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) { const at = start + row * (cols + 1) + col; list.push(at, at + 1, at + cols + 1, at + 1, at + cols + 2, at + cols + 1); }
  };
  addSheet(0, isFine ? 6 : 3, isFine ? 6 : 2);
  addSheet(1, isFine ? 5 : 2, isFine ? 3 : 1);
  addSheet(2, isFine ? 5 : 2, isFine ? 3 : 1);
  if (isFine) addSheet(3, 4, 2);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);

  return geometry;
}

const HANG = `
  uniform float time, wind;
  // a cluster hangs like a rope: the lower, the further it swings
  vec3 hang(vec3 root, float down, float long_, float seed) {
    float far = down * down * long_; vec2 swing = vec2(sin(time * 0.72 + root.x * 0.35 + seed * 3.0) + 0.4 * sin(time * 1.7 + seed * 40.0), cos(time * 0.61 + root.z * 0.4 + seed * 5.0)) * wind * far;
    return root + vec3(swing.x, -down * long_ + dot(swing, swing) * 0.25 / max(long_, 0.1), swing.y);
  }`;
const LIGHT = `
  uniform float flip, moon, beat, glow; uniform vec3 moonWay, skyTop, skyLow, lampColour;
  // the moon, the sky, and the golden light that comes up from the lit town and the lanterns
  vec3 lightOf(vec3 n, float up) { vec3 way = moonWay; return mix(skyLow, skyTop, 0.35) * 1.15 * (0.6 + 0.4 * n.y) + vec3(0.03, 0.045, 0.06) + vec3(0.62, 0.76, 1.0) * 0.95 * moon * max(dot(n, way) * 0.9 + 0.1, 0.0) + lampColour * glow * max(0.35 - 0.65 * n.y, 0.0) * exp(-max(up, 0.0) * 0.16) * 0.55; }`;
const PLACE = "uniform vec4 stand; vec3 placed(vec3 p) { float c = cos(stand.z), s = sin(stand.z); return vec3(stand.x + p.x * c + p.z * s, p.y, stand.y - p.x * s + p.z * c); }";
const MIRROR = "float mirrorShare(vec3 view) { return clamp(0.05 + 0.95 * pow(1.0 - clamp(view.y, 0.0, 1.0), 3.4), 0.0, 0.9); }";

// `stand`: [x, z, turn]. `born` and `lasting` say from when and how long it grows; `bloomAt` when the clusters begin to open. The scene sets `light` at every moment
export function buildTree(air, light, {seed = 1, stand = [0, 0, 0], reach = 12, crown = 8.5, boughs = 7, isFine = true, florets = 44, isMirrored = false, tones = [0xf8f2e4, 0xc9d6ec, 0xf2c26a]} = {}) {
  const {boughList, spotList} = growTree(seed, {reach, crown, boughs}), chance = buildChance(seed + 5), group = new THREE.Group();
  const uniforms = {...air, ...light, stand: {value: new THREE.Vector4(...stand, 0)}, flip: {value: isMirrored ? -1 : 1}, tone0: {value: new THREE.Color(tones[0])}, tone1: {value: new THREE.Color(tones[1])}, tone2: {value: new THREE.Color(tones[2])}};
  const add = (geometry, vertexShader, fragmentShader) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, transparent: isMirrored}));
    mesh.frustumCulled = false;
    mesh.renderOrder = isMirrored ? 1.55 : 0;
    group.add(mesh);
  };

  // ---------- the wood ----------
  add(buildWoodGeometry(boughList), `${PLACE} uniform float grown, flip; attribute vec3 aOut; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore;
    void main() {
      float share = smoothstep(aMore.z - 0.02, aMore.z + 0.10, grown * 1.12); vec3 p = placed(position - aOut * (1.0 - share)); vec3 n = placed(normal) - vec3(stand.x, 0.0, stand.y);
      p.y *= flip; vWorld = p; vNormal_ = n; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`, `${NOISE} ${SINK} ${LIGHT} ${MIRROR} varying vec3 vWorld, vNormal_; varying vec4 vMore;
    // long plates with deep cracks between them, broken across here and there, and fine fibres on each
    float bark(vec2 at) {
      float bent = at.x + 0.55 * noise2(vec2(at.x * 1.3, at.y * 0.55)) + 0.22 * noise2(vec2(at.x * 3.0, at.y * 1.6)), plate = pow(abs(sin(bent * 5.2)), 0.55), across = smoothstep(0.03, 0.16, abs(fract(at.y * 0.42 + 0.9 * noise2(vec2(floor(bent * 1.655), 3.0)) * 7.0 + 0.3 * noise2(at * 2.0)) - 0.5));
      return plate * mix(0.62, 1.0, across) * 0.66 + 0.34 * fbm2(vec2(at.x * 9.0, at.y * 1.7));
    }
    void main() {
      if (flip < 0.0 && vWorld.y > 0.0) discard;
      vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_ + vec3(1e-6)); n.y *= flip; if (dot(n, vec3(view.x, view.y * flip, view.z)) < 0.0) n = -n;
      // both halves of the way round it are alike, so no seam is seen where it closes
      float away = length(cameraPosition - vWorld), near_ = 1.0 - smoothstep(16.0, 48.0, away); vec2 at = vec2(abs(vMore.y - 0.5) * vMore.w * 1.2, vMore.x);
      float high = bark(at), e = 0.02, across = bark(at + vec2(e, 0.0)) - high, along_ = bark(at + vec2(0.0, e)) - high;
      vec3 side = normalize(cross(vec3(0.0, 1.0, 0.01), n)), up_ = cross(n, side); vec3 m = normalize(n - (side * across * (vMore.y > 0.5 ? 1.0 : -1.0) + up_ * along_) / e * 0.17 * near_);
      float moss = smoothstep(0.42, 0.68, fbm2(at * vec2(0.6, 0.5) + 7.0) + 0.28 * n.y) * smoothstep(9.0, 0.0, abs(vWorld.y));
      vec3 own = mix(vec3(0.075, 0.062, 0.052), vec3(0.27, 0.235, 0.205), high) * (0.8 + 0.4 * fbm2(at * 0.7)); own = mix(own, vec3(0.10, 0.17, 0.075) * (0.6 + 0.8 * noise2(at * 9.0)), moss * 0.85);
      own *= mix(0.45, 1.0, smoothstep(0.10, 0.42, high)); own = mix(own, own * 0.55, smoothstep(0.35, 0.0, abs(vWorld.y)));                       // dark and wet at the water
      vec3 colour = own * lightOf(m, abs(vWorld.y)) * 1.25; vec3 half_ = normalize(moonWay + view); colour += vec3(0.62, 0.76, 1.0) * moon * pow(max(dot(m, half_), 0.0), 34.0) * 0.10;
      gl_FragColor = vec4(clamp(flip < 0.0 ? colour : sink(colour, vWorld), 0.0, 4.0), flip < 0.0 ? mirrorShare(view) : 1.0);
    }`);

  // ---------- the clusters ----------
  const clusterList = spotList.map(({at, born}) => ({at, born, long: (1.1 + 2.2 * chance() ** 1.4) * clamp((at.y - 0.6) / 4, 0.25, 1), seed: chance()})).filter(({at}) => at.y > 1.4), count = clusterList.length;
  const root = new Float32Array(count * florets * 4), own = new Float32Array(count * florets * 4);
  clusterList.forEach(({at, born, long, seed: one}, cluster) => {
    for (let number = 0; number < florets; number += 1) {
      root.set([at.x, at.y, at.z, long], (cluster * florets + number) * 4);
      own.set([(number + 0.6 * chance()) / florets, number * 2.399 + one * 6, one, born], (cluster * florets + number) * 4);
    }
  });
  const flower = buildFloretGeometry(isFine);
  flower.setAttribute("aRoot", new THREE.InstancedBufferAttribute(root, 4));
  flower.setAttribute("aOwn", new THREE.InstancedBufferAttribute(own, 4));
  flower.instanceCount = count * florets;
  add(flower, `${PLACE} ${HANG} uniform float bloom, flip, levels[${PITCHES}]; attribute vec4 aRoot, aOwn; varying vec3 vWorld, vNormal_; varying vec4 vMore; varying float vOpen, vLevel, vKind;
    vec3 sheet(float u, float v, float kind, float open) {
      // x: outward from the cluster, y: up, z: aside
      if (kind < 0.5) { float w = 0.62 * pow(sin(3.14159 * clamp(u * 0.78 + 0.10, 0.0, 1.0)), 0.7), back = mix(0.10, 1.25, open) * u; return vec3(0.18 + u * mix(0.75, 0.55, open) - 0.55 * sin(back) * u, 0.10 + u * mix(0.25, 0.92, open), v * w * mix(0.5, 1.0, open)) + vec3(-0.22 * v * v * open, -0.05 * cos(v * 9.0) * u, 0.0); }
      float side = kind < 1.5 ? 1.0 : -1.0;
      if (kind < 2.5) { float w = 0.25 * pow(sin(3.14159 * clamp(u * 0.82 + 0.08, 0.0, 1.0)), 0.8); return vec3(0.16 + u * 0.82, -0.02 + v * w - 0.18 * u * u, side * (0.05 + 0.24 * open * sin(u * 2.2)) + side * 0.07 * (1.0 - v * v)); }
      float w = 0.16 * sin(3.14159 * clamp(u * 0.85 + 0.08, 0.0, 1.0)); return vec3(0.16 + u * 0.66, -0.10 - 0.02 * u + 0.30 * u * u - abs(v) * w * -0.6, v * w);
    }
    void main() {
      float s = aOwn.x, ripe = smoothstep(aOwn.w * 0.35 + s * 0.45, aOwn.w * 0.35 + s * 0.45 + 0.22, bloom), long_ = aRoot.w * smoothstep(aOwn.w * 0.35 - 0.06, aOwn.w * 0.35 + 0.42, bloom);
      float share = aOwn.z * ${(PITCHES - 1).toFixed(1)}; vLevel = levels[int(share)];
      float open = ripe * (1.0 - 0.75 * smoothstep(0.62, 1.0, s)), big = mix(0.07, 0.205, ripe) * (1.0 - 0.62 * s) * (1.0 + 0.10 * vLevel);
      vec3 at = hang(placed(aRoot.xyz), s, long_, aOwn.z); vec3 out_ = vec3(cos(aOwn.y), 0.0, sin(aOwn.y)), side = vec3(-out_.z, 0.0, out_.x), up_ = normalize(vec3(0.0, 1.0, 0.0) + out_ * 0.25); out_ = normalize(out_ - vec3(0.0, 0.35, 0.0));
      float u = position.x, v = position.y, kind = position.z, e = 0.03, du = u > 0.5 ? -e : e, dv = v > 0.0 ? -e : e;
      vec3 p = sheet(u, v, kind, open), one = (sheet(u + du, v, kind, open) - p) / du, two = (sheet(u, v + dv, kind, open) - p) / dv, n = cross(one, two);
      float thick_ = 0.13 * (1.0 - 0.75 * s) * smoothstep(0.0, 0.08, s + 0.03);
      vec3 world = at + out_ * thick_ + (out_ * p.x + up_ * p.y + side * p.z) * big; n = out_ * n.x + up_ * n.y + side * n.z;
      if (bloom <= aOwn.w * 0.35 || world.y < 0.05) world = vec3(0.0, -900.0, 0.0);
      world.y *= flip; vWorld = world; vNormal_ = length(n) > 1e-6 ? normalize(n) : vec3(0.0, 1.0, 0.0); vMore = vec4(u, v, s, aOwn.z); vOpen = open; vKind = kind;
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    }`, `${NOISE} ${LIGHT} ${MIRROR} uniform vec3 tone0, tone1, tone2; varying vec3 vWorld, vNormal_; varying vec4 vMore; varying float vOpen, vLevel, vKind;
    void main() {
      if (flip < 0.0 && vWorld.y > 0.0) discard;
      vec3 view = normalize(cameraPosition - vWorld), look = view * vec3(1.0, flip, 1.0), n = normalize(vNormal_); if (dot(n, look) < 0.0) n = -n;
      float u = vMore.x, v = vMore.y, s = vMore.z;
      vec3 tone = mix(tone0, tone1, smoothstep(0.1, 0.9, 0.55 * s + 0.6 * vMore.w)), own = mix(tone * vec3(0.72, 0.86, 0.70), tone, smoothstep(0.0, 0.5, vOpen));
      if (vKind < 0.5) { own = mix(own, tone2, exp(-(u - 0.30) * (u - 0.30) * 26.0 - v * v * 7.0) * 0.85); own *= 1.0 - 0.13 * smoothstep(0.25, 0.05, abs(fract(v * 5.0 * (1.2 - 0.4 * u)) - 0.5)) * u; }
      else own = mix(own, tone1 * 0.92, 0.55 * u);
      own *= (0.90 + 0.18 * hash2(vec2(vMore.w * 50.0, floor(s * 40.0)))) * 0.66 * mix(0.62, 1.0, smoothstep(0.0, 0.7, u));       // darker where a blossom sits on its cluster
      float day = dot(n, moonWay); vec3 moonlight = vec3(0.62, 0.76, 1.0) * 0.95 * moon;
      vec3 colour = own * lightOf(n, abs(vWorld.y)) + own * moonlight * (max(-day, 0.0) * 0.6 + pow(max(dot(-look, moonWay), 0.0), 3.0) * 0.7);
      // each cluster is one pitch: it lights up from inside
      colour += own * mix(lampColour * vec3(1.0, 0.95, 0.75), tone1, 0.25) * (0.10 + vLevel * 1.15) * glow * (0.55 + 0.45 * (1.0 - u)) * mix(1.0, 0.65, s);
      gl_FragColor = vec4(clamp(colour, 0.0, 4.0), flip < 0.0 ? mirrorShare(view) : 1.0);
    }`);

  // ---------- the leaves, feathers of paired leaflets between the clusters ----------
  const leaf = new THREE.InstancedBufferGeometry(), leafSpot = [], leafList = [], PAIRS = 6, leafRoot = new Float32Array(count * 2 * 4), leafWay = new Float32Array(count * 2 * 4);
  for (let pair = 0; pair < PAIRS * 2 + 1; pair += 1) {
    const at = leafSpot.length / 3;
    for (let row = 0; row <= 4; row += 1) for (const v of [-1, 0, 1]) leafSpot.push(row / 4, v, pair);
    for (let row = 0; row < 4; row += 1) for (let col = 0; col < 2; col += 1) { const from = at + row * 3 + col; leafList.push(from, from + 1, from + 3, from + 1, from + 4, from + 3); }
  }
  clusterList.forEach(({at, born}, number) => { for (const twin of [0, 1]) { leafRoot.set([at.x, at.y, at.z, born], (number * 2 + twin) * 4); leafWay.set([chance() * 6.283, chance(), chance(), twin], (number * 2 + twin) * 4); } });
  leaf.setAttribute("position", new THREE.Float32BufferAttribute(leafSpot, 3));
  leaf.setAttribute("aRoot", new THREE.InstancedBufferAttribute(leafRoot, 4));
  leaf.setAttribute("aOwn", new THREE.InstancedBufferAttribute(leafWay, 4));
  leaf.setIndex(leafList);
  leaf.instanceCount = count * 2;
  add(leaf, `${PLACE} uniform float time, grown, flip; attribute vec4 aRoot, aOwn; varying vec3 vWorld, vNormal_; varying vec4 vMore;
    void main() {
      float share = smoothstep(aRoot.w, aRoot.w + 0.12, grown * 1.12), u = position.x, v = position.y, pair = position.z, last = step(${(PAIRS * 2).toFixed(1)}, pair), side_ = mod(pair, 2.0) * 2.0 - 1.0, along = last > 0.5 ? 1.0 : (floor(pair / 2.0) + 1.0) / ${(PAIRS + 1).toFixed(1)};
      vec3 out_ = vec3(cos(aOwn.x), 0.0, sin(aOwn.x)), side = vec3(-out_.z, 0.0, out_.x); float long_ = 1.05 + 0.5 * aOwn.y, droop = 0.25 + 0.65 * aOwn.z + 0.06 * sin(time * 1.1 + aOwn.y * 40.0);
      vec3 rib = out_ * along * long_ + vec3(0.0, 0.18 * along - droop * along * along, 0.0) * long_; vec3 way = last > 0.5 ? normalize(out_ - vec3(0.0, droop, 0.0)) : normalize(side * side_ + out_ * 0.45 - vec3(0.0, 0.35 + 0.1 * sin(time * 1.4 + pair + aOwn.y * 30.0), 0.0)), wide = normalize(cross(way, vec3(0.0, 1.0, 0.0)));
      float half_ = 0.085 * pow(sin(3.14159 * clamp(u * 0.90 + 0.04, 0.0, 1.0)), 0.8);
      vec3 world = placed(aRoot.xyz) + (rib + way * u * 0.44 + wide * v * half_ + vec3(0.0, abs(v) * half_ * 0.45 - 0.10 * u * u, 0.0)) * share; vNormal_ = normalize(cross(wide, way) + wide * v * -0.4);
      if (share < 0.01 || world.y < 0.05) world = vec3(0.0, -900.0, 0.0);
      world.y *= flip; vWorld = world; vMore = vec4(u, v, aOwn.yz); gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    }`, `${LIGHT} ${MIRROR} varying vec3 vWorld, vNormal_; varying vec4 vMore;
    void main() {
      if (flip < 0.0 && vWorld.y > 0.0) discard;
      vec3 view = normalize(cameraPosition - vWorld), look = view * vec3(1.0, flip, 1.0), n = normalize(vNormal_); if (dot(n, look) < 0.0) n = -n;
      vec3 own = mix(vec3(0.055, 0.12, 0.060), vec3(0.15, 0.23, 0.095), vMore.z) * (1.0 - 0.3 * smoothstep(0.16, 0.0, abs(vMore.y))) * (1.0 + 0.15 * sin((vMore.x + abs(vMore.y) * 0.3) * 50.0));
      float day = dot(n, moonWay); vec3 colour = own * lightOf(n, abs(vWorld.y)) + own * vec3(0.62, 0.76, 1.0) * moon * (max(-day, 0.0) * 0.6 + pow(max(dot(n, normalize(moonWay + look)), 0.0), 30.0) * 1.2);
      gl_FragColor = vec4(colour, flip < 0.0 ? mirrorShare(view) : 1.0);
    }`);

  return Object.assign(group, {clusters: count, clusterList});
}

// What all trees share. `grown` and `bloom` run from 0 to 1, `levels` holds the 64 pitches of the moment
export const buildTreeLight = () => ({grown: {value: 1}, bloom: {value: 1}, wind: {value: 0.09}, glow: {value: 1}, levels: {value: new Array(PITCHES).fill(0)}});
