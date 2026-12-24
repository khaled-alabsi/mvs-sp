// "Not for Sale": a jewel beetle runs wild inside a golden machine that puts a price on everything. The machine fights for
// it in six halls, every blow breaks a part for good, every freed thing fills its hall, and at the end the beetle walks out
// with a blank back.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildBody, buildGait} from "../kit/beetle-body.js";
import {buildJackpot, buildSwarm, buildTagStorm} from "../kit/beetle-events.js";
import {buildBigCoin, buildBrokenWheel, buildClaw, buildClimbWheel, buildDust, buildFlyers, buildHangingRail, buildHeap, buildHopper, buildSnare, buildStamp, buildWreckage, CLIMB, HEAP, heapHeight} from "../kit/beetle-fight.js";
import {buildGoods, GOODS} from "../kit/beetle-goods.js";
import {buildFar, buildHall, gearShape, HALL_HAZE} from "../kit/beetle-halls.js";
import {buildDrums, buildFloor, buildMetals, buildWheel, coinMaterials, coinShape, hash, meshOf, tagPicture, turned} from "../kit/beetle-machine.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";
import {buildMoth} from "../kit/scrapyard-guests.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const STEPS = 30;                                                             // a second, in which the way is added up
const EVENT_LONG = 12.6, END_LONG = 8, AUCTION_LONG = 15;
const HALLS = ["rails", "tags", "store", "press", "auction", "roof"];
// a tag with a face on each side, so no number is ever read backwards
const twoFaced = (wide, high) => mergeGeometries([new THREE.PlaneGeometry(wide, high).translate(0, 0, 0.01), new THREE.PlaneGeometry(wide, high).translate(0, 0, 0.01).rotateY(Math.PI)]);
// 0 before `a`, up to 1 by `b`, back to 0 between `c` and `d`
const during = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));

