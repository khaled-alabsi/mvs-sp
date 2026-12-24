// What every place of the effect `magiceye` shares: chance, painted textures, skies and their light, glass, glow, and the tape echo.
import * as THREE from "three";
import {buildRandom, clamp} from "./song.js";

export const TAU = Math.PI * 2;

export const NOISE_GLSL = `
  float chance3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(chance3(i), chance3(i + vec3(1, 0, 0)), f.x), mix(chance3(i + vec3(0, 1, 0)), chance3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(chance3(i + vec3(0, 0, 1)), chance3(i + vec3(1, 0, 1)), f.x), mix(chance3(i + vec3(0, 1, 1)), chance3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float cloud3(vec3 p) { return noise3(p) * 0.55 + noise3(p * 2.1) * 0.3 + noise3(p * 4.3) * 0.15; }
`;

// ---- painted textures ----

export function buildCanvasTexture(width, height, paint, {repeat = null, colour = true} = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height, buildRandom(width * 7 + height));
  const texture = new THREE.CanvasTexture(canvas);
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  return texture;
}

export const paintWalnut = (pen, width, height, random) => {
  pen.fillStyle = "#6a3a1c";
  pen.fillRect(0, 0, width, height);
  for (let line = 0; line < 420; line += 1) {
    const y = random() * height, wave = random() * 20, long = 0.004 + random() * 0.01, shift = random() * 6;
    pen.strokeStyle = random() < 0.6 ? `rgba(36,16,6,${0.08 + random() * 0.3})` : `rgba(168,100,46,${0.08 + random() * 0.22})`;
    pen.lineWidth = 0.6 + random() ** 3 * 9;
    pen.beginPath();
    for (let x = 0; x <= width; x += 12) pen.lineTo(x, y + Math.sin(x * long + shift) * wave + Math.sin(x * long * 3.7 + shift * 2) * wave * 0.25);
    pen.stroke();
  }
  for (let knot = 0; knot < 5; knot += 1) {                                   // the eyes of the burl
    const x = random() * width, y = random() * height;
    for (let ring = 14; ring > 0; ring -= 1) {
      pen.strokeStyle = `rgba(30,12,4,${0.1 + random() * 0.2})`;
      pen.lineWidth = 1 + random() * 3;
      pen.beginPath();
      pen.ellipse(x, y, ring * 6 + random() * 4, ring * 2.4 + random() * 3, 0.1, 0, TAU);
      pen.stroke();
    }
  }
};

export const paintCloth = (pen, width, height, random) => {
  pen.fillStyle = "#3b2a18";
  pen.fillRect(0, 0, width, height);
  const step = width / 32;
  for (let row = 0; row < 32; row += 1) {
    for (let column = 0; column < 32; column += 1) {
      const over = (row + column) % 2 === 0;
      const gold = (column % 8 < 2) || (row % 8 === 3);
      const tone = gold ? [176, 132, 70] : [126, 92, 54];
      const shade = 0.8 + random() * 0.35;
      pen.fillStyle = `rgb(${tone[0] * shade},${tone[1] * shade},${tone[2] * shade})`;
      if (over) pen.fillRect(column * step + 1, row * step - 1, step - 2, step + 2);
      else pen.fillRect(column * step - 1, row * step + 1, step + 2, step - 2);
    }
  }
};

