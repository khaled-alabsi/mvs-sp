// The king of stone: an old, crooked giant grown out of the mountain and its machines. A long skull of cracked rock under a heavy brow, two deep
// round sockets with a small burning point in each, a jaw of iron plates that opens on fire, and a crown of girders and chimneys that grow out of
// his head. A humped back with one shoulder higher, a narrow waist, arms that reach below his knees, thick bent fingers, feet like roots, and a
// hammer as big as a tower. Origin at his feet, his front looks along +z, about 46 units tall.
import * as THREE from "three";
import {BUMP_GLSL, NOISE_GLSL, box, buildIron, drum, rivetRow, weld} from "./forge-common.js";

// Rock with seams of fire that glow from inside and open wider with `heat`
function buildKingRock(colour, uniforms) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness: 0.93, metalness: 0.04, flatShading: true});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 rockSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nrockSpot = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 rockSpot; uniform float heat, beat, now; float rockHigh, rockVein;\n${NOISE_GLSL}\n${BUMP_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float crag = fCloud(rockSpot * 0.85);
        float strata = fNoise(vec3(rockSpot.x * 0.35, (rockSpot.y + rockSpot.x * 0.45) * 2.0 + crag * 2.0, rockSpot.z * 0.35));      // slanted layers
        float fine = fNoise(rockSpot * 5.5);
        rockHigh = crag * 0.55 + strata * 0.22 + fine * 0.07;
        diffuseColor.rgb *= 0.3 + crag * 0.9 + strata * 0.65 + fine * 0.2;
        float crack = abs(fNoise(rockSpot * 0.5) - 0.5) + abs(fNoise(rockSpot * 1.9) - 0.5) * 0.3;
        rockVein = (1.0 - smoothstep(0.008, 0.022 + heat * 0.022, crack)) * smoothstep(0.44, 0.62, fNoise(rockSpot * 0.28 + 4.0));
        diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.03, 0.09, crack)) * 0.6;
        rockHigh -= (1.0 - smoothstep(0.0, 0.09, crack)) * 0.3;`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = fBump(-vViewPosition, normal, rockHigh);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.24, 0.02) * rockVein * heat * (0.75 + beat * 1.6);`);
  };
  material.customProgramCacheKey = () => "king rock";

  return material;
}

// Ridges that run over a piece of rock, the same at the same place, so no seam opens
const ridge = (x, y, z) => 1 - Math.abs(Math.sin(x * 1.7 + Math.sin(y * 1.1 + z * 0.7) * 1.9) * Math.sin(y * 1.3 - z * 1.6 + x * 0.6));

