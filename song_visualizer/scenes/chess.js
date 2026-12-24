// "Queen of the Wreckage": a chess queen of scrap against the whole white army on a board as large as a land. The fight is
// planned over the whole song (kit/chess-moves.js); each part has its own sky and weather (kit/chess-mood.js); three events
// change the whole picture (kit/chess-events.js). Everything is a function of the time.
import * as THREE from "three";
import {buildBrokenPiece, buildPiece, farShape, HEIGHT} from "../kit/chess-army.js";
import {buildEvents, EVENT_LONG, planEvents} from "../kit/chess-events.js";
import {buildComrades, buildGuests, buildHeap, buildRustArmy, HEAP_HIGH} from "../kit/chess-friends.js";
import {buildBoard, buildFar, buildPuffs, buildSky, puffMap} from "../kit/chess-land.js";
import {buildMaterials, hash} from "../kit/chess-mat.js";
import {applyMood, buildWeather, MOOD_PLAN} from "../kit/chess-mood.js";
import {ATTACKS, BREATHS, curve, END, fightPose, foePose, planFight, STOP} from "../kit/chess-moves.js";
import {fling} from "../kit/chess-pawn.js";
import {buildQueen} from "../kit/chess-queen.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const CHIPS = 80;                                  // marble splinters of one blow
const SHARDS = 50;                                 // scraps of her that one blow knocks off
const FREE = 17;                                   // nothing white stands so near her, but what she fights
const AGES = 18, SEAMS = 8;                        // the smoke of her robe: moments back and places on her
const END_EYE = END - 1.2;

