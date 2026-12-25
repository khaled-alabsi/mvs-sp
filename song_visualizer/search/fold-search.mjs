// Finds worlds for endless dives with the kit `foldworld`. Kept are those whose way is free for the eye, that fill its view, hold large forms and leave open space.
//   node song_visualizer/search/fold-search.mjs worlds <seed> <tries> <keep> <out.js> [kinds] a list of worlds as unlike each other as possible; kinds: only these forms, such as 04
//   node song_visualizer/search/fold-search.mjs circles <worlds.js> <number> [number ...]   for each world five near it that can grow into each other in a circle, with
//                                                                                          the eye's way free all along; written into kit/foldworld-circles.js. The worlds of
//                                                                                          a second list are named with a letter (`b3`: the world 3 of that list)
//   node song_visualizer/search/fold-search.mjs eye <circle.js> <tries>                     other places for the eye (`from`) from which a whole circle is free, the best first
import {existsSync, writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {add, cross, findGoal, mixWorlds, readTurn, mapAt, scaled, stepsInto, unit} from "../kit/foldworld-math.js";

const PARTS = 6, LEAST = 0.1, CIRCLES = new URL("../kit/foldworld-circles.js", import.meta.url);
const NAMES = ["grow", "box", "inner", "outer", "flat", "axis", "angle", "move", "kind", "big", "from", "goal"];
const [mode, ...rest] = process.argv.slice(2);
const seed = Number((mode === "worlds" ? rest[0] : rest[2]) ?? 1), tries = Number(mode === "worlds" ? rest[1] : rest[3]);
let state = seed * 7919 + 17;
const random = () => { state = (state * 1664525 + 1013904223) % 4294967296; return state / 4294967296; };
const between = (low, high) => low + (high - low) * random();
const anyway = () => { for (;;) { const v = [between(-1, 1), between(-1, 1), between(-1, 1)], long = Math.hypot(...v); if (long < 1 && long > 0.1) return scaled(v, 1 / long); } };

// The least free way round the eye over one step of the dive, looked at in so many parts of it
function roomOf(w, parts = PARTS) {
  const deep = stepsInto(w.turn.grow);
  let room = 9;
  for (let k = 0; k < parts && room > LEAST; k += 1) room = Math.min(room, mapAt(w, w.from, deep + k / parts)[0], mapAt(w, scaled(w.from, 0.85), deep + k / parts)[0] + 0.03);
  return room;
}
// What the eye sees in a coarse picture: how far, how much of it is filled, how much of that by large forms, how much is too near
function viewOf(w) {
  const inward = scaled(w.from, -1), right = unit(cross(inward, [0.1, 1, 0.05])), above = cross(right, inward), depths = [];
  let [large, near] = [0, 0];
  for (const onward of [0.2, 0.7]) for (let j = -3; j <= 3; j += 1) for (let i = -6; i <= 6; i += 1) {
    const look = unit(add(add(inward, right, (i / 6) * 1.7), above, (j / 3) * 0.95));
    let t = 0.03, d = 0, met = 0;
    for (let turn = 0; turn < 70 && t < 4; turn += 1) { [d, met] = mapAt(w, add(w.from, look, t), stepsInto(w.turn.grow) + onward); if (d < 0.004 * (1 + t)) break; t += d * 0.8; }
    depths.push(Math.min(t, 3));
    if (t < 3 && met / t > 0.14) large += 1;
    if (t < 0.25) near += 1;
  }
  return {depths, hits: depths.filter((t) => t < 3).length / depths.length, large: large / depths.length, near: near / depths.length};
}
const isGood = (view) => view.hits >= 0.55 && view.hits <= 0.94 && view.near <= 0.15 && view.large >= 0.2;
const unlike = (one, two) => one.reduce((sum, t, at) => sum + Math.abs(t - two[at]), 0) / one.length;
const tidy = (value) => (Array.isArray(value) ? `[${value.map((one) => +one.toFixed(6)).join(", ")}]` : +value.toFixed(5));
const told = (w) => `  {${NAMES.map((name) => `${name}: ${tidy(w[name])}`).join(", ")}},`;

// Whether one can grow into the other: the goal goes along, and the eye's way stays free
function canGrow(one, two, parts, looks = 4) {
  let near = one.goal;
  for (let k = 1; k <= parts; k += 1) {
    const w = mixWorlds(one, two, k / parts, near);
    if (!w || Math.hypot(...add(w.goal, near, -1)) > 0.5 || roomOf(w, looks) < LEAST) return null;
    near = w.goal;
  }
  return near;
}

if (mode === "worlds") {
  const [keep, out, kinds] = [Number(rest[2]), rest[3], [...(rest[4] ?? "01234")].map(Number)];
  const count = {goal: 0, turn: 0, room: 0, view: 0}, found = [];
  for (let number = 0; number < tries; number += 1) {
    const w = {grow: between(1.2, 2.6) * (random() < 0.4 ? -1 : 1), box: between(0.5, 1.2), inner: between(0.08, 0.5), outer: between(0.7, 1.6), flat: random() < 0.4 ? 1 : 0, axis: anyway(),
               angle: between(0, 0.7), move: scaled(anyway(), between(0.2, 1.8)), kind: kinds[Math.floor(random() * kinds.length)], big: between(0.25, 0.7), from: anyway()};
    w.goal = findGoal(w, scaled(anyway(), between(0.2, 2)));
    if (!w.goal) continue;
    count.goal += 1;
    w.turn = readTurn(w);
    if (!w.turn || w.turn.grow < 1.25 || w.turn.grow > 5 || w.turn.angle / Math.log(w.turn.grow) > 1.3) continue;
    count.turn += 1;
    const room = roomOf(w);
    if (room < LEAST) continue;
    count.room += 1;
    const view = viewOf(w);
    if (!isGood(view)) continue;
    count.view += 1;
    const mean = view.depths.reduce((sum, t) => sum + t, 0) / view.depths.length, spread = Math.sqrt(view.depths.reduce((sum, t) => sum + (t - mean) ** 2, 0) / view.depths.length);
    found.push({mark: view.large + spread + Math.min(room, 0.25), view: view.depths, w});
  }
  // The best first, then always the one least like all before it
  const kept = found.length ? [found.reduce((best, one) => (one.mark > best.mark ? one : best))] : [];
  while (kept.length < Math.min(keep, found.length)) {
    const far = (one) => (kept.includes(one) ? -1 : Math.min(...kept.map((other) => unlike(one.view, other.view) + (one.w.kind === other.w.kind ? 0 : 0.15))) + 0.3 * one.mark);
    kept.push(found.reduce((best, one) => (far(one) > far(best) ? one : best)));
  }
  writeFileSync(out, `// Worlds found by fold-search.mjs, seed ${seed}\nexport default [\n${kept.map(({w}) => told(w)).join("\n")}\n];\n`);
  console.log(tries, "tried", JSON.stringify(count), kept.length, "kept");
} else if (mode === "eye") {
  const chain = (await import(pathToFileURL(rest[0]).href)).default, found = [];
  for (let number = 0; number < Number(rest[1]); number += 1) {
    const list = chain.map((one) => { const w = {...one, from: number ? anyway() : one.from}; w.goal = findGoal(w, w.goal); w.turn = readTurn(w); return w; });
    if (list.some((w) => roomOf(w, 8) < LEAST)) continue;
    const viewList = list.map(viewOf);
    if (!viewList.every(isGood) || !list.every((w, place) => canGrow(w, list[(place + 1) % list.length], 24, 20))) continue;
    found.push({from: list[0].from, mark: viewList.reduce((sum, view) => sum + view.large, 0) / list.length + Math.min(...viewList.map((view, place) => unlike(view.depths, viewList[(place + 1) % list.length].depths)))});
  }
  found.sort((one, two) => two.mark - one.mark);
  console.log(`// ${found.length} free places\n${found.slice(0, 8).map((one) => `${one.mark.toFixed(2)} ${tidy(one.from)}`).join("\n")}`);
} else {
  const worlds = (await import(pathToFileURL(rest[0]).href)).default;
  const known = existsSync(CIRCLES) ? Object.fromEntries(Object.entries((await import(CIRCLES.href)).CIRCLES).map(([number, list]) => [number, list.map(told).join("\n")])) : {};
  for (const number of rest.slice(1)) {
    const circle = findCircle(worlds[Number(number.replace(/\D/g, ""))], number);
    if (!circle) continue;
    known[number] = circle;
    writeFileSync(CIRCLES, `// Circles of five worlds for the kit \`foldworld\`, written by search/fold-search.mjs: only neighbours can grow into each other, the last into the first too.\n`
      + `// The numbers are those of the 40 worlds that \`fold-search.mjs worlds 7 400000 40\` finds, those with a b of \`worlds 11 400000 24 <out> 04\`, those with a c of \`worlds 23 500000 40 <out> 0123\`; a scene takes one circle\nexport const CIRCLES = {\n${Object.entries(known).map(([name, text]) => `${name}: [\n${text}\n],`).join("\n")}\n};\n`);
  }
}

function findCircle(base, number) {
  state = 7919 + 17;                      // the same circle for a world, whatever was searched before it
  base.goal = findGoal(base, base.goal);
  base.turn = readTurn(base);
  const list = [{w: base, view: viewOf(base).depths}];
  for (let turn = 0; turn < 4000; turn += 1) {
    const far = between(0.1, 1), w = {...base};
    w.grow = base.grow * (1 + 0.2 * far * between(-1, 1));
    for (const name of ["box", "inner", "outer", "big"]) w[name] = base[name] * (1 + 0.5 * far * between(-1, 1));
    w.angle = Math.max(0, base.angle + 0.5 * far * between(-1, 1));
    w.axis = unit(add(base.axis, anyway(), 0.8 * far * random()));
    w.move = add(base.move, anyway(), 0.6 * far * random());
    if (w.inner >= w.outer) continue;
    // Its goal is the one that belongs to the base's goal
    const goal = canGrow(base, w, 8);
    if (!goal) continue;
    w.goal = goal;
    w.turn = readTurn(w);
    if (!w.turn || Math.abs(Math.log(w.turn.grow / base.turn.grow)) > 0.14 || w.turn.angle < 0.08 || w.turn.angle / Math.log(w.turn.grow) > 1.3 || roomOf(w, 8) < LEAST) continue;
    const view = viewOf(w);
    if (isGood(view)) list.push({w, view: view.depths});
  }
  let best = null;
  for (let turn = 0; turn < 300 && list.length > 5; turn += 1) {
    const chain = [0];
    while (chain.length < 5) {
      let pick = -1, most = 0;
      for (let go = 0; go < 12; go += 1) {
        const at = Math.floor(random() * list.length);
        if (chain.includes(at)) continue;
        const goal = canGrow(list[chain.at(-1)].w, list[at].w, 10);
        if (!goal || Math.hypot(...add(goal, list[at].w.goal, -1)) > 1e-4) continue;
        const apart = Math.min(...chain.map((other) => unlike(list[other].view, list[at].view)));
        if (apart > most) [pick, most] = [at, apart];
      }
      if (pick < 0) break;
      chain.push(pick);
    }
    if (chain.length < 5) continue;
    const goal = canGrow(list[chain.at(-1)].w, list[0].w, 10);
    if (!goal || Math.hypot(...add(goal, base.goal, -1)) > 1e-4) continue;
    let least = 9;
    for (const a of chain) for (const b of chain) if (a !== b) least = Math.min(least, unlike(list[a].view, list[b].view));
    // Only a circle that is free in a fine look all the way round counts
    if ((!best || least > best.least) && chain.every((at, place) => canGrow(list[at].w, list[chain[(place + 1) % 5]].w, 24, 20))) best = {least, chain};
  }
  console.log(`${list.length} worlds near number ${number}; ${best ? `least unlike ${best.least.toFixed(2)}` : "no circle found"}`);
  return best && best.chain.map((at) => told(list[at].w)).join("\n");
}
