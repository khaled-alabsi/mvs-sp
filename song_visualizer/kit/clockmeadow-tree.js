// The apple tree of Grass in the Clocks: a crooked old trunk that comes up behind the great wheel, goes through between two of its spokes and spreads its boughs before it, full of blossoms
// that are pink outside and white inside, with young leaves between them.
import * as THREE from "three";
import {AIR, NOISE, THROUGH_GLASS} from "./clockmeadow-air.js";
import {MEADOW} from "./clockmeadow-plants.js";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildPlants} from "./plant-sheets.js";
import {buildRandom} from "./song.js";

// A blossom: five round petals like small spoons, pink on their backs, about twenty threads with yellow ends, and two leaves below it
const BLOSSOM = {
  sheets: () => [...Array.from({length: 5}, (_, number) => ({kind: 0, number, own: (number * 0.618) % 1, rows: 7, cols: 6})), ...Array.from({length: 12}, (_, number) => ({kind: 1, number, own: (number * 0.618) % 1, rows: 3, cols: 1})), ...Array.from({length: 3}, (_, number) => ({kind: 2, number, own: (number * 0.618 + 0.3) % 1, rows: 6, cols: 4}))],
  place: `
    uniform float wind;
    vec3 findPlace(float u, float v) {
      float own = aPart.y, number = position.z, shake = wind * 0.05 * sin(time * 2.2 + aOwn.z * 60.0); vec3 axis = normalize(vec3(0.15 + shake, 0.35 + 0.5 * (aOwn.z - 0.5), 1.0)), first = normalize(cross(vec3(0.0, 1.0, 0.0), axis)), second = cross(axis, first);
      if (aPart.x > 1.5) { float turn = number * 2.1 + aOwn.z * 6.0; vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); vec2 at = arc(1.0, 0.7, u) * 0.95 * grown; return axis * (at.x * 0.6 - 0.25) + out_ * at.y + side * v * 0.42 * leafWidth(u, 0.5, 0.6) * 1.5 * grown + axis * 0.14 * abs(v) * grown; }
      if (aPart.x > 0.5) { float turn = number * 2.39996, lean = 0.75 * sqrt((number + 0.5) / 12.0); vec3 out_ = first * cos(turn) + second * sin(turn); return ((axis * cos(lean) + out_ * sin(lean)) * u * 0.36 * open_ + cross(axis, out_) * v * (0.012 + 0.034 * smoothstep(0.75, 0.95, u))) * grown; }
      float turn = number * 1.25664, lean = mix(0.10, 1.10, open_), bend = mix(1.0, -0.10, open_); vec3 out_ = first * cos(turn) + second * sin(turn), side = cross(axis, out_); vec2 at = arc(lean, bend, u) * mix(0.42, 0.64, open_); float t = lean + bend * u; return (axis * at.x + out_ * (0.03 + at.y) + side * v * 0.40 * leafWidth(u, 0.42, 0.30) * 1.35 + (axis * sin(t) - out_ * cos(t)) * 0.13 * v * v * u) * grown;
    }`,
  paint: `
    if (vPart.x < 0.5) { vec3 white = vec3(0.99, 0.95, 0.94), pink = mix(tone, vec3(0.94, 0.42, 0.56), 0.35); own = mix(white, pink, (isBack ? 0.75 : 0.22) * smoothstep(0.1, 0.9, u) + 0.25 * (1.0 - vOpen)); thin = 0.9; shine = vec3(1.0, 0.80, 0.78) * (0.02 + 0.8 * vLevel); }
    else if (vPart.x < 1.5) { own = mix(vec3(0.96, 0.92, 0.80), vec3(0.98, 0.80, 0.22), smoothstep(0.7, 0.85, u)); thin = 0.4; }
    else { float rib = smoothstep(0.12, 0.02, abs(v)); own = mix(vec3(0.26, 0.42, 0.12), vec3(0.54, 0.68, 0.26), u) * (0.85 + 0.3 * own_); own = mix(own, vec3(0.74, 0.80, 0.50), rib * 0.5); thin = 0.7; gloss = 0.25; }`,
};

