// The lamps of the stage of the effect `silentfilm`: one hard key from the left that throws the shadows, a second colour from the right, a
// rim from behind, the glow of the foot lamps, and what polished brass mirrors.
import * as THREE from "three";

export function buildLights(renderer, scene) {
  scene.background = new THREE.Color(0x0c0a10);
  // a room of lamps for the brass and the water to mirror
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({color: 0x74645c, side: THREE.BackSide})));
  for (const [x, y, z, size, colour] of [[-8, 9, 8, 3.2, [10, 8, 5]], [10, 4, 4, 2.4, [3, 4, 8]], [0, 14, -6, 4, [5, 4.4, 3.6]], [0, -2, 12, 4.5, [4, 2.6, 1.4]], [-13, 2, -6, 3, [6, 2, 2.6]], [6, 8, 14, 3, [4, 3.6, 3]], [-4, 2, -15, 3, [3, 2.4, 4]]]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(...colour)}));
    lamp.position.set(x, y, z);
    room.add(lamp);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;
  scene.environmentIntensity = 0.45;

  const key = new THREE.DirectionalLight(0xffdcae, 3.1);
  key.position.set(-18, 24, 22);
  key.target.position.set(0, 2, -3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -24, right: 24, top: 24, bottom: -18, near: 4, far: 80});
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.05;
  const fill = new THREE.DirectionalLight(0x6c8cff, 1.0);
  fill.position.set(22, 8, 12);
  const rim = new THREE.DirectionalLight(0xff7ac0, 1.3);
  rim.position.set(10, 16, -12);
  const hemisphere = new THREE.HemisphereLight(0xb8c4e8, 0x503828, 0.55);
  const feet = new THREE.PointLight(0xffb060, 60, 26, 1.6);
  feet.position.set(0, 1.4, 7);
  scene.add(key, key.target, fill, rim, hemisphere, feet);

  // `colour`: how much of it has come back; `sun`: the stage lies open in daylight; `burst`: a flash of this moment
  return {key, show({colour, sun = 0, burst = 0}) {
    key.intensity = 3.1 + sun * 0.5 + burst * 2;
    fill.intensity = 0.8 + colour * 0.5;
    rim.intensity = 1 + colour * 0.8;
    hemisphere.intensity = 0.55 + sun * 0.25;
    feet.intensity = 45 + burst * 160;
  }};
}
