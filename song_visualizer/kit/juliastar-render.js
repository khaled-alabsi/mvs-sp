// Draws the four dimensional stars of the effect `juliastar` in strips into its own target, so that no single draw call runs long on a large
// picture, and lays it on the stage that gives it glow and grain.
import * as THREE from "three";
import {buildStage} from "./stage.js";
import {RAYS} from "./juliastar-forms.js";
import {FRAGMENT, SHELLS, VERTEX} from "./juliastar-glsl.js";

const STRIP_PIXELS = 1920 * 120;          // one draw call marches no more than this
const NUMBER_NAMES = ["time", "bass", "mid", "high", "beat", "choirOn", "soloOn", "soloZ", "soloWide", "soloPhase", "soloTurn", "soloCut", "clearing", "rowOn", "raysOn", "lensWide",
                      "nameZ", "lens", "wake", "blaze", "alive", "lastLit", "novaOn", "haze"];

// The name, engraved in a brass plate
function paintName() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 256});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 1024, 256);
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "900 180px Arial, sans-serif";
  pen.letterSpacing = "14px";
  pen.fillText("PJ ABSI", 519, 136);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

export function buildStars(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, depthBuffer: false});
  const uniforms = {size: {value: size.clone()}, bands: {value: new Float32Array(RAYS)}, shells: {value: new Float32Array(SHELLS)}, turn: {value: new THREE.Matrix3()},
                    tints: {value: Array.from({length: 7}, () => new THREE.Color())}, named: {value: paintName()}};
  for (const name of ["eye", "sun", "soloAt", "lensAt", "lensFace", "armFrom", "shellAt"]) uniforms[name] = {value: new THREE.Vector3()};
  for (const name of NUMBER_NAMES) uniforms[name] = {value: 0};
  const marcher = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false}));
  quad.frustumCulled = false;
  marcher.add(quad);
  const flat = new THREE.Camera();

  const stage = buildStage(renderer, {glow: 0.45, glowRadius: 0.65, glowFrom: 0.85, contrast: 0.45});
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
