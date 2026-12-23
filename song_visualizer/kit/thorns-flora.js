// Roses, petals, the hedge of roses that shows the sound, the thorn vines that race over the snow, and the petals in the air and on the ground.
import * as THREE from "three";
import {buildGather} from "./thorns-body.js";
import {clamp, mix, smooth} from "./song.js";

export const RED = new THREE.Color(0xb00a1c);
export const WHITE = new THREE.Color(0xaeb0c4);
const GOLDEN = 2.399963;

// One petal's point: `v` from its foot to its tip, `u` across, `layer` 0 in the middle of the bloom and 1 outside, `open` 0 a bud and 1 wide open
function petalPoint(u, v, turn, layer, open) {
  const spread = mix(0.1 + layer * 0.34, 0.16 + layer ** 1.3 * 1.02, open);
  const curl = mix(0, layer * layer * 0.42, open) * smooth(0.6, 1, v);
  const radius = 0.05 + spread * Math.sin(v * 1.5) + curl * 0.5 + u * u * 0.05 * layer - (1 - open) * 0.12 * smooth(0.6, 1, v);
  const high = mix(1.05 - layer * 0.12, 1.02 - layer * 0.62, open) * (1 - Math.cos(v * 1.45)) - curl * 0.45 - u * u * 0.08 * v + (1 - layer) * 0.06;
  const wide = (0.3 + layer * 0.55) * Math.sin(Math.PI * (v * 0.8 + 0.1)) ** 0.6;
  const round = turn + (u * wide) / Math.max(radius, 0.2);

  return [Math.cos(round) * radius, high, Math.sin(round) * radius];
}

