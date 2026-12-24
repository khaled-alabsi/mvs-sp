// How a frame is finished: the glow, then the lens of a far sender, which bends the picture in waves, splits its colours on a hard hit, and
// lays a flash of the eye's green over it when the camera falls through.
import * as THREE from "three";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
import {RenderPass} from "three/addons/postprocessing/RenderPass.js";
import {ShaderPass} from "three/addons/postprocessing/ShaderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {REPAIR} from "./stage.js";

const LENS = {
  uniforms: {tDiffuse: {value: null}, uTime: {value: 0}, uWarp: {value: 0}, uSplit: {value: 0}, uFlash: {value: 0}, uFlashColour: {value: new THREE.Color(0x70ff90)},
             uSnow: {value: 0}, uAspect: {value: 1}},
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uWarp, uSplit, uFlash, uSnow, uAspect; uniform vec3 uFlashColour; varying vec2 vUv;
    float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 uv = vUv;
      uv.x += uWarp * (sin(uv.y * 11.0 + uTime * 3.3) * 0.006 + sin(uv.y * 31.0 - uTime * 7.0) * 0.0022);
      uv.y += uWarp * sin(uv.x * 9.0 + uTime * 2.2) * 0.004;
      float band = smoothstep(0.985, 1.0, sin(uv.y * 4.0 - uTime * 1.7));
      uv.x += band * uSnow * 0.02;
      vec2 away = uv - 0.5;
      vec2 shift = away * min(uSplit, 1.0) * 0.012 + vec2(uWarp * 0.0016, 0.0);
      vec3 colour = vec3(texture2D(tDiffuse, uv + shift).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - shift).b);
      vec3 deep = clamp(colour, 0.0, 1.0);
      deep = deep * deep * (3.0 - 2.0 * deep);
      colour = mix(colour, deep, 0.22);
      colour *= 1.0 - 0.55 * dot(away, away);
      float grain = chance(gl_FragCoord.xy + fract(uTime * 13.0) * 91.0) - 0.5;
      colour += grain * (0.022 + uSnow * 0.09);
      colour += uSnow * band * 0.08;
      float round_ = length(away * vec2(uAspect, 1.0));
      colour = mix(colour, uFlashColour * (1.15 - 0.45 * round_), clamp(uFlash, 0.0, 1.0));
      gl_FragColor = vec4(colour, 1.0);
    }`,
};

export function buildPipeline(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4});
  const composer = new EffectComposer(renderer, target);
  const render = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(size, 0.36, 0.45, 0.92);
  const lens = new ShaderPass(LENS);
  lens.uniforms.uAspect.value = size.x / size.y;
  composer.addPass(render);
  composer.addPass(new ShaderPass(REPAIR));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(lens);

  return {size, bloom, render(t, {shown = scene, warp = 0, split = 0, flash = 0, snow = 0} = {}) {
    render.scene = shown;
    Object.assign(lens.uniforms.uTime, {value: t});
    lens.uniforms.uWarp.value = warp;
    lens.uniforms.uSplit.value = split;
    lens.uniforms.uFlash.value = flash;
    lens.uniforms.uSnow.value = snow;
    composer.render();
  }};
}
