// What every dream dance shares, whatever its world is: one dancer on a mirroring ground with her outline in the depth of the picture, rings of light that run from
// her feet on each slow beat, sparks that hang where her hands went by, and filmed close views that dissolve in and out like smoke. The scene brings the world.
import * as THREE from "three";
import {keepOnCard} from "./clip-sheets.js";
import {buildDancer, findMoveSize, findMoveStep} from "./dancing-dancer.js";
import {clamp, mix, smooth} from "./song.js";

const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const RINGS = 7, SPARKS = 420;
const FILM_EDGE = 0.45;                   // seconds in which a close view comes and goes
const KEPT_FILM_SHEETS = 5;               // on the card: two close views that dissolve into each other show at most four sheets at once
const KEPT_DANCE_SHEETS = 3;              // of each dancer: the picture seen, the next one and the one before
const AFTER_DANCERS = 3.5;               // the drawing order of all outlines: dancers have 3, the flowers before them 3.6
const WIDEST_JUMP = 0.12;              // of her height, in an eighth of a second: no hand is faster
const STILL_SPARKS = 0.10;              // how bright the sparks of a hand that holds still are, beside those of one that flies

// The slow beat, every second measured one: its hits, the last hit before a moment, how strongly it still sounds, and the count of beats with its fraction
export function buildSlowBeat(song, {every = 2, first = 0} = {}) {
  const pulse = song.buildPulse().filter((_, place) => place % every === first);
  const lastBeat = (t) => { let low = 0, high = pulse.length - 1; while (low < high) { const middle = (low + high + 1) >> 1; if (pulse[middle].t <= t) low = middle; else high = middle - 1; } return low; };
  const beatAt = (t) => { const hit = pulse[lastBeat(t)]; return t < hit.t ? 0 : hit.s * Math.exp(-(t - hit.t) * 4.5); };
  const countAt = (t) => { const place = lastBeat(t), from = pulse[place].t, to = pulse[place + 1]?.t ?? from + 0.7; return place + clamp((t - from) / Math.max(0.1, to - from)); };

  return {pulse, lastBeat, beatAt, countAt};
}

const FILM_SHADER = {
  vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `uniform sampler2D film, nextFilm; uniform vec2 cell, nextCell, grid, part, heart; uniform vec3 seam, air, airLight; uniform float between, shown, bright, airy, spared; varying vec2 vAt;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    vec3 read(sampler2D one, vec2 place, vec2 p) { return texture2D(one, vec2((place.x + p.x) / grid.x, 1.0 - (place.y + 1.0 - p.y) / grid.y)).rgb; }
    void main() {
      vec2 p = clamp(heart + (vAt - 0.5) * part, 0.004, 0.996);
      vec3 colour = mix(read(film, cell, p), read(nextFilm, nextCell, p), between) * bright;
      const vec3 EYE = vec3(0.2126, 0.7152, 0.0722);
      float seen = dot(colour, EYE);
      vec3 hue = mix(air, airLight, smoothstep(0.06, 0.55, seen));
      float warm = smoothstep(0.15, 0.55, (colour.r - colour.b) / max(max(colour.r, colour.b), 0.02));
      colour = mix(colour, seen * hue / dot(hue, EYE), airy * (1.0 - warm * spared));
      // the middle comes first and the edge last, in soft folds
      float way = 0.55 * length((vAt - 0.5) * vec2(1.0, 0.8)) + 0.45 * (n(vAt * 3.0) * 0.65 + n(vAt * 7.0) * 0.35), open = smoothstep(way - 0.22, way + 0.22, shown * 1.45 - 0.22);
      colour += seam * open * (1.0 - open) * 0.9;
      gl_FragColor = vec4(colour, open);
    }`,
};

