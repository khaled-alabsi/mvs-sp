// The herd of `twoskies`, all drawn at once: one skin and one head of hair, and for each horse a row of numbers that says where it
// stands, how its bones are turned and what colour its coat is.
import * as THREE from "three";
import {BONE, BONE_COUNT, buildHorseGeometry, solesOf} from "./twoskies-anatomy.js";
import {poseHorse} from "./twoskies-gait.js";
import {GLSL_NOISE} from "./twoskies-noise.js";
import {buildRandom} from "./song.js";

const ROW = 32;    // texels for one horse: 22 bones, 3 rows of its place, its own down, its coat, its points, its mane

// coat, legs and muzzle, mane and tail
export const COATS = {
  bay: [0x55301c, 0x120c0a, 0x0d0a09], darkBay: [0x2e1a11, 0x0b0807, 0x0a0807], chestnut: [0x6b381d, 0x472512, 0x7c4a24],
  black: [0x191513, 0x0a0908, 0x0b0a0a], dun: [0x8d7050, 0x2a1b10, 0x1d130c], grey: [0x86837f, 0x433f3d, 0xaba7a0],
  palomino: [0x9e7a48, 0x76572f, 0xd6c8a6], roan: [0x6b4c42, 0x231713, 0x1c1210], mare: [0x22160f, 0x0a0706, 0xbfae87],
};

const HEAD = `
  uniform highp sampler2D uRows;
  uniform float uTime, uKick;
  vec4 row(int k) { return texelFetch(uRows, ivec2(k, gl_InstanceID), 0); }
  vec3 byBone(int bone, vec3 p) { vec4 b = row(bone); return vec3(b.x * p.x - b.y * p.y + b.z, b.y * p.x + b.x * p.y + b.w, p.z); }
  vec3 turnByBone(int bone, vec3 n) { vec4 b = row(bone); return vec3(b.x * n.x - b.y * n.y, b.y * n.x + b.x * n.y, n.z); }
  vec3 toWorld(vec3 p) { vec4 h = vec4(p, 1.0); return vec3(dot(row(22), h), dot(row(23), h), dot(row(24), h)); }
  vec3 turnToWorld(vec3 n) { return vec3(dot(row(22).xyz, n), dot(row(23).xyz, n), dot(row(24).xyz, n)); }`;

const LIGHT = `
  uniform vec3 uSunDir, uSunCol, uSkyCol, uLandCol, uHazeCol;
  uniform float uHaze;
  vec3 hazed(vec3 colour, vec3 at) {
    float d = distance(cameraPosition, at);
    return mix(colour, uHazeCol, 1.0 - exp(-max(d - 30.0, 0.0) * uHaze));
  }`;

