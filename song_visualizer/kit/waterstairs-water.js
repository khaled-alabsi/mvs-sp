// The water treads of `waterstairs`: slabs of standing water, a hand thick, with a bent edge, small waves, light nets, rings and footprints.
// The water is drawn in three passes that do not care about order, so ten flights are seen through one another:
// `offset` bends what lies behind, `tint` colours it by multiplying, `shine` adds the mirrored sky, the edges, the nets and the rings.
import * as THREE from "three";
import {NOISE, SKY} from "./waterstairs-glsl.js";

export const WIDE = 2.6, THICK = 0.19, DEEP = 0.74;

function buildSlabGeometry() {
  const geometry = new THREE.BoxGeometry(WIDE, THICK, DEEP, 30, 5, 12);
  const position = geometry.attributes.position, normal = geometry.attributes.normal;
  const radius = THICK * 0.48;
  const inner = new THREE.Vector3(WIDE / 2 - radius, THICK / 2 - radius, DEEP / 2 - radius);
  const point = new THREE.Vector3(), core = new THREE.Vector3(), out = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index);
    core.copy(point).clamp(inner.clone().negate(), inner);
    out.copy(point).sub(core).normalize();
    point.copy(core).addScaledVector(out, radius);
    position.setXYZ(index, point.x, point.y, point.z);
    normal.setXYZ(index, out.x, out.y, out.z);
  }
  return geometry;
}

// The height of the water's skin at a place of the slab: small waves, the rings of the last two beats, and a footprint pressed into it
const SURFACE = `
  float ringAt(vec2 p, float age, float strength) {
    if (strength <= 0.001 || age < 0.0 || age > 1.2) return 0.0;
    float away = length(p * vec2(1.0, 2.5)) - 0.12 - age * 2.3;
    // at its birth the ring is small and full: it grows bright as it opens
    return strength * exp(-age * 2.3) * exp(-away * away * 160.0) * (0.35 + 0.65 * smoothstep(0.0, 0.16, age));
  }
  float footShape(vec2 p, float side) {
    vec2 q = p - vec2(side * 0.36, 0.0);
    q.x *= side;
    float sole = length((q - vec2(0.0, -0.015)) * vec2(1.0 / 0.12, 1.0 / 0.19));
    float heel = length((q - vec2(0.012, 0.2)) * vec2(1.0 / 0.095, 1.0 / 0.11));
    float shape = smoothstep(1.15, 0.8, min(sole, heel));
    for (int k = 0; k < 5; k++) {
      float n = float(k);
      shape = max(shape, smoothstep(0.052 - n * 0.006, 0.02, length(q - vec2(-0.095 + n * 0.05, -0.235 + n * n * 0.006))));
    }
    return shape;
  }
  float surfaceAt(vec2 p, vec4 ring, vec4 more, float seed, float time) {
    float h = 0.009 * sin(p.x * 6.1 + time * 2.3 + seed * 9.0) * sin(p.y * 8.3 - time * 1.7)
            + 0.006 * sin((p.x + p.y * 1.7) * 9.7 - time * 3.1 + seed * 4.0);
    h += 0.085 * (ringAt(p, ring.x, ring.y) + ringAt(p, ring.z, ring.w));
    if (more.z >= 0.0 && more.z < 3.0) h -= 0.035 * footShape(p, more.w) * exp(-more.z * 1.2) * smoothstep(0.0, 0.05, more.z);
    return h;
  }
`;

const VERTEX = `
  attribute vec4 aRing, aMore, aInfo; uniform float uTime, uBlob;
  varying vec3 vWorld, vLocal, vFlat, vNormalL; varying vec4 vRing, vMore, vInfo;
  varying vec3 vAxisX, vAxisY, vAxisZ;
  ${SURFACE}
  void main() {
    vRing = aRing; vMore = aMore; vInfo = aInfo; vFlat = position; vNormalL = normal;
    vec3 p = position;
    if (p.y > 0.0) p.y += surfaceAt(p.xz, aRing, aMore, aInfo.x, uTime) * smoothstep(0.0, ${(THICK / 2).toFixed(3)}, p.y);
    float blob = aInfo.z;                                 // 0 a slab, 1 a heavy loose drop of the same water
    if (blob > 0.0) {
      vec3 round = normalize(position / vec3(${(WIDE / 2).toFixed(2)}, ${(THICK / 2).toFixed(3)}, ${(DEEP / 2).toFixed(2)}));
      float lumps = sin(round.x * 5.0 + uTime * 4.0 + aInfo.x * 30.0) * sin(round.y * 4.0 - uTime * 3.0) * sin(round.z * 6.0 + uTime * 5.0);
      vec3 ball = round * vec3(0.62, 0.62, 0.62) * (1.0 + 0.35 * lumps);
      p = mix(p, ball, blob);
      vNormalL = normalize(mix(normal, round * (1.0 + 0.5 * lumps), blob));
    }
    vLocal = p;
    mat4 world = modelMatrix * instanceMatrix;
    vAxisX = normalize(world[0].xyz); vAxisY = normalize(world[1].xyz); vAxisZ = normalize(world[2].xyz);
    vec4 placed = world * vec4(p, 1.0);
    vWorld = placed.xyz;
    gl_Position = projectionMatrix * viewMatrix * placed;
  }`;

