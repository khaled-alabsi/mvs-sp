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
  const poison = buildPoison();
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.32, -0.8, 0], [0.24, -1.75, 0], [-0.16, -2.6, 0]].map((spot) => new THREE.Vector3(...spot)));
  const fangShape = buildCord(curve.getPoints(12), (share) => 0.34 * Math.max(0.03, 1 - share ** 1.4), (share, into) => into.set(0xffffff), {steps: 30, sides: 16});
  // the liquid: the glass's own hollow from the root to two thirds of the fang, rounded off at its surface
  const frames = curve.computeFrenetFrames(60, false);
  const liquidShape = buildSurface(60, 24, (row, column, into) => {
    const share = row * POISON_FILL, angle = column * Math.PI * 2;
    const number = Math.round(share * 60);
    const round = row > 0.93 ? Math.sqrt(Math.max(0, 1 - ((row - 0.93) / 0.07) ** 2)) : 1;
    const wide = 0.34 * (1 - share ** 1.4) * 0.8 * round;
    curve.getPointAt(share, into);
    into.addScaledVector(frames.normals[number], Math.cos(angle) * wide).addScaledVector(frames.binormals[number], Math.sin(angle) * wide);
  }, (row, column, into) => into.setRGB(row, column, 0));
  const sheathShape = buildSurface(16, 36, (row, column, into) => {
    const angle = column * Math.PI * 2;
    const wide = mix(0.46, 0.24, row) * (1 + 0.13 * Math.sin(angle * 7 + row * 3) * (0.4 + row) + 0.08 * Math.sin(row * 19));
    const hang = row * (0.62 + 0.12 * Math.sin(angle * 3));
    into.set(Math.cos(angle) * wide + 0.2 * row, 0.12 - hang, Math.sin(angle) * wide * 0.85);
  }, (row, _, into) => into.copy(BLACK).lerp(VIOLET, row));          // dark as the gums are: red on glass would read as a wound
  const fangList = [-1, 1].map((half) => {
    const fang = new THREE.Group();
    fang.position.copy(roofAt(0.8, half * 0.78, new THREE.Vector3())).sub(hinge);
    const liquid = new THREE.Mesh(liquidShape, poison);
    const shell = new THREE.Mesh(fangShape, glass);
    shell.renderOrder = 1;
    const sheath = new THREE.Mesh(sheathShape, flesh);
    const tip = new THREE.Object3D();          // where a drop leaves the fang
    tip.position.set(-0.16, -2.62, 0);
    fang.add(liquid, shell, sheath, tip);
    upper.add(fang);
    return {fang, tip, half};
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
  const pose = (open, fire, time = 0, wide = 1) => {
    for (const part of shownList) part.visible = open > 0.04;
    poison.uniforms.fire.value = fire;
    poison.uniforms.time.value = time;
    throat.scale.z = wide;
    for (const {fang, half} of fangList) {
      const out = smooth(0.08, 0.6, open);
      // they swing down out of the roof and point ahead, a little apart
      fang.rotation.set(-half * 0.1 * out, 0, mix(-1.5, 0.36, out));
      fang.scale.set(FANG_GROW, FANG_GROW, FANG_GROW / wide * 1.15);
      fang.visible = open > 0.06;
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

  return {pose, bead: fangList[1].tip};
}

// The venom in a fang: a liquid, bright at its surface and in its middle and dark at the glass wall, turning slowly, small bubbles rising to
// the root. A vertex's colour holds its place: along the liquid and round it
const POISON_FILL = 0.67;
function buildPoison() {
  return new THREE.ShaderMaterial({
    uniforms: {one: venom.one, fire: {value: 1}, time: {value: 0}},
    side: THREE.DoubleSide,
    vertexShader: `attribute vec3 color; varying vec2 vAt; varying vec3 vNormal_, vView;
      void main() { vAt = color.xy; vNormal_ = normalMatrix * normal; vec4 seen = modelViewMatrix * vec4(position, 1.0); vView = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform vec3 one; uniform float fire, time; varying vec2 vAt; varying vec3 vNormal_, vView;
      ${NOISE}
      void main() {
        float facing = abs(dot(normalize(vNormal_), normalize(vView)));
        float round = vAt.y * 6.2832;
        // two slow currents that wind round the fang
        float wind = round + vAt.x * 7.0 - time * 1.1;
        vec3 at = vec3(cos(wind) * 1.3, sin(wind) * 1.3, vAt.x * 5.0 + time * 0.35);
        float swirl = fbm3(at + fbm3(at * 1.6 + 4.0) * 1.3);
        float inner = pow(facing, 3.0);
        float flow = smoothstep(0.38, 0.66, swirl);
        vec3 colour = one * (0.025 + inner * (0.07 + flow * flow * 0.8)) + vec3(0.0, 0.025, 0.02) * (1.0 - inner);
        colour += vec3(0.35, 0.55, 0.04) * inner * smoothstep(0.62, 0.8, swirl) * 0.6;
        float surface = smoothstep(0.88, 0.97, vAt.x + sin(round * 2.0 + time * 2.3) * 0.012);
        colour = mix(colour, one * 1.1 + vec3(0.2), surface * (0.45 + 0.45 * inner));
        // small bubbles, each column of them rising at its own pace
        vec2 cell = vec2(vAt.y * 9.0, vAt.x * 13.0 + time * (1.1 + 0.9 * fract(floor(vAt.y * 9.0) * 0.618)));
        vec2 id = floor(cell);
        float pick = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5);
        vec2 off = fract(cell) - 0.5 - (vec2(pick, fract(pick * 7.3)) - 0.5) * 0.4;
        float size = 0.12 + 0.2 * fract(pick * 13.7);
        float far = length(off * vec2(0.8, 1.0));
        float ring = smoothstep(size, size * 0.75, far) * smoothstep(size * 0.35, size * 0.8, far) + smoothstep(size * 0.3, 0.0, length(off - vec2(-size, -size) * 0.35));
        colour += (one * 0.55 + vec3(0.28)) * ring * step(0.45, pick) * (1.0 - surface) * (0.3 + 0.7 * facing);
        gl_FragColor = vec4(colour * (0.75 + 0.25 * fire), 1.0);
      }`,
  });
}

// The way down the throat as the lens sees it once it is swallowed: smooth oval ribs of muscle, one arch behind the other, in a tunnel that
// bends down and to one side, wet and nearly black between the ribs. The poison's green glows from round the bend and slides along the ribs
// towards the lens on each beat. The lens slides on down it; the fangs and the lower teeth stand dark at the picture's edges as it passes
// them. It hangs before the lens and covers the picture. `show(t, power, since, camera)`
export function buildThroatWay() {
  const ROWS = 320, SIDES = 96, LONG = 34;
  const position = [], index = [];
  for (let row = 0; row <= ROWS; row += 1) {
    const d = LONG * (1 - row / ROWS) ** 1.25;          // from the far end to the lens, so the near ribs are drawn last
    for (let side = 0; side <= SIDES; side += 1) {
      position.push((side / SIDES) * Math.PI * 2, d, 0);
      if (row < ROWS && side < SIDES) {
        const one = row * (SIDES + 1) + side, two = one + SIDES + 1;
        index.push(one, one + 1, two, two, one + 1, two + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));          // the angle round and the depth
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: {one: venom.one, beats: venom.beats, travel: {value: 0}, power: {value: 0}},
    side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `uniform float travel; varying vec3 vSpot, vNormal_; varying vec3 vAt;
      float ribAt(float angle, float d) {          // one every 2.4 or so, none quite like the next
        float s = d + travel;
        return pow(0.5 + 0.5 * cos(s * 2.618 + sin(angle) * 1.3 + sin(s * 0.9) * 0.8 + sin(angle * 2.0 + s * 0.4) * 0.5), 1.6);
      }
      vec3 spot(float angle, float d) {
        float wide = mix(2.7, 1.9, d / ${LONG.toFixed(1)}) * (1.0 - 0.26 * ribAt(angle, d));
        float bent = max(d - 2.5, 0.0);
        return vec3(cos(angle) * wide * 1.14 + bent * bent * 0.017, sin(angle) * wide * 0.8 - bent * bent * 0.011, -d);
      }
      void main() {
        float angle = position.x, d = position.y;
        vec3 at = spot(angle, d);
        vec3 normal_ = normalize(cross(spot(angle + 0.02, d) - at, spot(angle, d + 0.02) - at));
        float bent = max(d - 2.5, 0.0);
        if (dot(normal_, vec3(bent * bent * 0.017, -bent * bent * 0.011, -d) - at) < 0.0) normal_ = -normal_;          // it looks into the tunnel
        vAt = vec3(d, angle, ribAt(angle, d));
        vSpot = at;
        vNormal_ = normal_;
        gl_Position = projectionMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `uniform vec3 one; uniform float beats, travel, power; varying vec3 vSpot, vNormal_, vAt;
      ${NOISE}
      void main() {
        float d = vAt.x, rib = vAt.z;
        vec3 flesh = vec3(cos(vAt.y) * 2.6, sin(vAt.y) * 2.6, (d + travel) * 0.9);
        // the strands of the muscle run along the throat, and across them the wet skin is wrinkled
        vec3 strand = vec3(cos(vAt.y) * 9.0, sin(vAt.y) * 9.0, (d + travel) * 0.55);
        float grain = noise3(strand + noise3(flesh) * 2.0);
        vec3 rough = vec3(noise3(flesh * 3.2), noise3(flesh * 3.2 + 7.0), noise3(flesh * 3.2 + 13.0)) - 0.5;
        vec3 round = vec3(-sin(vAt.y), cos(vAt.y), 0.0);
        vec3 normal_ = normalize(vNormal_ + rough * 0.75 + round * (noise3(strand + 0.35) - noise3(strand - 0.35)) * 0.9);
        vec3 view = normalize(-vSpot);
        float facing = max(dot(normal_, view), 0.0);
        vec3 base = mix(vec3(0.001, 0.0001, 0.0018), mix(vec3(0.044, 0.0012, 0.006), vec3(0.013, 0.001, 0.02), noise3(flesh * 0.7)), smoothstep(0.08, 0.9, rib));
        float vessel = 1.0 - smoothstep(0.0, 0.035, abs(noise3(flesh * 1.7 + rough) - 0.5));
        vec3 colour = base * (0.35 + grain * 1.35) * (1.0 - vessel * 0.6) * (0.25 + facing * 0.9 + max(dot(normal_, normalize(vec3(-0.4, 0.7, 0.5))), 0.0) * 0.8) * exp(-d / 22.0);
        // narrow wet highlights
        float shine = pow(max(dot(reflect(-view, normal_), normalize(vec3(-0.5, 0.55, 0.67))), 0.0), 45.0)
          + pow(max(dot(reflect(-view, normal_), normalize(vec3(0.6, -0.2, 0.75))), 0.0), 70.0) * 0.8
          + pow(max(dot(reflect(-view, normal_), normalize(vec3(0.1, -0.7, 0.7))), 0.0), 70.0) * 0.5;
        colour += vec3(0.17, 0.13, 0.2) * min(shine, 1.2) * exp(-d / 14.0) * smoothstep(0.1, 0.6, rib);
        // each rib stands out as an arch: its body catches the light, and a broken wet streak runs along its crest
        colour += mix(vec3(0.05, 0.0015, 0.007), vec3(0.018, 0.0012, 0.026), noise3(flesh * 0.5 + 9.0)) * pow(rib, 3.0) * (0.35 + grain * 1.3) * exp(-d / 17.0);
        colour += vec3(0.11, 0.09, 0.15) * pow(rib, 24.0) * smoothstep(0.52, 0.72, noise3(flesh * 3.6 + 31.0)) * exp(-d / 18.0);
        // the poison's light from round the bend: faint and steady, and a wave of it that slides to the lens on each beat
        float bent = 17.0;
        vec3 lamp = vec3(bent * bent * 0.017 * 0.55, -bent * bent * 0.011 * 0.55, -19.0);
        vec3 toward = normalize(lamp - vSpot);
        float front = 20.0 * (1.0 - fract(beats));
        float wave = exp(-pow((d - front) / 2.6, 2.0)) * (1.0 - smoothstep(0.75, 1.0, fract(beats)) * 0.6);
        float along = exp(-max(15.0 - d, 0.0) / 6.0);
        float gleam = pow(max(dot(normal_, normalize(toward + view)), 0.0), 14.0);
        float lit = max(dot(normal_, toward), 0.0);
        float wet = smoothstep(0.3, 0.75, noise3(flesh * 1.9 + 21.0));          // the light catches where the skin is wettest
        colour += one * smoothstep(0.2, 0.95, rib) * (0.25 + wet) * (gleam * (0.05 + along * 0.3 + wave * 0.42) + lit * lit * (along * 0.12 + wave * 0.07));
        colour += one * along * along * 0.035 * (0.4 + rib) * (0.4 + grain);
        gl_FragColor = vec4(min(colour, vec3(0.55)), power);          // no highlight so hot that it blooms
      }`,
  });
  const tube = new THREE.Mesh(geometry, material);
  tube.renderOrder = 8;

  // the dark shapes the lens passes: two fangs from above and the small teeth of the lower jaw, laid flat over the picture
  const shape = [], side = [], point = [], index2 = [];
  const blade = (rootX, rootY, tipX, tipY, bow, wide) => {
    const STEPS = 20;
    const start = shape.length / 3;
    for (let step = 0; step <= STEPS; step += 1) {
      const share = step / STEPS;
      const x = mix(rootX, tipX, share) + Math.sin(share * Math.PI) * bow, y = mix(rootY, tipY, share);
      const half = wide * (1 - share ** 1.5);
      shape.push(x - half, y, 0, x + half, y, 0);
      side.push(-1, 1);
      point.push(share, share);
      if (step < STEPS) { const one = start + step * 2; index2.push(one, one + 1, one + 2, one + 2, one + 1, one + 3); }
    }
  };
  for (const half of [-1, 1]) {
    blade(half * 0.74, 1.12, half * 0.6, 0.02, half * 0.14, 0.085);
    for (let number = 0; number < 9; number += 1) {
      const x = half * (0.14 + number * 0.1);
      blade(x, -1.1 + number * number * 0.0042, x - half * 0.012, -0.8 + number * number * 0.0042 - (number % 2) * 0.035, half * 0.008, 0.028);
    }
  }
  const flat = new THREE.BufferGeometry();
  flat.setAttribute("position", new THREE.Float32BufferAttribute(shape, 3));
  flat.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  flat.setAttribute("aAlong", new THREE.Float32BufferAttribute(point, 1));
  flat.setIndex(index2);
  const shade = new THREE.ShaderMaterial({
    uniforms: {one: venom.one, power: {value: 0}, passed: {value: 0}},
    side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `attribute float aSide, aAlong; uniform float passed; varying vec2 vAt;
      void main() { vAt = vec2(aSide, aAlong); gl_Position = vec4(position.xy * (1.0 + passed * passed * 0.75), 0.0, 1.0); }`,
    fragmentShader: `uniform vec3 one; uniform float power; varying vec2 vAt;
      void main() {
        float rim = pow(abs(vAt.x), 5.0);
        float gleam = exp(-pow((vAt.x + 0.45) * 6.0, 2.0)) * (1.0 - vAt.y);
        vec3 colour = vec3(0.002, 0.0006, 0.004) + vec3(0.14, 0.08, 0.24) * rim + one * rim * vAt.y * 0.2 + vec3(0.12, 0.13, 0.18) * gleam;
        gl_FragColor = vec4(colour, power);
      }`,
  });
  const frame = new THREE.Mesh(flat, shade);
  frame.renderOrder = 9;

  const group = new THREE.Group();
  group.add(tube, frame);
  for (const mesh of [tube, frame]) mesh.frustumCulled = false;
  group.show = (t, power, since, camera) => {
    group.visible = power > 0.004;
    if (!group.visible) return;
    material.uniforms.travel.value = since * 14;          // three ribs and more go by before the picture changes
    material.uniforms.power.value = power;
    const passed = clamp(since / 0.5);
    shade.uniforms.passed.value = passed;
    shade.uniforms.power.value = power * (1 - smooth(0.55, 1, passed));
    tube.position.copy(camera.position);
    tube.quaternion.copy(camera.quaternion);
  };

  return group;
}
