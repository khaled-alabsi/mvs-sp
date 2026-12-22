// The fighter plane of the monster scene: 12 units long, looks to -z. Two equalizers of light lie on its wings.
import * as THREE from "three";
import {buildArmour, buildMetal, buildProfile} from "./metal.js";
import {add, addGroup, buildBox, buildTube} from "./robot.js";
import {buildBars, buildLight} from "./stage.js";

const SIDES = [-1, 1];
const WING_BARS = 9;
const NOISE = `float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }`;

// The fire of an engine: a blue root, bright knots, and a loose orange end
function buildAfterburner() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {t: {value: 0}, power: {value: 0.5}},
    vertexShader: "varying vec3 at, side, look; void main() { at = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `${NOISE} uniform float t, power; varying vec3 at, side, look;
      void main() {
        float share = at.z;
        float face = pow(clamp(abs(dot(normalize(side + 1e-6), normalize(look))), 0.0, 1.0), 1.6);
        float knot = pow(0.5 + 0.5 * cos(share * 34.0), 3.0) * (1.0 - share);
        float loose = soft(vec2(atan(at.y, at.x) * 2.0, share * 7.0 - t * 26.0));
        vec3 colour = mix(vec3(0.35, 0.6, 1.0), vec3(1.0, 0.42, 0.12), smoothstep(0.05, 0.6, share)) + vec3(1.0, 0.85, 0.7) * knot * 0.9;
        gl_FragColor = vec4(colour * face * (0.5 + loose * 0.8) * pow(max(1.0 - share, 0.0), 1.3) * (0.7 + power), 1.0);
      }`});
  const line = Array.from({length: 13}, (_, place) => new THREE.Vector2(0.5 * (1 - (place / 12) ** 2 * 0.9) * (1 + Math.sin((place / 12) * Math.PI) * 0.25), place / 12));
  const flame = new THREE.Mesh(new THREE.LatheGeometry(line, 24).rotateX(Math.PI / 2), material);
  flame.renderOrder = 4;

  return flame;
}

export function buildJetFighter() {
  const hull = buildMetal(0xa9b4c6, {metalness: 0.55, roughness: 0.34, plate: 1.15, wear: 0.45});
  const dark = buildMetal(0x262c38, {metalness: 0.75, roughness: 0.42, plate: 0.9, wear: 0.4});
  const trim = buildMetal(0xff5a14, {metalness: 0.35, roughness: 0.35, plate: 1.4, wear: 0.45});
  const steel = buildMetal(0x8f97a3, {metalness: 0.95, roughness: 0.25, plate: 0.7, wear: 0.3});
  const glass = new THREE.MeshPhysicalMaterial({color: 0x2a1604, metalness: 1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, emissive: 0xff9a30, emissiveIntensity: 0.05});
  const model = new THREE.Group();

  // The body: a sharp nose, broad shoulders, and a flat back between the engines
  const outline = [[0, 6.6], [0.1, 6.2], [0.34, 5], [0.62, 3.4], [0.84, 1.6], [0.95, -0.4], [0.9, -2.6], [0.62, -4.2]].map(([x, y]) => new THREE.Vector2(x, y));
  add(model, new THREE.LatheGeometry(outline, 28).rotateX(-Math.PI / 2).scale(1, 0.78, 1), hull);
  add(model, buildTube(0.025, 0.05, 1.5, 6), steel, [0, 0, -7.2], [Math.PI / 2, 0, 0]);
  add(model, new THREE.SphereGeometry(0.5, 28, 18).scale(0.84, 0.78, 2.5), glass, [0, 0.56, -2.1]);
  for (const z of [-1.5, -2.6]) add(model, new THREE.TorusGeometry(0.42, 0.035, 6, 24, Math.PI).scale(1, 0.92, 1), dark, [0, 0.55, z]);
  add(model, buildProfile([[1.2, 0.2], [-0.6, 0.72], [-4.2, 0.5], [-4.6, 0.1]], 0.42, {bevel: 0.08}), hull, [0, 0.32, 0.2]);
  add(model, buildBox(0.16, 0.1, 2.6), trim, [0, 1.06, 1.9]);
  for (const side of SIDES) {
    const flat = (pointList, thick) => buildArmour(pointList, thick, {side, bevel: 0.05}).rotateX(-Math.PI / 2);
    add(model, flat([[0.5, 4.3], [1.15, 1.7], [1.25, -0.4], [0.5, -0.6]], 0.1), hull, [0, 0.05, 0]);                          // the strake beside the nose
    add(model, flat([[0.8, 1.6], [5.7, -2.6], [5.75, -3.5], [3.4, -3.1], [0.8, -3.7]], 0.12), hull, [0, -0.02, 0]);           // the wing
    add(model, flat([[1.5, 1.05], [5.7, -2.55], [5.7, -2.85], [1.5, 0.55]], 0.17), trim, [0, -0.02, 0]);
    add(model, flat([[1.9, -2.9], [3.3, -2.75], [3.3, -3.2], [1.9, -3.5]], 0.15), dark, [0, 0, 0]);
    add(model, flat([[0.9, -4], [3.1, -5.5], [3.1, -6.2], [0.9, -5.8]], 0.1), hull, [0, 0.02, 0]);                           // the tail
    const fin = buildProfile([[1.1, 0], [-0.7, 2.1], [-1.5, 2.1], [-1.4, 0]], 0.1, {bevel: 0.04});
    add(model, fin, hull, [side * 1.2, 0.35, 4.2], [0, 0, -side * 0.42]);
    add(model, buildProfile([[-0.35, 1.7], [-0.7, 2.12], [-1.5, 2.12], [-1.48, 1.7]], 0.13, {bevel: 0.04}), trim, [side * 1.2, 0.35, 4.2], [0, 0, -side * 0.42]);
    add(model, buildProfile([[0.5, 0.42], [-3.2, 0.42], [-3.6, -0.5], [0.1, -0.55]], 0.72, {bevel: 0.1}), hull, [side * 1.1, -0.12, 0]);           // the air intake
    add(model, buildBox(0.62, 0.72, 0.1), new THREE.MeshBasicMaterial({color: 0x020204}), [side * 1.1, -0.17, -0.42], [0.3, 0, 0]);
    add(model, buildTube(0.56, 0.6, 2.6, 24), dark, [side * 0.86, 0, 3.9], [Math.PI / 2, 0, 0]);
    for (let petal = 0; petal < 14; petal += 1) {
      const turn = (petal / 14) * Math.PI * 2;
      add(model, buildBox(0.22, 0.05, 0.9), steel, [side * 0.86 + Math.sin(turn) * 0.5, Math.cos(turn) * 0.5, 5.5], [-0.12 * Math.cos(turn), 0.12 * Math.sin(turn), -turn]);
    }
    for (const [at, back] of [[2.6, 0.2], [3.9, 1.2]]) {
      add(model, buildBox(0.08, 0.3, 1.2), dark, [side * at, -0.24, back + 0.3]);
      add(model, buildTube(0.13, 0.13, 2.1, 12), steel, [side * at, -0.48, back], [Math.PI / 2, 0, 0]);
      add(model, new THREE.ConeGeometry(0.13, 0.5, 12), trim, [side * at, -0.48, back - 1.3], [-Math.PI / 2, 0, 0]);
      for (const turn of [Math.PI / 4, -Math.PI / 4]) add(model, buildBox(0.56, 0.03, 0.3), dark, [side * at, -0.48, back + 0.9], [0, 0, turn]);
    }
    add(model, buildTube(0.09, 0.11, 2.4, 10), dark, [side * 5.74, 0, 2.4], [Math.PI / 2, 0, 0]);                              // the gun at the wing's end
    add(model, new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({color: side < 0 ? 0xff3020 : 0x30ff70}), [side * 5.74, 0.1, 3.7]);
  }

  const wingList = SIDES.map((side) => {
    const bars = buildBars(WING_BARS, {lowColour: 0x18c8ff, midColour: 0xffb030, highColour: 0xff3a1a, step: 0.16, fullHeight: 1.9, gap: 0.24});
    const plate = addGroup(model, [0, 0.13, 2.95]);
    plate.rotation.x = -Math.PI / 2;
    plate.add(bars);
    return {side, bars};
  });
  const flameList = SIDES.map((side) => {
    const flame = buildAfterburner();
    flame.position.set(side * 0.86, 0, 5.75);
    model.add(flame);
    const root = add(model, new THREE.CircleGeometry(0.46, 24), buildLight(0xffd8b0, 0.9), [side * 0.86, 0, 5.6]);
    return {flame, root};
  });

  return {model, show(t, now, readBand, push) {
    for (const {side, bars} of wingList) {
      for (let bar = 0; bar < WING_BARS; bar += 1) bars.set(bar, side * (1.5 + bar * 0.36), 0, 0, 0.26, 0.14 + readBand(0.03 + (bar / WING_BARS) * 0.85) * (2.3 - bar * 0.17), 0.02, {shine: 1.25});
      bars.finish();
    }
    const power = now.intensity + push;
    for (const {flame, root} of flameList) {
      flame.scale.set(1.1, 1.1, 3 + power * 4.5 + now.kick * 1.6);
      flame.material.uniforms.t.value = t;
      flame.material.uniforms.power.value = power * 0.6 + now.kick * 0.4;
      root.scale.setScalar(0.9 + now.kick * 0.2);
    }
  }};
}
