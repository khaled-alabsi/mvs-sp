// What grows and stands in each land: plants that bend in the wind of the steps and lie trodden behind the town, walls that
// break where it has passed, real crowns of leaves, pines, drifts, a stream, mile posts, fences, dunes and boats.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp} from "./song.js";

const {PI, sin, cos, exp, abs, floor, max, min, sqrt} = Math;

// One colour for all points of a piece, so pieces of several colours join into one mesh
function tint(geometry, colour, spread = 0, random = Math.random) {
  const piece = geometry.index ? geometry.toNonIndexed() : geometry;
  const list = new Float32Array(piece.attributes.position.count * 3);
  const shade = new THREE.Color(colour);
  const one = new THREE.Color();
  for (let face = 0; face < piece.attributes.position.count; face += 3) {
    one.copy(shade).offsetHSL((random() - 0.5) * spread * 0.2, 0, (random() - 0.5) * spread);
    for (let corner = 0; corner < 3; corner += 1) list.set([one.r, one.g, one.b], (face + corner) * 3);
  }
  piece.setAttribute("color", new THREE.BufferAttribute(list, 3));
  piece.deleteAttribute("uv");
  return piece;
}

// A tuft of bent blades; with `ear` each stalk carries a head of grain
function buildTuft(random, {blades, tall, wide, spread, colour, tip, ear}) {
  const pieceList = [];
  for (let blade = 0; blade < blades; blade += 1) {
    const height = tall * (0.6 + random() * 0.6);
    const [x, z] = [(random() - 0.5) * spread, (random() - 0.5) * spread];
    const turn = random() * PI * 2;
    const bend = height * (0.12 + random() * 0.4);
    const [ax, az] = [cos(turn), sin(turn)];
    const point = (share, side) => [x + ax * bend * share * share - az * side * wide * (1 - share * 0.8), height * share, z + az * bend * share * share + ax * side * wide * (1 - share * 0.8)];
    const list = [];
    for (let part = 0; part < 3; part += 1) {
      const [a, b] = [part / 3, (part + 1) / 3];
      list.push(...point(a, -1), ...point(a, 1), ...point(b, 1), ...point(a, -1), ...point(b, 1), ...point(b, -1));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    geometry.computeVertexNormals();
    pieceList.push(tint(geometry, random() < 0.5 ? colour : tip, 0.12, random));
    if (ear) {
      const [px, py, pz] = point(1, 0);
      const head = new THREE.SphereGeometry(0.035, 4, 5).scale(1, 3.4, 1).translate(px, py + 0.1, pz);
      head.computeVertexNormals();
      pieceList.push(tint(head, ear, 0.1, random));
    }
  }
  return mergeGeometries(pieceList);
}

// A broadleaf tree: a trunk that forks, branches, and many single leaves in loose bunches, with sky between them
function buildTree(random, leafColour) {
  const pieceList = [];
  const up = new THREE.Vector3(0, 1, 0);
  const limb = (from, to, thick) => {
    const way = to.clone().sub(from);
    const geometry = new THREE.CylinderGeometry(thick * 0.55, thick, way.length(), 6);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.clone().normalize()));
    geometry.translate(...from.clone().add(to).multiplyScalar(0.5).toArray());
    pieceList.push(tint(geometry, 0x4d3a2c, 0.1, random));
  };
  const fork = new THREE.Vector3((random() - 0.5) * 0.5, 2.4, (random() - 0.5) * 0.5);
  limb(new THREE.Vector3(0, -0.2, 0), fork, 0.36);
  for (let branch = 0; branch < 7; branch += 1) {
    const turn = (branch / 7) * PI * 2 + random();
    const middle = fork.clone().add(new THREE.Vector3(cos(turn) * (0.8 + random() * 0.6), 0.8 + random() * 1.2, sin(turn) * (0.8 + random() * 0.6)));
    limb(fork, middle, 0.16);
    for (let twig = 0; twig < 2; twig += 1) {
      const end = middle.clone().add(new THREE.Vector3((random() - 0.5) * 1.8, 0.3 + random() * 1.4, (random() - 0.5) * 1.8));
      limb(middle, end, 0.08);
      for (let leaf = 0; leaf < 120; leaf += 1) {
        const out = new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.7, random() - 0.5).normalize().multiplyScalar(random() ** 0.5 * 0.85);
        const geometry = new THREE.CircleGeometry(0.1 + random() * 0.07, 5).scale(1, 0.55, 1).rotateX(random() * 3 - 1.5).rotateY(random() * 6)
          .translate(end.x + out.x, end.y + out.y, end.z + out.z);
        pieceList.push(tint(geometry, leafColour, 0.14, random));
      }
    }
  }
  return mergeGeometries(pieceList);
}

