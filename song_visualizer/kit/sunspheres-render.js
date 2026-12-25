// Draws the marched picture of the effect `sunspheres` in strips into its own target, so that no single draw call runs long on a large
// picture, and lays it on the stage that gives it glow and grain.
import * as THREE from "three";
import {buildStage} from "./stage.js";
import {BANDS, SUN_WIDE, TURN} from "./sunspheres-forms.js";
import {FRAGMENT, VERTEX} from "./sunspheres-glsl.js";

const STRIP_PIXELS = 1920 * 180;          // one draw call marches no more than this

export function buildMarch(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, depthBuffer: false});
  const uniforms = {size: {value: size.clone()}, bands: {value: new Float32Array(BANDS)}, gone: {value: new Float32Array(5)}, turn: {value: new THREE.Matrix3()}, eye: {value: new THREE.Vector3()}};
  for (const name of ["time", "bass", "mid", "high", "beat", "apart", "hall0", "bitten", "bandsOn", "nightAt", "lens", "blaze", "seed"]) uniforms[name] = {value: 0};
  for (const name of ["sunDay", "sunNight", "hazeDay", "hazeNight"]) uniforms[name] = {value: new THREE.Color()};
  const marcher = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false,
                                                                                    defines: {TURN_: TURN.toFixed(9), SUN_: SUN_WIDE.toFixed(4)}}));
  quad.frustumCulled = false;
  marcher.add(quad);
  const flat = new THREE.Camera();

  const stage = buildStage(renderer, {glow: 0.4, glowRadius: 0.6, glowFrom: 0.85, contrast: 0.3});
  const shown = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {map: {value: target.texture}}, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform sampler2D map; varying vec2 vAt; void main() { gl_FragColor = texture2D(map, vAt); }",
  }));
  shown.frustumCulled = false;
  stage.scene.add(shown);

  const strips = Math.max(1, Math.ceil((size.x * size.y) / STRIP_PIXELS));
  const pixel = new Uint16Array(4);

  function render(t, split = 0) {
    target.scissorTest = true;
    for (let strip = 0; strip < strips; strip += 1) {
      const from = Math.floor((strip * size.y) / strips);
      const to = Math.floor(((strip + 1) * size.y) / strips);
      target.scissor.set(0, from, size.x, to - from);
      renderer.setRenderTarget(target);
      renderer.render(marcher, flat);
      renderer.getContext().flush();
      // On a very large picture wait for each strip, so the driver never holds several in one piece of work
      if (strips > 12) renderer.readRenderTargetPixels(target, 0, from, 1, 1, pixel);
    }
    target.scissorTest = false;
    renderer.setRenderTarget(null);
    stage.render(t, split);
  }

  return {uniforms, render, isTall: stage.isTall};
}