export function buildBeetle({renderer, song, random, study = ""}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 40, glow: 0.22, glowRadius: 0.4, glowFrom: 2.3, contrast: 0.22, tallWider: 1.35, contactShade: 0.9, background: 0x24385a});
  const {scene, camera, isTall} = stage;
  const metals = buildMetals();

  // ---------- what the metal mirrors ----------
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x3a2a18);
  const panel = (w, h, at, colour, shine) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(shine), side: THREE.DoubleSide}));
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  for (const x of [-9, 0, 9]) panel(3, 16, [x, 14, -6], 0xfff2d8, 5);
  panel(10, 12, [-18, 5, 6], 0x7ab0ff, 2.4);
  panel(10, 12, [18, 6, 4], 0xffb45a, 2.4);
  panel(30, 6, [0, 3, 20], 0xfff0d0, 1.2);
  panel(40, 40, [0, -12, 0], 0xa06a20, 0.6);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.03).texture;

  // ---------- when things happen ----------
  const pulse = song.buildPulse();
  const beatNear = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const spans = song.findExtremeSpans(0.9).filter((span) => span.to - span.from >= 9);
  const last = spans.at(-1);
  // three of the loud parts hold the events: the first, the one in the middle and the last
  const slots = [spans[0], spans[Math.floor((spans.length - 1) / 2)], last];
  const names = ["jackpot", "swarm", "tags"];
  for (let n = names.length - 1; n > 0; n -= 1) { const m = Math.floor(random() * (n + 1)); [names[n], names[m]] = [names[m], names[n]]; }
  const endFrom = song.seconds - END_LONG;
  const events = slots.map((span, n) => {
    const from = beatNear(span.from + 0.3);
    return {name: names[n], from, to: Math.min(from + EVENT_LONG, n === 2 ? endFrom - 0.3 : span.to)};
  });
  const eventAt = (t) => events.find((event) => t >= event.from && t < event.to);
  const auction = {from: last.from - AUCTION_LONG, to: last.from};
  const gone = auction.from + 11.4, once = auction.from + 3.6, twice = auction.from + 7.6;
  // where each hall begins: the song's own part boundaries
  const near = (t) => song.parts.reduce((best, part) => (Math.abs(part.t - t) < Math.abs(best - t) ? part.t : best), 0);
  const hallFrom = [0, spans[0].from, near(spans[0].to), slots[1].from, auction.from, auction.to];
  const hallAt = (t) => HALLS[hallFrom.reduce((found, from, n) => (t >= from - 0.05 ? n : found), 0)];
  // what the machine does to it, and its own heavy work, each in its own seconds
  const afterSwarm = events[0].to, afterSecond = events[1].to;
  const acts = [
    {kind: "push", from: 8.6, long: 8},
    {kind: "claw", from: 19, long: 5.2},
    {kind: "climb", from: 26, long: 9},
    {kind: "wheel", from: 37, long: 5.6},
    {kind: "thread", from: afterSwarm + 0.3, long: hallFrom[2] - afterSwarm - 0.4},
    {kind: "rail", from: hallFrom[2] + 0.2, long: 4},
    {kind: "good", good: 0, from: hallFrom[2] + 4.6, long: 4.4},
    {kind: "good", good: 1, from: hallFrom[2] + 9.2, long: 4.4},
    {kind: "weigh", from: hallFrom[2] + 14, long: 4.4},
    {kind: "good", good: 2, from: hallFrom[2] + 18.8, long: 4.4},
    {kind: "dig", from: hallFrom[2] + 23.4, long: 7.2},
    {kind: "good", good: 3, from: hallFrom[2] + 30.8, long: 3.6},
    {kind: "good", good: 4, from: hallFrom[2] + 34.5, long: 3.5},
    {kind: "stamp", from: afterSecond + 0.5, long: 5.4},
    {kind: "pour", from: afterSecond + 6.4, long: 5.6},
    {kind: "claw", from: afterSecond + 12.6, long: 5.2},
    {kind: "thread", from: afterSecond + 18.2, long: 5.6},
    {kind: "stamp", from: afterSecond + 24.2, long: 4.8},
  ];
  const actAt = (t) => acts.find((act) => t >= act.from && t < act.from + act.long);
  const actsOf = (kind) => acts.filter((act) => act.kind === kind);
  // the blows that break the machine, each for good
  const blows = [actsOf("wheel")[0].from + 1.6, actsOf("rail")[0].from + 1, actsOf("stamp")[0].from + 1.6, actsOf("pour")[0].from + 1.4, auction.to + 0.3];
  const lostAt = (t) => blows.filter((blow) => blow <= t).length;

  // ---------- the beetle's way ----------
  const paceAt = (t) => {
    const event = eventAt(t);
    if (event) return event.name === "jackpot" ? 15 : 0;
    if (t >= auction.from && t < auction.to) return 0;
    if (t >= endFrom) return t < endFrom + 4.5 ? 2.6 : 0;
    const act = actAt(t);
    if (act) {
      const age = t - act.from;
      // out from under the claw in one spring
      if (act.kind === "claw") return age > 2.1 && age < 2.75 ? 18 : 0;
      if (act.kind === "dig") return age < 3.8 ? 0 : 5;
      return {push: 1.9, climb: 2.6, rail: 0, good: 0.5, pour: 0}[act.kind] ?? 0;
    }
    return 1.6 + 7.4 * clamp((song.read(song.intensity, t) - 0.25) / 0.6);
  };
  const wayList = [0];
  for (let step = 1; step <= song.seconds * STEPS + 2; step += 1) wayList.push(wayList.at(-1) + paceAt(step / STEPS) / STEPS);
  const wayAt = (t) => {
    const place = clamp(t * STEPS, 0, wayList.length - 2), n = Math.floor(place);
    return mix(wayList[n], wayList[n + 1], place - n);
  };
  const pathAt = (d) => ({x: Math.sin(d * 0.045) * 4, z: d, yaw: Math.atan(Math.cos(d * 0.045) * 0.18)});
  const whereAt = (t) => pathAt(wayAt(t));
  // the floor is higher on the wheel it climbs and on the heap it digs through
  const climbs = actsOf("climb").map((act) => pathAt(wayAt(act.from) + 13));
  const heaps = actsOf("dig").map((act) => pathAt(wayAt(act.from) + 11.5));
  const ground = (x, z) => {
    let high = 0;
    for (const at of climbs) high = Math.max(high, CLIMB.high * smooth(CLIMB.radius + 1.2, CLIMB.radius - 1.2, Math.hypot(x - at.x, z - at.z)));
    for (const at of heaps) high = Math.max(high, heapHeight(x - at.x, z - at.z));
    return high;
  };

  // what a foot stands on: the wheel with its true steep wall, and the heap with the coins that lie on it
  const WALL = CLIMB.radius * 1.1 + 0.2;
  const footing = (x, z) => {
    let high = 0;
    for (const at of climbs) if (Math.hypot(x - at.x, z - at.z) < WALL) high = CLIMB.high + 0.14;
    for (const at of heaps) { const heap = heapHeight(x - at.x, z - at.z); high = Math.max(high, heap + Math.min(0.3, heap)); }
    return high;
  };
  // no foot stands on the wheel's edge or right beside its wall
  const settle = (spot) => {
    for (const at of climbs) {
      const far = Math.hypot(spot.x - at.x, spot.z - at.z), inner = WALL - 1.6, outer = WALL + 2;
      if (far > inner && far < outer) {
        const to = (far < (inner + outer) / 2 ? inner : outer) / far;
        spot.set(at.x + (spot.x - at.x) * to, spot.y, at.z + (spot.z - at.z) * to);
      }
    }
    return spot;
  };

  // ---------- the beetle ----------
  const beetle = buildBody();
  scene.add(beetle.group);
  const gait = buildGait(beetle, pathAt, {settle, heightAt: footing});
  const tagUnder = meshOf(new THREE.PlaneGeometry(13, 19.5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: tagPicture(5), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75}));
  scene.add(tagUnder);

  // ---------- floor, sky and light ----------
  const floor = buildFloor(metals);
  scene.add(floor.mesh);
  const skyUniforms = {day: {value: 0}, time: {value: 0}, dim: {value: 1}};
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 24), new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float day, time, dim; varying vec3 vAt;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(vAt);
        float high = clamp(d.y, 0.0, 1.0);
        vec3 vault = mix(vec3(0.16, 0.09, 0.05), vec3(0.03, 0.04, 0.1), pow(high + 1e-4, 0.45));
        // the real sky over the roof: blue above, warm at its foot, heaped clouds and a low sun
        vec3 open = mix(vec3(1.0, 0.76, 0.5), vec3(0.12, 0.36, 0.86), pow(high + 1e-4, 0.5));
        vec2 at = vec2(d.x, d.z) / (high + 0.16);
        float cloud = soft(at * 2.2 + time * 0.02) * 0.55 + soft(at * 5.0) * 0.3 + soft(at * 13.0) * 0.15;
        open = mix(open, mix(vec3(1.0, 0.8, 0.66), vec3(1.0, 0.98, 0.95), smoothstep(0.55, 0.85, cloud)), smoothstep(0.48, 0.72, cloud) * smoothstep(0.02, 0.2, high));
        float sun = max(0.0, dot(d, normalize(vec3(-0.5, 0.3, 0.8))));
        open += vec3(3.0, 2.0, 0.9) * smoothstep(0.9975, 0.999, sun) + vec3(0.5, 0.3, 0.12) * pow(sun, 24.0);
        gl_FragColor = vec4(mix(vault, open, day) * dim, 1.0);
      }`,
  }));
  sky.frustumCulled = false;
  scene.add(sky);
  scene.fog = new THREE.FogExp2(0x4a3418, 0.0052);
  const hemi = new THREE.HemisphereLight(0x8aa8ff, 0x6a3c10, 0.9);
  const key = new THREE.DirectionalLight(0xffdca0, 3.0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.04;
  const rim = new THREE.DirectionalLight(0x6a9cff, 2.4);
  const lamp = new THREE.SpotLight(0xfff0d0, 0, 90, 0.3, 0.5, 1);
  scene.add(hemi, key, key.target, rim, rim.target, lamp, lamp.target);

  // ---------- the six halls ----------
  const zOf = (n) => whereAt(hallFrom[n] ?? song.seconds).z;
  const halls = Object.fromEntries(HALLS.map((name, n) => {
    const hall = buildHall(name, metals, zOf(n) - 80, zOf(n + 1) + 150), far = buildFar(name);
    scene.add(hall.group, far);
    const props = new THREE.Group();
    scene.add(props);
    return [name, {...hall, far, props}];
  }));
  const wheels = [], stamps = [], hanging = [], rails = [];
  const tagMaps = [0, 1, 2].map((n) => new THREE.MeshStandardMaterial({map: tagPicture(n * 7 + 1), transparent: true, alphaTest: 0.5, roughness: 0.8, emissive: 0x2c261c}));
  const tagSheet = twoFaced(2.2, 3.3).translate(0, -1.65, 0);
  // whatever stands between the eye and the beetle is taken away for that frame
  const blockers = [];
  const blocks = (thing, x, y, z, wide, hall) => blockers.push({thing, at: V(x, y, z), wide, hall});
  const wheel = (hall, radius, at, turn, speed, material) => {
    const one = buildWheel(radius, material);
    one.group.position.set(...at);
    one.group.rotation.y = turn;
    halls[hall].props.add(one.group);
    blocks(one.group, at[0], at[1], at[2], radius, hall);
    wheels.push({...one, hall, speed, order: wheels.length});
  };
  for (const [hall, n] of [["rails", 0], ["press", 3]]) {
    for (let z = zOf(n) - 36, k = 0; z < zOf(n + 1) + 90; z += 31, k += 1) {
      const side = k % 2 ? 1 : -1, radius = 6.5 + hash(n * 10 + k) * 6;
      wheel(hall, radius, [side * (30 + hash(k) * 6), radius * 0.82, z], -side * 1.25, side * (0.3 + hash(k + 1) * 0.5), [metals.gold, metals.brass, metals.copper][k % 3]);
      wheel(hall, radius * 0.45, [side * (25 + hash(k + 3) * 4), radius * 1.75, z + 6], -side * 1.25, -side * (0.8 + hash(k + 2)), metals.copper);
    }
  }
  const coinTops = coinMaterials(metals), leafTops = coinMaterials(metals, true);
  // a curved rail of two bars, carried on posts, with coins standing on it
  const rail = (x, y, from, to, seed) => {
    const group = new THREE.Group();
    const bend = (z) => [x + Math.sin(z * 0.06 + seed) * 2.5, y + Math.sin(z * 0.045 + seed * 2) * 1.6, z];
    const curve = (dx) => new THREE.CatmullRomCurve3(Array.from({length: 24}, (_, n) => { const p = bend(mix(from, to, n / 23)); return V(p[0] + dx, p[1], p[2]); }));
    group.add(meshOf(new THREE.TubeGeometry(curve(-0.7), 120, 0.22, 8), metals.steel), meshOf(new THREE.TubeGeometry(curve(0.7), 120, 0.22, 8), metals.steel));
    for (let z = from + 4; z < to; z += 14) { const p = bend(z); group.add(meshOf(new THREE.CylinderGeometry(0.25, 0.4, p[1], 10), metals.brass, [p[0], p[1] / 2, p[2]])); }
    const coins = new THREE.InstancedMesh(coinShape(1.05, 0.26).rotateZ(Math.PI / 2), coinTops, Math.floor((to - from) / 5.5));
    coins.frustumCulled = false;
    coins.castShadow = true;
    group.add(coins);
    halls.rails.props.add(group);
    rails.push({group, coins, bend, from, to});
  };
  rail(-20, 7, zOf(0) - 50, zOf(1) + 80, 0);
  rail(21, 11, zOf(0) - 50, zOf(1) + 80, 3);
  {
    // ten thousand threads and their tags in the hall of tags
    const COUNT = 1200, from = zOf(1) - 60, to = zOf(2) + 100;
    const threads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 4).translate(0, 0.5, 0), metals.silver, COUNT);
    const sheets = [0, 1, 2].map((k) => new THREE.InstancedMesh(tagSheet, tagMaps[k], COUNT / 3));
    const list = Array.from({length: COUNT}, (_, k) => ({x: (hash(k + 1) < 0.5 ? -1 : 1) * (9 + hash(k + 1.5) * 34), z: mix(from, to, hash(k + 2)), y: 9 + hash(k + 3) ** 1.4 * 24, phase: hash(k + 4) * 6.28, size: 0.6 + hash(k + 5) * 0.7}));
    for (const mesh of [threads, ...sheets]) { mesh.frustumCulled = false; halls.tags.props.add(mesh); }
    hanging.push({hall: "tags", threads, sheets, list});
  }
  for (let z = zOf(3) + 6, k = 0; z < zOf(4) + 60; z += 24, k += 1) {
    for (const side of [-1, 1]) {
      const head = new THREE.Group(), at = z + (side > 0 ? 12 : 0);
      head.add(meshOf(turned([[0, 0], [4.2, 0], [4.4, 0.8], [3, 1.6], [2.2, 4], [1.2, 4.6], [1.2, 16], [0, 16]], 32), metals.steel), meshOf(new THREE.TorusGeometry(4.2, 0.35, 10, 48).rotateX(Math.PI / 2), metals.gold, [0, 0.5, 0]));
      head.position.set(side * 22, 12, at);
      halls.press.props.add(head, meshOf(turned([[4.8, 0], [4.8, 1.2], [4, 1.6], [0, 1.6]], 32), metals.brass, [side * 22, 0, at]));
      blocks(head, side * 22, 10, at, 4.5, "press");
      stamps.push({head, order: k * 2 + (side > 0 ? 1 : 0)});
    }
  }

  // the maker's plate, on its post in the first hall
  const plate = (() => {
    const picture = Object.assign(document.createElement("canvas"), {width: 1024, height: 384});
    const pen = picture.getContext("2d");
    pen.fillStyle = "#b9892f"; pen.fillRect(0, 0, 1024, 384);
    for (let n = 0; n < 2600; n += 1) { pen.fillStyle = hash(n) > 0.5 ? "rgba(255,230,160,0.18)" : "rgba(60,36,6,0.2)"; pen.fillRect(hash(n + 1) * 1024, hash(n + 2) * 384, 10, 2); }
    pen.strokeStyle = "#3a2406"; pen.lineWidth = 10; pen.strokeRect(34, 34, 956, 316); pen.lineWidth = 4; pen.strokeRect(54, 54, 916, 276);
    for (const x of [86, 938]) for (const y of [84, 300]) { pen.fillStyle = "#3a2406"; pen.beginPath(); pen.arc(x, y, 16, 0, 7); pen.fill(); }
    pen.textAlign = "center"; pen.textBaseline = "middle";
    pen.font = "900 170px Georgia, serif";
    pen.fillStyle = "#ffe6a0"; pen.fillText("PJ ABSI", 515, 185);
    pen.fillStyle = "#35200a"; pen.fillText("PJ ABSI", 510, 180);
    pen.font = "italic 54px Georgia, serif"; pen.fillText("maker of this engine", 512, 296);
    const map = new THREE.CanvasTexture(picture);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const group = new THREE.Group();
    group.add(meshOf(new THREE.BoxGeometry(12.6, 5, 0.6), metals.brass, [0, 6, -0.32]), meshOf(new THREE.PlaneGeometry(12, 4.5), new THREE.MeshStandardMaterial({map, bumpMap: map, bumpScale: 2, metalness: 0.7, roughness: 0.38}), [0, 6, 0.02]),
      meshOf(new THREE.CylinderGeometry(0.5, 0.8, 4, 16), metals.gold, [0, 2, -0.3]));
    return group;
  })();
  halls.rails.props.add(plate);
  const makerAt = 5.5;
  plate.position.set(whereAt(makerAt).x - 12, 0, whereAt(makerAt).z + 8);
  plate.rotation.y = 0.75;

  // ---------- the auction: a cushion in one lamp, rows of empty chairs with lit edges, great paddles that rise by themselves ----------
  const seat = whereAt(auction.from + 1);
  const cushion = new THREE.Group();
  // a square velvet pillow, full in the middle, pinched at its seam, a cord round it and a tassel at each corner
  const pillow = (() => {
    const shape = new THREE.SphereGeometry(1, 96, 48), spot = shape.attributes.position;
    const square = (v) => Math.sign(v) * Math.abs(v) ** 0.45;
    const cord = [];
    for (let n = 0; n < spot.count; n += 1) {
      const y = spot.getY(n), flat = Math.hypot(spot.getX(n), spot.getZ(n)) + 1e-6, x = square(spot.getX(n) / flat), z = square(spot.getZ(n) / flat);
      const out = flat * (7.2 + 0.9 * (x * x * z * z));
      spot.setXYZ(n, x * out, y * (1.9 - 0.7 * Math.exp(-flat * flat * 40)), z * out);
    }
    shape.computeVertexNormals();
    for (let n = 0; n < 160; n += 1) {
      const a = n / 160 * Math.PI * 2, x = square(Math.cos(a)), z = square(Math.sin(a)), out = 7.2 + 0.9 * (x * x * z * z);
      cord.push(V(x * out, 0, z * out));
    }
    const group = new THREE.Group();
    group.add(meshOf(shape, metals.velvet), meshOf(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cord, true), 320, 0.28, 8, true), metals.gold));
    for (const n of [20, 60, 100, 140]) group.add(meshOf(turned([[0, -2.4], [0.8, -2.3], [0.35, -0.9], [0.55, -0.5], [0, 0]], 16), metals.gold, [cord[n].x * 1.04, -0.1, cord[n].z * 1.04]));
    group.position.y = 4.9;
    return group;
  })();
  cushion.add(meshOf(turned([[0, 0], [7.5, 0], [7.5, 0.8], [3, 1.6], [2.6, 2.8], [6, 3.1], [6, 3.4], [0, 3.4]], 48), metals.gold), pillow);
  cushion.position.set(seat.x, 0, seat.z);
  {
    const shapes = [new THREE.BoxGeometry(3.6, 0.8, 3.2).translate(0, 3, 0), new THREE.BoxGeometry(3.6, 4.6, 0.6).translate(0, 5.6, 1.5), new THREE.CylinderGeometry(1.8, 1.8, 0.6, 24).rotateX(Math.PI / 2).translate(0, 7.9, 1.5)];
    const chairs = shapes.map((shape) => new THREE.InstancedMesh(shape, metals.velvet, 70));
    const legs = new THREE.InstancedMesh(turned([[0.3, 0], [0.18, 0.6], [0.34, 1.6], [0.24, 2.7]], 10), metals.gold, 280);
    // the lit edge of each chair, a shade stronger with each row
    const edges = new THREE.InstancedMesh(mergeGeometries([new THREE.TorusGeometry(1.8, 0.11, 6, 24, Math.PI).translate(0, 7.9, 1.15), ...[-1.8, 1.8].map((x) => new THREE.BoxGeometry(0.2, 4.4, 0.2).translate(x, 5.7, 1.15))]),
      new THREE.MeshBasicMaterial({color: 0xffffff}), 70);
    const object = new THREE.Object3D(), colour = new THREE.Color();
    let n = 0, leg = 0;
    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 10; col += 1, n += 1) {
        const x = seat.x + (col - 4.5) * 6.4, z = seat.z + 17 + row * 8, y = row * 1.1;
        object.position.set(x, y, z); object.updateMatrix();
        for (const mesh of [...chairs, edges]) mesh.setMatrixAt(n, object.matrix);
        edges.setColorAt(n, colour.setRGB(row % 2 ? 1.0 : 0.45, row % 2 ? 0.55 : 0.4, row % 2 ? 0.2 : 0.9).multiplyScalar(0.75));
        for (const [dx, dz] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) { object.position.set(x + dx, y, z + dz); object.updateMatrix(); legs.setMatrixAt(leg++, object.matrix); }
      }
    }
    for (const mesh of [...chairs, legs, edges]) { mesh.frustumCulled = false; halls.auction.props.add(mesh); }
  }
  const paddles = [[once - 1, -13, 17], [once, 13, 17], [once + 0.7, -22, 33], [once + 1.3, 6, 25], [twice - 0.6, -6, 41], [twice, 22, 33], [twice + 0.5, -16, 25], [twice + 1.1, 16, 49]].map(([at, dx, dz], n) => {
    const picture = Object.assign(document.createElement("canvas"), {width: 256, height: 256}), pen = picture.getContext("2d");
    pen.fillStyle = "#f6e8c4"; pen.beginPath(); pen.arc(128, 128, 128, 0, 7); pen.fill();
    pen.strokeStyle = "#8a2a1a"; pen.lineWidth = 12; pen.beginPath(); pen.arc(128, 128, 110, 0, 7); pen.stroke();
    pen.fillStyle = "#1e1006"; pen.font = "900 130px Arial Black, Arial"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText(String(12 + Math.floor(hash(n + 3) * 80)), 128, 136);
    const map = new THREE.CanvasTexture(picture);
    map.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshBasicMaterial({map, color: 0xd8d0c0});
    const paddle = new THREE.Group();
    paddle.add(meshOf(new THREE.CylinderGeometry(3.5, 3.5, 0.35, 48).rotateX(Math.PI / 2), metals.gold, [0, 6, 0]), meshOf(new THREE.CircleGeometry(3.2, 48), face, [0, 6, -0.2], [0, Math.PI, 0]),
      meshOf(new THREE.CylinderGeometry(0.4, 0.5, 6, 12), metals.gold, [0, 0, 0]), meshOf(new THREE.TorusGeometry(3.6, 0.16, 8, 64), new THREE.MeshBasicMaterial({color: new THREE.Color(1.3, 0.8, 0.3)}), [0, 6, -0.2]));
    paddle.position.set(seat.x + dx, 3, seat.z + dz);
    halls.auction.props.add(paddle);
    return {paddle, at, base: (dz - 17) / 8 * 1.1};
  });
  halls.auction.props.add(cushion);

  // ---------- the end: grass out of the cracks with seeds and small flowers, the last tag ----------
  const endSeat = whereAt(song.seconds);
  // the last tag lies where the beetle has just walked: a number on one side, nothing on the other; it turns over on its long edge
  const lastTag = new THREE.Group();
  {
    const face = (blank) => new THREE.MeshStandardMaterial({map: tagPicture(41, blank), transparent: true, alphaTest: 0.5, roughness: 0.8});
    lastTag.add(meshOf(new THREE.PlaneGeometry(10, 15).rotateX(-Math.PI / 2).rotateY(Math.PI), face(false), [5, 0.03, 0]), meshOf(new THREE.PlaneGeometry(10, 15).rotateX(Math.PI / 2).rotateY(Math.PI), face(true), [5, -0.03, 0]));
  }
  lastTag.position.set(endSeat.x - 5, 0.14, endSeat.z - 13);
  const grass = new THREE.Group();
  {
    const blade = new THREE.PlaneGeometry(0.2, 3, 2, 10).translate(0, 1.5, 0), spot = blade.attributes.position;
    for (let n = 0; n < spot.count; n += 1) { const s = spot.getY(n) / 3; spot.setXYZ(n, spot.getX(n) * (1 - s * 0.88), spot.getY(n) - s ** 3 * 0.7, s * s * 1.5); }
    blade.computeVertexNormals();
    const leaf = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x061402});
    const petal = mergeGeometries([...Array.from({length: 5}, (_, n) => new THREE.CircleGeometry(0.22, 8).scale(1.5, 0.85, 1).translate(0.3, 0, 0).rotateZ(n * 1.2566)), new THREE.CircleGeometry(0.13, 8).translate(0, 0, 0.02)]).rotateX(-1.2);
    const blades = new THREE.InstancedMesh(blade, leaf, 3000), seeds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 6, 5).scale(1, 2.2, 1), leaf, 600);
    const flowers = new THREE.InstancedMesh(petal, new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide, emissive: 0x302818}), 170);
    const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.045, 1, 4).translate(0, 0.5, 0), leaf, 170);
    const object = new THREE.Object3D(), colour = new THREE.Color();
    // a crack runs from its own spot; blades grow along it
    const crack = (n, k) => {
      const side = n % 2 ? 1 : -1, x = endSeat.x + side * (6.5 + hash(n + 1) * 17), z = endSeat.z - 26 + hash(n + 2) * 50, way = hash(n + 3) * 3.14, far = (hash(k) - 0.5) * 9;
      return [x + Math.cos(way) * far + (hash(k + 1) - 0.5) * 0.7, z + Math.sin(way) * far + (hash(k + 2) - 0.5) * 0.7];
    };
    for (let n = 0; n < 3000; n += 1) {
      const [x, z] = crack(n % 40, n + 7);
      object.position.set(x, 0, z);
      object.rotation.set((hash(n + 2) - 0.5) * 0.6, hash(n + 3) * 6.3, (hash(n + 4) - 0.5) * 0.6);
      object.scale.set(1, 0.3 + hash(n + 5) ** 1.6 * 1.25, 0.4 + hash(n + 6) * 1.2);
      object.updateMatrix();
      blades.setMatrixAt(n, object.matrix);
      blades.setColorAt(n, colour.setHSL(0.21 + hash(n + 6) * 0.11, 0.55, 0.28 + hash(n + 7) * 0.22));
      if (n % 5 === 0) {
        const tip = V(0, 2.3, 1.5).applyMatrix4(object.matrix);
        object.position.copy(tip); object.scale.setScalar(0.6 + hash(n + 8) * 0.8); object.updateMatrix();
        seeds.setMatrixAt(n / 5, object.matrix);
        seeds.setColorAt(n / 5, colour.setHSL(0.11, 0.6, 0.55));
      }
    }
    for (let n = 0; n < 170; n += 1) {
      const [x, z] = crack(n % 40, n + 5000), high = 0.7 + hash(n + 9) * 1.8;
      object.position.set(x, 0, z); object.rotation.set((hash(n) - 0.5) * 0.3, 0, (hash(n + 1) - 0.5) * 0.3); object.scale.set(1, high, 1); object.updateMatrix();
      stems.setMatrixAt(n, object.matrix);
      stems.setColorAt(n, colour.setHSL(0.27, 0.55, 0.3));
      object.position.copy(V(0, 1, 0).applyMatrix4(object.matrix)); object.rotation.set(0, hash(n + 2) * 6.3, 0); object.scale.setScalar(0.7 + hash(n + 3) * 0.7); object.updateMatrix();
      flowers.setMatrixAt(n, object.matrix);
      flowers.setColorAt(n, colour.set([0xffffff, 0xffd23a, 0xb98aff, 0xff7aa0][n % 4]));
    }
    for (const mesh of [blades, seeds, flowers, stems]) { mesh.frustumCulled = false; mesh.castShadow = true; grass.add(mesh); }

    // the whole open roof is overgrown and littered: green breaking through the plates, coins and fallen tags, all
    // beside the way; the last tag's own place stays bare
    const from = whereAt(auction.to).z - 40, to = endSeat.z + 55;
    const cracks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x140a02, transparent: true, opacity: 0.75, depthWrite: false}), 260 * 2);
    const tufts = new THREE.InstancedMesh(blade, leaf, 260 * 11), blooms = new THREE.InstancedMesh(petal, flowers.material, 420), stalks = new THREE.InstancedMesh(stems.geometry, leaf, 420);
    const coins = new THREE.InstancedMesh(coinShape(1.05, 0.26, 18), coinTops, 700);
    const tags = [0, 1, 2].map((k) => new THREE.InstancedMesh(new THREE.PlaneGeometry(2.2, 3.3).rotateX(-Math.PI / 2), tagMaps[k], 90));
    const tagPlace = (x, z) => Math.abs(x - endSeat.x + 5) < 13 && z > endSeat.z - 24 && z < endSeat.z - 3;
    const beside = (k) => {
      const z = mix(from, to, hash(k + 1)), x = pathAt(z).x + (hash(k + 2) < 0.5 ? -1 : 1) * (5.5 + hash(k + 3) ** 1.3 * 32);
      return [x, z];
    };
    const lay = (mesh, n, x, y, z, turnX, turnY, turnZ, wide, high = wide, deep = wide) => {
      object.position.set(x, y, z); object.rotation.set(turnX, turnY, turnZ); object.scale.set(wide, high, deep); object.updateMatrix();
      mesh.setMatrixAt(n, object.matrix);
    };
    let flower = 0;
    for (let n = 0; n < 260; n += 1) {
      const [x, z] = beside(n * 7 + 9000), way = hash(n + 9001) * 3.14, gone = tagPlace(x, z) ? 0 : 1;
      for (let k = 0; k < 2; k += 1) lay(cracks, n * 2 + k, x + k * Math.cos(way) * 2.2, 0.05 + k * 0.01, z - k * Math.sin(way) * 2.2, 0, way + k * 0.7, 0, gone * (2.5 + hash(n + k) * 3.5), 1, gone * (0.12 + hash(n + k + 5) * 0.2));
      for (let k = 0; k < 11; k += 1) {
        const along = (hash(n * 11 + k) - 0.5) * 4, high = gone * (0.3 + hash(n * 13 + k) * 0.85);
        lay(tufts, n * 11 + k, x + Math.cos(way) * along, 0, z - Math.sin(way) * along, (hash(n + k) - 0.5) * 0.8, hash(n * 3 + k) * 6.3, (hash(n + k + 2) - 0.5) * 0.8, gone, high, gone);
        tufts.setColorAt(n * 11 + k, colour.setHSL(0.22 + hash(n + k * 3) * 0.1, 0.6, 0.27 + hash(n * 5 + k) * 0.22));
      }
    }
    for (let n = 0; n < 420; n += 1) {
      const [x, z] = beside((n % 260) * 7 + 9000), high = 0.8 + hash(n + 9100) * 1.3, gone = tagPlace(x, z) ? 0 : 1;
      const dx = (hash(n + 9101) - 0.5) * 3, dz = (hash(n + 9102) - 0.5) * 3;
      lay(stalks, n, x + dx, 0, z + dz, 0, 0, 0, gone, high, gone);
      lay(blooms, n, x + dx, high, z + dz, 0, hash(n + 9103) * 6.3, 0, gone * (0.9 + hash(n + 9104)));
      blooms.setColorAt(n, colour.set([0xffffff, 0xffd23a, 0xb98aff, 0xff7aa0][flower++ % 4]));
      stalks.setColorAt(n, colour.setHSL(0.27, 0.55, 0.3));
    }
    for (let n = 0; n < 700; n += 1) {
      const [x, z] = beside(n * 3 + 20000);
      lay(coins, n, x, 0.15 + hash(n + 9200) * 0.2, z, (hash(n + 9201) - 0.5) * 0.5, hash(n + 9202) * 6, (hash(n + 9203) - 0.5) * 0.5, tagPlace(x, z) ? 0 : 0.8 + hash(n + 9204) * 0.6);
    }
    tags.forEach((mesh, m) => {
      for (let n = 0; n < 90; n += 1) {
        const [x, z] = beside(n * 5 + m * 1000 + 40000), clear = Math.abs(x - endSeat.x) < 18 && z > endSeat.z - 27 && z < endSeat.z + 3;
        lay(mesh, n, x, 0.08 + hash(n + m) * 0.2, z, (hash(n + 9300) - 0.5) * 0.3, hash(n + m + 9301) * 6.3, (hash(n + 9302) - 0.5) * 0.3, clear ? 0 : 0.6 + hash(n + 9303) * 0.6);
      }
    });
    const litter = new THREE.Group();
    for (const mesh of [cracks, tufts, blooms, stalks, coins, ...tags]) { mesh.frustumCulled = false; mesh.receiveShadow = true; litter.add(mesh); }
    halls.roof.props.add(litter);
  }
  halls.roof.props.add(lastTag, grass);

  // ---------- the two equalizers: stacks of coins along both sides, and the price drums ----------
  // each stack has its own spot on the floor, one every SPOT units of the way; the ROW spots of each side around the beetle are drawn
  const STACK = 18, SPOT = 1.85, ROW = 48, ROW_BACK = 34;
  const stacks = [0, 1].map((kind) => new THREE.InstancedMesh(coinShape(1.05, 0.34, 24), kind ? leafTops : coinTops, ROW * STACK));
  const cups = new THREE.InstancedMesh(turned([[0, 0], [1.45, 0], [1.45, 0.3], [1.2, 0.5], [0, 0.5]], 24), metals.brass, ROW * 2);
  for (const mesh of [...stacks, cups]) { mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); }
  const drums = buildDrums(16, metals);
  scene.add(drums.group);
  const drumFrame = new THREE.Group();
  drumFrame.add(meshOf(new THREE.BoxGeometry(68, 1, 2), metals.brass, [0, -3.8, 0]), meshOf(new THREE.BoxGeometry(68, 1, 2), metals.gold, [0, 3.8, 0]), ...[-33.5, -16.5, 0, 16.5, 33.5].map((x) => meshOf(new THREE.BoxGeometry(0.7, 18, 1.4), metals.brass, [x, -4.6, -0.6])));
  drums.group.add(drumFrame);

  // ---------- the guests: one a view at most ----------
  const moth = buildMoth();
  const mothHouse = new THREE.Group();
  moth.group.scale.setScalar(3.4);
  mothHouse.scale.setScalar(0.78);
  moth.group.position.y = 7;
  moth.group.rotation.x = 1.1;
  mothHouse.add(moth.group, meshOf(new THREE.CylinderGeometry(3.6, 3.6, 7, 36, 1, true), metals.glass, [0, 7, 0]), meshOf(turned([[0, 0], [3.8, 0], [4, 1], [1.6, 2], [1.4, 3], [3.8, 3.5], [0, 3.5]], 36), metals.brass),
    meshOf(turned([[0, 10.5], [3.8, 10.5], [3, 11.6], [0, 12.2]], 36), metals.gold));
  const snail = new THREE.Group();
  {
    const shellPoints = Array.from({length: 90}, (_, n) => { const a = n / 89 * Math.PI * 5, r = 2.3 - a / (Math.PI * 5) * 2.0; return V(0, Math.sin(a) * r + 2.6, Math.cos(a) * r - 0.6); });
    const coil = new THREE.CatmullRomCurve3(shellPoints);
    const shell = new THREE.TubeGeometry(coil, 200, 1, 20);
    const spot = shell.attributes.position, normal = shell.attributes.normal;
    for (let n = 0; n < spot.count; n += 1) {
      const s = Math.floor(n / 21) / 200, centre = coil.getPointAt(Math.min(1, s)), thick = 1.05 - s * 0.85;
      spot.setXYZ(n, centre.x + normal.getX(n) * thick * (1 + Math.sin(s * 160) * 0.03), centre.y + normal.getY(n) * thick, centre.z + normal.getZ(n) * thick);
    }
    shell.computeVertexNormals();
    const skin = new THREE.MeshPhysicalMaterial({color: 0xc8a878, roughness: 0.5, clearcoat: 0.8});
    const body = new THREE.MeshPhysicalMaterial({color: 0x9a7a62, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1});
    snail.add(meshOf(shell, skin), meshOf(new THREE.CapsuleGeometry(0.75, 4.2, 8, 20).rotateX(Math.PI / 2).scale(1, 0.62, 1), body, [0, 0.55, 0.9]), meshOf(new THREE.SphereGeometry(0.75, 20, 14), body, [0, 1.0, 3.4]));
    for (const side of [-1, 1]) snail.add(meshOf(new THREE.CylinderGeometry(0.09, 0.14, 1.6, 8), body, [side * 0.35, 2.0, 3.8], [0.45, 0, -side * 0.3]), meshOf(new THREE.SphereGeometry(0.2, 12, 8), metals.dark, [side * 0.58, 2.7, 4.15]));
    snail.position.y = 3.2;
  }
  const scale = new THREE.Group();
  scale.add(snail, meshOf(turned([[0, 2.5], [4.6, 2.7], [5, 3.2], [4.8, 3.3], [4.4, 3.0], [0, 3.0]], 40), metals.gold), meshOf(turned([[0, 0], [2.6, 0], [2.4, 0.5], [0.6, 1], [0.5, 2.6], [0, 2.6]], 32), metals.brass));
  const tinBird = new THREE.Group();
  {
    const tin = new THREE.MeshPhysicalMaterial({color: 0x1a9aa0, metalness: 0.7, roughness: 0.3, clearcoat: 1});
    const red = new THREE.MeshPhysicalMaterial({color: 0xc8342a, metalness: 0.6, roughness: 0.3, clearcoat: 1});
    const key_ = new THREE.Group();
    key_.add(meshOf(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 8), metals.steel, [0, 0.6, 0]), meshOf(new THREE.TorusGeometry(0.45, 0.13, 8, 20), metals.gold, [-0.45, 1.3, 0]), meshOf(new THREE.TorusGeometry(0.45, 0.13, 8, 20), metals.gold, [0.45, 1.3, 0]));
    key_.position.set(0, 4.5, -0.4);
    const wings = [-1, 1].map((side) => {
      const wing = new THREE.Group();
      wing.add(meshOf(new THREE.SphereGeometry(1.2, 24, 14).scale(0.18, 0.75, 1.25), red, [0, 0, -0.5]));
      wing.position.set(side * 1.3, 3.2, 0);
      return wing;
    });
    tinBird.add(meshOf(new THREE.SphereGeometry(1.5, 40, 26).scale(1, 1, 1.3), tin, [0, 3, 0]), meshOf(new THREE.SphereGeometry(0.95, 32, 20), tin, [0, 4.5, 1.6]), meshOf(new THREE.ConeGeometry(0.34, 1.1, 16).rotateX(Math.PI / 2), metals.gold, [0, 4.4, 2.9]),
      meshOf(new THREE.ConeGeometry(0.9, 2.4, 4).rotateX(-1.9).scale(1, 0.35, 1), red, [0, 3.4, -2.6]), ...[-1, 1].map((side) => meshOf(new THREE.SphereGeometry(0.2, 12, 8), metals.dark, [side * 0.6, 4.75, 2.25])),
      ...[-0.6, 0.6].map((x) => meshOf(new THREE.CylinderGeometry(0.11, 0.11, 1.8, 8), metals.gold, [x, 0.9, 0])), ...wings, key_);
    tinBird.userData = {key: key_, wings};
  }
  const guestList = [mothHouse, scale, tinBird];
  scene.add(...guestList);

  // ---------- the machine's attacks and the beetle's work, each set up where it happens ----------
  const claw = buildClaw(metals), stamp = buildStamp(metals), stampDust = buildDust(), snare = buildSnare(metals);
  scene.add(claw.group, stamp.head, stampDust.group, snare.group);
  const spotOf = (act) => whereAt(act.from);
  for (const act of actsOf("stamp")) {
    act.dent = stamp.dent();
    act.dent.position.set(spotOf(act).x, 0.08, spotOf(act).z + 12.5);
    scene.add(act.dent);
  }
  const place = (made, act, dx, dz, hall) => {
    made.group.position.set(spotOf(act).x + dx, 0, spotOf(act).z + dz);
    halls[hall].props.add(made.group);
    return made;
  };
  const brokenWheel = place(buildBrokenWheel(metals), actsOf("wheel")[0], -15, 6, "rails");
  const brokenRail = place(buildHangingRail(metals), actsOf("rail")[0], 0, 13, "store");
  const hopper = place(buildHopper(metals), actsOf("pour")[0], 13, 8, "press");
  const wreckage = buildWreckage(metals);
  wreckage.group.position.z = whereAt(actsOf("pour")[0].from).z;
  halls.press.props.add(wreckage.group);
  const bigCoin = buildBigCoin(metals);
  scene.add(bigCoin.group);
  for (const at of climbs) {
    const made = buildClimbWheel(metals);
    made.group.position.set(at.x, 0, at.z);
    halls.rails.props.add(made.group);
  }
  const heap = buildHeap(metals);
  heap.group.position.set(heaps[0].x, 0, heaps[0].z);
  halls.store.props.add(heap.group);
  // the pan of the scale
  const pan = new THREE.Group();
  pan.add(meshOf(turned([[0, -0.8], [8.6, -0.5], [9.2, 0.25], [8.8, 0.35], [8.2, 0], [0, 0]], 64), metals.gold),
    ...[0, 1, 2].map((n) => { const a = n * Math.PI * 2 / 3 + 0.5, top = V(0, 24, 0), rim_ = V(Math.cos(a) * 8.8, 0.3, Math.sin(a) * 8.8); return meshOf(new THREE.TubeGeometry(new THREE.LineCurve3(rim_, top), 1, 0.2, 8), metals.gold); }),
    meshOf(new THREE.TorusGeometry(9, 0.35, 10, 90).rotateX(Math.PI / 2), metals.copper, [0, 0.3, 0]));
  scene.add(pan);
  // the goods, each beside the way where its tag falls
  const goods = actsOf("good").map((act) => {
    const made = buildGoods(GOODS[act.good], metals, act.good * 7 + 3), at = whereAt(act.from + 2), side = act.good % 2 ? 1 : -1;
    made.group.position.set(at.x + side * 18, 0, at.z + 13);
    halls.store.props.add(made.group, made.hall);
    act.side = side;
    act.tube = made.group.position;
    return {...made, kind: GOODS[act.good], burst: act.from + 1.1};
  });
  const freedAt = (kind) => goods.find((good) => good.kind === kind).burst;

  // ---------- the events ----------
  const jackpot = buildJackpot(metals), swarm = buildSwarm(metals), storm = buildTagStorm(metals), flyers = buildFlyers(metals);
  scene.add(jackpot.group, swarm.group, storm.group, flyers.group);
  const eventOf = (name) => events.find((event) => event.name === name);
  const glassAt = (() => { const e = eventOf("jackpot"), at = mix(e.from, e.to, 0.74); return {at, z: whereAt(at).z + 7}; })();
  // great wheels beside the flood's way, which rush past the rider
  const rushers = Array.from({length: 14}, (_, n) => {
    const e = eventOf("jackpot"), side = n % 2 ? 1 : -1;
    const mesh = meshOf(gearShape(8 + hash(n) * 4), [metals.gold, metals.brass, metals.copper][n % 3], [side * (20 + hash(n + 1) * 6), 20 + hash(n + 2) * 12, whereAt(e.from + 1).z + n * 13], [0, side * 1.2, 0]);
    scene.add(mesh);
    return mesh;
  });

  // ---------- the views, cut on the beat ----------
  const cuts = [];
  const CALM = {
    rails: ["feelers", "side", "face", "under", "behind", "far", "top"],
    tags: ["side", "thread", "top", "far"],
    store: ["side", "far", "behind", "under"],
    press: ["under", "side", "feelers", "top", "thread"],
    roof: ["side", "far", "behind", "top"],
  };
  const EVENT_VIEWS = {
    jackpot: ["floodStart", "floodFront", "floodSide", "floodRide", "floodGlass"],
    swarm: ["shell", "carpet", "carpetLow", "lift", "cloud"],
    tags: ["stormWide", "stormNear", "ballFar", "ballClose", "burst"],
  };
  {
    for (const event of events) {
      const marks = event.name === "tags" ? [0, 0.16, 0.36, 0.56, 0.75] : event.name === "swarm" ? [0, 0.18, 0.36, 0.52, 0.72] : [0, 0.16, 0.38, 0.56, 0.72];
      marks.forEach((share, k) => cuts.push({at: event.from + share * (event.to - event.from), view: EVENT_VIEWS[event.name][k]}));
    }
    for (const act of acts) {
      cuts.push({at: act.from, view: act.kind, act, order: act.kind === "claw" ? 1 : 0});
      if (act.long > 6.5) cuts.push({at: act.from + act.long * 0.55, view: act.kind, act, order: 1});
    }
    for (const [at, view] of [[0, "chairs"], [2.6, "cushion"], [once - auction.from, "bidder"], [6, "close"], [twice - auction.from, "chairs"], [9.4, "cushion"], [gone - auction.from, "gone"]]) cuts.push({at: auction.from + at, view});
    cuts.push({at: endFrom, view: "endWalk"}, {at: endFrom + 4.4, view: "endTop"});
    // the calm seconds between them
    const taken = [...events, ...acts.map((act) => ({from: act.from, to: act.from + act.long})), auction, {from: endFrom, to: song.seconds}].sort((a, b) => a.from - b.from);
    const gaps = [];
    let at = 0;
    for (const busy of [...taken, {from: song.seconds, to: song.seconds}]) {
      if (busy.from - at > 0.7) gaps.push([at, busy.from]);
      at = Math.max(at, busy.to);
    }
    const used = {};
    for (const [a, b] of gaps) {
      let t = a;
      while (t < b - 0.7) {
        const hall = hallAt(t + 0.1);
        used[hall] = (used[hall] ?? -1) + 1;
        let view = CALM[hall][used[hall] % CALM[hall].length];
        if (t > 3 && t < 8.6) view = "maker";
        cuts.push({at: t, view, order: used[hall]});
        const next = t < 3 ? 3.4 : t + 4 > b - 1.6 || view === "maker" ? b : beatNear(t + 4);
        t = next;
      }
    }
    cuts.sort((one, two) => one.at - two.at);
    // the calm view right after the wheel breaks stays close
    const broken = actsOf("wheel")[0];
    const next = cuts.find((cut) => !cut.act && cut.at >= broken.from + broken.long - 0.01);
    if (next && next.view === "far") next.view = "near";
  }
  // who comes into a calm view: by turns, none into close views
  cuts.filter((cut) => ["side", "behind", "far"].includes(cut.view)).forEach((cut, n) => { cut.guest = n % 3; });

  // ---------- one moment ----------
  const one = new THREE.Object3D(), colour = new THREE.Color(), haze = new THREE.Color(), pale = new THREE.Color(0x8a90a0);
  const KEEP = [[5, 0.4, 4], [-5, 0.4, 4], [5, 0.4, -4], [-5, 0.4, -4], [0, 4.6, -5.6], [0, 3.2, 6.4]];
  const draw = (t) => {
    const at = song.at(t);
    let index = 0;
    while (index + 1 < cuts.length && cuts[index + 1].at <= t + 1e-4) index += 1;
    const cut = study ? {...cuts[index], view: study} : cuts[index], until = cuts[index + 1]?.at ?? song.seconds, u = clamp((t - cut.at) / (until - cut.at));
    const event = eventAt(t), share = event ? (t - event.from) / (event.to - event.from) : 0, name = event?.name;
    const hall = hallAt(t);
    const act = event ? undefined : actAt(t), age = act ? t - act.from : 0, kind = act?.kind;
    let beatAt = 0;
    while (beatAt + 1 < pulse.length && pulse[beatAt + 1].t <= t) beatAt += 1;
    const beat = pulse[beatAt].t <= t ? pulse[beatAt].s * Math.exp(-(t - pulse[beatAt].t) * 7) : 0;
    const beatShare = clamp((t - pulse[beatAt].t) / ((pulse[beatAt + 1]?.t ?? pulse[beatAt].t + 0.4) - pulse[beatAt].t));
    const way = wayAt(t), here = pathAt(way);

    // ---------- the beetle ----------
    let open = name === "swarm" ? smooth(0, 0.1, share) * (1 - smooth(0.93, 1, share)) : 0;
    let lift = 0, pitch = 0, roll = 0, crouch = 0;
    // a shake of the whole body after a fright
    const shake = (from, long = 1) => { const s = t - from; if (s > 0 && s < long) roll += Math.sin(s * 34) * 0.2 * (long - s); };
    // a spring into the air
    const spring = (from, long, high) => { const s = (t - from) / long; if (s > 0 && s < 1) { lift += Math.sin(s * Math.PI) * high; pitch -= Math.sin(s * Math.PI * 2) * 0.24; } };
    if (kind === "claw") { crouch = during(age, 1.5, 1.9, 2.05, 2.2) * 0.8; spring(act.from + 2.05, 0.85, 7); shake(act.from + 2.95, 0.9); open = during(age, 2.0, 2.2, 3.2, 3.8); }
    if (kind === "stamp") { spring(act.from + 1.55, 0.8, 2.6); pitch -= during(age, 1.5, 1.75, 2.4, 3.0) * 0.34; shake(act.from + 2.7, 1.1); open = during(age, 1.55, 1.75, 2.6, 3.2); }
    if (kind === "wheel") { spring(act.from + 1.55, 0.9, 4.5); shake(act.from + 2.5, 1.0); open = during(age, 1.5, 1.7, 2.5, 3.1); }
    if (kind === "rail") { pitch -= during(age, 0.9, 1.3, 2.2, 3.0) * 0.3; shake(act.from + 2.2, 1.0); }
    if (kind === "pour") { spring(act.from + 1.5, 0.8, 3); shake(act.from + 3.2, 1.2); }
    if (kind === "push") { const shove = 0.5 + 0.5 * Math.sin(t * 5.2); pitch += 0.2 + shove * 0.07; crouch = 0.35 + shove * 0.2; }
    if (kind === "dig") { const hard = during(age, 0.2, 0.7, 3.4, 3.9); pitch += hard * (0.24 + Math.sin(t * 9) * 0.06); crouch = hard * 0.45; roll += Math.sin(t * 9) * 0.07 * hard; shake(act.from + 6.2, 0.9); }
    if (kind === "good") { pitch -= during(age, 1.1, 1.8, act.long - 0.6, act.long) * 0.2; }
    if (kind === "thread") { roll += Math.sin(t * 17) * 0.07 * during(age, 1.2, 1.5, 3.0, 3.4); pitch -= during(age, 0.8, 1.4, 3.4, 4) * 0.08; shake(act.from + 4.2, 0.9); }
    let flying = 0;
    const heart = V(0, 15, 0);
    if (name) {
      const from = whereAt(event.from);
      heart.set(from.x, 15, from.z);
      if (name === "jackpot") lift += jackpot.height(2, 0, 25 * smooth(0, 0.2, share) * smooth(1, 0.86, share)) * 0.86 + 1.4 * smooth(0, 0.1, share) * smooth(1, 0.93, share);
      if (name === "tags") {
        const up = smooth(0.14, 0.4, share) * (1 - smooth(0.82, 0.95, share));
        const swing = Math.sin(t * 2.6) * 2.6 * smooth(0.45, 0.6, share) * smooth(0.7, 0.62, share);
        lift += up * 12.5;
        roll += swing * 0.08 + smooth(0.9, 0.93, share) * smooth(1, 0.95, share) * Math.sin(t * 30) * 0.25;
        flying = smooth(0.76, 0.8, share) * (1 - smooth(0.9, 0.96, share));
        heart.x += swing;
      }
    }
    const sitting = t >= auction.from && t < gone, away = t >= gone && t < auction.to;
    if (sitting) lift = 5.1;
    const weighing = kind === "weigh" ? age : -1;
    const raised = weighing < 0 ? 0 : during(weighing, 0.3, 1.5, act.long - 1.1, act.long - 0.2);
    if (weighing >= 0) { lift += raised * 6; spring(act.from + act.long - 1.1, 1.1, 3.4); }
    // on the floor, the wheel or the heap
    const under = ground(here.x, here.z), front = ground(here.x, here.z + 4), back = ground(here.x, here.z - 4);
    lift += Math.max(under, (front + back) / 2);
    beetle.group.visible = !away;
    beetle.group.position.set(here.x, lift, here.z);
    // at the end it turns round to the tag it walked over
    const turn = smooth(endFrom + 4.6, endFrom + 6, t);
    beetle.group.rotation.set(-Math.atan2(front - back, 8), here.yaw + turn * (Math.PI - here.yaw), 0, "YXZ");
    beetle.group.updateMatrixWorld();
    beetle.body.position.y = -at.bass * 0.34 * beat - crouch - (paceAt(t) > 0 ? Math.abs(Math.sin(way / 3.2 * Math.PI * 2)) * 0.12 : 0);
    beetle.body.rotation.set(pitch + Math.sin(t * 1.3) * 0.02 - (name === "swarm" ? 0.14 * open : 0), 0, roll);
    // the great tag it rides on over the flood
    tagUnder.visible = name === "jackpot" && share > 0.04 && share < 0.95;
    if (tagUnder.visible) {
      tagUnder.position.set(here.x, lift + 0.05, here.z);
      tagUnder.rotation.set(Math.sin(t * 3.1) * 0.08 - 0.06, here.yaw + Math.sin(t * 1.7) * 0.12, Math.sin(t * 2.3) * 0.1);
    }
    const tagUp = V(0, 1, 0).applyEuler(tagUnder.rotation);
    // how high the thing under a foot is: the riding tag, which rocks, or the floor, the wheel and the heap
    const floorUnder = (world) => (tagUnder.visible
      ? tagUnder.position.y - (tagUp.x * (world.x - tagUnder.position.x) + tagUp.z * (world.z - tagUnder.position.z)) / tagUp.y : footing(world.x, world.z));
    const rest = beetle.restFeet();
    const stands = paceAt(t) === 0 || lift - under > 0.6 || way < 0.2;
    const air = lift - Math.max(under, (front + back) / 2);
    const feet = stands ? rest.map((foot, n) => {
      // in the air the legs hang and paddle
      if (air > 1.5 && !sitting && weighing < 0 && !tagUnder.visible) return foot.add(V(0, 0.6 + Math.sin(t * 9 + n * 2) * 0.5, Math.sin(t * 11 + n) * 0.4));
      // turning round, its feet step by threes
      if (turn > 0 && turn < 1) foot.y += Math.max(0, Math.sin(turn * Math.PI * 6 + (n % 2) * Math.PI)) * 0.9;
      // at the last tag a front foot hooks its edge
      if (n === 0) foot.y += Math.sin(Math.PI * smooth(endFrom + 5.8, endFrom + 7, t)) * 2.4;
      // digging, the front legs scrape in turn
      if (kind === "dig" && (n === 0 || n === 3)) {
        const s = (t * 2.4 + (n ? 0.5 : 0)) % 1, hard = during(age, 0.2, 0.6, 3.4, 3.8);
        foot.add(V(0, Math.sin(s * Math.PI) * 2.4 * hard, (1.8 - s * 3.6) * hard));
      }
      // standing, one foot taps the beat
      if (n === 0 && !kind) foot.y += Math.max(0, Math.sin(beatShare * Math.PI * 2)) * 0.8 * at.intensity;
      return foot;
    }) : gait(way).map((foot, n) => {
      const local = beetle.group.worldToLocal(foot.world.clone());
      if (kind === "push" && (n === 2 || n === 5)) local.z -= 1.4;
      return local;
    });
    // a standing foot stands on what is under it, and no foot goes below it
    if (!sitting && !(weighing >= 0 && raised > 0)) feet.forEach((foot) => {
      const world = beetle.group.localToWorld(foot.clone()), floorAt = floorUnder(world);
      if (stands && (air < 0.6 || tagUnder.visible)) world.y = floorAt + foot.y;
      else world.y = Math.max(world.y, floorAt + 0.08);
      foot.copy(beetle.group.worldToLocal(world));
    });
    // the caught leg is pulled up to where the jaws can reach the thread
    const caught = kind === "thread" ? during(age, 0.8, 1.4, 3.6, 4.1) : 0;
    if (caught > 0) feet[3].lerp(V(3.6 + Math.sin(t * 17) * 0.25, 3.3, 7), caught);
    beetle.setLegs(feet, sitting || weighing >= 0 ? null : (point) => { const world = beetle.group.localToWorld(point.clone()); return world.y - floorUnder(world); });
    const reach = kind === "thread" ? during(age, 2.4, 3.2, 3.9, 4.6) : 0;
    beetle.head.rotation.set(-0.22 * reach + (kind === "dig" ? 0.25 * during(age, 0.2, 0.7, 3.4, 3.9) : 0), 0.62 * reach + Math.sin(t * 40) * 0.05 * during(age, 3.2, 3.3, 3.55, 3.65), 0);
    beetle.head.position.set(0, 2.25, 3.35 + reach * 0.5);
    beetle.setShell(open, Math.max(flying, name === "swarm" ? open * 0.25 : 0), t);
    beetle.setFeelers(t, at.intensity * 0.6, beat);
    beetle.setSkin(at.intensity * 0.06 + (name === "tags" ? smooth(0.68, 0.8, share) * (t - event.from) * 0.7 : 0), name === "tags" ? smooth(0.68, 0.75, share) * smooth(0.95, 0.8, share) * 0.5 : 0);

    // ---------- the look of the moment: each hall its own light ----------
    const day = hall === "roof" ? 1 : 0;
    const evening = hall === "store" ? smooth(freedAt("sunset"), freedAt("sunset") + 1.6, t) : 0;
    const look_ = HALLS.indexOf(hall);
    skyUniforms.day.value = day;
    skyUniforms.time.value = t;
    skyUniforms.dim.value = hall === "auction" ? 0.2 : 1;
    haze.set(HALL_HAZE[hall]).multiplyScalar(hall === "roof" ? 1 : 0.55);
    if (evening) haze.lerp(pale.set(0xb04a20), evening);
    scene.fog.color.copy(haze);
    scene.fog.density = hall === "auction" ? 0.011 : name ? 0.003 : 0.0045;
    const dim = hall === "auction" ? 0.22 : 1;
    hemi.intensity = ([1.15, 1.2, 1.35, 1.35, 1.0, 1.5][look_] + beat * 0.2) * dim;
    hemi.color.set([0xffe0b0, 0xc89aff, 0xa8f4ff, 0x9ab0ff, 0x8a98ff, 0xbfd8ff][look_]).lerp(pale.set(0xff8a8a), evening * 0.7);
    hemi.groundColor.set([0x6a3c10, 0x3a1050, 0x0a4050, 0x5a1c08, 0x40081a, 0x8a5a30][look_]);
    key.intensity = ([2.8, 2.3, 2.6, 2.6, 2.6, 3.4][look_] + beat * 0.5) * dim;
    key.color.set([0xffd694, 0xf0a8ff, 0xe0fcff, 0xffa050, 0xfff0d0, 0xfff0d8][look_]).lerp(pale.set(0xff7a30), evening);
    rim.color.set([0x6a9cff, 0xd060ff, 0x50f0ff, 0xff8a4a, 0x5a80ff, 0x60c0ff][look_]).lerp(pale.set(0xff4a8a), evening * 0.8);
    rim.intensity = 2.1 * (1 + at.snare * 0.5) * (hall === "auction" ? 0.5 : 1);
    scene.environmentIntensity = [0.85, 0.75, 1.0, 0.7, 0.28, 1.15][look_];
    floor.mesh.material.color.set([0xffffff, 0xb08ae0, 0x80d8e0, 0x6c6a72, 0x80405a, 0xfff4e8][look_]).lerp(pale.set(0xffa070), evening * 0.6);
    const reachOf = name ? 46 : 30;
    key.position.set(here.x - 16, 34, here.z + 14);
    key.target.position.set(here.x, 0, here.z);
    Object.assign(key.shadow.camera, {left: -reachOf, right: reachOf, top: reachOf, bottom: -reachOf, near: 1, far: 110});
    key.shadow.camera.updateProjectionMatrix();
    rim.position.set(here.x + 18, 24, here.z - 18);
    rim.target.position.set(here.x, 2, here.z);
    lamp.intensity = hall === "auction" ? 170 : 0;
    lamp.position.set(seat.x, 44, seat.z - 6);
    lamp.target.position.set(seat.x, 4, seat.z);
    floor.follow(here.z);
    sky.position.set(here.x, 0, here.z);

    // ---------- the halls: what moves in them and what is broken ----------
    const lost = lostAt(t), turnOf = song.read(song.travelled, Math.min(t, endFrom));
    const bands = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => song.bandAt(t, n / 7));
    for (const [hallName, item] of Object.entries(halls)) {
      const shown = hallName === hall;
      item.group.visible = item.far.visible = item.props.visible = shown;
      if (shown) item.update(t, {turn: turnOf, beat, beatAt, bands, clear: name === "jackpot"});
    }
    for (const item of wheels) {
      if (item.hall !== hall) continue;
      // one wheel more is broken with every blow, the nearest first
      const broken = hash(item.order + 11) < lost * 0.17;
      const since = broken ? t - blows[Math.min(lost, blows.length) - 1] : 0;
      item.set(turnOf * item.speed * 1.6 + beat * 0.07 * Math.sign(item.speed), broken ? 1 : 0, Math.max(since, broken ? 0.01 : 0));
      item.group.rotation.z = broken ? Math.sin(t * 7 + item.order) * 0.05 + 0.3 * Math.sign(item.speed) : 0;
    }
    for (const item of rails) {
      for (let k = 0; k < item.coins.count; k += 1) {
        const long = item.to - item.from, z = item.from + ((k * 5.5 + turnOf * 7) % long), p = item.bend(z);
        one.position.set(p[0], p[1] + 1.05, p[2]);
        one.rotation.set((turnOf * 7 + k * 5.5) / 1.05, 0, 0);
        one.scale.setScalar(1);
        one.updateMatrix();
        item.coins.setMatrixAt(k, one.matrix);
      }
      item.coins.instanceMatrix.needsUpdate = true;
    }
    for (const stamp_ of stamps) {
      const due = (beatAt + stamp_.order * 3) % 4 === 0;
      stamp_.head.position.y = 12 - (due ? Math.sin(clamp(beatShare * 1.3) * Math.PI) ** 3 * 10.4 : 0) - (beatAt % 2 === stamp_.order % 2 ? beat * 1.2 : 0);
    }
    for (const {paddle, at: rises, base} of paddles) {
      const up = smooth(rises - 0.2, rises + 0.25, t);
      paddle.position.y = base - 9 + up * 13 + Math.sin(t * 9) * 0.2 * up * Math.exp(-(t - rises) * 1.4);
      paddle.rotation.z = Math.sin((t - rises) * 8) * 0.25 * up * Math.exp(-(t - rises) * 2);
    }
    grass.scale.y = smooth(endFrom - 0.5, endFrom + 3, t) + 0.001;
    lastTag.rotation.z = smooth(endFrom + 6.2, endFrom + 7.3, t) * Math.PI;
    lastTag.visible = t > endFrom - 0.3;
    for (const good of goods) good.set(t, hall === "store" ? clamp((t - good.burst) / 2.2) : 0, hall === "store" ? t - good.burst : -10);

    // ---------- the attacks ----------
    const wheelAct = actsOf("wheel")[0], railAct = actsOf("rail")[0], pourAct = actsOf("pour")[0];
    brokenWheel.set(t, t - wheelAct.from - 1.6);
    brokenRail.set(t, t - railAct.from - 1);
    hopper.set(t, t - pourAct.from - 1.4);
    wreckage.group.visible = t > pourAct.from + 1.4;
    claw.group.visible = kind === "claw";
    if (kind === "claw") {
      const spot = spotOf(act), down = during(age, 0.15, 1.9, 3.5, 4.8);
      claw.group.position.set(spot.x + Math.sin(t * 2) * 0.3, mix(46, 10.9, down), spot.z);
      claw.group.rotation.y = 0.2 * Math.sin(t * 0.9);
      claw.set(smooth(2.15, 2.5, age) * (1 - smooth(3.9, 4.4, age)));
    }
    stamp.head.visible = kind === "stamp";
    stampDust.group.visible = false;
    for (const each of actsOf("stamp")) {
      each.dent.visible = t > each.from + 1.6 && hall === "press";
      if (t > each.from && t < each.from + each.long) {
        const spot = spotOf(each), s = t - each.from;
        stamp.head.position.set(spot.x, mix(mix(30, 17, smooth(0, 1.1, s)), 0.15, smooth(1.35, 1.62, s)) + smooth(3.2, 4.6, s) * 28, spot.z + 12.5);
        stampDust.set(s - 1.6, spot.x, spot.z + 12.5);
      }
    }
    snare.group.visible = kind === "thread";
    if (kind === "thread") {
      const spot = spotOf(act), foot = beetle.group.localToWorld(feet[3].clone()), bite = beetle.group.localToWorld(V(1.7, 3.0, 5.7));
      const top = V(spot.x + 10, mix(28, 9, smooth(0, 0.8, age)), spot.z + 8);
      snare.set(t, age < 0.8 ? foot.clone().lerp(top, 1 - smooth(0.1, 0.8, age) * 0.98) : foot, top, t - act.from - 3.5, bite);
    }
    pan.visible = weighing >= 0;
    pan.position.set(here.x, raised * 6 - 0.3, here.z);
    pan.rotation.set(Math.sin(t * 5) * 0.03 * raised, t * 0.15, smooth(3.3, 3.7, weighing) * 0.25 * raised);
    heap.set(t, kind === "dig" ? during(age, 0.5, 0.9, 3.4, 3.9) : 0, -4);
    const pushAct = actsOf("push")[0], pushed = t - pushAct.from;
    bigCoin.group.visible = pushed >= 0 && pushed < pushAct.long + 2;
    if (bigCoin.group.visible) {
      // it rolls ahead of its head, then runs away and falls flat
      const let_ = Math.max(0, pushed - pushAct.long), ahead = pathAt(wayAt(Math.min(t, pushAct.from + pushAct.long)) + 9.6 + let_ * 14), flat = smooth(0.9, 1.7, let_);
      bigCoin.group.position.set(ahead.x + let_ * let_, mix(bigCoin.radius, 0.6, flat), ahead.z);
      bigCoin.roll(ahead.z / bigCoin.radius);
      bigCoin.group.rotation.set(ahead.z / bigCoin.radius, ahead.yaw, flat * Math.PI / 2, "YZX");
    }

    // ---------- the events ----------
    jackpot.group.visible = flyers.group.visible = name === "jackpot";
    rushers.forEach((mesh, n) => { mesh.visible = name === "jackpot"; mesh.rotation.z = t * (n % 2 ? 2 : -2.4); });
    swarm.group.visible = name === "swarm";
    storm.group.visible = name === "tags";

    // ---------- the camera ----------
    const B = V(here.x, lift + 2.4, here.z);
    const side = (cut.order ?? 0) % 2 ? -1 : 1;
    const look = (ex, ey, ez, ax = 0, ay = 0, az = 0, fov = 40) => [V(here.x + ex, ey, here.z + ez), V(here.x + ax, ay, here.z + az), fov];
    const onIt = (ex, ey, ez, ax = 0, ay = 0, az = 0, fov = 40) => [B.clone().add(V(ex, ey, ez)), B.clone().add(V(ax, ay, az)), fov];
    const E = name ? V(heart.x, 0, heart.z) : V(here.x, 0, here.z);
    const fixed = (ex, ey, ez, ax, ay, az, fov = 40) => [E.clone().add(V(ex, ey, ez)), E.clone().add(V(ax, ay, az)), fov];
    // round the spot of an attack
    const S = cut.act ? spotOf(cut.act) : here;
    const spotted = (ex, ey, ez, ax, ay, az, fov = 42) => [V(S.x + ex, ey, S.z + ez), V(S.x + ax, ay, S.z + az), fov];
    // what else must be whole in the picture: the attacker
    const also = [];
    const box = (x, y, z, wide, high) => also.push(V(x - wide, y, z), V(x + wide, y, z), V(x, y + high, z), V(x, y, z));
    if (kind === "claw") box(S.x, 0.5, S.z, 7, 13);
    if (kind === "stamp") box(S.x, 0.3, S.z + 12.5, 6, 13);
    // the broken wheel and the bin may run out of the frame, so the beetle stays large
    if (kind === "rail") also.push(V(S.x - 14, 15, S.z + 13), V(S.x + 12, 4, S.z + 13), V(S.x + 8, 16, S.z + 13));
    if (kind === "thread") also.push(V(S.x + 9, 8.5, S.z + 8));
    if (kind === "push" && bigCoin.group.visible) also.push(bigCoin.group.position.clone().add(V(0, bigCoin.radius, 0)), bigCoin.group.position.clone().add(V(0, -bigCoin.radius, bigCoin.radius)));
    if (kind === "dig") box(heaps[0].x, 0, heaps[0].z, 6, 4);
    if (kind === "climb") box(climbs[0].x, 0, climbs[0].z, 8, 4);
    if (kind === "good") {
      const tube = act.tube, opened = smooth(0, 2.2, age - 1.1);
      // for the last two only the heart of the tube must be in the frame, so the beetle on its heap stays large
      if (act.good > 2) also.push(V(tube.x - act.side * opened * 8, 13 + opened * 2, tube.z));
      else box(tube.x - act.side * opened * 8, 5 + opened * 3, tube.z, 8 + opened * 4, 20 + opened * 7);
    }
    // the maker's plate and the last tag are read whole
    if (cut.view === "maker") for (const x of [-6, 6]) for (const y of [4, 8.5]) also.push(plate.localToWorld(V(x, y, 0)));
    if (cut.view === "endTop") {
      // the tag turns over on its left edge, ten units to the side
      const left = endSeat.x - (t > endFrom + 6.5 ? 15 : 5), right = endSeat.x + (t > endFrom + 6.5 ? -5 : 5);
      also.push(V(left, 0, endSeat.z - 20.5), V(right, 0, endSeat.z - 20.5), V(left, 0, endSeat.z - 6), V(right, 0, endSeat.z - 6));
    }
    const VIEWS = {
      feelers: () => look(side * (7 - u * 3), 2.6 + u * 1.2, 19 - u * 3, 0, 2.6, 1),
      side: () => look(side * 27, 9 + u * 2, -4 + u * 10, 0, 5, 2, 38),
      face: () => onIt(side * (6 - u * 2), 1.6 + u, 11.5 - u * 1.5, 0, 0.2, 2.6, 36),
      top: () => look(2 - u * 4, 36 - u * 6, -9, 0, 0, 1, 36),
      behind: () => look(side * (8 - u * 4), 11 - u * 2, -24 + u * 3, 0, 6, 10, 46),
      far: () => look(side * (22 - u * 6), 16, 40 - u * 8, 0, 6, 0, 46),
      under: () => look(side * (8.6 - u), 1.1, 13 - u * 5, 0, 5, 1, 56),
      maker: () => { const mid = V((plate.position.x + B.x) / 2, 4.4, (plate.position.z + B.z) / 2); return [mid.clone().add(V(19 - u * 3, 6, 19 - u * 3)), mid, 40]; },
      thread: () => kind === "thread" ? spotted(-6 + u * 3, 6.5, 19 - u * 2, 3, 3.5, 4, 36) : look(side * (14 - u * 8), 15 - u * 8, 24 - u * 9, 0, 4, 0, 44),
      push: () => onIt(side * (25 - u * 4), 4 + u * 2, side > 0 ? 6 : 14, 0, 1, 5, 40),
      claw: () => spotted(side * (25 - u * 3), 7, 21 - u * 3, 0, 7, 3, 46),
      climb: () => [V(climbs[0].x + side * (25 - u * 3), 10, here.z + 15 - u * 6), V(here.x, 4, here.z + 2), 40],
      wheel: () => spotted(13 - u * 2, 6 + u * 1.5, 13 - u * 1.5, -3, 4, 2, 44),
      // close on it after the wheel has broken
      near: () => onIt(side * (11 - u * 2), 4.5 + u, 13 - u, 0, 0, 0, 42),
      rail: () => spotted(-21 + u * 5, 9, 36 - u * 4, 1, 7, 7, 44),
      weigh: () => onIt(20 - u * 4, 4 + u * 3, 23 - u * 4, 0, 3, 0, 44),
      // the last two goods are seen from higher, over the coin heap it has dug through
      good: () => (cut.act.good > 2 ? spotted(-cut.act.side * (7 - u * 2), 13 + u, -14 + u * 2, cut.act.side * 4, 5, 5, 46)
        : spotted(-cut.act.side * (9 - u * 3), 7 + u * 2, -20 + u * 4, cut.act.side * 10, 12, 11, 48)),
      dig: () => onIt(side * (22 - u * 4), 7 + u * 2, side > 0 ? 8 : 17, 0, 0, 3, 42),
      stamp: () => spotted(26 - u * 4, 7 + u * 2, 19 - u * 3, 0, 5, 7, 44),
      pour: () => spotted(-8.5 + u * 1.5, 6, 11 - u * 1.2, 2.5, 3.5, 1.5, 42),
      blow: () => look(side * 22, 5, 18, 0, 6, 0, 46),
      cushion: () => fixed(seat.x - E.x + side * (15 - u * 3), 15, seat.z - E.z - 25 + u * 4, seat.x - E.x, 7, seat.z - E.z + 6, 42),
      chairs: () => [V(seat.x - 24 + u * 10, 22, seat.z - 27), V(seat.x + 1, 7, seat.z + 20), 46],
      close: () => [V(seat.x + 9 - u * 3, 10, seat.z - 16 + u * 2), V(seat.x, 8, seat.z + 3), 36],
      bidder: () => [V(seat.x + 4, 19, seat.z - 30 + u * 3), V(seat.x - 2, 8, seat.z + 14), 42],
      gone: () => [V(seat.x + 8, 22 + u * 3, seat.z - 27 - u * 3), V(seat.x, 5, seat.z + 6), 38],
      endWalk: () => [V(endSeat.x + 23 - u * 4, 11, endSeat.z + 20 - u * 4), V(endSeat.x, 2, endSeat.z - 6), 40],
      endTop: () => [V(endSeat.x + 14, 42 - u * 5, endSeat.z + 10 - u * 2), V(endSeat.x - 1, 0, endSeat.z - 6), 38],
      floodStart: () => onIt(14 - u * 3, 5 + u * 2, 18 - u * 3, 0, -1, -1, 46),
      floodFront: () => onIt(8 - u * 4, 5 + u * 2, 18 - u * 4, 0, -0.5, -1, 48),
      floodSide: () => onIt(33 - u * 6, 7, 10 - u * 12, 0, -5, -2, 46),
      floodRide: () => onIt(-11 + u * 5, 2, 15 - u * 2, 0, 1, -3, 52),
      // close on it as it breaks out through the glass and the heap, so it is seen all the way
      floodGlass: () => onIt(13 - u * 5, 5 + u * 2, 17 - u * 2, 0, 0, -1, 46),
      shell: () => onIt(13 - u * 4, 6, 16 - u * 3, 0, 0.5, -1, 40),
      carpet: () => fixed(30, 36 - u * 6, 34, 0, 0, 6, 42),
      carpetLow: () => fixed(-21 + u * 6, 8.5, 24, 0, 3, -1, 46),
      lift: () => fixed(-35 + u * 7, 7, -14, 0, 24, 22, 56),
      cloud: () => fixed(44 - u * 16, 8 + u * 10, -38, 0, 26, 24, 54),
      stormWide: () => fixed(44 - u * 8, 17, 44, 0, 16, 0, 46),
      stormNear: () => fixed(-30 + u * 10, 9, 28, 0, 15, 0, 46),
      ballFar: () => fixed(6, 11 + u * 2, 42 - u * 4, 0, 16, 0, 42),
      ballClose: () => fixed(14 - u * 4, 16, 27 - u * 3, 0, 15.5, 0, 42),
      burst: () => onIt(7 - u * 3, 3 + u * 2, 19 + u * 3, 0, 0.5, 0, 46),
      // the hall itself, for the sheet that lays the six side by side
      hall: () => look(30, 15, 40, -6, 13, -10, 66),
    };
    const [from, target, fov] = (VIEWS[cut.view] ?? VIEWS.side)();
    // the whole beetle and what attacks it stay in the frame: the eye steps back until they do
    const keep = away || cut.view === "face" || cut.view === "hall" ? [] : [...KEEP.map(([x, y, z]) => beetle.group.localToWorld(V(x, y, z))), ...also];
    camera.up.set(0, 1, 0);
    if (cut.view === "top" || cut.view === "endTop") camera.up.set(0, 0, 1);
    camera.fov = isTall ? Math.min(95, fov * 1.35) : fov;
    camera.far = 1100;
    camera.updateProjectionMatrix();
    const middle = keep.reduce((sum, p) => sum.add(p), V()).multiplyScalar(1 / Math.max(1, keep.length));
    for (let step = 0; step < 16; step += 1) {
      camera.position.copy(from);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      let worst = 0;
      for (const p of keep) {
        const q = p.clone().project(camera);
        worst = Math.max(worst, q.z > 1 ? 1.6 : Math.max(Math.abs(q.x) / 0.93, Math.abs(q.y) / 0.9));
      }
      if (worst <= 1) break;
      target.lerp(middle, 0.3);
      from.sub(target).multiplyScalar(Math.min(1.25, 0.55 + worst * 0.47)).add(target);
      from.y = Math.max(1, from.y);
    }
    camera.fov = fov;
    camera.position.x += Math.sin(t * 61) * beat * 0.1;
    camera.position.y += Math.cos(t * 47) * beat * 0.08 + at.drop * Math.sin(t * 53) * 0.3;
    // the blows jolt the eye
    for (const blow of blows) if (t > blow && t < blow + 0.7) camera.position.y += Math.sin((t - blow) * 42) * (0.7 - (t - blow)) * 1.1;

    // ---------- nothing stands in front of the lens ----------
    const eye = camera.position, sights = [B, ...(also.length ? [also.at(-1)] : [])], probe = V(), line = V();
    const hides = (x, y, z, wide) => sights.some((point) => {
      line.copy(point).sub(eye);
      const along = probe.set(x, y, z).sub(eye).dot(line) / (line.lengthSq() + 1e-6);
      return along > -0.05 && along < 0.86 && probe.set(x, y, z).sub(eye).addScaledVector(line, -along).length() < wide + 5 * Math.max(0, along);
    });
    for (const item of blockers) if (item.hall === hall) item.thing.visible = !hides(item.at.x, item.at.y, item.at.z, item.wide);
    for (const screen of halls[hall].screens) {
      // an arch goes when the eye would look through its pier or its beam
      const share_ = (screen.z - eye.z) / (B.z - eye.z || 1e-6);
      const cross = V().copy(eye).lerp(B, share_);
      screen.thing.visible = name !== "jackpot" && !(Math.abs(screen.z - eye.z) < 6 || (share_ > 0 && share_ < 1 && (Math.abs(cross.x) > 36 || cross.y > 28)));
    }
    // a tube stands aside when it is not the one being looked at
    for (const good of goods) {
      const tube = good.group.position, freed = t > good.burst + 1;
      good.group.visible = act?.tube === tube || !(Math.hypot(tube.x - eye.x, tube.z - eye.z) < 18 || hides(tube.x, 6, tube.z, 6) ||(freed && hides(tube.x - Math.sign(tube.x) * 8, 19, tube.z, 14)));
    }
    // the broken wheel and the burst bin stay where they fell, but never across a later view
    brokenWheel.group.visible = kind === "wheel" || !hides(brokenWheel.group.position.x, 9, brokenWheel.group.position.z, 16);
    hopper.group.visible = kind === "pour" || !hides(hopper.group.position.x, 8, hopper.group.position.z, 8);
    // the hanging rail stays where it fell, but never across a later view
    brokenRail.group.visible = kind === "rail" || !hides(brokenRail.group.position.x, 9, brokenRail.group.position.z, 9);
    for (const mesh of rushers) if (mesh.visible) mesh.visible = !hides(mesh.position.x, mesh.position.y, mesh.position.z, 9);
    for (const item of rails) {
      let bars = false;
      for (let k = 0; k <= 12 && !bars; k += 1) { const p = item.bend(mix(eye.z, B.z, k / 14)); bars = hides(p[0], p[1] + 1, p[2], 1.2); }
      item.group.visible = !bars && !name;
    }
    // the drums stand in the first hall and the press, on one spot for a whole view, and go when they are in the way
    const drumsBy = whereAt((cut.at + until) / 2);
    drums.group.position.set(drumsBy.x - 27, 13, drumsBy.z + 12);
    drums.group.rotation.y = Math.PI / 2 - 0.25;
    drums.group.updateMatrixWorld();
    drums.group.visible = (hall === "rails" || hall === "press") && !name && t < endFrom && eye.x - here.x > -18 && !Array.from({length: 16}, (_, n) => drums.group.localToWorld(V((n - 7.5) * 4.1, 0, 0))).some((p) => hides(p.x, p.y, p.z, 3));
    for (let n = 0; n < 16 && drums.group.visible; n += 1) {
      const racing = turnOf * (2 + (n % 4)) + bands[n % 8] * 7 + n * 1.3;
      drums.set(n, lost >= 4 && n % 5 === 0 ? racing % 10 + Math.sin(t * 23) * 0.3 : racing % 10);
    }

    // ---------- the coin equalizer: on every floor but the flood's and the swarm's ----------
    const showEq = name !== "jackpot" && name !== "swarm" && !away;
    for (const mesh of [...stacks, cups]) mesh.visible = showEq;
    const counts = [0, 0];
    // the two rows stand farther out in a fight; that is settled for a whole view, so no stack ever slides
    const rowOut = (!eventAt(cut.at + 0.05) && actAt(cut.at + 0.05)) || cut.at >= endFrom - 0.05 ? 15 : 11.5, rowFrom = Math.ceil((here.z - ROW_BACK) / SPOT);
    for (let n = 0; n < ROW * 2 && showEq; n += 1) {
      const side_ = n < ROW ? -1 : 1, spotAt = rowFrom + (n % ROW), k = ((spotAt % 32) + 32) % 32, own = spotAt * 2 + (n < ROW ? 0 : 1);
      // they stand lower while the machine attacks, so the fight is seen over them
      const level = clamp(song.bandAt(t, k / 31) * (1 + beat * 0.3)) * (hall === "auction" ? 0.45 : name === "tags" ? 0.6 : t >= endFrom ? 0.25 : kind ? 0.38 : 1);
      const z = spotAt * SPOT, x = pathAt(z).x + side_ * (rowOut + (k % 2) * 2.6);
      const jump = beat * level * 1.1;
      // far before and behind, a stack grows out of its cup or sinks into it, so none comes or goes at once
      const grown = smooth(0, 5, Math.min(z - here.z + ROW_BACK, here.z - ROW_BACK + (ROW - 1) * SPOT - z));
      let many = Math.max(1, Math.round(level ** 1.3 * STACK * grown));
      const clear = !hides(x, 1.5, z, 1.8) && !also.some((p, i) => i % 4 === 3 && Math.hypot(p.x - x, p.z - z) < 7);
      while (many > 0 && (!clear || hides(x, 0.7 + many * 0.37, z, 1.6))) many -= 1;
      one.rotation.set(0, 0, 0);
      one.scale.setScalar(clear ? grown : 0);
      one.position.set(x, 0, z);
      one.updateMatrix();
      cups.setMatrixAt(n, one.matrix);
      one.scale.setScalar(Math.max(grown, 0.001));
      const which = k % 8 < 4 ? 0 : 1;
      for (let c = 0; c < many; c += 1) {
        // the lowest coin lies still in its cup; on a beat the ones over it hop, the higher the more
        one.position.set(x + (hash(own * 40 + c) - 0.5) * 0.16, 0.7 * grown + c * 0.37 + jump * c / many, z + (hash(own * 41 + c) - 0.5) * 0.16);
        one.rotation.set(0, hash(own + c) * 6, 0);
        one.updateMatrix();
        stacks[which].setMatrixAt(counts[which], one.matrix);
        colour.setHSL(0.11 - (k / 31) * 0.16 + (k / 31 > 0.69 ? 1 : 0), 0.85, c === many - 1 ? 0.62 + level * 0.3 : 0.6);
        stacks[which].setColorAt(counts[which], colour.multiplyScalar(c === many - 1 ? 1.3 + level * 1.6 : 1));
        counts[which] += 1;
      }
    }
    stacks.forEach((mesh, which) => { mesh.count = counts[which]; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; });
    cups.instanceMatrix.needsUpdate = true;

    // ---------- the tags on their threads, placed once the eye is known so none hangs right before it ----------
    const sight = B.clone().sub(eye), sightLong = sight.lengthSq() + 1e-6, spot = V();
    for (const item of hanging) {
      // the swarm needs the whole air of the hall
      const away_ = name !== undefined && share > 0.08;
      for (const mesh of [item.threads, ...item.sheets]) mesh.visible = !away_;
      if (item.hall !== hall || away_) continue;
      item.list.forEach((tag, k) => {
        // every beat some of them fly at the beetle on their threads
        const flies = hash(k + beatAt * 31) < 0.05 && Math.abs(tag.z - here.z) < 40;
        const pull = flies ? Math.sin(clamp(beatShare) * Math.PI) * 0.55 : 0;
        const swing = Math.sin(t * 1.4 + tag.phase) * 0.6;
        const x = mix(tag.x + swing, here.x, pull), y = mix(tag.y, 6, pull), z = mix(tag.z, here.z, pull);
        // a snapped thread lets its tag lie on the floor
        const snapped = hash(k + 3) < (lost - 1) * 0.08;
        // in an event they are drawn up out of the way
        one.position.set(x, snapped ? 0.2 + (k % 9) * 0.02 : y + (name ? 20 * smooth(0, 0.08, share) : 0), z);
        spot.copy(one.position).sub(eye);
        const along_ = clamp(spot.dot(sight) / sightLong, 0, 0.85);
        const near_ = spot.length() < 17 || spot.addScaledVector(sight, -along_).length() < 3 + 4 * along_;
        one.rotation.set(snapped ? -Math.PI / 2 : 0, Math.sin(t * 0.7 + tag.phase) * 0.9, snapped ? tag.phase : swing * 0.2 + pull * 0.8);
        one.scale.setScalar(near_ ? 0 : tag.size);
        one.updateMatrix();
        item.sheets[k % 3].setMatrixAt(Math.floor(k / 3), one.matrix);
        const top = V(tag.x, 44, tag.z), to_ = V(x, y, z).sub(top);
        one.position.copy(top);
        one.quaternion.setFromUnitVectors(V(0, 1, 0), to_.clone().normalize());
        one.scale.set(near_ ? 0 : 1, snapped ? 0.001 : to_.length(), near_ ? 0 : 1);
        one.updateMatrix();
        item.threads.setMatrixAt(k, one.matrix);
      });
      for (const mesh of [item.threads, ...item.sheets]) mesh.instanceMatrix.needsUpdate = true;
    }
    if (swarm.group.visible) swarm.update(t, {share, centre: {x: heart.x, z: heart.z}, eye});
    if (storm.group.visible) storm.update(t, {share, heart: V(heart.x, 15.5, heart.z), eye});
    if (flyers.group.visible) flyers.set(t, B, eye);
    // the flood is placed once the eye is known, so no glass looms before it
    if (jackpot.group.visible) jackpot.update(t, {centre: {x: here.x, z: here.z + 2}, rise: 25 * smooth(0, 0.2, share) * smooth(1, 0.86, share), burst: t - glassAt.at, glassZ: glassAt.z,
      eye, rider: B, clear: cut.view === "floodGlass", tall: isTall});

    // ---------- the guest of this view ----------
    guestList.forEach((guest, n) => { guest.visible = cut.guest === n && !name && !kind && hall !== "auction"; });
    if (cut.guest !== undefined && !name && !kind) {
      const guest = guestList[cut.guest], mid = whereAt((cut.at + until) / 2);
      const hand = cut.view === "side" ? -side : side;
      guest.position.set(mid.x + hand * (isTall ? 6 : 10), 0, mid.z + (cut.view === "behind" ? 15 : 9));
      guest.rotation.y = cut.view === "side" ? side * 1.3 : side * 0.4;
      if (hides(guest.position.x, 5, guest.position.z, 4)) guest.visible = false;
      moth.flap(Math.sin(t * 8), Math.sin(t * 8 - 0.5));
      tinBird.userData.key.rotation.y = t * 4;
      tinBird.userData.wings.forEach((wing, n_) => { wing.rotation.z = (n_ ? -1 : 1) * Math.max(0, Math.sin(t * Math.PI * 5)) * 0.5; });
      tinBird.position.y = Math.max(0, Math.sin(beatShare * Math.PI)) * 0.7;
      snail.scale.set(1, 1 + Math.sin(t * 2.4) * 0.03, 1 + Math.sin(t * 2.4 + 1) * 0.04);
    }
    // the far wall goes round the eye
    halls[hall].far.position.set(eye.x, 0, eye.z);
    stage.render(t, at.snare * 0.25 + at.drop * 0.5 + (name === "tags" ? smooth(0.74, 0.76, share) * smooth(0.82, 0.77, share) : 0));
  };

  const facts = () => ({
    events: events.map((event) => `${event.name} ${event.from.toFixed(1)}-${event.to.toFixed(1)}`),
    loud: spans.map((span) => `${span.from.toFixed(1)}-${span.to.toFixed(1)}`),
    halls: hallFrom.map((from, n) => `${HALLS[n]} ${from.toFixed(1)}`),
    acts: acts.map((act) => `${act.kind}${act.good === undefined ? "" : ` ${GOODS[act.good]}`} ${act.from.toFixed(1)}`),
    auction: {from: auction.from, once, twice, gone}, end: endFrom, blows: blows.map((blow) => +blow.toFixed(1)),
    cuts: cuts.map((cut) => `${cut.view} ${cut.at.toFixed(1)}`),
  });
  // how far a foot that stands moves in a fiftieth of a second
  const check = (t) => {
    let slide = 0;
    if (paceAt(t) > 0 && paceAt(t + 0.02) > 0) {
      const a = gait(wayAt(t)), b = gait(wayAt(t + 0.02));
      a.forEach((foot, n) => { if (foot.stands && b[n].stands && wayAt(t + 0.02) - wayAt(t) < 1) slide = Math.max(slide, foot.world.distanceTo(b[n].world)); });
    }
    // how far the lowest point of any foot is over the floor, the wheel, the heap or the riding tag: below 0 it is in it
    draw(t);
    let low = 9;
    const at = V(), plane = V(0, 1, 0).applyEuler(tagUnder.rotation), onSeat = (t >= auction.from && t < auction.to) || actAt(t)?.kind === "weigh";
    if (!onSeat) for (const leg of beetle.legs) {
      leg.foot.updateWorldMatrix(true, true);
      leg.foot.traverse((part) => {
        const points = part.geometry?.attributes.position;
        for (let n = 0; points && n < points.count; n += 3) {
          at.fromBufferAttribute(points, n).applyMatrix4(part.matrixWorld);
          const floorAt = tagUnder.visible ? tagUnder.position.y - (plane.x * (at.x - tagUnder.position.x) + plane.z * (at.z - tagUnder.position.z)) / plane.y : footing(at.x, at.z);
          low = Math.min(low, at.y - floorAt);
        }
      });
    }
    return {slide, low};
  };
  return {draw, facts, check};
}
