// The pine of Two Lighthouses: one old tree that the wind has combed to one side for a hundred years. Its boughs lie in flat layers, needles stand in tufts, and cones sit between them.
import * as THREE from "three";
import {AIR, NOISE} from "./cloudlamps-air.js";
import {THROUGH_FLOOR} from "./cloudlamps-land.js";
import {SHORE} from "./cloudlamps-plants.js";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildPlants} from "./plant-sheets.js";
import {buildRandom} from "./song.js";

// A tuft: needles that leave one short twig to all sides and bend up at their ends
const TUFT = {
  sheets: () => Array.from({length: 26}, (_, number) => ({kind: 1, number, own: (number * 0.618) % 1, rows: 4, cols: 2})),
  place: `
    uniform float wind;
    vec3 findPlace(float u, float v) {
      float own = aPart.y, turn = position.z * 2.39996, rank = sqrt((position.z + 0.5) / 26.0), shake = wind * (0.05 * sin(time * 3.1 + aOwn.z * 60.0) + 0.03 * sin(time * 5.3 + own * 40.0)); vec3 ahead = normalize(vec3(0.10 + shake, 0.45, 1.0)), side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), up_ = cross(side, ahead), out_ = side * cos(turn) + up_ * sin(turn);
      float lean = mix(0.25, 1.25, rank) * mix(0.35, 1.0, open_); vec3 way = normalize(ahead * cos(lean) + out_ * sin(lean)), across = normalize(cross(way, vec3(0.31, 0.90, 0.17))); return (ahead * 0.30 * own + way * u * (0.80 + 0.35 * own) + vec3(0.0, 0.16 * u * u, 0.0) + across * v * 0.020 * (1.0 - 0.75 * u)) * grown;
    }`,
  paint: "own = mix(tone * 0.62, tone * 1.15, u) * (0.80 + 0.40 * own_); own = mix(own, vec3(0.62, 0.66, 0.42), 0.35 * smoothstep(0.75, 1.0, u)); thin = 0.45; gloss = 0.45;",
};

// A cone: an egg of wooden scales that lie in spirals; it opens a little when the light comes
const CONE = {
  sheets: () => [{kind: 0, rows: 14, cols: 12}, ...Array.from({length: 48}, (_, number) => ({kind: 1, number, own: (number * 0.618) % 1, rows: 4, cols: 4}))],
  place: `
    vec3 findPlace(float u, float v) {
      float a = v * 3.14159; vec3 axis = normalize(vec3(0.15, -0.75, 0.65)), first = normalize(cross(axis, vec3(1.0, 0.0, 0.0))), second = cross(axis, first); if (aPart.x < 0.5) return (axis * u * 1.0 + (first * cos(a) + second * sin(a)) * 0.27 * pow(max(sin(3.14159 * (0.06 + 0.92 * u)), 0.0), 0.75)) * grown;
      float share = (position.z + 0.5) / 48.0, turn = position.z * 2.39996, r = 0.27 * pow(max(sin(3.14159 * (0.06 + 0.92 * share)), 0.0), 0.75); vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_), way = normalize(axis * 0.55 + out_ * mix(0.35, 1.05, open_)); return (axis * share * 0.96 + out_ * r * 0.92 + way * u * 0.23 * (1.0 - 0.35 * share) + side * v * 0.115 * (1.0 - 0.45 * share) * smoothstep(1.25, 0.55, u)) * grown;
    }`,
  paint: "own = vPart.x < 0.5 ? vec3(0.18, 0.11, 0.07) : mix(vec3(0.30, 0.18, 0.10), mix(tone, vec3(0.74, 0.60, 0.42), 0.4), smoothstep(0.45, 1.0, u)) * (0.85 + 0.3 * own_); gloss = 0.25; shine = vec3(1.0, 0.62, 0.22) * vLevel * 0.35 * smoothstep(0.5, 1.0, u);",
};

