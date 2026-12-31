// The lake of Lanterns Under the Lake: the night sky with the mountains round the water, the clear black water one can look and dive through, and the ground
// of the lake with the lit streets of a town. The height of the water is 0.
import * as THREE from "three";

export const DEPTH = -11.5;                 // the ground of the lake
export const STREETS = 8;                   // main streets that run from the square in the middle

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

// What lies under the water loses its light on the way through it, the red first. `sink` takes the colour of a place and gives what the eye sees of it
export const SINK = `
  uniform vec3 deepColour; uniform float murk;
  float waterWay(vec3 world) {
    float away = length(cameraPosition - world), eye = cameraPosition.y;
    if (world.y >= 0.0) return eye < 0.0 ? away * eye / (eye - world.y) : 0.0;
    return eye > 0.0 ? away * world.y / (world.y - eye) : away;
  }
  vec3 sink(vec3 colour, vec3 world) { vec3 left = exp(-waterWay(world) * murk * vec3(1.25, 0.92, 0.85)); return colour * left + deepColour * (1.0 - left); }`;
// The moving water bends the light, so everything under it sways a little
export const SWAY = "vec3 swayed(vec3 p, float time) { float under = clamp(-p.y, 0.0, 14.0); return p + vec3(sin(time * 1.1 + p.z * 0.45 + p.y * 0.6), 0.0, cos(time * 0.9 + p.x * 0.4 + p.y * 0.5)) * 0.016 * under; }";
// Whether a light of the town burns: a wave of light runs outward from the square, and each lamp has a moment of its own in it
export const BURNS = "uniform float wave, alive; float burns(float far, float own) { return smoothstep(0.0, 1.6, wave - far - own * 9.0) * alive; }";

const SKY = `
  uniform vec3 skyTop, skyLow, mist, moonWay, cloudColour; uniform float stars, moon, misty, time;
  vec3 skyAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), round_ = atan(w.x, -w.z), near_ = max(dot(w, moonWay), 0.0);
    vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.55, h));
    vec2 cell = vec2(round_ * 150.0, asin(clamp(w.y, -1.0, 1.0)) * 150.0); float one = hash2(floor(cell));
    float cloud = smoothstep(0.42, 0.85, fbm2(w.xz / (h + 0.2) * 0.7 + vec2(time * 0.008, 0.0)));
    colour += vec3(0.80, 0.88, 1.0) * step(0.965, one) * smoothstep(0.32, 0.04, length(fract(cell) - 0.5)) * stars * (1.0 - cloud) * smoothstep(0.04, 0.22, h) * (0.5 + 0.5 * sin(time * 1.6 + one * 90.0)) * fine;
    // the moon with its spots, and the light round it
    float disc = smoothstep(0.99932, 0.99952, near_); vec2 on = (w.xy - moonWay.xy) * 40.0;
    colour = mix(colour, cloudColour, cloud * smoothstep(0.02, 0.25, h) * (0.35 + 0.5 * pow(near_, 6.0)));
    colour += vec3(0.95, 0.93, 0.82) * (disc * (1.5 - 0.6 * smoothstep(0.35, 0.7, fbm2(on * 2.0))) * (1.0 - 0.6 * cloud) + pow(near_, 260.0) * 0.22) * moon + (skyLow * 1.2 + vec3(0.03, 0.05, 0.07)) * pow(near_, 22.0) * 0.45 * moon;
    // three rows of mountains, each paler than the one before it
    for (int row = 0; row < 3; row++) {
      float r = float(2 - row), ridge = (0.050 + 0.030 * r) * (0.55 + 0.9 * fbm2(vec2(round_ * (3.4 - r * 0.7) + r * 17.0, r * 5.0))) + 0.012 * noise2(vec2(round_ * 34.0, r * 9.0)) * (1.0 - r * 0.3);
      vec3 stone = mix(skyTop * 0.35, skyLow, 0.18 + r * 0.24);
      colour = mix(colour, mix(stone, mist, misty * (0.35 + 0.65 * smoothstep(ridge, 0.0, h))), smoothstep(ridge + 0.0022, ridge - 0.0022, h));
    }
    return mix(colour, mist, misty * smoothstep(0.085, 0.0, h) * 0.85);
  }`;

export function buildAir() {
  const colour = (value) => ({value: new THREE.Color(value)}), number = (value) => ({value});
  return {time: number(0), skyTop: colour(0x050a18), skyLow: colour(0x16304a), mist: colour(0x24405a), cloudColour: colour(0x223a55), moonWay: {value: new THREE.Vector3(-0.42, 0.30, -0.86).normalize()}, stars: number(1), moon: number(1), misty: number(0.2),
          deepColour: colour(0x031420), murk: number(0.045), wave: number(0), alive: number(1), beat: number(0), lampColour: colour(0xffb24a)};
}

