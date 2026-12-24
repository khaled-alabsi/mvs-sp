// "Ich bin das Gewitter": a storm that dances over a wide plain. Her body is one long line of wind, her music the lightning at her foot.
import * as THREE from "three";
import {FIGURES, buildDance} from "../kit/tornado-dance.js";
import {PLACES, buildLand} from "../kit/tornado-land.js";
import {buildLight, setHour} from "../kit/tornado-light.js";
import {buildSky} from "../kit/tornado-sky.js";
import {buildWind} from "../kit/tornado-wind.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildTornado({renderer, song, random, study = ""}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.4, glowRadius: 0.7, glowFrom: 0.8, tallWider: 1.35, contrast: 0.3});
  const {scene, camera, isTall} = stage, high = renderer.getSize(new THREE.Vector2()).y;
  const pulse = song.buildPulse(), light = buildLight();
  const beatAt = (t) => { const n = Math.max(0, pulse.findLastIndex((one) => one.t <= t)), next = pulse[n + 1]?.t ?? pulse[n].t + 0.44; return n + clamp((t - pulse[n].t) / (next - pulse[n].t)); };

  const sky = buildSky(light), wind = buildWind(light, random);
  const land = buildLand(light, wind.own, random);
  wind.own.uSize.value = high;
  scene.add(sky, land, wind);

  const [mode = "", figure = "stand", hour = "front", viewName = "side", placeName = "field"] = study.split(":");
  // `--study all::front:side`: every figure for itself, the n-th one from second n * 10 on
  const steps = Object.entries(FIGURES).filter(([name]) => mode === "all" || mode === "places" || name === figure).map(([name, one], n) => ({from: n * 10, to: n * 10 + one.long * 0.4412, name, side: 1, start: V(one.go ? -35 : 0, 0, 0), end: V(one.go ? 35 : 0, 0, 0)}));
  const dance = buildDance(steps, (t) => t / 0.4412);
  const eyes = {side: [V(0, 9, 150), V(0, 47, 0)], low: [V(30, 3, 70), V(0, 44, 0)], near: [V(20, 12, 46), V(0, 26, 0)]};

  return {
    draw(t, now) {
      const at = mode === "alone" ? t % 1000 : t;
      setHour(light, hour);
      light.uTime.value = at;
      light.uKick.value = now.kick;
      const state = dance.write(at, wind.line);
      wind.own.uTurn.value = at * 1.6;
      wind.own.uSkirt.value = state.skirt;
      wind.own.uLow.value.copy(light.uDust.value);
      wind.own.uHigh.value.copy(light.uMist.value);
      wind.own.uBeat.value.set((at * 0.7) % 1.2, 0.7, (at * 0.7 + 0.6) % 1.2, 0.5);
      light.uFoot.value.copy(wind.line.line[0]);
      light.uTop.value.copy(wind.line.line.at(-1));
      sky.own.uBands.value.set(now.bands.slice(0, 64));
      land.set(mode === "places" ? Object.keys(PLACES)[Math.floor(t / 10) % 6] : placeName);
      land.own.uBands.value.set(now.bands.slice(0, 64));
      land.own.uShutters.value = at % 10;
      land.own.uMill.value = at;
      const [eye, aim] = eyes[viewName];
      camera.position.copy(eye);
      camera.fov = 40;
      camera.lookAt(aim);
      stage.render(t, 0);
    },
    facts: () => ({figures: Object.keys(FIGURES)}),
    check: (t) => ({t}),
  };
}
