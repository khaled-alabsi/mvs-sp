// The old oak of Whales Over the Wheat: a short mighty trunk, boughs that bend and turn on their way out, a round crown of lobed leaves, and acorns in their cups under it.
import * as THREE from "three";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildPlants} from "./plant-sheets.js";
import {buildRandom} from "./song.js";
import {AIR, NOISE, THROUGH_FLOOR} from "./wheatwhales-land.js";
import {FIELD} from "./wheatwhales-plants.js";

const TAU = Math.PI * 2;

const LEAF = {
  sheets: (fine) => [{kind: 0, rows: 2, cols: 2}, {kind: 1, own: 0.5, rows: fine ? 24 : 15, cols: fine ? 6 : 2}],
  place: `
    uniform float wind;
    vec3 findPlace(float u, float v) {
      float kind = aPart.x, seed = aOwn.z, nod = 0.14 * sin(time * 1.5 + seed * 50.0) + 0.10 * wind * sin(time * 3.1 + seed * 90.0 + aSpot.x); vec3 out_ = normalize(vec3(0.0, 0.10 - 0.55 * seed + nod, 1.0)), over = normalize(cross(out_, vec3(1.0, 0.0, 0.0)));
      if (kind < 0.5) return out_ * u * 0.14 * grown + vec3(v * 0.012, 0.0, 0.0);
      // round lobes on both sides, the widest beyond the middle
      float lobe = 0.50 + 0.50 * pow(abs(cos(u * 11.6 + 0.9)), 0.6), wide = 0.28 * pow(u + 0.004, 0.55) * pow(max(1.0 - pow(u, 6.0), 0.0), 0.5) * lobe * (0.55 + 0.75 * u), curl = 0.10 * sin(u * 6.0 + seed * 30.0);
      return (out_ * (0.14 + u) + vec3(1.0, 0.0, 0.0) * v * wide - over * (0.22 * u * u * (0.4 + seed) + 0.30 * abs(v) * wide * (seed - 0.3) + curl * abs(v) * wide)) * mix(0.3, 1.0, open_) * grown;
    }`,
  paint: `
    if (vPart.x < 0.5) own = vec3(0.42, 0.40, 0.16);
    else { float vein = smoothstep(0.07, 0.0, abs(v)) + 0.6 * smoothstep(0.16, 0.03, abs(fract(u * 4.06 + 0.55 - abs(v) * 0.9) - 0.5)); own = tone * (0.82 + 0.30 * vein * near_) * (isBack ? vec3(1.12, 1.14, 1.05) : vec3(1.0)); thin = 0.80; gloss = isBack ? 0.0 : 0.38; }`,
};
const ACORN = {
  sheets: () => [{kind: 0, rows: 4, cols: 3}, {kind: 1, rows: 12, cols: 14}, {kind: 2, rows: 14, cols: 14}],
  place: `
    vec3 findPlace(float u, float v) {
      float a = v * 3.14159, swing = 0.18 * sin(time * 1.3 + aOwn.z * 40.0); vec3 down = normalize(vec3(swing, -1.0, 0.12)), first = normalize(cross(down, vec3(0.0, 0.0, 1.0))), second = cross(down, first), round_ = first * cos(a) + second * sin(a);
      if (aPart.x < 0.5) return down * u * 0.60 * grown + round_ * 0.030;
      if (aPart.x < 1.5) { float scale = 0.022 * fract(u * 5.0 + 0.5 * step(0.0, sin(a * 7.0))); return (down * (0.58 + 0.34 * u) + round_ * (0.34 * sin(min(u * 1.75, 1.5708)) + scale)) * grown; }
      return (down * (0.74 + 0.80 * u) + round_ * 0.29 * pow(max(1.0 - pow(u, 2.6), 0.0), 0.5) + down * 0.10 * smoothstep(0.93, 1.0, u)) * grown;
    }`,
  paint: `
    if (vPart.x < 0.5) own = vec3(0.36, 0.34, 0.15);
    else if (vPart.x < 1.5) { float in_ = fract(u * 5.0 + 0.5 * step(0.0, sin(v * 21.99))); own = mix(vec3(0.26, 0.21, 0.12), vec3(0.58, 0.50, 0.33), in_); }
    else { own = mix(vec3(0.62, 0.60, 0.20), vec3(0.62, 0.38, 0.13), smoothstep(0.1, 0.8, u + 0.3 * vTone)) * (0.92 + 0.10 * sin(v * 60.0)); gloss = 0.9; }`,
};

