// The film of the effect `silentfilm`: the scene is drawn once in colour, and this pass turns it into a silent film of a hundred years ago.
// Sound is colour: waves run out from the horn's place, and only where one has passed is the picture left in its colours. The pass also lays on
// the grain, the scratches and the flicker, jumps a frame, shows the strip's holes, whites the screen, and burns a hole through to another scene.
import * as THREE from "three";

export const WAVES = 4;

// shared by the pass and by every material that changes where a wave has passed
export const alive = {
  uOrigin: {value: new THREE.Vector3(0, 2, -2)},
  uStay: {value: 0},
  uWave: {value: Array.from({length: WAVES}, () => new THREE.Vector4())},        // front's distance, length of colour behind it, strength
};

export const ALIVE_GLSL = `
  uniform vec3 uOrigin; uniform float uStay; uniform vec4 uWave[${WAVES}];
  float aliveAt(vec3 p) {
    float d = distance(p, uOrigin);
    float a = uStay;
    for (int i = 0; i < ${WAVES}; i++) {
      float r = uWave[i].x;
      a = max(a, uWave[i].z * (1.0 - smoothstep(r - 0.8, r + 0.3, d)) * smoothstep(r - uWave[i].y - 5.0, r - uWave[i].y, d));
    }
    return clamp(a, 0.0, 1.0);
  }`;

const step = (low, high, value) => {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
};

// the same, for parts that are swapped as a whole
export function aliveAt(point) {
  const d = point.distanceTo(alive.uOrigin.value);
  let a = alive.uStay.value;
  for (const {x: r, y: long, z: much} of alive.uWave.value) a = Math.max(a, much * (1 - step(r - 0.8, r + 0.3, d)) * step(r - long - 5, r - long, d));
  return Math.min(1, Math.max(0, a));
}

const VERTEX = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

