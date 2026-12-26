// The giant's breath, hot as the fire behind him: two jets of glowing smoke from his nose, orange where they leave it and dark red where they thin
// out, with embers flying in them. Never white or blue, or it reads as vapour in the cold.
import * as THREE from "three";

const SIZE = 7.5;             // how far a jet reaches, in the scene's measure; it ends over his collar

export function buildBreath() {
  // `gone` is the show's `out`, a word GLSL keeps for itself
  const uniforms = {now: {value: 0}, gone: {value: 0}, much: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, gone, much; varying vec2 vUv;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      float billow(vec2 p) { float sum = 0.0, part = 0.5; for (int i = 0; i < 5; i++) { sum += part * grain(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; part *= 0.5; } return sum; }
      void main() {
        // from the nose at the top middle: down is how far, aside how far from the middle
        float down = 1.0 - vUv.y, aside = abs(vUv.x - 0.5);
        float middle = 0.046 + down * 0.27;                                 // one jet from each nostril, and it leans outward
        float wide = 0.012 + down * 0.17;
        vec2 at = vec2(vUv.x * 11.0, down * 8.0 - gone * 7.0 - now * 0.15);
        float bent = billow(at * 0.6 + 21.0) - 0.47;
        float cloud = billow(at + billow(at * 1.7 + 5.0) * 1.6);
        aside += bent * (0.04 + down * 0.42);                               // it curls, or it looks like the beam of a lamp
        float inside = exp(-pow((aside - middle) / wide, 2.0) * 1.3);
        float front = smoothstep(gone * 1.25, gone * 1.25 - 0.3, down);       // it has come so far
        float tail = smoothstep(gone * 1.7 - 0.95, gone * 1.7 - 0.45, down);  // and lets go of the nose again
        float there = inside * front * tail * (1.0 - gone) * smoothstep(1.0, 0.6, down);
        vec3 hot = mix(vec3(1.7, 0.6, 0.12), vec3(0.75, 0.1, 0.015), smoothstep(0.0, 0.5, down));
        vec3 colour = hot * there * smoothstep(0.36, 0.72, cloud) * mix(0.3, 1.25, smoothstep(0.0, 0.3, down)) * smoothstep(0.0, 0.03, down);
        // embers: one in seven cells holds one, and they fly faster than the smoke
        vec2 field = vec2(vUv.x * 30.0 + sin(down * 9.0 + now) * 1.1, down * 21.0 - gone * 27.0);
        vec2 cell = floor(field);
        float luck = chance(cell);
        vec2 off = fract(field) - vec2(0.3 + 0.4 * chance(cell + 7.0), 0.3 + 0.4 * chance(cell + 13.0));
        float ember = step(0.86, luck) * smoothstep(0.2, 0.03, length(off)) * (0.6 + 0.4 * sin(now * 21.0 + luck * 90.0));
        colour += vec3(3.4, 1.15, 0.2) * ember * sqrt(there);
        gl_FragColor = vec4(colour * much, 1.0);
      }`,
  });
  const plume = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).translate(0, -SIZE / 2, 0), material);
  plume.renderOrder = 4;
  // `out` 0 to 1 is how far this breath has gone, `much` how thick it is
  plume.show = ({t, nose, out, much}) => {
    plume.visible = much > 0.01 && out > 0 && out < 1;
    plume.position.copy(nose);
    Object.entries({now: t, gone: out, much}).forEach(([name, value]) => { uniforms[name].value = value; });
  };

  return plume;
}
