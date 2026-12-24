// What the world of `campervan` is made of: painted textures, materials, the sky and the lens.
import * as THREE from "three";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
import {RenderPass} from "three/addons/postprocessing/RenderPass.js";
import {ShaderPass} from "three/addons/postprocessing/ShaderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {REPAIR} from "./stage.js";
import {buildRandom} from "./song.js";

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function paint(draw, {width = 512, height = 512, repeat = null, data = false, seed = 11} = {}) {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  draw(canvas.getContext("2d"), buildRandom(seed), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (!data) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(...repeat); }
  return texture;
}

// soft patches and specks over one colour, the base of most painted surfaces
export function mottle(pen, random, w, h, base, tints, count, big, alpha = 0.18) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let n = 0; n < count; n += 1) {
    const r = 1 + random() ** 3 * big;
    pen.globalAlpha = alpha * (0.3 + random() * 0.7);
    pen.fillStyle = tints[Math.floor(random() * tints.length)];
    const x = random() * w, y = random() * h;
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      pen.beginPath();
      pen.ellipse(x + dx, y + dy, r, r * (0.4 + random() * 0.6), 0, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.globalAlpha = 1;
}

// a surface from a function of two shares, 0 to 1 each way
export function surface(cols, rows, at) {
  const geometry = new THREE.PlaneGeometry(1, 1, cols, rows);
  const position = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let n = 0; n < position.count; n += 1) {
    const point = at(uv.getX(n), 1 - uv.getY(n));
    position.setXYZ(n, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export const tube = (points, radius, sides = 8, steps = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, radius, sides, false);

export function lump(radius, rough, random, detail = 3) {
  const shape = new THREE.IcosahedronGeometry(radius, detail);
  const at = shape.attributes.position, point = V();
  const waves = Array.from({length: 6}, () => [V(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar((2 + random() * 5) / radius), random() * 6.3]);
  for (let n = 0; n < at.count; n += 1) {
    point.fromBufferAttribute(at, n);
    const push = waves.reduce((sum, [way, shift]) => sum + Math.sin(point.dot(way) + shift), 0) / waves.length;
    point.multiplyScalar(1 + push * rough * 2);
    at.setXYZ(n, point.x, point.y, point.z);
  }
  shape.computeVertexNormals();
  return shape;
}

const KINDS = {
  matte: {roughness: 0.86},
  plastic: {roughness: 0.42},
  chrome: {roughness: 0.16, metalness: 1, envMapIntensity: 1.25},
  steel: {roughness: 0.45, metalness: 0.85},
  rubber: {roughness: 0.92},
  wood: {roughness: 0.6, map: "wood"},
  cloth: {roughness: 0.95, map: "weave", side: THREE.DoubleSide},
  grille: {roughness: 0.85, map: "grille"},
  rock: {roughness: 0.96, map: "rock", flatShading: true},
  leaf: {roughness: 0.7, side: THREE.DoubleSide},
};

export function buildStuff() {
  const map = {
    wood: paint((pen, random, w, h) => {
      mottle(pen, random, w, h, "#c9a070", ["#8a5a34", "#e0bc88"], 300, 30);
      for (let y = 0; y < h; y += 6 + random() * 8) { pen.globalAlpha = 0.35; pen.fillStyle = "#6a4224"; pen.fillRect(0, y, w, 1 + random() * 3); }
      pen.globalAlpha = 1;
    }),
    weave: paint((pen, random, w, h) => {
      pen.fillStyle = "#e8e4dc";
      pen.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 4) { pen.globalAlpha = 0.14 + random() * 0.12; pen.fillStyle = "#554a40"; pen.fillRect(x, 0, 1.5, h); pen.fillRect(0, x, w, 1.5); }
      pen.globalAlpha = 1;
    }, {repeat: [2, 2]}),
    grille: paint((pen, random, w, h) => {
      pen.fillStyle = "#cfc0a0";
      pen.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 9) for (let y = 0; y < h; y += 9) { pen.fillStyle = (x + y) % 18 ? "#6a5a44" : "#8a785c"; pen.fillRect(x, y, 5, 5); }
    }, {repeat: [2, 2]}),
    rock: paint((pen, random, w, h) => mottle(pen, random, w, h, "#d8d0c8", ["#8a7a70", "#f4ece4", "#a89888"], 1600, 26, 0.35), {repeat: [2, 2]}),
  };
  const kept = new Map();
  const of = (kind, tint = 0xffffff) => {
    const key = `${kind}:${tint}`;
    if (!kept.has(key)) {
      const {map: name, ...rest} = KINDS[kind];
      kept.set(key, new THREE.MeshStandardMaterial({color: tint, ...rest, ...(name ? {map: map[name]} : {})}));
    }
    return kept.get(key);
  };
  return {of, map,
    part(parent, geometry, kind, tint, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) {
      const mesh = new THREE.Mesh(geometry, typeof kind === "string" ? of(kind, tint) : kind);
      mesh.position.set(...at);
      mesh.rotation.set(...turn);
      mesh.scale.set(...size);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }};
}

// a round soft spot of light, for lamps, dust and sparks
export const spot = () => paint((pen, random, w) => {
  const glow = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.35, "rgba(255,255,255,0.55)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, w);
}, {width: 64, height: 64});

// ---------- the sky: one dome for every place, coloured by its mood ----------
const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p) { float sum = 0.0, size = 0.5; for (int n = 0; n < 5; n++) { sum += size * noise(p); p = p * 2.03 + 11.7; size *= 0.5; } return sum; }`;

export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, mid: {value: new THREE.Color()}, low: {value: new THREE.Color()}, sunWay: {value: V(0, 1, 0)},
    sunColour: {value: new THREE.Color()}, sunSize: {value: 0.03}, cloud: {value: 0}, cloudColour: {value: new THREE.Color()}, stars: {value: 0},
    time: {value: 0}, flash: {value: 0}, wet: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, mid, low, sunWay, sunColour, cloudColour; uniform float sunSize, cloud, stars, time, flash, wet; varying vec3 way;
      ${NOISE}
      void main() {
        vec3 d = normalize(way);
        float h = d.y;
        if (wet > 0.0) {
          // no angle round the dome here: it would leave a straight seam
          vec2 p = vec2(d.x * 2.6 + d.z * 1.1, h * 3.0 + d.z * 1.9) * 1.9;
          float drip = fbm(vec2(p.x * 2.2, p.y * 0.5 + time * 0.35));
          p += vec2(fbm(p + time * 0.12), fbm(p * 1.3 - time * 0.1)) * 1.6 + vec2(0.0, drip * 2.0);
          float k = fbm(p * 1.1), j = fbm(p * 2.3 + 5.0);
          vec3 paint = mix(vec3(0.85, 0.12, 0.34), vec3(1.0, 0.38, 0.05), smoothstep(0.32, 0.55, k));
          paint = mix(paint, vec3(1.0, 0.72, 0.16), smoothstep(0.55, 0.72, k));
          paint = mix(paint, vec3(0.45, 0.08, 0.42), smoothstep(0.55, 0.75, j) * 0.8);
          paint = mix(paint, vec3(1.0, 0.86, 0.62), smoothstep(0.76, 0.9, fbm(p * 1.7 + 9.0)) * 0.7);
          gl_FragColor = vec4(paint * 0.8, 1.0);
          return;
        }
        vec3 colour = mix(low, mid, smoothstep(-0.02, 0.16, h));
        colour = mix(colour, top, smoothstep(0.14, 0.7, h));
        float near = max(0.0, dot(d, sunWay));
        colour += sunColour * (pow(near, 6.0) * 0.18 + pow(near, 60.0) * 0.35);
        colour = mix(colour, sunColour * 2.2, smoothstep(cos(sunSize), cos(sunSize * 0.86), near));
        if (stars > 0.0) {
          vec2 cell = vec2(atan(d.z, d.x) * 140.0, h * 210.0);
          vec2 id = floor(cell), at = fract(cell) - 0.5;
          float lit = step(0.975, hash(id)) * smoothstep(0.32, 0.05, length(at));
          colour += vec3(0.85, 0.9, 1.0) * lit * stars * smoothstep(0.02, 0.2, h) * (0.6 + 0.4 * sin(time * 3.0 + hash(id + 3.0) * 30.0));
        }
        if (cloud > 0.0 && h > 0.0) {
          vec2 p = d.xz / (h + 0.18) * 1.3 + vec2(time * 0.02, 0.0);
          float body = fbm(p + fbm(p * 1.7) * 0.9);
          float thick = smoothstep(1.0 - cloud * 0.72, 1.0 - cloud * 0.72 + 0.24, body) * smoothstep(0.0, 0.07, h);
          vec3 puff = cloudColour * (0.72 + 0.5 * smoothstep(0.75, 0.45, body)) + sunColour * pow(near, 5.0) * 0.4;
          colour = mix(colour, puff + flash * vec3(0.9, 0.9, 1.2), thick);
        }
        gl_FragColor = vec4(colour + flash * vec3(0.16, 0.17, 0.26), 1.0);
      }`});
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), material);
  dome.frustumCulled = false;
  return {dome, uniforms,
    set(mood) {
      for (const key of ["top", "mid", "low", "sunColour", "cloudColour"]) uniforms[key].value.set(mood[key] ?? 0x000000);
      uniforms.sunWay.value.set(...mood.sunWay).normalize();
      for (const key of ["sunSize", "cloud", "stars"]) uniforms[key].value = mood[key] ?? 0;
    }};
}

