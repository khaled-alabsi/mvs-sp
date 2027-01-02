// A real-looking dancer cut out of a filmed clip, who stands in a 3D place: lit at the edges by its lights, mirrored in its floor, copied as often as wanted, or
// changed into a trail of light or a body of sparks. The clips come from media-vibe-studio's pack_moving_scenes.py with `cut_out`.
import * as THREE from "three";
import {keepOnCard} from "./clip-sheets.js";
import {clamp} from "./song.js";

async function loadSheet(effect, name, number) {
  const sheet = await new THREE.TextureLoader().loadAsync(new URL(`../assets/${effect}-${name}-${number}.webp`, import.meta.url).href);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.minFilter = THREE.LinearMipmapLinearFilter;      // a dancer far away is only some pixels high, and would flicker without it
  sheet.anisotropy = 4;

  return sheet;
}

// `sceneDict` is what pack_moving_scenes.py wrote: {name: {frames, fps, columns, rows, sheets, size}}. All sheets stay on the card, since a crowd shows them at once,
// unless a dancer is built with `keptSheets`
export async function loadDances(effect, sceneDict) {
  const entryList = await Promise.all(Object.entries(sceneDict).map(async ([name, scene]) =>
    [name, {...scene, sheetList: await Promise.all(Array.from({length: scene.sheets}, (_, number) => loadSheet(effect, name, number)))}]));

  return Object.fromEntries(entryList);
}

// The second of the clip that is seen `beats` beats after a move began.
//   from, to    the part of the clip that is the move
//   beats       so many beats of the song it lasts, there and back when `isBack`
//   isBack      it runs to its end and back again, for a move whose last pose is not its first
//   onBeat      for a long dance: [[beat, second of the clip], ...], the moments that shall lie on a beat (match_dance_to_song.py finds them). Between two of them the clip
//               runs evenly; its pace changes only at these moments, in which she nearly stands still, so that nobody sees it
export function findMoveTime({from, to, beats: long, isBack = false, onBeat = null}, beats) {
  const into = ((beats % long) + long) % long, share = into / long;
  if (onBeat) {
    const stopList = [[0, from], ...onBeat, [long, to]], next = Math.max(1, stopList.findIndex(([beat]) => beat > into)), [firstBeat, first] = stopList[next - 1], [lastBeat, last] = stopList[next];
    return first + (last - first) * clamp((into - firstBeat) / (lastBeat - firstBeat));
  }

  return from + (to - from) * (isBack ? 1 - Math.abs(2 * share - 1) : share);
}

// How high the clip's whole frame stands in the place and which share of it lies below her shoes, so that she is `metres` tall in every clip.
// The packer measured both; a move from a near view, which ends above her shoes, names its own `tall` (or `high`) and `foot`.
// `foot` is a list for a clip measured at every half second: she steps to the camera and away from it, and her shoes stay on the floor.
export function findMoveSize(move, clip, metres = 1.75) {
  return {high: move.high ?? metres / (move.tall ?? clip.tall ?? 0.72), foot: move.foot ?? clip.feet ?? clip.foot ?? 0.07};
}

const FEET_SECONDS = 0.5;           // of the clip, between two values of such a list; the same in find_dance_loops.py

export function findFoot(foot, second) {
  if (!Array.isArray(foot)) return foot;
  const place = clamp(second / FEET_SECONDS, 0, foot.length - 1), before = Math.floor(place), after = Math.min(before + 1, foot.length - 1);

  return foot[before] + (foot[after] - foot[before]) * (place - before);
}

const SEAM_SECONDS =0.12;           // of the clip: so long the end of a move dissolves into its beginning, about three of its frames

// The same second, and for a move that starts again from its beginning the way into it: in its last frames the ones before its first come in, so that the pose does not jump.
// Give all three to `show`.
export function findMoveStep(move, beats) {
  const second = findMoveTime(move, beats), long = move.to - move.from;
  const seam = move.isBack || move.onBeat || move.from < SEAM_SECONDS ? 0 : clamp(1 - (move.to - second) / SEAM_SECONDS, 0, 1);

  return {second, seam, seamSecond: second - long};
}