// A rose of `petals` petals, radius about 1. It carries its bud as a second shape, `aBud`
export function buildRoseShape(petals = 26, across = 6, long = 6) {
  const position = [], bud = [], colour = [], index = [];
  for (let petal = 0; petal < petals; petal += 1) {
    const layer = (petal + 0.5) / petals;
    const turn = petal * GOLDEN;
    const base = position.length / 3;
    for (let j = 0; j <= long; j += 1) for (let i = 0; i <= across; i += 1) {
      const u = (i / across) * 2 - 1;
      const v = (j / long) * (1 - 0.14 * u * u);
      position.push(...petalPoint(u, v, turn, layer, 1));
      bud.push(...petalPoint(u, v, turn, layer, 0.08));
      const shade = (0.16 + 0.84 * v ** 1.4) * (0.8 + 0.2 * ((petal * 7) % 5) / 4) * (1 + (j === long ? 0.5 : 0));
      colour.push(shade, shade, shade);
    }
    for (let j = 0; j < long; j += 1) for (let i = 0; i < across; i += 1) {
      const at = base + j * (across + 1) + i;
      index.push(at, at + across + 1, at + 1, at + 1, at + across + 1, at + across + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.setAttribute("aBud", new THREE.Float32BufferAttribute(bud, 3));

  return geometry;
}

// Velvet of a petal that shines a little from itself; `glow` is shared so it can follow the music
export function buildPetalMaterial(colour, glow = {value: 0.1}) {
  const material = new THREE.MeshStandardMaterial({color: colour, vertexColors: true, roughness: 0.52, metalness: 0, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = glow;
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uGlow;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;");
  };
  material.customProgramCacheKey = () => "petal";

  return material;
}

// One falling petal: a curved leaf of velvet
export function buildPetalShape() {
  const geometry = new THREE.PlaneGeometry(1, 1.15, 4, 4);
  const spot = geometry.attributes.position;
  const colour = [];
  for (let number = 0; number < spot.count; number += 1) {
    const x = spot.getX(number), y = spot.getY(number);
    const along = y / 1.15 + 0.5;
    spot.setXYZ(number, x * (0.35 + 0.75 * Math.sin(Math.PI * clamp(along * 0.75 + 0.2))), y - Math.abs(x) * 0.25 * along, x * x * 0.9 + Math.sin(along * 3) * 0.14);
    const shade = 0.45 + along * 0.55;
    colour.push(shade, shade, shade);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  geometry.computeVertexNormals();

  return geometry;
}

// A bush of the thicket, one unit high: canes that arch out of one root, each with thorns. `tipList` are the cane ends, where roses sit
function buildBushShape(random) {
  const gather = buildGather();
  const tint = (share) => [0.035 + share * 0.03, 0.055 + share * 0.05, 0.035 + share * 0.02];
  const tipList = [];
  const leafSpotList = [];
  for (let cane = 0; cane < 7; cane += 1) {
    const turn = cane * GOLDEN + random() * 0.5;
    const high = cane < 5 ? 0.62 + random() * 0.38 : 0.35 + random() * 0.2;
    const out = 0.25 + random() * 0.5;
    const pointList = Array.from({length: 14}, (_, number) => {
      const share = number / 13;
      const reach = out * share ** 1.5;
      const sway = Math.sin(share * 5 + cane) * 0.07;
      return [Math.cos(turn) * reach - Math.sin(turn) * sway, high * Math.sin(share * 1.75) / Math.sin(1.75), Math.sin(turn) * reach + Math.cos(turn) * sway];
    });
    gather.tube(pointList, (share) => 0.032 * (1 - share * 0.7), 5, tint);
    for (let number = 1; number < 13; number += 1) {
      gather.thorn(pointList[number], [random() - 0.5, random() - 0.4, random() - 0.5], [0, -1, 0], 0.07, 0.014, (share) => (share ? [0.3, 0.2, 0.2] : tint(0.5)));
    }
    if (cane < 5) tipList.push(pointList[13]);
    for (let number = 2; number < 13; number += 1) leafSpotList.push(pointList[number]);
  }

  return {shape: gather.finish(), tipList, leafSpotList};
}

// The equalizer: a thicket of rose bushes round the lake. Each bush listens to one frequency; it rises and its roses open with it.
// Red on the side of x below 0, white on the other. The lowest sounds stand at the back.
export function buildHedge(random, {count = 96, radius = 17.6} = {}) {
  const group = new THREE.Group();
  const bush = buildBushShape(random);
  const stems = new THREE.InstancedMesh(bush.shape, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.7, emissive: 0x020604}), count);
  const tipCount = bush.tipList.length;
  const leafCount = 34;
  const leaves = new THREE.InstancedMesh(buildPetalShape(), new THREE.MeshStandardMaterial({color: 0x17301c, roughness: 0.55, side: THREE.DoubleSide, emissive: 0x020603}), count * leafCount);
  // each leaf keeps its place on the bush: a spot on a cane, its turn and size
  const leafList = Array.from({length: leafCount}, () => ({spot: bush.leafSpotList[Math.floor(random() * bush.leafSpotList.length)], turn: [random() * 2 - 1, random() * 6, random() * 2 - 1],
    off: [random() * 0.12 - 0.06, random() * 0.06 - 0.03, random() * 0.12 - 0.06], size: 0.2 + random() * 0.22}));
  const openList = new Float32Array(count * tipCount);
  const shineList = new Float32Array(count * tipCount);
  const roseShape = buildRoseShape(18, 4, 4);
  roseShape.setAttribute("aOpen", new THREE.InstancedBufferAttribute(openList, 1));
  roseShape.setAttribute("aShine", new THREE.InstancedBufferAttribute(shineList, 1));
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aBud; attribute float aOpen, aShine; varying float vShine;")
      .replace("#include <begin_vertex>", "vec3 transformed = mix(aBud, position, aOpen); vShine = aShine;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vShine;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vShine;");
  };
  const roses = new THREE.InstancedMesh(roseShape, material, count * tipCount);
  // every rose has its own size and its own moment of opening
  const bloomList = Array.from({length: count * tipCount}, () => ({size: 0.45 + random() ** 1.6 * 0.9, ahead: random() * 0.55 - 0.2, tilt: [random() - 0.5, random() * 6, random() - 0.5]}));
  const pools =new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; varying vec3 vTint; void main() { vUv = uv; vTint = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; varying vec3 vTint; void main() { float d = clamp(1.0 - length(vUv - 0.5) * 2.0, 0.0, 1.0); gl_FragColor = vec4(vTint * d * d, 1.0); }",
  }), count);
  const spotList = Array.from({length: count}, (_, number) => {
    const turn = ((number + 0.5) / count) * Math.PI * 2;
    const x = Math.sin(turn), z = -Math.cos(turn);
    const share = Math.abs(turn > Math.PI ? turn - Math.PI * 2 : turn) / Math.PI;
    const far = radius + (number % 2) * 1.3 + random() * 0.5;
    return {x: x * far, z: z * far, share, way: [x, z], isRed: x < 0, lean: (random() - 0.5) * 0.18, spin: random() * 6};
  });
  const colour = new THREE.Color();
  spotList.forEach((spot, number) => {
    for (let tip = 0; tip < tipCount; tip += 1) roses.setColorAt(number * tipCount + tip, colour.copy(spot.isRed ? RED : WHITE).multiplyScalar(0.7 + random() * 0.5));
    pools.setColorAt(number, colour.set(0));
  });
  for (const mesh of [stems, leaves, roses, pools]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const place = new THREE.Object3D();
  // `bandAt(share)`: the loudness of a frequency now; `beat` 1 on a beat; `eye`: where the camera is, so the near side stays low
  // `bow`: how far a bush between the lens and the middle gives way, 0 to 1
  // `clear`: a place on the ground that the bushes before it leave open
  const show = (bandAt, beat, eye, grow = 1, bow = 0.84, clear = null) => {
    const farEye = Math.hypot(eye.x, eye.z);
    spotList.forEach((spot, number) => {
      const level = clamp(bandAt(0.02 + spot.share * 0.86) * (1 + spot.share * 0.35)) ** 1.5;
      const between = farEye > radius * 0.7 ? smooth(0.2, 0.75, (spot.way[0] * eye.x + spot.way[1] * eye.z) / farEye) : 0;
      const near = smooth(25, 14, Math.hypot(spot.x - eye.x, spot.z - eye.z));      // nor may one stand right before the lens
      const open = clear ? smooth(8, 4, Math.hypot(spot.x - clear.x, spot.z - clear.z)) : 0;
      const toward = Math.max(between * bow / 0.84, near, open);
      const high = (0.8 + level * 5.2 + beat * 0.45 * level) * grow * (1 - toward * 0.84);
      const wide = (1.4 + level * 0.4) * (1 - toward * 0.7);
      const [cos, sin] = [Math.cos(spot.spin), Math.sin(spot.spin)];
      // a point of the unit bush in the world
      const stand = ([x, y, z]) => place.position.set(spot.x + (x * cos + z * sin) * wide, y * high, spot.z + (z * cos - x * sin) * wide);
      place.position.set(spot.x, 0, spot.z);
      place.rotation.set(0, spot.spin, 0);
      place.scale.set(wide, high, wide);
      place.updateMatrix();
      stems.setMatrixAt(number, place.matrix);
      leafList.forEach((leaf, k) => {
        stand([leaf.spot[0] + leaf.off[0], leaf.spot[1] + leaf.off[1], leaf.spot[2] + leaf.off[2]]);
        place.rotation.set(leaf.turn[0] - 1.1, leaf.turn[1] + spot.spin, leaf.turn[2]);
        place.scale.setScalar(leaf.size * wide * grow);
        place.updateMatrix();
        leaves.setMatrixAt(number * leafCount + k, place.matrix);
      });
      bush.tipList.forEach((tip, k) => {
        const own = number * tipCount + k;
        const bloom = bloomList[own];
        const open = clamp(level * 1.5 + bloom.ahead);
        stand(tip);
        place.rotation.set(spot.way[1] * -0.5 + bloom.tilt[0], bloom.tilt[1], spot.way[0] * 0.5 + bloom.tilt[2]);       // the roses turn their faces to the lake
        place.scale.setScalar(bloom.size * (0.3 + level * 0.46 + open * 0.14 + beat * 0.06) * grow * (1 - toward * 0.7));
        place.updateMatrix();
        roses.setMatrixAt(own, place.matrix);
        openList[own] = open;
        shineList[own] = 0.05 + level * level * (spot.isRed ? 1.5 : 0.24) + beat * level * (spot.isRed ? 0.35 : 0.08);
      });
      place.position.set(spot.x, 0.06 + (number % 2) * 0.02, spot.z);
      place.rotation.set(0, 0, 0);
      place.scale.setScalar(1 + level * 3);
      place.updateMatrix();
      pools.setMatrixAt(number, place.matrix);
      pools.setColorAt(number, colour.copy(spot.isRed ? RED : WHITE).multiplyScalar(level * (spot.isRed ? 0.3 : 0.08) * grow));
    });
    for (const mesh of [stems, leaves, roses, pools]) mesh.instanceMatrix.needsUpdate = true;
    pools.instanceColor.needsUpdate = true;
    roseShape.attributes.aOpen.needsUpdate = true;
    roseShape.attributes.aShine.needsUpdate = true;
  };

  return {group, show};
}

// Thorn vines that shoot over the ice and the snow from the middle on the strong beats. `hitList` holds {t, s}
export function buildRacers(random, hitList, {count = 18} = {}) {
  const group = new THREE.Group();
  const vineList = Array.from({length: count}, (_, number) => {
    const gather = buildGather();
    const tint = () => [0.16, 0.17, 0.22];
    let turn = (number / count) * Math.PI * 2 + (random() - 0.5) * 0.25;
    const pointList = [];
    let [x, z] = [Math.sin(turn) * 3.6, Math.cos(turn) * 3.6];
    const phase = random() * 6;
    for (let step = 0; step < 56; step += 1) {
      turn += (random() - 0.5) * 0.35 + ((number / count) * Math.PI * 2 - turn) * 0.08;
      x += Math.sin(turn) * 0.55;
      z += Math.cos(turn) * 0.55;
      pointList.push([x + Math.cos(turn) * Math.sin(step * 0.9 + phase) * 0.35, 0.16 + Math.abs(Math.sin(step * 0.55 + phase)) * 0.55, z - Math.sin(turn) * Math.sin(step * 0.9 + phase) * 0.35]);
    }
    gather.tube(pointList, (share) => 0.19 * (1 - share * 0.85), 5, tint);
    for (let step = 1; step < 54; step += 1) {
      const share = step / 55;
      gather.thorn(pointList[step], [random() - 0.5, 0.7 + random(), random() - 0.5], [Math.sin(turn), 0, Math.cos(turn)], 0.55 * (1 - share * 0.6), 0.09 * (1 - share * 0.6), (tip) => (tip ? [0.6, 0.64, 0.75] : tint()), share);
    }
    const uniforms = {uHead: {value: 0}, uFade: {value: 0}, uTint: {value: (number % 2 ? RED : new THREE.Color(0xff5a70)).clone()}};
    const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.32, metalness: 0.85});
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aAlong; varying float vAlong;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlong = aAlong;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uHead, uFade; uniform vec3 uTint; varying float vAlong;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif (vAlong > uHead) discard;\ntotalEmissiveRadiance += uTint * (exp(-(uHead - vAlong) * 13.0) * 3.0 + 0.04) * uFade;");
    };
    material.customProgramCacheKey = () => "racer";
    const mesh = new THREE.Mesh(gather.finish(), material);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
    return {mesh, uniforms, born: []};
  });
  let next = 0;
  for (const {t, s} of hitList) {
    const many = s > 0.8 ? 2 : 1;
    for (let number = 0; number < many; number += 1, next += 7) vineList[next % count].born.push(t);
  }
  const show = (t) => {
    for (const vine of vineList) {
      let last = -99;
      for (const born of vine.born) {
        if (born > t) break;
        if (born - last > 1.6) last = born;
      }
      const age = t - last;
      vine.mesh.visible = age < 4.2;
      vine.uniforms.uHead.value = clamp(1 - Math.exp(-age * 3.2)) * (1 - smooth(3.2, 4.2, age));
      vine.uniforms.uFade.value = Math.exp(-age * 0.7);
    }
  };

  return {group, show};
}

