// Molten iron: thick round streams with a bright core, a darker skin and drops that leave them, the worn iron channel a river of it lies in, the
// streams that burst through the wall, the flood that chases the camera down the shaft, and the light they throw on what is round them.
import * as THREE from "three";
import {HAZE_GLSL, HAZE_UNIFORMS, NOISE_GLSL, SHAFT, box, buildIron, rivetRow, weld} from "./forge-common.js";

// Where a stream is after the share `s` of its way: out along +x, then more and more down
const PATH_GLSL = `vec3 path(float s, float out_, float high) { return vec3(out_ * (1.0 - (1.0 - s) * (1.0 - s)), -high * (0.22 * s + 0.78 * s * s), 0.0); }`;

// A round stream: white-orange where it faces the eye, a red skin with dark scabs towards its edges, thicker and thinner as it runs
function buildStreamMaterial(uniforms, {out, high, wide, speed = 1.5}) {
  return new THREE.ShaderMaterial({
    uniforms: {...uniforms, ...HAZE_UNIFORMS, out_: {value: out}, high: {value: high}, wide: {value: wide}, speed: {value: speed}, lean: {value: 0}},
    vertexShader: `uniform float now, out_, high, wide, speed; varying vec3 turned, seen_; varying float along, round_, far_; ${NOISE_GLSL} ${PATH_GLSL}
      void main() {
        float s = position.y, turn = position.x * 6.2831853;
        vec3 middle = path(s, out_, high), ahead = normalize(path(min(1.0, s + 0.02), out_, high) - path(max(0.0, s - 0.02), out_, high));
        vec3 side = vec3(0.0, 0.0, 1.0), up = normalize(cross(side, ahead));
        float run = s * 14.0 - now * speed * 7.0;
        float thick = wide * (1.0 + (fNoise(vec3(run, 3.0, 0.0)) - 0.5) * 0.85 + (fNoise(vec3(run * 2.7, position.x * 5.0, 1.0)) - 0.5) * 0.45) * (1.0 - s * 0.45) * smoothstep(1.0, 0.86, s);
        vec3 way = up * cos(turn) + side * sin(turn);
        vec3 spot = middle + way * thick + side * sin(run * 0.6) * 0.5 * s;
        vec4 seen = modelViewMatrix * vec4(spot, 1.0);
        turned = normalize(mat3(modelViewMatrix) * way); seen_ = seen.xyz; along = s; round_ = position.x; far_ = -seen.z;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float now, beat, speed, high; varying vec3 turned, seen_; varying float along, round_, far_; ${NOISE_GLSL} ${HAZE_GLSL}
      void main() {
        float face = clamp(abs(dot(normalize(turned), normalize(-seen_))), 0.0, 1.0);
        float run = along * high * 0.14 - now * speed * 3.0;
        float streak = fNoise(vec3(sin(round_ * 6.2831853) * 2.2, run, cos(round_ * 6.2831853) * 2.2));
        float fine = fNoise(vec3(round_ * 30.0, run * 4.0, 2.0));
        float heat = clamp(face * face * 0.95 + (streak - 0.5) * 0.9 + (fine - 0.5) * 0.25 - along * 0.18, 0.0, 1.0);
        vec3 colour = mix(vec3(0.16, 0.018, 0.004), vec3(1.0, 0.19, 0.008), smoothstep(0.02, 0.42, heat));
        colour = mix(colour, vec3(2.2, 0.85, 0.08), smoothstep(0.42, 0.72, heat));
        colour = mix(colour, vec3(3.1, 2.3, 1.0), smoothstep(0.74, 0.95, heat));
        gl_FragColor = vec4(haze(colour * (1.0 + beat * 0.35), far_ * 0.6), 1.0);
      }`,
  });
}