// `place`: the world's {scene, camera, motes, time, pulse, lastBeat, beatAt}; `time` is a uniform.
// `dances`: from loadDances; `moveDict`: {name: {clip, from, to, beats, isBack}}; `handDict`: from find_dance_hands.py; `filmList`: [[from, to, clip, {colour: [r, g, b], light: [r, g, b], much, spared, bright, part, heart}], ...], at most two at once;
// `part`, [0.04, 0.96] when it is left out: from which share of its clip to which the close view plays, for a clip with a fault at one end; [0.94, 0.06] plays it backwards, so that a flower filmed while it opens shuts;
// `heart`, 0 to 1 from left to right: the middle of what a tall picture shows of a wide clip, for a flower that stands beside the clip's own middle; [0.6, 0.3] follows a thing that flies off; [0.27, 0.73, 0.2, 0.6] goes softly from one thing to another between these two shares of the view;
// `spared`, 0 to 1: how far warm things, such as yellow petals and skin, keep their own colour;
// `colour` is the air of that hour in the shadows, `light` in the bright parts (the same without it), and `much`, 0 to 1, how far the close view takes them on (a blue sky between two golden views would jump).
// `water`: the height of the mirroring ground; `middle`: {x, z} of the stage; `reach`: how far the rings run; `tall`: her height in the world.
// `isGroundOpen`: the world draws no ground under the water, so what stands before the water covers her mirror image too.
// `ringColours`: [near her, far from her]; `seamColour`: the light in the smoke of a close view; `sparkColour`; `lights(beat)`: {left, right, top} on her edges.
// A near dance is filmed down to her hips only. `NEAR_BODY` goes into its move, so that her hips float where they are on the whole dancer, and `findNearView` gives the camera
// whose lower edge cuts her above the clip's own end, and in a wide picture the upper edge cuts the clip too. `turn`: the way round her in radians, from and to; `share` 0 to 1
// runs through the shot. `edge`: over so many points of the clip a scarf that leaves it goes over into air
const HIPS = 3.75, NEAR_FOV = 40;
export const NEAR_BODY = {high: 5.2, foot: -HIPS / 5.2, edge: 120};
// The same for a near dance filmed with more wall round her, as every one without a guide is (add_wall_round_dancer.py)
export const NEAR_BODY_WITH_WALL = {high: 5.7, foot: -HIPS / 5.7, edge: 40};
export function findNearView(share, {isTall, turn = [0.12, -0.12], close = 1, tallWider = 1.45}) {
  const frame = (isTall ? 7.2 : 4.8) * close * (1 - 0.06 * share), far = frame / 2 / Math.tan(NEAR_FOV / 2 * Math.PI / 180), way = turn[0] + (turn[1] - turn[0]) * share, middle = HIPS + 0.32 + frame / 2;
  return {eye: new THREE.Vector3(Math.sin(way) * far, middle - 0.3, Math.cos(way) * far), aim: new THREE.Vector3(0, middle, 0), fov: isTall ? NEAR_FOV / tallWider : NEAR_FOV};
}

// The lens of a shot, for `setFocus` of kit/stage.js. `focus`: [from, to], how far from the eye the sharp layer lies at the shot's beginning and end; without it she is sharp, who
// stands in the middle. `focusTall`: the same for a tall picture, which often shows other plants of the row. `isAimSharp`: the sharp layer lies where the camera looks (`aim`), so many
// units nearer or farther as `focus` says. `much`: how large far lights become, as a share of the picture's height. A close view that covers the picture is sharp by itself, so the lens goes with it
export function findLens({focus, focusTall = focus, isAimSharp = false, much = 0}, share, eye, covers, isTall = false, aim = null) {
  const layer = isTall ? focusTall : focus, own = layer ? mix(layer[0], layer[1], share) : 0;
  const far = isAimSharp && aim ? eye.distanceTo(aim) + own : layer ? own : Math.hypot(eye.x, eye.y - HIPS, eye.z);

  // gone before a close view is solid: the lens measures the world behind it, and would draw the dancer's outline into its picture
  return {focus: far, much: much * (1 - smooth(0, 0.6, covers))};
}

