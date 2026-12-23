// Salt grains that the sound orders into patterns. Each grain starts at a place of its own on a round plate and is moved to the
// nearest line where the pattern's function is zero, as sand gathers where a sounding plate is still. All of it happens on the card.
import * as THREE from "three";

export const NOISE_GLSL = `
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float sum = 0.0, much = 0.5; for (int i = 0; i < 4; i++) { sum += grain(p) * much; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; much *= 0.5; } return sum; }`;

// A pattern is [kind, n, m]: 0 rings, 1 star, 2 net, 3 flower, 4 spiral, 5 honeycomb
const PATTERN_GLSL = `
  float field(vec3 kind, vec2 p) {
    float r = length(p), a = atan(p.y, p.x), n = kind.y, m = kind.z;
    if (kind.x < 0.5) return sin(r * n * 3.14159);
    if (kind.x < 1.5) return sin(r * m * 3.14159 + 1.7 * cos(n * a) * smoothstep(0.05, 0.6, r));
    if (kind.x < 2.5) return cos(n * 3.14159 * p.x) * cos(m * 3.14159 * p.y) - cos(m * 3.14159 * p.x) * cos(n * 3.14159 * p.y);
    if (kind.x < 3.5) return sin(r * m * 3.14159) + 1.15 * cos(n * a) * sin(r * 6.5) * smoothstep(0.05, 0.4, r);
    if (kind.x < 4.5) return sin(n * a + r * m * 3.14159);
    vec2 q = p * n * 3.14159;
    return cos(q.x) + cos(dot(q, vec2(0.5, 0.866))) + cos(dot(q, vec2(-0.5, 0.866))) - 0.15 * m;
  }
  vec2 gather(vec3 kind, vec2 p) {
    for (int i = 0; i < 6; i++) {
      float f = field(kind, p);
      vec2 g = vec2(field(kind, p + vec2(0.003, 0.0)) - f, field(kind, p + vec2(0.0, 0.003)) - f) / 0.003;
      vec2 step_ = f * g / (dot(g, g) + 0.5);
      p -= step_ * min(1.0, 0.07 / (length(step_) + 1e-5));
      p /= max(1.0, length(p));
    }
    return p;
  }`;

