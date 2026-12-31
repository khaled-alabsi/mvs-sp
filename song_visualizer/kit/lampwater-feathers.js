// The feather flowers of Lanterns Under the Lake: they grow between the roofs of the drowned town on stalks of many joints, and open a crown of long arms whose fine barbs
// comb the water. A light runs up the stalk and out to the tips. They live under the water only, so they have no mirror image.
import * as THREE from "three";
import {NOISE, SINK} from "./lampwater-lake.js";

const PART = {stalk: 0, cup: 1, arm: 2, finger: 3}, ARMS = 20;
const DETAIL_DICT = {near: {rows: 34, cols: 2, joints: 60, sides: 8}, middle: {rows: 14, cols: 2, joints: 22, sides: 5}};

function buildFeatherGeometry({rows, cols, joints, sides}) {
  const spotList = [], kindList = [], cornerList = [];
  const addSheet = (part, turn, own, rowCount, colCount) => {
    const start = spotList.length / 3;
    for (let row = 0; row <= rowCount; row += 1) for (let col = 0; col <= colCount; col += 1) { spotList.push(row / rowCount, col / colCount * 2 - 1, turn); kindList.push(part, own); }
    for (let row = 0; row < rowCount; row += 1) for (let col = 0; col < colCount; col += 1) { const at = start + row * (colCount + 1) + col; cornerList.push(at, at + 1, at + colCount + 1, at + 1, at + colCount + 2, at + colCount + 1); }
  };
  addSheet(PART.stalk, 0, 0, joints, sides);
  addSheet(PART.cup, 0, 0, 8, 20);
  for (let arm = 0; arm < ARMS; arm += 1) addSheet(PART.arm, arm / ARMS * 6.283 + (arm % 2) * 0.05, (arm * 0.618) % 1, rows, cols * 2);
  for (let finger = 0; finger < 16; finger += 1) addSheet(PART.finger, finger * 2.399, (finger + 0.5) / 16, 10, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(kindList, 2));
  geometry.setIndex(cornerList);

  return geometry;
}

