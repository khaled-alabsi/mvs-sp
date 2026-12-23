// How the ember garden is lit and drawn: the plants' skin, the slow fire, the tree's veins, the motes, the sky, the ground and the pond.
import * as THREE from "three";

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.55 + noise2(p * 2.1 + 3.7) * 0.29 + noise2(p * 4.3 + 9.1) * 0.16; }`;

// Stems, leaves, bark and caps: a lit surface whose `glow` shines in its own colour, warmed like something over embers
export function buildFleshMaterial(shared) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.48, metalness: 0.04, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ember = shared.ember;
    shader.uniforms.dawn = shared.dawn;
    shader.uniforms.sunSeen = shared.sunSeen;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float glow; attribute vec2 along; varying float vGlow; varying vec2 vAlong; varying vec3 vOwn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = glow; vAlong = along; vOwn = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float ember, dawn; uniform vec3 sunSeen; varying float vGlow; varying vec2 vAlong; varying vec3 vOwn; ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb *= 0.72 + 0.56 * fbm2(vOwn.xz * 3.1 + vOwn.y * 2.3);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += mix(diffuseColor.rgb * 1.5, vec3(1.0, 0.56, 0.2), clamp(vGlow * 0.9, 0.0, 1.0)) * vGlow * ember
          + vec3(1.0, 0.33, 0.08) * 0.22 * ember * exp(-max(vOwn.y, 0.0) * 0.75) * smoothstep(0.45, 0.8, fbm2(vOwn.xz * 6.0 + vOwn.y * 4.0));
        // the low sun shines through leaf and petal towards us
        totalEmissiveRadiance += (diffuseColor.rgb * vec3(1.7, 1.25, 0.4) + vec3(0.03, 0.016, 0.0)) * dawn * pow(max(dot(normalize(-vViewPosition), sunSeen), 0.0), 3.0) * 0.8;`);
  };
  return material;
}

// Slow fire: a thin see-through sheet, folds of light creeping from a dark blue root through orange to a pale gold rim
export function buildFlameMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: {...shared}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float time; attribute vec2 along; attribute vec3 color; varying vec2 vAlong; varying vec3 vTone, vNormal, vView;
      void main() {
        vec3 p = position;
        float wave = sin(along.x * 6.0 - time * 1.3 + color.g * 6.28 + along.y * 2.0);
        p += normal * wave * 0.13 * along.x * along.x;
        vec4 local = vec4(p, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          local = instanceMatrix * local; n = mat3(instanceMatrix) * n;
        #endif
        vec4 world = modelMatrix * local;
        vAlong = along; vTone = color; vNormal = normalize(mat3(modelMatrix) * n); vView = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float time, ember, swell, shift, dawn; uniform vec3 sunWay; varying vec2 vAlong; varying vec3 vTone, vNormal, vView; ${NOISE}
      void main() {
        float u = vAlong.x, v = vAlong.y;
        vec2 flow = vec2(v * 2.6 + vTone.g * 9.0, u * 3.4 - time * 0.34);
        float fold = fbm2(flow + vec2(fbm2(flow * 1.7 + time * 0.12), 0.0) * 1.6);
        float silk = pow(1.0 - abs(sin(fold * 9.0 + v * 2.0)), 3.0);
        float rim = smoothstep(0.62, 0.98, abs(v)) + smoothstep(0.78, 1.0, u);
        float tone = vTone.r + shift;
        vec3 root = vec3(0.05, 0.1, 0.55);
        vec3 body = mix(vec3(1.0, 0.26, 0.03), vec3(0.95, 0.08, 0.2), smoothstep(0.1, 0.55, tone));
        body = mix(body, vec3(0.6, 0.16, 0.9), smoothstep(0.6, 0.85, tone));
        body = mix(body, vec3(0.08, 0.62, 0.72), smoothstep(0.95, 1.15, tone));
        vec3 gold = vec3(1.0, 0.72, 0.3);
        vec3 colour = mix(root, body, smoothstep(0.04, 0.42, u + (fold - 0.5) * 0.3));
        colour = mix(colour, gold, clamp(rim * 0.85 + silk * 0.5 * smoothstep(0.2, 0.7, u), 0.0, 1.0));
        float facing = abs(dot(normalize(vNormal), normalize(vView)));
        float thin = 0.34 + 0.4 * silk + 0.3 * rim + 0.28 * (1.0 - facing);
        float torn = smoothstep(0.05, 0.3, fbm2(flow * 2.3) + 0.55 - smoothstep(0.7, 1.0, u) * 0.45);
        float alpha = clamp(thin * torn * smoothstep(0.0, 0.08, u), 0.0, 0.88) * (0.25 + 0.75 * ember);
        float through = pow(max(dot(normalize(-vView), sunWay), 0.0), 3.0) * dawn;
        vec3 lit = colour * (0.5 + 0.55 * fold + silk * 0.5 + rim * 0.35) * (0.45 + 0.75 * ember) * swell + mix(body, gold, 0.4) * through * (0.12 + 0.55 * rim + 0.2 * silk);
        gl_FragColor = vec4(lit, min(0.92, alpha + dawn * 0.12));
      }`,
  });
}

// The great tree: dark bark whose grooves carry light up from the root, one height of the sound after another
export function buildVeinMaterial(shared) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.82, metalness: 0});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bands = shared.bands;
    shader.uniforms.ember = shared.ember;
    shader.uniforms.time = shared.time;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float glow; attribute vec2 along; varying float vWay; varying vec2 vRound; varying vec3 vOwn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWay = glow; vRound = along; vOwn = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float bands[32], ember, time; varying float vWay; varying vec2 vRound; varying vec3 vOwn; ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float groove = fbm2(vec2(vRound.x * 26.0, vOwn.y * 0.9));
        diffuseColor.rgb *= 0.45 + 1.1 * groove;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float wander = fbm2(vec2(vRound.x * 5.0, vOwn.y * 0.35 + vOwn.x * 0.2)) * 2.4;
        float vein = smoothstep(0.11, 0.015, abs(fract(vRound.x * 5.0 + wander) - 0.5));
        int band = int(clamp(vWay * 31.0, 0.0, 31.0));
        float level = bands[band];
        totalEmissiveRadiance += mix(vec3(1.0, 0.3, 0.04), vec3(1.0, 0.75, 0.3), level) * vein * (0.08 + level * level * 3.2) * ember;`);
  };
  return material;
}

