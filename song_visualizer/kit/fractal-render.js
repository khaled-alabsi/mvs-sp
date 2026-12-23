// Draws the marched picture in strips into its own target, so that no single draw call runs long on a large picture, and lays it on the
// stage that gives it glow and grain.
import * as THREE from "three";
import {buildStage} from "./stage.js";
import {BANDS} from "./fractal-forms.js";
import {FRAGMENT, VERTEX} from "./fractal-glsl.js";

const STRIP_PIXELS = 1920 * 180;          // one draw call marches no more than this

// The name as it is pressed into the door: white where the concrete is sunk
function paintName() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 1024});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 1024, 1024);
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "900 92px 'Helvetica Neue', Arial, sans-serif";
  pen.fillText("PJ ABSI", 512, 884);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

export function buildMarch(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, depthBuffer: false});
  const number = () => ({value: 0});
  const vector = () => ({value: new THREE.Vector3()});
  const uniforms = {
    size: {value: size.clone()}, carved: {value: paintName()}, bands: {value: new Float32Array(BANDS)}, turn: {value: new THREE.Matrix3()}, turn2: {value: new THREE.Matrix3()},
    eye: vector(), eye2: vector(), dropAt: vector(), doorAt: vector(), doorX: vector(), doorY: vector(), doorN: vector(), colourA: {value: new THREE.Color()}, colourB: {value: new THREE.Color()},
    colourC: {value: new THREE.Color()}, oldA: {value: new THREE.Color()}, oldB: {value: new THREE.Color()}, oldC: {value: new THREE.Color()}, echoAge: {value: new THREE.Vector4(99, 99, 99, 99)},
  };
  for (const name of ["lens", "zoom", "time", "bass", "mid", "high", "beat", "lamp", "kickAge", "kickPower", "lace", "power", "flow", "kindMix", "open", "bite", "biteZoom", "gap",
                      "lidAt", "lidWide", "pierced", "doorWide", "dropWide", "heartGain", "spiral", "frontAt", "named",
                      "portalWide", "portalScale", "diving", "hueStep", "hueBase", "runAge", "runPower", "glory"]) uniforms[name] = number();
  Object.assign(uniforms, {portalAt: vector(), portalN: vector(), portalInto: {value: new THREE.Matrix3()}});
  for (const name of ["kindA", "kindB", "bodyFirst", "behind"]) uniforms[name] = number();
  const marcher = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false}));
  quad.frustumCulled = false;
  marcher.add(quad);
  const flat = new THREE.Camera();

  const stage = buildStage(renderer, {glow: 0.45, glowRadius: 0.55, glowFrom: 0.85, contrast: 0.28});
  const shown = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {map: {value: target.texture}}, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform sampler2D map; varying vec2 vAt; void main() { gl_FragColor = texture2D(map, vAt); }",
  }));
  shown.frustumCulled = false;
  stage.scene.add(shown);

  const strips = Math.max(1, Math.ceil((size.x * size.y) / STRIP_PIXELS));
  const pixel = new Uint16Array(4);
  const measured = {isOn: false, slowest: 0, all: 0};

  function render(t, split = 0) {
    target.scissorTest = true;
    measured.slowest = 0;
    measured.all = 0;
    // A first wait, so that the first strip is not charged with the work before it
    if (measured.isOn) renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel);
    for (let strip = 0; strip < strips; strip += 1) {
      const from = Math.floor((strip * size.y) / strips);
      const to = Math.floor(((strip + 1) * size.y) / strips);
      target.scissor.set(0, from, size.x, to - from);
      renderer.setRenderTarget(target);
      const began = performance.now();
      renderer.render(marcher, flat);
      renderer.getContext().flush();
      // On a very large picture wait for each strip, so the driver never holds several in one piece of work
      if (strips > 12 || measured.isOn) renderer.readRenderTargetPixels(target, 0, from, 1, 1, pixel);
      const took = performance.now() - began;
      measured.slowest = Math.max(measured.slowest, took);
      measured.all += took;
    }
    target.scissorTest = false;
    renderer.setRenderTarget(null);
    stage.render(t, split);
  }

  return {uniforms, render, strips, measured, isTall: stage.isTall};
}