function growOak(seed, high) {
  const random = buildRandom(seed), boughList = [], tuftList = [], V = (x, y, z) => new THREE.Vector3(x, y, z), crown = V(0, high * 0.62, 0);
  const grow = (from, way, long, thick, level, born) => {
    const steps = [16, 22, 14, 8][level], pointList = [], at = from.clone(), heading = way.clone().normalize(), turn = V(0, 0, 0);
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps; pointList.push({at: at.clone(), thick: thick * (1 - share * [0.36, 0.74, 0.80, 0.85][level]), born: born + share * [0.25, 0.35, 0.22, 0.12][level]});
      // the crooked growth of an oak: a bough turns, and then turns back
      turn.add(V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar([0.05, 0.27, 0.42, 0.5][level])).multiplyScalar(0.72); heading.add(turn); if (level === 0) heading.lerp(V(0, 1, 0), 0.4); if (level === 1) heading.y += 0.05 - 0.10 * Math.max(0, at.y / high - 0.72) + 0.9 * Math.max(0, 0.30 - at.y / high); heading.normalize(); at.addScaledVector(heading, long / steps);
    }
    boughList.push({pointList, level, seed: random()});

    return pointList;
  };
  const trunk = grow(V(0, -0.5, 0), V(0.05, 1, 0.03), high * 0.30, high * 0.062, 0, 0), BOUGHS = 11;
  for (let bough = 0; bough < BOUGHS; bough += 1) {
    const share = bough / (BOUGHS - 1), start = trunk[Math.round(9 + share * 7)], round = bough * 2.39996 + random() * 0.4, main = grow(start.at, V(Math.cos(round), 0.15 + 1.1 * share, Math.sin(round)), high * (0.62 - 0.10 * share) * (0.85 + 0.3 * random()), start.thick * (0.62 - 0.12 * share), 1, start.born);
    for (let side = 0; side < 9; side += 1) {
      const place = main[Math.round(5 + side * 2)], next = main[Math.min(main.length - 1, Math.round(6 + side * 2))], along = next.at.clone().sub(place.at).normalize(), aside = V(-along.z, 0.2 + 0.5 * random(), along.x).multiplyScalar(1); if (side % 2) { aside.x *= -1; aside.z *= -1; }
      const branch = grow(place.at, along.multiplyScalar(0.55).add(aside), high * (0.21 - side * 0.010) * (0.8 + 0.4 * random()), Math.max(0.05, place.thick * 0.52), 2, place.born);
      for (let twig = 0; twig < 5; twig += 1) {
        const from = branch[4 + twig * 2], end = grow(from.at, V(random() - 0.5, 0.35 * random(), random() - 0.5).normalize().add(from.at.clone().sub(branch[0].at).normalize().multiplyScalar(0.7)), high * (0.055 + 0.035 * random()), Math.max(0.03, from.thick * 0.5), 3, from.born);
        for (const spot of [2, 4, 6, 8]) tuftList.push({at: end[spot].at, born: end[spot].born});
      }
    }
  }
  for (let number = 0; number < 10; number += 1) {
    const round = number / 10 * TAU + random() * 0.4, pointList = [];
    for (let step = 0; step <= 12; step += 1) { const share = step / 12, bent = round + Math.sin(share * 3 + number) * 0.3, far = high * (0.03 + share * (0.13 + 0.05 * random())); pointList.push({at: V(Math.cos(bent) * far, high * 0.055 * (1 - share) ** 2.4 - 0.2, Math.sin(bent) * far), thick: high * 0.026 * (1 - share) + 0.08, born: 0}); }
    boughList.push({pointList, level: 1, seed: random()});
  }

  return {boughList, tuftList, crown};
}

