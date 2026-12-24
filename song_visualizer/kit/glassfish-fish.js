// The fish of clear glass with light in it, and the shoals they make. A fish is nowhere of its own: it swims the path of its shoal
// a little behind the head of it, so any second can be drawn alone and every fish heads the way it is going.
import * as THREE from "three";

const {PI, sin, cos, pow, abs, ceil} = Math;
const RATE = 30;
const WIDE = 1024;

// The path of one shoal over the whole song, as a texture: where its middle is (x, y, z) and how wide the shoal is, 30 times a second
export function buildPathTexture(sample, seconds) {
  const count = ceil(seconds * RATE) + 2;
  const rows = ceil(count / WIDE);
  const list = new Float32Array(WIDE * rows * 4);
  for (let index = 0; index < count; index += 1) list.set(sample(index / RATE), index * 4);
  const texture = new THREE.DataTexture(list, WIDE, rows, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  texture.userData.count = count;
  return texture;
}

// Half the height of the body at `s`, 0 the nose and 0.86 the root of the tail fin
const heightAt = (s) => 0.12 * pow(sin(PI * pow(Math.min(1, s / 0.86), 0.82) * 0.93), 0.9) + 0.008;

// One fish, a unit long, its nose at +z: a slim body, a forked tail, back, belly and breast fins as thin blown glass, and two eyes.
// `aData` holds for every point: how far along the fish, where across its part, how far out on a fin, and which part it is
function buildFishGeometry(rings, round, finSteps) {
  const positionList = [];
  const dataList = [];
  const indexList = [];
  const sheet = (across, along, point) => {
    const start = positionList.length / 3;
    for (let i = 0; i <= along; i += 1) {
      for (let j = 0; j <= across; j += 1) {
        const [position, data] = point(j / across, i / along);
        positionList.push(...position);
        dataList.push(...data);
      }
    }
    for (let i = 0; i < along; i += 1) {
      for (let j = 0; j < across; j += 1) {
        const a = start + i * (across + 1) + j;
        const b = a + across + 1;
        indexList.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  };

  sheet(round, rings, (turn, share) => {
    const s = share * 0.865;
    const h = share === 0 ? 0 : heightAt(s);
    const angle = turn * PI * 2;
    const [c, v] = [cos(angle), sin(angle)];
    return [[c * h * 0.5, v * h * (v < 0 ? 1.06 : 0.92), 0.5 - s], [s, v, 0, 0]];
  });
  // the tail, forked
  sheet(finSteps * 2, finSteps, (share, w) => {
    const u = share * 2 - 1;
    const tip = 0.87 + 0.19 * (0.3 + 0.7 * pow(abs(u), 1.4));
    const s = 0.845 + (tip - 0.845) * w;
    return [[0, u * (0.016 + pow(w, 0.8) * 0.17), 0.5 - s], [s, u, w, 1]];
  });
  // back and belly fins: root along the body, swept back
  for (const [from, to, high, way, sweep] of [[0.34, 0.6, 0.12, 1, 0.11], [0.6, 0.76, 0.075, -1, 0.09]]) {
    sheet(finSteps, finSteps, (share, w) => {
      const s = from + (to - from) * share;
      const tall = high * (1 - share * 0.65) * (0.85 + 0.15 * sin(share * PI));
      return [[0, way * (heightAt(s) * (way > 0 ? 0.9 : 1.02) + tall * w), 0.5 - s - sweep * w * (1 - share * 0.4)], [s + sweep * w, share * 2 - 1, w, 1]];
    });
  }
  // breast fins, one to each side
  for (const side of [-1, 1]) {
    sheet(finSteps, finSteps, (share, w) => {
      const spread = share - 0.5;
      const root = [side * heightAt(0.25) * 0.48, -0.035 + spread * 0.022, 0.5 - 0.25 - share * 0.025];
      return [[root[0] + side * w * (0.09 - abs(spread) * 0.05), root[1] - w * (0.045 - spread * 0.09), root[2] - w * 0.13], [0.26 + w * 0.13, share * 2 - 1, w, 1]];
    });
  }
  for (const side of [-1, 1]) {
    sheet(14, 4, (turn, ring) => {
      const [angle, out] = [turn * PI * 2, ring * PI * 0.5];
      const s = 0.1;
      const r = 0.026 * sin(out + 0.001);
      return [[side * (heightAt(s) * 0.43 + cos(out) * 0.012), 0.028 + sin(angle) * r, 0.5 - s + cos(angle) * r], [s, ring, 0, 2]];
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  geometry.setAttribute("aData", new THREE.Float32BufferAttribute(dataList, 4));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  return geometry;
}

const VERTEX = `
  uniform sampler2D path; uniform float count, now, lagSpan, size, flat_, mane, gather, pierAt; uniform float bandList[64];
  attribute vec4 aData, aSlot;
  varying vec4 vData; varying vec3 vWorld, vNormal_; varying float vBand, vSeed;
  vec4 pointAt(int i) { return texelFetch(path, ivec2(i % ${WIDE}, i / ${WIDE}), 0); }
  vec4 pathAt(float t) {
    float p = clamp(t * ${RATE}.0, 0.0, count - 2.0);
    return mix(pointAt(int(floor(p))), pointAt(int(floor(p)) + 1), fract(p));
  }
  // where this fish is, \`ahead\` seconds from now
  vec3 placeAt(float ahead, out vec3 side, out vec3 up, out vec3 way) {
    float lag = aSlot.x, out_ = aSlot.y, seed = aSlot.w;
    float t = now + ahead - lag * lagSpan;
    vec4 middle = pathAt(t);
    vec3 course = pathAt(t + 0.09).xyz - pathAt(t - 0.09).xyz;
    way = normalize(course + vec3(1e-4, 0.0, 0.0));
    side = normalize(cross(way, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.0, 1e-4));
    up = cross(side, way);
    float thick = middle.w * (0.3 + 0.7 * sin(3.14159 * clamp(lag * 0.88 + 0.07, 0.0, 1.0))) * gather;
    float turn = aSlot.z + sin((now + ahead) * 0.6 + seed * 9.0 + lag * 7.0) * 0.8;
    vec3 place = middle.xyz + side * cos(turn) * out_ * thick + up * sin(turn) * out_ * thick * flat_;
    float tt = now + ahead;
    place += vec3(sin(tt * (1.1 + seed) + seed * 31.0), sin(tt * (1.4 + seed * 0.7) + seed * 17.0) * 0.6, sin(tt * (0.9 + seed) + seed * 53.0)) * 0.22 * min(1.0, middle.w);
    // the back of the shoal rises and falls with the bands, as a mane
    place.y += smoothstep(0.35, 1.0, sin(turn)) * out_ * mane * bandList[int(clamp(lag * 63.0, 0.0, 63.0))];
    // a pier in the way parts the shoal
    float pier = exp(-pow((place.x - pierAt) / 6.0, 2.0)) * step(-2.5, place.y);
    place.z += (place.z >= 0.0 ? 1.0 : -1.0) * pier * max(0.0, 3.2 - abs(place.z) * 0.6);
    return place;
  }
  void main() {
    vec3 side, up, way, s2, u2, w2;
    vec3 place = placeAt(0.0, side, up, way);
    vec3 heading = placeAt(0.07, s2, u2, w2) - place;
    if (length(heading) > 0.02) {
      way = normalize(heading);
      side = normalize(cross(way, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.0, 1e-4));
      up = cross(side, way);
    }
    float seed = aSlot.w, s = aData.x;
    float phase = now * (10.0 + seed * 5.0) + seed * 40.0 - s * 5.5;
    vec3 body = position;
    body.x += sin(phase) * (0.008 + s * s * 0.11);
    // fins ripple on their own
    if (aData.w > 0.5 && aData.w < 1.5) body.x += sin(phase * 1.3 - aData.z * 3.0) * aData.z * 0.018;
    float slope = cos(phase) * (-5.5) * (0.008 + s * s * 0.11);
    vec3 local = normalize(normal + vec3(0.0, 0.0, normal.x * slope));
    mat3 frame = mat3(side, up, way);
    float grow = size * (0.75 + seed * 0.5);
    vWorld = place + frame * body * grow;
    vNormal_ = frame * local;
    vData = aData; vSeed = seed;
    vBand = bandList[int(clamp(aSlot.x * 63.0, 0.0, 63.0))];
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`;

const FRAGMENT = `
  uniform vec3 tint, deep; uniform float flare, shine, violet;
  varying vec4 vData; varying vec3 vWorld, vNormal_; varying float vBand, vSeed;
  void main() {
    vec3 n = normalize(vNormal_);
    vec3 view = normalize(cameraPosition - vWorld);
    if (dot(n, view) < 0.0) n = -n;
    float facing = clamp(dot(n, view), 0.0, 1.0);
    float rim = pow(1.0 - facing, 2.2);
    vec3 hue = mix(tint, vec3(0.55, 0.16, 1.0), violet);
    vec3 pale = mix(hue, vec3(1.0), 0.6);
    vec3 back = reflect(-view, n);
    // the moon behind one shoulder, the warm town behind the other
    float spark = pow(max(dot(back, normalize(vec3(-0.4, 0.8, 0.45))), 0.0), 36.0) * 1.1 + pow(max(dot(back, normalize(vec3(0.7, 0.25, -0.6))), 0.0), 18.0) * 0.45;
    float s = vData.x, across = vData.y, part = vData.w;
    vec3 colour; float cover;
    if (part < 0.5) {
      float line = exp(-pow((across + 0.02) / 0.1, 2.0)) * smoothstep(0.13, 0.24, s) * smoothstep(0.86, 0.66, s);
      float spine = exp(-pow((across - 0.3) / 0.1, 2.0)) * smoothstep(0.1, 0.25, s) * smoothstep(0.84, 0.6, s);
      float ribs = pow(abs(sin(s * 74.0 + across * 5.0)), 14.0) * step(across, 0.22) * smoothstep(0.24, 0.32, s) * smoothstep(0.68, 0.56, s);
      float belly = exp(-pow((s - 0.25) / 0.09, 2.0) - pow((across + 0.35) / 0.3, 2.0));
      float gill = exp(-pow((s - 0.19 - across * across * 0.035) / 0.008, 2.0)) * step(abs(across), 0.8);
      float scales = pow(abs(sin(s * 120.0 + across * 9.0) * sin(s * 120.0 - across * 9.0)), 3.0);
      // glass: the body dark and clear with a tint, its edge thin and white, the light a line inside it
      float edge = smoothstep(0.42, 0.14, facing);
      float gloss = exp(-pow((across - 0.58) / 0.11, 2.0)) * smoothstep(0.1, 0.22, s) * smoothstep(0.8, 0.5, s);
      colour = hue * (0.035 + rim * 0.42 + scales * 0.07 * (0.3 + rim)) + pale * edge * 0.62 + vec3(0.8, 0.9, 1.0) * gloss * 0.4
             + hue * (spine * 0.3 + ribs * 0.34 + gill * 0.55) + pale * belly * 0.2
             + mix(hue, vec3(1.0), 0.3) * line * (0.85 + flare * 0.9 + vBand * 0.6);
      cover = 0.13 + rim * 0.34 + edge * 0.45 + line * 0.5 + spine * 0.16 + gill * 0.25 + belly * 0.18;
    } else if (part < 1.5) {
      float out_ = vData.z;
      float ray = pow(1.0 - abs(sin(across * 17.0 + out_ * 1.5)), 4.0);
      float lip = smoothstep(0.8, 1.0, out_);
      colour = hue * (0.2 + ray * 0.75 + rim * 0.2) * (1.0 - out_ * 0.35) + pale * lip * 0.25;
      cover = (0.1 + ray * 0.3 + lip * 0.1) * (1.0 - out_ * 0.3);
    } else {
      float ring = smoothstep(0.3, 0.7, across) * smoothstep(1.0, 0.8, across);
      colour = pale * ring * 0.8 + vec3(0.004, 0.006, 0.015) + vec3(1.0) * pow(max(dot(back, normalize(vec3(-0.3, 0.7, 0.6))), 0.0), 20.0);
      cover = 0.95;
    }
    colour += pale * spark * (part < 0.5 ? 1.0 : 0.3);
    colour *= shine;
    // under water the light loses itself in the deep
    float sunk = 1.0 - exp(min(vWorld.y, 0.0) * 0.13);
    colour = mix(colour, deep * cover, sunk);
    // a fish right before the lens is nearly clear, so it passes over the picture without hiding it
    float near_ = 0.22 + 0.78 * smoothstep(1.6, 6.0, length(cameraPosition - vWorld));
    gl_FragColor = vec4(colour * near_, clamp(cover * shine, 0.0, 1.0) * near_);
  }`;

// \`count\` fish of one colour swimming one path. \`detail\` 2 is for a fish near the lens, 0 for a shoal
export function buildShoal({count, random, path, colour, size = 0.9, lagSpan = 2.2, detail = 0, mane = 0, flat = 0.5, slots}) {
  const source = buildFishGeometry(...[[13, 8, 4], [20, 12, 7], [40, 28, 16]][detail]);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = source.index;
  for (const name of ["position", "normal", "aData"]) geometry.setAttribute(name, source.getAttribute(name));
  const slotList = new Float32Array(count * 4);
  for (let index = 0; index < count; index += 1) {
    slotList.set(slots?.(index) ?? [(index + random()) / count, pow(random(), 0.55), random() * PI * 2, random()], index * 4);
  }
  geometry.setAttribute("aSlot", new THREE.InstancedBufferAttribute(slotList, 4));
  geometry.instanceCount = count;

  const uniforms = {path: {value: path}, count: {value: path.userData.count}, now: {value: 0}, lagSpan: {value: lagSpan}, size: {value: size}, flat_: {value: flat},
    mane: {value: mane}, gather: {value: 1}, pierAt: {value: -1e5}, bandList: {value: new Float32Array(64)}, tint: {value: new THREE.Color(colour)}, deep: {value: new THREE.Color(0x03141c)},
    flare: {value: 0}, shine: {value: 1}, violet: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {mesh, uniforms};
}
