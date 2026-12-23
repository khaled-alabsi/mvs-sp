// The fight of the two stags of "Love Is War" as choreography. They walk beside each other round the ring, lower their heads and lock antlers above
// the heart, and then their two foreheads stay at one spot while each body walks round it: the pair turns like a wheel, one swings his hindquarters
// out, both fold to one side, one drives and one gives way, the heads wring one down on his knees, they tear apart and crash again, or rear.
// Everything is a function of the time. A move is a row of numbers for each stag; a hoof that carries weight keeps its spot until it is lifted.
//
// Words used here: `anchor` is where a stag's forehead should be, `yaw` where his body heads (three.js rotation about y), both on the flat ground.
import {clamp, mix, smooth} from "./song.js";
import {HOOVES} from "./thorns-stag.js";

export const LOCK_HIGH = 10.4;            // how high the two foreheads meet, above the heart
const REACH = 9;                          // from a stag's origin to his forehead, for placing his hooves
const GAP = 0.9;                          // each forehead from the spot where they meet
const RING = 11.5;                        // the ring they walk before they fight
const BEATS = 8;                          // of one move
const STEP_ORDER = [0, 2, 3, 1];          // which hoof is lifted after which

const HELD = {sw: 0, kink: 0, neck: -0.86, nod: -0.42, lift: -0.3, pitch: -0.03, twist: 0, back: 0, brace: 0, rear: 0, arch: 0.03, bend: 0, lag: 0};
const WALK = {...HELD, neck: 0.06, nod: 0.02, lift: 0, pitch: 0, arch: 0};
const KEYS = Object.keys(HELD);
const blend = (one, two, share) => Object.fromEntries(KEYS.map((key) => [key, mix(one[key], two[key], share)]));
const turnTo = (from, to, share) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;
const heading = (yaw) => [Math.cos(yaw), -Math.sin(yaw)];

// Each move: how fast the wheel turns (`omega`, with the sign `way`), how far the meeting spot is driven (`drive`, + towards stag 1), and what each
// stag does. `share` runs 0 to 1 over the move, `way` is -1 or 1, `lead` the stag who leads
const MOVES = {
  wheel: {omega: 0.2, drive: () => 0, stag: (share, way, lead, i) => ({kink: way * 0.22, bend: way * (i === lead ? 0.25 : 0.15), sw: (i === lead ? 0.1 : -0.1) * way, lag: -way * 0.1})},
  swing: {omega: 0.03, drive: () => 0, stag: (share, way, lead, i) => {
    const out = Math.sin(Math.PI * smooth(0, 1, share)) * way;
    return i === lead ? {sw: out * 0.85, kink: -out * 0.4, bend: out * 0.5, lag: -out * 0.18} : {brace: 0.6, lift: -0.8, neck: -0.95};
  }},
  against: {omega: 0.04, drive: () => 0, stag: (share, way, lead, i) => {
    const fold = Math.sin(Math.PI * smooth(0, 1, share)) * way * (i ? -1 : 1);
    return {sw: fold * 0.55, kink: fold * 0.3, bend: -fold * 0.55, lift: -0.8, neck: -0.96};
  }},
  push: {omega: 0.07, drive: (share, lead) => (lead ? -1 : 1) * 2.6 * smooth(0, 0.55, share) * smooth(1, 0.8, share), stag: (share, way, lead, i) => (
    i === lead ? {brace: 1, pitch: -0.1, lift: -0.7, neck: -0.98, arch: 0.08} : {brace: 0.35, pitch: 0.12, lift: -1.3, neck: -0.75, nod: -0.55, sw: way * 0.15 * share}
  )},
  twist: {omega: 0.05, drive: () => 0, stag: (share, way, lead, i) => {
    const wrung = Math.sin(Math.PI * smooth(0.05, 0.95, share));
    return i === lead ? {twist: way * 0.7 * wrung, lift: -0.2, neck: -0.8, brace: 0.5} : {twist: -way * 0.7 * wrung, lift: -0.3 - 2.3 * wrung, pitch: -0.24 * wrung, neck: -0.7, sw: -way * 0.2 * wrung};
  }},
  apart: {omega: 0.1, drive: () => 0, stag: (share, way, lead, i) => {
    const gone = smooth(0, 0.5, share) * (1 - clamp((share - 0.68) / 0.32) ** 2);       // and back together, fastest just before the blow
    const toss = Math.sin(Math.PI * clamp(share / 0.62));
    return {back: 3.2 * gone, neck: mix(HELD.neck, -0.15, gone) + toss * 0.35, nod: mix(HELD.nod, -0.1, gone) + toss * 0.3 * (i === lead ? 1 : 0.4), lift: -0.3 - gone * (i === lead ? 0.2 : 0.7)};
  }},
  rear: {omega: 0.05, drive: () => 0, stag: (share, way, lead, i) => {
    const up = smooth(0.05, i === lead ? 0.4 : 0.5, share) * (1 - clamp((share - 0.66) / 0.34) ** 2);
    // he rises over his planted hind hooves
    return {rear: up, back: 1.6 * up, pitch: -0.03 + 0.62 * up, lift: -0.3 + 0.6 * up, neck: mix(HELD.neck, 0.1, up), nod: mix(HELD.nod, -0.5, up)};
  }},
  nuzzle: {omega: 0.075, drive: () => 0, stag: (share, way, lead, i) => ({neck: -0.7, nod: -0.6, lift: -0.1, twist: Math.sin(share * Math.PI * 2 + i * 2) * 0.16, kink: way * 0.15, bend: way * 0.12})},
};

