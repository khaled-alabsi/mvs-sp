// The event `street`: the whole street rears up behind them as high as the towers, with its lamps, cars and house fronts, breaks over them and
// closes into a tube; its houses fold down so their fronts wheel round them, light falls through the gaps, and at last it all bursts into sparks.
import * as THREE from "three";
import {BANDS, buildHouseMaterials, placeHouses} from "./burnout-build.js";
import {NOISE, glowing} from "./burnout-fire.js";
import {buildLoft} from "./burnout-shapes.js";
import {buildSparks} from "./stage.js";
import {clamp, mix, smooth} from "./song.js";

const ORIGIN = -9000;
const RADIUS = 9;                    // of the tube; a street this wide closes round it
const HALF = Math.PI * RADIUS - 0.3;
const SPEED = 30;
const REACH = 46;                    // over so many units the flat street turns into the tube
const HINGE = 11.6;                  // across the street, where the fronts stand
const BRICKS = 340;
const BREAK = 0.87;                  // the share of the event at which it bursts

const MOOD = {sky: 0x0c0626, low: 0x6a2a8a, fog: 0x1c0e36, thick: 0.0044, key: 0xffd0a0, keyPower: 4, rim: 0x30d0ff, tint: 0xff2a90, other: 0x30d0ff, lamp: 0xffb060, stone: 0x171226};

// The bend, in the shader and for the riders: a place across `x` and above `y` goes round the axis of the tube. A house first tips back about the
// foot of its front, so inside the tube its front faces the axis; while the wave rears, `crest` lifts the street high and curls its top forward.
const BEND = `
  uniform float front, rise, crest, crestAt;
  float curlAt(float z) { return rise * smoothstep(0.0, 1.0, (front - z) / ${REACH.toFixed(1)}); }
  vec3 bend(vec3 spot, inout vec3 side, float isHouse) {
    float curl = curlAt(spot.z);
    if (isHouse > 0.5 && abs(spot.x) > ${HINGE.toFixed(1)} - 1.6) {
      float hand = sign(spot.x), deep = abs(spot.x) - ${HINGE.toFixed(1)}, angle = curl * 1.5708;
      float c = cos(angle), s = sin(angle);
      vec2 flat_ = vec2(deep * c + spot.y * s, -deep * s + spot.y * c);
      spot.x = hand * (${HINGE.toFixed(1)} + flat_.x);
      spot.y = max(flat_.y, -0.2 - curl * 0.01);
      vec2 way = vec2(side.x * hand, side.y);
      side.x = hand * (way.x * c + way.y * s); side.y = -way.x * s + way.y * c;
    }
    float swell = exp(-pow((spot.z - crestAt) / 19.0, 2.0)) * crest;
    spot.y += swell;
    spot.z += swell * 0.42 * clamp(swell / 34.0, 0.0, 1.0);
    if (curl < 0.0005) return spot;
    float radius = ${RADIUS.toFixed(1)} / curl, turn_ = clamp(spot.x / radius, -3.13, 3.13);
    side = vec3(side.x * cos(turn_) - side.y * sin(turn_), side.x * sin(turn_) + side.y * cos(turn_), side.z);
    return vec3(sin(turn_) * (radius - spot.y), radius - cos(turn_) * (radius - spot.y), spot.z);
  }`;

// Makes a material bend with the street, and break into small pieces when it bursts
function bendWith(material, uniforms, isHouse) {
  const own = material.onBeforeCompile;
  const ownKey = material.customProgramCacheKey();
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = (shader, renderer) => {
    own.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    const bent = `
        vec3 flatSpot = position, flatSide = objectNormal;
        #ifdef USE_INSTANCING
          flatSpot = (instanceMatrix * vec4(position, 1.0)).xyz;
          flatSide = normalize(mat3(instanceMatrix) * objectNormal);
        #endif
        vFlat = flatSpot;
        vec3 bentSpot = bend(flatSpot, flatSide, ${isHouse ? "1.0" : "0.0"});
        vec3 transformedNormal = normalize(normalMatrix * flatSide);
        #ifdef FLIP_SIDED
          transformedNormal = -transformedNormal;
        #endif`;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vFlat;\n${BEND}`)
      .replace("#include <defaultnormal_vertex>", bent)
      .replace("#include <project_vertex>", "vec4 mvPosition = modelViewMatrix * vec4(bentSpot, 1.0); gl_Position = projectionMatrix * mvPosition;")
      .replace("#include <worldpos_vertex>", "vec4 worldPosition = modelMatrix * vec4(bentSpot, 1.0);");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vFlat; uniform float gone;
        float bit_(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        float broken = 1.0;
        if (gone > 0.0) {
          vec3 piece = vFlat * 2.6 + sin(vFlat.yzx * 4.1) * 0.7;
          float big = bit_(floor(vFlat * 0.45 + sin(vFlat.zxy * 1.7) * 0.3));
          broken = big * 0.55 + bit_(floor(piece)) * 0.45 - gone * 1.02;
          if (broken < 0.0) discard;
        }`);
  };
  material.customProgramCacheKey = () => ownKey + "bent" + isHouse;
  return material;
}

