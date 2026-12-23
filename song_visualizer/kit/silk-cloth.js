// A length of real silk: a long ribbon bent along a spine of twelve places, gathered into folds where it is narrow, with slow waves running
// along it. Its shader weaves it: long bright streaks along the warp, a second colour on the back, light through the cloth, frayed edges.
import * as THREE from "three";
import {NOISE, ROOM} from "./silk-light.js";

export const SPOTS = 12;

// The shine of woven silk, shared by the cloths and the sea of silk
export const SATIN = `
  // thread: the direction of the warp. gloss: how much of a light's lobe the threads throw back
  vec3 satinLit(vec3 base, vec3 gloss, vec3 normal, vec3 thread, vec3 look, vec3 way, vec3 light, float shade, float streak) {
    float facing = dot(normal, way);
    float diffuse = clamp((facing + 0.35) / 1.35, 0.0, 1.0);
    vec3 half_ = normalize(way + look);
    float near = max(dot(normal, half_), 0.0);
    vec3 first = normalize(thread + normal * ((streak - 0.5) * 0.22 - 0.06));
    vec3 second = normalize(thread + normal * ((streak - 0.5) * 0.5 + 0.22));
    float one = sqrt(max(1.0 - pow(dot(first, half_), 2.0), 0.0));
    float two = sqrt(max(1.0 - pow(dot(second, half_), 2.0), 0.0));
    float seen = smoothstep(-0.15, 0.35, facing);
    vec3 colour = base * diffuse * diffuse * 1.25;
    colour += gloss * pow(one, 40.0) * pow(near, 3.0) * seen * 0.62;
    colour += mix(gloss, vec3(1.0), 0.45) * pow(two, 180.0) * pow(near, 8.0) * seen * (0.25 + streak * 0.9) * 0.55;
    return colour * light * shade;
  }`;

