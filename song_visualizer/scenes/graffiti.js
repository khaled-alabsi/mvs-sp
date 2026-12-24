// "Not Your Angel": a crack runs on the beat through a flawless white palace, and under all that falls the walls are wild with paint.
import * as THREE from "three";
import {buildCage, buildGuests, buildHarp, buildHoop, buildRails} from "../kit/graffiti-events.js";
import {GLSL_LIGHT, GLSL_NOISE, GLSL_PAINT, HOURS, V, buildLens, buildLight, setHour} from "../kit/graffiti-light.js";
import {HOUSE, RAILS, ROOMS, wayOf} from "../kit/graffiti-rooms.js";
import {NEVER, buildRoom, buildShared} from "../kit/graffiti-skin.js";
import {buildShadows} from "../kit/ram-light.js";
import {clamp, mix, smooth} from "../kit/song.js";

const {sin, cos, exp, max, min, hypot, floor, atan2, PI} = Math, fract = (x) => x - floor(x);
const LOUD = ["stairs", "hall", "dome", "curtain", "court", "wall"], QUIET = ["roses", "harp", "curtain"], EVENT_LONG = 11.8, KEPT = 3;
const HOOP = {round: 3.3, strike: 2.2, rest: 8.6, from: -1, to: -33};

// Where the rolling hoop stands `s` seconds into its event
const hoopZ = (s) => { const q = clamp((s - HOOP.strike) / (HOOP.rest - HOOP.strike)); return mix(HOOP.from, HOOP.to, q * (1.35 - 0.35 * q)); };
const whenHoopAt = (z) => { if (z > HOOP.from) return HOOP.strike + (z - HOOP.from) * 0.03; let low = HOOP.strike, high = HOOP.rest; for (let k = 0; k < 18; k += 1) { const half = (low + high) / 2; if (hoopZ(half) > z) low = half; else high = half; } return low + max(0, HOOP.to - z) * 0.06; };
// The strip that goes round the house from its top: how many turns until it reaches a place
const PITCH = 1.7, TOP = 20.2, TURNS = TOP / PITCH + 1;
const turnsUntil = (P) => { const share = fract(atan2(P.z, P.x) / (2 * PI) + 1), deep = (TOP - P.y) / PITCH; return max(0, Math.round(deep - share)) + share; };

