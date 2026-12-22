// A sky at sunset over a sea of clouds, and marbles of real-looking glass that mirror and bend that same sky.
import * as THREE from "three";

export const SUN = new THREE.Vector3(-0.42, 0.17, -0.89).normalize();

// The sky in a direction. `storm` 0 is the sunset, 1 the dark violet of the loudest parts. The dome, the clouds and the glass all ask this
const SKY = `uniform float storm, bolt; uniform vec3 sun;
  vec3 skyAt(vec3 way) {
    float high = clamp(way.y, -1.0, 1.0);
    float near = max(dot(way, sun), 0.0);
    vec3 low = mix(vec3(1.0, 0.47, 0.2), vec3(0.55, 0.12, 0.36), storm);
    vec3 middle = mix(vec3(0.72, 0.27, 0.46), vec3(0.2, 0.07, 0.32), storm);
    vec3 top = mix(vec3(0.07, 0.13, 0.4), vec3(0.02, 0.02, 0.1), storm);
    vec3 colour = mix(low, middle, smoothstep(0.0, 0.24, high));
    colour = mix(colour, top, smoothstep(0.16, 0.75, high));
    vec3 under = mix(vec3(0.62, 0.3, 0.4), vec3(0.16, 0.07, 0.24), storm);
    colour = mix(colour, under, smoothstep(0.0, -0.25, high));
    colour += vec3(1.0, 0.5, 0.18) * pow(near, 7.0) * 0.55 * (1.0 - storm * 0.5);
    colour += vec3(1.0, 0.75, 0.45) * pow(near, 90.0) * 0.8;
    colour += vec3(1.0, 0.85, 0.6) * smoothstep(0.9988, 0.9994, near) * 5.0;
    return colour + vec3(0.45, 0.45, 1.0) * bolt * 0.22;
  }`;
const NOISE = `float chance(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float heap(vec2 p) { float sum = 0.0, size = 0.5; for (int step_ = 0; step_ < 5; step_++) { sum += soft(p) * size; p = p * 2.03 + 17.1; size *= 0.5; } return sum; }`;

