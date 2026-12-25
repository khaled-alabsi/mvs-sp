// Draws the suns in suns of the effect `sunkernel` in strips into their own target, so that no single draw call runs long on a large picture, and lays
// them on the stage that gives them glow and grain.
import * as THREE from "three";
import {buildStage} from "./stage.js";
import {RAYS, SHELLS} from "./sunkernel-forms.js";
import {FRAGMENT, VERTEX} from "./sunkernel-glsl.js";

const STRIP_PIXELS = 1920 * 120;          // one draw call marches no more than this
const NUMBER_NAMES = ["time", "bass", "mid", "high", "beat", "dive", "first", "thick", "melt", "tagWide", "lens", "wake", "blaze", "flare", "far_", "waveAt", "waveOn", "hue"];

// The name, that glows in the splinter of glass
function paintName() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 256});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 1024, 256);
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "700 180px Georgia, serif";
  pen.letterSpacing = "16px";
  pen.fillText("PJ ABSI", 520, 136);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

export function buildSuns(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, depthBuffer: false});
  const uniforms = {size: {value: size.clone()}, bands: {value: new Float32Array(RAYS)}, holes: {value: Array.from({length: SHELLS}, () => new THREE.Vector3(0, 0, 1))},
                    folds: {value: Array.from({length: SHELLS}, () => new THREE.Vector4())}, ringTurns: {value: [new THREE.Matrix3(), new THREE.Matrix3()]},
                    ringOn: {value: new Float32Array(2)}, turn: {value: new THREE.Matrix3()}, tagTurn: {value: new THREE.Matrix3()},
                    tints: {value: Array.from({length: 4}, () => new THREE.Color())}, named: {value: paintName()}};
  for (const name of ["eye", "tagAt"]) uniforms[name] = {value: new THREE.Vector3()};
  for (const name of NUMBER_NAMES) uniforms[name] = {value: 0};
  const marcher = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false}));
  quad.frustumCulled = false;
  marcher.add(quad);
  const flat = new THREE.Camera();

  const stage = buildStage(renderer, {glow: 0.45, glowRadius: 0.75, glowFrom: 0.85, contrast: 0.4});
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