const COMMON = `
  uniform float uDry, uBoost; uniform sampler2D uDepth; uniform vec2 uSize; uniform mat4 viewMatrixB;
  varying vec3 vWorld, vLocal, vFlat, vNormalL; varying vec4 vRing, vMore, vInfo;
  varying vec3 vAxisX, vAxisY, vAxisZ;
  ${SURFACE}
  void hidden() { if (gl_FragCoord.z > texture2D(uDepth, gl_FragCoord.xy / uSize).r) discard; }
  // the normal in the slab's own frame, the skin's waves taken into it
  vec3 skinNormal() {
    vec3 n = normalize(vNormalL);
    float top = smoothstep(0.55, 0.95, abs(vFlat.y / ${(THICK / 2).toFixed(3)})) * smoothstep(0.5, 0.95, abs(n.y)) * (1.0 - vInfo.z);
    if (top > 0.0) {
      float e = 0.012;
      vec2 p = vLocal.xz;
      float h = surfaceAt(p, vRing, vMore, vInfo.x, uTime);
      float hx = surfaceAt(p + vec2(e, 0.0), vRing, vMore, vInfo.x, uTime), hz = surfaceAt(p + vec2(0.0, e), vRing, vMore, vInfo.x, uTime);
      vec3 bent = normalize(vec3(-(hx - h) / e, 1.0, -(hz - h) / e));
      n = normalize(mix(n, vec3(bent.x, bent.y * sign(n.y), bent.z), top));
    }
    return n;
  }
  vec3 toWorld(vec3 n) { return normalize(vAxisX * n.x + vAxisY * n.y + vAxisZ * n.z); }
  float rimAt() {                       // 1 at the outline of the slab's two faces
    vec2 gap = vec2(${(WIDE / 2).toFixed(2)}, ${(DEEP / 2).toFixed(2)}) - abs(vFlat.xz);
    float side = smoothstep(0.99, 0.55, abs(vNormalL.y));
    return max(side, smoothstep(0.09, 0.0, min(gap.x, gap.y))) * (1.0 - vInfo.z);
  }
`;

const OFFSET = `${NOISE} ${SKY} ${COMMON}
  uniform mat3 uView;
  void main() {
    hidden();
    vec3 n = toWorld(skinNormal());
    vec3 seen = uView * n;
    float away = length(cameraPosition - vWorld);
    vec2 shift = seen.xy * (0.03 + 0.06 * rimAt()) / max(1.0, away * 0.22) * (1.0 - uDry) * reachAt(vWorld, cameraPosition);
    gl_FragColor = vec4(shift, 0.0, 1.0);
  }`;

const TINT = `${NOISE} ${SKY} ${COMMON}
  uniform vec3 uTint;
  void main() {
    hidden();
    vec3 n = toWorld(skinNormal()), v = normalize(cameraPosition - vWorld);
    float facing = abs(dot(n, v));
    float path = clamp(0.24 / (facing + 0.16), 0.0, 1.4);
    vec3 pass_ = pow(uTint, vec3(path * 0.95));
    float band = rimAt();
    // inside a bent edge the light is turned away: a dark line next to the bright one
    float dark = band * (0.35 + 0.65 * smoothstep(0.75, 0.15, facing));
    pass_ *= mix(vec3(1.0), uTint * 0.72, dark * 0.8);
    pass_ = mix(pass_, vec3(1.0), clamp(uDry + vInfo.w, 0.0, 1.0));
    float fog = 1.0 - exp(-pow(length(vWorld - cameraPosition) / uFogFar, 1.6));
    gl_FragColor = vec4(mix(pass_, vec3(1.0), max(fog, 1.0 - reachAt(vWorld, cameraPosition))), 1.0);
  }`;

