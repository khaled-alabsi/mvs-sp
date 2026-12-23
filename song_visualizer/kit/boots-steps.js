// The choreography of the two boots. Each foot has a list of footfalls: where it stands next, when it leaves the floor and when
// it lands. Between a landing and the next take-off a foot stands on one spot, so it can only slide where a move says so.
import {clamp, mix, smooth} from "./song.js";

export const APART = 2.15, STRIDE = 4.6, TOE_OUT = 0.1;
const ease = (share) => smooth(0, 1, share);

export function buildSteps({pulse, seconds, random, events, breath, endAt}) {
  const beatList = pulse.map((beat) => beat.t);
  while (beatList.at(-1) < seconds + 6) beatList.push(beatList.at(-1) + 0.395);
  const timeOf = (beat) => {
    const n = clamp(Math.floor(beat), 0, beatList.length - 2);
    return mix(beatList[n], beatList[n + 1], beat - n);
  };
  const beatAt = (t) => {
    let n = beatList.findIndex((time) => time > t);
    if (n < 0) n = beatList.length - 1;
    if (n === 0) return 0;
    return n - 1 + (t - beatList[n - 1]) / (beatList[n] - beatList[n - 1]);
  };
  const loudAt = (t) => pulse.reduce((most, beat) => (Math.abs(beat.t - t) < 1.2 ? Math.max(most, beat.s) : most), 0);

  const place = {x: 0, z: 0};                                                // the middle between the feet where the last move ended
  const feet = [-1, 1].map((hand) => [{at: -20, off: -20, x: hand * APART, z: 0, y: 0, size: 1, yaw: hand * TOE_OUT, high: 0, style: "step"}]);
  const gestures = [[], []];
  const moves = [];
  // one footfall: `foot` leaves at beat `from` and lands at beat `to`
  const fall = (foot, from, to, x, z, more = {}) => {
    const last = feet[foot].at(-1);
    feet[foot].push({off: Math.max(timeOf(from), last.at + 0.02), at: timeOf(to), x, z, y: 0, size: 1, yaw: (foot ? 1 : -1) * TOE_OUT, high: 1.15, style: "step", ...more});
  };
  const gesture = (foot, from, to, kind, more = {}) => gestures[foot].push({from: timeOf(from), to: timeOf(to), kind, ...more});
  const side = (foot) => (foot ? 1 : -1);

  // the moves: each takes the beat it starts on and gives back the beat it ends on. All start and end with the feet side by side
  const walking = (b, {steps = 6, pace = 1, stride = STRIDE, cross = 0, high = 1.15, style = "step"} = {}) => {
    const drift = clamp(-place.x, -2.5, 2.5) / steps;
    let z = place.z;
    for (let n = 0; n < steps; n += 1) {
      const foot = n % 2, last = n === steps - 1;
      if (!last) z += stride;
      place.x += drift;
      fall(foot, b + n * pace - pace * 0.68, b + n * pace, place.x + side(foot) * (APART - cross), z, {high, style});
    }
    // feet side by side again: the foot that moved last but one comes up
    const rest = steps % 2 === 0 ? 0 : 1;
    fall(rest, b + steps * pace - pace * 0.68, b + steps * pace, place.x + side(rest) * APART, z, {high: high * 0.6});
    fall(1 - rest, b + steps * pace + 0.05, b + steps * pace + 0.6, place.x + side(1 - rest) * APART, z, {high: 0.35});
    place.z = z;
    return b + steps * pace + 1;
  };
  const MOVES = {
    walk: (b) => walking(b, {steps: 7, pace: 1}),
    stroll: (b) => walking(b, {steps: 5, pace: 2, stride: 3.8, high: 0.8}),
    strut: (b) => walking(b, {steps: 7, pace: 1, cross: 1.15, high: 1.7}),
    stamp: (b) => {
      const foot = random() < 0.5 ? 0 : 1, from = feet[foot].at(-1);
      for (let n = 0; n < 2; n += 1) fall(foot, b + n * 2 + 0.1, b + n * 2 + 1, from.x, from.z, {high: 3.4, style: "stamp"});
      gesture(1 - foot, b, b + 4, "rock");
      return b + 4;
    },
    tap: (b) => {
      const foot = random() < 0.5 ? 0 : 1;
      gesture(foot, b, b + 6, "tap", {beat: 1});
      gesture(1 - foot, b, b + 6, "shift");
      return b + 6;
    },
    spin: (b) => {
      const foot = random() < 0.5 ? 0 : 1, from = feet[1 - foot].at(-1);
      fall(1 - foot, b, b + 3.6, from.x, from.z, {high: 2.3, style: "tuck"});
      gesture(foot, b + 0.3, b + 3.2, "spin");
      return b + 4;
    },
    kick: (b) => {
      const foot = random() < 0.5 ? 0 : 1;
      for (let n = 0; n < 2; n += 1) {
        const one = (foot + n) % 2, from = feet[one].at(-1);
        fall(one, b + n * 2, b + n * 2 + 1.7, from.x, from.z, {high: 3.2, style: "kick"});
        gesture(1 - one, b + n * 2 + 0.2, b + n * 2 + 1.5, "toes");
      }
      return b + 4;
    },
    jump: (b) => {
      for (let n = 0; n < 2; n += 1) {
        place.z += STRIDE * 0.8;
        for (const foot of [0, 1]) fall(foot, b + n * 2 + 0.6, b + n * 2 + 2, place.x + side(foot) * APART, place.z, {high: n ? 4.6 : 2.6, style: "jump"});
      }
      return b + 5;
    },
    moonwalk: (b) => {
      // the one move that slides, and on purpose: the sole that lies flat glides back while the other stands on its toe
      for (let n = 0; n < 6; n += 1) {
        const foot = n % 2;
        place.z -= 1.7;
        fall(foot, b + n + 0.05, b + n + 0.95, place.x + side(foot) * APART, place.z - 1.7, {high: 0, style: "slide"});
        gesture(1 - foot, b + n, b + n + 1, "up");
      }
      fall(0, b + 6.1, b + 6.9, place.x - APART, place.z, {high: 0.7});
      fall(1, b + 6.1, b + 6.9, place.x + APART, place.z, {high: 0.7});
      return b + 7;
    },
    glide: (b) => {
      const way = place.x > 0 ? -1 : 1;
      for (let n = 0; n < 4; n += 1) {
        place.x += way * 1.6;
        for (const foot of n % 2 ? [1, 0] : [0, 1]) fall(foot, b + n + 0.05, b + n + 0.85, place.x + side(foot) * APART, place.z, {high: 0, style: "slide"});
      }
      return b + 5;
    },
    toes: (b) => {
      for (const foot of [0, 1]) {
        gesture(foot, b, b + 2, "toes");
        gesture(foot, b + 2, b + 4, "heels");
      }
      return b + 4;
    },
    hop: (b) => {
      const foot = random() < 0.5 ? 0 : 1;
      gesture(1 - foot, b, b + 4, "held");
      let z = place.z;
      for (let n = 0; n < 4; n += 1) {
        z += 2.6;
        fall(foot, b + n + 0.25, b + n + 1, place.x + side(foot) * APART, z, {high: 1.5, style: "jump"});
      }
      fall(1 - foot, b + 4.1, b + 5, place.x + side(1 - foot) * APART, z, {high: 2});
      place.z = z;
      return b + 5;
    },
  };
  const QUIET = ["stroll", "tap", "walk", "spin", "toes", "stroll", "glide"];
  const LOUD = ["walk", "stamp", "strut", "kick", "walk", "jump", "moonwalk", "strut", "spin", "hop", "glide", "walk", "toes", "stamp"];

  // the big events bring their own steps
  const EVENT_STEPS = {
    // with each step the boots grow, until they are towers; at the end they come down to their size in one leap
    giant: (b, end) => {
      let z = place.z, n = 0, size = 1;
      for (; b + 2 < end - 4; b += 2, n += 1) {
        const foot = n % 2;
        size = Math.min(9, 1 + (n + 1) * 1.25);
        z += STRIDE * size * 0.62;
        fall(foot, b - 0.2, b + 1.6, place.x + side(foot) * APART * size, z, {size, high: 1.6 * size, style: "stamp"});
      }
      z += 16;
      for (const foot of [0, 1]) fall(foot, b + 0.5, b + 3, place.x + side(foot) * APART, z, {high: 30, style: "jump"});
      place.z = z;
      return b + 4;
    },
    march: (b, end) => walking(b, {steps: Math.max(4, Math.floor(end - b) - 2), pace: 1, stride: 4, high: 2.1, style: "stamp"}),
    // up the flying signs as a stair, one turn in slow time over the storm, and down with a stamp
    fall: (b, end) => {
      const climb = 9, high = 2.3;
      let z = place.z;
      for (let n = 0; n < climb; n += 1, b += 1) {
        const foot = n % 2;
        z += STRIDE;
        fall(foot, b - 0.65, b, place.x + side(foot) * APART, z, {y: (n + 1) * high, high: 2.6, style: "jump"});
      }
      const top = climb * high;
      z += STRIDE;
      const slow = Math.max(6, Math.min(12, end - b - 7));
      for (const foot of [0, 1]) fall(foot, b, b + slow, place.x + side(foot) * APART, z, {y: top, high: 9, style: "turn"});
      b += slow + 0.3;
      z += STRIDE * 2;
      for (const foot of [0, 1]) fall(foot, b + 0.4, b + 3, place.x + side(foot) * APART, z, {high: 7, style: "stamp"});
      place.z = z;
      return b + 4.5;
    },
  };

  let beat = 4, previous = "";
  const specials = [...events.map((event) => ({...event, kind: "event"})), {from: breath.from, to: breath.to, kind: "breath"}, {from: endAt, to: seconds + 6, kind: "end"}].sort((one, two) => one.from - two.from);
  let next = 0;
  while (timeOf(beat) < seconds) {
    const special = specials[next];
    if (special && timeOf(beat) >= special.from - 0.05) {
      next += 1;
      const start = beat, end = beatAt(special.to);
      if (special.kind === "event") {
        beat = EVENT_STEPS[special.name](beat + 1, end);
      } else if (special.kind === "breath") {
        // before the one line: stand, lift a toe, wait, and set it down on the other side
        for (const foot of [0, 1]) fall(foot, beat + 0.1, beat + 1, place.x + side(foot) * APART, place.z, {high: 0.5});
        gesture(1, beat + 2.5, end - 1.6, "wait");
        place.z += STRIDE;
        fall(1, end - 1.6, end, place.x + APART, place.z, {high: 1.6});
        fall(0, end + 0.3, end + 1, place.x - APART, place.z, {high: 1});
        beat = end + 1.2;
      } else {
        for (const foot of [0, 1]) fall(foot, beat + 0.1, beat + 1, place.x + side(foot) * APART, place.z, {high: 0.5});
        beat = beatAt(seconds) + 8;
      }
      moves.push({name: special.name ?? special.kind, from: timeOf(start), to: timeOf(beat)});
      continue;
    }
    const loud = loudAt(timeOf(beat));
    const list = loud < 0.68 || timeOf(beat) < 29 ? QUIET : LOUD;
    let name = list[Math.floor(random() * list.length)];
    if (moves.length < 2) name = "stroll";
    if (name === previous) name = list[(list.indexOf(name) + 1) % list.length];
    // no move runs into the next special part: there a short walk or a wait fills the rest
    const long = {walk: 8, stroll: 11, strut: 8, stamp: 4, tap: 6, spin: 4, kick: 4, jump: 5, moonwalk: 7, glide: 5, toes: 4, hop: 5}[name];
    if (special && beat + long > beatAt(special.from)) {
      if (beatAt(special.from) - beat < 4) { beat = beatAt(special.from); continue; }
      name = "toes";
    }
    previous = name;
    const from = beat;
    beat = MOVES[name](beat + 0.7) + 0.3;
    moves.push({name, from: timeOf(from), to: timeOf(beat)});
  }

  // ---------- where a foot is at a moment ----------
  const stateOf = (foot, t) => {
    const list = feet[foot];
    let n = list.length - 1;
    while (n > 0 && list[n].at > t) n -= 1;
    const stands = list[n], next = list[n + 1];
    const out = {x: stands.x, z: stands.z, y: stands.y, size: stands.size, yaw: stands.yaw, pitch: 0, lean: 0, roll: 0, air: false, slides: false, landed: stands.at, hard: stands.style === "stamp" || stands.style === "jump"};

    if (next && t > next.off) {
      const u = clamp((t - next.off) / (next.at - next.off));
      const go = next.style === "slide" ? u : ease(u);
      out.x = mix(stands.x, next.x, go);
      out.z = mix(stands.z, next.z, go);
      out.size = mix(stands.size, next.size, go);
      out.yaw = mix(stands.yaw, next.yaw, go);
      const arc = Math.sin(Math.PI * u);
      out.y = mix(stands.y, next.y, go) + next.high * arc;
      out.air = next.style !== "slide" && u < 0.995;
      out.slides = next.style === "slide";
      if (next.style === "step") {
        out.pitch = mix(-0.55, 0.42, smooth(0.08, 0.82, u));
        out.lean = mix(0.16, -0.08, u);
      } else if (next.style === "stamp") {
        out.y = mix(stands.y, next.y, go) + next.high * Math.sin(Math.PI * Math.min(1, u ** 1.7));
        out.pitch = mix(-0.5, 0, smooth(0, 0.3, u)) + Math.sin(Math.PI * smooth(0.2, 1, u)) * 0.28;
        out.lean = arc * 0.14;
      } else if (next.style === "kick") {
        out.z += Math.sin(Math.PI * smooth(0, 1, u)) ** 1.5 * 5.2;
        out.pitch = arc * 0.95 - Math.sin(Math.PI * clamp(u * 4)) * 0.4;
        out.lean = -arc * 0.2;
      } else if (next.style === "jump") {
        out.pitch = mix(-0.5, 0, smooth(0.55, 0.95, u)) * smooth(0, 0.12, u);
        out.lean = arc * 0.2;
      } else if (next.style === "tuck") {
        out.pitch = -arc * 0.5;
        out.lean = arc * 0.18;
      } else if (next.style === "turn") {
        out.yaw += Math.PI * 2 * ease(u);
        out.pitch = -arc * 0.45;
        out.roll = arc * (foot ? 0.25 : -0.25);
      }
    } else {
      // standing: the slap of the sole flat after the heel, the give of the ankle, and the roll onto the toe before it leaves
      const since = t - stands.at;
      if (stands.style === "step" && since < 0.11) out.pitch = 0.42 * (1 - since / 0.11) ** 2;
      if (stands.style !== "slide" && since < 0.6) out.lean = (stands.style === "step" ? -0.08 : 0.2) * Math.exp(-since * 9) + Math.sin(since * 22) * Math.exp(-since * 9) * (out.hard ? 0.1 : 0.04);
      if (next && next.style !== "slide") {
        const rise = smooth(next.off - 0.14, next.off, t);
        out.pitch = mix(out.pitch, next.style === "tuck" || next.style === "turn" ? 0 : -0.55, rise);
        out.lean += rise * (next.style === "jump" ? 0.24 : 0.14);
      }
    }

    for (const one of gestures[foot]) {
      if (t < one.from || t > one.to) continue;
      const u = (t - one.from) / (one.to - one.from), inOut = smooth(0, 0.12, u) * smooth(1, 0.88, u);
      if (one.kind === "tap") out.pitch += Math.max(0, Math.sin(Math.PI * 2 * (beatAt(t) % 1))) * 0.4 * inOut;
      else if (one.kind === "toes") out.pitch -= 0.62 * Math.sin(Math.PI * u);
      else if (one.kind === "heels") out.pitch += 0.42 * Math.sin(Math.PI * u);
      else if (one.kind === "up") out.pitch -= 0.62 * Math.sin(Math.PI * u);
      else if (one.kind === "shift") out.roll += side(foot) * 0.07 * Math.sin(beatAt(t) * Math.PI) * inOut;
      else if (one.kind === "rock") out.lean += Math.sin(beatAt(t) * Math.PI) * 0.1 * inOut;
      else if (one.kind === "held") { out.y += 2.1 * inOut; out.pitch -= 0.7 * inOut; out.lean += 0.25 * inOut; out.air = true; }
      else if (one.kind === "wait") { out.pitch += 0.5 * smooth(0, 0.2, u) * smooth(1, 0.97, u); out.lean -= 0.05; }
      else if (one.kind === "spin") {
        out.yaw += side(foot) * Math.PI * 2 * ease(u);
        out.pitch += 0.2 * inOut;
      }
    }
    return out;
  };

  return {stateOf, beatAt, timeOf, moves, feet};
}