const FRAGMENT = `
  uniform sampler2D picture, depth, behind;
  uniform mat4 unproject, world;
  uniform vec2 size;
  uniform float time, grain, flicker, jump, holes, white, hole, frame, hair, flare;
  uniform vec3 drop;                       // the drop of colour on the white screen: place and size
  uniform vec2 holeAt;
  varying vec2 vUv;
  ${ALIVE_GLSL}
  // no sine in it: with large numbers a sine hash repeats as a woven pattern of dots
  float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float cloudy(vec2 p) { return soft(p) * 0.55 + soft(p * 2.3) * 0.3 + soft(p * 5.1) * 0.15; }
  vec3 shade(sampler2D from, vec2 uv) {
    vec3 c = max(texture2D(from, uv).rgb, 0.0);
    // the light of bright things spreads a little, as in an old lens
    vec3 halo = vec3(0.0);
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 2.39996, r = (3.0 + float(i) * 1.3) / size.y * 1.4;
      halo += max(texture2D(from, uv + vec2(cos(a) * size.y / size.x, sin(a)) * r).rgb - 1.05, 0.0);
    }
    c += min(halo / 12.0, vec3(1.2)) * 0.6;
    return (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);          // a film's curve
  }
  void main() {
    float tick = floor(time * 18.0);
    vec2 uv = vUv;
    uv += (vec2(chance(vec2(tick, 1.0)), chance(vec2(tick, 2.0))) - 0.5) * 0.0022 * grain;        // the gate is never quite still
    uv.y = fract(uv.y + jump);
    vec3 c = shade(picture, uv);
    float z = texture2D(depth, uv).x;
    vec4 at = unproject * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
    vec3 spot = (world * vec4(at.xyz / at.w, 1.0)).xyz;
    float a = aliveAt(spot);
    float l = dot(c, vec3(0.3, 0.56, 0.14));
    // silver: the edges of things catch, the shadows stay open
    vec2 px = 1.6 / size;
    float around = (dot(shade(picture, uv + vec2(px.x, 0.0)) + shade(picture, uv - vec2(px.x, 0.0)) + shade(picture, uv + vec2(0.0, px.y)) + shade(picture, uv - vec2(0.0, px.y)), vec3(0.3, 0.56, 0.14))) * 0.25;
    float g = clamp(pow(l, 1.2) * 0.96 + (l - around) * 0.55, 0.0, 1.0);
    g = 0.03 + 0.92 * mix(g, g * g * (3.0 - 2.0 * g), 0.55);
    vec3 grey = g * vec3(1.02, 1.0, 0.95);
    vec3 rich = clamp(mix(vec3(l), c, 1.28), 0.0, 1.0);
    // the front of a wave burns for a moment
    float edge = 0.0;
    float d = distance(spot, uOrigin);
    for (int i = 0; i < ${WAVES}; i++) edge = max(edge, uWave[i].z * exp(-pow((d - uWave[i].x) / 0.55, 2.0)));
    c = mix(grey, rich, a);
    c += vec3(1.0, 0.55, 0.16) * edge * 0.55 * (1.0 - z * z * z * z * 0.0);
    float old = 1.0 - a * 0.75;
    if (hole > 0.0) {
      vec2 q = (vUv - holeAt) * vec2(size.x / size.y, 1.0);
      float reach = length(q) + (cloudy(q * 7.0) - 0.5) * 0.28 + (cloudy(q * 23.0 + 9.0) - 0.5) * 0.07;
      float out_ = reach - hole;
      vec3 next = shade(behind, vUv);
      // char and scorch on the frame that is left, a ragged glowing rim, the other place inside
      c = mix(c, c * vec3(0.45, 0.25, 0.1), (1.0 - smoothstep(0.02, 0.2, out_)) * step(0.0, out_));
      c = mix(c, vec3(0.06, 0.025, 0.01), 1.0 - smoothstep(0.0, 0.055, out_));
      c += vec3(1.6, 0.6, 0.08) * exp(-pow((out_ - 0.006) / 0.012, 2.0)) * (0.7 + 0.6 * soft(q * 40.0 + time * 9.0));
      if (out_ < 0.0) { c = next + vec3(1.2, 0.45, 0.05) * exp(out_ / 0.035) * 0.7; old = 0.12; }
    }
    // the white screen of the quiet part: only the lamp's flicker, and a drop of colour that crawls over the film
    if (white > 0.0) {
      vec3 sheet = vec3(0.9, 0.89, 0.85) * (0.94 + 0.06 * chance(vec2(tick, 5.0))) * (1.0 - 0.3 * pow(length(vUv - 0.5) * 1.3, 2.0));
      // dye dropped in water: a soft cloudy body, fingers that push out of it and fork into hairs, the colour thickest at their rims
      vec2 q = (vUv - drop.xy) * vec2(size.x / size.y, 1.0);
      vec2 w = q + (vec2(cloudy(q * 9.0 + time * 0.14), cloudy(q * 9.0 + 4.7 - time * 0.11)) - 0.5) * drop.z * 0.75;
      w += (vec2(cloudy(w * 26.0 + 2.0), cloudy(w * 26.0 + 8.0 - time * 0.2)) - 0.5) * drop.z * 0.22;
      float r = length(w) / drop.z;
      vec2 way = w / max(length(w), 1e-4);
      float finger = pow(cloudy(way * 3.6 + 11.0 + r * 0.25), 2.0) * 2.6;
      float body = 1.0 - smoothstep(0.72 + finger * 0.5, 0.82 + finger * 0.62, r);
      // hairs: the ridges of two noises, finer the further out, only just beyond the body
      float ridge1 = 1.0 - abs(soft(way * 11.0 + r * 1.7 - time * 0.1) * 2.0 - 1.0);
      float ridge2 = 1.0 - abs(soft(way * 27.0 + vec2(r * 5.0, -r * 3.0) + time * 0.08) * 2.0 - 1.0);
      float reach = 1.05 + finger * 0.95;
      float hairs = max(pow(ridge1, 9.0) * (1.0 - smoothstep(reach * 0.75, reach, r)), pow(ridge2, 12.0) * (1.0 - smoothstep(reach * 0.9, reach * 1.25, r))) * step(0.55, r);
      float there = max(body, hairs);
      vec3 ink = mix(vec3(0.82, 0.04, 0.2), vec3(1.0, 0.55, 0.02), smoothstep(0.35, 0.65, cloudy(w * 9.0 + time * 0.25)));
      ink = mix(ink, vec3(0.03, 0.28, 0.72), smoothstep(0.5, 0.72, cloudy(w * 7.0 + 13.0 - time * 0.2)));
      float thick = 0.42 + 0.58 * clamp(cloudy(w * 24.0 - time * 0.3) * 0.9 + smoothstep(0.55, 1.1, r / (1.0 + finger * 0.5)) * 0.6, 0.0, 1.0);
      // smaller drops that have only begun to open
      for (int i = 0; i < 7; i++) {
        float n = float(i), a = n * 2.39996, out_ = drop.z * (1.9 + chance(vec2(n, 3.0)) * 1.1);
        float small_ = drop.z * (0.04 + 0.11 * chance(vec2(n, 7.0)));
        vec2 m = q - vec2(cos(a), sin(a)) * out_;
        float spot_ = 1.0 - smoothstep(small_ * 0.7, small_ * 1.3, length(m) + (cloudy(m * 70.0 + n) - 0.5) * small_ * 1.6);
        there = max(there, spot_);
      }
      sheet = mix(sheet, sheet * mix(vec3(1.0), ink, thick), there);
      c = mix(c, sheet, white);
    }
    // the film itself: grain, scratches, dust, a hair, a burn mark, the flicker of the lamp
    vec2 cell = floor(gl_FragCoord.xy / max(1.0, floor(size.y / 540.0 + 0.5)));
    c += (chance(cell + mod(tick, 61.0) * vec2(17.0, 29.0)) - 0.5) * 0.055 * grain * old * old;
    for (int i = 0; i < 3; i++) {
      float n = float(i);
      float x = chance(vec2(floor(time * 3.0 + n * 0.7), n + 3.0));
      float there = step(0.45, chance(vec2(floor(time * 3.0 + n * 0.7), n + 11.0)));
      float line = 1.0 - smoothstep(0.0, 1.4 / size.x, abs(vUv.x - x - sin(vUv.y * 9.0 + tick) * 0.0012));
      c += line * there * (n == 1.0 ? -0.22 : 0.2) * old * step(0.25, soft(vec2(vUv.y * 5.0, tick + n)));
    }
    vec2 flat_ = vUv * vec2(size.x / size.y, 1.0);
    for (int i = 0; i < 5; i++) {
      vec2 p = vec2(chance(vec2(tick, float(i))) * size.x / size.y, chance(vec2(tick, float(i) + 20.0)));
      float r = 0.0015 + 0.004 * pow(chance(vec2(tick, float(i) + 40.0)), 3.0);
      c -= (1.0 - smoothstep(r * 0.5, r, length(flat_ - p) + (soft(flat_ * 300.0) - 0.5) * r)) * 0.5 * old;
    }
    if (hair > 0.0) {
      vec2 p = flat_ - vec2(0.28 * size.x / size.y + sin(time * 23.0) * 0.004, 0.16);
      float curl = p.y - 0.045 * sin(p.x * 31.0) - p.x * 0.35;
      c *= 1.0 - (1.0 - smoothstep(0.0006, 0.0022, abs(curl))) * step(abs(p.x), 0.085) * hair * 0.8;
    }
    if (flare > 0.0) {
      vec2 p = flat_ - vec2(size.x / size.y * 0.93, 0.8);
      float burn = 1.0 - smoothstep(0.02, 0.19, length(p) + (cloudy(p * 11.0 + tick) - 0.5) * 0.11);
      c = mix(c, vec3(1.0, 0.72, 0.35), burn * flare);
    }
    c *= 1.0 + (chance(vec2(tick, 9.0)) - 0.5) * 0.14 * flicker * old;
    vec2 away = vUv - 0.5;
    c *= 1.0 - (0.95 - a * 0.45) * pow(dot(away * vec2(0.96, 1.05), away), 1.25) * (1.0 - white);
    // the frame line when the picture jumps, and the strip's holes at the side
    if (jump != 0.0) c *= smoothstep(0.0, 0.007, abs(uv.y - 0.5 * (1.0 - sign(jump))));
    if (holes > 0.0) {
      float wide = 0.055 * holes * min(1.0, size.y / size.x * 1.6);
      if (vUv.x < wide) {
        vec2 p = vec2((vUv.x / wide - 0.5), fract((vUv.y + time * 1.7) * 9.0) - 0.5);
        float cut = 1.0 - smoothstep(0.0, 0.04, length(max(abs(p) - vec2(0.2, 0.19), 0.0)) - 0.08);
        c = mix(vec3(0.035, 0.03, 0.028), vec3(0.93, 0.9, 0.82), cut);
      }
    }
    c = mix(c, vec3(0.97, 0.95, 0.9), frame);                                   // the last frame of the strip
    gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
  }`;

