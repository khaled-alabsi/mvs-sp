// What every part of the honey effect shares: the light of the moment, the sky that all shiny things mirror, the honey itself
// and a tube that can be laid along any way, for ropes, coils and threads of honey.
import * as THREE from "three";
import {buildRandom} from "./song.js";

export const TAU = Math.PI * 2;
export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// The light of a moment. Every material reads these, so one change of them is a new hour of the day
export function buildShared() {
  const colour = (value) => ({value: new THREE.Color(value)});

  return {
    uTime: {value: 0}, uKick: {value: 0}, uBeat: {value: 0},
    uSunDir: {value: vec(0.3, 0.3, -1).normalize()}, uSunCol: colour(0xffb050),
    uMoonDir: {value: vec(-0.7, 0.4, 0.5).normalize()}, uMoonCol: colour(0x5a78c8),
    uSkyHigh: colour(0x2a1408), uSkyLow: colour(0x8a4a10), uSkyDown: colour(0x160a04),
    uSunSize: {value: 1}, uComb: {value: 1}, uDisc: {value: 0},
    uLamp: {value: [0, 1, 2, 3].map(() => vec(0, -99, 0))}, uLampCol: {value: [0, 1, 2, 3].map(() => new THREE.Color(0))},
    uFog: colour(0x3a1c08), uFogNear: {value: 40}, uFogFar: {value: 260},
    uBack: {value: null}, uResolution: {value: new THREE.Vector2(1, 1)},
    uMelt: {value: 0}, uWhirl: {value: 0}, uFront: {value: 0}, uMeltAt: {value: vec()}, uMarble: {value: 0},
    uWind: {value: 0}, uSoaked: {value: 0}, uGlow: {value: 1},
  };
}

export const NOISE = `
float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm3(vec3 p) { return noise3(p) * 0.57 + noise3(p * 2.13 + 7.1) * 0.29 + noise3(p * 4.41 + 3.7) * 0.14; }
`;

// The surrounding: a warm dusk inside a hive, a low sun seen through wax, a cold moon on the other side. No light in it has a hard edge
export const SKY = `
uniform vec3 uSunDir, uSunCol, uMoonDir, uMoonCol, uSkyHigh, uSkyLow, uSkyDown;
uniform float uSunSize, uComb, uDisc;
vec3 skyAt(vec3 d) {
  vec3 colour = d.y > 0.0 ? mix(uSkyLow, uSkyHigh, smoothstep(0.0, 0.65, d.y)) : mix(uSkyLow, uSkyDown, smoothstep(0.0, 0.35, -d.y));
  float sun = max(dot(d, uSunDir), 0.0), moon = max(dot(d, uMoonDir), 0.0);
  // under an open night sky the moon is the only disc; the gold light is then a soft glow
  colour += uSunCol * (pow(sun, 500.0 / uSunSize) * 5.0 * (1.0 - uDisc * 0.93) + pow(sun, 30.0 / uSunSize) * 0.7 * (1.0 - uDisc * 0.6) + pow(sun, 5.0) * 0.3);
  colour += uMoonCol * (pow(moon, 2200.0) * 7.0 * uDisc + pow(moon, 60.0) * 0.45 + pow(moon, 6.0) * 0.22);
  float cloud = fbm3(d * 3.2 + vec3(3.0, 1.0, 5.0));
  colour += uSunCol * smoothstep(0.52, 0.9, cloud) * 0.34 * uComb * (1.0 - smoothstep(0.3, 0.95, abs(d.y - 0.12)));
  colour += uSunCol * pow(max(dot(d, normalize(vec3(-0.55, 0.62, 0.56))), 0.0), 36.0) * 0.9;
  return colour;
}
`;

export const LAMPS = `
uniform vec3 uLamp[4]; uniform vec3 uLampCol[4];
vec3 lampLight(vec3 at, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 to = uLamp[i] - at; float far = dot(to, to);
    sum += uLampCol[i] * max(dot(n, to * inversesqrt(far + 0.01)) * 0.7 + 0.3, 0.0) / (1.0 + far * 0.06);
  }
  return sum;
}
vec3 lampShine(vec3 at, vec3 way, float sharp) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 to = normalize(uLamp[i] - at + 0.0001);
    sum += uLampCol[i] * pow(max(dot(way, to), 0.0), sharp);
  }
  return sum;
}
`;

// The cold moon catches every edge that turns away from the eye, in every place
export const MOONEDGE = `
vec3 moonEdge(vec3 n, vec3 view) {
  float away = pow(1.0 - clamp(abs(dot(n, view)), 0.0, 1.0), 3.0);
  return vec3(0.11, 0.19, 0.46) * away * (0.3 + 0.7 * max(dot(n, uMoonDir) * 0.6 + 0.4, 0.0));
}
`;

