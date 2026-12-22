// Molten iron: its skin of dark crust over bright metal, the channel a river of it runs in, the falls that break through the wall, the flood
// that chases the camera down the shaft, and the splashes they throw.
import * as THREE from "three";
import {HAZE_GLSL, HAZE_UNIFORMS, NOISE_GLSL, SHAFT, box, buildGlow, rivetRow, weld} from "./forge-common.js";

// Crust plates that drift on bright metal. `flow` is which way it runs, in the piece's own measure; `ragged` cuts the edges to tongues
function buildMoltenMaterial(uniforms, {scale = 0.35, flow = [0, 0, 1], speed = 4, crust = 0.5, ragged = 0, power = 1, stretch = [1, 1, 1]} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {...uniforms, ...HAZE_UNIFORMS, flow: {value: new THREE.Vector3(...flow).multiplyScalar(speed)}, scale: {value: new THREE.Vector3(...stretch).multiplyScalar(scale)},
               crust: {value: crust}, ragged: {value: ragged}, power: {value: power}},
    side: THREE.DoubleSide,
    vertexShader: `uniform float now; varying vec3 spot; varying vec2 at; varying float far_;
      void main() { spot = position; at = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); far_ = -seen.z; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float now, beat, crust, ragged, power; uniform vec3 flow, scale; varying vec3 spot; varying vec2 at; varying float far_;
      ${NOISE_GLSL} ${HAZE_GLSL}
      void main() {
        vec3 p = (spot - flow * now) * scale;
        vec3 bent = p + (vec3(fNoise(p * 1.3), fNoise(p * 1.3 + 5.0), fNoise(p * 1.3 + 9.0)) - 0.5) * 1.8;
        float cells = abs(fNoise(bent) - 0.5) * 2.0 + abs(fNoise(bent * 2.3 + 3.0) - 0.5);
        float fine = fNoise(p * 7.0);
        float dark = smoothstep(crust * 0.35, crust * 0.35 + 0.22, cells + (fine - 0.5) * 0.2);
        float glowing = fCloud(bent * 0.55 + vec3(0.0, now * 0.3, 0.0));
        vec3 metal = mix(vec3(0.85, 0.1, 0.005), vec3(1.7, 0.55, 0.03), smoothstep(0.3, 0.6, glowing));
        metal = mix(metal, vec3(2.6, 1.7, 0.55), smoothstep(0.62, 0.82, glowing));
        vec3 skin = mix(vec3(0.05, 0.02, 0.022), vec3(0.2, 0.04, 0.015), fine) + vec3(0.5, 0.09, 0.0) * smoothstep(0.55, 0.3, cells);
        vec3 colour = mix(metal * power * (1.0 + beat * 0.55), skin, dark);
        if (ragged > 0.0) {
          float side = abs(at.x - 0.5) * 2.0;
          float torn = fNoise(vec3(at.x * 9.0, at.y * 22.0 - now * 6.0, 1.0)) * 0.65 + fNoise(vec3(at.x * 23.0, at.y * 55.0 - now * 13.0, 4.0)) * 0.35;
          if (torn < (side * side * 0.75 + at.y * 0.22 - 0.1) * ragged) discard;
          colour += vec3(1.4, 0.55, 0.05) * smoothstep(0.6, 1.0, side) * 0.7;
        }
        gl_FragColor = vec4(haze(colour, far_ * 0.6), 1.0);
      }`,
  });
}

// A trough of iron across the shaft with a river in it, along x; its bed is at y = 0
export function buildRiver(iron, uniforms, long = 70) {
  const group = new THREE.Group();
  const walls = [-6.4, 6.4].flatMap((z) => [box(long, 3.6, 1.6, 0, 0.3, z, 0.3), box(long, 0.7, 2.6, 0, 2.3, z, 0.2), box(long, 0.7, 2.4, 0, -1.6, z, 0.2),
                                             ...rivetRow([-long / 2, 1.3, z * 1.135], [long / 2, 1.3, z * 1.135], 60, 0.26),
                                             ...Array.from({length: 11}, (_, number) => box(1.1, 4.6, 2.4, -long / 2 + 3 + number * (long - 6) / 10, 0.3, z, 0.2))]);
  const bed = [box(long, 1.2, 14, 0, -2, 0, 0.3), ...Array.from({length: 8}, (_, number) => box(2, 3, 15, -long / 2 + 5 + number * (long - 10) / 7, -3.6, 0, 0.3))];
  const frame = new THREE.Mesh(weld([...walls, ...bed]), iron);
  frame.castShadow = frame.receiveShadow = true;
  const river = new THREE.PlaneGeometry(long, 11.4, 260, 36).rotateX(-Math.PI / 2);
  const spot = river.attributes.position;
  for (let index = 0; index < spot.count; index += 1) {
    const [x, z] = [spot.getX(index), spot.getZ(index)];
    spot.setY(index, 0.5 + Math.sin(x * 0.9 + z * 0.7) * 0.18 + Math.sin(x * 0.33 - z * 1.4) * 0.24 + Math.sin(x * 2.3 + z * 2.9) * 0.07);
  }
  const material = buildMoltenMaterial(uniforms, {scale: 0.36, flow: [1, 0, 0], speed: 7, crust: 0.55});
  group.add(frame, new THREE.Mesh(river, material));
  for (const half of [-1, 1]) {                                     // what pours over its two ends
    const fall = new THREE.Mesh(buildFallShape(30, 3, 5), buildMoltenMaterial(uniforms, {scale: 1.1, flow: [0, -1, 0], speed: 18, crust: 0.75, ragged: 1.6, stretch: [1.3, 0.32, 1.3]}));
    fall.position.set(half * (long / 2 - 0.5), 0.5, 0);
    fall.rotation.y = half > 0 ? 0 : Math.PI;
    group.add(fall);
  }

  return group;
}