function buildSkin(shared, geometry, rows) {
  const instanced = new THREE.InstancedBufferGeometry();
  instanced.index = geometry.index;
  for (const [name, attribute] of Object.entries(geometry.attributes)) instanced.setAttribute(name, attribute);
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, uRows: rows},
    vertexShader: `${HEAD} attribute vec4 aBones, aWeights, aPart; attribute float aShade;
      varying vec3 vAt, vNormal_, vRest, vFlow, vCoat, vPoints, vDown; varying vec4 vPart; varying float vShade, vSeed;
      void main() {
        vec3 p = vec3(0.0), n = vec3(0.0), f = vec3(0.0);
        // the hair of a short coat lies from the nose to the tail and down the legs
        vec3 flow = position.y < 0.9 ? vec3(0.0, -1.0, 0.0) : normalize(vec3(-1.0, -0.45, 0.0));
        for (int k = 0; k < 4; k++) {
          int bone = int(aBones[k] + 0.5); float w = aWeights[k];
          if (w <= 0.0) continue;
          p += byBone(bone, position) * w; n += turnByBone(bone, normal) * w; f += turnByBone(bone, flow) * w;
        }
        vAt = toWorld(p); vNormal_ = turnToWorld(n); vFlow = turnToWorld(f); vRest = position;
        vPart = aPart; vShade = aShade; vSeed = float(gl_InstanceID);
        vCoat = row(26).rgb; vPoints = row(27).rgb; vDown = row(25).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${LIGHT}
      varying vec3 vAt, vNormal_, vRest, vFlow, vCoat, vPoints, vDown; varying vec4 vPart; varying float vShade, vSeed;
      float away(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
      float furrow(vec2 p, vec2 a, vec2 b, float wide) { float d = away(p, a, b) / wide; return exp(-d * d); }
      // the lines and swells a short coat shows over muscle and bone, seen from the side
      float muscle(vec3 r) {
        vec2 p = r.xy;
        float flank = smoothstep(0.06, 0.13, abs(r.z)), leg = 1.0 - smoothstep(0.0, 0.05, abs(r.z) - 0.2);
        float h = 0.0;
        h -= furrow(p, vec2(0.34, 1.42), vec2(0.6, 1.1), 0.035) * 0.02;       // before the shoulder blade
        h -= furrow(p, vec2(0.33, 1.3), vec2(0.36, 1.03), 0.04) * 0.016;      // behind the upper arm
        h -= furrow(p, vec2(0.36, 1.02), vec2(0.6, 0.97), 0.03) * 0.012;
        h += furrow(p, vec2(0.43, 1.33), vec2(0.62, 1.14), 0.07) * 0.016;
        h -= furrow(p, vec2(-0.27, 1.27), vec2(-0.42, 0.98), 0.045) * 0.017;  // before the thigh
        h -= furrow(p, vec2(-0.72, 1.4), vec2(-0.67, 0.98), 0.03) * 0.012;    // between the hind muscles
        h += furrow(p, vec2(-0.55, 1.3), vec2(-0.55, 1.05), 0.12) * 0.012;
        h -= furrow(p, vec2(0.66, 1.3), vec2(1.06, 1.76), 0.026) * 0.011;     // the groove of the throat
        h += furrow(p, vec2(0.6, 1.22), vec2(1.1, 1.82), 0.022) * 0.008;
        h -= furrow(p, vec2(0.515, 0.86), vec2(0.54, 0.56), 0.012) * 0.006 * leg;
        h -= furrow(p, vec2(1.22, 1.8), vec2(1.36, 1.62), 0.012) * 0.006;     // the bone of the face
        h += furrow(p, vec2(1.17, 1.775), vec2(1.19, 1.76), 0.07) * 0.009;
        return h * flank * 0.55;
      }
      void main() {
        vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt);
        float form = muscle(vRest);
        {
          vec3 sx = dFdx(vAt), sy = dFdy(vAt);
          vec3 r1 = cross(sy, n), r2 = cross(n, sx);
          float det = dot(sx, r1);
          n = normalize(abs(det) * n - sign(det) * (dFdx(form) * r1 + dFdy(form) * r2) * 1.5);
        }
        vec3 p = vRest + vec3(vSeed * 3.1, 0.0, 0.0);
        float dist = distance(cameraPosition, vAt);
        // the coat: broad changes of tone, dapples on the quarters and fine strands along its lie
        vec3 along = vec3(p.x * 0.9 + p.y * 0.4, p.y * 1.0 - p.x * 0.4, p.z);
        float broad = fbm(p * 3.2);
        float strand = noise(along * vec3(38.0, 210.0, 210.0)) - 0.5;
        strand *= 1.0 - smoothstep(5.0, 14.0, dist);
        float dapple = smoothstep(0.45, 0.75, noise(p * 15.0)) * smoothstep(0.35, 0.65, noise(p * 4.0 + 7.0));
        vec3 albedo = vCoat * (0.78 + broad * 0.5 + strand * 0.5);
        albedo *= 1.0 + (dapple - 0.3) * 0.22 * smoothstep(0.75, 1.1, vRest.y);
        // darker back, paler belly, dark legs
        albedo *= 1.0 - 0.28 * smoothstep(1.32, 1.56, vRest.y) * step(vRest.x, 0.6);
        albedo = mix(albedo, albedo * 1.45 + 0.012, smoothstep(1.0, 0.8, vRest.y) * smoothstep(0.75, 0.86, vRest.y));
        float legs = smoothstep(0.86, 0.52, vRest.y + (broad - 0.5) * 0.25);
        albedo = mix(albedo, vPoints * (0.8 + strand * 0.6 + broad * 0.4), legs);
        float nose = smoothstep(1.34, 1.45, vRest.x);
        albedo = mix(albedo, vPoints * 0.8 + 0.012, nose);
        albedo *= 1.0 + clamp(form * 14.0, -0.22, 0.12);
        float gloss = 0.24, sharp = 36.0;
        float hoof = smoothstep(0.3, 0.7, vPart.x), eye = smoothstep(0.35, 0.6, vPart.y);
        albedo = mix(albedo, vec3(0.03, 0.021, 0.019), vPart.z * 0.7);
        albedo = mix(albedo, vPoints, vPart.w * smoothstep(2.05, 2.12, vRest.y));
        albedo = mix(albedo, vec3(0.045, 0.033, 0.026) * (0.7 + noise(vec3(p.x * 90.0, p.y * 14.0, p.z * 90.0)) * 0.8), hoof);
        albedo = mix(albedo, vec3(0.012, 0.007, 0.004), eye);
        gloss = mix(mix(gloss, 0.35, hoof), 1.2, eye);
        sharp = mix(sharp, 260.0, eye);
        // nostrils and the line of the mouth
        float side = abs(vRest.z);
        float nostril = 1.0 - smoothstep(0.6, 1.0, length(vec2((vRest.x - 1.497) * 0.8 + (vRest.y - 1.562) * 0.6, (vRest.y - 1.562) * 0.8 - (vRest.x - 1.497) * 0.6) / vec2(0.015, 0.026)));
        albedo *= 1.0 - 0.85 * nostril * step(0.03, side);
        float mouth = abs((vRest.y - 1.502) + (vRest.x - 1.42) * 0.55);
        albedo *= 1.0 - 0.65 * (1.0 - smoothstep(0.002, 0.009, mouth)) * step(1.34, vRest.x);
        // the low sun stands a little over each horse's own land
        vec3 sun = normalize(vec3(uSunDir.x, mix(uSunDir.y, -vDown.y * max(uSunDir.y, 0.3), min(abs(vDown.y), 1.0)), uSunDir.z));
        float lit = dot(n, sun);
        float soft = smoothstep(-0.18, 0.95, lit);
        float above = dot(n, -vDown) * 0.5 + 0.5;
        float occ = vShade * vShade;
        vec3 colour = albedo * (uSunCol * soft * soft * 2.3 * (0.55 + 0.45 * vShade) + mix(uLandCol, uSkyCol, above) * occ * 1.25);
        // the sheen that runs across a short coat, and the soft rim against the sun
        vec3 t = normalize(vFlow - n * dot(vFlow, n));
        vec3 half_ = normalize(sun + view);
        float th = dot(t, half_) + strand * 0.35;
        float sheen = pow(max(1.0 - th * th, 0.0), sharp * 0.5) * smoothstep(-0.05, 0.4, lit);
        colour += uSunCol * (albedo * 2.2 + 0.018) * sheen * gloss * vShade;
        float th2 = dot(t, normalize(mix(uLandCol, uSkyCol, 0.5) * 0.0 + vec3(0.0, -vDown.y, 0.0) + view));
        colour += mix(uLandCol, uSkyCol, 0.7) * (albedo + 0.01) * pow(max(1.0 - th2 * th2, 0.0), 14.0) * 0.5 * occ;
        float rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
        colour += uSunCol * (albedo * 1.4 + 0.035) * rim * smoothstep(-0.5, 0.5, dot(sun, -view) + lit * 0.5) * 1.1 * vShade;
        colour += uSkyCol * rim * rim * 0.09 * vShade;
        colour += uSunCol * eye * pow(max(dot(reflect(-view, n), normalize(sun * 0.3 + vec3(0.0, -vDown.y, 0.0) + view * 0.6)), 0.0), 60.0) * 0.5;
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(instanced, material);
  mesh.frustumCulled = false;
  return mesh;
}

// mane, forelock and tail as thin ribbons that fall with the horse's own down and stream back with its speed
function buildHair(shared, rows, {mane, tail, wide, seed}) {
  const random = buildRandom(seed);
  const SEGMENTS = 8;
  const place = [], strand = [], lay_ = [], index = [];
  const add = (bone, root, dir, long, kind, width) => {
    const first = place.length / 3, one = random();
    for (let k = 0; k <= SEGMENTS; k += 1) {
      for (const side of [-1, 1]) {
        place.push(...root);
        strand.push(k / SEGMENTS, side * width, long, one);
        lay_.push(...dir, bone + kind * 32);
      }
    }
    for (let k = 0; k < SEGMENTS; k += 1) {
      const a = first + k * 2;
      index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  };
  // along the crest: where the neck's top runs, from the poll to the withers
  const crest = [[0.36, 1.53, BONE.chest], [0.5, 1.56, BONE.neckLow], [0.66, 1.68, BONE.neckLow], [0.82, 1.8, BONE.neckLow], [0.96, 1.91, BONE.neckHigh], [1.11, 1.99, BONE.neckHigh]];
  for (let n = 0; n < mane; n += 1) {
    const u = random() * (crest.length - 1), k = Math.floor(u), s = u - k;
    const x = crest[k][0] + (crest[k + 1][0] - crest[k][0]) * s, y = crest[k][1] + (crest[k + 1][1] - crest[k][1]) * s;
    const falls = random() < 0.8 ? 1 : -1;
    add(crest[k][2], [x + (random() - 0.5) * 0.03, y - 0.015 - random() * 0.02, (random() - 0.5) * 0.04], [-0.25 + random() * 0.2, 0.35 + random() * 0.3, falls * (0.75 + random() * 0.5)],
      0.2 + random() * 0.24 + Math.sin(u / 5 * Math.PI) * 0.1, 0, wide);
  }
  for (let n = 0; n < mane / 8; n += 1) {
    add(BONE.head, [1.13 + random() * 0.04, 1.965, (random() - 0.5) * 0.07], [0.8 + random() * 0.4, 0.2, (random() - 0.5) * 0.5], 0.13 + random() * 0.13, 1, wide * 0.8);
  }
  for (let n = 0; n < tail; n += 1) {
    const s = random() * random();
    add(BONE.tail, [-0.85 - s * 0.15 + (random() - 0.5) * 0.04, 1.44 - s * 0.17, (random() - 0.5) * 0.09], [-0.8 - random() * 0.4, 0.15 - random() * 0.4, (random() - 0.5) * 0.55],
      0.6 + random() * 0.55, 2, wide * 1.15);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("aStrand", new THREE.Float32BufferAttribute(strand, 4));
  geometry.setAttribute("aLay", new THREE.Float32BufferAttribute(lay_, 4));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, uRows: rows}, side: THREE.DoubleSide,
    vertexShader: `${HEAD} attribute vec4 aStrand, aLay;
      varying vec3 vAt, vTangent, vColour, vDown; varying float vAlong, vOne, vSide;
      void main() {
        int kind = int(aLay.w) / 32, bone = int(aLay.w) - kind * 32;
        float s = aStrand.x, span = aStrand.z, one = aStrand.w;
        vec3 root = byBone(bone, position);
        vec3 out_ = normalize(turnByBone(bone, aLay.xyz));
        vec4 r0 = row(22), r1 = row(23), r2 = row(24);
        vec3 down = row(25).xyz; float speed = row(25).w;
        vec3 forward = normalize(vec3(r0.x, r1.x, r2.x));
        float fly = clamp(speed / 9.0, 0.0, 1.0);
        float big = length(vec3(r0.x, r1.x, r2.x));
        vec3 from = toWorld(root), start = normalize(turnToWorld(out_));
        vec3 pull = normalize(down * (1.0 - fly * 0.82) - forward * (fly * 1.35) + 0.001);
        float wave = sin(s * 6.5 - uTime * (6.0 + fly * 9.0) + one * 6.28 + span * 9.0);
        vec3 sway = cross(forward, down) * (0.05 + fly * 0.04) * wave * s - down * (0.11 * fly + 0.06 * uKick) * sin(s * 4.0 - uTime * 8.0 + one * 3.0) * s;
        vec3 point = from + (start * s * (1.0 - 0.6 * s) + pull * s * s * 0.85 + sway) * span * big;
        vec3 next = from + (start * (s + 0.06) * (1.0 - 0.6 * (s + 0.06)) + pull * (s + 0.06) * (s + 0.06) * 0.85 + sway) * span * big;
        vec3 tangent = normalize(next - point);
        vec3 across = normalize(cross(tangent, cameraPosition - point) + 1e-5);
        point += across * aStrand.y * big * (1.0 - s * s * 0.85);
        vAt = point; vTangent = tangent; vAlong = s; vOne = one; vSide = aStrand.y; vDown = down;
        vColour = row(28).rgb;
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);
      }`,
    fragmentShader: `${LIGHT} varying vec3 vAt, vTangent, vColour, vDown; varying float vAlong, vOne, vSide;
      void main() {
        vec3 view = normalize(cameraPosition - vAt), sun = normalize(uSunDir), t = normalize(vTangent);
        float th = dot(t, normalize(sun + view)) + (vOne - 0.5) * 0.3;
        float shine = pow(max(1.0 - th * th, 0.0), 20.0);
        float lit = sqrt(max(1.0 - pow(dot(t, sun), 2.0), 0.0));
        float through = pow(max(dot(-view, sun), 0.0), 3.0);
        vec3 albedo = vColour * (0.65 + vOne * 0.7) * (0.6 + 0.4 * smoothstep(0.0, 0.5, vAlong));
        vec3 colour = albedo * (uSunCol * lit * 1.1 + mix(uLandCol, uSkyCol, 0.6) * 1.0) + uSunCol * (albedo + 0.02) * (shine * 0.7 + through * 1.4 * vAlong);
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * `count` horses at most. `begin()`, then `add(horse)` for each one of a frame, then `end()`.
 * horse: {matrix (its place), coat, speed, down (its own down, a unit vector), ...the pose of poseHorse}
 */
export function buildHerd(shared, geometry, count, {mane = 260, tail = 190, wide = 0.0042, seed = 5} = {}) {
  const data = new Float32Array(ROW * count * 4);
  const texture = new THREE.DataTexture(data, ROW, count, THREE.RGBAFormat, THREE.FloatType);
  const rows = {value: texture};
  const skin = buildSkin(shared, geometry, rows);
  const hair = buildHair(shared, rows, {mane, tail, wide, seed});
  const group = new THREE.Group();
  group.add(skin, hair);
  const pose = new Array(BONE_COUNT);
  const colour = new THREE.Color();
  let used = 0;
  const writeColour = (at, value) => { colour.set(value); data.set([colour.r, colour.g, colour.b, 1], at); };
  group.begin = () => { used = 0; };
  group.add_ = (horse) => {
    if (used >= count) return;
    const start = used * ROW * 4;
    poseHorse(horse, pose);
    for (let k = 0; k < BONE_COUNT; k += 1) data.set(pose[k], start + k * 4);
    const e = horse.matrix.elements;
    data.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], start + 22 * 4);
    const down = horse.down ?? [0, -1, 0];
    data.set([down[0], down[1], down[2], horse.speed ?? 0], start + 25 * 4);
    const [coat, points, mane_] = COATS[horse.coat ?? "bay"];
    writeColour(start + 26 * 4, coat);
    writeColour(start + 27 * 4, points);
    writeColour(start + 28 * 4, mane_);
    used += 1;
  };
  group.soles = solesOf(geometry);
  group.posed = () => pose;    // the bones of the horse added last
  // where a point of the skin is, in the horse's own frame, with the bones as `bones` hold them
  group.skinned = (point, bones, out) => {
    out.set(0, 0, 0);
    point.bones.forEach((bone, k) => {
      const [c, s, x, y] = bones[bone], w = point.weights[k];
      out.x += (c * point.at[0] - s * point.at[1] + x) * w;
      out.y += (s * point.at[0] + c * point.at[1] + y) * w;
      out.z += point.at[2] * w;
    });
    return out;
  };
  group.end = () => {
    texture.needsUpdate = true;
    skin.geometry.instanceCount = used;
    hair.geometry.instanceCount = used;
    group.visible = used > 0;
  };
  return group;
}

export {buildHorseGeometry};