// Black honey (`uNight` 1): where it is thick it is deep brown black, and red gold and honey gold burn only where it is thin or where light
// stands behind it. A gold rim and gold swirls deep in it are always there, so it is never oil, tar or blood. With `uNight` 0 it is the
// clear gold of a single drop or of one full cell.
export const HONEY = `
uniform sampler2D uBack; uniform vec2 uResolution; uniform float uTime, uKick, uBend, uClear, uNight, uBump, uGloss, uGraze;
vec3 honeyColour(vec3 at, vec3 n, float thick, float wrinkle) {
  vec3 view = normalize(cameraPosition - at);
  vec3 q = at * wrinkle + vec3(0.0, uTime * 0.21, 0.0);
  float base = noise3(q);
  vec3 bump = vec3(noise3(q + vec3(0.35, 0, 0)), noise3(q + vec3(0, 0.35, 0)), noise3(q + vec3(0, 0, 0.35))) - base;
  n = normalize(n + bump * uBump);
  float facing = dot(n, view);
  if (facing < 0.0) { n = -n; facing = -facing; }
  facing = clamp(facing, 0.0, 1.0);
  float path = thick * (0.3 + 1.7 * facing);
  float swirl = fbm3(at * wrinkle * 0.8 + vec3(noise3(at * wrinkle * 1.6) * 2.0, -uTime * 0.12, 0.0));
  path *= 0.72 + swirl * 0.56;
  vec3 through = exp(-vec3(0.34, 0.96, 5.0) * path);
  vec2 shift = (viewMatrix * vec4(n, 0.0)).xy * (0.025 + 0.02 * min(path, 1.5)) * uBend;
  vec3 bent = normalize(-view - n * 0.45);
  vec3 behind = texture2D(uBack, clamp(gl_FragCoord.xy / uResolution - shift, 0.001, 0.999)).rgb * 0.95 + skyAt(bent) * 0.35;
  float lit = pow(max(dot(-view, uSunDir), 0.0), 3.0);
  vec3 deep = vec3(0.17, 0.072, 0.005) * (0.55 + 0.45 * swirl);
  vec3 gold = vec3(1.0, 0.43, 0.035) * smoothstep(0.5, 0.82, swirl);
  vec3 inner = (deep + gold * 0.3 * through.r) * (0.55 + 1.8 * lit) * (1.0 - through.g * 0.7);
  inner += uSunCol * vec3(0.75, 0.42, 0.08) * pow(1.0 - facing, 1.6) * (0.16 + 0.4 * max(dot(n, uSunDir) * 0.5 + 0.5, 0.0));
  inner += vec3(0.07, 0.1, 0.006) * pow(1.0 - facing, 3.0);
  // where it is very thick it is nearly night, with gold only in its swirls
  inner *= mix(1.0, 0.22 + 0.5 * smoothstep(0.55, 0.85, swirl), smoothstep(1.6, 5.0, path));
  inner *= 1.0 - uClear;
  // black honey: the core lets hardly anything through, the thin edge burns red gold into honey gold
  float deepPath = thick * (0.07 + 1.93 * facing * facing) * (0.6 + swirl * 0.8);
  vec3 darkThrough = exp(-vec3(3.6, 6.8, 16.0) * deepPath);
  float thread = smoothstep(0.6, 0.84, swirl) * smoothstep(0.25, 0.7, facing);
  vec3 darkInner = vec3(0.016, 0.0045, 0.0008) + vec3(0.6, 0.23, 0.008) * thread * (0.16 + 0.9 * lit);
  darkInner += mix(vec3(0.55, 0.1, 0.002), vec3(1.0, 0.52, 0.035), pow(1.0 - facing, 2.0)) * pow(1.0 - facing, 2.4) * (0.55 + 0.5 * max(dot(n, uSunDir), 0.0));
  through = mix(through, darkThrough, uNight);
  inner = mix(inner, darkInner * (1.0 - uClear), uNight);
  vec3 way = reflect(-view, n);
  float fresnel = 0.04 + 0.96 * pow(1.0 - facing, 5.0) * uGraze;
  vec3 colour = behind * through + inner + skyAt(way) * fresnel * mix(0.75, 0.6, uNight) * uGloss + moonEdge(n, view) * uNight * (0.4 + 0.6 * uGloss) * uGraze;
  colour += uSunCol * pow(max(dot(way, uSunDir), 0.0), 220.0) * 3.5 * uGloss;
  colour += uMoonCol * pow(max(dot(way, uMoonDir), 0.0), 120.0) * 2.5 * uGloss;
  colour += vec3(1.0, 0.86, 0.6) * pow(max(dot(way, normalize(view + vec3(-0.45, 0.75, 0.1))), 0.0), 160.0) * 1.6;
  colour += lampShine(at, way, 90.0) * 2.0 * uGloss * uGloss + lampLight(at, n) * vec3(0.5, 0.2, 0.02) * (1.0 - through.g) * mix(0.35, 0.05, uNight) * uGloss;
  return colour;
}
`;

