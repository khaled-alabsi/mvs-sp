// What `firehare` meets on its way: bundles of letters whose sheets fly up like birds and burn, and a crow that keeps pace for a while.
import * as THREE from "three";
import {GLSL_AGE} from "./firehare-bridge.js";
import {GLSL_LIGHT, GLSL_NOISE} from "./firehare-coat.js";

const GLSL_FLAT_LIGHT = `
  vec3 shine(vec3 albedo, vec3 n) {
    return albedo * (uKeyCol * max(dot(n, uKeyDir), 0.0) * 1.7 + mix(uLandCol, uSkyCol, n.y * 0.5 + 0.5) * 1.2 + uFireCol * max(dot(n, uFireDir), 0.0) * 0.8);
  }`;

/** Bundles of written sheets beside the bridge. They start up when the hare is a second away, and burn once the fire is under them. */
export function buildLetters(light, shared, {from, until, random}) {
  const list = [];
  for (let x = from; x < until; x += 13 + random() * 12) {
    const side = random() < 0.5 ? -1 : 1, sheets = 7 + Math.floor(random() * 5);
    for (let n = 0; n < sheets; n += 1) list.push([x + (random() - 0.5) * 1.6, side, n / sheets, random()]);
  }
  const plane = new THREE.PlaneGeometry(1, 1, 8, 3), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute("position", plane.attributes.position);
  geometry.setAttribute("aSheet", new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(() => [random(), random(), random(), random()])), 4));
  geometry.instanceCount = list.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: {...light, ...shared}, side: THREE.DoubleSide,
    vertexShader: `${GLSL_AGE} attribute vec4 aSheet, aSeed; varying vec3 vAt, vNormal_; varying vec2 vUv; varying float vBurn, vSeed;
      void main() {
        float age = ageAt(aSheet.x) + 1.25 - aSheet.z * 0.55, life = 4.2 + aSeed.x * 2.4;
        vUv = position.xy + 0.5; vSeed = aSeed.y * 30.0;
        vBurn = smoothstep(1.3 + aSeed.z * 0.6, life, age);
        // the sheet is folded in its middle and beats like two wings
        float beat = sin(age * (11.0 + aSeed.z * 5.0) + aSeed.w * 6.28), lift = 0.25 + beat * 0.75, arm = abs(position.x);
        vec3 p = vec3(position.y * 0.3, arm * sin(lift) * 0.44 + position.y * position.y * 0.05, position.x * cos(lift) * 0.44);
        vec3 n = normalize(vec3(-position.y * 0.3, cos(lift), -sign(position.x) * sin(lift)));
        float turn = (aSeed.y - 0.5) * 2.4 + sin(age * 0.9 + aSeed.x * 6.0) * 0.8, tip = 0.35 + sin(age * 1.7 + aSeed.w * 6.0) * 0.35;
        mat3 a = mat3(cos(turn), 0.0, -sin(turn), 0.0, 1.0, 0.0, sin(turn), 0.0, cos(turn)), b = mat3(cos(tip), sin(tip), 0.0, -sin(tip), cos(tip), 0.0, 0.0, 0.0, 1.0);
        vec3 way = vec3(age * (1.1 + aSeed.x * 1.5), -0.7 + age * (1.15 + aSeed.y * 0.75) + beat * 0.03, aSheet.y * (1.55 + aSeed.z * 0.7 + age * (0.12 + aSheet.w * 0.4)));
        way.z += sin(age * 1.6 + aSeed.w * 6.28) * 0.18 * age * 0.5;
        vAt = vec3(aSheet.x, 0.0, 0.0) + way + a * b * p * smoothstep(0.0, 0.25, age);
        vNormal_ = a * b * n;
        gl_Position = age < 0.0 || age > life ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_FLAT_LIGHT} varying vec3 vAt, vNormal_; varying vec2 vUv; varying float vBurn, vSeed;
      void main() {
        vec2 edge = min(vUv, 1.0 - vUv);
        float eaten = min(edge.x, edge.y) * 1.3 + fbm(vec3(vUv * 4.0, vSeed)) * 0.75 - vBurn * 1.45 + 0.06;
        if (eaten < 0.0) discard;
        vec3 n = normalize(vNormal_); if (!gl_FrontFacing) n = -n;
        // lines of a hand that wrote, too fine to read
        float row = vUv.y * 11.0, line = smoothstep(0.24, 0.1, abs(fract(row) - 0.5 - (noise(vec3(vUv.x * 34.0, floor(row) * 3.0, vSeed)) - 0.5) * 0.42));
        line *= step(0.36, noise(vec3(vUv.x * 9.0, floor(row) * 7.0, vSeed + 3.0))) * step(0.1, edge.x) * step(0.08, edge.y);
        vec3 paper = mix(vec3(0.62, 0.55, 0.42), vec3(0.1, 0.09, 0.13), line * 0.75);
        float lit = step(0.001, vBurn), near = smoothstep(0.3, 0.05, eaten) * lit;
        vec3 colour = shine(mix(paper, vec3(0.02, 0.013, 0.01), near), n) + paper * vec3(1.0, 0.45, 0.15) * lit * 0.25;
        colour += mix(vec3(1.0, 0.2, 0.02), vec3(1.0, 0.75, 0.35), smoothstep(0.08, 0.0, eaten)) * smoothstep(0.13, 0.0, eaten) * lit * 2.4;
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`}));
  mesh.frustumCulled = false;
  return mesh;
}

