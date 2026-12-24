// What every part of the effect `tops` shares: noise, painted textures, the turning sky, the light the shining things mirror, and the lens.
import * as THREE from "three";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
import {RenderPass} from "three/addons/postprocessing/RenderPass.js";
import {ShaderPass} from "three/addons/postprocessing/ShaderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {REPAIR} from "./stage.js";
import {buildRandom} from "./song.js";

export const TAU = Math.PI * 2;

export const NOISE_GLSL = `
  float chance2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance2(i), chance2(i + vec2(1, 0)), f.x), mix(chance2(i + vec2(0, 1)), chance2(i + vec2(1, 1)), f.x), f.y);
  }
  float cloud2(vec2 p) { return noise2(p) * 0.55 + noise2(p * 2.07 + 3.1) * 0.3 + noise2(p * 4.3 + 7.7) * 0.15; }
  vec3 rainbow(float share) { return 0.5 + 0.5 * cos(6.2831853 * (share + vec3(0.0, 0.33, 0.67))); }
`;

export function buildCanvasTexture(width, height, paint, {colour = true, seed = 1} = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height, buildRandom(seed * 131 + width + height));
  const texture = new THREE.CanvasTexture(canvas);
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, z);
  return made;
}

let softDot = null;
export function softTexture() {
  softDot ??= buildCanvasTexture(128, 128, (pen) => {
    const soft = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    soft.addColorStop(0, "rgba(255,255,255,1)");
    soft.addColorStop(0.25, "rgba(255,255,255,0.5)");
    soft.addColorStop(0.6, "rgba(255,255,255,0.1)");
    soft.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = soft;
    pen.fillRect(0, 0, 128, 128);
  });
  return softDot;
}

export function buildGlow(colour, size, opacity = 1) {
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: softTexture(), color: colour, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
  glow.scale.setScalar(size);
  return glow;
}

