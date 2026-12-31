// The old plum tree of Ink River: a short black trunk that leans, boughs that break off at a corner and go on another way, straight young shoots, and round blossoms that sit on the
// bare wood. The brush draws it from the root to the tips (`setDrawn`), then the blossoms open and answer the pitches of the song.
import * as THREE from "three";
import {buildFlowers} from "./inkpaper-flowers.js";
import {AIR, NOISE} from "./inkpaper-land.js";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildRandom} from "./song.js";

const TAU = Math.PI * 2;

// The tree in its own measure, its foot at (0, 0, 0). `level`: 0 the trunk, 1 a bough, 2 a branch, 3 a shoot. Returns {boughList, spotList}, a spot for each blossom: {at, born}
function growPlum(seed, {high, lean}) {
  const random = buildRandom(seed), boughList = [], spotList = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grow = (from, way, long, thick, level, born, corners) => {
    const steps = [22, 26, 16, 8][level], pointList = [], at = from.clone(), heading = way.clone().normalize(), breakList = Array.from({length: corners}, (_, number) => Math.round(steps * (number + 0.6 + 0.5 * random()) / (corners + 0.4)));
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps, knot = breakList.some((one) => Math.abs(one - number) < 1) ? 1.22 : 1;
      pointList.push({at: at.clone(), thick: thick * (1 - share * [0.86, 0.80, 0.82, 0.80][level]) * knot, born: born + share * [0.28, 0.34, 0.24, 0.10][level]});
      if (breakList.includes(number)) {
        // a corner: the old tip died and a side bud took over
        const round = random() * TAU, side = V(Math.cos(round), 0.55 * random() + 0.1, Math.sin(round) * 0.6);
        heading.addScaledVector(side, 0.75 + 0.5 * random()).normalize();
      } else heading.add(V(random() - 0.5, random() - 0.44, random() - 0.5).multiplyScalar([0.16, 0.34, 0.32, 0.06][level])).normalize();
      at.addScaledVector(heading, long / steps);
    }
    boughList.push({pointList, level, seed: random()});

    return pointList;
  };
  const setBlossoms = (pointList, count, from) => {
    for (let number = 0; number < count; number += 1) {
      const place = pointList[Math.min(pointList.length - 1, Math.round((from + (1 - from) * random()) * (pointList.length - 1)))], round = random() * TAU;
      spotList.push({at: place.at.clone().add(V(Math.cos(round) * place.thick, Math.sin(round) * place.thick, Math.abs(place.thick) * 0.8)), born: place.born});
    }
  };

  const trunk = grow(V(0, -0.4, 0), V(lean, 1, 0.05), high * 0.80, 0.56, 0, 0, 3);
  for (let bough = 0; bough < 7; bough += 1) {
    const start = trunk[Math.min(trunk.length - 1, 6 + Math.round(bough * 2.6))], round = bough % 2 ? 0.25 + 0.5 * random() : Math.PI - 0.25 - 0.5 * random(), main = grow(start.at, V(Math.cos(round) * 1.25, 0.35 + 0.55 * random(), Math.sin(round * 2) * 0.55), high * (0.68 - bough * 0.055), Math.max(0.09, start.thick * 0.66), 1, start.born, 3);
    setBlossoms(main, 5, 0.35);
    for (let branch = 0; branch < 5; branch += 1) {
      const from = main[6 + branch * 4], side = branch % 2 ? 1 : -1, arm = grow(from.at, V(Math.cos(round) * 0.6 + side * 0.45, 0.55 + 0.8 * random(), 0.8 * (random() - 0.5)), high * (0.26 + 0.08 * random()), from.thick * 0.55, 2, from.born, 2);
      setBlossoms(arm, 5, 0.15);
      // young shoots go straight up
      for (let shoot = 0; shoot < 2; shoot += 1) {
        const place = arm[5 + shoot * 6], young = grow(place.at, V(0.35 * (random() - 0.5) + side * 0.12, 1, 0.3 * (random() - 0.5)), high * (0.10 + 0.13 * random()), Math.max(0.022, place.thick * 0.5), 3, place.born, 0);
        setBlossoms(young, 2, 0.1);
      }
    }
  }
  for (let number = 0; number < 6; number += 1) {
    const round = number / 6 * TAU + random() * 0.5, pointList = [];
    for (let step = 0; step <= 10; step += 1) { const share = step / 10, bent = round + Math.sin(share * 3 + number) * 0.3, far = 0.25 + share * 1.7; pointList.push({at: V(Math.cos(bent) * far, 0.50 * (1 - share) ** 2.2 - 0.14 * share, Math.sin(bent) * far), thick: 0.30 * (1 - share) + 0.02, born: 0}); }
    boughList.push({pointList, level: 2, seed: random()});
  }

  return {boughList, spotList};
}

// `opens`: [the moment the first blossom begins to open, how long it takes until the last one begins]. Returns {meshList, setLevels, setDrawn, spotList}
export function buildPlum(air, light, {x, y = 0, z, turn = 0, high = 9, lean = 0.45, seed = 7, blossom = 0.26, opens = [0, 8], isFine = false}) {
  const {boughList, spotList: placeList} = growPlum(seed, {high, lean}), c = Math.cos(turn), s = Math.sin(turn), random = buildRandom(seed + 3), drawn = {value: 1}, geometry = buildWoodGeometry(boughList);
  const spotList = placeList.map(({at, born}) => ({x: x + at.x * c + at.z * s, y: y + at.y, z: z - at.x * s + at.z * c, size: blossom * (0.70 + 0.55 * random()), turn: (random() - 0.5) * 1.4, way: opens[0] + opens[1] * Math.min(1, born * 0.8 + 0.3 * random()), seed: random(), tone: random()}));
  const wood = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, drawnWood: drawn, stand: {value: new THREE.Vector4(x, y, z, turn)}, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `uniform vec4 stand; uniform float flip; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() { float c = cos(stand.w), s = sin(stand.w); vec3 p = position, n = normal; vWorld = stand.xyz + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); vNormal_ = vec3(n.x * c + n.z * s, n.y * flip, -n.x * s + n.z * c); vWorld.y *= flip; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} uniform float flip, drawnWood; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() {
          vec2 at = vec2(abs(vMore.y - 0.5) * vMore.w * 2.0, vMore.x); if (vWorld.y * flip < -0.03 || vMore.z + 0.03 * noise2(at * 6.0) > drawnWood * 1.10) discard;
          vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n; vec3 up_ = n * vec3(1.0, flip, 1.0);
          // a wet black stroke on the side away from the light, and a dry brush on the other that leaves the paper bare in long scratches
          float side_ = 0.5 + 0.5 * dot(up_, normalize(vec3(-0.45, 0.75, 0.50))), scratch = noise2(at * vec2(5.5, 1.1)) * 0.6 + noise2(at * vec2(15.0, 2.6)) * 0.4, scale = noise2(at * vec2(2.6, 3.4) + 7.0), rim = pow(1.0 - abs(dot(n, view)), 2.5);
          float d = mix(1.55, 0.20 + 1.35 * smoothstep(0.38, 0.62, scratch * 0.75 + scale * 0.30), smoothstep(0.42, 0.95, side_)) + 0.7 * rim;
          gl_FragColor = vec4(intoAir(inked(d, at * 0.9), vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
  const blossoms = buildFlowers(air, "plum", spotList, light, {isFine, tones: [0xf0508a, 0xff8a5a], growing: 4, opening: [1.5, 7]});

  return {meshList: [...wood, ...blossoms.meshList], setLevels: blossoms.setLevels, setDrawn(share) { drawn.value = share; }, spotList};
}