const VERTEX = "varying vec2 vAt; varying float vHigh; void main() { vAt = uv; vHigh = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const FRAGMENT = `
  uniform sampler2D film, nextFilm; uniform vec2 cell, nextCell, grid, step_; uniform float between, edge, isTurned, body, rim, ghost, sparks, fade, blur, seed, whole, solid, slices, scanHigh, scan, flash, sand, mirrors, missing, threads, mild, root;
  uniform vec3 leftLight, rightLight, topLight, ghostColour; varying vec2 vAt; varying float vHigh;
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec4 readOne(sampler2D one, vec2 place_, vec2 p) {
    vec4 colour = texture2D(one, vec2((place_.x + p.x) / grid.x, 1.0 - (place_.y + 1.0 - p.y) / grid.y), blur);
    return vec4(colour.rgb * colour.a, colour.a);
  }
  // Outside of its own frame there is nothing, so no neighbour in the sheet shines in, and a hand that leaves the clip fades out there, for a straight cut would show the frame.
  // With a wide edge a scarf goes over into air in soft waves at the sides and at the top; the lower side keeps its narrow one, for there her dress goes on
  float findInside(vec2 p) {
    float soft = step(27.0, edge);
    vec2 wave = 1.0 - soft * 0.45 * (0.5 + 0.5 * vec2(sin(p.y * 17.0 + seed * 0.7) * cos(p.y * 7.0 - seed * 0.4), sin(p.x * 15.0 - seed * 0.6) * cos(p.x * 6.0 + seed * 0.5))), wide = edge * wave;
    vec2 low = smoothstep(step_ * 2.0, step_ * vec2(wide.x, min(edge, 26.0)), p), high = smoothstep(step_ * 2.0, step_ * wide, 1.0 - p);
    return low.x * low.y * high.x * high.y;
  }
  vec4 readFrame(vec2 p) { return mix(readOne(film, cell, p), readOne(nextFilm, nextCell, p), between) * findInside(p); }
  float tuft(float along) { float spot = floor(along), way = along - spot; return mix(chance(vec2(spot, 3.0)), chance(vec2(spot + 1.0, 3.0)), way * way * (3.0 - 2.0 * way)); }
  float cover(vec2 p) { return readFrame(p).a; }
  float softCover(vec2 p) {
    return textureLod(film, vec2((cell.x + p.x) / grid.x, 1.0 - (cell.y + 1.0 - p.y) / grid.y), 4.0).a * findInside(p);
  }
  void main() {
    vec2 p = vec2(mix(vAt.x, 1.0 - vAt.x, isTurned), vAt.y);
    vec4 seen = readFrame(p);
    float side = mix(1.0, -1.0, isTurned);
    // light from a side falls on the part of the body behind which, on that side, there is nothing: a thin bright line and a soft one within it
    vec2 near_ = vec2(step_.x * 3.0 * side, 0.0), far_ = near_ * 3.0, up = vec2(0.0, step_.y * 4.0);
    float left = 0.6 * (1.0 - cover(p - near_)) + 0.4 * (1.0 - cover(p - far_)), right = 0.6 * (1.0 - cover(p + near_)) + 0.4 * (1.0 - cover(p + far_)), top = 1.0 - cover(p + up);
    vec3 grey = vec3(dot(seen.rgb, vec3(0.3, 0.59, 0.11)));
    vec3 lit = seen.rgb * body * (vec3(0.55) + 0.45 * (leftLight * (1.0 - vAt.x) + rightLight * vAt.x) * 1.6);
    vec3 cloth = mix(vec3(1.0), min((seen.rgb + 0.03) / (grey + 0.03), vec3(2.2)), 0.8);
    if (mild < 0.5) lit += (leftLight * left + rightLight * right + topLight * top * 0.7) * seen.a * rim * (0.45 + grey * 1.3);
    else {
      // the mild edge: it falls off inwards step by step and has the colour of the cloth. A line of one width in plain grey looks like a cut-out picture in 4K
      float mildLeft = 0.0, mildRight = 0.0, mildTop = 0.0;
      for (int n = 1; n <= 6; n++) { vec2 reach = near_ * 0.8 * float(n), rise = up * 0.6 * float(n); mildLeft += 1.0 - cover(p - reach); mildRight += 1.0 - cover(p + reach); mildTop += 1.0 - cover(p + rise); }
      lit += (leftLight * pow(mildLeft / 6.0, 1.6) + rightLight * pow(mildRight / 6.0, 1.6) + topLight * pow(mildTop / 6.0, 1.6) * 0.7) * cloth * seen.a * rim * (0.16 + grey * 1.4);
    }
    // a soft light that reaches further in, so that dark clothes keep the roundness of the body; the cloth's own folds show in it
    // read from a small, soft copy of the outline whose points are wider than the steps between the readings, so that no stripes show
    float wideLeft = 0.0, wideRight = 0.0;
    for (int n = 1; n <= 7; n++) { vec2 reach = near_ * (1.0 + 3.6 * float(n)); wideLeft += 1.0 - softCover(p - reach); wideRight += 1.0 - softCover(p + reach); }
    // and it takes on the colour of the cloth: a narrow leg lies in it from both sides, and red trousers would turn grey in a blue light
    lit += (leftLight * wideLeft + rightLight * wideRight + 0.25 * (leftLight.g + rightLight.b) * (wideLeft + wideRight)) / 7.0 * cloth * seen.a * rim * solid * (0.05 + sqrt(max(grey, vec3(0.0))) * 0.55) * 0.8;
    // all these lights together would burn light hair to plain white. Past a height that follows the film's own brightness they are pressed together softly, so its strands stay
    if (mild > 0.5) {
      float bright = max(dot(lit, vec3(0.3, 0.59, 0.11)), 0.0001), most = seen.a * 0.26 + grey.r * 0.72, calm = most * 0.55;
      if (bright > calm) lit *= (calm + (most - calm) * (1.0 - exp((calm - bright) / max(most - calm, 0.0001)))) / bright;
    }

    // a copy made of light: its edge shines, its inside is thin
    float edge = seen.a * clamp(left + right + top * 0.5, 0.0, 1.0);
    lit += ghostColour * ghost * (edge * 0.9 + seen.a * 0.13 + grey * 0.35);

    // sparks sit on the edge and a little inside, each comes and goes by itself
    if (sparks > 0.001) {
      vec2 field = p / step_ / 7.0, spot = floor(field);
      float one = chance(spot), beatHere = fract(one * 7.0 + seed * (0.6 + one)), shape = smoothstep(0.42, 0.05, length(fract(field) - 0.5 - 0.25 * (vec2(chance(spot + 3.1), chance(spot + 7.7)) - 0.5)));
      float wanted = clamp(edge * 1.6 + seen.a * 0.10, 0.0, 1.0);
      lit += mix(leftLight, rightLight, one) * shape * step(1.0 - wanted, one) * (1.0 - beatHere) * 5.0 * sparks;
    }

    // a body cut into thin level lines of laser light that climb; each line bends a little with the folds of the cloth, so the body stays round
    if (slices > 0.001) {
      float line = p.y / step_.y / 10.0 - seed * 0.8 + grey.r * 1.3, near = abs(fract(line) - 0.5), fine = fwidth(line);
      // the shadows of the face and of the folds stay dark in the lines, whatever the clothes are made of
      float shape = smoothstep(0.10, 0.75, grey.r), thick = 0.05 + 0.13 * shape;
      lit += mix(leftLight, rightLight, 0.5 + 0.5 * sin(floor(line) * 1.7)) * smoothstep(thick + fine, thick - fine, near) * seen.a * (0.12 + shape * 1.25 + edge * 0.7) * slices * 1.4;
    }
    // one laser line that runs round the body at a height
    if (scan > 0.001) {
      float off = (p.y - scanHigh + (grey.r - 0.3) * 0.012) / step_.y;
      lit += ghostColour * seen.a * scan * (exp(-off * off * 0.10) * 2.4 + exp(-abs(off) * 0.05) * 0.22);
    }
    // a body of falling sand: grains that run down it and keep its shape, and thin threads of sand that fall from the arms and the clothes
    if (sand > 0.001) {
      vec2 field = p / step_ / vec2(2.6, 3.4); float lane = floor(field.x), speed = 9.0 + 9.0 * chance(vec2(lane, 4.0));
      field.y += seed * speed; float one = chance(vec2(lane, floor(field.y)));
      float grainHere = smoothstep(0.62, 0.15, length(fract(field) - 0.5)) * step(0.22, one) * (0.45 + 0.75 * one), shape = 0.16 + smoothstep(0.05, 0.75, grey.r) * 0.95;
      float above = 0.0;
      for (int n = 1; n <= 6; n++) above += cover(p + vec2(0.0, step_.y * float(n) * 26.0)) * (1.0 - float(n) / 7.0);
      float thread = step(0.80, chance(vec2(floor(p.x / step_.x / 3.0), 9.0))) * smoothstep(0.35, 0.9, chance(vec2(floor(p.x / step_.x / 3.0), floor(p.y / step_.y / 14.0 + seed * 11.0))));
      lit += topLight * sand * (grainHere * seen.a * (shape * 1.5 + edge * 0.6) + thread * above * 0.16 * (1.0 - seen.a));
    }
    // a body of small mirrors: each one catches the light by itself, and a share of them has come off
    if (mirrors > 0.001) {
      vec2 field = p / step_ / 11.0, spot = floor(field), inTile = abs(fract(field) - 0.5);
      float one = chance(spot + 1.7), turned = fract(one * 5.0 + seed * (0.12 + 0.22 * one)), glint = pow(1.0 - abs(turned * 2.0 - 1.0), 7.0);
      vec4 there = readFrame((spot + 0.5) * step_ * 11.0); float tile = smoothstep(0.46, 0.40, max(inTile.x, inTile.y)) * step(missing, chance(spot + 9.3)) * there.a, shape = dot(there.rgb, vec3(0.3, 0.59, 0.11));
      vec3 image = mix(leftLight, rightLight, fract(one * 3.0 + p.y * 1.3)) * (0.10 + 0.55 * smoothstep(0.04, 0.7, shape));
      lit += (image + topLight * glint * 3.2) * tile * mirrors;
    }
    // a body of silk threads that hang down it in waves, and loose ones that the wind carries off to the side of the right light
    if (threads > 0.001) {
      float wave = sin(p.y * 21.0 + seed * 1.3) * 0.010 + sin(p.y * 8.0 - seed * 0.8 + p.x * 9.0) * 0.016, line = (p.x + wave) / step_.x / 6.5 + grey.r * 2.2, near = abs(fract(line) - 0.5), fine = fwidth(line);
      float shape = smoothstep(0.05, 0.75, grey.r), thick = 0.10 + 0.16 * shape;
      lit += mix(leftLight, rightLight, chance(vec2(floor(line), 5.0))) * smoothstep(thick + fine, thick - fine, near) * seen.a * (0.16 + shape * 1.20 + edge * 0.5) * threads;
      float blown = 0.0, height = p.y + sin(p.x * 15.0 - seed * 2.6) * 0.012 + sin(p.x * 34.0 - seed * 3.7 + p.y * 40.0) * 0.004, lane = floor(height / step_.y / 9.0);
      for (int n = 1; n <= 9; n++) blown = max(blown, cover(p - vec2(step_.x * side * float(n) * 22.0, step_.y * float(n) * 3.0)) * (1.0 - float(n) / 10.0));
      float loose = step(0.55, chance(vec2(lane, 2.0))) * smoothstep(0.34, 0.12, abs(fract(height / step_.y / 9.0) - 0.5));
      lit += mix(leftLight, rightLight, chance(vec2(lane, 8.0))) * loose * blown * (1.0 - seen.a) * 0.55 * threads * smoothstep(0.02, 0.22, vAt.x) * smoothstep(0.02, 0.22, 1.0 - vAt.x);
    }
    // light cloth and reflective stripes throw a flash back, dark cloth does not
    lit += seen.rgb * smoothstep(0.42, 0.85, max(seen.r, max(seen.g, seen.b))) * flash;
    float shown = whole * exp(-fade * vHigh);
    // a plant on its cushion of moss: over the height of the ground it ends in uneven tufts, for the flat clip would be cut by the ground in a straight line
    if (root > 0.0) { float ends = root + 0.026 * tuft(p.x * 23.0) + 0.014 * tuft(p.x * 71.0) + 0.008 * tuft(p.x * 190.0); shown *= smoothstep(ends - 0.004, ends + 0.010, vHigh); }
    gl_FragColor = vec4(lit * shown, seen.a * solid * shown);
  }`;

const BLACK = [0, 0, 0];

// One dancer and her mirror image in the floor at height 0. `order` is the drawing order of the dancer; the mirror image is drawn before the floor, at order 1.
// `keptSheets`: so many sheets of her clips stay on the card, at least two, the picture seen and the next one. For one dancer in many long clips, which would fill the card
export function buildDancer(parent, {order = 3, keptSheets = Infinity} = {}) {
  const recentSheets = [];
  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const buildBody = (renderOrder) => {
    const uniforms = {film: {value: null}, nextFilm: {value: null}, cell: {value: new THREE.Vector2()}, nextCell: {value: new THREE.Vector2()}, grid: {value: new THREE.Vector2(1, 1)},
                      step_: {value: new THREE.Vector2()}, between: {value: 0}, edge: {value: 26}, isTurned: {value: 0}, body: {value: 1}, rim: {value: 1}, ghost: {value: 0}, sparks: {value: 0}, fade: {value: 0},
                      slices: {value: 0}, scanHigh: {value: 0}, scan: {value: 0}, flash: {value: 0}, sand: {value: 0}, mirrors: {value: 0}, missing: {value: 0}, threads: {value: 0}, mild: {value: 0}, root: {value: 0}, blur: {value: 0}, seed: {value: 0}, whole: {value: 1}, solid: {value: 1}, leftLight: {value: new THREE.Color()}, rightLight: {value: new THREE.Color()}, topLight: {value: new THREE.Color()},
                      ghostColour: {value: new THREE.Color()}};
    const material = new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
                                               blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor});
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = renderOrder;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  const standing = buildBody(order), mirrored = buildBody(1);
  // For media-vibe-studio's check_dancer_places.mjs, which sets `watchDancer`: where she stands on the ground, where her feet are in the picture and how large she is in it
  let placed = null;
  standing.onBeforeRender = (_renderer, _scene, camera) => {
    if (!globalThis.watchDancer || !placed) return;
    const {x, z, lift, tall} = placed, feet = new THREE.Vector3(x, lift, z).applyMatrix4(parent.matrixWorld), far = -feet.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const middle = new THREE.Vector3(x, lift + tall / 2, z).applyMatrix4(parent.matrixWorld), eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const steep = Math.atan2(eye.y - middle.y, Math.hypot(eye.x - middle.x, eye.z - middle.z)) * 180 / Math.PI;          // degrees at which the camera looks down on her
    globalThis.watchDancer({...placed, steep, far, id: standing.uuid, feet: feet.project(camera).toArray(), size: (tall * camera.projectionMatrix.elements[5]) / (2 * Math.max(far, 0.01))});
  };
  const layFrame = (uniforms, clip, frame, filmPlace, cellPlace) => {
    const aSheet = clip.columns * clip.rows, inSheet = frame % aSheet;
    uniforms[filmPlace].value = clip.sheetList[Math.floor(frame / aSheet)];
    keepOnCard(recentSheets, uniforms[filmPlace].value, keptSheets);
    uniforms[cellPlace].value.set(inSheet % clip.columns, Math.floor(inSheet / clip.columns));
  };

  return {
    hide() { standing.visible = false; mirrored.visible = false; },
    // For several that stand behind each other and change places as the camera moves
    setOrder(value) { standing.renderOrder = value; },
    // `clip` from loadDances and the `second` of it. `x`, `z`: where she stands; `lift`: how high above the floor. `high`: how high the clip's whole frame is in the world,
    // `foot`: the share of the frame below her shoes. `body`: how much of the filmed picture is seen (0 leaves an outline), `rim`: the light on her edges, `isRimMild`: that light falls off softly in the cloth's colour,
    // `ghost`: a copy of light, `sparks`: a body of sparks, `slices`: a body of level laser lines, `scan`: one line in `ghostColour` that lies round her at `scanAt` above the
    // floor, `flash`: what light cloth throws back, `sand`: a body of falling sand in the colour `top`, `mirrors`: a body of small mirrors, of which the share `missing` has come off,
    // `threads`: a body of silk threads in the wind. `eye`: the camera, to which she always turns. In a place that draws its own mirror image, `mirror` is 0
    // `isBeforeAll`: nothing of the place hides her, for a giant whose head would stand in a fold of the rock
    // `isOnce`: this dance may play only once, and the check is told its `name` and the second of it that is seen
    // `root`: the share of the clip's height at which the ground begins, for a plant: it ends there in uneven tufts
    // `seam`: how much of the picture at `seamSecond` is mixed in, both from findMoveStep. `edge`: over how many points of the clip its sides and its top fade out
    show({clip, second, seam = 0, seamSecond = 0, edge = 26, x = 0, z = 0, lift = 0, high = 2.2, foot = 0.1, isTurned = false, isSoft = false, body = 1, rim = 1, ghost = 0, ghostColour = BLACK, sparks = 0, slices = 0,
          scan = 0, scanAt = 0, flash = 0, sand = 0, mirrors = 0, missing = 0, threads = 0, root = 0, isRimMild = false, left = BLACK, right = BLACK,
          top = BLACK, mirror = 0.4, whole = 1, seed = 0, isBeforeAll = false, isOnce = false, name, eye}) {
      const place = clamp(second * clip.fps + 1e-3, 0, clip.frames - 1), frame = Math.floor(place), wide = (high * clip.size[0]) / clip.size[1], below = findFoot(foot, second);
      placed = {x, z, lift, tall: high * (1 - Math.max(0, below)) * 0.9, whole, clip: clip.sheetList[0].uuid, ...(isOnce && {second, name})};
      for (const mesh of [standing, mirrored]) {
        const isMirror = mesh === mirrored, {uniforms} = mesh.material;
        mesh.visible = whole > 0.002 && (!isMirror || mirror > 0.002);
        if (!mesh.visible) continue;
        mesh.material.depthTest = isMirror || !isBeforeAll;
        layFrame(uniforms, clip, frame, "film", "cell");
        const mixedFrame = seam > 0 ? Math.floor(clamp(seamSecond * clip.fps + 1e-3, 0, clip.frames - 1)) : Math.min(frame + 1, clip.frames - 1);
        layFrame(uniforms, clip, mixedFrame, "nextFilm", "nextCell");
        uniforms.between.value = seam > 0 ? seam : isSoft ? place - frame : 0;
        uniforms.grid.value.set(clip.columns, clip.rows);
        uniforms.step_.value.set(1 / clip.size[0], 1 / clip.size[1]);
        uniforms.edge.value = edge;
        uniforms.isTurned.value = isTurned ? 1 : 0;
        uniforms.body.value = body;
        uniforms.solid.value = ghost > 0 ? 0 : 1 - 0.75 * sparks - (0.45 * slices + 0.35 * sand + 0.8 * missing * mirrors + 0.55 * threads) * (1 - sparks);      // a dark body too hides what is behind it; one of light, sparks or sand does not
        uniforms.slices.value = slices;
        uniforms.scan.value = scan;
        uniforms.scanHigh.value = below + (scanAt - lift) / high;
        uniforms.flash.value = flash;
        uniforms.sand.value = sand;
        uniforms.mirrors.value = mirrors;
        uniforms.missing.value = missing;
        uniforms.threads.value = threads;
        uniforms.root.value = root;
        uniforms.mild.value = isRimMild ? 1 : 0;
        uniforms.rim.value = rim;
        uniforms.ghost.value = ghost;
        uniforms.sparks.value = sparks;
        uniforms.seed.value = seed;
        uniforms.leftLight.value.setRGB(...left);
        uniforms.rightLight.value.setRGB(...right);
        uniforms.topLight.value.setRGB(...top);
        uniforms.ghostColour.value.setRGB(...ghostColour);
        uniforms.whole.value = whole * (isMirror ? mirror : 1);
        uniforms.fade.value = isMirror ? 1.6 : 0;             // the mirror image gets weaker with its height
        uniforms.blur.value = isMirror ? 1.6 : -0.4;          // and it is a little soft, as in a wet floor
        mesh.position.set(x, (isMirror ? 1 : -1) * below * high + (isMirror ? -lift : lift), z);
        mesh.scale.set(wide, isMirror ? -high : high, 1);
        mesh.rotation.y = Math.atan2(eye.x - x, eye.z - z);
      }
    },
  };
}
