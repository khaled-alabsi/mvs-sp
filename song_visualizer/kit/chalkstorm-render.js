// Draws the marched chalk desert of `chalkstorm` in strips, so that no draw call runs long, and lays the stage's glow over it.
import * as THREE from "three";
import {FRAGMENT, VERTEX} from "./chalkstorm-glsl.js";
import {buildStage} from "./stage.js";

const STRIP_PIXELS = 1920 * 60;           // one draw call marches no more than this
const NUMBER_NAMES = ["lens", "time", "lift", "bend", "bars", "handX", "handY", "face", "curl", "wheels", "roll", "kick", "flash", "dust", "white", "spin", "isNamed", "none"];
const PLACE_NAMES = ["eye", "sun", "fire", "storm"];

// The name as it is cast into a plate: over the hole, inside the inner ring of the face
function paintName() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 1024}), pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 1024, 1024);
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "800 150px Arial, sans-serif";
  pen.fillText("PJ ABSI", 512, 250, 620);
  return new THREE.CanvasTexture(canvas);
}

export function buildChalkDesert(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, depthBuffer: false});
  const uniforms = {size: {value: size.clone()}, turn: {value: new THREE.Matrix3()}, named: {value: paintName()}, bands: {value: new Float32Array(64)},
                    bolts: {value: Array.from({length: 3}, () => new THREE.Vector4(0, 0, -200, 0))}, slams: {value: Array.from({length: 3}, () => new THREE.Vector3(9, 0, 0))}};
  for (const name of PLACE_NAMES) uniforms[name] = {value: new THREE.Vector3()};
  for (const name of NUMBER_NAMES) uniforms[name] = {value: 0};
  const marcher = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false}));
  quad.frustumCulled = false;
  marcher.add(quad);
  const flat = new THREE.Camera();

  const stage = buildStage(renderer, {glow: 0.4, glowRadius: 0.6, glowFrom: 0.9, contrast: 0.3, tallWider: 1});
  const shown = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {map: {value: target.texture}}, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform sampler2D map; varying vec2 vAt; void main() { gl_FragColor = texture2D(map, vAt); }",
  }));
  shown.frustumCulled = false;
  stage.scene.add(shown);

  const strips = Math.max(1, Math.ceil((size.x * size.y) / STRIP_PIXELS)), pixel = new Uint16Array(4), matrix = new THREE.Matrix4();

  // `view`: {eye, to, fov, roll}
  function render(t, view, split) {
    const {camera} = stage;
    camera.position.copy(view.eye);
    camera.up.set(Math.sin(view.roll), Math.cos(view.roll), 0);
    camera.lookAt(view.to);
    camera.updateMatrixWorld();
    matrix.extractRotation(camera.matrixWorld);
    uniforms.turn.value.setFromMatrix4(matrix);
    uniforms.eye.value.copy(view.eye);
    uniforms.lens.value = Math.tan((view.fov * Math.PI) / 360);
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

  return {uniforms, render, stage, isTall: stage.isTall};
}
