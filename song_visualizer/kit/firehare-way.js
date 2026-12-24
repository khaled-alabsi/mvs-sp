// The hare's way through the song: how fast it runs at each moment, where it is, where each paw comes down, and when the fire gets there.
// All of it is worked out once at the start, so any moment can be asked for alone.
import * as THREE from "three";
import {bound, mixPose, sit, strideOf, upright} from "./firehare-moves.js";
import {clamp, mix, smooth} from "./song.js";

const RATE = 120;

/**
 * `rest`: {from, to} the breath in which it stands; `home`: the second from which it slows down in the meadow; `start`: when it first runs.
 */
export function buildWay(song, pulse, {start, rest, home}) {
  const count = Math.ceil((song.seconds + 1) * RATE), phase = new Float32Array(count), way = new Float32Array(count), pace = new Float32Array(count), run = new Float32Array(count);
  const step = pulse.at(-1).t / Math.max(pulse.length - 1, 1);
  const loudAt = (t) => { let sum = 0; for (let k = -4; k <= 4; k += 1) sum += song.read(song.intensity, clamp(t + k * 0.22, 0, song.seconds)); return sum / 9; };
  const most = Math.max(...song.parts.map((part) => part.level));

  // one bound for each beat, its push on the beat itself; one for two beats while the song is soft
  let place = 0, beat = 0;
  for (let n = 0; n < count; n += 1) {
    const t = n / RATE;
    while (place < pulse.length - 2 && pulse[place + 1].t <= t) place += 1;
    const from = pulse[place].t, to = pulse[place + 1].t;
    const now = place + (t - from) / Math.max(to - from, 0.05), passed = Math.max(0, now - beat);
    beat = Math.max(beat, now);
    const moving = smooth(start - 0.1, start + 0.7, t) * (1 - smooth(rest.from - 1.2, rest.from + 0.1, t) + smooth(rest.to - 0.35, rest.to + 0.15, t)) * (1 - smooth(home + 3.6, home + 5, t));
    const loud = clamp(loudAt(t) / most), slow = smooth(home - 1, home + 3.4, t);
    pace[n] = mix(clamp(smooth(0.2, 1, loud) * 1.05), 0, slow);
    run[n] = clamp(moving);
    if (n) {
      phase[n] = phase[n - 1] + passed * run[n] * mix(1, 0.62, slow);
      way[n] = way[n - 1] + (phase[n] - phase[n - 1]) * strideOf(pace[n]);
    }
  }
  const read = (list, t) => { const at = clamp(t * RATE, 0, count - 1.001), one = Math.floor(at); return mix(list[one], list[one + 1], at - one); };
  const whenAt = (list, value) => {
    let low = 0, high = count - 1;
    if (list[high] <= value) return Infinity;
    while (high - low > 1) { const middle = (low + high) >> 1; if (list[middle] <= value) low = middle; else high = middle; }
    return (low + (value - list[low]) / Math.max(list[high] - list[low], 1e-6)) / RATE;
  };
  const START_X = 3;                                  // the bridge begins a little behind its first seat

  // every step of every paw: when and where it comes down
  const stepList = [];
  const starts = [0.5, 0.6, 0.93, 0.965], sides = [-0.082, 0.082, -0.105, 0.105];
  for (let n = 0; n <= phase[count - 1]; n += 1) starts.forEach((at, leg) => {
    const t = whenAt(phase, n + at);
    if (t === Infinity || read(run, t) < 0.6 || t > home + 2) return;
    const paw = bound(n + at + 0.002, read(pace, t)).paws[leg];
    stepList.push({t, x: START_X + read(way, t) + paw.x, z: sides[leg], fore: leg < 2, force: mix(0.35, 1, read(pace, t))});
  });

  // when the hare passed each half unit of the way
  const long = Math.ceil((START_X + way[count - 1] + 120) * 2), arrive = new Float32Array(long);
  for (let n = 0; n < long; n += 1) { const x = n / 2 - START_X; arrive[n] = x <= 0 ? start - 0.8 - x * -0.25 : Math.min(whenAt(way, x), 1e5); }
  // behind its first seat the fire waits for it to leave
  for (let n = 0; n < long; n += 1) if (n / 2 < START_X) arrive[n] = start + 0.1 + (n / 2) * 0.12;
  const texture = new THREE.DataTexture(arrive, long, 1, THREE.RedFormat, THREE.FloatType);
  texture.needsUpdate = true;

  const breathe = (t) => Math.sin(t * 3.1) * 0.008;
  return {
    texture, stepList, step,
    x: (t) => START_X + read(way, t),
    pace: (t) => read(pace, t),
    run: (t) => read(run, t),
    phase: (t) => read(phase, t),
    timeAtX: (x) => whenAt(way, x - START_X),
    // the pose of the hare: it runs, or it sits and stands and listens
    pose(t) {
      const running = read(run, t), moving = bound(read(phase, t), read(pace, t));
      if (running >= 0.999) return moving;
      let still = sit();
      const rises = t < start ? smooth(1.2, 2.2, t) * (1 - smooth(start - 1.2, start - 0.4, t)) : t < home ? smooth(rest.from + 1.6, rest.from + 2.8, t) * (1 - smooth(rest.to - 1.1, rest.to - 0.4, t)) : 0;
      still = mixPose(still, upright(), rises);
      // the ears turn one by one to what they hear; it looks round once only
      const listen = t < start ? t : t < home ? t - rest.from : t - home;
      still.earTurn = [0.5 * smooth(3.4, 3.8, listen) * (1 - smooth(5.6, 6, listen)) - 0.6 * smooth(8.1, 8.5, listen), -0.7 * smooth(2.6, 3, listen) * (1 - smooth(4.6, 5, listen)) + 0.5 * smooth(6.4, 6.9, listen)];
      still.headTurn = 0.45 * smooth(2.9, 3.4, listen) * (1 - smooth(5, 5.6, listen)) - 0.35 * smooth(6.8, 7.3, listen) * (1 - smooth(9, 9.5, listen));
      still.y += breathe(t);
      still.neck += breathe(t) * 1.5;
      if (t > home) {                                   // it shakes the last ash out of its coat
        const shake = smooth(home + 5, home + 5.3, t) * (1 - smooth(home + 6.3, home + 6.9, t));
        still.twist = Math.sin(t * 44) * 0.42 * shake;
        still.ears += Math.sin(t * 44 + 1.2) * 0.35 * shake - 0.3 * shake;
      }
      return mixPose(still, moving, smooth(0.15, 0.95, running));
    },
  };
}