const SHINE = `${NOISE} ${SKY} ${COMMON}
  uniform vec3 uTint, uGlow;
  void main() {
    hidden();
    vec3 local = skinNormal();
    vec3 n = toWorld(local), v = normalize(cameraPosition - vWorld);
    if (dot(n, v) < 0.0) n = reflect(n, v);
    float facing = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = 0.025 + 0.975 * pow(1.0 - facing, 5.0);
    vec3 mirrored = reflect(-v, n);
    vec3 light = skyColour(mirrored) * fresnel * 0.42;
    light += uSun * pow(max(dot(mirrored, uSunDir), 0.0), 400.0) * 1.2;
    light += uSecond * pow(max(dot(mirrored, normalize(vec3(-uSunDir.x, 0.5, 0.6))), 0.0), 160.0) * 0.5;
    // the edge of standing water: a thin line of light where the skin bends
    float bend = smoothstep(0.93, 0.6, abs(vNormalL.y)) * smoothstep(0.05, 0.45, abs(vNormalL.y)) * (1.0 - vInfo.z);
    light += mix(uHorizon, uSun, 0.5) * bend * (0.08 + 0.4 * smoothstep(0.4, 0.8, noise3(vec3(vFlat.x * 3.0, uTime * 0.7, vInfo.x * 20.0))));
    // the net of light in the water, seen on the floor of the slab through its clear top
    vec3 look = vec3(dot(-v, vAxisX), dot(-v, vAxisY), dot(-v, vAxisZ));
    vec2 deep = vLocal.xz + look.xz / max(abs(look.y), 0.35) * ${THICK.toFixed(3)} + local.xz * 0.12;
    float net = caustic(deep * 2.3 + vInfo.x * 17.0, uTime * 1.1);
    float onFace = smoothstep(0.7, 0.98, abs(vNormalL.y)) * (1.0 - vInfo.z);
    light += mix(uSun, uGlow, 0.45) * net * onFace * (0.11 + 0.2 * vInfo.y);
    // a faint body of its own, so a slab reads before a pale wall too
    light += uGlow * (0.005 + 0.035 * pow(1.0 - facing, 3.0) + 0.018 * vInfo.z);
    // the rings of the beat: a crest of light with a shadow line inside it
    float ring = ringAt(vLocal.xz, vRing.x, vRing.y) + ringAt(vLocal.xz, vRing.z, vRing.w);
    float echo = ringAt(vLocal.xz, vRing.x - 0.085, vRing.y) * 0.55 + ringAt(vLocal.xz, vRing.z - 0.085, vRing.w) * 0.55;
    light += mix(uGlow, vec3(1.0, 0.98, 0.9), 0.55) * (ring * 1.7 + echo * 0.8) * onFace;
    // the run of the echo lights a whole tread
    light += mix(uGlow, uSun, 0.35) * vInfo.y * (0.16 + 0.35 * bend + 0.5 * rimAt());
    if (vMore.z >= 0.0 && vMore.z < 3.0) {
      float shape = footShape(vLocal.xz, vMore.w);
      float edge = shape * (1.0 - shape) * 4.0;
      light += mix(uGlow, vec3(1.0), 0.7) * (edge * 1.5 + shape * 0.18) * exp(-vMore.z * 0.9) * smoothstep(0.0, 0.04, vMore.z) * onFace;
    }
    if (uOil > 0.0 || vMore.y > 0.0) light += oilColour(dot(n, v) * 1.4 + vLocal.x * 0.3 + uTime * 0.12) * (0.06 + 0.5 * pow(1.0 - facing, 1.5) + 0.25 * bend) * max(uOil, vMore.y) * (0.7 + uBass);
    // many slabs behind one another add up: the far ones give less
    // uBoost above 1: the water itself is the light of the picture
    float far = max(0.3 + 0.7 * exp(-max(length(vWorld - cameraPosition) - 5.0, 0.0) * 0.07), clamp(uBoost - 1.0, 0.0, 1.0));
    light *= (1.0 - clamp(uDry + vInfo.w, 0.0, 1.0)) * far * uBoost;
    float fog = 1.0 - exp(-pow(length(vWorld - cameraPosition) / uFogFar, 1.6));
    gl_FragColor = vec4(light * (1.0 - fog) * reachAt(vWorld, cameraPosition), 1.0);
  }`;

// `shared`: uniforms of the hall's light, of the depth of the solid things and of the water's colour
export function buildWater(capacity, shared) {
  const geometry = buildSlabGeometry();
  const attributes = {aRing: new Float32Array(capacity * 4), aMore: new Float32Array(capacity * 4), aInfo: new Float32Array(capacity * 4)};
  for (const [name, list] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(list, 4).setUsage(THREE.DynamicDrawUsage));
  const matrices = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 16), 16).setUsage(THREE.DynamicDrawUsage);
  const uniforms = {...shared, uBlob: {value: 0}, uView: {value: new THREE.Matrix3()}};
  const make = (fragmentShader, extra) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, ...extra}), capacity);
    mesh.instanceMatrix = matrices;
    mesh.frustumCulled = false;
    return mesh;
  };
  const meshList = [
    make(OFFSET, {blending: THREE.AdditiveBlending, transparent: true}),
    make(TINT, {blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, transparent: true}),
    make(SHINE, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true}),
  ];
  let count = 0;

  return {
    offset: meshList[0], tint: meshList[1], shine: meshList[2], uniforms,
    start() { count = 0; },
    // ring: [age, strength, age, strength]; more: [_, oil, footAge, footSide]; info: [seed, lit, blob, dry]
    add(matrix, ring, more, info) {
      if (count >= capacity) return;
      matrices.array.set(matrix.elements, count * 16);
      attributes.aRing.set(ring, count * 4);
      attributes.aMore.set(more, count * 4);
      attributes.aInfo.set(info, count * 4);
      count += 1;
    },
    finish() {
      for (const mesh of meshList) mesh.count = count;
      matrices.needsUpdate = true;
      for (const name of Object.keys(attributes)) geometry.attributes[name].needsUpdate = true;
    },
  };
}
