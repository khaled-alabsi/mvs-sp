// The whales that swim through the summer sky: grey blue, dry, with long arms, pleats under the chin, and a sky of stars on their flanks that lights up with the music.
// Each part is a sheet set by numbers and shaped on the graphics card; the whole body bends as it swims.
import * as THREE from "three";
import {AIR, NOISE, THROUGH_FLOOR} from "./wheatwhales-land.js";

const EYE = [0.232, -0.20];           // where the eye sits: along the body, and the angle down from the middle of its side

// `u` runs from the nose (0) to the tail (1). A whale is one long and looks to +z; x is its left side, y up
const SHAPE = `
  uniform float phase, swim, lid, spread; uniform vec4 stand; uniform mat3 turn;
  float wideAt(float u) { return 0.128 * pow(max(sin(3.14159 * pow(clamp(u, 0.0, 1.0), 0.62)), 0.0), 0.75) * (1.0 - 0.35 * u) * mix(0.55, 1.0, smoothstep(0.0, 0.24, u)) + 0.0095 * smoothstep(0.0, 0.10, u); }
  float highAt(float u) { return 0.088 * pow(max(sin(3.14159 * pow(clamp(u, 0.0, 1.0), 0.66)), 0.0), 0.80) * (1.0 - 0.18 * u) * mix(0.48, 1.0, smoothstep(0.0, 0.34, u)) + 0.013 * smoothstep(0.0, 0.10, u); }
  float lowAt(float u) { return 0.120 * pow(max(sin(3.14159 * pow(clamp(u, 0.0, 1.0), 0.56)), 0.0), 0.72) * (1.0 - 0.52 * u) * mix(0.62, 1.0, smoothstep(0.0, 0.26, u)) + 0.011 * smoothstep(0.0, 0.10, u); }
  float mouthAt(float u) { return 0.16 - 0.52 * smoothstep(0.09, 0.225, u); }                       // the angle at which the lips meet
  vec3 skinAt(float u, float a) {
    float side = abs(cos(a)), lat = atan(sin(a), side), far = 1.0; float pleat = smoothstep(-0.28, -0.62, lat) * smoothstep(0.015, 0.07, u) * smoothstep(0.58, 0.44, u);
    far -= 0.055 * pleat * pow(abs(sin(a * 21.0)), 5.0); far -= 0.040 * smoothstep(0.075, 0.0, abs(lat - mouthAt(u))) * smoothstep(0.225, 0.16, u) * smoothstep(0.0, 0.02, u);
    // a swelling round the eye with soft folds, and the hollow the ball lies in
    vec2 toEye = vec2((u - ${EYE[0].toFixed(3)}) * 7.6, lat - ${EYE[1].toFixed(2)}); float d = length(toEye * vec2(0.86, 1.0)); far += 0.050 * exp(-pow((d - 0.17) / 0.085, 2.0)) - 0.062 * smoothstep(0.155, 0.075, d) + 0.006 * sin(d * 62.0 + 0.8 * sin(atan(toEye.y, toEye.x) * 3.0)) * smoothstep(0.11, 0.15, d) * smoothstep(0.30, 0.18, d);
    vec3 p = vec3(cos(a) * wideAt(u) * (1.0 + 0.10 * pleat), (sin(a) > 0.0 ? highAt(u) : lowAt(u)) * sin(a), 0.5 - u); p.xy *= far; p.y -= 0.018 * smoothstep(0.25, 0.0, u); return p;
  }
  vec3 bodyPlace(float u, float v, float kind, float way) {
    float a = v * 3.14159;
    if (kind < 0.5) { vec3 p = skinAt(u, a); float ridge = smoothstep(0.10, 0.0, abs(a - 1.5708)) * smoothstep(0.55, 0.62, u); p.y += ridge * (0.040 * exp(-pow((u - 0.655) / 0.030, 2.0)) * smoothstep(0.72, 0.60, u) + 0.004);
      // round the eye the finer patch lies over it
      p.xy *= 1.0 - 0.10 * smoothstep(0.297, 0.25, length(vec2((u - ${EYE[0].toFixed(3)}) * 7.6, atan(sin(a), abs(cos(a))) - ${EYE[1].toFixed(2)}))); return p; }
    if (kind > 5.5) { vec3 p = skinAt(${EYE[0].toFixed(3)} + u * 0.30 * cos(a) / 7.6, ${EYE[1].toFixed(2)} + u * 0.30 * sin(a)); p.xy *= 1.0 + 0.0022 * smoothstep(1.0, 0.45, u); p.x *= way; return p; }
    if (kind < 1.5) {
      // the arm: a long blade with knuckles on its front edge, which rows slowly
      float row = spread + 0.20 * sin(phase * 0.5 + 0.6), bend = -0.35 * u * u + 0.22 * u * u * sin(phase * 0.5), chord = 0.046 * pow(max(1.0 - pow(u, 3.2), 0.0), 0.5) * (0.62 + 0.55 * smoothstep(0.0, 0.25, u)) * (1.0 + 0.10 * sin(u * 34.0) * smoothstep(-0.2, 1.0, cos(a)));
      vec3 out_ = normalize(vec3(0.80 * cos(row), 0.80 * sin(row) + bend, -0.52)), ahead = normalize(vec3(0.42, 0.10, 0.80)), over = normalize(cross(ahead, out_)); vec3 p = vec3(0.098, -0.052, 0.5 - 0.29) + out_ * u * 0.29 + ahead * cos(a) * chord + over * sin(a) * chord * 0.20; p.x *= way; return p;
    }
    if (kind < 2.5) {
      // half of the tail: from the root out to the tip, thin as a leaf at its back edge
      float out_ = u * 0.185, front = 0.970 + 0.26 * out_ + 1.35 * out_ * out_, back_ = 1.012 + 0.20 * out_ - 0.030 * sin(u * 3.14159) + 0.016 * smoothstep(0.18, 0.0, u) * -1.0; back_ = max(back_, front + 0.001); float t = 0.5 - 0.5 * cos(a), z = mix(front, back_, t), thick = 0.0135 * (1.0 - 0.80 * u) * sin(3.14159 * pow(t, 0.55)); return vec3(way * out_, thick * sign(sin(a)) + 0.030 * u * u, 0.5 - z);
    }
    // the ball of the eye, and the two lids over it
    vec3 foot = skinAt(${EYE[0].toFixed(3)}, ${EYE[1].toFixed(2)}), n = normalize(vec3(0.95, -0.10, 0.24)), up_ = normalize(vec3(0.0, 1.0, 0.0) - n * n.y), side = cross(up_, n); foot -= n * 0.0050; float size = kind < 3.5 ? 0.0112 : 0.0118, polar = u * (kind < 3.5 ? 1.45 : 1.5708); vec3 p;
    if (kind < 3.5) p = n * cos(polar) + (side * cos(a) + up_ * sin(a)) * sin(polar);
    else { float top = kind < 4.5 ? 1.0 : -1.0, open_ = mix(0.02, kind < 4.5 ? 0.85 : 0.62, lid), tilt = mix(open_, 1.75, u); p = ((n * cos(tilt) + up_ * top * sin(tilt)) * cos(v * 1.5) + side * sin(v * 1.5)) * (1.0 + 0.95 * u * u); }
    p = foot + p * size; p.x *= way; return p;
  }
  vec3 swimming(vec3 p) { float u = 0.5 - p.z, much = swim * (0.10 + 0.95 * u * u), wave = phase - u * 2.7; p.y += much * sin(wave); p.z += 0.4 * much * p.y * cos(wave); return p; }
  vec3 placeAt(float u, float v, float kind, float way) { return swimming(bodyPlace(u, v, kind, way)); }`;