export function buildDreamStage(place, {dances, moveDict, handDict = {}, filmList = [], wideness, dancers = 1, water = 0, middle = {x: 0, z: 0}, reach = 18.4, tall = 7.5,
                                        ringColours = [[1.0, 0.72, 0.30], [1.0, 0.34, 0.08]], seamColour = [1.0, 0.45, 0.12], sparkColour = [1.0, 0.75, 0.2], rim = 0.75, isGroundOpen = false, lights}) {
  const {scene, camera, motes, time, pulse, lastBeat, beatAt} = place;

  // ---------- the ground that answers her ----------
  const ringUniforms = {rings: {value: Array.from({length: RINGS}, () => new THREE.Vector4())}, time, reach: {value: reach}, near_: {value: new THREE.Color(...ringColours[0])}, far_: {value: new THREE.Color(...ringColours[1])}};
  const ringMesh = new THREE.Mesh(new THREE.CircleGeometry(reach, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: ringUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vWhere; void main() { vWhere = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec4 rings[${RINGS}]; uniform float time, reach; uniform vec3 near_, far_; varying vec2 vWhere;
      void main() {
        vec3 light = vec3(0.0);
        for (int i = 0; i < ${RINGS}; i++) {
          if (rings[i].w < 0.004) continue;
          vec2 away = vWhere - rings[i].xy; float round_ = atan(away.y, away.x);
          float off = length(away) - rings[i].z + (0.10 * sin(round_ * 2.0 + time * 0.7 + rings[i].z * 0.4) + 0.07 * sin(round_ * 5.0 - time * 0.9 + rings[i].z) + 0.035 * sin(round_ * 13.0 + time * 1.4)) * smoothstep(1.0, 7.0, rings[i].z);   // small rings are round, and no wave is even, or a ring looks like a star with corners
          light += mix(near_, far_, clamp(rings[i].z / 16.0, 0.0, 1.0)) * (exp(-off * off * 14.0) + 0.35 * exp(-(off + 0.7) * (off + 0.7) * 20.0) + 0.10 * exp(-off * off * 0.8)) * rings[i].w;
        }
        gl_FragColor = vec4(light * smoothstep(reach, reach * 0.76, length(vWhere)), 1.0);
      }`,
  }));
  ringMesh.position.set(middle.x, water + 0.04, middle.z);
  ringMesh.renderOrder = 2;
  ringMesh.frustumCulled = false;
  scene.add(ringMesh);

  // One ring leaves her feet on each slow beat, every fourth one stronger. `x`, `z`: her place, seen from the middle of the stage.
  // `places`: [{x, z}, ...] of several dancers, who answer in turn, one beat each
  function answerWater(t, {strength = 1, x = 0, z = 0, places = [{x, z}]} = {}) {
    const now = lastBeat(t);
    ringUniforms.rings.value.forEach((ring, number) => {
      const born = pulse[now - number];
      if (!born || t < born.t) { ring.w = 0; return; }
      const age = t - born.t, isStrong = Math.floor((now - number) / places.length) % 4 === 0, place = places[(now - number) % places.length];
      ring.set(place.x, place.z, 0.7 + age * 3.7, born.s * Math.exp(-age * 0.62) * (isStrong ? 1.15 : 0.5) * strength);
    });
  }

  // ---------- the filmed close views ----------
  const filmLayers = [0, 1].map(() => {
    const uniforms = {film: {value: null}, nextFilm: {value: null}, cell: {value: new THREE.Vector2()}, nextCell: {value: new THREE.Vector2()}, grid: {value: new THREE.Vector2(1, 1)},
                      part: {value: new THREE.Vector2(1, 1)}, heart: {value: new THREE.Vector2(0.5, 0.5)}, seam: {value: new THREE.Color(...seamColour)}, between: {value: 0}, shown: {value: 0}, bright: {value: 1},
                      air: {value: new THREE.Color(1, 1, 1)}, airLight: {value: new THREE.Color(1, 1, 1)}, airy: {value: 0}, spared: {value: 0}};
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, depthTest: false, ...FILM_SHADER}));
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);

    return {mesh, uniforms};
  });

  const recentFilms = [];
  // Returns how much of the picture they cover, 0 to 1: at 1 the world behind them need not be drawn
  function showFilms(t) {
    for (const {mesh} of filmLayers) mesh.visible = false;
    let covers = 0;
    filmList.filter(([from, to]) => t >= from && t < to).forEach(([from, to, name, air], layer) => {
      const clip = dances[name];
      if (t > from + FILM_EDGE / 2 && t < to - FILM_EDGE / 2) globalThis.watchFilm?.(name);
      if (!clip) { globalThis.watchMissingClip?.(name); return; }       // left out while it is not filmed yet; check_dancer_places.mjs names it
      const {mesh, uniforms} = filmLayers[layer], shown = smooth(from, from + FILM_EDGE, t) * (1 - smooth(to - FILM_EDGE, to, t));
      const [first, last] = air?.part ?? [0.04, 0.96];
      const frameAt = clamp(mix(first, last, (t - from) / (to - from)), 0, 1) * (clip.frames - 1), frame = Math.floor(frameAt), sheet = clip.columns * clip.rows;
      const lay = (number, picture, cell) => {
        uniforms[picture].value = clip.sheetList[Math.floor(number / sheet)];
        keepOnCard(recentFilms, uniforms[picture].value, KEPT_FILM_SHEETS);
        uniforms[cell].value.set(number % sheet % clip.columns, Math.floor(number % sheet / clip.columns));
      };
      lay(frame, "film", "cell");
      lay(Math.min(frame + 1, clip.frames - 1), "nextFilm", "nextCell");
      uniforms.between.value = frameAt - frame;
      uniforms.grid.value.set(clip.columns, clip.rows);
      // the picture fills the frame, and comes nearer by a twentieth while it stands
      const own = clip.size[0] / clip.size[1], way = (t - from) / (to - from), near = 1 - 0.05 * way;
      const heart = Array.isArray(air?.heart) ? mix(air.heart[0], air.heart[1], air.heart.length > 2 ? smooth(air.heart[2], air.heart[3], way) : way * way) : air?.heart ?? 0.5;
      const {x: partWide} = uniforms.part.value.set(Math.min(1, wideness / own) * near, Math.min(1, own / wideness) * near);
      uniforms.heart.value.x = wideness < own ? clamp(heart, partWide / 2, 1 - partWide / 2) : 0.5;
      uniforms.shown.value = shown;
      uniforms.airy.value = air?.much ?? 0;
      uniforms.spared.value = air?.spared ?? 0;
      uniforms.bright.value = air?.bright ?? 1;
      if (air?.colour) { uniforms.air.value.setRGB(...air.colour); uniforms.airLight.value.setRGB(...(air.light ?? air.colour)); }
      mesh.renderOrder = 30 + layer;
      mesh.visible = true;
      covers = Math.max(covers, shown);
    });

    return covers;
  }

  // ---------- the dancer ----------
  const dancerList = Array.from({length: dancers}, () => {
    const group = new THREE.Group();
    group.position.y = water;
    scene.add(group);
    const own = buildDancer(group, {keptSheets: KEPT_DANCE_SHEETS}), standing = group.children.find((mesh) => mesh.renderOrder !== 1), mirrored = group.children.find((mesh) => mesh.renderOrder === 1);
    // her outline in the depth of the picture, so that no spark and no flower behind her shines through her. `transparent` lets it come after all dancers: written before them it cuts off
    // the hand of a dancer in front wherever that hand reaches behind the flat picture of the other one
    const outline = new THREE.Mesh(standing.geometry, new THREE.ShaderMaterial({uniforms: standing.material.uniforms, vertexShader: standing.material.vertexShader, side: THREE.DoubleSide, colorWrite: false, transparent: true,
      fragmentShader: standing.material.fragmentShader.replace(/}\s*$/, "  if (seen.a < 0.6 || whole < 0.6) discard; }")}));
    outline.frustumCulled = false;
    outline.renderOrder = AFTER_DANCERS;
    standing.add(outline);

    return {...own, group, standing, outline, mirrored};
  });

  const hideDancers = () => { for (const dancer of dancerList) dancer.hide(); };

  // The second of the clip at `moment` when a move plays once, forwards, from the beginning of its scene to the end, with the slow beats. It never starts again and never runs
  // backwards: a viewer sees both at once
  const findSceneSecond = ({from, to}, [start, end], moment) => from + (to - from) * clamp((countAt(moment) - countAt(start)) / (countAt(end) - countAt(start)));

  // `scene`: [from, to], the seconds of the song in which the move plays once. Without it `beats`, the slow beats since the move began, loops the move, which the check refuses
  // when it starts again or runs backwards before the picture changes. What it returns goes to trailSparks.
  // `order` only for a dancer who shall not be drawn by her distance: of dancers with the same order the nearer one covers the farther one
  function showDancer(number, {move, scene: seconds = null, beats = 0, x = middle.x, z = middle.z, lift = 0, metres = tall, body = 1, glow = 1, isTurned = false, mirror = 0.8, whole = 1, order = 3}, t) {
    const own = moveDict[move], clip = dances[own.clip], dancer = dancerList[number], beat = beatAt(t);
    if (!clip) { globalThis.watchMissingClip?.(own.clip); dancer.hide(); return null; }       // left out while it is not filmed yet; check_dancer_places.mjs names it
    const {high, foot} = findMoveSize(own, clip, metres), step = seconds ? {second: findSceneSecond(own, seconds, t)} : findMoveStep(own, beats);
    dancer.show({clip, ...step, isOnce: true, name: own.clip, edge: own.edge, x, z, lift, high, foot, isTurned, isSoft: true, body, rim: rim * glow, isRimMild: true, mirror, whole, seed: t, eye: camera.position, ...lights(beat, t)});
    dancer.mirrored.material.depthTest = isGroundOpen;          // the ground under the water would hide her mirror image, unless the world leaves it open there
    dancer.standing.renderOrder = order;

    // the second of the clip that was seen so many seconds ago, or null before the move began
    const secondAgo = (ago) => { if (seconds) return t - ago < seconds[0] ? null : findSceneSecond(own, seconds, t - ago); const earlier = beats - (countAt(t) - countAt(t - ago)); return earlier < 0 ? null : findMoveStep(own, earlier).second; };

    return {clip, second: step.second, secondAgo, high, foot, x, z, lift, isTurned, whole, name: own.clip};
  }

  const countAt = (moment) => { const at = lastBeat(moment), from = pulse[at].t, to = pulse[at + 1]?.t ?? from + 0.7; return at + clamp((moment - from) / Math.max(0.1, to - from)); };

  // Sparks that hang in the air where her hands went by. `handDict` holds, eight times a second, the two outermost points of her outline.
  // Each spark is born at a moment of its own and stays at that place: one that keeps its age instead flies after the hand, and the four moments a picture is made of show it as four dots
  function trailSparks(seen, t, {strength = 1, seconds = 1.5, colour = sparkColour, fall = 0.28} = {}) {
    const track = handDict[seen?.name];
    if (!track || seen.whole <= 0) return;          // sparks fade with a dancer who fades, or they hang alone in the empty place
    const wide = seen.high * seen.clip.size[0] / seen.clip.size[1];
    const across = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
    const behind = new THREE.Vector3(seen.x - camera.position.x, 0, seen.z - camera.position.z).normalize().multiplyScalar(0.12);      // behind her, or they lie as dots on her dress
    for (let number = 0; number < SPARKS; number += 1) {
      const life = t / seconds + hash(number + 3), born = number + 0.37 * (Math.floor(life) % 97), age = (life - Math.floor(life)) * seconds, second = seen.secondAgo(age);
      if (second === null) continue;
      const foot = Array.isArray(seen.foot) ? seen.foot[Math.min(seen.foot.length - 1, Math.round(second * 2))] : seen.foot;
      const spot = second * 8, before = clamp(Math.floor(spot), 0, track.length - 1), after = Math.min(track.length - 1, before + 1);
      const side = number % 2 * 2, share = clamp(spot - before);
      if (track[before][side] === null || track[after][side] === null) continue;      // that hand hangs close to her body
      // the outermost point can go over from the hand to her hair or her dress, and between the two nothing flew
      const jump = Math.hypot((track[after][side] - track[before][side]) * wide, (track[after][side + 1] - track[before][side + 1]) * seen.high) / seen.high;
      if (jump > WIDEST_JUMP) continue;
      const x = mix(track[before][side], track[after][side], share), y = mix(track[before][side + 1], track[after][side + 1], share);
      const spread = 0.10 + age * 0.42, out = ((seen.isTurned ? 1 - x : x) - 0.5) * wide + (hash(born + 11) - 0.5) * spread;
      const up = water + (y - foot) * seen.high + seen.lift + (hash(born + 17) - 0.5) * spread - age * age * fall + Math.sin(t * 1.3 + number) * 0.05;
      const twinkle = 0.55 + 0.45 * Math.sin(t * 7 + number * 2.3), tone = 0.83 + 0.33 * hash(number);
      const flown = STILL_SPARKS + (1 - STILL_SPARKS) * smooth(0.002, 0.02, jump);          // a hand that holds still would pile all its sparks into one glaring spot
      motes.add(seen.x + across.x * out + behind.x, up, seen.z + across.z * out + behind.z, -(0.035 + 0.05 * hash(number + 23)), colour[0], Math.min(1, colour[1] * tone), colour[2], (1 - age / seconds) * strength * seen.whole * twinkle * flown);
    }
  }

  return {answerWater, showFilms, hideDancers, showDancer, trailSparks, ringMesh};
}
