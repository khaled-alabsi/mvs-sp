// One big robot walks over a burning battlefield and fights tanks, jets, helicopters, spider walkers, robots and soldiers. It takes one step every
// two beats, and one enemy bursts on every drum hit, so the song decides how hard the battle is. Where an extreme part starts the robot jumps, and
// its landing sends a blast wave. The models are in kit/machines.js, the fire and the missiles in kit/arsenal.js.
import * as THREE from "three";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {buildBlasts, buildDebris, buildFireballs, buildMissiles} from "../kit/arsenal.js";
import {buildEnemyRobot, buildHelicopter, buildJet, buildSoldiers, buildTank, buildWalker} from "../kit/machines.js";
import {buildMetal, buildStone} from "../kit/metal.js";
import {STRIDE, buildRobot} from "../kit/robot.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildBars, buildLight, buildSparks, buildStage} from "../kit/stage.js";

const SEEN_S = 6;            // how long before its end an enemy is there
const POOL = 12;             // machines of one kind seen at once
const SQUAD = 7;             // soldiers that fall to one hit
const SQUADS = 14;
const FLUNG_S = 1.1;         // how long a soldier flies after the hit
const BOLT_S = 0.2;
const BOLTS_A_KILL = 5;
const MISSILE_S = 0.8;
const BEAM_S = 0.42;
const TRACER_S = 0.24;
const JUMP_S = 1.0;
const JUMP_HIGH = 26;
const TOWER_GAP = 13;
const TOWER_ROWS = 28;
const STONES = 420;
const STONE_FIELD = 300;     // how deep the field of stones is before it comes again
const WRECK_GAP = 34;
const CHEST_BARS = 40;
const BACK_BARS = 9;
const FOG = 0x6e2c1a;
const SUN = ["-0.3", "0.115", "-1.0"];    // the way to the low sun, as the sky's shader reads it
const CLEAR = 30;            // no machine bursts nearer to the camera than this
const NEAREST = 15;          // a machine nearer than this would fill the picture

// What attacks: the weapon that ends it, how far ahead and how high it is then, how fast it comes, and how it burns
const KINDS = {
  soldiers: {weapon: "gun", near: 22, deep: 26, wide: 30, high: [0, 0], speed: 5, fire: 6, count: 26, colours: [0x4a4f56, 0x8a93a0]},
  tank: {weapon: "gun", near: 34, deep: 34, wide: 42, high: [0, 0], speed: 8, fire: 13, count: 34, colours: [0x93a09b, 0x2b2f36, 0x5a6068, 0x7a2418]},
  walker: {weapon: "missile", near: 32, deep: 30, wide: 40, high: [0, 0], speed: 12, fire: 12, count: 34, colours: [0x93a09b, 0x2b2f36, 0x5a6068]},
  helicopter: {weapon: "missile", near: 36, deep: 30, wide: 44, high: [22, 38], speed: 9, fire: 12, count: 30, colours: [0x93a09b, 0x2b2f36, 0x5a6068]},
  jet: {weapon: "missile", near: 40, deep: 34, wide: 50, high: [26, 48], speed: 62, fire: 12, count: 30, colours: [0x93a09b, 0x2b2f36, 0x7a2418]},
  robot: {weapon: "beam", near: 42, deep: 20, wide: 26, high: [0, 0], speed: 10, fire: 18, count: 60, colours: [0x3d3a44, 0x7a2418, 0x5a5464]},
};
const WAVES = {
  calm: ["soldiers", "tank", "helicopter", "soldiers", "walker"],
  loud: ["tank", "jet", "soldiers", "walker", "helicopter", "tank", "robot", "soldiers", "jet"],
  extreme: ["jet", "tank", "robot", "walker", "soldiers", "helicopter", "jet", "walker", "tank", "soldiers"],
};
const MIDDLE = {soldiers: 1.5, tank: 2.5, walker: 6, helicopter: 0, jet: 0, robot: 9};    // from an enemy's foot to the point that is shot at

// The places the camera cuts between: where it stands, where it looks, and how it moves in one second, all seen from the robot
const VIEWS = [
  {at: [19, 27, 36], look: [-3, 15, -42], move: [-1.6, 0.3, -1]},
  {at: [-30, 5, -52], look: [2, 17, 0], move: [1.8, 0.4, 2.2]},
  {at: [58, 13, -30], look: [0, 14, -22], move: [-1.5, 0.3, 1.4]},
  {at: [-26, 46, 46], look: [2, 6, -34], move: [2, -1, -1.5]},
  {at: [9, 3.4, -70], look: [-1, 17, 0], move: [-0.9, 0.2, 3]},
  {at: [12, 2.6, -27], look: [-1, 19, 0], move: [-1.4, 0.15, -0.8]},
  {at: [-15, 20, 27], look: [6, 17, -45], move: [1.3, 0.2, -0.6]},
  {at: [15.5, 24, 6], look: [-4, 13, -52], move: [-0.5, 0.25, 0.9]},
];

function buildSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(620, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: {t: {value: 0}, bass: {value: 0}, bolt: {value: 0}, boltAt: {value: 0}, fog: {value: new THREE.Color(FOG)}},
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t, bass, bolt, boltAt; uniform vec3 fog; varying vec3 way;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      float cloud(vec2 p) { return soft(p) * 0.5 + soft(p * 2.1 + 3.0) * 0.27 + soft(p * 4.3 + 7.0) * 0.15 + soft(p * 8.9) * 0.08; }
      void main() {
        vec3 to = normalize(way); float high = max(to.y, 0.0);
        vec2 flat_ = to.xz / (high + 0.22);
        float smoke = cloud(flat_ * 1.5 + vec2(t * 0.05, t * 0.02));
        vec3 colour = mix(vec3(0.95, 0.24, 0.05), vec3(0.24, 0.05, 0.09), smoothstep(0.0, 0.2, high));
        colour = mix(colour, vec3(0.015, 0.07, 0.1), smoothstep(0.14, 0.55, high));
        colour *= 0.35 + smoothstep(0.3, 0.75, smoke) * (0.75 + bass * 0.5);
        colour = mix(fog, colour, smoothstep(0.0, 0.09, to.y));
        float sun = distance(to, normalize(vec3(${SUN.join(", ")})));    // low behind the enemies, half hidden by smoke
        float veil = 0.45 + 0.55 * smoothstep(0.7, 0.35, cloud(vec2(to.x * 5.0 + t * 0.03, to.y * 16.0)));
        colour += (vec3(1.0, 0.62, 0.28) * smoothstep(0.1, 0.092, sun) * 1.5 + vec3(1.0, 0.34, 0.1) * (exp(-sun * 7.0) * 0.75 + exp(-sun * 2.4) * 0.22)) * veil * (0.85 + bass * 0.3);
        float turn = atan(to.x, -to.z);
        float crooked = boltAt + (soft(vec2(high * 14.0, boltAt * 9.0)) - 0.5) * 0.28 + (soft(vec2(high * 60.0, boltAt)) - 0.5) * 0.05;
        float line = exp(-abs(turn - crooked) * 260.0) + exp(-abs(turn - crooked) * 22.0) * 0.22;
        colour += vec3(0.6, 0.85, 1.0) * bolt * (line * 2.5 * step(0.0, to.y) + smoothstep(0.35, 0.8, smoke) * 0.3);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
}

function buildGround() {
  return new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {way: {value: 0}, bass: {value: 0}, step_: {value: 9}, fog: {value: new THREE.Color(FOG)}},
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float way, bass, step_; uniform vec3 fog; varying vec3 at;
      vec2 chance(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i).x, chance(i + vec2(1, 0)).x, f.x), mix(chance(i + vec2(0, 1)).x, chance(i + vec2(1, 1)).x, f.x), f.y); }
      void main() {
        float far_ = distance(at, cameraPosition);
        vec2 p = vec2(at.x, at.z - way);
        vec2 q = p * 0.055 + (soft(p * 0.12) - 0.5) * 0.7;
        vec2 cell = floor(q), in_ = fract(q); float one = 9.0, two = 9.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 side = vec2(x, y); float away = length(side + chance(cell + side) - in_);
          if (away < one) { two = one; one = away; } else if (away < two) two = away;
        }
        float gap = two - one + (soft(p * 1.3) - 0.5) * 0.05 + (soft(p * 4.1) - 0.5) * 0.03;
        float open_ = smoothstep(0.25, 0.75, soft(p * 0.045 + 7.0));                       // some cracks are wide open, others nearly shut
        float wide = 0.012 + open_ * 0.035;
        float crack = 1.0 - smoothstep(wide * 0.4, wide + far_ * 0.0005, gap);
        float heat = exp(-max(gap, 0.0) * 13.0) * (0.15 + open_ * 0.3);
        float near_ = clamp(1.0 - far_ / 140.0, 0.0, 1.0);
        vec2 e = vec2(0.12, 0.0);
        float blur = max(length(dFdx(p)), length(dFdy(p)));    // far and flat ground shows only its large shapes
        float mid_ = clamp(1.3 - blur * 1.6, 0.0, 1.0), small_ = clamp(1.2 - blur * 6.0, 0.0, 1.0);
        float tiny_ = clamp(1.2 - blur * 14.0, 0.0, 1.0);
        #define RIDGE(q) (1.0 - abs(soft(q) * 2.0 - 1.0))
        #define TURN(q) vec2((q).x * 0.8 - (q).y * 0.6, (q).x * 0.6 + (q).y * 0.8)
        #define HIGH(q) (soft((q) * 0.45) * 1.3 * mid_ + RIDGE(TURN(q) * 1.1) * 0.5 * mid_ + RIDGE((q) * 2.7 + soft((q) * 1.9) * 2.2) * 0.12 * small_ + RIDGE(TURN(q) * 8.3) * 0.055 * small_ + soft((q) * 21.0) * 0.022 * tiny_)
        float here = HIGH(p);
        vec2 slope = vec2(HIGH(p + e.xy) - here, HIGH(p + e.yx) - here) / e.x;
        float lit = clamp(0.55 - dot(slope, normalize(vec2(0.8, 0.45))) * 0.75 * (0.25 + near_ * 0.75), 0.05, 2.0);
        float hole = smoothstep(0.35, 0.0, abs(length(fract(p * 0.021 + 0.3) - 0.5) - 0.13) * 6.0);
        float wave = exp(-pow((length(at.xz) - step_ * 95.0) / 7.0, 2.0)) * exp(-step_ * 2.6);
        vec3 stone = mix(vec3(0.1, 0.066, 0.06), vec3(0.17, 0.12, 0.1), soft(p * 0.23)) * lit * (1.0 + hole * 0.7);
        stone = mix(stone, vec3(0.03, 0.022, 0.022), smoothstep(0.55, 0.8, soft(p * 0.09 + 3.0)) * 0.7);
        vec3 lava = mix(vec3(1.0, 0.2, 0.02), vec3(1.4, 0.75, 0.25), smoothstep(wide * 0.6, 0.0, gap));
        vec3 colour = stone * (1.0 - crack) + lava * crack * (0.55 + bass * 1.3 + wave * 4.0) + vec3(1.0, 0.24, 0.03) * (heat * (0.3 + bass * 0.9 + wave * 2.0) + wave * 0.2);
        float sun = distance(normalize(at - cameraPosition), normalize(vec3(${SUN.join(", ")})));    // the haze before the sun glows as the sky does
        vec3 haze = fog + vec3(1.0, 0.34, 0.1) * (exp(-sun * 7.0) * 0.75 + exp(-sun * 2.4) * 0.22) * 0.75;
        gl_FragColor = vec4(mix(colour, haze, smoothstep(90.0, 380.0, far_)), 1.0);
      }`}));
}

export function buildRobotBattle({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  const stage = buildStage(renderer, {fov: 56, glow: 0.4, glowRadius: 0.5, glowFrom: 0.68, background: FOG, tallWider: 1.18, contrast: 0.42, contactShade: 3.5});
  const {scene, camera} = stage;
  scene.fog = new THREE.Fog(FOG, 110, 380);
  const spanList = song.findExtremeSpans();
  const isExtreme = (t) => spanList.some(({from, to}) => t >= from && t < to);

  // The way of the robot: one step every two beats, so its foot comes down on the beat
  const beatList = song.beats;
  const firstGap = beatList[1] - beatList[0];
  const lastGap = beatList.at(-1) - beatList.at(-2);
  const readSteps = (t) => {
    const place = beatList.findLastIndex((beat) => beat <= t);
    if (place < 0) return (t - beatList[0]) / firstGap / 2;
    const gap = place < beatList.length - 1 ? beatList[place + 1] - beatList[place] : lastGap;
    return (place + (t - beatList[place]) / gap) / 2;
  };
  const away = (t) => readSteps(t) * STRIDE;
  const readJump = (t) => {
    const share = Math.max(0, ...spanList.filter(({from}) => from > 1).map(({from}) => (t > from - JUMP_S && t < from ? 1 - (from - t) / JUMP_S : 0)));
    return share ? 4 * share * (1 - share) * JUMP_HIGH : 0;
  };

  // The camera cuts on the beat: every 8 beats, every 4 in an extreme part, and at the landing
  const cutList = [];
  beatList.forEach((beat, place) => {
    const last = cutList.at(-1);
    if (!last || place - last.place >= (isExtreme(beat) ? 4 : 8)) cutList.push({t: last ? beat : -1, place, view: VIEWS[cutList.length % VIEWS.length]});
  });
  for (const {from} of spanList) if (from > 1) cutList.push({t: from - JUMP_S - 0.05, view: VIEWS[3]}, {t: from + 1.9, view: VIEWS[1]});
  cutList.sort((one, other) => one.t - other.t);
  const readCamera = (t, to) => {
    const cut = cutList.findLast((item) => item.t <= t) ?? cutList[0];
    const since = t - Math.max(cut.t, 0);
    const {at, move} = cut.view;
    return to.set(at[0] + move[0] * since, at[1] + move[1] * since, at[2] + move[2] * since);
  };

  // The battlefield
  const world = new THREE.Group();
  const sky = buildSky();
  const ground = buildGround();
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({opacity: 0.62}));
  shade.position.y = 0.06;
  shade.receiveShadow = true;
  scene.add(sky, ground, shade, world);
  const towers = buildBars(TOWER_ROWS * 4, {lowColour: 0x0b7f8c, midColour: 0xffb020, highColour: 0xff2a1a, step: 1.5, fullHeight: 62, fogColour: FOG, fogNear: 130, fogFar: 430, gap: 0.34, windows: 10});
  world.add(towers);

  // Stones, and burnt out tanks of an earlier battle; both come back far ahead once the robot has passed them
  const stones = new THREE.InstancedMesh(mergeVertices(new THREE.IcosahedronGeometry(1, 5).deleteAttribute("uv").deleteAttribute("normal")), buildStone(0x453a37), STONES);
  const stoneSpots = stones.geometry.attributes.position;
  const breakList = Array.from({length: 11}, () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize());
  const point = new THREE.Vector3();
  for (let place = 0; place < stoneSpots.count; place += 1) {
    point.fromBufferAttribute(stoneSpots, place);
    for (const [number, side] of breakList.entries()) point.addScaledVector(side, -Math.max(0, point.dot(side) - 0.55 - (number % 4) * 0.08));    // broken off flat
    stoneSpots.setXYZ(place, point.x, point.y, point.z);
  }
  stones.geometry.computeVertexNormals();
  stones.castShadow = true;
  stones.receiveShadow = true;
  stones.frustumCulled = false;
  world.add(stones);
  const stoneList = Array.from({length: STONES}, () => {
    const size = 0.3 + random() ** 5 * 3.4;
    const x = (random() * 2 - 1) * 80;
    return {x: size > 1 && Math.abs(x) < 9 ? x + Math.sign(x) * 12 : x, z: random() * STONE_FIELD, size, turn: random() * 6};
  });
  const burnt = buildMetal(0x231c1a, {metalness: 0.5, roughness: 0.75, plate: 2, wear: 1});
  const wreckList = Array.from({length: Math.ceil((away(song.seconds) + 260) / WRECK_GAP)}, (_, place) => {
    const {model} = buildTank();
    model.traverse((part) => { if (part.isMesh) part.material = burnt; });
    model.position.set((place % 2 ? 1 : -1) * (24 + random() * 34), -0.7, -(40 + place * WRECK_GAP + random() * 14));
    model.rotation.set((random() - 0.5) * 0.3, random() * 6, (random() - 0.5) * 0.45);
    world.add(model);
    return model;
  });
  const shapeList = Array.from({length: 256}, () => [random(), random()]);

  // The metal mirrors the burning sky
  const mirrored = new THREE.Scene();
  const mirroredSky = buildSky();
  mirroredSky.material.uniforms.bass.value = 1;
  mirrored.add(mirroredSky);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.01, 1, 1000).texture;
  scene.environmentIntensity = 1.5;
  scene.add(new THREE.HemisphereLight(0x8fb8d0, 0x7a3014, 0.8));
  const key = new THREE.DirectionalLight(0xffe0c0, 3.2);
  key.position.set(45, 80, 25);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -75, right: 75, top: 90, bottom: -60, near: 1, far: 260});
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.15;
  key.target.position.set(0, 0, -25);
  const burning = new THREE.DirectionalLight(0xff8a40, 1.3);   // from the low sun, so every edge that faces it glows
  burning.position.set(...SUN.map(Number)).multiplyScalar(100);
  const front = new THREE.DirectionalLight(0x5fd0ff, 0.9);
  front.position.set(-50, 30, 40);
  const blastLight = new THREE.PointLight(0xffa040, 0, 120, 1.1);
  scene.add(key, key.target, burning, front, blastLight);

  // The robot, with an equalizer round its chest light and another on its back
  const hero = buildRobot({hullColour: 0xc9d2dc, trimColour: 0xff7a14, darkColour: 0x2b323d, lightColour: 0x6df2ff});
  scene.add(hero.robot);
  const chest = buildBars(CHEST_BARS, {lowColour: 0x18c8ff, midColour: 0x7dfcff, highColour: 0xffffff, step: 0.24, fullHeight: 1.6, gap: 0.2});
  chest.position.set(0, 5.2, -3.3);
  const back = buildBars(BACK_BARS, {lowColour: 0x18c8ff, midColour: 0xffc030, highColour: 0xff3a1a, step: 0.42, fullHeight: 5, gap: 0.24});
  back.position.set(0, 2.9, 4.06);
  hero.torso.add(chest, back);

  // Who attacks, and when each of them bursts: more of them and heavier ones, the louder the song is
  const hitList = [...song.pickHits([...song.kicks, ...song.snares].sort((one, other) => one.t - other.t), 0.3, 0.25).filter((hit) => !isExtreme(hit.t)),
                   ...song.pickHits([...song.kicks, ...song.snares, ...song.hats].sort((one, other) => one.t - other.t), 0.17, 0.15).filter((hit) => isExtreme(hit.t))]
    .sort((one, other) => one.t - other.t);
  const turnDict = {calm: 0, loud: 0, extreme: 0};
  const buildEnemy = (kind, t, place) => {
    const {near, deep, wide, high} = KINDS[kind];
    const spot = new THREE.Vector3((((place * 0.618034) % 1) * 2 - 1) * wide, mix(high[0], high[1], random()), -(away(t) + near + ((place * 0.381966) % 1) * deep));
    const eye = new THREE.Vector3();
    for (const later of [0, 0.4, 0.8, 1.2]) {    // its smoke stays that long, and the camera may cut to it
      readCamera(t + later, eye).z -= away(t + later);
      if (spot.distanceTo(eye) < CLEAR) spot.x = eye.x - Math.sign(eye.x) * (CLEAR + random() * 14);
    }
    return {kind, t, spot, seed: random(), aim: new THREE.Vector3(spot.x, spot.y + MIDDLE[kind], spot.z)};
  };
  const enemyList = hitList.map((hit, place) => {
    const wave = isExtreme(hit.t) ? "extreme" : song.read(song.intensity, hit.t) > 0.42 ? "loud" : "calm";
    const kind = WAVES[wave][turnDict[wave]++ % WAVES[wave].length];
    return {...buildEnemy(kind, hit.t, place + 1), weapon: KINDS[kind].weapon};
  });
  // What stands near when the robot lands goes up with the wave
  const landingList = spanList.filter(({from}) => from > 1).map(({from}) => ({t: from, x: 0, z: -away(from)}));
  for (const landing of landingList) {
    ["tank", "walker", "soldiers", "tank", "soldiers", "walker", "soldiers", "tank"].forEach((kind, place) => {
      const turn = (place / 8) * Math.PI * 2 + 0.3;
      const far = 24 + random() * 22;
      const spot = new THREE.Vector3(Math.cos(turn) * far, 0, landing.z + Math.sin(turn) * far);
      enemyList.push({kind, t: landing.t + far / 120, spot, seed: random(), weapon: "blast", aim: new THREE.Vector3(spot.x, MIDDLE[kind], spot.z)});
    });
  }
  enemyList.sort((one, other) => one.t - other.t);
  // Where an enemy is at a moment: it comes nearer and is at its spot when it is hit
  const readSpot = (enemy, t, to) => {
    const left = Math.max(0, enemy.t - t);
    const {speed} = KINDS[enemy.kind];
    return to.set(enemy.spot.x + Math.sin(left * 0.9 + enemy.seed * 6) * Math.min(left, 3) * (enemy.kind === "helicopter" ? 4 : 1),
                  enemy.spot.y + (enemy.spot.y > 1 ? Math.sin(left * 1.7 + enemy.seed * 9) * Math.min(left, 1) * 2 : 0), enemy.spot.z - left * speed);
  };
  const makerDict = {tank: buildTank, jet: buildJet, helicopter: buildHelicopter, walker: buildWalker, robot: buildEnemyRobot};
  const poolDict = Object.fromEntries(Object.entries(makerDict).map(([kind, make]) => {
    const most = kind === "robot" ? 5 : POOL;
    return [kind, Array.from({length: most}, () => {
      const machine = make();
      world.add(machine.model);
      return machine;
    })];
  }));
  const soldiers = buildSoldiers(SQUAD * SQUADS);
  world.add(...soldiers.partList);

  // The robot's weapons
  const gunList = [0, 1].map((side) => enemyList.filter(({weapon}) => weapon === "gun").filter(({spot}, place, all) => (all.length > 1 ? (spot.x > 0 ? 1 : 0) === side : true)));
  const missileList = enemyList.filter(({weapon}) => weapon === "missile").map(({t, aim}, place) => {
    const launch = t - MISSILE_S;
    const side = place % 2 ? 1 : -1;
    const start = new THREE.Vector3(side * 6.8, 27 + readJump(launch), -(away(launch) + 2));
    return {t, launch, path: new THREE.CubicBezierCurve3(start, new THREE.Vector3(start.x + side * (4 + random() * 9), start.y + 9 + random() * 12, start.z - 8),
                                                         new THREE.Vector3(mix(start.x, aim.x, 0.7) + (random() - 0.5) * 20, aim.y + 9 + random() * 9, mix(start.z, aim.z, 0.72)), aim)};
  });
  const missiles = buildMissiles(missileList, {thick: 3.2});
  const blasts = buildBlasts(landingList);
  world.add(...missiles.partList, ...blasts.partList);
  const beamList = enemyList.filter(({weapon}) => weapon === "beam");
  const beam = new THREE.Group();
  for (const [wide, colour, opacity] of [[1.5, 0x18b8ff, 0.4], [0.8, 0x7df4ff, 0.8], [0.36, 0xffffff, 1]]) beam.add(new THREE.Mesh(new THREE.CylinderGeometry(wide, wide, 1, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), buildLight(colour, opacity)));
  scene.add(beam);
  const boltList = Array.from({length: 26}, () => {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1, 8).rotateX(Math.PI / 2), buildLight(0xffd890));
    scene.add(bolt);
    return bolt;
  });

  // The enemies shoot back on the high drums: a red line to the robot, and sparks where it hits
  const spot = new THREE.Vector3();
  const tracerList = song.pickHits(song.hats, 0.11, 0.1).flatMap((hit, place) => {
    const shooterList = enemyList.filter(({t}) => t > hit.t + 0.3 && t < hit.t + 3.4);
    if (!shooterList.length) return [];
    const shooter = shooterList[place % shooterList.length];
    readSpot(shooter, hit.t, spot);
    const start = new THREE.Vector3(spot.x, spot.y + MIDDLE[shooter.kind] + 0.5, spot.z);
    const end = hit.t + TRACER_S;
    return [{t: end, launch: hit.t, start, end: new THREE.Vector3((random() - 0.5) * 11, 9 + random() * 17 + readJump(end), -(away(end) + 3))}];
  });
  const tracerPool = Array.from({length: 12}, () => {
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1, 6).rotateX(Math.PI / 2), buildLight(0xff4a2a));
    world.add(line);
    return line;
  });

  // What burns
  const stepTimeList = beatList.filter((_, place) => place % 2 === 0);
  // Smoke that would stand between the camera and the robot at any time of its life is left out
  const seenFrom = new THREE.Vector3();
  const hidesRobot = ({t, x, z, size, life}) => [0.1, 0.35, 0.6, 0.85].some((share) => {
    const then = t + life * share;
    readCamera(then, seenFrom);
    const [far, side] = [z + away(then), Math.hypot(seenFrom.x, seenFrom.z)];
    const along = (x * seenFrom.x + far * seenFrom.z) / side ** 2;    // 0 at the robot, 1 at the camera
    return along > 0.05 && along < 1.1 && Math.abs(x * seenFrom.z - far * seenFrom.x) / side < size + 7 * (1 - Math.min(along, 1));
  });
  const fireballs = buildFireballs([
    ...enemyList.flatMap(({kind, t, aim}) => {
      const {fire} = KINDS[kind];
      const ball = (late, size, life) => ({t: t + late, x: aim.x + (random() - 0.5) * fire * 0.5, y: aim.y + random() * fire * 0.25, z: aim.z + (random() - 0.5) * 4, size, life, seed: random()});
      const smoke = (late, size, life) => ({...ball(late, size, life), cold: 1});
      return [ball(0, fire * (0.9 + random() * 0.3), 1), ...(fire > 10 ? [smoke(0.25, fire * 0.95, 2.6), smoke(0.45, fire * 0.7, 3)] : []),...(fire > 10 ? [ball(0.09, fire * 0.6, 1.2)] : []), ...(fire > 15 ? [ball(0.15, fire, 1.4), ball(0.24, fire * 0.7, 1.4)] : [])];
    }),
    ...landingList.flatMap(({t, z}) => Array.from({length: 14}, (_, place) => {
      const turn = (place / 14) * Math.PI * 2;
      return {t: t + 0.12 + (place % 3) * 0.06, x: Math.cos(turn) * 32, y: 4, z: z + Math.sin(turn) * 32, size: 12 + random() * 8, life: 1.3, seed: random()};
    })),
    // The burnt out tanks still burn while the robot is near
    ...wreckList.flatMap(({position}) => Array.from({length: Math.ceil(song.seconds / 0.4)}, (_, place) => place * 0.4)
      .filter((t) => position.z + away(t) > -210 && position.z + away(t) < 50)
      .flatMap((t, place) => {
        const flame = {t, x: position.x + (random() - 0.5) * 3, y: 4.4, z: position.z + (random() - 0.5) * 3, size: 3.4 + random() * 2, life: 0.95, seed: random()};
        return place % 2 ? [flame] : [flame, {...flame, y: 9, size: 8 + random() * 4, life: 3.2, seed: random(), cold: 1}];
      })),
    // Dust goes up where a foot comes down
    ...stepTimeList.flatMap((t, place) => [-1, 1].map((side) => ({t, x: (place % 2 ? 3.3 : -3.3) + side * 2.5, y: 1.5, z: -(away(t) + STRIDE / 2), size: 4.5, life: 0.9, seed: random(), cold: 0.9})))]
    .filter((event) => !event.cold || event.size < 5 || !hidesRobot(event)), {most: 150, softGround: true});
  const debrisList = Object.entries(KINDS).map(([kind, {colours, count}]) => buildDebris(
    enemyList.filter((enemy) => enemy.kind === kind).map(({t, aim}) => ({t, x: aim.x, y: aim.y, z: aim.z, count, whole: true, size: kind === "soldiers" ? 0.4 : 0.85})), random, colours, {isMetal: true}));
  const sparks = buildSparks([
    ...enemyList.flatMap(({kind, t, aim}) => [
      {t, x: aim.x, y: aim.y, z: aim.z, colour: 0xff8a2a, count: KINDS[kind].fire * 14, speed: 48, life: 1, size: 2.6},
      {t, x: aim.x, y: aim.y, z: aim.z, colour: 0xffe6a0, count: 22, speed: 14, life: 0.4, size: 9}]),
    ...tracerList.map(({t, end}) => ({t, x: end.x, y: end.y, z: end.z, colour: 0xffc060, count: 26, speed: 17, life: 0.45, size: 1.5})),
    ...stepTimeList.map((t, place) => ({t, x: place % 2 ? 3.3 : -3.3, y: 0.6, z: -(away(t) + STRIDE / 2), colour: 0xff6a20, count: 70, speed: 26, life: 0.7, size: 1.8, lift: 0.5})),
    ...landingList.map(({t, x, z}) => ({t, x, y: 2, z, colour: 0xff7a22, count: 2400, speed: 120, life: 1.8, size: 4, lift: 0.7}))], random, {drag: 2.6, fall: 15});
  const embers = buildSparks(Array.from({length: Math.ceil(song.seconds * 7)}, (_, place) => {
    const t = place / 7 - 3;
    return {t, x: (random() - 0.5) * 130, y: random() * 8, z: -(away(t) + random() * 130 - 40), colour: 0xff7a2a, count: 5, speed: 6, life: 6, size: 1.1};
  }), random, {drag: 0.5, drift: [2.5, 5, 1]});
  world.add(...debrisList, sparks, embers, fireballs);

  const target = new THREE.Vector3();
  const muzzle = new THREE.Vector3();
  const stand = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const stonePlace = new THREE.Object3D();
  const aimAt = (list, t, way) => {
    const place = list.findIndex((enemy) => enemy.t > t - 0.06);
    const next = list[place < 0 ? list.length - 1 : place];
    if (!next) return target.set(0, 14, -60);
    const before = list[place - 1];
    readSpot(next, t, target);
    target.y += MIDDLE[next.kind];
    if (before) target.lerp(spot.copy(before.aim), 1 - smooth(before.t + 0.06, Math.min(before.t + 0.5, next.t - 0.16), t));
    target.z = Math.min(target.z + way, -14);
    return target;
  };

  return {draw(t, now) {
    const way = away(t);
    const steps = readSteps(t);
    const stepAge = (steps - Math.floor(steps)) * 2 * lastGap;
    world.position.z = way;
    readCamera(t, eye);
    sky.material.uniforms.t.value = t;
    sky.material.uniforms.bass.value = now.bass;
    sky.material.uniforms.bolt.value = now.snare ** 2 * (0.35 + now.intensity);
    sky.material.uniforms.boltAt.value = (((now.beatIndex * 0.618) % 1) - 0.5) * 2.6;
    ground.material.uniforms.way.value = way;
    ground.material.uniforms.bass.value = now.bass;
    ground.material.uniforms.step_.value = stepAge;

    // 1. The equalizer towers at both sides of the field
    const first = Math.ceil(way / TOWER_GAP) - 6;
    for (let row = 0; row < TOWER_ROWS; row += 1) {
      const number = first + row;
      const sound = song.bandAt(t, 0.03 + Math.abs(number * TOWER_GAP - way) / (TOWER_ROWS * TOWER_GAP) * 0.9);
      for (let lane = 0; lane < 4; lane += 1) {
        const [one, two] = shapeList[(((number * 4 + lane) % 256) + 256) % 256];
        const outer = lane > 1 ? 1 : 0;
        towers.set(row * 4 + lane, (lane % 2 ? 1 : -1) * (84 + outer * 22 + two * 9), 0, -number * TOWER_GAP, 8, (3 + sound ** 1.25 * 62) * (0.5 + one * 0.7) * (outer ? 1.3 : 0.85), 8,
                   {turnZ: (two - 0.5) * 0.1, shine: 0.55 + sound * 0.6 + now.kick * 0.2});
      }
    }
    towers.finish();
    stoneList.forEach(({x, z, size, turn}, index) => {
      const far = z + Math.ceil((way - 90 - z) / STONE_FIELD) * STONE_FIELD;
      stonePlace.position.set(x, size * 0.15, -far);
      stonePlace.rotation.set(turn, turn * 2.3, turn * 1.7);
      const isInTheWay = size > 0.8 && Math.hypot(x - eye.x, way - far - eye.z) < 13;
      stonePlace.scale.set(size * 1.3, size * 0.8, size).multiplyScalar(isInTheWay ? 0.0001 : 1);
      stonePlace.updateMatrix();
      stones.setMatrixAt(index, stonePlace.matrix);
    });
    stones.instanceMatrix.needsUpdate = true;
    for (const wreck of wreckList) wreck.visible = wreck.position.z + way < 90 && wreck.position.z + way > -330;

    // 2. The robot walks, bends before the jump, and turns its guns to the next ones
    const up = readJump(t);
    const landing = landingList.findLast((item) => item.t <= t);
    const crouch = landing ? 3.6 * Math.exp(-(t - landing.t) * 4) : 0;
    hero.pose({steps, up, crouch, lean: up * 0.006 + now.intensity * 0.05});
    hero.robot.updateMatrixWorld(true);
    let boltNumber = 0;
    hero.armList.forEach(({gun, barrels, flash}, side) => {
      gun.lookAt(aimAt(gunList[side], t, way));
      gun.updateMatrixWorld(true);
      muzzle.set(0, 0, 9.5).applyMatrix4(gun.matrixWorld);
      barrels.rotation.z = t * 16;
      let shine = 0;
      for (const enemy of gunList[side]) {
        if (enemy.t < t - 0.05 || enemy.t > t + 1) continue;
        for (let shot = 0; shot < BOLTS_A_KILL; shot += 1) {
          const left = enemy.t - shot * 0.075 - t;
          if (left > BOLT_S - 0.05 && left < BOLT_S + 0.02) shine = 1;
          if (left <= 0 || left >= BOLT_S || boltNumber >= boltList.length) continue;
          const bolt = boltList[boltNumber];
          stand.set(enemy.aim.x + Math.sin(shot * 2.4) * 2.5 * Math.min(shot, 1), enemy.aim.y + Math.cos(shot * 2.4) * Math.min(shot, 1), enemy.aim.z + way);
          bolt.position.lerpVectors(muzzle, stand, 1 - left / BOLT_S);
          bolt.lookAt(stand);
          bolt.scale.set(1.3, 1.3, 7);
          bolt.visible = true;
          boltNumber += 1;
        }
      }
      flash.visible = shine > 0;
      flash.scale.setScalar(0.8 + ((t * 97) % 1) * 0.6);
    });
    for (; boltNumber < boltList.length; boltNumber += 1) boltList[boltNumber].visible = false;
    const ray = beamList.find((enemy) => t > enemy.t - BEAM_S && t < enemy.t + 0.12);
    beam.visible = Boolean(ray);
    if (ray) {
      stand.set(0, 5.2, -3.4).applyMatrix4(hero.torso.matrixWorld);
      readSpot(ray, t, spot);
      spot.y += MIDDLE[ray.kind];
      spot.z += way;
      const grown = smooth(ray.t - BEAM_S, ray.t - BEAM_S + 0.1, t) * (1 - smooth(ray.t + 0.02, ray.t + 0.12, t));
      beam.position.copy(stand);
      beam.lookAt(spot);
      beam.scale.set(grown * (1 + Math.sin(t * 90) * 0.18), grown * (1 + Math.sin(t * 90) * 0.18), stand.distanceTo(spot));
    }
    for (let bar = 0; bar < CHEST_BARS; bar += 1) {
      const turn = (bar / CHEST_BARS) * Math.PI * 2;
      chest.set(bar, Math.sin(turn) * 1.35, Math.cos(turn) * 1.35, 0, 0.17, 0.12 + song.bandAt(t, Math.abs((bar / CHEST_BARS) * 2 - 1)) ** 1.2 * 1.7, 0.1, {turnZ: -turn, shine: 1.2});
    }
    chest.finish();
    for (let bar = 0; bar < BACK_BARS; bar += 1) back.set(bar, (bar - (BACK_BARS - 1) / 2) * 0.66, 0, 0, 0.5, 0.42 + song.bandAt(t, 0.04 + (bar / BACK_BARS) * 0.85) * 4.8, 0.12, {shine: 1.2});
    back.finish();
    hero.light.color.set(0x6df2ff).multiplyScalar(0.7 + now.kick * 0.9);

    // 3. The enemies
    const seenList = enemyList.filter((enemy) => enemy.t > t && enemy.t < t + SEEN_S);
    for (const [kind, machineList] of Object.entries(poolDict)) {
      const list = seenList.filter((enemy) => enemy.kind === kind);
      machineList.forEach(({model, move}, place) => {
        const enemy = list[place];
        model.visible = Boolean(enemy);
        if (!enemy) return;
        readSpot(enemy, t, model.position);
        model.visible = eye.distanceTo(spot.copy(model.position).setZ(model.position.z + way)) > NEAREST;
        model.scale.setScalar(smooth(SEEN_S, SEEN_S - 0.5, enemy.t - t) * 1.15);
        move(t, enemy.seed);
      });
    }
    const squadList = enemyList.filter((enemy) => enemy.kind === "soldiers" && enemy.t > t - FLUNG_S && enemy.t < t + SEEN_S).slice(0, SQUADS);
    for (let squad = 0; squad < SQUADS; squad += 1) {
      const enemy = squadList[squad];
      if (enemy) readSpot(enemy, t, spot);
      for (let place = 0; place < SQUAD; place += 1) {
        const index = squad * SQUAD + place;
        if (!enemy) {
          soldiers.set(index, 0, -50, 0, [0, 0, 0], 0);
          continue;
        }
        const age = t - enemy.t;
        const turn = place * 2.4 + enemy.seed * 6;
        const out = place ? 2.2 + place * 0.75 : 0;
        const x = spot.x + Math.cos(turn) * out;
        const z = spot.z + Math.sin(turn) * out;
        if (age < 0) soldiers.set(index, x, Math.abs(Math.sin(t * 9 + place * 1.3)) * 0.5, z, [0.12, Math.sin(place * 5) * 0.25, Math.sin(t * 9 + place) * 0.07], 1.25, t * 9 + place * 1.3);
        else soldiers.set(index, x + Math.cos(turn) * age * (14 + place * 2), Math.max(0.2, (17 + place * 3) * age - 26 * age * age), z + Math.sin(turn) * age * 14, [age * (6 + place), age * 4, age * 7], 1.25 * (1 - smooth(FLUNG_S - 0.25, FLUNG_S, age)));
      }
    }
    soldiers.finish();
    let tracerNumber = 0;
    for (const {t: end, launch, start, end: to} of tracerList) {
      if (t < launch || t >= end || tracerNumber >= tracerPool.length) continue;
      const line = tracerPool[tracerNumber++];
      line.position.lerpVectors(start, to, (t - launch) / TRACER_S);
      line.lookAt(stand.set(to.x, to.y, to.z + way));
      line.scale.set(1, 1, 8);
      line.visible = true;
    }
    for (; tracerNumber < tracerPool.length; tracerNumber += 1) tracerPool[tracerNumber].visible = false;

    // 4. The camera
    const cut = cutList.findLast((item) => item.t <= t) ?? cutList[0];
    const {look} = cut.view;
    const blast = blasts.show(t);
    const lastHit = enemyList.findLast((enemy) => enemy.t <= t);
    const hitAge = lastHit ? t - lastHit.t : 9;
    const shake = blast.shake * 1.8 + Math.exp(-stepAge * 7) * 0.22 + Math.exp(-hitAge * 9) * 0.16;
    camera.position.set(eye.x + Math.sin(t * 61) * shake, Math.max(2, eye.y + up * 0.35 + Math.cos(t * 53) * shake), eye.z);
    const toRobot = stage.isTall ? 0.68 : 0;    // a tall picture is narrow, so the robot stands near its middle
    camera.lookAt(mix(look[0], 0, toRobot), mix(look[1], 15, toRobot) + up * 0.6, mix(look[2], 0, toRobot));
    camera.fov = 54 + now.intensity * 5 + now.drop * 8;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    blastLight.intensity = lastHit ? 230 * Math.exp(-hitAge * 7) : 0;
    if (lastHit) blastLight.position.set(lastHit.aim.x, lastHit.aim.y + 5, lastHit.aim.z + way + 6);

    // 5. The fire
    missiles.show(t);
    for (const debris of debrisList) debris.show(t);
    sparks.show(t);
    embers.show(t);
    fireballs.show(t, camera);
    stage.bloom.strength = 0.4 + blast.flash * 0.8;
    stage.render(t, now.drop * 0.7 + now.kick * 0.15);
  }};
}
