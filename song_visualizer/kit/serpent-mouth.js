// The inside of the serpent's mouth: black red and violet wet flesh with a ridge down the roof, two thick jaw bones with ribs of muscle between
// them, the black way down the throat, rows of small teeth, the folded skin that stretches between the jaws at the corners, and long fangs of
// clear glass in soft sheaths with the venom boiling inside them. Everything is measured in the head's own units.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {NOISE, BUMP, venom} from "./serpent-glsl.js";

const gauss = (value, middle, wide) => Math.exp(-(((value - middle) / wide) ** 2));
// black red flesh that turns deep violet at its sides and nearly black down the throat; the ribs' crests catch a little of it
const RED = new THREE.Color(0x54041c), VIOLET = new THREE.Color(0x2a0546), BLACK = new THREE.Color(0x040008), CREST = new THREE.Color(0x850c3c);
export const FANG_GROW = 1.6;

// Wet flesh, dark: lit like any solid, with small folds, and near the fangs by the venom in them
function buildFlesh() {
  const material = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.52, clearcoat: 0.3, clearcoatRoughness: 0.34, side: THREE.DoubleSide, envMapIntensity: 0.45});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.venomOne = venom.one;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vSpot; uniform vec3 venomOne; ${NOISE}\n${BUMP}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float blotch = fbm3(vSpot * 2.3);
        float vessel = 1.0 - smoothstep(0.0, 0.035, abs(noise3(vSpot * vec3(1.6, 3.0, 2.4) + blotch * 1.5) - 0.5));
        diffuseColor.rgb *= 0.82 + blotch * 0.34;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.3, 0.6), vessel * 0.7);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float wrinkle = noise3(vSpot * vec3(3.0, 7.0, 9.0)) * 0.6 + noise3(vSpot * 17.0) * 0.25;
        normal = bumpBy(-vViewPosition, normal, wrinkle * 0.11);`)
      .replace("#include <clearcoat_normal_fragment_maps>", `#include <clearcoat_normal_fragment_maps>
        clearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.7));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        // the light of the poison falls on the flesh round the two fangs and dies away before the throat
        float near = exp(-(pow(vSpot.x - 6.2, 2.0) * 0.45 + pow(abs(vSpot.z) - 1.1, 2.0) * 2.2 + pow(vSpot.y + 0.6, 2.0) * 0.5));
        totalEmissiveRadiance += diffuseColor.rgb * 0.16 + venomOne * near * (0.012 + wrinkle * 0.05);`);
  };
  material.customProgramCacheKey = () => "serpent flesh";

  return material;
}

// A surface from `point(row, column, into)` and `tint(row, column, into)`, both from 0 to 1
function buildSurface(rows, columns, point, tint, {flip = false} = {}) {
  const position = [], colour = [], index = [];
  const at = new THREE.Vector3(), paint = new THREE.Color();
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      point(row / rows, column / columns, at);
      tint(row / rows, column / columns, paint);
      position.push(at.x, at.y, at.z);
      colour.push(paint.r, paint.g, paint.b);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const one = row * (columns + 1) + column, two = one + columns + 1;
      if (flip) index.push(one, two, one + 1, two, two + 1, one + 1);
      else index.push(one, one + 1, two, two, one + 1, two + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  return geometry;
}

// A soft tube along `spotList`, `thick(share)` across, in one colour or in `tint(share, into)`
function buildCord(spotList, thick, tint, {steps = 60, sides = 12} = {}) {
  const curve = new THREE.CatmullRomCurve3(spotList);
  const frames = curve.computeFrenetFrames(steps, false);
  const middle = new THREE.Vector3();
  return buildSurface(steps, sides, (row, column, into) => {
    const number = Math.round(row * steps);
    const angle = column * Math.PI * 2;
    curve.getPointAt(row, middle);
    into.copy(middle).addScaledVector(frames.normals[number], Math.cos(angle) * thick(row)).addScaledVector(frames.binormals[number], Math.sin(angle) * thick(row));
  }, (row, _, into) => tint(row, into));
}

// `outline(u)` gives the head's width, crown, lip and depth at a share `u` of its length `long`
export function buildMouth({outline, long, hinge, group, upper, lower, add}) {
  const flesh = buildFlesh();
  const shownList = [];
  const put = (parent, geometry, material = flesh) => {
    const mesh = add(parent, geometry, material);
    shownList.push(mesh);
    return mesh;
  };
  const ease = (row) => 1 - (1 - row) ** 1.35;

  // the roof: arched, a thick ridge down its middle, two softer ones where the fangs lie, cross folds towards the throat
  const roofAt = (u, q, into) => {
    const {width, lip} = outline(u);
    const deep = smooth(0.2, 1.7, width);
    const side = Math.abs(q);
    const folds = Math.sin(u * 62 + side * 4) * 0.045 * smooth(0.55, 0.2, u) * (1 - side * side);
    const y = lip + (0.42 * (1 - side * side) - gauss(q, 0, 0.11) * 0.2 - gauss(side, 0.5, 0.09) * 0.13 + folds) * deep + 0.02;
    return into.set(u * long, y, width * 0.95 * q);
  };
  // the floor: the two jaw bones stand up as thick ridges at its sides, and ribs of muscle run across it from one to the other
  const ribAt = (u, q) => Math.max(0, Math.sin(u * 58 - Math.abs(q) * 5)) ** 2;
  const floorAt = (u, q, into) => {
    const {width, lip, deep} = outline(u);
    const room = smooth(0.2, 1.7, width);
    const side = Math.abs(q);
    const hollow = Math.max(0.18, Math.min(0.72, (lip - deep) * 0.55)) * (1 - side ** 4);
    const jaw = gauss(side, 0.8, 0.13) * 0.24;
    const ribs = ribAt(u, q) * 0.17 * smooth(0.12, 0.25, u) * smooth(0.95, 0.8, u) * (1 - gauss(side, 0.8, 0.13));
    return into.set(u * long * 0.965, lip - 0.05 + (jaw + ribs - hollow) * room, width * 0.92 * q);
  };
  const paint = (along, side, into) => {
    into.copy(RED).lerp(VIOLET, smooth(0.25, 0.9, side));
    into.lerp(BLACK, smooth(0.62, 0.14, along));
  };
  put(upper, buildSurface(150, 48, (row, column, into) => {
    roofAt(row, column * 2 - 1, into);
    // ribs across the roof too, fanning back from the middle
    into.y -= ribAt(row * 0.86, column * 2 - 1) * 0.13 * smooth(0.12, 0.25, row) * smooth(0.92, 0.75, row);
  }, (row, column, into) => {
    paint(row, Math.abs(column * 2 - 1), into);
    into.lerp(CREST, ribAt(row * 0.86, column * 2 - 1) * smooth(0.22, 0.6, row) * 0.7);
  }));
  put(lower, buildSurface(150, 48, (row, column, into) => floorAt(row, column * 2 - 1, into), (row, column, into) => {
    paint(row, Math.abs(column * 2 - 1), into);
    into.lerp(CREST, ribAt(row, column * 2 - 1) * smooth(0.25, 0.6, row) * 0.75);
  }, {flip: true}));

  // the dark rim of both jaws
  const gum = (at, lift) => {
    const spotList = [];
    for (let number = 0; number <= 16; number += 1) spotList.push(at(0.1 + (number / 16) * 0.885, -0.96, new THREE.Vector3()).add(new THREE.Vector3(0, lift, 0)));
    for (let number = 15; number >= 0; number -= 1) spotList.push(at(0.1 + (number / 16) * 0.885, 0.96, new THREE.Vector3()).add(new THREE.Vector3(0, lift, 0)));
    return buildCord(spotList, (share) => 0.05 + 0.08 * Math.sin(Math.PI * share) ** 0.3, (share, into) => into.copy(VIOLET).lerp(CREST, 0.4 + 0.4 * Math.sin(share * 90)), {steps: 150, sides: 10});
  };
  put(upper, gum(roofAt, 0.02));
  put(lower, gum(floorAt, -0.04));

  // the throat: a funnel that goes back into the head and darkens to black, ringed by folds
  const funnel = buildSurface(30, 40, (row, column, into) => {
    const angle = column * Math.PI * 2;
    const wide = mix(1.75, 0.3, row ** 0.7) * (1 + 0.09 * Math.sin(angle * 9) * (1 - row) + 0.1 * Math.sin(row * 34));
    into.set(mix(1.75, -0.7, row), hinge.y + Math.sin(angle) * wide * 0.55, Math.cos(angle) * wide);
  }, (row, _, into) => into.copy(RED).lerp(BLACK, clamp(row * 1.8)));
  const throat = new THREE.Mesh(funnel, flesh);
  group.add(throat);
  shownList.push(throat);

  // teeth: small curved needles along the jaws and in two rows on the roof
  const ivory = new THREE.MeshPhysicalMaterial({color: 0xf2ead8, roughness: 0.16, clearcoat: 1, emissive: 0x161208});
  const needle = new THREE.ConeGeometry(0.055, 0.42, 7, 6).translate(0, 0.21, 0);
  const spots = needle.attributes.position;
  for (let number = 0; number < spots.count; number += 1) spots.setX(number, spots.getX(number) - (spots.getY(number) / 0.42) ** 2 * 0.14);
  needle.computeVertexNormals();
  const tooth = (parent, at, down, size) => {
    const mesh = put(parent, needle, ivory);
    mesh.position.add(at);
    mesh.scale.set(size, down ? -size : size, size);
  };
  for (const half of [-1, 1]) {
    for (let number = 0; number < 14; number += 1) {
      const u = 0.34 + number * 0.047;
      tooth(lower, floorAt(u, half * 0.9, new THREE.Vector3()), false, 0.95 + (number % 3) * 0.2);
      if (number < 12) tooth(upper, roofAt(u * 0.92, half * 0.27, new THREE.Vector3()), true, 0.5 + (number % 2) * 0.14);
    }
  }
  // and a row of them round the tip of the lower jaw
  for (let number = -3; number <= 3; number += 1) tooth(lower, floorAt(0.965 - number * number * 0.004, number * 0.24, new THREE.Vector3()), false, 0.75);

  // the fangs: long curved clear glass with the venom boiling inside, rooted in soft folded sheaths
  // clear in the middle and bright at its rim, as glass is
  const glass = new THREE.MeshPhysicalMaterial({color: 0xf2faff, roughness: 0.03, clearcoat: 1, transparent: true, depthWrite: false});
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `#include <opaque_fragment>
      float rimmed = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.7);
      gl_FragColor.rgb += vec3(0.75, 0.95, 1.0) * (rimmed * 1.1 + 0.05);
      gl_FragColor.a = clamp(0.1 + rimmed * 0.85, 0.0, 0.95);`);
  };
  const thread = new THREE.MeshBasicMaterial({color: 0xffffff});
  const poison = new THREE.MeshBasicMaterial({color: 0xffffff});
  const bubble = new THREE.SphereGeometry(1, 10, 8);
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.32, -0.8, 0], [0.24, -1.75, 0], [-0.16, -2.6, 0]].map((spot) => new THREE.Vector3(...spot)));
  const fangShape = buildCord(curve.getPoints(12), (share) => 0.34 * Math.max(0.03, 1 - share ** 1.4), (share, into) => into.set(0xffffff), {steps: 30, sides: 16});
  const coreShape = buildCord(curve.getPoints(12), (share) => 0.055 * (1 - share * 0.8), (share, into) => into.set(0xffffff), {steps: 30, sides: 8});
  const sheathShape = buildSurface(16, 36, (row, column, into) => {
    const angle = column * Math.PI * 2;
    const wide = mix(0.46, 0.24, row) * (1 + 0.13 * Math.sin(angle * 7 + row * 3) * (0.4 + row) + 0.08 * Math.sin(row * 19));
    const hang = row * (0.62 + 0.12 * Math.sin(angle * 3));
    into.set(Math.cos(angle) * wide + 0.2 * row, 0.12 - hang, Math.sin(angle) * wide * 0.85);
  }, (row, _, into) => into.copy(BLACK).lerp(VIOLET, row));          // dark as the gums are: red on glass would read as a wound
  const fangList = [-1, 1].map((half) => {
    const fang = new THREE.Group();
    fang.position.copy(roofAt(0.8, half * 0.78, new THREE.Vector3())).sub(hinge);
    const core = new THREE.Mesh(coreShape, poison);
    const shell = new THREE.Mesh(fangShape, glass);
    shell.renderOrder = 1;
    const sheath = new THREE.Mesh(sheathShape, flesh);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), thread);
    bead.position.set(-0.16, -2.62, 0);
    fang.add(core, shell, sheath, bead);
    const bubbleList = Array.from({length: 11}, (_, number) => {
      const drop = new THREE.Mesh(bubble, number % 3 ? poison : thread);
      fang.add(drop);
      return {drop, at: (number * 0.618) % 1, turn: number * 2.4};
    });
    upper.add(fang);
    return {fang, bead, bubbleList, half};
  });

  // the skin at the corners of the mouth, in folds from jaw to jaw
  const COLUMNS = 22, ROWS = 24;
  const webList = [-1, 1].map((half) => {
    const geometry = buildSurface(ROWS, COLUMNS, (row, column, into) => into.set(row, column, 0), (row, column, into) => into.copy(BLACK).lerp(VIOLET, row).lerp(RED, Math.abs(column - 0.5)));
    const mesh = new THREE.Mesh(geometry, flesh);
    group.add(mesh);
    shownList.push(mesh);
    return {geometry, half};
  });

  const top = new THREE.Vector3(), foot = new THREE.Vector3(), at = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 0, 1);
  const turn = (into, angle) => into.sub(hinge).applyAxisAngle(axis, angle).add(hinge);
  // `wide` is how far the head has spread sideways: what must keep its shape in it is narrowed back
  const spot = new THREE.Vector3();
  const pose = (open, fire, time = 0, wide = 1) => {
    for (const part of shownList) part.visible = open > 0.04;
    poison.color.copy(venom.one.value).multiplyScalar(0.9 * fire);
    throat.scale.z = wide;
    for (const {fang, bead, bubbleList, half} of fangList) {
      const out = smooth(0.08, 0.6, open);
      // they swing down out of the roof and point ahead, a little apart
      fang.rotation.set(-half * 0.1 * out, 0, mix(-1.5, 0.36, out));
      fang.scale.set(FANG_GROW, FANG_GROW, FANG_GROW / wide * 1.15);
      fang.visible = open > 0.06;
      bead.material.color.copy(venom.one.value).multiplyScalar(1.45 * fire);
      for (const {drop, at, turn} of bubbleList) {
        const rise = (at + time * (0.5 + at)) % 1;
        curve.getPointAt(0.96 - rise * 0.9, spot);
        const room = 0.3 * (1 - (0.96 - rise * 0.9) ** 1.4);
        drop.position.set(spot.x + Math.cos(turn + time * 7) * room * 0.55, spot.y, spot.z + Math.sin(turn + time * 7) * room * 0.55);
        drop.scale.setScalar(0.035 + room * 0.22 * (0.4 + 0.6 * Math.sin(rise * 17 + turn) ** 2));
      }
    }
    for (const {geometry, half} of webList) {
      const list = geometry.attributes.position;
      for (let row = 0; row <= ROWS; row += 1) {
        const share = row / ROWS;
        const u = 0.06 + share * 0.3;
        const {width, lip} = outline(u);
        turn(top.set(u * long, lip + 0.04, half * width * 0.95), upper.rotation.z);
        turn(foot.set(1.1 + (u * long * 0.965 - 1.1) * lower.scale.x, lip - 0.08, half * width * 0.92), lower.rotation.z);
        top.z *= wide;
        foot.z *= wide;
        for (let column = 0; column <= COLUMNS; column += 1) {
          const v = column / COLUMNS;
          // it sags inwards between the jaws and lies in folds that run from one to the other
          const slack = Math.sin(Math.PI * v);
          at.lerpVectors(top, foot, v);
          at.x -= slack * 0.55 * (1 - share * 0.5);
          at.z -= half * slack * (0.3 + 0.22 * Math.sin(share * 29 + v * 2.5)) * clamp(open);
          list.setXYZ(row * (COLUMNS + 1) + column, at.x, at.y, at.z);
        }
      }
      list.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  };

  return {pose, bead: fangList[1].bead};
}
