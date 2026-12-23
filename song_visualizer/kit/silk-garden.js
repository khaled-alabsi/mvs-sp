// The last three places: a greenhouse in warm rain, a lake at dusk where everything stands twice, and a window with a chair in early light.
import * as THREE from "three";
import {NOISE, ROOM} from "./silk-light.js";
import {buildBent, buildSolid, buildTurned} from "./silk-things.js";

export const GARDEN_FLOOR = -6.5;
export const LAKE_FLOOR = -5.2;
export const WINDOW_FLOOR = -6;
const RAIN = 700;
const RINGS = 12;

// A large leaf: pointed, folded along its midrib, its tip hanging
function buildLeafShape() {
  const geometry = new THREE.PlaneGeometry(2, 1, 24, 40).translate(0, 0.5, 0);
  const spots = geometry.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const side = spots.getX(index);
    const up = spots.getY(index);
    const wide = Math.sin(Math.PI * up ** 0.75) * 0.34 * (1 - 0.06 * Math.abs(Math.sin(up * 40)));
    spots.setXYZ(index, side * wide, up, Math.abs(side) * wide * 0.45 - up * up * 0.35 + Math.sin(up * 18 + Math.abs(side) * 9) * 0.008);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const LEAF = `
  uniform float now; varying vec2 vAt; varying vec3 vPlace, vNormal_, vTint;
  void main() {
    vAt = uv; vTint = instanceColor;
    vec3 own = position;
    float seed = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.11;
    own.z += sin(now * 0.8 + seed) * 0.05 * uv.y * uv.y;
    vec4 world = modelMatrix * instanceMatrix * vec4(own, 1.0);
    vPlace = world.xyz; vNormal_ = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

function buildLeaves(light, random) {
  const spotList = [];
  for (let number = 0; number < 190; number += 1) {
    const side = number % 2 ? 1 : -1;
    const kind = number % 5;
    if (kind < 3) spotList.push([side * (13 + random() * 18), GARDEN_FLOOR - 1 + random() * 9, -20 + random() * 18, 4 + random() * 6, -side * (0.2 + random() * 0.9), random()]);
    else if (kind === 3) spotList.push([(random() - 0.5) * 54, GARDEN_FLOOR - 2 + random() * 3, -22 - random() * 8, 4 + random() * 6, (random() - 0.5) * 1.6, random()]);
    else spotList.push([side * (6 + random() * 22), 13 + random() * 5, -18 + random() * 12, 4 + random() * 4, side * (2.2 + random()), random()]);
  }
  const uniforms = {...light, now: {value: 0}};
  const mesh = new THREE.InstancedMesh(buildLeafShape(), new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, vertexShader: LEAF,
    fragmentShader: `varying vec2 vAt; varying vec3 vPlace, vNormal_, vTint;
      ${NOISE}
      ${ROOM}
      void main() {
        vec3 look = normalize(cameraPosition - vPlace);
        vec3 normal = normalize(vNormal_) * (gl_FrontFacing ? 1.0 : -1.0);
        float side = abs(vAt.x - 0.5) * 2.0;
        float mid = smoothstep(0.05, 0.005, side);
        float veins = smoothstep(0.16, 0.0, abs(fract((vAt.y - side * 0.22) * 9.0) - 0.5) - 0.01) * (1.0 - side * 0.5);
        vec3 base = vTint * (0.7 + 0.6 * cloud(vAt * vec2(9.0, 14.0))) * (1.0 + mid * 1.3 + veins * 0.45);
        vec3 colour = base * (mix(groundColour, skyColour, normal.y * 0.5 + 0.5) * 1.6 + keyColour * max(dot(normal, keyDir), 0.0) * 0.7);
        colour += base * vec3(1.6, 1.4, 0.5) * rimColour * (max(-dot(normal, rimDir), 0.0) + pow(max(dot(-look, rimDir), 0.0), 3.0)) * 0.55;
        vec2 cell = floor(vAt * vec2(18.0, 30.0));
        float drop = step(0.93, chance(cell)) * smoothstep(0.34, 0.15, length(fract(vAt * vec2(18.0, 30.0)) - 0.5));
        colour += roomSeen(reflect(-look, normal), 1.0) * (0.06 + pow(1.0 - max(dot(normal, look), 0.0), 3.0) * 0.5) + (keyColour + fillColour) * drop * 0.35;
        gl_FragColor = vec4(fogged(colour, distance(cameraPosition, vPlace)), 1.0);
      }`,
  }), spotList.length);
  const place = new THREE.Object3D();
  const tint = new THREE.Color();
  spotList.forEach(([x, y, z, size, lean, seed], index) => {
    place.position.set(x, y, z);
    place.rotation.set((seed - 0.5) * 0.9, (seed * 7 % 1 - 0.5) * 1.4, lean);
    place.scale.setScalar(size);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
    mesh.setColorAt(index, tint.set([0x0a2e1c, 0x123814, 0x072624, 0x223a12][index % 4]));
  });
  mesh.frustumCulled = false;
  mesh.uniforms = uniforms;

  return mesh;
}

// The wet glass wall: lamps blurred behind it, drops that run down it, its thin curved ribs
function buildPane() {
  const uniforms = {now: {value: 0}, beat: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(150, 80), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, beat; varying vec2 vAt;
      ${NOISE}
      vec3 behind(vec2 at) {
        vec3 colour = mix(vec3(0.006, 0.03, 0.028), vec3(0.05, 0.022, 0.07), smoothstep(-14.0, 22.0, at.y)) * (0.7 + cloud(at * 0.11) * 0.9);
        colour = mix(colour, vec3(0.008, 0.035, 0.012), smoothstep(0.52, 0.7, cloud(at * 0.24 + 4.0)) * smoothstep(8.0, -6.0, at.y));
        for (int layer = 0; layer < 2; layer++) {
          float size = layer == 0 ? 7.0 : 11.0;
          vec2 cell = floor(at / size + float(layer) * 0.5);
          vec2 middle = (cell - float(layer) * 0.5 + 0.25 + 0.5 * vec2(chance(cell + 1.0), chance(cell + 2.0))) * size;
          float far = length(at - middle) / (1.0 + chance(cell + 7.0) * 1.6);
          vec3 tint = chance(cell + 3.0) < 0.65 ? vec3(1.0, 0.45, 0.12) : chance(cell + 4.0) < 0.5 ? vec3(0.9, 0.16, 0.3) : vec3(0.2, 0.8, 0.5);
          colour += tint * step(0.42, chance(cell + float(layer) * 9.0)) * (exp(-far * far * 0.8) * 0.55 + smoothstep(1.0, 0.8, far) * 0.2) * (0.8 + 0.2 * beat) * smoothstep(20.0, 4.0, at.y);
        }
        return colour;
      }
      void main() {
        vec3 colour = behind(vAt);
        for (int layer = 0; layer < 3; layer++) {
          float size = layer == 0 ? 2.2 : layer == 1 ? 1.1 : 0.55;
          vec2 at = vAt / size;
          float column = floor(at.x);
          float fall = layer == 0 ? now * (0.25 + chance(vec2(column, 1.0)) * 0.9) : 0.0;
          at.y += fall;
          vec2 cell = floor(at);
          vec2 own = fract(at) - vec2(0.5) - (vec2(chance(cell + 11.0), chance(cell + 13.0)) - 0.5) * 0.4;
          float wide = 0.14 + chance(cell + 17.0) * 0.16;
          float far = length(own * vec2(1.0, layer == 0 ? 0.8 : 1.0)) / wide;
          if (chance(cell + float(layer)) > 0.62 && far < 1.0) {
            vec3 lens = behind(vAt - own * size * 9.0);                 // a drop shows the lamps upside down
            colour = lens * 1.5 + vec3(0.25, 0.18, 0.14) * smoothstep(0.35, 0.0, length(own / wide - vec2(-0.3, 0.4)));
            colour *= 1.0 - smoothstep(0.7, 1.0, far) * 0.6;
          }
          if (layer == 0 && chance(vec2(column, 5.0)) > 0.5) colour += vec3(0.035, 0.028, 0.03) * smoothstep(0.1, 0.0, abs(fract(vAt.x / size) - 0.5 + sin(vAt.y * 1.7) * 0.05)) * smoothstep(0.5, 1.0, fract(vAt.y * 0.09 + chance(vec2(column, 6.0))));
        }
        float rib = abs(fract((vAt.x + sign(vAt.x) * pow(max(vAt.y - 10.0, 0.0), 2.0) * 0.06) / 13.0) - 0.5);
        float bar = max(smoothstep(0.484, 0.49, rib), smoothstep(0.35, 0.2, abs(vAt.y - 17.0)));
        colour = mix(colour, vec3(0.012, 0.01, 0.012) + vec3(0.09, 0.05, 0.03) * smoothstep(0.494, 0.499, rib), bar);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  mesh.uniforms = uniforms;

  return mesh;
}

// Rain as short streaks of light; `show(now)` holds them still when `now` stands still
export function buildRain(random) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.copy(new THREE.PlaneGeometry(1, 1));
  geometry.instanceCount = RAIN;
  const spot = new Float32Array(RAIN * 4);
  for (let index = 0; index < RAIN; index += 1) spot.set([(random() - 0.5) * 60, random() * 30, -22 + random() * 34, random()], index * 4);
  geometry.setAttribute("spot", new THREE.InstancedBufferAttribute(spot, 4));
  const uniforms = {now: {value: 0}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 spot; uniform float now; varying vec2 vAt;
      void main() {
        vec3 middle = vec3(spot.x, mod(spot.y - now * (13.0 + spot.w * 6.0), 30.0) - 9.0, spot.z);
        vec4 seen = modelViewMatrix * vec4(middle, 1.0);
        seen.xy += position.xy * vec2(0.035, 0.6 + spot.w * 0.6);
        vAt = position.xy * 2.0;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: "varying vec2 vAt; void main() { gl_FragColor = vec4(vec3(0.5, 0.42, 0.4) * max(1.0 - abs(vAt.x), 0.0) * pow(max(1.0 - abs(vAt.y), 0.0), 0.7) * 0.3, 1.0); }",
  }));
  mesh.frustumCulled = false;
  mesh.show = (now) => { uniforms.now.value = now; };

  return mesh;
}

export function buildGreenhouse(light, random) {
  const group = new THREE.Group();
  const leaves = buildLeaves(light, random);
  const pane = buildPane();
  pane.position.set(0, 14, -34);
  const rain = buildRain(random);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 70).rotateX(-Math.PI / 2), buildSolid(light, {colour: 0x22100c, gloss: 0.1, sharp: 80, mirror: 0.03, grain: 2, scale: 0.5}));
  floor.position.y = GARDEN_FLOOR;
  group.add(leaves, pane, rain, floor);
  // Hanging lamps of warm glass
  const hot = new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 1.8, 0.6)});
  const brass = buildSolid(light, {colour: 0x8a5a24, gloss: 0.9, mirror: 0.4, side: THREE.DoubleSide});
  for (const [x, y, z] of [[-14, 8, -12], [13, 9.5, -15], [-5, 11.5, -22], [20, 5, -8], [6, 12, -24]]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), hot);
    lamp.position.set(x, y, z);
    const hood = buildTurned(brass, [[1.2, 0], [0.95, 0.45], [0.35, 0.8], [0.1, 0.95]], {around: 32, smooth: 16});
    hood.position.set(x, y + 0.15, z);
    group.add(lamp, hood, buildBent(brass, [[x, y + 1, z], [x, y + 6, z], [x, y + 16, z]], 0.04, {along: 6, around: 5}));
  }
  group.show = (now, at, beat) => {
    leaves.uniforms.now.value = at;
    pane.uniforms.now.value = at;
    pane.uniforms.beat.value = beat;
    rain.show(at);
  };

  return group;
}

// The lake: a sheet of dark water over the mirror images, with rings from the bass; far hills, reeds, a low sun
export function buildLake(light, random) {
  const group = new THREE.Group();
  const uniforms = {now: {value: 0}, rings: {value: Array.from({length: RINGS}, () => new THREE.Vector4(0, 0, 100, 0))}};
  const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {...light, ...uniforms}, transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vPlace; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float now; uniform vec4 rings[${RINGS}]; varying vec3 vPlace;
      ${NOISE}
      ${ROOM}
      void main() {
        vec3 look = normalize(cameraPosition - vPlace);
        vec2 slope = vec2(soft(vPlace.xz * vec2(0.3, 1.1) + now * 0.14) - 0.5, soft(vPlace.xz * vec2(0.35, 0.9) - now * 0.11 + 7.0) - 0.5) * 0.05;
        float crest = 0.0;
        for (int i = 0; i < ${RINGS}; i++) {
          vec2 from = vPlace.xz - rings[i].xy;
          float far = length(from), age = rings[i].z;
          float off = far - age * 5.5;
          float wave = sin(off * 3.2) * exp(-off * off * 0.35) * rings[i].w * exp(-age * 0.75);
          slope += from / max(far, 0.1) * wave * 0.16;
          crest += max(wave, 0.0);
        }
        vec3 normal = normalize(vec3(slope.x, 1.0, slope.y));
        float steep = pow(1.0 - clamp(dot(normal, look), 0.0, 1.0), 2.0);
        vec3 back = reflect(-look, normal);
        vec3 colour = roomSeen(back, 1.0) * (0.25 + 0.65 * steep);
        colour += keyColour * pow(max(dot(back, keyDir), 0.0), 60.0) * 0.5 + rimColour * crest * 0.14 + vec3(1.0, 0.5, 0.2) * crest * 0.08;
        float cover = 0.12 + 0.3 * steep + smoothstep(30.0, 110.0, length(vPlace.xz)) * 0.55;
        cover = clamp(cover + min(crest * 0.25, 0.25), 0.0, 1.0);
        gl_FragColor = vec4(fogged(colour, distance(cameraPosition, vPlace)), cover);
      }`,
  }));
  water.position.y = LAKE_FLOOR;
  water.renderOrder = 1;
  group.add(water);
  // Hills in three rows, each paler than the one before it, and their images in the water
  for (const [far, high, colour] of [[210, 30, 0x241030], [150, 17, 0x160a22], [105, 8, 0x0c0614]]) {
    const geometry = new THREE.PlaneGeometry(720, 1, 240, 1);
    const spots = geometry.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const x = spots.getX(index);
      const ridge = high * (0.35 + 0.4 * Math.abs(Math.sin(x * 0.019 + far)) + 0.18 * Math.abs(Math.sin(x * 0.057 + far * 3)) + 0.07 * Math.sin(x * 0.21)) * (0.45 + 0.55 * Math.min(1, Math.abs(x) / 130));
      spots.setY(index, spots.getY(index) > 0 ? ridge : -ridge);
    }
    const hill = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({color: colour, side: THREE.DoubleSide}));
    hill.position.set(0, LAKE_FLOOR, -far);
    group.add(hill);
  }
  const sun = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 0.75, 0.28), transparent: true}));
  sun.position.set(-48, 15, -235);
  const twin = sun.clone();
  twin.position.y = 2 * LAKE_FLOOR - 15;
  group.add(sun, twin);
  const reed = buildSolid(light, {colour: 0x2a1c14, gloss: 0.3});
  for (let number = 0; number < 130; number += 1) {
    const side = number % 2 ? 1 : -1;
    const x = side * (15 + random() * 16 + (number % 3) * 3);
    const z = -26 + random() * 30;
    const tall = 2 + random() * 5;
    const lean = (random() - 0.5) * 1.6;
    for (const half of [1, -1]) group.add(buildBent(reed, [[x, LAKE_FLOOR, z], [x + lean * 0.3, LAKE_FLOOR + half * tall * 0.6, z], [x + lean, LAKE_FLOOR + half * tall, z]], 0.045, {along: 8, around: 4}));
  }
  group.show = (now, at, ringList) => {
    uniforms.now.value = at;
    uniforms.rings.value.forEach((ring, place) => {
      const one = ringList[place];
      if (one) ring.set(one.x, one.z, at - one.t, one.power);
      else ring.set(0, 0, 100, 0);
    });
  };

  return group;
}

