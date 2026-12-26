// Draws the marched room of `heavybag` in strips, so that no draw call runs long, and lays the sand of the burst bag over it: 70,000 grains that fly by a formula.
import * as THREE from "three";
import {buildStage} from "./stage.js";
import {BAG} from "./heavybag-boxer.js";
import {FRAGMENT, VERTEX} from "./heavybag-glsl.js";

const STRIP_PIXELS = 1920 * 60;           // one draw call marches no more than this
const GRAINS = 70000;
const NUMBER_NAMES = ["lens", "time", "power", "angle", "sway", "twist", "heat", "kick", "cold", "smoke", "torn", "taped", "manOn", "dust", "burst", "blue", "none"];

// The name, stamped small into the leather
function paintName() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 256}), pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 1024, 256);
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "800 176px Arial, sans-serif";
  pen.letterSpacing = "22px";
  pen.fillText("PJ ABSI", 522, 134, 960);
  return new THREE.CanvasTexture(canvas);
}

// `show(age, falling, bands, kick)`: `age` since the bag burst, `falling` since the sand was let go again
function buildSand(random) {
  const start = new Float32Array(GRAINS * 3), way = new Float32Array(GRAINS * 3), own = new Float32Array(GRAINS * 3);
  for (let n = 0; n < GRAINS; n += 1) {
    const turn = random() * Math.PI * 2, up = random() * 1.7 - 0.7, flat = Math.sqrt(Math.max(0, 1 - up * up * 0.5)), isJet = random() < 0.4, far = Math.cbrt(random());
    start.set([BAG.x + (random() - 0.5) * 0.3, BAG.y - 0.35 + random() * 0.8, 0.16 + random() * 0.1], n * 3);
    // most grains stand as a shell round the bag, the others as jets out of the rent
    if (isJet) way.set([(random() - 0.5) * 1.1, (random() - 0.35) * 0.9, 0.5 + far * 2.1], n * 3);
    else way.set([Math.cos(turn) * flat * (0.55 + 1.5 * far), up * (0.4 + 0.9 * far), Math.sin(turn) * flat * (0.55 + 1.3 * far) - 0.1], n * 3);
    own.set([random(), 0.5 + random() * random() * 2.6, random()], n * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(start, 3));
  geometry.setAttribute("aWay", new THREE.BufferAttribute(way, 3));
  geometry.setAttribute("aOwn", new THREE.BufferAttribute(own, 3));
  const uniforms = {age: {value: -1}, falling: {value: 0}, kick: {value: 0}, bands: {value: new Float32Array(64)}, bulb: {value: new THREE.Vector3()}, power: {value: 0}, high: {value: 1080},
                    low_: {value: new THREE.Vector3()}, high_: {value: new THREE.Vector3()}};
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `attribute vec3 aWay, aOwn; uniform float age, falling, kick, power, high, bands[64]; uniform vec3 bulb, low_, high_; varying vec3 vColour; varying float vShow;
      void main() {
        float out_ = 1.0 - exp(-age * 6.5), level = bands[int(aOwn.x * 63.0)];
        vec3 place = position + aWay * (out_ * (0.8 + 0.42 * level) + 0.045 * age + 0.05 * kick * out_); float turn = age * 0.09; vec3 mid = vec3(${BAG.x.toFixed(2)}, 0.0, 0.0), v = place - mid;
        place = mid + vec3(v.x * cos(turn) - v.z * sin(turn), v.y + 0.02 * sin(age * 1.4 + aOwn.z * 40.0), v.x * sin(turn) + v.z * cos(turn));
        place.y -= 4.9 * falling * falling * (0.8 + 0.4 * aOwn.z); bool lies = place.y < 0.015; place.y = max(place.y, 0.012 + 0.02 * aOwn.z);
        place.x = clamp(place.x, -4.1, 5.7); place.z = clamp(place.z, -2.15, 6.3);
        // hidden behind the bag
        vec3 u = place - cameraPosition, w = high_ - low_, r = cameraPosition - low_; float a = dot(u, u), b = dot(u, w), c = dot(w, w), d = dot(u, r), e = dot(w, r), f = max(a * c - b * b, 1e-6), s = clamp((b * e - c * d) / f, 0.0, 1.0), h = clamp((b * s + e) / c, 0.0, 1.0); float gap = length(r + u * s - w * h);
        vShow = age < 0.0 || (gap < 0.235 && s < 0.97) ? 0.0 : 1.0;
        vec3 l = bulb - place; float grey = 0.6 + 0.7 * aOwn.z; vColour = vec3(0.62, 0.4, 0.22) * grey * (vec3(1.0, 0.66, 0.36) * power / (dot(l, l) + 0.15) * 1.25 + vec3(0.05, 0.07, 0.12) + vec3(0.5, 0.11, 0.03) * level);
        vec4 seen = modelViewMatrix * vec4(place, 1.0); gl_Position = vShow > 0.5 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0); if (-seen.z < 0.45) vShow = 0.0; gl_PointSize = clamp(aOwn.y * 0.0045 * high / max(-seen.z, 0.15), 1.3, high * 0.0085) * (lies ? 0.75 : 1.0);
      }`,
    fragmentShader: `varying vec3 vColour; varying float vShow; void main() { vec2 v = gl_PointCoord - 0.5; float r = length(v); if (r > 0.5) discard; gl_FragColor = vec4(vColour * (1.15 - 1.1 * dot(v, vec2(0.6, 0.8)) - r * 0.5), smoothstep(0.5, 0.36, r) * vShow); }`}));
  points.frustumCulled = false;
  points.renderOrder = 2;
  return {points, uniforms};
}

export function buildRoom(renderer, random) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, depthBuffer: false});
  const uniforms = {size: {value: size.clone()}, turn: {value: new THREE.Matrix3()}, named: {value: paintName()}, bands: {value: new Float32Array(64)},
                    J: {value: Array.from({length: 13}, () => new THREE.Vector2())}, dents: {value: [0, 1, 2].map(() => new THREE.Vector3(1.4, 9, 0))}};
  for (const name of ["eye", "bulb", "bulbHome"]) uniforms[name] = {value: new THREE.Vector3()};
  for (const name of NUMBER_NAMES) uniforms[name] = {value: 0};
  const marcher = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false}));
  quad.frustumCulled = false;
  marcher.add(quad);
  const flat = new THREE.Camera();

  const stage = buildStage(renderer, {glow: 0.4, glowRadius: 0.6, glowFrom: 0.9, contrast: 0.4, tallWider: 1});
  const shown = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {map: {value: target.texture}}, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform sampler2D map; varying vec2 vAt; void main() { gl_FragColor = texture2D(map, vAt); }",
  }));
  shown.frustumCulled = false;
  shown.renderOrder = -1;
  stage.scene.add(shown);
  const sand = buildSand(random);
  stage.scene.add(sand.points);
  sand.uniforms.high.value = size.y;

  const strips = Math.max(1, Math.ceil((size.x * size.y) / STRIP_PIXELS)), pixel = new Uint16Array(4), matrix = new THREE.Matrix4();

  // `view`: {eye, to, fov, roll}
  function render(t, view, split) {
    const {camera} = stage;
    camera.fov = view.fov;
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

  return {uniforms, sand: sand.uniforms, render, stage, isTall: stage.isTall};
}
