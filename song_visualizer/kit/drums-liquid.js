// The red of "Blood Riot" is paint and light: the drum skins with their ripples, the crown-shaped splashes a hit throws up,
// the columns of the equalizer, the wave of the flood and the ruby that the view sinks into. Every shape is worked out from
// the age of a hit, so any moment can be drawn by itself.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {DRUM} from "./drums-rig.js";

export const LIQUID_UNIFORMS = {time: {value: 0}, fogColour: {value: new THREE.Color(0x102030)}, fogThick: {value: 0.002}, glowUp: {value: 1}};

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

// The crown of a splash: a wall of liquid that widens as it rises into thin points, with drops thrown off them
export function buildCrowns(count, {around = 90, up = 10, drops = 26} = {}) {
  const wall = new THREE.PlaneGeometry(1, 1, around, up);
  const vertexCount = wall.attributes.position.count;
  const info = new Float32Array(vertexCount * 3);
  const uvList = wall.attributes.uv;
  for (let i = 0; i < vertexCount; i += 1) info.set([uvList.getX(i) * Math.PI * 2, uvList.getY(i), 0], i * 3);
  wall.setAttribute("aInfo", new THREE.BufferAttribute(info, 3));
  wall.deleteAttribute("uv");
  wall.deleteAttribute("normal");
  const pieceList = [wall.toNonIndexed()];
  for (let number = 0; number < drops; number += 1) {
    const drop = new THREE.IcosahedronGeometry(1, 1);
    drop.deleteAttribute("uv");
    drop.deleteAttribute("normal");
    const data = new Float32Array(drop.attributes.position.count * 3);
    const angle = (number / drops) * Math.PI * 2 + Math.sin(number * 12.9) * 0.2;
    const rank = Math.abs(Math.sin(number * 78.2) * 43.7) % 1;
    for (let i = 0; i < drop.attributes.position.count; i += 1) data.set([angle, rank, 1], i * 3);
    drop.setAttribute("aInfo", new THREE.BufferAttribute(data, 3));
    pieceList.push(drop);
  }
  const geometry = mergeGeometries(pieceList);
  const material = liquid(`attribute vec3 aInfo; attribute float aAge, aPower, aSeed; varying vec3 vSeen, vNormal_; varying float vTop, vFade, vDrop, vRound;
    void main() {
      float a = aAge, angle = aInfo.x + aSeed, v = aInfo.y;
      float rise = 1.0 - exp(-a * 12.0), fall = smoothstep(0.24, 0.62, a);
      float high = 2.7 * aPower * rise * (1.0 - fall * 0.8);
      float wide = 1.35 + 1.55 * (1.0 - exp(-a * 6.0)) * (0.55 + 0.45 * aPower);
      float teeth = pow(0.5 + 0.5 * cos(angle * 11.0 + sin(angle * 3.0 + aSeed) * 2.2), 5.0);
      float uneven = 0.75 + 0.5 * fract(sin(floor(angle * 11.0 / 6.2832) * 91.7 + aSeed) * 437.5);
      vec3 place, normal_;
      vDrop = aInfo.z;
      vRound = angle;
      if (aInfo.z < 0.5) {
        float r = wide * (0.84 + 0.34 * v * v) + teeth * v * v * v * 0.55 * aPower;
        place = vec3(cos(angle) * r, high * (0.42 * pow(v, 1.15) + 0.85 * teeth * uneven * v * v * v), sin(angle) * r);
        normal_ = vec3(cos(angle), -0.45 * v - teeth * 0.4, sin(angle));
        vTop = v;
      } else {
        // a drop is drawn out along its flight, with a thin tail back to where it was torn off
        float size = 0.13 * (0.35 + v * v * 1.3) * (1.0 - smoothstep(0.4, 0.68, a)) * min(1.0, aPower);
        float r = wide * (1.2 + v * 0.4) + a * (1.0 + v * 2.5);
        float y = high * (0.95 + v * 0.65) + a * a * (1.5 - v * 6.0);
        vec3 flight = normalize(vec3(cos(angle), 1.3 - a * 5.0, sin(angle)));
        float along = dot(position, flight);
        vec3 shape = position + flight * (along < 0.0 ? along * 2.6 : along * 0.3);
        if (along < 0.0) shape -= (position - flight * along) * min(1.0, -along) * 0.8;
        place = vec3(cos(angle) * r, y, sin(angle) * r) + shape * size;
        normal_ = position;
        vTop = 0.45;
      }
      vFade = aPower > 0.01 && a < 0.66 ? 1.0 - smoothstep(0.34, 0.66, a) : 0.0;
      vec4 seen = modelViewMatrix * instanceMatrix * vec4(place, 1.0);
      vSeen = seen.xyz; vNormal_ = mat3(modelViewMatrix) * mat3(instanceMatrix) * normal_;
      gl_Position = vFade > 0.0 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
    }`, `${RUBY}
    varying vec3 vSeen, vNormal_; varying float vTop, vFade, vDrop, vRound;
    void main() {
      vec3 n = normalize(vNormal_ + vec3(1e-6));
      // ribs of thicker liquid run up the wall, each with a glint along it
      float rib = sin(vRound * 23.0 + sin(vRound * 7.0 + vTop * 5.0) * 2.0);
      if (vDrop < 0.5) n = normalize(n + vec3(rib * 0.32, 0.0, cos(vRound * 23.0) * 0.18));
      vec3 colour = ruby(n, vSeen, 0.3 + 0.62 * vTop + rib * 0.12) * (vDrop > 0.5 ? 1.0 : 0.72 + 0.36 * rib * rib) + vec3(0.55, 0.005, 0.003) * smoothstep(0.75, 1.0, vTop)
                  + vec3(1.3, 0.55, 0.5) * pow(max(rib, 0.0), 24.0) * smoothstep(0.1, 0.8, vTop) * (1.0 - vDrop) * 0.5;
      float edge = 1.0 - abs(dot(n, normalize(-vSeen)));
      float alpha = vDrop > 0.5 ? 0.95 : clamp(0.55 + edge * 0.4 + smoothstep(0.7, 1.0, vTop) * 0.3, 0.0, 0.96);
      gl_FragColor = vec4(faded(colour, vSeen), alpha * vFade);
    }`);
  const mesh = instanced(geometry, material, count, ["aAge", "aPower", "aSeed"]);
  mesh.renderOrder = 3;

  return mesh;
}