// A pine: skirts of ragged, drooping boughs, the upper side of each white with snow
function buildPine(random) {
  const pieceList = [tint(new THREE.CylinderGeometry(0.08, 0.28, 6.4, 6).translate(0, 3.2, 0), 0x3c2c22, 0.08, random)];
  for (let tier = 0; tier < 11; tier += 1) {
    const share = tier / 11;
    const radius = 2.1 * (1 - share) + 0.35;
    const y = 1.3 + share * 5.6;
    const points = 15;
    for (let point = 0; point < points; point += 1) {
      const [a, b] = [(point / points) * PI * 2 + tier, ((point + 1) / points) * PI * 2 + tier];
      const out = radius * (0.65 + random() * 0.6);
      const middle = (a + b) / 2;
      const tipPoint = [cos(middle) * out, y - 0.35 - random() * 0.25, sin(middle) * out];
      const list = [0, y + 0.55, 0, cos(b) * radius * 0.32, y, sin(b) * radius * 0.32, ...tipPoint,
                    0, y + 0.55, 0, ...tipPoint, cos(a) * radius * 0.32, y, sin(a) * radius * 0.32];
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
      geometry.computeVertexNormals();
      pieceList.push(tint(geometry, random() < 0.34 ? 0xdbe6f4 : 0x24483c, 0.08, random));
    }
  }
  return mergeGeometries(pieceList);
}

// A boat drawn up or riding at anchor: a pointed hull with a rim, thwarts, a mast and a furled sail
function buildBoat(random) {
  const hull = new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, PI / 2, PI / 2);
  const place = hull.attributes.position;
  for (let index = 0; index < place.count; index += 1) {
    const x = place.getX(index);
    place.setXYZ(index, x * 2.3, place.getY(index) * 0.85 * (1 - abs(x) ** 3 * 0.55), place.getZ(index) * 0.8 * (1 - abs(x) ** 2.4));
  }
  hull.computeVertexNormals();
  const pieceList = [tint(hull, 0x7a3c2c, 0.08, random),
                     tint(new THREE.TorusGeometry(1, 0.07, 5, 32).rotateX(PI / 2).scale(2.25, 1, 0.55), 0xd9cdb0, 0.04, random),
                     tint(new THREE.CylinderGeometry(0.05, 0.08, 3.8, 6).translate(0.2, 1.7, 0), 0x5a4030, 0.04, random),
                     tint(new THREE.CylinderGeometry(0.16, 0.12, 1.9, 8).rotateZ(PI / 2 - 0.25).translate(-0.6, 1.5, 0), 0xe6dcc4, 0.1, random)];
  for (const x of [-0.8, 0.3, 1.2]) pieceList.push(tint(new THREE.BoxGeometry(0.22, 0.07, 1.1).translate(x, -0.08, 0), 0x8a6a48, 0.05, random));
  return mergeGeometries(pieceList);
}