const VERTEX = `
  uniform vec4 spots[${SPOTS}];
  uniform float turns[${SPOTS}];
  uniform float time, seed, waveAmp, foldAmp, belly, wideMost, curlAmp, level;
  varying vec3 vPlace, vNormal_, vAlong;
  varying vec2 vThread;
  varying float vU, vV, vFold;
  ${NOISE}
  vec4 roll(vec4 a, vec4 b, vec4 c, vec4 d, float t) {
    return 0.5 * (2.0 * b + (c - a) * t + (2.0 * a - 5.0 * b + 4.0 * c - d) * t * t + (3.0 * b - a - 3.0 * c + d) * t * t * t);
  }
  vec4 spine(float u) {
    float at = clamp(u, 0.0, 1.0) * ${SPOTS - 1}.0;
    int i = int(min(floor(at), ${SPOTS - 2}.0));
    float t = at - float(i);
    vec4 a = i > 0 ? spots[i - 1] : 2.0 * spots[0] - spots[1];
    vec4 d = i < ${SPOTS - 2} ? spots[i + 2] : 2.0 * spots[${SPOTS - 1}] - spots[${SPOTS - 2}];
    return roll(a, spots[i], spots[i + 1], d, t);
  }
  float turnAt(float u) {
    float at = clamp(u, 0.0, 1.0) * ${SPOTS - 1}.0;
    int i = int(min(floor(at), ${SPOTS - 2}.0));
    return mix(turns[i], turns[i + 1], smoothstep(0.0, 1.0, at - float(i)));
  }
  // the place of one thread crossing, and in \`fold\` how deep in a fold it lies
  vec3 surface(float u, float v, out float fold) {
    vec4 middle = spine(u);
    vec3 along = normalize(spine(u + 0.006).xyz - spine(u - 0.006).xyz + vec3(1e-5, 0.0, 0.0));
    // Across the cloth: in the picture's plane, or, for cloth that lies over a chair, level from left to right
    vec3 side = level > 0.5 ? normalize(vec3(1.0, 0.0, 0.0) - along * along.x) : normalize(cross(vec3(0.0, 0.0, 1.0), along) + vec3(0.0, 1e-4, 0.0));
    vec3 front = cross(along, side);
    float turn = turnAt(u) + 0.22 * sin(u * 8.0 - time * 0.5 + seed);
    vec3 across = side * cos(turn) + front * sin(turn);
    vec3 normal = cross(along, across);
    float wide = max(middle.w, 0.02);
    float gather = clamp(1.0 - wide / wideMost, 0.0, 1.0);
    float drift = soft(vec2(u * 3.0 + seed, time * 0.12));
    float one = sin(v * 5.0 + drift * 5.0 + u * 4.0 + seed);
    float two = sin(v * 9.5 - u * 11.0 + 4.0 * soft(vec2(u * 6.0 + seed, v * 1.3)));
    float three = sin(v * 21.0 + u * 7.0 + 5.0 * soft(vec2(u * 9.0, v * 2.0 + seed)));
    float deep = one * (0.6 + 0.4 * soft(vec2(u * 5.0, seed))) + two * 0.34 + three * 0.09 * (0.3 + gather);
    fold = deep;
    float amp = foldAmp * (0.55 + gather * 1.4) * min(wide, 3.0) * 0.34;
    float wave = waveAmp * (sin(u * 13.0 - time * 1.35 + v * 0.9 + seed) * 0.6 + sin(u * 26.0 - time * 2.1 - v * 1.8) * 0.16) * smoothstep(0.0, 0.25, u);
    float swell = belly * (1.0 - v * v) * sin(3.14159 * u);
    float curl = curlAmp * v * v * v * v * sin(u * 8.0 + seed * 3.0 + time * 0.3) * wide * 0.3;
    float ragged = 1.0 + 0.025 * sin(u * 47.0 + seed) * sin(u * 19.0);
    return middle.xyz + across * (v * wide * 0.5 * ragged * (1.0 - 0.07 * foldAmp)) + normal * (deep * amp + wave + swell + curl);
  }
  void main() {
    float u = position.x, v = position.y;
    float fold, spare;
    vec3 place = surface(u, v, fold);
    vec3 along = surface(u + 0.0025, v, spare) - surface(u - 0.0025, v, spare);
    vec3 across = surface(u, v + 0.01, spare) - surface(u, v - 0.01, spare);
    vec4 world = modelMatrix * vec4(place, 1.0);
    vPlace = world.xyz;
    vAlong = normalize(mat3(modelMatrix) * along);
    vNormal_ = normalize(mat3(modelMatrix) * cross(along, across));
    vU = u; vV = v; vFold = fold;
    vThread = vec2(u * 18.0, v * spine(u).w * 0.5);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const FRAGMENT = `
  uniform vec3 faceColour, faceGloss, backColour, backGloss;
  uniform float glow, thin, seed, fade, hem, time, near_, edgeLight;
  varying vec3 vPlace, vNormal_, vAlong;
  varying vec2 vThread;
  varying float vU, vV, vFold;
  ${NOISE}
  ${ROOM}
  ${SATIN}
  void main() {
    // 1. The frayed edges and ends: single threads stand out
    float edge = min(1.0 - abs(vV), min(vU, 1.0 - vU) * 9.0);
    float fray = soft(vec2(vThread.x * 90.0 + seed * 9.0, sign(vV) * 3.0)) * 0.7 + soft(vec2(vThread.y * 80.0, 2.0)) * 0.3;
    float reach = fwidth(edge) + 0.004;
    float alpha = smoothstep(-reach, reach, edge - fray * fray * 0.036);
    if (alpha < 0.01) discard;

    bool isFront = gl_FrontFacing;
    vec3 normal = normalize(vNormal_) * (isFront ? 1.0 : -1.0);
    vec3 look = normalize(cameraPosition - vPlace);
    vec3 along = normalize(vAlong - normal * dot(vAlong, normal));
    vec3 across = normalize(cross(normal, along));

    // 2. The weave, only where a thread is wider than a pixel. Seen close, its threads are drawn coarse enough to be read
    vec2 woven = vThread * mix(34.0, 13.0, near_);
    float near = 1.0 - smoothstep(0.18, 0.5, max(fwidth(woven.x), fwidth(woven.y)));
    float warp = sin(woven.x * 6.2832), weft = sin(woven.y * 6.2832);
    float over = step(0.5, fract((floor(woven.x) + floor(woven.y) * 2.0) / 5.0) + 0.25);
    float slub = soft(vec2(vThread.y * 17.0 + seed, vThread.x * 0.55)) * 0.65 + soft(vec2(vThread.y * 53.0, vThread.x * 1.9)) * 0.35;
    normal = normalize(normal + (across * cos(woven.y * 6.2832) * over + along * cos(woven.x * 6.2832) * (1.0 - over)) * 0.2 * near
                       + across * (slub - 0.5) * 0.12);
    float weave = 1.0 + near * (mix(warp, weft, over) * (0.17 + 0.2 * near_) - 0.02);
    float streak = slub;

    vec3 base = (isFront ? faceColour : backColour) * (0.86 + 0.28 * soft(vThread * vec2(0.5, 2.2) + seed)) * weave;
    vec3 gloss = (isFront ? faceGloss : backGloss) * (0.75 + 0.25 * weave);
    float shade = mix(mix(0.42, 0.12, near_), 1.0, smoothstep(-1.0, 0.65, vFold * (isFront ? 1.0 : -1.0)));      // deeper shadow in a fold seen close
    float facing = clamp(dot(normal, look), 0.0, 1.0);

    // 3. Two lights, the lamps of the room, and the room mirrored in the satin
    vec3 colour = satinLit(base, gloss, normal, along, look, keyDir, keyColour, shade, streak);
    colour += satinLit(base, gloss, normal, along, look, rimDir, rimColour, shade, streak);
    colour += satinLit(base, gloss, normal, along, look, normalize(look + vec3(0.35, 0.5, 0.0)), fillColour, shade, streak) * 0.55;
    colour += base * mix(groundColour, skyColour, normal.y * 0.5 + 0.5) * 1.6 * shade;
    vec3 mirrored = reflect(-look, normalize(normal + along * (streak - 0.5) * 0.3));
    colour += gloss * roomSeen(mirrored, 3.0) * (0.06 + 0.5 * pow(1.0 - facing, 3.0)) * shade;

    // 4. Light through the cloth: from behind it glows, most where it lies flat and thin
    float through = max(-dot(normal, rimDir), 0.0) * 0.6 + pow(max(dot(-look, rimDir), 0.0), 4.0) * 1.3;
    float through2 = max(-dot(normal, keyDir), 0.0) * 0.5;
    vec3 dye = isFront ? backColour * 0.35 + faceColour : faceColour * 0.35 + backColour;
    colour += dye * (rimColour * through + keyColour * through2) * thin * (0.7 + 0.6 * soft(vThread * 1.7)) * weave;
    colour += (isFront ? faceGloss : backGloss) * glow * (0.1 + 0.55 * pow(1.0 - facing, 2.0)) * (0.5 + streak);
    colour += rimColour * gloss * pow(1.0 - facing, 4.0) * 0.45;
    colour = mix(colour, colour * 1.5 + gloss * 0.12, smoothstep(0.07, 0.035, edge) * hem);
    // Seen close, the hem is turned over and sewn: a dark crease with a row of stitches beside it
    float crease = exp(-pow((edge - 0.11) * 70.0, 2.0));
    float stitch = exp(-pow((edge - 0.075) * 110.0, 2.0)) * step(0.42, fract(vThread.x * 7.0));
    colour = colour * (1.0 - crease * 0.6 * near_) + (gloss * 0.45 + 0.06) * stitch * near_;
    // Where the cloth is thinnest, at its edges, the light comes through
    colour += dye * (rimColour + keyColour) * smoothstep(0.3, 0.03, edge) * edgeLight * 0.55;
    gl_FragColor = vec4(fogged(colour, distance(cameraPosition, vPlace)), alpha * fade);
  }`;

// The two cloths of the song. Linear colours: the face, the shine of the face, the back, the shine of the back
export const ROSE = {faceColour: [0.23, 0.006, 0.045], faceGloss: [0.95, 0.24, 0.27], backColour: [0.16, 0.003, 0.04], backGloss: [1.0, 0.38, 0.42]};
export const MIDNIGHT = {faceColour: [0.006, 0.022, 0.15], faceGloss: [0.13, 0.27, 0.82], backColour: [0.26, 0.07, 0.016], backGloss: [1.0, 0.5, 0.2]};

// `light`: the shared uniforms of buildLight
export function buildCloth(light, dye, {seed = 0, long = 360, wide = 90} = {}) {
  const geometry = new THREE.BufferGeometry();
  const spotList = new Float32Array((long + 1) * (wide + 1) * 3);
  const indexList = [];
  for (let i = 0; i <= long; i += 1) {
    for (let j = 0; j <= wide; j += 1) {
      spotList.set([i / long, (j / wide) * 2 - 1, 0], (i * (wide + 1) + j) * 3);
      if (i === long || j === wide) continue;
      const here = i * (wide + 1) + j;
      indexList.push(here, here + wide + 1, here + 1, here + wide + 1, here + wide + 2, here + 1);
    }
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(spotList, 3));
  geometry.setIndex(indexList);
  const vector = (list) => ({value: new THREE.Vector3(...list)});
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...light,
      spots: {value: Array.from({length: SPOTS}, () => new THREE.Vector4())}, turns: {value: new Float32Array(SPOTS)},
      time: {value: 0}, seed: {value: seed}, waveAmp: {value: 0.3}, foldAmp: {value: 0.6}, belly: {value: 0}, wideMost: {value: 3.4}, curlAmp: {value: 0.6},
      faceColour: vector(dye.faceColour), faceGloss: vector(dye.faceGloss), backColour: vector(dye.backColour), backGloss: vector(dye.backGloss),
      glow: {value: 0}, thin: {value: 1}, fade: {value: 1}, hem: {value: 1}, level: {value: 0}, near_: {value: 0}, edgeLight: {value: 0},
    },
    vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, alphaToCoverage: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  // `pose`: {spots: SPOTS × [x, y, z, width, turn], wave, fold, belly, curl, glow, widest}
  mesh.show = (now, pose) => {
    const {uniforms} = material;
    pose.spots.forEach(([x, y, z, width, turn], place) => {
      uniforms.spots.value[place].set(x, y, z, width);
      uniforms.turns.value[place] = turn;
    });
    uniforms.time.value = now;
    uniforms.waveAmp.value = pose.wave ?? 0.3;
    uniforms.foldAmp.value = pose.fold ?? 0.6;
    uniforms.belly.value = pose.belly ?? 0;
    uniforms.curlAmp.value = pose.curl ?? 0.6;
    uniforms.glow.value = pose.glow ?? 0;
    uniforms.wideMost.value = pose.widest ?? 3.4;
    uniforms.level.value = pose.level ?? 0;
    uniforms.thin.value = pose.thin ?? 1;
    uniforms.near_.value = pose.near ?? 0;
    uniforms.edgeLight.value = pose.edgeLight ?? 0;
  };

  return mesh;
}
