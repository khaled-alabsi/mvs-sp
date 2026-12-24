// "Kaputte Schuhe": two old canvas shoes travel round a world built by hand from scraps on a table, as a stop motion film:
// the things move twelve times a second while the camera glides. A shoe shop claps "throw them away", the two clap back.
// Three times the world does more: it rolls up into a ball, their laces become a bridge, a fan blows it all away.
// Every moment is drawn from its own time alone.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {buildBridgeEvent, buildStormEvent, buildWorldEvent} from "../kit/oldshoes-events.js";
import {buildLens} from "../kit/oldshoes-lens.js";
import {buildCity, buildHome, buildIceberg, buildJungle, buildShop, buildVolcano} from "../kit/oldshoes-places.js";
import {buildBench, buildDesert, buildHills, buildPuddles, buildSea} from "../kit/oldshoes-sets.js";
import {buildShoe, hang} from "../kit/oldshoes-shoe.js";
import {V, boil, buildStuff, surface} from "../kit/oldshoes-stuff.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";

const STEPS = 12;                     // pictures a second the things move
const CUT_BEATS = 6;

// the light of each set: [the lamp, how strong, sky, floor, the dark room behind]
const LIGHT = {
  bench: [0xffd2a0, 170, 0x9aa8d0, 0x4a3020, 0x3a261c], hills: [0xffe0b0, 210, 0xb8d0f0, 0x6a5030, 0x33405c], puddles: [0xcfd8ff, 150, 0x8a9ad8, 0x303040, 0x1e2644],
  sea: [0xbcd4ff, 170, 0x8ab0f0, 0x203050, 0x152248], desert: [0xffc080, 230, 0xf0c8a0, 0x80502a, 0x5a3420], shop: [0xffd0c0, 140, 0xc0a0d0, 0x40202c, 0x2a1a30],
  city: [0xffc8a0, 170, 0x9a90e0, 0x402838, 0x241c44], volcano: [0xffb080, 180, 0xd09090, 0x4a2418, 0x3c1c20], jungle: [0xe8f0b0, 190, 0xa8d8a0, 0x2a4020, 0x14301c],
  iceberg: [0xd8ecff, 180, 0xc0e0ff, 0x304860, 0x1a3458], home: [0xffbc70, 160, 0xd0b0a0, 0x402418, 0x301c14], world: [0xffd8b0, 210, 0x90a8e0, 0x403028, 0x10142c],
  bridge: [0xffd8b8, 260, 0xa8c0f0, 0x403050, 0x1c2850], storm: [0xe8e0ff, 240, 0xa0a8d8, 0x383040, 0x202440],
};
const BUILD = {bench: buildBench, hills: buildHills, puddles: buildPuddles, sea: buildSea, desert: buildDesert, shop: buildShop, city: buildCity, volcano: buildVolcano,
  jungle: buildJungle, iceberg: buildIceberg, home: buildHome, world: buildWorldEvent, bridge: buildBridgeEvent, storm: buildStormEvent};
// the calm views of each place in turn: those that show what the place is
const VIEWS = {bench: ["wake", "sole", "slant"], hills: ["wide", "slant", "lace"], shop: ["gang", "inside", "soles"], puddles: ["sole", "above", "slant"],
  sea: ["slant", "wide", "sole"],desert: ["sole", "above", "wide"], city: ["wide", "slant", "sole"], volcano: ["wide", "slant", "sole"],
  jungle: ["above", "wide", "slant"], iceberg: ["wide", "slant", "sole"], home: ["arrive", "lean"]};

// a smoke ring of loose cotton: a thin ring, thick here and frayed there
function lumpyRing() {
  const shape = new THREE.TorusGeometry(0.17, 0.028, 8, 48);
  const spot = shape.attributes.position, at = new THREE.Vector3();
  for (let n = 0; n < spot.count; n += 1) {
    at.fromBufferAttribute(spot, n);
    const turn = Math.atan2(at.y, at.x);
    const out = V(Math.cos(turn) * 0.17, Math.sin(turn) * 0.17, 0);
    at.sub(out).multiplyScalar(1 + Math.sin(turn * 5) * 0.55 + Math.sin(turn * 13 + 2) * 0.3).add(out);
    spot.setXYZ(n, at.x, at.y, at.z);
  }
  shape.computeVertexNormals();
  return shape;
}