// `opens`: [the moment the first leaf comes, how long it takes until the last one does]. Returns {meshList}
export function buildOak(air, light, {x, y = 0, z, turn = 0, high = 34, seed = 3, leaf = 0.036, perTuft = 9, opens = [0, 6], tones = [0x3f7a22, 0x8aa632]}) {
  const {boughList, tuftList, crown} = growOak(seed, high), c = Math.cos(turn), s = Math.sin(turn), random = buildRandom(seed + 9), geometry = buildWoodGeometry(boughList);
  const setSpot = ({at, born}, off, size, drop) => {
    const outward = at.clone().sub(crown).normalize(), way = Math.atan2(outward.x, outward.z) + (random() - 0.5) * 2.4, ax = at.x + (random() - 0.5) * off, ay = at.y + (random() - 0.5) * off - drop, az = at.z + (random() - 0.5) * off;
    return {x: x + ax * c + az * s, y: y + ay, z: z - ax * s + az * c, size: high * size * (0.7 + 0.6 * random()), turn: -way - turn, way: opens[0] + opens[1] * Math.min(1, born * 0.8 + 0.25 * random()), seed: random(), tone: random()};
  };
  const wood = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, stand: {value: new THREE.Vector4(x, y, z, turn)}, flip: {value: flip}, size: {value: high / 10}}, side: THREE.DoubleSide,
      vertexShader: `uniform vec4 stand; uniform float flip; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() { float c = cos(stand.w), s = sin(stand.w); vec3 p = position, n = normal; vWorld = stand.xyz + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); vNormal_ = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); vWorld.y *= flip; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip, size; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 there = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - there), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n;
          // bark in thick plates with deep cracks; both halves of the way round are alike, so no seam is seen
          vec2 at = vec2(abs(vMore.y - 0.5) * vMore.w * 0.9, vMore.x / size); float bent = at.x + 0.5 * noise2(vec2(at.x * 1.2, at.y * 1.1)), crack = pow(abs(sin(bent * 5.0)), 0.5) * smoothstep(0.02, 0.22, abs(fract(at.y * 0.9 + 1.7 * noise2(vec2(floor(bent * 1.6), 3.0)) + 0.3 * noise2(at * 3.0)) - 0.5)), grain = crack * 0.7 + 0.3 * noise2(at * vec2(8.0, 5.0)); vec3 own = mix(vec3(0.13, 0.10, 0.07), vec3(0.56, 0.46, 0.34), grain);
          own = mix(own, vec3(0.26, 0.34, 0.12), smoothstep(0.50, 0.72, noise2(at * vec2(0.8, 0.6) + 3.0) + 0.15 * n.y) * 0.6); n = normalize(n + 0.25 * vec3(noise2(at * 6.0) - 0.5, 0.0, noise2(at * 6.0 + 5.0) - 0.5)); vec3 sun = sunAt(there); float edge = pow(1.0 - abs(dot(n, view)), 3.0);
          gl_FragColor = vec4(intoAir(lightIt(own, n, sun * smoothstep(-0.1, 0.5, dot(n, sunWay))) + sun * own * edge * 0.7, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
  const leafList = tuftList.flatMap((tuft) => Array.from({length: perTuft}, () => setSpot(tuft, high * 0.035, leaf, 0))), acornList = tuftList.filter(() => random() < 0.10).map((tuft) => setSpot(tuft, high * 0.02, leaf * 0.34, high * 0.008));
  const leaves = buildPlants(air, LEAF, leafList, light, {isFine: false, tones, growing: 3, opening: [0.5, 3.5], world: FIELD}), acorns = buildPlants(air, ACORN, acornList, light, {tones, growing: 4, opening: [0.5, 3.5], world: FIELD});

  return {meshList: [...wood, ...leaves.meshList, ...acorns.meshList], spotList: leafList};
}
