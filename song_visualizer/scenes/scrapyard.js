// "Spit and Chrome": in a scrapyard at night an engine builds itself out of junk, piece by piece on the beat, and turns from rust to chrome.
import * as THREE from "three";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";
import {KIND, PAINT, buildMetalMaterial, buildSkies, hash, join, part} from "../kit/scrapyard-metal.js";
import {bolt, cylinder, gear, lampHead, pipe, plate, pressedCar, radio, rail, rod, scrap, spring, turned, wheel} from "../kit/scrapyard-parts.js";
import {buildCat, buildCrow, buildLampGlass, buildMoth} from "../kit/scrapyard-guests.js";
import {buildCarWall, buildGround, buildHall, buildHill, buildJunk, buildLampPost, buildMagnet, buildMirror, buildPress, buildRain, buildRamp, buildSigns, buildSky, meshOf} from "../kit/scrapyard-world.js";
import {buildFlames, buildSparkLines} from "../kit/scrapyard-fx.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const DROP = 107.4, BACK = 119.6, FADE = 174.5;
const COUGHS = [[115.9, 0.35], [117.2, 0.6], [118.45, 0.85]];
const ENGINE = V(0, 6.2, 0);

// shapes set down together: turned first, then moved
const place = (list, at, turn = [0, 0, 0], size = 1) => {
  const matrix = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(size, size, size));
  const shapes = [list].flat(Infinity);
  for (const shape of shapes) shape.applyMatrix4(matrix);
  return shapes;
};
const keys = (list, t) => {
  if (t <= list[0][0]) return list[0][1];
  for (let n = 1; n < list.length; n += 1) {
    if (t <= list[n][0]) return mix(list[n - 1][1], list[n][1], (t - list[n - 1][0]) / (list[n][0] - list[n - 1][0]));
  }
  return list.at(-1)[1];
};
const ease = (value) => smooth(0, 1, value);

// The places: sky, mirror, fog and lights of each
const WORLDS = {
  yard: {env: "rain", top: 0x050b22, middle: 0x12275a, low: 0x40486e, orb: 0x8aa8e0, way: [-0.5, 0.45, -1], fog: 0x141c36, thick: 0.0075, hemi: [0x8aa4f0, 0x50301c, 1.9], key: [0xd0dcff, 4.4, [16, 24, 26]], rim: [0xff9430, 3.4, [24, 12, -22]], lamp: 200, rain: 1, wet: 0.85, mirror: 1.5},
  hall: {env: "press", top: 0x050203, middle: 0x160605, low: 0x40120a, orb: 0xff6020, way: [0, 0.1, -1], fog: 0x10050a, thick: 0.0085, hemi: [0x5870c0, 0x0c0404, 0.9], key: [0xd4e6ff, 4.6, [-14, 26, 30]], rim: [0x38d0ff, 6, [14, 12, -28]], lamp: 30, rain: 0, wet: 0.25, mirror: 0.7},
  moon: {env: "moon", top: 0x040a1c, middle: 0x103454, low: 0x36406a, orb: 0xc8e8ff, way: [0.45, 0.42, -1], fog: 0x0e2238, thick: 0.0062, hemi: [0x5888c8, 0x141420, 1], key: [0xa8d8ff, 3.4, [24, 30, 14]], rim: [0x28e8c0, 3, [-24, 10, -16]], lamp: 150, rain: 0, wet: 0.3, mirror: 1.15},
  predawn: {env: "predawn", top: 0x101850, middle: 0x6a3c78, low: 0xe06850, orb: 0xff9868, way: [-0.3, -0.004, -1], fog: 0x4c2c4e, thick: 0.0052, hemi: [0x8c7cd0, 0x34181c, 1.1], key: [0xffa4a0, 2.6, [22, 14, 18]], rim: [0xff6c48, 3.4, [-10, 6, -28]], lamp: 130, rain: 0, wet: 0.3, mirror: 1.15},
  sunrise: {env: "sunrise", top: 0x2c54a8, middle: 0xd4888c, low: 0xffb454, orb: 0xffcc7c, way: [-0.3, 0.085, -1], fog: 0xc8805c, thick: 0.0036, hemi: [0xa8c0ff, 0x70401c, 1], key: [0xffc078, 3.2, [24, 13, 22]], rim: [0xff8838, 3.6, [-16, 9, -26]], lamp: 30, rain: 0, wet: 0.2, mirror: 1},
  canal: {env: "canal", top: 0x04121a, middle: 0x0e3c48, low: 0x60346a, orb: 0x80ffe0, way: [0.4, 0.3, -1], fog: 0x122a36, thick: 0.0065, hemi: [0x60d0c0, 0x301430, 0.9], key: [0xc8e8ff, 2, [20, 30, 20]], rim: [0xff40a8, 3, [-24, 10, -16]], lamp: 260, rain: 0, wet: 0.45, mirror: 1.1},
  field: {env: "dawn", top: 0x34508c, middle: 0xc87c94, low: 0xffba70, orb: 0xffd8a0, way: [0.55, 0.13, -1], fog: 0xd89880, thick: 0.0048, hemi: [0xa0b0ff, 0x805030, 1], key: [0xffc284, 2.8, [30, 15, 16]], rim: [0xff7880, 1.6, [-26, 9, -18]], lamp: 0, rain: 0, wet: 0.08, mirror: 0.8},
  shine: {env: "shine", top: 0x080e2e, middle: 0x2c2464, low: 0x9a5038, orb: 0xc0d0ff, way: [-0.4, 0.5, -1], fog: 0x221a3c, thick: 0.0055, hemi: [0x8090f0, 0x50240c, 0.9], key: [0xe0e8ff, 2.4, [-14, 30, 28]], rim: [0xff8a28, 2.4, [24, 12, -18]], lamp: 190, rain: 0, wet: 0.2, mirror: 0.95},
};
const worldAt = (t) => (t < 23.9 ? "yard" : t < 51.4 ? "hall" : t < 80.8 ? "canal" : t < DROP ? "field" : t < BACK ? "yard" : "shine");
// after the engine starts again the night moves on: each pair is [from, to, the sky it turns into]
const NIGHT = [[130, 134, "moon"], [144, 148, "predawn"], [157, 166, "sunrise"]];
const lightAt = (t) => {
  let now = WORLDS[worldAt(t)];
  if (t < BACK) return now;
  for (const [from, to, name] of NIGHT) {
    const share = smooth(from, to, t);
    if (share <= 0) break;
    const next = WORLDS[name];
    const colour = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), share).getHex();
    const triple = (a, b) => a.map((value, n) => mix(value, b[n], share));
    const lamp = ([hex, strength, at], [hex2, strength2, at2]) => [colour(hex, hex2), mix(strength, strength2, share), triple(at, at2)];
    now = {env: share < 0.5 ? now.env : next.env, top: colour(now.top, next.top), middle: colour(now.middle, next.middle), low: colour(now.low, next.low), orb: colour(now.orb, next.orb),
           way: triple(now.way, next.way), fog: colour(now.fog, next.fog), thick: mix(now.thick, next.thick, share), hemi: [colour(now.hemi[0], next.hemi[0]), colour(now.hemi[1], next.hemi[1]), mix(now.hemi[2], next.hemi[2], share)],
           key: lamp(now.key, next.key), rim: lamp(now.rim, next.rim), lamp: mix(now.lamp, next.lamp, share), rain: 0, wet: mix(now.wet, next.wet, share), mirror: mix(now.mirror, next.mirror, share)};
  }
  return now;
};

