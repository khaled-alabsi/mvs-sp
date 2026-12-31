// Slow Fire Garden, danced: the ember garden is the stage, one dancer in a saffron yellow coat moves on its dark pond as slowly as the plants open, and a few
// filmed close views of the same garden stand between the drawn ones. Each slow beat sends a ring of light over the water from her feet.
import * as THREE from "three";
import {buildDancer, findMoveSize, findMoveStep, loadDances} from "../kit/dancing-dancer.js";
import {Shapes, hash} from "../kit/embergarden-plants.js";
import {SCENE_DICT} from "../kit/emberdance-scenes.js";
import {HAND_DICT} from "../kit/emberdance-hands.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildEmbergarden} from "./embergarden.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WATER = -0.5;                       // how high the pond lies, the same as in embergarden-light.js
const STAGE = {x: 0, z: 30};              // the middle of the pond
const TALL = 7.5;                         // the dancer among flowers that are ten high
const DANCERS = 9, RINGS = 7, PETALS = 8;

// The moves: the seconds of a clip in which one begins and ends, and how many slow beats of the song it lasts
const MOVE_DICT = {
  // twelve beats are four seconds there and four back, about the pace she was filmed at
  rise: {clip: "eva-rise", from: 0.1, to: 3.8, beats: 12, isBack: true},  // after 3.8 s she turns her back to us
  // the camera of this clip looks up by a fourteenth of the picture from 2.5 s on, and her shoes sink below its edge
  arms: {clip: "eva-arms", from: 0.1, to: 4.9, beats: 12, isBack: true, tall: 0.793, foot: [0.020, 0.020, 0.020, 0.017, 0.013, 0.006, -0.001, -0.017, -0.033, -0.045, -0.053]},
  // once, in slow motion, until her hand at the flower covers it; after 3.5 s of the clip one of her sleeves is gone
  cloth: {clip: "eva-cloth", from: 0.1, to: 3.4, beats: 9},
  solo: {clip: "eva-solo", from: 0.1, to: 8.4, beats: 20},                // in slow motion too: one long take for the whole solo of the guitar
};

// The filmed close views: from, to, and the clip. Each dissolves in and out like smoke
const FILM_LIST = [[90.7, 93.1, "h3-water"], [92.7, 95.3, "h3-bud"], [100.3, 103.0, "h3-hand"], [118.7, 121.8, "h3-face"]];
const FILM_EDGE = 0.45;                   // seconds of such a change

const SOLO = [105.6, 118.95], THREE_OF_HER = [121.5, 127.8], BLOSSOM = [127.8, 140.2];

const FILM_SHADER = {
  vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `uniform sampler2D film, nextFilm; uniform vec2 cell, nextCell, grid, part; uniform float between, shown, bright; varying vec2 vAt;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    vec3 read(sampler2D one, vec2 place, vec2 p) { return texture2D(one, vec2((place.x + p.x) / grid.x, 1.0 - (place.y + 1.0 - p.y) / grid.y)).rgb; }
    void main() {
      vec2 p = clamp(0.5 + (vAt - 0.5) * part, 0.004, 0.996);
      vec3 colour = mix(read(film, cell, p), read(nextFilm, nextCell, p), between) * bright;
      // the middle comes first and the edge last, in soft folds
      float way = 0.55 * length((vAt - 0.5) * vec2(1.0, 0.8)) + 0.45 * (n(vAt * 3.0) * 0.65 + n(vAt * 7.0) * 0.35), open = smoothstep(way - 0.22, way + 0.22, shown * 1.45 - 0.22);
      colour += vec3(1.0, 0.45, 0.12) * open * (1.0 - open) * 0.9;
      gl_FragColor = vec4(colour, open);
    }`,
};

