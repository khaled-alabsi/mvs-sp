// What strikes the bell of `bell`: pebbles, stones, an iron ball on its chain, a tree on two ropes, an anchor, the top of a mountain, and once a tiny
// hammer. Each comes on its beat, breaks at the steel, and flies off as splinters, dust and sparks. The sound leaves the lip as rings of glass.
import * as THREE from "three";
import {GLSL_STEEL} from "./bell-form.js";
import {FLOOR} from "./bell-land.js";
import {GLSL_LIGHT, GLSL_NOISE, MOST_RINGS} from "./bell-light.js";
import {clamp, mix} from "./song.js";

const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);

// `size`: how large it is, `come`: seconds it is seen before the blow, `power`: how hard it strikes, `made`: what its splinters are (0 stone, 1 wood, 2 iron)
export const KINDS = {pebble: {size: 0.55, come: 0.8, power: 0.3, made: 0}, stone: {size: 1.7, come: 0.8, power: 0.5, made: 0}, ball: {size: 3.4, come: 1.5, power: 0.8, made: 2}, trunk: {size: 2.0, come: 1.5, power: 0.85, made: 1},
  anchor: {size: 1.0, come: 1.5, power: 0.9, made: 2}, rock: {size: 6.4, come: 1.0, power: 1, made: 0}, hammer: {size: 1, come: 0.5, power: 0.14, made: 2}};

