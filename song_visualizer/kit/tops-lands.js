// The lands the tops run over: each its light and sky, one ground that answers their feet with spirals, and what closes it at the horizon.
import * as THREE from "three";
import {buildCanvasTexture, buildGlow, mesh, NOISE_GLSL, TAU} from "./tops-common.js";
import {buildRandom} from "./song.js";

export const LAND_NAMES = ["bench", "salt", "lake", "arena", "table", "snow", "shell"];

// sky: top, mid, low, cloud; sun colour and way; key and fill light
export const LANDS = {
  bench: {top: 0x2c5a8c, mid: 0xf0a860, low: 0x5a3018, cloud: 0xffd8a0, cover: 0.5, sun: 0xffc870, sunDir: [-0.5, 0.22, -0.85], key: 0xffd4a0, keyPower: 2.8, keyDir: [-0.55, 0.62, 0.55], fill: 0x5090ff, fillPower: 1.5, hemi: 0.75, fog: 0xc88858},
  salt: {top: 0x2858b0, mid: 0xff9878, low: 0x704060, cloud: 0xffc0a0, cover: 0.42, sun: 0xffe0a0, sunDir: [-0.35, 0.1, -0.9], key: 0xffc090, keyPower: 3.0, keyDir: [-0.8, 0.36, 0.35], fill: 0x60a0ff, fillPower: 1.6, hemi: 0.7, fog: 0xe89888},
  lake: {top: 0x101c58, mid: 0x9048a8, low: 0x20104a, cloud: 0xff80b0, cover: 0.46, sun: 0xff90a0, sunDir: [0.2, 0.08, -1], key: 0xffb0c0, keyPower: 2.4, keyDir: [0.5, 0.5, 0.6], fill: 0x30e0d0, fillPower: 2.2, hemi: 0.7, fog: 0x584090},
  arena: {top: 0x2070a8, mid: 0xf8d090, low: 0x604028, cloud: 0xfff0d0, cover: 0.55, sun: 0xfff0b0, sunDir: [0.5, 0.3, -0.8], key: 0xfff0d0, keyPower: 3.0, keyDir: [0.6, 0.65, 0.45], fill: 0x8060ff, fillPower: 1.4, hemi: 0.7, fog: 0xd0a878},
  table: {top: 0x2a1438, mid: 0x6a2c48, low: 0x200c18, cloud: 0x8a3a50, cover: 0.3, sun: 0x000000, sunDir: [0, 0.4, -1], key: 0xffd898, keyPower: 3.4, keyDir: [-0.15, 0.95, 0.3], fill: 0x4070d0, fillPower: 1.3, hemi: 0.55, fog: 0x401c30},
  snow: {top: 0x081840, mid: 0x1c5070, low: 0x0c2038, cloud: 0x2a6080, cover: 0.2, sun: 0x90c0e0, sunDir: [-0.6, 0.35, -0.7], key: 0xb8d8ff, keyPower: 2.0, keyDir: [-0.6, 0.6, 0.5], fill: 0x30ff90, fillPower: 1.7, hemi: 0.9, fog: 0x1c4860, stars: 0.55, aurora: 1},
  shell: {top: 0x50204c, mid: 0x985068, low: 0x281028, cloud: 0xc08090, cover: 0.1, sun: 0x000000, sunDir: [0.25, 0.18, -1], key: 0xffd0a8, keyPower: 2.1, keyDir: [0.5, 0.6, 0.45], fill: 0x40b0ff, fillPower: 1.8, hemi: 0.4, fog: 0x70344c, shell: 1},
};

export const MOST_SPOTS = 8;

// ---- the ground ----