export async function buildEmberdance({renderer, song, random}) {
  const dances = await loadDances("emberdance", SCENE_DICT);
  const isTall = renderer.getSize(new THREE.Vector2()).x < renderer.getSize(new THREE.Vector2()).y;
  const wideness = renderer.getSize(new THREE.Vector2()).x / renderer.getSize(new THREE.Vector2()).y;
  let garden = null, dancerList = [], water = null, fireBehind = null, fireBefore = null, blossom = null, ribbon = null, film = null, facts = {};

  // ---------- the water that answers her ----------
  function buildWaterRings() {
    const uniforms = {rings: {value: Array.from({length: RINGS}, () => new THREE.Vector4())}, time: garden.shared.time};
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(18.4, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec2 vWhere; void main() { vWhere = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec4 rings[${RINGS}]; uniform float time; varying vec2 vWhere;
        void main() {
          vec3 light = vec3(0.0);
          for (int i = 0; i < ${RINGS}; i++) {
            if (rings[i].w < 0.004) continue;
            vec2 away = vWhere - rings[i].xy; float round_ = atan(away.y, away.x);
            float off = length(away) - rings[i].z + 0.12 * sin(round_ * 9.0 + time * 1.4) + 0.07 * sin(round_ * 17.0 - time);
            light += mix(vec3(1.0, 0.72, 0.30), vec3(1.0, 0.34, 0.08), clamp(rings[i].z / 16.0, 0.0, 1.0)) * (exp(-off * off * 14.0) + 0.35 * exp(-(off + 0.7) * (off + 0.7) * 20.0) + 0.10 * exp(-off * off * 0.8)) * rings[i].w;
          }
          gl_FragColor = vec4(light * smoothstep(18.4, 14.0, length(vWhere)), 1.0);
        }`,
    }));
    mesh.position.set(STAGE.x, WATER + 0.04, STAGE.z);
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    garden.scene.add(mesh);

    return uniforms.rings.value;
  }

  const buildFire = (most, order) => {
    const shapes = new Shapes(most), mesh = new THREE.Mesh(shapes.geometry, garden.flame);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    garden.scene.add(mesh);

    return {shapes, mesh};
  };

  // One flower that lies on the water: `open` from a closed bud at 0 to a flat star at 1
  function layFlower(shapes, {x, z, wide, open, tone, turn, petals = 9}, t) {
    for (let petal = 0; petal < petals; petal += 1) {
      const way = petal / petals * 6.283 + turn + t * 0.04, lift = 1.42 - open * (petal % 2 ? 1.18 : 0.85);
      shapes.sheet(9, 4, (u, v, p) => {
        const out = u * wide * 1.7 * Math.cos(lift), half = v * wide * 0.45 * Math.sin(Math.PI * Math.min(0.96, u * 0.86 + 0.07));
        return p.set(x + Math.cos(way) * out - Math.sin(way) * half, WATER + 0.1 + u * wide * 1.7 * Math.sin(lift) + u * u * wide * 0.22, z + Math.sin(way) * out + Math.cos(way) * half);
      }, {r: tone, g: hash(petal + turn * 9), b: 0});
    }
  }

  // Where the flowers lie round her, and the slow beat of the scene on which each one opens
  const bedList = Array.from({length: 22}, (_, number) => {
    const way = number * 2.399 + 0.4, far = 4.6 + 9.2 * Math.sqrt((number + 0.5) / 22);
    return {x: STAGE.x + Math.cos(way) * far * 1.25, z: STAGE.z + Math.sin(way) * far * 0.92, wide: 0.75 + hash(number + 5) * 0.75, tone: [0.02, 0.05, 0.3, 0.62][number % 4], turn: hash(number + 8) * 6.28, wait: number};
  });

  function buildFilm() {
    const uniforms = {film: {value: null}, nextFilm: {value: null}, cell: {value: new THREE.Vector2()}, nextCell: {value: new THREE.Vector2()}, grid: {value: new THREE.Vector2(1, 1)},
                      part: {value: new THREE.Vector2(1, 1)}, between: {value: 0}, shown: {value: 0}, bright: {value: 1}};
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, depthTest: false, ...FILM_SHADER}));
    mesh.frustumCulled = false;
    garden.scene.add(mesh);

    return {mesh, uniforms};
  }
  const filmLayers = [];

  function showFilms(t) {
    for (const {mesh} of filmLayers) mesh.visible = false;
    let covers = 0;
    FILM_LIST.filter(([from, to]) => t >= from && t < to).forEach(([from, to, name], place) => {
      const clip = dances[name];
      if (!clip) return;
      const {mesh, uniforms} = filmLayers[place], shown = smooth(from, from + FILM_EDGE, t) * (1 - smooth(to - FILM_EDGE, to, t));
      const frameAt = clamp((t - from) / (to - from) * 0.92 + 0.04, 0, 1) * (clip.frames - 1), frame = Math.floor(frameAt), sheet = clip.columns * clip.rows;
      const lay = (number, picture, cell) => {
        uniforms[picture].value = clip.sheetList[Math.floor(number / sheet)];
        uniforms[cell].value.set(number % sheet % clip.columns, Math.floor(number % sheet / clip.columns));
      };
      lay(frame, "film", "cell");
      lay(Math.min(frame + 1, clip.frames - 1), "nextFilm", "nextCell");
      uniforms.between.value = frameAt - frame;
      uniforms.grid.value.set(clip.columns, clip.rows);
      // the picture fills the frame, and comes nearer by a twentieth while it stands
      const own = clip.size[0] / clip.size[1], near = 1 - 0.05 * (t - from) / (to - from);
      uniforms.part.value.set(Math.min(1, wideness / own) * near, Math.min(1, own / wideness) * near);
      uniforms.shown.value = shown;
      mesh.renderOrder = 30 + place;
      mesh.visible = true;
      covers = Math.max(covers, shown);
    });

    return covers;
  }

  // ---------- the dancer ----------
  function showDancer(number, {move, beats, x = STAGE.x, z = STAGE.z, lift = 0, metres = TALL, body = 1, glow = 1, isTurned = false, mirror = 0.8, whole = 1, order = 3}, t) {
    const own = MOVE_DICT[move], clip = dances[own.clip], dancer = dancerList[number], beat = garden.beatAt(t);
    const {high, foot} = findMoveSize(own, clip, metres), step = findMoveStep(own, beats);
    dancer.show({clip, ...step, x, z, lift, high, foot, isTurned, isSoft: true, body, rim: 0.75 * glow, mirror, whole, seed: t, eye: garden.camera.position,
                 left: [0.34, 0.46, 0.95], right: [1.35 + beat * 0.4, 0.62 + beat * 0.18, 0.22], top: [0.7, 0.5, 0.42]});
    dancer.mirrored.material.depthTest = false;                 // the pond's bed would hide her mirror image
    dancer.standing.renderOrder = order;
    dancer.outline.renderOrder = order + 0.01;

    return {clip, second: step.second, high, foot, x, z, lift, isTurned, name: own.clip};
  }

  // Sparks that hang in the air where her hands went by. `emberdance-hands.js` holds, eight times a second, the two outermost points of her outline
  function trailSparks(seen, t, {strength = 1, seconds = 1.5, pace = 1} = {}) {
    const track = HAND_DICT[seen.name];
    if (!track) return;
    const wide = seen.high * seen.clip.size[0] / seen.clip.size[1], foot = Array.isArray(seen.foot) ? seen.foot[Math.min(seen.foot.length - 1, Math.round(seen.second * 2))] : seen.foot;
    const across = V().setFromMatrixColumn(garden.camera.matrixWorld, 0).setY(0).normalize();
    for (let number = 0; number < 420; number += 1) {
      const age = hash(number + 3) * seconds, place = (seen.second - age * pace) * 8, before = clamp(Math.floor(place), 0, track.length - 1), after = Math.min(track.length - 1, before + 1);
      if (place < 0) continue;
      const side = number % 2 * 2, share = place - before;
      // no arm moves so far in an eighth of a second: the outermost point went over from the hand to her hair or her coat, and between the two nothing flew
      const jump = Math.hypot((track[after][side] - track[before][side]) * wide, (track[after][side + 1] - track[before][side + 1]) * seen.high) / seen.high;
      if (jump > 0.12) continue;
      const x = mix(track[before][side], track[after][side], share), y = mix(track[before][side + 1], track[after][side + 1], share);
      const spread = 0.10 + age * 0.42, out = ((seen.isTurned ? 1 - x : x) - 0.5) * wide + (hash(number + 11) - 0.5) * spread;
      const up = WATER + (y - foot) * seen.high + seen.lift + (hash(number + 17) - 0.5) * spread - age * age * 0.28 + Math.sin(t * 1.3 + number) * 0.05;
      const twinkle = 0.55 + 0.45 * Math.sin(t * 7 + number * 2.3);
      garden.motes.add(seen.x + across.x * out, up, seen.z + across.z * out + 0.1, -(0.035 + 0.05 * hash(number + 23)), 1.0, 0.62 + 0.25 * hash(number), 0.2, (1 - age / seconds) * strength * twinkle);
    }
  }

  // ---------- the river of light that winds round her in the solo ----------
  function drawRibbon(t) {
    ribbon.shapes.clear();
    const share = clamp((t - SOLO[0]) / (SOLO[1] - SOLO[0])), grown = smooth(0, 0.5, share), gone = smooth(0.9, 1, share);
    ribbon.mesh.visible = share > 0 && share < 1;
    if (!ribbon.mesh.visible) return;
    const toEye = garden.camera.position.clone().sub(V(STAGE.x, garden.camera.position.y, STAGE.z)).normalize();
    const pointAt = (s) => {
      const way = s * 11 - t * 0.55, far = mix(7.6, 3.6, smooth(0, 1, s)) + Math.sin(s * 9 + t * 0.7) * 0.4;
      // in front of her it stays at her waist, however high it winds behind her: it never lies over her face. It climbs on the whole way
      // round her back, since a climb only at her side looks like the corner of a box
      const high = 0.25 + s * s * 11.5 + Math.sin(s * 13 - t) * 0.25, before = smooth(-1, 0.75, Math.cos(way) * toEye.x + Math.sin(way) * toEye.z);
      return V(STAGE.x + Math.cos(way) * far, WATER + mix(high, 3.7 * Math.tanh(high / 3.7), before), STAGE.z + Math.sin(way) * far);
    };
    for (let strand = 0; strand < 2; strand += 1) {
      ribbon.shapes.sheet(90, 2, (u, v, p) => {
        // it leans outward like a scarf in the wind, and is thin enough that she stays in sight behind it
        const s = gone + u * Math.max(0.001, grown - gone), at = pointAt(clamp(s - strand * 0.045)), thick = (0.05 + 0.17 * Math.sin(Math.PI * u)) * (1 - strand * 0.4);
        const lean = 1 + v * thick * 0.16;
        return p.set(STAGE.x + (at.x - STAGE.x) * lean, at.y + v * thick, STAGE.z + (at.z - STAGE.z) * lean);
      }, {r: strand ? 0.3 : 0.02, g: 0.3 + strand * 0.4, b: 0});
    }
    ribbon.shapes.finish();
    for (let number = 0; number < 900; number += 1) {
      const s = gone + ((hash(number) + t * 0.05) % 1) * Math.max(0, grown - gone), at = pointAt(s), wide = 0.25 + hash(number + 1) * 0.8;
      garden.motes.add(at.x + (hash(number + 2) - 0.5) * wide, at.y + (hash(number + 3) - 0.5) * wide, at.z + (hash(number + 4) - 0.5) * wide, -(0.03 + 0.05 * hash(number + 5)), 1.0, 0.7, 0.28, 0.35 + 0.5 * song.bandAt(t, hash(number + 6)));
    }
  }

  // ---------- the great flower of fire whose petals each hold one of her ----------
  function drawBlossom(t) {
    blossom.shapes.clear();
    const age = t - BLOSSOM[0], open = smooth(0, 4.2, age);
    blossom.mesh.visible = age > 0 && t < BLOSSOM[1];
    if (!blossom.mesh.visible) return [];
    const beat = garden.beatAt(t), placeList = [];
    for (let row = 0; row < 3; row += 1) {
      const count = row === 0 ? PETALS : row === 1 ? 7 : 6, long = [15.5, 10.5, 6][row], lift = [mix(1.45, 0.05, open), mix(1.5, 0.42, open), mix(1.52, 0.85, open)][row];
      for (let petal = 0; petal < count; petal += 1) {
        const way = (petal + row * 0.5) / count * 6.283 + t * 0.045, wave = 1 + beat * 0.03;
        blossom.shapes.sheet(14, 7, (u, v, p) => {
          const half = v * long * 0.30 * Math.sin(Math.PI * Math.min(0.97, u * 0.9 + 0.05)), out = u * long * Math.cos(lift) * wave, up = u * long * Math.sin(lift) + (u * u * 1.5 + v * v * 0.9 * u) * (0.4 + open * 0.6);
          return p.set(STAGE.x + Math.cos(way) * out - Math.sin(way) * half, WATER + 0.15 + up * (row ? 1 : 0.75) + Math.sin(u * 5 - t * 1.1 + petal) * 0.12, STAGE.z + Math.sin(way) * out + Math.cos(way) * half);
        }, {r: [0.02, 0.24, 0.05][row], g: hash(petal + row * 20), b: 0});
        if (row === 0) placeList.push({x: STAGE.x + Math.cos(way) * long * 0.66 * Math.cos(lift), z: STAGE.z + Math.sin(way) * long * 0.66 * Math.cos(lift), number: petal});
      }
    }
    blossom.shapes.finish();
    garden.motes.add(STAGE.x, WATER + 2, STAGE.z, 9 + beat * 5, 1.0, 0.66, 0.26, 0.5 * open);
    for (let number = 0; number < 520; number += 1) {
      const rise = (hash(number) + t * 0.10) % 1, way = hash(number + 1) * 6.283 + t * 0.3 + rise * 2, far = 0.6 + rise * 7;
      garden.motes.add(STAGE.x + Math.cos(way) * far, WATER + 0.4 + rise * 12, STAGE.z + Math.sin(way) * far, -(0.05 + hash(number + 2) * 0.09), 1.0, 0.72, 0.3, (1 - rise) * open * 0.9);
    }

    return placeList;
  }

  // ---------- the camera: always slow, never cut on every beat ----------
  const near = isTall ? 0.72 : 1;       // a tall picture is narrow and high: the camera may come closer to her
  const SHOT_LIST = [
    {from: 0, eye: [[27, 6.5, 60], [11, 4.2, 53]], aim: [[-2, 5.0, 27], [-1, 4.0, 29]], fov: 42, back: 1.0, at: [80, 90.8]},
    {from: 95, eye: [[-10, 1.7, 45], [-3, 2.4, 45]], aim: [[0, 4.0, 30], [0, 3.9, 30]], fov: 44, back: isTall ? near : 0.82, at: [95, 101]},
    {from: 101, eye: [[4.5, 4.4, 40], [2, 4.9, 38.6]], aim: [[0, 4.9, 30], [0, 5.2, 30]], fov: 44, back: near, at: [102.4, 105.6]},
    {from: THREE_OF_HER[0], eye: [[-3, 2.2, 49], [3, 3.0, 46]], aim: [[0, 4.2, 28], [0, 4.4, 28]], fov: 48, back: isTall ? 1.15 : 1, at: THREE_OF_HER},
  ];

  function findCamera(t) {
    if (t >= SOLO[0] && t < THREE_OF_HER[0]) {
      // half a circle round her in one slow move, nearer in the middle of it
      const share = clamp((t - SOLO[0]) / (SOLO[1] - SOLO[0])), soft = mix(share, smooth(0, 1, share), 0.6), way = mix(-0.62, 0.66, soft), far = (16.4 - 2.4 * Math.sin(Math.PI * share)) * near;
      return {eye: V(STAGE.x + Math.sin(way) * far, 2.0 + 1.6 * share, STAGE.z + Math.cos(way) * far), aim: V(STAGE.x, 4.1, STAGE.z), fov: 46};
    }
    if (t >= BLOSSOM[0]) {
      const share = clamp((t - BLOSSOM[0]) / (BLOSSOM[1] - BLOSSOM[0])), up = smooth(0, 0.42, share), down = smooth(0.66, 1, share), way = 0.1 - share * 0.5;
      const far = mix(mix(19, 21, up), 2.6, down) * (isTall ? 1.2 : 1), high = mix(mix(4, 18, up), 5.5, down) * (isTall ? 1.2 : 1);
      return {eye: V(STAGE.x + Math.sin(way) * far, high, STAGE.z + Math.cos(way) * far), aim: V(STAGE.x, mix(mix(4, 0.5, up), 1.2, down), STAGE.z), fov: 50};
    }
    const shot = SHOT_LIST.findLast(({from}) => t >= from), share = clamp((t - shot.at[0]) / (shot.at[1] - shot.at[0])), soft = mix(share, smooth(0, 1, share), 0.5);
    const aim = V(...shot.aim[0]).lerp(V(...shot.aim[1]), soft), eye = V(...shot.eye[0]).lerp(V(...shot.eye[1]), soft);

    return {eye: eye.sub(aim).multiplyScalar(shot.back).add(aim), aim, fov: shot.fov};
  }

  // ---------- one moment ----------
  function drawDance(t) {
    const place = garden.lastBeat(t), hit = garden.pulse[place], next = garden.pulse[place + 1]?.t ?? hit.t + 0.674, beat = garden.beatAt(t);
    const count = place + clamp((t - hit.t) / Math.max(0.1, next - hit.t));
    const beatsFrom = (second) => count - garden.lastBeat(second);
    for (const dancer of dancerList) dancer.hide();
    for (const mesh of garden.hero.meshes) mesh.visible = false;           // the garden's front flower stands behind the camera, or in its way
    const covers = showFilms(t);
    facts = {view: "garden", films: covers};
    const petalList = drawBlossom(t);
    drawRibbon(t);

    // rings of light from her feet, one on each slow beat
    water.forEach((ring, number) => {
      const born = garden.pulse[place - number];
      if (!born || t < born.t) { ring.w = 0; return; }
      const age = t - born.t, isStrong = (place - number) % 4 === 0;
      ring.set(0, 0, 0.7 + age * 3.7, born.s * Math.exp(-age * 0.62) * (isStrong ? 1.15 : 0.5) * (t >= BLOSSOM[0] ? 0.5 : 1));
    });

    // the flowers round her open one after another
    fireBehind.shapes.clear();
    fireBefore.shapes.clear();
    const start = t < 95 ? 78 : t < THREE_OF_HER[0] ? 93.5 : 119;
    const eye = garden.camera.position;
    if (t < BLOSSOM[0] + 1.5) {
      for (const flower of bedList) {
        const own = beatsFrom(start) - flower.wait * 0.55, open = clamp(0.04 + smooth(0, 7, own) * 0.9 + beat * 0.05) * (1 - smooth(BLOSSOM[0], BLOSSOM[0] + 1.5, t));
        const toEye = V(eye.x - STAGE.x, 0, eye.z - STAGE.z), far = toEye.length(), along = ((flower.x - STAGE.x) * toEye.x + (flower.z - STAGE.z) * toEye.z) / far;
        const aside = Math.abs((flower.x - STAGE.x) * toEye.z - (flower.z - STAGE.z) * toEye.x) / far, isBefore = along > 0;
        // none stands between the camera and her, and one close to the camera stays small
        const wide = flower.wide * (isBefore ? smooth(1.6, 4.2, aside) * mix(1, 0.35, smooth(far - 9, far - 3, along)) : 1);
        if (wide < 0.05) continue;
        layFlower((isBefore ? fireBefore : fireBehind).shapes, {...flower, wide, open}, t);
        garden.motes.add(flower.x, WATER + 0.6, flower.z, flower.wide * (1.2 + beat), 1.0, 0.62, 0.24, 0.42 * open);
      }
    }
    fireBehind.shapes.finish();
    fireBefore.shapes.finish();

    if (covers > 0.985) return;
    if (t < 92) {
      // far off, first only an outline before the violet garden
      facts.view = "far";
      trailSparks(showDancer(0, {move: "rise", beats: beatsFrom(80), body: mix(0.16, 0.7, smooth(82, 89, t))}, t), t, {strength: 0.5});
    } else if (t < 101.6) {
      facts.view = "near";
      trailSparks(showDancer(0, {move: "cloth", beats: beatsFrom(95)}, t), t);
    } else if (t < SOLO[0]) {
      facts.view = "arms";
      trailSparks(showDancer(0, {move: "arms", beats: beatsFrom(101.6)}, t), t);
    } else if (t < THREE_OF_HER[0]) {
      facts.view = "solo";
      const beats = Math.min(MOVE_DICT.solo.beats - 0.01, (t - SOLO[0]) / (SOLO[1] - SOLO[0]) * MOVE_DICT.solo.beats);
      trailSparks(showDancer(0, {move: "solo", beats}, t), t, {strength: 1.1});
    } else if (t < BLOSSOM[0]) {
      facts.view = "three";
      [[-9.5, 24, 1], [9.5, 21, 2], [0, 31, 0]].forEach(([aside, z, late], number) => {
        const x = aside * (isTall ? 0.52 : 1), seen = showDancer(number, {move: "rise", beats: beatsFrom(THREE_OF_HER[0]) + 2 - late, x, z, isTurned: number === 1, order: 3 + number * 0.1, body: 1 - late * 0.16}, t);
        trailSparks(seen, t, {strength: 0.7});
      });
    } else {
      facts.view = "blossom";
      const here = smooth(2.2, 4.4, t - BLOSSOM[0]);              // once the petals lie down
      // the farthest first, so that a nearer one covers it
      petalList.sort((one, two) => Math.hypot(two.x - eye.x, two.z - eye.z) - Math.hypot(one.x - eye.x, one.z - eye.z)).forEach(({x, z, number}, order) => {
        showDancer(order, {move: number % 2 ? "arms" : "rise", beats: beatsFrom(BLOSSOM[0]) + number, x, z, metres: 7, lift: 0.7, mirror: 0, whole: here, isTurned: number % 4 > 1, order: 3 + order * 0.05}, t);
      });
    }
  }

  const dance = {
    // the garden asks only when one begins and how it is called
    views: [[0, 90.8, "dance far"], [90.8, 95.1, "dance breath"], [95.1, 180.01, "dance"]],
    findCamera,
    join(parts) {
      garden = parts;
      water = buildWaterRings();
      fireBehind = buildFire(9000, 2.5);
      fireBefore = buildFire(9000, 4);
      blossom = buildFire(9000, 2.6);
      ribbon = buildFire(4000, 4.5);
      filmLayers.push(buildFilm(), buildFilm());
      dancerList = Array.from({length: DANCERS}, () => {
        const group = new THREE.Group();
        group.position.y = WATER;
        garden.scene.add(group);
        const own = buildDancer(group), standing = group.children.find((mesh) => mesh.renderOrder !== 1);
        // her outline in the depth of the picture, so that no ember and no flower behind her shines through her
        const outline = new THREE.Mesh(standing.geometry, new THREE.ShaderMaterial({uniforms: standing.material.uniforms, vertexShader: standing.material.vertexShader, side: THREE.DoubleSide, colorWrite: false,
          fragmentShader: standing.material.fragmentShader.replace(/}\s*$/, "  if (seen.a < 0.6 || whole < 0.6) discard; }")}));
        outline.frustumCulled = false;
        standing.add(outline);
        return {...own, group, standing, outline, mirrored: group.children.find((mesh) => mesh.renderOrder === 1)};
      });
    },
    draw: drawDance,
  };
  const stage = buildEmbergarden({renderer, song, random, dance});

  return {draw: stage.draw, facts: () => ({...facts, moves: Object.keys(MOVE_DICT)}), check: (t) => { stage.draw(t); return facts; }};
}
