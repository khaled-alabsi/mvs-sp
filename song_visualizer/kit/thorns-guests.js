// The small guests, seen far off as dark shapes with a rim of light while a stag or the heart is the main thing: a herd that flees between the
// stags' legs, and a fox that runs through their shadows.
import * as THREE from "three";
import {buildField, buildSkinShape} from "./thorns-body.js";
import {groundAt} from "./thorns-world.js";

const round = (a, b, ra, rb, wide = 1, blend = 0.12) => ({a: [a[0], a[1], a[2] ?? 0], b: [b[0], b[1], b[2] ?? 0], ra, rb, wide, blend});

// Almost black, with light only along the edges that turn away from the lens
function buildDusk(rim) {
  const material = new THREE.MeshStandardMaterial({color: 0x07070a, roughness: 1, metalness: 0});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = rim;
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uRim;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += uRim * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.2) * (0.35 + 0.65 * clamp(normal.y + 0.6, 0.0, 1.0));`);
  };
  material.customProgramCacheKey = () => "dusk";

  return material;
}

// A small animal that faces +x: one melted body, and four legs of two pieces each that swing
function buildCreature(material, {parts, low, high, hip, leg, legs}) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(buildSkinShape(buildField(parts), low, high, 0.04), material));
  const half = hip * 0.5;
  const limb = (partList) => new THREE.Mesh(buildSkinShape(buildField(partList), [-0.25, -half - 0.15, -0.2], [0.3, 0.25, 0.2], 0.026), material);
  const upper = limb([round([0, 0.06], [0, -half * 0.5], leg * 2.3, leg * 1.4, 0.7), round([0, -half * 0.5], [0, -half], leg * 1.3, leg * 0.9, 0.9)]);
  const lower = limb([round([0, 0], [0, -half * 0.87], leg * 0.9, leg * 0.55, 1, 0.05), round([0, -half * 0.87], [leg * 1.3, -half * 0.94], leg * 0.7, leg * 0.6, 1, 0.05)]);
  const legList = legs.map(([x, z], number) => {
    const root = new THREE.Group();
    root.position.set(x, hip, z);
    const knee = new THREE.Group();
    knee.position.y = -half;
    knee.add(lower.clone());
    root.add(upper.clone(), knee);
    group.add(root);

    return {root, knee, isFront: number < 2};
  });

  return {group, legList};
}

const buildFox = (material) => buildCreature(material, {
  parts: [round([-0.65, 0.92], [0, 0.93], 0.3, 0.27, 0.75), round([0, 0.93], [0.55, 1], 0.27, 0.34, 0.75), round([0.6, 1.1], [0.98, 1.38], 0.22, 0.16, 0.8),
          round([0.98, 1.42], [1.12, 1.41], 0.2, 0.18, 0.95), round([1.14, 1.38], [1.62, 1.26], 0.12, 0.035, 0.85, 0.08),
          round([-0.9, 1.0], [-1.6, 1.02], 0.13, 0.27, 0.85), round([-1.6, 1.02], [-2.45, 0.9], 0.27, 0.025, 0.85),
          ...[-1, 1].map((s) => round([1.0, 1.54, s * 0.12], [0.93, 1.9, s * 0.19], 0.09, 0.012, 1, 0.05))],
  low: [-2.6, 0.4, -0.5], high: [1.75, 2.05, 0.5], hip: 0.82, leg: 0.075, legs: [[0.45, 0.18], [0.45, -0.18], [-0.62, 0.18], [-0.62, -0.18]]});

// A deer in flight: the neck stretched forward and up, small antlers
function buildDeer(material, isGrown) {
  const antlers = isGrown ? [-1, 1].flatMap((s) => [round([0.98, 2.22, s * 0.08], [0.72, 2.66, s * 0.3], 0.04, 0.026, 1, 0.03), round([0.72, 2.66, s * 0.3], [0.9, 3.0, s * 0.34], 0.026, 0.012, 1, 0.02),
    round([0.8, 2.5, s * 0.22], [1.1, 2.7, s * 0.26], 0.028, 0.012, 1, 0.02), round([0.73, 2.66, s * 0.3], [0.5, 2.88, s * 0.4], 0.024, 0.012, 1, 0.02)]) : [];

  return buildCreature(material, {
    parts: [round([-0.65, 1.5], [0.05, 1.42], 0.38, 0.31, 0.68), round([0.05, 1.42], [0.55, 1.52], 0.31, 0.43, 0.66), round([-1.0, 1.68], [-1.2, 1.82], 0.11, 0.03, 0.8),
            round([0.6, 1.66], [1.02, 2.1], 0.24, 0.11, 0.62), round([1.02, 2.15], [1.14, 2.14], 0.14, 0.12, 0.9), round([1.14, 2.11], [1.5, 1.96], 0.09, 0.045, 0.85, 0.07),
            ...[-1, 1].map((s) => round([1.0, 2.2, s * 0.09], [0.82, 2.46, s * 0.28], 0.07, 0.012, 1, 0.04)), ...antlers],
    low: [-1.35, 0.8, -0.55], high: [1.65, 3.1, 0.55], hip: 1.36, leg: 0.065, legs: [[0.45, 0.19], [0.45, -0.19], [-0.68, 0.19], [-0.68, -0.19]]});
}

export function buildGuests() {
  const group = new THREE.Group();
  const rim = {value: new THREE.Color()};
  const material = buildDusk(rim);
  const fox = buildFox(material);
  fox.group.scale.setScalar(1.35);
  const herd = [1.1, 0.95, 1.02, 0.76, 0.9, 0.68].map((size, number) => {
    const deer = buildDeer(material, number === 0 || number === 2);
    deer.group.scale.setScalar(size);

    return {...deer, size, back: number * 1.9 + (number % 2) * 0.6, side: ((number * 7) % 5) * 0.55 - 1.1, phase: number * 1.7};
  });
  group.add(fox.group, ...herd.map((deer) => deer.group));

  const spot = new THREE.Vector3();
  // puts an animal on the snow at `along` of the way and `side` off it, and lets it gallop
  const run = (animal, from, way, along, side, turn, {size, stride, bound}) => {
    spot.copy(from).addScaledVector(way, along);
    spot.x += -way.z * side;
    spot.z += way.x * side;
    animal.group.position.set(spot.x, groundAt(spot.x, spot.z) + Math.abs(Math.sin(stride)) * bound * size, spot.z);
    animal.group.rotation.set(0, turn, Math.cos(stride * 2) * 0.08, "YXZ");
    animal.legList.forEach(({root, knee, isFront}, number) => {
      const phase = stride + (isFront ? 0 : Math.PI * 0.8) + (number % 2) * 0.5;
      root.rotation.z = Math.sin(phase) * 0.85;
      knee.rotation.z = (isFront ? -1 : 1) * Math.max(0, Math.cos(phase)) * 1.3;
    });
  };

  // `name`: who runs, or null; `age`: since the view began; `middle`: the point the way passes; `way`: its direction over the snow;
  // `tint`: the colour of the rim of light
  const show = (name, age, middle, way, tint) => {
    fox.group.visible = name === "fox";
    for (const deer of herd) deer.group.visible = name === "deer";
    if (!name) return;
    rim.value.copy(tint);
    const turn = Math.atan2(-way.z, way.x);
    if (name === "fox") run(fox, middle, way, age * 5.5 - 11, 0, turn, {size: 1.35, stride: age * 9, bound: 0.28});
    else for (const deer of herd) run(deer, middle, way, age * 6.5 - 8 - deer.back, deer.side, turn, {size: deer.size, stride: age * 7.5 + deer.phase, bound: 0.55});
  };
  show(null);

  return {group, show};
}
