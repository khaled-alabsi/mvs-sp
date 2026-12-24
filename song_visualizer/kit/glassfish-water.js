// The water, which is the great material here: black-green and deep, with a true surface, mirror images that break on the kick,
// foam at its walls and weirs; the stone bed with its nets of light; the night sky; and everything that flies as drops and motes.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {CANAL_GLSL, LIGHT_GLSL} from "./glassfish-light.js";
import {BASIN} from "./glassfish-route.js";

const {PI} = Math;
const NOISE = `
  float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }`;
const MAP = `
  uniform sampler2D widthMap; uniform float mapFrom, mapLong;
  vec4 mapAt(float x) { return texture2D(widthMap, vec2((x - mapFrom) / mapLong, 0.5)); }`;

export function buildWater(shared, size, weirX) {
  const shader = {
    uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}},
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vSeen; varying vec3 vAt;
      void main() {
        vAt = (modelMatrix * vec4(position, 1.0)).xyz;
        vSeen = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float now, kick, headX, dawn, violet, calm, whirl, weirX; uniform vec2 heartAt; uniform vec4 dropAt;
      varying vec4 vSeen; varying vec3 vAt;
      ${NOISE}
      ${MAP}
      ${LIGHT_GLSL}
      ${CANAL_GLSL}
      vec2 slopeAt(vec2 p, float near_) {
        vec2 s = vec2(0.0);
        s += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.9 - now * 1.9 + grain(p * 0.21) * 5.0) * 0.5;
        s += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 1.7 - now * 2.6 + grain(p * 0.33 + 7.0) * 5.0) * 0.35;
        s += vec2(0.98, -0.2) * cos(dot(p, vec2(0.98, -0.2)) * 3.3 - now * 4.1 + grain(p * 0.7) * 4.0) * 0.22 * near_;
        s += (vec2(grain(p * 2.3 + now * 1.3), grain(p * 2.3 - now * 1.1 + 31.0)) - 0.5) * 0.9 * near_;
        return s * 0.13 * calm * (1.0 + kick * 1.6);
      }
      // the colour one stretch of a canal keeps on one bank: red, blue or the warm light of the lamps
      vec3 hueOf(float cell, float side) {
        float which = fract(chance(vec2(cell, side)) * 7.0);
        return which < 0.38 ? vec3(1.0, 0.1, 0.18) : which < 0.76 ? vec3(0.12, 0.38, 1.0) : vec3(1.0, 0.58, 0.16);
      }
      // the rings a fallen drop sends out over the still face: [slope along the way out, how much of a crest is here]
      vec2 ripple(float r) {
        float sum = 0.0, crest = 0.0;
        for (int i = 0; i < 3; i++) {
          float age = mod(dropAt.w, 2.3) + float(i) * 2.3 * step(float(i) * 2.3, dropAt.w) - 0.55;
          float front = age * 2.3;
          float d = r - front;
          float wake = step(0.0, age) * exp(-age * 0.55) * exp(-d * d * 0.9) * step(d, 0.35);
          sum += cos(d * 9.0) * wake;
          crest += pow(max(0.0, sin(d * 9.0)), 14.0) * wake;
        }
        return vec2(sum, crest) * dropAt.z;
      }
      void main() {
        float fromHeart = distance(vAt.xz, heartAt);
        if (whirl > 0.001 && fromHeart < ${BASIN - 2.5}) discard;
        vec3 view = normalize(cameraPosition - vAt);
        float far_ = length(cameraPosition - vAt);
        vec2 slope = slopeAt(vAt.xz, 1.0 / (1.0 + far_ * 0.03));
        vec2 out_ = vAt.xz - dropAt.xy;
        vec2 ringed = dropAt.z > 0.0 ? ripple(length(out_)) : vec2(0.0);
        slope += normalize(out_ + 1e-4) * ringed.x * 0.42;
        vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
        vec3 deep = vec3(0.005, 0.036, 0.044) + shoalLight(vAt - vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0)) * 0.16;
        vec3 colour; float cover;
        if (cameraPosition.y > 0.0) {
          float fresnel = 0.16 + 0.84 * pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
          vec4 at = vSeen; at.xy += slope * 0.22 * at.w;
          vec3 mirrored = texture2DProj(tDiffuse, at).rgb;
          colour = mix(deep, mirrored * 1.08 + vec3(0.01, 0.029, 0.046), clamp(fresnel + 0.24, 0.0, 1.0));
          vec3 back = reflect(-view, n);
          colour += mix(vec3(0.5, 0.65, 1.0), vec3(1.0, 0.7, 0.4), dawn) * pow(max(dot(back, normalize(vec3(mix(0.35, 0.9, dawn), 0.4, mix(-0.85, -0.1, dawn)))), 0.0), 140.0) * 1.3;
          cover = mix(0.68, 0.97, fresnel);
        } else {
          // from below: the round window of the sky, wobbling
          float up = pow(abs(dot(n, view)), 3.0);
          float spark = pow(grain(vAt.xz * 1.3 + slope * 9.0 + now), 6.0);
          colour = mix(deep, vec3(0.02, 0.09, 0.15), up) + vec3(0.25, 0.45, 0.6) * spark * up;
          colour += shoalLight(vAt, vec3(0.0, -1.0, 0.0)) * 0.12;
          cover = 0.62;
        }
        float half_ = mapAt(vAt.x).r;
        // foam where the water slaps the walls and boils at the weir
        float edge = exp(-pow((abs(vAt.z) - half_ + 0.35) / 0.45, 2.0)) * step(half_, 40.0);
        float boil = exp(-pow((vAt.x - weirX + 7.0) / 6.0, 2.0)) * step(abs(vAt.z), half_) * 1.3;
        // the rim of the whirl: the water piles up and breaks where it goes over
        boil += whirl * exp(-pow((fromHeart - ${BASIN - 1.5}) / 2.2, 2.0));
        float foam = smoothstep(0.48, 0.76, grain(vAt.xz * 2.6 + vec2(now * 1.4, sin(now + vAt.x))) * 0.6 + grain(vAt.xz * 7.0 - now * 2.0) * 0.4);
        colour = mix(colour, vec3(0.34, 0.52, 0.62) + shoalLight(vAt, vec3(0.0, 1.0, 0.0)) * 0.5, clamp(foam * (edge * 0.7 + boil * 1.5), 0.0, 1.0));
        // what the shoals have passed stays lit, from end to end: down the great canal and out into every vein, stretch by
        // stretch red, blue or the warm light of the lamps
        bool vein = abs(vAt.z) > half_ && isSideCanal(vAt.xz);
        float high_ = smoothstep(8.0, 34.0, cameraPosition.y);
        if (vein || high_ > 0.0 && abs(vAt.z) <= half_ && half_ < 30.0) {
          float out2 = max(0.0, abs(vAt.z) - half_);
          float woken = smoothstep(0.0, 16.0, (headX - vAt.x) * 3.0 + 26.0 - out2);
          // one colour flows into the next along the canal and from bank to bank, with a border the current keeps moving
          float drift_ = grain(vAt.xz * 0.13 + vec2(-now * 0.12, 0.0)) - 0.5;
          float along = (vAt.x - abs(vAt.z) * 0.3) / 23.0 + drift_ * 1.3;
          float bank = smoothstep(-0.7, 0.7, vAt.z / max(half_, 1.0) + drift_ * 1.6);
          float cell = floor(along), over = smoothstep(0.1, 0.9, fract(along));
          vec3 hue = mix(mix(hueOf(cell, 0.0), hueOf(cell + 1.0, 0.0), over), mix(hueOf(cell, 1.0), hueOf(cell + 1.0, 1.0), over), bank);
          hue = mix(hue, vec3(0.55, 0.18, 1.0), violet);
          float run = 0.6 + 0.4 * sin(out2 * 0.5 + vAt.x * 0.3 - now * 6.0 + drift_ * 9.0);
          // the light lies on moving water: long streaks and small glints, never an even coat
          float streak = grain(vec2(vAt.x * 0.22 - now * 1.5, vAt.z * 0.9) + slope * 3.0) * 0.65 + grain(vAt.xz * vec2(0.8, 2.6) + vec2(-now * 2.2, slope.y * 6.0)) * 0.35;
          float lies = vein ? 0.7 + 0.6 * streak : 0.12 + 1.5 * streak * streak;
          colour += hue * lies * woken * (0.2 + 0.2 * run * run + kick * 0.14) * (vein ? 1.0 + high_ * 0.6 : high_ * 0.7);
          // from high up the veins show even before they wake
          if (vein) colour += vec3(0.035, 0.19, 0.29) * high_ * (1.0 - woken * 0.6);
        }
        colour += ringLight(vAt) * 0.5;
        colour += vec3(0.4, 0.66, 1.0) * ringed.y * 0.17;
        gl_FragColor = vec4(colour, max(max(cover, foam * max(edge, boil)), ringed.y * 0.35));
      }`,
  };
  const mesh = new Reflector(new THREE.PlaneGeometry(560, 260), {textureWidth: Math.round(size.x * 0.6), textureHeight: Math.round(size.y * 0.6), shader, clipBias: 0.003});
  mesh.rotation.x = -PI / 2;
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  Object.assign(mesh.material, {transparent: true, depthWrite: false, side: THREE.DoubleSide});
  const uniforms = mesh.material.uniforms;
  for (const name of ["now", "kick", "glowAt", "glowHue", "ringAt", "ringList", "headX", "heartAt", "dawn", "violet", "widthMap", "mapFrom", "mapLong", "dropAt"]) uniforms[name] = shared[name];
  uniforms.calm = {value: 1};
  uniforms.whirl = {value: 0};
  uniforms.weirX = {value: weirX};
  return {mesh, uniforms};
}

// The floor of the canals: old flags and silt, with the nets of light the waves throw on it
export function buildBed(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: {now: shared.now, glowAt: shared.glowAt, glowHue: shared.glowHue, ringAt: shared.ringAt, ringList: shared.ringList,
               widthMap: shared.widthMap, mapFrom: shared.mapFrom, mapLong: shared.mapLong, heartAt: shared.heartAt, dropAt: shared.dropAt},
    vertexShader: `varying vec3 vAt; ${MAP}
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        world.y = -mapAt(world.x).g + sin(world.x * 0.31) * sin(world.z * 0.43) * 0.7;
        vAt = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float now; uniform vec2 heartAt; uniform vec4 dropAt; varying vec3 vAt;
      ${NOISE}
      ${LIGHT_GLSL}
      float net(vec2 p) {
        vec2 q = p + vec2(sin(p.y * 1.3 + now * 1.4), sin(p.x * 1.1 - now * 1.7)) * 0.9;
        return pow(1.0 - abs(sin(q.x * 1.7) + sin(q.y * 1.9 + q.x * 0.6)) * 0.5, 6.0);
      }
      void main() {
        if (distance(vAt.xz, heartAt) < ${BASIN - 1}.0) discard;
        float patch_ = grain(vAt.xz * 0.23) * 0.6 + grain(vAt.xz * 1.1) * 0.4;
        vec3 stone = mix(vec3(0.02, 0.05, 0.055), vec3(0.09, 0.13, 0.11), patch_);
        vec3 light = shoalLight(vAt, vec3(0.0, 1.0, 0.0));
        float nets = net(vAt.xz * 0.9) * 0.6 + net(vAt.xz * 1.7 + 4.0) * 0.4;
        vec3 colour = stone * (0.45 + light * 1.4) + (vec3(0.02, 0.09, 0.1) + light * 0.16) * nets * 0.45 + ringLight(vAt);
        // the lone fish's light lies on the stones under it, and the drop's rings throw their own shadow lines there
        float under = distance(vAt.xz, dropAt.xy);
        colour += dropAt.z * vec3(0.1, 0.34, 0.8) * exp(-under * under * 0.09) * (0.35 + nets * 1.1);
        float far_ = length(cameraPosition - vAt);
        gl_FragColor = vec4(mix(colour, vec3(0.004, 0.028, 0.045), 1.0 - exp(-far_ * 0.028)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 236, 210, 118).rotateX(-PI / 2), material);
  mesh.frustumCulled = false;
  return mesh;
}