// ---------- the lens: a soft glow, the shimmer of heat over the ground, grain ----------
const FILM = {
  uniforms: {tDiffuse: {value: null}, seed: {value: 0}, heat: {value: 0}, time: {value: 0}, line: {value: 0.5}},
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float seed, heat, time, line; varying vec2 vUv;
    void main() {
      float band = heat * exp(-pow((vUv.y - line) * 14.0, 2.0));
      vec2 at = vUv + vec2(sin(vUv.y * 420.0 + time * 9.0 + sin(vUv.x * 31.0) * 2.0), sin(vUv.x * 90.0 - time * 7.0)) * 0.0022 * band;
      vec3 colour = texture2D(tDiffuse, at).rgb;
      vec3 deep = clamp(colour, 0.0, 1.0);
      colour = mix(colour, deep * deep * (3.0 - 2.0 * deep), 0.14);
      vec2 away = vUv - 0.5;
      colour *= 1.0 - 0.6 * dot(away, away);
      colour += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.022;
      gl_FragColor = vec4(colour, 1.0);
    }`,
};

export function buildLens(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4}));
  const film = new ShaderPass(FILM);
  const bloom = new UnrealBloomPass(size, 0.3, 0.55, 0.96);
  composer.addPass(new RenderPass(scene, camera));
  // the glow reads its neighbours, so bad pixels are mended before it
  composer.addPass(new ShaderPass(REPAIR));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(film);
  return {isTall: size.y > size.x,
    // `heat`: how much the air shimmers along `line`, a share of the picture's height from its foot
    render(t, {glow = 0.3, heat = 0, line = 0.5} = {}) {
      bloom.strength = glow;
      film.uniforms.seed.value = (Math.floor(t * 30) * 7.31) % 97;
      film.uniforms.time.value = t;
      film.uniforms.heat.value = heat;
      film.uniforms.line.value = line;
      composer.render();
    }};
}