// `wayList`: the points the trunk goes through, from the root to the place where it forks
function growApple(seed, wayList, reach) {
  const random = buildRandom(seed), V = (x, y, z) => new THREE.Vector3(x, y, z), boughList = [], tipList = [], line = new THREE.CatmullRomCurve3(wayList), LONG = 34;
  const trunk = Array.from({length: LONG + 1}, (_, number) => { const share = number / LONG, at = line.getPointAt(share); return {at, thick: 1.02 - 0.46 * share + 0.55 * Math.exp(-share * 12), born: 0.40 * share}; });
  boughList.push({pointList: trunk, level: 0, seed: random()});
  const grow = (from, way, long, thickAt, level, born, lift) => {
    const steps = [0, 20, 12, 7][level], pointList = [], at = from.clone(), heading = way.clone().normalize(), turn = V(0, 0, 0);
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps; pointList.push({at: at.clone(), thick: thickAt(share), born: born + share * [0, 0.28, 0.18, 0.10][level]});
      turn.add(V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar([0, 0.42, 0.5, 0.5][level])).multiplyScalar(0.66); heading.add(turn); heading.y += lift; heading.normalize(); at.addScaledVector(heading, long / steps);
    }
    boughList.push({pointList, level, seed: random()});

    return pointList;
  };
  const BOUGHS = 9;
  for (let bough = 0; bough < BOUGHS; bough += 1) {
    const share = bough / (BOUGHS - 1), start = trunk[Math.round(LONG * (0.70 + 0.30 * share))], round = bough * 2.39996 + 0.5, main = grow(start.at, V(Math.cos(round), 0.62 + 0.5 * share, Math.sin(round) * 0.75 + 0.18), reach * (0.95 - 0.25 * share) * (0.85 + 0.3 * random()), (s) => 0.40 * (1 - 0.80 * s), 1, start.born, -0.012);
    for (let side = 0; side < 7; side += 1) {
      const number = 5 + Math.round(side * 2.2), place = main[Math.min(number, main.length - 1)], next = main[Math.min(number + 1, main.length - 1)], along = (number + 1 < main.length ? next.at.clone().sub(place.at) : place.at.clone().sub(main[main.length - 2].at)).normalize(), aside = V(-along.z, 0.35, along.x).multiplyScalar(side % 2 ? 1 : -1); aside.y = 0.30;
      const branch = grow(place.at, along.multiplyScalar(0.7).add(aside), reach * (0.42 - side * 0.025) * (0.8 + 0.4 * random()), (s) => Math.max(0.05, place.thick * 0.55) * (1 - 0.7 * s), 2, place.born, 0.02);
      for (let twig = 0; twig < 5; twig += 1) {
        const from = branch[3 + twig * 2], end = grow(from.at, V(random() - 0.5, 0.25 + 0.5 * random(), random() - 0.5), reach * (0.09 + 0.07 * random()), (s) => 0.040 * (1 - 0.6 * s), 3, from.born, 0.03);
        for (const spot of [1, 3, 5, 7]) tipList.push(end[spot]);
      }
    }
  }

  return {boughList, tipList};
}

// `grow`: the second at which the tree begins to grow and the seconds it takes. Its blossoms follow the wood
export function buildApple(air, light, {wayList, reach = 7.5, seed = 5, grow = [0, 8]}) {
  const {boughList, tipList} = growApple(seed, wayList, reach), random = buildRandom(seed + 2), geometry = buildWoodGeometry(boughList, {folds: 0.6, twist: 0.7});
  const wood = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, bloom: light.bloom, flip: {value: flip}, grow: {value: new THREE.Vector2(...grow)}}, side: THREE.DoubleSide,
      vertexShader: "uniform float flip, bloom; uniform vec2 grow; attribute vec3 aOut; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore; void main() { float come = (bloom - grow.x) / grow.y - aMore.z; vWorld = position - aOut * (1.0 - smoothstep(0.0, 0.22, come)); if (come <= 0.0) vWorld = vec3(0.0, -900.0, 0.0); vWorld.y *= flip; vNormal_ = normal; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_GLASS} uniform float flip; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() {
          if (flip < 0.0 && !isInGlass(vWorld)) discard; if (vWorld.y < -800.0) discard; vec3 at = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n;
          // grey bark in small scales, with moss on its upper side and pale rings of lichen
          vec2 q = vec2(abs(vMore.y - 0.5) * vMore.w, vMore.x), bent = q + 0.25 * vec2(noise2(q * vec2(2.0, 1.1)), noise2(q * vec2(2.0, 1.1) + 9.0)), cell = vec2(bent.x * 2.6, bent.y * 2.2 + 0.5 * mod(floor(bent.x * 2.6), 2.0)), in_ = abs(fract(cell) - 0.5); float plate = smoothstep(0.50, 0.34, max(in_.x, in_.y)), grain = noise2(q * vec2(18.0, 7.0)); vec3 own = mix(vec3(0.10, 0.08, 0.07), mix(vec3(0.34, 0.28, 0.23), vec3(0.56, 0.49, 0.42), hash2(floor(cell))), plate * (0.65 + 0.35 * grain));
          own = mix(own, vec3(0.62, 0.66, 0.54), 0.7 * smoothstep(0.64, 0.72, noise2(q * vec2(1.5, 1.2) + 5.0))); own = mix(own, mix(vec3(0.16, 0.28, 0.07), vec3(0.40, 0.52, 0.16), grain), 0.85 * smoothstep(0.45, 0.75, n.y + 0.5 * noise2(q * 1.6) - 0.25)); n = normalize(n + 0.4 * vec3(noise2(q * 5.0) - 0.5, 0.0, noise2(q * 5.0 + 5.0) - 0.5)); gl_FragColor = vec4(intoAir(lightIt(own, n, at), vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
  const blossomList = tipList.flatMap(({at, born}) => [0, 1].map(() => ({x: at.x + (random() - 0.5) * 0.55, y: at.y + (random() - 0.4) * 0.45, z: at.z + (random() - 0.5) * 0.55, size: 0.52 + 0.22 * random(), turn: (random() - 0.5) * 3.4, way: grow[0] + grow[1] * (born + 0.06) + 2.4 * random(), seed: random(), tone: random()})));
  const blossoms = buildPlants(air, BLOSSOM, blossomList, light, {isFine: false, tones: [0xf08aa8, 0xf6b0c0], growing: 2.4, opening: [0.8, 3.4], world: MEADOW});

  return {meshList: [...wood, ...blossoms.meshList], spotList: blossomList, setLevels: blossoms.setLevels};
}