export function buildSunset() {
  const light = {storm: {value: 0}, bolt: {value: 0}, sun: {value: SUN}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 32), new THREE.ShaderMaterial({
    uniforms: {...light, now: {value: 0}}, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${SKY} ${NOISE} uniform float now; varying vec3 vWay;
      void main() {
        vec3 way = normalize(vWay);
        vec3 colour = skyAt(way);
        if (way.y > 0.02) {                                     // thin high clouds, lit from below by the low sun
          vec2 place = way.xz / (way.y + 0.12);
          float veil = smoothstep(0.5, 0.85, heap(place * vec2(0.9, 2.2) + now * 0.012)) * smoothstep(0.02, 0.2, way.y);
          colour = mix(colour, mix(vec3(1.0, 0.55, 0.42), vec3(0.4, 0.16, 0.45), storm), veil * 0.5);
        }
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  dome.frustumCulled = false;
  dome.renderOrder = -10;

  // The clouds below are real hills that move with the camera's place, so they never end
  const grid = new THREE.PlaneGeometry(1300, 1300, 260, 260).rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(grid, new THREE.ShaderMaterial({
    uniforms: {...light, now: {value: 0}, beat: {value: 0}},
    vertexShader: `${NOISE} uniform float now; varying vec3 vPlace; varying float vHigh;
      float hill(vec2 p) { return pow(heap(p * 0.013 + now * 0.01), 1.6) * 62.0 + heap(p * 0.06) * 7.0; }
      varying vec3 vSide;
      void main() {
        vec4 place = modelMatrix * vec4(position, 1.0);
        float high = hill(place.xz);
        vSide = normalize(vec3(high - hill(place.xz + vec2(4, 0)), 4.0, high - hill(place.xz + vec2(0, 4))));
        place.y += high; vHigh = high; vPlace = place.xyz;
        gl_Position = projectionMatrix * viewMatrix * place;
      }`,
    fragmentShader: `${SKY} ${NOISE} uniform float now, beat; varying vec3 vPlace, vSide; varying float vHigh;
      void main() {
        vec3 way = normalize(vPlace - cameraPosition);
        float far = length(vPlace - cameraPosition);
        float puff = heap(vPlace.xz * 0.11 + now * 0.03);
        vec3 side = normalize(vSide + vec3(puff - 0.5, 0.0, heap(vPlace.zx * 0.12) - 0.5) * 0.7);
        float lit = clamp(dot(side, sun) * 0.9 + 0.35, 0.0, 1.0);
        float deep = smoothstep(4.0, 34.0, vHigh + puff * 9.0);
        vec3 shade = mix(vec3(0.24, 0.16, 0.36), vec3(0.06, 0.035, 0.13), storm);
        vec3 bright = mix(vec3(1.0, 0.66, 0.5), vec3(0.42, 0.2, 0.52), storm);
        vec3 colour = mix(shade, bright, lit * (0.35 + 0.65 * deep));
        colour += vec3(1.0, 0.45, 0.25) * pow(max(dot(way, sun), 0.0), 5.0) * 0.35 * deep;
        colour += vec3(0.5, 0.55, 1.0) * bolt * deep * 0.7 + vec3(1.0, 0.25, 0.55) * beat * (1.0 - deep) * 0.7;     // the valleys glow at each beat
        gl_FragColor = vec4(mix(colour, skyAt(normalize(vec3(way.x, 0.015, way.z))), smoothstep(150.0, 620.0, far)), 1.0);
      }`}));
  sea.frustumCulled = false;
  const group = new THREE.Group();
  group.add(dome, sea);

  return {group, dome, light, show(t, camera, seaHeight, {storm, bolt, beat}) {
    dome.position.copy(camera.position);
    sea.position.set(Math.round(camera.position.x / 5) * 5, seaHeight, Math.round(camera.position.z / 5) * 5);
    dome.material.uniforms.now.value = t;
    sea.material.uniforms.now.value = t;
    sea.material.uniforms.beat.value = beat;
    light.storm.value = storm;
    light.bolt.value = bolt;
  }};
}

// Towers of glass that stand in the clouds and mirror the sky. Light climbs inside each one: `set` gives how high, as a share of the tower
export function buildGlassTowers(count, light) {
  const geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1).toNonIndexed().translate(0, 0.5, 0);
  geometry.computeVertexNormals();
  const lampList = new Float32Array(count * 4);
  geometry.setAttribute("aLamp", new THREE.InstancedBufferAttribute(lampList, 4));
  const material = new THREE.ShaderMaterial({
    uniforms: {...light},
    vertexShader: `attribute vec4 aLamp; varying vec4 vLamp; varying vec3 vPlace, vSide, vSpot;
      void main() {
        vec4 place = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vSide = normalize(mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0], instanceMatrix[0]), dot(instanceMatrix[1], instanceMatrix[1]), dot(instanceMatrix[2], instanceMatrix[2]))));
        vPlace = place.xyz; vSpot = position; vLamp = aLamp;
        gl_Position = projectionMatrix * viewMatrix * place;
      }`,
    fragmentShader: `${SKY} varying vec4 vLamp; varying vec3 vPlace, vSide, vSpot;
      void main() {
        vec3 look = normalize(vPlace - cameraPosition);
        vec3 side = normalize(vSide);
        float far = length(vPlace - cameraPosition);
        float skin = 0.12 + 0.88 * pow(1.0 - clamp(-dot(look, side), 0.0, 1.0), 4.0);
        float high = vSpot.y * vLamp.y;                                   // in the scene's measure, from the foot
        float cell = high / 3.0;
        float wide = fwidth(cell);
        float pane = mix(smoothstep(0.1, 0.1 + wide * 1.5, fract(cell)) * smoothstep(1.0, 1.0 - wide * 1.5, fract(cell)), 0.85, clamp(wide * 2.0, 0.0, 1.0));
        float lit = smoothstep(0.02, -0.02, floor(cell) * 3.0 / vLamp.y - vLamp.x);
        float top = exp(-abs(high / vLamp.y - vLamp.x) * 14.0);
        vec3 tint = 0.5 + 0.5 * cos(6.2832 * (vLamp.z + vSpot.y * 0.22 + vec3(0.0, 0.33, 0.67)));
        tint = mix(tint, vec3(1.0, 0.35, 0.25), 0.25);
        float round_ = fract((atan(vSpot.z, vSpot.x) / 6.2832 + 0.5) * 24.0);
        float fine = clamp(fwidth(atan(vSpot.z, vSpot.x)) * 6.0, 0.0, 1.0);
        pane *= mix(smoothstep(0.03, 0.09, round_) * smoothstep(0.97, 0.91, round_), 0.9, fine);
        // dark blue glass: it takes the sky's light from above, where the evening is blue, and burns only where the sun stands
        vec3 seen = reflect(look, side);
        vec3 glass = vec3(0.025, 0.025, 0.08) + skyAt(normalize(seen + vec3(0.0, 0.35, 0.0))) * vec3(0.4, 0.45, 0.75) * (0.3 + skin);
        glass += vec3(1.0, 0.6, 0.3) * pow(max(dot(normalize(seen), sun), 0.0), 24.0) * 1.6;
        vec3 colour = glass * (0.35 + 0.65 * pane) + tint * pane * (lit * (0.3 + top * 1.6) * (0.6 + vLamp.w));
        if (side.y > 0.5) colour = skyAt(reflect(look, side)) * 0.8 + tint * 0.3 * vLamp.x;
        gl_FragColor = vec4(mix(colour, skyAt(normalize(vec3(look.x, 0.015, look.z))), smoothstep(110.0, 460.0, far) * 0.92), 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const size = new THREE.Vector3();
  mesh.set = (index, x, y, z, wide, high, {turn = 0, level = 0, tint = 0, shine = 0} = {}) => {
    mesh.setMatrixAt(index, matrix.compose(place.set(x, y, z), quaternion.setFromAxisAngle(size.set(0, 1, 0), turn), size.set(wide, high, wide)));
    lampList.set([level, Math.max(high, 0.01), tint, shine], index * 4);
  };
  mesh.finish = () => {
    mesh.instanceMatrix.needsUpdate = true;
    geometry.attributes.aLamp.needsUpdate = true;
  };

  return mesh;
}

// Many glass marbles. Each has coloured ribbons twisted inside; the shader follows the bent look through the glass, so they turn as it rolls.
export function buildGlassMarbles(count, light, {detail = 40, steps = 14} = {}) {
  const geometry = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.7));
  const listDict = {aFirst: new Float32Array(count * 3), aSecond: new Float32Array(count * 3), aKind: new Float32Array(count * 3)};
  for (const [name, list] of Object.entries(listDict)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(list, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: {...light}, defines: {STEPS: steps},
    vertexShader: `attribute vec3 aFirst, aSecond, aKind; varying vec3 vSpot, vEye; varying vec3 vFirst, vSecond, vKind; varying mat3 vTurn;
      void main() {
        mat4 whole = modelMatrix * instanceMatrix;
        float size = length(whole[0].xyz);
        vTurn = mat3(whole) / max(size, 0.00001);
        vSpot = position;
        vEye = transpose(vTurn) * (cameraPosition - whole[3].xyz) / max(size, 0.00001);
        vFirst = aFirst; vSecond = aSecond; vKind = aKind;
        gl_Position = projectionMatrix * viewMatrix * whole * vec4(position, 1.0);
      }`,
    fragmentShader: `${SKY} varying vec3 vSpot, vEye; varying vec3 vFirst, vSecond, vKind; varying mat3 vTurn;
      void main() {
        vec3 side = normalize(vSpot);
        vec3 look = normalize(side - vEye);
        float facing = clamp(-dot(look, side), 0.0, 1.0);
        vec3 bent = refract(look, side, 1.0 / 1.46);
        float way = -2.0 * dot(side, bent);
        // 1. Through the glass: the ribbons, laid over each other from front to back
        vec4 sum = vec4(0.0);
        for (int number = 0; number < STEPS; number++) {
          vec3 at = side + bent * way * (float(number) + 0.5) / float(STEPS);
          float out_ = length(at.xz);
          float turn = atan(at.z, at.x) + at.y * vKind.y;
          float ribbon = cos(turn * vKind.x);
          float thick = smoothstep(0.55, 0.9, ribbon) * smoothstep(0.86, 0.6, length(at)) + smoothstep(0.17, 0.05, out_) * smoothstep(0.9, 0.7, abs(at.y));
          vec3 colour = mix(vFirst, vSecond, smoothstep(-0.3, 0.3, sin(turn * vKind.x * 0.5 + 0.8)));
          colour *= 0.55 + 0.6 * clamp(dot(vTurn * normalize(at + 0.001), sun) * 0.5 + 0.5, 0.0, 1.0);
          float cover = clamp(thick * 4.2 / float(STEPS) * way, 0.0, 1.0);
          sum += (1.0 - sum.a) * vec4(colour * (1.0 + vKind.z * 1.6), 1.0) * cover;
        }
        // 2. What stands behind, upside down as in a real ball of glass, tinted a little
        vec3 leave = side + bent * way;
        vec3 beyond = refract(bent, -normalize(leave), 1.46);
        if (dot(beyond, beyond) < 0.01) beyond = reflect(bent, -normalize(leave));
        vec3 behind = skyAt(normalize(vTurn * beyond)) * mix(vec3(0.92), vFirst + 0.35, 0.35);
        vec3 inside = sum.rgb + (1.0 - sum.a) * behind * 0.85;
        // 3. The mirror of its skin, and the sun and a soft lamp in it
        vec3 mirror = normalize(vTurn * reflect(look, side));
        float skin = 0.045 + 0.95 * pow(1.0 - facing, 5.0);
        vec3 colour = mix(inside, skyAt(mirror), skin);
        colour += vec3(1.0, 0.86, 0.68) * pow(max(dot(mirror, sun), 0.0), 420.0) * 7.0;
        colour += vec3(1.0) * smoothstep(0.93, 0.965, dot(mirror, normalize(vec3(0.45, 0.8, 0.35)))) * 0.75;
        colour += mix(vFirst, vSecond, 0.5) * pow(1.0 - facing, 2.0) * (0.12 + vKind.z * 0.8);
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const first = new THREE.Color();
  const second = new THREE.Color();
  mesh.paint = (index, firstColour, secondColour, {ribbons = 3, twist = 2.4, shine = 0} = {}) => {
    first.set(firstColour).toArray(listDict.aFirst, index * 3);
    second.set(secondColour).toArray(listDict.aSecond, index * 3);
    listDict.aKind.set([ribbons, twist, shine], index * 3);
  };
  mesh.shine = (index, value) => { listDict.aKind[index * 3 + 2] = value; };
  mesh.finish = () => {
    mesh.instanceMatrix.needsUpdate = true;
    for (const name of Object.keys(listDict)) geometry.attributes[name].needsUpdate = true;
  };

  return mesh;
}
