// The three great events of `dawn`. `pull`: the string of bulbs shoots out, catches the night by its hem, and the sky of
// blue velvet slips fold by fold off a burning morning. `birds`: all birds of the town rise in one wave. `sun`: the sun
// lifts itself, and its light runs over the roofs one after the other.
import * as THREE from "three";
import {V, spot, tube} from "./campervan-stuff.js";
import {GROUND} from "./dawn-city.js";
import {SUN_BEARING} from "./dawn-sky.js";
import {clamp, mix, smooth} from "./song.js";

export function buildPull(stuff, scene, random) {
  const group = new THREE.Group();
  scene.add(group);
  // the night as a cloth: a dome of velvet with stitched stars that hangs from the far side and is drawn down in folds
  const uniforms = {pull: {value: 0}, time: {value: 0}, shown: {value: 0}, deep: {value: new THREE.Color()}};
  const velvet = new THREE.Mesh(new THREE.SphereGeometry(300, 200, 120, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.ShaderMaterial({uniforms,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform float pull, time; varying vec3 d; varying float fold, hem;
      void main() {
        vec3 n = normalize(position);
        float up = asin(clamp(n.y, 0.0, 1.0)) / 1.5708;
        float round = atan(n.z, n.x);
        // the hem rises to the top on the side of the sun first, in five scallops
        float side = dot(normalize(n.xz + 1e-5), vec2(${SUN_BEARING.x.toFixed(3)}, ${SUN_BEARING.z.toFixed(3)})) * 0.5 + 0.5;
        hem = clamp(pull * (0.22 + side * 0.62) + 0.055 * sin(round * 11.0 + pull * 7.0) * min(1.0, pull * 3.0), 0.0, 1.05);
        float at = mix(hem, 1.0, up);
        fold = sin(round * 23.0 + up * 4.0) * 0.6 + sin(round * 9.0 - up * 9.0 + time) * 0.4;
        float bunch = exp(-up * 7.0) * step(0.001, pull);
        float wave = fold * (6.0 + 26.0 * bunch) * min(1.0, pull * 2.5);
        float a = at * 1.5708;
        vec3 p = vec3(cos(a) * cos(round), sin(a), cos(a) * sin(round)) * (300.0 - wave - bunch * 40.0);
        d = vec3(cos(up * 1.5708) * cos(round), sin(up * 1.5708), cos(up * 1.5708) * sin(round));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float pull, time, shown; uniform vec3 deep; varying vec3 d; varying float fold, hem;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5453); }
      void main() {
        float shade = 0.72 + 0.5 * fold * min(1.0, pull * 2.0);
        vec3 colour = deep * shade + vec3(0.14, 0.12, 0.34) * pow(max(0.0, -fold), 2.0) * min(1.0, pull * 2.0);
        vec3 cell = normalize(d) * 62.0, id = floor(cell), at = fract(cell) - 0.5;
        float seed = hash(id);
        float star = step(0.93, seed) * smoothstep(0.3, 0.06, length(at) - 0.12 * max(0.0, 1.0 - abs(at.x) * 14.0) * max(0.0, 1.0 - abs(at.y) * 3.0));
        colour += vec3(1.0, 0.86, 0.55) * star * (0.8 + 0.4 * sin(time * 4.0 + seed * 50.0));
        // the hem is a band of gold thread
        // two fine threads and, between them, a row of little scallops and beads
        float up = asin(clamp(d.y, 0.0, 1.0)) / 1.5708, round = atan(d.z, d.x);
        float thread = smoothstep(0.004, 0.0015, abs(up - 0.01)) + smoothstep(0.004, 0.0015, abs(up - 0.052));
        float scallop = smoothstep(0.004, 0.0015, abs(up - 0.022 - 0.018 * abs(sin(round * 60.0))));
        float bead = smoothstep(0.008, 0.003, length(vec2((fract(round * 19.0986) - 0.5) * 0.052, up - 0.031)));
        colour = mix(colour, vec3(1.0, 0.72, 0.3), min(1.0, thread + scallop + bead) * min(1.0, pull * 3.0));
        gl_FragColor = vec4(colour, shown);
      }`}));
  velvet.frustumCulled = false;
  velvet.renderOrder = -8;
  group.add(velvet);
  // the string of lights that flies out: one long cord looped round the towers
  const loops = [V(3.25, 2.9, -2), V(12, 8, -16), V(19, -1, -31), V(30, 6, -44), V(44, 8, -78), V(20, 20, -92), V(6, 12, -100), V(-24, 26, -96), V(-52, 4, -86), V(-40, 30, -100), V(10, 60, -150), V(70, 80, -200)];
  const curve = new THREE.CatmullRomCurve3(loops);
  const STEPS = 420;
  const cord = stuff.part(group, new THREE.TubeGeometry(curve, STEPS, 0.09, 6), new THREE.MeshBasicMaterial({color: new THREE.Color(0xffc060).multiplyScalar(1.4)}), 0);
  cord.frustumCulled = false;
  const COUNT = 220;
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshBasicMaterial({color: 0xffffff}), COUNT);
  beads.frustumCulled = false;
  group.add(beads);
  const at = new THREE.Matrix4(), colour = new THREE.Color(), points = Array.from({length: COUNT}, (_, n) => curve.getPointAt(n / COUNT));
  return {group,
    draw(u, long, {t, beat, bands, hour}) {
      const out = smooth(0, long * 0.3, u), pulled = smooth(long * 0.16, long * 0.78, u) * (1 - smooth(long * 0.86, long - 0.1, u));
      cord.geometry.setDrawRange(0, Math.floor(STEPS * out) * 6 * 6);
      points.forEach((point, n) => {
        const size = n / COUNT <= out ? 1 + (bands[n % 64] ?? 0) * 1.1 + beat * 0.5 : 0.001;
        beads.setMatrixAt(n, at.makeScale(size, size, size).setPosition(point.x, point.y - 0.4, point.z));
        beads.setColorAt(n, colour.setHSL(0.06 + (n % 7) * 0.012, 0.95, 0.55).multiplyScalar(1.2 + (bands[n % 64] ?? 0)));
      });
      beads.instanceMatrix.needsUpdate = beads.instanceColor.needsUpdate = true;
      uniforms.pull.value = pulled;
      uniforms.time.value = t;
      uniforms.shown.value = smooth(0, 1.2, u) * (1 - smooth(long - 1, long - 0.05, u));
      uniforms.deep.value.set(0x151e80);
      // under the cloth a morning that burns
      return {burn: smooth(0, long * 0.2, u) * (1 - smooth(long * 0.82, long - 0.05, u))};
    }};
}

export function buildBirds(scene, random) {
  const group = new THREE.Group();
  scene.add(group);
  // one bird: a body and two wings that beat in the shader
  const shape = new THREE.BufferGeometry();
  const points = [];
  const tri = (...list) => { for (const point of list) points.push(...point); };
  // the body from beak to fanned tail
  for (const [a, b] of [[[0.2, 0, 0.07], [0.2, 0.07, 0]], [[0.2, 0.07, 0], [0.2, 0, -0.07]], [[0.2, 0, -0.07], [0.2, -0.06, 0]], [[0.2, -0.06, 0], [0.2, 0, 0.07]]]) {
    tri([0.36, 0.01, 0], a, b);
    tri(a, [-0.22, 0.01, 0], b);
  }
  tri([-0.16, 0.01, 0], [-0.42, 0, 0.13], [-0.42, 0, -0.13]);
  // each wing a broad arm and a tip that sweeps back
  for (const side of [-1, 1]) {
    const root = [0.18, 0.02, 0.05 * side], back = [-0.16, 0.02, 0.05 * side], bend = [0.14, 0.03, 0.34 * side], inner = [-0.14, 0.02, 0.32 * side], end = [0.02, 0.02, 0.58 * side], tip = [-0.24, 0, 0.74 * side];
    tri(root, bend, inner);
    tri(root, inner, back);
    tri(bend, end, inner);
    tri(inner, end, tip);
  }
  shape.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  shape.computeVertexNormals();
  const COUNT = 2800;
  const uniforms = {time: {value: 0}};
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x7a3448, emissiveIntensity: 0.8});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = uniforms.time;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float time;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float own = float(gl_InstanceID);
        transformed.y += abs(position.z) * sin(time * 13.0 + own * 1.7) * 0.85;`);
  };
  const flock = new THREE.InstancedMesh(shape, material, COUNT);
  flock.frustumCulled = false;
  group.add(flock);
  const colour = new THREE.Color();
  const seeds = Array.from({length: COUNT}, (_, n) => {
    flock.setColorAt(n, colour.set([0xffc4b8, 0xffa4ac, 0xfff0ec, 0xffd8a8, 0xc8a8d8, 0xf89cb0][n % 6]));
    return {a: random(), b: random(), c: random(), size: 0.6 + random() * 0.65};
  });
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler();
  return {group,
    // a great wave that rises from the roofs, rolls round the terrace at `high` and over it
    draw(u, long, {t, high}) {
      uniforms.time.value = t;
      seeds.forEach((one, n) => {
        const share = clamp((u - one.a * 2.6) / (long - 3.2));
        const angle = -2.6 + share * 6.2 + one.b * 1.5;
        const out = 7 + one.c ** 1.5 * 34 + Math.sin(share * Math.PI) * -3;
        const lift = mix(GROUND + 4, high + 2.5, smooth(0, 0.34, share)) + Math.sin(angle * 2.3 + one.b * 2) * 5 * one.c + (one.b - 0.5) * 9 + smooth(0.72, 1, share) * 34;
        const x = Math.cos(angle) * out, z = Math.sin(angle) * out - 4;
        const size = one.size * smooth(0, 0.05, share) * (1 - smooth(0.92, 1, share));
        euler.set(Math.sin(angle * 3 + one.a * 6) * 0.4, -angle - Math.PI / 2, Math.cos(angle * 2.3 + one.b) * 0.3, "YXZ");
        flock.setMatrixAt(n, at.compose(V(x, lift, z), turn.setFromEuler(euler), V(size, size, size)));
      });
      flock.instanceMatrix.needsUpdate = true;
    }};
}

// the burning ball's radius: a little over twice the 46 it had, which the coordinator called too small
const RADIUS = 98;

export function buildSunrise(scene, random) {
  const group = new THREE.Group();
  scene.add(group);
  const soft = spot();
  // fog that lights up between the towers as the light reaches it
  const banks = Array.from({length: 130}, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: soft, transparent: true, depthWrite: false}));
    group.add(sprite);
    return {sprite, x: (random() - 0.5) * 190, y: GROUND + 2 + random() * 7, z: -random() * 150 + 20, size: 9 + random() * 16};
  });
  const uniforms = {time: {value: 0}, shown: {value: 0}, beat: {value: 0}};
  // one soft burning ball on a card that faces the eye, four times as wide as the ball: its glow and its beams lie
  // behind the town, so that the towers stand in them. The colour is laid over what is behind, the glow added to it
  const ball = new THREE.Mesh(new THREE.PlaneGeometry(RADIUS * 6, RADIUS * 6), new THREE.ShaderMaterial({uniforms, transparent: true, fog: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec2 at; void main() { at = (uv - 0.5) * 6.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time, shown, beat; varying vec2 at;
      void main() {
        float r = length(at), round = atan(at.y, at.x);
        float body = 1.0 - smoothstep(0.93, 1.07, r);
        vec3 core = mix(vec3(1.08, 1.0, 0.84), vec3(1.02, 0.74, 0.28), smoothstep(0.0, 0.7, r));
        core = mix(core, vec3(1.0, 0.42, 0.14), smoothstep(0.62, 1.02, r));
        float out_ = max(0.0, r - 0.96);
        float halo = exp(-out_ * 3.2) * 0.55 + exp(-out_ * 1.1) * 0.16;
        float beam = pow(0.5 + 0.5 * sin(round * 13.0 + sin(round * 5.0 + time * 0.4) * 1.7), 3.0) * 0.6 + pow(0.5 + 0.5 * sin(round * 29.0 - time * 0.7), 6.0) * 0.4;
        beam *= exp(-out_ * 0.85) * (1.0 - smoothstep(2.4, 3.0, r)) * smoothstep(0.9, 1.25, r);
        vec3 glow = vec3(1.0, 0.6, 0.24) * (halo * (1.0 - body) + beam * (0.42 + beat * 0.14));
        gl_FragColor = vec4((core * body + glow * (1.0 - smoothstep(2.5, 3.0, r))) * shown, body * shown);
      }`}));
  ball.renderOrder = -7;
  ball.frustumCulled = false;
  group.add(ball);
  return {group,
    draw(u, long, {t, beat, hour}) {
      const share = u / long;
      const shown = smooth(0, 1.4, u) * (1 - smooth(long - 1.2, long - 0.05, u));
      uniforms.time.value = t;
      uniforms.shown.value = shown;
      uniforms.beat.value = beat;
      // huge, near, soft: it lifts itself out of the roofs
      ball.position.set(SUN_BEARING.x * 260, mix(-96, 42, smooth(0, 0.8, share)), SUN_BEARING.z * 260);
      ball.lookAt(0, ball.position.y, 0);
      const front = mix(130, -150, smooth(0.08, 0.86, share));
      for (const one of banks) {
        const reached = smooth(-6, 14, one.x * SUN_BEARING.x + one.z * SUN_BEARING.z - front);
        one.sprite.position.set(one.x + Math.sin(t * 0.3 + one.z) * 2, one.y + reached * 1.5, one.z);
        one.sprite.scale.set(one.size * 1.7, one.size * 0.5, 1);
        one.sprite.material.opacity = 0.34 * reached * shown;
        one.sprite.material.color.setHSL(0.07, 0.9, 0.55 + reached * 0.1);
      }
      return {front, gold: shown * 1.05, glow: shown};
    }};
}