// A fall of metal: it leaves along +x and drops in a curve, getting wider and breaking up. uv.y runs from the lip to its end
function buildFallShape(high, out, wide) {
  const shape = new THREE.PlaneGeometry(1, 1, 18, 50);
  const spot = shape.attributes.position;
  const uvs = shape.attributes.uv;
  for (let index = 0; index < spot.count; index += 1) {
    const across = spot.getX(index);                   // -0.5 to 0.5
    const down = 0.5 - spot.getY(index);               // 0 to 1
    const x = out * Math.sqrt(down) * 2 + (0.25 - across * across) * (1.6 + down * 2) + Math.sin(across * 19 + down * 13) * 0.3 * down;
    spot.setXYZ(index, x, -high * down * down * 0.7 - high * down * 0.3, across * wide * (0.7 + down * 0.8) + Math.sin(down * 17 + across * 7) * 0.4 * down);
    uvs.setXY(index, across + 0.5, down);
  }
  shape.computeVertexNormals();

  return shape;
}

// The falls that burst through the wall. `jetList`: {angle, depth, t, wide}; each starts to pour at its t
export function buildBreach(jetList, iron, uniforms) {
  const group = new THREE.Group();
  const shape = buildFallShape(48, 8, 5.4);
  const thin = buildFallShape(40, 11, 1.7);
  const material = buildMoltenMaterial(uniforms, {scale: 1.15, flow: [0, -1, 0], speed: 26, crust: 0.8, ragged: 1.6, stretch: [1.3, 0.3, 1.3]});
  const hole = weld([new THREE.TorusGeometry(5.6, 1.5, 7, 14).rotateY(Math.PI / 2).scale(1, 0.62, 1),
                     ...Array.from({length: 9}, (_, number) => {
                       const turn = (number / 9) * Math.PI * 2;
                       return box(1.2, 3.4, 1.6, 0, 0, 0, 0.3).rotateX(turn + Math.PI / 2 + 0.3).translate(1.2 + (number % 3) * 0.5, Math.sin(turn) * 4.4, Math.cos(turn) * 6.6);
                     })]);
  const mouth = new THREE.CircleGeometry(1, 24).rotateY(Math.PI / 2).scale(1, 3.4, 5.6);
  const meshList = jetList.map((jet) => {
    const one = new THREE.Group();
    const fall = new THREE.Mesh(shape, material);
    fall.position.x = 2;
    for (const half of [-1, 1]) {                                      // thin strands beside the stream
      const strand = new THREE.Mesh(thin, material);
      strand.position.set(0, -0.6 * (half + 1), half * 3.8);
      fall.add(strand);
    }
    one.add(fall, new THREE.Mesh(hole, iron), new THREE.Mesh(mouth, buildGlow(0xff6a10, 1.5)));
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
      const isBeforeLens = Math.hypot(eye.x, eye.z) > 8 && away < 1.05 && -eye.y > own - 40 && -eye.y < own + 55;
      one.visible = !isBeforeLens && open > 0 && own > depth - 90 && own < depth + 150;
      fall.scale.set(wide * (0.3 + open * 0.7), open ** 0.6, wide * open ** 0.4);
    }
  }};
}

// The flood that comes down after the camera: its underside boils and hangs in drips. `show(t, y)`
export function buildFlood(uniforms) {
  const group = new THREE.Group();
  const disc = new THREE.RingGeometry(0.01, SHAFT - 0.4, 120, 60).rotateX(Math.PI / 2);
  const material = buildMoltenMaterial(uniforms, {scale: 0.27, flow: [1, 0, 0.4], speed: 9, crust: 0.85, power: 0.9});
  material.vertexShader = `uniform float now; varying vec3 spot; varying vec2 at; varying float far_; ${NOISE_GLSL}
    void main() {
      spot = position; at = uv; vec3 p = position;
      float lumps = fCloud(vec3(p.x * 0.11, p.z * 0.11, now * 0.9));
      float drips = pow(fNoise(vec3(p.x * 0.3 + 4.0, p.z * 0.3, now * 0.5)), 5.0);
      p.y -= lumps * 7.0 + drips * 17.0;
      vec4 seen = modelViewMatrix * vec4(p, 1.0); far_ = -seen.z; gl_Position = projectionMatrix * seen;
    }`;
  const skin = new THREE.Mesh(disc, material);
  skin.frustumCulled = false;
  group.add(skin);
  group.show = (y) => { group.position.y = y; };

  return group;
}