// `calmList`: [from, to] of the calm parts; `begin`: when they first strike
export function buildFight({pulseList, random, seconds, calmList, begin = 11.5}) {
  const beatNumber = (t) => Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
  const timeOf = (number) => {
    if (number < 0) return pulseList[0].t + number * 0.5;
    if (number < pulseList.length) return pulseList[number].t;
    return pulseList.at(-1).t + (number - pulseList.length + 1) * 0.5;
  };
  const isCalm = (t) => calmList.some(([from, to]) => t >= from - 0.5 && t < to - 1);

  // ---- The moves, laid out once ----
  const moveList = [];
  const first = pulseList.findIndex((pulse) => pulse.t >= begin);
  let way = random() < 0.5 ? -1 : 1;
  let before = "";
  let bag = [];
  for (let number = first; number < pulseList.length; number += BEATS) {
    const t = pulseList[number].t;
    const to = timeOf(number + BEATS);
    let name = "wheel";
    if (isCalm((t + to) / 2)) name = "nuzzle";
    else if (moveList.length) {
      if (!bag.length) bag = ["wheel", "wheel", "swing", "against", "push", "push", "twist", "apart", "rear", "wheel", "swing"].map((item) => [random(), item]).sort().map(([, item]) => item);
      name = bag.shift();
      if (name === before && name !== "wheel") name = "wheel";
    }
    if (random() < 0.4) way = -way;
    const lead = random() < 0.5 ? 0 : 1;
    moveList.push({t, to, name, way, lead, loud: pulseList[number].s});
    before = name;
  }
  const moveAt = (t) => moveList[Math.max(0, moveList.findLastIndex((move) => move.t <= t))];

  // the blows: where a move starts, and hardest where they crash together again
  const strikeList = moveList.filter((move) => move.name !== "nuzzle").map((move) => {
    const place = moveList.indexOf(move);
    const crash = place === 0 || ["apart", "rear"].includes(moveList[place - 1].name);
    return {t: move.t, s: move.loud, hard: crash};
  });

  const moveValues = (move, share, i) => ({...HELD, ...MOVES[move.name].stag(share, move.way, move.lead, i)});

  // ---- How far the wheel has turned, by every 30th of a second ----
  const step = 1 / 30;
  const turnedList = new Float32Array(Math.ceil((seconds + 20) / step));
  let speed = 0;
  for (let k = 1; k < turnedList.length; k += 1) {
    const t = k * step;
    const move = moveAt(t);
    const goal = t < begin - 1 ? 0 : MOVES[move.name].omega * move.way * (0.7 + move.loud * 0.5);
    speed += (goal - speed) * 0.05;
    turnedList[k] = turnedList[k - 1] + speed * step;
  }
  const walkAngle = (t) => t * 0.2;
  const startTurn = walkAngle(moveList[0].t) - Math.PI + 0.55;
  const wheelAt = (t) => startTurn + turnedList[Math.round(clamp(t / step, 0, turnedList.length - 1))];

  // ---- Reading a moment ----
  function read(t) {
    const move = moveAt(t);
    const place = moveList.indexOf(move);
    const share = clamp((t - move.t) / (move.to - move.t));
    const prior = place > 0 ? moveList[place - 1] : move;
    const fresh = place > 0 ? smooth(0, 0.9, t - move.t) : 1;
    // the walk before the fight: down with the heads and in, ending on the first blow
    const locking = smooth(moveList[0].t - 2.8, moveList[0].t - 0.05, t);
    const theta = wheelAt(t);
    const drive = mix(MOVES[prior.name].drive(1, prior.lead), MOVES[move.name].drive(share, move.lead), fresh);
    const centre = [Math.cos(theta) * drive, -Math.sin(theta) * drive];
    const blow = strikeList.findLast((strike) => strike.t <= t);
    const since = blow ? t - blow.t : 9;
    const shock = Math.exp(-since * 5) * (blow?.hard ? 1 : 0.5);
    const stags = [0, 1].map((i) => {
      let values = blend(moveValues(prior, 1, i), moveValues(move, share, i), fresh);
      values.lift -= shock * 0.9;                 // the shoulders sink at a blow
      values.arch += shock * 0.08;
      const angle = theta + values.sw + i * Math.PI;
      const [dx, dz] = heading(angle);
      let anchor = [centre[0] - dx * (GAP + values.back), centre[1] - dz * (GAP + values.back)];
      let yaw = angle + values.kink;
      let headTurn = -values.kink * 0.8;
      if (locking < 1) {
        const around = walkAngle(t) + i * Math.PI;
        const walkYaw = around + Math.PI / 2;
        const [wx, wz] = heading(walkYaw);
        anchor = [mix(Math.cos(around) * RING + wx * 8, anchor[0], locking), mix(-Math.sin(around) * RING + wz * 8, anchor[1], locking)];
        yaw = turnTo(walkYaw, yaw, locking);
        values = blend(WALK, values, smooth(0, 0.85, locking));
        headTurn = mix(0.75, headTurn, locking);
      }
      return {anchor, yaw, values, headTurn};
    });

    return {move, share, theta, centre, locked: locking * clamp(1 - Math.max(stags[0].values.back / 3.2, stags[1].values.back / 3.2, stags[0].values.rear, stags[1].values.rear)), since, hard: blow?.hard, stags, calm: move.name === "nuzzle"};
  }

  // ---- Hooves ----
  // where hoof `leg` of stag `i` would stand under him at time `t`
  function home(t, i, leg) {
    const {anchor, yaw, values} = read(t).stags[i];
    const [ahead, side] = HOOVES[leg];
    const back = leg > 1 ? values.brace : 0;
    const x = ahead - back * 1.8 - REACH, z = side * (1 + back * 0.35);
    return [anchor[0] + x * Math.cos(yaw) + z * Math.sin(yaw), anchor[1] - x * Math.sin(yaw) + z * Math.cos(yaw)];
  }
  const plantMap = new Map();
  // the spot a hoof takes with its step on beat `number`: under where the body will be in the middle of the stance
  function plant(number, i, leg) {
    const name = number * 8 + i * 4 + leg;
    if (!plantMap.has(name)) plantMap.set(name, home(mix(timeOf(number + 2), timeOf(number + 3), 0.3), i, leg));
    return plantMap.get(name);
  }
  const offset = (i, leg) => (STEP_ORDER[leg] + i * 2) % 4;
  const lastStep = (number, i, leg) => number - ((((number + offset(i, leg)) % 4) + 4) % 4);

  // [{x, z, up}] of the four hooves of stag `i`: where each is now, and how high while it steps over
  function hooves(t, i) {
    const now = beatNumber(t);
    return [0, 1, 2, 3].map((leg) => {
      const number = lastStep(now, i, leg);
      const share = clamp((t - timeOf(number)) / ((timeOf(number + 1) - timeOf(number)) * 0.85));
      const from = plant(number - 4, i, leg);
      const to = plant(number, i, leg);
      const eased = share * share * (3 - 2 * share);
      return {x: mix(from[0], to[0], eased), z: mix(from[1], to[1], eased), up: Math.sin(Math.PI * share)};
    });
  }

  // the spots where hooves came down in the last `span` seconds: [{x, z, age, far}], `far` how far that step went
  function prints(t, span = 22) {
    const list = [];
    for (let number = beatNumber(t); number > 0 && t - timeOf(number) < span; number -= 1) {
      for (let i = 0; i < 2; i += 1) for (let leg = 0; leg < 4; leg += 1) {
        if (lastStep(number, i, leg) !== number) continue;
        const age = t - mix(timeOf(number), timeOf(number + 1), 0.85);
        if (age < 0) continue;
        const to = plant(number, i, leg);
        const from = plant(number - 4, i, leg);
        list.push({x: to[0], z: to[1], age, far: Math.hypot(to[0] - from[0], to[1] - from[1]), i, leg, number});
      }
    }
    return list;
  }

  return {read, hooves, prints, strikeList, moveList};
}
