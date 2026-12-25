// Shows the worlds of the kit `foldworld` in plain stone, one a second, so that a world can be chosen for a new song. It is no effect of a video: temp/foldworld draws it
// with a study that holds the list of worlds (search/fold-search.mjs).
import {buildFoldScene} from "../kit/foldworld-scene.js";

const PLAIN = {grow: 1.8521, box: 0.54249, inner: 0.49222, outer: 1.12995, flat: 1, axis: [-0.460888, 0.481969, 0.745177], angle: 0.54015, move: [0.95799, 1.071423, -0.644026], kind: 3,
               big: 0.49307, from: [0.588818, 0.524641, -0.614854], goal: [-0.436354, -0.147034, -0.007624], sideways: 0, lift: 0, lens: 1.05};
const LIGHT = [[0.05, 0.07, 0.12], [1, 0.75, 0.5], [0.35, 0.5, 0.8], [1, 0.4, 0.15]];

const STONE = `
float relief(vec3 on, float number) { return 0.0; }
vec3 sky(vec3 rd) { return tints[0] * (0.6 + 0.6 * rd.y); }
vec3 matter(Spot s) {
  vec3 body = mix(vec3(0.75), tints[2], 0.5 + 0.5 * sin(level * 1.7));
  return body * (tints[1] * s.key * 1.4 + tints[2] * (0.12 + 0.5 * s.open_) + tints[3] * 0.3 * max(dot(s.n, s.inward), 0.0));
}
vec3 over(vec3 colour, vec3 rd, vec2 at, float t) { return colour; }
`;

export function buildFoldworld(parts) {
  return buildFoldScene(parts, {worlds: Array(5).fill(PLAIN), hours: Array(5).fill(LIGHT), numbers: [], glsl: STONE, steer: () => ({})});
}