// The drops that leave a stream and the splash where it breaks up: round glowing beads on their own ways
function buildDropMaterial(uniforms, {out, high, spread}) {
  return new THREE.ShaderMaterial({
    uniforms: {...uniforms, ...HAZE_UNIFORMS, out_: {value: out}, high: {value: high}, spread: {value: spread}},
    vertexShader: `attribute vec4 aSeed; uniform float now, out_, high, spread; varying vec3 turned, seen_; varying float far_, age; ${PATH_GLSL}
      void main() {
        age = fract(aSeed.x + now * (0.55 + aSeed.y * 0.5));
        float leave = 0.25 + aSeed.z * 0.75;
        vec3 spot = path(min(1.0, leave + age * 0.3), out_, high);
        float turn = aSeed.w * 6.2831853;
        spot += vec3(cos(turn), 0.0, sin(turn)) * age * spread * (0.4 + aSeed.y) + vec3(0.0, sin(age * 3.14159) * 2.4 * (1.0 - aSeed.z) - age * age * 9.0, 0.0);
        float size = (0.08 + aSeed.y * aSeed.y * 0.3) * (1.0 - age * 0.7);
        vec3 shape = position * size; shape.y *= 1.7;
        vec4 seen = modelViewMatrix * vec4(spot + shape, 1.0);
        turned = normalize(normalMatrix * normal); seen_ = seen.xyz; far_ = -seen.z; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float beat; varying vec3 turned, seen_; varying float far_, age; ${HAZE_GLSL}
      void main() {
        float face = clamp(abs(dot(normalize(turned), normalize(-seen_))), 0.0, 1.0);
        vec3 colour = mix(vec3(0.45, 0.05, 0.004), vec3(2.4, 1.0, 0.12), face * face) * (1.0 - age * 0.45);
        gl_FragColor = vec4(haze(colour, far_ * 0.6), 1.0);
      }`,
  });
}

