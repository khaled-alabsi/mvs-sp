// The travelling forge: a platform on two rails on the shaft wall with an anvil, a glowing billet and a colossal drop hammer (a block, or a fist)
// that rises slowly and falls fast on the beat, with sparks, a shock ring, dust and falling rust. Its origin is the top of the billet; the wall
// is at z = -RIG_REACH and the hammer's front looks along +z. Also the streak sparks every part of the effect uses.
import * as THREE from "three";
import {NOISE_GLSL, HAZE_GLSL, HAZE_UNIFORMS, box, buildChainGeometry, buildGear, buildGlow, buildIron, drum, rivetRow, weld} from "./forge-common.js";

export const RIG_REACH = 18;            // from the anvil to the wall
export const BEAM_HIGH = 36;            // the crossbeam over the anvil

// Sparks that fly as bright streaks along their way. `eventList`: {t, x, y, z, count, speed, life, colour, up}, all worked out from the time
export function buildStreaks(eventList, random, {gravity = 30, drag = 1.6, width = 0.16} = {}) {
  const total = Math.max(1, eventList.reduce((sum, event) => sum + event.count, 0));
  const [from, speed, colourList, times] = Array.from({length: 4}, () => new Float32Array(total * 3));
  const colour = new THREE.Color();
  let index = 0;
  for (const event of eventList) {
    for (let number = 0; number < event.count; number += 1, index += 1) {
      const turn = random() * Math.PI * 2;
      const up = random() * (event.up ?? 0.7) - 0.08;
      const flat = Math.sqrt(Math.max(0, 1 - up * up));
      const fast = event.speed * (0.25 + random() * 0.75);
      from.set([event.x, event.y, event.z], index * 3);
      speed.set([Math.cos(turn) * flat * fast, up * fast, Math.sin(turn) * flat * fast], index * 3);
      colour.set(event.colour).offsetHSL((random() - 0.5) * 0.04, 0, (random() - 0.4) * 0.2);
      colourList.set([colour.r, colour.g, colour.b], index * 3);
      times.set([event.t, event.life * (0.35 + random() * 0.65), 0.5 + random()], index * 3);
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, list] of [["aFrom", from], ["aSpeed", speed], ["aColour", colourList], ["aTime", times]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(list, 3));
  geometry.instanceCount = total;
  const material = new THREE.ShaderMaterial({
    uniforms: {now: {value: 0}, gravity: {value: gravity}, drag: {value: drag}, width: {value: width}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aFrom, aSpeed, aColour, aTime; uniform float now, gravity, drag, width; varying vec3 vColour; varying float side_, along;
      vec3 place(float age) { return aFrom + aSpeed * (1.0 - exp(-drag * age)) / drag - vec3(0.0, gravity * age * age * 0.5, 0.0); }
      void main() {
        float age = now - aTime.x, share = age / aTime.y;
        if (age < 0.0 || share >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec4 head = modelViewMatrix * vec4(place(age), 1.0), tail = modelViewMatrix * vec4(place(max(0.0, age - 0.055)), 1.0);
        vec2 way = head.xy - tail.xy; float long_ = length(way);
        vec2 across = long_ > 1e-4 ? vec2(-way.y, way.x) / long_ : vec2(1.0, 0.0);
        vec4 seen = mix(tail, head, position.y);
        seen.xy += across * position.x * width * aTime.z * (1.0 - share * 0.5);
        vColour = aColour * pow(1.0 - share, 1.3) * 3.4 * smoothstep(6.0, 26.0, -head.z);    // one right before the lens would be a white slab
        side_ = position.x; along = position.y;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `varying vec3 vColour; varying float side_, along;
      void main() { gl_FragColor = vec4(vColour * (1.0 - side_ * side_) * (0.2 + along * 0.8), 1.0); }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.show = (t) => { material.uniforms.now.value = t; };

  return mesh;
}

// Soft puffs of dust or steam that go out from a place after a moment: `show(age, strength)`
export function buildPuffs(count, random, {colour = 0x8a7a70, spread = 16, rise = 4, size = 5, fall = 0, ring = true} = {}) {
  const list = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    const turn = random() * Math.PI * 2;
    const far = ring ? 0.55 + random() * 0.45 : Math.sqrt(random());
    list.set([Math.cos(turn) * far, random(), Math.sin(turn) * far], index * 3);
    seeds.set([random(), random(), random()], index * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: {age: {value: 9}, strength: {value: 0}, colour: {value: new THREE.Color(colour)}, spread: {value: spread}, rise: {value: rise}, size: {value: size}, fall: {value: fall},
               tall: {value: 1080}},
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aSeed; uniform float age, strength, spread, rise, size, fall, tall; varying float shine, seed;
      void main() {
        float out_ = 1.0 - exp(-age * 3.0);
        vec3 place = vec3(position.x * spread * (0.25 + out_), position.y * rise * out_ - fall * age * age * (0.4 + aSeed.x), position.z * spread * (0.25 + out_));
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        shine = strength * exp(-age * 2.2) * smoothstep(0.0, 0.06, age); seed = aSeed.y * 40.0;
        gl_Position = projectionMatrix * seen;
        gl_PointSize = min(size * (0.5 + aSeed.z) * (0.5 + age * 1.5) * projectionMatrix[1][1] * tall * 0.5 / max(1.0, -seen.z), 300.0);
        if (shine < 0.01 || seen.z > -4.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform vec3 colour; varying float shine, seed; ${NOISE_GLSL}
      void main() {
        vec2 at = gl_PointCoord - 0.5;
        float cloud = fCloud(vec3(at * 5.0, seed));
        float body = smoothstep(0.5, 0.1, length(at) + (cloud - 0.5) * 0.45);
        gl_FragColor = vec4(colour * (0.6 + cloud * 0.8), body * shine * 0.55);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  points.show = (age, strength) => {
    points.visible = age >= 0 && age < 1.8 && strength > 0.01;
    material.uniforms.age.value = age;
    material.uniforms.strength.value = strength;
  };
  points.setTall = (height) => { material.uniforms.tall.value = height; };

  return points;
}

// The striking head, its face at y = 0: a banded block of iron, or a fist
function buildHeadShapes(isFist) {
  if (!isFist) {
    const iron = [box(12.4, 8.6, 9.4, 0, 6, 0, 0.7), box(13.6, 1.4, 10.6, 0, 1.3, 0, 0.3), box(13.2, 1, 10.2, 0, 4.1, 0, 0.2), box(13.2, 1, 10.2, 0, 8.3, 0, 0.2), box(9, 1.6, 7, 0, 10.9, 0, 0.5),
                  box(6, 1.4, 5, 0, 12.2, 0, 0.4), drum(2.2, 2.8, 2, 20, 0, 13.6, 0)];
    const dark = [box(4.6, 2.4, 0.5, -3.3, 6.2, 4.75, 0.15), box(4.6, 2.4, 0.5, 3.3, 6.2, 4.75, 0.15), box(0.5, 2.4, 5, -6.25, 6.2, 0, 0.15), box(0.5, 2.4, 5, 6.25, 6.2, 0, 0.15),
                  ...[1.3, 4.1, 8.3].flatMap((y) => [...rivetRow([-6, y, 5.35], [6, y, 5.35], 11, 0.27), ...rivetRow([-6.75, y, -4.4], [-6.75, y, 4.4], 7, 0.27), ...rivetRow([6.75, y, -4.4], [6.75, y, 4.4], 7, 0.27)])];
    // Two slanted slits in each side plate and the glowing lip over the striking face
    const hot = [...[-4.2, -3.1, 3.1, 4.2].map((x) => box(0.28, 1.5, 0.2, 0, 0, 0).rotateZ(x < 0 ? -0.5 : 0.5).translate(x, 6.2, 5.02)), box(13.4, 0.22, 10.4, 0, 0.62, 0)];
    iron.push(drum(2.3, 2.3, 1.2, 24).rotateX(Math.PI / 2).translate(0, 6.2, 5), new THREE.TorusGeometry(1.7, 0.4, 8, 24).translate(0, 6.2, 5.7), drum(0.7, 1, 1, 8).rotateX(Math.PI / 2).translate(0, 6.2, 5.9));
    return {iron: weld(iron), dark: weld(dark), hot: weld(hot), face: box(13, 0.55, 10, 0, 0.3, 0, 0.15)};
  }
  const iron = [box(11.4, 5.6, 8, 0, 6, -0.4, 1.4)];
  const dark = [];
  for (let finger = 0; finger < 4; finger += 1) {
    const x = -4.35 + finger * 2.9;
    const low = finger === 1 || finger === 2 ? 0 : 0.35;
    iron.push(box(2.65, 3.4, 4.6, x, 1.9 + low, 1.6, 0.95));                        // the knuckle that strikes
    iron.push(box(2.55, 3.2, 2.4, x, 5, 4.4, 0.85), box(2.4, 2, 2.8, x, 1.9 + low, 4.6, 0.75));
    dark.push(new THREE.CylinderGeometry(0.62, 0.62, 2.75, 12).rotateZ(Math.PI / 2).translate(x, 3.6, 4.9), ...rivetRow([x - 0.7, 6.2, 5.65], [x + 0.7, 6.2, 5.65], 2, 0.3));
  }
  iron.push(box(8.4, 2.3, 2.4, 1.2, 4, 6.2, 0.9).rotateZ(-0.07), box(2.8, 3.8, 3.6, 6.3, 5.3, 2.6, 0.9).rotateZ(0.2));
  dark.push(drum(4.6, 5.2, 2.2, 24, 0, 9.6, -0.4), drum(5.4, 5.4, 0.7, 24, 0, 10.9, -0.4), ...rivetRow([-4, 9.6, 4.6], [4, 9.6, 4.6], 7, 0.3));
  const hot = [...rivetRow([-4.4, 7.6, 3.7], [4.4, 7.6, 3.7], 4, 0.34)];

  return {iron: weld([...iron, drum(3.2, 3.8, 3, 20, 0, 12, -0.4)]), dark: weld(dark), hot: weld(hot), face: box(10.6, 0.4, 3.6, 0, 0.5, 1.6, 0.15)};
}

function buildFrameShapes() {
  const deck = [box(24, 1.6, 30, 0, -8.6, -3, 0.25), box(25, 0.9, 1.4, 0, -7.6, 12, 0.2), box(1.4, 0.9, 30, -12, -7.6, -3, 0.2), box(1.4, 0.9, 30, 12, -7.6, -3, 0.2)];
  const under = [...[-10, 0, 10].flatMap((x) => [box(1.6, 2.2, 30, x, -10.4, -3), box(1, 1, 22, x, 0, 0).rotateX(-0.62).translate(0, -16.5, -8.6)]),
                 ...[-10, -2, 6].map((z) => box(22, 1.2, 1.2, 0, -10.6, z)), ...rivetRow([-11.8, -8.6, 12.1], [11.8, -8.6, 12.1], 18, 0.28),
                 ...rivetRow([-12.15, -8.6, -15], [-12.15, -8.6, 11], 18, 0.28), ...rivetRow([12.15, -8.6, -15], [12.15, -8.6, 11], 18, 0.28)];
  const rails = [-9.8, 9.8].flatMap((x) => [box(1.5, BEAM_HIGH + 14, 0.8, x, BEAM_HIGH / 2 - 7, -5.2), box(1.5, BEAM_HIGH + 14, 0.8, x, BEAM_HIGH / 2 - 7, -7.4), box(0.6, BEAM_HIGH + 14, 2.2, x, BEAM_HIGH / 2 - 7, -6.3),
                                            ...rivetRow([x, -5, -4.75], [x, BEAM_HIGH - 2, -4.75], 34, 0.22),
                                            ...[4, 16, 28].map((y) => box(1.1, 0.9, 11, x, y, -12.4))]);
  const top = [box(24, 2.6, 4, 0, BEAM_HIGH + 1.3, -4, 0.4), box(3, 2, 13, -9.8, BEAM_HIGH + 1.3, -11.5, 0.3), box(3, 2, 13, 9.8, BEAM_HIGH + 1.3, -11.5, 0.3), drum(3, 3.4, 4.4, 20, 0, BEAM_HIGH - 2, 0),
               ...rivetRow([-11, BEAM_HIGH + 1.3, -1.9], [11, BEAM_HIGH + 1.3, -1.9], 16, 0.34), drum(1.1, 1.1, 6, 12, -5, BEAM_HIGH + 4.5, -4), drum(1.1, 1.1, 6, 12, 5, BEAM_HIGH + 4.5, -4)];
  const anvil = [box(13, 2.2, 11.6, 0, -6.7, 0, 0.5), box(8.6, 2.6, 8.2, 0, -4.6, 0, 1), box(13.8, 2.6, 10.6, 0, -2.6, 0, 0.35), box(14.4, 0.6, 11, 0, -1.4, 0, 0.18),
                 ...rivetRow([-6, -6.7, 5.95], [6, -6.7, 5.95], 9, 0.3), ...rivetRow([-6.4, -2.6, 5.45], [6.4, -2.6, 5.45], 11, 0.3)];

  return {deck: weld(deck), under: weld(under), rails: weld(rails), top: weld(top), anvil: weld(anvil)};
}

// A glowing block of metal under the hammer, its skin dark in places
export function buildBillet() {
  const material = new THREE.ShaderMaterial({
    uniforms: {now: {value: 0}, flare: {value: 0}, ...HAZE_UNIFORMS},
    vertexShader: "varying vec3 spot; varying float far_; void main() { spot = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); far_ = -seen.z; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float now, flare; varying vec3 spot; varying float far_; ${NOISE_GLSL} ${HAZE_GLSL}
      void main() {
        float crust = fCloud(spot * 0.9 + vec3(0.0, now * 0.1, 0.0));
        float edge_ = max(abs(spot.x) / 4.3, abs(spot.z) / 3.1);
        float middle = 1.0 - clamp(length(spot.xz / vec2(4.0, 2.9)), 0.0, 1.0);
        float heat = clamp(middle * 0.95 + (0.5 - crust) * 0.9 + flare * 0.5 * (0.4 + middle) - smoothstep(0.55, 1.0, edge_) * 0.35, 0.0, 1.0);     // a white core, red rims
        vec3 colour = mix(vec3(0.07, 0.012, 0.008), vec3(0.85, 0.11, 0.004), smoothstep(0.05, 0.45, heat));
        colour = mix(colour, vec3(1.7, 0.7, 0.07), smoothstep(0.45, 0.75, heat));
        colour = mix(colour, vec3(2.6, 2.1, 1.2), smoothstep(0.75, 1.0, heat) * (0.55 + flare * 0.45));
        // Dark scale lies on it in flakes; a blow breaks them off and the bright metal shows
        float scale_ = smoothstep(0.52 + flare * 0.3, 0.6 + flare * 0.3, fNoise(spot * 2.4) * 0.65 + fNoise(spot * 5.5) * 0.35);
        colour = mix(colour, vec3(0.05, 0.022, 0.02) + colour * 0.08, scale_ * (1.0 - middle * 0.35));
        gl_FragColor = vec4(haze(colour, far_ * 0.6), 1.0);
      }`,
  });

  return new THREE.Mesh(box(8.6, 1.3, 6.2, 0, -0.65, 0, 0.35), material);
}

// The plate the hammer stamps a name into: white hot at first, it cools to dark iron while the letters stay glowing
function buildNamePlate() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 512});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 1024, 512);
  pen.strokeStyle = "#777";
  pen.lineWidth = 12;
  pen.beginPath();
  pen.roundRect(46, 56, 932, 400, 60);
  pen.stroke();
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "900 190px 'Arial Black', Arial, sans-serif";
  pen.fillText("PJ ABSI", 512, 262, 850);
  const mask = new THREE.CanvasTexture(canvas);
  mask.anisotropy = 8;
  const material = new THREE.ShaderMaterial({
    uniforms: {mask: {value: mask}, heat: {value: 1}, stamped: {value: 0}, ...HAZE_UNIFORMS},
    vertexShader: "varying vec2 at; varying float far_; void main() { at = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); far_ = -seen.z; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform sampler2D mask; uniform float heat, stamped; varying vec2 at; varying float far_; ${NOISE_GLSL} ${HAZE_GLSL}
      void main() {
        float letter = texture2D(mask, at).r * stamped;
        float lip = clamp((texture2D(mask, at + vec2(0.004, -0.008)).r - texture2D(mask, at - vec2(0.004, -0.008)).r) * stamped, -1.0, 1.0);
        float grain = fCloud(vec3(at * vec2(26.0, 13.0), 1.0));
        vec3 cold = vec3(0.085, 0.08, 0.095) * (0.6 + grain * 0.8);
        float own = clamp(heat * 1.25 - grain * 0.3 - length(at - 0.5) * 0.25 * (1.0 - heat), 0.0, 1.0);
        vec3 hot = mix(vec3(0.5, 0.05, 0.0), vec3(1.3, 0.4, 0.03), smoothstep(0.1, 0.5, own));
        hot = mix(hot, vec3(2.0, 1.7, 1.2), smoothstep(0.6, 1.0, own));
        vec3 colour = mix(cold, hot, smoothstep(0.02, 0.25, own));
        colour = mix(colour, mix(vec3(1.9, 0.75, 0.12), vec3(2.6, 2.1, 1.3), heat * heat), letter);
        colour += lip * vec3(0.35, 0.22, 0.12);
        gl_FragColor = vec4(haze(colour, far_ * 0.6), 1.0);
      }`,
  });
  const group = new THREE.Group();
  const slab = new THREE.Mesh(box(11.6, 1.2, 6.6, 0, -0.62, 0, 0.3), buildIron(0x28242c, {much: 0.3}));
  const top = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.9).rotateX(-Math.PI / 2), material);
  top.position.y = 0.01;
  group.add(slab, top);
  group.material = material;

  return group;
}

// What one forge is made of, shared by all of them
export function buildForgeShapes() {
  return {block: buildHeadShapes(false), fist: buildHeadShapes(true), frame: buildFrameShapes(), chain: buildChainGeometry(34, 2.6),
          gear: buildGear(4.2, {teeth: 18, spokes: 5})};
}

// One forge. `hitList`: the {t, s} on which this one strikes, in the order of time
export function buildRig(shapes, {hitList, random, isFist = false, isStamp = false, glow = 0xff8a30}) {
  const group = new THREE.Group();
  const iron = buildIron(0x4a4a5c, {rust: 0x8a4420, much: 0.45, grain: 0.8});
  const dark = buildIron(0x2a2834, {rust: 0x6a3418, much: 0.4, grain: 1});
  const worn = buildIron(0x6a5c58, {rust: 0x9a5024, much: 0.5, roughness: 0.5, grain: 0.7});
  const anvilIron = buildIron(0x34303c, {rust: 0x5a2c18, much: 0.2, roughness: 0.42, metalness: 0.75, grain: 0.9});
  const mesh = (shape, material, into = group) => {
    const made = new THREE.Mesh(shape, material);
    made.castShadow = made.receiveShadow = true;
    into.add(made);
    return made;
  };
  const {frame} = shapes;
  mesh(frame.deck, dark);
  mesh(frame.under, dark);
  mesh(frame.rails, iron);
  mesh(frame.top, iron);
  mesh(frame.anvil, anvilIron);

  const work = isStamp ? buildNamePlate() : buildBillet();
  group.add(work);
  const head = new THREE.Group();
  const shapeSet = shapes[isFist ? "fist" : "block"];
  mesh(shapeSet.iron, worn, head);
  mesh(shapeSet.dark, dark, head);
  const hotMaterial = buildGlow(0xff6a18, 1.6);
  head.add(new THREE.Mesh(shapeSet.hot, hotMaterial));
  const faceMaterial = buildIron(0x3a3038, {emissive: 0xff5a10, much: 0.2});
  mesh(shapeSet.face, faceMaterial, head);
  for (const half of [-1, 1]) {                                       // the shoes that run in the rails
    mesh(weld([box(4.6, 1.6, 2, half * 7.8, 9, -2.6, 0.3), box(1.6, 2.6, 4, half * 9.8, 9, -4.6, 0.3), ...rivetRow([half * 6.4, 9, -1.55], [half * 9.6, 9, -1.55], 4, 0.28)]), dark, head);
  }
  group.add(head);
  const rod = mesh(drum(1.5, 1.5, 1, 20, 0, 0.5, 0), worn);
  const collar = mesh(weld([drum(2.3, 2.3, 1.1, 20), ...rivetRow([-1.8, 0, 1.6], [1.8, 0, 1.6], 3, 0.3)]), dark);
  const chainList = [-7.4, 7.4].map((x) => {
    const chain = mesh(shapes.chain, dark);
    chain.position.set(x, BEAM_HIGH, -3.4);
    return chain;
  });
  const hangList = [-11.6, -4, 4.5, 11.6].map((x, number) => {
    const chain = mesh(shapes.chain, dark);
    chain.position.set(x, -9.5, number % 3 ? 10.5 : 11.5);
    chain.scale.setScalar(0.5 + (number % 2) * 0.25);
    return chain;
  });
  const wheelList = [-5, 5].map((x) => {
    const wheel = mesh(shapes.gear, worn);
    wheel.position.set(x, BEAM_HIGH + 4.5, -1.5);
    return wheel;
  });
  const lamps = [-10.6, 10.6].map((x) => {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), buildGlow(glow, 2.4));
    lamp.position.set(x, -6.4, 12.4);
    group.add(lamp);
    return lamp;
  });

  // Sparks, shock, dust and rust of every hit of this forge
  const sparks = buildStreaks(hitList.flatMap(({t, s}) => [
    {t, x: 0, y: 0.4, z: 0, count: Math.round(70 + 110 * s), speed: 42 + 24 * s, life: 0.9, colour: 0xffa428, up: 0.6},
    {t, x: 0, y: 0.4, z: 2.4, count: Math.round(16 + 30 * s), speed: 26, life: 1.3, colour: 0xffe2a0, up: 1.0}]), random, {gravity: 36, drag: 1.7, width: 0.15});
  group.add(sparks);
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {shine: {value: 0}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 at; void main() { at = position.xy; vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); seen.xy += position.xy * 9.0; seen.z += 6.0; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "uniform float shine; varying vec2 at; void main() { float far_ = length(at * vec2(0.7, 1.7)); gl_FragColor = vec4(vec3(1.4, 0.65, 0.2) * exp(-far_ * far_ * 5.0) * shine, 1.0); }",
  }));
  flash.frustumCulled = false;
  flash.position.set(0, 0.5, 2);
  group.add(flash);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 72, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {shine: {value: 0}}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float shine; varying vec2 at; ${NOISE_GLSL}
      void main() { float far_ = length(at); float body = smoothstep(0.72, 0.95, far_) * smoothstep(1.0, 0.95, far_);
        gl_FragColor = vec4(vec3(1.0, 0.6, 0.3) * body * shine * (0.35 + fNoise(vec3(at * 14.0, 0.0))), 1.0); }`,
  }));
  ring.position.y = -0.6;
  group.add(ring);
  const dust = buildPuffs(150, random, {colour: 0x9a8a7c, spread: 22, rise: 3.5, size: 3.8});
  dust.position.y = -0.8;
  const rust = buildPuffs(50, random, {colour: 0x8a4a22, spread: 9, rise: 1, size: 0.55, fall: 22, ring: false});
  rust.position.set(0, BEAM_HIGH - 1, -2);
  group.add(dust, rust);

  return {
    group, head, hitList, isStamp,
    anvil: new THREE.Vector3(),
    // `lift`: how high the face stands over the billet now
    show(t, {lift, height}) {
      const past = hitList.findLast((hit) => hit.t <= t);
      const age = past ? t - past.t : 9;
      const force = past?.s ?? 0;
      const hit = age < 1.5 ? force * Math.exp(-age * 6) : 0;
      head.position.y = lift;
      head.position.x = hit * 0.16 * Math.sin(age * 90);
      const jolt = age < 1 ? force * Math.exp(-age * 8) * Math.sin(age * 34) : 0;     // the whole forge gives way under the blow and rings
      group.position.y -= jolt * 0.9;
      const glowNow = age < 1.5 ? force * Math.exp(-age * 2.6) : 0;
      const top = lift + 14.4;
      rod.position.y = top;
      rod.scale.y = Math.max(0.1, BEAM_HIGH - 4 - top);
      collar.position.y = BEAM_HIGH - 4.6;
      for (const [number, chain] of chainList.entries()) {
        chain.scale.y = Math.max(0.05, (BEAM_HIGH - lift - 10) / 34);
        chain.rotation.x = Math.sin(t * 5 + number * 2) * 0.012 + hit * 0.04 * Math.sin(age * 22 + number);
      }
      for (const [number, chain] of hangList.entries()) {
        chain.rotation.set(Math.sin(t * 2.1 + number * 1.7) * 0.04 + jolt * 0.3 * Math.sin(number * 2 + 1), 0, Math.cos(t * 1.7 + number) * 0.04 + jolt * 0.25 * Math.cos(number * 3));
        chain.position.y = -9.5 + Math.max(0, jolt) * 2.6;      // they jump
      }
      for (const [number, wheel] of wheelList.entries()) wheel.rotation.z = (number ? -1 : 1) * (lift * 0.28 + t * 0.15);
      for (const lamp of lamps) lamp.scale.setScalar(1 + hit * 0.45);
      hotMaterial.color.set(0xff6a18).multiplyScalar(0.9 + hit * 2.4);
      faceMaterial.emissiveIntensity = isStamp ? 0.1 : 0.12 + glowNow * 0.9;
      anvilIron.emissive.setRGB(0.55, 0.11, 0.008).multiplyScalar(isStamp ? 0 : glowNow * 0.45);
      if (!isStamp) {
        work.material.uniforms.now.value = t;
        work.material.uniforms.flare.value = glowNow;
      }
      sparks.show(t);
      flash.material.uniforms.shine.value = age < 0.3 ? force * (1 - age / 0.3) ** 2 * 1.3 : 0;
      ring.visible = age < 0.55;
      ring.scale.setScalar(3 + 40 * (1 - Math.exp(-age * 5)));
      ring.material.uniforms.shine.value = force * Math.max(0, 1 - age / 0.55) ** 2 * 0.45;
      for (const puffs of [dust, rust]) puffs.setTall(height);
      dust.show(age, force * 0.9);
      rust.show(age - 0.05, force);

      return hit;
    },
    plate: work,
  };
}
