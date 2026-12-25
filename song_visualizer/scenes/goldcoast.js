// One flight without a cut down a channel between coasts that are the same again after each step, for any song. The eye sinks towards the one point round which
// three arms of land wind, so it never arrives; there a small red light stands. Over it hangs a second map. Lines of light on both play the song, and each kick
// sends a red ring out of the light over both maps. In the loudest stretches, in an order picked by chance: the rings of the signal grow and fill the map, the
// water rises into the bays, or the lands grow until they nearly meet. At the end one small plate floats by, the only place with the name.
import * as THREE from "three";
import {ARMS, STEPS_IN} from "../kit/goldcoast-forms.js";
import {buildCoast} from "../kit/goldcoast-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 60;                 // of the way's table, in a second
const EVENT_S = 13;
const SHAPE_BEATS = 24;           // from one shape of the coast to the next
// grow, skew: the coast's number, how much larger and how far turned all is after a small step; shore, tall, hang, sea: the relief; sideways, lift, lens: how the eye looks
const SHAPES = [
  {grow: 1.2, skew: 0.1, shore: 0.085, tall: 0.4, hang: 0.34, sea: 0.05, sideways: 0.05, lift: -0.06, lens: 1},
  {grow: 1.36, skew: 0.09, shore: 0.12, tall: 0.62, hang: 0.5, sea: 0.04, sideways: -0.18, lift: 0.04, lens: 1.1},
  {grow: 1.16, skew: 0.06, shore: 0.065, tall: 0.3, hang: 0.46, sea: 0.08, sideways: 0.16, lift: -0.16, lens: 0.92},
  {grow: 1.28, skew: 0.14, shore: 0.09, tall: 0.56, hang: 0.22, sea: 0.03, sideways: -0.1, lift: -0.02, lens: 1.05},
  {grow: 1.44, skew: 0.05, shore: 0.14, tall: 0.6, hang: 0.56, sea: 0.06, sideways: 0.18, lift: 0.06, lens: 1.15},
];
const NAME_LIST = Object.keys(SHAPES[0]);
const EVENT_ORDERS = [["signal", "flood", "lands"], ["flood", "lands", "signal"], ["lands", "signal", "flood"], ["signal", "lands", "flood"], ["flood", "signal", "lands"], ["lands", "flood", "signal"]];
// the night, the light behind the end, the strong light, the light in the lines
const HOURS = [
  [[0.005, 0.02, 0.05], [1, 0.45, 0.35], [1, 0.8, 0.55], [0.15, 0.9, 1]],
  [[0.036, 0.004, 0.045], [0.4, 0.8, 1], [0.8, 0.75, 1], [1, 0.6, 0.15]],
  [[0.002, 0.03, 0.024], [1, 0.5, 0.75], [1, 0.9, 0.7], [0.5, 1, 0.35]],
  [[0.03, 0.012, 0.004], [0.45, 0.65, 1], [1, 0.7, 0.5], [0.3, 0.75, 1]],
  [[0.012, 0.006, 0.055], [1, 0.7, 0.4], [0.7, 0.85, 1], [1, 0.3, 0.8]],
];

const leadOf = (grow, skew) => { const angle = (2 * Math.PI) / ARMS + skew; return [grow * Math.cos(angle), grow * Math.sin(angle)]; };
// How the eye's place is turned and shrunk after so many steps of the fall
const backOf = (grow, skew, steps, bearing) => {
  const small = grow ** (-ARMS * steps), angle = bearing - ARMS * skew * steps;
  return [small * Math.cos(angle), small * Math.sin(angle), small];
};

// How far the coast is from the eye when it stands in this direction from the light
function measureRoom({grow, skew}, onward, bearing) {
  const [a, b] = leadOf(grow, skew);
  const [backX, backY, small] = backOf(grow, skew, STEPS_IN + onward, bearing);
  let [x, y, slope] = [-backY, backX, small];
  for (let count = 0; count < 120; count += 1) {
    if (x * x + y * y > 1e8) break;
    slope *= Math.hypot(a + 2 * x, b + 2 * y);
    [x, y] = [a * x - b * y + x * x - y * y, a * y + b * x + 2 * x * y];
  }
  const far = Math.hypot(x, y);
  return far > 1e4 ? (0.5 * far * Math.log(far)) / slope : 0;
}

