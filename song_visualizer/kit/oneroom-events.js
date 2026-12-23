// The three loud events: the walls unfold into a flower of a thousand rooms, one spark sets every ring alight with paint that burns, and
// all of it turns out to be the inside of one colossal guitar in the sky
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {ROOM, buildGlow, chanceOf, rod, buildCanvas, textureOf} from "./oneroom-room.js";
import {RING_COLOURS} from "./oneroom-rings.js";
import {clamp, mix, smooth} from "./song.js";

const NAMES = ["unfold", "spark", "giant"];

// Three loud places apart from one another, 22 beats each; which comes where is chance
export function findEvents(song, pulse, random) {
  const most = Math.max(...song.parts.map((part) => part.level));
  const found = [];
  const timeAt = (beat) => pulse[Math.min(beat, pulse.length - 1)].t;
  for (const share of [0.7, 0.55, 0]) {
    const candidates = [];
    for (let beat = 0; beat + 20 < pulse.length; beat += 2) {
      const [from, to] = [timeAt(beat), timeAt(beat + 20)];
      let sum = 0;
      for (let step = 0; step < 20; step += 1) sum += song.read(song.loudness, mix(from, to, step / 20)) + song.read(song.intensity, mix(from, to, step / 20));
      const level = song.parts.findLast((part) => part.t <= (from + to) / 2)?.level ?? 0;
      if (level >= most * share && to < song.seconds - 14 && from > 20) candidates.push({from, to, score: sum / 40 + level});
    }
    for (const one of candidates.sort((first, second) => second.score - first.score)) {
      if (found.length < 3 && found.every((other) => one.from > other.to + 2.5 || one.to < other.from - 2.5)) found.push(one);
    }
  }
  const names = [...NAMES];
  for (let place = names.length - 1; place > 0; place -= 1) {
    const other = Math.floor(random() * (place + 1));
    [names[place], names[other]] = [names[other], names[place]];
  }
  return found.sort((one, two) => one.from - two.from).map((one, place) => ({from: one.from, to: one.to, name: names[place]}));
}

function paintParts(list) {
  return mergeGeometries(list.map(([geometry, colour, x, y, z, turn = 0]) => {
    const made = (geometry.index ? geometry.toNonIndexed() : geometry).rotateY(turn).translate(x, y, z);
    const tone = new THREE.Color(colour);
    made.setAttribute("color", new THREE.BufferAttribute(new Float32Array(Array.from({length: made.attributes.position.count}, () => tone.toArray()).flat()), 3));
    return made;
  }));
}

const FIRE = `
uniform float time, shown, seed;
uniform vec3 one, two;
varying vec2 spot;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
void main() {
  float n = noise(vec2(spot.x * 70.0 + seed, spot.y * 3.0 - time * 3.5)) * 0.65 + noise(vec2(spot.x * 190.0, spot.y * 7.0 - time * 6.0)) * 0.35;
  float tongue = smoothstep(0.0, 0.3, n - spot.y * 0.85);
  vec3 colour = mix(one, two, smoothstep(0.1, 0.8, spot.y + n * 0.3));
  gl_FragColor = vec4(colour * (0.85 + (1.0 - spot.y) * 0.25), tongue * shown * 0.82 * step(spot.x, shown * 1.05));
  #include <colorspace_fragment>
}`;

// Paint that burns up the walls and leaves a pattern of curls behind
function paintCanvas(seed) {
  const canvas = buildCanvas(1024, 512);
  const context = canvas.getContext("2d");
  context.lineCap = "round";
  for (let number = 0; number < 130; number += 1) {
    let [x, y] = [chanceOf(number, seed) * 1024, 512 - Math.pow(chanceOf(number, seed + 1), 1.6) * 520];
    let heading = -Math.PI / 2 + (chanceOf(number, seed + 2) - 0.5) * 2;
    context.strokeStyle = RING_COLOURS[1 + (number % 7)];
    let wide = 6 + chanceOf(number, seed + 3) * 22;
    const curl = (chanceOf(number, seed + 4) - 0.5) * 0.5;
    for (let step = 0; step < 34; step += 1) {
      const [nx, ny] = [x + Math.cos(heading) * 11, y + Math.sin(heading) * 11];
      context.lineWidth = wide;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(nx, ny);
      context.stroke();
      [x, y, wide] = [nx, ny, wide * 0.93];
      heading += curl * (0.3 + step / 16);
    }
  }
  return canvas;
}

