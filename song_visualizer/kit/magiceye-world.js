// A place of the effect: its own scene with a sky, one strong light from one side, a second colour from the other, and the light of its sky on
// whatever shines. Also the ground every station stands on.
import * as THREE from "three";
import {buildEnvironment, buildSky} from "./magiceye-common.js";

// `palette`: {top, mid, low, cloud, cover, stars, sun, sunDir, key, keyPower, second, secondPower, hemi, fog, fogNear, fogFar, env}
export function buildWorld(renderer, palette, {reach = 20, shadow = true} = {}) {
  const scene = new THREE.Scene();
  const sky = buildSky();
  sky.paint(palette);
  scene.add(sky);
  scene.environment = buildEnvironment(renderer, palette);
  scene.environmentIntensity = palette.env ?? 0.7;
  scene.fog = new THREE.Fog(palette.fog ?? palette.mid, palette.fogNear ?? 30, palette.fogFar ?? 160);
  const key = new THREE.DirectionalLight(palette.key, palette.keyPower ?? 3);
  const way = new THREE.Vector3(...(palette.keyDir ?? [0.6, 0.7, 0.45])).normalize();
  key.position.copy(way).multiplyScalar(40);
  if (shadow) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, {left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 100});
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
  }
  const second = new THREE.DirectionalLight(palette.second, palette.secondPower ?? 1.6);
  second.position.set(-way.x * 30, 14, -Math.abs(way.z) * 20 - 6);
  const hemi = new THREE.HemisphereLight(palette.top, palette.low, palette.hemi ?? 0.8);
  scene.add(key, key.target, second, second.target, hemi);

  return {scene, sky, key, second, hemi,
    // the shadow's square goes where one looks
    follow(point) {
      key.target.position.copy(point);
      key.position.copy(point).addScaledVector(way, 40);
    }};
}

// A wide ground whose height is `high(x, z)` and whose colour at each corner is `tone(x, z, y, colour)`
export function buildGround(wide, steps, high, tone, material) {
  const geometry = new THREE.PlaneGeometry(wide, wide, steps, steps).rotateX(-Math.PI / 2);
  const spot = geometry.attributes.position;
  const colourList = new Float32Array(spot.count * 3);
  const colour = new THREE.Color();
  for (let k = 0; k < spot.count; k += 1) {
    const x = spot.getX(k), z = spot.getZ(k), y = high(x, z);
    spot.setY(k, y);
    tone(x, z, y, colour);
    colourList.set([colour.r, colour.g, colour.b], k * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colourList, 3));
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(geometry, material);
  ground.receiveShadow = true;
  return ground;
}

// Soft lumps in the plane, for hills and patches of colour
export const lumps = (x, z) => Math.sin(x * 0.13 + Math.sin(z * 0.11) * 2) * Math.sin(z * 0.17 + 1.3) + 0.5 * Math.sin(x * 0.31 + z * 0.23) * Math.sin(z * 0.37 - x * 0.19);
