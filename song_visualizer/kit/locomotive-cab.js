// The calm part: inside the fire box, then the driver's cab with nobody in it. It stands far from the rest of the world, round `HOME`.
import * as THREE from "three";
import {clamp, mix} from "./song.js";
import {NOISE_GLSL, buildStone} from "./locomotive-world.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => ((Math.sin(number * 91.3) * 43758.5453) % 1 + 1) % 1;
export const HOME = V(0, -600, 0);

export function buildCab(random, look) {
  const group = new THREE.Group();
  group.position.copy(HOME);

  // A flame tongue: a torn sheet of light
  const flameShape = new THREE.PlaneGeometry(1, 1, 8, 16).translate(0, 0.5, 0);
  const flame = (seed, wide, tall, spot) => {
    const uniforms = {now: {value: 0}, seed: {value: seed}, much: {value: 1}};
    const mesh = new THREE.Mesh(flameShape, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `uniform float now, seed; varying vec2 vPlace; ${NOISE_GLSL}
        void main() { vPlace = uv; vec3 p = position; p.x *= 1.0 - uv.y * 0.6; p.x += (fbm(vec2(uv.y * 2.4 - now * 3.0, seed)) - 0.5) * uv.y * 1.2;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float now, seed, much; varying vec2 vPlace; ${NOISE_GLSL}
        void main() {
          float lick = fbm(vec2(vPlace.x * 3.4 + seed, vPlace.y * 3.0 - now * 4.2));
          float side = smoothstep(0.0, 0.34, vPlace.x) * smoothstep(1.0, 0.66, vPlace.x);
          float body = smoothstep(vPlace.y * 0.75 - 0.1, vPlace.y * 0.75 + 0.22, lick * side + 0.06) * side * (1.0 - vPlace.y);
          gl_FragColor = vec4(mix(vec3(1.0, 0.55, 0.1), vec3(0.75, 0.08, 0.02), vPlace.y) * body * much * 0.75, 1.0);
        }`,
    }));
    mesh.scale.set(wide, tall, 1);
    mesh.position.copy(spot);
    mesh.renderOrder = 4;
    return {mesh, uniforms};
  };

  // 1. The fire box: a vault of brick, a bed of coals and the fire over it
  const fire = new THREE.Group();
  const brick = new THREE.MeshStandardMaterial({color: 0x5a2c1c, roughness: 0.95, side: THREE.BackSide});
  brick.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSpot; ${NOISE_GLSL}`).replace("#include <color_fragment>", `#include <color_fragment>
      vec2 wall = vec2(atan(vSpot.y, vSpot.x) * 7.0, vSpot.z);
      vec2 block = vec2(wall.x / 1.3 + floor(wall.y / 0.65) * 0.5, wall.y / 0.65);
      diffuseColor.rgb *= (0.55 + chance(floor(block)) * 0.8) * mix(0.25, 1.0, smoothstep(0.0, 0.09, fract(block.x)) * smoothstep(0.0, 0.17, fract(block.y))) * (0.6 + fbm(wall * 2.0) * 0.8);`);
  };
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 20, 48, 1, true).rotateX(Math.PI / 2), brick);
  const back = new THREE.Mesh(new THREE.CircleGeometry(7, 48), brick.clone());
  back.material.side = THREE.DoubleSide;
  back.material.onBeforeCompile = brick.onBeforeCompile;
  back.position.z = -10;
  fire.add(vault, back);
  const coalRock = new THREE.MeshStandardMaterial({color: 0x141012, roughness: 0.7, metalness: 0.2, flatShading: true});
  const coalHot = new THREE.MeshStandardMaterial({color: 0x160a08, emissive: 0xff4a0c, emissiveIntensity: 1.3, roughness: 0.6, flatShading: true});
  coalHot.onBeforeCompile = (shader) => {               // the glow lives in the cracks of each lump, under a black crust
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position + instanceMatrix[3].xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSpot; ${NOISE_GLSL}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float heat = fbm(vSpot.xz * 5.0 + vSpot.y * 3.0);
        totalEmissiveRadiance *= smoothstep(0.42, 0.72, heat) * 1.5 + 0.05;`);
  };
  const lumpShape = buildStone(random, 1);
  const coalList = [[coalRock, 230], [coalHot, 150]].map(([material, count]) => {
    const coals = new THREE.InstancedMesh(lumpShape, material, count);
    const spot = new THREE.Object3D();
    for (let number = 0; number < count; number += 1) {
      const x = (random() - 0.5) * 12;
      const z = (random() - 0.5) * 18;
      spot.position.set(x, -5.6 + x * x * 0.055 + random() * 0.7, z);
      spot.rotation.set(random() * 6, random() * 6, random() * 6);
      spot.scale.set(0.25 + random() * 0.6, 0.2 + random() * 0.35, 0.25 + random() * 0.6);
      spot.updateMatrix();
      coals.setMatrixAt(number, spot.matrix);
    }
    fire.add(coals);
    return coals;
  });
  const flameList = Array.from({length: 44}, (_, number) => flame(number * 3.7, 1.4 + random() * 2.2, 2.2 + random() * 3.4, V((random() - 0.5) * 9, -5, -9 + random() * 15)));
  fire.add(...flameList.map((one) => one.mesh));
  const fireLight = new THREE.PointLight(0xff7022, 120, 40, 1.6);
  fireLight.position.set(0, -2, -2);
  fire.add(fireLight);
  group.add(fire);

  // 2. The cab: a floor of chequer plate, the boiler's back with its fire door, the dials, the lever and the windows
  const cab = new THREE.Group();
  const add = (geometry, material, x, y, z, turn = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...turn);
    mesh.castShadow = mesh.receiveShadow = true;
    cab.add(mesh);
    return mesh;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(box(12, 0.3, 11), look.iron, 0, -0.15, 0);
  for (let x = -5.6; x <= 5.6; x += 0.55) for (let z = -5.2; z <= 5.2; z += 0.55) add(box(0.34, 0.05, 0.09), look.iron, x, 0.02, z, [0, (Math.round((x + z) / 0.55) % 2) * Math.PI / 2 + 0.785, 0]);
  add(new THREE.CylinderGeometry(3.6, 3.6, 1.4, 56), look.black, 0, 3.9, -4.6, [Math.PI / 2, 0, 0]);
  for (const radius of [3.55, 2.5]) add(new THREE.TorusGeometry(radius, 0.12, 8, 64), look.brass, 0, 3.9, -3.9);
  for (let number = 0; number < 40; number += 1) add(new THREE.SphereGeometry(0.1, 8, 6), look.polish, Math.cos(number / 40 * 6.283) * 3.25, 3.9 + Math.sin(number / 40 * 6.283) * 3.25, -3.88);
  add(new THREE.TorusGeometry(1.15, 0.16, 8, 48), look.iron, 0, 1.9, -3.75);
  const doorGlow = add(new THREE.CircleGeometry(1.08, 40), new THREE.MeshBasicMaterial({color: 0xff7018, toneMapped: false}), 0, 1.9, -3.8);
  for (let x = -0.8; x <= 0.8; x += 0.4) add(box(0.13, 2.2, 0.1), look.iron, x, 1.9, -3.68);
  const doorFlames = [-0.6, -0.1, 0.45].map((x, number) => flame(number * 9, 0.8, 1.5, V(x, 1.0, -3.55)));
  cab.add(...doorFlames.map((one) => one.mesh));
  for (const side of [-1, 1]) {
    add(box(0.4, 3.4, 11), look.black, side * 6, 1.7, 0);
    add(box(0.4, 1.4, 11), look.black, side * 6, 8.6, 0);
    for (const z of [-5.2, -0.2, 5.2]) add(box(0.45, 4.6, 0.6), look.black, side * 6, 5.6, z);
    add(box(0.3, 0.24, 11), look.brass, side * 5.8, 3.45, 0);
    add(box(0.3, 0.24, 11), look.brass, side * 5.8, 7.85, 0);
  }
  add(box(2.6, 6, 0.4), look.black, -4.8, 6.2, -4.9);
  add(box(2.6, 6, 0.4), look.black, 4.8, 6.2, -4.9);
  add(box(12, 1.6, 0.4), look.black, 0, 9, -4.9);
  for (const [x, y, z, radius] of [[-4.2, 0, 0, 0.16], [4.3, 0, 0, 0.13], [-2.2, 0, 0, 0.1]]) add(new THREE.CylinderGeometry(radius, radius, 9, 12), look.brass, x, 4.6, -3.9);
  for (let number = 0; number < 4; number += 1) add(new THREE.TorusGeometry(0.34, 0.07, 8, 24), number % 2 ? look.red : look.polish, -3 + number * 2, 7.9, -3.7);

  const dialFace = (() => {
    const canvas = document.createElement("canvas");
    Object.assign(canvas, {width: 256, height: 256});
    const pen = canvas.getContext("2d");
    pen.fillStyle = "#e8dcc0";
    pen.fillRect(0, 0, 256, 256);
    for (let number = 0; number <= 40; number += 1) {
      const at = Math.PI * (0.75 + 1.5 * number / 40);
      pen.strokeStyle = number > 30 ? "#b3200c" : "#20180e";
      pen.lineWidth = number % 5 ? 3 : 8;
      pen.beginPath();
      pen.moveTo(128 + Math.cos(at) * (number % 5 ? 100 : 86), 128 + Math.sin(at) * (number % 5 ? 100 : 86));
      pen.lineTo(128 + Math.cos(at) * 114, 128 + Math.sin(at) * 114);
      pen.stroke();
    }
    const picture = new THREE.CanvasTexture(canvas);
    picture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({color: 0x8a847a, map: picture, emissive: 0xffd8a0, emissiveMap: picture, emissiveIntensity: 0.14, roughness: 0.5});
  })();
  const needleRed = new THREE.MeshBasicMaterial({color: 0xc8160a});
  const needleList = [[0, 6.1, 1.25], [-2.5, 5.4, 0.72], [2.5, 5.4, 0.72], [-1.7, 3.6, 0.5], [1.7, 3.6, 0.5]].map(([x, y, radius], number) => {
    add(new THREE.CircleGeometry(radius, 40), dialFace, x, y, -3.55);
    add(new THREE.TorusGeometry(radius, radius * 0.11, 10, 48), look.brass, x, y, -3.53);
    add(new THREE.CylinderGeometry(radius * 1.02, radius * 1.02, 0.3, 40), look.iron, x, y, -3.72, [Math.PI / 2, 0, 0]);
    const needle = add(new THREE.ConeGeometry(radius * 0.06, radius * 0.9, 8).translate(0, radius * 0.42, 0), needleRed, x, y, -3.46);
    return {needle, number};
  });
  const lever = new THREE.Group();
  lever.position.set(3.1, 1.6, -2.8);
  const rodShape = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 3.2, 12).translate(0, 1.6, 0), look.polish);
  const knobGlow = new THREE.MeshStandardMaterial({color: 0x401004, emissive: 0xff5a10, emissiveIntensity: 1.6, roughness: 0.3});
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), knobGlow);
  knob.position.y = 3.35;
  lever.add(rodShape, knob);
  cab.add(lever);

  // The map that burns on the floor
  const paper = document.createElement("canvas");
  Object.assign(paper, {width: 512, height: 384});
  const pen = paper.getContext("2d");
  pen.fillStyle = "#cfb98c";
  pen.fillRect(0, 0, 512, 384);
  for (let number = 0; number < 16; number += 1) {
    pen.strokeStyle = number % 4 ? "#6a4a28" : "#9a2a1a";
    pen.lineWidth = number % 4 ? 2 : 6;
    pen.beginPath();
    let [x, y] = [random() * 512, random() * 384];
    pen.moveTo(x, y);
    for (let step = 0; step < 6; step += 1) { x += (random() - 0.5) * 180; y += (random() - 0.5) * 140; pen.lineTo(x, y); }
    pen.stroke();
  }
  const mapPicture = new THREE.CanvasTexture(paper);
  mapPicture.colorSpace = THREE.SRGBColorSpace;
  const burnt = {value: 0};
  const map = add(new THREE.PlaneGeometry(3.6, 2.7), new THREE.ShaderMaterial({
    uniforms: {map_: {value: mapPicture}, burnt}, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vPlace; void main() { vPlace = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D map_; uniform float burnt; varying vec2 vPlace; ${NOISE_GLSL}
      void main() {
        float left = length((vPlace - vec2(0.8, 0.7)) * vec2(1.3, 1.0)) + (fbm(vPlace * 7.0) - 0.5) * 0.5 - burnt;
        if (left < 0.0) discard;
        vec3 colour = mix(vec3(0.03, 0.015, 0.008), texture2D(map_, vPlace).rgb * 0.8, smoothstep(0.02, 0.17, left));
        gl_FragColor = vec4(colour + vec3(1.0, 0.4, 0.05) * smoothstep(0.045, 0.0, left) * 1.7, 1.0);
      }`,
  }), -0.6, 0.1, 0.2, [-Math.PI / 2, 0, 0.35]);
  map.castShadow = false;
  const mapFlames = Array.from({length: 7}, (_, number) => flame(number * 5.1, 0.4 + random() * 0.3, 0.5 + random() * 0.7, V(0.2 + (random() - 0.5) * 1.6, 0.1, -0.3 + (random() - 0.5) * 1.2)));
  cab.add(...mapFlames.map((one) => one.mesh));

  // The world that runs past the windows: streaks of the night, longer at each jump of speed
  const streaks = {now: {value: 0}, fast: {value: 1}};
  const outside = new THREE.MeshBasicMaterial({color: 0xffffff});
  const rush = new THREE.ShaderMaterial({
    uniforms: streaks, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vSpot; void main() { vSpot = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, fast; varying vec3 vSpot; ${NOISE_GLSL}
      void main() {
        float along = atan(vSpot.x, vSpot.z) * 9.0, up = vSpot.y;
        vec3 colour = mix(vec3(0.02, 0.03, 0.08), vec3(0.16, 0.26, 0.46), smoothstep(-2.0, 14.0, up));
        float line = pow(grain(vec2(along * 3.0 / fast + now * fast * 7.0, up * 2.3)), 7.0);
        colour += vec3(0.6, 0.75, 1.0) * line * 2.0 + vec3(1.0, 0.55, 0.15) * pow(grain(vec2(along * 2.0 / fast + now * fast * 5.0 + 9.0, up * 3.7)), 11.0) * 3.0;
        colour *= 0.35 + 0.65 * smoothstep(1.0, 4.5, up + grain(vec2(along + now * fast * 2.0, 0.0)) * 2.0);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const world = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 40, 48, 1, true), rush);
  world.position.y = 6;
  cab.add(world);
  outside.dispose();
  const roof = add(new THREE.CylinderGeometry(9, 9, 11, 32, 1, true, -0.75, 1.5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x23252c, roughness: 0.6, metalness: 0.6, side: THREE.DoubleSide}), 0, 2.4, 0);
  roof.castShadow = false;
  const doorLight = new THREE.PointLight(0xff7a2a, 60, 30, 1.6);
  doorLight.position.set(0, 2.2, -2.2);
  const coolLight = new THREE.PointLight(0x7aa0ff, 45, 30, 1.6);
  coolLight.position.set(-4, 7, 3);
  cab.add(doorLight, coolLight);
  group.add(cab);

  // `part` "fire" or "cab"; `jumps` how many of the four words have come; `hit` 1 at the word; `share` how far the calm part has run
  function show(part, t, {jumps = 0, hit = 0, share = 0, beat = 0}) {
    fire.visible = part === "fire";
    cab.visible = part === "cab";
    for (const one of [...flameList, ...doorFlames, ...mapFlames]) one.uniforms.now.value = t;
    coalHot.emissiveIntensity = 0.9 + beat * 0.9;
    fireLight.intensity = 90 + beat * 90;
    doorLight.intensity = 16 + beat * 22 + hit * 24;
    doorGlow.material.color.setRGB(1, 0.36 + beat * 0.15, 0.06).multiplyScalar(0.7 + beat * 0.35);
    for (const {needle, number} of needleList) {
      const goal = 0.18 + jumps * 0.19 + (number % 3) * 0.04 + beat * 0.035;
      needle.rotation.z = Math.PI * (0.75 - 1.5 * clamp(goal)) + Math.sin(t * (23 + number * 7)) * (0.015 + jumps * 0.012 + hit * 0.12);
    }
    lever.rotation.x = -0.6 + jumps * 0.3 - hit * 0.06;
    lever.rotation.z = Math.sin(t * 31) * 0.008 * jumps;
    knobGlow.emissiveIntensity = 0.8 + jumps * 0.35 + beat * 0.5;
    burnt.value = 0.16 + share * 0.75;
    streaks.now.value = t;
    streaks.fast.value = 1 + jumps * 0.8 + hit;
  }
  return {group, show};
}