// The pictures are drawn into targets of their own; `render` lays the film over them onto the screen
export function buildFilm(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const make = () => {
    const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4});
    target.depthTexture = new THREE.DepthTexture(size.x, size.y);
    return target;
  };
  const front = make();
  const back = make();
  const uniforms = {...alive, picture: {value: front.texture}, depth: {value: front.depthTexture}, behind: {value: back.texture},
    unproject: {value: new THREE.Matrix4()}, world: {value: new THREE.Matrix4()}, size: {value: size.clone()}, time: {value: 0},
    grain: {value: 1}, flicker: {value: 1}, jump: {value: 0}, holes: {value: 0}, white: {value: 0}, hole: {value: 0}, frame: {value: 0}, hair: {value: 0}, flare: {value: 0},
    drop: {value: new THREE.Vector3(0.5, 0.5, 0.05)}, holeAt: {value: new THREE.Vector2(0.5, 0.5)}};
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false}));
  quad.frustumCulled = false;
  const screen = new THREE.Scene();
  screen.add(quad);
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {uniforms, render(scene, camera, other = null) {
    if (other) {
      renderer.setRenderTarget(back);
      renderer.render(other.scene, other.camera);
    }
    renderer.setRenderTarget(front);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    uniforms.unproject.value.copy(camera.projectionMatrixInverse);
    uniforms.world.value.copy(camera.matrixWorld);
    renderer.render(screen, flat);
  }};
}