// `count` grains on a plate of the radius `radius`. `show({from, to, share, ...})` sets the moment
export function buildGrains(random, count, radius, {size = 0.12, lift = 3} = {}) {
  const seeds = new Float32Array(count * 4);
  for (let index = 0; index < seeds.length; index += 1) seeds[index] = random();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  const uniforms = {from: {value: new THREE.Vector3(0, 6, 8)}, to: {value: new THREE.Vector3(0, 6, 8)}, share: {value: 1}, radius: {value: radius}, size: {value: size},
                    lift: {value: lift}, tall: {value: 1080}, sunWay: {value: new THREE.Vector3(0.4, 0.8, 0.3)}, sun: {value: new THREE.Color(0xffe8d8)},
                    sky: {value: new THREE.Color(0x6fa8c0)}, tintA: {value: new THREE.Color(0xfff2ea)}, tintB: {value: new THREE.Color(0x7fe0d8)},
                    // for grains that pour out of one point and settle: 1 is settled
                    poured: {value: 1}, source: {value: new THREE.Vector3()}, glow: {value: 0},
                    // for an echo of the throw: its order 1 or 2, seen only while the grains fly, and its colour
                    ghost: {value: 0}, ghostTint: {value: new THREE.Color()}};
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute vec4 aSeed; uniform vec3 from, to, source; uniform float share, radius, size, lift, tall, poured, ghost; varying vec4 vSeed; varying float vAlong;
      ${PATTERN_GLSL}
      void main() {
        vSeed = aSeed;
        vec2 start = sqrt(aSeed.x) * vec2(cos(aSeed.y * 6.2832), sin(aSeed.y * 6.2832));
        // the new pattern runs from the middle outward, so only one ring of grains is in the air and the lines stay readable
        float late = clamp((share * 1.75 - sqrt(aSeed.x) * 0.7 - aSeed.z * 0.05) * 1.9, 0.0, 1.0);
        float kind = fract(aSeed.w * 31.7);                                   // three sizes of grain
        float big = kind < 0.72 ? 0.62 : (kind < 0.95 ? 1.15 : 1.95);
        vec2 a = gather(from, start), b = gather(to, start);
        vec2 p = mix(a, b, late * late * (3.0 - 2.0 * late));
        p += (vec2(fract(aSeed.w * 13.1), fract(aSeed.w * 71.7)) - 0.5) * 0.012;
        if (aSeed.w < 0.012) p = start;                                      // loose grains that never settle
        float flying = sin(late * 3.14159);
        float up = flying * lift * (0.08 + pow(aSeed.w, 4.0) * 2.4);            // a spray: most grains skim the plate, a few leap high
        vec3 spot = vec3(p.x * radius, up + size * 0.5 + fract(aSeed.w * 7.0) * size * 0.8, p.y * radius);
        vAlong = length(p);
        if (poured < 1.0) {                                                  // the stream out of the moon, each grain in its turn
          float own = clamp(poured * 1.8 - aSeed.z * 0.8, 0.0, 1.0);
          vec3 begin = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec3 out_ = source - begin;
          vec3 way = mix(out_, spot, own * own * (3.0 - 2.0 * own));
          float swirl = sin(own * 3.14159);
          way.xz += vec2(cos(aSeed.y * 50.0 + own * 9.0), sin(aSeed.y * 50.0 + own * 9.0)) * swirl * radius * 0.12 * aSeed.x;
          way.y -= swirl * radius * 0.16 * (0.3 + aSeed.w);
          spot = way;
        }
        vec4 seen = modelViewMatrix * vec4(spot, 1.0);
        gl_Position = projectionMatrix * seen;
        float wide = size * big * projectionMatrix[1][1] * tall * 0.5 / -seen.z;
        gl_PointSize = clamp(wide, 1.5, 40.0) * (1.0 - 0.6 * flying);           // in the air a grain is small, or the plate would turn solid
        if (ghost > 0.0) {                                                   // an echo: fewer grains, higher, only in flight
          if (flying < 0.12 || fract(aSeed.x * 97.0) > 0.22 / ghost) gl_PointSize = 0.0;
          spot.y += ghost * 1.5 * flying;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(spot, 1.0);
          gl_PointSize *= 1.5;
        }
      }`,
    fragmentShader: `uniform vec3 sunWay, sun, sky, tintA, tintB, ghostTint; uniform float glow, ghost; varying vec4 vSeed; varying float vAlong;
      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0; c.y = -c.y;
        float d = dot(c, c);
        if (d > 1.0) discard;
        vec3 normal = vec3(c, sqrt(1.0 - d));
        vec3 way = normalize((viewMatrix * vec4(sunWay, 0.0)).xyz);
        // each grain a small crystal: its face breaks into three facets turned its own way
        float facet = floor(fract((atan(c.y, c.x) / 6.2832 + vSeed.y) * 3.0) * 1.0 + fract((atan(c.y, c.x) / 6.2832 + vSeed.y)) * 3.0);
        normal = normalize(normal + 0.7 * vec3(cos(facet * 2.1 + vSeed.x * 6.0), sin(facet * 2.1 + vSeed.x * 6.0), 0.0));
        float lit = max(dot(normal, way), 0.0);
        vec3 tint = mix(tintA, tintB, smoothstep(0.35, 0.95, vAlong + (vSeed.y - 0.5) * 0.3));
        vec3 colour = tint * (0.16 + sky * 0.28 + sun * lit * 1.05);
        colour += sun * pow(max(dot(reflect(-way, normal), vec3(0.0, 0.0, 1.0)), 0.0), 24.0) * step(0.85, vSeed.z) * 1.6;
        colour += tint * glow * (0.5 + vSeed.x);
        if (ghost > 0.0) colour = mix(colour, ghostTint, 0.85);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const sizeNow = new THREE.Vector2();
  const middle = new THREE.Vector3();
  const eye = new THREE.Vector3();
  points.onBeforeRender = (renderer, scene, camera) => {
    uniforms.tall.value = renderer.getRenderTarget()?.height ?? renderer.getSize(sizeNow).y;
    material.uniformsNeedUpdate = true;
    // From far off fewer grains are drawn, so the lines of the pattern stay lines and do not fill the plate
    const away = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(middle.setFromMatrixPosition(points.matrixWorld));
    geometry.setDrawRange(0, Math.floor(count * Math.min(1, Math.max(0.13, (radius * 2.2 / away) ** 2))));
  };
  return {points, uniforms};
}

// Any list of places as bright grains, for birds, spray, rain: `spot(number)` and `colour(number)` are asked at each draw
export function buildDust(count, {size = 0.2, glow = true} = {}) {
  const places = new Float32Array(count * 4);
  const colours = new Float32Array(count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("aSpot", new THREE.BufferAttribute(places, 4).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("aColour", new THREE.BufferAttribute(colours, 3).setUsage(THREE.DynamicDrawUsage));
  const uniforms = {tall: {value: 1080}, size: {value: size}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute vec4 aSpot; attribute vec3 aColour; uniform float tall, size; varying vec3 vColour;
      void main() { vColour = aColour; vec4 seen = modelViewMatrix * vec4(aSpot.xyz, 1.0); gl_Position = projectionMatrix * seen;
        gl_PointSize = aSpot.w > 0.0 ? clamp(size * aSpot.w * projectionMatrix[1][1] * tall * 0.5 / -seen.z, 1.2, 60.0) : 0.0; }`,
    fragmentShader: `varying vec3 vColour;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(vColour, smoothstep(1.0, 0.25, d)); }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const sizeNow = new THREE.Vector2();
  points.onBeforeRender = (renderer) => {
    uniforms.tall.value = renderer.getRenderTarget()?.height ?? renderer.getSize(sizeNow).y;
    material.uniformsNeedUpdate = true;
  };
  points.put = (index, x, y, z, much, colour, shine = 1) => {
    places.set([x, y, z, much], index * 4);
    colours.set([colour.r * shine, colour.g * shine, colour.b * shine], index * 3);
  };
  points.finish = () => { geometry.attributes.aSpot.needsUpdate = geometry.attributes.aColour.needsUpdate = true; };
  return points;
}