// Petals: those thrown by a blow, fluttering down and lying still; those lying on the snow, more with every blow; and a few always adrift
export function buildPetals(random, burstList, {flying = 3200, lying = 4200} = {}) {
  const group = new THREE.Group();
  const shape = buildPetalShape();
  const glow = {value: 0.28};
  const material = buildPetalMaterial(0xffffff, glow);
  const air = new THREE.InstancedMesh(shape, material, flying);
  const floor = new THREE.InstancedMesh(shape, material, lying);
  const colour = new THREE.Color();
  for (const mesh of [air, floor]) {
    mesh.frustumCulled = false;
    mesh.setColorAt(0, colour);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const bursts = burstList.map((burst) => ({...burst, petalList: Array.from({length: burst.count}, () => {
    const turn = random() * Math.PI * 2;
    const up = random() * 2 - 0.7;
    const speed = burst.speed * (0.3 + random() * 0.9);
    const flat = Math.sqrt(Math.max(0, 1 - clamp(up, -1, 1) ** 2));
    return {way: [Math.cos(turn) * flat * speed, up * speed, Math.sin(turn) * flat * speed], fall: 0.9 + random() * 1.5, size: (burst.size ?? 0.42) * (0.6 + random() * 0.8),
            spin: [random() * 6, random() * 6, random() * 6], turnSpeed: 1 + random() * 4, isRed: random() < burst.red};
  })}));
  // The snow is stained only by light and petals: where each petal lies and from when
  const fallen = [];
  for (const burst of bursts) {
    for (let number = 0; number < Math.min(burst.count, 70) && fallen.length < lying; number += 2) {
      const far = Math.abs(random() + random() - 1) * 17;
      const turn = random() * Math.PI * 2;
      fallen.push({t: burst.t + 1 + random() * 4, x: burst.x * 0.4 + Math.cos(turn) * far, z: burst.z * 0.4 + Math.sin(turn) * far, isRed: random() < 0.82});
    }
  }
  while (fallen.length < lying) fallen.push({t: 20 + random() * 150, x: (random() - 0.5) * 40, z: (random() - 0.5) * 30, isRed: random() < 0.8});
  fallen.sort((one, two) => one.t - two.t);
  const place = new THREE.Object3D();
  fallen.forEach((petal, number) => {
    place.position.set(petal.x, 0.09 + random() * 0.08, petal.z);
    place.rotation.set(-Math.PI / 2 + (random() - 0.5) * 0.6, (random() - 0.5) * 0.5, random() * 6);
    place.scale.setScalar(0.3 + random() * 0.3);
    place.updateMatrix();
    floor.setMatrixAt(number, place.matrix);
    floor.setColorAt(number, colour.copy(petal.isRed ? RED : WHITE).multiplyScalar(0.75 + random() * 0.4));
  });
  const drift = Array.from({length: 260}, () => ({x: random() * 60 - 30, y: random() * 26, z: random() * 50 - 25, speed: 0.6 + random() * 1.1, spin: random() * 6, size: 0.25 + random() * 0.3, isRed: random() < 0.6}));

  // `eye`: where the lens is; a petal right before it, or between it and one of `headList`, would hide the picture and is left out
  // `clearTo`: no petal flies nearer to the lens than this
  const show = (t, eye, headList = [], clearTo = 0) => {
    let used = 0;
    const least = Math.max(90, clearTo * clearTo);
    const isBefore = (x, y, z) => headList.some((head) => {
      const [ax, ay, az] = [head.x - eye.x, head.y - eye.y, head.z - eye.z];
      const share = ((x - eye.x) * ax + (y - eye.y) * ay + (z - eye.z) * az) / (ax * ax + ay * ay + az * az);
      return share > 0 && share < 1.08 && Math.hypot(x - eye.x - ax * share, y - eye.y - ay * share, z - eye.z - az * share) < 3.6 * share + 0.4;
    });
    const put = (x, y, z, size, rx, ry, rz, isRed) => {
      if (used >= flying || (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 < least || isBefore(x, y, z)) return;
      place.position.set(x, y, z);
      place.rotation.set(rx, ry, rz);
      place.scale.setScalar(size);
      place.updateMatrix();
      air.setMatrixAt(used, place.matrix);
      air.setColorAt(used, isRed ? RED : WHITE);
      used += 1;
    };
    for (let at = bursts.length - 1; at >= 0; at -= 1) {
      const burst = bursts[at];
      const age = t - burst.t;
      if (age < 0 || age > 7) continue;
      const out = (1 - Math.exp(-age * 2.2)) / 2.2;
      const shrink = smooth(7, 5.5, age);
      for (const petal of burst.petalList) {
        const sway = Math.sin(age * petal.turnSpeed + petal.spin[0]) * 0.35 * smooth(0, 1, age);
        const high = burst.y + petal.way[1] * out - petal.fall * (age - out);
        const isDown = high < 0.12;
        put(burst.x + petal.way[0] * out + sway, isDown ? 0.12 : high, burst.z + petal.way[2] * out + sway * 0.6, petal.size * shrink,
            isDown ? -1.5 : petal.spin[0] + age * petal.turnSpeed, petal.spin[1], isDown ? petal.spin[2] : petal.spin[2] + age * petal.turnSpeed * 0.6, petal.isRed);
      }
    }
    for (const petal of drift) {
      const y = 26 - ((petal.y + t * petal.speed) % 26);
      put(petal.x + Math.sin(t * 0.6 + petal.spin) * 1.8 + ((t * 0.5) % 6), y, petal.z + Math.cos(t * 0.4 + petal.spin) * 1.2, petal.size, t * petal.speed + petal.spin, petal.spin, t * 0.7 + petal.spin, petal.isRed);
    }
    air.count = used;
    air.instanceMatrix.needsUpdate = true;
    air.instanceColor.needsUpdate = true;
    let low = 0, high = fallen.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (fallen[middle].t <= t) low = middle + 1;
      else high = middle;
    }
    floor.count = low;
  };

  return {group, show};
}
