// The three extreme events of `firehare`: `gap` (the bridge is gone, and sparks become a board under each paw), `sea` (the river burns and
// all bridges fall in one wave) and `phoenix` (the smoke becomes a hare as large as the sky, and breaks as rain).
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE, readHareGeometry} from "./firehare-coat.js";
import {buildBones, setBones} from "./firehare-moves.js";
import {mix, smooth} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Boards that are born out of sparks under each paw, hold for one step and burn up
function buildBoards(light, stepList, random) {
  const each = 9, count = stepList.length * each;
  const geometry = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(1, 1, 1, 5, 1, 2);
  geometry.index = box.index;
  geometry.setAttribute("position", box.attributes.position);
  geometry.setAttribute("normal", box.attributes.normal);
  const at = new Float32Array(count * 4), size = new Float32Array(count * 4), seed = new Float32Array(count * 4);
  stepList.forEach((step, n) => {
    for (let k = 0; k < each; k += 1) {
      const row = n * each + k, a = (k % 3) - 1, b = Math.floor(k / 3) - 1;
      at.set([step.x + a * 0.2 + (random() - 0.5) * 0.05, -0.045 - random() * 0.03 - (Math.abs(a) + Math.abs(b)) * 0.012, step.z + b * 0.15 + (random() - 0.5) * 0.05, step.t], row * 4);
      size.set([0.2 + random() * 0.14, 0.035 + random() * 0.03, 0.11 + random() * 0.05, (random() - 0.5) * 0.5], row * 4);
      seed.set([random(), random(), random(), random()], row * 4);
    }
  });
  for (const [name, list] of [["aAt", at], ["aSize", size], ["aSeed", seed]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(list, 4));
  geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: light,
    vertexShader: `attribute vec4 aAt, aSize, aSeed; uniform float uTime; varying vec3 vAt, vNormal_, vGrain; varying float vBorn, vAge;
      void main() {
        float age = uTime - aAt.w; vAge = age - aSeed.x * 0.12;
        vBorn = smoothstep(-0.42 + aSeed.y * 0.12, -0.06, age);                       // it flies together out of sparks
        float gone = max(0.0, vAge - 0.3 - aSeed.z * 0.25);
        float turn = aSize.w + (1.0 - vBorn) * (aSeed.x - 0.5) * 9.0 + gone * (aSeed.y - 0.5) * 9.0, tip = (1.0 - vBorn) * 4.0 * (aSeed.z - 0.5) + gone * (aSeed.w - 0.5) * 11.0;
        vec3 p = position * aSize.xyz * mix(0.15, 1.0, vBorn) * (1.0 - smoothstep(0.5, 1.5, gone));
        mat3 a = mat3(cos(turn), 0.0, -sin(turn), 0.0, 1.0, 0.0, sin(turn), 0.0, cos(turn)), b = mat3(1.0, 0.0, 0.0, 0.0, cos(tip), sin(tip), 0.0, -sin(tip), cos(tip));
        p = a * b * p; vNormal_ = a * b * normal; vGrain = position * aSize.xyz + aSeed.xyz * 9.0;
        vAt = aAt.xyz + p + vec3((aSeed.x - 0.75) * 2.2, (aSeed.w - 0.6) * 1.8, (aSeed.z - 0.5) * 2.4) * (1.0 - vBorn) * (1.0 - vBorn);
        vAt += vec3((aSeed.y - 0.6) * 1.4 * gone, -4.6 * gone * gone, (aSeed.z - 0.5) * 1.6 * gone);
        gl_Position = age < -0.45 || gone > 1.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vAt, vNormal_, vGrain; varying float vBorn, vAge;
      void main() {
        vec3 n = normalize(vNormal_);
        float rings = noise(vec3(vGrain.x * 2.0, vGrain.y * 40.0, vGrain.z * 40.0));
        vec3 wood = mix(vec3(0.13, 0.085, 0.05), vec3(0.32, 0.23, 0.15), rings);
        vec3 colour = wood * (uKeyCol * max(dot(n, uKeyDir), 0.0) * 1.8 + mix(uLandCol, uSkyCol, n.y * 0.5 + 0.5) * 1.3 + vec3(1.0, 0.35, 0.08) * max(n.y, 0.0) * 0.6);
        float hot = (1.0 - vBorn) + smoothstep(0.02, 0.4, vAge), veins = smoothstep(0.16, 0.0, abs(noise(vGrain * 13.0) - 0.5));
        colour = mix(colour, vec3(0.02, 0.012, 0.01), smoothstep(0.1, 0.5, vAge));
        colour += mix(vec3(1.0, 0.2, 0.02), vec3(1.0, 0.68, 0.3), veins) * hot * (0.35 + veins * 1.8);
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`}));
  mesh.frustumCulled = false;
  return mesh;
}