// A crag along a line of places: `stations` are [x, y, z, half width, half depth], from one end to the other. Its skin is broken into ridges and
// flat breaks. `carve(spot)` may move a finished place
function buildCrag(stations, {sides = 26, rings = 9, rough = 0.2, seed = 0, carve = null} = {}) {
  const middle = new THREE.CatmullRomCurve3(stations.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, "centripetal");
  const count = (stations.length - 1) * rings;
  const positionList = [];
  const spot = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const front = new THREE.Vector3();
  const along = stations.at(-1)[1] - stations[0][1];
  for (let ring = 0; ring <= count; ring += 1) {
    const share = ring / count;
    const part = Math.min(stations.length - 2, Math.floor(share * (stations.length - 1)));
    const own = share * (stations.length - 1) - part;
    const wide = THREE.MathUtils.lerp(stations[part][3], stations[part + 1][3], own);
    const deep = THREE.MathUtils.lerp(stations[part][4], stations[part + 1][4], own);
    middle.getPoint(share, centre);
    middle.getTangent(share, tangent);
    if (along < 0) tangent.negate();
    side.set(1, 0, 0).addScaledVector(tangent, -tangent.x).normalize();
    front.crossVectors(side, tangent).normalize();
    for (let number = 0; number <= sides; number += 1) {
      const turn = (number % sides) / sides * Math.PI * 2;
      spot.copy(centre).addScaledVector(side, Math.cos(turn) * wide).addScaledVector(front, Math.sin(turn) * deep);
      const [x, y, z] = [spot.x * 0.62 + seed, spot.y * 0.62, spot.z * 0.62];
      const far = 1 + rough * (ridge(x, y, z) - 0.6) * 1.5 + rough * (ridge(x * 2.7 + 5, y * 2.7, z * 2.7) - 0.6) * 0.7;
      spot.sub(centre).multiplyScalar(Math.max(0.5, far)).add(centre);
      carve?.(spot);
      positionList.push(spot.x, spot.y, spot.z);
    }
  }
  const indexList = [];
  for (let ring = 0; ring < count; ring += 1) {
    for (let number = 0; number < sides; number += 1) {
      const one = ring * (sides + 1) + number;
      const two = one + sides + 1;
      if (along < 0) indexList.push(one, two, one + 1, two, two + 1, one + 1);
      else indexList.push(one, one + 1, two, two, one + 1, two + 1);
    }
  }
  // Close both ends
  for (const [ring, station, turnIt] of [[0, stations[0], along > 0], [count, stations.at(-1), along < 0]]) {
    const hub = positionList.length / 3;
    positionList.push(station[0], station[1], station[2]);
    for (let number = 0; number < sides; number += 1) {
      const one = ring * (sides + 1) + number;
      if (turnIt) indexList.push(hub, one + 1, one);
      else indexList.push(hub, one, one + 1);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  shape.setIndex(indexList);
  shape.computeVertexNormals();

  return shape;
}

// A sharp splinter of rock that stands out along +y
const buildSpur = (long, wide, seed) => buildCrag([[0, 0, 0, wide, wide * 0.7], [wide * 0.2, long * 0.5, 0, wide * 0.55, wide * 0.4], [wide * 0.55, long, 0, 0.05, 0.05]], {sides: 8, rings: 3, rough: 0.25, seed});

// A broken girder of the old works, `long` upwards from its foot
function buildGirder(random, long, thick = 0.9) {
  const torn = [0, 1, 2].map((number) => box(thick * 0.3, 0.6 + random() * 2.4, thick * 0.25, (number - 1) * thick * 0.55, long + 0.4, (number % 2) * 0.4 - 0.2).rotateZ((random() - 0.5) * 0.16));

  return weld([box(thick * 1.6, long, thick * 0.22, 0, long / 2, thick * 0.5), box(thick * 1.6, long, thick * 0.22, 0, long / 2, -thick * 0.5), box(thick * 0.22, long, thick, 0, long / 2, 0), ...torn,
               ...rivetRow([-thick * 0.5, 1, thick * 0.65], [-thick * 0.5, long - 1, thick * 0.65], Math.round(long), 0.13), ...rivetRow([thick * 0.5, 1, thick * 0.65], [thick * 0.5, long - 1, thick * 0.65], Math.round(long), 0.13)]);
}

const buildChimney = (long, wide) => weld([drum(wide * 0.72, wide, long, 12, 0, long / 2, 0), drum(wide * 1.05, wide * 0.95, 0.55, 12, 0, long, 0), drum(wide * 1.02, wide * 1.02, 0.35, 12, 0, long * 0.55, 0)]);

export function buildKing(random) {
  const uniforms = {heat: {value: 0}, beat: {value: 0}, now: {value: 0}};
  const rock = buildKingRock(0x4e4a4a, uniforms);
  const darkRock = buildKingRock(0x2e2a2c, uniforms);
  const iron = buildIron(0x50505a, {rust: 0x6a3418, much: 0.45, roughness: 0.5, metalness: 0.7, grain: 0.7});
  const black = buildIron(0x26252a, {rust: 0x3a2014, much: 0.35, roughness: 0.55, metalness: 0.7, grain: 0.8});
  const rust = buildIron(0x4c3a32, {rust: 0x74361a, much: 0.6, roughness: 0.62, metalness: 0.6, grain: 0.55});
  const ember = new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 1.2, 0.15)});
  const hollow = new THREE.MeshBasicMaterial({color: 0x050202});
  const group = new THREE.Group();

  const node = (parent, x = 0, y = 0, z = 0) => {
    const made = new THREE.Group();
    made.position.set(x, y, z);
    parent.add(made);
    return made;
  };
  const put = (parent, shape, material, x = 0, y = 0, z = 0, turnX = 0, turnY = 0, turnZ = 0) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(turnX, turnY, turnZ);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const crag = (parent, stations, material = rock, options = {}) => put(parent, buildCrag(stations, {seed: random() * 30, ...options}), material);
  const spur = (parent, long, wide, place, turn, material = darkRock) => put(parent, buildSpur(long, wide, random() * 30), material, ...place, ...turn);
  // A pipe or a band that runs over the rock and into it
  const pipe = (parent, placeList, wide, material = iron) => {
    const curve = new THREE.CatmullRomCurve3(placeList.map((place) => new THREE.Vector3(...place)));
    put(parent, new THREE.TubeGeometry(curve, 40, wide, 8), material);
    for (const share of [0.04, 0.5, 0.96]) {
      const collar = put(parent, drum(wide * 1.6, wide * 1.6, wide * 1.3, 10), black);
      collar.position.copy(curve.getPointAt(share));
      collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangentAt(share));
    }
  };
  const studs = (parent, from, to, count, size = 0.3) => put(parent, weld(rivetRow(from, to, count, size)), iron);
  const fireMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 spot; void main() { spot = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float heat, beat, now; varying vec3 spot; ${NOISE_GLSL}
      void main() {
        vec3 p = vec3(spot.x * 0.9, spot.y * 0.6 - now * 3.0, spot.z * 0.9 + now * 0.8);
        float flame = fCloud(p + fNoise(p * 1.8) * 1.4);
        float hot = clamp((flame - 0.45) * 2.8 + 0.3, 0.0, 1.0);
        vec3 colour = mix(vec3(0.06, 0.005, 0.0), vec3(1.1, 0.2, 0.01), smoothstep(0.05, 0.55, hot));
        colour = mix(colour, vec3(2.4, 1.25, 0.3), smoothstep(0.6, 1.0, hot));
        gl_FragColor = vec4(colour * (0.1 + heat * 0.9) * (0.85 + beat * 0.8), 1.0);
      }`,
  });

  // 1. Hips and legs: crooked pillars of rock, knees forward, and feet like roots that stand in the floor
  const body = node(group, 0, 17, 0);
  crag(body, [[0, -2.6, 0, 2.6, 2.2], [0, 0, -0.2, 5.4, 3.6], [0.2, 2.6, -0.4, 3, 2.4]], darkRock);
  pipe(body, [[-5.4, 0.6, 1], [-3, -0.6, 3.6], [0, -1.2, 4], [3, -0.4, 3.6], [5.4, 0.8, 0.8]], 0.55);
  const legList = [-1, 1].map((half) => {
    const hip = node(body, half * 3.8, -0.8, 0);
    crag(hip, [[0, 0.8, -0.4, 3, 2.8], [half * 1.2, -2.8, 0.6, 2.9, 2.9], [half * 2.2, -6, 1.8, 1.8, 1.9], [half * 2.6, -8, 2.4, 2.1, 2.1]]);
    spur(hip, 4, 1.1, [half * 3, -2, 0], [-0.2, 0, -half * 1.7]);
    pipe(hip, [[half * 0.6, 0, -3], [half * 3.4, -3.4, -2], [half * 2.6, -7.6, 0]], 0.45, rust);
    const knee = node(hip, half * 2.6, -8, 2.4);
    crag(knee, [[0, 0.8, 0.2, 2.4, 2.5], [half * 0.2, -1.8, -0.8, 1.7, 1.9], [half * 0.5, -5, -2, 2.4, 2.4], [half * 0.4, -7.4, -2, 2.2, 2.2]], darkRock);
    spur(knee, 3.6, 1.2, [0, 0, 2], [1.15, 0, -half * 0.3], rock);
    put(knee, new THREE.TorusGeometry(2.5, 0.42, 6, 18), rust, half * 0.4, -5.4, -2, Math.PI / 2 - 0.15, 0, 0);
    const foot = node(knee, half * 0.4, -7.4, -2);
    crag(foot, [[0, 1.8, 0, 2.1, 2.1], [0, 0, 0.6, 3.2, 3.4], [0, -0.8, 0.8, 3.4, 3.6]], rock);
    for (const [x, z, far, thick] of [[-4.6, 3.4, 1, 1.15], [-0.6, 6.8, 1.1, 1.4], [3.8, 4.8, 1, 1.1], [4.8, -1, 0.8, 0.95], [-4, -2.6, 0.75, 0.9]]) {
      crag(foot, [[x * 0.25, 0.9, z * 0.25, thick * 1.2, thick], [x * 0.6 * far, 0.35, z * 0.6 * far, thick * 0.8, thick * 0.65], [x * far + (random() - 0.5), -0.75, z * far + (random() - 0.5), 0.2, 0.2]], darkRock,
           {sides: 9, rings: 4, rough: 0.28});
    }
    return {half, hip, knee, foot};
  });

  // 2. A narrow waist: a crooked spine of rock and iron bones, with fire between
  const waist = node(body, 0, 2, 0);
  crag(waist, [[0, -0.6, -1, 2.2, 1.8], [0.5, 1.8, -1.4, 2.1, 1.8], [-0.2, 4.2, -1.2, 2.3, 2], [0, 6, -0.6, 2.6, 2.2]], darkRock, {rough: 0.3});
  for (let number = 0; number < 4; number += 1) {
    put(waist, new THREE.TorusGeometry(2.1, 0.34, 6, 18), iron, 0.25 * Math.sin(number * 2.2), 0.6 + number * 1.3, -1.1, Math.PI / 2 + 0.14 * Math.sin(number * 3), 0.1 * Math.cos(number), 0);
  }
  put(waist, new THREE.SphereGeometry(1.15, 14, 10), ember, 0.1, 2.6, -0.2);
  for (const half of [-1, 1]) pipe(waist, [[half * 4.6, -1.4, 0], [half * 3.4, 2, 1.4], [half * 4.8, 6, 0.6], [half * 3, 8.6, 1.8]], 0.4);

  // 3. The chest, leaning forward under a great hump, one side higher than the other
  const chest = node(waist, 0, 4.8, 0);
  crag(chest, [[0, 0, -0.6, 3.2, 2.8], [0, 3, 0, 6, 4], [0.4, 6.4, -0.4, 8.6, 4.8], [0.2, 9.2, -1.6, 7.4, 4.6], [-0.6, 11.4, -3, 3.4, 3]], rock, {sides: 34, rough: 0.17});
  crag(chest, [[0, 4.4, -3.6, 4, 2.6], [-1.2, 8, -5.6, 5.6, 3.8], [-2.4, 10.4, -5.8, 4, 3], [-3, 12, -5, 1, 1]], darkRock, {rough: 0.26});       // the hump
  for (const [x, y, z, long, turnZ, turnX] of [[-5.6, 9.6, -5.6, 4.4, 0.9, -0.5], [-3.4, 10.8, -6.6, 4.6, 0.45, -0.9], [2.4, 9, -5.6, 3.4, -0.6, -0.9], [0, 7, -7.8, 4.6, 0.1, -1.4], [-3.6, 5, -6.4, 3.6, 0.8, -1.3]]) {
    spur(chest, long, 1.3, [x, y, z], [turnX, 0, turnZ]);
  }
  // Iron ribs run round the rock and into it, with rivet heads, and the fire of his chest shows between them
  put(chest, new THREE.SphereGeometry(2.3, 20, 14).scale(1, 1.25, 0.6), fireMaterial, 0, 4.2, 3.1);
  for (let number = 0; number < 4; number += 1) {
    const y = 1.6 + number * 1.75;
    const wide = 4.4 + number * 0.85;
    for (const half of [-1, 1]) {
      pipe(chest, [[half * wide * 1.1, y + 1.4, -1], [half * wide * 0.82, y + 0.5, 3.4], [half * 2.2, y - 0.4, 4.9], [half * 0.5, y - 0.9, 4.4]], 0.36 - number * 0.02, number % 2 ? rust : iron);
    }
  }
  pipe(chest, [[-5.4, 1, -2], [-9.4, 6, 0], [-7.6, 10.6, -3], [-3.6, 11, -7.4]], 0.6, rust);
  pipe(chest, [[5.2, 1, -2], [9, 5.4, -1.4], [6, 9.6, -5.6], [1.6, 8.6, -8]], 0.55);
  studs(chest, [-6.4, 8.4, 3.4], [-2.6, 9.6, 3.6], 6);
  studs(chest, [6.6, 7.6, 3.2], [3.4, 2.4, 3.8], 7);

  // 4. The neck reaches forward and the head hangs out in front of the hump, clear of the shoulders
  const neck = node(chest, 0, 9, 2.2);
  crag(neck, [[0, -1.4, -1.6, 3.6, 3], [0, 2.2, 0.6, 2.2, 2], [0, 5.4, 2.6, 2.3, 2]], darkRock, {rough: 0.24});
  for (const half of [-1, 1]) pipe(neck, [[half * 3.8, -1.2, -0.6], [half * 2.8, 3, 1.4], [half * 1.6, 6, 3.2]], 0.3, black);
  const head = node(neck, 0, 6.4, 3.8);
  head.scale.setScalar(1.3);
  // The skull: narrow at the chin, wide at the cheekbones, the brow far forward, long and low behind. The sockets are dug deep into its face
  const sockets = [[-1.55, 2.5], [1.55, 2.5]];
  const carve = (spot) => {
    if (spot.z < 0.6) return;
    for (const [x, y] of sockets) {
      const far = Math.hypot(spot.x - x, spot.y - y);
      if (far < 1.45) spot.z -= 2.5 * (1 - (far / 1.45) ** 2) ** 0.5;
    }
  };
  crag(head, [[0, 0.4, 0.8, 1.5, 1.6], [0, 1.4, 0.5, 2.6, 2.4], [0, 2.6, 0.2, 3.3, 2.9], [0, 3.8, -0.1, 3.1, 3], [0, 5, -0.9, 2.6, 2.9], [0.3, 6.2, -1.8, 1.2, 1.6]], rock,
       {sides: 56, rings: 14, rough: 0.07, carve});
  for (const [index, [x, y]] of sockets.entries()) {
    const half = Math.sign(x);
    put(head, new THREE.SphereGeometry(1.15, 18, 14).scale(1, 0.95, 0.45), hollow, x, y, 1.3);
    put(head, new THREE.SphereGeometry(0.24, 10, 8), ember, x * 0.96, y - 0.08, 1.85);
    // the brow: a heavy ridge of rock over each socket, crooked, one lower than the other
    crag(head, [[half * 0.2, 3.3 + index * 0.1, 2.7, 0.55, 0.6], [half * 1.7, 4 - index * 0.25, 3.1, 0.75, 0.9], [half * 3.3, 3.1 - index * 0.2, 1.8, 0.45, 0.55]], darkRock, {sides: 10, rings: 5, rough: 0.3});
    // broken cheekbones
    crag(head, [[half * 3.3, 2.9, 0.6, 0.5, 0.7], [half * 2.9, 1.2 + index * 0.3, 2.2, 0.75, 0.7], [half * 1.7, 0.8 + index * 0.2, 2.5, 0.3, 0.3]], rock, {sides: 10, rings: 5, rough: 0.34});
    spur(head, 2 + index, 0.6, [half * 3.1, 2.4, -0.6], [-0.7, 0, -half * 1.5]);
    put(head, drum(0.85, 0.85, 0.6, 14).rotateZ(Math.PI / 2), black, half * 3.2, 1.5, -0.6);
  }
  crag(head, [[0, 3.5, 2.8, 0.55, 0.5], [0.1, 2.3, 3, 0.32, 0.4], [0.2, 1.3, 2.9, 0.62, 0.5]], darkRock, {sides: 9, rings: 4, rough: 0.22});      // what is left of a nose
  // The mouth: fire deep behind a jaw of iron plates that hangs on two hinges and swings open
  put(head, new THREE.SphereGeometry(1.55, 18, 12).scale(1.05, 0.6, 0.75), fireMaterial, 0, 0.15, 1.15);
  for (let number = 0; number < 6; number += 1) {                  // jagged iron along the upper lip, short and dark
    const x = -1.75 + number * 0.7;
    put(head, new THREE.ConeGeometry(0.2 + random() * 0.14, 0.45 + random() * 0.55, 4).rotateX(Math.PI), black, x, 0.48, 2.55 - Math.abs(x) * 0.36, 0, random(), (random() - 0.5) * 0.3);
  }
  const jaw = node(head, 0, 1.1, -0.2);
  const plate = (from, to, y, high, out) => new THREE.CylinderGeometry(out, out * 0.82, high, 14, 1, true, from, to - from).translate(0, y, 0.3);
  put(jaw, weld([plate(-1.3, -0.46, -1.75, 1.35, 2.9), plate(-0.4, 0.42, -1.9, 1.5, 3.05), plate(0.48, 1.32, -1.7, 1.3, 2.9), plate(-1.1, 1.1, -2.95, 0.8, 2.5),
                 ...[-1.15, -0.43, 0.45, 1.18].map((turn) => box(0.26, 2.1, 0.3, 0, 0, 0, 0.08).rotateY(turn).translate(Math.sin(turn) * 3.02, -1.9, Math.cos(turn) * 3.02 + 0.3)),
                 ...Array.from({length: 9}, (_, number) => new THREE.SphereGeometry(0.17, 7, 5).translate(Math.sin(-1.1 + number * 0.275) * 3.02, -1.25, Math.cos(-1.1 + number * 0.275) * 3.02 + 0.3))]), iron)
    .material.side = THREE.DoubleSide;
  for (let number = 0; number < 5; number += 1) {
    const turn = -0.8 + number * 0.4;
    put(jaw, new THREE.ConeGeometry(0.24, 0.5 + (number % 2) * 0.45, 4), black, Math.sin(turn) * 2.85, -0.95, Math.cos(turn) * 2.85 + 0.3, 0, turn, 0);
  }
  for (const half of [-1, 1]) crag(jaw, [[half * 3, 0, 0, 0.55, 0.7], [half * 2.8, -2.2, 0.6, 0.65, 0.75], [half * 1.4, -3.4, 1.8, 0.4, 0.4]], darkRock, {sides: 9, rings: 4, rough: 0.3});
  // The crown: girders that have grown out of the skull, each at its own angle, and two chimneys that still burn
  for (const [x, y, z, long, lean, back] of [[-2.6, 4.6, -0.2, 5.2, 0.85, 0.05], [-1.6, 5.4, -1.2, 6.6, 0.3, -0.35], [0.5, 5.8, -2, 4.2, -0.05, -0.75], [2.1, 5.2, -0.9, 5.6, -0.55, -0.25], [2.8, 4, 0.2, 3, -1.15, 0.15]]) {
    put(head, buildGirder(random, long, 0.55), rust, x, y, z, back, random() * 0.8, lean);
  }
  for (const [x, y, z, long, wide, lean, back] of [[-0.4, 5.6, -1.4, 4.4, 0.75, 0.14, -0.3], [1.4, 5.2, -2.2, 3, 0.55, -0.3, -0.6]]) {
    const chimney = put(head, buildChimney(long, wide), black, x, y, z, back, 0, lean);
    put(chimney, new THREE.CircleGeometry(wide * 0.6, 14).rotateX(-Math.PI / 2), ember, 0, long + 0.3, 0);
  }

  // 5. Arms that reach below his knees, and hands with thick bent fingers
  const hammer = new THREE.Group();
  const armList = [-1, 1].map((half) => {
    const high = half < 0 ? 8.8 : 6.6;                                  // one shoulder higher
    const shoulder = node(chest, half * 9.4, high, -0.8);
    crag(shoulder, [[-half * 2.4, 0.2, -0.6, 2.6, 2.6], [half * 0.6, 0.8, 0, 3.8, 3.5], [half * 1.6, -2.2, 0, 2.3, 2.3]], rock, {rough: 0.24});
    for (let number = 0; number < 3; number += 1) spur(shoulder, 3.4 - number * 0.6 + (half < 0 ? 1.4 : 0), 1, [half * (2.2 + number * 0.9), 2.6 - number * 0.7, -1.4 + number * 0.3], [-0.35 - number * 0.1, 0, -half * (0.6 + number * 0.4)]);
    put(shoulder, new THREE.TorusGeometry(2.7, 0.45, 6, 22), black, half * 1.2, -0.8, 0, Math.PI / 2, half * 0.35, 0);
    crag(shoulder, [[half * 1.2, -1.6, 0, 1.9, 1.9], [half * 2.2, -5.4, -0.8, 1.6, 1.7], [half * 2.6, -10, -0.6, 1.5, 1.6]], darkRock, {rough: 0.26});
    pipe(shoulder, [[0, -0.6, 2.4], [half * 3.4, -4, 1.4], [half * 3, -10, 1]], 0.4);
    const elbow = node(shoulder, half * 2.6, -10.2, -0.6);
    put(elbow, new THREE.SphereGeometry(1.7, 14, 10), black);
    spur(elbow, 3.8, 1.1, [0, 0.2, -1.2], [-2.3, 0, -half * 0.3]);
    crag(elbow, [[0, 0, 0, 1.6, 1.6], [half * 0.5, -3, 0.4, 2, 2.1], [half * 0.4, -7.6, 0.6, 2.9, 2.8], [half * 0.2, -10.6, 0.6, 1.5, 1.5]], rock, {rough: 0.22});
    for (const [y, wide] of [[-4.2, 2.35], [-8.8, 2.55]]) put(elbow, new THREE.TorusGeometry(wide, 0.38, 6, 20), rust, half * 0.45, y, 0.5, Math.PI / 2 + half * 0.16, 0, 0);
    studs(elbow, [half * 3, -5, 1.2], [half * 3, -8.4, 1.2], 5);
    pipe(elbow, [[half * -1.2, 0, 1.4], [half * -0.4, -4, 2.8], [half * -1, -9.6, 2]], 0.34, black);
    const hand = node(elbow, half * 0.2, -11.2, 0.6);
    const fist = node(hand, 0, -0.2, 0);
    crag(fist, [[0, 1.4, -0.6, 1.5, 1.3], [0, -0.6, -1.3, 2.2, 1.3], [0, -2.4, -0.8, 1.9, 1]], rock, {sides: 14, rings: 4});
    // Fingers curl round what the hand holds, each in three knotted joints, down to a blunt claw
    for (let finger = 0; finger < 3; finger += 1) {
      const y = -2 + finger * 1.45;
      crag(fist, [[-1.1, y, -1.6, 0.66, 0.66], [-2.5, y - 0.1, 0.1, 0.55, 0.55], [-2, y - 0.2, 1.7, 0.72, 0.72], [-0.4, y - 0.35, 2.5, 0.48, 0.48], [1.1, y - 0.6, 1.9, 0.1, 0.1]], finger % 2 ? darkRock : rock,
           {sides: 9, rings: 4, rough: 0.18});
      put(fist, new THREE.TorusGeometry(0.66, 0.16, 5, 12), black, -2, y - 0.2, 1.7, 0, 0.75, 0);
    }
    crag(fist, [[1.5, 0.6, -1, 0.8, 0.8], [2.5, -0.2, 0.4, 0.62, 0.62], [1.9, -0.9, 1.9, 0.66, 0.66], [0.4, -1.3, 2.7, 0.1, 0.1]], rock, {sides: 9, rings: 4, rough: 0.18});
    fist.scale.setScalar(1.12);
    if (half > 0) {
      fist.scale.x = -1.12;
      hand.add(hammer);
    }
    return {half, shoulder, elbow, hand};
  });

  // 6. The hammer: its haft runs along +z of the holding hand, its head at the far end
  put(hammer, drum(0.75, 0.95, 26, 10).rotateX(Math.PI / 2), black, 0, -0.2, 8);
  for (const z of [-4.8, -2.6, 3, 13]) put(hammer, new THREE.TorusGeometry(1.05, 0.34, 8, 16), rust, 0, -0.2, z);
  const hammerHead = node(hammer, 0, -0.2, 21);
  // A block of rock caught in iron: its two faces are bound with thick collars
  crag(hammerHead, [[0, -5.6, 0, 3.6, 3.4], [0, -3, 0, 4, 3.9], [0, 0, 0, 3.2, 3.2], [0, 3, 0, 4, 3.9], [0, 5.6, 0, 3.6, 3.4]], darkRock, {rough: 0.13});
  for (const y of [-5.4, 5.4]) put(hammerHead, weld([drum(4.5, 4.5, 1.7, 10, 0, y, 0), ...Array.from({length: 10}, (_, number) => new THREE.SphereGeometry(0.34, 7, 5).translate(Math.sin(number * 0.628 + 0.3) * 4.4, y, Math.cos(number * 0.628 + 0.3) * 4.4))]), iron);
  put(hammerHead, weld([drum(1.5, 1.5, 7.4, 10).rotateX(Math.PI / 2), new THREE.TorusGeometry(3.5, 0.5, 6, 24).rotateX(Math.PI / 2)]), rust);
  put(hammerHead, weld([-6.35, 6.35].map((y) => new THREE.TorusGeometry(2.4, 0.28, 6, 30).rotateX(Math.PI / 2).translate(0, y, 0))), new THREE.MeshBasicMaterial({color: new THREE.Color(1.8, 0.4, 0.03)}));

  return {
    group, hammerHead, head, chest, uniforms,
    hands: armList.map(({hand}) => hand),
    // `swing`: 0 the hammer raised, 1 struck down in front. `rise`: 0 folded down asleep, 1 standing. `kneel` at the end.
    pose(t, {swing = 0.3, rise = 1, kneel = 0, beat = 0, heat = 1, roar = 0, turn = 0} = {}) {
      uniforms.now.value = t;
      uniforms.beat.value = beat;
      uniforms.heat.value = heat;
      ember.color.setRGB(3.4, 1.2, 0.15).multiplyScalar(0.06 + heat * (0.9 + beat * 0.8));
      const sag = 1 - rise;
      const breath = Math.sin(t * 1.9) * 0.02;
      body.position.y = 17.4 - sag * 7 - kneel * 4.4 - beat * 0.5;
      body.rotation.set(sag * 0.25 + kneel * 0.06, turn * 0.3, 0);
      for (const {half, hip, knee, foot} of legList) {
        const down = half > 0 ? kneel : 0;
        const bend = sag * 1.1 + beat * 0.05;
        hip.rotation.set(-bend - (half < 0 ? kneel * 1.1 : -kneel * 0.1), 0, half * (0.03 + sag * 0.12));
        knee.rotation.set(bend * 1.8 + (half < 0 ? kneel * 1.2 : down * 1.3), 0, -half * 0.03);
        foot.rotation.x = -bend * 0.8 - down * 0.4;
      }
      waist.rotation.set(0.1 + sag * 0.3 + swing * 0.24 - (1 - swing) * 0.08 + kneel * 0.05 + breath, turn * 0.4, 0);
      chest.rotation.set(0.14 + sag * 0.3 + swing * 0.16 - roar * 0.16, turn * 0.3, -0.04 + (1 - swing) * 0.04);
      neck.rotation.set(-0.22 + sag * 0.7 + kneel * 0.06 - roar * 0.25 - swing * 0.34, -turn * 0.5 + Math.sin(t * 0.7) * 0.07 * (1 - roar), 0.05);
      head.rotation.set(0.06, 0, -0.06);                                  // it sits a little crooked
      jaw.rotation.x = 0.05 + roar * 0.6 + beat * 0.16 * rise;
      const [left, right] = armList;
      // The hammer arm: up and back, then down in front
      right.shoulder.rotation.set(THREE.MathUtils.lerp(-2.4, -0.95, swing) * rise * (1 - kneel) - kneel * 0.6, 0, 0.34 - swing * 0.16 + sag * 0.1);
      right.elbow.rotation.set(THREE.MathUtils.lerp(-1.25, -0.72, swing) * rise * (1 - kneel) - kneel * 0.4, 0, -0.06);
      right.hand.rotation.set(THREE.MathUtils.lerp(-0.25, 0.9, swing) * (1 - kneel) + kneel * 2.3, -0.1, 0);
      left.shoulder.rotation.set(-0.22 * rise - roar * 0.55 - kneel * 0.4 + Math.sin(t * 1.2) * 0.05, 0, -0.22 - roar * 0.55 - sag * 0.15);
      left.elbow.rotation.set(-0.55 * rise - (1 - swing) * 0.3 * (1 - kneel), 0, 0.04);
      left.hand.rotation.set(-0.2, 0.5, 0);
      group.updateMatrixWorld();
    },
  };
}