// The crow's body from the tail's end to the tip of its beak: where along it, how high its middle lies, its half height and its half width
const CROW = [[-0.52, 0.0, 0.004, 0.13], [-0.4, 0.004, 0.012, 0.105], [-0.28, 0.01, 0.034, 0.062], [-0.16, 0.008, 0.072, 0.074], [0.0, 0.0, 0.098, 0.096], [0.14, 0.008, 0.092, 0.088], [0.24, 0.03, 0.068, 0.062],
  [0.31, 0.045, 0.064, 0.058], [0.37, 0.046, 0.052, 0.046], [0.405, 0.038, 0.03, 0.024], [0.46, 0.03, 0.02, 0.014], [0.51, 0.016, 0.003, 0.003]];

function buildCrowGeometry() {
  const place = [], part = [], index = [], round = 16, curve = new THREE.CatmullRomCurve3(CROW.map(([x, y]) => new THREE.Vector3(x, y, 0))), size = new THREE.CatmullRomCurve3(CROW.map(([, , high, wide]) => new THREE.Vector3(high, wide, 0)));
  const rings = 44;
  for (let n = 0; n <= rings; n += 1) {
    const at = curve.getPoint(n / rings), {x: high, y: wide} = size.getPoint(n / rings);
    for (let k = 0; k <= round; k += 1) {
      const turn = (k / round) * Math.PI * 2;
      place.push(at.x, at.y + Math.sin(turn) * Math.max(high, 0.002), Math.cos(turn) * Math.max(wide, 0.002));
      part.push(0, 0, 0);
      if (n < rings && k < round) { const a = n * (round + 1) + k, b = a + round + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  }
  // the wings: a grid each, `aPart` holds the side, the share from shoulder to tip and the share from the front edge to the back
  const LONG = 26, DEEP = 8;
  for (const side of [-1, 1]) {
    const first = place.length / 3;
    for (let n = 0; n <= LONG; n += 1) for (let k = 0; k <= DEEP; k += 1) {
      const s = n / LONG, d = k / DEEP;
      const front = 0.15 + 0.1 * Math.sin(Math.min(s / 0.45, 1) * Math.PI * 0.5) - 0.34 * Math.max(0, s - 0.45) ** 1.5, deep = 0.34 - 0.05 * s - 0.1 * s ** 6;
      place.push(front - d * deep - 0.12 * s * s * d, 0.055, side * (0.05 + s * 0.9));
      part.push(side, s, d);
      if (n < LONG && k < DEEP) { const a = first + n * (DEEP + 1) + k, b = a + DEEP + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** One crow that flies towards +x. `show(matrix, beat)` places it; `beat` counts its wing beats. */
export function buildCrow(light) {
  const own = {uBeat: {value: 0}};
  const mesh = new THREE.Mesh(buildCrowGeometry(), new THREE.ShaderMaterial({
    uniforms: {...light, ...own}, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aPart; uniform float uBeat; varying vec3 vAt, vNormal_, vRest, vPart;
      void main() {
        vec3 p = position, n = normal; vRest = position; vPart = aPart;
        float turn = uBeat * 6.2832, side = aPart.x, s = aPart.y;
        if (side != 0.0) {
          // the arm beats, the hand follows it a little later and folds on the way up
          float arm = 0.2 + 0.62 * cos(turn), hand = arm + 0.75 * cos(turn - 1.1) - 0.2, up = smoothstep(-0.2, 1.0, -sin(turn));
          float inner = min(s, 0.42) * 0.9, outer = max(s - 0.42, 0.0) * 0.9 * (1.0 - 0.18 * up);
          p.z = side * (0.05 + inner * cos(arm) + outer * cos(hand)); p.y = 0.055 + inner * sin(arm) + outer * sin(hand) - aPart.z * 0.03 * sin(turn);
          p.x -= outer * up * 0.35;
          float lean = s < 0.42 ? arm : hand; n = vec3(0.12, cos(lean), -side * sin(lean));
        } else p.y -= 0.028 * cos(turn);
        vec4 at = modelMatrix * vec4(p, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * n;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_FLAT_LIGHT} varying vec3 vAt, vNormal_, vRest, vPart;
      void main() {
        vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt);
        if (vPart.x != 0.0 && dot(n, view) < 0.0) n = -n;
        float quill = 0.0, s = vPart.y, d = vPart.z;
        if (vPart.x != 0.0) {
          // the hand's feathers spread like fingers, the arm's lie close
          float lane = s * 15.0 + d * 1.6 * smoothstep(0.5, 1.0, s), across = abs(fract(lane) - 0.5) * 2.0;
          if (s > 0.62 && d > 0.3 && across > 1.0 - (d - 0.3) * 0.62 * smoothstep(0.62, 0.8, s)) discard;
          if (d > 0.93 - 0.1 * across * across) discard;
          quill = smoothstep(0.75, 1.0, across) * smoothstep(0.3, 0.5, d) + smoothstep(0.12, 0.0, abs(fract(d * 4.0) - 0.5)) * step(d, 0.4) * 0.5;
        } else quill = smoothstep(0.55, 0.8, noise(vRest * vec3(38.0, 60.0, 60.0))) * step(vRest.x, 0.38);
        vec3 colour = shine(vec3(0.022, 0.023, 0.03) * (1.0 - quill * 0.6), n);
        float sheen = pow(max(dot(n, normalize(uKeyDir + view)), 0.0), 22.0);
        // blue on black: without this shine it would be lost before the night
        colour += (uKeyCol * vec3(0.3, 0.38, 0.6) * sheen + uSkyCol * (0.035 + 0.22 * pow(1.0 - abs(dot(n, view)), 2.5)) + uFireCol * 0.03 * max(-n.x, 0.0)) * (1.0 - quill * 0.45);
        vec3 toEye = vec3(vRest.x - 0.345, vRest.y - 0.062, abs(vRest.z) - 0.05);
        if (vPart.x == 0.0 && length(toEye) < 0.015) colour = vec3(0.01) + uFireCol * 0.5 * step(length(toEye - vec3(0.003, 0.004, 0.0)), 0.009);
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`}));
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  return Object.assign(mesh, {show(matrix, beat) { own.uBeat.value = beat; mesh.matrix.copy(matrix); mesh.matrixWorldNeedsUpdate = true; }});
}
