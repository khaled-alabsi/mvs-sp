// "Burn the Map": a huge old map lies over a land as a cloth over furniture. Fire runs over it along the roads, holes burst open on
// the drum, and where the drawing burns away the real land is there. A brass compass rolls down the road by itself.
import * as THREE from "three";
import {HOLES, paperHeight, landHeight, relief} from "../kit/burningmap-field.js";
import {buildInk, buildScraps} from "../kit/burningmap-ink.js";
import {buildShared, buildPaper, buildEarth, buildGrass, buildTrees, buildMist, buildSky} from "../kit/burningmap-ground.js";
import {buildFlames, buildSmoke, buildSparkRain, buildFlakes} from "../kit/burningmap-fire.js";
import {COMPASS_RADIUS, buildCompass, buildPeaks, buildRopes, buildStorm, buildGuests} from "../kit/burningmap-things.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const {sin, cos, PI, atan2, hypot, exp, max} = Math;
const ROAD_FROM = [-40, 30];
const ROAD_WAY = [0.833, -0.553];
const ROAD_ANGLE = atan2(ROAD_WAY[1], ROAD_WAY[0]);
const roadAt = (along) => [ROAD_FROM[0] + ROAD_WAY[0] * along + 0.553 * sin(along * 0.05) * 8, ROAD_FROM[1] + ROAD_WAY[1] * along + 0.833 * sin(along * 0.05) * 8];
const FALLS = [8, -18];                                    // where the river goes over the rock
const chanceOf = (value) => { const v = sin(value * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

// the light and weather of a shot: from the beige day of the map into ever stronger colours
const MOODS = {
  beige: {sun: [1.3, 1.08, 0.78], sky: [0.24, 0.38, 0.6], haze: [0.78, 0.6, 0.44], high: 0.55, shade: 0.35, storm: 0, night: 0},
  morning: {sun: [1.6, 1.05, 0.5], sky: [0.14, 0.36, 0.8], haze: [1.0, 0.6, 0.34], high: 0.3, shade: 0.45, storm: 0, night: 0},
  clear: {sun: [1.5, 1.35, 1.05], sky: [0.05, 0.27, 0.95], haze: [0.42, 0.66, 0.95], high: 0.65, shade: 1, storm: 0, night: 0},
  storm: {sun: [0.85, 0.95, 1.15], sky: [0.06, 0.09, 0.19], haze: [0.19, 0.26, 0.36], high: 0.5, shade: 0.8, storm: 1, night: 0},
  dusk: {sun: [1.55, 0.65, 0.34], sky: [0.11, 0.09, 0.4], haze: [0.72, 0.27, 0.2], high: 0.22, shade: 0.55, storm: 0.25, night: 0},
  night: {sun: [0.55, 0.75, 1.45], sky: [0.035, 0.07, 0.3], haze: [0.06, 0.1, 0.27], high: 0.5, shade: 0.4, storm: 0, night: 1},
  cold: {sun: [1.15, 1.02, 0.9], sky: [0.16, 0.36, 0.72], haze: [0.5, 0.62, 0.82], high: 0.3, shade: 0.5, storm: 0, night: 0},
  sunrise: {sun: [2.1, 1.0, 0.38], sky: [0.12, 0.22, 0.62], haze: [0.82, 0.38, 0.27], high: 0.1, shade: 0.2, storm: 0, night: 0},
};

// Each shot of the song has a view of its own: [until, view, land, what else]. `angle`: which way from the fire's source
const PARTS = [
  [6.3, "title", 0, {mood: "beige"}],
  [13.4, "road", 0, {reach: 20, mood: "beige"}],
  [20.1, "boat", 1, {angle: -1.3, reach: 30, mood: "morning"}],
  [29.3, "compass", 0, {reach: 16, mood: "morning"}],
  [40.1, "event", 0, {event: 0}],
  [46.4, "wide", 2, {source: [0, 0], reach: 16, mood: "storm"}],
  [51.7, "side", 2, {angle: 2.4, reach: 24, mood: "storm", guest: "crow"}],
  [56.3, "under", 0, {source: [2, -6], reach: 15, mood: "clear"}],
  [63.4, "ride", 0, {angle: -0.9, reach: 34, side: 1, mood: "dusk", guest: "moth"}],
  [70.1, "shoe", 3, {reach: 22, mood: "beige", guest: "shoe"}],
  [76.7, "up", 0, {source: [8, -14], reach: 17, mood: "clear"}],
  [87.9, "event", 0, {event: 1}],
  [96.7, "compass", 1, {reach: 26, mood: "dusk", below: true}],
  [103.9, "vista", 0, {source: FALLS, reach: 46, mood: "clear", guest: "moth"}],
  [111.8, "side", 3, {angle: -2.5, reach: 30, mood: "dusk", guest: "crow"}],
  [119.1, "sunk", 2, {reach: 20, mood: "night"}],
  [126.3, "facing", 3, {angle: 1.2, reach: 26, side: -1, mood: "night"}],
  [134.2, "vista", 0, {source: FALLS, reach: 70, mood: "morning", close: true, guest: "crow"}],
  [139.6, "bridge", 0, {reach: 34, mood: "beige"}],
  [141.3, "ride", 1, {angle: -0.6, reach: 36, side: 1, mood: "storm"}],
  [153.4, "event", 2, {event: 2}],
  [159.9, "compass", 0, {reach: 30, mood: "dusk", guest: "crow"}],
  [167.0, "wide", 0, {source: [0, 8], reach: 34, mood: "dusk", guest: "moth"}],
  [172.4, "corner", 0, {mood: "beige"}],
  [999, "morning", 0, {mood: "sunrise"}],
];

export function buildBurningmap({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 48, glow: 0.55, glowRadius: 0.45, glowFrom: 0.9, contrast: 0.22, background: 0x8899aa});
  const {scene, camera, isTall} = stage;
  const shared = buildShared();
  const ink = buildInk(random);
  const paper = buildPaper(shared);
  const earth = buildEarth(shared);
  const grass = buildGrass(shared, random);
  const trees = buildTrees(shared, random);
  const flames = buildFlames(shared, random);
  const smoke = buildSmoke(shared, random);
  const sparks = buildSparkRain(shared, random);
  const flakes = buildFlakes(shared, random, buildScraps(random));
  const compass = buildCompass(random);
  const peaks = buildPeaks(random);
  const ropes = buildRopes(random);
  const storm = buildStorm(random);
  const guests = buildGuests(random);
  // the soft shade under the rolling compass, so that it stands on the paper
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 3.6).rotateX(-PI / 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; void main() { gl_FragColor = vec4(0.06, 0.025, 0.01, 0.6 * smoothstep(1.0, 0.1, length(vUv - 0.5) * 2.0)); }"}));
  const mist = buildMist(shared, random);
  // the one glint the morning sun finds on the glass: a small star of light
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({uniforms: {much: {value: 0}}, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); seen.xy += position.xy * 6.0; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float much; varying vec2 vUv;
      void main() { vec2 c = (vUv - 0.5) * 2.0; float r = length(c);
        float star = exp(-r * 14.0) * 2.5 + exp(-abs(c.x) * 45.0 - abs(c.y) * 4.0) + exp(-abs(c.y) * 45.0 - abs(c.x) * 4.0);
        gl_FragColor = vec4(vec3(1.0, 0.85, 0.55) * star * much * smoothstep(1.0, 0.6, r), 1.0); }`}));
  // the ash the sunk compass lies in: a low grey heap, higher on one side, with cracks that still glow
  const ashShape = new THREE.PlaneGeometry(26, 26, 120, 120).rotateX(-PI / 2);
  const spots = ashShape.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, z] = [spots.getX(index), spots.getZ(index)];
    const lumps = sin(x * 2.3 + sin(z * 1.7) * 2) * sin(z * 2.9 + sin(x * 1.1) * 2) * 0.22 + sin(x * 7.1) * sin(z * 6.3) * 0.07;
    spots.setY(index, 2.1 * exp(-((x - 3.3) ** 2 + (z - 1.2) ** 2) / 4.5) + exp(-((x + 2) ** 2 + (z + 3.6) ** 2) / 5) + lumps - smooth(9, 13, hypot(x, z)) * 2);
  }
  ashShape.computeVertexNormals();
  const ashes = new THREE.Mesh(ashShape, new THREE.ShaderMaterial({uniforms: {now: shared.now, ember: shared.ember},
    vertexShader: "varying vec3 vAt, vNormal_; void main() { vAt = position; vNormal_ = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, ember; varying vec3 vAt, vNormal_;
      float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float crumb = grain(vAt.xz * 3.6) * 0.35 + grain(vAt.xz * 11.0) * 0.35 + grain(vAt.xz * 29.0) * 0.3;
        vec3 normal = normalize(vNormal_ + (vec3(grain(vAt.xz * 5.0), 0.5, grain(vAt.xz * 5.0 + 7.0)) - 0.5) * 0.9);
        vec3 colour = mix(vec3(0.07, 0.06, 0.062), vec3(0.24, 0.22, 0.21), smoothstep(0.25, 0.8, crumb));
        vec3 light = colour * (vec3(0.6, 0.62, 0.75) * max(dot(normal, normalize(vec3(-0.5, 0.55, 0.4))), 0.0) + vec3(0.7, 0.3, 0.12) * max(dot(normal, normalize(vec3(0.7, 0.4, -0.5))), 0.0) + 0.12);
        float crack = smoothstep(0.03, 0.0, abs(grain(vAt.xz * 1.1) - 0.5)) * smoothstep(0.45, 0.7, grain(vAt.xz * 0.45 + 3.0));
        light += vec3(1.0, 0.22, 0.02) * crack * (0.55 + 0.45 * sin(now * 4.0 + vAt.x * 3.0)) * (1.0 + ember);
        gl_FragColor = vec4(light, 1.0);
      }`}));
  scene.add(mist, glint, ashes);
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.6);
  const back = new THREE.DirectionalLight(0xff9a50, 1.2);                  // a rim of light on whatever flies
  const air = new THREE.HemisphereLight(0x9ac0ee, 0x6a4a28, 0.9);
  const fire = new THREE.PointLight(0xff6014, 0, 60, 1.1);
  scene.add(buildSky(shared), paper, earth, grass, trees, flames, smoke, sparks, flakes, compass.wheel, shadow, peaks.mesh, ropes.group, storm.mesh, storm.funnel,
    ...Object.values(guests.groups), sun, back, air, fire);

  // what the brass and the glass mirror: a warm sky over a darker ground
  const mirror = new THREE.Scene();
  mirror.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({side: THREE.BackSide,
    vertexShader: "varying vec3 v; void main() { v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 v; void main() { vec3 c = mix(vec3(0.25, 0.14, 0.06), vec3(1.0, 0.72, 0.42), smoothstep(-0.3, 0.05, v.y)); c = mix(c, vec3(0.25, 0.45, 0.75), smoothstep(0.1, 0.8, v.y)); c += vec3(2.0, 1.6, 1.0) * pow(max(dot(v, normalize(vec3(-0.5, 0.5, 0.6))), 0.0), 30.0); gl_FragColor = vec4(c, 1.0); }"})));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirror).texture;

  const pulse = song.buildPulse();
  const kickList = song.pickHits(song.kicks, 0.18, 0.2);
  const strongList = song.pickHits(song.kicks, 0.55, 0.4);                  // the kicks that tear a hole and throw the front forward
  const snareList = song.pickHits(song.snares, 0.18, 0.2);
  const beatNear = (second) => (second > 900 ? song.seconds : pulse.reduce((best, beat) => (Math.abs(beat.t - second) < Math.abs(best - second) ? beat.t : best), 0));
  const order = ["fold", "roads", "blank"];
  for (let place = order.length - 1; place > 0; place -= 1) {
    const other = Math.floor(random() * (place + 1));
    [order[place], order[other]] = [order[other], order[place]];
  }
  const levelAt = (second) => song.parts.findLast((part) => part.t <= second)?.level ?? song.parts[0].level;
  const shots = PARTS.map(([until, view, land, more], place) => {
    const [from, to] = [place ? beatNear(PARTS[place - 1][0]) : 0, beatNear(until)];
    const event = more.event === undefined ? undefined : order[more.event];
    // the flood needs the drawn houses to swallow
    return {...more, view, land: event === "blank" ? 2 : event ? 0 : land, from, to, event, blaze: 0.2 + clamp((levelAt((from + to) / 2) - 0.6) / 0.07) * 0.8};
  });
  const eventList = shots.filter((shot) => shot.event).map((shot) => ({name: shot.event, from: shot.from, to: shot.to}));

  // how far the fire has crept at each kick, for the storm and the drawing
  const leapt = (since, t) => kickList.reduce((sum, hit) => (hit.t <= since || hit.t > t ? sum : sum + hit.s * (1 - exp(-(t - hit.t) * 22))), 0);
  // the front thrown forward by each strong kick: a visible piece in a sixth of a second
  const jumped = (since, t) => strongList.reduce((sum, hit) => (hit.t <= since || hit.t > t ? sum : sum + hit.s * smooth(0, 0.16, t - hit.t)), 0) * 2.6;
  // the same way gone gently, for the camera, which must not jump with the edge
  const followed = (since, t) => strongList.reduce((sum, hit) => (hit.t <= since || hit.t > t ? sum : sum + hit.s * (1 - exp(-(t - hit.t) * 1.3))), 0) * 2.6;
  const snareAt = (t) => song.pulse(snareList, t, 7);
  const floorAt = (land, x, z) => landHeight(land, x, z) + max(0, relief(land, x, z));       // nothing of the land stands higher here
  const sheetAt = (x, z) => paperHeight(shared.land.value, x, z) + shared.lift.value;

  let aim = null;

  const morningFloor = (x, z) => landHeight(0, x, z) + relief(0, x, z);
  // where the camera stands at the end, for a compass at `along` on the road and the share `rise` of the shot
  function morningEye(along, rise) {
    const [x, z] = roadAt(along);
    const [fromX, fromZ] = roadAt(along - 10 - rise * 22);
    return {eye: [fromX + 2, max(floorAt(0, fromX, fromZ), morningFloor(x, z)) + 8 + rise * 3.6, fromZ + 2], at: [x, morningFloor(x, z) + 1.7, z]};
  }
  // the compass comes to rest on level ground with nothing between it and the lens
  const restAlong = Array.from({length: 120}, (_, number) => 34 + number * 0.5).reduce((best, along) => {
    const [x, z] = roadAt(along);
    const level = max(...Array.from({length: 24}, (_, number) => morningFloor(x + cos(number * 0.52) * (2 + number % 3 * 1.6), z + sin(number * 0.52) * (2 + number % 3 * 1.6)) - morningFloor(x, z)));
    const hides = max(...[0, 0.3, 0.6, 1].flatMap((rise) => {
      const {eye, at} = morningEye(along, rise);
      return Array.from({length: 24}, (_, number) => {
        const share = number / 27;
        return morningFloor(mix(eye[0], at[0], share), mix(eye[2], at[2], share)) - mix(eye[1], at[1], share) + 1.5;
      });
    }));
    const fault = max(0, level) * 3 + max(0, hides) * 4 + max(0, level + 1);
    return fault < best.fault ? {along, fault} : best;
  }, {along: 52, fault: Infinity}).along;

  // holes that burst open on the strong kicks since the shot began; `place(a, b)` gives where, from two chances
  function burst(shot, t, place, fixed = []) {
    const hits = strongList.filter((hit) => hit.t > shot.from && hit.t <= t).slice(-(HOLES - fixed.length));
    const list = [...fixed, ...hits.map((hit) => {
      const [x, z] = place(chanceOf(hit.t), chanceOf(hit.t + 7.3));
      const age = t - hit.t;
      return [x, z, (2.4 + hit.s * 3.2) * (1 - exp(-age * 18)) + age * 1.1];
    })];
    shared.holes.value.forEach((hole, number) => hole.set(...(list[number] ?? [0, 0, 0])));
  }

  function placeCompass(shot, t, x, z, ahead, roll) {
    // it hops on the beat, leans, and once in a while nearly falls and gets up again
    const beat = pulse.findLast((one) => one.t <= t) ?? {t: 0, s: 0};
    const step = clamp((t - beat.t) / 0.3);
    const hop = sin(step * PI) * (0.5 + beat.s * 1.1);
    const stumble = exp(-(((t % 7.3) - 4) ** 2) * 3);
    compass.wheel.visible = true;
    compass.wheel.scale.setScalar(1.15);
    compass.wheel.position.set(x, paperHeight(shot.land, x, z) + COMPASS_RADIUS + 0.5 + hop - stumble * 1.2, z);
    compass.wheel.rotation.set(0, 0, 0);
    compass.wheel.rotateY(atan2(-ahead[1], ahead[0]) + sin(t * 3.1) * 0.12 + stumble * 0.5);
    compass.wheel.rotateX(sin(t * 2.3) * 0.08 + stumble * 0.75);
    compass.wheel.rotateZ(-roll / COMPASS_RADIUS);
    compass.needle.visible = compass.glass.visible = true;
    compass.needle.rotation.z = roll / COMPASS_RADIUS + t * 9 + sin(t * 2.7) * 3;
    shadow.visible = true;
    shadow.position.set(x, paperHeight(shot.land, x, z) + 0.25, z);
    shadow.rotation.y = atan2(-ahead[1], ahead[0]);
  }

  function look(x, y, z, atX, atY, atZ, roll = 0, fov = 48) {
    camera.fov = fov;
    camera.position.set(x, y, z);
    camera.up.set(0, 1, 0);
    camera.lookAt(atX, atY, atZ);
    camera.rotateZ(roll);
  }

  // the two ends of the main thing as the camera sees it: `half` to each side of its middle
  function aimAcross(x, y, z, half) {
    camera.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    aim = [-1, 1].map((way) => [x + right.x * half * way, y + right.y * half * way, z + right.z * half * way]);
  }

  // the mountains of ink in a row, its middle at `middle`, running along the unit way `run`
  function setPeaks(t, state, middle, run, wide) {
    peaks.mesh.visible = true;
    peaks.set((share) => {
      const [x, z] = [middle[0] + run[0] * (share - 0.5) * wide, middle[1] + run[1] * (share - 0.5) * wide];
      return [x, sheetAt(x, z), z];
    }, (share) => song.bandAt(t, share), wide / 18);
    peaks.material.uniforms.shine.value = state.snare;
  }

  // the roads peeling off the paper: they begin in a row across `run` round `middle`
  function setRopes(shot, t, middle, run, wide) {
    ropes.group.visible = true;
    ropes.set(t, (share) => [middle[0] - run[1] * (share - 0.5) * wide, middle[1] + run[0] * (share - 0.5) * wide], run,
      sheetAt, (share) => song.bandAt(t, 0.25 + share * 0.65), smooth(-0.3, 1.2, t - shot.from));
  }

  function setGuest(shot, t, share) {
    for (const group of Object.values(guests.groups)) group.visible = false;
    if (shot.guest !== "moth" && shot.guest !== "crow") return;
    // across the picture, a little above its middle, seen broad
    camera.updateMatrixWorld();
    const axis = (column) => new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, column);
    const [right, up, backward] = [axis(0), axis(1), axis(2)];
    const group = guests.groups[shot.guest];
    group.visible = true;
    const far = shot.guest === "crow" ? 21 : 17;
    group.position.copy(camera.position).addScaledVector(backward, -far)
      .addScaledVector(right, mix(-0.55, 0.55, share) * far * (isTall ? 0.55 : 1)).addScaledVector(up, far * (0.17 + sin(t * 2.1) * 0.025));
    // turned so that the wings are seen broad: the moth climbs with its back to the camera, the crow glides past, a little from above
    const head = right.clone().multiplyScalar(shot.guest === "moth" ? 0.55 : 0.93).addScaledVector(up, shot.guest === "moth" ? 0.8 : 0.08)
      .addScaledVector(backward, shot.guest === "moth" ? 0 : 0.3).normalize();
    const top = shot.guest === "moth" ? backward.clone().addScaledVector(up, 0.25) : up.clone().multiplyScalar(0.75).addScaledVector(backward, 0.66);
    top.addScaledVector(head, -top.dot(head)).normalize();
    group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(top, head), top, head));
    group.scale.setScalar(shot.guest === "crow" ? 1.15 : 0.95);
  }

  function drawEvent(shot, t) {
    const share = (t - shot.from) / (shot.to - shot.from);
    shared.thin.value = 0.5;
    if (shot.event === "fold") {
      shared.fold.value = smooth(-0.08, 0.36, share) * (1 - smooth(0.55, 0.72, share));
      shared.bloom.value = smooth(0.58, 1, share) * 0.98;
      shared.source.value.set(0, 4);
      shared.second.value.set(-22, -30);
      shared.third.value.set(20, 36);
      shared.reach.value = 11 + smooth(0.2, 0.6, share) * 24 + smooth(0.6, 1, share) * 26 + leapt(shot.from, t) * 0.25;
      const turn = 0.35 - share * 0.75;
      const away = mix(150, 128, smooth(0, 0.5, share)) * (isTall ? 1.12 : 1);
      look(sin(turn) * away, mix(118, 132, smooth(0.5, 0.8, share)), cos(turn) * away, 0, mix(20, 6, smooth(0.55, 0.85, share)), 0);
      aimAcross(0, 8, 0, 55);
      return {mood: "beige", blaze: 0.35};
    }
    if (shot.event === "roads") {
      shared.source.value.set(0, 0);
      shared.reach.value = 12 + share * 40 + jumped(shot.from, t) * 0.35;
      shared.inkShare.value = 1 - smooth(0.05, 0.22, share) * 0.75;
      storm.mesh.visible = true;
      const spun = (t - shot.from) * 1.25 + leapt(shot.from, t) * 0.09;
      storm.set(share, spun, (x, z) => (hypot(x, z) < shared.reach.value ? landHeight(shot.land, x, z) - 0.3 : paperHeight(shot.land, x, z) - 0.5));
      const turn = 0.6 + share * 1.6;
      const away = mix(104, 92, smooth(0.15, 0.5, share)) + smooth(0.68, 0.95, share) * 26;
      look(sin(turn) * away, mix(26, 15, smooth(0.15, 0.5, share)) + smooth(0.68, 0.95, share) * 50, cos(turn) * away,
        0, mix(14, 26, smooth(0.08, 0.35, share)) - smooth(0.68, 0.95, share) * 24, 0, sin(share * PI * 2) * 0.1);
      // the compass rides round in the twister
      const fly = turn + 0.9 - share * 5;
      const radius = 24 + sin(share * 9) * 4;
      compass.wheel.visible = compass.needle.visible = compass.glass.visible = true;
      compass.wheel.position.set(sin(fly) * radius, paperHeight(shot.land, 0, 0) + COMPASS_RADIUS + sin(smooth(0.1, 0.9, share) * PI) * 22, cos(fly) * radius);
      compass.wheel.scale.setScalar(1.8);
      compass.wheel.rotation.set(sin(t * 4) * 0.3, turn, -t * 6, "YXZ");
      compass.needle.rotation.z = t * 13;
      aimAcross(0, 30, 0, 30);
      return {mood: share < 0.1 || share > 0.9 ? "dusk" : "storm", blaze: 0.8};
    }
    // the ink turns to a black flood that swallows the drawn town and runs off; then the riff draws on the white sheet with fire
    const front = share < 0.56 ? 0.13 + share * 1.35 : 0;
    shared.flood.value = front;
    shared.drained.value = share < 0.56 ? max(0, share - 0.2) * 1.55 : 0;
    shared.inkShare.value = share < 0.56 ? 1 : 0;
    shared.reach.value = -100;
    flames.visible = smoke.visible = sparks.visible = flakes.visible = false;
    const drawing = clamp((share - 0.55) / 0.43);
    shared.draws.value = drawing > 0 ? 0.14 + drawing * 0.76 + clamp(leapt(shot.from + (shot.to - shot.from) * 0.55, t) / 26, 0, 0.14) : 0;
    const edge = clamp((0.5 - 1.7 * front) * 260, -55, 62);
    const later = smooth(0.5, 0.68, share);
    const turn = -0.5 + share * 0.9;
    const away = 66 + smooth(0.56, 1, share) * 26;
    const near = [edge * 0.45 - 6, 25, 66];
    const far = [sin(turn) * away, 40 + smooth(0.56, 1, share) * 62, cos(turn) * away];
    look(mix(near[0], far[0], later), mix(near[1], far[1], later), mix(near[2], far[2], later), mix(edge * 0.6, 0, later), -4 + (1 - later) * 3, 0);
    aimAcross(mix(edge * 0.6, 0, later), 2, 0, 45);
    return {mood: share < 0.55 ? "cold" : "beige", blaze: 0};
  }

  function draw(t) {
    const shot = shots.findLast((one) => one.from <= t) ?? shots[0];
    const state = song.at(t);
    const into = t - shot.from;
    const share = into / (shot.to - shot.from);
    const speed = state.intensity > 0.6 ? 1.3 : 0.8;
    const land = shot.land;
    let mood = shot.mood;
    let blaze = shot.blaze;

    shared.now.value = t;
    shared.land.value = land;
    for (const name of ["fold", "bloom", "flood", "drained", "draws", "island", "thin", "lift", "underneath", "dawn", "thrown"]) shared[name].value = 0;
    mist.visible = glint.visible = ashes.visible = false;
    for (const hole of shared.holes.value) hole.set(0, 0, 0);
    shared.inkShare.value = land === 4 ? 0 : 1;
    shared.ink.value = ink[shot.view === "title" ? 5 : land];
    shared.ember.value = state.snare * 0.4 + state.kick * 0.9;
    compass.wheel.visible = peaks.mesh.visible = ropes.group.visible = storm.mesh.visible = storm.funnel.visible = shadow.visible = false;
    compass.wheel.scale.setScalar(1);
    flames.visible = smoke.visible = sparks.visible = flakes.visible = true;
    grass.material.uniforms.clearing.value.set(0, 0, -1);
    flames.material.uniforms.rage.value = state.kick * 0.9 + state.intensity * 0.3;
    sparks.material.uniforms.burst.value = state.snare;

    let source = shot.source ?? ROAD_FROM;
    const angle = shot.angle ?? ROAD_ANGLE;
    const smoothReach = (shot.reach ?? 20) + into * speed * 0.5 + followed(shot.from, t);
    let reach = (shot.reach ?? 20) + into * speed * 0.5 + jumped(shot.from, t);
    shared.source.value.set(...source);
    shared.second.value.set(400, 400);
    shared.third.value.set(-400, 400);
    shared.reach.value = reach;
    const ahead = [cos(angle), sin(angle)];
    const side = [-ahead[1], ahead[0]];
    const centre = [source[0] + ahead[0] * smoothReach, source[1] + ahead[1] * smoothReach];
    const at = (along, across) => [centre[0] + ahead[0] * along + side[0] * across, centre[1] + ahead[1] * along + side[1] * across];
    const far = isTall ? 1.12 : 1;
    const onPaper = (a, b) => at(7 + a * 22, (b - 0.5) * 56);          // holes ahead of the front
    let fireAt = [centre[0], paperHeight(land, ...centre) + 6, centre[1]];
    aim = [at(0, -16), at(0, 16)].map(([x, z]) => [x, paperHeight(land, x, z), z]);

    if (shot.view === "title") {
      // close on the title field, the fire coming up behind it, then back and up
      shared.source.value.set(-55, -12);
      shared.reach.value = 8 + into * 2.4 + jumped(0, t) * 0.5;
      shared.second.value.set(14, -30);
      const out = smooth(1.5, shot.to, t);
      const [x, z] = [-18, 8];
      look(x + out * 9, paperHeight(0, x, z) + mix(38, 50, out) * far, z + mix(34, 46, out) * far, x - out * 4, paperHeight(0, x, z), z + 2 - out * 4);
      aimAcross(x, paperHeight(0, x, z), z, 24);
      blaze = 0.25;
    } else if (shot.view === "road") {
      // on the road ahead, low: the fire comes down it toward the camera
      const [fireX, fireZ] = roadAt(smoothReach);
      const [camX, camZ] = roadAt(smoothReach + 27 - share * 6);
      const right = [0.553, 0.833];
      burst(shot, t, (a, b) => { const [x, z] = roadAt(smoothReach + 3 + a * 18); const off = (b < 0.5 ? -1 : 1) * (9 + chanceOf(a * 31) * 16); return [x + right[0] * off, z + right[1] * off]; });
      look(camX, paperHeight(land, camX, camZ) + 6.5 * far, camZ, fireX, paperHeight(land, fireX, fireZ) + 4.5, fireZ, sin(t * 0.8) * 0.02);
      setPeaks(t, state, roadAt(smoothReach + 6).map((value, axis) => value - right[axis] * 24), ROAD_WAY, 50);
      fireAt = [fireX, paperHeight(land, fireX, fireZ) + 5, fireZ];
      aim = [-12, 12].map((off) => [fireX + right[0] * off, paperHeight(land, fireX, fireZ), fireZ + right[1] * off]);
    } else if (shot.view === "ride") {
      // low behind the running wall of fire, going along with it
      const slide = mix(-13, 13, share) * shot.side;
      const [x, z] = at(-19, slide);
      burst(shot, t, onPaper);
      look(x, max(floorAt(land, x, z) + 7, paperHeight(land, ...centre) + 7) * far, z, ...((spot) => [spot[0], paperHeight(land, ...centre) + 3.5, spot[1]])(at(8, slide * 0.45)), sin(t * 0.9) * 0.035, 56);
      setRopes(shot, t, at(14, slide * 0.3), ahead, 44);
    } else if (shot.view === "facing") {
      // low over the paper, the wall of fire coming at the camera and lighting the drawing
      shared.thrown.value = 1;
      const slide = mix(10, -10, share);
      const [x, z] = at(21 - share * 4, slide);
      const [lookX, lookZ] = at(-5, slide * 0.3);
      burst(shot, t, (a, b) => at(2 + a * 12, (b < 0.5 ? -1 : 1) * (13 + chanceOf(a * 17) * 24)));
      look(x, paperHeight(land, x, z) + 6.5 * far, z, lookX, paperHeight(land, lookX, lookZ) + 3.5, lookZ, sin(t * 0.9) * 0.03, 56);
      setRopes(shot, t, at(-18, slide * 0.3), [-ahead[0], -ahead[1]], 40);
    } else if (shot.view === "side") {
      // beside the edge, looking along it: the sheet's thickness as it curls up and burns
      const [x, z] = at(4.5, 19 - share * 4);
      const [lookX, lookZ] = at(-1, -4);
      burst(shot, t, (a, b) => at(9 + a * 18, -6 - b * 34));
      look(x, max(paperHeight(land, x, z), floorAt(land, x, z) * 0) + 4.6, z, lookX, paperHeight(land, lookX, lookZ) + 3, lookZ);
      setPeaks(t, state, at(26, -14), side, 52);
      fireAt = [centre[0], paperHeight(land, ...centre) + 5, centre[1]];
      blaze = 0.06;                                       // small flames here: the thin black curl itself is the picture
      aim = [at(-8, 0), at(8, 0)].map(([px, pz]) => [px, paperHeight(land, px, pz), pz]);
    } else if (shot.view === "boat") {
      // over the real water, the paper ship sails before the burning shore
      const [boatX, boatZ] = at(-15, mix(-9, 9, share));
      burst(shot, t, onPaper);
      const [x, z] = at(-32 + share * 3, mix(-4, 3, share) - 6);
      look(x, 8 * far, z, boatX + ahead[0] * 6, 2.6, boatZ + ahead[1] * 6, sin(t * 0.9) * 0.02);
      setRopes(shot, t, at(15, 0), ahead, 46);
      const ship = guests.groups.ship;
      ship.position.set(boatX, 0.75 + sin(t * 2.4) * 0.22, boatZ);
      ship.rotation.set(sin(t * 2.4) * 0.07, atan2(side[0], side[1]), sin(t * 1.9) * 0.1, "YXZ");
      ship.scale.setScalar(1.35);
      aim = [-1, 1].map((way) => [boatX + side[0] * way * 6.5, 2, boatZ + side[1] * way * 6.5]);
    } else if (shot.view === "wide") {
      // from high up: holes all over the sheet, growing into one another
      const seeds = [[-30, -18], [26, -30], [38, 14], [-8, 36], [-44, 16]];
      burst(shot, t, (a, b) => [source[0] + (a - 0.5) * 96, source[1] + (b - 0.5) * 76],
        seeds.map(([x, z], number) => [source[0] + x, source[1] + z, clamp(into * 2.4 - number * 0.5 + 2.5, 0, 17)]));
      const turn = 0.4 + share * 0.6;
      const up = mix(108, 132, share) * far;
      look(source[0] + sin(turn) * up * 0.55, up * 0.85, source[1] + cos(turn) * up * 0.55, source[0], 0, source[1]);
      setPeaks(t, state, [source[0] - sin(turn) * 52, source[1] - cos(turn) * 52], [cos(turn), -sin(turn)], 84);
      fireAt = [source[0], 14, source[1]];
      aimAcross(source[0], 2, source[1], 50);
    } else if (shot.view === "under" || shot.view === "up") {
      // on the real land, the sheet high overhead as a sky of paper with holes burning open in it
      shared.lift.value = 27;
      shared.underneath.value = 1;
      const [sx, sz] = source;
      burst(shot, t, (a, b) => [sx + (a - 0.5) * 80, sz - 8 - b * 46]);
      if (shot.view === "under") {
        const [x, z] = [sx + 20 - share * 9, sz + 34 - share * 8];
        look(x, floorAt(land, x, z) + 7, z, sx - 2, sheetAt(sx, sz) * 0.55, sz - 10, sin(t * 0.5) * 0.05, 60);
        aim = [-22, 22].map((off) => [sx + off, sheetAt(sx + off, sz), sz]);
      } else {
        const turn = -0.4 + share * 0.9;
        const [x, z] = [sx + sin(turn) * 17, sz + cos(turn) * 17];
        const ground = floorAt(land, x, z) + 3.5;
        look(x, ground, z, sx - sin(turn) * 4, ground + 20, sz - cos(turn) * 4, 0, 66);
        aim = [-14, 14].map((off) => [sx + cos(turn) * off, sheetAt(sx, sz), sz - sin(turn) * off]);
      }
      fireAt = [sx, sheetAt(sx, sz) - 4, sz];
    } else if (shot.view === "vista") {
      // over the land the fire has bared: the river, its falls, woods and mountains
      shared.reach.value = shot.reach + into * 3.5 + jumped(shot.from, t);
      burst(shot, t, (a, b) => [source[0] + (a - 0.5) * 130, source[1] - 40 - b * 60]);
      const out = shot.close ? 1 - share : share;
      const [x, z] = [FALLS[0] + mix(30, 9, out), FALLS[1] + mix(48, 25, out)];
      look(x, floorAt(land, x, z) + mix(25, 10, out) * far, z, FALLS[0] - 3, -5, FALLS[1] - 4);
      fireAt = [FALLS[0], 8, FALLS[1] - 30];
      aimAcross(FALLS[0], -5, FALLS[1], 19);
    } else if (shot.view === "compass" || shot.view === "shoe") {
      // the compass rolls down the road ahead of the fire
      const middle = (shot.from + shot.to) / 2;
      const rest = (shot.reach ?? 20) + 34;                                    // where the shoe lies
      const along = shot.view === "shoe" ? rest + (t - middle) * 2.1 : smoothReach + 17 + into * 1.4;
      shared.reach.value = shot.view === "shoe" ? reach : reach + into * 1.4;
      const [x, z] = roadAt(along);
      const [nextX, nextZ] = roadAt(along + 0.5);
      const forward = [(nextX - x) / hypot(nextX - x, nextZ - z), (nextZ - z) / hypot(nextX - x, nextZ - z)];
      placeCompass(shot, t, x, z, forward, along + jumped(shot.from, t) * 0.4);
      const right = [-forward[1], forward[0]];
      // holes on the far side of the road only, so that none opens under the compass or before it
      const off = (a, b, base = [x, z]) => [base[0] + forward[0] * a + right[0] * b, base[1] + forward[1] * a + right[1] * b];
      // seen from below it stands against the sky with fire on three sides of it
      const ring = shot.below ? [[...off(-2, -12), 4.5], [...off(11, -10), 4], [...off(-13, -1), 4]] : [];
      burst(shot, t, (a, b) => off((b - 0.6) * 44, -(14 + a * 24)), ring);
      if (shot.view === "shoe") {
        const lies = off(0, 5.2, roadAt(rest));
        const eye = off(9, 14, roadAt(rest));
        // the camera turns a little after the compass, and never loses the shoe
        const spot = off(0, 2, roadAt(rest));
        look(eye[0], paperHeight(land, ...eye) + 8 * far, eye[1], mix(spot[0], x, 0.45), paperHeight(land, ...spot) + 2.8, mix(spot[1], z, 0.45));
        const shoe = guests.groups.shoe;
        shoe.position.set(lies[0], paperHeight(land, ...lies) + 0.6, lies[1]);
        // seen from its side: toe to heel runs across the picture
        const [viewX, viewZ] = [lies[0] - eye[0], lies[1] - eye[1]];
        shoe.rotation.set(0, atan2(-viewZ, viewX) + 0.25, 0.06, "YXZ");
        shoe.scale.setScalar(1.25);
      } else if (shot.below) {
        const eye = off(mix(1, 4.5, share) * far, mix(9, 8, share) * far);
        look(eye[0], paperHeight(land, ...eye) + 1.35, eye[1], x, paperHeight(land, x, z) + 5.3, z, sin(t * 0.7) * 0.05);
        blaze = 1;
        smoke.visible = false;
      } else {
        const eye = off(mix(-3, 3, share) * far, mix(11.5, 10, share) * far);
        look(eye[0], paperHeight(land, ...eye) + 5.5 * far, eye[1], x, paperHeight(land, x, z) + 3.6, z);
      }
      setPeaks(t, state, off(6, -26), forward, 56);
      fireAt = [x - forward[0] * 9 - right[0] * 6, paperHeight(land, x, z) + 5, z - forward[1] * 9 - right[1] * 6];
      aim = [-1, 1].map((way) => [x + forward[0] * COMPASS_RADIUS * 1.15 * way, compass.wheel.position.y, z + forward[1] * COMPASS_RADIUS * 1.15 * way]);
    } else if (shot.view === "sunk") {
      // half sunk in ash and very close: only the needle still moves
      const [x, z] = roadAt(46);
      const ground = paperHeight(land, x, z) + 0.6;
      shared.reach.value = 14 + into * 1.2;
      ashes.visible = true;
      ashes.position.set(x, ground, z);
      compass.wheel.visible = compass.needle.visible = compass.glass.visible = true;
      compass.wheel.scale.setScalar(1.15);
      compass.wheel.position.set(x, ground + 0.45, z);
      compass.wheel.rotation.set(-PI / 2 + 0.2, 0.55, -0.24, "YXZ");
      compass.needle.rotation.z = t * 5 + sin(t * 3.3) * 2.5 + state.kick * 1.8;
      const turn = 0.5 + share * 0.6;
      const near = mix(1.25, 0.9, smooth(0, 1, share));
      look(x + sin(turn) * 3.6 * near, ground + 7.4 * near * far, z + cos(turn) * 3.6 * near, x + 0.2, ground + 0.7, z - 0.1, 0, 44);
      flames.visible = smoke.visible = false;
      fireAt = [x - 7, ground + 3, z - 6];
      blaze = 0.55;
      aimAcross(x, ground + 1, z, 3.6);
    } else if (shot.view === "bridge") {
      // Left, Right, Day, Night: four hard cuts on the beat
      const word = Math.min(3, Math.floor(share * 4));
      mood = ["morning", "dusk", "clear", "night"][word];
      const sideway = [-17, 17, 0, 0][word];
      const [x, z] = at((28 - share * 3) * far, sideway);
      const [lookX, lookZ] = at(-4, sideway * 0.25);
      burst(shot, t, onPaper);
      look(x, paperHeight(land, x, z) + 19 * far, z, lookX, paperHeight(land, lookX, lookZ), lookZ, [0.33, -0.33, 0, 0][word]);
      setRopes(shot, t, at(3, -sideway * 1.6 || 26), side, 20);
    } else if (shot.view === "corner") {
      // the last corner of the paper, with the name of the old town, curls and goes out
      shared.source.value.set(22, -11);
      shared.island.value = mix(19, 0.5, smooth(0.35, 0.95, share));
      const out = smooth(0, 1, share);
      look(22 + 3 - out * 3, paperHeight(0, 22, -12) + (31 + out * 5) * far, -11 + (23 + out * 5) * far, 22, paperHeight(0, 22, -12), -11);
      flames.visible = shared.island.value > 1;
      flames.material.uniforms.rage.value = 0;
      blaze = 0.12;
      fireAt = [22, 6, -11];
      aimAcross(22, paperHeight(0, 22, -11), -11, shared.island.value);
    } else if (shot.view === "morning") {
      // wide real land, first light, one road, and the compass lying still without its needle
      shared.reach.value = 600;
      flames.visible = smoke.visible = sparks.visible = flakes.visible = false;
      blaze = 0;
      const [x, z] = roadAt(restAlong);
      const floor = landHeight(0, x, z) + relief(0, x, z);
      compass.wheel.visible = compass.glass.visible = true;
      compass.needle.visible = false;
      compass.wheel.position.set(x, floor + 1.7, z);
      grass.material.uniforms.clearing.value.set(x, z, 5);
      compass.wheel.rotation.set(-PI / 2 + 0.16, 0.5, 0, "YXZ");
      const rise = smooth(0, 0.7, share);
      look(...morningEye(restAlong, rise).eye, x + ROAD_WAY[0] * rise * 30, floor + rise * 4.2, z + ROAD_WAY[1] * rise * 30);
      shared.dawn.value = 1;
      mist.visible = true;
      glint.visible = true;
      glint.position.set(x - 0.9, floor + 2.6, z - 0.4);
      glint.material.uniforms.much.value = exp(-(((share - 0.74) / 0.07) ** 2)) * 1.3;
      aimAcross(x, floor + 1.7, z, COMPASS_RADIUS);
    }
    if (shot.view === "event") ({mood, blaze} = drawEvent(shot, t));
    setGuest(shot, t, share);
    if (shot.view === "boat") guests.groups.ship.visible = true;
    if (shot.view === "shoe") guests.groups.shoe.visible = true;
    guests.move(t);

    const light = MOODS[mood];
    shared.sunColour.value.setRGB(...light.sun);
    shared.skyColour.value.setRGB(...light.sky);
    shared.haze.value.setRGB(...light.haze);
    // at the end the sun comes up straight ahead, beyond the road
    if (shot.view === "morning") shared.sunWay.value.set(ROAD_WAY[0] - ROAD_WAY[1] * 0.08, 0.022 + share * 0.016, ROAD_WAY[1] + ROAD_WAY[0] * 0.08).normalize();
    else shared.sunWay.value.set(-0.5, light.high, 0.4).normalize();
    shared.shade.value = light.shade;
    shared.storm.value = light.storm;
    shared.night.value = light.night;
    shared.blaze.value = blaze * (0.85 + state.kick * 0.3);
    peaks.material.uniforms.night.value = light.night;
    smoke.visible = smoke.visible && blaze > 0.3;
    sun.color.setRGB(...light.sun);
    sun.position.copy(shared.sunWay.value).multiplyScalar(100);
    sun.intensity = 2.3 - light.night * 1.1;
    back.position.set(0.6, 0.35, -0.7).multiplyScalar(100);
    air.color.setRGB(light.sky[0] * 1.6 + 0.25, light.sky[1] * 1.3 + 0.25, light.sky[2] + 0.3);
    air.intensity = 0.9 - light.night * 0.35;
    scene.environmentIntensity = 0.8 - light.night * 0.45;
    fire.position.set(...fireAt);
    fire.intensity = blaze * (55 + state.kick * 70 + sin(t * 17) * 8);
    camera.updateMatrixWorld();
    // grass and woods lie round what is looked at; no tree stands before the lens
    const middle = [(aim[0][0] + aim[1][0]) / 2, (aim[0][2] + aim[1][2]) / 2];
    grass.material.uniforms.centre.value.set(mix(camera.position.x, middle[0], 0.75), mix(camera.position.z, middle[1], 0.75));
    trees.material.uniforms.centre.value.set(mix(camera.position.x, middle[0], 1.3), mix(camera.position.z, middle[1], 1.3));
    trees.material.uniforms.clearing.value.set(shot.view === "morning" ? compass.wheel.position.x : camera.position.x, shot.view === "morning" ? compass.wheel.position.z : camera.position.z, 5);
    stage.render(t, state.drop * 0.6 + state.kick * 0.3);
  }

  // for the checks: is the camera in the ground, the sheet or the compass, and how much of the width the main thing takes
  function check(t) {
    draw(t);
    const shot = shots.findLast((one) => one.from <= t) ?? shots[0];
    const {x, y, z} = camera.position;
    const solids = [];
    const burntAt = shared.reach.value - hypot(x - shared.source.value.x, z - shared.source.value.y);
    const floor = landHeight(shot.land, x, z) + (shared.lift.value > 1 ? 1 : smooth(1, 13, burntAt)) * relief(shot.land, x, z);
    if (y < floor + 1.0) solids.push("ground");
    if (burntAt < -7 && shared.island.value === 0 && shot.event !== "blank" && Math.abs(y - sheetAt(x, z)) < 1.2) solids.push("sheet");
    if (compass.wheel.visible && camera.position.distanceTo(compass.wheel.position) < COMPASS_RADIUS + 1.5) solids.push("compass");
    const widthFov = camera.fov;
    if (isTall) camera.fov = Math.min(95, widthFov * 1.45);
    camera.updateProjectionMatrix();
    const screen = aim.map((point) => new THREE.Vector3(...point).project(camera).x);
    camera.fov = widthFov;
    camera.updateProjectionMatrix();
    return {view: shot.event ?? shot.view, solids, wide: Math.abs(clamp(screen[1], -1, 1) - clamp(screen[0], -1, 1)) / 2};
  }

  for (const shot of shots) draw(shot.from + Math.min(1.5, (shot.to - shot.from) / 2));       // every shader made before the first frame

  return {draw, shots, eventList, check};
}