// Soft round points of light: embers, dew, sparks, the smoke's line drawings
export function buildMotes(most) {
  const geometry = new THREE.BufferGeometry();
  const place = new Float32Array(most * 3), tone = new Float32Array(most * 4), size = new Float32Array(most);
  geometry.setAttribute("position", new THREE.BufferAttribute(place, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("tone", new THREE.BufferAttribute(tone, 4).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("size", new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    uniforms: {pixels: {value: 1000}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    // a size under zero is a spark: small, hard edged, never a soft disc however near
    vertexShader: `uniform float pixels; attribute vec4 tone; attribute float size; varying vec4 vTone; varying float vSharp;
      void main() { vec4 view = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * view;
        float far = max(0.1, -view.z); vSharp = step(size, 0.0);
        gl_PointSize = clamp(abs(size) * pixels / far, 2.2 * vSharp, mix(70.0, pixels * 0.0065, vSharp)); vTone = tone; vTone.a *= smoothstep(1.0, 6.0, far); }`,
    fragmentShader: `varying vec4 vTone; varying float vSharp; void main() { float away = length(gl_PointCoord - 0.5) * 2.0;
      float soft = exp(-away * away * 3.2) * (1.0 - smoothstep(0.8, 1.0, away)), hard = 1.0 - smoothstep(0.45, 0.95, away);
      gl_FragColor = vec4(vTone.rgb * (1.0 + vSharp * 0.6), vTone.a * mix(soft, hard, vSharp)); }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  let count = 0;

  return {points, clear() { count = 0; }, add(x, y, z, wide, r, g, b, a) {
    if (count >= most || a <= 0.004) return;
    place.set([x, y, z], count * 3);
    tone.set([r, g, b, a], count * 4);
    size[count] = wide;
    count += 1;
  }, finish(pixels) {
    material.uniforms.pixels.value = pixels;
    for (const name of ["position", "tone", "size"]) geometry.attributes[name].needsUpdate = true;
    geometry.setDrawRange(0, count);
  }};
}

export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, middle: {value: new THREE.Color()}, horizon: {value: new THREE.Color()}, orb: {value: new THREE.Color()},
                    orbWay: {value: new THREE.Vector3(-0.4, 0.4, -0.8).normalize()}, stars: {value: 1}, mist: {value: 0.4}, time: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 32), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `uniform vec3 top, middle, horizon, orb, orbWay; uniform float stars, mist, time; varying vec3 way; ${NOISE}
      void main() {
        vec3 w = normalize(way);
        float h = max(w.y, 0.0);
        vec3 colour = mix(horizon, middle, smoothstep(0.0, 0.22, h));
        colour = mix(colour, top, smoothstep(0.15, 0.75, h));
        vec2 flat_ = vec2(atan(w.x, -w.z) * 2.2, h * 6.0);
        float cloud = fbm2(flat_ * 1.3 + vec2(time * 0.012, 0.0) + fbm2(flat_ * 2.9));
        colour = mix(colour, mix(horizon, middle, 0.5) * 1.35, smoothstep(0.45, 0.8, cloud) * mist * (1.0 - smoothstep(0.1, 0.7, h)));
        float near = max(dot(w, orbWay), 0.0);
        colour += orb * (smoothstep(0.99935, 0.9996, near) * (0.55 + 0.35 * fbm2(w.xy * 90.0)) + pow(near, 180.0) * 0.28 + pow(near, 12.0) * 0.12);
        vec2 cell = vec2(atan(w.x, w.z) * 130.0, asin(clamp(w.y, -1.0, 1.0)) * 130.0);
        float one = hash2(floor(cell));
        colour += vec3(0.8, 0.85, 1.0) * step(0.975, one) * smoothstep(0.32, 0.05, length(fract(cell) - 0.5)) * stars * smoothstep(0.05, 0.3, h) * (0.6 + 0.4 * sin(time * 2.0 + one * 90.0));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {mesh, uniforms};
}

// The pond's shape on the ground: 1 at its shore
export const POND = {x: 0, z: 30, wide: 46, deep: 19};
export const pondShare = (x, z) => Math.hypot((x - POND.x) / POND.wide, (z - POND.z) / POND.deep);
const smooth01 = (low, high, value) => { const s = Math.min(1, Math.max(0, (value - low) / (high - low))); return s * s * (3 - 2 * s); };

// How high the garden's earth stands; `steps` cuts the far land into terraces
export function groundAt(x, z, steps = 0) {
  const away = Math.hypot(x, z);
  const soft = Math.sin(x * 0.09) * Math.sin(z * 0.11) * 0.7 + Math.sin(x * 0.23 + 1.0) * Math.sin(z * 0.19) * 0.28;
  let rise = smooth01(60, 200, away) * (16 + 9 * Math.sin(x * 0.026) * Math.cos(z * 0.031));
  if (steps > 0) rise = rise * (1 - steps) + (Math.floor(rise / 3.2) * 3.2 + smooth01(0.82, 1, rise / 3.2 % 1) * 3.2 + smooth01(40, 120, away) * 3) * steps;
  const bowl = smooth01(1.18, 0.8, pondShare(x, z));
  return (soft + rise) * (1 - bowl) - bowl * 2.2;
}

export function buildGround(shared) {
  const geometry = new THREE.PlaneGeometry(640, 640, 260, 260).rotateX(-Math.PI / 2);
  const spot = geometry.attributes.position;
  const flat = new Float32Array(spot.count), stepped = new Float32Array(spot.count);
  for (let index = 0; index < spot.count; index += 1) {
    flat[index] = groundAt(spot.getX(index), spot.getZ(index));
    stepped[index] = groundAt(spot.getX(index), spot.getZ(index), 1);
    spot.setY(index, flat[index]);
  }
  const uniforms = {...shared, soil: {value: new THREE.Color()}, moss: {value: new THREE.Color()}, fog: {value: new THREE.Color()}, stepped: {value: 0}, rings: {value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4())}};
  geometry.setAttribute("other", new THREE.BufferAttribute(stepped, 1));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "attribute float other; uniform float stepped; varying vec3 vWorld; void main() { vec3 p = position; p.y = mix(p.y, other, stepped); vec4 world = modelMatrix * vec4(p, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float time, ember, beat, stepped; uniform vec3 soil, moss, fog, key; uniform vec4 rings[6]; varying vec3 vWorld; ${NOISE}
      void main() {
        vec2 p = vWorld.xz;
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        float far = length(vWorld - cameraPosition);
        float close = 1.0 - smoothstep(30.0, 110.0, far);
        vec3 colour = mix(soil, moss, smoothstep(0.38, 0.68, fbm2(p * 0.11)));
        colour *= 0.65 + 0.7 * mix(0.5, fbm2(p * 0.9), close);
        colour *= 0.55 + 0.7 * max(dot(n, normalize(vec3(-0.5, 0.7, -0.4))), 0.0);
        colour += key * 0.05;
        // embers in the cracks of the earth, breathing with the beat
        vec2 q = p * 0.34 + vec2(fbm2(p * 0.2), fbm2(p * 0.2 + 7.0)) * 2.2;
        float crack = 1.0 - smoothstep(0.012, 0.05, abs(fbm2(q) - 0.5));
        float patch_ = smoothstep(0.42, 0.72, fbm2(p * 0.055 + 3.0));
        float breathe = 0.5 + 0.5 * sin(time * 1.1 + fbm2(p * 0.3) * 12.0) + beat * 0.9;
        colour += vec3(1.0, 0.3, 0.04) * crack * patch_ * ember * breathe * 0.75 * (0.35 + 0.65 * close);
        colour += vec3(1.0, 0.5, 0.15) * smoothstep(0.86, 0.95, noise2(p * 2.6)) * patch_ * ember * close * breathe * 0.5;
        // rings of light where a new garden opens: x, z, radius, strength
        for (int i = 0; i < 6; i++) {
          if (rings[i].w < 0.002) continue;
          float off = length(p - rings[i].xy) - rings[i].z;
          colour += vec3(1.0, 0.66, 0.25) * (exp(-off * off * 0.45) * 1.5 + exp(-max(-off, 0.0) * 0.35) * step(off, 0.0) * 0.35) * rings[i].w;
        }
        colour = mix(colour, fog, smoothstep(60.0, 330.0, far));
        // the terraces of the valley: a line of warm light along each edge, and small lamps of embers on it
        float high = vWorld.y / 3.2;
        float edge = smoothstep(0.7, 0.9, fract(high)) * (1.0 - smoothstep(0.93, 1.0, fract(high))) * step(1.6, vWorld.y) * stepped;
        colour += vec3(1.0, 0.55, 0.18) * edge * (0.12 + 0.6 * smoothstep(0.62, 0.9, noise2(p * 0.45))) * (0.8 + beat * 0.6) * (1.0 - smoothstep(180.0, 340.0, far));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  return {mesh, uniforms};
}

// The dark water, thin enough that what stands mirrored under it shows through
export function buildPond(shared) {
  const uniforms = {...shared, deep: {value: new THREE.Color()}, shine: {value: new THREE.Color()}};
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vWorld; varying vec2 vDisc; void main() { vDisc = position.xz; vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float time, beat; uniform vec3 deep, shine; varying vec3 vWorld; varying vec2 vDisc; ${NOISE}
      void main() {
        vec2 p = vWorld.xz;
        float ripple = noise2(vec2(p.x * 0.25, p.y * 1.7 + time * 0.7)) * noise2(vec2(p.x * 0.6 - time * 0.3, p.y * 0.8));
        float ring = 0.0;
        for (int i = 0; i < 3; i++) {
          vec2 at = vec2(float(i) * 19.0 - 19.0, 28.0 + float(i) * 3.0);
          float wave = fract(time * 0.16 + float(i) * 0.37);
          float off = length((p - at) * vec2(1.0, 1.7)) - wave * 20.0;
          ring += exp(-off * off * 1.4) * (1.0 - wave);
        }
        vec3 look = normalize(vWorld - cameraPosition);
        float glance = pow(1.0 - clamp(-look.y, 0.0, 1.0), 3.0);
        vec3 colour = deep + shine * (smoothstep(0.28, 0.6, ripple) * (0.25 + glance) + ring * (0.2 + beat * 0.5));
        float edge = 1.0 - smoothstep(0.93, 1.0, length(vDisc) + (fbm2(p * 0.2) - 0.5) * 0.12);
        gl_FragColor = vec4(colour, edge * (0.58 + 0.3 * glance + ripple * 0.3));
      }`,
  }));
  mesh.position.set(POND.x, -0.5, POND.z);
  mesh.scale.set(POND.wide * 1.04, 1, POND.deep * 1.04);
  return {mesh, uniforms};
}
