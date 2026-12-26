// Two beams that shoot from the giant's eyes past the viewer: they sweep down one side of the picture, then the other.
import * as THREE from "three";

const REACH = 60;             // far past the edge of the picture

function buildBeam() {
  const uniforms = {now: {value: 0}, burn: {value: 0}, kick: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, burn, kick; varying vec2 vUv;
      float chance(float p) { return fract(sin(p * 127.1) * 43758.5453); }
      float grain(float p) { float i = floor(p), f = fract(p); return mix(chance(i), chance(i + 1.0), f * f * (3.0 - 2.0 * f)); }
      void main() {
        // thin in the eye and wide towards the viewer, as light that comes out of the picture
        float side = abs(vUv.y - 0.5) * 2.0 / min(1.0, 0.24 + vUv.x * 2.0);
        if (side > 1.0) discard;
        float rush = grain(vUv.x * 26.0 - now * 38.0) * 0.6 + grain(vUv.x * 71.0 - now * 90.0) * 0.4;     // light runs outward along it
        float core = exp(-side * side * 90.0);
        float coat = exp(-side * side * 13.0) * (0.45 + rush * 0.75);
        float haze = exp(-side * 3.4) * 0.1;
        float head = smoothstep(0.0, 0.012, vUv.x);
        vec3 colour = vec3(1.5, 1.15, 0.8) * core + vec3(1.35, 0.2, 0.03) * coat + vec3(1.0, 0.16, 0.03) * haze * (1.0 - side);
        colour *= 1.0 + 1.6 * smoothstep(0.09, 0.0, vUv.x);        // hottest where it leaves the eye, or it seems to start on his cheek
        gl_FragColor = vec4(colour * head * burn * (0.85 + kick * 0.5), 1.0);
      }`,
  });
  // it starts thin in the eye and grows wide as it comes nearer
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 1).translate(0.5, 0, 0);
  const beam = new THREE.Mesh(geometry, material);
  beam.frustumCulled = false;
  beam.renderOrder = 5;
  beam.uniforms = uniforms;

  return beam;
}

// Where the beams point at a share of their time, `rise` in radians over the horizon: from high down to just over his shoulder on one side, then
// on the beat the same on the other side, so a beam never lies over his arms
export function findSweep(turn, side) {
  const isSecond = turn >= 0.5, half = isSecond ? turn * 2 - 1 : turn * 2, eased = half * half * (3 - 2 * half);

  return {isRight: (side < 0) === isSecond, rise: 0.5 - eased * 0.95};
}

export function buildEyeBeams() {
  const group = new THREE.Group();
  const beamList = [buildBeam(), buildBeam()];
  group.add(...beamList);
  // `turn` 0 to 1 is how far the sweep has come, `side` where it starts
  group.show = ({t, burn, turn, side, eyeList, kick}) => {
    group.visible = burn > 0.001;
    if (!group.visible) return;
    const {isRight, rise} = findSweep(turn, side);
    const angle = isRight ? rise : Math.PI - rise;
    beamList.forEach((beam, place) => {
      beam.position.copy(eyeList[place]);
      beam.rotation.z = angle + (place ? 0.035 : -0.035);
      beam.scale.set(REACH, 2.6 + kick * 0.7, 1);
      Object.entries({now: t, burn, kick}).forEach(([name, value]) => { beam.uniforms[name].value = value; });
    });
  };

  return group;
}
