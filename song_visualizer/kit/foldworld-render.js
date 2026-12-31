// Draws a folded world of the kit `foldworld` in strips into its own target, so that no single draw call runs long on a large picture, and lays it on the stage that
// gives it glow and grain. `look` holds the effect's own GLSL (relief, matter, sky, over) and the names of its own numbers; `hasWholeBodies: true` lets the eye look
// through the thin scraps which the folds of some worlds tear off the bodies. `hasWallBehind: true` is for a sky() that draws a wall: far bodies then melt into the
// effect's own mistOf(rd) and not into sky(rd), or one would see the wall through them.
import * as THREE from "three";
import {buildStage} from "./stage.js";
import {FOLD_FORMS, FOLD_MAIN} from "./foldworld-forms.js";

const STRIP_PIXELS = 1920 * 90;           // one draw call marches no more than this
const NUMBER_NAMES = ["time", "bass", "mid", "high", "beat", "lens", "wake", "blaze", "hue", "grow", "box_", "inner", "outer", "flat_", "big", "small", "whole", "onward", "kind",
                      "waveAt", "waveOn", "tagWide"];

// The name, that glows in the small plate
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

// `shared`: another picture whose target and stage this one uses, for worlds of different designs in one dive, see foldworld-visits.js
export function buildFoldPicture(renderer, look, shared = null) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = shared?.target ?? new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, depthBuffer: false});
  const uniforms = {size: {value: size.clone()}, bands: {value: new Float32Array(64)}, tints: {value: Array.from({length: 4}, () => new THREE.Color())}, named: {value: paintName()}, gate: {value: new THREE.Vector4(0, 0, 1, 0)}};
  for (const name of ["turn", "tagTurn", "turned_", "back"]) uniforms[name] = {value: new THREE.Matrix3()};
  for (const name of ["eye", "sun", "tagAt", "goal", "move_", "events"]) uniforms[name] = {value: new THREE.Vector3()};
  for (const name of [...NUMBER_NAMES, ...look.numbers]) uniforms[name] = {value: 0};
  if (look.hasVisits) Object.assign(uniforms, {portAt: {value: new THREE.Vector3()}, portTint: {value: new THREE.Color()}, portTurn: {value: new THREE.Matrix3()}, portWide: {value: 0}, portKind: {value: 0}, nearBy: {value: 1}, portOwn: {value: new THREE.Vector4(0, 0, 0, -1)}, crop: {value: new THREE.Vector4()}});
  const own = look.numbers.length ? `uniform float ${look.numbers.join(", ")};\n` : "";
  const marcher = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `${look.hasWholeBodies ? "#define WHOLE_BODIES\n" : ""}${look.hasWallBehind ? "#define WALL_BEHIND\n" : ""}${look.hasVisits ? "#define VISITS\n" : ""}${FOLD_FORMS}${own}${FOLD_MAIN}\n${look.glsl}`,
  }));
  quad.frustumCulled = false;
  marcher.add(quad);
  const flat = new THREE.Camera();

  const stage = shared?.stage ?? buildStage(renderer, {glow: 0.5, glowRadius: 0.75, glowFrom: 0.8, contrast: 0.4, ...look.stage});
  const shown = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {map: {value: target.texture}}, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform sampler2D map; varying vec2 vAt; void main() { gl_FragColor = texture2D(map, vAt); }",
  }));
  shown.frustumCulled = false;
  if (!shared) stage.scene.add(shown);

  const strips = Math.max(1, Math.ceil((size.x * size.y) / STRIP_PIXELS));
  const pixel = new Uint16Array(4);

  // Draws the world into the target; with `isFirst` false it is laid beside what is in it already, on the other side of a gate
  function march(isFirst = true) {
    const clears = renderer.autoClear;
    renderer.autoClear = isFirst;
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
    renderer.autoClear = clears;
  }
  const show = (t, split = 0) => stage.render(t, split);
  const render = (t, split = 0) => { march(); show(t, split); };

  return {uniforms, march, show, render, target, stage, isTall: stage.isTall, texture: target.texture};      // `texture`: the world as march() drew it, for a picture that lays it into its own
}
