// A round equalizer of three rings about a ball of energy. The ball bulges with the bass, and each kick sends a wave through the rings.
// In the loudest parts people made of the same blocks rise between the rings and dance. The camera flies from one view to the next.
import * as THREE from "three";
import {buildDancers, RISE_S} from "../kit/dancer.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildBars, buildLight, buildSparks, buildStage, buildStars} from "../kit/stage.js";

const RING_LIST = [{count: 72, radius: 10, wide: 0.62, tall: 9, from: 0, to: 0.35, way: 0.12},
                   {count: 120, radius: 19.5, wide: 0.72, tall: 12, from: 0.2, to: 0.7, way: -0.08},
                   {count: 180, radius: 32, wide: 0.8, tall: 15, from: 0.5, to: 1, way: 0.05}];
const WAVE_S = 0.9;

// Two troupes: one between the inner and the middle ring, a larger one between the middle and the outer ring, which comes later
const TROUPE_LIST = [{count: 6, radius: 14.8, ring: 1, late: 0, size: 0.86, colourList: [0x0a7bff, 0x19e3ff, 0x8dffe0]},
                     {count: 10, radius: 25.6, ring: 2, late: 5, size: 1, colourList: [0xff3d2e, 0xffa126, 0xffdf4a]}];
const SPAN_LEAST_S = 9;      // a loud part shorter than this has no time for a dance
const FLIGHT_S = 2.4;        // from one view to the next
const VIEW_S = 7.5;
const WALL_CLEAR = 24;       // the outer ring's bars reach about 19 high when it leans, so a camera near it flies above this and never through the bars
// The camera's views: how far from the middle, how high, how high it looks, and how far towards itself. `share` runs from 0 to 1 while a view lasts
const CALM_VIEW_LIST = [(share) => ({near: 52 - share * 8, high: 24, look: 1, ahead: 0}), (share) => ({near: 18 + share * 5, high: 46, look: 0, ahead: 0}),
                        (share) => ({near: 24, high: 12 - share * 3, look: 2, ahead: 0})];
const LOUD_VIEW_LIST = [(share) => ({near: 47 - share * 6, high: 26 - share * 2, look: 2, ahead: 17}), (share) => ({near: 23.6, high: 16 - share * 2, look: 2, ahead: -6}),
                        (share) => ({near: 30 + share * 12, high: 40 - share * 14, look: 0, ahead: 4}), (share) => ({near: 40 - share * 4, high: 13, look: 3, ahead: 20}),
                        (share) => ({near: 12 + share * 12, high: 48 - share * 6, look: 0, ahead: 0})];

const NOISE = `
  vec3 turn3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return -1.0 + 2.0 * fract(sin(p) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dot(turn3(i), f), dot(turn3(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x), mix(dot(turn3(i + vec3(0,1,0)), f - vec3(0,1,0)), dot(turn3(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
               mix(mix(dot(turn3(i + vec3(0,0,1)), f - vec3(0,0,1)), dot(turn3(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x), mix(dot(turn3(i + vec3(0,1,1)), f - vec3(0,1,1)), dot(turn3(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z);
  }`;