function buildSky(light) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), new THREE.ShaderMaterial({uniforms: light, side: THREE.BackSide, depthWrite: false, vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vWay; void main() { vec3 d = normalize(vWay); vec3 c = skyIn(vec3(d.x, max(d.y, 0.0), d.z)); vec2 p = d.xz / (max(d.y, 0.0) + 0.22); float cloud = smoothstep(0.48, 0.78, fbm(vec3(p * 1.5 + uT * 0.012, 2.0))) * smoothstep(0.0, 0.14, d.y), deep = fbm(vec3(p * 3.4 + 7.0, 5.0)); c = mix(c, mix(uSunCol * 1.02, uSkyTop * 0.75 + 0.18, smoothstep(0.35, 0.75, deep)), cloud * 0.8); c += uSunCol * 3.0 * smoothstep(0.9992, 0.9996, dot(d, uSunWay)); gl_FragColor = vec4(c, 1.0); }`}));
  sky.frustumCulled = false; sky.renderOrder = -5; return sky;
}
// The paved ground before the house; paint runs out over it once the house stands bare
function buildPlain(light) {
  const uniforms = {...light, uSpill: {value: 0}}, plain = new THREE.Mesh(new THREE.CircleGeometry(190, 96).rotateX(-PI / 2), new THREE.ShaderMaterial({uniforms, vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_PAINT} uniform float uSpill; varying vec3 vAt; void main() { SHADOW_PASS vec3 view = normalize(cameraPosition - vAt); vec2 p = vAt.xz; float r = length(p * vec2(0.62, 1.0)); vec2 q = abs(fract(p / 3.0) - 0.5); float joint = smoothstep(0.492, 0.484, max(q.x, q.y)), ring = smoothstep(0.06, 0.03, abs(fract(r / 9.0) - 0.5) - 0.06), lawn = step(17.0, r) * smoothstep(0.42, 0.44, abs(fract(atan(p.y, p.x) * 1.91) - 0.5)) ;
      vec3 stone = mix(vec3(0.62, 0.62, 0.68), vec3(0.84, 0.82, 0.8), hash(vec3(floor(p / 3.0), 1.0))) * mix(0.6, 1.0, joint) * (0.85 + 0.25 * fbm(vec3(p * 1.7, 2.0))); stone = mix(stone, vec3(0.95, 0.93, 0.9), ring * 0.7); vec3 c = lit(stone, vec3(0.0, 1.0, 0.0), vAt, view, 0.45, 0.2);
      float edge = uSpill * 60.0 - r + 5.0 * (noise(vec3(p * 0.35, 3.0)) - 0.5) + 2.0 * (noise(vec3(p * 1.3, 5.0)) - 0.5); vec3 paint = paintOf(p * 0.42, 1.0).rgb; c = mix(c, vec3(0.02), smoothstep(-0.5, -0.2, edge)); c = mix(c, lit(paint, vec3(0.0, 1.0, 0.0), vAt, view, 0.3, 0.3) + paint * 0.15, smoothstep(0.0, 0.25, edge)); c = mix(c, skyIn(vec3(normalize(p).x, 0.02, normalize(p).y)), smoothstep(45.0, 130.0, length(p))); gl_FragColor = vec4(hazed(c, vAt), 1.0); }`}));
  plain.frustumCulled = false; plain.position.y = 0; return Object.assign(plain, {uniforms});
}
// What the snail leaves behind it: a wet line of colours, from where it began to where it is
function buildTrail(light) {
  const uniforms = {...light, uFrom: {value: V()}, uTo: {value: V()}}, trail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 60, 1).translate(0.5, 0, 0), new THREE.ShaderMaterial({uniforms, transparent: true, side: THREE.DoubleSide, vertexShader: "uniform vec3 uFrom, uTo; varying vec3 vAt; varying vec2 vUv; void main() { vUv = uv; vec3 along = uTo - uFrom, side = normalize(cross(along, vec3(0.0, 1.0, 0.0)) + 1e-5); vAt = uFrom + along * position.x + side * position.y * 0.05; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_PAINT} uniform vec3 uFrom, uTo; varying vec3 vAt; varying vec2 vUv; void main() { float far = vUv.x * distance(uFrom, uTo), edge = 0.5 - abs(vUv.y - 0.5) + 0.2 * (noise(vec3(vAt * 40.0)) - 0.5); vec3 view = normalize(cameraPosition - vAt), paint = mix(tint(floor(far * 2.0)), tint(floor(far * 2.0) + 1.0), fract(far * 2.0)); vec3 c = lit(paint, vec3(0.0, 1.0, 0.0), vAt, view, 0.15, 0.6) + paint * 0.3; gl_FragColor = vec4(c, smoothstep(0.08, 0.2, edge)); }`}));
  trail.frustumCulled = false; trail.visible = false; return Object.assign(trail, {uniforms});
}

export function buildGraffiti({renderer, song, random, study = ""}) {
  const lens = buildLens(renderer, {fov: 45, tallWider: 1.35}), {scene, camera, isTall} = lens, light = buildLight(), shadow = buildShadows(renderer, light), shared = buildShared(light);
  const rails = buildRails(light, shared), harp = buildHarp(light, shared), cage = buildCage(light, shared), hoop = buildHoop(light, shared), {snail, tin, moth} = buildGuests(light, shared), plain = buildPlain(light), trail = buildTrail(light);
  scene.add(buildSky(light), rails, harp, cage, hoop, snail, tin, moth, plain, trail);

  // 1. the song: its beats, its hits, where each scene begins
  const beatList = song.buildPulse().map((one) => one.t), beat = 60 / song.tempo, snap = (t) => beatList.reduce((best, one) => (Math.abs(one - t) < Math.abs(best - t) ? one : best), beatList[0]);
  const hitList = [...song.kicks, ...song.snares].filter((hit) => hit.s > 0.3).map((hit) => hit.t).sort((one, two) => one - two), nextHit = (t) => { let low = 0, high = hitList.length; while (low < high) { const half = (low + high) >> 1; if (hitList[half] < t) low = half + 1; else high = half; } const hit = hitList[low] ?? t; return hit - t < 0.5 ? hit : t; };
  const parts = song.parts.map((part, n) => ({...part, to: song.parts[n + 1]?.t ?? song.seconds})), levelAt = (t) => parts.findLast((part) => part.t <= t + 0.05)?.level ?? parts[0].level;
  const order = ["cage", "peel", "ring"]; for (let n = 2; n > 0; n -= 1) { const k = floor(random() * (n + 1)); [order[n], order[k]] = [order[k], order[n]]; }
  const events = [51.4, 94.2, 152.3].map((t, n) => ({kind: order[n], from: snap(t), to: snap(t + EVENT_LONG)})), END = snap(170.5);
  const sceneList = [{kind: "first", room: "wall", from: 0, to: snap(14.1)}];
  let loud = floor(random() * 2), quiet = 0;
  const fill = (from, to) => {
    let marks = [from, ...parts.map((part) => snap(part.t)).filter((t) => t > from + 3.6 && t < to - 3.6), to]; marks = marks.filter((t, n) => !n || n === marks.length - 1 || t - marks[n - 1] > 3.6);
    for (let n = 1; n < marks.length; n += 1) { const count = max(1, Math.round((marks[n] - marks[n - 1]) / 6.8)); for (let k = 0; k < count; k += 1) { const start = k ? snap(mix(marks[n - 1], marks[n], k / count)) : marks[n - 1], end = k === count - 1 ? marks[n] : snap(mix(marks[n - 1], marks[n], (k + 1) / count)), level = levelAt((start + end) / 2), last = sceneList.at(-1).room; let room;
      if (level < 0.42) { room = QUIET[quiet % QUIET.length]; quiet += 1; } else { do { room = LOUD[loud % LOUD.length]; loud += 1; } while (room === last || (last === "harp" && room === "curtain")); }
      sceneList.push({kind: room === "harp" ? "harp" : "room", room: room === "harp" ? "curtain" : room, from: start, to: end, level}); } }
  };
  let done = sceneList[0].to; for (const event of events) { fill(done, event.from); sceneList.push({...event, room: {cage: "court", peel: "house", ring: "hall"}[event.kind], level: 0.8}); done = event.to; }
  fill(done, END); sceneList.push({kind: "end", room: "wall", from: END, to: song.seconds + 1, level: 0.7});

  // 2. each scene's crack: its way, when it is where, and when each flake lets go
  const visits = {};
  sceneList.forEach((one, n) => {
    const {room} = one, plan = room === "house" ? HOUSE : ROOMS[room], long = one.to - one.from; visits[room] = (visits[room] ?? -1) + 1;
    Object.assign(one, {plan, number: n, seed: n * 3.7 + 1.3 + floor(random() * 9), hour: plan.hour + visits[room] * 2, mirror: visits[room] % 2 ? -1 : 1, level: one.level ?? 0.35});
    const corners = one.kind === "end" ? [[-6.6, 1.4, 0, 0, 0, 1], [-3.4, 3.0, 0, 0, 0, 1], ...Array.from({length: 13}, (_, k) => { const a = PI + 0.5 + k * 0.46; return [0.6 + 2.05 * cos(a), 4.3 + 1.75 * sin(a), 0, 0, 0, 1]; }), [4.6, 5.6, 0, 0, 0, 1], [8, 3.4, 0, 0, 0, 1]] : plan.way;
    one.way = wayOf(corners, one.kind === "end" ? 0.16 : room === "roses" ? 0.3 : 0.75, random); let sum = 0; one.far = one.way.map((P, k) => { if (k) sum += hypot(P[0] - one.way[k - 1][0], P[1] - one.way[k - 1][1], P[2] - one.way[k - 1][2]); return sum; }); one.length = sum;
    const first = beatList.findIndex((t) => t >= one.from - 0.02), T = (k) => beatList[first + k] ?? beatList.at(-1) + (first + k - beatList.length + 1) * beat, count = max(1, (long * (one.kind === "first" ? 0.74 : one.kind === "end" ? 0.72 : 0.6)) / beat), ahead = ["room", "harp"].includes(one.kind) ? 0.16 * sum : 0, step = (sum - ahead) / count;
    // a room is entered when its crack has already come some way
    one.timeOf = (far) => { const v = far - ahead; if (v < 0) return one.from - 2.4 * (-v / ahead); const k = floor(max(v, 0) / step), share = max(v, 0) / step - k; return T(k) + share * 0.6 * (T(k + 1) - T(k)); };
    one.frontAt = (t) => { let k = 0; while (T(k + 1) <= t && k < 60) k += 1; const s = (t - T(k)) / (T(k + 1) - T(k)); return {beaten: ahead + step * (k + clamp(s / 0.6)), even: ahead + step * (k + clamp(s))}; };
    one.burst = one.kind === "first" ? NEVER : nextHit(one.from + long * 0.64);
    const reached = (P) => { let best = 1e9; for (let k = 0; k < one.way.length; k += 1) { const [x, y, z] = one.way[k], d = one.far[k] + hypot(P.x - x, P.y - y, P.z - z) * plan.slow; if (d < best) best = d; } return best; }, share = smooth(0.28, 0.62, one.level);
    const middle = one.way[floor(one.way.length * 0.6)];
    one.clock = one.kind === "peel" ? {arrive: (P) => one.from + 0.1 + 7.4 * (turnsUntil(P) / TURNS) ** 1.1, fall: (P) => one.from + 0.45 + 7.4 * (turnsUntil(P) / TURNS) ** 1.1}
      : one.kind === "ring" ? {arrive: (P) => one.from + whenHoopAt(P.z) - 0.35 + hypot(P.x, P.y) * 0.045, fall: (P, when, chance) => (fract(chance * 7.7) < 0.12 && hypot(P.x, P.y) > 2 ? NEVER : when + 0.4 + 0.45 * chance)}
      : one.kind === "end" ? {arrive: (P) => (hypot(P.x - 0.6, P.y - 4.3) < 1.45 && P.z < 0.5 ? NEVER : hypot((P.x - 0.6) * 0.8, P.y - 4.3) > 2.7 || P.z > 0.5 ? one.from - 9 : one.timeOf(reached(P))), fall: (P, when, chance) => (when >= NEVER ? NEVER : when < one.from - 5 ? one.from - 8 : nextHit(when + 0.5 + 0.7 * chance))}
      : {arrive: (P) => one.timeOf(reached(P)), fall: (P, when, chance) => {
        const own = fract(chance * 7.7), other = fract(chance * 13.1), alone = nextHit(when + (one.kind === "first" ? 0.35 + 1.1 * chance : 0.5 + 1.6 * chance)); if (one.kind === "cage") return other < 0.1 || (P.y < 0.1 && hypot(P.x, P.z) < 3.4) ? NEVER : one.from + 6.5 + hypot(P.x, P.y * 0.5, P.z) / 13 + 0.4 * chance;
        if (one.kind === "first") return own < 0.18 && hypot(P.x, P.y - 4.4) > 3 ? NEVER : alone;
        const thrown = one.burst + hypot(P.x - middle[0], P.y - middle[1], P.z - middle[2]) / 15 + 0.12 * chance; if (alone < one.burst && own < 0.3 + 0.6 * share) return alone; return other < share * 0.94 ? thrown : NEVER; }};
    if (one.kind === "cage") one.burst = one.from + 6.5;
  });
  const harpOrder = Array.from({length: 30}, (_, n) => n); for (let n = 29; n > 0; n -= 1) { const k = floor(random() * (n + 1)); [harpOrder[n], harpOrder[k]] = [harpOrder[k], harpOrder[n]]; }

  // 3. the rooms are cut only when they are needed, and the last ones are kept
  const kept = new Map();
  const roomOf = (one) => {
    if (kept.has(one.number)) return kept.get(one.number);
    const room = buildRoom(light, shared, one.clock, one.seed); one.plan.build(room.skin); const group = room.finish(); scene.add(group); kept.set(one.number, group);
    if (kept.size > KEPT) { const [old, other] = kept.entries().next().value; scene.remove(other); other.traverse((part) => part.geometry?.dispose()); kept.delete(old); }
    return group;
  };

  // 4. the views
  const cutList = [], ORDER = [["wide", "chase", "low"], ["chase", "side", "wide"], ["low", "chase", "side"], ["side", "chase", "wide"], ["chase", "low", "wide"]];
  sceneList.forEach((one, n) => {
    const add = (from, view) => cutList.push({from, view, scene: n}), long = one.to - one.from, list = ORDER[n % ORDER.length];
    if (one.kind === "first") { add(0, "hair"); add(snap(3.9), "chase"); add(snap(7.8), "name"); add(snap(11.4), "low"); }
    else if (one.kind === "room") { add(one.from, list[0]); add(snap(one.from + long * 0.32), list[1]); add(one.level > 0.42 ? one.burst - 0.35 : snap(one.from + long * 0.66), one.room === "hall" && list[2] === "side" ? "wide" : list[2]); }
    else if (one.kind === "harp") { add(one.from, "harpNear"); add(snap(one.from + long * 0.36), "harpAlong"); add(snap(one.from + long * 0.68), "harpWide"); }
    else if (one.kind === "cage") [["cageIn", 0], ["cageBar", 3.4], ["cageUp", 6.2], ["cageOut", 8.7]].forEach(([view, s]) => add(one.from + s, view));
    else if (one.kind === "peel") [["houseTop", 0], ["houseFar", 2.0], ["houseNear", 5.6], ["houseFront", 8.2]].forEach(([view, s]) => add(one.from + s, view));
    else if (one.kind === "ring") [["hoopFall", 0], ["hoopFront", 2.6], ["hoopBack", 5.4], ["hoopRest", 8.2]].forEach(([view, s]) => add(one.from + s, view));
    else { add(one.from, "endNear"); add(snap(one.from + 4.4), "endWide"); }
  });
  const cutAt = (t) => cutList.findLast((one) => one.from <= t) ?? cutList[0];
  const onWay = (one, s, into = V()) => { const v = clamp(s, 0, one.length - 1e-3); let k = 1; while (k < one.far.length - 1 && one.far[k] < v) k += 1; const share = (v - one.far[k - 1]) / max(1e-4, one.far[k] - one.far[k - 1]), a = one.way[k - 1], b = one.way[k]; return into.set(mix(a[0], b[0], share), mix(a[1], b[1], share), mix(a[2], b[2], share)); };
  const tip = {at: V(), out: V(), way: V(), here: V()}, spare = V(), one_ = new THREE.Vector3(1, 1, 1), spin = new THREE.Quaternion(), turn = new THREE.Euler();
  const findTip = (one, t) => {
    const {beaten, even} = one.frontAt(t); tip.at.set(0, 0, 0); tip.out.set(0, 0, 0); tip.way.set(0, 0, 0); let all = 0;
    for (let k = -3; k <= 3; k += 1) { const s = clamp(even + k * 0.55, 0, one.length - 0.01), w = 4 - Math.abs(k), place = one.way[max(0, one.far.findLastIndex((far) => far <= s))]; onWay(one, s, spare); tip.at.addScaledVector(spare, w); tip.out.add(spare.set(place[3], place[4], place[5]).multiplyScalar(w)); all += w; }
    tip.at.divideScalar(all); tip.out.normalize(); onWay(one, min(even + 1.6, one.length), tip.way).sub(onWay(one, max(0, min(even, one.length - 1.6) - 1.6), spare)).normalize(); onWay(one, beaten, tip.here);
  };
  const viewOf = (view, one, t, u) => {
    const s = t - one.from, m = one.mirror;
    switch (view) {
      case "chase": { if (one.room === "curtain") return [V(0.5 * tip.at.x + 1.1 * m, max(1.0, 0.62 * tip.at.y), 6.4), V(tip.at.x, max(2.2, 0.9 * tip.at.y), 0.2), 52]; const isFloor = tip.out.y > 0.6, back = isFloor ? 2.7 : 1.1, off = isFloor ? 1.35 : one.room === "court" ? 3.7 : 2.7; const eye = tip.at.clone().addScaledVector(tip.out, off).addScaledVector(tip.way, -back); eye.y = max(eye.y + (isFloor ? 0 : -0.35), 0.45, one.room === "stairs" ? clamp((-eye.z / 0.52) * 0.3 + 0.3, 0, 4.8) + 1.0 : 0); return [eye, tip.at.clone().addScaledVector(tip.way, isFloor ? 2.4 : -0.15).add(V(0, isFloor ? 0.5 : 0, 0)), 52]; }
      case "hair": { const at = onWay(one, 1.0); return [V(at.x + mix(0.9, 1.8, u), at.y + mix(0.5, 0.9, u), mix(1.25, 2.4, u)), V(at.x + mix(0.25, 1.5, u), at.y + mix(0.3, 1.1, u), 0), 42]; }
      case "name": return [V(mix(-0.7, 0.5, u), 3.7, isTall ? 8.6 : mix(7.4, 6.6, u)), V(0, 4.35, 0), 48];
      case "harpNear": return [V(mix(1.5, 0.5, u), 1.9, 7.2), V(-0.1, 2.5, 3.2), 46];
      case "harpAlong": return [V(-2.7, 3.0, mix(5.2, 4.7, u)), V(0.7, 2.4, 3.2), 50];
      case "harpWide": return [V(mix(4.6, 3.6, u), 1.4, 9.0), V(-0.4, 3.2, 2.0), 52];
      case "cageIn": return [V(-0.8 * cos(0.5 + s * 0.16), 1.5, -0.8 * sin(0.5 + s * 0.16)), V(4.2 * cos(0.5 + s * 0.16), 3.1, 4.2 * sin(0.5 + s * 0.16)), 70];
      case "cageBar": return [V(1.4, 0.9, 1.5 - 0.7 * u), V(3.2, 4.6, 0.4 + 0.8 * u), 62];
      case "cageUp": return [V(0.5 * u, 0.6, -0.8), V(0.3, 9, 1.2), 88];
      case "cageOut": return [V(17.5, 12.5, 12 - 2 * u), V(-1, 3.6, -1), 54];
      case "houseTop": return [V(15 * cos(0.9 + 0.1 * s), 12.5, 15 * sin(0.9 + 0.1 * s)), V(0, 16.4, 0), 52];
      case "houseFar": return [V(50 * cos(1.25 + 0.05 * s), 17, 50 * sin(1.25 + 0.05 * s)), V(0, 9, 0), 46];
      case "houseNear": return [V(-14 + 3 * u, 2.0, 25), V(1, 8.2, 4), 56];
      case "houseFront": return [V(mix(9, 5, u), 5.5 + 3 * u, mix(38, 43, u)), V(0, 8.2, 0), 46];
      case "hoopFall": return [V(1.5, 1.0, 5.4), V(0, mix(9.0, 4.0, smooth(0.35, 0.85, u)), -2), 66];
      case "hoopFront": return [V(1.9, 1.0, hoopZ(s) - 7.2), V(0, 3.0, hoopZ(s)), 60];
      case "hoopBack": return [V(-1.6, 3.9, hoopZ(s) + 9.6), V(0.2, 3.0, hoopZ(s) - 2), 56];
      case "hoopRest": return [V(mix(3.0, 2.2, u), 2.2, -25.8), V(0, 1.3, -33), 52];
      case "endNear": return [V(mix(-2.2, 1.4, u), 3.5, mix(5.0, 6.2, u)), V(mix(-1.4, 0.6, u), 4.1, 0), 48];
      case "endWide": return [V(mix(0.8, 0.6, u), mix(3.6, 3.0, u), mix(6.4, 11.4, smooth(0, 1, u))), V(0.6, 4.3, 0), 48];
      default: { const [eye, aim, fov] = (one.plan.views[view] ?? one.plan.views.wide)(tip, u); return [eye.setX(eye.x * m), aim.setX(aim.x * m), fov]; }
    }
  };

  return {
    draw(t, now) {
      const cut = cutAt(t), one = sceneList[cut.scene], next = cutList[cutList.indexOf(cut) + 1]?.from ?? song.seconds, u = clamp((t - cut.from) / (next - cut.from)), s = t - one.from, long = one.to - one.from, {plan} = one, uniforms = shared.uniforms;
      const group = roomOf(one); for (const [, other] of kept) other.visible = other === group;
      setHour(light, one.hour, one.seed); if (!plan.out) { const more = one.room === "dome" ? 1.35 : 1.1; light.uAirTop.value.multiplyScalar(more); light.uAirLow.value.multiplyScalar(more); } light.uT.value = t; light.uKick.value = now.kick; light.uSunWay.value.set(plan.sun[0] * one.mirror, plan.sun[1], plan.sun[2]).normalize(); light.uSunPower.value = plan.out ? 0.85 : 0.95;
      uniforms.uMode.value = one.kind === "peel" ? 1 : 0; uniforms.uGlow.value = 0.8 + 0.5 * now.intensity; if (one.kind === "first") uniforms.uNameAt.value.set(...plan.name); else uniforms.uNameAt.value.set(0, 0, 0, 0);
      findTip(one, t);

      // the paint that lies bare colours the air
      const bare = one.kind === "end" ? 1 : one.kind === "peel" ? smooth(0, 10, s) * 0.6 : one.kind === "ring" ? smooth(2, 9, s) : clamp(0.35 * (s / long) + (one.burst < NEVER ? 0.65 * smooth(0, 1.2, t - one.burst) * smooth(0.28, 0.62, one.level) : 0.2 * (s / long))), paint = HOURS[one.hour % HOURS.length].paint;
      light.uFill.value.set(0, 0, 0); for (const hex of paint) { const c = new THREE.Color(hex); light.uFill.value.add(spare.set(c.r, c.g, c.b)); } light.uFill.value.multiplyScalar(0.075 * bare * (1 + 0.3 * now.kick)); light.uFillAt.value.copy(one.kind === "ring" ? V(0, 3, hoopZ(s) + 5) : tip.at).add(V(tip.out.x, tip.out.y, tip.out.z)); light.uHaze.value = one.kind === "peel" ? 0.002 : 0.005;

      // what stands in the room
      rails.visible = Boolean(plan.rails) && one.kind !== "cage" && one.kind !== "first"; if (rails.visible) { const {feet, runs} = RAILS[plan.rails](); rails.set(plan.rails, feet, runs); rails.uniforms.uBands.value.set(now.bands.slice(0, 64)); }
      harp.visible = one.kind === "harp"; if (harp.visible) { harp.uniforms.uAt.value.set(0, 0.05, 3.2); harp.uniforms.uBig.value = 1.05; harp.uniforms.uBands.value.set(now.bands.slice(0, 64)); harpOrder.forEach((string, n) => { harp.uniforms.uBreak.value[string] = n < 26 ? snap(one.from + long * (0.12 + 0.8 * (n / 26))) + (n % 2) * beat * 0.5 : NEVER; }); }
      cage.visible = one.kind === "cage"; if (cage.visible) { const by = cage.uniforms; by.uRound.value = 4.0; by.uShut.value = smooth(0.2, 3.0, s); by.uCrack.value = smooth(3.2, 6.2, s); by.uOpen.value = smooth(6.1, 8.4, s) ** 0.8; by.uFly.value = max(0, s - 8.6); }
      hoop.visible = one.kind === "ring"; if (hoop.visible) {
        const fallen = clamp((s - 1.0) / (HOOP.strike - 1.0)), down = smooth(8.5, 10.7, s), hang = 1 - smooth(1.0, 2.0, s), tilt = hang * 1.45 + down * 1.5, z = hoopZ(s), since = s - HOOP.strike, bounce = since > 0 ? 0.7 * exp(-since * 2.2) * Math.abs(sin(since * 5.2)) : 0;
        turn.set(-tilt, PI / 2 + 0.12 * sin(s * 1.3) * (1 - hang) + 5.5 * down * down, 0, "YXZ"); spin.setFromEuler(turn).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), (z - HOOP.from) / HOOP.round + s * 0.3 * hang));
        hoop.uniforms.uPlace.value.compose(V(0.5 * sin(z * 0.3) * (1 - hang), mix(11.6, HOOP.round * cos(down * 1.5) + 0.2, fallen * fallen) + bounce, z), spin, one_); hoop.uniforms.uBent.value = down; hoop.uniforms.uShine.value = 0.75 * hang + 0.12;
      }
      plain.visible = one.kind === "peel"; plain.uniforms.uSpill.value = one.kind === "peel" ? smooth(8.6, long, s) : 0;

      // small company
      snail.visible = trail.visible = one.kind === "harp" || one.room === "roses"; if (snail.visible) { const x0 = one.room === "roses" ? 1.6 : 2.2, z0 = one.room === "roses" ? 1.25 : 5.4, x = x0 - 0.075 * s; snail.position.set(x, 0.055, z0); snail.scale.setScalar(2.2); snail.rotation.set(0, -PI / 2, 0); trail.uniforms.uFrom.value.set(x0 + 0.9, 0.05, z0); trail.uniforms.uTo.value.set(x + 0.16, 0.05, z0); }
      moth.visible = one.room === "roses" || one.kind === "end" || one.kind === "harp"; if (moth.visible) { const a = s * 0.9 + one.seed, near = one.kind === "end" ? [0.6 + 0.9 * sin(a), 4.3 + 0.7 * sin(a * 1.7), 0.75 + 0.2 * cos(a)] : one.kind === "harp" ? [0.8 + 0.8 * sin(a), 3.4 + 0.5 * sin(a * 1.6), 3.75 + 0.2 * cos(a)] : [1.1 * sin(a) - 0.3, 3.1 + 0.7 * sin(a * 1.6), 0.55 + 0.15 * cos(a)]; moth.position.set(...near); moth.scale.setScalar(2.4); moth.rotation.set(0.35, 0.4 * sin(a), -0.7 * cos(a)); moth.beat(0.25 + 0.95 * Math.abs(sin(t * 17))); }
      tin.visible = one.room === "stairs" || (one.room === "wall" && one.kind === "room"); if (tin.visible) { const far = 1.5 * s + 0.6 * now.way * 0, x = one.room === "stairs" ? 3.6 - far * 0.9 : -6 + far * 1.4, z = one.room === "stairs" ? 1.9 : 3.6; tin.position.set(x * one.mirror, 0.22, z); tin.scale.setScalar(1.2); turn.set(PI / 2, 0, (-x / 0.19) * one.mirror, "XYZ"); tin.quaternion.setFromEuler(turn); }

      // the eye
      const [eye, aim, fov] = viewOf(cut.view, one, t, u), force = one.kind === "ring" ? (s > HOOP.strike ? exp(-(s - HOOP.strike) * 4) : 0) : t > one.burst ? exp(-(t - one.burst) * 5) * one.level : 0, tremble = 0.09 * force + (one.kind === "ring" && s > HOOP.strike && s < HOOP.rest ? 0.018 : 0);
      camera.position.copy(eye).add(spare.set(sin(t * 0.9) * 0.03 + tremble * sin(t * 71), sin(t * 1.3) * 0.02 + tremble * sin(t * 83), 0)); camera.position.y = max(camera.position.y, 0.3); camera.fov = fov - now.kick * 0.5; camera.lookAt(aim); camera.updateMatrixWorld();
      const centre = one.kind === "peel" ? V(0, 4, 0) : one.room === "hall" ? V(0, 3, camera.position.z + (aim.z < eye.z ? -8 : 8)) : V(0, 3, one.room === "stairs" ? -4 : one.plan.out && one.room !== "court" ? 2 : 0); shadow(scene, centre, plan.reach);
      lens.render(t, 0.8 * force);
      return {one, cut};
    },
    facts: () => ({tall: isTall, order, scenes: sceneList.map((one) => `${one.from.toFixed(1)} ${one.kind === "room" ? "" : `${one.kind} `}${one.room} level ${one.level.toFixed(2)} burst ${one.burst < NEVER ? one.burst.toFixed(1) : "-"} way ${one.length.toFixed(0)} m`), cuts: cutList.map((one) => `${one.from.toFixed(1)} ${one.view}`)}),
    // `lens`: under 1 something fills part of the picture right before the eye; `head`: 1 when the crack's tip is in a view that follows it; `paw`: how far the eye is above the floor
    check(t) {
      const {one, cut} = this.draw(t, song.at(t)), covered = lens.shareNearer(0.55); let head = 1;
      if (cut.view === "chase" && one.frontAt(t).even < one.length) { const seen = tip.here.clone().project(camera); head = Math.abs(seen.x) < 1 && Math.abs(seen.y) < 1 && seen.z < 1 ? 1 : 0; }
      return {t, lens: covered > 0.03 ? 0.03 / covered * 0.5 : 9, head, paw: camera.position.y - 0.2};
    },
    study,
  };
}