function buildRoom() {
  const material = new THREE.ShaderMaterial({
    uniforms: {tint: {value: new THREE.Color()}, shift: {value: 0}}, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 tint; uniform float shift; varying vec3 vDir;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        vec3 colour = tint * mix(1.25, 0.45, smoothstep(-0.05, 0.6, d.y));
        // lamps and shelves of the workshop, far out of focus
        vec2 at = vec2(atan(d.z, d.x) * 7.0, d.y * 9.0);
        vec2 cell = floor(at), f = fract(at) - 0.5;
        float one = chance(cell + shift);
        vec2 off = vec2(chance(cell + 3.1), chance(cell + 7.7)) - 0.5;
        float spot = smoothstep(0.34, 0.24, length(f - off * 0.4)) * step(0.82, one) * smoothstep(0.0, 0.08, d.y) * (1.0 - smoothstep(0.4, 0.7, d.y));
        colour += mix(vec3(1.0, 0.65, 0.3), vec3(0.45, 0.65, 1.0), step(0.93, one)) * spot * 0.2;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

export function buildOldshoes({renderer, song, random, study = ""}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const size = renderer.getSize(new THREE.Vector2());
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, size.x / size.y, 0.2, 500);
  const lens = buildLens(renderer, scene, camera);
  const {isTall} = lens;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const stuff = buildStuff();
  const seed = Math.floor(random() * 1e6);
  const room = buildRoom();
  const table = stuff.part(scene, new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), "wood", 0xc8b8a8);
  stuff.map.wood.repeat.set(9, 9);
  scene.add(room);

  const sets = {};
  Object.entries(BUILD).forEach(([name, build], n) => {
    sets[name] = build(stuff, buildRandom(seed + n * 977));
    sets[name].group.visible = false;
    scene.add(sets[name].group);
  });
  const own = buildRandom(seed + 5);
  const shoes = [true, false].map((left) => buildShoe(stuff, {left, random: own}));
  scene.add(...shoes.map((shoe) => shoe.group));

  // ---------- the tear in the right shoe's sole, and the tape that comes to it ----------
  const tear = new THREE.Group(), patch = new THREE.Group();
  {
    const shape = new THREE.Shape();
    [[-0.34, 0.02], [-0.16, 0.055], [-0.1, 0.02], [0.04, 0.085], [0.12, 0.035], [0.34, 0.03], [0.1, -0.03], [0.02, -0.075], [-0.08, -0.025], [-0.2, -0.04]].forEach(([x, y], n) => (n ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    stuff.part(tear, new THREE.ShapeGeometry(shape), "matte", 0x140c08);
    tear.position.set(0.32, 0.13, 0.585);
    const strip = surface(10, 14, (u, v) => V((u - 0.5) * 0.66 + (v > 0.99 || v < 0.01 ? boil(3, u * 40) * 0.04 : 0), (v - 0.5) * 0.52, Math.sin(v * Math.PI) * 0.04 + Math.sin(u * 19 + v * 27) * 0.006));
    // this strip is seen very close, so it gleams half as much as the other tape
    const taped = stuff.part(patch, strip, "tape", 0xffffff);
    taped.material = taped.material.clone();
    taped.material.color.multiplyScalar(0.6);
    taped.material.envMapIntensity *= 0.5;
    taped.material.roughness = 0.52;
    shoes[1].body.add(tear, patch);
  }
  // the smoke rings of the right shoe
  const smoke = Array.from({length: 5}, () => {
    const one = new THREE.Mesh(lumpyRing(), new THREE.MeshStandardMaterial({color: 0xaaa6a0, roughness: 1, emissive: 0x141210, transparent: true, opacity: 0.55, depthWrite: false}));
    scene.add(one);
    return one;
  });
  // drops that fly when a shoe lands in water
  const splash = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), stuff.of("glass", 0xbfe0ff), 60);
  splash.frustumCulled = false;
  scene.add(splash);

  const hemisphere = new THREE.HemisphereLight(0x9aa8d0, 0x4a3020, 0.55);
  const lamp = new THREE.SpotLight(0xffd8a8, 170, 60, 0.9, 0.8, 1.6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(4096, 4096);
  lamp.shadow.bias = -0.0003;
  lamp.shadow.normalBias = 0.025;
  lamp.shadow.radius = 4;
  const rim = new THREE.DirectionalLight(0x8fb0ff, 0.9);
  rim.position.set(6, 5, -7);
  const fill = new THREE.DirectionalLight(0xfff0e0, 0.35);
  fill.position.set(2, 3, 9);
  scene.add(hemisphere, lamp, lamp.target, rim, fill);

  // ---------- when things happen ----------
  const pulse = song.buildPulse();
  const beatAt = (t) => Math.max(0, pulse.findLastIndex((beat) => beat.t <= t));
  const onBeat = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const names = ["world", "bridge", "storm"].map((name) => [random(), name]).sort((one, two) => one[0] - two[0]).map(([, name]) => name);
  // [from, set]; the three events take their places in the order chance picks
  const plan = [[0, "bench"], [10, "hills"], [20, "shop"], [28, "puddles"], [36, names[0]], [48, "puddles"], [50.2, "tear"], [57.1, "sea"], [68, "desert"], [76, "shop"], [85, "city"],
    [96, "volcano"], [107, names[1]], [119, "iceberg"], [126, "shop"], [132, "jungle"], [139, "hills"], [146, names[2]], [158, "city"], [163.5, "sea"], [169.2, "home"]];
  const parts = plan.map(([from, set], n) => ({from: n ? onBeat(from) : 0, set, event: names.includes(set)}));
  parts.forEach((part, n) => { part.to = parts[n + 1]?.from ?? song.seconds; });
  const partAt = (t) => parts.findLast((part) => part.from <= t + 1e-4) ?? parts[0];

  const cuts = [];
  {
    let turn = 0;
    const seen = {};            // how many views each place has had, over all its visits
    for (const part of parts) {
      if (part.event || part.set === "tear") { cuts.push({from: part.from, to: part.to, part, view: part.event ? "event" : "tear"}); continue; }
      let at = part.from, n = 0;
      while (at < part.to - 0.05) {
        let to = pulse[beatAt(at + 0.05) + CUT_BEATS]?.t ?? part.to;
        if (to > part.to - 1.9) to = part.to;
        seen[part.set] = (seen[part.set] ?? 0) + 1;
        turn += 1;
        const view = VIEWS[part.set][(seen[part.set] - 1) % VIEWS[part.set].length];
        if (part.set === "home") to = n ? part.to : part.from + 3.5;
        cuts.push({from: at, to, part, view, hand: turn % 2 ? 1 : -1});
        at = to;
        n += 1;
      }
    }
  }
  const cutAt = (t) => cuts.findLast((cut) => cut.from <= t + 1e-4) ?? cuts[0];

  const momentAt = (t) => {
    const st = Math.floor(t * STEPS + 1e-4) / STEPS;
    const n = beatAt(st), next = pulse[n + 1]?.t ?? pulse[n].t + 0.61;
    const phase = clamp((st - pulse[n].t) / (next - pulse[n].t));
    const now = song.at(st);
    return {t, st, beatIndex: n, phase, beats: n + phase, kick: Math.max(now.kick, pulse[n].s * Math.exp(-(st - pulse[n].t) * 9)), snare: now.snare, hat: now.hat,
      loud: now.loud, band: (share) => song.bandAt(st, share), shout: undefined, walk: 0};
  };

  // where the two are on their way through a place
  const walkAt = (part, st) => mix(-4.6, 4.6, clamp((st - part.from) / (part.to - part.from)));

  // ---------- the two, on their way ----------
  const walking = (part, m, set) => {
    const [left, right] = shoes;
    const ground = set.ground ?? (() => 0);
    const apart = isTall ? 0.95 : 1.5;
    const sway = m.beats * Math.PI;
    const lace = (more) => (v, s) => { const p = hang(sway + s)(v, s); p.y += m.kick * 0.55 * v + more * v; p.z *= 1 + m.hat * 0.3; return p; };
    // the right one runs: a hop on every beat
    const hopR = Math.sin(Math.PI * m.phase);
    // the left one thinks: a longer step over two beats, with its head on one side
    const two = ((m.beatIndex % 2) + m.phase) / 2;
    const hopL = Math.sin(Math.PI * two);
    right.group.position.set(m.walk + apart, ground() + hopR * 0.6, 0.55);
    right.group.rotation.set(0, -0.12, 0);
    right.pose({squash: m.phase < 0.17 ? 0.13 : -hopR * 0.04, nod: Math.sin(m.phase * Math.PI * 2) * 0.17, talk: hopR * 0.25, lace: lace(hopR * 0.3)});
    left.group.position.set(m.walk - apart, ground() + hopL * 0.42, -0.75);
    left.group.rotation.set(0, 0.14, 0);
    left.pose({squash: two < 0.1 ? 0.11 : 0, nod: Math.sin(two * Math.PI * 2) * 0.1, lean: Math.sin(sway * 0.5) * 0.12, talk: m.snare * 0.3, lace: lace(hopL * 0.2)});
    if (set.swim) {
      for (const [shoe, side] of [[right, 1], [left, -1]]) {
        shoe.group.position.set(m.walk + side * 1.42, set.ferry.position.y + 0.02 + (side > 0 ? hopR : hopL) * 0.22, 0);
        shoe.group.rotation.set(0, 0, set.ferry.rotation.z);
        shoe.group.position.y += set.ferry.rotation.z * side * 1.42;
      }
    }
    if (set.window) {
      // in front of the shop: they face the window, and on their turn both slap their soles
      const theirs = Math.floor(m.beats / 2) % 2 === 0;
      for (const [shoe, side] of [[left, -1], [right, 1]]) {
        const up = theirs ? 0 : Math.sin(Math.PI * Math.min(1, m.phase * 1.4));
        shoe.group.position.set(side * (isTall ? 0.8 : 1.35), up * 0.85, 1.2 + (side > 0 ? 0.15 : 0));
        shoe.group.rotation.set(0, Math.PI / 2 - side * 0.3, 0);
        shoe.pose({nod: up * 0.75, squash: !theirs && m.phase > 0.72 ? 0.18 : theirs ? m.kick * 0.04 : 0, talk: up * 0.7 + (theirs ? 0.05 : 0.2), lace: lace(up * 0.7)});
      }
    }
  };

  const standing = (part, m, set) => {
    const [left, right] = shoes;
    const u = m.st - part.from;
    if (part.set === "bench") {
      // they wake: a lace stirs, one hops up, then the other, and off they go
      const go = smooth(6.0, part.to - part.from, u);
      for (const [shoe, side, start] of [[right, 1, 2.6], [left, -1, 3.8]]) {
        const awake = smooth(start, start + 0.3, u);
        const hop = awake * Math.sin(Math.PI * m.phase) * (u > start + 0.4 ? 0.3 : 0.55);
        shoe.group.position.set(side * (isTall ? 0.85 : 1.35) + go * 2.5, hop, side * 0.6);
        shoe.group.rotation.set(0, -side * 0.18, 0);
        shoe.pose({nod: awake * Math.sin(m.phase * Math.PI * 2) * 0.13, squash: awake && m.phase < 0.16 ? 0.11 : (1 - awake) * 0.03, talk: awake * 0.3,
          lace: (v, s) => { const p = hang(m.st * (0.6 + awake * 5) + s)(v, s); p.y += smooth(1.2, 2.0, u) * (1 - awake) * Math.sin(u * 7) * 0.5 * v * v + awake * m.kick * 0.5 * v; return p; }});
      }
      return;
    }
    if (part.set === "tear") {
      right.group.position.set(0.2, 0.0, 0.5);
      right.group.rotation.set(0, 0, 0);
      right.pose({lace: hang(0.6), talk: u < 4.6 ? -0.05 : 0.3});
      left.group.position.set(-2.9, 0, -1.5);
      left.group.rotation.set(0, 0.35, 0);
      left.pose({lace: hang(2), lean: 0.1, talk: smooth(4.8, 5.4, u) * 0.6});
      return;
    }
    // home: they lean on each other
    const rest = smooth(0.0, 3.4, u);
    for (const [shoe, side] of [[left, -1], [right, 1]]) {
      const hop = (1 - rest) * Math.abs(Math.sin(m.beats * Math.PI)) * 0.4;
      // side by side, toes to us, they come to rest and tip against each other
      shoe.group.position.set((1 - rest) * -3.5 + side * mix(1.35, 0.68, smooth(3.4, 4.6, u)), 0.1 + hop, side * 0.05);
      shoe.group.rotation.set(0, -Math.PI / 2 * smooth(1.2, 3.2, u) - side * 0.12, 0);
      const breathe = Math.sin(m.st * 1.8 + side) * 0.012;
      shoe.pose({lean: side * 0.2 * smooth(3.6, 5.0, u),squash: breathe + (m.st > song.seconds - 2.5 && side > 0 ? 0.02 : 0), talk: -0.08 * rest, lace: hang(side > 0 ? 1 : 2.4)});
    }
  };

  const eye = V(), aim = V(), subject = V();
  let fov = 32;
  const place = (target, yaw, pitch, wide, view = null) => {
    fov = view ?? (isTall ? 42 : 30);
    const far = wide / 2 / (Math.tan(fov * Math.PI / 360) * camera.aspect);
    aim.copy(target);
    // a tall picture looks over what it is about, so that stands low in the frame with its place above it
    if (isTall) aim.y += wide * 0.17 * Math.max(0, Math.cos(pitch * 1.3));
    eye.set(aim.x + Math.sin(yaw) * Math.cos(pitch) * far, aim.y + Math.sin(pitch) * far, aim.z + Math.cos(yaw) * Math.cos(pitch) * far);
  };

  // ---------- the camera of a calm view ----------
  const calm = (cut, t, set) => {
    const u = t - cut.from, share = clamp(u / Math.max(1, cut.to - cut.from)), hand = cut.hand ?? 1;
    // the eye glides with the two while they hop
    const x = set.window || cut.part.set === "bench" ? 0 : walkAt(cut.part, t);
    subject.set(x, 0.8, 0);
    if (cut.view === "slant") place(V(x, 0.85, -0.1), hand * (0.55 - share * 0.25), 0.3, isTall ? 5.6 : 9.4);
    else if (cut.view === "sole") place(V(x + (share - 0.5) * 0.8, 0.72, 0), hand * (0.16 - share * 0.3), 0.035, isTall ? 5.2 : 8.2);
    else if (cut.view === "above") place(V(x, 0.3, -0.2), hand * (0.3 + share * 0.4), 1.08 - share * 0.14, isTall ? 6.0 : 10.5);
    else if (cut.view === "ahead") place(V(x + 0.6, 0.85, -0.1), 1.2 - share * 0.22, 0.13, isTall ? 4.6 : 6.6);
    else if (cut.view === "lace") {
      place(V(x + 1.9, 0.9, -0.2), -1.18 + share * 0.3, 0.22, isTall ? 4.6 : 6.4);
    } else if (cut.view === "wide") place(V(x * 0.4, isTall ? 2.0 : 1.5, -1.6), hand * (0.2 - share * 0.4), 0.2 + share * 0.08, isTall ? 9.5 : 17.5);
    else if (cut.view === "wake") place(V(0.1, 0.8, 0), 0.5 - share * 0.3, 0.3 - share * 0.1, (isTall ? 6.2 : 9.6) - share * 1.6);
    else if (cut.view === "gang") { place(V(0, isTall ? 2.3 : 2.15, -1.2), hand * (0.2 - share * 0.3), 0.08, isTall ? 7.0 : 10.4); subject.set(0, 1.0, 0.9); }
    else if (cut.view === "inside") {
      // from behind the shop window: past the new shoes on their shelves at the two outside (the back wall is away)
      fov = isTall ? 62 : 42;
      eye.set(-1.8 + share * 3.6, 4.3, -8.0);
      aim.set(0, 1.4, 0.4);
      subject.set(0, 1.0, 1.2);
    } else if (cut.view === "soles") { place(V(0, 1.15, 0.7), hand * (0.62 - share * 0.2), 0.04, isTall ? 5.0 : 7.4); subject.set(0, 1.0, 1.2); }
    else if (cut.view === "arrive") { place(V(mix(-2.2, 0, share), 1.0, 0), 0.5 - share * 0.2, 0.2, isTall ? 6.4 : 10); subject.set(shoes[1].group.position.x, 0.8, 0); }
    else { place(V(0, 1.15, 0), 0.3 - share * 0.3,0.16 + share * 0.06, (isTall ? 4.8 : 7.2) + smooth(0.55, 1, share) * (isTall ? 1.6 : 4.5)); subject.set(0, 0.9, 0); }
  };

  // ---------- one moment ----------
  let state = null;
  const draw = (t) => {
    const cut = cutAt(t);
    const part = study ? {from: 0, to: 600, set: study} : cut.part;
    const set = sets[part.set === "tear" ? "bench" : part.set];
    for (const one of Object.values(sets)) one.group.visible = one === set;
    const m = momentAt(t);
    m.walk = walkAt(part, m.st);
    if (part.set === "bench") m.walk = 0;
    const u = m.st - part.from;
    if (set.window) m.shout = Math.floor(m.beats / 2) % 2 === 0 ? undefined : false;
    tear.visible = part.set === "tear" || part.set === "sea";
    patch.visible = tear.visible;
    splash.visible = false;

    let shot = null;
    set.move?.(m);
    if (set.back) set.back.visible = !(cut.view === "inside" && !study);
    for (const shoe of shoes) shoe.group.rotation.set(0, 0, 0);
    if (part.event) {
      const own = set.draw(t - part.from, part.to - part.from, {...m, st: m.st}, shoes);
      shot = own;
      place(own.aim, own.yaw, own.pitch, isTall ? own.tall : own.wide);
      subject.copy(own.aim);
    } else if (part.set === "tear") {
      standing(part, m, set);
      const at = V(0.52, 0.25, 1.09);
      if (u < 4.6) place(at, 0.16 - u * 0.03, 0.12, isTall ? 1.9 : 3.0);
      else place(V(-0.5, 0.75, 0.2), 0.35 - (u - 4.6) * 0.08, 0.24, isTall ? 5.4 : 7.6);
      subject.copy(at);
      // the tear gapes with the beat until the tape sits on it
      const stuck = smooth(3.4, 3.9, u);
      tear.scale.set(1, 0.5 + smooth(0.2, 1.2, u) * (1.3 + m.kick * 1.2) * (1 - stuck), 1);
      const down = smooth(0.9, 3.4, u);
      patch.position.set(0.32 + (1 - down) * Math.sin(u * 2.4) * 0.25, mix(1.7, 0.27, down), mix(1.15, 0.605, smooth(2.6, 3.4, u)));
      patch.rotation.set((1 - down) * 0.6, (1 - down) * -0.4, (1 - down) * 0.5 + 0.04);
      const press = smooth(3.4, 3.65, u) * (1 - smooth(3.65, 4.0, u));
      patch.scale.set(1 + press * 0.12, 1 + press * 0.1, 1);
    } else {
      if (part.set === "bench" || part.set === "home") standing(part, m, set);
      else walking(part, m, set);
      if (study) place(V(part.set === "shop" ? 0 : m.walk, 1.5, -1), 0.3, 0.22, isTall ? 8 : 14);
      else calm(cut, t, set);
      if (part.set === "sea") {
        tear.scale.set(1, 0.6, 1);
        patch.position.set(0.32, 0.27, 0.605);
        patch.rotation.set(0, 0, 0.04);
        patch.scale.set(1, 1, 1);
      }
    }

    // ----- splashes in the puddles -----
    if (set.puddles && !part.event) {
      const dummy = new THREE.Object3D();
      splash.visible = true;
      let count = 0;
      shoes.forEach((shoe, k) => {
        const x = shoe.group.position.x, z = shoe.group.position.z;
        const wet = set.puddles.some((one) => Math.hypot(x - one.x, (z - one.z) / 0.65) < one.r);
        const age = k ? m.phase : ((m.beatIndex % 2) + m.phase) / 2;
        for (let n = 0; n < 30; n += 1, count += 1) {
          const a = n * 2.4 + k, out = (0.9 + (n % 5) * 0.22) * age * 2.4;
          const alive = wet && age < 0.62;
          dummy.position.set(x + Math.cos(a) * (0.9 + out), Math.max(0.05, age * (3.2 + (n % 4)) - age * age * 7), z + Math.sin(a) * (0.4 + out * 0.6));
          dummy.scale.setScalar(alive ? 1 - age : 0.001);
          dummy.updateMatrix();
          splash.setMatrixAt(count, dummy.matrix);
        }
      });
      splash.instanceMatrix.needsUpdate = true;
    }

    // ----- the smoke of the right one -----
    scene.updateMatrixWorld(true);
    const right = shoes[1];
    const vent = right.body.localToWorld(right.hole.clone());
    const back = V(-1, 0, 0).applyQuaternion(right.group.quaternion);
    const last = part.set === "home" && t > song.seconds - 3.2;
    smoke.forEach((one, n) => {
      const age = part.set === "home" ? (n === 0 && last ? (t - (song.seconds - 3.2)) / 3 : 9) : ((m.st * 0.62 + n / 5) % 1);
      one.visible = age < 1 && part.set !== "tear";
      one.position.copy(vent).addScaledVector(back, 0.15 + age * 2.0);
      one.position.y += age * age * (part.set === "home" ? 2.4 : 1.1);
      one.quaternion.setFromUnitVectors(V(0, 0, 1), back.clone().add(V(0, age * 0.8, 0)).normalize());
      one.scale.setScalar(0.3 + age * 1.5);
      one.material.opacity = 0.6 * Math.sin(Math.min(1, age * 1.15) * Math.PI);
    });

    // ----- light -----
    const [colour, strength, sky, floor, dark] = LIGHT[part.set === "tear" ? "bench" : part.set];
    lamp.color.setHex(colour);
    const far = part.event ? 1.5 : 1;
    lamp.position.set(aim.x - 6 * far, aim.y + 10 * far, aim.z + 7.5 * far);
    lamp.target.position.copy(aim);
    lamp.intensity = (part.set === "tear" ? 0.55 : 1) * strength * far ** 1.5 * (1 + m.kick * 0.09);
    hemisphere.color.setHex(sky);
    hemisphere.groundColor.setHex(floor);
    hemisphere.intensity = part.set === "tear" ? 0.4 : 0.62;
    room.material.uniforms.tint.value.setHex(dark);
    room.material.uniforms.shift.value = Object.keys(LIGHT).indexOf(part.set) * 3.7;
    table.position.y = part.set === "sea" ? -2.2 : part.set === "iceberg" ? -1.2 : -0.015;

    // ----- the lens -----
    camera.fov = fov - m.kick * 0.5;
    camera.position.copy(eye);
    camera.position.y = Math.max(camera.position.y, 0.25);
    camera.lookAt(aim);
    camera.translateY(-m.kick * eye.distanceTo(aim) * 0.003);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    room.position.copy(camera.position);
    state = {cut, part, set};
    const sharp = camera.position.distanceTo(part.event ? aim : subject);
    lens.render(t, sharp, part.set === "tear" ? 0.75 : part.event || cut.view === "wide" ? 0.45 : 1);
  };

  const facts = () => ({
    events: parts.filter((part) => part.event).map((part) => `${part.set} ${part.from.toFixed(2)}-${part.to.toFixed(2)}`),
    scenes: parts.map((part) => `${part.from.toFixed(1)} ${part.set}`),
    cuts: cuts.map((cut) => `${cut.from.toFixed(1)} ${cut.part.set}:${cut.view}`),
  });

  // what a moment does wrong: `near`, how far the first solid thing stands before the lens, along five rays; `seen`, 1 when
  // what the view is about is inside the picture; `under`, how far a shoe's sole sinks under the floor of its place
  const ray = new THREE.Raycaster();
  const check = (t) => {
    draw(t);
    scene.updateMatrixWorld(true);
    const list = [];
    scene.traverseVisible((one) => { if (one.isMesh && !one.isInstancedMesh && one !== room && !one.material.transparent) list.push(one); });
    let near = 99, what = "";
    for (const [x, y] of [[0, 0], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      const hit = ray.intersectObjects(list, false)[0];
      if (hit && hit.distance < near) { near = hit.distance; what = `${x},${y}`; }
    }
    const at = subject.clone().project(camera);
    const seen = at.z < 1 && Math.abs(at.x) < 0.92 && Math.abs(at.y) < 0.92 ? 1 : 0;
    const under = state.part.event || state.part.set === "sea" ? 0 : Math.max(0, ...shoes.map((shoe) => -shoe.group.position.y));
    return {t, near, seen, under, view: `${state.part.set}:${state.cut.view} ${what}`};
  };

  return {draw, facts, check};
}