// A plant's material: it bends in the wind of the passing town, and lies flat where the town has walked
function buildPlantMaterial(wind, trodden) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.95, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind);
    shader.uniforms.trodden = {value: trodden};
    shader.vertexShader = `uniform float now, gust, headX, force, trodden;\n${shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec3 root = instanceMatrix[3].xyz;
      float near_ = exp(-max(0.0, abs(root.z) - 4.0) / 14.0) * smoothstep(34.0, 0.0, abs(root.x - headX + 30.0) - 40.0);
      float wave = sin(root.x * 0.45 + root.z * 0.3 - now * 5.0);
      float bend = (sin(now * 1.7 + root.x * 0.3 + root.z * 0.21) * 0.07 + (0.16 + wave * 0.2 + gust * 0.35) * near_ * force) * position.y;
      transformed.x -= bend * position.y;
      transformed.z += bend * sign(root.z) * position.y * 0.6;
      float flat_ = trodden * step(root.x, headX - 4.0) * smoothstep(9.0, 6.0, abs(root.z) + sin(root.x * 1.3) * 0.8);
      transformed.x -= flat_ * transformed.y * 0.9;
      transformed.y *= 1.0 - flat_ * 0.86;`)}`;
  };
  return material;
}

export function buildLands(ground, random) {
  const group = new THREE.Group();
  const wind = {now: {value: 0}, gust: {value: 0}, headX: {value: 0}, force: {value: 0}};
  const setList = [];
  // `high`: too tall to stand between the lens and what it looks at
  const add = (lands, geometry, material, {count, span, place, shadow = false, move, high = false}) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    const colour = new THREE.Color();
    const itemList = Array.from({length: count}, (_, index) => {
      const item = {size: 1, turn: random() * PI * 2, lean: 0, flat: 1, light: 1, ...place(index)};
      mesh.setColorAt(index, colour.setScalar(item.light));
      return item;
    });
    setList.push({lands, mesh, itemList, span, move, high});
    group.add(mesh);
  };
  const sideway = (from, to) => (random() < 0.5 ? -1 : 1) * (from + random() ** 1.3 * (to - from));
  const spread = (span, from, to, size, jitter) => () => ({base: random() * span, z: sideway(from, to), size: size + random() * jitter, light: 0.8 + random() * 0.4});

  // 1. Grass, wheat and reeds, thick from the edge of the way out past the camera
  const grass = buildTuft(random, {blades: 18, tall: 0.75, wide: 0.035, spread: 0.9, colour: 0x5d7a34, tip: 0x8c9a48});
  add(["hill", "coast", "sunrise"], grass, buildPlantMaterial(wind, 1), {count: 5200, span: 170, place: spread(170, 4.6, 42, 0.7, 0.9)});
  const wheat = buildTuft(random, {blades: 13, tall: 1.5, wide: 0.022, spread: 0.9, colour: 0xa8883c, tip: 0xc8a855, ear: 0xe0bc62});
  add(["wheat"], wheat, buildPlantMaterial(wind, 1), {count: 16000, span: 170, place: spread(170, 3.6, 72, 0.75, 0.55)});
  const reed = buildTuft(random, {blades: 11, tall: 1.9, wide: 0.04, spread: 0.7, colour: 0x6c6a4c, tip: 0x9a8a62, ear: 0x5c3c2a});
  add(["lake"], reed, buildPlantMaterial(wind, 0), {count: 520, span: 190, place: (index) => ({base: floor(index / 14) * 5.3 + random() * 3, z: (index % 28 < 14 ? 1 : -1) * (9 + ((floor(index / 14) * 7.31) % 1) * 22 + random() * 3), size: 0.6 + random() * 0.8})});
  const bush = mergeGeometries(Array.from({length: 7}, () => buildTuft(random, {blades: 30, tall: 0.55, wide: 0.11, spread: 0.55, colour: 0x2f4a28, tip: 0x466232})
    .translate((random() - 0.5) * 1.7, random() * 0.8, (random() - 0.5) * 0.9)));
  add(["hill", "wheat", "coast", "sunrise"], bush, buildPlantMaterial(wind, 1), {count: 260, span: 190,
      place: (index) => ({base: floor(index / 13) * 9.5 + (index % 13) * 1.15, z: (floor(index / 13) % 2 ? 1 : -1) * (12 + ((floor(index / 13) * 0.618) % 1) * 17), size: 0.9 + random() * 0.5, turn: 0})});

  // 2. Real crowns, pines in the snow
  const solid = () => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.95, side: THREE.DoubleSide});
  for (const [leaf, shift] of [[0x46682c, 0], [0x6a7a2e, 1]]) {
    add(["hill", "wheat", "coast", "sunrise"], buildTree(random, leaf), solid(), {count: 34, span: 300, shadow: true, high: true,
        place: () => ({base: random() * 300 + shift * 7, z: sideway(17, 70), size: 0.9 + random() * 0.8, light: 0.8 + random() * 0.35})});
  }
  add(["snow"], buildPine(random), solid(), {count: 190, span: 300, shadow: true, high: true, place: spread(300, 14, 75, 0.6, 1)});
  // a heap with a ragged foot and a crest off its middle, so none reads as a plate
  const drift = new THREE.SphereGeometry(1, 28, 14, 0, PI * 2, 0, PI / 2);
  const heap = drift.attributes.position;
  for (let index = 0; index < heap.count; index += 1) {
    const [x, y, z] = [heap.getX(index), heap.getY(index), heap.getZ(index)];
    const angle = Math.atan2(z, x);
    const ragged = 1 + sin(angle * 3 + 1) * 0.22 + sin(angle * 7) * 0.12 + sin(x * 5) * sin(z * 4) * 0.15;
    heap.setXYZ(index, x * ragged + y * 0.35, y * y * (1 + sin(x * 3 + z * 2) * 0.35) - 0.04, z * ragged * (1 - y * 0.3));
  }
  drift.computeVertexNormals();
  add(["snow"], drift, new THREE.MeshStandardMaterial({color: 0x93a2c4, roughness: 0.85}), {count: 110, span: 260,
      place: () => ({base: random() * 260, z: sideway(10, 55), size: 1.5 + random() * 4, flat: 0.13 + random() * 0.14, stretch: 2.2, y: -0.25})});
  add(["coast", "sunrise"], drift, new THREE.MeshStandardMaterial({color: 0x9c8050, roughness: 1}), {count: 70, span: 260,
      place: () => ({base: random() * 260, z: -abs(sideway(13, 27)),size: 1.5 + random() * 3.5, flat: 0.18 + random() * 0.2, stretch: 1.9})});

  // 3. Stone walls across the fields, that lie broken where the town has gone through them
  const stone = new THREE.DodecahedronGeometry(0.42, 0).scale(1.25, 0.72, 0.9);
  add(["hill", "wheat", "coast", "city", "snow"], stone, new THREE.MeshStandardMaterial({color: 0x8d877a, roughness: 1, flatShading: true}), {count: 900, span: 184, shadow: true,
      place: (index) => {
        const wall = floor(index / 150);
        const along = index % 150;
        const side = along < 75 ? 1 : -1;
        return {base: wall * (184 / 6) + (random() - 0.5) * 0.2, z: side * (5 + floor((along % 75) / 3) * 0.78 + ((along % 3) % 2) * 0.35), y: 0.2 + (along % 3) * 0.44,
                size: 0.85 + random() * 0.35, turn: PI / 2 + (random() - 0.5) * 0.3, light: 0.75 + random() * 0.45, loose: random(), far: random()};
      },
      move: (dummy, item, x, headX) => {
        const passed = clamp((headX - x - 1) / 4);
        if (passed <= 0 || abs(item.z) > 12 + item.loose * 3) return;
        const fly = passed * (1.5 + item.far * 4);
        dummy.position.set(x + fly * (item.loose - 0.2), ground.height(x + fly, item.z) + 0.18 + sin(passed * PI) * item.loose * 2.2 + item.y * (1 - passed), item.z + fly * (item.far - 0.5));
        dummy.rotation.set(passed * item.loose * 5, item.turn + passed * item.far * 4, passed * item.far * 3);
      }});

  // 4. Mile posts and field fences
  const post = mergeGeometries([tint(new THREE.CylinderGeometry(0.2, 0.3, 1, 8).translate(0, 0.5, 0), 0xbdb6a4, 0.05, random),
                                tint(new THREE.CylinderGeometry(0.23, 0.22, 0.18, 8).translate(0, 0.82, 0), 0x9c3b30, 0.03, random),
                                tint(new THREE.SphereGeometry(0.2, 8, 4, 0, PI * 2, 0, PI / 2).translate(0, 1, 0), 0xbdb6a4, 0.05, random)]);
  add(["hill", "wheat", "coast"], post, solid(), {count: 6, span: 204, shadow: true, place: (index) => ({base: index * 34, z: index % 2 ? 6.6 : -6.6})});
  const fence = mergeGeometries([tint(new THREE.CylinderGeometry(0.07, 0.1, 1.3, 6).translate(0, 0.65, 0), 0x6a4c32, 0.1, random),
                                 tint(new THREE.BoxGeometry(1.7, 0.1, 0.06).translate(0.8, 1.02, 0).rotateZ(0.03), 0x7c5c3c, 0.1, random),
                                 tint(new THREE.BoxGeometry(1.7, 0.09, 0.06).translate(0.8, 0.62, 0).rotateZ(-0.04), 0x70523a, 0.1, random)]);
  add(["hill", "wheat", "snow", "coast", "sunrise", "city"], fence, solid(), {count: 190, span: 200, shadow: true,
      place: (index) => {
        const run = floor(index / 19);
        return {base: run * 20 + (index % 19) * 1.7 * 0.55, z: (run % 2 ? 1 : -1) * (9.5 + (run % 3) * 3.6) + sin(index * 1.7) * 0.15, turn: (random() - 0.5) * 0.08, light: 0.8 + random() * 0.4};
      }});

  // 5. Boats on the shore and on the water
  add(["coast", "sunrise"], buildBoat(random), solid(), {count: 26, span: 280, shadow: true,
      place: (index) => ({base: index * 10.8 + random() * 7, z: -(30 + (index % 4) * 13 + random() * 7), size: 0.9 + random() * 0.6, turn: (random() - 0.5) * 1.6, y: -0.2 + (index % 4 ? 0 : 0.3), floats: true})});

  // 6. Rocks, and the towers of the great city
  const lump = new THREE.IcosahedronGeometry(1.4, 2);
  const lumpPlace = lump.attributes.position;
  for (let index = 0; index < lumpPlace.count; index += 1) {
    const rough = 1 + sin(lumpPlace.getX(index) * 7.1 + lumpPlace.getY(index) * 5.3) * sin(lumpPlace.getZ(index) * 6.7) * 0.34;
    lumpPlace.setXYZ(index, lumpPlace.getX(index) * rough, lumpPlace.getY(index) * rough, lumpPlace.getZ(index) * rough);
  }
  lump.computeVertexNormals();
  add(["snow", "lake", "hill", "coast"], lump, new THREE.MeshStandardMaterial({color: 0x6a6a78, roughness: 1, flatShading: true}), {count: 130, span: 260, shadow: true,
      place: () => ({base: random() * 260, z: sideway(11, 58), size: 0.14 + random() ** 3 * 0.9, flat: 0.5 + random() * 0.5, light: 0.7 + random() * 0.5})});
  const windowCanvas = document.createElement("canvas");
  windowCanvas.width = 64;
  windowCanvas.height = 128;
  const paint = windowCanvas.getContext("2d");
  paint.fillStyle = "#000";
  paint.fillRect(0, 0, 64, 128);
  for (let row = 0; row < 24; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      if (random() < 0.62) continue;
      paint.fillStyle = random() < 0.7 ? "#c8904c" : "#6c9cc0";
      paint.fillRect(column * 8 + 2, row * 5.3 + 2, 3.5, 2.6);
    }
  }
  const windowTexture = new THREE.CanvasTexture(windowCanvas);
  windowTexture.colorSpace = THREE.SRGBColorSpace;
  const tower = mergeGeometries([new THREE.BoxGeometry(1, 0.8, 1).translate(0, 0.4, 0), new THREE.BoxGeometry(0.7, 0.16, 0.7).translate(0.08, 0.88, 0),
                                 new THREE.CylinderGeometry(0.03, 0.14, 0.18, 6).translate(0.05, 1.05, 0)]);
  add(["city"], tower, new THREE.MeshStandardMaterial({color: 0x2c2a40, roughness: 0.7, emissive: 0xffffff, emissiveMap: windowTexture, emissiveIntensity: 1}), {count: 150, span: 400,
      place: () => ({base: random() * 400, z: sideway(34, 140), turn: random() < 0.5 ? 0 : PI / 2, wide: 5 + random() * 9, tall: 9 + random() ** 2 * 42})});

  // 7. A stream that winds beside the way, with stones in it
  const streamGeometry = new THREE.PlaneGeometry(220, 4.2, 110, 4).rotateX(-PI / 2);
  const streamHome = streamGeometry.attributes.position.array.slice();
  const streamMaterial = new THREE.ShaderMaterial({uniforms: {now: wind.now, sky: {value: new THREE.Color()}, shine: {value: new THREE.Color()}}, transparent: true,
    vertexShader: "varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vec4 world = modelMatrix * vec4(position, 1.0); vAt = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float now; uniform vec3 sky, shine; varying vec2 vUv; varying vec3 vAt;
      void main() {
        float flow = sin(vAt.x * 2.3 - now * 4.0 + sin(vAt.z * 3.0) * 2.0) * sin(vAt.x * 0.9 - now * 2.6 + vAt.z * 4.0);
        float bank = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
        vec3 colour = sky * (0.34 + flow * 0.05) + shine * smoothstep(0.88, 1.0, flow) * 0.07;
        gl_FragColor = vec4(colour, smoothstep(0.0, 0.5, bank));
      }`});
  const stream = new THREE.Mesh(streamGeometry, streamMaterial);
  stream.frustumCulled = false;
  group.add(stream);

  const dummy = new THREE.Object3D();
  // `head` is where the first house is, `force` how hard the town runs, `gap` a stretch of x where nothing stands
  const show = (name, centreX, {t = 0, head = -1e4, force = 0, gust = 0, shake = 0, isSea = false, gap = null, bare = false, land, eye = null, aim = null, clearing = null} = {}) => {
    // how near a place is to the line from the lens to what it looks at, seen from above
    const inSight = (x, z) => {
      if (!eye || !aim) return false;
      const [dx, dz] = [aim.x - eye.x, aim.z - eye.z];
      const along = clamp(((x - eye.x) * dx + (z - eye.z) * dz) / (dx * dx + dz * dz || 1));
      return (x - eye.x - dx * along) ** 2 + (z - eye.z - dz * along) ** 2 < 36 || (x - eye.x) ** 2 + (z - eye.z) ** 2 < 170;
    };
    wind.now.value = t;
    wind.gust.value = gust;
    wind.headX.value = head;
    wind.force.value = force;
    stream.visible = !bare && ["hill", "coast"].includes(name) && !gap;
    if (stream.visible) {
      const place = streamGeometry.attributes.position;
      const centre = Math.round(centreX / 8) * 8;
      for (let index = 0; index < place.count; index += 1) {
        const x = streamHome[index * 3] + centre;
        const z = streamHome[index * 3 + 2] + 15.5 + sin(x * 0.07) * 3.5 + sin(x * 0.19) * 1.2;
        place.setXYZ(index, x, ground.height(x, z) + 0.12, z);
      }
      place.needsUpdate = true;
      streamMaterial.uniforms.sky.value.set(land.low);
      streamMaterial.uniforms.shine.value.set(land.disc);
    }
    for (const {lands, mesh, itemList, span, move, high} of setList) {
      mesh.visible = !bare && lands.includes(name);
      if (!mesh.visible) continue;
      itemList.forEach((item, index) => {
        const from = centreX - span / 2;
        const x = from + ((((item.base - from) % span) + span) % span);
        dummy.position.set(x, ground.height(x, item.z) - 0.05 + (item.y ?? 0), item.z);
        dummy.rotation.set(0, item.turn, 0);
        if (item.tall) dummy.scale.set(item.wide, item.tall * (1 + shake * sin(x * 3 + t * 30) * 0.02), item.wide);
        else dummy.scale.set(item.size * (item.stretch ?? 1), item.size * item.flat, item.size);
        if (item.tall && shake) dummy.rotation.z = sin(t * 17 + index) * 0.035 * shake;
        move?.(dummy, item, x, head);
        if (high && inSight(x, item.z)) dummy.scale.setScalar(0);
        // nothing stands so close to the lens that it covers the picture; only low tufts may brush it
        if (eye && (x - eye.x) ** 2 + (item.z - eye.z) ** 2 < (itemList.length > 400 ? 6 : 50)) dummy.scale.setScalar(0);
        // in a clearing the grass stays short and the rest is gone
        if (clearing && (x - clearing[0]) ** 2 + (item.z - clearing[1]) ** 2 < clearing[2] ** 2) dummy.scale.multiplyScalar(itemList.length > 4000 ? 0.34 : 0);
        // nothing grows out of the sea or stands over the gorge, and the stream keeps its bed free
        if ((isSea && item.z < -29 && !item.floats) || (gap && x > gap[0] - 4 && x < gap[1] + 4)) dummy.scale.setScalar(0);
        if (stream.visible && abs(item.z - 15.5 - sin(x * 0.07) * 3.5 - sin(x * 0.19) * 1.2) < 2.4) dummy.scale.setScalar(0);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  return {group, show};
}