// The honey material. `aThick` says how deep it is at a point; an instanced mesh is as much deeper as it is wider. `graze` is how much of
// the pale sky it mirrors where the eye runs along it: a rope seen from its end is all such sides, and with the whole sky on them it looks like skin
export function buildHoneyMaterial(shared, {wrinkle = 1.4, thickness = 1, holes = false, shine = 0, bend = 1, clear = 0, drop = 0, night = 1, bump = 0.22, gloss = 1, graze = 1} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {...shared, uWrinkle: {value: wrinkle}, uThickness: {value: thickness}, uHoles: {value: holes ? 1 : 0}, uShine: {value: shine}, uBend: {value: bend},
      uClear: {value: clear}, uDrop: {value: drop}, uNight: {value: night}, uBump: {value: bump}, uGloss: {value: gloss}, uGraze: {value: graze}},
    side: THREE.DoubleSide,
    vertexShader: `attribute float aThick; uniform float uThickness; varying vec3 vAt, vNormal_; varying float vThick;
      void main() {
        vec4 local = vec4(position, 1.0); vec3 n = normal; float grow = length(vec3(modelMatrix[0]));
        #ifdef USE_INSTANCING
          mat3 turn = mat3(instanceMatrix);
          n /= vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2]));
          n = turn * n; local = instanceMatrix * local; grow *= length(turn[0]);
        #endif
        vec4 at = modelMatrix * local; vAt = at.xyz; vNormal_ = normalize(mat3(modelMatrix) * n);
        vThick = aThick * uThickness * grow;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `uniform float uWrinkle, uHoles, uShine, uDrop; varying vec3 vAt, vNormal_; varying float vThick;
      ${NOISE}${SKY}${LAMPS}${MOONEDGE}${HONEY}
      void main() {
        if (uHoles > 0.0 && noise3(vAt * 0.45 + vec3(0.0, uTime * 0.7, 0.0)) * 0.7 + noise3(vAt * 1.3 - uTime * 0.4) * 0.3 > 1.0 - uHoles * 0.42) discard;
        vec3 colour = honeyColour(vAt, normalize(vNormal_), max(vThick, 0.02), uWrinkle);
        if (uShine > 0.0) {
          // a light stands inside it: bright gold in the middle, deeper to the edges
          float middle = abs(dot(normalize(vNormal_), normalize(cameraPosition - vAt)));
          colour += mix(vec3(0.5, 0.13, 0.004), vec3(1.25, 0.72, 0.07), middle * middle) * uShine * (0.82 + 0.36 * noise3(vAt * vec3(2.0, 0.6, 2.0) - vec3(0.0, uTime * 0.5, 0.0)));
        }
        if (uDrop > 0.0) {
          // a hanging drop gathers light as a lens does: a deep brown rim, a burning crescent low down, sharp windows mirrored high up
          vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt);
          if (dot(n, view) < 0.0) n = -n;
          float rim = 1.0 - clamp(dot(n, view), 0.0, 1.0);
          colour *= mix(vec3(1.0), vec3(0.3, 0.13, 0.05), smoothstep(0.2, 0.75, rim) * (1.0 - smoothstep(0.88, 1.0, rim)));
          vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), view)), up = cross(view, side);
          vec3 seen = vec3(dot(n, side), dot(n, up), dot(n, view));
          float crescent = pow(max(dot(seen, vec3(0.3, -0.76, 0.58)), 0.0), 5.0);
          colour += vec3(1.5, 0.78, 0.07) * crescent * (0.8 + 0.4 * noise3(vAt * 5.0 + uTime * 0.3));
          colour += vec3(1.6, 1.4, 1.0) * pow(max(dot(seen, normalize(vec3(-0.42, 0.3, 0.86))), 0.0), 90.0) * 2.8;
          colour += vec3(0.6, 0.75, 1.2) * pow(max(dot(seen, normalize(vec3(0.66, 0.2, 0.72))), 0.0), 60.0) * 0.7;
          // small bubbles caught inside
          vec2 q = vec2(dot(vAt, side), vAt.y) * 5.5;
          float chance = hash13(vec3(floor(q), 3.0)), far = length(fract(q) - 0.5);
          colour += vec3(1.0, 0.72, 0.25) * step(0.93, chance) * smoothstep(0.11, 0.0, far) * (1.0 - rim) * 0.45;
        }
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
}

