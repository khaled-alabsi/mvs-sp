// A fall without end through suns packed full of balls: round halls, one in the next, each with a sun in it that is eaten bite by bite, while
// the night comes from behind and freezes what it reaches.
import * as THREE from "three";
import {hallAt, hallWide, neckAt, stepOn} from "../kit/sunspheres-forms.js";
import {buildMarch} from "../kit/sunspheres-render.js";
import {clamp, mix, smooth} from "../kit/song.js";

const STEPS = 30;                 // of the way's table, in a second
const VIEWS = {ahead: {lead: 0.55, lens: 0.75}, wide: {lead: 0.8, lens: 1.05}, wall: {lead: 0.3, side: 1.1, lens: 0.7}, back: {lead: -0.7, lens: 0.85}};

// The way through the halls: middle, neck, middle, neck, as a smooth curve
function placeAt(u) {
  const step = Math.floor(u * 2);
  const share = u * 2 - step;
  const knot = (n) => (n % 2 === 0 ? hallAt(n / 2) : neckAt((n - 1) / 2));
  const [a, b, c, d] = [-1, 0, 1, 2].map((off) => knot(step + off));
  return [0, 1, 2].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * share + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * share ** 2 + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * share ** 3));
}

export function buildSunspheres({renderer, song, study = ""}) {
  const march = buildMarch(renderer);
  const {uniforms, isTall} = march;
  const pulseList = song.buildPulse();
  const set = (name, value) => { uniforms[name].value = value; };

  // 1. The fall: slow where the song is quiet, fast where it is loud, a push on every kick
  const wayList = [0];
  for (let step = 1; step <= song.seconds * STEPS + STEPS; step += 1) {
    const t = step / STEPS;
    wayList.push(wayList.at(-1) + (0.14 + smooth(0.3, 0.85, clamp(song.read(song.intensity, t))) * 0.34) / STEPS);
  }
  const wayAt = (t) => {
    const step = Math.min(wayList.length - 2, Math.floor(t * STEPS));
    return mix(wayList[step], wayList[step + 1], t * STEPS - step);
  };

  // 2. The camera. All is reckoned in the measure of the hall the eye is in, so the numbers never grow small
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const up = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  function aim(u, view) {
    const hall = Math.floor(u);
    const inside = u - hall;
    const here = placeAt(inside);
    eye.set(...here);
    look.set(...placeAt(inside + view.lead));
    const ahead = new THREE.Vector3(...placeAt(inside + 0.05)).sub(eye).normalize();
    up.set(0, 0, 1).addScaledVector(ahead, -ahead.z).normalize();
    if (view.side) {
      const aside = ahead.clone().cross(up);
      look.addScaledVector(aside, view.side * hallWide(inside));
    }
    // Every second hall is a mirror image: the eye is mirrored with it, so nothing jumps on the way
    matrix.lookAt(eye, look, up);
    const e = matrix.elements;
    const mirrored = Math.abs(hall) % 2 ? -1 : 1;
    uniforms.turn.value.set(e[0] * mirrored, e[4], -e[8], e[1] * mirrored, e[5], -e[9], e[2] * mirrored, e[6], -e[10]);
    uniforms.eye.value.copy(eye);
    set("hall0", hall);
    set("lens", view.lens * (isTall ? 1.4 : 1));
  }

  function draw(t) {
    const beatNumber = Math.max(0, pulseList.findLastIndex((pulse) => pulse.t <= t));
    const beat = pulseList[beatNumber].s * Math.exp(-Math.max(0, t - pulseList[beatNumber].t) * 5.5);
    const smoothed = (share) => (song.bandAt(t, share) + song.bandAt(t - 0.05, share) + song.bandAt(t - 0.11, share)) / 3;
    set("time", t);
    set("bass", smoothed(0.08));
    set("mid", smoothed(0.45));
    set("high", smoothed(0.85));
    set("beat", beat);
    set("apart", 0.02 + smoothed(0.08) * 0.05);
    set("bandsOn", 1);
    for (let band = 0; band < 64; band += 1) uniforms.bands.value[band] = (song.bandAt(t, band / 63) + song.bandAt(t - 0.07, band / 63)) / 2;
    uniforms.sunDay.value.setRGB(1, 0.78, 0.52);
    uniforms.sunNight.value.setRGB(0.12, 0.4, 1);
    uniforms.hazeDay.value.setRGB(0.16, 0.035, 0.05);
    uniforms.hazeNight.value.setRGB(0.015, 0.05, 0.2);
    let u = wayAt(t);
    let view = VIEWS.ahead;
    set("nightAt", u - 1.2);
    set("bitten", 0);
    if (study === "near") {
      // Stills of the body alone: second 0, 1, 2 ... one after the other along two halls, then other ways of looking
      const number = Math.floor(t);
      u = (number % 8) / 4;
      view = [VIEWS.ahead, VIEWS.wide, VIEWS.wall, VIEWS.back][Math.floor(number / 8) % 4];
      set("nightAt", number >= 32 ? 9 : -9);
      set("bitten", (number % 8) / 2);
      uniforms.gone.value.fill(0);
      if (number >= 40) uniforms.gone.value[(number - 40) % 5] = 1;
    }
    aim(u, view);
    march.render(t, beat * 0.1);
  }

  return {draw, facts: () => ({halls: +wayAt(song.seconds).toFixed(1), beats: pulseList.length, first: stepOn([1, 0, 0], 1)})};
}
