// A beam of light between two places: a tube one unit long along z that glows in its middle and runs.
import * as THREE from "three";

// `power`: how much the light keeps to the middle of the tube
export function buildBeamPart(wide, colour, power) {
  const part = new THREE.Mesh(new THREE.CylinderGeometry(wide, wide * 0.7, 1, 28, 1, true).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {now: {value: 0}, shine: {value: 0}, colour: {value: new THREE.Color(...colour)}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    vertexShader: "varying vec2 vUv; varying vec3 vSide, vEye; void main() { vUv = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSide = normalize(normalMatrix * vec3(normal.xy, 0.0)); vEye = normalize(-seen.xyz); gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float now, shine; uniform vec3 colour; varying vec2 vUv; varying vec3 vSide, vEye;
      void main() { float body = pow(abs(dot(normalize(vSide), vEye)) + 0.00001, ${power.toFixed(1)}); float run = 0.75 + 0.25 * sin(vUv.y * 60.0 + now * 55.0 + sin(vUv.x * 12.566) * 3.0); gl_FragColor = vec4(colour * body * run * shine, 1.0); }`}));
  part.frustumCulled = false;
  part.renderOrder = 6;

  return part;
}

// `from` and `to` are places in the space of the part's parent; `wide` makes it thicker
export function aimBeam(part, from, to, {now, wide = 1, shine = 1}) {
  part.position.lerpVectors(from, to, 0.5);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
  part.scale.set(wide, wide, from.distanceTo(to));
  part.material.uniforms.now.value = now;
  part.material.uniforms.shine.value = shine;
}
