// What the steel of the beast mirrors: a sky of two colours with a horizon glow and long lamps, one surrounding for each place of the song.
import * as THREE from "three";

// `lamps`: [turn, height 0..1, colour, power, wide, tall]
export function buildSurround(renderer, {top = 0x10203a, middle = 0x39506e, low = 0x0a0a0e, lamps = []} = {}) {
  const scene = new THREE.Scene();
  const colour = (value) => ({value: new THREE.Color(value)});
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.ShaderMaterial({side: THREE.BackSide, uniforms: {top: colour(top), middle: colour(middle), low: colour(low)},
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, middle, low; varying vec3 way;
      void main() { float h = normalize(way).y;
        vec3 colour = h > 0.0 ? mix(middle, top, sqrt(clamp(h, 0.0, 1.0))) : mix(middle * 0.55, low, sqrt(clamp(-h * 2.5, 0.0, 1.0)));
        gl_FragColor = vec4(colour, 1.0); }`})));
  for (const [turn, high, hex, power, wide = 10, tall = 16] of lamps) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({color: new THREE.Color(hex).multiplyScalar(power), side: THREE.DoubleSide}));
    lamp.position.set(Math.sin(turn) * 45, high * 45, Math.cos(turn) * 45);
    lamp.lookAt(0, 0, 0);
    scene.add(lamp);
  }
  const maker = new THREE.PMREMGenerator(renderer);
  const texture = maker.fromScene(scene, 0.015, 1, 100).texture;
  maker.dispose();

  return texture;
}
