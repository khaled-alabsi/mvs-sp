// The fight as a plan over the whole song: when a blow lands (on a beat), which piece, from which square, and where she
// stands after it. Her pose at any moment comes from this plan alone, as key poses round the moment of contact. Her moves
// are true chess moves (straight, diagonal) with a lean, a turn on the edge or a jump; the white pieces move by theirs.
import * as THREE from "three";
import {HEIGHT} from "./chess-army.js";
import {clamp, mix, smooth} from "./song.js";

const DEG = Math.PI / 180, TURN = Math.PI * 2;
export const REACH = 10.6;                          // between her middle and a piece's middle when the two touch
export const STOP = 0.17;                           // both stand so long at a contact before anything gives
// ages after a contact with the stop taken out
const held = (age) => (age < 0 ? age : Math.max(0, age - STOP));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BOUNDS = {x: 56, far: -40, near: 56};

// her eight ways to strike and the five ways a white piece comes at her, in the order the song meets them
const SCRIPT = ["lunge", "dodge", "spin", "hop", "stomp", "struck", "hammer", "knockdown", "ram", "roll", "flail", "spring",
  "backhand", "dodge", "lunge", "struck", "spin", "hop", "ram", "knockdown", "stomp", "dodge", "hammer", "hop", "roll", "struck", "flail", "spin", "backhand", "lunge", "ram", "stomp", "hammer", "lunge"];
export const ATTACKS = new Set(["lunge", "spin", "stomp", "roll", "hammer", "ram", "flail", "backhand"]);
const PREY = {lunge: "pawn", spin: "bishop", stomp: "pawn", roll: "pawn", hammer: "knight", ram: "rook", flail: "pawn", backhand: "bishop"};
const FOE = {dodge: "bishop", hop: "rook", struck: "knight", knockdown: "rook", spring: "bishop"};
export const BREATHS = [{from: 69.3, to: 76.4, kind: "lying"}, {from: 140.2, to: 150.4, kind: "face"}];
export const END = 173.4;

const EASE = {soft: (s) => s * s * (3 - 2 * s), speed: (s) => s * s, brake: (s) => 1 - (1 - s) * (1 - s), line: (s) => s};
// keys: [age, value, ease]; the value at `age`
export const curve = (keys, age) => {
  if (age <= keys[0][0]) return keys[0][1];
  for (let n = 1; n < keys.length; n += 1) {
    if (age > keys[n][0]) continue;
    return mix(keys[n - 1][1], keys[n][1], EASE[keys[n][2] ?? "soft"]((age - keys[n - 1][0]) / (keys[n][0] - keys[n - 1][0])));
  }
  return keys.at(-1)[1];
};

// The strike's key poses: along the line to the piece (`s`, D = where they touch), lean toward it (degrees), turn, spring, height
const strikeKeys = (kind, D, high) => {                // `high`: how tall the piece is that she strikes
  const ta = kind === "ram" ? clamp(D / 70, 0.28, 0.75) : clamp(D / 52, 0.24, 0.85);
  const style = {
    lunge: {wind: -19, hit: 20, turnBack: -1.05, turn: TURN, follow: 1.4}, spin: {wind: -8, hit: 14, turnBack: -0.8, turn: TURN * 3, follow: 2},
    ram: {wind: -24, hit: 13, turnBack: -0.3, turn: 0, follow: 4.5}, roll: {wind: -13, hit: 26, turnBack: -1.4, turn: TURN * 2, follow: 1.5},
    hammer: {wind: -30, hit: 40, turnBack: -0.4, turn: 0, follow: 0, short: 5}, flail: {wind: -12, hit: 11, turnBack: -0.9, turn: TURN, follow: 1, short: 2},
    backhand: {wind: 9, hit: 17, turnBack: -4.4, turn: TURN, follow: 1}, stomp: {wind: -14, hit: 6, turnBack: -0.6, turn: TURN, follow: 0},
  }[kind];
  const at = D - (style.short ?? 0);
  const stomp = kind === "stomp", over = D + REACH;
  return {
    // her foot stays put while she winds up and after she lands; she travels only in the air
    s: stomp ? [[-ta, 0], [0, over, "line"], [0.14, over], [0.55, D + 22, "line"]] : [[-ta, 0], [0, at, "line"]],
    // she lands on its top, which gives way under her
    hop: stomp ? [[-ta, 0], [-ta * 0.45, high + 7, "brake"], [0, high - 0.4, "speed"], [0.14, high - 0.9], [0.36, high + 1.5, "brake"], [0.55, 0, "speed"], [0.66, 0.9, "brake"], [0.8, 0, "speed"]]
      : [[-ta, 0], [-ta * 0.5, 3.4, "brake"], [0, 0, "speed"]],
    tip: [[-2.2, 0], [-ta - 0.7, -4], [-ta - 0.22, style.wind], [-ta, style.wind], [0, style.hit, "speed"], [0.19, style.hit + 0.6], [0.55, style.hit * 1.35, "brake"], [1.05, -10], [1.5, 5.5], [1.95, -2.5], [2.3, 0]],
    spin: [[-2.2, 0], [-ta - 0.7, -0.2], [-ta - 0.22, style.turnBack * 0.86], [-ta, style.turnBack], [0, style.turn, "speed"], [0.19, style.turn], [0.55, style.turn + 0.34, "brake"], [1.05, style.turn + 0.16], [1.5, style.turn + 0.06], [2.2, style.turn]],
    squash: [[-2.2, 0], [-ta - 0.7, 0.14], [-ta - 0.22, 0.46], [-ta, 0.52], [0, -0.24, "speed"], [0.19, -0.1], [0.55, stomp ? 0.55 : 0.14], [1.05, 0.08], [1.5, 0]],
    lead: ta + 1.4, tail: 2.3, side: kind === "roll" ? 8 : 0, ta,
  };
};