export function buildScrapyard({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  const stage = buildStage(renderer, {fov: 45, glow: 0.22, glowRadius: 0.35, glowFrom: 1.7, tallWider: 1.4, contrast: 0.3, contactShade: 1.6});
  const {scene, camera, isTall} = stage;
  const shared = {polish: {value: 0}, wet: {value: 1}, time: {value: 0}, heat: {value: 0}, centre: {value: ENGINE.clone()}, beat: {value: 0}};
  const metal = buildMetalMaterial(shared);
  const waiting = buildMetalMaterial(shared, {own: 0, tone: 0.34});       // what has not yet come stays dull, so the machine stands out of the junk
  const pulse = song.buildPulse();
  const skies = buildSkies(renderer);

  // ---------- when ----------
  const beatNear = (t) => {
    const near = [...pulse, ...song.kicks].filter((hit) => Math.abs(hit.t - t) < 0.4);
    return near.length ? near.reduce((best, hit) => (hit.s - Math.abs(hit.t - t) > best.s - Math.abs(best.t - t) ? hit : best)).t : t;
  };
  const order = ["press", "magnet", "ride"].map((name) => ({name, key: random()})).sort((a, b) => a.key - b.key).map((one) => one.name);
  const events = [55.2, 95.8, 150.5].map((from, n) => ({name: order[n], from: beatNear(from), to: beatNear(from) + 11}));
  const eventOf = (name) => events.find((event) => event.name === name);
  const eventAt = (t) => events.find((event) => t >= event.from && t < event.to);
  const PRESS = eventOf("press"), MAGNET = eventOf("magnet"), RIDE = eventOf("ride");
  const LAND = beatNear(RIDE.from + 0.8 * 11);
  // a joining never falls into an event or the dead engine
  const free = (t) => {
    for (const event of events) if (t > event.from - 0.6 && t < event.to + 0.8) return beatNear(event.to + 0.8 + (t - event.from) * 0.12);
    return beatNear(t);
  };

  // ---------- the machine ----------
  const machine = new THREE.Group(), body = new THREE.Group(), crane = new THREE.Group();
  scene.add(machine);
  machine.add(body);
  body.add(crane);
  crane.position.set(0, 6, -4.5);
  const pieces = [], spinners = [];

  // the engine, there from the first second
  const core = [];
  core.push(plate([[-1.7, 3.7], [1.7, 3.7], [2.35, 4.5], [2.35, 6.1], [1.1, 7.0], [-1.1, 7.0], [-2.35, 6.1], [-2.35, 4.5]], 8.6, PAINT.iron, {bevel: 0.25, kind: KIND.iron, seed: 2}));
  core.push(plate([[-1.3, 2.9], [1.3, 2.9], [1.75, 3.7], [-1.75, 3.7]], 7.2, PAINT.dark, {bevel: 0.2, seed: 3}));
  for (let z = -3.8; z <= 3.8; z += 0.95) for (const x of [-1, 1]) core.push(bolt([x * 2.34, 4.62, z], [x, 0, 0], 0.13, {seed: 4}), bolt([x * 1.6, 3.72, z], [x, -0.4, 0], 0.11, {seed: 5}));
  for (const hand of [-1, 1]) {
    const tilt = [0, 0, -hand * 0.6];
    for (const z of [-2.7, -0.8, 1.1]) {
      core.push(place(cylinder(0.88, 2.7, PAINT.iron, 6 + z), [hand * 1.05, 6.2, z], tilt));
      core.push(place(plate([[-0.85, 0], [0.85, 0], [0.6, 0.7], [-0.6, 0.7]], 1.5, PAINT.red, {bevel: 0.18, seed: 8}), [hand * 2.55, 8.4, z], tilt));
      core.push(pipe([[hand * 2.5, 7.6, z], [hand * 3.3, 7.5, z - 0.3], [hand * 3.35, 7.0, z - 1.2], [hand * 3.2, 6.75, z - 1.9]], 0.32, PAINT.iron, {seed: 9, kind: KIND.iron}));
      core.push(rod([hand * 0.5, 7.0, z + 0.9], [hand * 2.4, 8.9, z + 0.9], 0.11, PAINT.brass, {kind: KIND.brass}));
    }
    core.push(pipe([[hand * 3.2, 6.75, 0.6], [hand * 3.25, 6.7, -3], [hand * 3.6, 6.9, -4.6], [hand * 4.1, 7.6, -5.0]], 0.46, PAINT.iron, {seed: 10, kind: KIND.iron}));
  }
  core.push(turned([[0, 0], [1.0, 0], [1.15, 0.3], [0.7, 0.5], [0.7, 1.2], [0, 1.2]], PAINT.brass, {kind: KIND.brass, at: [0, 7.0, -0.8]}));
  core.push(turned([[0, 0], [1.5, 0], [1.85, 0.2], [1.85, 0.8], [1.55, 1.0], [0.5, 1.1], [0.3, 1.35], [0, 1.35]], PAINT.yellow, {sides: 36, at: [0, 8.2, -0.8], seed: 11}));
  for (let n = 0; n < 10; n += 1) core.push(bolt([Math.cos(n * 0.628) * 1.86, 8.7, -0.8 + Math.sin(n * 0.628) * 1.86], [Math.cos(n * 0.628), 0, Math.sin(n * 0.628)], 0.1));
  // the timing cover with its rim of bolts, and the two cylinders cut open at the front
  core.push(plate([[-1.5, 3.6], [1.5, 3.6], [1.9, 5.4], [0.9, 6.9], [-0.9, 6.9], [-1.9, 5.4]], 0.7, PAINT.teal, {bevel: 0.2, at: [0, 0, 4.55], seed: 12}));
  for (let n = 0; n < 12; n += 1) core.push(bolt([Math.cos(n / 12 * TAU) * 1.35, 5.15 + Math.sin(n / 12 * TAU) * 1.3, 4.92], [0, 0, 1], 0.12));
  for (const hand of [-1, 1]) {
    const sleeve = part(new THREE.CylinderGeometry(0.92, 0.92, 2.5, 24, 1, true, Math.PI / 2, Math.PI), PAINT.brass, {kind: KIND.brass, at: [0, 1.25, 0]});
    const back = part(new THREE.CircleGeometry(0.92, 24), PAINT.dark, {at: [0, 2.5, 0], turn: [-Math.PI / 2, 0, 0]});
    const lips = [-0.95, 0.95].map((x) => rod([x, 0, 0], [x, 2.6, 0], 0.11, PAINT.iron, {kind: KIND.iron}));
    const rings = [0.05, 0.9, 1.75, 2.55].map((y) => part(new THREE.TorusGeometry(0.97, 0.11, 8, 24, Math.PI).rotateX(-Math.PI / 2), PAINT.iron, {kind: KIND.iron, at: [0, y, 0]}));
    core.push(place([sleeve, back, ...lips, ...rings], [hand * 1.3, 6.45, 3.5], [0, 0, -hand * 0.6]));
  }
  const coreMesh = meshOf(core, metal);
  body.add(coreMesh);

  // PJ ABSI, stamped into a plate of the block
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 256;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#8a847a";
  pen.fillRect(0, 0, 768, 256);
  pen.strokeStyle = "#4a443c";
  pen.lineWidth = 10;
  pen.strokeRect(20, 20, 728, 216);
  pen.font = "bold 138px Impact, 'Arial Black', sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (const [shift, ink] of [[-5, "#e8e2d4"], [6, "#14100c"], [0, "#4c453c"]]) { pen.fillStyle = ink; pen.fillText("PJ ABSI", 384 + shift, 134 + shift); }
  for (let n = 0; n < 900; n += 1) { pen.fillStyle = `rgba(${90 + hash(n) * 60}, ${40 + hash(n + 1) * 30}, 10, 0.35)`; pen.fillRect(hash(n + 2) * 768, hash(n + 3) * 256, 2 + hash(n + 4) * 8, 2 + hash(n + 5) * 5); }
  const stamped = new THREE.CanvasTexture(canvas);
  stamped.colorSpace = THREE.SRGBColorSpace;
  stamped.anisotropy = 8;
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.4), new THREE.MeshStandardMaterial({map: stamped, bumpMap: stamped, bumpScale: 4, metalness: 0.75, roughness: 0.32}));
  badge.position.set(2.76, 5.3, 1.0);
  badge.rotation.y = Math.PI / 2;
  body.add(badge);
  body.add(meshOf([plate([[-2.3, -0.85], [2.3, -0.85], [2.3, 0.85], [-2.3, 0.85]], 0.2, PAINT.brass, {kind: KIND.brass, at: [2.52, 5.3, 1.0], turn: [0, Math.PI / 2, 0]}),
                   ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([z, y]) => bolt([2.72, 5.3 + y * 0.66, 1.0 + z * 2.16], [1, 0, 0], 0.11))], metal));

  // what moves in the engine: pistons, rockers, pulleys, fan and belt
  const pistons = [-1, 1].map((hand) => {
    const group = new THREE.Group();
    group.position.set(hand * 1.3, 6.45, 3.5);
    group.rotation.z = -hand * 0.6;
    const head = meshOf([turned([[0, 0], [0.74, 0], [0.76, 0.14], [0.68, 0.2], [0.76, 0.26], [0.68, 0.32], [0.76, 0.38], [0.76, 0.85], [0.6, 0.95], [0, 0.95]], PAINT.iron, {kind: KIND.iron, seed: 13}),
                         rod([0, 0.3, 0.35], [0, 0.3, 0.82], 0.16, PAINT.brass, {kind: KIND.brass})], metal);
    const link = meshOf([rod([0, -1.5, 0.3], [0, 0.3, 0.3], 0.17, PAINT.iron, {kind: KIND.iron}), bolt([0, -1.4, 0.48], [0, 0, 1], 0.2)], metal);
    group.add(head, link);
    body.add(group);
    return {head, link, hand};
  });
  const rockers = [];
  for (const hand of [-1, 1]) {
    for (const z of [-1.75, 0.15, 2.05]) {
      const arm = meshOf([plate([[-0.75, -0.14], [0.75, -0.1], [0.75, 0.14], [0, 0.3], [-0.75, 0.14]], 0.3, PAINT.brass, {kind: KIND.brass}), bolt([0, 0.02, 0.18], [0, 0, 1], 0.14), rod([-0.62, -0.7, 0], [-0.62, 0, 0], 0.09, PAINT.iron, {kind: KIND.iron})], metal);
      arm.position.set(hand * 2.2, 9.35, z);
      arm.scale.x = hand;
      body.add(arm);
      rockers.push({arm, hand, n: rockers.length});
    }
  }
  const PULLEYS = [{at: [0, 4.4], r: 1.15, paint: PAINT.red}, {at: [2.75, 5.7], r: 0.62, paint: PAINT.yellow}, {at: [0, 6.75], r: 0.72, paint: PAINT.iron}, {at: [-2.75, 5.9], r: 0.66, paint: PAINT.yellow}];
  for (const pulley of PULLEYS) {
    const mesh = meshOf([turned([[0, -0.3], [pulley.r, -0.3], [pulley.r, -0.2], [pulley.r * 0.86, -0.12], [pulley.r * 0.86, 0.12], [pulley.r, 0.2], [pulley.r, 0.3], [pulley.r * 0.7, 0.3], [pulley.r * 0.6, 0.16], [0, 0.16]], pulley.paint, {turn: [Math.PI / 2, 0, 0], seed: 14}),
                         ...[0, 1, 2, 3, 4].map((n) => bolt([Math.cos(n * 1.257) * pulley.r * 0.42, Math.sin(n * 1.257) * pulley.r * 0.42, 0.18], [0, 0, 1], pulley.r * 0.1)), bolt([0, 0, 0.18], [0, 0, 1], pulley.r * 0.22)], metal);
    mesh.position.set(pulley.at[0], pulley.at[1], 5.35);
    body.add(mesh);
    spinners.push({mesh, axis: "z", rate: 2.4 / pulley.r});
  }
  const fan = meshOf([...[0, 1, 2, 3, 4].map((n) => plate([[0.15, -0.16], [1.25, -0.36], [1.34, 0.16], [0.2, 0.2]], 0.06, PAINT.cream, {bevel: 0.02, seed: 15}).rotateX(0.5).rotateZ(n * 1.257)), bolt([0, 0, 0.15], [0, 0, 1], 0.24)], metal);
  fan.position.set(0, 6.75, 5.85);
  body.add(fan);
  spinners.push({mesh: fan, axis: "z", rate: 5.1});
  const beltPath = new THREE.CatmullRomCurve3([V(0, 3.2, 5.35), V(1.1, 3.9, 5.35), V(3.25, 5.3, 5.35), V(3.2, 6.2, 5.35), V(0.7, 7.45, 5.35), V(-0.3, 7.5, 5.35), V(-3.2, 6.55, 5.35), V(-3.45, 5.7, 5.35), V(-1.1, 3.8, 5.35)], true, "centripetal");
  const belt = meshOf([part(new THREE.TubeGeometry(beltPath, 120, 0.16, 8, true), PAINT.rubber, {kind: KIND.rubber})], metal);
  body.add(belt);
  const cogs = new THREE.InstancedMesh(join([part(new THREE.BoxGeometry(0.13, 0.3, 0.38), PAINT.iron, {kind: KIND.iron, seed: 16})]), metal, 46);
  cogs.frustumCulled = false;
  body.add(cogs);

  // ---------- the pieces that come ----------
  const addPiece = (name, shapes, at, {parent = body, from = null, spin = 0, flies = true} = {}) => {
    const geometry = join(shapes);
    geometry.computeBoundingBox();
    const home = geometry.boundingBox.getCenter(V()), span = geometry.boundingBox.getSize(V());
    geometry.translate(-home.x, -home.y, -home.z);
    const mesh = new THREE.Mesh(geometry, metal);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    if (parent === crane) home.sub(crane.position);
    mesh.position.copy(home);
    parent.add(mesh);
    const index = pieces.length;
    const world = parent === crane ? home.clone().add(crane.position) : home.clone();
    // where it lay in the yard: out on the side it belongs to, flat on the earth
    const side = Math.abs(world.x) > 0.8 ? Math.sign(world.x) : (index % 2 ? 1 : -1);
    const turn = 0.25 + hash(index + 3) * 1.1;
    const far = 13.5 + hash(index + 5) * 3.5 + (spin > 3 ? 7 : 0);       // the great wheels wait farther out, clear of the camera
    // wheels lie on their side, tall flat things on their face, long ones as they are
    const flat = (spin ? span.x : span.y > span.z ? span.z : span.y) / 2;
    const lie = from ?? V(side * Math.sin(turn) * far, Math.min(3.4, 0.25 + flat), Math.cos(turn) * far * (index % 3 ? 0.8 : -0.6));
    const tumble = new THREE.Quaternion().setFromEuler(spin ? new THREE.Euler(0, (hash(index + 7) - 0.5) * 2.4, Math.PI / 2)
      : new THREE.Euler(span.y > span.z ? -1.45 : 0.08, (hash(index + 7) - 0.5) * 2.4, (hash(index + 9) - 0.5) * 0.15));
    const stageSpot = lie.clone().multiplyScalar(0.62);
    stageSpot.y = lie.y + 0.1;
    const piece = {name, mesh, home, world, at: free(at), lie, tumble, stageSpot, spin, flies, index, parent, size: span.length() / 2};
    const out = world.clone().sub(ENGINE).normalize();
    // the seam lies on the outer face of the piece where it meets what is already there, so the weld is seen
    piece.seam = world.clone().lerp(ENGINE, 0.18).addScaledVector(out, Math.min(1.2, piece.size * 0.2));
    piece.seam.y += 0.6;
    piece.out = out;
    pieces.push(piece);
    return piece;
  };
  const wheelAt = (name, x, y, z, radius, wide, paint, at, extra = {}) => addPiece(name, place(wheel(radius, wide, paint, pieces.length), [x, y, z], [0, x < 0 ? Math.PI : 0, 0]), at, {spin: radius, ...extra});

  // the chassis
  for (const hand of [-1, 1]) {
    addPiece("rail", [...place(rail(17, 1.2, PAINT.red, hand + 3), [hand * 2.75, 3.3, -1.4]), rod([hand * 2.75, 3.3, -6], [hand * 0.5, 4, -5], 0.22, PAINT.iron, {kind: KIND.iron}), rod([hand * 2.75, 3.3, 3], [hand * 1.4, 4, 3], 0.22, PAINT.iron, {kind: KIND.iron})], hand < 0 ? 8.2 : 9.8);
  }
  for (const [z, at] of [[4.9, 11.4], [-6.2, 15.0]]) {
    addPiece("axle", [rod([-5, 2.6, z], [5, 2.6, z], 0.36, PAINT.iron, {kind: KIND.iron}), turned([[0, -0.8], [0.6, -0.5], [0.9, 0], [0.6, 0.5], [0, 0.8]], PAINT.dark, {turn: [0, 0, Math.PI / 2], at: [0, 2.6, z]}),
                      ...[-2.75, 2.75].flatMap((x) => [spring([x, 2.6, z], [x, 3.5, z], 0.5, 0.11, PAINT.yellow, 3), spring([x, 3.0, z - 1.4], [x, 3.5, z + 1.4], 0.2, 0.08, PAINT.iron, 4)])], at);
  }
  wheelAt("wheel", 5.4, 2.6, 4.9, 2.6, 1.6, PAINT.cream, 13.0);
  wheelAt("wheel", -5.4, 2.6, 4.9, 2.6, 1.6, PAINT.teal, 14.2);
  wheelAt("wheel", 5.3, 2.6, -6.2, 2.6, 1.6, PAINT.yellow, 16.6);
  wheelAt("wheel", -5.3, 2.6, -6.2, 2.6, 1.6, PAINT.red, 18.2);
  addPiece("bumper", [plate([[-4.4, 1.4], [4.4, 1.4], [5, 2.3], [-5, 2.3]], 0.6, PAINT.yellow, {at: [0, 0, 7.6], bevel: 0.14, seed: 21}), ...[-3.6, -1.8, 0, 1.8, 3.6].map((x) => bolt([x, 1.85, 7.92], [0, 0, 1], 0.2)),
                      ...[-2.75, 2.75].map((x) => rod([x, 2.9, 6.6], [x, 1.9, 7.5], 0.25, PAINT.iron, {kind: KIND.iron}))], 20.4);
  // the front, the lamps and the guards
  addPiece("grille", [...[-1, 1].map((hand) => rod([hand * 2.6, 2.3, 7.4], [hand * 1.9, 3.8, 6.6], 0.16, PAINT.iron, {kind: KIND.iron})), ...Array.from({length: 9}, (_, n) => rod([(n - 4) * 0.55, 1.5, 8], [(n - 4) * 0.45, 3.5, 6.9], 0.11, PAINT.iron, {kind: KIND.iron})),
                      rod([-2.1, 3.5, 6.9], [2.1, 3.5, 6.9], 0.17, PAINT.brass, {kind: KIND.brass})], 26.4);
  const lenses = [];
  // the glass of a headlamp: a hot bulb in the middle, a bright ring of mirror round it, flutes and a dark rim
  const glass = document.createElement("canvas");
  glass.width = 512;
  glass.height = 128;
  const brush = glass.getContext("2d");
  const fade = brush.createLinearGradient(0, 0, 0, 128);
  for (const [s, ink] of [[0, "#ffffff"], [0.13, "#ffe9b0"], [0.24, "#8a5a20"], [0.55, "#c08838"], [0.66, "#e8b868"], [0.8, "#5a3a18"], [1, "#181008"]]) fade.addColorStop(s, ink);
  brush.fillStyle = fade;
  brush.fillRect(0, 0, 512, 128);
  for (let n = 0; n < 32; n += 1) { brush.fillStyle = "rgba(20, 10, 0, 0.45)"; brush.fillRect(n * 16, 28, 6, 100); brush.fillStyle = "rgba(255, 240, 200, 0.35)"; brush.fillRect(n * 16 + 9, 28, 3, 80); }
  const fluted = new THREE.CanvasTexture(glass);
  fluted.colorSpace = THREE.SRGBColorSpace;
  for (const [hand, at] of [[1, 29.4], [-1, 32.6]]) {
    const lamp = addPiece("lamp", [...place(lampHead(1.0, hand > 0 ? PAINT.cream : PAINT.green, 22), [hand * 4.2, 8.3, 5.6]), pipe([[hand * 4.2, 7.3, 5.0], [hand * 4.0, 5.6, 5.4], [hand * 2.9, 3.6, 5.8]], 0.2, PAINT.iron, {kind: KIND.iron}),
                                  ...[-0.45, 0, 0.45].map((y) => rod([hand * 4.2 - 1.05, 8.3 + y, 6.12], [hand * 4.2 + 1.05, 8.3 + y, 6.12], 0.06, PAINT.iron, {kind: KIND.iron})), rod([hand * 4.2, 7.25, 6.15], [hand * 4.2, 9.35, 6.15], 0.06, PAINT.iron, {kind: KIND.iron})], at);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.92, 24, 8, 0, TAU, 0, 0.75).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({map: fluted}));
    lens.position.set(hand * 4.2, 8.3, 5.3).sub(lamp.home);
    lens.scale.z = 0.8;
    lamp.mesh.add(lens);
    lenses.push(lens);
  }
  const arc = (radius, thick, from, to) => [...Array.from({length: 13}, (_, n) => { const a = mix(from, to, n / 12); return [Math.cos(a) * radius, Math.sin(a) * radius]; }),
                                           ...Array.from({length: 13}, (_, n) => { const a = mix(to, from, n / 12); return [Math.cos(a) * (radius - thick), Math.sin(a) * (radius - thick)]; })];
  for (const [hand, z, paint, at] of [[1, 4.9, PAINT.teal, 34.8], [-1, 4.9, PAINT.cream, 36.8], [1, -6.2, PAINT.red, 38.8], [-1, -6.2, PAINT.blue, 40.4]]) {
    addPiece("fender", [...place(plate(arc(3.35, 0.24, 0.35, 2.8), 1.9, paint, {bevel: 0.07, seed: hand + z}), [hand * 5.4, 2.6, z], [0, Math.PI / 2, 0]), rod([hand * 2.75, 3.6, z], [hand * 4.8, 5.7, z], 0.14, PAINT.iron, {kind: KIND.iron}),
                        ...[0.7, 1.5, 2.3].map((a) => bolt([hand * 6.36, 2.6 + Math.sin(a) * 3.2, z - Math.cos(a) * 3.2], [hand, 0, 0], 0.13))], at);
  }
  for (const [hand, at] of [[1, 43.2], [-1, 46.0]]) {
    addPiece("hood", [...place(scrap(3.8, 2.4, hand > 0 ? PAINT.red : PAINT.yellow, hand + 31), [hand * 3.9, 10.2, 0.6], [-Math.PI / 2, -hand * 0.55, hand * Math.PI / 2]),
                      ...[-0.6, 1.8].map((z) => rod([hand * 2.6, 8.7, z], [hand * 3.7, 10.1, z], 0.14, PAINT.iron, {kind: KIND.iron}))], at);
  }
  const bigGear = addPiece("cog", [gear(2.0, 18, 0.55, PAINT.yellow, {at: [-4.0, 5.5, -1.2], turn: [0, -Math.PI / 2, 0], seed: 33})], 47.6);
  const smallGear = addPiece("cog", [gear(1.15, 11, 0.55, PAINT.red, {at: [-4.0, 5.5, 1.65], turn: [0, -Math.PI / 2, 0], seed: 34})], 49.4);
  const radiator = addPiece("pipes", [-1, 1].flatMap((hand) => [pipe([[hand * 2.4, 3.8, 4], [hand * 3.9, 4.1, 2.4], [hand * 3.9, 7.8, 1], [hand * 2.9, 8.9, -0.4], [hand * 1.6, 8.7, -0.8]], 0.3, PAINT.brass, {kind: KIND.brass})]), 50.4);

  // the crane, two great wheels and a tiny one
  const mast = [turned([[0, 0], [1.3, 0], [1.3, 0.5], [0.8, 0.8], [0, 0.8]], PAINT.dark, {at: [0, 5.6, -4.5]})];
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) mast.push(rod([x, 6, -4.5 + z], [x * 0.7, 17, -4.5 + z * 0.7], 0.19, PAINT.yellow, {seed: 41}));
  for (let y = 6.4; y < 16; y += 1.8) for (const z of [-0.55, 0.55]) mast.push(rod([-0.55, y, -4.5 + z], [0.55, y + 1.8, -4.5 + z], 0.09, PAINT.dark), rod([-0.55, y, -4.5 + z], [0.55, y, -4.5 + z], 0.09, PAINT.yellow));
  for (const x of [-1.6, 1.6]) mast.push(rod([x, 5.8, -3], [x * 0.3, 11, -4.2], 0.24, PAINT.iron, {kind: KIND.iron}));
  addPiece("mast", mast, 52.4, {parent: crane});
  const boom = [turned([[0, -1], [0.9, -0.7], [0.9, 0.7], [0, 1]], PAINT.dark, {at: [0, 17.2, -4.5], turn: [0, 0, Math.PI / 2]})];
  for (const x of [-0.5, 0.5]) boom.push(rod([x, 17.0, -4.5], [x * 0.5, 18.9, 7.4], 0.2, PAINT.yellow, {seed: 42}), rod([x, 18.4, -4.5], [x * 0.5, 19.7, 7.4], 0.14, PAINT.yellow, {seed: 43}), rod([x, 17.2, -4.5], [x * 0.7, 16.2, -6.3], 0.22, PAINT.yellow));
  for (let z = -4.5; z < 6.5; z += 1.6) { const share = (z + 4.5) / 11.9; boom.push(rod([-0.4, 17 + share * 1.9, z], [0.4, 18.4 + share * 1.3, z + 0.8], 0.08, PAINT.dark), rod([0.4, 18.4 + share * 1.3, z + 0.8], [-0.4, 17 + share * 1.9 + 0.3, z + 1.6], 0.08, PAINT.dark)); }
  boom.push(plate([[-1.2, -0.9], [1.2, -0.9], [1.2, 0.9], [-1.2, 0.9]], 1.6, PAINT.iron, {kind: KIND.iron, at: [0, 15.9, -6.6], bevel: 0.2}), turned([[0, -0.4], [0.7, -0.4], [0.5, 0], [0.7, 0.4], [0, 0.4]], PAINT.brass, {kind: KIND.brass, at: [0, 19.2, 7.6], turn: [0, 0, Math.PI / 2]}));
  // the jib stands raised from the head of the mast, its short tail down behind, so that mast and jib never make a cross against the sky
  const PIVOT = V(0, 17.2, -4.5), RAISE = 0.34;
  for (const shape of boom.flat(Infinity)) shape.translate(-PIVOT.x, -PIVOT.y, -PIVOT.z).rotateX(-RAISE).translate(PIVOT.x, PIVOT.y, PIVOT.z);
  const onJib = (x, y, z) => V(x, y, z).sub(PIVOT).applyAxisAngle(V(1, 0, 0), -RAISE).add(PIVOT);
  const boomPiece = addPiece("boom", boom, 54.0, {parent: crane});
  const hook = new THREE.Group();
  // it hangs from the raised tip on a cable long enough to reach down where it did
  hook.position.copy(V(0, 19.0, 7.9).sub(V(0, 17.2, -4.5)).applyAxisAngle(V(1, 0, 0), -0.34).add(V(0, 17.2, -4.5))).sub(crane.position);
  hook.add(meshOf([rod([0, 0, 0], [0, -1.1, 0], 0.07, PAINT.iron, {kind: KIND.iron})], metal));
  const low = new THREE.Group();
  low.position.y = -4;
  hook.add(low);
  low.add(meshOf([rod([0, 3, 0], [0, -5, 0], 0.07, PAINT.iron, {kind: KIND.iron}), turned([[0, -5.9], [0.5, -5.6], [0.6, -5.1], [0.3, -4.9], [0, -4.9]], PAINT.orange, {seed: 44}),
                   pipe([[0, -5.8, 0], [0, -6.5, 0], [0.1, -7.0, 0.45], [0, -6.8, 0.95], [0, -6.3, 1.0]], 0.2, PAINT.iron, {flanges: false, kind: KIND.iron})], metal));
  crane.add(hook);
  wheelAt("great wheel", 7.7, 4.3, -4.0, 4.3, 2.1, PAINT.orange, 68.6);
  wheelAt("great wheel", -7.7, 4.3, -4.0, 4.3, 2.1, PAINT.blue, 69.8);
  wheelAt("tiny wheel", 2.6, 0.95, 8.4, 0.95, 0.8, PAINT.red, 70.8);

  // the ribs of a bus over its back
  for (let n = 0; n < 6; n += 1) {
    const z = -2.2 - n * 1.35, wide = 4.9 - Math.abs(n - 2) * 0.12;
    const points = [[-wide, 3.6, z], [-wide - 0.2, 8.5, z], [-wide * 0.72, 12.3, z], [0, 13.6, z], [wide * 0.72, 12.3, z], [wide + 0.2, 8.5, z], [wide, 3.6, z]];
    const rib = [pipe(points, 0.24, n % 2 ? PAINT.cream : PAINT.green, {seed: 50 + n})];
    for (const [x, y] of [[-wide - 0.1, 6], [wide + 0.1, 6], [-wide - 0.15, 9], [wide + 0.15, 9], [-wide * 0.75, 12.2], [wide * 0.75, 12.2], [0, 13.75]]) rib.push(bolt([x, y, z + 0.22], [0, 0, 1], 0.16));
    if (n > 0) for (const x of [-1, 1]) rib.push(rod([x * (wide - 0.1), 9.4, z], [x * (wide - 0.1), 9.6, z + 1.35], 0.13, PAINT.iron, {kind: KIND.iron}), rod([x * wide * 0.7, 12.4, z], [x * wide * 0.72, 12.4, z + 1.35], 0.13, PAINT.iron, {kind: KIND.iron}));
    addPiece("rib", rib, 72.0 + n * 1.2);
  }
  // exhaust pipes stood up as an organ: the second equalizer
  const organ = [];
  for (let n = 0; n < 16; n += 1) {
    const x = -6 + n * 0.8, top = 14.2 + Math.min(n, 15 - n) * 0.82, z = -9.9 - (n % 2) * 0.7;
    const paint = [PAINT.iron, PAINT.brass, PAINT.iron, PAINT.red][n % 4];
    addPiece("organ pipe", [pipe([[x * 0.5, 4.6, -7.6], [x * 0.85, 5.6, z + 0.6], [x, 8, z], [x, top, z]], 0.34, paint, {kind: n % 4 === 1 ? KIND.brass : KIND.iron, flanges: false, seed: 60 + n}),
                            turned([[0.3, 0], [0.56, 0], [0.56, 0.22], [0.42, 0.3], [0.5, 0.75], [0.3, 0.75]], PAINT.brass, {kind: KIND.brass, sides: 16, at: [x, top - 0.3, z]}),
                            turned([[0.34, 0], [0.5, 0.05], [0.34, 0.3]], PAINT.iron, {kind: KIND.iron, sides: 14, at: [x, 9.6 + (n % 3) * 0.4, z]})], 81.4 + n * 0.74);
    organ.push({x, top, z});
  }
  // a car door for a wing, and a fin of plate
  const door = [plate([[0, -0.2], [5.6, 0.4], [6.3, 2.0], [5.4, 4.5], [2.6, 4.7], [0, 3.0]], 0.3, PAINT.blue, {bevel: 0.14, holes: [[4.6, 2.9, 0.1]], seed: 71}),
                plate([[0.9, 2.45], [2.7, 4.0], [5.0, 3.9], [5.45, 2.4]], 0.34, PAINT.glass, {kind: KIND.glass, bevel: 0.03, seed: 72}), rod([0.9, 2.45, 0.2], [5.5, 2.4, 0.2], 0.09, PAINT.iron, {kind: KIND.iron}), rod([4.2, 1.5, 0.26], [5.2, 1.6, 0.26], 0.13, PAINT.iron, {kind: KIND.iron})];
  for (let n = 0; n < 9; n += 1) door.push(bolt([0.4 + n * 0.62, 0.05 + n * 0.065, 0.17], [0, 0, 1], 0.09));
  const wing = addPiece("door wing", [...place(door, [5.3, 8.9, -2.6], [0, -0.18, 0.2]), pipe([[2.6, 8.2, -2.5], [4.4, 9.2, -2.6], [5.6, 9.8, -2.6]], 0.26, PAINT.iron, {kind: KIND.iron})], 93.2);
  const fin = addPiece("fin", [...place([plate([[0, 0], [6.4, 1.4], [6.0, 2.2], [4.6, 2.0], [4.0, 3.4], [2.6, 3.1], [1.4, 4.4], [0, 3.2]], 0.2, PAINT.orange, {bevel: 0.06, holes: [[1.6, 2.2, 0.55], [3.2, 1.9, 0.4]], seed: 73}), ...[0.6, 1.8, 3.0, 4.2].map((x) => bolt([x, 0.3 + x * 0.2, 0.12], [0, 0, 1], 0.12))], [-4.9, 9.6, -3.4], [0, Math.PI - 0.2, 0.12]),
                   pipe([[-2.4, 8.4, -3.2], [-3.8, 9.4, -3.3], [-5.2, 10.4, -3.4]], 0.24, PAINT.iron, {kind: KIND.iron})], 94.4);
  // the tower that the magnet's storm leaves behind
  // nothing of it reaches above the jib, which passes over it at about 18.4: a mast end there would cross the arm
  const post = [rod([-2.6, 9, -1.6], [-2.6, 17.9, -1.6], 0.45, PAINT.green, {seed: 81}), rod([-2.6, 14, -1.6], [-0.4, 9, -3], 0.2, PAINT.iron, {kind: KIND.iron}), rod([-2.6, 18, -1.6], [-4.8, 12, -2], 0.2, PAINT.iron, {kind: KIND.iron}),
                plate([[-0.85, -2], [0.85, -2], [0.85, 2], [-0.85, 2]], 0.9, PAINT.dark, {at: [-2.6, 15.8, -0.8], bevel: 0.2}),
                turned([[0, 0], [2.0, 0.25], [2.6, 0.9], [2.7, 1.15], [2.45, 1.0], [0, 0.35]], PAINT.cream, {at: [-5.0, 15.6, -1.6], turn: [0.9, 0, 0.6], seed: 82}), rod([-2.6, 13.4, -1.6], [-4.9, 15.5, -1.6], 0.2, PAINT.iron, {kind: KIND.iron}),
                turned([[0.5, 0], [0.62, 3.4], [0.95, 3.9], [0.8, 4.1], [0.5, 3.6]], PAINT.iron, {kind: KIND.iron, at: [0.2, 13.8, -1.8]}), rod([-2.6, 12.6, -1.6], [0.2, 15.0, -1.8], 0.22, PAINT.iron, {kind: KIND.iron}),
                ...place(scrap(3.0, 2.0, PAINT.yellow, 83), [0.4, 16.0, -0.9], [0, 0.25, -0.2]), ...place(scrap(2.4, 2.4, PAINT.red, 84), [-4.9, 15.6, -1.2], [0, -0.3, 0.7])];
  const tower = addPiece("tower", post, MAGNET.from + 10, {from: V(-2.6, 40, -1.6)});
  tower.at = MAGNET.from + 10;
  const signals = [PAINT.red, PAINT.yellow, PAINT.green].map((paint, n) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 10), new THREE.MeshBasicMaterial());
    eye.position.set(-2.6, 17.0 - n * 1.2, -0.25).sub(tower.home);
    tower.mesh.add(eye);
    tower.mesh.add(Object.assign(meshOf([turned([[0.5, 0], [0.62, 0], [0.62, 0.55], [0.56, 0.55]], PAINT.dark, {turn: [Math.PI / 2, 0, 0], at: eye.position.toArray()})], metal), {}));
    return {eye, color: new THREE.Color([0xff2410, 0xffa810, 0x20ff70][n])};
  });

  // ---------- its lanterns ----------
  const glowSpot = document.createElement("canvas");
  glowSpot.width = glowSpot.height = 128;
  const paint2d = glowSpot.getContext("2d"), round = paint2d.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [s, alpha] of [[0, 0.9], [0.18, 0.45], [0.5, 0.1], [1, 0]]) round.addColorStop(s, `rgba(255, 190, 90, ${alpha})`);
  paint2d.fillStyle = round;
  paint2d.fillRect(0, 0, 128, 128);
  const haloMap = new THREE.CanvasTexture(glowSpot);
  const halo = (size) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: haloMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
    sprite.scale.setScalar(size);
    return sprite;
  };
  const lantern = (parent, at) => {
    const group = new THREE.Group();
    group.position.copy(at);
    const cage = [turned([[0, 0.55], [0.75, 0.5], [0.35, 0.95], [0.1, 1.15], [0, 1.15]], PAINT.green, {seed: 99}), turned([[0, -0.85], [0.45, -0.75], [0.55, -0.55], [0, -0.55]], PAINT.brass, {kind: KIND.brass})];
    for (let n = 0; n < 4; n += 1) cage.push(rod([Math.cos(n * 1.571) * 0.58, -0.6, Math.sin(n * 1.571) * 0.58], [Math.cos(n * 1.571) * 0.58, 0.55, Math.sin(n * 1.571) * 0.58], 0.055, PAINT.iron, {kind: KIND.iron}));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshBasicMaterial());
    const glow = halo(5.5);
    group.add(meshOf(cage, metal, {cast: false}), bulb, glow);
    parent.add(group);
    return {group, bulb, glow};
  };
  const onPiece = (piece, x, y, z) => lantern(piece.mesh, V(x, y, z).sub(piece.parent === crane ? piece.home.clone().add(crane.position) : piece.home));

  // ---------- the small junk that comes on every strong beat ----------
  const bitMakers = [
    () => [gear(0.75, 12, 0.24, PAINT.yellow, {seed: 91})],
    () => [...scrap(1.7, 1.1, PAINT.red, 92)],
    () => [...scrap(1.3, 1.5, PAINT.teal, 93)],
    () => pipe([[-0.9, 0, 0], [-0.2, 0.05, 0.2], [0.3, 0.6, 0.15], [0.9, 0.65, 0]], 0.2, PAINT.iron, {kind: KIND.iron, seed: 94}),
    () => [spring([-0.8, 0, 0.15], [0.8, 0.2, 0.15], 0.28, 0.07, PAINT.iron, 95)],
    () => [turned([[0, 0], [0.62, 0], [0.7, 0.2], [0.5, 0.45], [0.25, 0.5], [0, 0.5]], PAINT.brass, {kind: KIND.brass, turn: [Math.PI / 2, 0, 0]}), ...[0, 1, 2, 3].flatMap((n) => bolt([Math.cos(n * 1.57) * 0.45, Math.sin(n * 1.57) * 0.45, 0.3], [0, 0, 1], 0.1))],
    () => [rod([-1.1, -0.5, 0], [1.1, 0.5, 0], 0.13, PAINT.cream, {seed: 96}), ...bolt([-1.1, -0.5, 0.1], [0, 0, 1], 0.2), ...bolt([1.1, 0.5, 0.1], [0, 0, 1], 0.2)],
  ];
  const bits = [];
  for (const hit of song.pickHits(song.kicks, 0.62, 0.3)) {
    const t = hit.t;
    if (t < 8 || (t > DROP && t < BACK) || t > 172 || eventAt(t)) continue;
    const spots = [() => V((random() < 0.5 ? -1 : 1) * (2.55 + random() * 0.2), 3.4 + random() * 2.6, -3.8 + random() * 7.4)];
    if (t > 11) spots.push(() => V((random() < 0.5 ? -1 : 1) * 3.1, 3.3 + random() * 0.4, -9 + random() * 14));
    if (t > 40) spots.push(() => V((random() < 0.5 ? -1 : 1) * (3.6 + random() * 0.8), 6.4 + random() * 2.2, -1.8 + random() * 4));
    if (t > 80) spots.push(() => V((random() < 0.5 ? -1 : 1) * 5.15, 4.8 + random() * 7, -2.2 - Math.floor(random() * 6) * 1.35), () => V((random() - 0.5) * 8, 12.6 + random() * 0.8, -2.2 - random() * 6.6));
    const spot = spots[Math.floor(random() * spots.length)]();
    const out = V(Math.sign(spot.x) || 1, 0.25 + random() * 0.6, random() - 0.4).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(Math.sign(spot.x) || 1, spot.y > 11 ? 1.5 : 0, 0).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), (random() - 0.5) * 2));
    bits.push({at: t, kind: Math.floor(random() * bitMakers.length), spot, out, quat, size: 0.55 + random() * 0.55, spin: V(random() - 0.5, random() - 0.5, random() - 0.5).normalize()});
  }
  const bitMeshes = bitMakers.map((make, kind) => {
    const mine = bits.filter((bit) => bit.kind === kind);
    const mesh = new THREE.InstancedMesh(join(make()), metal, Math.max(1, mine.length));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    body.add(mesh);
    return {mesh, mine};
  });

  // bolts that spin in and weld beads along each seam
  const studs = new THREE.InstancedMesh(join(bolt([0, 0, 0], [0, 1, 0], 0.3)), metal, pieces.length * 4);
  studs.frustumCulled = false;
  body.add(studs);
  const beadShape = join([part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length: 24}, (_, n) => V(-1.1 + n / 23 * 2.2, Math.sin(n * 2.1) * 0.05, Math.cos(n * 1.7) * 0.05))), 60, 0.13, 8), PAINT.iron, {kind: KIND.weld})]);
  const beads = new THREE.InstancedMesh(beadShape, metal, pieces.length);
  beads.frustumCulled = false;
  body.add(beads);

  // they go out one after the other in this order; the one on the hook stays
  const hookLamp = lantern(hook, V(0, -11.5, 0.4));
  const lamps = [onPiece(wing, 11.2, 11.0, -2.6), onPiece(fin, -11.0, 12.2, -3.4)];
  const eyes = lenses.map((lens, n) => {
    const glow = halo(5);
    glow.position.set(0, 0, 1.2);
    lens.add(glow);
    return {lens, glow};
  });
  lamps.push(eyes[0], eyes[1], onPiece(boomPiece, ...onJib(0, 18.2, 6.5).toArray()), hookLamp);
  const OUT = [175.3, 176.0, 176.7, 177.4, 178.2, 999];
  const lampLights = [0, 1, 2].map(() => new THREE.PointLight(0xffb050, 0, 22, 1.5));
  scene.add(...lampLights);

  // ---------- the yard ----------
  const ground = buildGround(shared);
  const sky = buildSky();
  const rain = buildRain(2600, shared);
  const junk = buildJunk(shared, random);
  const wall = buildCarWall(shared);
  const hall = buildHall(shared);
  const signs = buildSigns(shared, random);
  const press = buildPress(shared);
  const magnet = buildMagnet(shared);
  const ramp = buildRamp(shared, random);
  const lampPosts = [[-19, -6, 1], [19.5, -16, -1], [-25, 26, 1], [30, 20, -1]].map(([x, z, lean]) => buildLampPost(shared, [x, z], lean));
  scene.add(ground.mesh, sky.mesh, rain.lines, junk, wall.group, hall, signs, press.group, magnet.group, ramp.group, ...lampPosts.map((one) => one.group));
  const heap = junk.children.slice(-2);
  body.add(press.slab);
  const sparks = buildSparkLines(5000);
  const flames = buildFlames(28, shared);
  scene.add(sparks.lines, flames.mesh);
  // the soot of a cough: round soft clouds, lumpy at the rim, that burst from each stack and roll upward
  const sootPicture = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const sootPen = sootPicture.getContext("2d");
  for (let n = 0; n < 26; n += 1) {
    const turn = hash(n + 41) * 6.283, off = hash(n + 42) ** 0.5 * 34, wide = 14 + hash(n + 43) * 16;
    const x = 64 + Math.cos(turn) * off, y = 64 + Math.sin(turn) * off, fade = sootPen.createRadialGradient(x, y - wide * 0.3, 0, x, y, wide);
    const tone = Math.round(150 - (y - 64) * 1.5);
    fade.addColorStop(0, `rgba(${tone},${tone - 10},${tone - 18},0.6)`);
    fade.addColorStop(1, `rgba(${tone - 40},${tone - 48},${tone - 54},0)`);
    sootPen.fillStyle = fade;
    sootPen.fillRect(x - wide, y - wide, wide * 2, wide * 2);
  }
  const sootMap = new THREE.CanvasTexture(sootPicture);
  sootMap.colorSpace = THREE.SRGBColorSpace;
  const soot = COUGHS.flatMap(([from, strength]) => [-1, 1].flatMap((hand) => Array.from({length: 9}, (_, n) => {
    const cloud = new THREE.Sprite(new THREE.SpriteMaterial({map: sootMap, transparent: true, depthWrite: false, rotation: hash(n * 3 + hand + from) * 6.283}));
    scene.add(cloud);
    return {cloud, from: from + n * 0.035, strength, hand, n};
  })));
  const stackAt = V();

  // the guests
  const guests = new THREE.Group();
  scene.add(guests);
  const still = buildMetalMaterial(shared, {own: 0});
  guests.add(meshOf(place(pressedCar(9, PAINT.cream), [0, 0, 0]), still));
  guests.children[0].position.set(32, 1.3, 30);
  guests.children[0].rotation.y = 0.5;
  const cat = buildCat(), sleeper = cat.group;
  sleeper.position.set(31.7, 2.55, 30.2);
  sleeper.rotation.y = 0.12;
  const set = meshOf([...place(radio(), [-19, 3.55, 3], [0, 1.0, 0]), turned([[0, 0], [1.4, 0], [1.5, 0.15], [1.4, 0.3], [1.4, 2.3], [1.5, 2.45], [1.3, 2.55], [0, 2.5]], PAINT.red, {at: [-19, 0, 3], seed: 97})], still);
  const crow = buildCrow(), bird = crow.group, birdHead = crow.head;
  const nut = meshOf(bolt([0, 0, 0], [0, 1, 0], 0.13, {paint: PAINT.brass}), still);
  birdHead.add(nut);
  bird.scale.setScalar(1.25);
  guests.add(sleeper, set, bird);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), new THREE.MeshBasicMaterial({color: new THREE.Color(1.5, 0.95, 0.35)}));
  dial.position.set(0.9, 0.25, 0.72);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.02).translate(0, 0.16, 0), new THREE.MeshBasicMaterial({color: 0x501008}));
  needle.position.z = 0.01;
  dial.add(needle);
  const dialFrame = new THREE.Group();
  dialFrame.position.set(-19, 3.55, 3);
  dialFrame.rotation.y = 1.0;
  dialFrame.add(dial);
  guests.add(dialFrame);
  const insect = buildMoth(), moth = insect.group;
  const lampGlass = buildLampGlass();
  lampGlass.position.copy(lampPosts[0].light).add(V(0, 0.55, 0));
  guests.add(moth, lampGlass);
  // a light from behind that draws the edge of a dark guest
  const guestRim = new THREE.PointLight(0xa8c8ff, 0, 20, 1.3);
  scene.add(guestRim);

  // the pilot flame's little pipe, and the drop that runs down a bolt
  body.add(meshOf([pipe([[2.4, 6.6, 3.4], [3.2, 6.8, 3.5], [3.3, 7.3, 3.5]], 0.12, PAINT.brass, {kind: KIND.brass, flanges: false})], metal));
  const dripBolt = meshOf(bolt([-3.1, 1.9, 7.95], [0, 0, 1], 0.42), metal);
  body.add(dripBolt);
  // water: seen through in the middle, bright at its rim, with the lamp caught in it
  const water = new THREE.ShaderMaterial({transparent: true, depthWrite: false,
    vertexShader: "varying vec3 n, v; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `varying vec3 n, v;
      void main() {
        vec3 a = normalize(n), b = normalize(v);
        float rim = pow(1.0 - abs(dot(a, b)), 2.2);
        float high = pow(max(dot(a, normalize(vec3(-0.45, 0.62, 0.65))), 0.0), 90.0), low = pow(max(dot(a, normalize(vec3(0.3, -0.72, 0.6))), 0.0), 9.0);
        vec3 c = mix(vec3(0.3, 0.45, 0.7), vec3(0.85, 0.92, 1.0), rim) + vec3(1.6) * high + vec3(1.0, 0.55, 0.18) * low * 0.9;
        gl_FragColor = vec4(c, clamp(0.05 + rim * 0.8 + high + low * 0.55, 0.0, 1.0));
      }`});
  const tear = new THREE.LatheGeometry(Array.from({length: 17}, (_, n) => {
    const a = -Math.PI / 2 + n / 16 * Math.PI;
    return new THREE.Vector2(Math.cos(a) * (n > 10 ? 1 - (n - 10) * 0.05 : 1), Math.sin(a) + (n > 8 ? ((n - 8) / 8) ** 2 * 0.75 : 0));
  }), 32);
  const dew = new THREE.Mesh(tear, water), trail = Array.from({length: 16}, () => new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), water));
  body.add(dew, ...trail);
  const hill = buildHill(shared, random);
  const mirror = buildMirror(shared, ground, renderer.getSize(new THREE.Vector2()));
  scene.add(hill, mirror);
  // earth thrown up where the machine comes down
  const clods = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({color: 0x241408, roughness: 0.55, flatShading: true}), 320);
  clods.frustumCulled = false;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x8ab0e0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  scene.add(clods, ring);
  const burst = (from, t, reach) => {
    const age = t - from;
    clods.visible = age >= 0 && age < 2.4;
    ring.visible = false;
    if (!clods.visible) return;
    for (let n = 0; n < 320; n += 1) {
      const turn = hash(n + 0.2) * TAU, fast = (3 + hash(n + 0.4) * 13) * reach, rise = 4 + hash(n + 0.6) * 15 * reach;
      const gone = Math.min(age, (rise + Math.sqrt(rise * rise + 4)) / 24);
      const far = 6 + hash(n + 0.8) * 3 + fast * gone;
      dummy.position.set(Math.cos(turn) * far, Math.max(0.1, 0.3 + rise * gone - 12 * gone * gone), Math.sin(turn) * far * 1.1);
      dummy.rotation.set(n + gone * 9, n * 3 + gone * 7, n);
      dummy.scale.setScalar((0.08 + hash(n + 1.2) ** 3 * 0.5) * (age > 1.8 ? 1 - (age - 1.8) / 0.6 : 1));
      dummy.updateMatrix();
      clods.setMatrixAt(n, dummy.matrix);
    }
    clods.instanceMatrix.needsUpdate = true;
    ring.scale.set(7 + age * 40, 1, 8 + age * 44);
    ring.position.y = 0.3;
    ring.material.opacity = Math.max(0, 1 - age / 0.7);
  };
  const droplets = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({color: 0xe8ecf4, metalness: 1, roughness: 0.04, envMapIntensity: 1.6}), 160);
  droplets.frustumCulled = false;
  scene.add(droplets);
  const stormKinds = [() => [gear(1.1, 12, 0.3, PAINT.yellow)], () => [...scrap(2.6, 1.7, PAINT.red, 7)], () => pipe([[-1.4, 0, 0], [0, 0.4, 0.2], [1.4, 0, 0]], 0.25, PAINT.iron, {kind: KIND.iron}), () => [...scrap(1.8, 2.4, PAINT.teal, 8)]];
  const storm = stormKinds.map((make) => {
    const mesh = new THREE.InstancedMesh(join(make()), metal, 110);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
  });
  const extraWheels = [-1, 1].flatMap((hand) => [-1.6, 1.4, 7.0].map((z) => {
    const mesh = meshOf(place(wheel(2.0, 1.3, PAINT.cream, z + 9), [0, 0, 0], [0, hand < 0 ? Math.PI : 0, 0]), metal);
    machine.add(mesh);
    return {mesh, hand, z};
  }));

  // ---------- light ----------
  const hemi = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -26, right: 26, top: 30, bottom: -18, near: 2, far: 120});
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.05;
  const rim = new THREE.DirectionalLight();
  const sodium = lampPosts.slice(0, 2).map((one) => { const light = new THREE.PointLight(0xff9428, 0, 70, 1.7); light.position.copy(one.light); return light; });
  const fill = new THREE.PointLight(0xffa860, 40, 26, 1.6);
  const weld = new THREE.SpotLight(0xdce8ff, 0, 60, 1.25, 0.5, 1.4);
  weld.castShadow = true;
  weld.shadow.mapSize.set(1024, 1024);
  weld.shadow.bias = -0.001;
  const weldGlow = new THREE.PointLight(0xc8dcff, 0, 18, 1.6);
  const fire = new THREE.PointLight(0xff5a14, 0, 60, 1.4);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({color: new THREE.Color(5, 6, 8)}));
  const sideLight = new THREE.DirectionalLight(0xffd8a8, 0);
  scene.add(hemi, key, key.target, rim, ...sodium, fill, weld, weld.target, weldGlow, fire, flash, sideLight, sideLight.target);
  const pressLight = new THREE.PointLight(0x80b4ff, 0, 70, 1.6);
  scene.add(pressLight);
  scene.fog = new THREE.FogExp2(0, 0.007);

  // ---------- the camera ----------
  const VIEWS = {
    hero: {eye: [15, 9, 25], look: [0, 7, 0], fov: 46, drift: [4, 0.5, -2], tall: 1.15},
    side: {eye: [27, 8, 3], look: [0, 7.5, -1], fov: 44, drift: [-2, 1, 7], tall: 1.3},
    front: {eye: [3, 7.5, 27], look: [0, 7.5, 0], fov: 44, drift: [-6, 1, 0], tall: 1.1},
    low: {eye: [-15, 2.8, 17], look: [0, 8, -1], fov: 50, drift: [4, 0.4, 0], tall: 1.2},
    far: {eye: [32, 19, 50], look: [0, 8, -12], fov: 46, drift: [-8, 0, 0], tall: 1.0},
    eq: {eye: [-13, 11, 38], look: [0, 9, -30], fov: 48, drift: [8, 1, 0], tall: 1.0},
    top: {eye: [6, 31, 19], look: [0, 5, -2], fov: 46, drift: [-9, 0, -2], tall: 1.1},
    polish: {eye: [19, 11, 13], look: [1, 7, -3], fov: 38, drift: [-6, -1, 7], tall: 1.35},
    back: {eye: [-17, 17, -26], look: [0, 11, -5], fov: 46, drift: [10, 0, -1], tall: 1.15},
    pipes: {eye: [3, 21, 13], look: [0, 13.5, -9], fov: 46, drift: [-9, 1, 0], tall: 1.2},
    belt: {eye: [3.6, 6.6, 12], look: [0, 5.6, 4.6], fov: 40, drift: [-4.5, 0.6, 0], tall: 1.25, close: true},
    pistons: {eye: [6.5, 9.6, 10.5], look: [0.8, 7.2, 3.2], fov: 36, drift: [-5.5, 0, 0.5], tall: 1.2, close: true},
    plate: {eye: [9.5, 7.6, 0.4], look: [2.6, 5.3, 1.0], fov: 34, drift: [-1.2, -1.4, 2.6], tall: 1.5, close: true},
    wheel: {eye: [10.8, 4.6, 12.6], look: [3.6, 3.8, 2], fov: 46, drift: [1.5, 0.3, -3], tall: 1.15, close: true},
    hookDown: {eye: [4, 27.5, 13], look: [0, 6, 0], fov: 52, drift: [-5, 0, 0], tall: 1.05, close: true},
  };
  const cuts = [];
  const cutAt = (at, name, more = {}) => cuts.push({at, name, ...more});
  cutAt(0, "start");
  cutAt(3.6, "plate");
  cutAt(beatNear(6.4), "join", {piece: pieces[0]});
  for (const [from, to, names] of [[beatNear(10.6), 23.9, ["join", "belt", "wheel", "hero"]], [23.9, 51.4, ["low", "join", "pistons", "polish", "join", "eq"]], [51.4, DROP, ["hero", "wheel", "side", "hookDown", "eq", "belt", "join", "far", "pipes", "front", "polish", "plate", "low", "back", "top"]]]) {
    let t = from, n = 0;
    while (t < to - 1.6) {
      const inside = events.find((event) => t > event.from - 1.8 && t < event.to - 0.2);
      if (inside) { t = beatNear(inside.to); continue; }
      let name = names[n % names.length], piece = null;
      if (name === "join") {
        piece = pieces.find((one) => one.at > t + 1.2 && one.at < t + 7 && !eventAt(one.at));
        if (!piece) name = "side";
      }
      cutAt(t, name, {piece});
      n += 1;
      t = beatNear(t + (name === "join" ? Math.max(3.4, piece.at - t + 1.2) : t > BACK ? 3.9 : 4.7));
    }
  }
  for (const event of events) {
    if (event !== RIDE) cutAt(event.from, event.name, {event});
    else for (const [after, name] of [[0, "rideFold"], [1.7, "rideRamp"], [4.4, "rideSign"], [6.2, "rideFly"], [7.9, "rideLand"]]) cutAt(event.from + after, name, {event});
  }
  for (const event of events) if (event.to < BACK) cutAt(event.to, "hero");
  cutAt(DROP, "dew");
  cutAt(beatNear(112), "pilot");
  cutAt(115.5, "cough");
  cutAt(FADE, "end");
  // after the engine starts again, and after the ride, every stretch has a place, a distance and a light of its own
  for (const [at, name] of [[BACK, "hill"], [124.4, "roll"], [129.0, "moth"], [132.2, "above"], [136.4, "radio"], [139.5, "organ"], [143.4, "inside"], [146.6, "puddle"], [161.54, "cat"], [164.8, "sunside"], [169.6, "crest"]]) {
    cutAt(at === BACK || at > 161 ? at : beatNear(at), name);
  }
  // the crow takes its nut
  for (let n = cuts.length - 1; n >= 0; n -= 1) if (cuts[n].at > 13.6 && cuts[n].at < 18) cuts.splice(n, 1);
  cutAt(beatNear(14), "crow");
  cutAt(beatNear(17.2), "belt");
  cuts.sort((a, b) => a.at - b.at);

  // the plate tears in two: one half is flung off into the yard, the other comes down the left flank and hangs there as a guard
  const wearPlate = (go, from) => {
    const [left, right] = press.halves.map((one) => one.mesh);
    const local = (x, y, z, mesh) => mesh.position.set(x, y - from, z);
    local(mix(0, -6.6, ease(go * 1.5)), mix(from, 8.2, go * go), mix(0, -0.4, go), left);
    left.rotation.set(0, 0, ease(go * 1.25) * 1.42);
    left.scale.set(mix(1, 0.62, go), 1, mix(1, 0.55, go));
    const fly = clamp(go * 1.15);
    local(mix(0, 25, fly), Math.max(0.6, from + Math.sin(fly * Math.PI) * 5 - fly * fly * (from - 0.6)), mix(0, 9, fly), right);
    right.rotation.set(fly * 4.7, fly * 1.1, -fly * 6.45);
    right.scale.setScalar(mix(1, 0.8, fly));
  };

  // ---------- one frame ----------
  const dummy = new THREE.Object3D(), tmp = V(), tmp2 = V(), quat = new THREE.Quaternion(), colour = new THREE.Color();
  const running = (t) => (t < DROP ? 1 : t < BACK ? 0 : 1);
  const travel = (t) => {
    const way = (time) => song.travelled[clamp(Math.round(time * song.fps), 0, song.travelled.length - 1)];
    let total = way(Math.min(t, DROP)) + (t > BACK ? way(t) - way(BACK) : 0);
    for (const [at, strength] of COUGHS) total += t > at ? strength * 0.8 * (1 - Math.exp(-(t - at) * 3)) : 0;
    return total;
  };
  const sizeOf = (t) => keys([[0, 0.55], [8, 0.58], [20, 0.8], [50, 0.86], [56, 1]], t);

  // where the machine stands as a whole: only the ride takes it away
  const stance = (t) => {
    const out = {x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0};
    if (t < RIDE.from || t >= RIDE.to) return out;
    const u = (t - RIDE.from) / 11, land = (LAND - RIDE.from) / 11;
    if (u < 0.15) out.yaw = ease(u / 0.15) * Math.PI / 2;
    else if (u < 0.45) {
      const s = ((u - 0.15) / 0.3) ** 1.6;
      out.yaw = Math.PI / 2;
      out.x = s * 58;
      out.y = clamp((out.x - 20) / 30) * 13;
      out.pitch = smooth(14, 26, out.x) * 0.36;
    } else if (u < land) {
      let s = (u - 0.45) / (land - 0.45);
      s += 0.1 * Math.sin(TAU * s);                                                    // fast, then a long hang, then down
      const q = 1 - s;
      out.x = q * q * q * 58 + 3 * q * q * s * 92 + 3 * q * s * s * 26;
      out.y = q * q * q * 13 + 3 * q * q * s * 40 + 3 * q * s * s * 34;
      out.z = 3 * q * q * s * 26 + 3 * q * s * s * 34;
      out.yaw = Math.PI / 2 + ease(s) * Math.PI * 1.5;
      out.pitch = 0.36 * q - Math.sin(s * Math.PI) * 0.12;
      out.roll = Math.sin(s * Math.PI) * 0.16;
    } else {
      const age = t - LAND;
      out.yaw = TAU;
      out.y = -Math.exp(-age * 4) * Math.sin(age * 15) * 0.9;
    }
    return out;
  };

  const lampAt = lampPosts[0].light;
  // the crow stands on a drum out in the open
  const birdAt = (t) => { const take = ease((t - 14.5) / 1.2); return [-12 - take * 0.5, 5.35 + Math.max(0, Math.sin(t * 2.2)) ** 6 * 0.06, 27 + take * 0.4]; };
  guests.add(meshOf(turned([[0, 0], [1.3, 0], [1.4, 0.15], [1.3, 0.3], [1.3, 3.6], [1.4, 3.75], [1.2, 3.85], [0, 3.8]], PAINT.teal, {at: [-12.3, 0, 27.2], seed: 98}), still));
  // a small warm light that goes to whichever guest the camera is with
  const guestLight = new THREE.PointLight(0xffd8a8, 0, 16, 1.4);
  scene.add(guestLight);
  // the shots with a place of their own. `u` runs 0 to 1 through the shot, `w` is where the machine stands
  const SHOTS = {
    hill: (u) => ({eye: [mix(46, 36, u), mix(9, 12, u), mix(70, 62, u)], look: [0, 17, 0], fov: 42, tall: 0.9}),
    roll: (u) => ({eye: [mix(17, 15, u), mix(1.3, 2.2, u), mix(5.5, 1.5, u)], look: [6.6, 4.6, -3.2], fov: 50, tall: 1.05}),
    moth: (u) => ({eye: [lampAt.x - mix(3.6, 3.2, u), lampAt.y - 0.5, lampAt.z + mix(4.4, 3.9, u)], look: [lampAt.x - 0.62, lampAt.y - 0.3, lampAt.z + 0.37], fov: 35, tall: 1.12}),
    above: (u) => ({eye: [mix(12, -4, u), 42, mix(17, 22, u)], look: [0, 6, -1.5], fov: 44, tall: 0.95}),
    radio: (u) => ({eye: [mix(-12.6, -13.8, u), mix(5.4, 4.6, u), mix(8.6, 7.2, u)], look: [-18.7, 3.5, 3], fov: 34, tall: 1.25}),
    organ: (u) => ({eye: [mix(-13, 3, u), mix(10, 14, u), mix(-27, -29, u)], look: [0, 12.5, -7], fov: 46, tall: 1}),
    inside: (u) => ({eye: [mix(1.4, -0.6, u), mix(10.9, 10.5, u), mix(6.6, 5.6, u)], look: [-1.5, 7.9, 0], fov: 62, tall: 1}),
    puddle: (u) => ({eye: [mix(12, 9, u), mix(5.8, 5, u), mix(34, 32, u)], look: [mix(3, 2, u), 1.4, 15], fov: 50, tall: 1.05}),
    cat: (u) => ({eye: [mix(33.6, 33.0, u), mix(4.9, 4.6, u), mix(37.4, 36.4, u)], look: [31.9, 3.3, 30.5], fov: 30, tall: 1.3}),
    sunside: (u) => ({eye: [mix(-27, -22, u), mix(4.5, 7, u), mix(22, 14, u)], look: [0, 8.4, -1], fov: 44, tall: 1, low: 0.7}),
    crest: (u) => ({eye: [mix(-9, 6, u), mix(1.8, 2.6, u), mix(23, 22, u)], look: [0, 9.4, -1], fov: 50, tall: 0.95}),
    crow: (u, w, t) => { const [x, y, z] = birdAt(t); return {eye: [x + mix(1.4, 0.6, u), y + 0.1, z + mix(10.4, 9.2, u)], look: [x, y - 0.15, z], fov: 30, tall: 1.05}; },
    // the ride, each step seen so that one still tells it
    rideFold: (u) => ({eye: [mix(22, 25, u), 3.2, mix(20, 24, u)], look: [1, 5.5, 0], fov: 46, tall: 1}),
    rideRamp: (u, w) => (isTall ? {eye: [w.x + 2, w.y + 7, 47], look: [w.x + 8, w.y + 5, 0], fov: 46, tall: 1} : {eye: [32, 8, 56], look: [36, 10, 0], fov: 46}),
    rideSign: (u) => (isTall ? {eye: [112, 16, mix(30, 26, u)], look: [60, 21, 0], fov: 40, tall: 1} : {eye: [mix(100, 104, u), 15, mix(40, 34, u)], look: [60, 21, 0], fov: 46}),
    rideFly: (u, w) => ({eye: [w.x - 6, Math.max(3, w.y - 9), w.z + 36], look: [w.x, w.y + 7.5, w.z], fov: 46, tall: 1.05}),
    rideLand: (u, w) => ({eye: [mix(22, 19, u) + w.x * 0.5, 2.4, mix(31, 28, u) + w.z * 0.5], look: [w.x, Math.max(7, w.y + 6.5), w.z], fov: 50, tall: 0.95}),
  };

  const setView = (t, cut, next, at) => {
    const life = next - cut.at, u = (t - cut.at) / life;
    let eye = V(), look = V(), fov = 45;
    const view = VIEWS[cut.name];
    if (view) {
      look.set(...view.look);
      eye.set(...view.eye).addScaledVector(V(...view.drift), u - 0.5);
      const size = view.close ? 1 : sizeOf(t);
      if (!view.close) { look.y = mix(5.4, look.y, clamp((size - 0.55) * 2.2)); look.z *= size; }
      eye.sub(look).multiplyScalar(size * (isTall ? view.tall : 1)).add(look);
      fov = view.fov;
    } else if (cut.name === "start") {
      look.set(0, 6.2, 1);
      eye.set(mix(10.5, 8, ease(u)), mix(9.5, 8, u), mix(15, 11.5, ease(u)));
      if (isTall) eye.sub(look).multiplyScalar(1.12).add(look);
      fov = 42;
    } else if (cut.name === "join") {
      // beside the way the piece comes: the slide, the flight and the place it hits are all in view
      const piece = cut.piece, home = piece.world, side = Math.sign(piece.lie.x) || 1;
      const follow = ease((t - (piece.at - 1.1)) / 1.1);
      look.copy(piece.stageSpot).lerp(home, 0.55).lerp(tmp.copy(home).lerp(ENGINE, 0.2), follow);
      const far = 11 + Math.min(9, piece.size) * 1.1 - follow * 2.5;
      const round = Math.atan2(piece.lie.x, piece.lie.z) + side * (piece.lie.z >= 0 ? -0.95 : 0.95);
      eye.set(Math.sin(round) * 0.83, 0.56, Math.cos(round) * 0.83).multiplyScalar(far * (isTall ? 1.4 : 1)).add(look);
      fov = 45;
    } else if (cut.name === "press") {
      const e = (t - cut.event.from) / 11;
      look.set(0, keys([[0, 14], [0.3, 11], [0.6, 12], [1, 9]], e), 0);
      eye.set(keys([[0, 16], [0.3, 9], [0.62, -12], [1, -19]], e), keys([[0, 7], [0.3, 3], [0.62, 5], [1, 12]], e), keys([[0, 46], [0.3, 33], [0.62, 36], [1, 24]], e));
      if (isTall) eye.sub(look).multiplyScalar(1.12).add(look);
      fov = 48;
    } else if (cut.name === "magnet") {
      const e = (t - cut.event.from) / 11, round = keys([[0, 0.3], [0.7, -0.9], [1, -0.35]], e), far = keys([[0, 40], [0.4, 46], [0.75, 39], [1, 33]], e) * (isTall ? 1.12 : 1);
      look.set(0, keys([[0, 16], [0.2, 20], [0.7, 20], [1, 13]], e), 0);
      eye.set(Math.sin(round) * far, keys([[0, 6], [0.5, 18], [1, 11]], e), Math.cos(round) * far);
      fov = 52;
    } else if (SHOTS[cut.name]) {
      // each of these has its own tall distance, so none is drawn nearer again below
      const shot = SHOTS[cut.name](u, V(at.x, at.y, at.z), t);
      look.set(...shot.look);
      eye.set(...shot.eye);
      fov = shot.fov;
      if (isTall) {
        eye.sub(look).multiplyScalar(shot.tall ?? 0.9).add(look);
        if (shot.low && eye.y > look.y) eye.y = look.y + (eye.y - look.y) * shot.low;
      }
    } else if (cut.name === "dew") {
      look.set(-3.2, 2.0, 8.35);
      eye.set(mix(-5.1, -4.4, ease(u)), mix(2.9, 2.5, u), mix(11.6, 10.8, u));
      fov = isTall ? 30 : 29;
    } else if (cut.name === "pilot") {
      look.set(3.1, 7.1, 3.4);
      eye.set(mix(11, 9.4, ease(u)), 7.6, mix(1.0, 2.2, u));
      if (isTall) eye.sub(look).multiplyScalar(1.2).add(look);
      fov = 34;
    } else if (cut.name === "cough") {
      // from the front, so each cough's fire and soot burst out past both sides of it
      look.set(0, 8.5, -2);
      eye.set(6, 6, 33).addScaledVector(V(-2, 0, -5), ease(u));
      if (isTall) eye.sub(look).multiplyScalar(1.2).add(look);
    } else {
      // the end: it sits down before the first sunlight and its lamps go out
      look.set(0, 7.2, -1);
      eye.set(mix(15, 17, u), mix(4.6, 4, u), mix(26, 29, u));
      if (isTall) eye.sub(look).multiplyScalar(0.8).add(look);
      fov = 46;
    }
    // the tall frame stands nearer and lower, so the machine stays more than a third of its width and the ground is not half the picture
    if (isTall && !SHOTS[cut.name] && !["dew", "pilot", "end"].includes(cut.name)) {
      eye.sub(look).multiplyScalar(cut.name === "press" ? 0.76 : 0.82).add(look);
      if (eye.y > look.y && cut.name !== "top" && cut.name !== "hookDown") eye.y = look.y + (eye.y - look.y) * 0.75;
    }
    // the hit of every strong beat shakes the picture a little, a piece striking home jolts it
    const struck = pieces.reduce((most, piece) => (t >= piece.at && t < piece.at + 0.6 ? Math.max(most, Math.exp(-(t - piece.at) * 8) * Math.min(1, 0.4 + piece.size * 0.12)) : most), 0);
    const shake = song.pulse(song.kicks, t, 12) * running(t) * 0.05 + struck * 0.45;
    eye.x += Math.sin(t * 71) * shake;
    eye.y += Math.cos(t * 83) * shake;
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.fov = isTall ? Math.min(95, fov * 1.4) : fov;
    camera.updateProjectionMatrix();
    return {eye, look};
  };

  const draw = (t) => {
    const at = song.at(t), on = running(t), world = lightAt(t), event = eventAt(t);
    const kick = at.kick * on, hat = at.hat * on;
    let cutIndex = 0;
    while (cutIndex + 1 < cuts.length && cuts[cutIndex + 1].at <= t) cutIndex += 1;
    const cut = cuts[cutIndex], next = cuts[cutIndex + 1]?.at ?? song.seconds, onHill = cut.name === "hill", rolling = cut.name === "roll";
    shared.time.value = t;
    shared.beat.value = kick;
    shared.polish.value = keys([[0, 0], [8, 0], [23.9, 0.17], [51.4, 0.22], [55, 0.38], [80, 0.45], [95, 0.6], [DROP, 0.68], [BACK, 0.68], [131, 0.86], [146, 1.02]], t);
    shared.wet.value = world.wet;
    const phase = travel(t);
    sparks.clear();

    // the engine
    pistons.forEach(({head, link, hand}) => {
      const stroke = 0.62 + Math.sin(phase * 9 + (hand > 0 ? Math.PI : 0)) * 0.52 + kick * 0.14;
      head.position.y = stroke;
      link.position.y = stroke;
    });
    rockers.forEach(({arm, hand, n}) => { arm.rotation.z = hand * (Math.sin(phase * 9 + n * 2.1) * 0.13 + hat * 0.28); });
    for (const {mesh, axis, rate} of spinners) mesh.rotation[axis] = -phase * rate;
    for (let n = 0; n < 46; n += 1) {
      const s = (((n / 46 + phase * 0.13) % 1) + 1) % 1;
      beltPath.getPointAt(s, dummy.position);
      beltPath.getTangentAt(s, tmp);
      dummy.quaternion.setFromUnitVectors(tmp2.set(1, 0, 0), tmp);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      cogs.setMatrixAt(n, dummy.matrix);
    }
    cogs.instanceMatrix.needsUpdate = true;

    // the whole machine
    const where = stance(t);
    let dip = 0;
    for (const piece of pieces) {
      const age = t - piece.at;
      if (age > 0 && age < 1.4) dip -= Math.exp(-age * 4.5) * Math.sin(age * 17) * Math.min(0.42, 0.1 + piece.size * 0.05);
    }
    const sit = ease((t - 174.8) / 2.3);
    let crouch = 0, lift = 0, shake = 0;
    if (PRESS && t >= PRESS.from && t < PRESS.to) {
      const u = (t - PRESS.from) / 11;
      crouch = keys([[0.12, 0], [0.25, 1], [0.55, 1], [0.64, 0.45], [0.82, 0]], u);
      shake = u > 0.42 && u < 0.62 ? (u - 0.42) * 0.7 : 0;
    }
    if (MAGNET && t >= MAGNET.from && t < MAGNET.to) {
      const u = (t - MAGNET.from) / 11;
      const step = pulse.filter((hit) => hit.t > MAGNET.from + 1.6 && hit.t <= t).reduce((sum, hit) => sum + ease((t - hit.t) / 0.3), 0);
      lift = Math.min(8, step * 0.75) * (1 - ease((u - 0.72) / 0.2));
      shake = u > 0.1 && u < 0.8 ? 0.06 : 0;
    }
    machine.position.set(where.x + Math.sin(t * 47) * shake, where.y + lift + kick * 0.07 + (onHill ? 13.9 : 0), where.z + Math.cos(t * 39) * shake);
    machine.rotation.set(0, where.yaw, 0);
    body.position.set(0, dip - crouch * 0.5 + at.bass * 0.06 * on - sit * 2.3, 0);
    body.rotation.set(-where.pitch + kick * 0.008 - sit * 0.075, 0, where.roll + Math.sin(phase * 5) * 0.004 * on + sit * 0.02, "YXZ");
    body.scale.y = 1 - crouch * 0.22;
    shared.centre.value.set(0, 6.2, 0).applyMatrix4(new THREE.Matrix4().compose(machine.position, machine.quaternion, tmp.set(1, 1, 1)));

    // the crane nods and folds, the wing beats
    let fold = 0;
    if (event?.name === "press") fold = keys([[0.02, 0], [0.16, 1], [0.8, 1], [0.95, 0]], (t - event.from) / 11);
    if (event?.name === "ride") fold = keys([[0, 0], [0.14, 1], [0.86, 1], [0.98, 0]], (t - event.from) / 11);
    crane.rotation.x = fold * 0.42 + sit * 0.3;
    crane.rotation.y = Math.sin(phase * 0.7) * 0.22 * on * (1 - fold);
    hook.rotation.set(Math.sin(t * 2.3) * 0.11 - crane.rotation.x, 0, Math.sin(t * 1.7) * 0.09);
    hook.visible = t > 54 && fold < 0.6;

    // the pieces on their way
    let welding = null, heat = 0;
    for (const piece of pieces) {
      const age = t - piece.at, mesh = piece.mesh, home = piece.home;
      const shift = piece.parent === crane ? crane.position : null;
      mesh.visible = true;
      mesh.scale.setScalar(1);
      mesh.material = age < -2.1 ? waiting : metal;
      if (piece === tower) mesh.visible = age > -1.0;
      if (age >= 0) {
        const back = Math.exp(-age * 6) * Math.cos(age * 30) * 0.6;
        mesh.position.copy(home).addScaledVector(piece.out, age < 0.8 ? back : 0);
        mesh.quaternion.identity();
      } else {
        const lie = tmp.copy(piece.lie), stageSpot = tmp2.copy(piece.stageSpot);
        if (shift) { lie.sub(shift); stageSpot.sub(shift); }
        if (age < -2.1) {
          mesh.position.copy(lie);
          mesh.quaternion.copy(piece.tumble);
        } else if (age < -1.45) {
          const much = ease((age + 2.1) / 0.65);
          mesh.position.copy(lie).add(V(Math.sin(t * 43) * 0.1, Math.abs(Math.sin(t * 31)) * 0.45, Math.cos(t * 37) * 0.1).multiplyScalar(much));
          mesh.quaternion.copy(piece.tumble).multiply(quat.setFromAxisAngle(V(0, 0, 1), Math.sin(t * 29) * 0.09 * much));
        } else if (age < -0.8) {
          const s = ((age + 1.45) / 0.65) ** 1.7;
          mesh.position.copy(lie).lerp(stageSpot, s);
          mesh.position.y += Math.abs(Math.sin(s * 19)) * 0.22;
          mesh.quaternion.copy(piece.tumble).multiply(quat.setFromAxisAngle(V(0, 0, 1), Math.sin(s * 23) * 0.06));
        } else {
          const s = ((age + 0.8) / 0.8) ** 1.9, q = 1 - s;
          const over = V().copy(home).addScaledVector(piece.out, 4.5);
          over.y += 8;
          mesh.position.copy(stageSpot).multiplyScalar(q * q).addScaledVector(over, 2 * q * s).addScaledVector(home, s * s);
          mesh.quaternion.copy(piece.tumble).slerp(quat.identity(), ease(s * 1.1));
        }
        if (age > -1.45 && age < -0.75) {
          for (let n = 0; n < 9; n += 1) {
            const born = piece.at - 1.42 + n * 0.072, s = (clamp((born - piece.at + 1.45) / 0.65)) ** 1.7;
            const spot = piece.lie.clone().lerp(piece.stageSpot, s);
            spot.y = 0.15;
            sparks.shower(spot, born, t, {many: 14, speed: 7, life: 0.4, seed: piece.index * 13 + n});
          }
        }
      }
      if (piece.spin) {
        // on the spot the wheels spin and grind; on the ride they roll as far as the machine goes
        const roll = (rolling && age > 0 ? (t - cut.at) * 9 / Math.sqrt(piece.spin) : 0) + (event?.name === "ride" ? (Math.abs(where.x) + Math.abs(where.z)) / piece.spin : 0);
        mesh.quaternion.multiply(quat.setFromAxisAngle(V(1, 0, 0), roll));
        // sitting down, the wheels splay out and stay on the ground while the body sinks between them
        if (age > 0 && sit > 0) {
          const side = Math.sign(home.x);
          mesh.position.x += side * sit * 1.3;
          mesh.position.y += sit * 2.3;
          mesh.quaternion.premultiply(quat.setFromAxisAngle(V(0, 0, 1), side * sit * 0.24));
        }
      }
      if (age >= 0 && age < 1.3) {
        // it strikes, throws sparks, and a weld runs along the seam
        sparks.shower(piece.seam.clone().add(machine.position), piece.at, t, {many: 180, speed: 19, life: 0.85, seed: piece.index, warm: [3.6, 2.2, 0.9]});
        if (age > 0.18 && age < 1.0) welding = {piece, age};
      }
      if (age > 0.18) heat = Math.max(heat, Math.exp(-(age - 0.18) * 1.1));
    }
    shared.heat.value = heat;
    // gears that mesh, the wing that beats
    if (t > bigGear.at) bigGear.mesh.quaternion.setFromAxisAngle(V(1, 0, 0), phase * 1.3);
    if (t > smallGear.at) smallGear.mesh.quaternion.setFromAxisAngle(V(1, 0, 0), -phase * 1.3 * 18 / 11);
    if (t > wing.at + 0.6) wing.mesh.rotation.z = Math.sin(phase * 4.2) * 0.05 + kick * 0.09;

    // seams and bolts
    let stud = 0;
    pieces.forEach((piece, index) => {
      const age = t - piece.at;
      const along = tmp.set(piece.out.z, 0.15, -piece.out.x).normalize();
      dummy.position.copy(piece.seam);
      dummy.quaternion.setFromUnitVectors(V(1, 0, 0), along);
      dummy.scale.set(clamp((age - 0.18) / 0.72) * clamp(piece.size * 0.45, 0.5, 1.4), age > 0.18 ? 1 : 0, age > 0.18 ? 1 : 0);
      dummy.updateMatrix();
      beads.setMatrixAt(index, dummy.matrix);
      for (let n = 0; n < 4; n += 1) {
        const s = clamp((age - n * 0.07) / 0.3);
        dummy.position.copy(piece.seam).addScaledVector(along, (n - 1.5) * 0.55).addScaledVector(piece.out, 0.12 + (1 - s) * 1.6);
        dummy.quaternion.setFromUnitVectors(V(0, 1, 0), piece.out).multiply(quat.setFromAxisAngle(V(0, 1, 0), (1 - s) * 14));
        dummy.scale.setScalar(age > n * 0.07 ? 0.85 : 0);
        dummy.updateMatrix();
        studs.setMatrixAt(stud, dummy.matrix);
        stud += 1;
      }
    });
    beads.instanceMatrix.needsUpdate = studs.instanceMatrix.needsUpdate = true;
    // the white weld, its hard light
    weld.intensity = 0;
    weldGlow.intensity = 0;
    flash.visible = false;
    if (welding) {
      const {piece, age} = welding;
      const s = (age - 0.18) / 0.72, along = V(piece.out.z, 0.15, -piece.out.x).normalize();
      const spot = piece.seam.clone().addScaledVector(along, (s - 0.5) * 2.2 * clamp(piece.size * 0.45, 0.5, 1.4)).addScaledVector(piece.out, 0.25).add(machine.position);
      const flicker = 0.55 + hash(Math.floor(t * 30)) * 0.65;
      flash.position.copy(spot);
      flash.scale.setScalar(flicker);
      flash.visible = true;
      weldGlow.position.copy(spot).addScaledVector(piece.out, 0.6);
      weldGlow.intensity = 55 * flicker;
      weld.position.copy(spot).addScaledVector(piece.out, 3).add(V(0, 3, 0));
      weld.target.position.copy(spot).addScaledVector(piece.out, -3).add(V(0, -3, 0));
      weld.intensity = 260 * flicker;
      for (let n = 0; n < 4; n += 1) sparks.shower(spot, Math.floor(t * 12 - n) / 12, t, {many: 16, speed: 8, life: 0.5, seed: piece.index * 31 + Math.floor(t * 12 - n), warm: [2.6, 2.4, 2.2]});
    }

    // the small junk
    for (const {mesh, mine} of bitMeshes) {
      mine.forEach((bit, n) => {
        const age = t - bit.at, s = clamp((age + 0.6) / 0.6) ** 2;
        dummy.position.copy(bit.spot).addScaledVector(bit.out, (1 - s) * 9);
        dummy.position.y += Math.sin((1 - s) * Math.PI) * 2;
        if (age > 0 && age < 0.6) dummy.position.addScaledVector(bit.out, Math.exp(-age * 9) * Math.cos(age * 34) * 0.18);
        dummy.quaternion.copy(bit.quat).multiply(quat.setFromAxisAngle(bit.spin, (1 - s) * 9));
        dummy.scale.setScalar(age > -0.6 ? bit.size : 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        if (age >= 0 && age < 0.8) sparks.shower(bit.spot.clone().add(machine.position), bit.at, t, {many: 24, speed: 8, life: 0.45, seed: bit.at * 7});
      });
      if (!mine.length) { dummy.scale.setScalar(0); dummy.updateMatrix(); mesh.setMatrixAt(0, dummy.matrix); }
      mesh.instanceMatrix.needsUpdate = true;
    }
    // the heap is used up as the machine grows
    const left = keys([[6, 1], [20, 0.35], [50, 0.3]], t);
    for (const one of heap) one.scale.y = left;

    // the big press
    const inPress = PRESS && event === PRESS, pu = inPress ? (t - PRESS.from) / 11 : 0;
    press.group.visible = inPress;
    const top = PRESS.from > tower.at ? 22 : 16.2;
    press.slab.visible = inPress || t >= PRESS.to;
    let dark = 0, under = 0;
    if (inPress) {
      const low = keys([[0, 31], [0.1, 29], [0.25, top], [0.62, top], [0.8, 32]], pu);
      press.group.position.y = 46 * (1 - ease(pu / 0.07)) + 52 * ease((pu - 0.9) / 0.1);     // out of the sky and back into it, never through the machine
      press.ram.position.y = low + 0.6;
      dark = keys([[0.08, 0], [0.24, 1], [0.38, 1], [0.6, 0.4], [0.75, 0]], pu);
      under = keys([[0.34, 0], [0.42, 0.5], [0.58, 1], [0.66, 0.6], [0.85, 0]], pu);
      const bent = ease((pu - 0.42) / 0.18) * (1 - 0.45 * ease((pu - 0.82) / 0.16));
      press.bend(bent);
      press.slab.position.set(0, low / Math.max(0.7, body.scale.y) - 0.1, 0);
      wearPlate(ease((pu - 0.63) / 0.25), press.slab.position.y);
      if (pu > 0.25 && pu < 0.34) for (const x of [-9, -3, 3, 9]) sparks.shower(V(x, top, 2), PRESS.from + 2.75, t, {many: 80, speed: 18, life: 1, seed: x + 50});
      if (pu > 0.42 && pu < 0.64) for (let n = 0; n < 10; n += 1) sparks.shower(V(hash(n) * 16 - 8, top - 1, hash(n + 1) * 8 - 2), Math.floor(t * 5 - n * 0.3) / 5, t, {many: 30, speed: 12, life: 0.8, seed: n + Math.floor(t * 5)});
    } else if (t >= PRESS.to) {
      press.bend(0.55);
      press.slab.position.set(0, 16, 0);
      wearPlate(1, 16);
    }

    press.halves[1].mesh.visible = t < PRESS.to;
    if (rolling) for (let n = 0; n < 8; n += 1) sparks.shower(V(7.7, 0.15, -5.2), Math.floor(t * 16 - n) / 16, t, {many: 18, speed: 12, life: 0.5, lift: 0.35, seed: Math.floor(t * 16 - n)});

    // the magnet and its storm
    const inMagnet = MAGNET && event === MAGNET, mu = inMagnet ? (t - MAGNET.from) / 11 : 0;
    // it comes down on its chains for the storm and is hauled away with it
    magnet.group.visible = inMagnet;
    if (inMagnet) {
      magnet.group.position.set(Math.sin(t * 1.1) * 1.5 * (1 - ease((mu - 0.7) / 0.2)), keys([[0, 40], [0.16, 31], [0.72, 32], [1, 85]], mu), 0);
      magnet.rings.visible = mu > 0.08 && mu < 0.8;
      magnet.rings.children.forEach((ring, n) => { const s = (((t * 1.6 + n / 3) % 1) + 1) % 1; ring.scale.setScalar(0.5 + s * 0.8); ring.material.opacity = (1 - s) * 0.5; });
    }
    storm.forEach((mesh, kind) => {
      mesh.visible = inMagnet;
      if (!inMagnet) return;
      for (let n = 0; n < 110; n += 1) {
        const id = n * 4 + kind, rise = ease((mu - 0.08 - hash(id) * 0.16) / 0.22), fall = ease((mu - 0.72 - hash(id + 1) * 0.1) / 0.16);
        const turn = hash(id + 2) * TAU + (t - MAGNET.from) * (0.7 + hash(id + 3) * 1.1);
        const radius = 11 + hash(id + 4) * 20, high = 3 + hash(id + 5) * 30;
        const lie = tmp.set(Math.cos(hash(id + 2) * TAU) * radius * 1.2, 0.3, Math.sin(hash(id + 2) * TAU) * radius * 1.2);
        dummy.position.set(Math.cos(turn) * radius, high + Math.sin(t * 2 + id) * 1.4, Math.sin(turn) * radius);
        dummy.position.lerpVectors(lie, dummy.position, rise);
        dummy.position.lerp(tmp2.set(-2.6 + (hash(id + 6) - 0.5) * 2, 9 + hash(id + 7) * 14, -1.6 + (hash(id + 8) - 0.5) * 2), fall);
        dummy.rotation.set(turn * 1.7 * rise + id, turn * 2.3 * rise, id * 0.7);
        dummy.scale.setScalar((0.45 + hash(id + 9) * 0.75) * (1 - ease((fall - 0.7) / 0.3)));
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    signals.forEach(({eye, color}, n) => eye.material.color.copy(color).multiplyScalar((Math.floor(phase * 2.4) % 3 === n ? 3.2 : 0.16) * on));

    // the ride
    const inRide = event === RIDE, ru = inRide ? (t - RIDE.from) / 11 : 0;
    ramp.group.visible = inRide;
    const through = RIDE.from + 11 * (0.15 + 0.3 * 0.98);
    if (inRide) {
      ramp.group.position.y = -34 * (1 - ease(ru / 0.1)) - 34 * ease((ru - 0.9) / 0.1);
      ramp.breakSign(t - through);
      sparks.shower(V(62, 20, 0), through, t, {many: 420, speed: 30, life: 1.5, seed: 77, warm: [3, 2.2, 1.2]});
      for (let n = 0; n < 6; n += 1) sparks.shower(V(62, 15 + n * 2, -9 + n * 3.6), through + n * 0.06, t, {many: 40, speed: 16, life: 1, seed: n + 78, warm: n % 2 ? [0.8, 2.2, 3.4] : [3.4, 2, 0.6]});
      if (ru > 0.17 && ru < 0.45) for (let n = 0; n < 6; n += 1) sparks.shower(V(where.x - 6, where.y + 0.4, (n % 2 ? 5.4 : -5.4)), Math.floor(t * 14 - n) / 14, t, {many: 16, speed: 9, life: 0.5, seed: n + Math.floor(t * 14)});
      if (t >= LAND) for (let n = 0; n < 14; n += 1) sparks.shower(V(Math.cos(n / 14 * TAU) * 7, 0.3, Math.sin(n / 14 * TAU) * 8), LAND, t, {many: 40, speed: 17, life: 1.1, lift: 0.3, seed: n + 90});
    }
    const wheelsOut = inRide ? keys([[0.02, 0], [0.16, 1], [0.86, 1], [0.97, 0]], ru) : 0;
    for (const {mesh, hand, z} of extraWheels) {
      mesh.visible = wheelsOut > 0.01;
      mesh.position.set(hand * mix(2, 5.6, wheelsOut), mix(4, 2.0, wheelsOut) + body.position.y * 0.3, z - 1);
      mesh.rotation.set((Math.abs(where.x) + Math.abs(where.z)) / 2, 0, 0);
      mesh.scale.setScalar(wheelsOut);
    }
    droplets.visible = inRide && ru > 0.45 && t < LAND + 1.6;
    if (droplets.visible && t >= LAND) {
      // the puddles leap up all round where it lands
      const age = t - LAND;
      for (let n = 0; n < 160; n += 1) {
        const turn = hash(n + 0.31) * TAU, out = 7 + hash(n + 0.53) * 2 + (4 + hash(n + 0.77) * 13) * age;
        const rise = 8 + hash(n + 0.91) * 14;
        dummy.position.set(Math.cos(turn) * out, Math.max(0.1, rise * age - 13 * age * age), Math.sin(turn) * out);
        dummy.rotation.set(0, -turn, -0.5);
        const size = (0.08 + hash(n + 3) ** 3 * 0.4) * clamp((1.6 - age) / 0.5);
        dummy.scale.set(size * 0.8, size * 2.2, size * 0.8);
        dummy.updateMatrix();
        droplets.setMatrixAt(n, dummy.matrix);
      }
      droplets.instanceMatrix.needsUpdate = true;
    } else if (droplets.visible) {
      const age = t - (RIDE.from + 0.45 * 11);
      for (let n = 0; n < 160; n += 1) {
        dummy.position.copy(machine.position).add(V((hash(n) - 0.5) * 24, 2 + hash(n + 1) * 18, (hash(n + 2) - 0.5) * 24));
        dummy.position.add(V(Math.sin(n) * age * 0.7, Math.cos(n * 3) * age * 0.5 - age * 0.6, Math.cos(n) * age * 0.7));
        dummy.rotation.set(0, 0, hash(n + 4));
        const size = (0.07 + hash(n + 3) ** 3 * 0.42) * ease(age / 0.6);
        dummy.scale.set(size, size * (1 + Math.sin(t * 6 + n) * 0.18), size);
        dummy.updateMatrix();
        droplets.setMatrixAt(n, dummy.matrix);
      }
      droplets.instanceMatrix.needsUpdate = true;
    }

    // the drop on the bolt: over its rim from top to bottom, then it falls; small beads stay behind on its way
    if (inRide) burst(LAND, t, 1); else burst(176.9, t, 0.3);
    dew.visible = t >= DROP && t < 112.5;
    const s = (t - DROP) / 4.6, run = s < 0.35 ? s * 0.4 : 0.14 + (Math.max(0, s - 0.35) / 0.65) ** 1.8 * 0.86;
    const onRim = (share) => { const angle = mix(0.2, 3.14, clamp(share)); return V(-3.1 - Math.sin(angle) * 0.62, 1.9 + Math.cos(angle) * 0.62, 8.42 - clamp(share - 0.6) * 0.3); };
    if (dew.visible) {
      dew.position.copy(onRim(run));
      dew.position.y -= Math.max(0, run - 0.92) * 9;
      dew.scale.set(0.17, 0.2 * (1 + run * 0.3), 0.17);
    }
    trail.forEach((bead, n) => {
      const share = (n + 0.5) / trail.length;
      bead.visible = dew.visible && share < run - 0.1;
      bead.position.copy(onRim(share)).add(V((hash(n) - 0.5) * 0.07, 0, -0.07));
      bead.scale.setScalar(0.022 + hash(n + 5) ** 3 * 0.05);
    });

    // fire: the stacks, the organ and the pilot
    const snare = at.snare * on;
    const coughing = COUGHS.reduce((most, [from, strength]) => Math.max(most, t >= from ? strength * Math.exp(-(t - from) * 3.2) : 0), 0);
    let flame = 0;
    const mouth = (local, way, long, wide, strength) => {
      body.localToWorld(tmp.copy(local));
      tmp2.copy(way).applyQuaternion(body.getWorldQuaternion(quat));
      flames.set(flame, tmp, tmp2, long, wide, strength);
      flame += 1;
    };
    scene.updateMatrixWorld();
    for (const {cloud, from, strength, hand, n} of soot) {
      const age = t - from;
      cloud.visible = age > 0 && age < 2.4;
      if (!cloud.visible) continue;
      const gone = 1 - Math.exp(-age * 2.6), lump = hash(n * 7 + hand * 3 + from);
      body.localToWorld(stackAt.set(hand * 4.6, 7.6, 2.0));
      cloud.position.copy(stackAt).add(V(hand * (2 + lump * 4.5 * (0.5 + strength) + age) * gone, gone * (0.5 + hash(n + from) * 4) + age * 1.6, gone * (hash(n + hand + from) - 0.3) * 2));
      cloud.scale.setScalar((0.8 + gone * 2.4 + age * 0.9 + lump) * (0.55 + strength * 0.7));
      cloud.material.opacity = Math.min(1, age * 14) * (1 - age / 2.4) ** 1.2 * 0.92;
    }
    for (const hand of [-1, 1]) {
      const power = Math.max(snare, coughing, on * at.loud * 0.18) * (t < 172 ? 1 : 1 - ease((t - 172) / 3));
      mouth(V(hand * 4.1, 7.6, -5.0), V(hand * 0.45, 1, -0.25), 1.4 + power * 4.4, 0.45 + power * 0.65, Math.max(0, power - 0.2) * 1.25);
      // the backfire of a cough, out of each flank
      mouth(V(hand * 4.6, 7.6, 2.0), V(hand, 0.55, 0.15), 1.5 + coughing * 6, 0.5 + coughing * 1.4, coughing > 0.1 ? coughing * 1.6 : 0);
      if (coughing > 0.05) for (const [from, strength] of COUGHS) sparks.shower(V(hand * 4.6, 7.6, 2.0), from, t, {many: Math.round(90 * strength), speed: 12, lift: 0.8, life: 0.9, seed: from + hand});
    }
    organ.forEach(({x, top: high, z}, n) => {
      const piece = pieces.filter((one) => one.name === "organ pipe")[n];
      const level = t > piece.at + 0.3 ? song.bandAt(t, n / 15) * on * (t < FADE ? 1 : 0) : 0;
      const power = clamp((level - 0.22) * 1.5 + coughing * 0.6);
      mouth(V(x, high + 0.4, z), V(0, 1, 0), 0.5 + power * 4.4, 0.75, power);
    });
    const pilot = t >= 111.5 && t < BACK ? ease((t - 111.5) / 0.7) : 0;
    mouth(V(3.3, 7.34, 3.5), V(0, 1, 0), 0.55 + Math.sin(t * 17) * 0.05 + coughing * 2, 0.36, pilot);
    while (flame < 28) mouth(V(), V(0, 1, 0), 0, 0, 0);
    flames.finish();

    // lamps and lanterns: at the end they go out one after another, and the one on the hook stays
    const out = (n) => (t < 175.6 + n * 0.8 ? 1 : 0);
    let gone = 0;
    lamps.forEach((lamp, n) => {
      const burning = t < OUT[n] ? 1 : Math.max(0, 1 - (t - OUT[n]) * 7) * (Math.sin(t * 90) > 0 ? 1 : 0.3);
      if (t >= OUT[n]) gone += 1;
      const strength = burning * (t > FADE ? 1 : 0.55 + kick * 0.45 + coughing);
      if (lamp.lens) {
        lamp.lens.material.color.setRGB(1.25, 0.95, 0.55).multiplyScalar(Math.max(0.045, strength * (t > pieces.find((one) => one.name === "lamp").at ? 1 : 0.1)));
      } else {
        lamp.bulb.material.color.setRGB(3.4, 1.9, 0.55).multiplyScalar(Math.max(0.012, strength));
      }
      lamp.glow.material.opacity = strength * (t > FADE ? 1 : lamp.lens ? 0.25 : 0.4);
    });
    [lamps[0], lamps[1], hookLamp].forEach((lamp, n) => {
      lamp.group.getWorldPosition(lampLights[n].position);
      lampLights[n].intensity = lamp.glow.material.opacity * (t > FADE ? 110 : 40) * (t > 96 ? 1 : 0);
    });
    lamps.forEach((lamp) => { if (lamp.group) lamp.group.visible = t > 96; });

    // the wall of cars
    wall.update((share) => song.bandAt(t, share) * (on ? 1 : 0.1) * (t < 175.5 + share * 3 ? 1 : 0), kick);

    // the place
    const name = worldAt(t);
    scene.environment = skies[world.env];
    scene.environmentIntensity = world.mirror * (1 - dark * 0.3) * (t > 107.4 && t < BACK ? 0.7 : 1) * (1 - gone * 0.06);
    sky.uniforms.top.value.set(world.top);
    sky.uniforms.middle.value.set(world.middle);
    sky.uniforms.low.value.set(world.low);
    sky.uniforms.orb.value.set(world.orb);
    sky.uniforms.way.value.set(...world.way);
    sky.uniforms.time.value = t;
    // with every lamp that dies the morning is held back a little, so the ones left are seen
    const hush = (1 - gone * 0.075) * (1 - 0.2 * ease((t - 173.5) / 2));
    for (const tint of [sky.uniforms.top, sky.uniforms.middle, sky.uniforms.low, sky.uniforms.orb]) tint.value.multiplyScalar(hush);
    scene.fog.color.set(world.fog);
    scene.fog.density = world.thick;
    // under the press the sky and the sun are taken away, but a cold light from the front keeps the machine in sight
    const dim = (1 - dark * 0.72) * (t > DROP && t < BACK ? 0.55 : 1) * (1 - gone * 0.1) * (1 - 0.3 * ease((t - 173.5) / 2));
    pressLight.position.set(-13, 7, 17);
    pressLight.intensity = dark * 900;
    hemi.color.set(world.hemi[0]);
    hemi.groundColor.set(world.hemi[1]);
    // by the canal the night is lifted: more light from all round, and one lamp's worth from the side along the ground
    const night = ease((t - 54.5) / 1.5) * (1 - ease((t - 79.5) / 1.5));
    hemi.intensity = world.hemi[2] * dim * (1 + night * 0.8);
    renderer.toneMappingExposure = 1.2 + night * 0.3;
    sideLight.intensity = night * 3.2;
    sideLight.position.set(45, 14, 10).add(machine.position);
    sideLight.target.position.copy(machine.position).add(V(0, 4, 0));
    key.color.set(world.key[0]);
    key.intensity = world.key[1] * dim;
    key.position.set(...world.key[2]).add(machine.position);
    key.target.position.copy(machine.position).add(V(0, 6, 0));
    rim.color.set(world.rim[0]);
    rim.intensity = world.rim[1] * dim * (1 + at.snare * 0.25 * on);
    rim.position.set(...world.rim[2]);
    sodium.forEach((light, n) => { light.intensity = world.lamp * out(n) * (1 - dark * 0.9) * (0.9 + at.kick * 0.2 * on); });
    lampPosts.forEach((one, n) => {
      one.group.visible = name !== "field" && name !== "hall" && !inMagnet && !inRide && !onHill && !["puddle", "organ", "sunside", "crest", "end"].includes(cut.name);    // where the machine has the picture to itself
      one.bulb.material.color.setRGB(3.2, 1.6, 0.35).multiplyScalar(out(n) * (1 - dark * 0.9) + 0.03);
    });
    fill.position.set(5, 3.5, 9).add(machine.position);
    fill.intensity = (14 + kick * 18) * dim * (name === "field" ? 0.35 : 1);
    fire.position.set(0, inPress ? top - 9 : 4, inPress ? 6 : -14);
    fire.intensity = under * 700 + (name === "hall" ? 45 + kick * 55 : 0);
    fill.color.set(name === "hall" ? 0x9cc4ff : 0xffa860);
    // in the hall the loose junk is cleared away, so the machine stands on calm ground
    junk.children.forEach((one, n) => { if (n < 8) one.visible = name !== "hall"; });
    heap.forEach((one) => { one.visible = !onHill; });
    hill.visible = onHill;
    mirror.visible = name !== "field" && name !== "hall" && !onHill;
    ground.uniforms.canal.value = name === "canal" ? 1 : 0;
    ground.uniforms.dry.value = name === "field" ? 1 : 0;
    hall.visible = name === "hall";
    signs.visible = name === "field";
    rain.lines.visible = world.rain > 0;
    rain.uniforms.strength.value = world.rain * (1 - dark) * (t > DROP && t < BACK ? 0.75 : 1);

    // the guests
    const take = ease((t - 14.5) / 1.2);
    bird.position.set(...birdAt(t));
    bird.rotation.y = cut.name === "crow" ? 1.42 : 1.5 - take * 0.9;           // close up it sits side on, so its outline is whole
    // the head turns sharply on the beat, as a crow looks: to the front, to the side, at the eye that watches it
    let beatAt = 0;
    while (beatAt + 1 < pulse.length && pulse[beatAt + 1].t <= t) beatAt += 1;
    const looks = [[0, 0], [-0.75, 0.1], [-0.75, -0.14], [0.2, 0.05], [-1.15, 0], [-0.25, 0.22]];
    const lookOf = (n) => looks[Math.floor(hash(Math.floor(n / 2) + 5) * looks.length)];
    const snap = ease((t - (pulse[beatAt]?.t ?? 0)) / 0.11), was = lookOf(beatAt - 1), now = lookOf(beatAt);
    birdHead.rotation.set(mix(was[1], now[1], snap), mix(was[0], now[0], snap), 0);
    nut.position.set(0, -0.06, 0.93);
    nut.visible = take > 0.5;
    sleeper.scale.y = 1 + Math.sin(t * 1.9) * 0.03;                    // it breathes, and now and then an ear moves
    cat.head.rotation.z = -0.1 + Math.max(0, Math.sin(t * 2.3)) ** 12 * 0.07;
    needle.rotation.z = (at.loud - 0.5) * 2.2;
    const slow = cut.name === "moth";
    moth.position.copy(lampPosts[0].light).add(slow ? V(Math.sin(t * 2.4) * 0.22 - 1.25, Math.sin(t * 5) * 0.12 - 0.7, Math.cos(t * 2.4) * 0.15 + 0.75) :V(Math.sin(t * 7) * 1.1, Math.sin(t * 11) * 0.5 - 0.2, Math.cos(t * 7) * 1.1));
    // close up it shows the camera its back and both wings
    moth.rotation.set(slow ? 1.15 : 0.5, slow ? -0.62 + Math.sin(t * 2.4) * 0.3 : t * 7, 0, "YXZ");
    moth.scale.setScalar(slow ? 1.25 : 1);
    const guestAt = {crow: birdAt(t), cat: [33.5, 5.2, 33], radio: [-15.5, 5.5, 6], moth: [lampAt.x - 2.5, lampAt.y - 0.5, lampAt.z + 2.5]}[cut.name];
    guestLight.intensity = guestAt ? ({moth: 14, cat: 9}[cut.name] ?? 45) : 0;
    guests.visible = !event;                                            // in the big events the yard belongs to the machine
    if (guestAt) guestLight.position.set(guestAt[0] + (cut.name === "crow" ? 2.5 : 0), guestAt[1] + (cut.name === "crow" ? 0.6 : 0), guestAt[2] + (cut.name === "crow" ? 3 : 0));
    if (cut.name === "crow") guestLight.intensity = 9;
    // the light behind: cold for the crow in the rain, warm for the cat before the sunrise
    guestRim.intensity = cut.name === "crow" ? 34 : cut.name === "cat" ? 36 : 0;
    guestRim.color.set(cut.name === "cat" ? 0xffb060 : 0xa8c8ff);
    if (cut.name === "crow") guestRim.position.set(...birdAt(t)).add(V(-2.2, 2.2, -2.6));
    else if (cut.name === "cat") guestRim.position.set(30, 6, 26.5);
    const stroke = slow ? 13 : 40;
    insect.flap(Math.sin(t * stroke), Math.sin(t * stroke - 0.7));
    lampGlass.visible = slow;
    lampPosts[0].bulb.visible = !slow;
    if (slow) sodium[0].intensity = 16;
    moth.visible = (name === "yard" || name === "shine") && !inMagnet && !inRide && !onHill;

    setView(t, cut, next, {x: where.x, y: where.y + lift, z: where.z});
    rain.uniforms.centre.value.copy(camera.position);
    sparks.finish();
    stage.render(t, at.snare * 0.35 * on + at.drop * 0.6);
  };

  const facts = () => ({
    events: events.map((event) => ({name: event.name, from: +event.from.toFixed(2), to: +event.to.toFixed(2)})),
    land: +LAND.toFixed(2),
    pieces: pieces.map((piece) => `${piece.name} ${piece.at.toFixed(2)}`),
    bits: bits.length,
    cuts: cuts.map((cut) => `${cut.name} ${cut.at.toFixed(1)}`),
  });
  // the camera's height over the ground, and whether it stands in the box of a heap or in the hill of cars
  const boxes = heap.map((one) => new THREE.Box3().setFromObject(one));
  const check = () => {
    const eye = camera.position;
    const inHeap = boxes.some((box, n) => heap[n].visible && box.containsPoint(eye));
    const inHill = hill.visible && Math.hypot(eye.x - hill.position.x, eye.z - hill.position.z) < 34 && eye.y < 16;
    return {high: +eye.y.toFixed(2), inHeap, inHill};
  };

  return {draw, facts, check};
}