// The room of the end: a tall arched window full of early light, its beam, a wooden chair
export const CHAIR_TOP = 0.3;

export function buildWindowRoom(light) {
  const group = new THREE.Group();
  const wall = new THREE.Shape([[-60, WINDOW_FLOOR], [60, WINDOW_FLOOR], [60, 40], [-60, 40]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = new THREE.Path();
  hole.moveTo(-12, -2.5);
  hole.lineTo(1, -2.5);
  hole.lineTo(1, 9);
  hole.absarc(-5.5, 9, 6.5, 0, Math.PI, false);
  hole.lineTo(-12, -2.5);
  wall.holes.push(hole);
  const plaster = buildSolid(light, {colour: 0x32222e, gloss: 0.05, mirror: 0.01, grain: 2, scale: 0.16});
  const back = new THREE.Mesh(new THREE.ShapeGeometry(wall, 48), plaster);
  back.position.z = -14;
  const morning = new THREE.Mesh(new THREE.PlaneGeometry(30, 34), new THREE.ShaderMaterial({
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vAt; ${NOISE}
      void main() {
        vec3 colour = mix(vec3(1.35, 0.55, 0.28), vec3(0.3, 0.34, 0.75), smoothstep(-1.0, 12.0, vAt.y));
        colour = mix(colour, vec3(1.6, 1.0, 0.7), smoothstep(0.45, 0.75, cloud(vAt * vec2(0.12, 0.45))) * 0.6);
        colour += vec3(1.8, 1.2, 0.6) * exp(-length(vAt - vec2(-4.0, 0.0)) * 0.6);
        float roof = -1.2 + 2.2 * cloud(vec2(floor(vAt.x * 0.8) * 3.1, 1.0));
        colour = mix(colour, vec3(0.14, 0.06, 0.12), smoothstep(0.1, -0.1, vAt.y - roof));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  morning.position.set(-5.5, 5, -19);
  const stone = buildSolid(light, {colour: 0x9a7a6a, gloss: 0.2, mirror: 0.1, grain: 2, scale: 0.8});
  const edge = buildBent(stone, [[-12, -2.5, -13.8], [-12, 4, -13.8], [-12, 9, -13.8], [-10, 13.7, -13.8], [-5.5, 15.5, -13.8], [-1, 13.7, -13.8], [1, 9, -13.8], [1, 4, -13.8], [1, -2.5, -13.8]], 0.35, {along: 120, around: 10});
  const sill = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.5, 2), stone);
  sill.position.set(-5.5, -2.7, -13.4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 80).rotateX(-Math.PI / 2), buildSolid(light, {colour: 0x3a1c10, gloss: 0.25, sharp: 30, mirror: 0.07, grain: 1, scale: 0.7}));
  floor.position.y = WINDOW_FLOOR;
  group.add(back, morning, edge, sill, floor);

  // The beam of light from the window down to the floor
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1).translate(0.5, 0.5, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {now: {value: 0}},
    vertexShader: `varying vec2 vAt;
      void main() {
        vAt = position.xy;
        vec3 top = mix(vec3(-12.0, 9.0, -13.5), vec3(1.0, 13.0, -13.5), position.x);
        vec3 bottom = mix(vec3(-5.0, ${WINDOW_FLOOR.toFixed(1)}, 4.0), vec3(13.0, ${WINDOW_FLOOR.toFixed(1)}, 3.0), position.x);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(mix(top, bottom, position.y), 1.0);
      }`,
    fragmentShader: `uniform float now; varying vec2 vAt; ${NOISE}
      void main() {
        float soft_ = smoothstep(0.0, 0.3, vAt.x) * smoothstep(1.0, 0.7, vAt.x) * smoothstep(0.0, 0.15, vAt.y) * smoothstep(1.0, 0.5, vAt.y);
        gl_FragColor = vec4(vec3(1.0, 0.6, 0.3) * soft_ * (0.04 + 0.05 * cloud(vec2(vAt.x * 9.0 + now * 0.02, 1.0))), 1.0);
      }`,
  }));
  beam.frustumCulled = false;
  group.add(beam);

  // A bentwood chair seen from a little to the side; the silks lie over its back
  const wood = buildSolid(light, {colour: 0x6a3210, gloss: 0.8, sharp: 60, mirror: 0.3, grain: 1, scale: 2.5});
  const chair = new THREE.Group();
  for (const side of [-1, 1]) {
    chair.add(buildBent(wood, [[side * 3.5, WINDOW_FLOOR, -1.7], [side * 3.1, -3, -1.3], [side * 3.0, -1.4, -1.2], [side * 3.3, -0.3, -1.3], [side * 3.0, CHAIR_TOP - 0.1, -1.35]], 0.26, {along: 50, around: 12}));
    chair.add(buildBent(wood, [[side * 3.1, WINDOW_FLOOR, 2.6], [side * 2.7, -4.2, 2.1], [side * 2.7, -2.7, 1.9]], 0.24, {along: 24, around: 12}));
  }
  chair.add(buildBent(wood, [[-3.0, CHAIR_TOP - 0.1, -1.35], [-1.6, CHAIR_TOP + 0.05, -1.5], [0, CHAIR_TOP + 0.1, -1.55], [1.6, CHAIR_TOP + 0.05, -1.5], [3.0, CHAIR_TOP - 0.1, -1.35]], 0.3, {along: 40, around: 14}));
  chair.add(buildBent(wood, [[-2.9, -1.5, -1.25], [0, -1.1, -1.5], [2.9, -1.5, -1.25]], 0.16, {along: 30, around: 10}));
  const seat = buildTurned(wood, [[0.01, -0.25], [3.1, -0.25], [3.4, 0], [3.2, 0.22], [2.8, 0.18], [0.01, 0.1]], {around: 56, smooth: 30});
  seat.scale.set(1, 1, 0.72);
  seat.position.set(0, -2.7, 0.6);
  chair.add(seat);
  group.add(chair);
  group.show = (now) => { beam.material.uniforms.now.value = now; };

  return group;
}