export function buildGoldcoast({renderer, song, random, study}) {
  const space = buildCoast(renderer);
  const {uniforms, isTall} = space;
  const pulseList = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.3, 0.3);
  const set = (name, value) => { uniforms[name].value = value; };
  const snapTo = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const eventOrder = EVENT_ORDERS[Math.floor(random() * EVENT_ORDERS.length)];
  const firstHour = Math.floor(random() * HOURS.length);
  const firstShape = Math.floor(random() * SHAPES.length);
  const firstTurn = random() * 6;

  // 1. The parts of the song: the way in, the end, the events in the loudest stretches
  const most = Math.max(...song.parts.map((part) => part.level));
  const entryAt = snapTo(song.parts.find((part) => part.t >= 6 && part.level > most * 0.6)?.t ?? 10);
  const endFrom = song.seconds - 9;
  const eventList = [];
  for (const share of [0.92, 0.8, 0.6, 0.45]) {
    for (const span of song.findExtremeSpans(share)) {
      for (let from = snapTo(Math.max(span.from, entryAt + 8)); from + 8 < span.to; from += EVENT_S + 12) {
        const to = snapTo(Math.min(span.to, from + EVENT_S, endFrom - 1));
        if (eventList.length < 3 && to - from > 8 && eventList.every((event) => from > event.to + 9 || to < event.from - 9)) eventList.push({from: snapTo(from), to});
      }
    }
  }
  eventList.sort((one, two) => one.from - two.from).forEach((event, place) => { event.kind = eventOrder[place]; });

  // 2. The shapes of the coast, each grown out of the one before it
  const shapeList = [{t: 0, ...SHAPES[(firstShape + 3) % SHAPES.length]}, {t: entryAt, ...SHAPES[firstShape]}];
  for (let number = pulseList.findIndex(({t}) => t >= entryAt) + SHAPE_BEATS; pulseList[number]?.t < endFrom - 6; number += SHAPE_BEATS) {
    shapeList.push({t: pulseList[number].t, ...SHAPES[(firstShape + shapeList.length - 1) % SHAPES.length]});
  }
  shapeList.push({t: endFrom, ...SHAPES[0]}, {t: song.seconds + 2, ...SHAPES[0]});
  const shapeAt = (t) => {
    if (study) return {...SHAPES[0], ...study[Math.floor(t) % study.length]};
    const place = clamp(shapeList.findLastIndex((item) => item.t <= t), 0, shapeList.length - 2);
    const [one, two] = [shapeList[place], shapeList[place + 1]];
    const share = smooth(one.t, two.t, t);
    return Object.fromEntries(NAME_LIST.map((name) => [name, mix(one[name], two[name], share)]));
  };

  // 3. The fall, in steps after which the coast is the same again: it never stands still, and each kick pushes it on
  const count = Math.ceil(song.seconds * STEPS) + STEPS;
  const pushList = new Float32Array(count + 1);
  for (const kick of kickList) {
    if (kick.t < entryAt || kick.t > endFrom) continue;
    for (let step = Math.ceil(kick.t * STEPS); step < Math.min(count, (kick.t + 0.7) * STEPS); step += 1) pushList[step] += kick.s * Math.exp(-(step / STEPS - kick.t) * 7);
  }
  const fallList = [0];
  for (let step = 0; step <= count; step += 1) {
    const t = step / STEPS;
    const loud = smooth(0.15, 0.85, clamp(song.read(song.intensity, t)));
    const woken = smooth(entryAt - 2, entryAt + 0.5, t);
    const slow = 0.2 + 0.8 * smooth(song.seconds + 1, endFrom, t);
    let fast = 1;
    for (const {from, to} of eventList) fast += 0.3 * smooth(from - 0.3, from + 1.5, t) * smooth(to + 0.3, to - 1.5, t);
    const pace = (mix(0.09, 0.13 + 0.08 * loud, woken) * fast + 0.16 * pushList[step]) * slow;
    fallList.push(fallList.at(-1) + pace / (ARMS * Math.log(shapeAt(t).grow)) / STEPS);
  }
  const readWay = (list, t) => { const at = t * STEPS, step = clamp(Math.floor(at), 0, count); return mix(list[step], list[step + 1], clamp(at - step)); };
  const fallAt = (t) => readWay(fallList, t);

  // 4. Where the eye stands: over the middle of the water, which it follows slowly as the coast changes
  const roomAt = (t, bearing) => { const fallen = fallAt(t); return measureRoom(shapeAt(t), fallen - Math.floor(fallen), bearing); };
  const findChannel = (t) => {
    let [best, most_] = [0, -1];
    for (let part = 0; part < 90; part += 1) { const bearing = (part / 90) * 2 * Math.PI, room = roomAt(t, bearing); if (room > most_) [best, most_] = [bearing, room]; }
    return best;
  };
  const wayList = [findChannel(0)];
  for (let step = 1; step <= count + 1; step += 1) {
    const [t, bearing] = [Math.min(step, count) / STEPS, wayList.at(-1)];
    const [left, here, right] = [-0.06, 0, 0.06].map((off) => roomAt(t, bearing + off));
    wayList.push(bearing + clamp((right - left) / Math.max(here, 0.01), -1, 1) * 0.004);
  }

  const matrix = new THREE.Matrix4();

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beat = pulseList[beatNumber].s * Math.exp(-Math.max(0, t - pulseList[beatNumber].t) * 5.5);
    const part = Math.max(0, song.parts.findLastIndex((item) => item.t <= t));
    const event = eventList.find((item) => t >= item.from && t < item.to);
    const share = event ? (t - event.from) / (event.to - event.from) : 0;
    const over = event ? smooth(0, 0.16, share) * smooth(1, 0.84, share) : 0;
    const during = (kind) => (event?.kind === kind ? over : 0);
    const smoothed = (place) => (song.bandAt(t, place) + song.bandAt(t - 0.05, place) + song.bandAt(t - 0.11, place)) / 3;
    const [bass, mid, high] = [0.08, 0.45, 0.85].map(smoothed);
    set("time", t);
    set("bass", bass);
    set("mid", mid);
    set("high", high);
    set("beat", beat);
    const woken = smooth(entryAt * 0.3, entryAt + 0.3, t) * smooth(song.seconds - 0.5, endFrom, t);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = ((song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2) * mix(0.35, 1, woken);

    // The light of the part, fading from the one before
    const fresh = part ? smooth(0, 2, t - song.parts[part].t) : 1;
    const [hour, before] = [part, Math.max(0, part - 1)].map((number) => HOURS[(firstHour + number) % HOURS.length]);
    uniforms.tints.value.forEach((tint, place) => tint.setRGB(...hour[place].map((value, i) => mix(before[place][i], value, fresh))));
    set("hue", t * 0.013);

    // The coast's number, and how far the eye is within the present step: at each whole step everything stands where it stood
    const shape = shapeAt(t);
    const fallen = fallAt(t);
    const onward = fallen - Math.floor(fallen);
    const bearing = study ? findChannel(t) : readWay(wayList, t);
    uniforms.lead.value.set(...leadOf(shape.grow, shape.skew), 0, 0);
    const [backX, backY, small] = backOf(shape.grow, shape.skew, STEPS_IN + onward, bearing);
    uniforms.back.value.set(backX, backY, 0, 0);
    set("small", small);
    set("whole", Math.floor(fallen) * ARMS);
    set("shore", shape.shore * (1 + 0.35 * during("lands")));
    set("tall", shape.tall * (1 + 0.04 * beat * woken) + 0.1 * during("lands"));
    set("hang", shape.hang + 0.1 * during("lands"));
    set("sea", shape.sea + 0.12 * during("flood"));
    set("glow_", during("flood") * (0.35 + 0.35 * beat));
    set("signal", during("signal"));

    // The ring of the last kick, from the light outwards over all sizes
    const kick = kickList.findLast((item) => item.t <= t);
    const since = kick ? t - kick.t : 9;
    set("waveAt", -5 + since * 14);
    set("waveOn", kick ? kick.s * Math.exp(-since * 1.2) * mix(0.45, 1, woken) : 0);
    let blaze = 0;
    for (const at of [entryAt, ...eventList.map(({from: begun}) => begun)]) if (t >= at && t < at + 3) blaze += smooth(0, 0.12, t - at) * Math.exp(-(t - at) * 1.8);
    set("blaze", blaze);
    set("wake", smooth(song.seconds, song.seconds - 1.6, t) * smooth(-0.6, 1.2, t));

    // The eye sways a little and looks to the light
    const [inward, right, above] = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)];
    const eye = new THREE.Vector3(0.025 * Math.sin(t * 0.31 + firstTurn), 0.03 + 0.02 * Math.sin(t * 0.26), 1);
    const lean = 0.34 * Math.sin(t * 0.13 + firstTurn);
    const up = above.clone().multiplyScalar(Math.cos(lean)).addScaledVector(right, Math.sin(lean));
    const look = eye.clone().negate().normalize().addScaledVector(right, Math.tan(shape.sideways + 0.04 * Math.sin(t * 0.19))).addScaledVector(above, Math.tan(shape.lift + 0.03 * Math.sin(t * 0.23))).normalize();
    const lens = shape.lens * (isTall ? 1.3 : 1) * (1 - 0.02 * beat);
    set("lens", lens);
    matrix.lookAt(new THREE.Vector3(), look, up);
    const e = matrix.elements;
    uniforms.turn.value.set(e[0], e[4], -e[8], e[1], e[5], -e[9], e[2], e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    uniforms.sun.value.copy(above).multiplyScalar(0.3).addScaledVector(right, 0.75 + 0.15 * Math.sin(t * 0.11)).addScaledVector(inward, 0.35).normalize();

    // The plate swings into the picture once, at the end, close to the eye
    const here = smooth(endFrom + 1, endFrom + 3.2, t);
    set("tagWide", 0);
    if (here > 0) {
      const [sideways, upward, ahead] = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(-e[8], -e[9], -e[10])];
      const away = 0.1;
      const zoom = lens * away;
      const tilt = 0.12 * Math.sin(t * 1.1) * (1.4 - here);
      const swung = 0.3 * Math.sin(t * 0.7);
      set("tagWide", zoom * (isTall ? 0.24 : 0.25));
      uniforms.tagAt.value.copy(eye).addScaledVector(ahead, away).addScaledVector(sideways, zoom * (isTall ? 0 : 0.75)).addScaledVector(upward, zoom * mix(-1.5, isTall ? -0.55 : -0.5, here));
      const across = sideways.clone().multiplyScalar(Math.cos(swung)).addScaledVector(ahead, Math.sin(swung));
      const front = ahead.clone().multiplyScalar(-Math.cos(swung)).addScaledVector(sideways, Math.sin(swung));
      const [x, y] = [across.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(upward, Math.sin(tilt)), upward.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(across, -Math.sin(tilt))];
      uniforms.tagTurn.value.set(x.x, x.y, x.z, y.x, y.y, y.z, front.x, front.y, front.z);
    }
    space.render(t, beat * 0.1);
  }

  const rounded = (value) => +value.toFixed(2);
  const roomList = Array.from({length: Math.floor(song.seconds * 2)}, (_, half) => roomAt(half / 2, readWay(wayList, half / 2)));
  return {draw, facts: () => ({steps: rounded(fallAt(song.seconds)), entry: rounded(entryAt), end: rounded(endFrom), events: eventList.map(({kind, from: begun, to}) => [kind, rounded(begun), rounded(to)]),
                              shapes: shapeList.map(({t}) => rounded(t)), leastRoom: rounded(Math.min(...roomList)), turned: rounded(wayList.at(-1) - wayList[0]),
                              handovers: [4, 11, 19, 27].map((whole) => rounded(fallList.findIndex((value) => value >= whole) / STEPS))})};
}
