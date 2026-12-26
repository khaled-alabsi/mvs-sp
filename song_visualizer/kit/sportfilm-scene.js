// A moving scene in a sport film: a few seconds a video model made from one of the film's pictures, played in time with the song. What hits in it (a ball on
// the floor, a foot) hits on the beat, since its time is slowed or sped up between the beats; a scene with no hits surges forward on every beat.
import * as THREE from "three";
import {buildSheet, VIEW_GLSL} from "./sportfilm-view.js";
import {clamp, mix} from "./song.js";

const KEPT_SHEETS = 2;       // so many picture sheets stay on the graphics card, each of about 50 MB

async function loadSheet(effect, name, number) {
  const sheet = await new THREE.TextureLoader().loadAsync(new URL(`../assets/${effect}-${name}-${number}.webp`, import.meta.url).href);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.generateMipmaps = false;
  sheet.minFilter = THREE.LinearFilter;

  return sheet;
}

// `sceneDict` is what pack_moving_scenes.py wrote: {name: {frames, fps, columns, rows, sheets, shape}}
export async function loadScenes(effect, sceneDict) {
  const entryList = await Promise.all(Object.entries(sceneDict).map(async ([name, scene]) =>
    [name, {...scene, sheetList: await Promise.all(Array.from({length: scene.sheets}, (_, number) => loadSheet(effect, name, number)))}]));

  return Object.fromEntries(entryList);
}

// The second of the scene that is seen `beats` beats after the cut (`age` seconds).
//   path       [[beat, second], ...]: at that beat that second is seen, evenly in between; after the last beat it goes on from the first
//   isWhole    with `path`: its beats are drawn out or pressed together to the length of the shot, `shotBeats`, so its end lies on the next cut
//   bounce     [the second the ball leaves the floor, the second it is highest]: it flies up and, played backwards, down again, and hits on every beat
//   lead       with `bounce`: [from, to, beats], the great throw before the first hit, faster and faster
//   from, speed, surge    without hits: where it starts, how fast it runs, and how much of each beat's way is made right after the beat (0 to 1)
export function findSceneTime({path = null, isWhole = false, bounce = null, lead = [0, 0, 0], from = 0, speed = 1, surge = 0}, beats, age, shotBeats) {
  if (bounce) {
    const [start, end, leadBeats] = lead, share = Math.max(0, beats - leadBeats) % 1;
    if (beats < leadBeats) return mix(start, end, Math.max(0, beats / leadBeats) ** 1.6);
    return mix(bounce[0], bounce[1], 1 - (2 * share - 1) ** 2);
  }
  if (path) {
    const long = path.at(-1)[0], place = isWhole ? clamp(beats / shotBeats, 0, 0.9999) * long : Math.max(0, beats) % long, next = path.findIndex(([beat]) => beat > place), [fromBeat, start] = path[next - 1], [toBeat, end] = path[next];
    return mix(start, end, (place - fromBeat) / (toBeat - fromBeat));
  }
  const whole = Math.floor(beats), share = beats - whole, rushed = whole + mix(share, 1 - (1 - share) ** 3, surge);

  return from + speed * (beats > 0.01 ? (age * rushed) / beats : age);
}

export function buildMovingScene(viewUniforms) {
  const uniforms = {...viewUniforms, film: {value: null}, cell: {value: new THREE.Vector2()}, grid: {value: new THREE.Vector2(1, 1)}, step_: {value: new THREE.Vector2()}, filmShape: {value: 1}, light: {value: 1}, kick: {value: 0},
                    nextFilm: {value: null}, nextCell: {value: new THREE.Vector2()}, between: {value: 0}, tint: {value: new THREE.Color(1, 1, 1)}};
  const sheet = buildSheet(uniforms, `uniform sampler2D film, nextFilm; uniform vec2 cell, nextCell, grid, step_; uniform float filmShape, light, kick, between; uniform vec3 tint; varying vec2 vAt; ${VIEW_GLSL}
    vec2 findInSheet(vec2 place_, vec2 p) { return vec2((place_.x + p.x) / grid.x, 1.0 - (place_.y + 1.0 - p.y) / grid.y); }
    // The frame's own picture at a place of it, and in a slow shot some of the frame that follows; past its edges the last row goes on, and no neighbour in the sheet shines in
    vec3 readFrame(vec2 p) {
      p = clamp(p, step_ * 0.75, 1.0 - step_ * 0.75);
      return mix(texture2D(film, findInSheet(cell, p)).rgb, texture2D(nextFilm, findInSheet(nextCell, p)).rgb, between);
    }
    void main() {
      vec2 p = findPlace(vAt, 0.86);
      p.x = (p.x - 0.5) * SHAPE / filmShape + 0.5;
      // the scene is smaller than the film's picture: what stands out from its surroundings is drawn a little stronger
      vec3 colour = readFrame(p), round_ = vec3(0.0);
      round_ += readFrame(p + vec2(step_.x, 0.0)) + readFrame(p - vec2(step_.x, 0.0)) + readFrame(p + vec2(0.0, step_.y)) + readFrame(p - vec2(0.0, step_.y));
      colour = max(vec3(0.0), colour + (colour - round_ * 0.25) * 0.9);
      float bright = max(colour.r, max(colour.g, colour.b));
      colour *= (1.0 + kick * 0.9 * smoothstep(0.35, 0.95, bright)) * light;
      gl_FragColor = vec4(colour * tint, 1.0);
    }`, 0.5);
  const recentList = [];
  // Lays one frame into the shader's two places for it; only the sheets just seen stay on the card
  const layFrame = (scene, frame, filmPlace, cellPlace) => {
    const aSheet = scene.columns * scene.rows, inSheet = frame % aSheet, film = scene.sheetList[Math.floor(frame / aSheet)];
    if (recentList.at(-1) !== film) {
      if (recentList.includes(film)) recentList.splice(recentList.indexOf(film), 1);
      recentList.push(film);
      if (recentList.length > KEPT_SHEETS) recentList.shift().dispose();
    }
    filmPlace.value = film;
    cellPlace.value.set(inSheet % scene.columns, Math.floor(inSheet / scene.columns));
  };

  // `scene` from loadScenes, `second` of it; `isSoft` for a scene played slowly: each frame turns into the next one, so it does not stutter.
  // `tint`: how much red, green and blue stay, so a clip filmed by day can look like night
  sheet.show = ({scene, second, isSoft = false, light = 1, kick = 0, tint = [1, 1, 1]}) => {
    sheet.visible = Boolean(scene);
    if (!scene) return;
    uniforms.tint.value.setRGB(...tint);
    const place = clamp(second * scene.fps + 1e-3, 0, scene.frames - 1), frame = Math.floor(place);
    layFrame(scene, Math.min(frame + 1, scene.frames - 1), uniforms.nextFilm, uniforms.nextCell);
    layFrame(scene, frame, uniforms.film, uniforms.cell);
    uniforms.between.value = isSoft ? place - frame : 0;
    uniforms.grid.value.set(scene.columns, scene.rows);
    uniforms.step_.value.set(1 / scene.size[0], 1 / scene.size[1]);
    uniforms.filmShape.value = scene.size[0] / scene.size[1];
    uniforms.light.value = light;
    uniforms.kick.value = kick;
  };

  return sheet;
}
