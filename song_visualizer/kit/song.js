// The song as the scenes ask for it: how it sounds at a moment, and what comes when.

// The same numbers for the same seed, so a video can be made again
export function buildRandom(seed) {
  let state = (seed * 2654435761) >>> 0 || 1;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (from, to, share) => from + (to - from) * share;
export const smooth = (low, high, value) => {
  const share = clamp((value - low) / (high - low));
  return share * share * (3 - 2 * share);
};
const average = (list, from, to) => list.slice(from, to).reduce((sum, value) => sum + value, 0) / (to - from);

const LAST_BEAT_S = 0.4;     // the length of the last beat, which no other one ends

// The beat that sounds at a moment, counted from 0, and in its fraction how far it has gone
export function findBeatShare(beatList, t) {
  const place = Math.max(0, beatList.findLastIndex((beat) => beat <= t)), next = beatList[place + 1] ?? beatList[place] + LAST_BEAT_S;

  return place + clamp((t - beatList[place]) / (next - beatList[place]));
}

const FLAT_RANGE = 0.08;    // a song whose loud and quiet beats differ by less than this has no quiet part (measured on the sport songs)

// How far a clip has gone `beats` beats after the cut on beat `fromBeat`, counted in beats of the clip: on a fast beat of the song (`fastList`, from
// Song.findFastBeats) it goes on by `loud`, on every other one by `quiet`. A step that has begun ends at its own pace, so every step still lands on a beat
export function countPacedBeats(fastList, fromBeat, beats, [quiet, loud]) {
  let count = 0, pace = fastList[fromBeat] ? loud : quiet;
  for (let beat = 0; beat < beats; beat += 1) {
    if (Math.abs(count - Math.round(count)) < 1e-6) pace = fastList[Math.min(fromBeat + beat, fastList.length - 1)] ? loud : quiet;
    count += pace * Math.min(1, beats - beat);
  }

  return {count, pace};
}

export class Song {
  constructor(features) {
    Object.assign(this, features);
    // How far something has travelled that moves faster while the song is loud
    this.travelled = [0];
    for (const value of this.intensity) this.travelled.push(this.travelled.at(-1) + (0.35 + value * 1.3) / this.fps);
    // A jump from a quiet part into a much louder one
    this.drops = this.parts.filter((part, place) => place && part.level - this.parts[place - 1].level > 0.15).map((part) => part.t);
  }

  // The loudest parts of this song, side by side ones joined: [{from, to}]
  findExtremeSpans(share = 0.8) {
    const most = Math.max(...this.parts.map((part) => part.level));
    const spanList = [];
    this.parts.forEach((part, place) => {
      if (part.level < most * share) return;
      const to = this.parts[place + 1]?.t ?? this.seconds;
      if (spanList.at(-1)?.to === part.t) spanList.at(-1).to = to;
      else spanList.push({from: part.t, to});
    });

    return spanList;
  }

  // How loud and deep each beat is, from it to the next one
  findBeatPowers(timeList) {
    return timeList.map((t, place) => {
      const from = Math.floor(t * this.fps), to = Math.max(from + 1, Math.floor((timeList[place + 1] ?? this.seconds) * this.fps));
      let sum = 0;
      for (let frame = from; frame < to; frame += 1) sum += (this.loudness[Math.min(frame, this.frames - 1)] + average(this.bands[Math.min(frame, this.frames - 1)], 0, 12)) / 2;
      return sum / (to - from);
    });
  }

  // For each beat of buildPulse whether the song runs at full force there: true or false. It changes on a beat when three of the four beats from there on
  // are changed too, so a single hit, a gap of one beat, or a part in which every second beat is soft changes nothing
  findFastBeats() {
    const powerList = this.findBeatPowers(this.buildPulse().map((beat) => beat.t)), sortedList = [...powerList].sort((one, two) => one - two);
    const quiet = sortedList[Math.floor(sortedList.length * 0.1)], loud = sortedList[Math.floor(sortedList.length * 0.9)];
    if (loud - quiet < FLAT_RANGE) return powerList.map(() => true);

    const loudList = powerList.map((power) => power >= (quiet + loud) / 2), countNext = (place, isLoud) => loudList.slice(place, place + 4).filter((one) => one === isLoud).length;
    let isFast = countNext(0, true) >= 3;

    return loudList.map((isLoud, place) => {
      if (isLoud !== isFast && countNext(place, isLoud) >= 3) isFast = isLoud;
      return isFast;
    });
  }

  // The beats on which the music lifts at once, the drops first of all: [{t, lift}], in the song's order. `lift` is how much louder and deeper the four
  // beats from there on are than the four before. A great moment starts on such a beat, never some seconds after it
  findLiftBeats(least = 0.06, apart = 8) {
    const timeList = this.buildPulse().map((beat) => beat.t), powerList = this.findBeatPowers(timeList);
    const liftList = timeList.map((t, place) => (place < 4 || place > timeList.length - 5 ? 0 : average(powerList, place, place + 4) - average(powerList, place - 4, place)));

    return timeList.map((t, place) => ({t, lift: liftList[place]}))
      .filter(({lift}, place) => lift >= least && lift === Math.max(...liftList.slice(Math.max(0, place - apart), place + apart + 1)));
  }

  // The beat from the first second to the last: [{t, s}]. Where no beat was found, the same step goes on from drum hit to drum hit.
  // `s` says how loud the song is there
  buildPulse() {
    const beatList = this.steadyBeats ?? this.beats;           // a song read before `steadyBeats` was written has only `beats`
    const stepList = beatList.slice(1).map((beat, place) => beat - beatList[place]).sort((one, two) => one - two);
    const step = stepList[Math.floor(stepList.length / 2)] ?? 60 / (this.tempo || 120);
    const hitList = [...this.kicks, ...this.snares];
    const snap = (t) => {
      const near = hitList.filter((hit) => Math.abs(hit.t - t) < step * 0.12);
      return near.length ? near.reduce((best, hit) => (hit.s > best.s ? hit : best)).t : t;
    };
    const timeList = beatList.length ? [...beatList] : [snap(step / 2)];
    while (timeList[0] > step * 0.8) timeList.unshift(Math.max(0, snap(timeList[0] - step)));
    for (let place = 1; place < timeList.length; place += 1) {
      if (timeList[place] - timeList[place - 1] > step * 1.6) timeList.splice(place, 0, snap(timeList[place - 1] + step));
    }
    while (timeList.at(-1) + step < this.seconds) timeList.push(snap(timeList.at(-1) + step));

    return timeList.map((t) => ({t, s: clamp(0.25 + 0.75 * this.read(this.loudness, t + 0.05))}));
  }

  read(list, t) {
    const place = clamp(t * this.fps, 0, list.length - 1);
    const frame = Math.floor(place);
    return mix(list[frame], list[Math.min(frame + 1, list.length - 1)], place - frame);
  }

  bandsAt(t) {
    return this.bands[clamp(Math.round(t * this.fps), 0, this.frames - 1)];
  }

  // The height of the band at a share of the whole range, 0 the lowest and 1 the highest sound
  bandAt(t, share) {
    const list = this.bandsAt(t);
    const place = clamp(share) * (list.length - 1);
    const low = Math.floor(place);
    return mix(list[low], list[Math.min(low + 1, list.length - 1)], place - low);
  }

  // 1 at the moment of the last hit, falling away after it
  pulse(hitList, t, fall = 7) {
    let value = 0;
    for (const hit of hitList) {
      if (hit.t > t) break;
      if (t - hit.t < 1.5) value = Math.max(value, hit.s * Math.exp(-(t - hit.t) * fall));
    }
    return value;
  }

  // Hits strong enough and far enough apart that each can be shown by itself
  pickHits(hitList, leastGap, leastStrength = 0.25) {
    const pickedList = [];
    for (const hit of hitList) {
      if (hit.s < leastStrength) continue;
      const last = pickedList.at(-1);
      if (!last || hit.t - last.t >= leastGap) pickedList.push(hit);
      else if (hit.s > last.s * 1.4) pickedList[pickedList.length - 1] = hit;
    }
    return pickedList;
  }

  at(t) {
    const bands = this.bandsAt(t);
    const beatIndex = Math.max(0, this.beats.findLastIndex((beat) => beat <= t));

    return {bands, wave: this.wave[clamp(Math.round(t * this.fps), 0, this.frames - 1)],
            bass: average(bands, 0, 12), mid: average(bands, 20, 44), high: average(bands, 46, 64),
            loud: this.read(this.loudness, t), intensity: this.read(this.intensity, t), way: this.read(this.travelled, t),
            kick: this.pulse(this.kicks, t), snare: this.pulse(this.snares, t, 9), hat: this.pulse(this.hats, t, 14),
            drop: Math.max(0, ...this.drops.map((drop) => (t >= drop ? Math.exp(-(t - drop) * 1.1) : 0))), beatIndex,
            partIndex: Math.max(0, this.parts.findLastIndex((part) => part.t <= t))};
  }
}
