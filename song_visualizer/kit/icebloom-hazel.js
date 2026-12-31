// The witch hazel of Warm Hands, White Winter: many crooked stems that spread like an open fan, bare and with snow on their backs, and on each knot of its twigs a tuft of
// golden ribbons that unroll in the cold. The tufts open from the foot of the tree to its crown and shine with the pitches of the song.
import * as THREE from "three";
import {buildBoth} from "./icebloom-flowers.js";
import {buildWinterPlants} from "./icebloom-plants.js";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildRandom} from "./song.js";

const TAU = Math.PI * 2;

// The tree in its own measure, its foot at (0, 0, 0). Returns {boughList, knotList}, a knot for each tuft: {at, high}
function growHazel(seed, {high, stems}) {
  const random = buildRandom(seed), boughList = [], knotList = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grow = (from, way, long, thick, level, {fall, end}) => {
    const steps = [0, 20, 14, 9][level], pointList = [], at = from.clone(), heading = way.clone().normalize();
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps;
      pointList.push({at: at.clone(), thick: thick * (1 - share * (1 - end)), born: 0});
      // at each knot the wood turns another way, and further out it leans over
      heading.add(V((random() - 0.5), (random() - 0.5) * 0.6, random() - 0.5).multiplyScalar([0, 0.34, 0.46, 0.55][level]));
      heading.y += fall * share;
      heading.normalize();
      at.addScaledVector(heading, long / steps);
    }
    boughList.push({pointList, level, seed: random()});

    return pointList;
  };
  const addKnots = (pointList, first, every) => { for (let number = first; number < pointList.length; number += every) knotList.push({at: pointList[number].at.clone().add(V(0, pointList[number].thick * 0.6, 0)), high: pointList[number].at.y / high}); };

  for (let stem = 0; stem < stems; stem += 1) {
    const round = stem / stems * TAU + (random() - 0.5) * 0.7, long = high * (0.95 + 0.30 * random()), main = grow(V(Math.cos(round) * 0.12, -0.5, Math.sin(round) * 0.12), V(Math.cos(round) * 0.62, 1.0, Math.sin(round) * 0.62), long, 0.17, 1, {fall: -0.05, end: 0.20});
    addKnots(main, 13, 2);
    for (let side = 0; side < 7; side += 1) {
      const place = main[5 + side * 2], aside = round + (side % 2 ? 1 : -1) * (0.5 + 0.8 * random()), bough = grow(place.at, V(Math.cos(aside), 0.55 + 0.4 * random(), Math.sin(aside)), long * (0.44 - side * 0.030), place.thick * 0.55, 2, {fall: -0.04, end: 0.30});
      addKnots(bough, 6, 3);
      for (let twig = 0; twig < 3; twig += 1) {
        const from = bough[4 + twig * 3], out = aside + (twig % 2 ? 1 : -1) * (0.7 + 0.7 * random());
        addKnots(grow(from.at, V(Math.cos(out), 0.35 + 0.5 * random(), Math.sin(out)), 0.9 + 0.8 * random(), Math.max(0.026, from.thick * 0.5), 3, {fall: 0, end: 0.55}), 3, 3);
      }
    }
  }

  return {boughList, knotList};
}

// `opens`: [the moment the first tuft begins to open, how long it takes until the last one begins]. Returns {meshList, setLevels, spotList}; `spotList` says where each tuft sits
export function buildHazel(air, light, {x, y, z, turn = 0, high = 7, stems = 7, seed = 5, tuft = 0.42, opens = [0, 8], isFine = true, tones = [0xf08a1c, 0xf8c040]}) {
  const {boughList, knotList} = growHazel(seed, {high, stems}), c = Math.cos(turn), s = Math.sin(turn), random = buildRandom(seed + 3);
  const spotList = knotList.map(({at, high: share}) => ({x: x + at.x * c + at.z * s, y: y + at.y, z: z - at.x * s + at.z * c, size: tuft * (0.75 + 0.5 * random()), turn: random() * TAU, way: opens[0] + opens[1] * Math.min(1, Math.max(0, share) * 0.8 + 0.25 * random()), seed: random(), tone: random()}));
  const wood = buildBoth(air, buildWoodGeometry(boughList), {uniforms: {stand: {value: new THREE.Vector4(x, y, z, turn)}},
    vertexShader: `uniform vec4 stand; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore;
      void main() {
        float c = cos(stand.w), s = sin(stand.w); vec3 p = position, n = normal;
        vWorld = stand.xyz + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); vNormal_ = vec3(n.x * c + n.z * s, n.y * flip, -n.x * s + n.z * c); vWorld.y *= flip; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `varying vec3 vWorld, vNormal_; varying vec4 vMore;
      void main() {
        vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n;
        // brown skin with rings at the knots; both halves of the way round are alike, so no seam is seen. Snow lies on the back of each bough
        vec2 at = vec2(abs(vMore.y - 0.5) * vMore.w * 2.0, vMore.x); float grain = fbm2(at * vec2(3.0, 5.0)), ring = smoothstep(0.80, 0.96, noise2(vec2(0.5 * at.x, at.y * 7.0))); vec3 up_ = n * vec3(1.0, flip, 1.0);
        float snow = smoothstep(0.12, 0.34, up_.y + (grain - 0.5) * 0.55), rime = 0.40 * smoothstep(0.55, 0.85, noise2(at * 17.0)) * smoothstep(-0.3, 0.6, up_.y), edge = pow(1.0 - max(dot(n, view), 0.0), 3.0);
        vec3 own = mix(vec3(0.125, 0.095, 0.085), vec3(0.34, 0.27, 0.235), grain) * (1.0 - 0.35 * ring); own = mix(own, vec3(0.88, 0.94, 1.0), clamp(snow + rime, 0.0, 1.0)) * (1.0 - 0.30 * sun);
        gl_FragColor = vec4(intoAir(lightIt(own, up_, vWorld) + own * warmColour * glow * 0.16 * (1.0 - snow) + skyLow * edge * 0.25, vWorld), 1.0);
      }`});
  const tufts = buildWinterPlants(air, "hazel", spotList, light, {isFine, tones, growing: 3, opening: [1, 7]});

  return {meshList: [...wood, ...tufts.meshList], setLevels: tufts.setLevels, spotList};
}