// A round patch of light that the metal throws on what is behind it; faces the camera and lies over the picture
function buildCast(size, power = 0.35) {
  const material = new THREE.ShaderMaterial({
    uniforms: {size: {value: size}, power: {value: power}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "uniform float size; varying vec2 at; void main() { at = position.xy; vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); seen.xy += position.xy * size; seen.z += 3.0; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "uniform float power; varying vec2 at; void main() { float body = max(0.0, 1.0 - length(at)); gl_FragColor = vec4(vec3(1.0, 0.3, 0.03) * body * body * power, 1.0); }",
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;

  return mesh;
}

// The tube of a stream: x goes round it, y along it; the shader puts it in place
function buildTubeShape() {
  const shape = new THREE.PlaneGeometry(1, 1, 16, 70);
  shape.translate(0.5, 0.5, 0);

  return shape;
}

function buildDropShape(count, random) {
  const ball = new THREE.IcosahedronGeometry(1, 1);
  const shape = new THREE.InstancedBufferGeometry();
  shape.setAttribute("position", ball.attributes.position);
  shape.setAttribute("normal", ball.attributes.normal);
  shape.setAttribute("aSeed", new THREE.InstancedBufferAttribute(Float32Array.from({length: count * 4}, () => random()), 4));
  shape.instanceCount = count;

  return shape;
}

// One stream with its drops: it leaves (0, 0, 0) along +x
function buildStream(uniforms, tube, drops, options) {
  const group = new THREE.Group();
  const stream = new THREE.Mesh(tube, buildStreamMaterial(uniforms, options));
  const beads = new THREE.Mesh(drops, buildDropMaterial(uniforms, {...options, spread: options.wide * 2.4}));
  stream.frustumCulled = beads.frustumCulled = false;
  group.add(stream, beads);

  return group;
}

// A skin of crust with bright cracks, drawn out along the way it runs: the surface of a river and the underside of the flood
function buildCrustMaterial(uniforms, {scale = 0.3, speed = 6, open = 0.4, stretch = [0.4, 1, 1.5]} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {...uniforms, ...HAZE_UNIFORMS, scale: {value: new THREE.Vector3(...stretch).multiplyScalar(scale)}, speed: {value: speed}, open: {value: open}},
    side: THREE.DoubleSide,
    vertexShader: "varying vec3 spot; varying float far_; void main() { spot = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); far_ = -seen.z; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float now, beat, speed, open; uniform vec3 scale; varying vec3 spot; varying float far_; ${NOISE_GLSL} ${HAZE_GLSL}
      void main() {
        vec3 p = (spot - vec3(now * speed, 0.0, 0.0)) * scale;
        vec3 bent = p + (vec3(fNoise(p * 0.9), 0.0, fNoise(p * 0.9 + 9.0)) - 0.5) * 2.2;
        float flow = fCloud(bent);
        float vein = 1.0 - smoothstep(0.004 + open * 0.03, 0.02 + open * 0.2, abs(fNoise(bent * 1.6 + 4.0) - 0.5));
        float melt = smoothstep(0.76 - open * 0.56, 0.9 - open * 0.5, flow);
        vec3 skin = vec3(0.05, 0.022, 0.018) * (0.5 + fNoise(p * 9.0) * 1.3) + vec3(0.45, 0.05, 0.0) * smoothstep(0.35, 0.6, flow);
        vec3 metal = mix(vec3(1.2, 0.26, 0.008), vec3(3.0, 1.9, 0.65), smoothstep(0.55, 0.85, fCloud(bent * 2.3 + now * 0.2)));
        vec3 colour = mix(skin, metal * (1.0 + beat * 0.4), max(melt, vein * 0.85));
        gl_FragColor = vec4(haze(colour, far_ * 0.6), 1.0);
      }`,
  });
}

// A trough of worn iron across the shaft, along x: thick walls with a lip, ribs under it, and the metal lying low inside
export function buildRiver(uniforms, random, long = 70) {
  const group = new THREE.Group();
  const iron = buildIron(0x36343a, {rust: 0x5a2a14, much: 0.45, roughness: 0.55, grain: 0.9});
  const lipIron = buildIron(0x5a5458, {rust: 0x6a3218, much: 0.3, roughness: 0.4, metalness: 0.75, grain: 1.4});
  const section = new THREE.Shape([[-8.4, 3.4], [-6.3, 3.4], [-5.2, 0], [5.2, 0], [6.3, 3.4], [8.4, 3.4], [8.4, 2.3], [7.4, 2.3], [5.9, -2.2], [-5.9, -2.2], [-7.4, 2.3], [-8.4, 2.3]]
    .map(([z, y]) => new THREE.Vector2(z, y)));
  const trough = new THREE.ExtrudeGeometry(section, {depth: long, bevelEnabled: false}).translate(0, 0, -long / 2).rotateY(Math.PI / 2);
  const bands = Array.from({length: 9}, (_, number) => {
    const x = -long / 2 + 4 + number * (long - 8) / 8;
    return [box(1.4, 0.8, 17.6, x, -2.6, 0, 0.2), box(1.4, 6.2, 0.9, x, 0.4, -8.1, 0.2), box(1.4, 6.2, 0.9, x, 0.4, 8.1, 0.2), ...rivetRow([x, -1.4, -8.6], [x, 3, -8.6], 4, 0.3), ...rivetRow([x, -1.4, 8.6], [x, 3, 8.6], 4, 0.3)];
  }).flat();
  const rivets = [-1, 1].flatMap((half) => rivetRow([-long / 2, 3.45, half * 7.35], [long / 2, 3.45, half * 7.35], Math.round(long), 0.24));
  const shell = new THREE.Mesh(weld([trough, ...bands]), iron);
  const lip = new THREE.Mesh(weld([...rivets, box(long, 0.45, 0.6, 0, 3.55, -8.4, 0.15), box(long, 0.45, 0.6, 0, 3.55, 8.4, 0.15)]), lipIron);
  shell.castShadow = shell.receiveShadow = true;
  const river = new THREE.PlaneGeometry(long, 11.6, 200, 30).rotateX(-Math.PI / 2);
  const spot = river.attributes.position;
  for (let index = 0; index < spot.count; index += 1) {
    const [x, z] = [spot.getX(index), spot.getZ(index)];
    spot.setY(index, 1 + Math.sin(x * 0.9 + z * 0.7) * 0.14 + Math.sin(x * 0.33 - z * 1.4) * 0.2 - (z / 5.8) ** 6 * 0.4);
  }
  group.add(shell, lip, new THREE.Mesh(river, buildCrustMaterial(uniforms, {scale: 0.34, speed: 7, open: 0.55})));
  const tube = buildTubeShape();
  const drops = buildDropShape(50, random);
  for (const half of [-1, 1]) {                                     // what pours over its two ends
    const fall = buildStream(uniforms, tube, drops, {out: 4, high: 34, wide: 2.2});
    fall.position.set(half * (long / 2 - 0.4), 0.4, 0);
    fall.rotation.y = half > 0 ? 0 : Math.PI;
    group.add(fall);
  }

  return group;
}

// The streams that burst through the wall. `jetList`: {angle, depth, t, wide}; each starts to pour at its t
export function buildBreach(jetList, iron, uniforms, random) {
  const group = new THREE.Group();
  const tube = buildTubeShape();
  const drops = buildDropShape(90, random);
  const main = {out: 15, high: 52, wide: 2.3};
  const thin = {out: 20, high: 44, wide: 0.7};
  const hole = weld([new THREE.TorusGeometry(3.6, 1.3, 8, 16).rotateY(Math.PI / 2),
                     ...Array.from({length: 9}, (_, number) => {
                       const turn = (number / 9) * Math.PI * 2;
                       return box(1.2, 3, 1.4, 0, 0, 0, 0.3).rotateX(turn + Math.PI / 2 + 0.3).translate(1.2 + (number % 3) * 0.5, Math.sin(turn) * 5, Math.cos(turn) * 5);
                     })]);
  const mouth = new THREE.CircleGeometry(2.8, 24).rotateY(Math.PI / 2);
  const mouthGlow = new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 0.7, 0.06)});
  const meshList = jetList.map((jet) => {
    const one = new THREE.Group();
    const fall = buildStream(uniforms, tube, drops, main);
    for (const half of [-1, 1]) {                                      // thin strands beside the stream
      const strand = buildStream(uniforms, tube, drops, thin);
      strand.position.set(0, -0.8 * (half + 1), half * 3);
      fall.add(strand);
    }
    const cast = buildCast(12, 0.14);
    cast.position.set(1, -2, 0);
    one.add(fall, new THREE.Mesh(hole, iron), new THREE.Mesh(mouth, mouthGlow), cast);
    const radius = SHAFT - 1.6;
    one.position.set(Math.cos(jet.angle) * radius, -jet.depth, Math.sin(jet.angle) * radius);
    one.rotation.y = Math.PI - jet.angle;                              // its +x to the axis
    group.add(one);
    return {...jet, one, fall};
  });

  // A fall that would pour right before the lens (on the camera's side of the shaft and near its height) is left out
  return {group, show(t, depth, eye) {
    const facing = Math.atan2(eye.z, eye.x);
    for (const {t: start, depth: own, one, fall, wide, angle} of meshList) {
      const open = Math.min(1, Math.max(0, (t - start) / 0.9));
      const away = Math.abs(Math.atan2(Math.sin(angle - facing), Math.cos(angle - facing)));
      const isBeforeLens = Math.hypot(eye.x, eye.z) > 8 && away < 0.9 && -eye.y > own - 40 && -eye.y < own + 55;
      const isAtLens = Math.hypot(one.position.x - eye.x, one.position.z - eye.z) < 30 && eye.y - one.position.y < 16 && one.position.y - eye.y < 50;
      one.visible = !isBeforeLens && !isAtLens && open > 0 && own > depth - 90 && own < depth + 150;
      fall.scale.set(wide * (0.4 + open * 0.6), open ** 0.6, wide);
    }
  }};
}

// The flood that comes down after the camera: its underside boils and hangs in drips. `show(t, y)`
export function buildFlood(uniforms) {
  const group = new THREE.Group();
  const disc = new THREE.RingGeometry(0.01, SHAFT - 0.4, 120, 60).rotateX(Math.PI / 2);
  const material = buildCrustMaterial(uniforms, {scale: 0.34, speed: 8, open: 0.05, stretch: [0.7, 1, 1.2]});   // mostly dark crust, torn by bright veins
  material.vertexShader = `uniform float now; varying vec3 spot; varying float far_; ${NOISE_GLSL}
    void main() {
      spot = position; vec3 p = position;
      float lumps = fCloud(vec3(p.x * 0.11, p.z * 0.11, now * 0.9));
      float drips = pow(clamp(fNoise(vec3(p.x * 0.3 + 4.0, p.z * 0.3, now * 0.5)), 0.0, 1.0), 5.0);
      p.y -= lumps * 9.0 + drips * 17.0;
      vec4 seen = modelViewMatrix * vec4(p, 1.0); far_ = -seen.z; gl_Position = projectionMatrix * seen;
    }`;
  const skin = new THREE.Mesh(disc, material);
  skin.frustumCulled = false;
  group.add(skin);
  group.show = (y) => { group.position.y = y; };

  return group;
}