// `study`: "move:24.17" holds the eye still beside the move at that second, for a strip of stills
export function buildChess({renderer, song, random, study = ""}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 34, glow: 0.11, glowRadius: 0.25, glowFrom: 2.4, contrast: 0.18, tallWider: 1.35, contactShade: 0.9, background: 0x24385a});
  const {scene, camera, isTall} = stage;
  const m = buildMaterials();
  const soft = puffMap();

  // what the metal and the marble mirror: the sky above, warm ground below, one bright side
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x6a6470);
  const panel = (w, h, at, colour, shine) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(shine), side: THREE.DoubleSide}));
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel(40, 16, [0, 18, -8], 0x8ab0e0, 1.6);
  panel(9, 14, [-11, 12, 11], 0xffe8c8, 7);
  panel(6, 18, [18, 6, -4], 0xffa070, 1.6);
  panel(40, 40, [0, -14, 0], 0x7a5a44, 0.8);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.03).texture;
  scene.environmentIntensity = 0.75;
  scene.fog = new THREE.FogExp2(0xb8847a, 0.0034);

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.05;
  const hemi = new THREE.HemisphereLight(0x9ab8e8, 0x8a4a24, 0.75);
  const back = new THREE.DirectionalLight(0xff8a50, 1.3);                  // the second colour, from the far side
  back.position.set(40, 16, -50);
  // two lamps that go where she goes: a warm edge from behind and a soft key from the front, so she stands out
  const edge = new THREE.PointLight(0xffd8a0, 900, 60, 2), front = new THREE.PointLight(0xfff0dc, 520, 70, 2);
  scene.add(sun, sun.target, hemi, back, edge, front);

  // ---- the land and the plan ----
  const field = new THREE.Group();                                         // all that the tilting board carries
  const board = buildBoard(m);
  const sky = buildSky();
  const shapes = Object.fromEntries(["pawn", "rook"].map((type) => [type, farShape(m, type)]));
  const far = buildFar(m, shapes);
  const weather = buildWeather(soft);
  field.add(board.group);
  scene.add(field, sky.sky, far.group, weather.group);

  const windows = planEvents(song, random);
  const plan = planFight(song, random, windows);
  const events = buildEvents(m, soft);
  for (const one of Object.values(events)) { one.group.visible = false; scene.add(one.group); }
  const eventAt = (t) => windows.find((e) => t >= e.from && t < e.to);
  const pastEvent = (kind, t) => windows.find((e) => e.kind === kind && t >= e.from);
  const gone = (e, when, t) => Boolean(e) && when < e.from && t >= e.to;     // taken by an event that is over

  // ---- the white army ----
  const pieces = plan.pieces.map((data, n) => {
    const whole = buildPiece(m, data.type), broken = data.struck ? buildBrokenPiece(m, data.type, n + 1) : null;
    field.add(whole);
    if (broken) field.add(broken.group);
    // none appears while an event runs
    for (const e of windows) if (data.appear > e.from - 1 && data.appear < e.to) data.appear = e.to;
    return {...data, whole, broken};
  });
  const ranks = [["rook", -56], ["knight", -40], ["bishop", -24], ["bishop", 24], ["knight", 40], ["rook", 56]].map(([type, x]) => {
    const whole = buildPiece(m, type);
    field.add(whole);
    return {type, whole, at: V(x, 0, -56)};
  });
  const king = buildPiece(m, "king");
  field.add(king);

  // ---- her and hers ----
  const queen = buildQueen(m);
  field.add(queen.group);

  const lying = BREATHS[0], face = BREATHS[1];
  // her pose at any second, with the breaths
  const basePose = (t) => {
    const pose = fightPose(plan, t);
    if (t > lying.from && t < lying.to) {
      const age = t - lying.from;
      pose.toward = V(1, 0, 0);
      pose.tip = curve([[0, 0], [0.4, -7], [1.35, 88, "speed"], [1.55, 80, "brake"], [1.75, 88, "speed"], [5.6, 88], [6.3, 60], [6.8, -10, "speed"], [7.1, 0]], age) * DEG;
      pose.squash = curve([[0, 0], [5.4, 0], [6, 0.5], [6.6, -0.25, "speed"], [7.1, 0]], age);
    }
    return pose;
  };
  const endSpot = (() => {
    const from = fightPose(plan, END);
    for (const [dx, dz] of [[0, -20], [8, -19], [-8, -19], [17, -9], [-17, -9],[24, -4], [-24, -4], [16, 8], [-16, 8], [0, 20], [0, 0]]) {   // beside or behind her first
      const x = clamp(from.x + dx, -44, 44), z = clamp(from.z + dz, -16, 48);
      if (plan.used.every((p) => Math.hypot(p.x - x, p.z - z) > 11)) return V(x, 0, z);
    }
    return V(clamp(from.x, -44, 44), 0, clamp(from.z, -16, 48));
  })();
  // "Sweep up the diamonds, leave me the rust": on a loud beat of the last chorus the stumps fly off the board, and each
  // new one after it on a loud beat too
  const loudBeat = (t) => plan.pulse.find((b) => b.t >= t && b.s > 0.55)?.t ?? t;
  const sweep = loudBeat(face.to + 0.4);
  const sweptAt = (made, at) => (made > END || (at.z < -34 && Math.abs(at.x) > 34) ? 1e9 : Math.max(sweep, loudBeat(made + 1.3)));
  const poseAt = (t) => {
    const running = eventAt(t);
    let pose = basePose(t);
    if (running) pose = events[running.kind].pose(t - running.from, pose);
    // one turn on her edge sends them flying
    if (t > sweep - 0.25 && t < sweep + 0.75 && Math.abs(pose.tip) < 0.02) pose.spin += TAU * smooth(sweep - 0.25, sweep + 0.75, t);
    if (t > END + 1.6) {
      const s = clamp((t - END - 1.6) / 1.1);
      pose.x = mix(pose.x, endSpot.x, smooth(0, 1, s));
      pose.z = mix(pose.z, endSpot.z, smooth(0, 1, s));
      pose.hop = HEAP_HIGH * s + Math.sin(Math.PI * s) * 16;
      pose.squash = curve([[0, 0], [1.1, -0.1], [1.25, 0.5, "speed"], [1.7, -0.1], [2.2, 0.06]], t - END - 1.6);
      pose.spin = TAU * smooth(0, 1, s);
    }
    return pose;
  };

  // the king: behind his rank, face to face in the breath, and at the end beside her, where he falls by himself
  const meet = basePose(face.from);
  const last = basePose(END);
  const kingSide = Math.min(last.x, endSpot.x) - 23 < -60 ? 1 : -1;        // the side of her with room for him
  const kingEnd = V((kingSide < 0 ? Math.min(last.x, endSpot.x) : Math.max(last.x, endSpot.x)) + kingSide * 23, 0, Math.min(last.z, endSpot.z) - 3);
  const fallTurn = -0.42;                                                  // to the front and toward her feet
  const kingFall = V(kingSide * Math.sin(fallTurn), 0, Math.cos(fallTurn));
  const kingAt = (t) => {
    if (t >= END_EYE) return kingEnd.clone();
    const forward = smooth(face.from, face.from + 2.4, t) * (1 - smooth(face.to - 1.2, face.to + 0.2, t));
    return V(0, 0, -56).lerp(V(clamp(meet.x, -52, 52), 0, Math.max(-52, meet.z - 34)), forward);
  };

  // the sheets a blow tears off her, each flying from where she stood at that moment
  const lost = [];
  for (const move of plan.moves.filter((one) => one.kind === "struck" || one.kind === "knockdown").slice(0, 4)) {
    const pose = fightPose(plan, move.t);
    queen.set(pose);
    const angle = Math.atan2(-move.dir.x, -move.dir.z) - pose.spin;
    const near = (one) => Math.abs(Math.atan2(Math.sin(one.angle - angle), Math.cos(one.angle - angle)));
    const index = queen.panels.map((_, n) => n).filter((n) => !lost.some((l) => l.index === n)).sort((a, b) => near(queen.panels[a]) - near(queen.panels[b]))[0];
    field.updateMatrixWorld(true);
    const panel = queen.panels[index].panel, copy = panel.clone();
    const middle = new THREE.Box3().setFromObject(panel).getCenter(V());
    panel.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
    const holder = new THREE.Group(), inner = new THREE.Group();
    copy.position.sub(middle);
    inner.add(copy);
    holder.add(inner);
    field.add(holder);
    lost.push({index, t: move.t + STOP, holder, dir: move.dir.clone(), piece: {mesh: holder, middle, seed: index * 13 + 5, rest: 1, lift: 1, out: V(-move.dir.z, 0, move.dir.x)}});
  }
  const snapAt = (plan.moves.find((move) => move.kind === "spring")?.t ?? 1e9) + STOP;

  // her comrades build themselves from scrap, each on a free square near her
  const friends = buildComrades(m).map((one, n) => {
    let when = [23, 49, 83][n];
    while (eventAt(when) || eventAt(when + 3)) when += 1;
    const from = basePose(when);
    // near her now, but on no way she goes later
    const way = Array.from({length: Math.ceil((END - when) / 0.5)}, (_, k) => basePose(when + k * 0.5));
    let spot = V(clamp(from.x + 24, -56, 56), 0, clamp(from.z - 8, -40, 56)), best = -1;
    for (let k = 0; k < 120; k += 1) {
      const a = k * 2.4 + n * 2, r = 20 + k * 0.45, to = V(from.x + Math.sin(a) * r, 0, from.z + Math.cos(a) * r * 0.6 - 8);
      if (Math.abs(to.x) > 58 || to.z < -44 || to.z > 46 || !plan.used.every((p) => Math.hypot(p.x - to.x, p.z - to.z) > 11)) continue;
      const room = way.reduce((least, p) => Math.min(least, Math.hypot(p.x - to.x, (p.z - to.z) * (to.z > p.z ? 0.5 : 1))), 99);
      if (room > best) { best = room; spot = to; }
      if (room > 17) break;
    }
    plan.used.push(spot);
    field.add(one.group);
    return {...one, when, spot, home: V(endSpot.x + [-20, 19, 9][n], 0, endSpot.z + [-7, -8, -21][n])};
  });
  const rustArmy = buildRustArmy(m);
  field.add(rustArmy.group);
  const rustSpots = [];
  // behind every place she goes in the last chorus
  const rustFront = Math.max(-26, Math.min(endSpot.z, ...Array.from({length: 45}, (_, k) => basePose(face.to + k * 0.5).z)) - 15);
  for (let row = 0; row < 5; row += 1) for (let n = 0; n < 14 && rustSpots.length < 40; n += 1) {
    const x = (n - 6.5) * 8.6 + (row % 2) * 4, z = rustFront - row * 8.5;
    if (z > -62 && Math.abs(x) < 62) rustSpots.push(V(x, 0, z));
  }
  const heap = buildHeap(m);
  heap.position.copy(endSpot);
  field.add(heap);
  const guests = buildGuests(m);
  for (const one of Object.values(guests)) field.add(one.group);

  // ---- what flies ----
  const contacts = plan.moves.map((move) => {
    const attack = ATTACKS.has(move.kind), passes = move.kind === "dodge" || move.kind === "hop";
    const way = move.dir;
    const at = attack ? move.target.clone().addScaledVector(way, -3).setY(move.kind === "stomp" || move.kind === "hammer" ? 14 : 11)
      : move.from.clone().addScaledVector(way, -5).setY(passes ? 3 : 11);
    return {t: move.t, at, way, attack, passes, kind: move.kind};
  });
  const blows = contacts.filter((c) => c.attack);
  const chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.34), m.broken, Math.max(1, blows.length * CHIPS));
  chips.castShadow = true;
  chips.frustumCulled = false;
  field.add(chips);
  // what she takes: rust and paint that fly off her
  const taken = contacts.filter((c) => !c.attack && !c.passes);
  const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.8), m.paints[1], Math.max(1, taken.length * SHARDS));
  shards.castShadow = true;
  shards.frustumCulled = false;
  field.add(shards);
  const sparks = buildSparks(contacts.flatMap((c) => c.passes ? [] : [{t: c.t, x: c.at.x, y: c.at.y, z: c.at.z, colour: "#ffb060", count: 90, speed: 34, life: 0.55, size: 0.55},
    {t: c.t + STOP, x: c.at.x + c.way.x * 3, y: c.at.y - 2, z: c.at.z + c.way.z * 3, colour: "#ffd8a0", count: 40, speed: 18, life: 0.7, size: 0.4}]), random, {drag: 3, fall: 26});
  field.add(sparks);
  const robe = buildPuffs(soft, AGES * SEAMS, 0x8c7462, 0.2);
  const flames = buildPuffs(soft, 36, 0xffffff, 0.75, true);
  const flash = buildPuffs(soft, 3, 0xffd9a0, 0.9, true);
  const dust = buildPuffs(soft, 34, 0xd8c4a8, 0.5);
  field.add(robe, flash, dust);
  scene.add(flames);

  // ---- the eye ----
  const shotList = (() => {
    const list = [{from: 0, type: "open"}];
    let previous = "open", lastFrom = 0;
    const kinds = ["side", "low", "side", "above", "front", "crown", "side", "crack"];
    const push = (from, type, move) => { list.push({from, type, move}); previous = type; lastFrom = from; };
    plan.moves.forEach((move, n) => {
      const start = Math.max(lastFrom + 1.5, move.t - move.lead);
      // a long wait before a move gets views of its own
      let gap = lastFrom + (list.length === 1 ? 4.5 : 5);
      while (start - gap > 2.2) {
        const type = ["far", "crack", "front", "above"].filter((k) => k !== previous)[Math.floor(random() * 3)];
        push(gap, type, null);
        gap += type === "far" ? 3.5 : 4.5;
      }
      let type = ATTACKS.has(move.kind) ? kinds[(n * 3 + Math.floor(random() * 3)) % kinds.length] : ["side", "front", "above", "side"][n % 4];
      if (type === previous) type = type === "side" ? "front" : "side";
      if (move.kind === "knockdown" || move.kind === "hammer") type = "side";
      push(start, type, move);
    });
    let gap = lastFrom + 5;
    while (gap < END - 2) { push(gap, ["far", "front", "crack"][Math.floor(random() * 3)], null); gap += 4; }
    return list;
  })();
  const shotAt = (t) => shotList.findLast((shot) => shot.from <= t) ?? shotList[0];
  const view = (shot, t, pose) => {
    const here = V(pose.x, 0, pose.z), move = shot.move;
    const dir = move ? move.dir : V(1, 0, 0);
    let middle = here;
    if (move && ATTACKS.has(move.kind)) middle = move.from.clone().addScaledVector(move.dir, mix(move.D * 0.25, move.D + 4.5, smooth(-0.4, 0.5, t - move.t)));
    else if (move) middle = move.from.clone();
    const up = (v, y) => v.clone().setY(y);
    // across the line of the move, on the side toward the front
    const side = [V(-dir.z, 0, dir.x), V(dir.z, 0, -dir.x)].sort((a, b) => b.z - a.z)[0];
    const from = (far, y) => middle.clone().addScaledVector(side, far).setY(y);
    const age = t - shot.from;
    if (shot.type === "open") return {pos: V(here.x + 30 - age * 1.2, 15, here.z + 50 - age * 0.8), look: V(here.x + 3, 11.5, here.z - 12)};
    if (shot.type === "side") {
      const wide = move && ATTACKS.has(move.kind) ? clamp(40 + move.D * 0.45, 50, 72) : 60;
      return {pos: from(wide, 22), look: up(middle, 11.5)};
    }
    if (shot.type === "low") return {pos: from(44, 13).addScaledVector(dir, 7), look: up(middle, 13)};
    if (shot.type === "above") return {pos: V(middle.x + 14 - age * 1.5, 80, middle.z + 66), look: up(middle, 4)};
    if (shot.type === "crown") return {pos: V(here.x - dir.x * 34, 40 + pose.hop, here.z - dir.z * 34 + 8), look: up((move?.target ?? here.clone().addScaledVector(dir, 16)).clone().lerp(here, 0.35), 9)};
    if (shot.type === "crack") return {pos: V(Math.round(middle.x / 16) * 16, 15, middle.z + 50 - age * 2), look: up(middle, 11)};
    if (shot.type === "front") return {pos: V(middle.x + 20 - age * 1.4, 20, middle.z + 48), look: up(middle, 12)};
    const a = -0.6 + (shot.from % 3) * 0.55 + age * 0.03;                  // far off: the land round her
    return {pos: V(here.x + Math.sin(a) * 112, 40, here.z + Math.cos(a) * 112), look: V(here.x * 0.9, 9, here.z * 0.9)};
  };

  const studied = study.startsWith("move:") ? plan.moves.reduce((best, move) => (Math.abs(move.t - Number(study.slice(5))) < Math.abs(best.t - Number(study.slice(5))) ? move : best)) : null;
  // the eye outside the events: where it stands and what it looks at, from the time alone
  const eyeAt = (t, pose) => {
    if (studied) {
      const dir = studied.dir, middle = studied.from.clone().addScaledVector(dir, ATTACKS.has(studied.kind) ? (studied.D + REACH_HALF) / 2 : 2);
      const side = [V(-dir.z, 0, dir.x), V(dir.z, 0, -dir.x)].sort((a, b) => b.z - a.z)[0];
      const wide = ATTACKS.has(studied.kind) ? clamp(56 + studied.D * 0.6, 68, 100) : 78;
      // still for the whole strip, so a foot that slides would be seen
      const jump = studied.kind === "stomp" ? 12 : 0;
      return {pos: middle.clone().addScaledVector(side, wide + jump * 2.4).setY(32 + jump), look: middle.setY(11 + jump)};
    }
    let eye = view(shotAt(t), t, pose), turns = true;
    if (t > lying.from && t < lying.to) {
      const k = t - lying.from;
      eye = {pos: V(pose.x + 54 - k * 2.2, 18 + k * 0.6, pose.z + 46 - k * 1.5), look: V(pose.x + 11, 6, pose.z)};
      turns = false;
    } else if (t > face.from && t < face.to) {
      const k = t - face.from, other = kingAt(t), mid = V((other.x + pose.x) / 2, 13, (other.z + pose.z) / 2);
      // a tall picture sees them one behind the other, from behind her shoulder
      eye = isTall ? {pos: V(pose.x + 30 - k, 44, pose.z + 50 - k), look: mid} : {pos: V(mid.x + 64 - k * 1.4, 30 + k * 0.4, mid.z + 22 - k), look: mid};
      turns = false;
    } else if (t > END_EYE) {
      // a tall picture has no room beside her, so there it goes with her onto the heap and leaves the fallen king
      const k = t - END_EYE, a = 0.1 - k * 0.012, wide = isTall ? mix(92 - k, 62, smooth(4.2, 6, k)) : 92 - k;
      const between = (kingEnd.x + (kingSide < 0 ? Math.max(last.x, endSpot.x) : Math.min(last.x, endSpot.x))) / 2;
      const x = isTall ? mix(between, endSpot.x + kingSide * 3, smooth(4, 5.6, k)) : mix(between, endSpot.x + kingSide * 12, smooth(3.6, 6, k)), y = mix(14, 16.5, smooth(3.4, 5, k)) + (isTall ? 0 : Math.max(0, pose.hop - HEAP_HIGH) * 0.85);   // the eye follows her jump, so her crown stays in the picture
      const deep = isTall ? endSpot.z - 24 : endSpot.z - 3;                 // tall: she sits lower, less of the board's edge under her
      eye = {pos: V(x + Math.sin(a) * wide, 20, deep + Math.cos(a) * wide), look: V(x, y, deep)};
      turns = false;
    }
    const pos = eye.pos.clone(), look = eye.look.clone();
    // the eye rises and steps back with her when she jumps, so her crown stays in the picture
    if (turns && pose.hop > 3) {
      const rise = pose.hop - 3;
      pos.sub(look).multiplyScalar(1 + rise / 50).add(look);
      pos.y += rise * 0.5;
      look.y += rise * 0.55;
    }
    if (isTall) {
      // a tall picture is narrow, so there the eye turns to her
      if (turns) {
        const shift = V(pose.x - look.x, 0, pose.z - look.z).multiplyScalar(0.7);
        pos.add(shift);
        look.add(shift);
      }
      pos.sub(look).multiplyScalar(1.34).add(look);
    }
    // while the king falls the eye is low, so he stands before the sky; then it rises with her onto the heap
    const fallen = t > END_EYE ? smooth(3, 4.6, t - END_EYE) : 1;
    if (fallen < 1) {
      pos.y = mix(11, pos.y, fallen);
      if (isTall) look.y = mix(28, look.y, fallen);                        // tipped up: less of the board's front under her
    }
    lookDown(pos, look, mix(-22, isTall ? 31 : 14, fallen));
    return {pos, look};
  };
  // the eye looks down on the squares at least this steeply, so they fill the picture and not the board's edge
  function lookDown(pos, look, degrees) {
    const off = pos.clone().sub(look), far = off.length(), flat = Math.hypot(off.x, off.z) || 1, least = degrees * DEG;
    if (Math.atan2(off.y, flat) < least) pos.copy(look).add(V(off.x / flat * far * Math.cos(least), far * Math.sin(least), off.z / flat * far * Math.cos(least)));
  }

  // ---- what would stand before her ----
  const pieceAt = (piece, t) => {
    const {struck, visit} = piece;
    if (struck && t >= struck.t) return gone(pastEvent("board", t), struck.t, t) || t > sweptAt(struck.t, struck.target) + 1 ? null : struck.target;
    if (t < piece.appear) return null;
    return visit ? foePose(visit, t - visit.t).at : piece.end;
  };
  const cuts = [...new Set([0, ...shotList.map((shot) => shot.from), lying.from, lying.to, face.from, face.to, END_EYE, ...windows.flatMap((e) => [e.from, e.to]), song.seconds])].sort((a, b) => a - b);
  const hiddenCache = new Map();
  // is `p` between the eye and her, or too near her
  const inWay = (p, eye, pose) => {
    if (Math.hypot(p.x - pose.x, p.z - pose.z) < FREE) return true;
    const ax = pose.x - eye.x, az = pose.z - eye.z, long = Math.hypot(ax, az) || 1;
    const along = ((p.x - eye.x) * ax + (p.z - eye.z) * az) / long, aside = Math.abs((p.x - eye.x) * az - (p.z - eye.z) * ax) / long;
    return along > 0 && along < long && aside < 6 + along * (isTall ? 0.2 : 0.24);
  };
  // what is left out of one view, worked out once from its whole time, so nothing comes or goes inside a view
  const hiddenAt = (t) => {
    const n = cuts.findLastIndex((cut) => cut <= t);
    if (hiddenCache.has(n)) return hiddenCache.get(n);
    const from = cuts[n], to = (cuts[n + 1] ?? song.seconds) - 0.02;
    const found = new Set();
    if (!eventAt(from + 0.01)) {
      const fought = (piece) => studied ? piece.struck === studied || piece.visit === studied : [piece.struck, piece.visit].some((move) => move && (move.t > from - 0.3 && move.t < to + 0.3 || move === shotAt(from).move));
      for (let k = 0; k <= 8; k += 1) {
        const s = mix(from + 0.01, to, k / 8), pose = poseAt(s), eye = eyeAt(s, pose).pos;
        const test = (key, at) => { if (at && inWay(at, eye, pose)) found.add(key); };
        for (const piece of pieces) if (!fought(piece)) test(piece, pieceAt(piece, s));
        for (const rank of ranks) test(rank, rank.at);
        for (const friend of friends) if (s >= friend.when) test(friend, s > END ? friend.home : friend.spot);
        rustSpots.forEach((spot, i) => test(i, spot));
        if (!(s > face.from && s < face.to) && s < END_EYE) test("king", kingAt(s));
      }
    }
    hiddenCache.set(n, found);
    return found;
  };

  const one = new THREE.Object3D(), flameColour = new THREE.Color(), warm = new THREE.Color(0xd8844a), grey = new THREE.Color(0x8c7a6a);
  const draw = (t) => {
    const running = eventAt(t), age = running ? t - running.from : -1;
    const mood = applyMood({scene, sun, hemi, back, sky, board, far}, t);
    if (running && running.kind !== "board") scene.fog.density *= 0.3;      // or what is far and great fades into the sky
    let beatAt = 0;
    while (beatAt + 1 < plan.pulse.length && plan.pulse[beatAt + 1].t <= t) beatAt += 1;
    const beat = plan.pulse[beatAt].t <= t ? plan.pulse[beatAt].s * Math.exp(-(t - plan.pulse[beatAt].t) * 7) : 0;

    // her
    const pose = poseAt(t);
    const still = Math.abs(pose.tip) < 0.02 && pose.hop < 0.5 && !running;
    if (still) { pose.squash += beat * 0.11; pose.spin += Math.sin(t * 1.3) * 0.06; }
    if (t > snapAt + 1.9 && still) pose.tip = 0.05;
    const grown = running?.kind === "giant" ? events.giant.size(age) : 1;
    queen.group.scale.setScalar(grown);
    queen.set(pose);
    queen.snapped.visible = t >= snapAt;
    queen.panels.forEach(({panel}, n) => { panel.visible = !lost.some((l) => l.index === n && t >= l.t); });
    for (const sheet of lost) {
      sheet.holder.visible = t >= sheet.t;
      if (sheet.holder.visible) fling([sheet.piece], t - sheet.t, sheet.dir);
    }

    // the white army
    const tipped = pastEvent("board", t), laid = pastEvent("giant", t);
    const hidden = hiddenAt(t);
    const standing = [];                                                    // places of what stands on the squares
    const empty = t > face.from + 0.7 && t < face.to - 0.4;                 // queen and king over an empty board
    const brokenList = [];
    for (const piece of pieces) {
      const {whole, broken, struck, visit} = piece;
      const dead = struck && t >= struck.t;
      whole.visible = !dead && t >= piece.appear && !empty && !hidden.has(piece);
      if (broken) broken.group.visible = Boolean(dead) && !gone(tipped, struck.t, t) && !hidden.has(piece);
      whole.rotation.set(0, piece.type === "knight" ? Math.PI : 0, 0);
      whole.quaternion.setFromEuler(whole.rotation);
      if (dead) {
        const swept = t - sweptAt(struck.t, struck.target);
        broken.group.position.copy(struck.target);
        broken.group.rotation.set(0, 0, 0);
        broken.set(t - struck.t - STOP, struck.dir);
        if (swept > 0) {                                                    // low, sideways and back, never toward the eye
          const away = struck.target.x >= endSpot.x ? 1 : -1;
          broken.group.position.add(V(away * 130 * swept * swept, 0, -90 * swept * swept));
          if (swept > 1) broken.group.visible = false;
        }
        if (broken.group.visible) {
          brokenList.push(broken.group);
          if (swept <= 0) standing.push(struck.target);
        }
        continue;
      }
      if (!whole.visible) continue;
      let at = piece.end, y = 0, lean = 0, way = null;
      if (visit) {
        const foe = foePose(visit, t - visit.t);
        ({at, y, lean} = foe);
        way = foe.dir;
      }
      const come = smooth(0, 1.4, t - piece.appear);                        // it moves up from the back
      whole.position.set(at.x, y + Math.sin(Math.PI * come) * 5, at.z - (1 - come) * 26);
      if (way) whole.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(way.z, 0, -way.x).normalize(), lean));
      standing.push(at);
    }
    const flatFrom = laid ? V(basePose(laid.from).x, 0, basePose(laid.from).z) : null;
    ranks.forEach((rank) => {
      const swept = laid && t > laid.to ? t - sweep : 0;                     // what the giant laid flat goes too
      rank.whole.visible = !gone(tipped, 0, t) && !(running?.kind === "castle" && rank.type === "rook") && !empty && !hidden.has(rank) && swept < 1.2;
      rank.whole.position.copy(rank.at);
      rank.whole.rotation.set(0, rank.type === "knight" ? -Math.PI / 2 : 0, 0);
      if (laid) events.giant.flatten(t - laid.from, rank.whole, flatFrom);
      if (swept > 0) rank.whole.position.z -= 60 * swept * swept;
      if (rank.whole.visible) standing.push(rank.at);
    });
    const kingNow = kingAt(t);
    const over = curve([[0, 0], [0.5, -0.06], [1.5, 1.5, "speed"], [1.72, 1.38, "brake"], [1.95, 1.5, "speed"]], t - END - 0.6);
    king.visible = !hidden.has("king");
    // onto the free squares before him, so his crown comes to lie before her and he stays whole in both formats
    king.quaternion.setFromAxisAngle(V(kingFall.z, 0, -kingFall.x), over);
    king.position.copy(kingNow).addScaledVector(kingFall, 5 * (1 - Math.cos(over))).setY(5 * Math.sin(Math.max(0, over)));
    if (king.visible) standing.push(kingNow);

    // her comrades
    for (const friend of friends) {
      friend.set(t - friend.when, beat);
      const go = smooth(END - 2.4, END + 0.6, t);
      friend.group.rotation.set(0, 0, 0);
      friend.group.position.lerpVectors(friend.spot, friend.home, go);
      friend.group.position.y = Math.abs(Math.sin(go * Math.PI * 4)) * 4 * (go < 1 ? 1 : 0);
      if (hidden.has(friend)) friend.group.visible = false;
      if (friend.group.visible) standing.push(friend.group.position);
    }
    heap.visible = t >= END_EYE;                                           // from the cut to the last view on
    if (heap.visible) standing.push(endSpot);

    // the events
    for (const [kind, event] of Object.entries(events)) if (kind !== running?.kind) event.group.visible = false;
    const castleAt = pastEvent("castle", t);
    events.castle.group.position.set(0, 0, 0);
    if (castleAt) {
      events.castle.set(Math.min(t - castleAt.from, 13));
      // its rubble and its towers are swept off with the stumps
      const swept = castleAt.to <= sweep ? t - sweep : 0;
      if (swept > 0) events.castle.group.position.set(-150 * swept * swept, 0, -70 * swept * swept);
      if (swept > 1.2) events.castle.group.visible = false;
    }
    if (running?.kind === "castle") events.castle.tie(age, queen);
    else if (castleAt) events.castle.tie(20, queen);
    if (running?.kind === "board") events.board.set(age);
    if (running?.kind === "giant") events.giant.set(age, pose);
    events.board.tilt(running?.kind === "board" ? age : -1, field, board);
    if (running?.kind === "board") {
      let seed = 7;
      for (const item of [...pieces.flatMap((p) => [p.whole, p.broken?.group]), ...ranks.map((r) => r.whole), king, ...friends.map((f) => f.group)]) {
        seed += 3;
        if (item?.visible) events.board.slide(age, item, seed);
      }
    }
    if (running?.kind === "giant") {
      const centre = V(pose.x, 0, pose.z);
      for (const item of [...pieces.filter((p) => p.whole.visible).map((p) => p.whole), king, ...friends.map((f) => f.group)]) events.giant.flatten(age, item, centre);
    }

    // the eye
    let eye, jolt = 0;
    if (running) {
      eye = events[running.kind].camera(age, running.kind === "board" ? field.localToWorld(V(pose.x, pose.hop + 12, pose.z)) : pose);
      if (isTall) {
        if (running.kind === "board") {                                      // the narrow picture turns to her
          const her = field.localToWorld(V(pose.x, pose.hop, pose.z)), shift = V(her.x - eye.look.x, 0, her.z - eye.look.z).multiplyScalar(0.6);
          eye.pos.add(shift);
          eye.look.add(shift);
        }
        if (running.kind !== "giant") eye.pos.sub(eye.look).multiplyScalar(1.34).add(eye.look);
        if (running.kind !== "board") lookDown(eye.pos, eye.look, eye.pos.distanceTo(eye.look) < 110 ? 27 : 17);
      }
      jolt = events[running.kind].shake(age);
    } else {
      eye = eyeAt(t, pose);
      for (const blow of contacts) if (!studied && !blow.passes && t >= blow.t && t - blow.t < 1) jolt += Math.exp(-(t - blow.t) * 7) * 0.5;
    }

    // the squares: level under her and what stands, high far from her; lower where they would rise before the eye
    const free = running?.kind === "board" || running?.kind === "giant" ? () => 0.1 : (x, z) => {
      let way = smooth(11, 30, Math.hypot(x - pose.x, z - pose.z));
      for (const p of standing) way = Math.min(way, smooth(10, 17, Math.hypot(p.x - x, p.z - z)));
      return !running && inWay({x, z}, eye.pos, pose) ? way * 0.4 : way;
    };
    board.set(t, song, beat, free);
    // what has fallen lies on the square under it
    for (const group of brokenList) for (const chunk of group.children) chunk.position.y += board.heightAt(group.position.x + chunk.position.x, group.position.z + chunk.position.z);
    for (const sheet of lost) if (sheet.holder.visible) sheet.piece.mesh.position.y += board.heightAt(sheet.piece.mesh.position.x, sheet.piece.mesh.position.z);
    rustArmy.set(t - face.to - 0.4, beat, rustSpots, (n) => (hidden.has(n) || running ? null : board.heightAt(rustSpots[n].x, rustSpots[n].z)));
    const onBoard = !running && pose.hop < 3 && t < END + 1.6;
    board.state.ember.value.set((Math.floor(pose.x / 16) + 0.5) * 16 * 0.35 + pose.x * 0.65, (Math.floor(pose.z / 16) + 0.5) * 16 * 0.35 + pose.z * 0.65, 11, onBoard ? 0.8 + beat * 0.8 : 0);

    // marble splinters: a burst at the contact, a greater one as the pieces come loose; they stay until swept
    blows.forEach((blow, b) => {
      const swept = Math.max(0, t - sweptAt(blow.t, blow.at));
      for (let n = 0; n < CHIPS; n += 1) {
        const s = b * 131 + n * 7, late = n < 24 ? 0 : STOP, k = t - blow.t - late;
        let size = 0;
        if (k >= 0 && !gone(tipped, blow.t, t) && swept < 1.2) {
          const along = (n < 24 ? -4 : 6) + hash(s) * (n < 24 ? 16 : 26), vy = 3 + hash(s + 1) * 17, side = (hash(s + 2) - 0.5) * 20;
          const x = blow.at.x + blow.way.x * hash(s + 3) * 3, y = n < 24 ? blow.at.y + (hash(s + 4) - 0.5) * 2 : 7 + hash(s + 4) * 6, z = blow.at.z + blow.way.z * hash(s + 3) * 3;
          const fly = Math.min(k, (vy + Math.sqrt(vy * vy + 92 * y)) / 46);
          one.position.set(x + (blow.way.x * along - blow.way.z * side) * fly, Math.max(0.15, y + vy * fly - 23 * fly * fly), z + (blow.way.z * along + blow.way.x * side) * fly);
          one.position.y += board.heightAt(one.position.x, one.position.z);
          one.position.x += (one.position.x >= endSpot.x ? 1 : -1) * 130 * swept * swept;
          one.position.z -= 90 * swept * swept;
          one.rotation.set(hash(s + 5) * 9 * fly, hash(s + 6) * 9 * fly, n);
          size = 0.4 + hash(s + 8) * hash(s + 9) * 1.8;
        } else one.position.set(0, -30, 0);
        one.scale.setScalar(size);
        one.updateMatrix();
        chips.setMatrixAt(b * CHIPS + n, one.matrix);
      }
    });
    chips.instanceMatrix.needsUpdate = true;
    // her own: rust and paint off her side, after the stop
    taken.forEach((blow, b) => {
      for (let n = 0; n < SHARDS; n += 1) {
        const s = b * 977 + n * 5, k = t - blow.t - STOP;
        let size = 0;
        if (k >= 0 && k < 9) {
          const along = 4 + hash(s) * 26, vy = 4 + hash(s + 1) * 20, side = (hash(s + 2) - 0.5) * 22, y = 8 + hash(s + 3) * 8;
          const fly = Math.min(k, (vy + Math.sqrt(vy * vy + 92 * y)) / 46);
          one.position.set(blow.at.x + (blow.way.x * along - blow.way.z * side) * fly, y + vy * fly - 23 * fly * fly, blow.at.z + (blow.way.z * along + blow.way.x * side) * fly);
          one.position.y = Math.max(0.3, one.position.y) + board.heightAt(one.position.x, one.position.z);
          one.rotation.set(hash(s + 4) * 9 * fly, hash(s + 5) * 9 * fly, n);
          size = 0.8 + hash(s + 6) * 2;
        } else one.position.set(0, -30, 0);
        one.scale.set(size, size * 0.4, size);
        one.updateMatrix();
        shards.setMatrixAt(b * SHARDS + n, one.matrix);
      }
    });
    shards.instanceMatrix.needsUpdate = true;
    sparks.show(t);
    const recent = contacts.findLast((c) => c.t <= t) ?? null;
    const since = recent && !recent.passes ? t - recent.t : 99;
    flash.children.forEach((sprite, n) => {
      const power = since < 99 ? Math.exp(-since * (14 - n * 3)) : 0;
      sprite.visible = power > 0.02;
      if (!sprite.visible) return;
      sprite.position.copy(recent.at).z += 4;
      sprite.scale.setScalar((4 + n * 3) * (0.6 + since * 5));
      sprite.material.opacity = power * (0.8 - n * 0.22);
    });
    dust.children.forEach((sprite, n) => {
      const s = since - (STOP + 0.45 + hash(n) * 0.3);
      sprite.visible = since < 99 && s > 0 && s < 2;
      if (!sprite.visible) return;
      const along = 8 + hash(n + 1) * 22, side = (hash(n + 2) - 0.5) * 16;
      sprite.position.set(recent.at.x + recent.way.x * along - recent.way.z * side, 0.8 + s * 2.2, recent.at.z + recent.way.z * along + recent.way.x * side);
      sprite.scale.setScalar(4 * (0.5 + s * 1.2));
      sprite.material.opacity = 0.26 * Math.min(1, s * 6) * (1 - s / 2) ** 2;
    });

    // her robe: thin smoke from her seams that stays in the air where she was, so it trails behind each move; none while
    // she stands
    const trail = Array.from({length: AGES + 1}, (_, a) => poseAt(t - a * 0.07));
    robe.children.forEach((sprite, n) => {
      const a = Math.floor(n / SEAMS), seam = n % SEAMS, then = trail[a], before = trail[a + 1];
      const speed = (Math.hypot(then.x - before.x, then.hop - before.hop, then.z - before.z) + Math.abs(then.tip - before.tip) * 22 + Math.abs(then.spin - before.spin) * 3) / 0.07;
      const power = smooth(7, 34, speed) * (1 - a / AGES);
      sprite.visible = power > 0.02 && running?.kind !== "giant";
      if (!sprite.visible) return;
      const turn = seam / SEAMS * TAU + then.spin, high = 6 + (seam % 4) * 3.1 + hash(n) * 1.5, old = a * 0.07;
      sprite.position.set(then.x + Math.sin(turn) * 3.4 + then.toward.x * Math.sin(then.tip) * high + (hash(n + 1) - 0.5) * old * 5,
        then.hop + high * Math.cos(then.tip) + old * 4, then.z + Math.cos(turn) * 3.4 + then.toward.z * Math.sin(then.tip) * high);
      sprite.scale.setScalar(1.3 + old * 4.5);
      sprite.material.color.copy(warm).lerp(grey, clamp((high - 6) / 8 + old * 0.6));      // lit by the fire from below
      sprite.material.opacity = 0.19 * power;
    });
    // a flame on each point of the crown, each with its own band
    field.updateMatrixWorld(true);
    const tipAt = V();
    flames.children.forEach((sprite, n) => {
      const k = n % 9, level = Math.floor(n / 9), band = song.bandAt(t, k / 8), high = (1.6 + band * 5.2) * grown * (mood.rain > 0.5 ? 0.45 : 1);
      queen.tips[k].getWorldPosition(tipAt);
      const lick = Math.sin(t * 17 + k * 2 + level) * 0.14;
      sprite.position.set(tipAt.x + lick * level * 1.4, tipAt.y + high * (0.06 + level * 0.2), tipAt.z + 0.2);
      sprite.scale.set((1.7 - level * 0.34) * (0.75 + band * 0.5) * grown, high * (0.55 - level * 0.08), 1);
      sprite.material.rotation = lick * 1.4;
      sprite.material.color.copy(flameColour.setRGB(1.0, 0.5 - level * 0.13, 0.08 - level * 0.02));
      sprite.material.opacity = 0.9 - level * 0.16;
    });

    // the lamps and the sun go with her
    const meeting = t > face.from && t < face.to;                          // the eye stands on her other side then
    edge.position.set(pose.x - 9 * grown, 19 * grown + pose.hop, pose.z - 10 * grown);
    front.position.set(pose.x + (meeting ? 22 : -14 * grown), 17 * grown + pose.hop, pose.z + (meeting ? 8 : 19 * grown));
    edge.intensity = 900 * grown * grown;
    front.intensity = 520 * grown * grown;
    edge.distance = 60 * grown;
    front.distance = 70 * grown;

    camera.position.copy(eye.pos);
    camera.lookAt(eye.look);
    weather.set(t, mood, song, camera.position);
    sky.sky.position.copy(camera.position);                                 // or the far views cut it off
    camera.position.x += Math.sin(t * 71) * jolt;
    camera.position.y += Math.cos(t * 83) * jolt;
    // the shadows lie where the eye looks, wide enough for what is shown
    const reach = clamp(camera.position.distanceTo(eye.look) * 0.62, 48, 110);
    sun.target.position.copy(eye.look).setY(0);
    sun.position.copy(mood.way).multiplyScalar(200).add(sun.target.position);
    Object.assign(sun.shadow.camera, {left: -reach, right: reach, top: reach, bottom: -reach, near: 20, far: 460});
    sun.shadow.camera.updateProjectionMatrix();

    // one guest a view, beside her or behind
    const shot = shotAt(t), number = shotList.indexOf(shot);
    const which = ["crow", "dandelion", "can", "lamp"][number % 4];
    for (const [name, guest] of Object.entries(guests)) {
      guest.group.visible = !running && !studied && name === which;
      if (!guest.group.visible) continue;
      if (name === "crow") {
        const perch = ranks[number % 8 < 4 ? 0 : 5];
        guest.group.visible = perch.whole.visible && !laid;
        guest.group.position.set(perch.at.x, HEIGHT.rook + 2.2, perch.at.z + 3);
        guest.group.scale.setScalar(1.7);
      } else if (name === "dandelion") {
        const x = (Math.floor(pose.x / 16) + 1) * 16, z = pose.z - 9;
        guest.group.position.set(x, board.heightAt(x, z) + 0.4, z);
        guest.group.scale.setScalar(1.3);
      } else if (name === "can") {
        const run = (t - shot.from) * 9, z = pose.z - 20;
        guest.group.position.set(pose.x - 22 + run, 0, z);
        guest.set(run);
        guest.group.position.y += board.heightAt(pose.x - 22 + run, z);
        continue;
      } else guest.group.position.set(-96, 24, -70);
      guest.set(t);
    }
    stage.render(t, since < 99 ? Math.exp(-since * 8) * 0.5 : 0);
  };
  // the farthest her foot moves in one frame while it is on the floor and she stands (not lying, outside the events)
  const slide = () => {
    let most = 0, at = 0;
    for (let frame = 1; frame < song.seconds * 30; frame += 1) {
      const t = frame / 30, one = poseAt(t - 1 / 30), two = poseAt(t);
      if (eventAt(t) || eventAt(t - 1 / 30) || one.hop > 0.05 || two.hop > 0.05 || Math.abs(two.tip) > 1.2 || Math.abs(one.tip) > 1.2) continue;
      const moved = Math.hypot(two.x - one.x, two.z - one.z);
      if (moved > most) { most = moved; at = t; }
    }
    return {units: +most.toFixed(3), at: +at.toFixed(2)};
  };
  const facts = () => ({slide: slide(), hit: blows[0]?.t ?? 0,moves: plan.moves.map((move) => [move.kind, +move.t.toFixed(2)]), events: windows.map((e) => [e.kind, +e.from.toFixed(2), +e.to.toFixed(2)]),
    shots: shotList.map((shot) => [shot.type, +shot.from.toFixed(1)]), moods: MOOD_PLAN, eventLong: EVENT_LONG, friends: friends.map((f) => +f.when.toFixed(1)), sweep: +sweep.toFixed(2)});
  return {draw, facts};
}
const REACH_HALF = 8;                              // a little past the contact, for the middle of a studied move