const HEIGHT_GLSL = `
  uniform int uLand; uniform float uTime; uniform vec4 uSpot[${MOST_SPOTS}]; uniform int uSpots;
  ${NOISE_GLSL}
  // what the feet have drawn: x the groove itself, y the rose of fine grooves round it, z which way round
  vec3 drawn(vec2 p) {
    vec3 found = vec3(0.0);
    for (int k = 0; k < ${MOST_SPOTS}; k++) {
      if (k >= uSpots) break;
      vec4 spot = uSpot[k];
      vec2 away = p - spot.xy;
      float far = length(away), a = spot.z, turned = spot.w;
      float reach = a * turned;
      if (far > reach + 6.0 || turned <= 0.0) continue;
      float angle = atan(away.y, away.x + 1e-5);
      float round_ = floor((far / a - angle) / 6.2831853 + 0.5);
      float theta = angle + 6.2831853 * round_;
      if (theta >= 0.0 && theta <= turned) {
        float off = abs(far - a * theta);
        // the groove's young end fades out, so it never stops at a straight edge
        float old = clamp((turned - theta) / 2.5, 0.0, 1.0);
        found.x = max(found.x, exp(-off * off * 2.2) * old);
        found.x = max(found.x, exp(-(off - 1.5) * (off - 1.5) * 9.0) * 0.4 * old);
        found.z = theta;
      }
      float inside = smoothstep(reach + 4.0, reach - 1.0, far) * smoothstep(0.3, 2.5, far);
      float rose = 0.5 + 0.5 * sin(angle * (5.0 + float(k)) + far * 1.25 * (mod(float(k), 2.0) * 2.0 - 1.0));
      found.y = max(found.y, rose * rose * rose * inside);
    }
    return found;
  }
  float lie(vec2 p) {
    float far = length(p);
    float outer = smoothstep(26.0, 80.0, far);
    if (uLand == 0) return 0.0;
    if (uLand == 1) return outer * (cloud2(p * 0.05) - 0.4) * 3.0;
    if (uLand == 2) return sin(far * 1.3 - uTime * 3.0) * 0.05 * exp(-far * 0.03);
    if (uLand == 3) return 0.0;
    if (uLand == 4) return 0.0;
    if (uLand == 5) return (cloud2(p * 0.07) - 0.45) * (1.0 + outer * 5.0) * 1.6;
    return (0.5 + 0.5 * sin(far * 0.55 - atan(p.y, p.x + 1e-5) * 3.0)) * (0.3 + outer * 3.5);
  }
  float relief(vec2 p) {
    vec3 mark = drawn(p);
    float depth = uLand == 2 ? 0.28 : uLand == 4 ? 0.04 : uLand == 3 ? 0.08 : uLand == 0 ? 0.14 : 0.4;
    return lie(p) - mark.x * depth + mark.y * depth * 0.55;
  }
`;

