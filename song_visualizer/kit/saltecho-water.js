// The floor that is no floor: a salt flat under a thin sheet of water that mirrors everything, the sky over it, and the sea that
// hangs overhead like a ceiling.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {NOISE_GLSL} from "./saltecho-grains.js";

export const RINGS = 28;
export const STEPS = 14;

export function buildMirror(size) {
  const shader = {
    name: "SaltMirror",
    uniforms: {
      color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, now: {value: 0}, way: {value: new THREE.Vector2()},
      sunWay: {value: new THREE.Vector3(0.3, 0.5, -0.8)}, sun: {value: new THREE.Color()}, sky: {value: new THREE.Color()}, haze: {value: new THREE.Color()},
      salt: {value: new THREE.Color()}, deep: {value: new THREE.Color()}, still: {value: 0},
      rings: {value: Array.from({length: RINGS}, () => new THREE.Vector4(0, 0, -1, 0))}, ringColours: {value: Array.from({length: RINGS}, () => new THREE.Color())},
      steps: {value: Array.from({length: STEPS}, () => new THREE.Vector4(0, 0, 0, 0))},
    },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
      void main() { vUv = textureMatrix * vec4(position, 1.0); vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 color, sunWay, sun, sky, haze, salt, deep; uniform sampler2D tDiffuse; uniform float now, still;
      uniform vec4 rings[${RINGS}]; uniform vec3 ringColours[${RINGS}]; uniform vec4 steps[${STEPS}]; varying vec4 vUv; varying vec3 vWorld; ${NOISE_GLSL}
      // A bare foot seen from above, toes up: under 1 is inside it. The inner side is hollowed at the arch
      float foot(vec2 q) {
        // a round heel that widens to the ball, one side of it hollowed, and five toes standing apart
        float t = clamp((q.y + 0.82) / 1.2, 0.0, 1.0);
        float sole = length(q - vec2(0.0, -0.82 + t * 1.2)) - mix(0.33, 0.47, t * t);
        sole = max(sole, -(length((q - vec2(0.68, -0.22)) * vec2(1.0, 0.62)) - 0.45));
        for (int toe = 0; toe < 5; toe++) {
          float n = float(toe);
          sole = min(sole, length((q - vec2(0.29 - n * 0.175, 1.11 - n * n * 0.019)) * vec2(1.0, 0.82)) - (0.115 - n * 0.013));
        }
        return 1.0 + sole / 0.4;
      }
      // the ground round it: pressed down inside, a little salt squeezed up round the edge
      float ground(vec2 q) { float s = foot(q); return -smoothstep(1.18, 0.82, s) + exp(-pow((s - 1.3) * 4.0, 2.0)) * 0.35; }
      // Uneven many sided plates of salt: how far from the edge between two, and which plate this is
      vec3 plates(vec2 p) {
        vec2 i = floor(p), f = fract(p); float one = 9.0, two = 9.0, who = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 g = vec2(x, y), at = g + vec2(chance(i + g), chance(i + g + 57.3)) - f;
          float d = length(at);
          if (d < one) { two = one; one = d; who = chance(i + g + 11.0); } else if (d < two) two = d;
        }
        return vec3(two - one, who, one);
      }
      void main() {
        vec2 p = vWorld.xz;
        vec3 toEye = cameraPosition - vWorld; float far = length(toEye); vec3 view = toEye / far;
        float near = 1.0 / (1.0 + far * 0.012);
        // ripples: a light wind and the rings of the voices
        vec2 bend = (vec2(fbm(p * 0.21 + now * 0.13), fbm(p * 0.21 - now * 0.11 + 7.0)) - 0.47) * 0.05 * (1.0 - still);
        vec3 ringLight = vec3(0.0);
        for (int i = 0; i < ${RINGS}; i++) {
          if (rings[i].z < 0.0) continue;
          vec2 away = p - rings[i].xy; float d = length(away);
          float radius = rings[i].z * 17.0;
          float x = d - radius;
          float keep = rings[i].w * exp(-rings[i].z * 0.85);
          if (abs(x) > 9.0 || keep < 0.004) continue;
          float wave = sin(x * 2.3) * exp(-x * x * 0.09);
          bend += away / max(d, 0.001) * wave * keep * 0.09;
          ringLight += ringColours[i] * (exp(-x * x * 2.2) + exp(-pow(x + 3.2, 2.0) * 2.0) * 0.4) * keep;
        }
        // the salt: two sizes of plates, warped so that no net shows, and wide places where the crust is broken or drowned
        vec2 warp = vec2(fbm(p * 0.06), fbm(p * 0.06 + 31.0)) * 9.0 + vec2(fbm(p * 0.33), fbm(p * 0.33 + 5.0)) * 1.6;
        vec3 big = plates((p + warp) / 8.5);
        vec3 small = plates((p + warp * 1.4) / 2.9 + 3.0);
        float land = fbm(p * 0.017 + 4.0);                                  // where the salt stands out of the water
        float dry = smoothstep(0.5, 0.6, land + (fbm(p * 0.11) - 0.5) * 0.22);
        float whole = smoothstep(0.33, 0.52, fbm(p * 0.031 + 19.0));        // where the ridges are whole and where they have melted
        float ridge = (1.0 - smoothstep(0.02, 0.07 + fbm(p * 0.9) * 0.1, big.x)) * whole;
        float lesser = (1.0 - smoothstep(0.015, 0.09, small.x)) * smoothstep(0.45, 0.65, fbm(p * 0.09 + 2.0));
        float fine = grain(p * 3.7) * 0.6 + grain(p * 11.0) * 0.4;
        float foam = smoothstep(0.68, 0.8, fbm(p * 0.42 + 9.0)) * smoothstep(0.35, 0.6, fbm(p * 0.05));
        float high = ridge * (0.55 + fine * 0.6) + lesser * dry * 0.5;
        vec3 crustNormal = normalize(vec3((fbm((p + vec2(0.3, 0.0)) * 0.9) - fbm((p - vec2(0.3, 0.0)) * 0.9)) * -2.2 * near, 1.0, (fbm((p + vec2(0.0, 0.3)) * 0.9) - fbm((p - vec2(0.0, 0.3)) * 0.9)) * -2.2 * near));
        float lit = max(dot(crustNormal, normalize(sunWay)), 0.0);
        vec3 crust = salt * (0.55 + big.y * 0.35 + (fine - 0.5) * 0.55 * near + small.y * 0.2);
        crust = crust * (sky * 0.55 + sun * (lit * 0.75 + 0.12));
        crust += sun * step(0.93, grain(p * 7.0)) * near * 0.5 * pow(max(dot(reflect(-view, crustNormal), normalize(sunWay)), 0.0), 8.0);
        // the water over it
        vec4 at = vUv; at.xy += bend * at.w * (0.35 + near * 0.65) * (1.0 - dry * 0.8);
        vec3 mirror = texture2DProj(tDiffuse, at).rgb;
        float glance = 0.66 + 0.34 * pow(1.0 - max(view.y, 0.0), 3.0);
        vec3 bed = mix(deep, crust * 0.5, 0.25 + 0.3 * big.y);
        vec3 wet = mix(bed, mirror * vec3(0.93, 0.97, 1.0), glance);
        vec3 damp = mix(crust, mirror, 0.12 + 0.35 * smoothstep(0.55, 0.45, fbm(p * 0.19)));
        vec3 colour = mix(wet, damp, dry);
        colour = mix(colour, crust * 1.12, clamp(high + foam * 0.7, 0.0, 1.0));
        colour = mix(colour, crust * 0.45, smoothstep(0.05, 0.16, big.x) * (1.0 - smoothstep(0.16, 0.26, big.x)) * whole * 0.4);   // the ridge's shade
        // bare footprints with nobody there, pressed into the wet salt and filled with water that mirrors the sky
        for (int i = 0; i < ${STEPS}; i++) {
          if (steps[i].w <= 0.0) continue;
          vec2 away = p - steps[i].xy;
          if (dot(away, away) > 36.0) continue;
          float c = cos(steps[i].z), s = sin(steps[i].z);
          vec2 q = vec2(c * away.x - s * away.y, s * away.x + c * away.y) / 2.0;
          // some sides of the foot are mirrored: left and right
          if (i % 2 == 1) q.x = -q.x;
          q += (vec2(grain(p * 3.0), grain(p * 3.0 + 9.0)) - 0.5) * 0.07;            // the edge breaks with the salt
          float shape = foot(q);
          if (shape > 2.0) continue;
          float e = 0.05;
          vec2 slope = vec2(ground(q + vec2(e, 0.0)) - ground(q - vec2(e, 0.0)), ground(q + vec2(0.0, e)) - ground(q - vec2(0.0, e))) / (2.0 * e);
          if (i % 2 == 1) slope.x = -slope.x;
          vec2 turned = vec2(c * slope.x + s * slope.y, -s * slope.x + c * slope.y);      // back into the world's ground
          vec3 tilt = normalize(vec3(-turned.x * 0.45, 1.0, -turned.y * 0.45));
          float shine = dot(tilt, normalize(sunWay)) - normalize(sunWay).y;
          float much = steps[i].w;
          // the wet rim and the slopes: lit on the side that faces the sun, dark on the other
          float walls = smoothstep(1.75, 1.3, shape);
          vec3 wetSalt = crust * (0.62 + grain(p * 9.0) * 0.35) + sun * max(shine, 0.0) * 1.1;
          wetSalt *= 1.0 + min(shine, 0.0) * 1.4;
          colour = mix(colour, wetSalt, walls * much * 0.95);
          // the water standing in it mirrors the sky; its edge clings bright to the salt
          float water = smoothstep(1.0, 0.86, shape);
          vec2 stir = (vec2(fbm(p * 2.1 + now * 0.4), fbm(p * 2.1 - now * 0.3)) - 0.47) * 0.012;
          vec4 seen = vUv; seen.xy += stir * seen.w;
          vec3 pool = texture2DProj(tDiffuse, seen).rgb * 0.88 + sky * 0.14;
          pool *= 1.0 - 0.45 * smoothstep(0.55, 0.95, shape) * step(0.0, turned.y + turned.x);  // the wall's own shade in the water
          colour = mix(colour, pool, water * much);
          colour += (sun * 0.35 + 0.1) * smoothstep(0.06, 0.0, abs(shape - 0.93)) * much;
        }
        colour += ringLight * 0.75;
        colour = mix(colour, haze, smoothstep(170.0, 900.0, far) * 0.85);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  };
  const mirror = new Reflector(new THREE.PlaneGeometry(2400, 2400), {shader, textureWidth: Math.round(size.x * 0.6), textureHeight: Math.round(size.y * 0.6), clipBias: 0.02, multisample: 0});
  mirror.rotation.x = -Math.PI / 2;
  return {mirror, uniforms: mirror.material.uniforms};
}

// The dome: three colours from the horizon up, clouds lit from the sun's side, stars by night
export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, mid: {value: new THREE.Color()}, low: {value: new THREE.Color()}, sun: {value: new THREE.Color()},
                    sunWay: {value: new THREE.Vector3()}, clouds: {value: 0.5}, stars: {value: 0}, drift: {value: 0}, flash: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, mid, low, sun, sunWay; uniform float clouds, stars, drift, flash; varying vec3 vWay; ${NOISE_GLSL}
      void main() {
        vec3 way = normalize(vWay);
        float up = max(way.y, 0.0);
        vec3 colour = mix(low, mid, smoothstep(0.0, 0.2, up));
        colour = mix(colour, top, smoothstep(0.16, 0.7, up));
        vec3 toSun = normalize(sunWay);
        float toward = max(dot(way, toSun), 0.0);
        colour += sun * (pow(toward, 5.0) * 0.2 + pow(toward, 40.0) * 0.28 + smoothstep(0.9990, 0.9994, toward) * 0.55 * (1.0 - stars));
        vec2 star = vec2(atan(way.z, way.x) * 170.0, way.y * 230.0);
        colour += vec3(0.85, 0.9, 1.0) * step(0.994, chance(floor(star))) * smoothstep(0.45, 0.1, length(fract(star) - 0.5)) * stars * (0.4 + chance(floor(star) + 3.0));
        vec2 sheet = way.xz / (up + 0.2) * 1.1 + vec2(drift, drift * 0.37);
        vec2 twist = vec2(fbm(sheet * 2.1), fbm(sheet * 2.1 + 9.0));
        float body = fbm(sheet + twist * 0.9);
        float thick = smoothstep(0.62 - clouds * 0.22, 0.78 - clouds * 0.12, body) * smoothstep(0.0, 0.09, way.y);
        float side = clamp((body - fbm(sheet + toSun.xz * 0.11 + twist * 0.9)) * 5.0 + 0.45, 0.0, 1.0);
        vec3 cloud = mix(mid * 0.7 + top * 0.15, low * 0.75 + sun * 0.42, side);
        colour = mix(colour, cloud + sun * pow(toward, 9.0) * 0.3, thick * 0.92);
        float high = smoothstep(0.55, 0.85, fbm(sheet * vec2(0.7, 3.4) + 4.0)) * smoothstep(0.04, 0.3, way.y);
        colour = mix(colour, low * 0.6 + sun * 0.35, high * 0.45 * (1.0 - thick));
        colour += sun * flash * (0.12 + thick * 0.2);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(850, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {mesh, uniforms};
}

// The sea overhead: swells that hang down, light running in a web under them, clear where it is thin
export function buildHangingSea() {
  const uniforms = {now: {value: 0}, shine: {value: 1}, deep: {value: new THREE.Color(0x0a4a66)}, light: {value: new THREE.Color(0x8ff0e0)}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `uniform float now; varying vec3 vSpot; varying float vSwell; ${NOISE_GLSL}
      void main() {
        vec3 spot = position;
        vec2 p = spot.xz;
        float swell = (fbm(p * 0.018 + now * 0.07) - 0.5) * 30.0 + (fbm(p * 0.07 - now * 0.16) - 0.5) * 6.0 + sin(p.x * 0.11 + now * 1.3) * 1.2;
        spot.y += swell; vSwell = swell;
        vec4 world = modelMatrix * vec4(spot, 1.0); vSpot = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float now, shine; uniform vec3 deep, light; varying vec3 vSpot; varying float vSwell; ${NOISE_GLSL}
      float web(vec2 p) { vec2 q = p + vec2(fbm(p * 0.7 + now * 0.2), fbm(p * 0.7 - now * 0.17)) * 2.4; return pow(1.0 - abs(grain(q) * 2.0 - 1.0), 6.0); }
      void main() {
        vec2 p = vSpot.xz;
        float lines = web(p * 0.16) + web(p * 0.37 + 4.0) * 0.6;
        float patchy = fbm(p * 0.013 + 3.0);
        vec3 colour = mix(deep, deep * 2.2 + light * 0.12, smoothstep(-12.0, 9.0, vSwell) * 0.8 + patchy * 0.5);
        colour += light * lines * 0.55;
        float far = length(vSpot - cameraPosition);
        float gone = smoothstep(520.0, 180.0, far);
        gl_FragColor = vec4(colour, (0.72 + lines * 0.2 + patchy * 0.15) * gone * shine);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100, 260, 260).rotateX(Math.PI / 2), material);
  mesh.position.y = 85;
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return {mesh, uniforms};
}