export const planFight = (song, random, events) => {
  const pulse = song.buildPulse();
  const beat = (t) => pulse.reduce((best, one) => (Math.abs(one.t - t) < Math.abs(best - t) ? one.t : best), pulse[0].t);
  const busy = [...events.map((e) => ({from: e.from - 2.6, to: e.to + 2.4})), ...BREATHS.map((b) => ({from: b.from - 1.6, to: b.to + 1.4}))];
  const free = (t) => !busy.some((span) => t > span.from && t < span.to);

  const moves = [];
  const used = [];                                                  // squares where a broken piece lies or a friend stands
  let at = V(-8, 0, 40);
  const clearOf = (p, least, but) => used.every((other) => other === but || Math.hypot(other.x - p.x, other.z - p.z) >= least);
  const inside = (p, spare = 0) => Math.abs(p.x) <= BOUNDS.x + spare && p.z >= BOUNDS.far - spare && p.z <= BOUNDS.near + spare;
  const clearWay = (from, to) => [0.35, 0.55, 0.75].every((s) => clearOf(V().lerpVectors(from, to, s), 9.5));
  // a square she can strike or be struck from, by a straight or diagonal way of one to three squares
  const squareNear = (from, fits) => {
    for (let trial = 0; trial < 300; trial += 1) {
      const way = Math.floor(random() * 8), far = 1 + Math.floor(random() * 2.4) + (trial > 200 ? 1 : 0);
      const dx = [1, 1, 0, -1, -1, -1, 0, 1][way], dz = [0, 1, 1, 1, 0, -1, -1, -1][way];
      const snap = (v) => (Math.floor(v / 16) + 0.5) * 16;
      const to = V(clamp(snap(from.x + dx * far * 16), -56, 56), 0, clamp(snap(from.z + dz * far * 16), -40, 56));
      if (to.distanceTo(from) >= 15 && inside(to) && fits(to, trial)) return to;
    }
    return V(clamp(from.x > 0 ? from.x - 24 : from.x + 24, -56, 56), 0, from.z);
  };

  let t = 9, waiting = null;                                        // `waiting`: a piece that struck at her and still stands
  for (let n = 0; t < END - 2.6 && n < SCRIPT.length; n += 1) {
    while (!free(t) && t < END) t += 0.4;
    if (t >= END - 2.6) break;
    const time = beat(t);
    let kind = SCRIPT[n];
    if (waiting && !ATTACKS.has(kind)) kind = ["spin", "lunge", "hammer", "ram"][n % 4];
    const from = at.clone();
    if (ATTACKS.has(kind)) {
      let target, type = PREY[kind];
      if (waiting) {
        target = waiting.end.clone();
        type = waiting.type;
      } else target = squareNear(from, (to, trial) => clearOf(to, trial > 150 ? 9 : 14) && (trial > 100 || clearWay(from, to)) && (kind !== "stomp" || inside(to.clone().addScaledVector(to.clone().sub(from).normalize(), 12), 4)));
      const dir = target.clone().sub(from).setY(0).normalize(), D = Math.max(1, target.distanceTo(from) - REACH);
      const keys = strikeKeys(kind, D, HEIGHT[type]);
      const end = from.clone().addScaledVector(dir, keys.s.at(-1)[1]);
      const move = {kind, t: time, from, dir, D, keys, end, target, type, lead: keys.lead, tail: keys.tail};
      if (waiting) {
        move.piece = waiting.piece;
        waiting.piece.struck = move;
      } else {
        move.piece = {type, start: target.clone().addScaledVector(dir, 0), end: target, appear: time - 5.5, struck: move, visit: null};
      }
      moves.push(move);
      used.push(target);
      waiting = null;
      at = end;
      t = time + 3.5 + random() * 0.8;
    } else {
      const source = squareNear(from, (to, trial) => clearOf(to, trial > 150 ? 9 : 14) && to.distanceTo(from) >= 22);
      const dir = from.clone().sub(source).setY(0).normalize();         // the way the white piece travels
      const passes = kind === "dodge" || kind === "hop";
      let end = passes ? from.clone().addScaledVector(dir, 19) : from.clone().addScaledVector(dir, -REACH);
      if (passes && !inside(end, 6)) end.set(clamp(end.x, -60, 60), 0, clamp(end.z, -46, 60));
      const side = V(-dir.z, 0, dir.x).multiplyScalar(random() < 0.5 ? 1 : -1);
      if (!inside(from.clone().addScaledVector(side, 13), 4)) side.negate();
      const back = kind === "struck" ? 6 : kind === "knockdown" ? 9 : kind === "spring" ? 3 : 0;
      at = from.clone().addScaledVector(dir, back);
      const move = {kind, t: time, from, dir, side, end: at.clone(), source, lead: 1.8, tail: kind === "knockdown" ? 4.9 : 2.2, type: FOE[kind]};
      move.piece = {type: move.type, start: source, end, appear: time - 5.5, struck: null, visit: move};
      moves.push(move);
      waiting = {end, type: move.type, piece: move.piece};
      t = time + (kind === "knockdown" ? 5.6 : 3.4) + random() * 0.6;
    }
  }
  // her last move is a blow of her own, so no white piece is left standing beside her at the end
  while (moves.length && !ATTACKS.has(moves.at(-1).kind)) moves.pop();
  const pieces = [...new Set(moves.map((move) => move.piece))];
  return {moves, pieces, used, pulse, beat};
};

