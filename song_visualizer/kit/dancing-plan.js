// How a dancing video is written down: a song has parts, a part has shots, and a shot says who dances where. The helpers place dancers in rows, circles and crowds, and tell
// which shot is seen on a beat. An entry is {x, z, move, late, ...} and goes to dancing-dancer.js; `late` is how many beats she is behind.

export const one = (own) => [{x: 0, z: 0, ...own}];

// Beside each other, those at the sides a little further back
export const row = (count, gap, own = () => ({})) => Array.from({length: count}, (_, number) => ({x: (number - (count - 1) / 2) * gap, z: -Math.abs(number - (count - 1) / 2) * 0.45, ...own(number)}));

// Older pictures of her that stay in the air as light, the oldest the weakest
export const trail = (count, step, colours, own = {}) => Array.from({length: count}, (_, number) => {
  const age = count - number, colour = age % 2 ? colours.left : colours.right;
  return {x: 0, z: -0.02 * age, late: age * step, body: 0, rim: 0, ghost: 0.42 * (1 - (age - 1) / count), ghostColour: colour, ...own};
});

// The same step in the next clothes with every `beats` beats
export const change = (nameList, beat, beats) => nameList[Math.floor(beat / beats) % nameList.length];

// One behind the other, each a little later: the dance runs away into the dark
export const file = (count, own) => Array.from({length: count}, (_, number) => ({x: 0, z: 0.3 - number * 1.75, late: number * 0.5, body: 1 - number * 0.07, ...own(number)}));

// Rows of dancers that fill the place. `isFree(x, z)` tells whether one can stand there
export function buildCrowd(isTall, own, isFree = () => true) {
  const list = [], countList = isTall ? [3, 4, 5, 6, 7] : [5, 6, 7, 8, 9], gap = isTall ? 0.95 : 1.42;
  countList.forEach((count, rank) => {
    for (let place = 0; place < count; place += 1) list.push({x: (place - (count - 1) / 2) * gap, z: 0.5 - rank * 1.25, body: 1 - rank * 0.08, ...own(rank, place)});
  });

  return list.filter(({x, z}) => isFree(x, z));
}

// A circle of dancers round the middle, which turns by a quarter each eight beats
export function buildCircle(count, radius, beat, own) {
  const turn = (beat / 16) * Math.PI;

  return Array.from({length: count}, (_, number) => {
    const at = turn + (number / count) * Math.PI * 2;
    return {x: Math.sin(at) * radius, z: Math.cos(at) * radius * 0.8 - 1.2, ...own(number)};
  });
}

// 0 at both ends and 1 in the middle
export function findUpAndDown(share) {
  return 0.5 - 0.5 * Math.cos(share * Math.PI * 2);
}

// The shot of a part that is seen `beat` beats after its start, how many beats it has run, and how far it has come from 0 to 1; after the last one the first comes again.
// A shot lasts 8 beats, or its own `beats`
export function findShot(shotList, beat) {
  const longList = shotList.map((shot) => shot.beats ?? 8);
  let left = beat % longList.reduce((sum, long) => sum + long, 0);
  const number = longList.findIndex((long) => (left -= long) < 0);

  return {shot: shotList[number], inShot: longList[number] + left, share: 1 + left / longList[number]};
}

// A value of a part that is fixed, or a function of the beat
export const readAt = (value, beat, otherwise) => (typeof value === "function" ? value(beat) : value ?? otherwise);
