// What is in the air of the effect `wings`: shafts of light through the ceiling, rain, sparks and streaks that rush past the lens, lightning, and
// the flood of morning light through the broken ceiling. All of it is worked out from the time.
import * as THREE from "three";
import {NOISE} from "./wings-glsl.js";
import {buildRandom} from "./song.js";

// Soft beams that widen downwards: each {x, y, z, wide, long, lean}. No edge of them is hard
export function buildShafts(spotList) {
  const uniforms = {colour: {value: new THREE.Color(1, 0.9, 0.7)}, power: {value: 0.3}, time: {value: 0}};
  const shape = new THREE.CylinderGeometry(0.45, 1, 1, 28, 1, true).translate(0, -0.5, 0);
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vSide, vLook, vAt; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vAt = vec3(position.x, position.y, position.z); vec4 seen = viewMatrix * world; vSide = normalize(normalMatrix * normal); vLook = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `${NOISE} uniform vec3 colour; uniform float power, time; varying vec3 vSide, vLook, vAt;
      void main() {
        float face = pow(clamp(abs(dot(normalize(vSide), normalize(vLook))), 0.0, 1.0), 2.6);
        float streak = 0.45 + 0.9 * noise3(vec3(atan(vAt.z, vAt.x) * 5.0, vAt.y * 2.0 - time * 0.2, 3.0));
        float fade = smoothstep(-1.0, -0.55, vAt.y) * smoothstep(0.0, -0.06, vAt.y);
        float near_ = smoothstep(10.0, 90.0, length(vLook));
        gl_FragColor = vec4(colour * power * face * streak * fade * near_, 1.0);
      }`,
  });
  const group = new THREE.Group();
  for (const {x = 0, y = 0, z = 0, wide = 20, long = 400, lean = 0} of spotList) {
    const beam = new THREE.Mesh(shape, material);
    beam.position.set(x, y, z);
    beam.rotation.z = lean;
    beam.scale.set(wide, long, wide);
    beam.frustumCulled = false;
    beam.renderOrder = 4;
    group.add(beam);
  }
  group.uniforms = uniforms;

  return group;
}

// Drops, sparks or dust that fly past the lens as thin streaks: they stand in a box round a middle and come round again. `show` gives their way
export function buildStreaks(count, seed) {
  const random = buildRandom(seed);
  const uniforms = {middle: {value: new THREE.Vector3()}, travel: {value: new THREE.Vector3()}, streak: {value: new THREE.Vector3()}, colour: {value: new THREE.Color()},
                    span: {value: 60}, thick: {value: 0.05}};
  const card = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", card.attributes.position);
  geometry.setIndex(card.index);
  geometry.instanceCount = count;
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(Float32Array.from({length: count * 4}, random), 4));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aSeed; uniform vec3 middle, travel, streak; uniform float span, thick; varying float vShine; varying vec2 vAt;
      void main() {
        vec3 place = aSeed.xyz * span * 2.0 + travel * (0.7 + aSeed.w * 0.6);
        place = middle + mod(place - middle, span * 2.0) - span;
        vec3 along = streak * (0.5 + aSeed.w);
        vec3 toLens = cameraPosition - place;
        vec3 side = normalize(cross(along + vec3(0.0001, 0.0002, 0.0003), toLens));
        vec3 spot = place + along * position.y + side * position.x * thick * (0.5 + aSeed.w);
        vAt = position.xy * 2.0;
        vShine = smoothstep(3.0, 14.0, length(toLens)) * smoothstep(span * 1.4, span * 0.5, length(place - middle));
        gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0);
      }`,
    fragmentShader: "uniform vec3 colour; varying float vShine; varying vec2 vAt; void main() { gl_FragColor = vec4(colour * vShine * max(1.0 - abs(vAt.x), 0.0) * max(1.0 - vAt.y * vAt.y, 0.0), 1.0); }",
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  // `flow`: units a second; `long`: the length of one streak as a time
  mesh.show = ({t, middle, flow, long = 0.03, colour, thick = 0.06, span = 45}) => {
    uniforms.middle.value.copy(middle);
    uniforms.travel.value.copy(flow).multiplyScalar(t);
    uniforms.streak.value.copy(flow).multiplyScalar(long);
    uniforms.colour.value.copy(colour);
    uniforms.thick.value = thick;
    uniforms.span.value = span;
  };

  return mesh;
}

// A fork of lightning from high up to the ground: a bright jagged core with a soft edge and side arms
export function buildLightning(seed, high = 520) {
  const random = buildRandom(seed * 131 + 7);
  const positionList = [];
  const run = (x, y, width, steps, fall) => {
    let [px, py] = [x, y];
    for (let step = 0; step < steps; step += 1) {
      const [nx, ny] = [px + (random() - 0.5) * 46, py - fall / steps];
      const [w0, w1] = [width * (1 - step / steps * 0.8), width * (1 - (step + 1) / steps * 0.8)];
      positionList.push(px - w0, py, 0, px + w0, py, 0, nx + w1, ny, 0, px - w0, py, 0, nx + w1, ny, 0, nx - w1, ny, 0);
      [px, py] = [nx, ny];
      if (width > 1 && random() < 0.28) run(px, py, width * 0.45, 6, fall * 0.28);
    }
  };
  run(0, high, 2.6, 18, high);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 4.0, 6), side: THREE.DoubleSide, fog: false}));
  mesh.visible = false;

  return mesh;
}
