// The red of "Blood Riot" is paint and light: the drum skins with their ripples, the crown-shaped splashes a hit throws up,
// the columns of the equalizer, the wave of the flood and the ruby that the view sinks into. Every shape is worked out from
// the age of a hit, so any moment can be drawn by itself.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {DRUM} from "./drums-rig.js";

// `behind` is the picture of everything that is not a splash or a jet, drawn first: the glass bends it
export const LIQUID_UNIFORMS = {time: {value: 0}, fogColour: {value: new THREE.Color(0x102030)}, fogThick: {value: 0.002}, glowUp: {value: 1},
                                behind: {value: null}, seenSize: {value: new THREE.Vector2(1, 1)},
                                // `within` is the picture of the drummers who stand in the wave of the flood, on clear ground; `peopled` whether there are any
                                within: {value: null}, peopled: {value: 0}};

const NOISE = `
  float lc(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float ln(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(lc(i), lc(i + vec3(1,0,0)), f.x), mix(lc(i + vec3(0,1,0)), lc(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(lc(i + vec3(0,0,1)), lc(i + vec3(1,0,1)), f.x), mix(lc(i + vec3(0,1,1)), lc(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

// a thick glossy liquid, lit by two soft lamps of the view: deep where one looks into it, bright at its edge, with hard glints
const RUBY = `
  uniform float time, fogThick, glowUp; uniform vec3 fogColour;
  vec3 ruby(vec3 n, vec3 seen, float flow) {
    vec3 v = normalize(-seen);
    if (dot(n, v) < 0.0) n = -n;
    float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.4);
    vec3 r = reflect(-v, n);
    float one = pow(max(dot(r, normalize(vec3(0.45, 0.75, 0.4))), 0.0), 150.0);
    float two = pow(max(dot(r, normalize(vec3(-0.75, 0.25, 0.5))), 0.0), 40.0);
    float lit = 0.3 + 0.7 * max(dot(n, normalize(vec3(0.3, 0.8, 0.5))), 0.0);
    vec3 colour = mix(vec3(0.085, 0.0, 0.003), vec3(0.62, 0.002, 0.004), flow) * lit;
    colour += vec3(1.05, 0.018, 0.01) * edge * (0.55 + flow * 0.6) + vec3(2.4, 1.5, 1.4) * one + vec3(0.45, 0.04, 0.09) * two;
    return colour * glowUp;
  }
  vec3 faded(vec3 colour, vec3 seen) { float far_ = length(seen) * fogThick * 0.7; return mix(colour, fogColour, clamp(1.0 - exp(-far_ * far_), 0.0, 0.7)); }`;

const liquid = (vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({uniforms: {...LIQUID_UNIFORMS, ...extra}, vertexShader, fragmentShader,
                                                                                      transparent: true, depthWrite: false, side: THREE.DoubleSide});

function instanced(geometry, material, count, nameList) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const listDict = {};
  for (const name of nameList) {
    listDict[name] = new Float32Array(count);
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(listDict[name], 1).setUsage(THREE.DynamicDrawUsage));
  }
  mesh.frustumCulled = false;
  // clear parts are drawn from back to front by this sphere: worked out from the first frame's places, it would make a frame depend on what was drawn before
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  mesh.count = 0;
  mesh.start = () => { mesh.count = 0; };
  mesh.put = (matrix, valueDict) => {
    if (mesh.count >= count) return;
    mesh.setMatrixAt(mesh.count, matrix);
    for (const name of nameList) listDict[name][mesh.count] = valueDict[name];
    mesh.count += 1;
  };
  mesh.finish = () => {
    mesh.instanceMatrix.needsUpdate = true;
    for (const name of nameList) geometry.attributes[name].needsUpdate = true;
  };

  return mesh;
}

// The skin of a drum: it lies in the drum's frame (y out of it). `aAge` seconds since the last hit, `aPower` how hard, `aWake`
export function buildSkins(count, rings, around) {
  const position = [], index = [];
  for (let i = 0; i <= rings; i += 1) {
    const r = (i / rings) * (DRUM.radius + 0.05);
    for (let j = 0; j <= around; j += 1) {
      const a = (j / around) * Math.PI * 2;
      position.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
  }
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < around; j += 1) {
      const a = i * (around + 1) + j, b = a + around + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  const material = liquid(`attribute float aAge, aPower, aWake; uniform float time; varying vec3 vSeen; varying vec2 vAt; varying float vAge, vPower, vWake, vHigh;
    void main() {
      vAt = position.xz; vAge = aAge; vPower = aPower; vWake = aWake;
      float r = length(position.xz), rim = 1.0 - smoothstep(${(DRUM.radius * 0.72).toFixed(2)}, ${DRUM.radius.toFixed(2)}, r);
      float ring = sin(r * 6.5 - aAge * 34.0) * exp(-aAge * 6.0) * 0.3 * aPower;
      float dent = -exp(-aAge * 16.0) * aPower * 0.55 * (exp(-pow(length(position.xz - vec2(1.25, 0.1)), 2.0) * 1.6) + exp(-pow(length(position.xz - vec2(-1.25, 0.1)), 2.0) * 1.6));
      vHigh = (ring + dent) * rim;
      vec4 seen = modelViewMatrix * instanceMatrix * vec4(position.x, vHigh + 0.04 * sin(r * 3.0 - time * 4.0) * rim * aWake, position.z, 1.0);
      vSeen = seen.xyz; gl_Position = projectionMatrix * seen;
    }`, `${NOISE}${RUBY}
    uniform vec2 shadowLift; varying vec3 vSeen; varying vec2 vAt; varying float vAge, vPower, vWake, vHigh;
    void main() {
      vec3 n = normalize(cross(dFdx(vSeen), dFdy(vSeen)) + vec3(1e-7));
      float r = length(vAt);
      float swirl = ln(vec3(vAt * 1.4 + ln(vec3(vAt * 0.9, time * 0.6)) * 2.0, time * 0.4));
      float flash = exp(-vAge * 7.0) * vPower;
      float wave = max(0.0, vHigh) * 2.4;
      vec3 awake = ruby(n, vSeen, 0.35 + swirl * 0.35 + wave) * (0.75 + 0.25 * swirl);
      awake += vec3(2.6, 0.12, 0.03) * flash * (0.35 + 0.9 * exp(-pow(r - vAge * 9.0, 2.0) * 2.0));
      awake += vec3(0.5, 0.01, 0.0) * smoothstep(1.7, 2.45, r) * (0.4 + flash);
      vec3 asleep = vec3(0.045, 0.008, 0.008) * (0.6 + swirl);
      vec3 colour = mix(asleep, awake, vWake);
      float alpha = 0.97;
      if (!gl_FrontFacing) {            // from inside the drum: a thin hide with the light behind it, and the shadows of the hammers on it
        float vein = smoothstep(0.55, 0.75, ln(vec3(vAt * 2.6, 3.0))) + 0.6 * smoothstep(0.62, 0.8, ln(vec3(vAt * 7.0, 8.0)));
        float fibre = ln(vec3(vAt.x * 14.0 + ln(vec3(vAt * 3.0, 1.0)) * 5.0, vAt.y * 2.0, 0.0));
        colour = vec3(0.5, 0.02, 0.01) * (0.35 + swirl * 0.7 + fibre * 0.5) * (1.0 - vein * 0.5) * (1.25 - r * 0.2);
        float rings = exp(-pow((r - vAge * 6.0) * 3.0, 2.0)) * exp(-vAge * 4.0);
        colour += vec3(1.6, 0.3, 0.1) * (flash * exp(-r * 1.1) + rings * vPower);
        for (float hand = -1.0; hand < 2.0; hand += 2.0) {
          float high = hand < 0.0 ? shadowLift.x : shadowLift.y;
          float away = length((vAt - vec2(hand * (1.25 + high * 1.1), 0.1 - high * 0.5)) * vec2(1.0, 0.8));
          float size = 0.82 + high * 0.55;
          colour *= mix(1.0, 0.07 + high * 0.55, 1.0 - smoothstep(size - 0.1 - high * 0.6, size + 0.05 + high * 0.5, away));
          colour += vec3(1.4, 0.3, 0.12) * exp(-pow(away * 2.2, 2.0)) * flash;
        }
        alpha = 0.9 - flash * 0.1;
      }
      gl_FragColor = vec4(faded(colour, vSeen), alpha);
    }`, {shadowLift: {value: new THREE.Vector2(0.5, 0.5)}});
  const mesh = instanced(geometry, material, count, ["aAge", "aPower", "aWake"]);
  material.depthWrite = true;
  mesh.renderOrder = 1;

  return mesh;
}

// Light in ruby glass. What stands behind is seen through it, bent: clear where the liquid is thin, dark ruby where the eye looks
// along its edge. From its drum a light goes up through the core: hot white at the foot, then orange, then red.
// `heat` 0..1 is how near the drum the place is, `thin` 0..1 how thin the liquid is there
const GLASS = `
  uniform float time, fogThick, glowUp; uniform vec3 fogColour; uniform sampler2D behind; uniform vec2 seenSize;
  vec4 glass(vec3 n, vec3 seen, float heat, float thin, vec2 skin, float cover) {
    vec3 v = normalize(-seen);
    if (dot(n, v) < 0.0) n = -n;
    float facing = clamp(dot(n, v), 0.0, 1.0);
    vec3 r = reflect(-v, n);
    vec3 turn = normalize(vec3(sin(time * 2.3), 0.55, 0.45 + 0.4 * cos(time * 1.7)));
    float glint = pow(max(dot(r, turn), 0.0), 90.0) * 1.6 + pow(max(dot(r, normalize(vec3(-turn.x, 0.2, 0.6))), 0.0), 220.0) * 3.0;
    // bubbles rise in it and bend the light their own way
    vec2 cell = floor(skin), here = fract(skin) - 0.5;
    float pick = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    float size = 0.1 + 0.22 * fract(pick * 7.0);
    vec2 off = here - (vec2(fract(pick * 13.0), fract(pick * 29.0)) - 0.5) * 0.3;
    float bubble = step(0.84, pick) * smoothstep(size, size * 0.82, length(off));
    vec2 bend = n.xy * (0.035 + 0.07 * (1.0 - facing)) * (1.0 - 0.6 * thin) + off * bubble * 0.08
              + vec2(sin(skin.y * 2.3 + skin.x), cos(skin.y * 1.7 - skin.x * 1.3)) * 0.0025 * (1.0 - thin);
    vec2 at = clamp(gl_FragCoord.xy / seenSize - bend * vec2(seenSize.y / seenSize.x, 1.0), 0.001, 0.999);
    vec3 through = texture2D(behind, at).rgb;
    float deep = (1.0 - thin * 0.7) * (0.66 + 0.34 * pow(1.0 - facing, 0.6));
    vec3 tint = mix(vec3(1.0, 0.62, 0.6), mix(vec3(0.95, 0.09, 0.07), vec3(0.16, 0.0, 0.012), pow(1.0 - facing, 1.6)), deep);
    vec3 colour = through * tint + vec3(0.075, 0.0, 0.005) * deep;
    // the light inside
    float core = pow(facing, 3.5);
    vec3 glow = mix(vec3(0.55, 0.002, 0.008), vec3(1.3, 0.14, 0.012), smoothstep(0.4, 0.75, heat));
    glow = mix(glow, vec3(2.8, 1.8, 0.95), smoothstep(0.75, 1.0, heat) * pow(facing, 2.0));
    colour += glow * core * (0.2 + 1.0 * heat * heat) * (1.0 - 0.6 * thin) * glowUp + vec3(0.11, 0.0, 0.006) * (1.0 - facing * 0.5);
    colour += vec3(1.1, 0.35, 0.22) * bubble * smoothstep(size * 0.4, size * 0.95, length(off)) * 0.5;
    colour += vec3(1.0, 0.85, 0.8) * glint + vec3(0.45, 0.02, 0.05) * pow(1.0 - facing, 5.0) * 0.5;
    float far_ = length(seen) * fogThick * 0.7, haze = clamp(1.0 - exp(-far_ * far_), 0.0, 0.7);
    float alpha = 0.93 * cover;
    return vec4(mix(colour, fogColour, haze) * alpha, alpha);
  }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453);
    return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }`;

const glassy = (vertexShader, fragmentShader) => {
  const material = liquid(vertexShader, fragmentShader);
  material.premultipliedAlpha = true;
  return material;
};

// the drops of a shape: small solids that the shader throws; aInfo = (number, rank, another rank, 1)
function buildDrops(count, detail) {
  return Array.from({length: count}, (_, number) => {
    const drop = new THREE.IcosahedronGeometry(1, detail);
    drop.deleteAttribute("uv");
    drop.deleteAttribute("normal");
    const data = new Float32Array(drop.attributes.position.count * 4);
    const one = Math.abs(Math.sin(number * 78.2 + 1.7) * 437.5) % 1, two = Math.abs(Math.sin(number * 39.4 + 4.2) * 913.3) % 1;
    for (let i = 0; i < drop.attributes.position.count; i += 1) data.set([number, one, two, 1], i * 4);
    drop.setAttribute("aInfo", new THREE.BufferAttribute(data, 4));
    return drop;
  });
}

// a surface the shader shapes: aInfo = (around 0..1, up 0..1, which one, 0)
function buildSurface(around, up, which) {
  const plane = new THREE.PlaneGeometry(1, 1, around, up);
  const info = new Float32Array(plane.attributes.position.count * 4);
  for (let i = 0; i < plane.attributes.position.count; i += 1) info.set([plane.attributes.uv.getX(i), plane.attributes.uv.getY(i), which, 0], i * 4);
  plane.setAttribute("aInfo", new THREE.BufferAttribute(info, 4));
  plane.deleteAttribute("uv");
  plane.deleteAttribute("normal");
  return plane.toNonIndexed();
}

// drawn out along its flight, with a thin tail
const TAIL = `
  vec3 drawn(vec3 p, vec3 flight) {
    float along = dot(p, flight);
    vec3 shape = p + flight * (along < 0.0 ? along * 2.8 : along * 0.4);
    if (along < 0.0) shape -= (p - flight * along) * min(1.0, -along) * 0.82;
    return shape;
  }`;

// The crown of a splash: a thin sheet thrown up from the skin that widens, runs out into threads and tears into drops
export function buildCrowns(count, {around = 120, up = 14, drops = 44} = {}) {
  const geometry = mergeGeometries([buildSurface(around, up, 0), ...buildDrops(drops, 1)]);
  const material = glassy(`attribute vec4 aInfo; attribute float aAge, aPower, aSeed; varying vec3 vSeen, vNormal_; varying vec2 vSkin; varying float vTop, vFade, vDrop, vAge; ${TAIL}
    void main() {
      float a = aAge;
      float rise = 1.0 - exp(-a * 11.0), fall = smoothstep(0.26, 0.64, a);
      float high = 3.0 * aPower * rise * (1.0 - fall * 0.75);
      float wide = 1.45 + 1.7 * (1.0 - exp(-a * 5.5)) * (0.55 + 0.45 * aPower);
      vec3 place, normal_;
      vDrop = aInfo.w;
      if (aInfo.w < 0.5) {
        float angle = aInfo.x * 6.28318 + aSeed, v = aInfo.y;
        float teeth = pow(0.5 + 0.5 * cos(angle * 13.0 + sin(angle * 3.0 + aSeed) * 2.4), 9.0);
        float uneven = 0.45 + 1.1 * fract(sin(floor(angle * 13.0 / 6.28318) * 91.7 + aSeed) * 437.5);
        float wave = sin(angle * 5.0 + v * 4.0 - a * 14.0 + aSeed) * 0.16 * v;
        float r = wide * (0.8 + 0.3 * v + 0.16 * v * v) + teeth * v * v * v * 0.8 * aPower + wave;
        place = vec3(cos(angle) * r, high * (0.4 * pow(v, 1.1) + 1.05 * teeth * uneven * pow(v, 4.0)), sin(angle) * r);
        normal_ = vec3(cos(angle + wave * 2.0), -0.35 * v - teeth * 0.3, sin(angle + wave * 2.0));
        vSkin = vec2(angle * 5.0, v * 4.0 - a * 7.0);
        vTop = v;
      } else {
        float angle = aInfo.x * 2.39996 + aSeed, pick = aInfo.y, other = aInfo.z;
        float size = (0.028 + 0.2 * pick * pick * pick * pick) *(1.0 - smoothstep(0.42, 0.7, a)) * min(1.0, aPower);
        float speed = 2.0 + pick * 6.0;
        float r = wide * (1.0 + other * 0.35) + a * speed * 0.55;
        float lift = 6.0 + other * 9.0;
        float y = high * (0.55 + other * 0.5) + lift * a - 19.0 * a * a;
        vec3 flight = normalize(vec3(cos(angle) * speed * 0.55, lift - 38.0 * a, sin(angle) * speed * 0.55));
        size *= clamp(length((modelViewMatrix * instanceMatrix * vec4(cos(angle) * r, y, sin(angle) * r, 1.0)).xyz) / 36.0, 0.5, 1.0);
        place = vec3(cos(angle) * r, y, sin(angle) * r) + drawn(position, flight) * size * aPower;
        normal_ = position;
        vSkin = vec2(0.0); vTop = 0.6;
      }
      vAge = a;
      vFade = aPower > 0.01 && a < 0.7 ? 1.0 - smoothstep(0.42, 0.7, a) : 0.0;
      vec4 seen = modelViewMatrix * instanceMatrix * vec4(place, 1.0);
      vSeen = seen.xyz; vNormal_ = mat3(modelViewMatrix) * mat3(instanceMatrix) * normal_;
      gl_Position = vFade > 0.0 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
    }`, `${GLASS}
    varying vec3 vSeen, vNormal_; varying vec2 vSkin; varying float vTop, vFade, vDrop, vAge;
    void main() {
      float torn = 0.0;
      if (vDrop < 0.5) {      // holes open in the sheet from the top down and grow until only threads are left
        float thin = grain(vSkin * vec2(1.5, 1.25)) * 0.72 + grain(vSkin * 3.4 + 9.0) * 0.28;
        float open_ = smoothstep(0.02, 0.4, vAge) * (0.3 + vTop * 0.55) + vTop * vTop * 0.2;
        if (thin < open_) discard;
        torn = 1.0 - smoothstep(open_, open_ + 0.09, thin);
      }
      float heat = vDrop > 0.5 ? 0.45 : clamp(1.0 - vTop * 0.9 - vAge * 1.2, 0.0, 1.0);
      vec4 lit = glass(normalize(vNormal_ + vec3(1e-6)), vSeen, heat, vDrop > 0.5 ? 0.9 : clamp(vTop * 0.8 + vAge, 0.0, 1.0), vSkin * 2.0, vDrop > 0.5 ? 0.78 : 0.92);
      lit.rgb += vec3(1.1, 0.14, 0.02) * torn * 0.8;
      if (vDrop > 0.5) {
        float middle = abs(dot(normalize(vNormal_ + vec3(1e-6)), normalize(-vSeen)));
        lit.rgb = lit.rgb * (0.22 + 0.78 * middle * middle) + vec3(1.7, 0.75, 0.5) * pow(middle, 48.0);
      }
      gl_FragColor = lit * vFade;
    }`);
  const mesh = instanced(geometry, material, count, ["aAge", "aPower", "aSeed"]);
  mesh.renderOrder = 3;

  return mesh;
}

// The equalizer: on each long drum a jet of a few twisting streams that swell, break into beads at the top, and fall back as drops
export function buildColumns(count) {
  const geometry = mergeGeometries([0, 1, 2, 3].map((which) => buildSurface(14, 70, which)).concat(buildDrops(170, 1)));
  const material = glassy(`attribute vec4 aInfo; attribute float aHigh, aSeed; uniform float time; varying vec3 vSeen, vNormal_; varying vec2 vSkin; varying float vUp, vDrop, vWhich;
    float knot(float a, float y) { return sin(a * 3.0 + y * 1.9) * 0.45 + sin(a * 5.0 - y * 3.1 + 2.0) * 0.33 + sin(a * 2.0 + y * 5.3 + 4.0) * 0.22; }
    void main() {
      vec3 place, normal_;
      vDrop = aInfo.w;
      if (aInfo.w < 0.5) {
        float s = aInfo.z, v = aInfo.y, turn = aInfo.x * 6.28318;
        // one stream that rises out of the whole skin and thins all the way up, and three torn strands that leave it
        float top = aHigh * (s < 0.5 ? 1.0 : 0.55 + 0.14 * s + 0.12 * sin(time * 7.0 + s * 2.0 + aSeed));
        float y = v * top;
        float lean = s < 0.5 ? 0.0 : (0.25 + 0.3 * s) * v * v;
        float way = s * 2.2 + aSeed + y * 0.13 - time * 1.6;
        float flow = y * 0.8 - time * 9.0 + s * 3.0 + aSeed;
        float ragged = knot(turn, flow);
        float r = (s < 0.5 ? 1.08 : 0.24) * (1.0 - 0.7 * v) * (1.0 + ragged * (0.12 + 1.1 * v * v));
        r = max(0.02, r * (1.0 - smoothstep(0.93, 1.0, v)));
        vec2 sway = vec2(sin(y * 0.6 - time * 8.0 + aSeed), cos(y * 0.47 - time * 6.3 + aSeed * 2.0)) * 0.45 * v * v;
        place = vec3(cos(way) * lean + sway.x + cos(turn) * r, y, sin(way) * lean + sway.y + sin(turn) * r);
        float slope = (knot(turn, flow + 0.3) - ragged) / 0.3, round_ = (knot(turn + 0.2, flow) - ragged) / 0.2;
        normal_ = vec3(cos(turn) + sin(turn) * round_ * 0.5, 0.25 - slope * (0.2 + 0.6 * v), sin(turn) - cos(turn) * round_ * 0.5);
        vSkin = vec2(turn * 1.3 + s * 4.0, y * 0.7 - time * 7.0);
        vUp = v; vWhich = s;
      } else {
        float number = aInfo.x, pick = aInfo.y, other = aInfo.z;
        float flight_ = 0.55 + other * 0.5;
        float T = fract(time / flight_ + pick * 7.31 + number * 0.137) * flight_;
        float angle = number * 2.39996 + aSeed;
        float out_ = 0.5 + other * 3.6, lift = 1.0 + pick * 10.0;
        float from = aHigh * (0.72 + 0.3 * fract(pick * 3.7));
        float y = from + lift * T - 17.0 * T * T;
        float r = 0.15 + out_ * T;
        vec3 speed = vec3(cos(angle) * out_, lift - 34.0 * T, sin(angle) * out_);
        float share = fract(number * 0.618 + 0.3);
        float spent = smoothstep(0.62, 0.95, T / flight_);
        // most are small, few are large; each is drawn long by its speed and ends as a spark
        float size = (0.025 + 0.15 * share * share * share * share) * (1.0 - 0.6 * spent) * (1.0 - smoothstep(0.95, 1.0, T / flight_)) * step(0.2, y) * smoothstep(0.6, 2.5, aHigh);
        vec3 flight = normalize(speed);
        float along = dot(position, flight);
        // one that passes close to the lens stays small in the picture
        size *= clamp(length((modelViewMatrix * instanceMatrix * vec4(cos(angle) * r, y, sin(angle) * r, 1.0)).xyz) / 36.0, 0.5, 1.0);
        // drawn into a streak: narrow across, long along its way, and longest behind
        float long_ = 0.6 + length(speed) * (along < 0.0 ? 0.34 : 0.1) + spent * 1.6;
        float thick = along < 0.0 ? 1.0 + along * 0.75 : 1.0;
        place = vec3(cos(angle) * r, y, sin(angle) * r) + ((position - flight * along) * 0.75 * thick + flight * along * long_) * size;
        normal_ = position - flight * along * 0.75;
        vSkin = vec2(0.0); vUp = clamp(y / max(aHigh, 0.1), 0.0, 1.0); vWhich = spent;
      }
      vec4 seen = modelViewMatrix * instanceMatrix * vec4(place, 1.0);
      vSeen = seen.xyz; vNormal_ = mat3(modelViewMatrix) * normal_;
      gl_Position = projectionMatrix * seen;
    }`, `${GLASS}
    varying vec3 vSeen, vNormal_; varying vec2 vSkin; varying float vUp, vDrop, vWhich;
    void main() {
      float torn = 0.0;
      if (vDrop < 0.5) {      // the upper part is torn into upright threads with nothing between them
        // in the whole lower part only the outer side is drawn (this mesh winds inwards): the far side, blended through
        // the near one only in the rings drawn before it, striped the foot like a ladder
        if (gl_FrontFacing && vUp < 0.55) discard;
        float holes = grain(vSkin * vec2(2.6, 0.45)) * 0.68 + grain(vSkin * vec2(5.0, 1.7)) * 0.32;
        float open_ = (vUp - 0.5) * 1.25 + (vWhich > 0.5 ? 0.14 : 0.0);
        if (holes < open_) discard;
        torn = 1.0 - smoothstep(open_, open_ + 0.07, holes);
      }
      // lit from below by its drum: hottest at the foot, and a pulse of light runs up it
      float pulse = pow(0.5 + 0.5 * sin(vUp * 17.0 - time * 15.0 + vWhich), 4.0);
      float heat = vDrop > 0.5 ? (1.0 - vUp) * 0.45 : clamp(1.08 - vUp * 2.3 + pulse * 0.25, 0.0, 1.0);
      // bubbles only in the thick stream: on the thin strands their cells would line up as rows of dots
      vec4 lit = glass(normalize(vNormal_ + vec3(1e-6)), vSeen, heat, vDrop > 0.5 ? 0.5 : smoothstep(0.25, 0.9, vUp),
                       vDrop > 0.5 || vWhich > 0.5 ? vec2(0.0) : vSkin * 1.4, vDrop > 0.5 ? 0.92 : 0.98);
      lit.rgb += vec3(0.8, 0.02, 0.02) * torn * 0.5;
      if (vDrop > 0.5) {      // a drop is clear, dark round its edge, with one bright spot
        float middle = abs(dot(normalize(vNormal_ + vec3(1e-6)), normalize(-vSeen)));
        lit.rgb = lit.rgb * (0.3 + 0.7 * middle) + vec3(0.2, 0.003, 0.008) * middle + vec3(1.7, 0.75, 0.5) * pow(middle, 40.0) + vec3(1.2, 0.3, 0.05) * vWhich * middle;
      }
      gl_FragColor = lit;
    }`);
  // the nearest sheet of a jet hides those behind it: blended in the order of the mesh they striped it like a ladder
  material.depthWrite = true;
  const mesh = instanced(geometry, material, count, ["aHigh", "aSeed"]);
  mesh.renderOrder = 2;

  return mesh;
}

// The wave of the flood: a standing wall of glassy liquid with a crown along its crest, the sea behind it, and the look from inside
export function buildFlood(camera) {
  const uniforms = {high: {value: 0}, front: {value: 0}, curl: {value: 0}, flowing: {value: 0}, level: {value: 0}, inside: {value: 0}};
  const group = new THREE.Group();
  const sheet = new THREE.PlaneGeometry(1, 1, 320, 60).translate(0, 0.5, 0);
  const wallShader = (back) => liquid(`uniform float high, front, curl, flowing; varying vec3 vSeen, vAt; varying float vUp, vSpike;
    void main() {
      float u = position.x, v = position.y, x = u * 380.0;
      float jag = sin(x * 0.19 + sin(x * 0.071) * 3.0);
      float spike = pow(abs(jag), 7.0) * (0.55 + 0.45 * sin(x * 0.53 + 1.3));
      float y = high * v * (0.86 + 0.08 * sin(x * 0.043 + flowing) + 0.62 * spike * smoothstep(0.66, 1.0, v));
      float z = front + curl * (v * v * v * 26.0 + spike * v * v * 8.0) - (1.0 - v) * (1.0 - v) * 16.0
              + sin(x * 0.11 + v * 7.0 - flowing * 5.0) * 2.2 + sin(x * 0.31 - v * 13.0 + flowing * 8.0) * 0.8 ${back ? "- 7.0 - v * 3.0" : ""};
      vUp = v; vSpike = spike; vAt = vec3(x, y, z);
      vec4 seen = modelViewMatrix * vec4(x, y, z, 1.0);
      vSeen = seen.xyz; gl_Position = high > 0.05 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
    }`, `${NOISE}${RUBY}
    uniform float flowing, peopled; uniform sampler2D within; uniform vec2 seenSize; varying vec3 vSeen, vAt; varying float vUp, vSpike;
    void main() {
      vec3 n = normalize(cross(dFdx(vSeen), dFdy(vSeen)) + vec3(1e-7));
      float run= ln(vec3(vAt.x * 0.22, vAt.y * 0.035 - flowing * 1.6, 1.0)) * 0.65 + ln(vec3(vAt.x * 0.8, vAt.y * 0.11 - flowing * 3.0, 5.0)) * 0.35;
      vec3 bent = normalize(n + vec3((ln(vec3(vAt.xy * 0.3, flowing)) - 0.5) * 0.7, (ln(vec3(vAt.yx * 0.27, flowing + 9.0)) - 0.5) * 0.7, 0.0));
      vec3 colour = ruby(bent, vSeen, smoothstep(0.35, 0.75, run)) * (0.75 + 0.5 * run);
      colour += vec3(1.7, 0.12, 0.05) * smoothstep(0.82, 1.0, vUp) * (0.35 + vSpike) + vec3(1.4, 0.6, 0.55) * smoothstep(0.78, 0.83, run) * 0.45;
      // shafts of light fall from the crest through the wave
      float shaft = pow(max(0.0, sin(vAt.x * 0.11 + sin(vAt.x * 0.031) * 4.0 + vAt.y * 0.06 + flowing)), 9.0) * smoothstep(0.05, 0.9, vUp);
      colour += vec3(1.1, 0.24, 0.1) * shaft * 0.75;
      float edge = 1.0 - abs(dot(bent, normalize(-vSeen)));
      float alpha = clamp(${back ? "0.45" : "0.66"} + edge * 0.3 + smoothstep(0.85, 1.0, vUp) * 0.2, 0.0, 0.95);
      colour = faded(colour, vSeen);
      ${back ? "" : `// the drummers who stand in the wave, seen through it: their edges soft and swimming, the liquid glowing round them
      vec2 at = gl_FragCoord.xy / seenSize + vec2(sin(vAt.y * 0.5 + flowing * 9.0), cos(vAt.x * 0.31 - flowing * 7.0)) * 0.0016;
      vec4 soft_ = texture2D(within, at);
      for (int tap = 0; tap < 6; tap++) soft_ += texture2D(within, at + vec2(cos(float(tap) * 1.0472), sin(float(tap) * 1.0472)) * 1.3 * (seenSize.y / 1080.0) / seenSize);
      soft_ *= peopled / 7.0;
      // light comes from behind them: the liquid round a figure is bright, the figure dark in it, only its slit and its drum burn
      float behind_ = peopled * (1.0 - smoothstep(0.68, 0.94, vUp));
      colour = mix(colour, vec3(0.85, 0.075, 0.03) * (0.75 + 0.5 * run), behind_ * 0.8);
      vec3 figure = soft_.rgb / max(soft_.a, 0.001);
      figure = figure * vec3(0.3, 0.05, 0.05) + max(figure - 0.9, 0.0) * vec3(1.1, 0.5, 0.4) + vec3(0.025, 0.0, 0.004);
      colour = mix(colour, figure, soft_.a * 0.96);
      alpha = max(max(alpha, soft_.a * 0.98), behind_ * 0.9);`}
      gl_FragColor = vec4(colour, alpha);
    }`, uniforms);
  for (const back of [true, false]) {
    const wall = new THREE.Mesh(sheet, wallShader(back));
    wall.frustumCulled = false;
    wall.renderOrder = back ? 4 : 5;
    group.add(wall);
  }

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 200, 200).rotateX(-Math.PI / 2), liquid(`uniform float level, front, flowing; varying vec3 vSeen, vAt;
    void main() {
      vec3 at = vec3(position.x * 400.0, 0.0, mix(-230.0, front, position.z + 0.5));
      at.y = level + sin(at.x * 0.13 + flowing * 4.0) * 1.1 + sin(at.z * 0.17 - flowing * 6.0) * 1.3 + sin((at.x + at.z) * 0.41 + flowing * 9.0) * 0.4;
      vAt = at;
      vec4 seen = modelViewMatrix * vec4(at, 1.0);
      vSeen = seen.xyz; gl_Position = level > 0.3 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
    }`, `${NOISE}${RUBY}
    uniform float flowing; varying vec3 vSeen, vAt;
    void main() {
      vec3 n = normalize(cross(dFdx(vSeen), dFdy(vSeen)) + vec3(1e-7));
      float net = pow(1.0 - abs(ln(vec3(vAt.xz * 0.09, flowing)) - ln(vec3(vAt.xz * 0.11 + 7.0, flowing * 1.3))), 9.0);
      vec3 colour = ruby(n, vSeen, 0.35) + vec3(0.75, 0.06, 0.03) * net;
      gl_FragColor = vec4(faded(colour, vSeen), 0.6);
    }`, uniforms));
  sea.frustumCulled = false;
  sea.renderOrder = 2;
  group.add(sea);

  // inside: the whole view turns ruby, with nets of light and rising bubbles
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {...LIQUID_UNIFORMS, ...uniforms, aspect: {value: 1}},
    transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `${NOISE} uniform float inside, flowing, aspect; varying vec2 vAt;
      void main() {
        vec2 p = vec2(vAt.x * aspect, vAt.y);
        float bend = ln(vec3(p * 2.2, flowing * 1.4));
        float net = pow(1.0 - abs(ln(vec3(p * 3.0 + bend * 1.4, flowing * 1.1)) - ln(vec3(p * 3.6 - bend + 5.0, flowing * 1.7))), 11.0);
        float ray = pow(ln(vec3(p.x * 4.0 + p.y * 1.2 + bend, flowing * 0.8, 2.0)), 3.0) * smoothstep(-0.7, 1.0, p.y);
        vec3 tint = mix(vec3(0.12, 0.0, 0.01), vec3(0.45, 0.008, 0.018), smoothstep(-1.0, 1.0, p.y + bend - 0.5));
        float cover = 0.36 + 0.2 * dot(vAt, vAt) * 0.5;
        vec3 light = vec3(0.9, 0.12, 0.06) * net * 0.16 * smoothstep(-0.2, 0.9, p.y) + vec3(0.85, 0.1, 0.07) * ray * 0.7;
        for (float layer = 0.0; layer < 3.0; layer += 1.0) {
          vec2 q = p * (5.0 + layer * 3.0) + vec2(layer * 7.3, -flowing * (2.0 + layer));
          vec2 cell = floor(q), here = fract(q) - 0.5;
          float pick = lc(vec3(cell, layer));
          float size = 0.05 + 0.2 * fract(pick * 7.0);
          float away = length(here - 0.25 * vec2(fract(pick * 13.0) - 0.5, fract(pick * 29.0) - 0.5));
          float bead = smoothstep(size, size * 0.7, away) * step(0.9, pick);
          light += vec3(0.75, 0.16, 0.12) * bead * (0.2 + 0.8 * smoothstep(size * 0.45, size * 0.95, away)) * 0.55
                 + vec3(1.0, 0.7, 0.65) * step(0.9, pick) * smoothstep(size * 0.28, 0.0, length(here - vec2(-size * 0.35, size * 0.35)));
        }
        gl_FragColor = vec4((tint * cover + light) * inside, cover * inside);
      }`}));
  veil.frustumCulled = false;
  veil.renderOrder = 20;
  group.add(veil);

  group.set = ({high = 0, front = 0, curl = 0, flowing = 0, level = 0, inside = 0}) => {
    Object.assign(uniforms.high, {value: high});
    uniforms.front.value = front;
    uniforms.curl.value = curl;
    uniforms.flowing.value = flowing;
    uniforms.level.value = level;
    uniforms.inside.value = inside;
    veil.material.uniforms.aspect.value = camera.aspect;
    group.visible = high > 0.05 || level > 0.3 || inside > 0.001;
    veil.visible = inside > 0.001;
  };

  return group;
}
