// The light of `burnout`: what the lacquer, chrome and visors mirror, and how each part of the song is lit.
import * as THREE from "three";

// A night street as the machines mirror it: a dim sky, a bright horizon, long strips of coloured light and a few hard white lamps
export function buildEnvironment(renderer, {sky = 0x0a0f24, ground = 0x07060a, horizon = 0x4a3550} = {}) {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {sky: {value: new THREE.Color(sky)}, ground: {value: new THREE.Color(ground)}, horizon: {value: new THREE.Color(horizon)}},
    vertexShader: "varying vec3 at; void main() { at = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 sky, ground, horizon; varying vec3 at;
      void main() {
        vec3 colour = at.y > 0.0 ? mix(horizon, sky, pow(clamp(at.y, 0.0, 1.0), 0.45)) : mix(horizon * 0.6, ground, pow(clamp(-at.y, 0.0, 1.0), 0.3));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  scene.add(dome);
  const addStrip = (colour, power, turn, high, wide, tall) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide}));
    strip.position.set(Math.sin(turn) * 30, high, Math.cos(turn) * 30);
    strip.lookAt(0, high * 0.3, 0);
    scene.add(strip);
  };
  addStrip(0xff7a2a, 5, 1.3, 4, 16, 2.2);
  addStrip(0x2a8cff, 5, -1.5, 6, 18, 1.8);
  addStrip(0xff2a80, 4, 2.7, 3, 8, 1.5);
  addStrip(0xffffff, 9, 0.5, 16, 5, 5);
  addStrip(0xffffff, 6, -2.5, 20, 9, 2);
  addStrip(0xffc07a, 3, 3.3, 1, 30, 1);
  for (let number = 0; number < 14; number += 1) addStrip(number % 2 ? 0xffd9a0 : 0xa0d0ff, 4, number * 0.47, 8 + (number * 7) % 11, 0.7, 3.2);
  addStrip(0x9ab0ff, 1.6, 0, 34, 24, 24);

  return new THREE.PMREMGenerator(renderer).fromScene(scene, 0.015, 0.5, 100).texture;
}