// ---- her pose ----
const still = (p) => ({x: p.x, z: p.z, hop: 0, tip: 0, toward: V(1, 0, 0), spin: 0, squash: 0, bend: [0, 0], nod: [0, 0]});

const attackPose = (move, age) => {
  const {keys, dir, from} = move;
  const s = curve(keys.s, age), across = V(-dir.z, 0, dir.x);
  const side = keys.side * Math.sin(Math.PI * clamp((age + keys.ta) / keys.ta));
  const pose = still(from.clone().addScaledVector(dir, s).addScaledVector(across, side));
  pose.toward = dir;
  pose.tip = curve(keys.tip, age) * DEG;
  pose.spin = curve(keys.spin, age);
  pose.squash = curve(keys.squash, age);
  pose.hop = curve(keys.hop, age);
  // the spring and the crown come late: they swing against every change of speed, and ring after the blow
  const push = (lag) => clamp((curve(keys.s, age - lag) - curve(keys.s, age - lag - 0.07)) / 0.07 / 40, -1, 1);
  const ring = age > 0 ? Math.exp(-age * 2.6) * Math.sin(age * 19) : 0;
  const bend = -push(0.05) * 0.16 + ring * 0.2, nod = -push(0.14) * 0.4 + ring * 0.45;
  pose.bend = [dir.x * bend, dir.z * bend];
  pose.nod = [dir.x * nod, dir.z * nod];
  if (move.kind === "flail") {
    const whip = curve([[-keys.ta - 0.6, 0], [-keys.ta, -1], [-0.12, -1.25], [0, 1.2, "speed"], [0.2, 1.3], [0.55, -0.5], [0.95, 0.25], [1.4, 0]], age);
    pose.bend = [dir.x * whip * 0.75, dir.z * whip * 0.75];
    pose.nod = [dir.x * whip * 1.1, dir.z * whip * 1.1];
  }
  return pose;
};