function solidMaterial(uniforms) {
  return new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: "attribute float aKind; varying vec3 vAt, vNormal_, vRest; varying float vKind; void main() { vKind = aKind; vRest = position; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_STEEL} varying vec3 vAt, vNormal_, vRest; varying float vKind;
      void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; vec3 c, q = vRest * 2.4; vec3 soft = vec3(fbm(q), fbm(q + 5.0), fbm(q + 9.0)) - 0.5;
        if (vKind < 0.5) { float tone = fbm(vRest * 1.1), vein = smoothstep(0.03, 0.0, abs(fbm(vRest * 0.8 + 4.0) - 0.5)); c = lit(mix(vec3(0.17, 0.155, 0.15), vec3(0.42, 0.37, 0.32), tone) * (1.0 - vein * 0.4), normalize(n + soft * 1.1), vAt, 1.0); }
        else if (vKind < 1.5 && vRest.x > 16.95) { float r = length(vRest.yz) + (noise(vec3(vRest.yz * 2.0, 1.0)) - 0.5) * 0.16, a = atan(vRest.z, vRest.y); c = lit(mix(vec3(0.42, 0.27, 0.15), vec3(0.74, 0.55, 0.34), 0.5 + 0.5 * sin(r * 62.0)) * mix(1.0, 0.45, smoothstep(0.93, 1.0, r)) * (1.0 - 0.6 * smoothstep(0.97, 1.0, noise(vec3(a * 5.0, 2.0, 2.0)))) * (0.8 + 0.3 * noise(vRest * 24.0)), n, vAt, 1.0); }
        else if (vKind < 1.5) { float grain = noise(vRest * vec3(0.5, 7.0, 7.0)); c = lit(mix(vec3(0.13, 0.085, 0.055), vec3(0.34, 0.24, 0.15), grain) * (0.6 + noise(vRest * vec3(1.4, 3.0, 3.0)) * 0.7), normalize(n + soft * 1.4), vAt, 1.0); }
        else if (vKind < 2.5) { float rust = smoothstep(0.42, 0.66, fbm(vRest * 0.9)); n = normalize(n + soft * 0.35); c = mix(steel(vec3(0.34, 0.35, 0.37), n, view, vAt, 0.36, 0.95), lit(vec3(0.33, 0.14, 0.06) * (0.6 + noise(vRest * 5.0) * 0.7), n, vAt, 1.0), rust * 0.75); }
        else c = lit(mix(vec3(0.7, 0.52, 0.32), vec3(0.86, 0.7, 0.46), noise(vRest * vec3(1.0, 6.0, 6.0))) * 0.8, normalize(n + soft * 0.5), vAt, 1.0);
        gl_FragColor = vec4(hazed(c, vAt), 1.0); }`});
}

function join(partList) {
  const place = [], normal = [], kind = [], spot = V(0, 0, 0), matrix = new THREE.Matrix4();
  for (const [geometry, made, {at = [0, 0, 0], rotate = [0, 0, 0], size = [1, 1, 1]} = {}] of partList) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    matrix.makeRotationFromEuler(new THREE.Euler(...rotate)).scale(V(...size)).setPosition(...at);
    const upright = new THREE.Matrix3().getNormalMatrix(matrix);
    for (let n = 0; n < flat.attributes.position.count; n += 1) { place.push(...spot.fromBufferAttribute(flat.attributes.position, n).applyMatrix4(matrix)); normal.push(...spot.fromBufferAttribute(flat.attributes.normal, n).applyMatrix3(upright).normalize()); kind.push(made); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1));
  return geometry;
}

// a broken stone: a ball cut by planes, so it has faces and edges
export function buildStone(random, detail = 5, cuts = 16) {
  const geometry = new THREE.IcosahedronGeometry(1, detail), at = geometry.attributes.position, spot = V(0, 0, 0), planes = Array.from({length: cuts}, () => ({way: V(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), far: 0.72 + random() * 0.24}));
  for (let n = 0; n < at.count; n += 1) {
    spot.fromBufferAttribute(at, n);
    for (const {way, far} of planes) { const over = spot.dot(way) - far; if (over > 0) spot.addScaledVector(way, -over); }
    // no two sides alike: long bumps first, then steps and small ones
    const bump = (k, by) => by * Math.sin(spot.x * k + spot.y * k * 0.7 + 1) * Math.cos(spot.z * k * 0.9 - spot.x * k * 0.5), rough = 1 + bump(2.3, 0.2) + bump(5.1, 0.09) + bump(13, 0.04) + 0.035 * (Math.floor((spot.y * 3 + spot.x) * 2.2) % 2);
    at.setXYZ(n, spot.x * rough * 1.12, spot.y * rough * 0.9, spot.z * rough);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const rod = (r0, r1, long, round = 18) => new THREE.CylinderGeometry(r0, r1, long, round, 1);
const chain = (from, count, step = 1.35) => Array.from({length: count}, (_, n) => [new THREE.TorusGeometry(0.62, 0.17, 8, 16), 2, {at: [0, from + n * step, 0], rotate: [0, n % 2 ? Math.PI / 2 : 0, 0], size: [0.72, 1.25, 1]}]);

// each thing with its own zero where it touches the steel, coming along -x; `hang`: how high above it hangs, when it swings
function buildSolids(random) {
  const bark = new THREE.CylinderGeometry(1, 1.12, 17, 26, 24), at = bark.attributes.position;
  for (let n = 0; n < at.count; n += 1) { const x = at.getX(n), z = at.getZ(n), a = Math.atan2(z, x), r = 1 + 0.06 * Math.sin(a * 9 + at.getY(n) * 0.6) + 0.05 * Math.sin(a * 4 - at.getY(n) * 1.3); at.setX(n, x * r); at.setZ(n, z * r); }
  bark.computeVertexNormals();
  const fluke = new THREE.ConeGeometry(0.9, 2.2, 4, 1), arc = new THREE.TorusGeometry(3.6, 0.46, 12, 40, Math.PI * 0.86);
  return {
    pebble: [[buildStone(random, 3, 10), 0]], stone: [[buildStone(random, 4, 15), 0]], rock: [[buildStone(random, 18, 40), 0]],
    ball: [[new THREE.SphereGeometry(1, 48, 32), 2], [rod(0.3, 0.42, 0.4), 2, {at: [0, 1.1, 0]}], ...chain(1.5, 26, 0.42).map(([g, m, look]) => [g, m, {...look, size: [0.24, 0.4, 0.33]}])],
    trunk: [[bark, 1, {rotate: [0, 0, Math.PI / 2], at: [8.5, 0, 0]}], [new THREE.CylinderGeometry(0.98, 0.98, 0.1, 26), 3, {rotate: [0, 0, Math.PI / 2], at: [0, 0, 0]}], ...[3.4, 13.6].flatMap((x) => [[new THREE.TorusGeometry(1.2, 0.13, 8, 28), 3, {at: [x, 0, 0], rotate: [0, Math.PI / 2, 0]}], [rod(0.1, 0.1, 34, 8), 3, {at: [x, 18.2, 0]}]]), ...Array.from({length: 7}, (_, n) => [rod(0.1, 0.24, 1.7, 7), 1, {at: [4 + n * 1.7, Math.sin(n * 2.4) * 1.5, Math.cos(n * 2.4) * 1.5], rotate: [n * 2.4 + 0.3, 0, -0.5]}])],
    anchor: [[rod(0.42, 0.55, 8.2), 2, {at: [0, 1.2, 0]}], [arc, 2, {at: [0, 0.7, 0], rotate: [0, 0, Math.PI * 1.07]}], [fluke, 2, {at: [3.15, -0.5, 0], rotate: [0, 0, -0.45], size: [1, 1, 0.4]}], [fluke, 2, {at: [-3.15, -0.5, 0], rotate: [0, 0, 0.45], size: [1, 1, 0.4]}], [rod(0.28, 0.28, 5.6), 1, {at: [0, 4.4, 0], rotate: [Math.PI / 2, 0, 0]}], [new THREE.SphereGeometry(0.5, 14, 10), 2, {at: [0, 4.4, 2.8]}], [new THREE.SphereGeometry(0.5, 14, 10), 2, {at: [0, 4.4, -2.8]}], [new THREE.TorusGeometry(0.85, 0.2, 10, 22), 2, {at: [0, 6, 0]}], ...chain(7.6, 20)],
    // what is left of the ball and the anchor when they have burst: the chain, that whips back
    chain: chain(0, 24, 1.43).map(([g, m, look]) => [g, m, {...look, at: [0, look.at[1] + 5, 0], size: [0.85, 1.4, 1.15]}]),
    hammer: [[rod(0.22, 0.22, 0.95), 2, {rotate: [0, 0, Math.PI / 2], at: [0.45, 0, 0]}], [rod(0.07, 0.1, 3.4, 10), 3, {at: [0.45, 1.7, 0]}]],
  };
}

const MOST = 3, CHIPS = 220;

/** `hitOf(blow)`: the place on the steel, and the way out of it, at the moment of the blow. */
export function buildBlows(light, random, hitOf) {
  const group = new THREE.Group(), material = solidMaterial(light), solids = Object.fromEntries(Object.entries(buildSolids(random)).map(([name, parts]) => { const mesh = new THREE.Mesh(join(parts), material); mesh.visible = false; mesh.frustumCulled = false; group.add(mesh); return [name, mesh]; }));

  // splinters: small broken stones, long ones for wood; they fly off, fall, and stay on the ground
  const chip = buildStone(random, 1, 9).toNonIndexed(), geometry = new THREE.InstancedBufferGeometry(), seed = new Float32Array(CHIPS * 4).map(() => random()), more = new Float32Array(CHIPS * 4).map(() => random());
  geometry.setAttribute("position", chip.attributes.position);
  geometry.setAttribute("normal", chip.attributes.normal);
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
  geometry.setAttribute("aMore", new THREE.InstancedBufferAttribute(more, 4));
  geometry.instanceCount = CHIPS;
  const FLIGHT = `attribute vec4 aSeed; uniform vec3 uHit, uOut; uniform float uAge, uBig, uPower;
    vec3 wayOf(vec4 seed, float spread) { vec3 side = normalize(cross(uOut, vec3(0.0, 1.0, 0.01))), up = cross(side, uOut); float a = seed.x * 6.28318, s = sqrt(seed.y) * spread; return normalize(uOut + (side * cos(a) + up * sin(a)) * s); }`;
  const puff = new THREE.InstancedBufferGeometry();
  puff.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  puff.setIndex([0, 1, 2, 0, 2, 3]);
  puff.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed.slice(0, 64 * 4), 4));
  puff.instanceCount = 64;
  const SPARKS = 260, lineList = new Float32Array(SPARKS * 2 * 4), ends = new Float32Array(SPARKS * 2);
  for (let n = 0; n < SPARKS; n += 1) { const one = [random(), random(), random(), random()]; lineList.set([...one, ...one], n * 8); ends[n * 2 + 1] = 1; }
  const spark = new THREE.BufferGeometry();
  spark.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKS * 6), 3));
  spark.setAttribute("aSeed", new THREE.BufferAttribute(lineList, 4));
  spark.setAttribute("aEnd", new THREE.BufferAttribute(ends, 1));

  const slots = Array.from({length: MOST}, () => {
    const own = {uHit: {value: V(0, 0, 0)}, uOut: {value: V(1, 0, 0)}, uAge: {value: -1}, uBig: {value: 1}, uPower: {value: 1}, uMade: {value: 0}}, uniforms = {...light, ...own};
    const chips = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
      vertexShader: `${GLSL_NOISE} ${FLIGHT} attribute vec4 aMore; uniform float uMade; varying vec3 vAt, vNormal_, vRest; varying float vTone;
        void main() { vec3 way = wayOf(aSeed, 1.5); float fast = (6.0 + 30.0 * aSeed.z * aSeed.z) * (0.5 + 0.5 * uPower) * (0.7 + 0.12 * uBig), size = uBig * (0.04 + 0.22 * aMore.x * aMore.x * aMore.x) * (uMade > 1.5 ? 0.45 : 1.0); float slow = (1.0 - exp(-uAge * 0.7)) / 0.7;
          vec3 mid = uHit + uOut * 0.3 + (wayOf(aSeed, 0.8) - uOut) * uBig * 0.5 + way * fast * slow; mid.y += 3.0 * aMore.y * uAge - 11.0 * uAge * uAge; float low = ${(FLOOR + 0.3).toFixed(1)}; float spin = uAge * (3.0 + 9.0 * aMore.z) * (mid.y > low ? 1.0 : 0.0) + aMore.w * 6.0; mid.y = max(mid.y, low);
          vec3 q = position * vec3(0.7 + 0.8 * aMore.z, 0.6 + 0.6 * aMore.w, 1.0) * (0.75 + 0.5 * vec3(hash(position * 9.0 + aSeed.xyz), hash(position * 9.0 + aSeed.yzw), hash(position * 9.0 + aSeed.zwx))); if (uMade > 0.5 && uMade < 1.5) q *= vec3(3.4, 0.45, 0.5); vRest = q + aSeed.xyz * 20.0; vec3 n = normal;
          float c = cos(spin), s = sin(spin); mat3 one = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0), two = mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); q = two * one * q; vNormal_ = two * one * n; vTone = aMore.y; vAt = mid + q * size; gl_Position = uAge < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
      fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uMade, uAge; varying vec3 vAt, vNormal_, vRest; varying float vTone; void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; vec3 albedo = uMade < 0.5 ? mix(vec3(0.2, 0.18, 0.17), vec3(0.46, 0.4, 0.34), vTone) : uMade < 1.5 ? mix(vec3(0.5, 0.34, 0.18), vec3(0.8, 0.62, 0.38), vTone) : vec3(0.22, 0.13, 0.09); albedo *= 0.75 + 0.5 * noise(vRest * 3.0);
          gl_FragColor = vec4(hazed(lit(albedo, n, vAt, 1.0) + vec3(1.0, 0.36, 0.08) * exp(-uAge * 4.0) * (uMade > 1.5 ? 1.2 : 0.35) * vTone, vAt), 1.0); }`}));
    const dust = new THREE.Mesh(puff, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false,
      vertexShader: `${FLIGHT} uniform float uMade; varying vec2 vUv; varying vec3 vAt; varying float vSeed, vThin; void main() { vUv = position.xy; vSeed = aSeed.w * 30.0; float out_ = 1.0 - exp(-uAge * 2.6); vec3 way = wayOf(aSeed, 2.4), mid = uHit + uOut * uBig * 0.4 + way * out_ * (3.0 + 9.0 * aSeed.z) * (0.4 + 0.3 * uBig); mid.y -= uAge * (0.6 + aSeed.w); float size = (0.5 + 1.6 * aSeed.w) * (0.6 + uBig * 0.7) * (0.35 + out_ * 1.2 + uAge * 0.35); vThin = exp(-uAge * 1.25) * smoothstep(0.0, 0.05, uAge) * (uMade > 1.5 ? 0.35 : 1.0);
          vec3 toEye = normalize(cameraPosition - mid), across = normalize(vec3(toEye.z, 0.0, -toEye.x) + 1e-5), up = cross(toEye, across); vAt = mid + (across * position.x + up * position.y) * size; gl_Position = uAge < 0.0 || uAge > 4.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
      fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec2 vUv; varying vec3 vAt; varying float vSeed, vThin; void main() { float r = length(vUv); if (r > 1.0) discard; vec3 p = vec3(vUv * 1.4, vSeed + uTime * 0.25); float puff = fbm(p * 1.6 + fbm(p * 2.4)), thick = smoothstep(0.95, 0.1, r + (puff - 0.42) * 1.8); vec3 c = mix(vec3(0.42, 0.37, 0.32), vec3(0.66, 0.6, 0.52), puff) * (uKey * (0.45 + 0.35 * dot(normalize(vec3(vUv, 0.6)), uFrom)) + airOf(vec3(0.0, 1.0, 0.0)) * 0.5); gl_FragColor = vec4(hazed(c, vAt), clamp(thick * vThin * 0.42 * smoothstep(2.0, 12.0, distance(cameraPosition, vAt)), 0.0, 1.0)); }`}));
    const sparks = new THREE.LineSegments(spark, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `${FLIGHT} attribute float aEnd; varying float vShine; void main() { float age = max(0.0, uAge - aEnd * 0.035), life = 0.35 + 1.1 * aSeed.w; vec3 way = wayOf(aSeed, 3.2); vec3 at = uHit + uOut * 0.2 + way * (12.0 + 46.0 * aSeed.z) * (0.45 + 0.55 * uPower) * (1.0 - exp(-age * 2.2)) / 2.2; at.y -= 8.0 * age * age; vShine = uAge < 0.0 ? 0.0 : pow(clamp(1.0 - uAge / life, 0.0, 1.0), 1.5) * (1.0 - aEnd * 0.8); gl_Position = vShine < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0); }`,
      fragmentShader: "varying float vShine; void main() { gl_FragColor = vec4(mix(vec3(1.0, 0.36, 0.07), vec3(1.0, 0.9, 0.65), vShine) * vShine * 2.4, 1.0); }"}));
    for (const [mesh, order] of [[chips, 0], [dust, 20], [sparks, 21]]) { mesh.frustumCulled = false; mesh.renderOrder = order; group.add(mesh); }
    return {own, parts: [chips, dust, sparks]};
  });

  const spin = new THREE.Euler();
  return Object.assign(group, {
    /** Places what is on its way and what flies off, for the moment `t` of a list of blows {t, kind, turn, h, seed}. */
    show(t, list, since) {
      for (const mesh of Object.values(solids)) mesh.visible = false;
      const gone = list.filter((one) => one.t <= t && one.t > t - 5 && one.t >= since && one.kind !== "hammer").slice(-MOST);
      slots.forEach(({own, parts}, n) => {
        const one = gone[n], age = one ? t - one.t : -1;
        parts.forEach((part) => { part.visible = age >= 0; });
        own.uAge.value = age;
        if (!one) return;
        const {at, out} = hitOf(one), kind = KINDS[one.kind];
        own.uHit.value.copy(at); own.uOut.value.copy(out);
        own.uBig.value = one.kind === "trunk" ? 3 : one.kind === "anchor" ? 2.6 : kind.size; own.uPower.value = kind.power; own.uMade.value = kind.made;
      });
      // one thing of each kind may be on its way
      const seen = new Set();
      for (const one of list) {
        const left = one.t - t, hangs = ["ball", "anchor", "hammer"].includes(one.kind), name = left <= 0 && one.kind !== "hammer" ? "chain" : one.kind;
        if (one.t < since || left > KINDS[one.kind].come || left <= (hangs ? -1.5 : 0) || seen.has(name)) continue;
        seen.add(name);
        this.place(one, left, solids[name]);
      }
    },
    place(next, left, mesh) {
      const {at, out} = hitOf(next), kind = KINDS[next.kind], share = clamp(left / kind.come), turn = Math.atan2(-out.z, out.x), isChain = mesh === solids.chain;
      mesh.visible = true;
      mesh.scale.setScalar(isChain ? 1 : next.kind === "trunk" ? 1.55 : ["pebble", "stone", "ball", "rock"].includes(next.kind) ? kind.size : next.kind === "hammer" ? 1.9 : 1.5);
      mesh.rotation.set(0, turn, 0);
      if (["pebble", "stone", "rock"].includes(next.kind)) {
        // thrown: it flies in a bow and turns over
        const far = left * (next.kind === "rock" ? 46 : 52), up = left * 9 - 11 * left * left;
        mesh.position.copy(at).addScaledVector(out, far + kind.size * 0.7).add(V(0, up + (next.kind === "rock" ? left * 34 : 0), 0));
        spin.set(left * 3 + next.seed * 6, turn + left * 2.2, left * 4 + next.seed * 3, "XYZ"); mesh.rotation.copy(spin);
      } else if (next.kind === "trunk") {
        const back = 26 * Math.sin(share * Math.PI * 0.5) ** 1.3; mesh.position.copy(at).addScaledVector(out, back).add(V(0, back * back * 0.012, 0));
      } else {
        // it hangs on a chain: it swings in on a wide bow, stops for a moment at the steel, and falls back
        const long = next.kind === "hammer" ? 3.4 : 30, reach = next.kind === "hammer" ? 0.6 : 0.85, wait = 0.09, a = left > 0 ? reach * Math.sin(share * Math.PI * 0.5) ** 1.35 : (isChain ? 1.25 : 0.3) * Math.sin(Math.min(1.5, Math.max(0, -left - wait) * (isChain ? 1.5 : 2.6))) * Math.exp(Math.min(0, left + wait) * (isChain ? 0.1 : 0.9));
        const grip = next.kind === "ball" ? kind.size : next.kind === "anchor" ? 4.6 : 0;
        mesh.position.copy(at).addScaledVector(out, grip + Math.sin(a) * long).add(V(0, (1 - Math.cos(a)) * long, 0));
        spin.set(0, turn, a, "YXZ"); mesh.rotation.copy(spin);
      }
    }, solids});
}

/** The rings of glass that leave the lip: thin, trembling with the bands of the song, wide and faint in the end. */
export function buildRings(light, bands) {
  const LONG = 360, ROUND = 10, place = [], index = [];
  for (let a = 0; a <= LONG; a += 1) for (let b = 0; b <= ROUND; b += 1) { place.push(a / LONG, b / ROUND, 0); if (a < LONG && b < ROUND) { const n = a * (ROUND + 1) + b; index.push(n, n + ROUND + 1, n + 1, n + 1, n + ROUND + 1, n + ROUND + 2); } }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  geometry.instanceCount = MOST_RINGS;
  const own = {uBands: bands, uLip: {value: V(0, 0, 0)}, uTilt: {value: 0}}, mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...light, ...own}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform vec4 uRings[${MOST_RINGS}]; uniform float uBands[64], uTime, uRingSpeed, uTilt; uniform vec3 uLip; varying vec3 vAt, vNormal_; varying float vStrong;
      void main() { vec4 one = uRings[gl_InstanceID]; float age = one.z, a = position.x * 6.28318, b = position.y * 6.28318, share = abs(position.x * 2.0 - 1.0); int n = int(share * 63.0); float level = mix(uBands[n], uBands[min(n + 1, 63)], fract(share * 63.0));
        float r = 13.5 + max(age, 0.0) * uRingSpeed * 0.8, thick = (0.2 + 0.32 * one.w) * (1.0 + age * 0.9); vec3 out_ = vec3(cos(a), 0.0, sin(a)); float lift = sin(a * 9.0 + uTime * 7.0) * 0.25 * age + level * (1.2 + age * 2.6) * sin(a * 32.0 - uTime * 16.0) * 0.8 + cos(a - 1.57) * uTilt * r * exp(-age * 1.4);
        vNormal_ = out_ * cos(b) + vec3(0.0, sin(b) , 0.0); vec3 mid = uLip * exp(-age * 2.0) + out_ * r + vec3(0.0, 0.6 + lift + age * 1.5, 0.0); vAt = mid + (out_ * cos(b) + vec3(0.0, sin(b) * 1.5, 0.0)) * thick; vStrong = age < 0.0 ? 0.0 : one.w * exp(-age * 0.95) * smoothstep(0.0, 0.06, age); gl_Position = vStrong < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_; varying float vStrong; void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); float facing = abs(dot(n, view)), rim = pow(1.0 - min(facing, 1.0), 2.2); if (dot(n, view) < 0.0) n = -n; vec3 through = refract(-view, n, 0.8), c = mix(aroundOf(normalize(through + 1e-4), 0.1) * 1.1, aroundOf(reflect(-view, n), 0.0) + uRing * 0.5, 0.25 + 0.7 * rim) + uRing * (rim * 0.9 + pow(max(dot(n, normalize(uFrom + view)), 0.0), 60.0) * 2.0);
        gl_FragColor = vec4(c, clamp(vStrong * (0.2 + 0.62 * rim), 0.0, 0.6) * smoothstep(1.0, 14.0, distance(cameraPosition, vAt))); }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 15;
  return Object.assign(mesh, {own});
}

/** The place on the steel a blow meets, when the bell hangs at the angle `lean`. `turn` is the share of the round, 0.25 is the front. */
export function placeOnBell(turn, h, lean, wallAt, high, hang) {
  const a = turn * TAU, r = wallAt(h), at = V(Math.cos(a) * r, h * high - hang, Math.sin(a) * r).applyAxisAngle(V(1, 0, 0), lean).add(V(0, hang, 0));
  return {at, out: V(Math.cos(a), mix(-0.12, 0.1, h), Math.sin(a)).normalize()};
}
