// "Hammer and Heart": one hammer builds a bridge over a gorge without end, blow by blow. So far only a study of the hammer, the anvil and the hot bar.
import * as THREE from "three";
import {buildAnvil, buildBar, buildHammer, buildSparks, swingOf} from "../kit/bridgebuild-iron.js";
import {V, buildLens, buildLight} from "../kit/graffiti-light.js";
import {buildShadows} from "../kit/ram-light.js";

export function buildBridgebuild({renderer, song, study = ""}) {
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
      light.uFill.value.set(1.0, 0.36, 0.1).multiplyScalar(1.1 * bar.uniforms.uHeat.value + 1.4 * Math.exp(-(t - from) * 9)); light.uFillAt.value.set(0, 0.12, 0.05);
      for (let k = 0; k < 4; k += 1) { const m = n - k; sparks.uniforms.uSince.value[((m % 4) + 4) % 4] = m >= 0 ? t - pulse[m] : 9; sparks.uniforms.uPlace.value[((m % 4) + 4) % 4].set(0, 0.03, 0); }
      const near = study === "near"; camera.position.copy(near ? V(0.55, 0.32, 1.0) : V(1.0, 0.75, 2.5)); camera.fov = near ? 34 : 44; camera.lookAt(near ? V(-0.02, 0.06, 0) : V(-0.6, 0.45, 0)); camera.position.y += 0.012 * Math.exp(-(t - from) * 8) * Math.sin(t * 90); camera.updateMatrixWorld();
      shadow(scene, V(-0.5, 0.2, 0), 2.6); lens.render(t, 0.5 * Math.exp(-(t - from) * 9));
      return now;
    },
    facts: () => ({blows: pulse.slice(0, 12)}),
    check: (t) => ({t, lens: 9, head: 1, paw: 1}),
  };
}
