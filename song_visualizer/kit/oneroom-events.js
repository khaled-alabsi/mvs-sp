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
  const roomShape = paintParts([
    [new THREE.BoxGeometry(9, 0.4, 9), "#8a5a32", 0, -0.2, 0],
    [new THREE.BoxGeometry(9, 3.4, 0.3), "#e8e2d4", 0, 1.7, -4.4],
    [new THREE.BoxGeometry(0.3, 2.4, 9), "#d6cfc0", -4.4, 1.2, 0],
    [new THREE.BoxGeometry(1.8, 1.5, 0.1), "#5f86a8", 1, 2.2, -4.2],
    [new THREE.BoxGeometry(1.4, 0.2, 1.3), "#a87440", 0, 1.2, 0],
    [new THREE.BoxGeometry(1.3, 1.5, 0.2), "#a87440", 0, 2.0, -0.6],
    [new THREE.BoxGeometry(0.16, 1.2, 0.16), "#8a5a32", -0.55, 0.6, 0.5],
    [new THREE.BoxGeometry(0.16, 1.2, 0.16), "#8a5a32", 0.55, 0.6, 0.5],
    [new THREE.ConeGeometry(0.6, 0.7, 10), "#f0c884", -3, 2.9, -3],
    [new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6), "#2c2622", -3, 1.4, -3],
  ]);
  const bandShape = paintParts([
    [new THREE.TorusGeometry(2.6, 0.13, 6, 40).rotateX(Math.PI / 2), "#ffffff", 0, 0, 0],
    ...Array.from({length: 10}, (_, number) => [new THREE.CylinderGeometry(0.12 + (number % 3) * 0.06, 0.2, 0.5 + (number % 4) * 0.3, 8), "#ffffff", Math.sin(number * 0.628) * 2.6, 0.4, Math.cos(number * 0.628) * 2.6]),
  ]);
  const cells = [];
  for (let q = -17; q <= 17; q += 1) {
    for (let r = -17; r <= 17; r += 1) {
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (ring === 0 || ring > 17) continue;
      const [x, z] = [(q + r / 2) * 12.6, r * 10.9];
      cells.push({x, z, ring, far: Math.hypot(x, z)});
    }
  }
  const rooms = new THREE.InstancedMesh(roomShape, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.8}), cells.length);
  const bands = new THREE.InstancedMesh(bandShape, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.35, metalness: 0.5, emissive: "#222222"}), cells.length);
  cells.forEach((cell, number) => bands.setColorAt(number, new THREE.Color(RING_COLOURS[1 + (number % 7)])));
  rooms.frustumCulled = bands.frustumCulled = false;
  flower.add(rooms, bands);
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
      dummy.position.y += 1.6 + hop * 0.7 * ((number + Math.floor(beat)) % 2);
      dummy.rotation.set(Math.sin(turn + cell.ring) * 0.12, turn * (cell.ring % 2 ? 1 : -1) + number, Math.cos(turn + cell.ring) * 0.12);
      dummy.scale.setScalar(Math.max(0.001, own * worth * (1 + hop * 0.08)));
      dummy.updateMatrix();
      bands.setMatrixAt(number, dummy.matrix);
    });
    rooms.instanceMatrix.needsUpdate = bands.instanceMatrix.needsUpdate = true;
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
  const wood = new THREE.MeshStandardMaterial({map: burstTexture, roughness: 0.3, emissive: "#3a1808"});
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
  giant.add(sides, back, edge, neck, headstock, bridge);
  for (let number = 0; number < 14; number += 1) giant.add(rod([-5.6, 56 + number * 4.6, 5], [5.6, 56 + number * 4.6, 5], 0.35, binding));
  const gold = new THREE.MeshStandardMaterial({color: "#ffe7b0", metalness: 0.8, roughness: 0.25, emissive: "#8a5a20"});
  const strings = Array.from({length: 6}, (_, number) => {
    const x = -7 + number * 2.8;
    return Array.from({length: 40}, () => {
      const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.3 - number * 0.03, 0.3 - number * 0.03, 1, 6), gold);
      giant.add(piece);
      return {piece, x};
    });
  });
  const up = new THREE.Vector3(0, 1, 0);
  const pulses = Array.from({length: 24}, (_, number) => buildGlow(glow, RING_COLOURS[1 + (number % 7)], 9));
  giant.add(...pulses);
  function giantFrame(event, t, u, beat) {
    const struck = u > 0.42 ? Math.exp(-(u - 0.42) * 4) : 0;
    strings.forEach((pieces, number) => {
      const swing = (number === 2 ? struck * 7 : 0) + 0.25;
      const at = (share) => new THREE.Vector3(pieces[0].x + Math.sin(share * Math.PI) * Math.sin(t * 23 + number + share * (number === 2 ? 9 : 3)) * swing, -42 + share * 170, 10);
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
    unfold: [[0, [0, 9, 19], [0, 1.5, 0]], [0.22, [6, 17, 26], [0, 0, 0]], [0.45, [0, 120, 40], [0, 0, 0]], [0.62, [-70, 55, 90], [0, 0, 0]], [0.8, [-20, 15, 40], [10, 4, -30]], [1, [0, 13, 20], [0, 2, 0]]],
    spark: [[0, [-3.5, 1.8, 6], [-0.6, 0.5, 0.5]], [0.24, [2.6, 2.6, 4.6], [0, 1.6, 0.4]], [0.42, [0, 4.6, 13], [0, 2, 0]], [0.6, [9, 8, 8], [0, 1.6, 0]], [0.78, [0.2, 15, 1.5], [0, 1, 0]], [1, [-8, 5, 11], [0, 2.4, 0]]],
    giant: [[0, [0, 8, 26], [0, 3, 0]], [0.22, [22, 20, 90], [0, 14, 0]], [0.42, [0, 56, 350], [0, 68, 0]], [0.6, [-140, 45, 300], [0, 64, 0]], [0.8, [-12, 12, 90], [0, 6, 0]], [1, [0, 9, 22], [0, 2, 0]]],
  };
  function cameraOf(event, u) {
    const keys = views[event.name];
    const place = Math.max(1, keys.findIndex((key) => key[0] >= u));
    const [one, two] = [keys[place - 1], keys[place]];
    const share = smooth(one[0], two[0], u);
    return {position: new THREE.Vector3(...one[1]).lerp(new THREE.Vector3(...two[1]), share), look: new THREE.Vector3(...one[2]).lerp(new THREE.Vector3(...two[2]), share)};
  }

  function show(event, list, t, {turn, beat}) {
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
      flower.position.set(0, 0, 0);
      flower.rotation.x = 0;
      bloom(smooth(0.14, 0.62, u) * (1 - smooth(0.88, 0.99, u)), turn, beat);
    }
    if (event?.name === "spark") sparkFrame(event, t, u, beat);
    if (event?.name === "giant") {
      const grown = smooth(0.12, 0.3, u) * (1 - smooth(0.86, 0.96, u));
      giant.visible = grown > 0.01;
      giant.position.z = -Math.pow(1 - grown, 1.5) * 420;          // it comes out of the far sky and closes round the room
      flower.visible = grown > 0.01;
      // The rooms stand inside the body, seen through its open front
      flower.scale.setScalar(Math.max(0.001, 0.8 * grown));
      flower.position.set(0, 9, -9);
      flower.rotation.x = Math.PI * 0.42;                            // floors turned towards us, so each room is seen into
      bloom(0.13 + grown * 0.05, turn, beat, {cup: 0});
      giantFrame(event, t, u, beat);
    }
    return event ? {u, camera: cameraOf(event, u)} : null;
  }

  return {show, mix};
}
