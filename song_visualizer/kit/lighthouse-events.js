// The liquid's two great shapes apart from the sea itself: the wave as high as a mountain behind the tower, and the skin that closes over the
// tower, bursts with light, rises as a sphere and breaks into rain.
import * as THREE from "three";
import {LIQUID, SKY} from "./lighthouse-glsl.js";

export const WAVE = {back: -74, high: 128, half: 210};
export const SPHERE = {radius: 46, lift: 30, liftRadius: 30};

// The wave is two halves of one face, so the beam can cut it: each then falls past its own side
export function buildWave(shared) {
  const own = {uRise: {value: 0}, uDance: {value: 0}, uSplit: {value: 0}, uCut: {value: 0}, uKickWave: {value: 0}};
  const geometry = new THREE.PlaneGeometry(1, 1, 300, 270).translate(0.5, 0.5, 0);
  const buildHalf = (side) => {
    const material = new THREE.ShaderMaterial({
      uniforms: {...shared, ...own, uSide: {value: side}},
      side: THREE.DoubleSide,
      vertexShader: `${SKY}
        uniform float uRise, uDance, uSplit, uSide, uKickWave;
        varying vec3 vSpot; varying vec2 vPlace; varying float vComb;
        // Distance to the middle of the nearest cell of six neighbours, and to its edge
        vec2 cells(vec2 p, float step_) {
          vec2 span = vec2(1.0, 1.7320508) * step_;
          vec2 one = mod(p, span) - span * 0.5;
          vec2 two = mod(p - span * 0.5, span) - span * 0.5;
          vec2 away = dot(one, one) < dot(two, two) ? one : two;
          vec2 q = abs(away) / (step_ * 0.5);
          return vec2(length(away) / (step_ * 0.5), max(q.x, q.x * 0.5 + q.y * 0.8660254));
        }
        void main() {
          float x = position.x * ${WAVE.half.toFixed(1)};
          float v = position.y;
          float ends = 1.0 - smoothstep(0.55, 1.0, position.x);
          float ragged = 0.84 + 0.3 * noise3(vec3(x * uSide * 0.028, uNow * 0.35, 4.0)) + 0.1 * noise3(vec3(x * uSide * 0.11, uNow * 0.8, 9.0));
          float high = ${WAVE.high.toFixed(1)} * uRise * ragged * mix(0.25, 1.0, ends);
          // A hollow face that curls over at the top
          float y = high * sin(v * 1.95) / sin(1.95) * (1.0 - 0.02 * v);
          y = v < 0.8 ? high * pow(v / 0.8, 1.25) : high * (1.0 - pow((v - 0.8) / 0.2, 2.0) * 0.14);
          float z = ${WAVE.back.toFixed(1)} + 24.0 * pow(1.0 - v, 3.0) - 6.0 * sin(v * 3.1416) + 34.0 * pow(smoothstep(0.68, 1.0, v), 1.6) * uRise;
          // Its face breaks into spikes and honeycombs that dance
          vec2 face = vec2(x * uSide, y);
          float area = noise3(vec3(face * 0.022, uNow * 0.5));
          vec2 spikes = cells(face + vec2(0.0, -uNow * 5.0), 11.0);
          vec2 comb = cells(face + vec2(sin(uNow) * 3.0, -uNow * 3.0), 15.0);
          float cone = max(1.0 - spikes.y * 0.95, 0.0);
          float needle = pow(cone, 2.5) * 13.0 * smoothstep(0.62, 0.4, area);
          float wall = pow(smoothstep(0.6, 1.0, comb.y), 2.0) * 5.5 * smoothstep(0.38, 0.6, area);
          float grown = uDance * (0.6 + uKickWave * 0.65) * smoothstep(0.04, 0.2, v) * smoothstep(1.0, 0.86, v);
          z += (needle + wall) * grown + (noise3(vec3(face * 0.09, uNow * 1.2)) - 0.5) * 6.0 * uRise + sin(x * 0.11 + y * 0.05 + uNow * 2.0) * 2.0;
          // Cut: the halves part and crash forward past the lens, left and right of it, still standing high
          vComb = wall * uDance;
          float fall = uSplit * uSplit;
          float wide = x + smoothstep(0.0, 0.35, uSplit) * (11.0 + v * 16.0) + fall * 10.0;
          y *= 1.0 - smoothstep(0.45, 1.0, uSplit) * 0.55;
          y += sin(uSplit * 3.1416) * 12.0 * v;
          z += fall * 190.0 + uSplit * v * 22.0;
          vec4 spot = vec4(uSide * wide, y - 2.0, z, 1.0);
          vSpot = spot.xyz; vPlace = vec2(position.x, v);
          gl_Position = projectionMatrix * viewMatrix * spot;
        }`,
      fragmentShader: `${SKY}
        ${LIQUID}
        uniform float uCut, uSplit;
        varying vec3 vSpot; varying vec2 vPlace; varying float vComb;
        void main() {
          vec3 normal_ = normalize(cross(dFdx(vSpot), dFdy(vSpot)));
          if (dot(normal_, cameraPosition - vSpot) < 0.0) normal_ = -normal_;
          vec3 shiver = vec3(noise3(vSpot * 0.45 + uNow) - 0.5, noise3(vSpot * 0.45 + 17.0) - 0.5, noise3(vSpot * 0.45 + 31.0) - 0.5);
          normal_ = normalize(normal_ + shiver * 0.16);
          vec3 colour = liquidColour(vSpot, normal_, cameraPosition, 0.3);
          float v = vPlace.y;
          // A black mountain against the bright sky, cold where it shines at all
          colour = mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 0.3) * vec3(0.2, 0.27, 0.4);
          // Thin at the crest: the light behind comes through it, clear green, and the lip is torn into white foam
          float thin = smoothstep(0.6, 0.95, v);
          float torn = fbm3(vec3(vSpot.x * 0.09, vSpot.y * 0.13 - uNow * 3.0, uNow * 0.4));
          float veins = smoothstep(0.45, 0.75, fbm3(vec3(vSpot.x * 0.21, vSpot.y * 0.06 - uNow * 1.4, 5.0)));
          colour += vec3(0.08, 0.72, 0.6) * thin * (0.25 + veins * 1.1 + torn * 0.4) * (0.8 + uBeat * 0.4);
          float foam = smoothstep(0.9, 0.99, v + (torn - 0.5) * 0.22);
          foam = max(foam, smoothstep(0.64, 0.78, noise3(vec3(vSpot.x * 0.5, vSpot.y * 0.5 - uNow * 9.0, uNow))) * smoothstep(0.7, 0.92, v));
          colour = mix(colour, vec3(0.85, 0.93, 0.98), foam);
          float streak = smoothstep(0.66, 0.86, fbm3(vec3(vSpot.x * 0.17, vSpot.y * 0.02 - uNow * 0.6, 2.0)));
          colour += (uOther + uGlow) * streak * 0.07 * smoothstep(0.1, 0.8, v);
          // The honeycombs stand out in clear light
          float alive = smoothstep(0.3, 0.75, noise3(vec3(vSpot.xy * 0.035, uNow * 1.6)));
          colour += mix(vec3(0.15, 0.7, 0.9), vec3(0.75, 0.4, 1.0), alive) * smoothstep(1.6, 5.0, vComb) * (0.08 + alive * 0.55 + uBeat * 0.3);
          // The lamp and the side light pick out every spike and comb on the face
          // Never at its foot, where so warm a light reads as brown earth
          colour += vec3(1.0, 0.62, 0.3) * pow(max(dot(normal_, normalize(uLamp - vSpot)), 0.0), 2.0) * pow(1.0 - clamp(dot(normal_, normalize(cameraPosition - vSpot)), 0.0, 1.0), 1.5) * 0.14 * smoothstep(0.25, 0.6, v);
          colour = mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))) * vec3(0.55, 0.8, 1.15), colour, smoothstep(0.05, 0.45, v));
          colour += uOther * pow(max(dot(normal_, uOtherWay), 0.0), 3.0) * 0.22;
          // The edges the beam has cut burn white
          float cooled = 1.0 - smoothstep(0.08, 0.5, uSplit);
          colour += vec3(1.0, 0.72, 0.35) * exp(-vPlace.x * ${(WAVE.half / 2).toFixed(1)} + torn) * uCut * (0.5 + torn * 1.6) * (0.25 + cooled * 0.75);
          colour += vec3(1.0, 0.6, 0.25) * exp(-vPlace.x * ${(WAVE.half / 14).toFixed(1)}) * uCut * cooled * 0.2;
          gl_FragColor = vec4(mist(colour, vSpot, cameraPosition), 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  };
  const group = new THREE.Group();
  group.add(buildHalf(1), buildHalf(-1));

  return {group, show({rise, dance, split, cut, kick}) {
    group.visible = rise > 0.004 && split < 0.995;
    own.uRise.value = rise;
    own.uDance.value = dance;
    own.uSplit.value = split;
    own.uCut.value = cut;
    own.uKickWave.value = kick;
  }};
}

// The outline of a breaking wave, seen along its length: `s` outward from the lens' way, `h` up, both for a wave one unit high. Up its back,
// over its crest, out along the lip that curls in, and back down the hollow under it
const curlAt = (v, lean) => {
  const spots = [
    [[0.8, -0.1], [0.36, 0.14], [0.34, 0.98], [0.0, 1.0]],
    [[0.0, 1.0], [-0.24, 1.015], [-lean * 0.9, 0.98], [-lean, 0.72]],
    [[-lean, 0.72], [-lean * 0.62, 0.87], [-0.02, 0.8], [-0.04, 0.5]],
    [[-0.04, 0.5], [-0.05, 0.27], [-0.17, 0.08], [-0.3, -0.1]],
  ];
  const piece = Math.min(3, Math.floor(v * 4));
  const u = v * 4 - piece;
  const [a, b, c, d] = spots[piece];

  return [0, 1].map((axis) => (1 - u) ** 3 * a[axis] + 3 * (1 - u) ** 2 * u * b[axis] + 3 * (1 - u) * u * u * c[axis] + u ** 3 * d[axis]);
};
const LIP = 0.5;                // the share of the outline where the lip's edge lies
const HALF = 23;                // half its length, so it reaches past the lens
const DRIPS = 46;

// Two waves of the black liquid that stand on both sides of the lens' way and curl their lips over it, threads hanging from the lips. Each
// is black, with the sky in it as one long soft light and a thin line of oil colour on the lip
export function buildGorge(shared, random) {
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared},
    side: THREE.DoubleSide,
    vertexShader: `${SKY}
      attribute float aLip;
      varying vec3 vSpot, vNormal_; varying float vLip, vHigh;
      void main() {
        #ifdef USE_INSTANCING
          vec4 spot = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vLip = 0.0;
        #else
          vec4 spot = modelMatrix * vec4(position, 1.0);
          // A slow heave runs along it
          // All but the lip itself, where the threads hang, heaves in two sizes, so it moves as liquid and not as a sail
          vec3 big = vec3(noise3(spot.xyz * 0.16 + uNow * 0.9), noise3(spot.xyz * 0.16 + 9.0 - uNow * 0.7), noise3(spot.xyz * 0.16 + 21.0 + uNow * 0.8)) - 0.5;
          vec3 small = vec3(noise3(spot.xyz * 0.55 - vec3(0.0, uNow * 2.6, 0.0)), noise3(spot.xyz * 0.55 + 4.0), noise3(spot.xyz * 0.55 + 13.0 + uNow * 1.9)) - 0.5;
          spot.xyz += (big * 2.2 + small * 0.55) * smoothstep(0.01, 0.14, abs(aLip - ${LIP.toFixed(2)})) * smoothstep(-0.5, 2.0, spot.y);
          vLip = aLip;
        #endif
        #ifdef USE_INSTANCING
          vNormal_ = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
        #else
          vNormal_ = mat3(modelMatrix) * normal;
        #endif
        vSpot = spot.xyz; vHigh = position.y;
        gl_Position = projectionMatrix * viewMatrix * spot;
      }`,
    fragmentShader: `${SKY}
      varying vec3 vSpot, vNormal_; varying float vLip, vHigh;
      void main() {
        vec3 view = normalize(cameraPosition - vSpot);
        vec3 normal_ = normalize(vNormal_);
        if (dot(normal_, view) < 0.0) normal_ = -normal_;
        // Ripples run down its skin
        vec3 at = vSpot * vec3(0.7, 0.3, 0.7) + vec3(0.0, uNow * 1.6, 0.0);
        normal_ = normalize(normal_ + (vec3(noise3(at), noise3(at + 9.0), noise3(at + 21.0)) - 0.5) * 0.34);
        float facing = clamp(dot(normal_, view), 0.0, 1.0);
        vec3 ray = reflect(-view, normal_);
        float graze = pow(1.0 - facing, 2.0);
        // Black, with the sky in it as one long soft reflection
        float band = exp(-pow((ray.y - 0.34) * 3.0, 2.0)) * 0.2;
        vec3 sky = uHorizon * 0.75 + uGlow * 0.5 + uOther * 0.12;
        vec3 colour = vec3(0.001, 0.001, 0.003) + uZenith * 0.035 + sky * (band * (0.35 + graze) + graze * graze * 0.09);
        colour += uKey * pow(max(dot(ray, uKeyWay), 0.0), 60.0) * 0.25;
        colour += vec3(1.0, 0.64, 0.3) * pow(max(dot(ray, normalize(uLamp - vSpot)), 0.0), 40.0) * 0.14 * uLampPower;
        colour += sky * uFlash * (0.15 + graze);
        // A thin line of oil colour along the lip, and nowhere else
        float line = exp(-pow((vLip - ${LIP.toFixed(2)}) * 170.0, 2.0));
        vec3 film = 0.5 + 0.5 * cos(6.2832 * (vSpot.x * 0.05 + vSpot.z * 0.04 + vec3(0.0, 0.33, 0.67)));
        colour += mix(sky, film, 0.5) * line * (0.45 + uBeat * 0.3);
        // A thread and its bead show by their wet rims
        #ifdef USE_INSTANCING
          colour += sky * graze * graze * 0.55;
        #endif
        gl_FragColor = vec4(mist(colour, vSpot, cameraPosition), 1.0);
      }`,
  });
  // Heights and lean differ
  const waves = [{high: 12.5, lean: 0.46}, {high: 17, lean: 0.62}].map(({high, lean}) => {
    const geometry = new THREE.PlaneGeometry(1, 1, 90, 128);
    const flat = geometry.attributes.position;
    const lips = new Float32Array(flat.count);
    const tall = (z) => high * Math.pow(Math.max(0, 1 - (z / HALF) ** 2), 0.55) * (0.93 + 0.07 * Math.sin(z * 0.23 + high));
    for (let index = 0; index < flat.count; index += 1) {
      const z = flat.getX(index) * 2 * HALF;
      const v = flat.getY(index) + 0.5;
      const [s, h] = curlAt(v, lean);
      flat.setXYZ(index, s * tall(z), h * tall(z), z);
      lips[index] = v;
    }
    geometry.setAttribute("aLip", new THREE.BufferAttribute(lips, 1));
    geometry.computeVertexNormals();
    const group = new THREE.Group();
    const skin = new THREE.Mesh(geometry, material);
    skin.frustumCulled = false;
    // Threads from the lip, each with its bead
    // A thread of thick liquid: wide where it leaves the lip, drawn to a neck, swelling again into its drop
    const drawnOut = [[0.55, -1], [0.3, -0.86], [0.26, -0.55], [0.45, -0.3], [0.9, -0.13], [1.8, -0.04], [3.4, 0.02]];
    const threads = new THREE.InstancedMesh(new THREE.LatheGeometry(drawnOut.map(([r, y]) => new THREE.Vector2(r, y)), 8), material, DRIPS);
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), material, DRIPS);
    threads.frustumCulled = beads.frustumCulled = false;
    const list = Array.from({length: DRIPS}, () => {
      const z = (random() * 2 - 1) * HALF * 0.88;
      const [s, h] = curlAt(LIP, lean);
      return {x: s * tall(z), y: h * tall(z), z, long: 0.8 + random() ** 2 * 4.2, thick: 0.045 + random() * 0.075, speed: 0.35 + random() * 0.7, phase: random()};
    });
    group.add(skin, threads, beads);

    return {group, threads, beads, list};
  });
  const group = new THREE.Group();
  group.add(...waves.map((wave) => wave.group));
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const still = new THREE.Quaternion();

  // `stands`: for each wave [x, z, the turn of its long way, height share]; `eye`: the lens, on whose side each lip curls
  return {group, show({t, stands, eye}) {
    group.visible = !!stands;
    if (!stands) return;
    waves.forEach(({group: wave, threads, beads, list}, number) => {
      const [x, z, way, share] = stands[number];
      const turn = Math.atan2(Math.cos(way), Math.sin(way));
      wave.position.set(x, 0, z);
      wave.rotation.y = turn;
      // Its outside lies away from the lens
      wave.scale.set((x - eye.x) * Math.cos(turn) - (z - eye.z) * Math.sin(turn) > 0 ? 1 : -1, share, 1);
      list.forEach((one, index) => {
        const age = (t * one.speed + one.phase) % 1;
        const long = one.long * (0.35 + age * 0.9);
        matrix.compose(place.set(one.x, one.y + 0.1, one.z), still, size.set(one.thick, long, one.thick));
        threads.setMatrixAt(index, matrix);
        const bead = one.thick * (0.6 + age * 0.8);
        matrix.compose(place.set(one.x, one.y + 0.1 - long - Math.max(0, age - 0.8) * 14, one.z), still, size.set(bead, bead * 2.1, bead));
        beads.setMatrixAt(index, matrix);
      });
      threads.instanceMatrix.needsUpdate = beads.instanceMatrix.needsUpdate = true;
    });
  }};
}

// In a storm a skirt of the liquid runs up the tower in tongues and tears at the gallery. It never reaches the lamp
export function buildSurge(shared) {
  const own = {uSurge: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, ...own},
    side: THREE.DoubleSide,
    vertexShader: `${SKY}
      uniform float uSurge;
      varying vec3 vSpot; varying float vShare, vTurn, vTop;
      float wideAt(float high) { return 2.55 + 1.75 * pow(1.0 - clamp((high - 5.4) / 23.8, 0.0, 1.0), 1.6); }
      void main() {
        float turn = position.x * 6.2831853;
        float v = position.y;
        vec2 way = vec2(cos(turn), sin(turn));
        // Great tongues that rise and fall, more where the storm comes from
        float big = noise3(vec3(way * 1.9, uNow * 0.85));
        float fine = noise3(vec3(way * 7.0, uNow * 2.1 + 9.0));
        float top = min(31.0, uSurge * (4.0 + 38.0 * pow(big, 1.7) + 10.0 * fine * fine));
        float high = v * top;
        float out_ = wideAt(high) + 0.5 + 12.0 * pow(1.0 - v, 2.6) + (noise3(vec3(way * 5.0, high * 0.4 - uNow * 6.0)) - 0.35) * 2.2 * (0.4 + v);
        vec3 spot = vec3(way.x * out_, high - 1.0 * (1.0 - v), way.y * out_);
        vSpot = spot; vShare = v; vTurn = turn; vTop = top;
        gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0);
      }`,
    fragmentShader: `${SKY}
      ${LIQUID}
      varying vec3 vSpot; varying float vShare, vTurn, vTop;
      void main() {
        vec2 way = vec2(cos(vTurn), sin(vTurn));
        float torn = fbm3(vec3(way * 9.0, vSpot.y * 0.34 - uNow * 5.0));
        if (torn < smoothstep(0.45, 1.0, vShare) * 0.72) discard;
        vec3 normal_ = normalize(cross(dFdx(vSpot), dFdy(vSpot)));
        if (dot(normal_, cameraPosition - vSpot) < 0.0) normal_ = -normal_;
        normal_ = normalize(normal_ + (vec3(noise3(vSpot * 0.9 - uNow * 3.0), noise3(vSpot * 0.9 + 9.0), noise3(vSpot * 0.9 + 21.0)) - 0.5) * 0.45);
        vec3 colour = liquidColour(vSpot, normal_, cameraPosition, 0.2);
        // The torn edges of the tongues are white
        float edge = smoothstep(0.45, 1.0, vShare) * smoothstep(0.12, 0.0, torn - smoothstep(0.45, 1.0, vShare) * 0.72);
        colour += (uKey * 0.5 + 0.25) * edge * 0.8;
        gl_FragColor = vec4(mist(colour, vSpot, cameraPosition), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 220, 60).translate(0.5, 0.5, 0), material);
  mesh.frustumCulled = false;

  return {mesh, show(surge) {
    mesh.visible = surge > 0.02;
    own.uSurge.value = surge;
  }};
}

export function buildShell(shared) {
  const own = {uClose: {value: 0}, uBall: {value: 0}, uShatter: {value: 0}, uGlass: {value: 0}, uFire: {value: 0}, uSpikes: {value: 1}, uSize: {value: SPHERE.radius}, uMiddle: {value: 0}};
  const geometry = new THREE.IcosahedronGeometry(1, 60);
  const spots = geometry.attributes.position;
  const middles = new Float32Array(spots.count * 3);
  for (let index = 0; index < spots.count; index += 3) {
    const middle = [0, 1, 2].map((axis) => (spots.getComponent(index, axis) + spots.getComponent(index + 1, axis) + spots.getComponent(index + 2, axis)) / 3);
    for (let corner = 0; corner < 3; corner += 1) middles.set(middle, (index + corner) * 3);
  }
  geometry.setAttribute("aMiddle", new THREE.BufferAttribute(middles, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, ...own},
    side: THREE.DoubleSide,
    transparent: true,
    vertexShader: `${SKY}
      uniform float uClose, uBall, uShatter, uSpikes, uSize, uMiddle;
      attribute vec3 aMiddle;
      varying vec3 vSpot, vWay; varying float vHigh, vLost;
      float bump(vec3 way) {
        float big = noise3(way * 5.0 + vec3(0.0, -uNow * 1.3, 0.0));
        float fine = noise3(way * 17.0 + vec3(uNow * 0.9));
        return (big - 0.5) * 0.14 + pow(fine, 4.0) * 0.22 * uSpikes * (0.6 + uBeat);
      }
      void main() {
        vec3 way = normalize(position);
        // While it closes it is a dome that grows out of the sea; later a whole ball
        vec3 bent = way;
        if (uBall < 0.001) {
          float up = max(way.y, -0.04) ;
          bent = vec3(way.x, up, way.z);
          bent.xz = normalize(way.xz + 1e-5) * sqrt(max(1.0 - up * up, 0.0));
        }
        float lip = smoothstep(uClose - 0.14, uClose, way.y) * (1.0 - step(0.999, uClose));
        float size = uSize * (1.0 + bump(way) + lip * 0.18 * noise3(way * 11.0 + uNow));
        vec3 spot = bent * size + vec3(0.0, uMiddle, 0.0);
        // Breaking: every piece flies off on its own way, shrinks and falls
        float own_ = hash3(floor(aMiddle * 9.0));
        float gone = clamp(uShatter * (1.6 + own_) - own_ * 0.5, 0.0, 1.0);
        if (gone > 0.0) {
          vec3 heart = normalize(aMiddle) * uSize + vec3(0.0, uMiddle, 0.0);
          spot = mix(spot, heart, smoothstep(0.0, 0.5, gone) * 0.92);
          spot += normalize(aMiddle) * gone * (26.0 + own_ * 40.0);
          spot.y -= gone * gone * (30.0 + own_ * 25.0);
        }
        vSpot = spot; vWay = way; vHigh = way.y; vLost = gone;
        gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0);
      }`,
    fragmentShader: `${SKY}
      ${LIQUID}
      uniform float uClose, uBall, uShatter, uGlass, uFire, uMiddle;
      varying vec3 vSpot, vWay; varying float vHigh, vLost;
      void main() {
        if (uBall < 0.001 && vHigh > uClose + (noise3(vWay * 13.0 + uNow * 2.0) - 0.5) * 0.14) discard;
        if (vLost > 0.985) discard;
        vec3 normal_ = normalize(cross(dFdx(vSpot), dFdy(vSpot)));
        if (dot(normal_, cameraPosition - vSpot) < 0.0) normal_ = -normal_;
        vec3 smooth_ = normalize(vSpot - vec3(0.0, uMiddle, 0.0));
        if (dot(smooth_, cameraPosition - vSpot) < 0.0) smooth_ = -smooth_;
        normal_ = normalize(mix(smooth_, normal_, 0.45) + (vec3(noise3(vSpot * 0.6 + uNow), noise3(vSpot * 0.6 + 9.0), noise3(vSpot * 0.6 + 21.0)) - 0.5) * 0.2);
        vec3 colour = liquidColour(vSpot, normal_, cameraPosition, 0.3);
        float facing = abs(dot(normal_, normalize(cameraPosition - vSpot)));
        // The lip of the closing dome catches the light
        colour += (uGlow + uOther * 0.5 + 0.05) * smoothstep(uClose - 0.1, uClose, vHigh) * (1.0 - step(0.999, uClose)) * 1.3;
        if (uFire > 0.0) {
          vec3 p = vWay * 6.5 + (vec3(noise3(vWay * 9.0), noise3(vWay * 9.0 + 5.0), noise3(vWay * 9.0 + 11.0)) - 0.5) * 1.4;
          float one = crackLine(p.xy + p.z * vec2(0.61, 0.37));
          float two = crackLine(p.zx * 2.9 + p.y * 1.3);
          colour += (vec3(1.0, 0.6, 0.22) * (exp(-one * 20.0) * 1.9 + exp(-two * 20.0) * 0.5) + vec3(0.6, 0.16, 0.04) * 0.09) * uFire * (0.65 + uBeat * 0.7);
          colour += vec3(1.0, 0.8, 0.5) * vLost * 1.5 * uFire;
        }
        float alpha = 1.0 - uGlass * smoothstep(0.1, 0.85, facing) * 0.9;
        if (uGlass > 0.0) alpha = clamp(alpha + dot(colour, vec3(0.22)), 0.0, 1.0);
        gl_FragColor = vec4(mist(colour, vSpot, cameraPosition), alpha);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;

  return {mesh, own};
}