export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 32), new THREE.ShaderMaterial({
    uniforms: air, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    // below the edge of the land there is only water
    fragmentShader: `${NOISE} ${SKY} uniform vec3 deepColour; varying vec3 way; void main() { vec3 w = normalize(way); vec3 colour = cameraPosition.y < 0.0 ? deepColour * (1.0 + 1.6 * max(w.y, 0.0)) : mix(skyAt(vec3(w.x, max(w.y, 0.0), w.z), 1.0), deepColour, smoothstep(-0.03, -0.12, w.y)); gl_FragColor = vec4(colour, 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return mesh;
}

export function buildWater(air) {
  const uniforms = {...air, rough: {value: 1}, drops: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(520, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${SKY} uniform vec3 deepColour, lampColour; uniform float rough, wave, alive; varying vec3 vWorld;
      float swell(vec2 p) { return fbm2(p * 0.55 + vec2(time * 0.16, time * 0.10)) * 0.62 + fbm2(p * 1.5 - vec2(time * 0.12, time * 0.21) + 7.0) * 0.38; }
      void main() {
        vec2 p = vWorld.xz; vec3 look = normalize(vWorld - cameraPosition); float away = length(vWorld - cameraPosition), e = 0.08, calm = 1.0 / (1.0 + away * 0.02);
        float here = swell(p); vec2 slope = vec2(swell(p + vec2(e, 0.0)) - here, swell(p + vec2(0.0, e)) - here) / e * 0.055 * rough * calm;
        if (cameraPosition.y < 0.0) {
          // from below the surface is a moving ceiling: clear above the eye, and further off it mirrors the dark
          float up = clamp(look.y, 0.0, 1.0), open = smoothstep(0.42, 0.78, up + (slope.x + slope.y) * 2.6), net = pow(max(0.0, 1.0 - abs(swell(p * 0.8) * 2.0 - 1.0)), 9.0);
          vec3 colour = mix(deepColour * 2.2, skyAt(vec3(look.x, max(look.y, 0.1), look.z), 0.0) * 1.3 + deepColour, open) + vec3(0.30, 0.62, 0.66) * net * 0.5 * exp(-away * 0.035);
          gl_FragColor = vec4(mix(deepColour, colour, exp(-away * 0.022)), mix(0.88, 0.40, open));
          return;
        }
        vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)), back = reflect(look, n); back.y = abs(back.y) + 0.003;
        float glance = 0.03 + 0.97 * pow(1.0 - clamp(dot(-look, n), 0.0, 1.0), 4.4);
        vec3 mirrored = skyAt(normalize(back), 0.5);
        mirrored = mix(mirrored, mist, misty * smoothstep(60.0, 320.0, away) * 0.9);
        gl_FragColor = vec4(mirrored, clamp(glance + 0.02, 0.0, 0.97));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1.5;

  return {mesh, uniforms};
}

// The ground of the lake: paved streets that meet on a round square, lit by their lamps once the light has come to them
export function buildBed(air) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(220, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: air,
    vertexShader: `${SWAY} uniform float time; varying vec3 vWorld; void main() { vWorld = position + vec3(0.0, ${DEPTH.toFixed(1)}, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(swayed(vWorld, time), 1.0); }`,
    fragmentShader: `${NOISE} ${SINK} ${BURNS} uniform float time, beat; uniform vec3 lampColour; varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz + vec2(noise2(vWorld.xz * 0.6 + time * 0.25), noise2(vWorld.xz * 0.6 + 40.0 - time * 0.2)) * 0.35 - 0.17; float far = length(p), part = 6.28318 / ${STREETS.toFixed(1)}, turn = atan(p.x, p.y), side = (fract(turn / part + 0.5) - 0.5) * part * far;
        // paving stones, laid in rings round the square
        vec2 stone = vec2(far * 1.6, turn * floor(max(far, 1.0)) * 1.6); float one = hash2(floor(stone)), joint = max(abs(fract(stone.x) - 0.5), abs(fract(stone.y) - 0.5));
        float street = max(smoothstep(1.7, 1.2, abs(side)), smoothstep(7.6, 7.0, far)), ring = max(smoothstep(1.3, 0.9, abs(far - 19.5)), smoothstep(1.3, 0.9, abs(far - 33.0)));
        float paved = max(street, ring);
        vec3 own = mix(vec3(0.09, 0.12, 0.11) * (0.6 + 0.8 * fbm2(p * 0.7)), vec3(0.26, 0.25, 0.23) * (0.7 + 0.6 * one) * (1.0 - 0.55 * smoothstep(0.40, 0.48, joint)), paved);
        // a pool of light under each street lamp
        float step_ = (fract(far / 3.4) - 0.5) * 3.4, pool = exp(-(side * side * 0.5 + step_ * step_ * 0.45)) * smoothstep(6.0, 7.4, far) + 0.55 * exp(-(far - 6.2) * (far - 6.2) * 0.35);
        float on = burns(far, 0.2);
        vec3 colour = own * (deepColour * 3.0 + lampColour * pool * on * (2.2 + beat * 0.8) + lampColour * 0.35 * on * paved);
        colour += lampColour * pool * on * 0.10;
        gl_FragColor = vec4(sink(colour, vWorld), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;

  return mesh;
}
