// Draws the beach of `sandcastle` in strips into its own target, so that no single draw call runs long on a large picture, and lays them on the stage that
// gives them glow and grain.
import * as THREE from "three";
import {buildStage} from "./stage.js";
import {FRAGMENT, VERTEX} from "./sandcastle-glsl.js";

const STRIP_PIXELS = 1920 * 60;           // one draw call marches no more than this
const NUMBER_NAMES = ["time", "sea", "swell", "city", "core", "bay", "glass", "twin", "twinGlass", "waveZ", "waveHigh", "shellOn", "shellWound", "shellGone", "shellBig",
                      "lens", "night", "wetLine", "kick", "loud", "lamps", "clouds", "ribbons", "nameOn", "nameWide", "passes", "none"];

// The name, whose letters the shader fills with small shells
function paintName() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 256}), pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 1024, 256);
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "900 200px Arial, sans-serif";
  pen.letterSpacing = "16px";
  pen.fillText("PJ ABSI", 520, 138, 960);
  return new THREE.CanvasTexture(canvas);
}

export function buildBeach(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, depthBuffer: false});
  const uniforms = {size: {value: size.clone()}, turn: {value: new THREE.Matrix3()}, named: {value: paintName()}, ringA: {value: new Float32Array(8)}, ringB: {value: new Float32Array(5)},
                    wall: {value: new Float32Array(64)}, bands: {value: new Float32Array(64)}, terrace: {value: new Float32Array(2)}};
  for (const name of ["eye", "sun", "moonWay", "twinAt", "shellAt", "nameAt"]) uniforms[name] = {value: new THREE.Vector3()};
  for (const name of ["sunCol", "zenith", "horizon", "airCol", "deepCol"]) uniforms[name] = {value: new THREE.Color()};
  for (const name of NUMBER_NAMES) uniforms[name] = {value: 0};
  const marcher = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false}));
  quad.frustumCulled = false;
  marcher.add(quad);
  const flat = new THREE.Camera();

  const stage = buildStage(renderer, {glow: 0.32, glowRadius: 0.6, glowFrom: 0.95, contrast: 0.35});
  const shown = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {map: {value: target.texture}}, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform sampler2D map; varying vec2 vAt; void main() { gl_FragColor = texture2D(map, vAt); }",
  }));
  shown.frustumCulled = false;
  stage.scene.add(shown);

  const strips = Math.max(1, Math.ceil((size.x * size.y) / STRIP_PIXELS)), pixel = new Uint16Array(4);

  function render(t, split = 0) {
    target.scissorTest = true;
    for (let strip = 0; strip < strips; strip += 1) {
      const from = Math.floor((strip * size.y) / strips), to = Math.floor(((strip + 1) * size.y) / strips);
      target.scissor.set(0, from, size.x, to - from);
      renderer.setRenderTarget(target);
      renderer.render(marcher, flat);
      renderer.getContext().flush();
      // on a very large picture wait for each strip, so the driver never holds several in one piece of work
      if (strips > 18) renderer.readRenderTargetPixels(target, 0, from, 1, 1, pixel);
    }
    target.scissorTest = false;
    renderer.setRenderTarget(null);
    stage.render(t, split);
  }

  return {uniforms, render, isTall: stage.isTall};
}