// The hare of smoke and lightning: the same body, sixty times as large, seen through
function buildGiant(light) {
  const source = readHareGeometry(), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = source.index;
  for (const [name, attribute] of Object.entries(source.attributes)) geometry.setAttribute(name, attribute);
  geometry.instanceCount = 9;
  const bones = buildBones(), own = {uBones: {value: bones}, uShow: {value: 0}, uBreak: {value: 0}, uFlash: {value: 0}, uLow: {value: 0}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...light, ...own}, transparent: true,
    vertexShader: `${GLSL_NOISE} attribute vec4 aBones, aWeights; attribute vec3 aCoat; uniform mat4 uBones[22]; uniform float uTime, uBreak; varying vec3 vAt, vNormal_, vRest; varying float vHigh, vEye;
      void main() {
        mat4 m = uBones[int(aBones.x + 0.5)] * aWeights.x + uBones[int(aBones.y + 0.5)] * aWeights.y + uBones[int(aBones.z + 0.5)] * aWeights.z + uBones[int(aBones.w + 0.5)] * aWeights.w;
        vHigh = float(gl_InstanceID) / 8.0; vRest = position;
        vEye = step(0.6, aCoat.x) * step(aCoat.x, 1.4);
        float roll = fbm(position * 8.0 + vec3(uTime * 0.5, -uTime * 0.2, 0.0));
        vec3 p = position + normal * ((vHigh - 0.2) * 0.075 + (roll - 0.5) * 0.045) * (1.0 - vEye) - vec3(vHigh * vHigh * 0.1, 0.0, 0.0);
        vec4 at = modelMatrix * m * vec4(p, 1.0);
        at.xyz += (vec3(noise(position * 5.0), noise(position * 5.0 + 9.0), noise(position * 5.0 + 17.0)) - vec3(0.6, 0.75, 0.5)) * uBreak * uBreak * 60.0;
        vAt = at.xyz; vNormal_ = mat3(modelMatrix) * mat3(m) * normal;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uShow, uBreak, uFlash, uLow; varying vec3 vAt, vNormal_, vRest; varying float vHigh, vEye;
      void main() {
        vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt);
        vec3 p = vRest * 6.0 + vec3(uTime * 0.4, -uTime * 0.25, 0.0);
        float puff = fbm(p + fbm(p * 1.7) * 1.1), billow = fbm(p + uKeyDir * 0.35 + fbm(p * 1.7) * 1.1) - puff;
        float thick = smoothstep(0.24, 0.62, puff + (1.0 - vHigh) * 0.5 - vHigh * 0.12 - uBreak * 0.8);
        // seen along its skin, each layer would show as a line of its own: there it fades out, and the smoke gets a soft edge
        thick *= mix(1.0, smoothstep(0.05, 0.6, abs(dot(n, view))), smoothstep(0.0, 0.2, vHigh));
        if (thick * (1.0 - uBreak) < 0.05) discard;
        float edge = pow(1.0 - abs(dot(n, view)), 1.6);
        vec3 grey = mix(vec3(0.02, 0.024, 0.036), vec3(0.17, 0.18, 0.22), smoothstep(0.2, 0.8, puff));
        vec3 colour = grey * (uKeyCol * max(0.25 + 1.5 * smoothstep(-0.2, 1.0, dot(n, uKeyDir)) - billow * 4.0, 0.0) + uSkyCol * (0.6 + 0.6 * n.y));
        colour += uFireCol * smoothstep(0.5, -0.05, vRest.y + (puff - 0.5) * 0.4) * (0.25 + max(billow * 5.0, 0.0));              // the fire lights its belly and its feet
        colour += uKeyCol * edge * 0.16 * smoothstep(-0.4, 0.6, dot(n, uKeyDir));
        // lightning runs through it on the snares, along lines that change with every flash
        vec3 q = vRest * 5.0 + floor(uTime * 7.0) * 1.7;
        float bolt = smoothstep(0.03, 0.0, abs(noise(q + fbm(q * 2.6) * 1.5) - 0.5)) * step(vHigh, 0.05);           // on its innermost layer only, seen through the others
        colour += vec3(0.62, 0.78, 1.0) * (bolt * 3.4 + 0.22 * puff) * uFlash;
        colour = mix(colour, vec3(1.0, 0.55, 0.16) * 2.2, vEye);
        gl_FragColor = vec4(hazed(colour, vAt - (vAt - cameraPosition) * 0.75), clamp(thick * mix(0.97, 0.34, sqrt(vHigh)) + vEye, 0.0, 1.0) * uShow * smoothstep(uLow - 4.0, uLow + 14.0, vAt.y) * (1.0 - uBreak));
      }`}));
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  return Object.assign(mesh, {own, bones, show(pose, matrix) { setBones(pose, bones); mesh.matrix.copy(matrix); mesh.matrixWorldNeedsUpdate = true; }});
}