export function buildReactor({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 52, glow: 0.42, glowRadius: 0.6, glowFrom: 0.6, background: 0x020308});
  const {scene, camera} = stage;
  const stars = buildStars(900, random, {spread: 260, depth: 420});
  scene.add(stars);

  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(5, 48), new THREE.ShaderMaterial({
    uniforms: {t: {value: 0}, bass: {value: 0}, high: {value: 0}, kick: {value: 0}, heat: {value: 0}},
    vertexShader: `${NOISE} uniform float t, bass, high, kick; varying float rise; varying vec3 seen, turned;
      void main() {
        float slow = noise(normal * 1.6 + t * 0.45), quick = noise(normal * 5.5 - t * 1.3);
        rise = slow * (0.5 + bass * 2.6) + quick * (0.15 + high * 1.5);
        vec4 place = modelViewMatrix * vec4(position * (1.0 + kick * 0.16) + normal * rise * 1.7, 1.0);
        seen = place.xyz; turned = normalMatrix * normal; gl_Position = projectionMatrix * place;
      }`,
    fragmentShader: `uniform float heat, kick; varying float rise; varying vec3 seen, turned;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(turned), normalize(-seen))), 2.2);
        float vein = smoothstep(0.07, 0.0, abs(fract(rise * 3.2) - 0.5) - 0.02);
        vec3 cold = mix(vec3(0.01, 0.05, 0.16), vec3(0.05, 0.9, 1.0), vein * 0.9 + rim);
        vec3 hot = mix(vec3(0.16, 0.01, 0.02), vec3(1.0, 0.42, 0.08), vein + rim);
        gl_FragColor = vec4(mix(cold, hot, heat) * (0.7 + kick * 0.9) + clamp(rise, 0.0, 1.0) * 0.25, 1.0);
      }`}));
  scene.add(ball);

  const rings = new THREE.Group();
  scene.add(rings);
  const colourList = [[0xff2d55, 0xff9a3c, 0xfff3b0], [0x7a2dff, 0xe03dff, 0xffb3f2], [0x0a5cff, 0x12e0ff, 0xd8fff6]];
  const barList = RING_LIST.map((ring, place) => {
    const [lowColour, midColour, highColour] = colourList[place];
    const bars = buildBars(ring.count, {lowColour, midColour, highColour, step: 0.62, fullHeight: ring.tall});
    const foot = new THREE.Mesh(new THREE.TorusGeometry(ring.radius, 0.07, 8, 160).rotateX(Math.PI / 2), buildLight(midColour, 0.8));
    const tier = new THREE.Group();
    tier.add(bars, foot);
    rings.add(tier);
    return {...ring, bars, tier, foot};
  });
  const waveKickList = song.pickHits(song.kicks, 0.28, 0.3);
  const waveList = Array.from({length: 5}, () => {
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.955, 1, 160).rotateX(-Math.PI / 2), buildLight(0x9fe8ff));
    rings.add(wave);
    return wave;
  });
  const sparks = buildSparks(song.pickHits(song.snares, 0.25, 0.3).flatMap((hit) => {
    const turn = random() * Math.PI * 2;
    return [{t: hit.t, x: Math.cos(turn) * 19.5, y: 7, z: Math.sin(turn) * 19.5, colour: 0xff8df5, count: 170, speed: 26, life: 1.4, size: 1.1},
            {t: hit.t, x: -Math.cos(turn) * 19.5, y: 7, z: -Math.sin(turn) * 19.5, colour: 0x8df0ff, count: 170, speed: 26, life: 1.4, size: 1.1}];
  }), random, {fall: 14});
  const blow = buildSparks(song.drops.map((drop) => ({t: drop, x: 0, y: 0, z: 0, colour: 0xffb04a, count: 5000, speed: 150, life: 2.6, size: 1.7})), random, {drag: 2.4});
  scene.add(sparks, blow);

  // The dancers of a troupe stand on their ring's own floor, so they lean with it
  const extremeList = song.findExtremeSpans().filter(({from, to}) => to - from >= SPAN_LEAST_S);
  const troupeList = TROUPE_LIST.map((troupe) => {
    const personList = extremeList.flatMap(({from, to}, span) => (to - from < troupe.late + SPAN_LEAST_S ? [] : Array.from({length: troupe.count}, (_, number) => {
      const turn = ((number + (span % 2) * 0.5) / troupe.count) * Math.PI * 2;
      const start = from + troupe.late + number * 0.22;
      return {x: Math.cos(turn) * troupe.radius, z: Math.sin(turn) * troupe.radius, from: start, to: to + 0.6 + number * 0.08, colourList: troupe.colourList, size: troupe.size, side: number % 2 ? 1 : -1};
    })));
    const dancers = buildDancers(personList, song);
    barList[troupe.ring].tier.add(dancers.mesh);
    const spots = personList.map((person) => {              // a ring of light opens in the ground before each one comes out
      const spot = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.1, 40).rotateX(-Math.PI / 2), buildLight(troupe.colourList[1]));
      spot.position.set(person.x, 0.05, person.z);
      barList[troupe.ring].tier.add(spot);
      return {spot, person};
    });
    return {dancers, spots, tier: barList[troupe.ring].tier};
  });

  // The views in their order: a new one at each part of the song, and after some seconds within a long part
  const viewList = [];
  song.parts.forEach((part, number) => {
    const end = song.parts[number + 1]?.t ?? song.seconds;
    if (viewList.length && part.t - viewList.at(-1).from < FLIGHT_S + 1) return;
    const pieces = Math.max(1, Math.round((end - part.t) / VIEW_S));
    for (let piece = 0; piece < pieces; piece += 1) viewList.push({from: part.t + (piece * (end - part.t)) / pieces});
  });
  let calmCount = 0;
  let loudCount = 0;
  viewList.forEach((view, number) => {
    view.to = viewList[number + 1]?.from ?? song.seconds;
    const isLoud = extremeList.some(({from, to}) => view.from >= from - 0.5 && view.from < to - 2);
    view.at = isLoud ? LOUD_VIEW_LIST[loudCount++ % LOUD_VIEW_LIST.length] : CALM_VIEW_LIST[calmCount++ % CALM_VIEW_LIST.length];
  });
  const viewAt = (t) => {
    const number = Math.max(0, viewList.findLastIndex((view) => view.from <= t));
    const shareOf = (view) => clamp((t - view.from) / (view.to - view.from), 0, 1.3);
    const view = viewList[number].at(shareOf(viewList[number]));
    if (!number) return view;
    const before = viewList[number - 1].at(shareOf(viewList[number - 1]));
    const flown = smooth(0, FLIGHT_S, t - viewList[number].from);
    return Object.fromEntries(Object.keys(view).map((name) => [name, mix(before[name], view[name], flown)]));
  };
  // The bass without its quick jumps, so the inner ring glides up and down with it
  const bassAt = (t) => { let sum = 0; for (let step = 0; step < 12; step += 1) sum += song.at(Math.max(0, t - step / 30)).bass; return sum / 12; };

  return {draw(t, now) {
    // 1. The ball
    const {uniforms} = ball.material;
    uniforms.t.value = now.way * 1.6;
    uniforms.bass.value = now.bass;
    uniforms.high.value = now.high;
    uniforms.kick.value = now.kick;
    uniforms.heat.value = clamp(now.intensity * 1.25 - 0.2 + now.drop);

    // 2. The rings: each wave of a kick lifts the bars it passes
    const waveNowList = waveKickList.filter((hit) => t >= hit.t && t - hit.t < WAVE_S).slice(-waveList.length);
    waveList.forEach((wave, place) => {
      const hit = waveNowList[place];
      wave.visible = Boolean(hit);
      if (!hit) return;
      const share = (t - hit.t) / WAVE_S;
      wave.scale.setScalar(6 + share * 48);
      wave.position.y = 0.2;
      wave.material.opacity = (1 - share) ** 2 * hit.s;
    });
    barList.forEach(({bars, tier, count, radius, wide, tall, from, to, way}, place) => {
      const lift = waveNowList.reduce((sum, hit) => sum + hit.s * Math.exp(-(((6 + ((t - hit.t) / WAVE_S) * 48 - radius) / 4) ** 2)), 0);
      for (let bar = 0; bar < count; bar += 1) {
        const turn = (bar / count) * Math.PI * 2 + now.way * way * 6;
        const share = Math.abs(((bar / count) * 4) % 2 - 1);     // the sound stands four times round the ring, so it has no seam
        const high = 0.5 + song.bandAt(t, from + share * (to - from)) ** 1.3 * tall + lift * 2.6;
        bars.set(bar, Math.cos(turn) * radius, 0, Math.sin(turn) * radius, wide, high, wide, {turnY: -turn, shine: 0.85 + lift * 0.9});
      }
      bars.finish();
      tier.rotation.set(Math.sin(t * 0.31 + place * 2.1) * (0.08 + place * 0.05), 0, Math.cos(t * 0.27 + place * 1.7) * (0.08 + place * 0.05));
      tier.position.y = -2.5 + place * -1.2;
    });
    // The inner ring goes up and down round the ball with the bass, and swings about it like a gyroscope
    const inner = barList[0].tier;
    inner.position.y = -4.5 + Math.sin(t * 1.15) * 2.6 + bassAt(t) * 5.5;
    inner.rotation.set(Math.sin(t * 0.83) * 0.3, 0, Math.cos(t * 0.71) * 0.3);

    // The dancers turn to the camera
    const round = t * 0.12 + now.way * 0.2 + Math.sin(t * 0.21) * 0.35;
    for (const {dancers, spots} of troupeList) {
      dancers.draw(t, {faceY: Math.PI / 2 - round, level: clamp(now.loud * 0.75 + now.kick * 0.35)});
      for (const {spot, person} of spots) {
        const age = t - person.from;
        const left = person.to - t;
        const shine = Math.max(smooth(-0.8, 0, age) * (1 - smooth(RISE_S * 0.7, RISE_S, age)), left > 0 ? 1 - smooth(1.5, 2.6, left) : clamp(1 + left / 0.5));
        spot.visible = age > -0.8 && left > -0.5 && shine > 0.01;
        spot.material.opacity = shine * 0.8;
        spot.scale.setScalar(0.8 + 0.35 * now.kick + 0.4 * smooth(-0.8, 0.4, age));
      }
    }
    sparks.show(t);
    blow.show(t);
    stars.move(now.way * 14);

    // 3. The camera flies round and from view to view: far, low between the rings, high above, close to the dancers
    const view = viewAt(t);
    const near = view.near - now.kick * 0.9 + now.drop * 5;
    const high = Math.max(view.high, WALL_CLEAR * (1 - smooth(4, 18, Math.abs(near - RING_LIST[2].radius))));
    camera.position.set(Math.cos(round) * near, high + now.drop * 6, Math.sin(round) * near);
    camera.lookAt(Math.cos(round) * view.ahead, view.look, Math.sin(round) * view.ahead);
    camera.rotation.z += Math.sin(t * 0.37) * 0.14;
    stage.render(t, now.kick * 0.3 + now.drop * 1.1);
  }};
}
