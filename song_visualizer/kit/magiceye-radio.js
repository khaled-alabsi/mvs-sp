// Inside the radio: a walnut case on a zinc floor, a city of tubes with orange fire, coils of copper, wax paper condensers, the turning plates,
// wires, a spider's web, dust. A front row of sixteen tubes is an equalizer whose fire rises band by band.
import * as THREE from "three";
import {buildGlass, buildGlow, buildPipe, buildPoints, lathe, mesh, NOISE_GLSL, TAU} from "./magiceye-common.js";
import {buildRandom} from "./song.js";

const fireMaterial = () => new THREE.ShaderMaterial({
  uniforms: {uHigh: {value: 0.3}, uTime: {value: 0}, uWhite: {value: 0}, uSeed: {value: 0}, uPower: {value: 1}},
  vertexShader: "varying vec3 vPlace; varying vec3 vNormal_, vView; void main() { vPlace = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vNormal_ = normalMatrix * normal; vView = -v.xyz; gl_Position = projectionMatrix * v; }",
  fragmentShader: `uniform float uHigh, uTime, uWhite, uSeed, uPower; varying vec3 vPlace; varying vec3 vNormal_, vView; ${NOISE_GLSL}
    void main() {
      float y = vPlace.y;
      float flow = cloud3(vec3(vPlace.x * 7.0 + uSeed, y * 4.0 - uTime * 3.4, vPlace.z * 7.0));
      float top = uHigh * (0.72 + 0.55 * flow);
      float body = smoothstep(top, top * 0.45, y) * smoothstep(0.0, 0.08, y);
      float middle = pow(clamp(abs(dot(normalize(vNormal_), normalize(vView))), 0.0, 1.0), 1.5);
      float tongue = smoothstep(0.28, 0.68, flow + (1.0 - y / max(top, 0.01)) * 0.35);
      vec3 colour = mix(vec3(1.0, 0.2, 0.015), vec3(1.0, 0.66, 0.18), smoothstep(top, 0.0, y));
      colour = mix(colour, vec3(1.0, 0.95, 0.85), uWhite);
      gl_FragColor = vec4(colour * body * middle * tongue * (0.75 + uWhite * 0.8) * uPower, 1.0);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});

// A radio tube of height about 2.6 at size 1, standing on y = 0. `shape` 0 is a straight one with a dome, 1 a waisted one, 2 a small thin one
export function buildTubeMaker(materials) {
  const {bakelite, steel, darkSteel, brass} = materials;
  const anode = new THREE.MeshStandardMaterial({color: 0x5c5650, metalness: 0.7, roughness: 0.52, emissive: 0x3a0d00, emissiveIntensity: 0.9});
  const glow = new THREE.MeshBasicMaterial({color: 0xffa040});
  const mica = new THREE.MeshStandardMaterial({color: 0xd8c8a0, roughness: 0.35, metalness: 0.4});
  const silver = new THREE.MeshStandardMaterial({color: 0x8a9098, metalness: 1, roughness: 0.34, transparent: true, opacity: 0.6, side: THREE.DoubleSide});
  const glass = buildGlass(0xc8e0d4, 0.65);
  const bulbs = [
    lathe([[0.5, 0.42], [0.56, 0.6], [0.56, 1.95], [0.53, 2.2], [0.42, 2.4], [0.22, 2.52], [0.05, 2.56], [0.045, 2.68], [0, 2.69]]),
    lathe([[0.48, 0.42], [0.66, 0.75], [0.7, 1.05], [0.56, 1.45], [0.43, 1.75], [0.46, 2.05], [0.48, 2.3], [0.38, 2.52], [0.16, 2.64], [0, 2.66]]),
    lathe([[0.34, 0.42], [0.36, 0.6], [0.36, 2.0], [0.3, 2.18], [0.14, 2.3], [0, 2.32]], 32),
  ];
  const bases = [lathe([[0, 0], [0.6, 0], [0.66, 0.06], [0.64, 0.14], [0.58, 0.18], [0.6, 0.42], [0.52, 0.47], [0, 0.47]]),
    lathe([[0, 0], [0.42, 0], [0.46, 0.1], [0.4, 0.42], [0, 0.45]], 32)];
  const plate = new THREE.BoxGeometry(0.42, 1.0, 0.26, 1, 1, 1);
  const rib = new THREE.BoxGeometry(0.05, 1.06, 0.34);
  const disc = new THREE.CylinderGeometry(0.4, 0.4, 0.025, 24);
  const rod = new THREE.CylinderGeometry(0.018, 0.018, 1.6, 6);
  const getter = lathe([[0.53, 1.98], [0.5, 2.18], [0.4, 2.37], [0.2, 2.49], [0, 2.52]], 32);
  const heart = new THREE.CylinderGeometry(0.035, 0.035, 1.08, 8);
  const flame = new THREE.CylinderGeometry(0.34, 0.4, 1.8, 24, 24, true).translate(0, 0.9, 0);

  return (shape = 0) => {
    const tube = new THREE.Group();
    const thin = shape === 2 ? 0.64 : 1;
    tube.add(mesh(bases[shape === 2 ? 1 : 0], bakelite));
    tube.add(mesh(new THREE.TorusGeometry(shape === 2 ? 0.42 : 0.6, 0.035, 8, 40).rotateX(Math.PI / 2), brass, 0, 0.16, 0));
    for (let k = 0; k < 5; k += 1) {
      const angle = k / 5 * TAU;
      const pin = mesh(rod, steel, Math.cos(angle) * 0.25 * thin, 0.9, Math.sin(angle) * 0.25 * thin);
      tube.add(pin);
    }
    for (const side of [-1, 1]) {
      const wall = mesh(plate, anode, side * 0.15 * thin, 1.28, 0);
      wall.scale.set(0.34 * thin, 1, thin);
      tube.add(wall, mesh(rib, darkSteel, side * 0.24 * thin, 1.28, 0));
    }
    tube.add(mesh(heart, glow, 0, 1.28, 0));
    for (const y of [0.7, 1.88]) {
      const sheet = mesh(disc, mica, 0, y, 0);
      sheet.scale.set(thin, 1, thin);
      tube.add(sheet);
    }
    if (shape !== 2) tube.add(mesh(getter, silver));
    tube.add(new THREE.Mesh(bulbs[shape], glass));
    const shine = buildGlow(0xff7a22, shape === 2 ? 1.3 : 2.1, 0.5);
    shine.position.y = 1.25;
    const fire = new THREE.Mesh(flame, fireMaterial());
    fire.position.y = 0.5;
    fire.scale.set(thin, 1, thin);
    fire.material.uniforms.uSeed.value = tube.id * 1.7;
    tube.add(fire, shine);
    tube.fire = (t, high, white = 0, power = 1) => {
      fire.material.uniforms.uTime.value = t;
      fire.material.uniforms.uHigh.value = 0.15 + high * 1.65;
      fire.material.uniforms.uWhite.value = white;
      fire.material.uniforms.uPower.value = power;
      shine.material.opacity = (0.07 + high * 0.26) * power;
      shine.material.color.setRGB(1, 0.42 + white * 0.55, 0.12 + white * 0.8);
    };
    return tube;
  };
}

// A coil of copper wire on a paper former, standing
export function buildCoil(materials, turns = 17, radius = 0.55, high = 1.6) {
  const group = new THREE.Group();
  const pointList = [];
  for (let k = 0; k <= turns * 16; k += 1) {
    const angle = k / 16 * TAU;
    pointList.push(new THREE.Vector3(Math.cos(angle) * radius, 0.2 + (k / (turns * 16)) * high, Math.sin(angle) * radius));
  }
  group.add(buildPipe(pointList, high / turns * 0.36, materials.copper, {segments: turns * 28, sides: 8}));
  group.add(mesh(new THREE.CylinderGeometry(radius * 0.93, radius * 0.93, high + 0.34, 32), materials.paper, 0, 0.2 + high / 2, 0));
  group.add(mesh(new THREE.CylinderGeometry(radius * 1.12, radius * 1.18, 0.14, 32), materials.bakelite, 0, 0.07, 0));
  group.add(mesh(new THREE.TorusGeometry(radius * 0.93, 0.045, 8, 32).rotateX(Math.PI / 2), materials.bakelite, 0, high + 0.37, 0));
  return group;
}

// A condenser of wax paper lying on its side, with brass caps and coloured bands
export function buildCondenser(materials, random) {
  const group = new THREE.Group();
  const long = 0.9 + random() * 0.7, radius = 0.16 + random() * 0.14;
  group.add(mesh(lathe([[0, -long / 2], [radius * 0.7, -long / 2], [radius, -long / 2 + 0.1], [radius * 0.96, 0], [radius, long / 2 - 0.1], [radius * 0.7, long / 2], [0, long / 2]], 24).rotateZ(Math.PI / 2), materials.wax));
  for (const side of [-1, 1]) group.add(mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.6, 0.09, 20).rotateZ(Math.PI / 2), materials.brass, side * (long / 2 + 0.03), 0, 0));
  const bandMaterials = [materials.flex, materials.flexGreen, materials.flexYellow, materials.bakelite];
  for (let k = 0; k < 3; k += 1) group.add(mesh(new THREE.TorusGeometry(radius * 0.99, 0.022, 8, 28).rotateY(Math.PI / 2), bandMaterials[Math.floor(random() * 4)], -long * 0.22 + k * 0.13, 0, 0));
  group.position.y = radius;
  return group;
}

// The turning plates of the tuning condenser: two combs of half moons
export function buildTurning(materials) {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 1.15, 0.12, Math.PI * 0.86);
  shape.lineTo(-0.16, 0);
  shape.absarc(0, 0, 0.16, Math.PI, Math.PI * 2);
  const plate = new THREE.ExtrudeGeometry(shape, {depth: 0.025, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 28});
  const moving = new THREE.Group();
  for (let k = 0; k < 6; k += 1) {
    moving.add(mesh(plate, materials.steel, 0, 0, -0.9 + k * 0.36));
    const still = mesh(plate, materials.brass, 0, 0, -0.72 + k * 0.36);
    still.rotation.z = Math.PI;
    still.scale.set(0.8, 0.8, 1);
    group.add(still);
  }
  moving.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 16).rotateX(Math.PI / 2), materials.brass));
  group.add(moving);
  for (const z of [-1.1, 1.1]) group.add(mesh(new THREE.BoxGeometry(2.5, 0.3, 0.12), materials.brass, 0, -1.2, z), mesh(new THREE.BoxGeometry(0.3, 1.4, 0.12), materials.brass, 0, -0.6, z));
  group.moving = moving;
  return group;
}

// A web of fine threads between points, sagging
export function buildWeb(random, radius = 1.6) {
  const pointList = [];
  const spokes = 13;
  const at = (spoke, ring) => {
    const angle = spoke / spokes * TAU + Math.sin(spoke * 5.1) * 0.14, r = radius * ring * (0.9 + Math.sin(spoke * 3.3) * 0.14);
    return [Math.cos(angle) * r, Math.sin(angle) * r - ring * ring * 0.2, Math.sin(angle * 2) * 0.1 * ring];
  };
  for (let spoke = 0; spoke < spokes; spoke += 1) pointList.push(0, 0, 0, ...at(spoke, 1.15));
  for (let ring = 0.14; ring < 1; ring += 0.085) {
    for (let spoke = 0; spoke < spokes; spoke += 1) {
      const one = at(spoke, ring), two = at(spoke + 1, ring);
      const middle = [(one[0] + two[0]) / 2 * 0.94, (one[1] + two[1]) / 2 * 0.94 - 0.02, (one[2] + two[2]) / 2];
      if (random() < 0.94) pointList.push(...one, ...middle, ...middle, ...two);
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pointList, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({color: 0xffe8c8, transparent: true, opacity: 0.34}));
}

// A moth of soft brown wings, the guest round a tube
export function buildMoth() {
  const moth = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({color: 0x8a6a48, roughness: 1});
  const body = mesh(lathe([[0, -0.24], [0.05, -0.2], [0.09, -0.05], [0.07, 0.05], [0.09, 0.12], [0.06, 0.19], [0, 0.22]], 16).rotateX(Math.PI / 2), fur);
  moth.add(body);
  const paint = (hind) => {
    const shape = new THREE.Shape();
    if (hind) { shape.moveTo(0, 0); shape.bezierCurveTo(0.34, 0.02, 0.42, -0.26, 0.24, -0.34); shape.bezierCurveTo(0.1, -0.38, 0.02, -0.18, 0, 0); }
    else { shape.moveTo(0, 0); shape.bezierCurveTo(0.2, 0.26, 0.6, 0.36, 0.68, 0.22); shape.bezierCurveTo(0.7, 0.04, 0.34, -0.1, 0, 0); }
    const geometry = new THREE.ShapeGeometry(shape, 14).rotateX(Math.PI / 2);
    const colourList = [];
    const spot = geometry.attributes.position;
    for (let k = 0; k < spot.count; k += 1) {
      const r = Math.hypot(spot.getX(k), spot.getZ(k));
      const tone = new THREE.Color(0x4a3222).lerp(new THREE.Color(hind ? 0xe0a860 : 0xc9ae88), 0.5 + 0.5 * Math.sin(r * 22));
      colourList.push(tone.r, tone.g, tone.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colourList, 3));
    return geometry;
  };
  const wingMaterial = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x2a1808});
  const wingList = [-1, 1].map((side) => {
    const wing = new THREE.Group();
    wing.add(mesh(paint(false), wingMaterial, 0, 0.02, 0.04), mesh(paint(true), wingMaterial, 0, 0, 0.0));
    wing.scale.x = side;
    moth.add(wing);
    return wing;
  });
  for (const side of [-1, 1]) moth.add(buildPipe([[side * 0.02, 0.03, 0.2], [side * 0.09, 0.1, 0.32], [side * 0.17, 0.11, 0.4]], 0.008, fur, {segments: 12, sides: 5}));
  moth.flap = (t) => wingList.forEach((wing, number) => { wing.rotation.z = (number ? 1 : -1) * (Math.sin(t * 31) * 0.8 + 0.25); });
  return moth;
}

export function buildInside(materials, makeTube) {
  const random = buildRandom(41);
  const group = new THREE.Group();

  // 1. The floor of zinc with its holes and rivets, the case of walnut, the cloth with its brass bars at the back
  group.add(mesh(new THREE.BoxGeometry(34, 0.3, 26), materials.chassis, 0, -0.15, -4));
  for (let k = 0; k < 90; k += 1) group.add(mesh(new THREE.SphereGeometry(0.07, 10, 6, 0, TAU, 0, Math.PI / 2), materials.steel, (random() - 0.5) * 30, 0, random() * -22 + 7));
  const back = mesh(new THREE.PlaneGeometry(34, 16), materials.cloth, 0, 7, -16);
  group.add(back);
  for (let k = -5; k <= 5; k += 1) group.add(mesh(lathe([[0.001, 0], [0.16, 0.3], [0.09, 7], [0.16, 13.7], [0.001, 14]], 16), materials.brass, k * 3.1, 0, -15.7));
  const ring = mesh(new THREE.TorusGeometry(5.2, 0.34, 20, 96), materials.brass, 0, 6.6, -15.5);
  group.add(ring, mesh(new THREE.TorusGeometry(3.2, 0.14, 12, 80), materials.brass, 0, 6.6, -15.5));
  for (const side of [-1, 1]) {
    const wall = mesh(new THREE.BoxGeometry(1.2, 16, 27), materials.walnut, side * 17, 7, -3.5);
    group.add(wall);
    for (let k = 0; k < 4; k += 1) group.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 16, 24), materials.walnut, side * 16.3, 7, -15 + k * 7));
  }
  const lid = mesh(new THREE.CylinderGeometry(19, 19, 27, 64, 1, true, Math.PI * 0.7, Math.PI * 0.6).rotateX(Math.PI / 2), materials.walnut.clone(), 0, -3.5, -3.5);
  lid.material.side = THREE.BackSide;
  lid.castShadow = false;
  group.add(lid);
  // lamps of the dial seen from behind, high up
  for (const [x, colour] of [[-9, 0xffa040], [0, 0x50ff80], [9, 0xffa040]]) {
    const glow = buildGlow(colour, 4.2, 0.5);
    glow.position.set(x, 11.4, -13);
    group.add(glow);
  }

  // 2. The equalizer: sixteen tubes in a gentle bow
  const rowList = [];
  for (let k = 0; k < 16; k += 1) {
    const tube = makeTube(k % 4 === 3 ? 1 : 0);
    const x = (k - 7.5) * 1.34;
    tube.position.set(x, 0.24, -5.6 - (x * x) * 0.022);
    tube.scale.setScalar(1.05 + 0.1 * Math.sin(k * 2.3));
    group.add(tube, mesh(new THREE.CylinderGeometry(0.72, 0.8, 0.24, 32), materials.brass, x, 0.12, tube.position.z));
    rowList.push(tube);
  }

  // 3. The city behind and beside: tubes, coils, condensers, the turning plates
  const cityList = [];
  const places = [[-12, -10, 1.7, 1], [-8.4, -12, 2.1, 0], [-4.6, -10.5, 1.5, 1], [-1, -12.6, 2.4, 1], [3.2, -10.2, 1.7, 0], [7, -12.4, 2.2, 0], [11, -10, 1.6, 1],
    [-13.6, -4, 1.5, 0], [13.4, -5, 1.8, 1], [-11.4, 0.6, 1.0, 2], [11.8, 0.2, 1.2, 0], [-6.6, -8.2, 1.0, 2], [5.6, -8, 1.1, 2], [9.2, -7.2, 0.9, 2], [-10, -6.6, 1.2, 0], [0.9, -8.4, 0.85, 2],
    [-14.5, 4, 1.3, 1], [14.6, 4.6, 1.2, 0], [-5.2, 3.6, 0.8, 2], [6.4, 3.9, 0.75, 2]];
  for (const [x, z, size, shape] of places) {
    const tube = makeTube(shape);
    tube.position.set(x, 0, z);
    tube.scale.setScalar(size);
    group.add(tube);
    cityList.push(tube);
  }
  const coilList = [[-7.6, -2.4, 17, 0.75, 2.1], [8.2, -2.8, 13, 0.6, 1.7], [-9.6, -13.5, 20, 0.9, 3.6], [9.4, -14, 14, 1.0, 3], [2.2, 2.8, 10, 0.34, 0.9]].map(([x, z, turns, radius, high]) => {
    const coil = buildCoil(materials, turns, radius, high);
    coil.position.set(x, 0, z);
    group.add(coil);
    return coil;
  });
  const turning = buildTurning(materials);
  turning.position.set(-10.6, 1.55, -5);
  turning.rotation.y = 0.55;
  group.add(turning);
  const turningTwo = buildTurning(materials);
  turningTwo.position.set(9.6, 1.55, -4.4);
  turningTwo.rotation.y = -0.5;
  group.add(turningTwo);
  const coatList = [materials.wax, materials.paper, materials.flex, materials.bakelite, materials.flexGreen];
  for (let k = 0; k < 24; k += 1) {
    const one = buildCondenser(materials, random);
    one.children[0].material = coatList[k % 5];
    one.position.x = (random() - 0.5) * 26;
    one.position.z = -3.4 + random() * 9;
    if (Math.abs(one.position.x) < 1.8) one.position.x += 3.6;
    one.rotation.y = random() * 3.2;
    group.add(one);
  }
  // wires of cloth, looping low from part to part
  const flexList = [materials.flex, materials.flexGreen, materials.flexYellow, materials.bakelite, materials.copper];
  for (let k = 0; k < 34; k += 1) {
    const x = (random() - 0.5) * 28, z = -11 + random() * 15, dx = (random() - 0.5) * 7, dz = (random() - 0.5) * 6;
    const high = 0.25 + random() * 1.1;
    group.add(buildPipe([[x, 0, z], [x + dx * 0.2, high, z + dz * 0.2], [x + dx * 0.55, high * 0.45 + 0.08, z + dz * 0.6], [x + dx * 0.85, high * 0.6, z + dz * 0.8], [x + dx, 0, z + dz]], 0.035 + random() * 0.025, flexList[k % 5], {segments: 36, sides: 7}));
  }
  const web = buildWeb(random, 2.6);
  web.position.set(-13.8, 7.4, -13.6);
  group.add(web);
  const webTwo = buildWeb(random, 1.5);
  webTwo.position.set(12.6, 5.4, -8);
  webTwo.rotation.y = -0.5;
  group.add(webTwo);

  // two tubes that stand forward of all, which a tall picture looks past
  for (const [x, z, size, shape] of [[0.9, 1.0, 1.15, 1], [3.1, 3.3, 0.9, 0]]) {
    const tube = makeTube(shape);
    tube.position.set(x, 0, z);
    tube.scale.setScalar(size);
    group.add(tube);
    cityList.push(tube);
  }

  const dust = buildPoints(700);
  const moteList = Array.from({length: 700}, () => [(random() - 0.5) * 30, random() * 9, -14 + random() * 22, random() * 10, 0.02 + random() ** 3 * 0.07]);
  group.add(dust);
  const moth = buildMoth();
  moth.scale.setScalar(1.3);
  group.add(moth);

  // `high(k)`: the fire of the row's tube k; `guest`: whether the moth is here
  group.show = (t, song, now, beat, {white = 0, guest = true, travel = 0} = {}) => {
    const bands = song.bandsAt(t);
    rowList.forEach((tube, k) => {
      let level = 0;
      for (let n = 0; n < 4; n += 1) level = Math.max(level, bands[k * 4 + n]);
      tube.fire(t, Math.min(1, Math.pow(level, 1.25) * 1.1 + 0.06), white);
    });
    cityList.forEach((tube, k) => tube.fire(t, 0.14 + 0.34 * bands[(k * 3) % 40] + 0.14 * beat.hit, white, 0.85));
    turning.moving.rotation.z = Math.sin(travel * 0.45) * 1.4;
    turningTwo.moving.rotation.z = Math.sin(travel * 0.3 + 2) * 1.4;
    coilList.forEach((coil, k) => coil.scale.set(1 + 0.04 * beat.hit * (k % 2), 1 + 0.06 * beat.hit, 1 + 0.04 * beat.hit * (k % 2)));
    moteList.forEach(([x, y, z, phase, size], k) => {
      const glint = 0.16 + 0.2 * Math.sin(t * 1.3 + phase * 3) ** 2 + now.hat * 0.2;
      dust.set(k, x + Math.sin(t * 0.21 + phase) * 0.6, (y + t * 0.07 + Math.sin(t * 0.4 + phase) * 0.3) % 9, z, size, glint, glint * 0.72, glint * 0.42);
    });
    dust.finish();
    moth.visible = guest;
    const round = t * 1.7;
    moth.position.set(2.0 + Math.cos(round) * 1.3, 3.2 + Math.sin(t * 4.1) * 0.25 + Math.sin(t * 1.1) * 0.3, -5.4 + Math.sin(round) * 1.0);
    moth.rotation.set(0.3, Math.atan2(-Math.sin(round) * 1.3, Math.cos(round) * 1.0), 0.15, "YXZ");
    moth.flap(t);
  };
  group.rowList = rowList;
  group.cityList = cityList;
  group.coilList = coilList;
  return group;
}