export function buildGround() {
  const colour = () => ({value: new THREE.Color()});
  const uniforms = {uLand: {value: 0}, uTime: {value: 0}, uSpot: {value: Array.from({length: MOST_SPOTS}, () => new THREE.Vector4())}, uSpots: {value: 0},
    uShade: {value: Array.from({length: MOST_SPOTS}, () => new THREE.Vector4())}, uShades: {value: 0}, uKey: colour(), uKeyDir: {value: new THREE.Vector3(0, 1, 0)},
    uFill: colour(), uFog: colour(), uTop: colour(), uMid: colour(), uDyed: {value: 0}, uBeat: {value: 0}, uAurora: {value: 0}, uLamp: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: `${HEIGHT_GLSL}
      varying vec3 vPlace;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        world.y += relief(world.xz);
        vPlace = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `${HEIGHT_GLSL}
      uniform vec4 uShade[${MOST_SPOTS}]; uniform int uShades; uniform vec3 uKey, uKeyDir, uFill, uFog, uTop, uMid;
      uniform float uDyed, uBeat, uAurora, uLamp; varying vec3 vPlace;
      vec2 cells(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        float first = 9.0, second = 9.0, name = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y));
          vec2 one = g + vec2(chance2(i + g), chance2(i + g + 17.3)) * 0.85 - f;
          float d = dot(one, one);
          if (d < first) { second = first; first = d; name = chance2(i + g + 5.1); } else if (d < second) second = d;
        }
        return vec2(sqrt(second) - sqrt(first), name);
      }
      void main() {
        vec2 p = vPlace.xz;
        float seen = length(cameraPosition - vPlace);
        float near_ = 1.0 - smoothstep(30.0, 110.0, seen);
        float e = 0.09 + seen * 0.0015;
        float here = relief(p);
        vec3 n = normalize(vec3(here - relief(p + vec2(e, 0.0)), e, here - relief(p + vec2(0.0, e))));
        vec3 mark = drawn(p);
        float far = length(p), angle = atan(p.y, p.x + 1e-5);
        vec3 base = vec3(0.5), cut = vec3(0.7), glint = vec3(0.0);
        float gloss = 24.0, shine = 0.15, alpha = 1.0;
        if (uLand == 0) {
          // boards of a bench as large as a land, each its own tone, with knots and the scratches of work
          vec2 b = vec2(p.x * 0.11 + 0.37, p.y * 0.022);
          float plank = floor(b.x);
          float tone = chance2(vec2(plank, floor(b.y + chance2(vec2(plank, 2.0)))));
          float grain = cloud2(vec2(p.x * 1.6 + plank * 7.0 + cloud2(p * vec2(0.25, 0.04)) * 7.0, p.y * 0.06));
          float line = 0.5 + 0.5 * sin(grain * 38.0);
          base = mix(vec3(0.2, 0.082, 0.03), vec3(0.4, 0.2, 0.08), tone * 0.75 + grain * 0.35) * (1.0 - line * line * 0.3 * near_);
          base *= mix(0.45, 1.0, smoothstep(0.0, 0.02, min(fract(b.x), 1.0 - fract(b.x))));
          base *= 0.85 + 0.3 * cloud2(p * 0.13);
          cut = vec3(0.86, 0.62, 0.34); gloss = 40.0; shine = 0.22;
        } else if (uLand == 1) {
          vec2 crack = cells(p * 0.22 + cloud2(p * 0.3) * 0.35);
          base = mix(vec3(0.74, 0.62, 0.6), vec3(0.92, 0.82, 0.74), cloud2(p * 0.08)) * (0.88 + crack.y * 0.14);
          base *= 1.0 - (1.0 - smoothstep(0.015, 0.09, crack.x)) * 0.32 * near_;
          cut = vec3(0.86, 0.4, 0.34); gloss = 12.0; shine = 0.08;
        } else if (uLand == 2) {
          base = vec3(0.015, 0.012, 0.05); cut = vec3(0.1, 0.06, 0.22); gloss = 220.0; shine = 1.4; alpha = 0.7;
          n = normalize(n + vec3(noise2(p * 0.8 + uTime * 0.5) - 0.5, 0.0, noise2(p * 0.8 - uTime * 0.4 + 9.0) - 0.5) * 0.06 * near_);
        } else if (uLand == 3) {
          // flags laid in rings, no two alike
          float ring = floor(sqrt(far) * 2.1);
          float count = 5.0 + ring * 3.0;
          float at = angle / 6.2831853 * count + chance2(vec2(ring, 1.0)) * 7.0;
          vec2 flag = vec2(floor(at), ring);
          float edge = min(min(fract(at), 1.0 - fract(at)) * far * 6.2831853 / count, min(fract(sqrt(far) * 2.1), 1.0 - fract(sqrt(far) * 2.1)) * sqrt(far) * 0.95);
          base = mix(vec3(0.34, 0.27, 0.21), vec3(0.6, 0.47, 0.32), chance2(mod(flag, vec2(count, 1000.0)))) * (0.75 + 0.5 * cloud2(p * 0.7));
          base *= mix(0.45, 1.0, smoothstep(0.02, 0.16, edge));
          base = mix(base, vec3(0.62, 0.2, 0.12), smoothstep(0.35, 0.0, abs(far - 17.0)) * 0.8);
          cut = vec3(0.95, 0.9, 0.75); gloss = 18.0; shine = 0.1;
        } else if (uLand == 4) {
          float fibre = cloud2(p * vec2(5.0, 1.6)) - 0.5;
          base = vec3(0.012, 0.16, 0.085) * (0.85 + 0.3 * cloud2(p * 0.09) + fibre * 0.35 * near_);
          base = mix(base, vec3(0.55, 0.36, 0.1), smoothstep(0.22, 0.0, abs(far - 30.0)) + smoothstep(0.12, 0.0, abs(far - 31.2)));
          base = mix(base, vec3(0.16, 0.06, 0.03), smoothstep(36.0, 36.5, far));
          cut = vec3(0.12, 0.45, 0.24); gloss = 8.0; shine = 0.05;
        } else if (uLand == 5) {
          base = mix(vec3(0.42, 0.55, 0.75), vec3(0.7, 0.8, 0.92), cloud2(p * 0.12));
          cut = vec3(0.24, 0.3, 0.8); gloss = 30.0; shine = 0.25;
          vec2 cell = floor(p * 3.0);
          glint = vec3(step(0.992, chance2(cell)) * max(0.0, sin(uTime * 4.0 + chance2(cell + 3.0) * 30.0))) * near_ * near_ * 0.9;
        } else {
          // the floor is the same wall: one wide winding of mother of pearl
          float wind = fract(log(far + 4.0) * 3.2 - angle / 6.2831853);
          float swell = sin(3.14159265 * wind);
          base = mix(vec3(0.15, 0.05, 0.11), vec3(0.6, 0.38, 0.36), swell * (0.75 + 0.35 * cloud2(p * 0.15))) + rainbow(wind * 0.8 + angle * 0.318 + seen * 0.008) * 0.09 * swell;
          cut = vec3(0.05, 0.28, 0.36); gloss = 30.0; shine = 0.1;
        }
        vec3 trace = mix(cut, rainbow(mark.z * 0.07 - uTime * 0.12), uDyed * 0.8);
        base = mix(base, trace, clamp(mark.x * 0.9 + mark.y * 0.25, 0.0, 1.0));
        float shade = 1.0;
        for (int k = 0; k < ${MOST_SPOTS}; k++) {
          if (k >= uShades) break;
          vec4 one = uShade[k];                                         // x, z, radius, how high its foot is
          vec2 lean = -uKeyDir.xz / max(uKeyDir.y, 0.3) * one.z * 0.55;
          float cast_ = length(p - one.xy - lean) / max(one.z * 1.05, 0.1), foot = length(p - one.xy) / max(one.z * 0.45, 0.1);
          float weak = exp(-one.w * 0.25);
          shade *= 1.0 - (smoothstep(1.3, 0.35, cast_) * 0.55 + exp(-foot * foot) * 0.5) * weak;
        }
        vec3 view = normalize(cameraPosition - vPlace);
        float lambert = max(dot(n, uKeyDir), 0.0);
        vec3 light = uKey * lambert * 0.95 * shade + mix(uTop, uMid, 0.5) * 0.55 * (0.6 + 0.4 * n.y) * (0.5 + 0.5 * shade) + uFill * max(dot(n, vec3(-uKeyDir.x, 0.35, -uKeyDir.z)), 0.0) * 0.28;
        vec3 colour = base * light;
        float spec = pow(max(dot(n, normalize(uKeyDir + view)), 0.0), gloss);
        colour += uKey * spec * shine * shade;
        if (uLand == 2) {
          vec3 r = reflect(-view, n);
          float mirror = 0.12 + 0.88 * pow(clamp(1.0 - view.y, 0.0, 1.0), 3.0);
          colour += mix(uMid, uTop, smoothstep(0.0, 0.5, r.y)) * mirror * 0.9;
          alpha = mix(0.62, 1.0, mirror);
          colour += rainbow(mark.z * 0.05 + uTime * 0.05) * mark.x * 0.35;
        }
        if (uLand == 5) colour += vec3(0.05, 0.5, 0.25) * uAurora * (0.04 + 0.05 * uBeat) + trace * mark.x * (0.25 + 0.3 * uBeat);
        colour += glint + trace * mark.x * uDyed * (0.12 + 0.28 * uBeat);
        if (uLamp > 0.0) colour *= mix(1.0, 0.3 + 1.0 * exp(-far * far / 900.0), uLamp);
        float fog = smoothstep(70.0, uLand == 6 ? 150.0 : 210.0, seen);
        if (uLand == 4) fog *= 0.6;
        gl_FragColor = vec4(mix(colour, uFog, fog), mix(alpha, 1.0, fog));
      }`,
  });
  const geometry = new THREE.PlaneGeometry(520, 520, 2, 2);
  // fine where the tops run, coarse far out
  const fine = new THREE.PlaneGeometry(2, 2, 340, 340);
  const spot = fine.attributes.position;
  const bend = (value) => Math.sign(value) * (Math.abs(value) * 0.18 + Math.pow(Math.abs(value), 3) * 0.82) * 260;
  for (let k = 0; k < spot.count; k += 1) spot.setXY(k, bend(spot.getX(k)), bend(spot.getY(k)));
  geometry.dispose();
  fine.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(fine, material);
  ground.frustumCulled = false;
  ground.uniforms = uniforms;
  return ground;
}

// ---- shavings: curled ribbons ----

export function buildCurlGeometry({turns = 2.3, wide = 0.42, rise = 1, taper = 0.55} = {}) {
  const steps = 90;
  const placeList = [], colourList = [], indexList = [];
  for (let n = 0; n <= steps; n += 1) {
    const share = n / steps;
    const angle = share * TAU * turns, radius = 1 - share * taper;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius, y = share * rise;
    for (const [side, tone] of [[0, 0.55], [0.5, 1.0], [1, 0.72]]) {
      placeList.push(x * (1 + (side - 0.5) * 0.06), y + side * wide * (1 - share * 0.4), z * (1 + (side - 0.5) * 0.06));
      const light = tone * (0.45 + share * 0.75) * (0.8 + 0.2 * Math.sin(angle + 1));
      colourList.push(light, light, light);
    }
    if (!n) continue;
    const at = n * 3;
    for (const k of [0, 1]) indexList.push(at - 3 + k, at + k, at - 2 + k, at - 2 + k, at + k, at + 1 + k);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colourList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  return geometry;
}

// Many curls: `set(index, x, y, z, size, high, turnX, turnY, turnZ, colour)`
export function buildCurls(most, {glows = false, geometry = buildCurlGeometry()} = {}) {
  const material = glows ? new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide})
    : new THREE.MeshStandardMaterial({vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, emissive: 0x2a1204});
  const curls = new THREE.InstancedMesh(geometry, material, most);
  curls.frustumCulled = false;
  const dummy = new THREE.Object3D();
  curls.set = (index, x, y, z, size, high, turnX, turnY, turnZ, colour) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(turnX, turnY, turnZ);
    dummy.scale.set(size, high, size);
    dummy.updateMatrix();
    curls.setMatrixAt(index, dummy.matrix);
    curls.setColorAt(index, colour);
  };
  curls.finish = (count = most) => {
    curls.count = count;
    curls.instanceMatrix.needsUpdate = true;
    if (curls.instanceColor) curls.instanceColor.needsUpdate = true;
  };
  return curls;
}

// ---- what closes each land ----

const standard = (settings) => new THREE.MeshStandardMaterial(settings);

// A ring of hills or mountains: rough ridges, lit from one side
function buildRidge(radius, high, colourLow, colourHigh, seed, {depth = 26, fog = true} = {}) {
  const random = buildRandom(seed);
  const around = 260, up = 9;
  const phaseList = Array.from({length: 6}, () => random() * TAU);
  const geometry = new THREE.CylinderGeometry(1, 1, 1, around, up, true);
  const spot = geometry.attributes.position;
  const colourList = new Float32Array(spot.count * 3);
  const low = new THREE.Color(colourLow), top = new THREE.Color(colourHigh), colour = new THREE.Color();
  for (let k = 0; k < spot.count; k += 1) {
    const angle = Math.atan2(spot.getX(k), spot.getZ(k)), share = spot.getY(k) + 0.5;
    const crest = 0.35 + 0.65 * Math.abs(Math.sin(angle * 4 + phaseList[0]) * 0.5 + Math.sin(angle * 9 + phaseList[1]) * 0.3 + Math.sin(angle * 21 + phaseList[2]) * 0.2);
    const rough = Math.sin(angle * 47 + share * 9 + phaseList[3]) * Math.sin(angle * 29 - share * 13 + phaseList[4]);
    const out = radius + (share - 0.3) * depth + rough * 5 * (1 - share * 0.5);
    const y = share * high * crest + rough * high * 0.05 - 2;
    spot.setXYZ(k, Math.sin(angle) * out, y, Math.cos(angle) * out);
    colour.copy(low).lerp(top, Math.min(1, Math.max(0, share * crest * 1.3 + rough * 0.15)));
    colourList.set([colour.r, colour.g, colour.b], k * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colourList, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, standard({vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide, fog}));
}

const lathe = (points, sides = 32) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), sides);

const paintGrain = (pen, width, height, random) => {
  pen.fillStyle = "#8a5428";
  pen.fillRect(0, 0, width, height);
  for (let line = 0; line < 160; line += 1) {
    pen.strokeStyle = random() < 0.6 ? `rgba(50,22,6,${0.15 + random() * 0.4})` : `rgba(220,160,90,${0.1 + random() * 0.3})`;
    pen.lineWidth = 1 + random() * 5;
    const y = random() * height;
    pen.beginPath();
    for (let x = 0; x <= width; x += 16) pen.lineTo(x, y + Math.sin(x * TAU * 2 / width + line) * 8);
    pen.stroke();
  }
};

// The workbench: turned things as high as towers, and the shavings of long work
function buildBenchThings(random) {
  const group = new THREE.Group();
  const grain = buildCanvasTexture(512, 512, paintGrain);
  const wood = new THREE.MeshPhysicalMaterial({map: grain, roughness: 0.4, clearcoat: 0.5});
  const paintedList = [0x1c6a70, 0xa83020, 0xd89028, 0x284890].map((colour) => new THREE.MeshPhysicalMaterial({color: colour, roughness: 0.25, clearcoat: 1}));
  const brass = standard({color: 0xd8a850, metalness: 1, roughness: 0.3});
  const bobbin = lathe([[0, 0], [1, 0], [1, 0.12], [0.45, 0.2], [0.42, 0.8], [1, 0.88], [1, 1], [0.2, 1.02], [0, 1.02]]);
  const jar = lathe([[0, 0], [0.75, 0], [0.9, 0.15], [0.92, 0.65], [0.7, 0.8], [0.4, 0.85], [0.42, 0.98], [0, 0.99]]);
  for (let k = 0; k < 26; k += 1) {
    const angle = k / 26 * TAU + random() * 0.2, far = 52 + random() * 30, size = 4 + random() * 6;
    const thing = mesh(k % 3 === 2 ? jar : bobbin, k % 4 === 1 ? paintedList[k % 3] : wood, Math.sin(angle) * far, -0.1, Math.cos(angle) * far);
    thing.scale.set(size * 0.8, size * (1 + random()), size * 0.8);
    group.add(thing);
    const ring = mesh(new THREE.TorusGeometry(size * 0.79, size * 0.04, 8, 40).rotateX(Math.PI / 2), brass, thing.position.x, thing.scale.y * (k % 3 === 2 ? 0.66 : 0.9), thing.position.z);
    group.add(ring);
  }
  const curls = buildCurls(90);
  const pale = new THREE.Color();
  for (let k = 0; k < 90; k += 1) {
    const angle = random() * TAU, far = 29 + random() * 26, size = 0.8 + random() * 2.2;
    curls.set(k, Math.sin(angle) * far, size * 0.7, Math.cos(angle) * far, size, size * 1.2, 1.57 * (random() < 0.6 ? 1 : 0.2), random() * TAU, random() * 0.4,
      pale.setRGB(0.9, 0.6 + random() * 0.12, 0.3 + random() * 0.1));
  }
  curls.finish();
  group.add(curls);
  group.add(buildRidge(150, 34, 0x3a1c10, 0x9a5830, 5));
  return group;
}

// The salt desert: clusters of crystals, and far mountains
function buildSaltThings(random) {
  const group = new THREE.Group();
  const crystal = new THREE.MeshStandardMaterial({color: 0xffd8d0, roughness: 0.48, metalness: 0.1, flatShading: true, emissive: 0x401820, envMapIntensity: 0.6});
  const shape = lathe([[0, 0], [0.34, 0.05], [0.28, 0.8], [0, 1]], 6);
  for (let cluster = 0; cluster < 22; cluster += 1) {
    const angle = cluster / 22 * TAU + random() * 0.3, far = 34 + random() * 40;
    for (let k = 0; k < 6; k += 1) {
      const one = mesh(shape, crystal, Math.sin(angle) * far + (random() - 0.5) * 5, -0.3, Math.cos(angle) * far + (random() - 0.5) * 5);
      const size = 2 + random() * 6;
      one.scale.set(size * 0.55, size, size * 0.55);
      one.rotation.set((random() - 0.5) * 0.9, random() * 3, (random() - 0.5) * 0.9);
      group.add(one);
    }
  }
  group.add(buildRidge(150, 40, 0x703858, 0xffa888, 9));
  group.add(buildRidge(105, 9, 0xb88098, 0xffd8c8, 11, {depth: 14}));
  return group;
}

// The black lake: dark mountains all round and lanterns that float
function buildLakeThings(random) {
  const group = new THREE.Group();
  const far = buildRidge(140, 46, 0x140a38, 0x7048a0, 21);
  const under = far.clone();
  under.scale.y = -0.7;
  group.add(far, under, buildRidge(100, 14, 0x0c0828, 0x30206a, 23, {depth: 14}));
  const paper = [0xffa040, 0xff5090, 0x50e0d0].map((colour) => new THREE.MeshBasicMaterial({color: colour}));
  const shape = lathe([[0, 0], [0.5, 0.05], [0.75, 0.45], [0.55, 0.9], [0, 0.95]], 12);
  for (let k = 0; k < 34; k += 1) {
    const angle = random() * TAU, away = 27 + random() * 55;
    const lantern = mesh(shape, paper[k % 3], Math.sin(angle) * away, 0.05, Math.cos(angle) * away);
    lantern.scale.setScalar(0.6 + random() * 0.6);
    const glow = buildGlow(paper[k % 3].color, 4.5, 0.5);
    glow.position.set(lantern.position.x, 0.6, lantern.position.z);
    group.add(lantern, glow);
  }
  return group;
}

// The arena: steps of stone round it, posts with bowls of fire, and hills behind
function buildArenaThings(random) {
  const group = new THREE.Group();
  const stone = standard({color: 0xb08860, roughness: 0.92, flatShading: true});
  const steps = [[34, 0], [34, 2.6], [37, 2.6], [37, 5], [40, 5], [40, 7.4], [43, 7.4], [43, 10], [46, 10], [47, 0]];
  const wall = lathe(steps, 140);
  const spot = wall.attributes.position;
  for (let k = 0; k < spot.count; k += 1) spot.setY(k, spot.getY(k) * (1 + 0.05 * Math.sin(Math.atan2(spot.getX(k), spot.getZ(k)) * 37)));
  wall.computeVertexNormals();
  group.add(new THREE.Mesh(wall, stone));
  const post = lathe([[0, 0], [1.1, 0], [0.7, 0.6], [0.55, 6], [0.8, 6.5], [1.5, 7.3], [1.35, 7.5], [0, 7]], 16);
  const flame = [];
  for (let k = 0; k < 14; k += 1) {
    const angle = k / 14 * TAU + 0.11, x = Math.sin(angle) * 33, z = Math.cos(angle) * 33;
    group.add(mesh(post, stone, x, 0, z));
    const glow = buildGlow(0xff8028, 5, 0.9);
    glow.position.set(x, 8.2, z);
    group.add(glow);
    flame.push(glow);
  }
  // cloth banners in the colours of the tops, hung over the steps
  const cloth = [0xb02818, 0x1c6a70, 0xd89028, 0x382878].map((colour) => standard({color: colour, roughness: 0.8, side: THREE.DoubleSide}));
  for (let k = 0; k < 28; k += 1) {
    const angle = (k + random() * 0.4) / 28 * TAU;
    const banner = new THREE.PlaneGeometry(3.2, 7, 8, 8);
    const p = banner.attributes.position;
    for (let n = 0; n < p.count; n += 1) {
      p.setZ(n, Math.sin(p.getX(n) * 3 + k) * 0.35 * (0.5 - p.getY(n) / 7));
      if (p.getY(n) < -3.4) p.setY(n, -3.5 - Math.abs(p.getX(n)) * -0.6);
    }
    banner.computeVertexNormals();
    const one = mesh(banner, cloth[k % 4], Math.sin(angle) * 42, 12.5, Math.cos(angle) * 42);
    one.rotation.y = angle + Math.PI;
    group.add(one);
  }
  group.add(buildRidge(140, 30, 0x805038, 0xe0b080, 31));
  group.beat = (hit) => flame.forEach((one, k) => one.scale.setScalar(4 + hit * (3 + (k % 3))));
  return group;
}

// The table of green cloth: a fringed lamp over it, folds of curtain round the room, dice-free and quiet
function buildTableThings(random) {
  const group = new THREE.Group();
  const curtain = new THREE.CylinderGeometry(78, 78, 90, 360, 6, true);
  const spot = curtain.attributes.position;
  for (let k = 0; k < spot.count; k += 1) {
    const angle = Math.atan2(spot.getX(k), spot.getZ(k));
    const out = 78 + Math.sin(angle * 64 + Math.sin(angle * 7) * 2) * 2.2 + Math.sin(angle * 23) * 1.2;
    spot.setXYZ(k, Math.sin(angle) * out, spot.getY(k) + 38, Math.cos(angle) * out);
  }
  curtain.computeVertexNormals();
  group.add(new THREE.Mesh(curtain, standard({color: 0x6a1830, roughness: 0.75, side: THREE.BackSide, emissive: 0x14040a})));
  const brass = standard({color: 0xd8a850, metalness: 1, roughness: 0.25});
  const shade = new THREE.MeshPhysicalMaterial({color: 0x0c5a48, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide, emissive: 0x063028});
  const lamp = new THREE.Group();
  lamp.add(mesh(lathe([[11, 0], [10.4, 0.8], [8, 3.4], [4, 5.4], [1.2, 6]], 64), shade), mesh(new THREE.TorusGeometry(11, 0.25, 10, 100).rotateX(Math.PI / 2), brass),
    mesh(new THREE.CylinderGeometry(0.3, 0.3, 40, 12), brass, 0, 26, 0));
  const fringe = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.09, 1.3, 3, 6), standard({color: 0xf0c068, roughness: 0.5, emissive: 0x6a4008}), 120);
  const dummy = new THREE.Object3D();
  for (let k = 0; k < 120; k += 1) {
    const angle = k / 120 * TAU;
    dummy.position.set(Math.sin(angle) * 11, -1, Math.cos(angle) * 11);
    dummy.updateMatrix();
    fringe.setMatrixAt(k, dummy.matrix);
  }
  lamp.add(fringe);
  const bulb = buildGlow(0xffd080, 12, 0.85);
  bulb.position.y = 1.2;
  lamp.add(bulb);
  lamp.position.set(0, 25, -4);
  group.add(lamp);
  for (let k = 0; k < 40; k += 1) {
    const angle = random() * TAU, far = 45 + random() * 28;
    const glow = buildGlow([0xffb050, 0xff6080, 0x60c0ff][k % 3], 2 + random() * 4, 0.55);
    glow.position.set(Math.sin(angle) * far, 4 + random() * 26, Math.cos(angle) * far);
    group.add(glow);
  }
  return group;
}

// The snow field: firs heavy with snow, and white mountains
function buildSnowThings(random) {
  const group = new THREE.Group();
  const needle = standard({color: 0x16483c, roughness: 0.9, flatShading: true});
  const snow = standard({color: 0xc8dcf4, roughness: 0.8, flatShading: true});
  const ragged = (radius, high) => {
    const geometry = new THREE.ConeGeometry(radius, high, 18, 3, true);
    const p = geometry.attributes.position;
    for (let n = 0; n < p.count; n += 1) {
      const angle = Math.atan2(p.getX(n), p.getZ(n)), jag = 1 + 0.28 * Math.sin(angle * 9) * (p.getY(n) < 0 ? 1 : 0.3);
      p.setXYZ(n, p.getX(n) * jag, p.getY(n) - 0.15 * Math.abs(Math.sin(angle * 9)) * radius, p.getZ(n) * jag);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const skirt = ragged(1, 1), cap = ragged(0.62, 0.5);
  for (let k = 0; k < 110; k += 1) {
    const angle = random() * TAU, far = 38 + random() * 55, size = 3 + random() * 6;
    const x = Math.sin(angle) * far, z = Math.cos(angle) * far;
    for (let floor = 0; floor < 4; floor += 1) {
      const wide = size * (0.55 - floor * 0.11);
      const one = mesh(skirt, needle, x, size * (0.35 + floor * 0.32), z);
      one.scale.set(wide, size * 0.6, wide);
      const white = mesh(cap, snow, x, size * (0.35 + floor * 0.32) + size * 0.17, z);
      white.scale.set(wide, size * 0.6, wide);
      group.add(one, white);
    }
  }
  group.add(buildRidge(160, 52, 0x183868, 0xd0e8ff, 41));
  return group;
}

// Inside the shell: nothing closes it but its own wall (the sky draws that); lying pearls
function buildShellThings(random) {
  const group = new THREE.Group();
  const nacre = new THREE.MeshPhysicalMaterial({color: 0xc89098, roughness: 0.2, metalness: 0.5, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.5, envMapIntensity: 0.7});
  const pearl = new THREE.SphereGeometry(1, 40, 28);
  for (let k = 0; k < 24; k += 1) {
    const angle = random() * TAU, far = 31 + random() * 24, size = 0.6 + random() * 2.2;
    const one = mesh(pearl, nacre, Math.sin(angle) * far, size * 0.8, Math.cos(angle) * far);
    one.scale.setScalar(size);
    group.add(one);
  }
  return group;
}

export function buildThings(random) {
  const made = {bench: buildBenchThings(random), salt: buildSaltThings(random), lake: buildLakeThings(random), arena: buildArenaThings(random),
    table: buildTableThings(random), snow: buildSnowThings(random), shell: buildShellThings(random)};
  return made;
}
