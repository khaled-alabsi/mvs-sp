// The inside of the serpent's mouth: pale wet flesh with a ridge down the roof, two thick jaw bones under the floor's gums, the dark way down the
// throat, the windpipe's slit, the tongue's sheath, the folded skin that stretches between the jaws at the corners, and fangs of glass in soft
// sheaths with the venom burning inside them. Everything is measured in the head's own units.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {NOISE, BUMP, venom} from "./serpent-glsl.js";

const gauss = (value, middle, wide) => Math.exp(-(((value - middle) / wide) ** 2));
const PALE = new THREE.Color(0xd9b3ab), PINK = new THREE.Color(0xa85a68), DEEP = new THREE.Color(0x3a0c1e), BONE = new THREE.Color(0xecdcc8);

// Wet flesh: lit like any solid, with small folds and a little of its own warmth, so no corner of it is ever black
function buildFlesh({glass = false} = {}) {
  const material = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.12, side: THREE.DoubleSide,
                                                   transparent: glass, opacity: glass ? 0.62 : 1, depthWrite: !glass});
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vSpot; ${NOISE}\n${BUMP}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float blotch = fbm3(vSpot * 2.3);
        float vessel = 1.0 - smoothstep(0.0, 0.035, abs(noise3(vSpot * vec3(1.6, 3.0, 2.4) + blotch * 1.5) - 0.5));
        diffuseColor.rgb *= 0.82 + blotch * 0.34;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.3, 0.42), vessel * 0.55);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float wrinkle = noise3(vSpot * vec3(3.0, 7.0, 9.0)) * 0.6 + noise3(vSpot * 17.0) * 0.25;
        normal = bumpBy(-vViewPosition, normal, wrinkle * 0.07);`)
      .replace("#include <clearcoat_normal_fragment_maps>", `#include <clearcoat_normal_fragment_maps>
        clearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.7));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * 0.13;`);
  };
  material.customProgramCacheKey = () => `serpent flesh ${glass}`;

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
  // the floor: the two jaw bones stand up as thick ridges at its sides, in the middle lies the tongue's sheath
  const floorAt = (u, q, into) => {
    const {width, lip, deep} = outline(u);
    const room = smooth(0.2, 1.7, width);
    const side = Math.abs(q);
    const hollow = Math.max(0.18, Math.min(0.72, (lip - deep) * 0.55)) * (1 - side ** 4);
    const jaw = gauss(side, 0.8, 0.13) * 0.24;
    const sheath = gauss(q, 0, 0.17) * 0.3 * smooth(0.16, 0.36, u) * smooth(0.82, 0.62, u);
    const folds = Math.sin(q * 26 + u * 9) * 0.035 * smooth(0.6, 0.3, u) * (1 - side);
    return into.set(u * long * 0.965, lip - 0.05 + (jaw + sheath + folds - hollow) * room, width * 0.92 * q);
  };
  const paint = (along, side, into) => {
    into.copy(PALE).lerp(PINK, clamp(gauss(side, 0.38, 0.3) * 0.7 + (1 - smooth(0.2, 0.7, along))));
    into.lerp(DEEP, smooth(0.42, 0.1, along));
  };
  put(upper, buildSurface(70, 48, (row, column, into) => roofAt(ease(row), column * 2 - 1, into), (row, column, into) => paint(ease(row), Math.abs(column * 2 - 1), into)));
  put(lower, buildSurface(70, 48, (row, column, into) => floorAt(ease(row), column * 2 - 1, into), (row, column, into) => paint(ease(row), Math.abs(column * 2 - 1), into), {flip: true}));

  // thick gums round both jaws
  const gum = (at, lift) => {
    const spotList = [];
    for (let number = 0; number <= 16; number += 1) spotList.push(at(0.1 + (number / 16) * 0.885, -0.96, new THREE.Vector3()).add(new THREE.Vector3(0, lift, 0)));
    for (let number = 15; number >= 0; number -= 1) spotList.push(at(0.1 + (number / 16) * 0.885, 0.96, new THREE.Vector3()).add(new THREE.Vector3(0, lift, 0)));
    return buildCord(spotList, (share) => 0.06 + 0.11 * Math.sin(Math.PI * share) ** 0.3, (share, into) => into.copy(BONE).lerp(PINK, 0.25 + 0.2 * Math.sin(share * 90)), {steps: 150, sides: 10});
  };
  put(upper, gum(roofAt, 0.02));
  put(lower, gum(floorAt, -0.04));

  // the windpipe's opening on the floor: a raised pale ring round a standing slit
  const glottisAt = floorAt(0.34, 0, new THREE.Vector3()).add(new THREE.Vector3(0, 0.14, 0));
  const ring = buildCord(Array.from({length: 25}, (_, number) => {
    const angle = (number / 24) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * 0.55, Math.sin(Math.abs(angle)) * 0.04, Math.sin(angle) * 0.24).add(glottisAt);
  }), () => 0.12, (share, into) => into.copy(PALE).lerp(PINK, 0.35), {steps: 50, sides: 10});
  put(lower, ring);
  const slit = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshStandardMaterial({color: 0x1c030c, roughness: 0.25, emissive: 0x14020a}));
  slit.scale.set(0.46, 0.07, 0.15);
  slit.position.copy(glottisAt).sub(hinge);
  lower.add(slit);
  shownList.push(slit);
  // the sheath's mouth further forward
  const lips = buildCord(Array.from({length: 17}, (_, number) => {
    const angle = (number / 16) * Math.PI * 2;
    return floorAt(0.7, 0, new THREE.Vector3()).add(new THREE.Vector3(Math.cos(angle) * 0.14, 0.06, Math.sin(angle) * 0.22));
  }), () => 0.07, (share, into) => into.copy(PINK), {steps: 34, sides: 8});
  put(lower, lips);

  // the throat: a funnel that goes back into the head and darkens to a deep red, ringed by folds
  const funnel = buildSurface(30, 40, (row, column, into) => {
    const angle = column * Math.PI * 2;
    const wide = mix(1.75, 0.3, row ** 0.7) * (1 + 0.09 * Math.sin(angle * 9) * (1 - row) + 0.1 * Math.sin(row * 34));
    into.set(mix(1.75, -0.7, row), hinge.y + Math.sin(angle) * wide * 0.55, Math.cos(angle) * wide);
  }, (row, _, into) => into.copy(PINK).lerp(DEEP, clamp(row * 2.4)).multiplyScalar(1 - row * 0.75));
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
      const u = 0.34 + number * 0.044;
      tooth(lower, floorAt(u, half * 0.82, new THREE.Vector3()), false, 0.6 + (number % 3) * 0.16);
      if (number < 12) tooth(upper, roofAt(u * 0.92, half * 0.27, new THREE.Vector3()), true, 0.5 + (number % 2) * 0.14);
    }
  }

  // the fangs: clear glass with a thread of venom inside, rooted in soft folded sheaths
  const glass = new THREE.MeshPhysicalMaterial({color: 0xf2faff, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.74, depthWrite: false, emissive: 0x3c4a46});
  const thread = new THREE.MeshBasicMaterial({color: 0xffffff});
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.32, -0.8, 0], [0.24, -1.75, 0], [-0.16, -2.6, 0]].map((spot) => new THREE.Vector3(...spot)));
  const fangShape = buildCord(curve.getPoints(12), (share) => 0.34 * Math.max(0.03, 1 - share ** 1.4), (share, into) => into.set(0xffffff), {steps: 30, sides: 16});
  const coreShape = buildCord(curve.getPoints(12), (share) => 0.075 * (1 - share * 0.8),(share, into) => into.set(0xffffff), {steps: 30, sides: 8});
  const sheathShape = buildSurface(16, 36, (row, column, into) => {
    const angle = column * Math.PI * 2;
    const wide = mix(0.46, 0.24, row) * (1 + 0.13 * Math.sin(angle * 7 + row * 3) * (0.4 + row) + 0.08 * Math.sin(row * 19));
    const hang = row * (0.95 + 0.18 * Math.sin(angle * 3));
    into.set(Math.cos(angle) * wide + 0.3 * row, 0.12 - hang, Math.sin(angle) * wide * 0.85);
  }, (row, _, into) => into.copy(PINK).lerp(PALE, row));
  const fangList = [-1, 1].map((half) => {
    const fang = new THREE.Group();
    fang.position.copy(roofAt(0.83, half * 0.55, new THREE.Vector3())).sub(hinge);
    const core = new THREE.Mesh(coreShape, thread);
    const shell = new THREE.Mesh(fangShape, glass);
    shell.renderOrder = 1;
    const sheath = new THREE.Mesh(sheathShape, flesh);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), thread);
    bead.position.set(-0.16, -2.62, 0);
    fang.add(core, shell, sheath, bead);
    upper.add(fang);
    return {fang, bead};
  });

  // the skin at the corners of the mouth, in folds from jaw to jaw
  const COLUMNS = 22, ROWS = 24;
  const webList = [-1, 1].map((half) => {
    const geometry = buildSurface(ROWS, COLUMNS, (row, column, into) => into.set(row, column, 0), (row, column, into) => into.copy(PINK).lerp(DEEP, 1 - row).lerp(PALE, Math.abs(column - 0.5) * 0.5));
    const mesh = new THREE.Mesh(geometry, flesh);
    group.add(mesh);
    shownList.push(mesh);
    return {geometry, half};
  });

  const top = new THREE.Vector3(), foot = new THREE.Vector3(), at = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 0, 1);
  const turn = (into, angle) => into.sub(hinge).applyAxisAngle(axis, angle).add(hinge);
  const pose = (open, fire) => {
    for (const part of shownList) part.visible = open > 0.04;
    for (const {fang, bead} of fangList) {
      fang.rotation.z = mix(-1.5, 0.14, smooth(0.08, 0.75, open));
      fang.visible = open > 0.06;
      bead.material.color.copy(venom.one.value).multiplyScalar(1.5 * fire);
    }
    for (const {geometry, half} of webList) {
      const list = geometry.attributes.position;
      for (let row = 0; row <= ROWS; row += 1) {
        const share = row / ROWS;
        const u = 0.06 + share * 0.3;
        const {width, lip} = outline(u);
        turn(top.set(u * long, lip + 0.04, half * width * 0.95), upper.rotation.z);
        turn(foot.set(u * long * 0.965, lip - 0.08, half * width * 0.92), lower.rotation.z);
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