// Rain in a box round the eye, each drop a thin line
function buildRain(light, random) {
  const count = 3600, list = new Float32Array(count * 6), end = new Float32Array(count * 2);
  for (let n = 0; n < count; n += 1) { const at = [random(), random(), random()]; list.set([...at, ...at], n * 6); end.set([0, 1], n * 2); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  geometry.setAttribute("aEnd", new THREE.BufferAttribute(end, 1));
  const uniforms = {...light, uAmount: {value: 0}};
  const lines = new THREE.LineSegments(geometry, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute float aEnd; uniform float uTime, uAmount; varying float vShine;
      void main() {
        vec3 box = vec3(26.0, 18.0, 26.0), at = position * box; at.y -= uTime * (17.0 + position.x * 6.0); at.x -= uTime * 2.0;
        at = mod(at - cameraPosition, box) - box * 0.5; vShine = smoothstep(13.0, 3.0, length(at)) * step(position.z, uAmount);
        at += cameraPosition + vec3(0.05, 0.42, 0.0) * aEnd;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `uniform vec3 uSkyCol, uKeyCol; varying float vShine; void main() { gl_FragColor = vec4(uSkyCol * 1.5 + uKeyCol * 0.35, vShine * 0.4); }`}));
  lines.frustumCulled = false;
  lines.renderOrder = 8;
  return Object.assign(lines, {uniforms});
}

// Where the other bridges stand while the sea burns: their kind, their height and how far to the side
const ROW = [["stone", 0, -19], ["iron", 5, -36], ["marble", 9, -58], ["rope", 3, 21], ["stone", 11, -84], ["iron", 2, 46]];

