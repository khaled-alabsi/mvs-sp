// The parts only the extreme events of `serpent` need: the inside of a vein with its cells and the dark heart, the splinters of the burst
// glass skin, the mountain that breaks, and splashes.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";
import {buildSkin, NOISE, venom} from "./serpent-glsl.js";

export const VEIN_LONG = 620;            // units from the fang to the heart
export const VEIN_AT = new THREE.Vector3(0, -2000, 0);          // far below the garden, where nothing else is

// The way through the vein: it swerves hard at each fork, left or right
export function veinSpot(d, into = new THREE.Vector3()) {
  let x = Math.sin(d * 0.031) * 7 + Math.sin(d * 0.011) * 9;
  for (let fork = 1; fork <= 6; fork += 1) x += (fork % 2 ? 1 : -1) * (fork % 3 === 0 ? -1 : 1) * 17 * smooth(fork * 82 - 8, fork * 82 + 34, d);
  const y = Math.sin(d * 0.023 + 1) * 8 + Math.sin(d * 0.052) * 3;

  return into.set(x, y, -d).add(VEIN_AT);
}

// A soft living tube along `pointAt(share)`, ribbed and lumpy, seen from inside
function buildVessel(pointAt, long, radius, rings, sides, material) {
  const position = [], coord = [], index = [];
  const here = new THREE.Vector3(), ahead = new THREE.Vector3(), across = new THREE.Vector3(), up = new THREE.Vector3();
  for (let ring = 0; ring <= rings; ring += 1) {
    const share = ring / rings;
    pointAt(share, here);
    pointAt(share + 0.004, ahead);
    ahead.sub(here).normalize();
    across.crossVectors(ahead, up.set(0, 1, 0)).normalize();
    up.crossVectors(across, ahead);
    for (let side = 0; side <= sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const d = share * long;
      const lump = 1 + 0.2 * Math.sin(angle * 3 + d * 0.21) * Math.sin(d * 0.13 + angle) + 0.12 * Math.sin(angle * 5 - d * 0.37) - 0.3 * Math.max(0, Math.sin(d * 0.36 + Math.sin(angle * 2) * 1.4)) ** 6;
      // the way opens into the heart's chamber, and at its end flares past the chamber's own wall, so no edge of it is ever seen
      const wide = radius * lump * (long === VEIN_LONG ? 1 + 1.7 * smooth(VEIN_LONG - 75, VEIN_LONG - 5, d) + 8 * smooth(VEIN_LONG - 14, VEIN_LONG, d) : 1);
      position.push(here.x + (across.x * Math.cos(angle) + up.x * Math.sin(angle)) * wide, here.y + (across.y * Math.cos(angle) + up.y * Math.sin(angle)) * wide,
                    here.z + (across.z * Math.cos(angle) + up.z * Math.sin(angle)) * wide);
      coord.push(d, side / sides);
      if (ring < rings && side < sides) {
        const one = ring * (sides + 1) + side;
        index.push(one, one + sides + 1, one + 1, one + 1, one + sides + 1, one + sides + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aCoord", new THREE.Float32BufferAttribute(coord, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return mesh;
}

export function buildVeinWorld(random) {
  const group = new THREE.Group();
  const flesh = new THREE.ShaderMaterial({
    uniforms: {one: venom.one, two: venom.two, beats: venom.beats, here: {value: 0}, light: {value: 0}},
    side: THREE.DoubleSide,
    vertexShader: "attribute vec2 aCoord; varying vec2 vCoord; varying vec3 vN, vV; void main() { vCoord = aCoord; vN = normalMatrix * normal; vec4 seen = modelViewMatrix * vec4(position, 1.0); vV = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform vec3 one, two; uniform float beats, here, light; varying vec2 vCoord; varying vec3 vN, vV;
      ${NOISE}
      void main() {
        float d = vCoord.x;
        float a = vCoord.y * 6.2832;
        vec3 at = vec3(d * 0.16, cos(a) * 2.6, sin(a) * 2.6);
        vec3 warp = at + vec3(noise3(at * 1.3), noise3(at * 1.3 + 7.0), noise3(at * 1.3 + 13.0)) * 1.4;
        float web = 1.0 - smoothstep(0.0, 0.045, abs(noise3(warp * 1.5) - 0.5));
        float fine = 1.0 - smoothstep(0.0, 0.05, abs(noise3(warp * 3.8) - 0.5));
        // the folds of the wall, dark in their grooves, and the fine muscle rings across it
        float fold = pow(max(0.0, sin(d * 0.36 + sin(a * 2.0) * 1.4)), 4.0);
        float ringed = 0.5 + 0.5 * sin(d * 2.3 + noise3(at * 2.0) * 4.0);
        float cloud = fbm3(warp * 1.1);
        // the height of the wet tissue: thick ridges, its muscle rings and the small vessels that stand out of it
        float ridge = pow(1.0 - abs(noise3(warp * 0.75) * 2.0 - 1.0), 3.0);
        float high = ridge * 0.9 + fold * 1.1 + ringed * 0.12 + (web * 0.3 + fine * 0.1) + noise3(at * 7.0) * 0.07;
        vec3 n = normalize(vN);
        n *= sign(dot(n, vV) + 1e-4);
        vec3 tangentX = normalize(dFdx(-vV)), tangentY = normalize(dFdy(-vV));
        n = normalize(n - (tangentX * dFdx(high) / max(length(dFdx(vV)), 1e-4) + tangentY * dFdy(high) / max(length(dFdy(vV)), 1e-4)) * 0.3);
        float facing = abs(dot(n, normalize(vV)));
        float ring = exp(-5.0 * fract(d / 46.0 - beats));
        float far = length(vV);
        vec3 tint = mix(one, two, smoothstep(0.3, 0.7, noise3(vec3(d * 0.02, 1.0, 2.0))));
        float wet = pow(max(dot(n, normalize(normalize(vV) + vec3(0.4, 0.5, 0.3))), 0.0), 9.0) * 0.22;          // damp tissue, no hard shine
        // small vessels that branch through the wall, dark against the light behind it
        float twig = 1.0 - smoothstep(0.0, 0.03, abs(noise3(warp * 2.4 + 5.0) - 0.5));
        float hair = (1.0 - smoothstep(0.0, 0.04, abs(noise3(warp * 6.5 + 11.0) - 0.5))) * smoothstep(0.35, 0.65, cloud);
        float behind = smoothstep(0.3, 0.8, fbm3(warp * 0.8 + 3.0)) * (1.0 - ridge * 0.7);
        // the poison behind the wall shines through where the tissue is thin, and the vessels stand dark before it
        float thin = smoothstep(0.5, 0.75, fbm3(warp * 0.55 + vec3(beats * 0.15, 0.0, 0.0))) * (1.0 - ridge);
        vec3 colour = vec3(0.2, 0.025, 0.14) * (0.12 + pow(facing, 2.0) * (0.55 + cloud));
        colour += tint * thin * (0.22 + ring * 1.1);
        colour *= 1.0 - (web * 0.8 + fine * 0.4) * 0.85;
        colour += tint * web * thin * (0.1 + ring * 0.7);
        colour *= 1.0 - fold * 0.55;
        colour += vec3(0.42, 0.045, 0.2) * behind * behind * (0.6 + ring * 0.5);          // light coming through the thin wall from behind
        colour = mix(colour, vec3(0.035, 0.0, 0.035), max(twig * 0.75, hair * 0.5));
        colour += vec3(0.25, 0.04, 0.3) * pow(1.0 - facing, 3.0) * (0.3 + ring * 0.6);
        colour += vec3(0.75, 0.6, 0.85) * wet * (0.25 + cloud * 0.5);
        // where the way forks, the other vein's round mouth opens in the wall: dark, ringed with light, its own rings running away
        for (int k = 1; k <= 6; k++) {
          float fork = float(k);
          float swerve = (mod(fork, 2.0) > 0.5 ? 1.0 : -1.0) * (mod(fork, 3.0) < 0.5 ? -1.0 : 1.0);
          float side = swerve > 0.0 ? 0.5 : 0.0;
          float turn = abs(fract(vCoord.y - side + 0.5) - 0.5);
          float mouth = length(vec2((d - fork * 82.0 - 4.0) / 17.0, turn / 0.17));
          if (mouth < 1.7) {
            mouth += (noise3(warp * 2.2) - 0.5) * 0.5;          // a torn, fleshy edge
            vec3 within = vec3(0.012, 0.0, 0.03) + (tint * pow(max(0.0, sin(mouth * 17.0 - beats * 6.2832)), 6.0) * 0.4 + vec3(0.16, 0.02, 0.14)) * mouth * mouth * (cloud * 1.3) * (1.0 - web * 0.7);
            colour = mix(within, colour, smoothstep(0.82, 1.06, mouth));
            colour += tint * exp(-pow((mouth - 1.05) * 8.0, 2.0)) * (0.1 + web * 0.5 + fine * 0.3);
          }
        }
        colour *= 1.0 / (1.0 + far * far * 0.00022);
        colour += mix(vec3(0.02, 0.0, 0.05), tint * 0.18, ring) * (1.0 - 1.0 / (1.0 + far * far * 0.0001));
        colour += vec3(0.5, 0.36, 0.2) * light * smoothstep(${(VEIN_LONG - 150).toFixed(1)}, ${VEIN_LONG.toFixed(1)}, d);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  group.add(buildVessel((share, into) => veinSpot(share * VEIN_LONG, into), VEIN_LONG, 9.5, 420, 56, flesh));
  const start = new THREE.Vector3();
  // the cells of the stream: thin discs of glass, hollowed in the middle, that tumble as they drift
  const cellShape = new THREE.LatheGeometry([[0, -0.09], [0.35, -0.12], [0.66, -0.23], [0.9, -0.19], [1, 0], [0.9, 0.19], [0.66, 0.23], [0.35, 0.12], [0, 0.09]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const cellMaterial = new THREE.ShaderMaterial({
    uniforms: {one: venom.one, two: venom.two, beats: venom.beats},
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN, vV; varying float vPick, vOut;
      void main() {
        vPick = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5);
        vOut = length(position.xz);
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vV = -seen.xyz; vN = normalMatrix * mat3(instanceMatrix) * normal;
        gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform vec3 one, two; uniform float beats; varying vec3 vN, vV; varying float vPick, vOut;
      void main() {
        vec3 n = normalize(vN), v = normalize(vV);
        float facing = abs(dot(n, v));
        vec3 tint = vPick < 0.4 ? vec3(0.1, 0.55, 0.9) : vPick < 0.75 ? one * 0.7 : two;
        float edge = pow(1.0 - facing, 2.0), lip = exp(-pow((vOut - 0.78) * 7.0, 2.0));
        float glint = pow(max(abs(dot(n, normalize(v + vec3(0.4, 0.6, 0.2)))), 0.0), 40.0);
        vec3 colour = tint * (0.1 + edge * 0.9 + lip * 0.3) * (1.0 + exp(-5.0 * fract(beats)) * 0.6) + vec3(1.0) * glint * 0.8;
        gl_FragColor = vec4(colour / (1.0 + dot(vV, vV) * 0.00025), clamp(0.2 + edge * 0.6 + lip * 0.2 + glint, 0.0, 0.9));
      }`,
  });
  const CELLS = 900;
  const cells = new THREE.InstancedMesh(cellShape, cellMaterial, CELLS);
  cells.frustumCulled = false;
  const cellList = Array.from({length: CELLS}, () => {
    const angle = random() * Math.PI * 2;
    return {d: random() * VEIN_LONG, angle, out: 2.6 + random() * 5.6, size: 0.4 + random() ** 2 * 1.4, spin: random() * 6, drift: 4 + random() * 22};
  });
  group.add(cells);
  // the valves: three thin flaps across the way, which fall open before the lens reaches them
  const valveMaterial = new THREE.ShaderMaterial({
    uniforms: {one: venom.one, two: venom.two, beats: venom.beats},
    side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; varying vec3 vV; void main() { vUv = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); vV = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform vec3 one, two; uniform float beats; varying vec2 vUv; varying vec3 vV;
      ${NOISE}
      void main() {
        vec3 at = vec3(vUv.x * 9.0, vUv.y * 4.0, 1.0);
        float cloud = fbm3(at);
        float vessel = 1.0 - smoothstep(0.0, 0.05, abs(noise3(vec3(vUv.x * 13.0 + cloud * 2.0, vUv.y * 3.5, 4.0)) - 0.5));
        float edge = smoothstep(0.9, 0.99, vUv.y);
        float rib = exp(-pow((abs(vUv.x - 0.5) - 0.48) * 22.0, 2.0));
        // cords that fan from the wall to the free edge
        float cord = pow(0.5 + 0.5 * cos((vUv.x - 0.5) * 75.0 / (1.3 - vUv.y * 0.6) + cloud * 4.0), 12.0);
        vec3 tint = mix(one, two, step(0.5, fract(vUv.y * 0.3 + 0.6)));
        vec3 colour = vec3(0.3, 0.05, 0.22) * (0.25 + cloud * 1.1);
        colour *= 1.0 - vessel * 0.8;
        colour += vec3(0.75, 0.5, 0.85) * cord * (0.08 + vUv.y * 0.3);
        colour += mix(vec3(0.9, 0.75, 1.0), tint, 0.5) * (edge * (0.8 + exp(-5.0 * fract(beats))) + rib * 0.3);
        gl_FragColor = vec4(colour / (1.0 + dot(vV, vV) * 0.0002), 1.0);
      }`,
  });
  const FLAP_U = 16, FLAP_V = 18;
  const valveList = [125, 215, 300, 385, 465].map((d, number) => {
    const valve = new THREE.Group();
    veinSpot(d, valve.position);
    valve.lookAt(veinSpot(d - 4));
    const flapList = [0, 1, 2].map((one) => {
      const geometry = new THREE.PlaneGeometry(1, 1, FLAP_U, FLAP_V);
      const mesh = new THREE.Mesh(geometry, valveMaterial);
      mesh.frustumCulled = false;
      valve.add(mesh);
      return {geometry, from: (one / 3) * Math.PI * 2 + number};
    });
    group.add(valve);
    return {d, valve, flapList};
  });
  const layValve = ({flapList}, open) => {
    for (const {geometry, from} of flapList) {
      const spots = geometry.attributes.position, uv = geometry.attributes.uv;
      for (let number = 0; number < spots.count; number += 1) {
        const u = uv.getX(number), v = uv.getY(number);          // across the flap, and from the wall to the free edge
        const angle = from + u * (Math.PI * 2 / 3 - 0.04);
        const radius = 11 * (1 - v * (0.97 - open * 0.62));
        const belly = Math.sin(u * Math.PI);
        spots.setXYZ(number, Math.cos(angle) * radius, Math.sin(angle) * radius, -v * open * 9 - belly * Math.sin(v * Math.PI) * 2.6 * (1 - open * 0.5));
      }
      spots.needsUpdate = true;
    }
  };
  // the heart: two chambers that come to a point, two ears above them and the thick vessels that arch out of it, a dark muscle with burning seams
  const heart = new THREE.Group();
  const heartMaterial = new THREE.ShaderMaterial({
    uniforms: {one: venom.one, two: venom.two, light: flesh.uniforms.light, pump: {value: 0}},
    side: THREE.DoubleSide,
    vertexShader: `uniform float pump; varying vec3 vAt, vN, vV;
      ${NOISE}
      void main() {
        float ridge = noise3(position * 0.45);
        float fine = 1.0 - abs(noise3(position * vec3(0.9, 0.5, 0.9) + ridge * 2.0) * 2.0 - 1.0);
        vec3 at = position + normal * ((ridge - 0.5) * 1.2 + pow(fine, 5.0) * 0.55);
        // the beat squeezes the lower chambers and swells the upper ones
        at *= 1.0 + pump * mix(-0.07, 0.11, smoothstep(-2.0, 7.0, position.y)) + pump * 0.05;
        vAt = position / 13.0; vN = normalMatrix * normal;
        vec4 seen = modelViewMatrix * vec4(at, 1.0); vV = -seen.xyz; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 one, two; uniform float light, pump; varying vec3 vAt, vN, vV;
      ${NOISE}
      void main() {
        vec3 warp = vAt * 3.0 + vec3(noise3(vAt * 5.0), noise3(vAt * 5.0 + 4.0), noise3(vAt * 5.0 + 9.0));
        float seam = 1.0 - smoothstep(0.0, 0.05 + light * 0.1, abs(noise3(warp * 1.6) - 0.5));
        float fibre = noise3(vAt * vec3(22.0, 5.0, 22.0));
        float facing = abs(dot(normalize(vN), normalize(vV)));
        vec3 colour = vec3(0.03, 0.0, 0.035) * (0.4 + fibre * 1.6) + vec3(0.15, 0.6, 0.9) * pow(1.0 - facing, 2.6);
        colour += mix(one, two, smoothstep(-0.3, 0.3, vAt.y)) * seam * (0.6 + pump * 2.4);
        // it turns to light from its seams outward; the muscle between them stays dark, so it keeps its shape
        vec3 lit = vec3(1.0, 0.66, 0.26) * (seam * (0.5 + 0.7 * facing) + pow(1.0 - facing, 2.4) * 0.9) + vec3(0.3, 0.03, 0.12) * (0.2 + fibre * fibre * 1.5) * (0.3 + facing);
        colour = mix(colour, lit, light);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  // a chamber: a ball drawn out into a blunt point below, leaning `tilt`
  const lobe = (radius, long, point, x, y, z, tilt) => {
    const shape = new THREE.SphereGeometry(radius, 56, 44);
    const spots = shape.attributes.position;
    for (let number = 0; number < spots.count; number += 1) {
      const down = clamp(-spots.getY(number) / radius);
      const narrow = 1 - point * down ** 2;
      spots.setXYZ(number, spots.getX(number) * narrow, spots.getY(number) * long * (spots.getY(number) < 0 ? 1.35 : 1), spots.getZ(number) * narrow);
    }
    shape.rotateZ(tilt).translate(x, y, z);
    shape.computeVertexNormals();
    heart.add(new THREE.Mesh(shape, heartMaterial));
  };
  lobe(8.6, 1.15, 0.72, -2.6, -2, 0.6, -0.32);
  lobe(7.2, 1.05, 0.55, 4.6, -0.6, -1, -0.5);
  lobe(5.6, 0.8, 0.2, -6.4, 7, -0.6, 0.5);
  lobe(5.0, 0.85, 0.2, 5.8, 7.2, -1.6, -0.4);
  const pipe = (spotList, thick) => {
    const curve = new THREE.CatmullRomCurve3(spotList.map((spot) => new THREE.Vector3(...spot)));
    heart.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, thick, 24), heartMaterial));
    heart.add(new THREE.Mesh(new THREE.TorusGeometry(thick, thick * 0.2, 10, 28), heartMaterial));
    const mouth = heart.children.at(-1);
    mouth.position.copy(curve.getPointAt(1));
    mouth.lookAt(mouth.position.clone().add(curve.getTangentAt(1)));
  };
  pipe([[-1, 5, 0], [-0.5, 13, 0], [4, 17.5, -1], [10, 15, -3], [12, 7, -6], [12, -6, -9]], 2.7);
  pipe([[2, 4, 2.6], [1, 11, 3.4], [-5, 14, 2], [-12, 14.5, -1], [-22, 17, -6]], 2.3);
  pipe([[-7, 8, -2], [-9, 15, -3], [-10, 24, -5]], 1.9);
  pipe([[-6, -5, -3], [-12, -10, -6], [-22, -13, -9]], 1.7);
  pipe([[6, 7, -2], [14, 9, -3], [24, 13, -7]], 1.6);
  pipe([[4, 16, -1], [4.5, 22, -1], [6, 29, -2]], 1.0);
  pipe([[1, 16.5, -0.6], [0, 22, 0], [-2, 28, 1]], 1.0);
  // small vessels that run over its wall
  for (let number = 0; number < 14; number += 1) {
    const angle = number * 2.4;
    const over = (share) => {
      const turn = angle + Math.sin(share * 5 + number) * 0.35 + share * 0.5, y = 5 - share * 14;
      const wide = 10.4 * Math.sqrt(Math.max(0.04, 1 - ((y + 1) / 13.5) ** 2));
      return [Math.cos(turn) * wide, y, Math.sin(turn) * wide * 0.92];
    };
    const curve = new THREE.CatmullRomCurve3(Array.from({length: 7}, (_, step) => new THREE.Vector3(...over((step / 6) * (0.5 + random() * 0.5)))));
    heart.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.22 + random() * 0.22, 7), heartMaterial));
  }
  veinSpot(VEIN_LONG + 18, heart.position);
  group.add(heart);
  // the chamber round it: far walls of dim cloud with veins of light, never a black hole
  const chamber = new THREE.Mesh(new THREE.SphereGeometry(75, 48, 32), new THREE.ShaderMaterial({
    uniforms: {one: venom.one, two: venom.two, beats: venom.beats},
    side: THREE.BackSide,
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 one, two; uniform float beats; varying vec3 vAt;
      ${NOISE}
      void main() {
        vec3 at = normalize(vAt) * 4.0;
        float cloud = fbm3(at + fbm3(at * 1.7) * 1.5);
        float web = 1.0 - smoothstep(0.0, 0.05, abs(noise3(at * 2.0 + cloud * 2.0) - 0.5));
        float ring = exp(-4.0 * fract(beats - cloud * 2.0));
        vec3 colour = mix(vec3(0.02, 0.01, 0.09), vec3(0.16, 0.03, 0.24), cloud) + mix(one, two, smoothstep(0.35, 0.65, cloud)) * web * (0.1 + ring * 0.4);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  chamber.position.copy(heart.position);
  group.add(chamber);

  const part = new THREE.Object3D();
  const middle = new THREE.Vector3();
  group.show = (t, {light = 0, pump = 0, reached = 0} = {}) => {
    flesh.uniforms.light.value = light;
    heartMaterial.uniforms.pump.value = pump;
    heart.scale.setScalar(1 + light * 0.3);
    cellList.forEach((cell, number) => {
      const d = (cell.d + t * cell.drift) % VEIN_LONG;
      veinSpot(d, middle);
      part.position.set(middle.x + Math.cos(cell.angle + t * 0.4) * cell.out, middle.y + Math.sin(cell.angle + t * 0.4) * cell.out, middle.z);
      part.rotation.set(cell.spin + t * 1.3, cell.spin * 2 + t, 0);
      // the lens never goes into a cell: those close to its way are kept small
      // and the heart's chamber is left clear
      part.scale.setScalar(cell.size * smooth(3, 14, Math.abs(d - reached) + Math.max(0, cell.out - 3.6) * 6) * smooth(VEIN_LONG - 25, VEIN_LONG - 90, d));
      part.updateMatrix();
      cells.setMatrixAt(number, part.matrix);
    });
    cells.instanceMatrix.needsUpdate = true;
    for (const one of valveList) {
      const ahead = one.d - reached;
      one.valve.visible = ahead > -6 && ahead < 130;
      if (one.valve.visible) layValve(one, smooth(34, 8, ahead) * (0.88 + 0.12 * pump));
    }
  };

  return group;
}

// A curved piece of the burst skin: part of a tube with ragged ends, the scales of the body still on it
function buildShell() {
  const shape = new THREE.CylinderGeometry(1.3, 1.3, 1.9, 9, 7, true, -0.75, 1.5).translate(0, 0, -1.3);
  const spots = shape.attributes.position;
  const coord = new Float32Array(spots.count * 2);
  for (let number = 0; number < spots.count; number += 1) {
    const x = spots.getX(number), y = spots.getY(number), angle = Math.atan2(x, spots.getZ(number) + 1.3);
    const ragged = 1 - 0.34 * Math.abs(Math.sin(angle * 5 + y * 2.1)) * Math.abs(y / 0.95) ** 3;
    spots.setY(number, y * ragged);
    spots.setX(number, x * (1 - 0.3 * Math.max(0, y / 0.95) ** 2));
    // beyond the tail's end, where the wave of light never reaches: the old glass stays dark
    coord[number * 2] = 270 + y * 1.5;
    coord[number * 2 + 1] = 0.25 + angle / (Math.PI * 2) * 1.6;
  }
  shape.setAttribute("aCoord", new THREE.BufferAttribute(coord, 2));
  shape.setAttribute("aTone", new THREE.BufferAttribute(new Float32Array(spots.count * 3), 3));
  shape.computeVertexNormals();
  return shape;
}

// The burst skin. Each shell leaves its place on the body as the wave of light passes it, and flies, turns and falls by a formula.
// `place(list)` sets where they start: [{spot, out, at}]; `show(t)`
export function buildShards(random, count = 1300) {
  const mesh = new THREE.InstancedMesh(buildShell(), buildSkin({side: THREE.DoubleSide, scale: 0.42, round: 34}), count);
  mesh.frustumCulled = false;
  const seedList = Array.from({length: count}, () => [random(), random(), random(), random()]);
  let startList = [];
  const part = new THREE.Object3D();
  mesh.place = (list) => { startList = list; };
  mesh.count_ = count;
  mesh.show = (t) => {
    for (let number = 0; number < count; number += 1) {
      const start = startList[number];
      const age = start ? t - start.at : -1;
      if (age < 0 || age > 5) {
        part.scale.setScalar(0);
      } else {
        const [a, b, c, d] = seedList[number];
        const speed = 10 + a * 26;
        const gone = (1 - Math.exp(-age * 1.3)) / 1.3;
        part.position.copy(start.spot).addScaledVector(start.out, speed * gone);
        part.position.x += (b - 0.5) * 14 * gone;
        part.position.y += (c * 12) * gone - age * age * 2.4;
        part.position.z += (d - 0.5) * 14 * gone;
        part.rotation.set(age * (b - 0.5) * 9 + c * 6, age * (c - 0.5) * 9 + d * 6, age * (d - 0.5) * 7);
        part.scale.setScalar((0.4 + d ** 3 * 1.5) * smooth(5, 3.4, age) * smooth(0, 0.08, age));
      }
      part.updateMatrix();
      mesh.setMatrixAt(number, part.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}

const UPWARD = new THREE.Vector3(0, 1, 0);
const SPRAY = 44;
const NEAR_SPRAY = 9;           // drops close before the lens, out of focus

// Drops of venom flung at the lens by a strike: round glass drops with light in them, a few of them close to the lens and out of focus.
// `show(t, at, from, towards)`
export function buildSpray(random) {
  const group = new THREE.Group();
  const glass = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), new THREE.ShaderMaterial({
    uniforms: {one: venom.one}, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vNormal_, vView;
      void main() { vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vNormal_ = normalMatrix * mat3(instanceMatrix) * normal; vView = -seen.xyz;
        gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform vec3 one; varying vec3 vNormal_, vView;
      void main() {
        vec3 n = normalize(vNormal_), view = normalize(vView);
        float facing = max(dot(n, view), 0.0), rim = pow(1.0 - facing, 2.0);
        float glint = pow(max(dot(n, normalize(vec3(-0.45, 0.6, 0.66))), 0.0), 70.0);
        float inside = pow(max(dot(n, normalize(vec3(0.3, -0.5, 0.81))), 0.0), 9.0);          // light gathered at the far side of the drop
        vec3 colour = one * (0.1 + rim * 0.55 + inside * 1.9) + vec3(1.8) * glint + vec3(0.4, 0.55, 0.8) * rim * rim;
        gl_FragColor = vec4(colour, clamp(0.55 + rim * 0.45 + inside * 0.45 + glint, 0.0, 1.0));
      }`,
  }), SPRAY);
  const soft = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {one: venom.one, fade: {value: 1}}, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vAt;
      void main() { vAt = position.xy; vec4 seen = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); seen.xy += position.xy * length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform vec3 one; uniform float fade; varying vec2 vAt;
      void main() {
        float far = length(vAt);
        float edge = smoothstep(1.0, 0.4, far), ring = smoothstep(0.25, 0.7, far) * edge;          // out of focus: no hard rim anywhere
        float glint = smoothstep(0.55, 0.0, length(vAt - vec2(-0.26, 0.3)));
        float inside = smoothstep(0.85, 0.0, length(vAt - vec2(0.18, -0.26)));
        gl_FragColor = vec4(one * (0.3 + ring * 0.6 + inside * 0.8) + vec3(glint * 0.7), edge * (0.16 + ring * 0.22 + inside * 0.14 + glint * 0.35) * fade);
      }`,
  }), NEAR_SPRAY);
  for (const mesh of [glass, soft]) { mesh.frustumCulled = false; group.add(mesh); }
  const seedList = Array.from({length: SPRAY + NEAR_SPRAY}, () => [random() - 0.5, random() - 0.5, random() - 0.5, random()]);
  const part = new THREE.Object3D();
  const way = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3(), high = new THREE.Vector3();
  group.show = (t, at, from, towards) => {
    const age = t - at;
    group.visible = age >= 0 && age < 1.6;
    if (!group.visible) return;
    way.subVectors(towards, from);
    const far = way.length();
    way.normalize();
    across.crossVectors(way, up).normalize();
    const above = new THREE.Vector3().crossVectors(across, way);
    seedList.forEach(([a, b, c, d], number) => {
      // fast at first and slowed by the air, spread wide, and pulled down
      const slowed = (1 - Math.exp(-age * 2.6)) / 2.6;
      if (number < SPRAY) {
        const gone = slowed * far * (1.3 + d * 2.0);
        part.position.copy(from).addScaledVector(way, gone);
        part.position.x += a * gone * 0.95;
        part.position.y += b * gone * 0.75 - age * age * 6;
        part.position.z += c * gone * 0.95;
        const size = (0.05 + d * d * d * 0.17) * smooth(1.6, 0.9, age) * smooth(1.5, 5, part.position.distanceTo(towards)) * smooth(0.6, 4, part.position.distanceTo(from));
        // drawn out along its flight
        part.quaternion.setFromUnitVectors(UPWARD, high.subVectors(part.position, from).normalize());
        part.scale.set(size * 0.85, size * (1.45 + 1.4 * Math.exp(-age * 5)), size * 0.85);
        part.updateMatrix();
        glass.setMatrixAt(number, part.matrix);
      } else {
        // close to the lens, round the edge of the picture: they never cover the mouth
        const turn = (number - SPRAY) * 2.4 + a * 2, out = 0.24 + Math.abs(b) * 0.3;
        const near = Math.max(2.6, far * (1 - 0.72 - d * 0.18 + 0.1 * (1 - smooth(0, 0.5, age))));
        part.position.copy(towards).addScaledVector(way, -near).addScaledVector(across, Math.cos(turn) * out * near).addScaledVector(above, Math.sin(turn) * out * near * 0.65 - age * age);
        part.quaternion.identity();
        part.scale.setScalar((0.035 + d * d * 0.045) * near);
        part.updateMatrix();
        soft.setMatrixAt(number - SPRAY, part.matrix);
      }
    });
    soft.material.uniforms.fade.value = smooth(0, 0.08, age) * smooth(1.6, 0.8, age);
    glass.instanceMatrix.needsUpdate = soft.instanceMatrix.needsUpdate = true;
  };

  return group;
}

export const MOUNTAIN_HIGH = 66;
// How wide the mountain is at the height `y`
export const mountainWide = (y) => 4.5 + 17 * clamp(1 - y / MOUNTAIN_HIGH) ** 1.25;

// The rock's surface at a height and an angle: ledges that wind round it, buttresses and broken crags
function rockSpot(angle, y, into) {
  const ledge = (((y / 8.5 + 0.22 * Math.sin(angle * 3) + 0.1 * Math.sin(angle * 7)) % 1) + 1) % 1;
  const wide = mountainWide(y) * (0.93 + 0.17 * (1 - ledge) ** 2 + 0.09 * Math.abs(Math.sin(angle * 4.5 + y * 0.09 + 1.6 * Math.sin(y * 0.11))) ** 0.5
    + 0.05 * Math.sin(angle * 11 + y * 0.53) * Math.sin(angle * 5 - y * 0.31) + 0.035 * Math.sin(angle * 29 + y * 1.7) * Math.sin(y * 2.1 - angle * 13));
  return {spot: into.set(Math.cos(angle) * wide, y, Math.sin(angle) * wide), ledge};
}

// A black volcano with ledges, cut along jagged cracks into pieces that glow inside; `show(broken)` throws them apart `broken` seconds after it broke
export function buildMountain(random) {
  const group = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.72, metalness: 0.15, vertexColors: true, flatShading: true, side: THREE.DoubleSide});
  // the broken faces are molten
  rock.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      if (!gl_FrontFacing) totalEmissiveRadiance += vec3(1.5, 0.42, 0.07) * (0.55 + 0.45 * sin(vViewPosition.x * 0.7) * sin(vViewPosition.y * 0.9));`);
  };
  rock.customProgramCacheKey = () => "serpent rock";
  const ROUND = 8, EDGES = [0, 15, 31, 48, MOUNTAIN_HIGH], ACROSS = 20, UP_ = 18;
  const pieceList = [];
  const at = new THREE.Vector3();
  const colour = new THREE.Color();
  const side = (k, y) => (k / ROUND) * Math.PI * 2 + 0.14 * Math.sin(y * 0.37 + (k % ROUND) * 2.3) + 0.06 * Math.sin(y * 1.3 + (k % ROUND) * 4.1);
  const wob = (j, angle) => (j === 0 ? 0 : j === 4 ? 2.6 * Math.abs(Math.sin(angle * 4.3)) - 1.6 * Math.abs(Math.sin(angle * 9.1 + 1)) : 3.2 * Math.sin(angle * 5 + j) + 1.3 * Math.sin(angle * 13 + j * 2));
  for (let band = 0; band < 4; band += 1) {
    for (let k = 0; k < ROUND; k += 1) {
      const position = [], tone = [], index = [];
      for (let row = 0; row <= UP_; row += 1) {
        for (let column = 0; column <= ACROSS; column += 1) {
          const y = mix(EDGES[band], EDGES[band + 1], row / UP_);
          const angle = mix(side(k, y), k + 1 === ROUND ? side(0, y) + Math.PI * 2 : side(k + 1, y), column / ACROSS);
          const high = y + mix(wob(band, angle), wob(band + 1, angle), row / UP_);
          const {spot, ledge} = rockSpot(angle, high, at);
          position.push(spot.x, spot.y, spot.z);
          // dark rock, ash on the ledges, red-brown seams, and near the top old streams of lava gone dull
          const streak = Math.max(0, 1 - Math.abs(Math.sin(angle * 6.5 + Math.sin(high * 0.14) * 2.2)) * 7) * smooth(26, 58, high);
          colour.set(0x141319).lerp(new THREE.Color(0x56525e), smooth(0.22, 0.02, ledge)).lerp(new THREE.Color(0x2a1612), smooth(0.4, 0.9, Math.sin(high * 0.55 + angle * 2)));
          colour.lerp(new THREE.Color(0x8c2a08), streak);
          tone.push(colour.r, colour.g, colour.b);
        }
      }
      for (let row = 0; row < UP_; row += 1) {
        for (let column = 0; column < ACROSS; column += 1) {
          const one = row * (ACROSS + 1) + column, two = one + ACROSS + 1;
          index.push(one, two, one + 1, two, two + 1, one + 1);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(tone, 3));
      geometry.setIndex(index);
      geometry.computeBoundingBox();
      const centre = geometry.boundingBox.getCenter(new THREE.Vector3());
      geometry.translate(-centre.x, -centre.y, -centre.z);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, rock);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      const way = new THREE.Vector3(centre.x, 0, centre.z).normalize();
      pieceList.push({mesh, centre, way, speed: 14 + random() * 20, up: (random() - 0.2) * 18, spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5)});
    }
  }
  // the fire inside, seen through the cracks and the crater
  const core = new THREE.Mesh(new THREE.LatheGeometry(Array.from({length: 23}, (_, number) => new THREE.Vector2(mountainWide(number * 3 - 1) * 0.86, number * 3 - 1)), 40),
    new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 0.62, 0.1), side: THREE.DoubleSide}));
  group.add(core);
  // small rocks that only fly when it breaks
  const stone = new THREE.IcosahedronGeometry(1, 0);
  const debris = new THREE.InstancedMesh(stone, new THREE.MeshStandardMaterial({color: 0x1a181e, roughness: 0.7, flatShading: true, emissive: 0x3a0d02}), 420);
  debris.frustumCulled = false;
  group.add(debris);
  const rubble = Array.from({length: 420}, () => {
    const y = random() ** 1.3 * MOUNTAIN_HIGH, angle = random() * Math.PI * 2, out = mountainWide(y) * (0.5 + random() * 0.5);
    return {spot: new THREE.Vector3(Math.cos(angle) * out, y, Math.sin(angle) * out), angle, size: 0.3 + random() ** 3 * 2.6, speed: 16 + random() * 52, up: random() * 42, spin: random() - 0.5};
  });
  const part = new THREE.Object3D();
  group.show = (broken) => {
    for (const one of pieceList) {
      const age = Math.max(0, broken - (1 - one.centre.y / MOUNTAIN_HIGH) * 0.22);
      const gone = (1 - Math.exp(-age * 1.1)) / 1.1;
      // it cracks open before it flies
      one.mesh.position.copy(one.centre).addScaledVector(one.way, one.speed * gone + Math.min(1, broken * 9) * 0.6);
      one.mesh.position.y += one.up * gone - age * age * 3.4;
      one.mesh.rotation.set(one.spin.x * gone * 3, one.spin.y * gone * 2, one.spin.z * gone * 3);
    }
    core.visible = broken < 0.5;
    core.scale.setScalar(1 + Math.min(1, broken * 2) * 0.3);
    debris.visible = broken > 0;
    rubble.forEach((one, number) => {
      const gone = (1 - Math.exp(-broken * 0.9)) / 0.9;
      part.position.copy(one.spot);
      part.position.x += Math.cos(one.angle) * one.speed * gone;
      part.position.z += Math.sin(one.angle) * one.speed * gone;
      part.position.y += one.up * gone - broken * broken * 4;
      part.rotation.set(broken * one.spin * 9, broken * one.spin * 7 + number, number);
      part.scale.setScalar(one.size * smooth(3.4, 1.8, broken));
      part.updateMatrix();
      debris.setMatrixAt(number, part.matrix);
    });
    debris.instanceMatrix.needsUpdate = true;
  };

  return group;
}

// A crest of horns for a head that splits off, another for each: `number` picks how many, how long, how they lean
export function buildCrest(number) {
  const group = new THREE.Group();
  const horn = new THREE.MeshPhysicalMaterial({color: 0x14181f, roughness: 0.22, metalness: 0.6, clearcoat: 1});
  const tip = new THREE.MeshBasicMaterial({color: 0xffffff});
  const [count, long, lean, spread, from] = [[2, 3.6, 0.5, 0.9, 1.6], [5, 1.5, 0.2, 0, 1.2], [4, 2.4, 1.1, 1.2, 1.4], [7, 1.1, 0.7, 0.5, 0.8],
                                             [2, 2.2, -0.35, 1.1, 4.6], [6, 2.0, 0.9, 0.7, 0.9], [4, 3.0, 1.25, 0.4, 0.6], [3, 1.7, 0.1, 1.4, 3.2]][number % 8];
  const paired = spread > 0;
  for (let one = 0; one < count; one += 1) {
    const side = paired ? (one % 2 ? 1 : -1) : 0, step = paired ? Math.floor(one / 2) : one;
    const size = long * (1 - step * 0.14);
    const shape = new THREE.ConeGeometry(0.22 + size * 0.07, size, 7).translate(0, size / 2, 0);
    const part = new THREE.Mesh(shape, horn);
    part.position.set(from + step * (paired ? 0.9 : 0.75), 0.95, side * spread);
    part.rotation.set(side * 0.5, 0, lean + step * 0.12);
    const spark = new THREE.Mesh(new THREE.ConeGeometry(0.07, size * 0.3, 6), tip);
    spark.position.y = size * 0.88;
    part.add(spark);
    group.add(part);
  }
  group.tip = tip;

  return group;
}

// Forked lightning far behind the garden; `show(t, list)` lights the fork of each time in `list` for a quarter of a second
export function buildBolts(random) {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 2.2, 3.4), transparent: true, fog: false});
  const boltList = Array.from({length: 6}, () => {
    const pieceList = [];
    const grow = (from, long, thick, forks) => {
      const to = from.clone().add(new THREE.Vector3((random() - 0.5) * long * 1.5, -long, (random() - 0.5) * long * 0.4));
      const piece = new THREE.CylinderGeometry(thick * 0.8, thick, from.distanceTo(to), 5);
      piece.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize()));
      piece.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
      pieceList.push(piece);
      if (to.y < 6) return;
      grow(to, long, thick * 0.93, forks);
      if (forks > 0 && random() < 0.28) grow(to, long * 0.8, thick * 0.45, forks - 1);
    };
    grow(new THREE.Vector3(0, 110, 0), 9, 0.55, 2);
    const mesh = new THREE.Mesh(mergeGeometries(pieceList), material);
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });
  group.show = (t, list) => {
    for (const bolt of boltList) bolt.visible = false;
    list.forEach((at, number) => {
      const age = t - at;
      if (age < 0 || age > 0.26 || (age > 0.09 && age < 0.13)) return;
      const bolt = boltList[number % boltList.length];
      bolt.visible = true;
      bolt.position.set(((number * 37) % 11 - 5) * 17, 0, -105);
      material.opacity = 1 - smooth(0.14, 0.26, age);
    });
  };

  return group;
}

