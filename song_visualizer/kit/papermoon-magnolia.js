// The magnolia of Orchard of Paper Moons: several silver stems out of one root that part, lean out and turn upright again, bare of every leaf, with one large cup of a
// blossom on the tip of each twig. The cups open from the crown down and shine with the pitches of the song.
import * as THREE from "three";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildFlowers} from "./papermoon-flowers.js";
import {buildBoth} from "./papermoon-orchard.js";
import {buildRandom} from "./song.js";

const TAU = Math.PI * 2;

// The tree in its own measure, its foot at (0, 0, 0). `level`: 0 the root stock, 1 a stem, 2 a bough, 3 a twig. Returns {boughList, tipList}, a tip for each cup: {at, high}
function growMagnolia(seed, {high, stems}) {
  const random = buildRandom(seed), boughList = [], tipList = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grow = (from, way, long, thick, level, born, {lift, end}) => {
    const steps = [6, 22, 14, 8][level], pointList = [], at = from.clone(), heading = way.clone().normalize(), turn = V(0, 0, 0);
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps;
      pointList.push({at: at.clone(), thick: thick * (1 - share * (1 - end)), born: born + share * 0.25});
      turn.add(V(random() - 0.5, (random() - 0.5) * 0.4, random() - 0.5).multiplyScalar(0.55)).multiplyScalar(0.78);
      heading.addScaledVector(turn, [0.02, 0.16, 0.22, 0.20][level]);
      heading.lerp(V(0, 1, 0), lift * share);                // every twig finds its way back up
      heading.normalize();
      at.addScaledVector(heading, long / steps);
    }
    boughList.push({pointList, level, seed: random()});

    return pointList;
  };
  const addTip = (pointList) => tipList.push({at: pointList[pointList.length - 1].at, high: pointList[pointList.length - 1].at.y / high});

  const stock = grow(V(0, -0.6, 0), V(0.05, 1, 0.02), 1.5, 0.40, 0, 0, {lift: 0, end: 0.9});
  for (let stem = 0; stem < stems; stem += 1) {
    const round = stem / stems * TAU + (random() - 0.5) * 0.5, long = high * (0.92 + 0.22 * random()), main = grow(stock[3 + (stem % 3)].at, V(Math.cos(round), 0.75 + 0.5 * random(), Math.sin(round)), long, 0.235, 1, 0.1, {lift: 0.10, end: 0.16});
    addTip(main);
    for (let side = 0; side < 8; side += 1) {
      const place = main[6 + side * 2], aside = round + (side % 2 ? 1 : -1) * (0.7 + 0.8 * random()), reach = long * (0.40 - side * 0.030);
      const bough = grow(place.at, V(Math.cos(aside), 0.30 + 0.35 * random(), Math.sin(aside)), reach, place.thick * 0.58, 2, place.born, {lift: 0.20, end: 0.30});
      addTip(bough);
      for (let twig = 0; twig < 4; twig += 1) {
        const from = bough[4 + twig * 2 + (twig > 2 ? 1 : 0)], out = aside + (twig % 2 ? 1 : -1) * (0.8 + 0.6 * random());
        addTip(grow(from.at, V(Math.cos(out), 0.35 + 0.4 * random(), Math.sin(out)), 0.75 + 0.75 * random(), Math.max(0.022, from.thick * 0.55), 3, from.born, {lift: 0.40, end: 0.62}));
      }
    }
  }
  // roots that hold on to the hill
  for (let number = 0; number < 7; number += 1) {
    const round = number / 7 * TAU + random() * 0.5, pointList = [];
    for (let step = 0; step <= 10; step += 1) { const share = step / 10, bent = round + Math.sin(share * 3 + number) * 0.25, far = 0.25 + share * 1.9; pointList.push({at: V(Math.cos(bent) * far, 0.55 * (1 - share) ** 2.4 - 0.16 * share, Math.sin(bent) * far), thick: 0.26 * (1 - share) + 0.03, born: 0}); }
    boughList.push({pointList, level: 2, seed: random()});
  }

  return {boughList, tipList};
}

// `opens`: [the moment the first cup begins to open, how long it takes until the last one begins]. Returns {meshList, setLevels, spotList}; `spotList` says where each cup stands
export function buildMagnolia(air, light, {x, y, z, turn = 0, high = 9, stems = 5, seed = 4, cup = 0.62, opens = [0, 8], isFine = true, tones = [0x9a4a9c, 0xc58ac8]}) {
  const {boughList, tipList} = growMagnolia(seed, {high, stems}), c = Math.cos(turn), s = Math.sin(turn), random = buildRandom(seed + 3);
  const spotList = tipList.map(({at, high: share}) => ({x: x + at.x * c + at.z * s, y: y + at.y, z: z - at.x * s + at.z * c, size: cup * (0.78 + 0.44 * random()), turn: random() * TAU, way: opens[0] + opens[1] * Math.min(1, Math.max(0, 1.1 - share) * 1.1 + 0.25 * random()), seed: random(), tone: random()}));
  const wood = buildBoth(air, buildWoodGeometry(boughList), {uniforms: {stand: {value: new THREE.Vector4(x, y, z, turn)}},
    vertexShader: `uniform vec4 stand; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore;
      void main() {
        float c = cos(stand.w), s = sin(stand.w); vec3 p = position, n = normal;
        vWorld = stand.xyz + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); vNormal_ = vec3(n.x * c + n.z * s, n.y * flip, -n.x * s + n.z * c); vWorld.y *= flip; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `varying vec3 vWorld, vNormal_; varying vec4 vMore;
      void main() {
        vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n;
        // smooth silver skin with short cross marks, thin cracks and round patches of pale lichen; both halves of the way round are alike, so no seam is seen
        vec2 at = vec2(abs(vMore.y - 0.5) * vMore.w * 2.2, vMore.x); float mark = smoothstep(0.66, 0.80, noise2(at * vec2(2.2, 9.0))), crack = 1.0 - abs(noise2(at * vec2(4.0, 0.8) + 5.0) * 2.0 - 1.0), lichen = smoothstep(0.58, 0.74, fbm2(at * vec2(1.5, 1.2) + 11.0));
        vec3 own = mix(vec3(0.40, 0.39, 0.42), vec3(0.17, 0.155, 0.17), 0.65 * mark + 0.45 * smoothstep(0.80, 0.98, crack)) * (0.80 + 0.36 * noise2(at * 13.0)); own = mix(own, vec3(0.46, 0.52, 0.44), lichen * 0.55);
        vec3 there = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0); float edge = pow(1.0 - max(dot(n, view), 0.0), 3.0), side = 0.5 + 0.5 * dot(up_, normalize(vec3(0.55, 0.45, 0.70)));
        // round to the eye: one side in the light of the pool and its moons, the other in the blue of the night
        gl_FragColor = vec4(intoAir(lightIt(own, up_, there, 0.55 + 0.5 * smoothstep(1.0, 7.0, there.y)) * mix(0.30, 1.15, side * side) + own * warmColour * glow * 0.20 * side * side + skyLow * edge * 0.30, vWorld), 1.0);
      }`});
  const cups = buildFlowers(air, "magnolia", spotList, light, {isFine, tones, growing: 5, opening: [2, 9]});

  return {meshList: [...wood, ...cups.meshList], setLevels: cups.setLevels, spotList};
}