export function buildEvents({scene, light, bridges, stepList, random, spans, way}) {
  // each kind once, in an order chance decides, one in each of the loud spans
  const kinds = ["gap", "sea", "phoenix"].map((name) => [random(), name]).sort((a, b) => a[0] - b[0]).map(([, name]) => name);
  const list = spans.map((span, n) => ({...span, kind: kinds[n % 3]}));
  const {shared} = bridges;
  const jumps = list.filter((one) => one.kind === "gap");
  const boards = buildBoards(light, stepList.filter((step) => jumps.some((one) => step.t > one.from + 0.6 && step.t < one.to + 0.5)), random);
  const giant = buildGiant(light), rain = buildRain(light, random);
  const row = ROW.map(([name, y, z]) => { const mesh = bridges.byName[name].makeOne(V(0, y, z), Math.ceil(170 / bridges.byName[name].long)); mesh.visible = false; return {mesh, long: bridges.byName[name].long}; });
  scene.add(boards, giant, rain, ...row.map((one) => one.mesh));

  const LANDS = {gap: "gorge", sea: "coast", phoenix: "heath"}, BRIDGES = {gap: "rope", sea: "marble", phoenix: "rope"};
  const VIEWS = {
    gap: [
      [0, (u, x, tall) => ({eye: V(x + mix(4.6, 3.4, u), mix(0.4, 1.1, u), tall ? 1.4 : 2.0), aim: V(x - 0.4, 0.5, 0), fov: 42})],
      [0.24, (u, x, tall) => ({eye: V(x + mix(3.0, 1.2, u), -2.3, tall ? 1.5 : 1.8), aim: V(x + 0.1, 0.55, 0), fov: 46})],
      [0.48, (u, x, tall) => ({eye: V(x + mix(4.5, -2.5, u), mix(1.3, 2.1, u), tall ? 4.8 : 4.4), aim: V(x - 0.2, tall ? 0.0 : 0.1, 0), fov: 46})],
      [0.74, (u, x, tall) => ({eye: V(x - 1.4, mix(5.4, 3.6, u), 0.9), aim: V(x + 0.7, 0, 0), fov: 46, up: V(1, 0.3, 0)})],
    ],
    sea: [
      [0, (u, x, tall) => ({eye: V(x + mix(9, 6, u), mix(3, 6, u), tall ? 11 : 12), aim: V(x - 3, 0.2, -6), fov: 48})],
      [0.22, (u, x, tall) => ({eye: V(x + mix(4.2, 3.0, u), 1.5, -0.8), aim: V(x - 2, 1.0, -0.6), fov: 46})],
      [0.42, (u, x, tall) => ({eye: V(x + mix(26, 16, u), mix(13, 20, u), tall ? 24 : 30), aim: V(x - 10, 0, -16), fov: 50})],
      [0.68, (u, x, tall) => ({eye: V(x + mix(2.6, 1.9, u), mix(1.0, 1.35, u), 1.0), aim: V(x - 0.5, tall ? 0.75 : 0.85, -0.6), fov: 52})],
      [0.84, (u, x, tall) => ({eye: V(x - 3.4, mix(3.2, 5.0, u), 1.8), aim: V(x + 4, 0, -4), fov: 54})],
    ],
    phoenix: [
      [0, (u, x, tall) => ({eye: V(x + mix(6, 4.4, u), 0.7, tall ? 2.4 : 2.8), aim: V(x - mix(3, 6, u), mix(2.4, 5.5, u), -4), fov: 58})],
      [0.26, (u, x, tall) => ({eye: V(x + mix(3.4, 0.5, u), 0.35, tall ? 5.0 : 4.6), aim: V(x + (tall ? 0 : 0.6), tall ? 3.6 : 2.4, -6), fov: tall ? 62 : 66})],
      [0.55, (u, x, tall) => ({eye: V(x + mix(-20, -4, u), mix(9, 6, u), tall ? 48 : 40), aim: V(x + 4, tall ? 19 : 20, -60), fov: tall ? 58 : 64})],
      [0.76, (u, x, tall) => ({eye: V(x + mix(4.4, 3.2, u), 1.0, 1.7), aim: V(x - 1.2, 1.3, -1.2), fov: 48})],
      [0.88, (u, x, tall) => ({eye: V(x - 4.5, mix(2.8, 4.8, u), 2.6), aim: V(x + 9, 0, -7), fov: 56})],
    ],
  };
  const matrix = new THREE.Matrix4(), turn = new THREE.Matrix4();

  return {list, at: (t) => list.find((one) => t >= one.from && t < one.to),
    zone: (event) => ({bridge: BRIDGES[event.kind], land: LANDS[event.kind], seed: 77 + event.from}),
    // everything the events change is set here for every picture, also outside of them
    set(t, now, {x, pose, land, fire, event}) {
      const u = event ? (t - event.from) / (event.to - event.from) : 0, kind = event?.kind;
      boards.visible = kind === "gap";
      shared.uTo.value = kind === "gap" ? way.x(event.from + 0.55) + 0.35 : 1e5;
      row.forEach(({mesh, long}) => { mesh.visible = kind === "sea"; if (mesh.visible) mesh.put(x, Math.ceil(90 / long)); });
      land.own.uBurning.value = kind === "sea" ? smooth(0, 0.3, u) : 0;
      land.own.uFireAt.value = kind === "sea" ? 3.4 : 0.8;
      if (kind === "sea") light.uFireDir.value.set(-0.45, -0.75, 0.35).normalize(); else light.uFireDir.value.set(-0.92, 0.25, 0.2).normalize();
      fire.own.uGrow.value = kind === "sea" ? 1.35 : 1;
      giant.visible = kind === "phoenix" && u < 0.93;
      const wet = kind === "phoenix" ? smooth(0.74, 0.84, u) : 0;
      rain.visible = wet > 0;
      rain.uniforms.uAmount.value = wet;
      land.own.uRain.value = wet;
      land.own.uGreen.value = kind === "phoenix" ? x - 130 + 420 * smooth(0.78, 1, u) : -1e5;
      if (giant.visible) {
        const rise = smooth(0.02, 0.34, u), big = 58;
        giant.own.uShow.value = smooth(0.0, 0.2, u);
        giant.own.uBreak.value = smooth(0.7, 0.93, u);
        giant.own.uFlash.value = Math.min(1.3, now.snare * 1.2 + now.kick * 0.25);
        giant.own.uLow.value = -11;
        giant.show({...pose, ears: pose.ears * 0.45, tail: pose.tail}, matrix.makeScale(big, big, big).premultiply(turn.makeTranslation(x + mix(-52, 2, rise), mix(-48, 3, rise), -74)));
      }
    },
    view(event, t, x, isTall) {
      const u = (t - event.from) / (event.to - event.from), views = VIEWS[event.kind], place = views.findLastIndex(([from]) => from <= u);
      const from = views[place][0], to = views[place + 1]?.[0] ?? 1;
      return views[place][1](smooth(0, 1, (u - from) / (to - from)), x, isTall);
    }};
}
