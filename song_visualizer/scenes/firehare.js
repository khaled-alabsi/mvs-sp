// "Brennt die Brücke": a hare made of embers runs over one endless bridge, and behind it everything burns away.
import * as THREE from "three";
import {buildStage} from "../kit/stage.js";
import {buildHare, buildLight, GLSL_LIGHT, GLSL_NOISE} from "../kit/firehare-coat.js";
import {bound, leap, mixPose, sit, strideOf, upright} from "../kit/firehare-moves.js";

export function buildFirehare({renderer, study = ""}) {
  const stage = buildStage(renderer, {fov: 34, glow: 0.5, glowRadius: 0.55, glowFrom: 0.8, background: 0x5b6670, contrast: 0.25});
  const {scene, camera} = stage;
  const light = buildLight();
  const hare = buildHare(light);
  scene.add(hare);
  const matrix = new THREE.Matrix4();
  const [, kind = "run", from = "side"] = study.split(":");

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: {...light, uWay: {value: 0}},
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uWay; varying vec3 vAt; void main() { float line = smoothstep(0.03, 0.01, abs(fract(vAt.x + uWay) - 0.5));
      gl_FragColor = vec4(vec3(0.16, 0.15, 0.14) * (0.7 + 0.5 * noise(vec3((vAt.x + uWay) * 3.0, vAt.z * 3.0, 0.0))) + line * 0.12, 1.0); }`}));
  scene.add(ground);
  const views = {side: [[0.1, 0.75, 3.4], [0.05, 0.62, 0]], front: [[3.2, 0.9, 0.5], [0, 0.66, 0]], three: [[2.3, 1.0, 2.3], [0.05, 0.66, 0]], head: [[1.35, 1.0, 0.95], [0.6, 0.93, 0]], back: [[-2.4, 1.1, 1.7], [0, 0.6, 0]]};

  return {
    draw(t) {
      const poses = {run: () => bound(t / 12, 1), lope: () => bound(t / 12, 0.35), hop: () => bound(t / 12, 0), sit, up: upright, leap: () => leap(t / 12), stand: () => mixPose(sit(), upright(), (t % 12) / 12)};
      light.uTime.value = t;
      ground.material.uniforms.uWay.value = (t / 12) * strideOf(kind === "run" ? 1 : kind === "lope" ? 0.35 : 0);
      hare.own.uWind.value = kind === "run" ? 1 : 0.2;
      hare.show(poses[kind](), matrix.identity());
      camera.position.set(...views[from][0]);
      camera.lookAt(...views[from][1]);
      stage.render(t);
    },
    facts: () => ({}),
    check: (t) => ({t}),
  };
}