function buildWhaleGeometry() {
  const spot = [], part = [], list = [];
  const addSheet = (kind, way, rows, cols) => {
    const start = spot.length / 3;
    for (let row = 0; row <= rows; row += 1) for (let col = 0; col <= cols; col += 1) { spot.push(kind === 1 ? 1 - (1 - row / rows) ** 1.7 : kind ? row / rows : (row / rows) ** 1.15, col / cols * 2 - 1, 0); part.push(kind, way); }
    for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) { const at = start + row * (cols + 1) + col; list.push(at, at + 1, at + cols + 1, at + 1, at + cols + 2, at + cols + 1); }
  };
  addSheet(0, 1, 240, 360);
  for (const way of [1, -1]) { addSheet(6, way, 56, 120); addSheet(1, way, 72, 40); addSheet(2, way, 34, 26); addSheet(3, way, 18, 32); addSheet(4, way, 8, 16); addSheet(5, way, 8, 16); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 2));
  geometry.setIndex(list);

  return geometry;
}

// Returns {meshList, set(place, {x, y, z, heading, pitch, roll, long, phase, swim, spread, lid, glow}), hide(place)}. A whale's middle is at (x, y, z); `heading` 0 swims to +z;
// `lid`: how far the eye is open; `glow`: how brightly its stars shine
export function buildWhales(air, count) {
  const geometry = buildWhaleGeometry(), whaleList = Array.from({length: count}, (_, place) => ({phase: {value: 0}, swim: {value: 0.05}, lid: {value: 0.7}, spread: {value: 0}, glow: {value: 0.5}, seed: {value: place * 3.7}, stand: {value: new THREE.Vector4(0, 0, 0, 40)}, turn: {value: new THREE.Matrix3()}}));
  const pairList = whaleList.map((own) => [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...own, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `${SHAPE} uniform float flip; attribute vec2 aPart; centroid varying vec3 vWorld, vNormal_; centroid varying vec2 vAt; varying vec2 vPart;
        void main() {
          // in the middle of the eye all lines meet, so its bend is taken a little beside it
          float u = position.x, v = position.y, du = u > 0.5 ? -0.0025 : 0.0025, dv = v > 0.0 ? -0.004 : 0.004, beside = aPart.x > 2.5 && aPart.x < 3.5 ? max(u, 0.03) : u; vec3 p = placeAt(u, v, aPart.x, aPart.y), q = placeAt(beside, v, aPart.x, aPart.y), n = cross((placeAt(beside + du, v, aPart.x, aPart.y) - q) / du, (placeAt(beside, v + dv, aPart.x, aPart.y) - q) / dv);
          n = length(n) > 1e-9 ? normalize(n) : vec3(0.0, 0.0, u < 0.5 ? 1.0 : -1.0); vWorld = stand.xyz + turn * p * stand.w; vWorld.y *= flip; vNormal_ = turn * n; vAt = vec2(u, v); vPart = aPart;
          if (aPart.x > 5.5) { float a = v * 3.14159, lat = ${EYE[1].toFixed(2)} + u * 0.30 * sin(a); vAt = vec2(${EYE[0].toFixed(3)} + u * 0.30 * cos(a) / 7.6, aPart.y > 0.0 ? lat / 3.14159 : 1.0 - lat / 3.14159); vPart.x = 0.0; } gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip, glow, seed, lid; centroid varying vec3 vWorld, vNormal_; centroid varying vec2 vAt; varying vec2 vPart;
        float starAt(vec2 p, float many, float big) { vec2 cell = floor(p); float own = hash2(cell + seed); vec2 off = fract(p) - 0.5 - 0.62 * (vec2(fract(own * 31.0), fract(own * 57.0)) - 0.5); float d = length(off), size = big * (0.4 + 0.6 * fract(own * 91.0)); return step(1.0 - many, own) * (smoothstep(size, 0.0, d) + 0.35 * smoothstep(size * 3.2, 0.0, d)) * (0.75 + 0.25 * sin(time * 1.7 + own * 80.0)); }
        void main() {
          if (flip < 0.0 ? !isInFloor(vWorld) : vWorld.y < 0.0) discard;          // what has dived into the field is gone
          vec3 at = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n; float u = vAt.x, v = vAt.y, a = v * 3.14159, gloss = 0.10; vec3 own, shine = vec3(0.0);
          float lat = atan(sin(a), abs(cos(a))), side_ = cos(a) > 0.0 ? 0.0 : 40.0; vec2 skin = vPart.x < 0.5 ? vec2(u * 9.0, lat * 1.35 + side_) : vec2(u * 7.0 + 7.0 * vPart.x, v * 1.4 + vPart.y * 5.0); float cloudy = fbm2(skin * 1.6 + seed), fine = fbm2(skin * 9.0 + seed), body_ = vPart.x < 0.5 ? smoothstep(0.03, 0.10, u) : 1.0;
          // at the tip of the nose all lines round the body run together, so its skin is laid on from the front there
          vec2 front = vec2(cos(a), sin(a)) * pow(u, 0.5) * 2.6; cloudy = mix(fbm2(front * 1.6 + 20.0 + seed), cloudy, body_); fine = mix(fbm2(front * 9.0 + 20.0 + seed), fine, body_);
          vec3 back_ = mix(vec3(0.075, 0.115, 0.165), vec3(0.17, 0.235, 0.30), cloudy), pale = mix(vec3(0.46, 0.52, 0.55), vec3(0.70, 0.73, 0.72), cloudy);
          if (vPart.x < 0.5) {
            float under = smoothstep(-0.18, -0.62, lat + 0.26 * (cloudy - 0.5) + 0.20 * smoothstep(0.45, 0.9, u)); own = mix(back_, pale, under * smoothstep(0.86, 0.60, u)); own *= 0.84 + 0.32 * fine;
            float pleat = smoothstep(-0.28, -0.62, lat) * smoothstep(0.015, 0.07, u) * smoothstep(0.58, 0.44, u), line = pow(abs(sin(a * 21.0)), 6.0); own = mix(own, vec3(0.12, 0.15, 0.20), 0.70 * pleat * line);
            float lips = smoothstep(0.026, 0.0, abs(lat - (0.16 - 0.52 * smoothstep(0.09, 0.225, u)))) * smoothstep(0.236, 0.205, u); own = mix(own, vec3(0.035, 0.045, 0.06), 0.85 * lips);
            // the small knobs on its nose, scratches of a long life, folds round the eye
            vec2 knob = fract(vec2(u * 44.0, lat * 7.0 + side_)) - 0.5; float bump = smoothstep(0.30, 0.10, length(knob)) * step(0.62, hash2(floor(vec2(u * 44.0, lat * 7.0 + side_)) + seed)) * smoothstep(0.20, 0.12, u) * smoothstep(0.15, 0.45, lat); own = mix(own, own * 1.6 + 0.02, bump);
            vec2 q = mat2(0.86, -0.5, 0.5, 0.86) * skin; float scratch = smoothstep(0.045, 0.0, abs(fract(q.y * 1.7 + 0.3 * noise2(q * 0.7)) - 0.5)) * smoothstep(0.62, 0.80, noise2(q * vec2(0.9, 2.3) + 4.0 + seed)); own += 0.07 * scratch;
            float d = length(vec2((u - ${EYE[0].toFixed(3)}) * 7.6, lat - ${EYE[1].toFixed(2)})); own *= 1.0 - 0.60 * smoothstep(0.15, 0.09, d) - 0.22 * smoothstep(0.34, 0.12, d) * pow(abs(sin(d * 31.0 + 1.5 * noise2(skin * 6.0))), 3.0); own += 0.05 * smoothstep(0.30, 0.16, d) * smoothstep(0.10, 0.16, d);
          } else if (vPart.x < 1.5) { own = mix(back_, pale, smoothstep(0.35, 0.65, cloudy * 0.6 + 0.42 * smoothstep(0.10, -0.25, sin(a)) + 0.02)) * (0.86 + 0.28 * fine); }
          else if (vPart.x < 2.5) { own = mix(back_, pale, 0.75 * step(sin(a), 0.0) * smoothstep(0.35, 0.60, cloudy)) * (0.86 + 0.28 * fine); }
          else if (vPart.x < 3.5) {
            // the eye: a dark ring, a brown iris with fine rays, a wide lying pupil, and the sky in it
            float polar = u * 1.45; vec2 on = vec2(cos(a), sin(a)) * polar; float r = length(on), pupil = length(on * vec2(0.72, 1.25)), ray = noise2(vec2(abs(a) * 9.0, r * 3.0)) * 0.6 + 0.4 * noise2(vec2(abs(a) * 26.0, r * 6.0)); own = mix(vec3(0.24, 0.11, 0.035), vec3(0.72, 0.42, 0.13), ray * smoothstep(0.24, 0.62, r)); own = mix(own, vec3(0.055, 0.04, 0.035), smoothstep(0.62, 0.78, r)); own = mix(own, vec3(0.30, 0.27, 0.25), smoothstep(0.92, 1.15, r) * 0.6); own = mix(vec3(0.004, 0.006, 0.012), own, smoothstep(0.27, 0.32, pupil));
            vec3 mirror = reflect(-view, n); shine = airAt(normalize(vec3(mirror.x, 0.30 + abs(mirror.y), mirror.z)), 0.6) * (0.05 + 0.45 * pow(1.0 - max(dot(n, view), 0.0), 3.0)) + vec3(1.0) * smoothstep(0.17, 0.09, length(on - vec2(0.22, 0.34))) * 0.9 + vec3(0.7, 0.85, 1.0) * smoothstep(0.10, 0.03, length(on - vec2(-0.26, -0.22))) * 0.35; gloss = 1.0;
          } else own = back_ * (0.62 + 0.55 * fine) * (0.8 + 0.4 * pow(abs(sin(u * 14.0)), 2.0));
          // the stars on its skin: a bright river along the flank and single ones all over
          if (vPart.x < 2.5) { float river = vPart.x < 0.5 ? exp(-pow((lat - 0.22 - 0.30 * sin(u * 5.0 + seed)) / 0.30, 2.0)) * smoothstep(0.16, 0.34, u) * smoothstep(1.0, 0.80, u) : 0.5; float far = length(cameraPosition - vWorld), near_ = smoothstep(180.0, 60.0, far); vec3 light = vec3(0.70, 0.90, 1.0) * (mix(starAt(front * 3.0, 0.20, 0.13), starAt(skin * 3.0, 0.20, 0.13), body_) * 1.2 + near_ * river * starAt(skin * 9.0 + 5.0, 0.45, 0.20) * 0.9) + mix(vec3(0.25, 0.55, 0.95), vec3(0.95, 0.70, 0.45), fbm2(skin * 1.1 + 9.0)) * river * smoothstep(0.35, 0.75, fbm2(skin * 2.4 + 3.0)) * 0.42; shine += light * glow * (0.80 + 0.50 * beat); }
          // the sun sees it from above; what looks down gets only the light of the field, gold from below
          float down = max(-n.y, 0.0), edge = pow(1.0 - max(dot(n, view), 0.0), 3.0); vec3 sun = sunColour * (1.0 - 0.7 * clouds), colour = own * (mix(skyLow, skyTop, 0.4) * (0.42 + 0.22 * n.y) + sun * 1.75 * max(dot(n, sunWay), 0.0) + mix(vec3(0.80, 0.58, 0.26), seaPale, seaAll) * sun * 0.42 * down) + shine;
          colour += mix(skyLow, sunColour, 0.5) * edge * 0.20 * (0.4 + max(dot(-view, sunWay), 0.0)); colour += gloss * sun * pow(max(dot(n, normalize(view + sunWay)), 0.0), 40.0) * 0.5; if (vPart.x > 0.5 && vPart.x < 2.5) colour += own * sun * 0.55 * max(dot(-view, sunWay), 0.0);
          gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -6 : 0;
    mesh.visible = false;

    return mesh;
  }));
  // The eye in the measure of the body, as the shader sets it: x to the left side, y up, z ahead
  const [along, down] = EYE, soft = (high) => { const share = Math.min(1, along / high); return share * share * (3 - 2 * share); }, bow = (power, round) => Math.sin(Math.PI * along ** power) ** round;
  const eyeX = Math.cos(down) * (0.128 * bow(0.62, 0.75) * (1 - 0.35 * along) * (0.55 + 0.45 * soft(0.24)) + 0.0095) * 0.92, eyeY = Math.sin(down) * (0.12 * bow(0.56, 0.72) * (1 - 0.52 * along) * (0.62 + 0.38 * soft(0.26)) + 0.011) * 0.92 - 0.018 * (1 - soft(0.25));
  const ahead = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), aside = new THREE.Vector3(), over = new THREE.Vector3();

  return {
    meshList: pairList.flat(),
    set(place, {x, y, z, heading = 0, pitch = 0, roll = 0, long = 40, phase = 0, swim = 0.05, spread = 0, lid = 0.7, glow = 0.5}) {
      const own = whaleList[place];
      ahead.set(Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch)); aside.set(Math.cos(heading), 0, -Math.sin(heading)); over.crossVectors(ahead, aside);
      side.copy(aside).multiplyScalar(Math.cos(roll)).addScaledVector(over, Math.sin(roll)); up.copy(over).multiplyScalar(Math.cos(roll)).addScaledVector(aside, -Math.sin(roll));
      own.turn.value.set(side.x, up.x, ahead.x, side.y, up.y, ahead.y, side.z, up.z, ahead.z); own.stand.value.set(x, y, z, long);
      Object.entries({phase, swim, spread, lid, glow}).forEach(([name, value]) => { own[name].value = value; });
      for (const mesh of pairList[place]) mesh.visible = true;
    },
    // Where the eye of a whale is in the world and which way it looks. `way` 1: the left one, -1: the right one
    eyeOf(place, way = 1) {
      const {turn, stand, phase, swim} = whaleList[place], u = along, much = swim.value * (0.10 + 0.95 * u * u), local = new THREE.Vector3(eyeX * way, eyeY + much * Math.sin(phase.value - u * 2.7), 0.5 - u);
      return {at: local.applyMatrix3(turn.value).multiplyScalar(stand.value.w).add(new THREE.Vector3(stand.value.x, stand.value.y, stand.value.z)), look: new THREE.Vector3(0.95 * way, -0.10, 0.24).applyMatrix3(turn.value).normalize()};
    },
    hide(place) { for (const mesh of pairList[place]) mesh.visible = false; },
  };
}