function growPine(seed, high) {
  const random = buildRandom(seed), boughList = [], tuftList = [], V = (x, y, z) => new THREE.Vector3(x, y, z), WIND = V(1, 0.05, 0.22).normalize();
  const grow = (from, way, long, thickAt, level, born, comb) => {
    const steps = [30, 18, 11, 6][level], pointList = [], at = from.clone(), heading = way.clone().normalize(), turn = V(0, 0, 0);
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps; pointList.push({at: at.clone(), thick: thickAt(share), born: born + share * [0.35, 0.30, 0.20, 0.10][level]});
      turn.add(V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar([0.10, 0.26, 0.36, 0.4][level])).multiplyScalar(0.72); heading.add(turn).addScaledVector(WIND, comb); if (level) heading.y *= 0.90; heading.normalize(); at.addScaledVector(heading, long / steps);
    }
    boughList.push({pointList, level, seed: random()});

    return pointList;
  };
  // the trunk rises, then gives way to the wind and ends nearly flat
  const trunk = grow(V(0, -0.5, 0), V(-0.18, 1, 0), high * 1.02, (s) => high * (0.042 * (1 - s) ** 0.8 + 0.006 + 0.030 * Math.exp(-s * 16)), 0, 0, 0.046), BOUGHS = 13;
  for (let bough = 0; bough < BOUGHS; bough += 1) {
    const share = bough / (BOUGHS - 1), start = trunk[Math.round(11 + share * 18)], round = bough * 2.39996 + random() * 0.5, thick = Math.max(high * 0.007, start.thick * 0.62);
    const main = grow(start.at, V(Math.cos(round) * 0.75 + 0.35, 0.40, Math.sin(round)), high * (0.40 - 0.18 * share) * (0.8 + 0.4 * random()), (s) => thick * (1 - 0.82 * s), 1, start.born, 0.10);
    for (let side = 0; side < 8; side += 1) {
      const place = main[4 + Math.round(side * 1.8)], next = main[Math.min(main.length - 1, 5 + Math.round(side * 1.8))], along = next.at.clone().sub(place.at).normalize(), aside = V(-along.z, 0.12, along.x).multiplyScalar(side % 2 ? 1 : -1); aside.y = 0.22;
      const branch = grow(place.at, along.multiplyScalar(0.8).add(aside), high * (0.125 - side * 0.007) * (0.8 + 0.4 * random()), (s) => Math.max(0.035, place.thick * 0.55) * (1 - 0.7 * s), 2, place.born, 0.08);
      for (let twig = 0; twig < 5; twig += 1) {
        const from = branch[2 + twig * 2], end = grow(from.at, V(random() - 0.5, 0.35 + 0.3 * random(), random() - 0.5).addScaledVector(WIND, 0.7), high * (0.026 + 0.020 * random()), (s) => 0.030 * (1 - 0.6 * s), 3, from.born, 0.05);
        for (const spot of [2, 4, 6]) tuftList.push({at: end[spot].at, born: end[spot].born, isTip: spot === 6});
      }
    }
  }
  for (let number = 0; number < 7; number += 1) {
    const round = number / 7 * Math.PI * 2 + random() * 0.5, pointList = [];
    for (let step = 0; step <= 12; step += 1) { const share = step / 12, bent = round + Math.sin(share * 3 + number) * 0.3, far = high * (0.02 + share * (0.13 + 0.06 * random())); pointList.push({at: V(Math.cos(bent) * far, high * 0.05 * (1 - share) ** 2 - 0.30, Math.sin(bent) * far), thick: high * 0.020 * (1 - share) + 0.05, born: 0}); }
    boughList.push({pointList, level: 1, seed: random()});
  }

  return {boughList, tuftList};
}

// `spotList` of what comes back: the cones, for `setLevels`
export function buildPine(air, light, {x, y = 0, z, high = 16, seed = 3, cones = 46, opens = [-30, 4]}) {
  const {boughList, tuftList} = growPine(seed, high), random = buildRandom(seed + 4), geometry = buildWoodGeometry(boughList, {folds: 0.35, twist: 0.5}), size = high / 16;
  const setSpot = ({at, born}, big, spread) => ({x: x + at.x + (random() - 0.5) * spread, y: y + at.y + (random() - 0.4) * spread * 0.6, z: z + at.z + (random() - 0.5) * spread, size: big * size * (0.8 + 0.4 * random()), turn: 1.35 + (random() - 0.5) * 2.6, way: opens[0] + opens[1] * born, seed: random(), tone: random()});
  const wood = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, stand: {value: new THREE.Vector3(x, y, z)}, flip: {value: flip}, size: {value: size}}, side: THREE.DoubleSide,
      vertexShader: "uniform vec3 stand; uniform float flip; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore; void main() { vWorld = (position + stand) * vec3(1.0, flip, 1.0); vNormal_ = normal; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip, size; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 there = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - there), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n;
          // long plates of red brown bark with dark cracks between them, silver where the wind has worn it
          vec2 at = vec2(abs(vMore.y - 0.5) * vMore.w, vMore.x / size), bent = at + 0.20 * vec2(noise2(at * vec2(2.0, 1.1)), noise2(at * vec2(2.0, 1.1) + 9.0)), cell = vec2(bent.x * 3.4, bent.y * 1.3 + 0.5 * mod(floor(bent.x * 3.4), 2.0)), in_ = abs(fract(cell) - 0.5); float plate = smoothstep(0.50, 0.36, max(in_.x, in_.y)), own_ = hash2(floor(cell)), grain = noise2(at * vec2(20.0, 5.0)); vec3 own = mix(vec3(0.09, 0.06, 0.05), mix(vec3(0.38, 0.22, 0.15), vec3(0.58, 0.40, 0.30), own_), plate * (0.65 + 0.35 * grain)); own = mix(own, vec3(0.62, 0.58, 0.54), 0.45 * smoothstep(0.55, 0.75, noise2(at * vec2(0.9, 0.35) + 4.0)));
          n = normalize(n + 0.35 * vec3(noise2(at * 5.0) - 0.5, 0.0, noise2(at * 5.0 + 5.0) - 0.5)); float edge = pow(1.0 - abs(dot(n, view)), 3.0); gl_FragColor = vec4(intoAir(lightIt(own, n, there) + own * edge * 0.6 * (skyLow + lampLight(n, there, 1.0)), vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
  const needleList = tuftList.flatMap((tuft) => [setSpot(tuft, 0.62, 0.18), setSpot(tuft, 0.56, 0.42)]), coneList = tuftList.filter(({isTip}, number) => isTip && number % 2 === 0).filter((_, number, all) => number % Math.max(1, Math.floor(all.length / cones)) === 0).map((tuft) => setSpot(tuft, 0.62, 0.1));
  const needles = buildPlants(air, TUFT, needleList, light, {isFine: false, tones: [0x2f5a3c, 0x5c7c46], growing: 3, opening: [0.5, 3], world: SHORE}), coneMesh = buildPlants(air, CONE, coneList, light, {isFine: false, tones: [0x8a5a34, 0xa87a4c], growing: 3, opening: [1, 6], world: SHORE});

  return {meshList: [...wood, ...needles.meshList, ...coneMesh.meshList], spotList: coneList, setLevels: coneMesh.setLevels};
}
