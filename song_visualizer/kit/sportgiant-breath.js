// The giant's breath in the cold air: two plumes from his nose that roll down and out, and are gone before the next one.
import * as THREE from "three";

const SIZE = 7.5;             // how far a plume reaches, in the scene's measure; it ends over his collar

export function buildBreath() {
  // `gone` is the show's `out`, a word GLSL keeps for itself
  const uniforms = {now: {value: 0}, gone: {value: 0}, much: {value: 0}, warm: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, gone, much, warm; varying vec2 vUv;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      float billow(vec2 p) { float sum = 0.0, part = 0.5; for (int i = 0; i < 5; i++) { sum += part * grain(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; part *= 0.5; } return sum; }
      void main() {
        // from the nose at the top middle: down is how far, aside how far from the middle
        float down = 1.0 - vUv.y, aside = abs(vUv.x - 0.5);
        float middle = 0.02 + down * 0.3;                                   // each plume leans outward
        float wide = 0.012 + down * 0.17;
        vec2 at = vec2(vUv.x * 5.0, down * 4.0 - gone * 3.2 - now * 0.1);
        float cloud = billow(at + billow(at * 1.7 + 5.0) * 1.1);
        float inside = exp(-pow((aside - middle) / wide, 2.0) * 1.3);
        float front = smoothstep(gone * 1.25, gone * 1.25 - 0.3, down);       // it has come so far
        float tail = smoothstep(gone * 1.7 - 0.95, gone * 1.7 - 0.45, down);  // and lets go of the nose again
        float thick = inside * front * tail * smoothstep(0.3, 0.72, cloud) * (1.0 - gone) * smoothstep(1.0, 0.6, down);
        gl_FragColor = vec4(mix(vec3(0.4, 0.55, 0.75), vec3(1.0, 0.5, 0.24), warm) * thick * much, 1.0);
      }`,
  });
  const plume = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).translate(0, -SIZE / 2, 0), material);
  plume.renderOrder = 4;
  // `out` 0 to 1 is how far this breath has gone, `much` how thick it is, `warm` how much firelight lies on it
  plume.show = ({t, nose, out, much, warm}) => {
    plume.visible = much > 0.01 && out > 0 && out < 1;
    plume.position.copy(nose);
    Object.entries({now: t, gone: out, much, warm}).forEach(([name, value]) => { uniforms[name].value = value; });
  };

  return plume;
}