// The columns of the equalizer: liquid standing on the long drums, `aHigh` units high
export function buildColumns(count) {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 28, 40, false).translate(0, 0.5, 0);
  const material = liquid(`attribute float aHigh, aSeed; uniform float time; varying vec3 vSeen, vNormal_; varying float vUp, vFlow;
    void main() {
      float v = position.y, y = v * aHigh, angle = atan(position.z, position.x + 1e-5);
      float swell = 1.0 + 0.13 * sin(y * 1.35 - time * 11.0 + angle * 2.0 + aSeed) + 0.07 * sin(y * 3.1 - time * 17.0 - angle * 3.0);
      // a waist, then a round bead at the head, as a jet of liquid has
      float round_ = length(position.xz);
      float thick = (1.0 - 0.28 * sin(v * 3.14)) * (1.0 + 0.42 * exp(-pow((y - aHigh + 0.75) * 1.6, 2.0))) * (1.0 - 0.45 * smoothstep(aHigh - 0.35, aHigh, y));
      vec3 place = vec3(position.x * swell * thick, y, position.z * swell * thick);
      if (v > 0.999) place.y += (1.0 - round_) * 0.45;
      vUp = v; vFlow = 0.5 + 0.5 * sin(y * 0.8 - time * 9.0 + angle * 3.0 + aSeed * 5.0);
      vec4 seen = modelViewMatrix * instanceMatrix * vec4(place, 1.0);
      vSeen = seen.xyz; vNormal_ = mat3(modelViewMatrix) * vec3(normal.x, normal.y + 0.25 * cos(y * 1.35 - time * 11.0 + angle * 2.0 + aSeed), normal.z);
      gl_Position = projectionMatrix * seen;
    }`, `${RUBY}
    varying vec3 vSeen, vNormal_; varying float vUp, vFlow;
    void main() {
      vec3 n = normalize(vNormal_ + vec3(1e-6));
      float streak = pow(0.5 + 0.5 * sin(atan(n.x, n.z) * 9.0 + vUp * 23.0 - time * 7.0), 3.0);
      vec3 colour = ruby(n, vSeen, 0.2 + 0.55 * vFlow * vFlow + 0.25 * vUp) * (0.7 + 0.5 * streak) + vec3(0.8, 0.012, 0.006) * smoothstep(0.82, 1.0, vUp);
      float edge = 1.0 - abs(dot(n, normalize(-vSeen)));
      gl_FragColor = vec4(faded(colour, vSeen), clamp(0.66 + edge * 0.35, 0.0, 0.95));
    }`);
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
    uniform float flowing; varying vec3 vSeen, vAt; varying float vUp, vSpike;
    void main() {
      vec3 n = normalize(cross(dFdx(vSeen), dFdy(vSeen)) + vec3(1e-7));
      float run = ln(vec3(vAt.x * 0.22, vAt.y * 0.035 - flowing * 1.6, 1.0)) * 0.65 + ln(vec3(vAt.x * 0.8, vAt.y * 0.11 - flowing * 3.0, 5.0)) * 0.35;
      vec3 bent = normalize(n + vec3((ln(vec3(vAt.xy * 0.3, flowing)) - 0.5) * 0.7, (ln(vec3(vAt.yx * 0.27, flowing + 9.0)) - 0.5) * 0.7, 0.0));
      vec3 colour = ruby(bent, vSeen, smoothstep(0.35, 0.75, run)) * (0.75 + 0.5 * run);
      colour += vec3(1.7, 0.12, 0.05) * smoothstep(0.82, 1.0, vUp) * (0.35 + vSpike) + vec3(1.4, 0.6, 0.55) * smoothstep(0.78, 0.83, run) * 0.45;
      float edge = 1.0 - abs(dot(bent, normalize(-vSeen)));
      gl_FragColor = vec4(faded(colour, vSeen), clamp(${back ? "0.45" : "0.66"} + edge * 0.3 + smoothstep(0.85, 1.0, vUp) * 0.2, 0.0, 0.95));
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