const VERTEX = `
  uniform float time; attribute vec2 aKind; attribute vec4 aSpot, aOwn; attribute float aLevel;            // aSpot: x, y of the foot, z, size. aOwn: height of the stalk, born, seed, tone
  varying vec2 vAlong; varying vec3 vNormal_, vWorld; varying float vPart, vTone, vChance, vOpen, vLevel, vLong;
  vec2 arc(float a, float k, float u) { k = abs(k) < 0.01 ? 0.01 : k; return vec2(sin(a + k * u) - sin(a), cos(a) - cos(a + k * u)) / k; }
  float grow, open_;
  vec3 stalkAt(float s) {
    float seed = aOwn.z, high = aOwn.x * grow; vec2 lean = vec2(sin(seed * 31.0), cos(seed * 47.0)) * 0.16 * aOwn.x, sway = vec2(sin(time * 0.55 + aSpot.x * 0.3 + s * 1.4), cos(time * 0.47 + aSpot.z * 0.3 + s * 1.2)) * 0.075 * aOwn.x;
    return vec3(aSpot.x, aSpot.y, aSpot.z) + vec3((lean.x + sway.x) * s * s, high * s, (lean.y + sway.y) * s * s);
  }
  vec3 armAt(float u, float v, float turn, float own) {
    // the arms are rolled in like a fern, and unroll from their roots
    float unrolled = smoothstep(own * 0.25, 0.75 + own * 0.25, open_), beat_ = sin(time * 0.8 + turn * 2.0 + aOwn.z * 20.0) * 0.10;
    // open, they stand up like a goblet, and only their tips roll outward
    float lean = mix(0.12, 0.70 + 0.42 * own, unrolled) + beat_, curl = mix(-5.2, -0.42 + 0.35 * sin(turn * 3.0 + aOwn.z * 9.0), unrolled);
    vec2 at = arc(lean, curl, u); float tip = max(u - 0.66, 0.0); at += vec2(-1.5, 1.9) * tip * tip * unrolled; at *= 1.55 * mix(0.5, 1.0, unrolled);
    float a = lean + curl * u; vec3 out_ = vec3(cos(turn + 0.10 * u), 0.0, sin(turn + 0.10 * u)), side = vec3(-out_.z, 0.0, out_.x), inner = vec3(0.0, sin(a), 0.0) - out_ * cos(a);
    float wide = 0.27 * pow(sin(3.14159 * clamp(u * 0.86 + 0.07, 0.0, 1.0)), 0.8) * mix(0.25, 1.0, unrolled);
    return out_ * (at.y + 0.10) + vec3(0.0, at.x + 0.10, 0.0) + side * v * wide + inner * abs(v) * wide * 0.55;
  }
  void main() {
    float part = aKind.x, own = aKind.y, u = position.x, v = position.y, turn = position.z, age = time - aOwn.y, size = aSpot.w;
    grow = smoothstep(0.0, 5.0, age); grow = 1.0 - (1.0 - grow) * (1.0 - grow); open_ = clamp(smoothstep(2.6, 8.0, age) + aLevel * 0.10, 0.0, 1.0);
    vec3 world, normal_; float round_ = v * 3.14159; vLong = 0.0;
    if (part < 0.5) {
      // each joint is a little bead
      vec3 out_ = vec3(cos(round_), 0.0, sin(round_)); vLong = u * aOwn.x / (0.16 * size);
      world = stalkAt(u) + out_ * size * mix(0.075, 0.040, u) * (0.80 + 0.32 * abs(sin(vLong * 3.14159))) * smoothstep(0.0, 0.15, grow); normal_ = out_;
    } else {
      vec3 local; vec3 head = stalkAt(1.0);
      if (part < 1.5) { float polar = u * 1.75; vec3 out_ = vec3(cos(round_), 0.0, sin(round_)); local = vec3(0.0, 0.12 - 0.17 * cos(polar), 0.0) + out_ * sin(polar) * 0.135 * (1.0 + 0.07 * cos(round_ * 5.0)); normal_ = out_ * sin(polar) - vec3(0.0, cos(polar), 0.0); }
      else if (part < 2.5) {
        float e = 0.02, du = u > 0.5 ? -e : e, dv = v > 0.0 ? -e : e; local = armAt(u, v, turn, own);
        normal_ = cross((armAt(u, v + dv, turn, own) - local) / dv, (armAt(u + du, v, turn, own) - local) / du);
      } else {
        // thin glowing fingers in the middle, each with a bead of light on its end
        vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); float far = sqrt(own); vec2 at = arc(far * 0.7, 0.8 * sin(time * 0.7 + own * 30.0), u) * (0.34 + 0.20 * fract(own * 7.0)) * open_;
        local = out_ * (at.y + far * 0.07) + vec3(0.0, at.x + 0.08, 0.0) + side * v * mix(0.010, 0.030, smoothstep(0.80, 0.92, u)) * (1.0 - smoothstep(0.97, 1.0, u)); normal_ = out_;
      }
      world = head + local * size * smoothstep(0.02, 0.4, grow);
    }
    if (age <= 0.0) world = vec3(0.0, -900.0, 0.0);
    vAlong = vec2(u, v); vNormal_ = length(normal_) > 1e-9 ? normalize(normal_) : vec3(0.0, 1.0, 0.0); vWorld = world; vPart = part; vTone = aOwn.w; vChance = own; vOpen = open_; vLevel = aLevel;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`;