export const paintBrushed = (pen, width, height, random) => {
  pen.fillStyle = "#8a8580";
  pen.fillRect(0, 0, width, height);
  for (let line = 0; line < 2600; line += 1) {
    pen.fillStyle = random() < 0.5 ? `rgba(255,255,255,${random() * 0.09})` : `rgba(0,0,0,${random() * 0.09})`;
    pen.fillRect(random() * width, random() * height, 20 + random() * 160, 1);
  }
  for (let spot = 0; spot < 90; spot += 1) {
    const x = random() * width, y = random() * height, r = 3 + random() * 30;
    const soft = pen.createRadialGradient(x, y, 0, x, y, r);
    soft.addColorStop(0, `rgba(90,60,30,${random() * 0.22})`);
    soft.addColorStop(1, "rgba(90,60,30,0)");
    pen.fillStyle = soft;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
};

// ---- glows ----

let softDot = null;
export function softTexture() {
  softDot ??= buildCanvasTexture(128, 128, (pen) => {
    const soft = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    soft.addColorStop(0, "rgba(255,255,255,1)");
    soft.addColorStop(0.25, "rgba(255,255,255,0.55)");
    soft.addColorStop(0.6, "rgba(255,255,255,0.12)");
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

// Many soft points at once. `set(i, x, y, z, size, r, g, b)`, then `finish(count)`
export function buildPoints(most, {additive = true} = {}) {
  const geometry = new THREE.BufferGeometry();
  const place = new Float32Array(most * 3), colour = new Float32Array(most * 3), size = new Float32Array(most);
  geometry.setAttribute("position", new THREE.BufferAttribute(place, 3));
  geometry.setAttribute("aColour", new THREE.BufferAttribute(colour, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {uScale: {value: 600}},
    vertexShader: `attribute vec3 aColour; attribute float aSize; varying vec3 vColour; uniform float uScale;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vColour = aColour;
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(aSize * uScale * projectionMatrix[1][1] / max(-view.z, 0.2), 0.0, 90.0);
      }`,
    fragmentShader: `varying vec3 vColour;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = exp(-d * d * 4.0) * (1.0 - smoothstep(0.8, 1.0, d));
        gl_FragColor = vec4(vColour * a, a);
      }`,
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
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

// ---- glass ----

// Thin blown glass: clear in the middle, bright at its edge, with the long highlights of two windows
export function buildGlass(tint = 0xbfe0d8, strength = 1) {
  return new THREE.ShaderMaterial({
    uniforms: {uTint: {value: new THREE.Color(tint)}, uStrength: {value: strength}, uWarm: {value: new THREE.Color(0xff9a50)}},
    vertexShader: `varying vec3 vNormal_, vView;
      void main() {
        vec4 local = vec4(position, 1.0);
        vec3 normal_ = normal;
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
          normal_ = mat3(instanceMatrix) * normal_;
        #endif
        vec4 view = modelViewMatrix * local;
        vNormal_ = normalize(normalMatrix * normal_);
        vView = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `uniform vec3 uTint, uWarm; uniform float uStrength; varying vec3 vNormal_, vView;
      void main() {
        vec3 n = normalize(vNormal_), v = normalize(vView);
        if (dot(n, v) < 0.0) n = -n;
        float edge = pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 2.6);
        vec3 r = reflect(-v, n);
        float window = smoothstep(0.05, 0.0, abs(r.x - 0.55) - 0.07) * smoothstep(-0.35, 0.0, r.y) * smoothstep(0.85, 0.5, r.y);
        float second = smoothstep(0.03, 0.0, abs(r.x + 0.68) - 0.025) * smoothstep(-0.6, -0.1, r.y) * smoothstep(0.7, 0.3, r.y);
        float spark = pow(max(dot(r, normalize(vec3(-0.35, 0.7, 0.62))), 0.0), 90.0);
        vec3 colour = uTint * (edge * 0.75 + 0.012) + vec3(1.0, 0.95, 0.86) * (window * 0.3 + spark * 1.1) + uWarm * (second * 0.4);
        gl_FragColor = vec4(colour * uStrength, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

// ---- skies, and the light they give ----

// A sky dome with a band of cloud, and stars when asked for. `paint(palette)` gives it another world's colours
export function buildSky() {
  const uniforms = {uTop: {value: new THREE.Color()}, uMid: {value: new THREE.Color()}, uLow: {value: new THREE.Color()}, uCloud: {value: new THREE.Color()},
    uCover: {value: 0.5}, uStars: {value: 0}, uTime: {value: 0}, uSun: {value: new THREE.Color()}, uSunDir: {value: new THREE.Vector3(0, 0.4, -1).normalize()}};
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: `uniform vec3 uTop, uMid, uLow, uCloud, uSun, uSunDir; uniform float uCover, uStars, uTime; varying vec3 vWay; ${NOISE_GLSL}
      void main() {
        vec3 w = normalize(vWay);
        vec3 colour = w.y > 0.0 ? mix(uMid, uTop, smoothstep(0.0, 0.65, w.y)) : mix(uMid, uLow, smoothstep(0.0, -0.45, w.y));
        vec3 q = w * vec3(2.4, 6.0, 2.4) + vec3(uTime * 0.02, 0.0, uTime * 0.013);
        float bent = cloud3(q + cloud3(q * 1.7) * 1.6);
        float cover = smoothstep(1.0 - uCover, 1.0 - uCover + 0.3, bent);
        colour = mix(colour, uCloud * (0.75 + 0.5 * cloud3(q * 3.1)), cover * 0.85);
        vec3 cell = floor(w * 190.0);
        float star = step(0.9965, chance3(cell)) * smoothstep(0.5, 0.1, length(fract(w * 190.0) - 0.5));
        colour += vec3(1.0, 0.95, 0.85) * star * uStars * (1.0 - cover) * (0.6 + 0.6 * sin(uTime * 3.0 + chance3(cell + 1.0) * 40.0));
        float near = max(dot(w, uSunDir), 0.0);
        colour += uSun * (pow(near, 900.0) * 2.5 + pow(near, 12.0) * 0.35);
        gl_FragColor = vec4(colour, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.paint = (palette) => {
    uniforms.uTop.value.set(palette.top);
    uniforms.uMid.value.set(palette.mid);
    uniforms.uLow.value.set(palette.low);
    uniforms.uCloud.value.set(palette.cloud ?? palette.mid);
    uniforms.uSun.value.set(palette.sun ?? 0x000000);
    if (palette.sunDir) uniforms.uSunDir.value.set(...palette.sunDir).normalize();
    uniforms.uCover.value = palette.cover ?? 0.4;
    uniforms.uStars.value = palette.stars ?? 0;
  };
  mesh.uniforms = uniforms;
  return mesh;
}

// The light a world's sky and a few bright windows give its shining things
export function buildEnvironment(renderer, palette) {
  const scene = new THREE.Scene();
  const sky = buildSky();
  sky.paint(palette);
  sky.scale.setScalar(0.1);
  scene.add(sky);
  const window_ = (colour, strength, x, y, z, wide, high) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide}));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  };
  window_(palette.key, 3.2, 8, 7, 6, 4, 6);
  window_(palette.second, 2.0, -10, 2, 2, 2, 9);
  window_(palette.key, 1.2, 0, 12, -3, 10, 2);
  const maker = new THREE.PMREMGenerator(renderer);
  const texture = maker.fromScene(scene, 0.02, 0.1, 100).texture;
  maker.dispose();
  return texture;
}

// ---- the tape echo ----

const ghostMaterial = (colour, strength) => new THREE.ShaderMaterial({
  uniforms: {uColour: {value: new THREE.Color(colour)}, uStrength: {value: strength}},
  vertexShader: `varying vec3 vNormal_, vView;
    void main() {
      vec4 local = vec4(position, 1.0);
      vec3 normal_ = normal;
      #ifdef USE_INSTANCING
        local = instanceMatrix * local;
        normal_ = mat3(instanceMatrix) * normal_;
      #endif
      vec4 view = modelViewMatrix * local;
      vNormal_ = normalMatrix * normal_;
      vView = -view.xyz;
      gl_Position = projectionMatrix * view;
    }`,
  fragmentShader: `uniform vec3 uColour; uniform float uStrength; varying vec3 vNormal_, vView;
    void main() {
      // only its rim and the faintest body, so the thing itself stays clear
      float edge = pow(clamp(1.0 - abs(dot(normalize(vNormal_), normalize(vView))), 0.0, 1.0), 2.2);
      gl_FragColor = vec4(uColour * (edge * 0.96 + 0.035) * uStrength, 1.0);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});

const ECHO_COLOURS = [0xff5aa0, 0x40d8ff, 0xc8ff50];

// Paler copies of a moving thing, each in another colour, where it was a little while ago. `pose(object, time)` puts one at its place.
// One paler copy of a thing in the echo's `number`th colour
export function buildGhost(thing, number, strength) {
  const ghost = thing.clone(true);
  const material = ghostMaterial(ECHO_COLOURS[number % 3], strength * Math.pow(0.76, number));
  const unused = [];
  ghost.traverse((part) => {
    if (part.isSprite || part.isPoints || part.isLine) unused.push(part);
    else if (part.isMesh) { part.material = material; part.castShadow = false; part.receiveShadow = false; }
  });
  for (const part of unused) part.removeFromParent();
  return ghost;
}

export function buildEcho(thing, pose, {count = 3, gap = 0.17, strength = 0.7} = {}) {
  const ghostList = Array.from({length: count}, (_, number) => buildGhost(thing, number, strength));
  const group = new THREE.Group();
  group.add(thing, ...ghostList);
  group.pose = (t) => {
    pose(thing, t);
    ghostList.forEach((ghost, number) => pose(ghost, t - (number + 1) * gap));
  };
  return group;
}

// A tube along a curve given by points, as wires, coils and stalks need it
export function buildPipe(pointList, radius, material, {segments = 60, sides = 8} = {}) {
  const curve = new THREE.CatmullRomCurve3(pointList.map((point) => (point.isVector3 ? point : new THREE.Vector3(...point))));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, sides), material);
  mesh.castShadow = true;
  return mesh;
}

export const lathe = (profile, sides = 48) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), sides);

export function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, z);
  made.castShadow = true;
  made.receiveShadow = true;
  return made;
}

export const ease = (value) => { const share = clamp(value); return share * share * (3 - 2 * share); };
