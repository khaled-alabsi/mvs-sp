// The things only the loudest parts bring: a row of iron towers that burst as he charges through them, and the wave of his roar.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {clamp} from "./song.js";

const LAYERS = 11;
const HIGH = 2.1;

// `towerList` holds {x, z, t, seed, high}: it stands until `t`, then bursts away along +x
export function buildTowers(towerList, random) {
  const group = new THREE.Group();
  // riveted plates of rusted iron: a bright worn rim, streaks, and a seam of fire in some
  const iron = new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 0.5, roughness: 0.46});
  iron.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBlock; varying float vOwn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBlock = position; vOwn = fract(float(gl_InstanceID) * 0.37);");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vBlock; varying float vOwn;
        float tHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tSoft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(tHash(i), tHash(i + vec2(1, 0)), f.x), mix(tHash(i + vec2(0, 1)), tHash(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 b = abs(vBlock) / vec3(1.15, 0.99, 1.15);
        float rim = smoothstep(0.82, 0.9, max(min(b.x, b.y), max(min(b.y, b.z), min(b.x, b.z))));
        float rust = tSoft(vec2((vBlock.x + vBlock.z) * 2.6 + vOwn * 30.0, vBlock.y * 0.9)) * 0.65 + tSoft((vBlock.xz + vBlock.y) * 7.0) * 0.35;
        vec3 plate = mix(vec3(0.075, 0.055, 0.06), vec3(0.34, 0.13, 0.05), smoothstep(0.42, 0.72, rust)) * (0.75 + vOwn * 0.6);
        float rivet = 1.0 - smoothstep(0.05, 0.08, length(vec2(fract((vBlock.x + vBlock.z) * 1.9) - 0.5, (abs(vBlock.y) - 0.72) * 1.9)));
        diffuseColor.rgb = mix(plate, vec3(0.6, 0.45, 0.36), max(rim, rivet * 0.7));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float seam = (1.0 - smoothstep(0.02, 0.07, abs(vBlock.y + (tSoft(vec2((vBlock.x - vBlock.z) * 3.0, vOwn * 9.0)) - 0.5) * 0.5))) * step(0.7, vOwn);
        totalEmissiveRadiance += vec3(1.3, 0.45, 0.06) * seam;`);
  };
  const window_ = new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 0.95, 0.18)});
  const blockShape = new RoundedBoxGeometry(2.3, HIGH * 0.94, 2.3, 2, 0.16);
  const perTower = LAYERS * 4;
  const blocks = new THREE.InstancedMesh(blockShape, iron, towerList.length * perTower);
  const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.8, 0.34), window_, towerList.length * perTower);
  for (const mesh of [blocks, lights]) {
    mesh.frustumCulled = false;
    mesh.castShadow = mesh === blocks;
    group.add(mesh);
  }
  const pieceList = towerList.flatMap((tower) => Array.from({length: perTower}, (_, number) => {
    const layer = Math.floor(number / 4);
    const [u, w] = [number % 2 ? 1 : -1, number % 4 < 2 ? 1 : -1];
    const isGone = layer >= tower.high;
    return {tower, isGone, x: tower.x + u * 1.18, y: (layer + 0.5) * HIGH, z: tower.z + w * 1.18, lit: (number * 7 + Math.round(tower.seed * 11)) % 5 === 0,
            speed: [14 + random() * 34, -2 + random() * 16 + layer * 1.2, w * (5 + random() * 24)], spin: [random() * 8 - 4, random() * 8 - 4, random() * 8 - 4], late: random() * 0.05 + layer * 0.012, side: [u, w]};
  }));
  const place = new THREE.Object3D();

  // `eye`: a block this near the camera is left out, so none fills the picture
  return {group, show(t, seen, eye) {
    group.visible = seen;
    if (!seen) return;
    pieceList.forEach((piece, index) => {
      const age = t - piece.tower.t - piece.late;
      let [x, y, z] = [piece.x, piece.y, piece.z];
      place.rotation.set(0, 0, 0);
      if (age > 0) {
        const land = (piece.speed[1] + Math.sqrt(piece.speed[1] ** 2 + 4 * 13 * piece.y)) / 26;
        const flown = Math.min(age, land);
        x += piece.speed[0] * flown;
        y = Math.max(0.9, piece.y + piece.speed[1] * flown - 13 * flown * flown);
        z += piece.speed[2] * flown;
        place.rotation.set(piece.spin[0] * flown, piece.spin[1] * flown, piece.spin[2] * flown);
      }
      place.position.set(x, y, z);
      const near = clamp((place.position.distanceTo(eye) - 13) / 5);
      place.scale.setScalar(piece.isGone ? 0 : near * clamp(1.9 - age * 0.9));        // what has burst crumbles away, so it never buries him
      place.updateMatrix();
      blocks.setMatrixAt(index, place.matrix);
      place.position.set(x + piece.side[0] * 1.12, y, z + piece.side[1] * 1.12);
      place.scale.setScalar(piece.isGone || !piece.lit || age > 0 ? 0 : 1);
      place.updateMatrix();
      lights.setMatrixAt(index, place.matrix);
    });
    blocks.instanceMatrix.needsUpdate = true;
    lights.instanceMatrix.needsUpdate = true;
  }};
}

// The wave of the roar: a wall of light that runs out over the plain, and a ring high in the air
export function buildWave() {
  const uniforms = {power: {value: 0}, now: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 at, side, look; varying vec2 vUv; void main() { at = position; vUv = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float power, now; varying vec3 at, side, look; varying vec2 vUv;
      void main() {
        float turn = atan(at.z, at.x);
        float streak = 0.55 + 0.45 * sin(turn * 37.0 + sin(turn * 11.0) * 3.0 + now * 9.0) * sin(turn * 19.0 - now * 13.0);
        float high = pow(clamp(1.0 - at.y, 0.0, 1.0), 2.0);
        gl_FragColor = vec4(vec3(1.0, 0.76, 0.4) * power * high * streak, 1.0);
      }`});
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 1, 96, 8, true).translate(0, 0.5, 0), material);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.008, 8, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 1.8, 0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
  const group = new THREE.Group();
  group.add(wall, ring);
  wall.frustumCulled = ring.frustumCulled = false;

  return {group, show(t, age) {
    group.visible = age >= 0 && age < 2.4;
    if (!group.visible) return;
    const reach = 6 + age * 85;
    wall.scale.set(reach, 3.5 + age * 3, reach);
    ring.scale.setScalar(reach * 0.62);
    ring.position.y = 13 + age * 26;
    uniforms.power.value = 0.45 * clamp(1 - age / 1.6) ** 1.5;
    uniforms.now.value = t;
    ring.material.opacity = clamp(1 - age / 1.6);
  }};
}