const FRAGMENT = `${NOISE} ${SINK}
  uniform float time, beat, glow; uniform vec3 skyLow, lampColour, tone0, tone1, tipColour; varying vec2 vAlong; varying vec3 vNormal_, vWorld; varying float vPart, vTone, vChance, vOpen, vLevel, vLong;
  void main() {
    vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n;
    float u = vAlong.x, v = vAlong.y, away = length(cameraPosition - vWorld), power = glow * (0.55 + 1.5 * vLevel + 0.25 * beat); vec3 tone = mix(tone0, tone1, vTone), own, shine = vec3(0.0);
    if (vPart < 0.5) {
      own = mix(vec3(0.30, 0.24, 0.19), tone * 0.5, u) * (0.6 + 0.5 * abs(sin(vLong * 3.14159)));
      shine = tipColour * exp(-pow((fract(time * 0.16 + vTone) * 1.4 - u) * 9.0, 2.0)) * 0.55 * power;            // the light that runs up
    } else if (vPart < 1.5) { own = tone * 0.55 * (0.8 + 0.3 * noise2(vec2(v * 20.0, u * 14.0))); shine = tipColour * 0.12 * power; }
    else if (vPart < 2.5) {
      // barbs stand on both sides of a middle rib and lean towards the tip; between them one looks through
      float barbs = 46.0, lean = u * barbs - abs(v) * 2.6, one = abs(fract(lean) - 0.5), fine = fwidth(lean), rib = smoothstep(0.10, 0.05, abs(v)), thick = mix(0.33, 0.12, abs(v)), end = 0.86 + 0.14 * hash2(vec2(floor(lean), vChance * 9.0 + sign(v)));
      float cover = max(rib, smoothstep(thick + fine, thick - fine, one) * step(abs(v), end)); cover = mix(cover, step(abs(v), end), smoothstep(0.6, 1.4, fine) * 0.999);
      if (cover < 0.5) discard;
      own = mix(tone * 0.62, mix(tone, vec3(1.0), 0.35), abs(v) * 0.6 + 0.4 * u) * (0.85 + 0.3 * hash2(vec2(floor(lean), vChance))); own = mix(own, tone * 0.45, rib * 0.6);
      float run = exp(-pow((fract(time * 0.16 + vTone - 0.12) * 1.7 - u) * 5.0, 2.0));
      shine = (tipColour * (0.34 * smoothstep(0.74, 1.0, abs(v)) * (0.15 + u) + 0.8 * smoothstep(0.86, 1.0, u) + 0.30 * run) + tone * 0.30) * power * vOpen;
    } else { own = tipColour * 0.4; shine = tipColour * (0.35 + 2.2 * smoothstep(0.78, 0.9, u)) * power; }
    // light falls from the surface, and the lamps of the street shine up from below
    vec3 light = deepColour * 3.4 + skyLow * 0.9 * (0.55 + 0.45 * n.y) + vec3(0.30, 0.55, 0.58) * 0.35 * max(n.y, 0.0) + lampColour * 0.42 * max(0.3 - 0.7 * n.y, 0.0);
    light += vec3(0.40, 0.70, 0.70) * 0.45 * pow(max(0.0, 1.0 - abs(fbm2(vWorld.xz * 0.7 + time * 0.12) * 2.0 - 1.0)), 9.0) * max(n.y, 0.0);
    vec3 colour = own * light * 1.5 + own * skyLow * 0.5 * pow(1.0 - max(dot(n, view), 0.0), 3.0) + shine * smoothstep(0.05, 0.5, vOpen + 0.05);
    gl_FragColor = vec4(clamp(sink(colour, vWorld), 0.0, 4.0), 1.0);
  }`;

// `spotList`: [{x, y, z, size, high, born, seed, tone}], `y` is where the foot stands and `high` how long the stalk grows
export function buildFeathers(air, detail, spotList, light, {tones = [0xe8743a, 0xd9c08a], tipColour = 0x9ff2e2} = {}) {
  const geometry = buildFeatherGeometry(DETAIL_DICT[detail]), place = new Float32Array(spotList.length * 4), own = new Float32Array(spotList.length * 4), levels = new Float32Array(spotList.length);
  spotList.forEach(({x, y, z, size, high, born, seed, tone}, number) => { place.set([x, y, z, size], number * 4); own.set([high, born, seed, tone], number * 4); });
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(place, 4));
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(own, 4));
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = spotList.length;
  const colour = (value) => ({value: new THREE.Color(value)});
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...light, tone0: colour(tones[0]), tone1: colour(tones[1]), tipColour: colour(tipColour)}, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide}));
  mesh.frustumCulled = false;
  mesh.setLevels = (list) => { levels.set(list); geometry.attributes.aLevel.needsUpdate = true; };

  return mesh;
}