export function buildStreetEvent({random, pulseList, beatPower, isTall, kit}, {from, to}) {
  const group = new THREE.Group();
  group.position.set(ORIGIN, 0, 0);
  const long = to - from;
  const shareOf = (t) => (t - from) / long;
  const uniforms = {front: {value: -100}, rise: {value: 1}, crest: {value: 0}, crestAt: {value: 0}, gone: {value: 0}, beat: {value: 0}, line: {value: new THREE.Color(0xff2a90)}};

  const zAt = (t) => (t - from) * SPEED;
  // Where the wave is: it comes up from behind, passes over them and runs ahead
  const frontAt = (t) => zAt(t) + mix(-30, 95, smooth(0.12, 0.52, shareOf(t)));
  const riseAt = (t) => smooth(0.0, 0.14, shareOf(t));
  const curlAt = (t, z) => riseAt(t) * smooth(0, 1, (frontAt(t) - z) / REACH);
  const crestOf = (t) => 52 * smooth(0.07, 0.19, shareOf(t)) * smooth(0.4, 0.31, shareOf(t));
  // How high the wave lifts the street at a place, as the shader does it
  const swellAt = (t, z) => Math.exp(-(((z - Math.min(frontAt(t) - 34, zAt(t) - 36)) / 19) ** 2)) * crestOf(t);
  const length = long * SPEED + 420;
  const holder = new THREE.Object3D();
  const skin = (settings) => bendWith(new THREE.MeshStandardMaterial(settings), uniforms, false);

  // 1. The road and the pavement, with marks and lines of light
  const floorSkin = new THREE.MeshStandardMaterial({color: 0x26252f, roughness: 0.4, metalness: 0.35});
  floorSkin.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float beat; uniform vec3 line;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        // The same wet asphalt as the road before it rose: grain, patches, joints, cracks, tyre marks, drain covers, worn paint
        float patch_ = soft2(vFlat.xz * vec2(0.5, 0.09) + 9.0);
        float puddle = smoothstep(0.5, 0.68, soft2(vFlat.xz * vec2(0.23, 0.075)) * 0.7 + soft2(vFlat.xz * vec2(0.7, 0.29)) * 0.3);
        diffuseColor.rgb *= 0.34 + patch_ * 0.4 + (soft2(vFlat.xz * 11.0) - 0.5) * 0.36;
        vec2 plot = floor(vec2(vFlat.x / 4.6 + 0.3, vFlat.z / 13.0));
        if (chance2(plot + 4.0) > 0.66) diffuseColor.rgb *= chance2(plot + 2.0) > 0.5 ? 0.6 : 1.5;
        diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.03, 0.1, abs(fract(vFlat.z / 11.0) - 0.5) * 11.0)) * 0.7;
        diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.008, 0.03, abs(torn(vFlat.xz * vec2(0.5, 0.28)) - 0.5))) * 0.6;
        float skid = 1.0 - smoothstep(0.08, 0.16, abs(abs(vFlat.x - sin(vFlat.z * 0.09) * 2.4) - 1.7));
        diffuseColor.rgb *= 1.0 - skid * 0.55 * step(0.45, soft2(vec2(vFlat.z * 0.05, 3.0)));
        vec2 lid = vec2(vFlat.x - (chance2(vec2(floor(vFlat.z / 21.0), 1.0)) - 0.5) * 11.0, (fract(vFlat.z / 21.0) - 0.5) * 21.0);
        float disc = length(lid);
        if (disc < 0.62) diffuseColor.rgb = vec3(0.11, 0.09, 0.08) * (0.5 + step(0.5, fract(disc * 7.0)));
        float mark = (1.0 - smoothstep(0.1, 0.16, abs(abs(vFlat.x) - 2.4))) * step(fract(vFlat.z / 9.0), 0.45);
        mark = max(mark, 1.0 - smoothstep(0.08, 0.14, abs(abs(vFlat.x) - 6.6))) * smoothstep(0.22, 0.6, torn(vFlat.xz * vec2(2.3, 0.8)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.51, 0.44), mark);
        if (abs(vFlat.x) > 9.2) diffuseColor.rgb *= 1.4 * (1.0 - step(0.45, abs(fract(vFlat.z / 1.3) - 0.5)) * 0.4);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.7, 0.45, puddle);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += line * (1.0 - smoothstep(0.06, 0.14, abs(abs(vFlat.x) - 9.2))) * (0.7 + beat * 1.8);
        // The lamps and signs mirrored: long streaks under each, broken by the grain, up the walls of the tube with the road
        float grit = soft2(vFlat.xz * vec2(7.0, 2.2));
        for (int one = 0; one < 3; one++) {
          float cell = floor(vFlat.z / (17.0 + float(one) * 6.0));
          float along = fract(vFlat.z / (17.0 + float(one) * 6.0)) - 0.5;
          float across = (chance2(vec2(cell, float(one))) - 0.5) * 26.0 + (grit - 0.5) * 0.5;
          float streak = exp(-pow((vFlat.x - across) / 0.6, 2.0)) * exp(-along * along * 9.0);
          vec3 ink = one == 0 ? vec3(1.0, 0.55, 0.18) : one == 1 ? line : vec3(0.15, 0.7, 1.0);
          totalEmissiveRadiance += ink * streak * (0.35 + grit) * (0.55 + puddle * 0.9 + beat * 0.25);
        }`);
  };
  floorSkin.customProgramCacheKey = () => "street floor";
  const floorUniforms = {...uniforms};
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, length, 150, Math.round(length / 2)).rotateX(-Math.PI / 2).translate(0, 0, length / 2 - 160),
                               bendWith(floorSkin, floorUniforms, false));
  group.add(floor);

  // 2. The houses of the city, shoulder to shoulder along both sides
  const shared = {...kit.shared, now: {value: 0}, beat: {value: 0}, level: {value: new Float32Array(BANDS)}, sun: {value: 0}, tint: {value: new THREE.Color(0xff2a90)},
                  other: {value: new THREE.Color(0x30d0ff)}, lampColour: {value: new THREE.Color(0xffb060)}};
  const materials = buildHouseMaterials(shared);
  for (const name of Object.keys(materials)) bendWith(materials[name], uniforms, true);
  const houseList = [];
  const gapList = [];
  for (const half of [-1, 1]) {
    for (let z = -150; z < length - 200;) {
      const number = Math.floor(random() * 10);
      const house = kit.houses[number];
      const gap = 1.2 + random() * 2.6;
      houseList.push({house: number, x: half * HINGE, y: 0, z: z + house.wide / 2, turn: -half * Math.PI / 2, scale: 0.92, seed: random(), band: random(), from: 0});
      z += house.wide * 0.92 + gap;
      gapList.push({half, z: z - gap / 2, gap});
    }
  }
  const houses = placeHouses(houseList, kit.houses, materials);
  group.add(houses);

  // Light that falls in through the gaps between the fronts
  const shafts = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 10, 8).rotateY(Math.PI / 2), bendWith(new THREE.MeshStandardMaterial({color: 0x000000, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), uniforms, false), gapList.length);
  shafts.material.side = THREE.DoubleSide;
  const inner = shafts.material.onBeforeCompile;
  shafts.material.onBeforeCompile = (shader, renderer) => {
    inner(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vShaft;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvShaft = uv;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vShaft;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\nfloat soft_ = sin(vShaft.x * 3.14159) * (1.0 - vShaft.y);\ngl_FragColor = vec4(vec3(1.0, 0.66, 0.42) * soft_ * soft_ * 0.75, 1.0);");
  };
  shafts.material.customProgramCacheKey = () => "street shafts";
  gapList.forEach(({half, z, gap}, index) => {
    holder.position.set(half * (HINGE + 6), 3.4, z);
    holder.scale.set(1, 11, gap * 2.2);
    holder.updateMatrix();
    shafts.setMatrixAt(index, holder.matrix);
  });
  holder.scale.set(1, 1, 1);
  group.add(shafts);

  // 3. Lamps, and cars at the kerb
  const poleShape = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 4, 0], [-0.3, 5.6, 0], [-1.4, 6.1, 0], [-2.2, 5.9, 0]].map((spot) => new THREE.Vector3(...spot))), 24, 0.11, 8, false);
  const headShape = new THREE.BoxGeometry(0.9, 0.16, 0.4, 4, 1, 1).translate(-2.4, 5.86, 0);
  const lampCount = Math.ceil((length - 40) / 17) * 2;
  const poles = new THREE.InstancedMesh(poleShape, skin({color: 0x55586a, metalness: 0.8, roughness: 0.3}), lampCount);
  const bulbs = new THREE.InstancedMesh(headShape, skin({color: 0x000000, emissive: 0xffc070, emissiveIntensity: 4}), lampCount);
  for (let index = 0; index < lampCount; index += 1) {
    const half = index % 2 ? 1 : -1;
    holder.position.set(half * 10.9, 0, -150 + Math.floor(index / 2) * 17);
    holder.rotation.set(0, half < 0 ? Math.PI : 0, 0);
    holder.updateMatrix();
    poles.setMatrixAt(index, holder.matrix);
    bulbs.setMatrixAt(index, holder.matrix);
  }
  group.add(poles, bulbs);
  const carBody = buildLoft([[-2.2, 0.62, 0.7, 0.22, 3, 3], [-1.9, 0.72, 0.9, 0.34, 4, 4], [-0.9, 0.78, 0.94, 0.38, 4, 4], [0.9, 0.74, 0.95, 0.36, 4, 4], [1.9, 0.62, 0.86, 0.26, 3, 3], [2.25, 0.55, 0.6, 0.14, 2, 2]], {round: 40});
  const carCabin = buildLoft([[-1.35, 1.1, 0.7, 0.05, 3, 3], [-0.8, 1.32, 0.78, 0.3, 3, 3], [0.15, 1.34, 0.76, 0.31, 3, 3], [0.95, 1.08, 0.7, 0.05, 3, 3]], {round: 32});
  const wheel = new THREE.CylinderGeometry(0.42, 0.42, 2, 20).rotateZ(Math.PI / 2);
  // Dents: a few places pressed into the body
  const bodySpots = carBody.attributes.position;
  const dentList = Array.from({length: 7}, () => new THREE.Vector3((random() < 0.5 ? -1 : 1) * 0.85, 0.5 + random() * 0.45, (random() - 0.5) * 3.8));
  const dented = new THREE.Vector3();
  for (let index = 0; index < bodySpots.count; index += 1) {
    dented.fromBufferAttribute(bodySpots, index);
    for (const dent of dentList) {
      const press = Math.max(0, 1 - dented.distanceTo(dent) / 0.55);
      dented.x -= Math.sign(dent.x) * press * press * (0.2 + 0.05 * Math.sin(dented.z * 30 + dented.y * 40));
    }
    bodySpots.setXYZ(index, dented.x, dented.y, dented.z);
  }
  carBody.computeVertexNormals();
  const carList = Array.from({length: Math.floor((length - 120) / 21)}, (_, index) => ({x: (index % 2 ? 1 : -1) * 10.1, z: -130 + index * 21 + random() * 8, turn: random() < 0.5 ? 0 : Math.PI, tint: random()}));
  const carPaint = skin({color: 0xffffff, metalness: 0.75, roughness: 0.2});
  const cars = [[carBody, carPaint, 0, 0], [carCabin, skin({color: 0x07080c, metalness: 0.9, roughness: 0.08}), 0, 0], [wheel, skin({color: 0x0a0a0c, roughness: 0.8}), 0.42, -1.4],
                [wheel, null, 0.42, 1.4], [new THREE.BoxGeometry(1.5, 0.1, 0.06, 4, 1, 1), skin({color: 0x000000, emissive: 0xff1a10, emissiveIntensity: 4}), 0.68, -2.22]];
  cars[3][1] = cars[2][1];
  for (const [shape, material, y, along] of cars) {
    const mesh = new THREE.InstancedMesh(shape, material, carList.length);
    carList.forEach(({x, z, turn, tint}, index) => {
      holder.position.set(x, y, z + Math.cos(turn) * along);
      holder.rotation.set(0, turn, 0);
      holder.updateMatrix();
      mesh.setMatrixAt(index, holder.matrix);
      if (material === carPaint) mesh.setColorAt(index, new THREE.Color().setHSL(tint, 0.65, 0.26));
    });
    group.add(mesh);
  }
  group.traverse((part) => { part.frustumCulled = false; });

  // 4. Bricks, shutters and whole cars that tumble through the tube
  const bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.28, 0.3), new THREE.MeshStandardMaterial({color: 0x9a3a22, roughness: 0.75, emissive: 0x3a0a02, emissiveIntensity: 0.6}), BRICKS);
  const shutters = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 1.7, 0.08), new THREE.MeshStandardMaterial({color: 0x2a6a5a, roughness: 0.6, emissive: 0x0a2a22}), 40);
  for (const part of [bricks, shutters]) part.frustumCulled = false;
  const brickList = Array.from({length: BRICKS}, () => ({z: random() * (long * SPEED + 60), angle: random() * Math.PI * 2, far: 0.25 + random() * 0.7, spin: 1 + random() * 5, swirl: (random() - 0.5) * 2, size: 0.5 + random() * random() * 1.6}));
  group.add(bricks, shutters);

  // The large things that wheel round them: cars, lamps, balconies and whole house fronts torn out of the street
  const paintOf = (settings) => new THREE.MeshStandardMaterial(settings);
  const buildCar = (number) => {
    const car = new THREE.Mesh(carBody, paintOf({color: [0x8a1a2a, 0x1a4a8a, 0x1f6a50][number % 3], metalness: 0.75, roughness: 0.2}));
    car.add(new THREE.Mesh(carCabin, paintOf({color: 0x07080c, metalness: 0.9, roughness: 0.08})));
    for (const along of [-1.4, 1.4]) {
      const tyre = new THREE.Mesh(wheel, paintOf({color: 0x0a0a0c, roughness: 0.8}));
      tyre.position.set(0, -0.26, along);
      car.add(tyre);
    }
    // Windows with their posts, and wheels with bright rims and five spokes
    for (const side of [-1, 1]) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 1.75), paintOf({color: 0x0a1622, metalness: 1, roughness: 0.04, emissive: 0x16324a}));
      pane.position.set(side * 0.775, 1.33, -0.2);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.09), car.material);
      post.position.set(side * 0.785, 1.33, -0.25);
      car.add(pane, post);
      for (const along of [-1.4, 1.4]) {
        const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.05, 8, 24).rotateY(Math.PI / 2), paintOf({color: 0xb8bcc6, metalness: 1, roughness: 0.25}));
        rimRing.position.set(side * 1.02, 0.16, along);
        car.add(rimRing);
        for (let spoke = 0; spoke < 5; spoke += 1) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.07), rimRing.material);
          bar.position.set(side * 1.01, 0.16, along);
          bar.rotation.x = (spoke / 5) * Math.PI;
          car.add(bar);
        }
      }
    }
    // Two head lamps and a tail bar, so it reads as a car from any side
    for (const [wide, x, y, z, glow] of [[0.34, -0.45, 0.66, 2.24, 0xfff0d0], [0.34, 0.45, 0.66, 2.24, 0xfff0d0], [1.5, 0, 0.68, -2.22, 0xff1a10]]) {
      const light = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.14, 0.08), paintOf({color: 0x000000, emissive: glow, emissiveIntensity: 4}));
      light.position.set(x, y, z);
      car.add(light);
    }
    return car;
  };
  const buildLamp = () => {
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(poleShape, paintOf({color: 0x8a8ea0, metalness: 0.8, roughness: 0.3}));
    const bulb = new THREE.Mesh(headShape, paintOf({color: 0x000000, emissive: 0xffc070, emissiveIntensity: 5}));
    pole.position.y = bulb.position.y = -3;
    lamp.add(pole, bulb);
    return lamp;
  };
  const stoneSkin = paintOf({color: 0x9a8c74, roughness: 0.85});
  const ironSkin = paintOf({color: 0x3a3a46, metalness: 0.7, roughness: 0.4});
  const roomSkin = paintOf({color: 0x000000, emissive: 0xffb060, emissiveIntensity: 1.4});
  const buildBalcony = () => {
    const balcony = new THREE.Group();
    const part = (wide, high, deep, x, y, z, material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep), material);
      mesh.position.set(x, y, z);
      balcony.add(mesh);
    };
    part(3.2, 0.26, 1.1, 0, 0, 0.45, stoneSkin);
    part(3.6, 3.0, 0.3, 0, 1.2, -0.2, stoneSkin);
    part(1.3, 2.1, 0.06, 0, 1.15, -0.03, roomSkin);
    part(3.2, 0.09, 0.09, 0, 1.05, 0.97, ironSkin);
    for (let bar = 0; bar <= 8; bar += 1) part(0.06, 1.0, 0.06, -1.55 + bar * 0.3875, 0.55, 0.97, ironSkin);
    return balcony;
  };
  const buildFront = (number) => {
    const front = new THREE.Group();
    const scale = 0.34;
    const houses = placeHouses([{house: number, x: 0, y: -kit.houses[number].high * scale / 2, z: 0, turn: 0, scale, seed: random(), band: random(), from: 0}], kit.houses, kit.materials);
    front.add(houses);
    return front;
  };
  const wheelingList = [];
  for (let index = 0; index < 32; index += 1) {
    const sort = index % 4;
    const thing = sort === 0 ? buildCar(index / 4) : sort === 1 ? buildLamp() : sort === 2 ? buildBalcony() : buildFront(index % 8);
    thing.traverse((part) => { part.frustumCulled = false; });
    group.add(thing);
    wheelingList.push({thing, along: (index * 58) / 32, angle: index * 2.4, rate: (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.7), radius: 5.6 + random() * 1.8, spin: 0.4 + random() * 0.8});
  }

  // 5. It bursts into sparks
  const eventList = [];
  const breakAt = from + long * BREAK;
  for (let index = 0; index < 420; index += 1) {
    const angle = random() * Math.PI * 2;
    const z = zAt(breakAt) - 30 + random() * 130;
    eventList.push({t: breakAt + random() * long * 0.1, x: Math.sin(angle) * RADIUS, y: RADIUS - Math.cos(angle) * RADIUS, z, colour: index % 3 === 0 ? "#40d8ff" : index % 3 === 1 ? "#ff3a90" : "#ffb030", count: 26, speed: 17, life: 1.5, size: 0.36});
  }
  const sparks = buildSparks(eventList, random, {drag: 1.4, fall: 6, drift: [0, 0, 8]});
  group.add(sparks);
  // The ground under it all, and low blocks far round the street
  const night = new THREE.Mesh(new THREE.PlaneGeometry(3000, 6000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x0d0818}));
  night.position.y = -3;
  group.add(night);
  const farList = [];
  for (let index = 0; index < 260; index += 1) {
    const half = index % 2 ? 1 : -1;
    farList.push({house: 10 + index % 3, x: half * (48 + random() * 150), y: -3, z: -200 + random() * (length + 200), turn: -half * Math.PI / 2, scale: 0.5 + random() * 0.35, seed: random(), band: random(), from: 0});
  }
  const farHouses = placeHouses(farList, kit.houses, kit.materials);
  farHouses.traverse((part) => { part.frustumCulled = false; });
  group.add(farHouses);

  // 6. The riders: across the street, and up round the tube once it has closed
  const acrossOf = (number, t) => {
    const u = shareOf(t);
    const inside = smooth(0.4, 0.52, u) * smooth(BREAK, BREAK - 0.14, u);
    return (number - 1) * 3.2 + Math.sin((t - from) * 1.5 + number * 0.55) * 6.5 * inside;
  };
  const lagOf = (number) => [3.4, 0, 6.6][number];
  const turn = new THREE.Quaternion();
  const AHEAD = new THREE.Vector3(0, 0, 1);
  const pose = (number, t, state) => {
    const z = zAt(t) - lagOf(number);
    const x = acrossOf(number, t);
    const curl = curlAt(t, z);
    const angle = (x * curl) / RADIUS;
    const lift = swellAt(t, z);
    if (curl > 0.0005) state.spot.set(Math.sin(angle) * (RADIUS / curl - lift), RADIUS / curl - Math.cos(angle) * (RADIUS / curl - lift), z);
    else state.spot.set(x, lift, z);
    state.spot.x += ORIGIN;
    const slope = (acrossOf(number, t + 0.05) - acrossOf(number, t - 0.05)) / 0.1;
    state.quaternion.setFromAxisAngle(AHEAD, angle);
    state.quaternion.multiply(turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(slope, SPEED)));
    state.quaternion.multiply(turn.setFromAxisAngle(AHEAD, clamp(-slope * 0.045, -0.6, 0.6)));
    state.way = z;
    state.bend = 0;
    state.power = 1;
    state.dive = beatPower(t) * 0.02;
    state.squat = beatPower(t - 0.08) * 0.035;
    state.pose = {shift: clamp(slope * 0.09, -1, 1), tuck: 0.85, look: clamp(slope * 0.06, -0.6, 0.6)};
  };

  const beats = pulseList.filter((pulse) => pulse.t >= from && pulse.t < to).map((pulse) => pulse.t);
  const snap = (share) => beats.reduce((best, beat) => (Math.abs(beat - (from + long * share)) < Math.abs(best - (from + long * share)) ? beat : best), from + long * share);
  const cuts = [[from, "rear"], [snap(0.17), "outside"], [snap(0.3), "over"], [snap(0.43), "tube"], [snap(0.56), "facing"], [snap(0.67), "wall"], [snap(0.77), "deep"], [snap(BREAK - 0.02), "burst"]];

  // A lens held to one rider, in his own measure: over him, to his side and before him, looking at a point over and ahead of him
  const besideOf = ({state: {spot, quaternion}}, over, side, ahead, lookOver, lookAhead, {eye, look, up}) => {
    up.set(0, 1, 0).applyQuaternion(quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion);
    eye.copy(spot).addScaledVector(up, over).addScaledVector(right, side);
    eye.z += ahead;
    look.copy(spot).addScaledVector(up, lookOver);
    look.z += lookAhead;
  };

  const camera = (t, {eye, look, up, riders}) => {
    const [start, name] = cuts.findLast(([at]) => at <= t) ?? cuts[0];
    const since = t - start;
    const z = zAt(t);
    up.set(0, 1, 0);
    let fov = 62;
    let roll = 0;
    if (name === "rear") {
      // Before them, looking back: the street stands up behind
      eye.set(ORIGIN + 3.6 - since, 0.8 + since * 0.4, z + 7);
      look.set(ORIGIN, 6 + since * 3, z - 24);
      fov = isTall ? 66 : 72;
      roll = -0.08;
    } else if (name === "outside") {
      // Far to the side and a little ahead: the wave as high as the towers, the riders under it
      eye.set(ORIGIN + 66 - since * 4, 12 + since, z + 26);
      look.set(ORIGIN, 22, z - 22);
      fov = isTall ? 68 : 58;
    } else if (name === "over") {
      // Low before them, looking back and up: the wave hangs over their heads
      eye.set(ORIGIN - 2.4, 0.9 + swellAt(t, z + 6), z + 6 - since * 0.8);
      look.set(ORIGIN, 9, z - 22);
      fov = 80;
      roll = 0.12;
    } else if (name === "tube") {
      // Close behind the middle rider, the tube turning round them
      besideOf(riders[1], 1.15, 0.9 - since * 0.3, -3.2 + since * 0.4, 0.7, 2.5, {eye, look, up});
      fov = 62;
      roll = since * 0.3 - 0.2;
    } else if (name === "facing") {
      // Close before the first rider, looking back over him
      besideOf(riders[0], 1.0, -1.1 + since * 0.5, 2.9 - since * 0.3, 0.9, -1.0, {eye, look, up});
      fov = 60;
      roll = -since * 0.2;
    } else if (name === "wall") {
      // Beside the middle rider, wherever on the wall he is, on his side toward the middle of the road: on the other side stand the parked cars
      const inward = acrossOf(1, start) > 0 ? -1 : 1;
      besideOf(riders[1], 1.0, 2.3 * inward, 1.6 - since, 0.7, 0, {eye, look, up});
      // He leans into the bend and the lens with him: it stays at least 0.8 above the road of the closed tube
      const outward = Math.hypot(eye.x - ORIGIN, eye.y - RADIUS);
      const held = Math.min(1, (RADIUS - 0.8) / outward);
      eye.set(ORIGIN + (eye.x - ORIGIN) * held, RADIUS + (eye.y - RADIUS) * held, eye.z);
      fov = 56;
    } else if (name === "deep") {
      // High behind the last rider, close
      besideOf(riders[2], 2.0, -1.0, -2.9 + since * 0.5, 0.4, 2.0, {eye, look, up});
      fov = 64;
      roll = -0.3;
    } else {
      eye.set(ORIGIN + 3 + since * 3, 3 + since * 2, z + 13);
      look.set(ORIGIN, 7, z - 6);
      fov = 70;
    }
    return {fov, roll};
  };

  return {
    group, mood: MOOD, pose, camera,
    keyWay: new THREE.Vector3(-6, 14, 10),
    shake: (t) => beatPower(t) * 0.08 + 0.4 * Math.exp(-Math.abs(t - breakAt) * 4),
    flash: (t) => (t >= breakAt ? 0.4 * Math.exp(-(t - breakAt) * 3) : 0),
    draw(t, now, {beat, level, camera: lens}) {
      uniforms.front.value = frontAt(t);
      uniforms.rise.value = riseAt(t);
      uniforms.crest.value = crestOf(t);
      uniforms.crestAt.value = Math.min(frontAt(t) - 34, zAt(t) - 36);
      uniforms.beat.value = beat;
      uniforms.gone.value = smooth(BREAK, 1.02, shareOf(t));
      shared.now.value = t;
      shared.beat.value = beat;
      shared.level.value.set(level);
      sparks.show(t);
      const isNear = (x, y, z) => Math.abs(z - lens.position.z) < 3.5 && Math.hypot(x + ORIGIN - lens.position.x, y - lens.position.y) < 3;
      const tumble = (brick, index, mesh, size) => {
        const z = brick.z - 20 + Math.sin(t + index) * 2;
        const curl = curlAt(t, z);
        const angle = brick.angle + t * brick.swirl;
        holder.position.set(Math.sin(angle) * RADIUS * brick.far, RADIUS - Math.cos(angle) * RADIUS * brick.far, z);
        holder.rotation.set(t * brick.spin * size.spin, t * brick.spin * 0.7 * size.spin, index);
        holder.scale.setScalar(curl > 0.55 && !isNear(holder.position.x, holder.position.y, z) ? brick.size * smooth(0.55, 0.85, curl) : 0);
        holder.updateMatrix();
        mesh.setMatrixAt(index % mesh.count, holder.matrix);
      };
      brickList.forEach((brick, index) => tumble(brick, index, bricks, {spin: 1}));
      brickList.slice(0, shutters.count).forEach((brick, index) => tumble({...brick, z: brick.z + 9, angle: brick.angle + 2, spin: brick.spin * 0.5}, index, shutters, {spin: 1}));
      bricks.instanceMatrix.needsUpdate = shutters.instanceMatrix.needsUpdate = true;
      for (const {thing, along, angle, rate, radius, spin} of wheelingList) {
        // Each stays near the riders: it drifts back past them and comes again from ahead. Low in the tube it swings in, over their heads.
        const z = zAt(t) - 16 + ((((along - t * 11) % 58) + 58) % 58);
        const turned = angle + t * rate;
        const reach = mix(radius, 3.2, smooth(0.0, 0.7, Math.cos(turned)));
        thing.position.set(Math.sin(turned) * reach, RADIUS - Math.cos(turned) * reach, z);
        thing.rotation.set(Math.sin(t * spin + angle) * 0.5, Math.sin(t * spin * 0.7 + angle) * 0.6, turned);
        thing.visible = curlAt(t, z) > 0.75 && !isNear(thing.position.x, thing.position.y, z) && shareOf(t) < BREAK;
      }
    },
  };
}
