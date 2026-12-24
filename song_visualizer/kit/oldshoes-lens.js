// The lens of `oldshoes`: a shallow focus, as a film camera close to a table has it, a soft glow, and grain.
import * as THREE from "three";
import {BokehPass} from "three/addons/postprocessing/BokehPass.js";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
import {RenderPass} from "three/addons/postprocessing/RenderPass.js";
import {ShaderPass} from "three/addons/postprocessing/ShaderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {REPAIR} from "./stage.js";

const FILM = {
  uniforms: {tDiffuse: {value: null}, seed: {value: 0}},
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float seed; varying vec2 vUv;
    void main() {
      vec3 colour = texture2D(tDiffuse, vUv).rgb;
      vec3 deep = clamp(colour, 0.0, 1.0);
      colour = mix(colour, deep * deep * (3.0 - 2.0 * deep), 0.16);
      vec2 away = vUv - 0.5;
      colour *= 1.0 - 0.75 * dot(away, away);
      colour += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.028;
      gl_FragColor = vec4(colour, 1.0);
    }`,
};

export function buildLens(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4}));
  const focus = new BokehPass(scene, camera, {focus: 8, aperture: 0.002, maxblur: 0.008});
  const film = new ShaderPass(FILM);
  const bloom = new UnrealBloomPass(size, 0.22, 0.5, 0.98);
  composer.addPass(new RenderPass(scene, camera));
  // the depth blur and the glow both read their neighbours, so bad pixels are mended before either
  composer.addPass(new ShaderPass(REPAIR));
  composer.addPass(focus);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(film);
  return {isTall,
    // `sharp`: how far the sharp plane is; `soft`: how much the rest runs soft, 1 as for a thing on a table
    render(t, sharp, soft = 1) {
      film.uniforms.seed.value = (Math.floor(t * 12) * 7.31) % 97;
      focus.uniforms.focus.value = sharp;
      focus.uniforms.aperture.value = (0.02 * soft) / Math.max(2, sharp);
      focus.uniforms.maxblur.value = 0.01 * Math.min(1, soft);
      composer.render();
    }};
}