// Many soft points: `set(i, x, y, z, size, r, g, b)`, then `finish(count)`
export function buildPoints(most) {
  const geometry = new THREE.BufferGeometry();
  const place = new Float32Array(most * 3), colour = new Float32Array(most * 3), size = new Float32Array(most);
  geometry.setAttribute("position", new THREE.BufferAttribute(place, 3));
  geometry.setAttribute("aColour", new THREE.BufferAttribute(colour, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  const material = new THREE.ShaderMaterial({
    vertexShader: `attribute vec3 aColour; attribute float aSize; varying vec3 vColour;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vColour = aColour;
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(aSize * 700.0 * projectionMatrix[1][1] / max(-view.z, 0.5), 0.0, 60.0);
      }`,
    fragmentShader: `varying vec3 vColour;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = exp(-d * d * 3.0) * (1.0 - smoothstep(0.8, 1.0, d));
        gl_FragColor = vec4(vColour * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.set = (i, x, y, z, s, r, g, b) => {
    place[i * 3] = x; place[i * 3 + 1] = y; place[i * 3 + 2] = z;
    colour[i * 3] = r; colour[i * 3 + 1] = g; colour[i * 3 + 2] = b;
    size[i] = s;
  };
  points.finish = (count = most) => {
    geometry.setDrawRange(0, Math.min(most, count));
    for (const name of ["position", "aColour", "aSize"]) geometry.attributes[name].needsUpdate = true;
  };
  return points;
}

// ---- the sky ----

// One dome for every land. `marks` are what the extreme events leave behind: tower rings, the drill's night, the galaxy's arms
export function buildSky() {
  const colour = () => ({value: new THREE.Color()});
  const uniforms = {uTop: colour(), uMid: colour(), uLow: colour(), uCloud: colour(), uSun: colour(), uSunDir: {value: new THREE.Vector3(0, 0.3, -1).normalize()},
    uCover: {value: 0.4}, uStars: {value: 0}, uAurora: {value: 0}, uShell: {value: 0}, uTime: {value: 0}, uBeat: {value: 0},
    uRings: {value: 0}, uArms: {value: 0}, uTurn: {value: 0}, uShellEye: {value: new THREE.Vector3(0, 0.4, -1).normalize()}};
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: `uniform vec3 uTop, uMid, uLow, uCloud, uSun, uSunDir; uniform float uCover, uStars, uAurora, uShell, uTime, uBeat, uRings, uArms, uTurn;
      uniform vec3 uShellEye; varying vec3 vWay; ${NOISE_GLSL}
      void main() {
        vec3 w = normalize(vWay);
        vec3 colour = w.y > 0.0 ? mix(uMid, uTop, smoothstep(0.0, 0.6, w.y)) : mix(uMid, uLow, smoothstep(0.0, -0.35, w.y));
        float round_ = atan(w.x, -w.z);
        // the noise is read on a circle, so it has no seam where the angle jumps
        vec2 ring_ = w.xz / max(length(w.xz), 0.001);
        vec2 q = ring_ * 2.6 + vec2(uTime * 0.012 + w.y * 5.0, w.y * 8.0);
        float bent = cloud2(q + cloud2(q * 1.7) * 1.7);
        float cover = smoothstep(1.0 - uCover, 1.0 - uCover + 0.35, bent) * smoothstep(-0.05, 0.12, w.y);
        colour = mix(colour, uCloud * (0.8 + 0.4 * cloud2(q * 3.1)), cover * 0.85);
        float near_ = max(dot(w, uSunDir), 0.0);
        colour += uSun * (pow(near_, 800.0) * 2.0 + pow(near_, 14.0) * 0.45 + pow(near_, 3.0) * 0.12);
        if (uStars > 0.0) {
          // the stars turn about a point high in the north
          float c = cos(uTurn * 0.35), s = sin(uTurn * 0.35);
          vec3 pole = normalize(vec3(0.0, 0.55, -1.0)), e1 = vec3(1.0, 0.0, 0.0), e2 = cross(pole, e1);
          float along = dot(w, pole), a = dot(w, e1), b = dot(w, e2);
          float away = acos(clamp(along, -1.0, 1.0)), at = atan(b, a) + uTurn * 0.35;
          vec2 cell = vec2(away * 150.0, at * 90.0);
          float one = chance2(floor(cell));
          float star = step(0.975, one) * smoothstep(0.42, 0.08, length(fract(cell) - 0.5));
          colour += mix(vec3(1.0, 0.85, 0.6), vec3(0.6, 0.8, 1.0), chance2(floor(cell) + 3.0)) * star * uStars * (1.3 + uBeat);
          // soft clouds of the milky way, read from the direction itself so they never stand as bars
          vec3 r = vec3(cos(at) * sin(away), sin(at) * sin(away), cos(away));
          float band = (cloud2(r.xy * 4.0 + r.z * 1.7) + cloud2(r.yz * 4.0 + r.x * 2.3 + 11.0)) * 0.5;
          colour += rainbow(away * 0.3 + 0.55) * smoothstep(0.42, 0.85, band) * uStars * 0.14;
        }
        if (uAurora > 0.0) {
          float fold = cloud2(ring_ * 2.8 + sin(w.y * 7.0 + uTime * 0.3) * 0.25 + uTime * 0.09);
          float ray = 0.7 + 0.3 * noise2(ring_ * 26.0 + fold * 4.0 + uTime * 0.5);
          float curtain = smoothstep(0.34, 0.88, fold) * smoothstep(0.0, 0.3, w.y) * smoothstep(0.85, 0.1, w.y);
          colour += mix(vec3(0.1, 0.9, 0.45), vec3(0.5, 0.2, 0.9), smoothstep(0.18, 0.45, w.y)) * curtain * ray * uAurora * (0.75 + 0.45 * uBeat);
        }
        if (uShell > 0.0) {
          // the inside of a shell: one tube of mother of pearl that winds up overhead, ever tighter, into a bright eye
          vec3 axis = uShellEye, e1 = normalize(cross(axis, vec3(0.0, 1.0, 0.0))), e2 = cross(e1, axis);
          float away = acos(clamp(dot(w, axis), -1.0, 1.0)), at = atan(dot(w, e2), dot(w, e1));
          // the turn opens so fast that the eye reads one spiral, never rings
          float wound = log(away + 0.012) * 1.05 - at / 6.2831853 + uTurn * 0.04;
          float whorl = fract(wound);
          // across one turn of the tube: a deep seam, the swelling wall with its highlight, the next seam
          float swell = pow(clamp(sin(3.14159265 * whorl), 0.0, 1.0), 0.7);
          float shine = exp(-pow((whorl - 0.64) * 8.0, 2.0));
          // the walls of its chambers, bent like sails, cross the tube one behind the other
          float chamber = fract((at + 6.2831853 * floor(wound)) * 2.2282 + sin(3.14159265 * whorl) * 0.9);
          float sail = smoothstep(0.0, 0.55, chamber) * smoothstep(1.0, 0.9, chamber);
          // the shell's fine growth lines
          float grow = 0.5 + 0.5 * sin(at * 56.0 + whorl * 9.0 + sin(at * 7.0) * 2.0);
          float cloudy = cloud2(vec2(cos(at), sin(at)) * 3.0 + wound * 2.3);
          vec3 pearl = mix(vec3(0.6, 0.34, 0.4), vec3(0.94, 0.84, 0.74), cloudy * 0.6 + chamber * 0.4);
          pearl += (rainbow(whorl * 0.7 + chamber * 0.4 + at * 0.318) - 0.45) * (0.34 + 0.2 * shine);
          vec3 inside = pearl * (0.08 + 0.76 * swell) * (0.35 + 0.65 * sail) * (0.92 + 0.08 * grow) + vec3(1.0, 0.95, 0.9) * shine * sail * (0.3 + 0.14 * uBeat);
          // the eye: small and bright, with a soft light round it
          inside = mix(inside, vec3(1.05, 0.95, 0.75), exp(-away * away * 190.0));
          inside += vec3(1.0, 0.72, 0.45) * exp(-away * 6.0) * (0.34 + uBeat * 0.2);
          inside = clamp(inside, 0.0, 1.1);
          colour = mix(colour, inside * inside, uShell);
        }
        if (uRings > 0.0) {
          // left by the tower: rings of coloured light that stand round the top of the sky and turn
          float high = acos(clamp(w.y, -1.0, 1.0));
          float ring = fract(high * 5.5 - 0.25 * sin(round_ * 3.0 + uTurn) - uTime * 0.05);
          float line = smoothstep(0.2, 0.0, abs(ring - 0.5) - 0.06) * step(0.0, w.y);
          colour += rainbow(floor(high * 5.5) * 0.17 + uTime * 0.03) * line * uRings * (0.2 + 0.2 * uBeat) * smoothstep(0.02, 0.2, w.y) * (1.0 - uShell * 0.85);
        }
        if (uArms > 0.0) {
          // left by the galaxy: arms of light that wind across the sky
          vec3 axis = normalize(vec3(-0.35, 0.75, -0.55)), e1 = normalize(cross(axis, vec3(0.0, 1.0, 0.0))), e2 = cross(e1, axis);
          float away = acos(clamp(dot(w, axis), -1.0, 1.0)), at = atan(dot(w, e2), dot(w, e1));
          float arm = pow(clamp(0.5 + 0.5 * cos(at * 3.0 - away * 7.0 + uTurn), 0.0, 1.0), 5.0);
          float dust = cloud2(vec2(cos(at - away * 1.6), sin(at - away * 1.6)) * 7.0 + away * vec2(9.0, -6.0));
          // inside the shell its wall stays itself
          colour += rainbow(away * 0.35 + 0.05) * arm * (0.2 + dust * dust) * uArms * 0.55 * smoothstep(2.0, 0.5, away) * smoothstep(-0.02, 0.15, w.y) * (1.0 - uShell * 0.85);
          colour += vec3(1.0, 0.85, 0.6) * exp(-away * 7.0) * uArms * 0.7 * (1.0 - uShell);
        }
        gl_FragColor = vec4(colour, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), material);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  dome.uniforms = uniforms;
  return dome;
}

// What brass, enamel and glass mirror: a warm ground, a cool sky and three windows of light
export function buildEnvironment(renderer) {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vWay;
      void main() {
        vec3 w = normalize(vWay);
        vec3 colour = w.y > 0.0 ? mix(vec3(0.75, 0.55, 0.45), vec3(0.16, 0.25, 0.5), smoothstep(0.0, 0.7, w.y)) : mix(vec3(0.45, 0.26, 0.14), vec3(0.08, 0.05, 0.06), smoothstep(0.0, -0.6, w.y));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  scene.add(dome);
  const window_ = (colour, strength, x, y, z, wide, high) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide}));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  };
  window_(0xffe0b0, 3.4, 9, 8, 7, 4, 8);
  window_(0x70b0ff, 2.6, -11, 3, 3, 2, 12);
  window_(0xff60b0, 2.0, -3, 2, -12, 10, 1.4);
  window_(0xfff4e0, 1.6, 0, 13, -2, 12, 3);
  const maker = new THREE.PMREMGenerator(renderer);
  const texture = maker.fromScene(scene, 0.015, 0.1, 100).texture;
  maker.dispose();
  return texture;
}

// ---- the lens ----

const LENS = {
  uniforms: {tDiffuse: {value: null}, uTime: {value: 0}, uSplit: {value: 0}, uFlash: {value: 0}, uFlashColour: {value: new THREE.Color(1.0, 0.86, 0.62)},
             uGone: {value: 0}, uSwirl: {value: 0}},
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uSplit, uFlash, uGone, uSwirl; uniform vec3 uFlashColour; varying vec2 vUv;
    float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 away = vUv - 0.5;
      float round_ = uSwirl * exp(-dot(away, away) * 7.0);
      vec2 uv = 0.5 + mat2(cos(round_), sin(round_), -sin(round_), cos(round_)) * away;
      vec2 shift = away * min(uSplit, 1.0) * 0.011;
      vec3 colour = vec3(texture2D(tDiffuse, uv + shift).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - shift).b);
      vec3 deep = clamp(colour, 0.0, 1.0);
      deep = deep * deep * (3.0 - 2.0 * deep);
      colour = mix(colour, deep, 0.2);
      colour = mix(vec3(dot(colour, vec3(0.3, 0.59, 0.11))), colour, 1.1);
      colour *= 1.0 - 0.45 * dot(away, away);
      colour += (chance(gl_FragCoord.xy + fract(uTime * 13.0) * 91.0) - 0.5) * 0.018;
      colour = mix(colour, uFlashColour, clamp(uFlash, 0.0, 0.85));
      colour = mix(colour, vec3(0.42, 0.27, 0.16) * (1.1 - dot(away, away)), uGone);
      gl_FragColor = vec4(colour, 1.0);
    }`,
};

export function buildPipeline(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4});
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(size, 0.34, 0.45, 0.93);
  const lens = new ShaderPass(LENS);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new ShaderPass(REPAIR));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(lens);

  return {bloom, render(t, {split = 0, flash = 0, gone = 0, swirl = 0} = {}) {
    Object.assign(lens.uniforms.uTime, {value: t});
    lens.uniforms.uSplit.value = split;
    lens.uniforms.uFlash.value = flash;
    lens.uniforms.uGone.value = gone;
    lens.uniforms.uSwirl.value = swirl;
    composer.render();
  }};
}
