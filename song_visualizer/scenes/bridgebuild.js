// "Hammer and Heart": one hammer builds a bridge over a gorge without end, blow by blow. So far only a study of the hammer, the anvil and the hot bar.
import * as THREE from "three";
import {buildAnvil, buildBar, buildHammer, buildSparks, swingOf} from "../kit/bridgebuild-iron.js";
import {buildBridge, buildScrolls, buildTimes} from "../kit/bridgebuild-bridge.js";
import {buildGorge, setGorgeHour} from "../kit/bridgebuild-gorge.js";
import {V, buildLens, buildLight} from "../kit/graffiti-light.js";
import {buildShadows} from "../kit/ram-light.js";

// The gorge alone, seen from seven places in turn, one every 25 seconds, while its hours pass
function buildGorgeStudy({renderer, random}) {
  const lens = buildLens(renderer, {fov: 50}), {scene, camera} = lens, light = buildLight(), shadow = buildShadows(renderer, light); scene.add(buildGorge(light, random)); camera.far = 900;
  const VIEWS = [[V(-38, 6, 34), V(20, -6, -40)], [V(0, 3, 80), V(0, -10, -30)], [V(30, -30, 40), V(-20, 6, -30)], [V(0, 60, 70), V(0, -20, -20)], [V(-44, 2, 5), V(45, 0, -5)], [V(10, -4, -60), V(-10, -10, 40)], [V(-30, 14, 60), V(30, 0, -20)]];
  return {draw(t, now) { const [from, to] = VIEWS[Math.floor(t / 25.8) % VIEWS.length]; setGorgeHour(light, t); light.uT.value = t; camera.position.copy(from); camera.lookAt(to); camera.updateMatrixWorld(); shadow(scene, V(0, -5, 0), 110); lens.render(t, 0); return now; }, facts: () => ({}), check: (t) => ({t})};
}

// The bridge in its gorge, seen from eight places, as far as it is built at the moment
function buildBridgeStudy({renderer, song, random}) {
  const lens = buildLens(renderer, {fov: 48}), {scene, camera} = lens, light = buildLight(), shadow = buildShadows(renderer, light), blows = song.buildPulse().map((one) => one.t), timeAt = buildTimes(blows), bridge = buildBridge(light, timeAt); camera.far = 900;
  scene.add(buildGorge(light, random), bridge, buildScrolls(light, timeAt));
  const VIEWS = [(x) => [V(x + 6, 5, 13), V(x - 4, 0, 0)], (x) => [V(x - 14, 1.7, 0.6), V(x + 8, 2.2, 0)], () => [V(-20, 16, 62), V(4, -2, 0)], (x) => [V(x - 6, -9, 16), V(x, 3, 0)], (x) => [V(x - 3, 1.1, 5.4), V(x - 1, 0.7, 3)], () => [V(20, 34, 34), V(0, 0, 0)], () => [V(-42, 7, 24), V(20, 3, 0)], (x) => [V(x - 9, 9, 7), V(x + 2, 1, -1)]];
  return {draw(t, now) { const front = Math.min(44, -47 + 94 * Math.max(0, (t - 11.6) / 162)), [from, to] = VIEWS[Math.floor(t / 7) % VIEWS.length](front); setGorgeHour(light, t); light.uT.value = t; for (let n = 0; n < 64; n += 1) bridge.uniforms.uBands.value[n] = now.bands ? Math.min(1, now.bands[Math.floor((n * now.bands.length) / 64)]) : 0; camera.position.copy(from); camera.lookAt(to); camera.updateMatrixWorld(); shadow(scene, V(0, 0, 0), 62); lens.render(t, 0); return now; }, facts: () => ({pieces: bridge.count, blows: blows.length}), check: (t) => ({t})};
}

export function buildBridgebuild({renderer, song, random, study = ""}) {
  if (study === "gorge") return buildGorgeStudy({renderer, random});
  if (study === "bridge") return buildBridgeStudy({renderer, song, random});
  const lens = buildLens(renderer, {fov: 40}), {scene, camera} = lens, light = buildLight(), shadow = buildShadows(renderer, light);
  light.uSunWay.value.set(-0.55, 0.42, 0.62).normalize(); light.uSunCol.value.set(0xffb070); light.uAirTop.value.set(0x5a6ca8); light.uAirLow.value.set(0x5a3a40); light.uSkyTop.value.set(0x24407c); light.uSkyBand.value.set(0xe08a6a); light.uHaze.value = 0.01;
  const hammer = buildHammer(light), anvil = buildAnvil(light), bar = buildBar(light), sparks = buildSparks(light);
  const swing = new THREE.Group(); swing.position.set(-1.86, 0.24, 0); swing.add(hammer); scene.background = new THREE.Color(0x3a4a78); scene.add(swing, anvil, bar, sparks);
  const pulse = song.buildPulse().map((one) => one.t).filter((_, n) => n % 2 === 0);

  return {
    draw(t, now) {
      const n = Math.max(0, pulse.findLastIndex((one) => one <= t)), from = pulse[n], p = Math.min(1, Math.max(0, (t - from) / ((pulse[n + 1] ?? from + 1) - from)));
      light.uT.value = t; swing.rotation.z = swingOf(p); bar.uniforms.uHeat.value = 0.72 + 0.28 * Math.exp(-(t - from) * 2.2); bar.uniforms.uFlat.value = Math.min(1, n * 0.12); hammer.uniforms.uFaceHeat.value = Math.exp(-(t - from) * 5);
      // the glow of the bar lights what stands round it
      light.uFill.value.set(1.0, 0.36, 0.1).multiplyScalar(0.5 * bar.uniforms.uHeat.value + 0.8 * Math.exp(-(t - from) * 9)); light.uFillAt.value.set(0, 0.12, 0.05);
      for (let k = 0; k < 4; k += 1) { const m = n - k; sparks.uniforms.uSince.value[((m % 4) + 4) % 4] = m >= 0 ? t - pulse[m] : 9; sparks.uniforms.uPlace.value[((m % 4) + 4) % 4].set(0, 0.03, 0); }
      const near = study === "near"; camera.position.copy(near ? V(0.55, 0.32, 1.0) : V(1.0, 0.75, 2.5)); camera.fov = near ? 34 : 44; camera.lookAt(near ? V(-0.02, 0.06, 0) : V(-0.6, 0.45, 0)); camera.position.y += 0.012 * Math.exp(-(t - from) * 8) * Math.sin(t * 90); camera.updateMatrixWorld();
      shadow(scene, V(-0.5, 0.2, 0), 2.6); lens.render(t, 0.5 * Math.exp(-(t - from) * 9));
      return now;
    },
    facts: () => ({blows: pulse.slice(0, 12)}),
    check: (t) => ({t, lens: 9, head: 1, paw: 1}),
  };
}