export function buildSky(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: {now: shared.now, kick: shared.kick, dawn: shared.dawn},
    vertexShader: "varying vec3 vWay; void main() { vWay = position; vec4 seen = viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float now, kick, dawn; varying vec3 vWay;
      ${NOISE}
      void main() {
        vec3 way = normalize(vWay);
        float high = max(way.y, 0.0);
        vec3 night = mix(vec3(0.075, 0.1, 0.24), vec3(0.008, 0.016, 0.062), smoothstep(0.0, 0.45, high));
        night += vec3(0.12, 0.07, 0.09) * exp(-high * 14.0);                       // the lit haze over the roofs
        vec3 morning = mix(vec3(1.0, 0.52, 0.34), vec3(0.16, 0.24, 0.5), smoothstep(0.0, 0.4, high));
        vec3 colour = mix(night, morning, dawn);
        vec2 cloud = way.xz / (high + 0.12);
        float veil = smoothstep(0.45, 0.85, grain(cloud * 1.3 + now * 0.01) * 0.6 + grain(cloud * 3.7) * 0.4);
        colour = mix(colour, mix(vec3(0.1, 0.12, 0.26), vec3(1.0, 0.68, 0.52), dawn), veil * 0.45);
        vec2 cell = vec2(atan(way.z, way.x) * 160.0, way.y * 160.0);
        float star = step(0.985, chance(floor(cell))) * smoothstep(0.45, 0.1, length(fract(cell) - 0.5));
        colour += vec3(0.7, 0.8, 1.0) * star * (0.5 + 0.5 * sin(now * 3.0 + cell.x)) * smoothstep(0.03, 0.2, high) * (1.0 - dawn) * (1.0 - veil);
        float moon = dot(way, normalize(vec3(0.35, 0.4, -0.85)));
        colour += (vec3(0.7, 0.8, 1.0) * smoothstep(0.9993, 0.9996, moon) * (0.75 + grain(way.xy * 90.0) * 0.4) + vec3(0.1, 0.14, 0.3) * pow(max(moon, 0.0), 90.0)) * (1.0 - dawn);
        float sun = dot(way, normalize(vec3(1.0, 0.07, 0.0)));
        colour += (vec3(1.0, 0.82, 0.5) * smoothstep(0.9990, 0.9995, sun) * 1.0 + vec3(1.0, 0.45, 0.25) * pow(max(sun, 0.0), 40.0) * 0.32) * dawn;
        gl_FragColor = vec4(colour, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  return mesh;
}

// Drops and motes by the thousand. Each knows only its number; `kind` says how it moves in a box round `centre`
export function buildMotes(shared, random, count, kind) {
  const list = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) list.set([random(), random(), random()], index * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  const move = {
    rain: "vec3 p = vec3(seed.x - 0.5, fract(seed.y - now * (0.9 + seed.z * 0.3)), seed.z - 0.5) * box; vec3 tint = vec3(0.35, 0.5, 0.8); float big = 0.7;",
    light: "vec3 p = vec3(seed.x - 0.5, fract(seed.y - now * (0.16 + seed.z * 0.12)), seed.z - 0.5) * box; p.x += sin(now * 2.0 + seed.y * 40.0) * 0.6; vec3 tint = mix(vec3(1.0, 0.14, 0.2), vec3(0.2, 0.45, 1.0), step(0.5, fract(seed.x * 13.0))) * 1.6; float big = 1.3;",
    spray: "float age = fract(seed.y + now * (0.8 + seed.z * 0.5)); vec3 p = vec3((seed.x - 0.5) * 3.0 + age * 5.0, age * (1.0 - age) * (3.0 + seed.x * 8.0), (seed.z - 0.5) * box.z); vec3 tint = vec3(0.5, 0.65, 0.85) * (1.0 - age); float big = 1.0;",
    rim: "float turn = seed.x * 6.2831 + now * 0.9; float age = fract(seed.y + now * (0.7 + seed.z * 0.6)); float r = box.x - age * 3.0; vec3 p = vec3(cos(turn) * r, age * (1.0 - age) * (2.0 + seed.z * 9.0), sin(turn) * r); vec3 tint = vec3(0.45, 0.65, 0.85) * (1.0 - age) * 0.8; float big = 1.2;",
    drip: "float age = fract(seed.y + now * (0.9 + seed.z * 0.7)); vec3 p = vec3(seed.x - 0.5, -age * age, seed.z - 0.5) * box; p.y += (fract(seed.x * 17.0) - 0.5) * 2.0; vec3 tint = vec3(0.55, 0.75, 1.0) * (1.0 - age); float big = 0.8;",
    mist: "vec3 p =vec3(fract(seed.x + now * 0.006) - 0.5, seed.y * seed.y, seed.z - 0.5) * box; vec3 tint = vec3(0.34, 0.24, 0.3) * 0.28; float big = 60.0;",
  }[kind];
  const material = new THREE.ShaderMaterial({
    uniforms: {now: shared.now, centre: {value: new THREE.Vector3()}, box: {value: new THREE.Vector3(60, 30, 60)}, shine: {value: 1}, tall: {value: 900}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float now, shine, tall; uniform vec3 centre, box; varying vec3 vTint;
      void main() {
        vec3 seed = position;
        ${move}
        vec4 seen = viewMatrix * vec4(centre + p, 1.0);
        vTint = tint * shine * smoothstep(1.0, 5.0, -seen.z);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(big * tall * 0.09 / -seen.z, 1.0, 400.0);
      }`,
    fragmentShader: `varying vec3 vTint;
      void main() {
        vec2 at = gl_PointCoord - 0.5;
        float shape = ${kind === "rain" ? "smoothstep(0.09, 0.0, abs(at.x)) * smoothstep(0.5, 0.1, abs(at.y))" : kind === "mist" ? "pow(max(0.0, 1.0 - length(at) * 2.0), 2.0)" : "smoothstep(0.5, 0.0, length(at))"};
        gl_FragColor = vec4(vTint * shape, 1.0);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  return points;
}