const answerPose = (move, age) => {
  const {kind, from, dir, side} = move;
  const pose = still(from);
  const place = (way, far) => { pose.x += way.x * far; pose.z += way.z * far; };
  if (kind === "dodge") {
    place(side, curve([[-0.3, 0], [0, 13, "line"], [0.55, 13], [1.3, 0, "line"]], age));
    pose.hop = curve([[-0.3, 0], [-0.15, 3.6, "brake"], [0, 0, "speed"], [0.55, 0], [0.92, 4, "brake"], [1.3, 0, "speed"]], age);
    pose.toward = side;
    pose.tip = curve([[-0.6, 0], [-0.4, -9], [-0.04, 27, "speed"], [0.35, 20], [0.8, -9], [1.3, 6], [1.8, 0]], age) * DEG;
    pose.squash = curve([[-0.6, 0], [-0.4, 0.34], [-0.1, -0.15], [0.3, 0.2], [0.9, 0]], age);
    pose.spin = curve([[-0.45, 0], [0.5, TURN, "brake"]], age);
  } else if (kind === "hop") {
    pose.hop = curve([[-0.42, 0], [0.02, 22, "brake"], [0.46, 0, "speed"], [0.62, 1.4, "brake"], [0.8, 0, "speed"]], age);
    pose.squash = curve([[-0.9, 0], [-0.48, 0.5], [-0.3, -0.26, "speed"], [0.3, -0.1], [0.46, -0.15], [0.56, 0.46, "speed"], [1, -0.08], [1.4, 0]], age);
    pose.toward = side;
    pose.tip = curve([[-0.4, 0], [0, 12], [0.46, 0], [0.7, -6], [1.1, 0]], age) * DEG;
    pose.spin = curve([[-0.42, 0], [0.46, TURN, "soft"]], age);
  } else {
    age = held(age);
    const ring = age > 0 ? Math.exp(-age * 2.2) * Math.sin(age * 17) : 0;
    pose.toward = dir;
    pose.bend = [dir.x * ring * 0.45, dir.z * ring * 0.45];
    pose.nod = [dir.x * ring * 0.9, dir.z * ring * 0.9];
    if (kind === "knockdown") {
      place(dir, curve([[0, 0], [0.2, 1], [0.6, 5, "brake"], [2.0, 9]], age));
      pose.tip = curve([[-0.5, 0], [-0.1, -6], [0.06, 12, "speed"], [0.55, 88, "speed"], [0.68, 79, "brake"], [0.82, 88, "speed"], [2.2, 88], [2.7, 62], [2.9, 74], [3.6, -14, "speed"], [4.0, 8], [4.4, -3], [4.8, 0]], age) * DEG;
      pose.spin = curve([[0.7, 0], [2.3, TURN * 0.75], [3.4, TURN]], age);
      pose.squash = curve([[0, 0], [0.55, 0.3], [1, 0], [2.6, 0.5], [3.1, 0.55], [3.5, -0.26, "speed"], [3.9, 0.12], [4.4, 0]], age);
      pose.hop = curve([[0, 0], [0.25, 2.5, "brake"], [0.55, 0, "speed"]], age);
    } else {
      const back = kind === "struck" ? 6 : 3;
      place(dir, curve([[0, 0], [0.45, back, "line"]], age));
      pose.hop = curve([[0, 0], [0.22, back * 0.6, "brake"], [0.45, 0, "speed"]], age);
      pose.tip = curve([[-0.5, 0], [-0.12, -8], [0, -3], [0.09, 12, "speed"], [0.4, kind === "struck" ? 33 : 22, "brake"], [0.95, -12], [1.4, 6], [1.9, 0]], age) * DEG;
      pose.spin = curve([[0, 0], [0.9, kind === "struck" ? 1.1 : 0.5, "brake"], [2, 0]], age);
      pose.squash = curve([[-0.3, 0], [0, 0.1], [0.12, 0.4, "brake"], [0.5, -0.12], [1, 0.1], [1.5, 0]], age);
    }
  }
  return pose;
};

// where the white piece of a move stands: before, during and after its own go at her
export const foePose = (move, age) => {
  const {dir, from, source, piece, kind} = move;
  const passes = kind === "dodge" || kind === "hop";
  const touch = from.clone().addScaledVector(dir, passes ? 0 : -REACH);
  const whole = source.distanceTo(touch), go = clamp(whole / 55, 0.35, 0.8);
  if (!passes) age = held(age);
  const at = V(), share = curve([[-go, 0], [0, 1, "speed"]], age);
  if (age <= 0) at.lerpVectors(source, touch, share);
  else at.lerpVectors(touch, piece.end, passes ? curve([[0, 0], [0.45, 1, "brake"]], age) : curve([[0, 0], [0.4, 1, "brake"]], age));
  const knight = piece.type === "knight";
  const y = knight && age > -go && age < 0.02 ? Math.sin(Math.PI * clamp(share * 0.86)) * 13 : 0;
  const lean = curve([[-go - 0.7, 0], [-go - 0.2, -13], [-go, -13], [-go * 0.4, 16], [0, 22], [0.14, 22], [0.5, -10, "brake"], [0.9, 5], [1.3, 0]], age) * DEG;
  return {at, y, lean, dir};
};

// her pose at second `t` of the fight, without the breaths, the events and the end
export const fightPose = (plan, t) => {
  const {moves} = plan;
  let place = V(-8, 0, 40), found = null;
  for (const move of moves) {
    if (t < move.t - move.lead) break;
    found = move;
    place = move.end;
  }
  const pose = found && t <= found.t + found.tail ? (ATTACKS.has(found.kind) ? attackPose(found, t - found.t) : answerPose(found, t - found.t)) : still(place);
  return pose;
};