// Gives a plain geometry the same thickness everywhere, or a thickness worked out from each point
export function addThickness(geometry, thick) {
  const list = new Float32Array(geometry.attributes.position.count);
  const at = vec();
  for (let k = 0; k < list.length; k += 1) list[k] = typeof thick === "function" ? thick(at.fromBufferAttribute(geometry.attributes.position, k)) : thick;
  geometry.setAttribute("aThick", new THREE.BufferAttribute(list, 1));

  return geometry;
}

// A tube along a way that changes with time: `set(point, radius)` gives both as functions of a share 0 to 1
export function buildTube(material, steps = 200, sides = 24) {
  const count = (steps + 1) * (sides + 1);
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), thick = new Float32Array(count);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("aThick", new THREE.BufferAttribute(thick, 1));
  const indexList = [];
  for (let i = 0; i < steps; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j, b = a + sides + 1;
      indexList.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  geometry.setIndex(indexList);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  const points = Array.from({length: steps + 1}, () => vec());
  const along = vec(), across = vec(), other = vec(), out = vec();
  mesh.set = (point, radius, squash = null) => {
    for (let i = 0; i <= steps; i += 1) point(i / steps, points[i]);
    across.set(1, 0, 0);
    for (let i = 0; i <= steps; i += 1) {
      along.subVectors(points[Math.min(steps, i + 1)], points[Math.max(0, i - 1)]).normalize();
      // the side axis is carried on from ring to ring, so the tube never twists
      across.addScaledVector(along, -across.dot(along));
      if (across.lengthSq() < 1e-6) across.set(0, 0, 1).addScaledVector(along, -along.z);
      across.normalize();
      other.crossVectors(along, across);
      const r = radius(i / steps), flat = squash ? squash(i / steps) : 1;
      for (let j = 0; j <= sides; j += 1) {
        const angle = j / sides * TAU, k = i * (sides + 1) + j;
        out.copy(across).multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
        positions[k * 3] = points[i].x + out.x * r;
        positions[k * 3 + 1] = points[i].y + out.y * r * flat;
        positions[k * 3 + 2] = points[i].z + out.z * r;
        out.y /= Math.max(flat, 0.2);
        out.normalize();
        normals.set([out.x, out.y, out.z], k * 3);
        thick[k] = r;
      }
    }
    geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = geometry.attributes.aThick.needsUpdate = true;
  };

  return mesh;
}

// The sky that stands behind everything, the same one the shiny things mirror
export function buildSky(shared) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `varying vec3 vWay; uniform float uTime; ${NOISE}${SKY}
      void main() {
        vec3 d = normalize(vWay);
        float blur = fbm3(d * 7.0);
        gl_FragColor = vec4(skyAt(d) * (0.82 + blur * 0.36), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return mesh;
}

// Points of light that drift: pollen, far bees, sparks. `place(k, t)` says where the point k is at the time t
export function buildMotes(count, {size = 1, colour = 0xffc860, seed = 5} = {}) {
  const chance = buildRandom(seed);
  const positions = new Float32Array(count * 3), bright = new Float32Array(count);
  for (let k = 0; k < count; k += 1) bright[k] = 0.3 + chance() * 0.7;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aBright", new THREE.BufferAttribute(bright, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {uColour: {value: new THREE.Color(colour)}, uSize: {value: size}, uShine: {value: 1}, uTall: {value: 1080}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aBright; uniform float uSize, uTall; varying float vBright; void main() {
      vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen; vBright = aBright;
      gl_PointSize = clamp(uSize * uTall / -seen.z * aBright * 0.1, 1.0, 28.0); }`,
    fragmentShader: `uniform vec3 uColour; uniform float uShine; varying float vBright; void main() {
      float away = length(gl_PointCoord - 0.5) * 2.0; float soft = smoothstep(1.0, 0.0, away);
      gl_FragColor = vec4(uColour * soft * soft * vBright * uShine, 1.0); }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const at = vec();
  points.move = (t, place, shine = 1) => {
    for (let k = 0; k < count; k += 1) {
      place(k, t, at);
      positions.set([at.x, at.y, at.z], k * 3);
    }
    geometry.attributes.position.needsUpdate = true;
    material.uniforms.uShine.value = shine;
  };

  return points;
}
