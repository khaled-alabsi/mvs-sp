// The third eye: an old tuning tube seen from its end. Blown glass, a brass collar, a dark metal cap in the middle and a funnel that glows
// green where the beam strikes it, with a dark wedge that closes when a station is tuned in. No part of it is a human eye.
import * as THREE from "three";
import {buildGlass, buildGlow, buildPipe, lathe, mesh, NOISE_GLSL, TAU} from "./magiceye-common.js";

// `gap` is the wedge's width in radians: 0 is shut, and below 0 its two edges lie over each other
export function buildTargetMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {uGap: {value: 1.6}, uGlow: {value: 1}, uTime: {value: 0}, uShut: {value: 0}},
    vertexShader: `varying vec3 vPlace;
      void main() {
        vPlace = position;
        vec4 local = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * local;
      }`,
    fragmentShader: `uniform float uGap, uGlow, uTime, uShut; varying vec3 vPlace; ${NOISE_GLSL}
      void main() {
        float r = length(vPlace.xy) / 0.86;
        float a = atan(vPlace.x, -vPlace.y);
        float half_ = max(uGap, 0.0) * 0.5 * (0.82 + 0.32 * r);
        float soft = 0.025 + 0.02 / max(r, 0.2);
        float lit = smoothstep(half_ - soft, half_ + soft, abs(a));
        float over = max(-uGap, 0.0) * 0.5;
        float twice = over > 0.0 ? 1.0 - smoothstep(over - soft, over + soft, abs(a)) : 0.0;
        float streak = 0.84 + 0.24 * noise3(vec3(a * 46.0, r * 2.0 - uTime * 1.3, uTime * 0.7)) + 0.12 * noise3(vec3(a * 130.0, uTime * 5.0, 0.0));
        float grain = 0.88 + 0.24 * noise3(vec3(vPlace.xy * 90.0, floor(uTime * 24.0)));
        float ring = smoothstep(1.02, 0.9, r) * smoothstep(0.3, 0.46, r);
        float body = (0.35 + 0.65 * smoothstep(0.3, 0.95, r)) * streak * grain * ring;
        float edge = exp(-abs(abs(a) - half_) * 13.0) * step(0.001, half_) * ring;
        vec3 green = vec3(0.006, 0.3, 0.055) * body * 1.1;
        green += vec3(0.2, 0.75, 0.25) * (edge * 0.55 + pow(body, 4.0) * 0.16);
        green += vec3(0.45, 0.9, 0.5) * twice * ring * 0.7;
        vec3 dark = vec3(0.002, 0.014, 0.008) + vec3(0.005, 0.04, 0.016) * ring * grain * exp(-(half_ - abs(a)) * 5.0);
        vec3 colour = mix(dark, green, lit) * uGlow;
        // at "good night" the whole light draws together into one thin line
        float line = exp(-pow(vPlace.y / (0.012 + (1.0 - uShut) * 0.6), 2.0));
        colour = mix(colour, vec3(0.45, 1.0, 0.55) * line * smoothstep(0.86, 0.3, abs(vPlace.x)) * uGlow, smoothstep(0.0, 0.5, uShut));
        gl_FragColor = vec4(colour, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
}

export const targetGeometry = () => lathe([[0.27, -0.34], [0.36, -0.29], [0.6, -0.13], [0.86, 0.06], [0.9, 0.07]], 96).rotateX(Math.PI / 2);

// The whole tube, its glass end towards +z. `set(gap, glow, t, shut)` draws the wedge
export function buildEye(renderer, materials) {
  const group = new THREE.Group();
  const {brass, bakelite, steel, darkSteel} = materials;
  const target = buildTargetMaterial();
  group.add(new THREE.Mesh(targetGeometry(), target));

  // 1. The cap over the cathode, with its rim, and the thin rod that throws the shadow
  const capMetal = new THREE.MeshStandardMaterial({color: 0x17120e, metalness: 0.85, roughness: 0.22});
  const cap = mesh(lathe([[0, 0.14], [0.12, 0.128], [0.22, 0.085], [0.29, 0.02], [0.31, -0.06], [0.27, -0.1], [0.27, -0.34]], 64).rotateX(Math.PI / 2), capMetal);
  group.add(cap);
  group.add(mesh(new THREE.TorusGeometry(0.305, 0.014, 12, 64), steel, 0, 0, -0.05));
  group.add(buildPipe([[0, -0.28, -0.05], [0, -0.36, -0.07], [0, -0.45, -0.16], [0, -0.46, -0.6]], 0.014, steel, {segments: 24}));

  // 2. What lies behind the funnel: the anode cup, two sheets of mica with their notches, the support wires
  const cup = mesh(new THREE.CylinderGeometry(0.91, 0.83, 0.9, 64, 1, true).rotateX(Math.PI / 2), darkSteel, 0, 0, -0.4);
  cup.material = darkSteel.clone();
  cup.material.side = THREE.DoubleSide;
  group.add(cup);
  const mica = new THREE.MeshStandardMaterial({color: 0xc9b48a, metalness: 0.3, roughness: 0.3, transparent: true, opacity: 0.55, side: THREE.DoubleSide});
  for (const [z, radius] of [[-0.9, 0.95], [-1.35, 0.9]]) {
    const shape = new THREE.Shape();
    for (let k = 0; k <= 72; k += 1) {
      const angle = k / 72 * TAU, r = radius * (k % 6 < 2 ? 0.93 : 1);
      shape[k ? "lineTo" : "moveTo"](Math.cos(angle) * r, Math.sin(angle) * r);
    }
    group.add(mesh(new THREE.ShapeGeometry(shape), mica, 0, 0, z));
  }
  for (let k = 0; k < 6; k += 1) {
    const angle = k / 6 * TAU + 0.3;
    group.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.4, 8).rotateX(Math.PI / 2), steel, Math.cos(angle) * 0.72, Math.sin(angle) * 0.72, -1.15));
  }
  const filament = buildGlow(0xff7a20, 1.3, 0.8);
  filament.position.set(0, 0, -1.2);
  group.add(filament);

  // 3. The glass: a long bulb with a rounded end and a seam near it, and the silver the getter left on its side
  const bulb = lathe([[0.9, -1.9], [1.0, -1.7], [1.02, -0.4], [1.0, 0.05], [0.96, 0.24], [0.86, 0.38], [0.66, 0.48], [0.38, 0.545], [0.12, 0.565], [0, 0.57]], 96).rotateX(Math.PI / 2);
  group.add(new THREE.Mesh(bulb, buildGlass(0x9fd8c4, 0.55)));
  const silver = new THREE.MeshStandardMaterial({color: 0xbcc4cc, metalness: 1, roughness: 0.16, transparent: true, opacity: 0.75, side: THREE.DoubleSide});
  group.add(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.5, 40, 1, true, 2.2, 1.3).rotateX(Math.PI / 2).translate(0, 0, -1.35), silver));

  // 4. The collar of brass with its beads and screws, and the foot of bakelite
  group.add(mesh(lathe([[1.04, -0.5], [1.2, -0.47], [1.3, -0.38], [1.27, -0.3], [1.34, -0.24], [1.3, -0.14], [1.12, -0.1], [1.05, -0.18]], 96).rotateX(Math.PI / 2), brass));
  group.add(mesh(new THREE.TorusGeometry(1.06, 0.028, 12, 128), brass, 0, 0, -0.1));
  for (let k = 0; k < 72; k += 1) {
    const angle = k / 72 * TAU;
    group.add(mesh(new THREE.SphereGeometry(0.026, 10, 8), brass, Math.cos(angle) * 1.2, Math.sin(angle) * 1.2, -0.11));
  }
  for (let k = 0; k < 4; k += 1) {
    const angle = k / 4 * TAU + 0.55;
    const screw = mesh(lathe([[0, 0.05], [0.055, 0.035], [0.075, 0]], 24).rotateX(Math.PI / 2), steel, Math.cos(angle) * 1.31, Math.sin(angle) * 1.31, -0.2);
    const slot = mesh(new THREE.BoxGeometry(0.11, 0.016, 0.02), bakelite, 0, 0, 0.05);
    slot.rotation.z = angle * 1.7;
    screw.add(slot);
    group.add(screw);
  }
  group.add(mesh(lathe([[1.0, -2.6], [1.1, -2.45], [1.1, -1.95], [1.02, -1.85], [0.92, -1.83]], 64).rotateX(Math.PI / 2), bakelite));

  const halo = buildGlow(0x38ff70, 3.4, 0.22);
  halo.position.set(0, 0, 0.6);
  group.add(halo);

  group.set = (gap, glow, t, shut = 0) => {
    target.uniforms.uGap.value = gap;
    target.uniforms.uGlow.value = glow;
    target.uniforms.uTime.value = t;
    target.uniforms.uShut.value = shut;
    halo.material.opacity = 0.07 * glow * (1 - shut);
    filament.material.opacity = 0.8 * glow * (1 - shut);
  };
  group.halo = halo;
  return group;
}
