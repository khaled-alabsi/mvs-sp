// The passes of `waterstairs`: the solid things with their depth, their mirror in the pool, the bend of the water, then the water itself
// laid over them, and last the glow and the lens.
import * as THREE from "three";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
import {Pass, FullScreenQuad} from "three/addons/postprocessing/Pass.js";
import {ShaderPass} from "three/addons/postprocessing/ShaderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {REPAIR} from "./stage.js";

const QUAD_VERTEX = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

const LENS = {
  uniforms: {tDiffuse: {value: null}, split: {value: 0}, seed: {value: 0}},
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float split, seed; varying vec2 vUv;
    void main() {
      vec2 away = vUv - 0.5;
      vec2 shift = away * min(split, 1.0) * 0.008;
      vec3 colour = vec3(texture2D(tDiffuse, vUv + shift).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - shift).b);
      vec3 deep = clamp(colour, 0.0, 1.0);
      deep = deep * deep * (3.0 - 2.0 * deep);
      colour = mix(colour, deep, 0.4);
      colour = mix(vec3(dot(colour, vec3(0.3, 0.59, 0.11))), colour, 1.1);
      colour *= 1.0 - 0.55 * dot(away, away);
      float grain = fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor = vec4(colour + grain * 0.012, 1.0);
    }`,
};

class WaterPass extends Pass {
  constructor(renderer, size) {
    super();
    this.needsSwap = false;
    const half = THREE.HalfFloatType;
    this.solid = new THREE.WebGLRenderTarget(size.x, size.y, {type: half, samples: 4, depthTexture: new THREE.DepthTexture(size.x, size.y)});
    this.mirrorSolid = new THREE.WebGLRenderTarget(Math.round(size.x / 2), Math.round(size.y / 2), {type: half, depthTexture: new THREE.DepthTexture(Math.round(size.x / 2), Math.round(size.y / 2))});
    this.mirror = new THREE.WebGLRenderTarget(Math.round(size.x / 2), Math.round(size.y / 2), {type: half, depthBuffer: false});
    this.mirrorCopy = new FullScreenQuad(new THREE.ShaderMaterial({uniforms: {tDiffuse: {value: this.mirrorSolid.texture}}, vertexShader: QUAD_VERTEX, depthTest: false, depthWrite: false,
      fragmentShader: "uniform sampler2D tDiffuse; varying vec2 vUv; void main() { gl_FragColor = texture2D(tDiffuse, vUv); }"}));
    this.bend = new THREE.WebGLRenderTarget(Math.round(size.x / 2), Math.round(size.y / 2), {type: half, depthBuffer: false});
    this.mixed = new THREE.WebGLRenderTarget(size.x, size.y, {type: half, samples: 4, depthBuffer: false});
    this.lay = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {solid: {value: this.solid.texture}, bend: {value: this.bend.texture}}, vertexShader: QUAD_VERTEX, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D solid, bend; varying vec2 vUv;
        void main() {
          vec2 shift = clamp(texture2D(bend, vUv).xy, vec2(-0.045), vec2(0.045));
          vec3 colour = vec3(texture2D(solid, vUv + shift * 0.92).r, texture2D(solid, vUv + shift).g, texture2D(solid, vUv + shift * 1.09).b);
          gl_FragColor = vec4(colour, 1.0);
        }`}));
    this.copy = new FullScreenQuad(new THREE.ShaderMaterial({uniforms: {tDiffuse: {value: this.mixed.texture}}, vertexShader: QUAD_VERTEX, depthTest: false, depthWrite: false,
      fragmentShader: "uniform sampler2D tDiffuse; varying vec2 vUv; void main() { gl_FragColor = texture2D(tDiffuse, vUv); }"}));
    this.size = size;
  }

  render(renderer, writeBuffer, readBuffer) {
    const {solid, mirrorCamera, camera, water, shared, pool} = this.frame;
    const oldAuto = renderer.autoClear;
    renderer.autoClear = false;
    const draw = (scene, target, lens, clear) => {
      renderer.setRenderTarget(target);
      if (clear) renderer.clear();
      renderer.render(scene, lens);
    };
    renderer.setClearColor(0x000000, 0);
    const waterScene = this.holder;
    const only = (mesh) => { for (const child of waterScene.children) child.visible = child === mesh; };
    if (pool?.visible) {                                        // the mirror of the solid things and of the water's lights
      pool.visible = false;
      shared.uDisc.value = 0;                                    // the pool lays the sun's path itself
      draw(solid, this.mirrorSolid, mirrorCamera, true);
      renderer.setRenderTarget(this.mirror);
      this.mirrorCopy.render(renderer);
      shared.uDepth.value = this.mirrorSolid.depthTexture;
      shared.uSize.value.set(this.mirror.width, this.mirror.height);
      water.uniforms.uView.value.setFromMatrix4(mirrorCamera.matrixWorldInverse);
      only(water.shine);
      draw(waterScene, this.mirror, mirrorCamera, false);
      pool.visible = true;
    }
    shared.uDisc.value = 1;
    draw(solid, this.solid, camera, true);
    shared.uDisc.value = 0;
    shared.uDepth.value = this.solid.depthTexture;
    water.uniforms.uView.value.setFromMatrix4(camera.matrixWorldInverse);
    shared.uSize.value.set(this.bend.width, this.bend.height);
    only(water.offset);
    draw(waterScene, this.bend, camera, true);
    renderer.setRenderTarget(this.mixed);
    renderer.clear();
    this.lay.render(renderer);
    shared.uSize.value.set(this.size.x, this.size.y);
    only(water.tint);
    draw(waterScene, this.mixed, camera, false);
    only(water.shine);
    draw(waterScene, this.mixed, camera, false);
    shared.uDisc.value = 1;
    if (this.frame.over) draw(this.frame.over, this.mixed, camera, false);
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    this.copy.render(renderer);
    renderer.autoClear = oldAuto;
  }
}

export function buildPipeline(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType}));
  const water = new WaterPass(renderer, size);
  const bloom = new UnrealBloomPass(size, 0.42, 0.55, 0.92);
  const lens = new ShaderPass(LENS);
  composer.addPass(water);
  composer.addPass(new ShaderPass(REPAIR));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(lens);

  return {size, bloom, water, mirrorTexture: water.mirror.texture, render(t, frame, split = 0) {
    water.frame = frame;
    water.holder = frame.holder;
    lens.uniforms.split.value = split;
    lens.uniforms.seed.value = (t * 60) % 97;
    composer.render();
  }};
}

// The camera as the pool sees the hall: mirrored at the height of its surface
export function mirrorCameraAt(camera, mirror, level) {
  mirror.fov = camera.fov;
  mirror.aspect = camera.aspect;
  mirror.near = camera.near;
  mirror.far = camera.far;
  const eye = camera.position.clone();
  eye.y = 2 * level - eye.y;
  const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  ahead.y *= -1;
  up.y *= -1;
  mirror.position.copy(eye);
  mirror.up.copy(up);
  mirror.lookAt(eye.clone().add(ahead));
  mirror.updateMatrixWorld();
  mirror.updateProjectionMatrix();
}
