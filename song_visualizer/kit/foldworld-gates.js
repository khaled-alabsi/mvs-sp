// One unbroken dive through several folded worlds of the kit `foldworld`: far ahead a round gate opens, grows as a thing does that one flies to at an even speed, and one
// flies through it into the next world. Both worlds are drawn in one picture, each only on its own side of the gate's edge, so a gate costs no more than one world.
// All worlds share one GLSL and one list of numbers. The gate's edge is drawn by the effect's own `over`, which reads
//   gate: its middle (xy, in the measure of `at`), its radius (z) and the side that is drawn (w): 0 there is no gate, 1 the world one is in, 2 the world behind it.
import {buildFoldPicture} from "./foldworld-render.js";
import {buildFoldScene} from "./foldworld-scene.js";
import {clamp, mix, smooth} from "./song.js";

const GATE_S = 11;                      // from the first point of light until one is through
const STAY_S = 23;                      // at least so long in each world, the way to the next gate counted in
const FIRST_RADIUS = 0.006;
const LAST_WAY_S = 19;                  // the last world is reached so long before the song ends, since the name comes there

// The gates: one is through on the first beat of a part that is louder than the one before it
export function findGateTimes(partList, seconds) {
  const timeList = [];
  partList.forEach(({t, level}, number) => {
    const isLouder = number > 0 && level > partList[number - 1].level;
    if (isLouder && t - (timeList.at(-1) ?? 0) >= STAY_S && t <= seconds - LAST_WAY_S) timeList.push(t);
  });

  return timeList;
}

// `lookList`: one look for each world, as kit/foldworld-scene.js takes it; after the last one the first comes again
export function buildGatedDive(parts, lookList) {
  const {renderer, song, random} = parts;
  const picture = buildFoldPicture(renderer, lookList[0]);
  const gate = picture.uniforms.gate.value;
  let split = 0;
  // Every world draws into the one picture, which is shown once both sides of a gate are in it
  const shared = {uniforms: picture.uniforms, isTall: picture.isTall, render: (t, value) => { split = value; picture.march(gate.w < 1.5); }};
  const gateList = findGateTimes(song.parts, song.seconds);
  const eventOrder = [0, 1, 2].map((kind) => [random(), kind]).sort(([one], [two]) => one - two).map(([, kind]) => kind);
  const middleList = gateList.map(() => [(random() - 0.5) * 0.5, (random() - 0.5) * 0.3]);
  const worldList = Array.from({length: Math.min(lookList.length, gateList.length + 1)}, (_, number) => buildFoldScene(parts, {...lookList[number], picture: shared, eventOrder, firstHour: number * 2}));
  const worldAt = (number) => worldList[number % worldList.length];
  const corner = picture.isTall ? 1.16 : 2.05;      // from the middle to the farthest point of the picture, in the measure of `at`

  function draw(t) {
    const passed = gateList.filter((time) => time <= t).length, next = gateList[passed];
    const share = next === undefined ? 0 : clamp((t - (next - GATE_S)) / GATE_S);
    if (share <= 0) {
      gate.set(0, 0, 1, 0);
      worldAt(passed).draw(t);
    } else {
      // An even flight makes a thing ahead grow faster and faster; the gate comes to the middle while it grows
      const radius = FIRST_RADIUS * Math.pow((corner * 1.12) / FIRST_RADIUS, share), aside = 1 - smooth(0.45, 0.95, share);
      const [x, y] = middleList[passed];
      gate.set(x * aside * (picture.isTall ? 0.5 : 1), y * aside, radius * mix(1, 1.06, song.read(song.loudness, t) ?? 0), 1);
      worldAt(passed).draw(t);
      gate.w = 2;
      worldAt(passed + 1).draw(t);
    }
    picture.show(t, split);
  }

  return {draw, facts: () => ({gates: gateList, worlds: worldList.map((world) => world.facts())})};
}
