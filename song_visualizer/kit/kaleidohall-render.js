// Draws the mirrored hall of the effect `kaleidohall` in strips into its own target, so that no single draw call runs long on a large picture,
// and lays it on the stage that gives it glow and grain. The wings of the moth and the scratched name are painted here.
import * as THREE from "three";
import {buildStage} from "./stage.js";
import {FINS, MOST_WALLS} from "./kaleidohall-forms.js";
import {FRAGMENT, VERTEX} from "./kaleidohall-glsl.js";

const STRIP_PIXELS = 1920 * 180;          // one draw call marches no more than this
const NUMBER_NAMES = ["time", "bass", "mid", "high", "beat", "fold", "curl", "grow", "tiltOut", "tiltIn", "bladeWide", "lens", "hall0", "spin", "spinCopy", "own", "blaze",
                      "wake", "broken", "brokenRow", "plain", "copyShift", "season", "seasonShare", "mothHall", "mothWide", "flap", "nameOn"];

function paintName() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 768, height: 128});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 768, 128);
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "700 84px Arial, sans-serif";
  pen.letterSpacing = "14px";
  pen.fillText("PJ ABSI", 384, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

// The right pair of wings of a white moth, seen from above: the body at the left edge, the head at the top
function paintWing(random) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 640});
  const pen = canvas.getContext("2d");
  const shapeList = [
    // the hind wing first, the fore wing lies over it
    {path: "M0 300 C120 300 250 330 318 420 C350 480 330 560 262 588 C190 606 110 560 60 470 C30 420 10 380 0 360 Z", root: [0, 330], far: 330, spread: [0.05, 1.25]},
    {path: "M0 220 C70 130 230 40 440 28 C500 30 505 70 480 130 C450 210 400 290 330 340 C250 380 120 372 0 330 Z", root: [0, 270], far: 500, spread: [-0.62, 0.5]},
  ];
  for (const {path, root, far, spread} of shapeList) {
    const shape = new Path2D(path);
    pen.save();
    pen.clip(shape);
    const cloth = pen.createRadialGradient(...root, 20, ...root, far);
    cloth.addColorStop(0, "#d8c9b4");
    cloth.addColorStop(0.25, "#f6f0e6");
    cloth.addColorStop(0.75, "#fffdf8");
    cloth.addColorStop(1, "#d9cdbd");
    pen.fillStyle = cloth;
    pen.fillRect(0, 0, 512, 640);
    // veins that fork, bands of darker scales near the rim, dust
    pen.strokeStyle = "rgba(120,98,76,0.5)";
    for (let vein = 0; vein < 9; vein += 1) {
      const angle = spread[0] + ((spread[1] - spread[0]) * vein) / 8;
      pen.lineWidth = 2.4;
      pen.beginPath();
      pen.moveTo(...root);
      const at = (share, bent) => [root[0] + Math.cos(angle + bent) * far * share, root[1] + Math.sin(angle + bent) * far * share];
      pen.quadraticCurveTo(...at(0.45, -0.07), ...at(1.05, 0.03));
      pen.moveTo(...at(0.62, -0.02));
      pen.lineTo(...at(1.05, -0.05));
      pen.stroke();
    }
    for (const [share, tint, wide] of [[0.62, "rgba(150,120,92,0.35)", 9], [0.72, "rgba(110,84,66,0.45)", 5], [0.9, "rgba(150,120,92,0.4)", 7]]) {
      pen.strokeStyle = tint;
      pen.lineWidth = wide;
      pen.beginPath();
      for (let step = 0; step <= 40; step += 1) {
        const angle = -0.95 + (2.4 * step) / 40;
        const long = far * (share + 0.018 * Math.sin(step * 1.7));
        pen.lineTo(root[0] + Math.cos(angle) * long, root[1] + Math.sin(angle) * long);
      }
      pen.stroke();
    }
    for (let grain = 0; grain < 5000; grain += 1) {
      pen.fillStyle = random() < 0.5 ? "rgba(255,255,255,0.35)" : "rgba(130,104,82,0.2)";
      pen.fillRect(random() * 512, random() * 640, 2, 4);
    }
    pen.restore();
    pen.strokeStyle = "rgba(190,170,148,0.95)";
    pen.lineWidth = 5;
    pen.stroke(shape);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildMirrors(renderer, random) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, depthBuffer: false});
  const uniforms = {size: {value: size.clone()}, bands: {value: new Float32Array(FINS)}, walls: {value: Array.from({length: MOST_WALLS}, () => new THREE.Vector4(1, 0, 0, 1))},
                    wallCount: {value: 5}, eye: {value: new THREE.Vector3()}, turn: {value: new THREE.Matrix3()}, colours: {value: Array.from({length: 30}, () => new THREE.Color())},
                    mothAt: {value: new THREE.Vector3()}, mothIn: {value: new THREE.Matrix3()}, lidUp: {value: new THREE.Vector2(0, 1)}, wing: {value: paintWing(random)}, named: {value: paintName()}};
  for (const name of NUMBER_NAMES) uniforms[name] = {value: 0};
  const marcher = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false}));
  quad.frustumCulled = false;
  marcher.add(quad);
  const flat = new THREE.Camera();

  const stage = buildStage(renderer, {glow: 0.35, glowRadius: 0.55, glowFrom: 0.9, contrast: 0.5});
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
