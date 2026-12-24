// The land of the effect `mirrormoon`: the sky, the sand or the salt lake with a second sky, the canyon's walls, the thin poles
// of the wood, the beams of moonlight the round mirrors throw, and the sand that flies.
import * as THREE from "three";
import {COMMON_GLSL, MOST_NEAR, TAU} from "./mirrormoon-common.js";
import {buildRandom} from "./song.js";

function buildSkyDome(shared) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: `${COMMON_GLSL} varying vec3 vWay; void main() { gl_FragColor = vec4(skyOf(normalize(vWay), hereNight()), 1.0); }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  return dome;
}

// rings of ground that grow wider away from the middle, so the near sand is fine and the far dunes cost little
function buildDisc(rings, round, reach) {
  const placeList = [], indexList = [];
  for (let r = 0; r <= rings; r += 1) {
    const far = (Math.exp(r / rings * 4.2) - 1) / (Math.exp(4.2) - 1) * reach;
    for (let k = 0; k <= round; k += 1) placeList.push(Math.cos(k / round * TAU) * far, 0, Math.sin(k / round * TAU) * far);
  }
  for (let r = 0; r < rings; r += 1) {
    for (let k = 0; k < round; k += 1) {
      const a = r * (round + 1) + k, b = a + round + 1;
      indexList.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setIndex(indexList);
  return geometry;
}

function buildGround(shared) {
  const ground = new THREE.Mesh(buildDisc(240, 360, 800), new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `${COMMON_GLSL} varying vec3 vAt;
      void main() {
        vec3 at = position; at.y = duneH(at.xz, uShift);
        vAt = at; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `${COMMON_GLSL}
      uniform vec4 uNear[${MOST_NEAR}], uNearWay[${MOST_NEAR}], uColumn;
      uniform int uNears;
      uniform float uCaustic, uSpots;
      varying vec3 vAt;
      void main() {
        Night n = hereNight();
        float dist = distance(cameraPosition, vAt);
        vec3 view = (vAt - cameraPosition) / max(dist, 0.001);
        vec3 colour;
        if (uLake > 0.5) {
          // a thin sheet of water over salt: the second sky, the mirrors standing in it, and the salt's ridges
          vec2 p = vAt.xz;
          float wave = noise2(p * 0.7 + uTime * 0.25) - 0.5, wave2 = noise2(p * 0.7 + 9.0 - uTime * 0.2) - 0.5;
          vec3 way = reflect(view, normalize(vec3(wave * 0.03, 1.0, wave2 * 0.03)));
          colour = skyOf(way, n) * 0.82;
          for (int k = 0; k < ${MOST_NEAR}; k++) {
            if (k >= uNears) break;
            vec3 centre = uNear[k].xyz, face = uNearWay[k].xyz;
            float toward = dot(way, face);
            if (abs(toward) < 0.02) continue;
            float far = dot(centre - vAt, face) / toward;
            if (far < 0.0) continue;
            vec3 hit = vAt + way * far - centre;
            vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), face) + 1e-5), high = cross(face, side);
            float r = length(vec2(dot(hit, side) / uNear[k].w, dot(hit, high) / uNearWay[k].w));
            if (r < 1.12) colour = r > 0.98 ? uKey * 0.3 : skyOf(reflect(way, face), n) * 0.6 + n.hor * 0.08;
          }
          vec2 warped = p * 0.42 + vec2(noise2(p * 0.3), noise2(p * 0.3 + 5.0)) * 1.3;
          vec2 i = floor(warped), f = fract(warped);
          float first = 9.0, second = 9.0;
          for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
            vec2 o = vec2(x, y);
            vec2 point = o + vec2(hash1(i + o), hash1(i + o + 19.7)) - f;
            float d = length(point);
            if (d < first) { second = first; first = d; } else second = min(second, d);
          }
          float ridge = (1.0 - smoothstep(0.02, 0.09, second - first)) * exp(-dist * 0.018);
          colour = mix(colour, n.sand * (uHor * 0.5 + uKey * 0.55), ridge * 0.8);
          colour += rainbow(noise2(p * 0.06) + 0.5) * ridge * uHit * 0.12;
        } else {
          colour = sandAt(vAt, n, dist);
          // the shade each near mirror lays on the sand, and the moonlight it throws there
          for (int k = 0; k < ${MOST_NEAR}; k++) {
            if (k >= uNears) break;
            vec3 centre = uNear[k].xyz, face = uNearWay[k].xyz;
            vec2 from = vAt.xz - centre.xz;
            vec2 flat_ = normalize(face.xz + 1e-5);
            float deep = dot(from, flat_), across = dot(from, vec2(flat_.y, -flat_.x));
            float low = max(centre.y - uNearWay[k].w - vAt.y, 0.0);
            float shade = exp(-pow(across / (uNear[k].w * 1.05 + low * 0.3), 4.0) - pow(deep / (0.35 + low * 0.5), 2.0));
            colour *= 1.0 - 0.55 * shade;
            float throw_ = deep / (uNearWay[k].w * 2.2);
            float light = exp(-pow(across / (uNear[k].w * (0.8 + throw_ * 0.7)), 2.0)) * smoothstep(0.02, 0.22, throw_) * smoothstep(2.1, 0.3, throw_);
            // the glass's colour lies as light on the sand before it
            colour += mix(uMoon * 0.35, uWarm, step(0.35, fract(float(k) * 0.618))) * light * (0.16 + uHit * 0.14);
          }
        }
        // spots of moonlight that run over the sand, one for each note
        if (uSpots > 0.0) {
          vec2 p = vAt.xz * 0.16 + vec2(uBeats * 0.21, -uBeats * 0.13);
          vec2 cell = floor(p), f = fract(p) - 0.5;
          float one = hash1(cell);
          vec2 off = vec2(hash1(cell + 3.0), hash1(cell + 8.0)) - 0.5;
          float d = length((f - off * 0.5) * vec2(1.0, 1.5));
          float on = step(0.45, fract(one * 7.0 + floor(uBeats) * 0.37));
          colour += mix(uMoon, uWarm, step(0.7, one)) * pow(smoothstep(0.24, 0.0, d), 1.5) * on * uSpots * (0.09 + uHit * 0.45) * exp(-dist * 0.012);
        }
        // the faceted moon throws moving light over the land
        if (uCaustic > 0.0) {
          vec2 p = vAt.xz - vec2(0.0, -55.0);
          float far = length(p), at = atan(p.y, p.x);
          float a = abs(sin(at * 9.0 + uBeats * 0.7 + sin(far * 0.11) * 2.0));
          float b = abs(sin(far * 0.33 - uBeats * 1.6 + sin(at * 5.0 - uBeats * 0.4) * 1.5));
          float net = pow(clamp(1.0 - a * b, 0.0, 1.0), 6.0) + pow(clamp(a * b, 0.0, 1.0), 9.0);
          vec3 cast_ = mix(uMoon, uWarm, 0.25 + 0.25 * sin(far * 0.075 - uBeats * 0.5));
          colour += cast_ * net * uCaustic * (0.26 + uHit * 0.3) * exp(-far * 0.008);
        }
        // the light under what hangs low
        if (uColumn.w > 0.0) {
          float far = length(vAt.xz - uColumn.xz) / max(uColumn.y, 1.0);
          colour += uMoon * exp(-far * far * 2.0) * uColumn.w * 0.16;
          colour += uWarm * exp(-pow(fract(far * 2.0 - uBeats * 0.5) - 0.5, 2.0) * 40.0) * exp(-far) * uColumn.w * 0.2;
        }
        colour = mix(colour, uHor * 0.95, 1.0 - exp(-max(dist - 18.0, 0.0) * uHaze));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  ground.frustumCulled = false;
  return ground;
}

// two walls of layered rock that wind, one on each side
function buildCanyon(shared) {
  const group = new THREE.Group();
  const material = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vAt; varying vec3 vNormal_; void main() { vAt = position; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${COMMON_GLSL} varying vec3 vAt, vNormal_;
      void main() {
        float dist = distance(cameraPosition, vAt);
        vec3 n = normalize(vNormal_);
        if (dot(n, cameraPosition - vAt) < 0.0) n = -n;
        float bend = noise2(vAt.zy * 0.09) * 3.0 + noise2(vAt.zy * 0.4) * 0.6;
        float layer = noise2(vec2(vAt.y * 1.1 + bend, 3.0)) * 0.6 + noise2(vec2(vAt.y * 4.0 + bend * 2.0, 8.0)) * 0.4;
        vec3 rock = mix(vec3(0.09, 0.08, 0.1), vec3(0.42, 0.36, 0.36), layer);
        float light = max(dot(n, normalize(vec3(-0.5, 0.55, 0.65))), 0.0);
        vec3 colour = rock * (uKey * light * 1.1 + uHor * 0.45 + uTop * 1.2) + uWarm * rock * pow(noise2(vAt.zy * 0.22 + 4.0), 4.0) * 0.3;
        colour *= 0.8 + 0.3 * noise2(vAt.zy * 1.7);
        colour = mix(colour, uHor * 0.8, 1.0 - exp(-max(dist - 20.0, 0.0) * uHaze));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  for (const side of [-1, 1]) {
    const geometry = new THREE.PlaneGeometry(1, 1, 220, 60);
    const place = geometry.attributes.position;
    for (let k = 0; k < place.count; k += 1) {
      const z = 40 - (place.getX(k) + 0.5) * 190;
      const share = place.getY(k) + 0.5;
      const high = -3 + share * (21 + 5 * Math.sin(z * 0.07 + side) + 2.5 * Math.sin(z * 0.23));
      place.setXYZ(k, canyonSurface(side, z, high), high, z);
    }
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, material));
  }
  return group;
}

// where the canyon's wall stands: its way along z, and how far out it is
export const canyonWall = (side, z, high = 0) => Math.sin(z * 0.035) * 5 + side * (15 + Math.sin(z * 0.11 + side * 2) * 2.5 + Math.max(0, high) * 0.12);

// the rock's own face, with its hollows and ledges
const bumps = (() => {
  const random = buildRandom(51);
  return Array.from({length: 24}, () => [random() * TAU, 0.08 + random() * 0.5, random() * TAU, 0.1 + random() * 0.6]);
})();
export function canyonSurface(side, z, high) {
  const rough = bumps.reduce((sum, [a, f, b, g], k) => sum + Math.sin(z * f + a) * Math.sin(high * g + b) * (k < 6 ? 0.55 : 0.2), 0);
  const share = (high + 3) / (21 + 5 * Math.sin(z * 0.07 + side) + 2.5 * Math.sin(z * 0.23));
  return canyonWall(side, z, high) + side * (rough * 0.6 + share * share * 7);
}

// ---- the beams the round mirrors throw to the sky: the second equalizer ----
function buildBeams(shared, count) {
  const geometry = new THREE.CylinderGeometry(1, 0.22, 1, 20, 1, true).translate(0, 0.5, 0);
  const group = new THREE.Group();
  for (let k = 0; k < count; k += 1) {
    const uniforms = {uColour: {value: new THREE.Color()}, uPower: {value: 0}};
    const beam = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying float vHigh; varying vec3 vNormal_, vView;
        void main() { vHigh = position.y; vNormal_ = normalize(normalMatrix * normal); vec4 seen = modelViewMatrix * vec4(position, 1.0); vView = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
      fragmentShader: `uniform vec3 uColour; uniform float uPower; varying float vHigh; varying vec3 vNormal_, vView;
        void main() {
          float core = pow(abs(dot(normalize(vNormal_), normalize(vView))), 2.0);
          gl_FragColor = vec4(uColour * core * uPower * pow(clamp(1.0 - vHigh, 0.0, 1.0), 1.3), 1.0);
        }`,
    }));
    beam.uniforms = uniforms;
    group.add(beam);
  }
  return group;
}

// ---- sand that flies: the storm, and the grains that rise in threads to the moon that comes down ----
function buildFlyingSand(shared, count) {
  const random = buildRandom(63);
  const geometry = new THREE.BufferGeometry();
  const seed = new Float32Array(count * 4);
  for (let k = 0; k < count; k += 1) seed.set([random(), random(), random(), random()], k * 4);
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  const uniforms = {...shared, uThreads: {value: 0}, uStorm: {value: 0}, uTo: {value: new THREE.Vector4()}};
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${COMMON_GLSL} attribute vec4 aSeed; uniform float uThreads, uStorm; uniform vec4 uTo; varying vec3 vColour;
      void main() {
        vec3 at; float size; float shine;
        if (uThreads > 0.0) {
          float thread = floor(aSeed.x * 90.0);
          float angle = hash1(vec2(thread, 1.0)) * 6.2831853, far = 3.0 + hash1(vec2(thread, 2.0)) * uTo.w * 2.2;
          vec2 foot = uTo.xz + vec2(cos(angle), sin(angle)) * far;
          float share = fract(aSeed.y + uTime * (0.22 + 0.1 * hash1(vec2(thread, 3.0))));
          vec3 from = vec3(foot.x, duneH(foot, uShift), foot.y);
          vec3 to = uTo.xyz + vec3(cos(angle) * uTo.w * 0.5, -uTo.w * 0.8, sin(angle) * uTo.w * 0.5);
          at = mix(from, to, share);
          at.xz += vec2(cos(angle + share * 6.0), sin(angle + share * 6.0)) * sin(share * 3.14159) * 2.0 + (aSeed.zw - 0.5) * 0.3;
          at.y = mix(from.y, to.y, share * share);
          size = 0.06 + aSeed.z * 0.07; shine = uThreads * (0.3 + uHit * 0.5) * smoothstep(0.0, 0.1, share) * smoothstep(1.0, 0.7, share);
          vColour = mix(uSand, uMoon, share * share) * shine * 0.55;
        } else {
          vec3 box = vec3(70.0, 9.0, 70.0);
          vec3 p = aSeed.xyz * box + vec3(uTime * (9.0 + 8.0 * aSeed.w), 0.0, uTime * 2.0);
          at = mod(p, box) - vec3(35.0, 0.0, 45.0);
          at.y = pow(aSeed.y, 2.0) * 9.0 + sin(at.x * 0.2 + uTime * 2.0 + aSeed.z * 6.0) * 0.6 + duneH(at.xz, uShift);
          size = 0.05 + aSeed.z * 0.08;
          vColour = mix(uSand, uWarm, step(0.93, aSeed.w) * (0.5 + uHit)) * uStorm * (0.35 + 0.5 * uHit + step(0.985, aSeed.w) * 2.0);
        }
        vec4 seen = viewMatrix * vec4(at, 1.0);
        if (-seen.z < 2.5) vColour *= 0.0;
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(size * 900.0 * projectionMatrix[1][1] / max(-seen.z, 0.5), 1.0, 14.0);
      }`,
    fragmentShader: `varying vec3 vColour; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vColour * smoothstep(1.0, 0.2, d), 1.0); }`,
  }));
  points.frustumCulled = false;
  points.uniforms = uniforms;
  return points;
}

export function buildWorld(shared) {
  return {sky: buildSkyDome(shared), ground: buildGround(shared), canyon: buildCanyon(shared), beams: buildBeams(shared, 14), sand: buildFlyingSand(shared, 9000)};
}