// Shafts of light: each a thin cone that widens and fades from where it starts. `lay(point)`: point(number, from, way) fills where one starts and
// where it goes, and gives [length, width, power]
export function buildRays(count = 150) {
  const shape = new THREE.CylinderGeometry(1, 0.04, 1, 12, 1, true).translate(0, 0.5, 0);
  const power = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  shape.setAttribute("aPower", power);
  const material = new THREE.ShaderMaterial({
    uniforms: {colour: {value: new THREE.Color(1.0, 0.85, 0.55)}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute float aPower; varying float vPower, vFar; varying vec3 vNormal_, vSeen;
      void main() {
        vPower = aPower; vFar = position.y;
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vSeen = seen.xyz;
        vNormal_ = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 colour; varying float vPower, vFar; varying vec3 vNormal_, vSeen;
      void main() {
        float soft = pow(abs(dot(normalize(vNormal_), normalize(vSeen))), 2.0);
        gl_FragColor = vec4(colour * vPower * soft * pow(1.0 - vFar, 1.6) * smoothstep(0.0, 0.04, vFar), 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(shape, material, count);
  mesh.frustumCulled = false;
  const part = new THREE.Object3D();
  const from = new THREE.Vector3(), way = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  mesh.lay = (point) => {
    for (let number = 0; number < count; number += 1) {
      const [long, wide, strength] = point(number, from, way);
      part.position.copy(from);
      part.quaternion.setFromUnitVectors(up, way.normalize());
      part.scale.set(wide, long, wide);
      part.updateMatrix();
      mesh.setMatrixAt(number, part.matrix);
      power.array[number] = strength;
    }
    mesh.instanceMatrix.needsUpdate = power.needsUpdate = true;
  };

  return mesh;
}

// Clouds of ash and fire that roll out of the broken mountain; `show(broken)`
export function buildDust(random, count = 90) {
  const material = new THREE.ShaderMaterial({
    uniforms: {age: {value: 0}},
    transparent: true, depthWrite: false,
    vertexShader: `uniform float age; attribute vec4 aSeed; varying vec2 vUv; varying vec4 vSeed;
      void main() {
        vUv = uv; vSeed = aSeed;
        float gone = (1.0 - exp(-age * 1.2)) / 1.2;
        float angle = aSeed.x * 6.2832;
        vec3 centre = vec3(cos(angle), 0.0, sin(angle)) * (6.0 + gone * (14.0 + aSeed.y * 34.0));
        centre.y = aSeed.z * 62.0 + gone * (aSeed.w - 0.3) * 24.0;
        vec4 seen = viewMatrix * vec4(centre, 1.0);
        seen.xy += position.xy * (7.0 + gone * (14.0 + aSeed.w * 18.0));
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float age; varying vec2 vUv; varying vec4 vSeed;
      ${NOISE}
      void main() {
        vec2 q = vUv - 0.5;
        float body = noise3(vec3(q * 6.0 + vSeed.xy * 30.0, age * 0.8)) * 0.65 + noise3(vec3(q * 15.0 + vSeed.zw * 30.0, age)) * 0.35;
        float soft = smoothstep(0.5, 0.12, length(q) + (0.5 - body) * 0.45);
        float fire = exp(-age * 2.0) * smoothstep(0.42, 0.75, body);
        vec3 colour = mix(vec3(0.07, 0.055, 0.075), vec3(0.3, 0.22, 0.24), smoothstep(0.35, 0.7, body + q.y * 0.6)) + vec3(2.6, 0.9, 0.2) * fire;
        gl_FragColor = vec4(colour, soft * 0.82 * smoothstep(0.0, 0.12, age) * smoothstep(4.0, 1.6, age));
      }`,
  });
  const shape = new THREE.PlaneGeometry(1, 1);
  shape.setAttribute("aSeed", new THREE.InstancedBufferAttribute(Float32Array.from({length: count * 4}, () => random()), 4));
  const mesh = new THREE.InstancedMesh(shape, material, count);
  const part = new THREE.Object3D();
  for (let number = 0; number < count; number += 1) mesh.setMatrixAt(number, part.matrix);
  mesh.frustumCulled = false;
  mesh.show = (broken) => {
    mesh.visible = broken > 0 && broken < 4;
    material.uniforms.age.value = broken;
  };

  return mesh;
}