export function buildEvents({scene, room, rings, glow}) {
  const {half} = ROOM;
  const groups = Object.fromEntries(NAMES.map((name) => [name, new THREE.Group()]));
  Object.values(groups).forEach((group) => scene.add(group));

  // ------------------------------------------------ 1. The flower of rooms (also what lives inside the giant guitar)
  const flower = new THREE.Group();
  scene.add(flower);
  // A room is painted with its own light: the shell in shades of one hue, which each room is given. Its window and lamp stay warm.
  const roomShape = paintParts([
    [new THREE.BoxGeometry(9, 0.4, 9), "#4a4a4a", 0, -0.2, 0],
    [new THREE.BoxGeometry(9, 3.4, 0.3), "#f0f0f0", 0, 1.7, -4.4],
    [new THREE.BoxGeometry(0.3, 2.6, 9), "#a0a0a0", -4.4, 1.3, 0],
    [new THREE.BoxGeometry(1.8, 1.5, 0.1), "#202434", 2, 2.2, -4.2],
    [new THREE.CircleGeometry(2.9, 24).rotateX(-Math.PI / 2), "#8c8c8c", 0, 0.02, 0],
  ]);
  // Six instruments, one to a room, large and pale so that each reads against its room's light
  const flat = (radius, deep) => new THREE.CylinderGeometry(radius, radius, deep, 20).rotateX(Math.PI / 2);
  const post = (long, thick = 0.14) => new THREE.CylinderGeometry(thick, thick, long, 8);
  const lay = (long, thick = 0.16) => new THREE.CylinderGeometry(thick, thick, long, 8).rotateZ(Math.PI / 2);
  const INSTRUMENTS = [
    [[flat(1.3, 0.55), "#fff0cc", 0, 1.4, 0], [flat(0.95, 0.56), "#fff0cc", 0, 3.0, 0], [flat(0.42, 0.62), "#3a1c10", 0, 1.9, 0], [new THREE.BoxGeometry(0.42, 2.6, 0.3), "#3a1c10", 0, 4.7, 0], [new THREE.BoxGeometry(0.8, 0.7, 0.34), "#fff0cc", 0, 6.2, 0]],
    [[flat(1.6, 1.3), "#d8302c", 0, 1.7, 0], [flat(1.45, 1.36), "#fff6e4", 0, 1.7, 0], [post(2.6), "#2c2622", -2.2, 1.3, 0], [new THREE.CylinderGeometry(1.1, 1.1, 0.14, 22), "#ffd24a", -2.2, 2.7, 0], [post(2.0), "#2c2622", 2.1, 1.0, 0], [new THREE.CylinderGeometry(0.85, 0.85, 0.7, 20), "#fff6e4", 2.1, 2.2, 0]],
    [[new THREE.BoxGeometry(5.4, 0.7, 1.7), "#241c2c", 0, 2.0, 0], ...Array.from({length: 9}, (_, key) => [new THREE.BoxGeometry(0.48, 0.2, 1.3), "#ffffff", -2.2 + key * 0.55, 2.42, 0.2]), ...[0, 1, 3, 4, 6, 7].map((key) => [new THREE.BoxGeometry(0.3, 0.24, 0.8), "#101010", -1.92 + key * 0.55, 2.52, -0.05]), [post(2), "#241c2c", -2.3, 1, 0], [post(2), "#241c2c", 2.3, 1, 0]],
    [[new THREE.ConeGeometry(1.5, 2.2, 24, 1, true).rotateZ(Math.PI / 2), "#ffd24a", -1.4, 3, 0], [lay(3.6, 0.3), "#ffd24a", 1.2, 3, 0], [new THREE.TorusGeometry(0.9, 0.24, 8, 26), "#ffd24a", 1.2, 2.5, 0], ...[0.6, 1.2, 1.8].map((x) => [post(1.1, 0.18), "#fff0cc", x, 3.5, 0]), [post(2.4), "#2c2622", 1, 1.2, 0]],
    [[post(5, 0.28), "#ffd24a", -1.8, 2.5, 0], [new THREE.CylinderGeometry(0.24, 0.24, 4.6, 8).rotateZ(-0.95), "#ffd24a", 0.2, 3.9, 0], [new THREE.CylinderGeometry(0.3, 0.3, 5.0, 8).rotateZ(0.8), "#ffd24a", 0.2, 1.9, 0], ...Array.from({length: 7}, (_, string) => [post(3.6 - string * 0.4, 0.07), "#ffffff", -1.3 + string * 0.5, 3.0 - string * 0.1, 0])],
    [...["#ff5a5a", "#ffa53c", "#ffe14a", "#6ee06a", "#46d8ff", "#b48cff"].map((colour, bar) => [new THREE.BoxGeometry(0.7, 0.3, 3.4 - bar * 0.34), colour, -2.2 + bar * 0.88, 2.1, 0]), [lay(5.6), "#2c2622", 0, 1.8, 0.8], [lay(5.6), "#2c2622", 0, 1.8, -0.8], [post(1.8), "#2c2622", -2.4, 0.9, 0], [post(1.8), "#2c2622", 2.4, 0.9, 0]],
  ].map(paintParts);
  const lacquer = new THREE.MeshBasicMaterial({vertexColors: true});
  const hueOf = (number) => new THREE.Color().setHSL((number * 0.618) % 1, 0.82, 0.46);
  const cells = [];
  for (let q = -17; q <= 17; q += 1) {
    for (let r = -17; r <= 17; r += 1) {
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (ring === 0 || ring > 17) continue;
      const [x, z] = [(q + r / 2) * 12.6, r * 10.9];
      cells.push({x, z, ring, far: Math.hypot(x, z)});
    }
  }
  const rooms = new THREE.InstancedMesh(roomShape, lacquer, cells.length);
  cells.forEach((cell, number) => rooms.setColorAt(number, hueOf(number)));
  const played = INSTRUMENTS.map((shape) => new THREE.InstancedMesh(shape, lacquer, Math.ceil(cells.length / 6)));
  for (const mesh of [rooms, ...played]) mesh.frustumCulled = false;
  flower.add(rooms, ...played);
  const dummy = new THREE.Object3D();
  // `open` runs from 0 to 1 as the rooms unfold, ring of rooms after ring of rooms, from the middle outwards
  function bloom(open, turn, beat, {cup = 1} = {}) {
    const hop = Math.exp(-(beat % 1) * 5);
    cells.forEach((cell, number) => {
      const own = smooth(0, 1, open * 21 - cell.ring + 1 - chanceOf(number, 61) * 0.6);
      const angle = Math.atan2(cell.x, cell.z);
      // Seven petals: they rise towards their tips, and every room turns its open side to the middle
      const petal = Math.pow(Math.abs(Math.cos(angle * 3.5)), 0.6);
      const lift = cup * Math.pow(cell.far / 100, 2) * (2 + petal * 13) - cup * (1 - petal) * cell.far * 0.02;
      dummy.position.set(cell.x * (0.75 + 0.25 * own), lift - (1 - own) * 3, cell.z * (0.75 + 0.25 * own));
      dummy.rotation.set((1 - own) * -1.5, angle + Math.PI, 0, "YXZ");
      // Small between the petals, so seven of them are seen from above
      const worth = mix(1, smooth(0.25, 0.75, petal), cup * smooth(25, 75, cell.far));
      dummy.scale.setScalar(Math.max(0.001, own * worth));
      dummy.updateMatrix();
      rooms.setMatrixAt(number, dummy.matrix);
      // Its instrument hops on the beat, every other room in turn
      dummy.position.y += hop * 0.8 * ((number + Math.floor(beat)) % 2);
      dummy.rotation.z = Math.sin(turn * 4 + number) * 0.1;
      dummy.scale.setScalar(Math.max(0.001, own * worth * (1 + hop * 0.12)));
      dummy.updateMatrix();
      played[number % 6].setMatrixAt(Math.floor(number / 6), dummy.matrix);
    });
    for (const mesh of [rooms, ...played]) mesh.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------ 2. The spark
  const sparkHead = buildGlow(glow, "#fff2c0", 1.6);
  const tail = Array.from({length: 26}, (_, number) => buildGlow(glow, "#ffa040", 0.9 - number * 0.028));
  const spray = Array.from({length: 50}, (_, number) => buildGlow(glow, RING_COLOURS[1 + (number % 7)], 0.22));
  groups.spark.add(sparkHead, ...tail, ...spray);
  const path = new THREE.CatmullRomCurve3([...[0, 0.2, 0.4, 0.6, 0.8, 1].map((share) => room.cables[1].getPoint(share)), new THREE.Vector3(-0.3, 1.3, 0.4), new THREE.Vector3(0.1, 1.2, 1),
                                           new THREE.Vector3(0.1, 2.2, 1.05), new THREE.Vector3(0.2, 3.3, 0.8), new THREE.Vector3(1.6, 1.4, 1)]);
  const fires = rings.rings.map((ring, number) => {
    const uniforms = {time: {value: 0}, shown: {value: 0}, seed: {value: number * 7}, one: {value: new THREE.Color(RING_COLOURS[number])}, two: {value: new THREE.Color(RING_COLOURS[(number + 3) % 8])}};
    const flame = new THREE.Mesh(new THREE.CylinderGeometry(ring.place.radius * 1.04, ring.place.radius, 1.15, 140, 1, true).translate(0, 0.6, 0),
                                 new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: "varying vec2 spot; void main() { spot = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: FIRE}));
    ring.ring.add(flame);
    flame.visible = false;
    return {flame, uniforms};
  });
  const murals = room.walls.map((wall, number) => {
    const texture = textureOf(paintCanvas(70 + number * 9));
    const mural = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, ROOM.tall).translate(0, ROOM.tall / 2, 0), new THREE.MeshBasicMaterial({map: texture, transparent: true, depthWrite: false, opacity: 0}));
    mural.position.z = 0.012;
    wall.fold.add(mural);
    return {mural, texture};
  });
  function sparkFrame(event, t, u, beat) {
    const run = clamp(u / 0.28);
    const at = path.getPoint(run);
    sparkHead.visible = u < 0.3;
    sparkHead.position.copy(at);
    sparkHead.scale.setScalar(1.4 + Math.sin(t * 40) * 0.4);
    tail.forEach((one, number) => {
      one.visible = u < 0.33;
      one.position.copy(path.getPoint(clamp(run - number * 0.012)));
    });
    spray.forEach((one, number) => {
      const life = (t * (1 + chanceOf(number, 3)) + chanceOf(number, 4)) % 1;
      const source = u < 0.3 ? at : new THREE.Vector3(Math.sin(number * 2.4) * 3, 0.6 + (number % 5) * 0.7, Math.cos(number * 2.4) * 3);
      one.position.set(source.x + Math.sin(number * 5) * life * 1.6, source.y + life * 1.5 - life * life * 2, source.z + Math.cos(number * 3) * life * 1.6);
      one.material.opacity = 1 - life;
    });
    fires.forEach((fire, number) => {
      fire.flame.visible = true;
      fire.uniforms.time.value = t;
      fire.uniforms.shown.value = smooth(0.24 + number * 0.035, 0.34 + number * 0.035, u) * (1 - smooth(0.9, 1, u));
      fire.flame.scale.y = 0.8 + Math.exp(-(beat % 1) * 4) * 0.6;
    });
  }

  // ------------------------------------------------ 3. The colossal guitar
  const outline = (scale) => {
    const points = [[0, -60], [38, -54], [50, -30], [42, -8], [26, 4], [34, 22], [38, 40], [26, 54], [8, 46], [0, 50], [-22, 52], [-36, 36], [-28, 12], [-26, 0], [-44, -14], [-52, -36], [-36, -56]];
    return new THREE.SplineCurve([...points, points[0]].map(([x, y]) => new THREE.Vector2(x * scale, y * scale))).getPoints(160);
  };
  const giant = new THREE.Group();
  giant.position.y = 38;                                           // the true room floats in the wide lower part of the body
  groups.giant.add(giant);
  const grain = buildCanvas(512, 512);
  {
    const context = grain.getContext("2d");
    const burst = context.createRadialGradient(256, 256, 20, 256, 256, 300);
    burst.addColorStop(0, "#f4b648");
    burst.addColorStop(0.6, "#c9602c");
    burst.addColorStop(1, "#5a2430");
    context.fillStyle = burst;
    context.fillRect(0, 0, 512, 512);
    for (let number = 0; number < 130; number += 1) {
      context.fillStyle = `rgba(60,22,6,${0.1 + chanceOf(number, 71) * 0.25})`;
      context.fillRect(number * 4, 0, 1 + chanceOf(number, 72) * 3, 512);
    }
  }
  const burstTexture = textureOf(grain);
  burstTexture.repeat.set(1 / 110, 1 / 125);
  burstTexture.offset.set(0.5, 0.5);
  const wood = new THREE.MeshStandardMaterial({map: burstTexture, roughness: 0.3, color: "#8a6a58", emissive: "#140804"});
  // Seven lit rooms stand inside the wood, round the true one
  const BIG = [[-27, -20], [0, -6], [27, -20], [-25, -45], [25, -45], [-16, 32], [19, 32]];
  const lodgers = BIG.map(([x, y], number) => {
    const lodger = new THREE.Group();
    const tint = hueOf(number + 2);
    const shell = new THREE.Mesh(roomShape, new THREE.MeshBasicMaterial({vertexColors: true, color: tint}));
    const instrument = new THREE.Mesh(INSTRUMENTS[number % 6], lacquer);
    const halo = buildGlow(glow, tint, 19);
    halo.material.opacity = 0.55;
    halo.position.set(0, 2, -5);
    lodger.add(shell, instrument, halo);
    lodger.position.set(x, y, 1);
    lodger.rotation.x = 0.5;
    lodger.scale.setScalar(2.1);
    return {lodger, instrument, halo};
  });
  const rim = new THREE.Shape(outline(1.08));
  rim.holes.push(new THREE.Path(outline(0.96)));
  const sides = new THREE.Mesh(new THREE.ExtrudeGeometry(rim, {depth: 22, bevelThickness: 2, bevelSize: 2, bevelSegments: 2}), wood);
  sides.position.z = -18;
  const back = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(outline(1.02))), wood);
  back.position.z = -18;
  const binding = new THREE.MeshStandardMaterial({color: "#f1e2bc", roughness: 0.4, emissive: "#40351c"});
  const edge = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline(1.08).map((spot) => new THREE.Vector3(spot.x, spot.y, 6))), 300, 1.1, 8, true), binding);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(11, 74, 5), new THREE.MeshStandardMaterial({color: "#3a2416", roughness: 0.4}));
  neck.position.set(0, 86, 2);
  const headstock = new THREE.Mesh(new THREE.BoxGeometry(17, 24, 4), wood);
  headstock.position.set(2, 134, 2);
  headstock.rotation.z = -0.2;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(20, 4, 4), neck.material);
  bridge.position.set(0, -42, 8);
  giant.add(sides, back, edge, neck, headstock, bridge, ...lodgers.map((one) => one.lodger));
  for (let number = 0; number < 14; number += 1) giant.add(rod([-5.6, 56 + number * 4.6, 5], [5.6, 56 + number * 4.6, 5], 0.35, binding));
  const gold = new THREE.MeshStandardMaterial({color: "#ffe7b0", metalness: 0.8, roughness: 0.25, emissive: "#8a5a20"});
  const strings = Array.from({length: 6}, (_, number) => {
    const x = -7 + number * 2.8;
    return Array.from({length: 40}, () => {
      const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.62 - number * 0.05, 0.62 - number * 0.05, 1, 6), gold);
      giant.add(piece);
      return {piece, x};
    });
  });
  const up = new THREE.Vector3(0, 1, 0);
  const pulses = Array.from({length: 24}, (_, number) => buildGlow(glow, RING_COLOURS[1 + (number % 7)], 9));
  giant.add(...pulses);
  function giantFrame(event, t, u, beat, bass) {
    const struck = u > 0.42 ? Math.exp(-(u - 0.42) * 4) : 0;
    const hop = Math.exp(-(beat % 1) * 5);
    lodgers.forEach(({instrument, halo}, number) => {
      instrument.position.y = hop * 0.8 * ((number + Math.floor(beat)) % 2);
      halo.material.opacity = 0.35 + hop * 0.35;
    });
    strings.forEach((pieces, number) => {
      // The strings swing with the bass, one string struck hard besides
      const swing = 0.3 + bass * (5.5 - number * 0.5) + (number === 2 ? struck * 7 : 0);
      const at = (share) => new THREE.Vector3(pieces[0].x + Math.sin(share * Math.PI) * Math.sin(t * 19 + number * 1.7 + share * (number === 2 ? 9 : 3)) * swing, -42 + share * 170, 17);
      pieces.forEach(({piece}, place) => {
        const [one, two] = [at(place / 40), at((place + 1) / 40)];
        piece.position.copy(one).add(two).multiplyScalar(0.5);
        piece.scale.y = one.distanceTo(two);
        piece.quaternion.setFromUnitVectors(up, two.sub(one).normalize());
      });
    });
    pulses.forEach((pulse, number) => {
      const age = (u - 0.42) * (event.to - event.from) - number * 0.09;
      pulse.visible = age > 0;
      const angle = number * 2.39;
      pulse.position.set(-1.4 + Math.sin(angle) * age * 17, -20 + Math.cos(angle) * age * 17, 10);
      pulse.material.opacity = clamp(1 - age / 3.5);
      pulse.scale.setScalar(6 + age * 5);
    });
  }

  // What each event does to the scene at its share `u`, and where its camera stands
  const views = {
    // Down among the rooms: out of the true one, low along the petals, one look over all of it, and home
    unfold: [[0, [0, 9, 19], [0, 1.5, 0]], [0.2, [10, 9, 30], [16, 2, 8]], [0.38, [34, 9, 24], [44, 1, -12]], [0.55, [36, 9, -24], [6, 1, -46]], [0.68, [-4, 10, -42], [-44, 1, -14]], [0.83, [-34, 40, 30], [0, 0, 0]], [1, [0, 13, 20], [0, 2, 0]]],
    spark: [[0, [-6, 4.6, 8], [-0.6, 0.8, 0.5]], [0.24, [4.4, 5.4, 7.6], [0, 1.5, 0.4]], [0.42, [0, 4.6, 13], [0, 2, 0]], [0.6, [10, 6, 8], [0, 1.6, 0]], [0.8, [11, 2.2, -4], [0, 2.2, 0]], [1, [-8, 5, 11], [0, 2.4, 0]]],
    giant: [[0, [0, 8, 26], [0, 3, 0]], [0.2, [24, 20, 90], [0, 14, 0]], [0.4, [0, 46, 340], [0, 65, 0]], [0.6, [-40, 16, 132], [0, 6, 0]], [0.8, [26, 0, 92], [-3, -3, 0]], [1, [0, 9, 22], [0, 2, 0]]],
  };
  // Through the keys on a smooth curve, with no stop at any of them
  function cameraOf(event, u) {
    const keys = views[event.name];
    const place = Math.max(1, keys.findIndex((key) => key[0] >= u));
    const [one, two] = [keys[place - 1], keys[place]];
    const long = two[0] - one[0];
    const s = clamp((u - one[0]) / long);
    const through = (part) => new THREE.Vector3(...[0, 1, 2].map((axis) => {
      const slope = (at) => (at === 0 || at === keys.length - 1 ? 0 : (keys[at + 1][part][axis] - keys[at - 1][part][axis]) / (keys[at + 1][0] - keys[at - 1][0]));
      const [a, b] = [one[part][axis], two[part][axis]];
      return (2 * s ** 3 - 3 * s * s + 1) * a + (s ** 3 - 2 * s * s + s) * long * slope(place - 1) + (3 * s * s - 2 * s ** 3) * b + (s ** 3 - s * s) * long * slope(place);
    }));
    return {position: through(1), look: through(2)};
  }

  function show(event, list, t, {turn, beat, level, bass}) {
    for (const name of NAMES) groups[name].visible = event?.name === name;
    for (const fire of fires) fire.flame.visible = false;
    for (const wall of room.walls) wall.fold.rotation.x = 0;
    flower.visible = false;
    const u = event ? clamp((t - event.from) / (event.to - event.from)) : 0;
    // The paint stays on the walls once the spark has passed
    const spark = list.find((one) => one.name === "spark");
    const painted = spark ? clamp((t - spark.from) / (spark.to - spark.from)) : 0;
    murals.forEach(({mural, texture}) => {
      const rise = smooth(0.32, 0.72, painted);
      mural.visible = rise > 0;
      mural.material.opacity = t > spark?.to ? 0.62 : 0.95;
      texture.repeat.set(1, Math.max(0.001, rise));
      mural.scale.y = Math.max(0.001, rise);
    });
    if (event?.name === "unfold") {
      const fall = smooth(0.04, 0.2, u) * (1 - smooth(0.9, 0.99, u));
      for (const wall of room.walls) wall.fold.rotation.x = -fall * Math.PI * 0.53;
      flower.visible = fall > 0.05;
      flower.scale.setScalar(1);
      flower.position.set(0, level, 0);                              // the rooms open level with the true one
      bloom(smooth(0.1, 0.45, u) * (1 - smooth(0.88, 0.99, u)), turn, beat);
    }
    if (event?.name === "spark") sparkFrame(event, t, u, beat);
    if (event?.name === "giant") {
      const grown = smooth(0.12, 0.3, u) * (1 - smooth(0.86, 0.96, u));
      giant.visible = grown > 0.01;
      giant.position.z = -Math.pow(1 - grown, 1.5) * 420;          // it comes out of the far sky and closes round the room
      giantFrame(event, t, u, beat, bass);
    }
    return event ? {u, camera: cameraOf(event, u)} : null;
  }

  return {show, cameraOf, mix};
}
