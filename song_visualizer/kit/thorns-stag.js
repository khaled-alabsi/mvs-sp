// A colossal stag: dark muscle woven round with steel thorn vines, long jointed legs, a narrow head with wet glowing eyes, and huge antlers.
// Model units: the stag faces +x, its hooves stand on y = 0, its antlers end near y = 23.
import * as THREE from "three";
import {NOISE_GLSL, addGrain, addSkinWeights, buildField, buildGather, buildSkinShape, vec, walkSkin} from "./thorns-body.js";
import {clamp} from "./song.js";

const BONES = {root: [-4, 9.3], spine: [-1.3, 9.1], chest: [1.6, 9.2], neck1: [3.2, 10], neck2: [4.6, 12.1], head: [5.7, 14.1], tail: [-5.2, 10.1]};
const FRONT = {hip: [2.9, 8.6], knee: [2.35, 6.3], ankle: [2.75, 3.5], fetlock: [2.75, 0.95], tip: [3.1, 0], z: 1.25, bend: -1, parent: "chest"};
const HIND = {hip: [-4.1, 8.8], knee: [-2.9, 6.5], ankle: [-5, 4.2], fetlock: [-4.55, 0.95], tip: [-4.2, 0], z: 1.3, bend: 1, parent: "root"};
const LEGS = [{...FRONT, side: 1, late: 0.25}, {...FRONT, side: -1, late: 0.75}, {...HIND, side: 1, late: 0}, {...HIND, side: -1, late: 0.5}];
const BEAM = [[5.9, 14.8, 0.4], [5.5, 16, 1.3], [4.7, 17.4, 2.4], [4.5, 19, 3.1], [5, 20.5, 3.2], [6.3, 21.5, 2.8]];
const TINE_LIST = [[[5.8, 15.2, 0.65], [7.2, 15.9, 0.95], [8, 17.3, 0.9]], [[5.35, 16.3, 1.5], [6.8, 17.1, 1.95], [7.4, 18.6, 2]], [[4.7, 17.5, 2.45], [5.9, 18.5, 2.75], [6.6, 20, 2.45]],
                   [[4.5, 19, 3.1], [3.3, 20.1, 3.6], [3.1, 21.6, 3.45]], [[5, 20.5, 3.2], [4.8, 21.9, 3.8], [5.3, 23, 3.6]]];
export const EYE = [6.42, 14.28, 0.6];
export const NOSE = [8.6, 12.7, 0];
export const BROW = [6.6, 15, 0];
export const CROWN = [5.5, 19.5, 0];        // the middle of the antlers
export const OUTLINE = [[5.3, 23, 3.7], [5.3, 23, -3.7], [8.1, 17.4, 0], [3, 21.6, 3.5], [3, 21.6, -3.5], [8.7, 12.6, 0], [-6.2, 10, 0], [-5.2, 0, 1.3], [3.2, 0, 1.3], [-5.2, 0, -1.3]];
export const HEAD_OUTLINE = [[5.3, 23, 3.7], [5.3, 23, -3.7], [3, 21.6, 3.5], [3, 21.6, -3.5], [8.1, 17.4, 0], [8.8, 12.4, 0], [5, 12.5, 0]];

const BODY_PARTS = () => {
  const list = [];
  const part = (a, b, ra, rb, wide = 1, blend = 0.5) => list.push({a: [a[0], a[1], a[2] ?? 0], b: [b[0], b[1], b[2] ?? 0], ra, rb, wide, blend});
  part([1.7, 8.7], [2.8, 9.4], 2.05, 1.65, 0.7);
  part([2.3, 7.7], [0.2, 7.9], 1.15, 1, 0.66);
  part([1.6, 9], [-1.1, 9.2], 1.9, 1.4, 0.72);
  part([-1.1, 9.55], [-3, 9.5], 1.25, 1.4, 0.74);
  part([-3.5, 9.2], [-4.5, 9.65], 1.85, 1.35, 0.78);
  part([-5.2, 10.3], [-6.1, 9.5], 0.45, 0.14, 0.7, 0.25);
  part([1.3, 10.2], [2.7, 10.8], 1.05, 0.85, 0.55);
  part([2.8, 9.6], [4.6, 12.1], 1.35, 0.82, 0.64, 0.4);
  part([4.6, 12.1], [5.55, 13.9], 0.82, 0.62, 0.72, 0.3);
  part([3.7, 9.3], [5.7, 13.1], 0.75, 0.36, 0.5, 0.35);
  part([5.6, 14.3], [6.4, 14], 0.78, 0.68, 0.8, 0.3);
  part([6.4, 13.85], [8.3, 12.8], 0.54, 0.3, 0.78, 0.25);
  part([5.9, 13.45], [7.9, 12.55], 0.38, 0.17, 0.66, 0.2);
  part([8.35, 12.76], [8.5, 12.66], 0.32, 0.27, 0.95, 0.15);
  for (const s of [-1, 1]) {
    part([5.45, 14.7, s * 0.6], [4.55, 15.05, s * 1.55], 0.24, 0.34, 1, 0.14);      // an ear: a leaf, wide in the middle and pointed
    part([4.55, 15.05, s * 1.55], [3.65, 15.55, s * 2.3], 0.34, 0.03, 1, 0.1);
    part([6.2, 14.55, s * 0.46], [6.55, 14.4, s * 0.46], 0.2, 0.17, 1, 0.15);
    part([2.4, 9.7, s * 0.95], [3.05, 8.3, s * 1.15], 1.02, 0.85, 0.6, 0.45);
    part([2.9, 8.6, s * 1.2], [2.35, 6.3, s * 1.25], 0.72, 0.4, 0.75, 0.3);
    part([2.35, 6.3, s * 1.25], [2.75, 3.5, s * 1.25], 0.42, 0.21, 0.9, 0.14);
    part([2.75, 3.55, s * 1.25], [2.77, 3.4, s * 1.25], 0.33, 0.3, 0.95, 0.14);
    part([2.75, 3.5, s * 1.25], [2.75, 0.95, s * 1.25], 0.2, 0.18, 0.95, 0.1);
    part([2.75, 1, s * 1.25], [2.76, 0.9, s * 1.25], 0.29, 0.29, 1, 0.12);
    part([2.78, 0.85, s * 1.25], [3.05, 0.32, s * 1.25], 0.2, 0.37, 0.9, 0.08);
    part([-3.8, 9.4, s * 1], [-3, 6.9, s * 1.25], 1.35, 0.7, 0.62, 0.45);
    part([-2.95, 6.6, s * 1.28], [-5, 4.25, s * 1.3], 0.68, 0.26, 0.72, 0.25);
    part([-5.02, 4.25, s * 1.3], [-4.96, 4.05, s * 1.3], 0.36, 0.3, 0.9, 0.15);
    part([-5, 4.2, s * 1.3], [-4.55, 0.95, s * 1.3], 0.23, 0.19, 0.95, 0.1);
    part([-4.55, 1, s * 1.3], [-4.54, 0.9, s * 1.3], 0.29, 0.29, 1, 0.12);
    part([-4.52, 0.85, s * 1.3], [-4.22, 0.32, s * 1.3], 0.2, 0.37, 0.9, 0.08);
  }
  return list;
};

function buildSkeleton() {
  const boneList = [];
  const segmentList = [];
  const addBone = (name, parent, spot, end, radius) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.userData = {spot: new THREE.Vector3(...spot)};
    const above = boneList.find((item) => item.name === parent);
    bone.position.copy(bone.userData.spot);
    if (above) { bone.position.sub(above.userData.spot); above.add(bone); }
    boneList.push(bone);
    segmentList.push({a: spot, b: end, radius});
    return bone;
  };
  const flat = ([x, y], z = 0) => [x, y, z];
  addBone("root", null, flat(BONES.root), flat(BONES.spine), 1.7);
  addBone("spine", "root", flat(BONES.spine), flat(BONES.chest), 1.5);
  addBone("chest", "spine", flat(BONES.chest), flat(BONES.neck1), 1.8);
  addBone("neck1", "chest", flat(BONES.neck1), flat(BONES.neck2), 1.2);
  addBone("neck2", "neck1", flat(BONES.neck2), flat(BONES.head), 0.85);
  addBone("head", "neck2", flat(BONES.head), [8.4, 12.8, 0], 0.7);
  addBone("tail", "root", flat(BONES.tail), [-6.1, 9.5, 0], 0.3);
  LEGS.forEach((leg, number) => {
    const z = leg.z * leg.side;
    addBone(`upper${number}`, leg.parent, flat(leg.hip, z), flat(leg.knee, z), 0.8);
    addBone(`fore${number}`, `upper${number}`, flat(leg.knee, z), flat(leg.ankle, z), 0.4);
    addBone(`cannon${number}`, `fore${number}`, flat(leg.ankle, z), flat(leg.fetlock, z), 0.25);
    addBone(`foot${number}`, `cannon${number}`, flat(leg.fetlock, z), flat(leg.tip, z), 0.3);
  });

  return {boneList, segmentList, boneDict: Object.fromEntries(boneList.map((bone) => [bone.name, bone]))};
}

// The light that runs up the body from the heart: a band at the height `uFront`, and veins that glow all over when it burns
export function buildSurge(tint) {
  return {uFront: {value: -9}, uPower: {value: 0}, uBlaze: {value: 0}, uTime: {value: 0}, uTint: {value: new THREE.Color(tint)},
          uHaze: {value: new THREE.Color()}, uHazeFrom: {value: 60}};       // the far stag takes the colour of the air

}

export function addSurge(material, surge, {veins = 1, band = 1} = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, surge);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRest; uniform float uFront, uPower, uBlaze, uTime, uHazeFrom; uniform vec3 uTint, uHaze;${NOISE_GLSL}`)
      .replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, smoothstep(uHazeFrom - 1.0, uHazeFrom + 20.0, length(vViewPosition)) * 0.66 * (1.0 - uBlaze));")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float vein = 1.0 - smoothstep(0.0, 0.045, abs(noise3(vRest * vec3(1.5, 1.1, 1.9)) - 0.5));
        float rise = vRest.y - uFront + (noise3(vRest * 0.8) - 0.5) * 2.0;
        float wave = exp(-rise * rise * 0.4) * uPower;
        totalEmissiveRadiance += uTint * (vein * ${veins.toFixed(2)} * (0.16 + wave * 2.6) + wave * ${band.toFixed(2)} * 0.45);
        float burn = smoothstep(0.45, 0.8, noise3(vRest * 1.4 - vec3(0.0, uTime * 3.0, 0.0)));
        totalEmissiveRadiance += mix(vec3(0.8, 0.08, 0.01), vec3(1.0, 0.5, 0.1), burn * burn) * uBlaze * (burn * 0.55 + vein * 0.8 * ${veins.toFixed(2)});`);
  };
  material.customProgramCacheKey = () => `surge${veins}${band}`;

  return material;
}

function paintEye(iris, random) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 256});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#050203";
  pen.fillRect(0, 0, 512, 256);
  const [x, y] = [128, 128];      // the sphere's side that faces +z after a turn
  const ring = pen.createRadialGradient(x, y, 8, x, y, 66);
  for (const [at, tint] of [[0, "#1a0500"], [0.35, iris], [0.7, iris], [1, "#050203"]]) ring.addColorStop(at, tint);
  pen.fillStyle = ring;
  pen.beginPath(); pen.arc(x, y, 66, 0, Math.PI * 2); pen.fill();
  for (let number = 0; number < 190; number += 1) {
    const turn = random() * Math.PI * 2;
    const [from, to] = [20 + random() * 14, 40 + random() * 24];
    pen.strokeStyle = random() < 0.5 ? "rgba(0,0,0,0.45)" : "rgba(255,235,200,0.28)";
    pen.lineWidth = 0.6 + random() * 1.6;
    pen.beginPath(); pen.moveTo(x + Math.cos(turn) * from, y + Math.sin(turn) * from); pen.lineTo(x + Math.cos(turn) * to, y + Math.sin(turn) * to); pen.stroke();
  }
  pen.fillStyle = "#010000";
  pen.beginPath(); pen.ellipse(x, y, 34, 19, 0, 0, Math.PI * 2); pen.fill();
  // The other stag, mirrored small in the pupil
  pen.strokeStyle = "rgba(200,225,255,0.85)";
  pen.lineWidth = 1.7;
  for (const s of [-1, 1]) {
    pen.beginPath(); pen.moveTo(x + s * 2, y - 2); pen.quadraticCurveTo(x + s * 14, y - 6, x + s * 12, y - 16);
    pen.moveTo(x + s * 8, y - 6); pen.lineTo(x + s * 5, y - 14); pen.moveTo(x + s * 12, y - 9); pen.lineTo(x + s * 19, y - 14); pen.stroke();
  }
  pen.fillStyle = "rgba(200,225,255,0.85)";
  pen.beginPath(); pen.ellipse(x, y + 3, 4, 7, 0, 0, Math.PI * 2); pen.fill();
  pen.fillStyle = "rgba(255,255,255,0.95)";
  pen.beginPath(); pen.arc(x - 24, y - 26, 7, 0, Math.PI * 2); pen.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// `paint`: {muscle, steel, tip, surge, iris}. `buildRose(size)` gives one rose for the antlers
export function buildStag(random, {muscle, steel, tip, surge, iris, buildRose}) {
  const group = new THREE.Group();
  const {boneList, segmentList, boneDict} = buildSkeleton();
  const field = buildField(BODY_PARTS());
  const bodyShape = addSkinWeights(buildSkinShape(field, [-6.6, -0.2, -2.6], [9.2, 16.6, 2.6], 0.14), segmentList);
  const bodyMaterial = addSurge(new THREE.MeshPhysicalMaterial({color: muscle, roughness: 0.55, metalness: 0.1, clearcoat: 0.45, clearcoatRoughness: 0.35}), surge, {veins: 1, band: 0.35});

  // 1. The vines, woven over the body; fewer and finer on the head, so its shape stays clear
  const gather = buildGather();
  const steelColour = new THREE.Color(steel);
  const tipColour = new THREE.Color(tip);
  const paint = (shine) => () => [steelColour.r * shine, steelColour.g * shine, steelColour.b * shine];
  const spots = bodyShape.attributes.position;
  let made = 0;
  while (made < 430) {
    const place = Math.floor(random() * spots.count);
    const start = [spots.getX(place), spots.getY(place), spots.getZ(place)];
    const isHead = start[0] > 5.2 && start[1] > 12.3;
    const isLow = start[1] < 6;
    if (isHead && random() < 0.55) continue;
    made += 1;
    const {pointList, normalList} = walkSkin(field, start, random, {steps: isHead ? 9 : isLow ? 12 : 20, step: isHead ? 0.2 : isLow ? 0.24 : 0.34, lift: isHead || isLow ? 0.035 : 0.09, wind: isLow ? 1.1 : 0.8});
    const thick = isHead ? 0.045 : isLow ? 0.055 : 0.08 + random() * 0.05;
    const shine = 0.55 + random() * 0.8;
    gather.tube(pointList, (share) => thick * (0.35 + Math.sin(Math.PI * clamp(share * 0.9 + 0.05)) * 0.75), 5, paint(shine));
    for (let number = 1; number < pointList.length - 1; number += isHead ? 4 : 2) {
      const n = normalList[number];
      const way = vec.sub(pointList[number + 1], pointList[number]);
      const side = vec.unit(vec.cross(n, way));
      const out = vec.add(n, vec.scale(side, (random() - 0.5) * 2.2));
      const long = (isHead ? 0.14 : isLow ? 0.18 : 0.3) * (0.6 + random() * 1.1);
      gather.thorn(pointList[number], out, vec.scale(way, -1), long, thick * 0.75, (at) => (at ? [tipColour.r, tipColour.g, tipColour.b] : paint(shine)()));
    }
  }
  // The mane: long thorns down the back of the neck and along the throat
  for (let number = 0; number < 150; number += 1) {
    const share = random();
    const isThroat = random() < 0.45;
    const from = isThroat ? [3.5 + share * 2.1, 8.9 + share * 4.2, (random() - 0.5) * 0.9] : [1.6 + share * 3.8, 11.2 + share * 3.6, (random() - 0.5) * 0.7];
    const out = isThroat ? [0.55, -0.8, (random() - 0.5) * 0.9] : [-0.9, 0.45, (random() - 0.5) * 0.9];
    let p = from;
    for (let again = 0; again < 8; again += 1) p = vec.sub(p, vec.scale(field.slope(p), field.read(...p)));
    gather.thorn(p, out, [-0.3, -1, 0], (isThroat ? 0.75 : 0.62) * (0.6 + random() * 0.8), 0.085, (at) => (at ? [tipColour.r, tipColour.g, tipColour.b] : paint(0.8)()));
  }
  const vineShape = addSkinWeights(gather.finish(), segmentList);
  const vineMaterial = addSurge(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.3, metalness: 0.92}), surge, {veins: 0.05, band: 0.5});

  const skeleton = new THREE.Skeleton(boneList);
  group.add(boneList[0]);
  group.updateMatrixWorld(true);
  for (const [shape, material] of [[bodyShape, bodyMaterial], [vineShape, vineMaterial]]) {
    const mesh = new THREE.SkinnedMesh(shape, material);
    mesh.bind(skeleton);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // 2. The head: antlers, roses, eyes, nostrils and hooves ride on their bones
  const onBone = (name, object) => {
    const holder = new THREE.Group();
    holder.position.copy(boneDict[name].userData.spot).negate();
    holder.add(object);
    boneDict[name].add(holder);
    return object;
  };
  const antlerGather = buildGather();
  const antlerColour = steelColour.clone().lerp(new THREE.Color(0xb09674), 0.72);       // horn, the colour of old bone
  const antlerPaint = (share) => [antlerColour.r * (0.6 + share * 0.6), antlerColour.g * (0.6 + share * 0.6), antlerColour.b * (0.6 + share * 0.6)];
  const roseSpots = [];
  for (const s of [-1, 1]) {
    const curveList = [BEAM, ...TINE_LIST].map((list) => new THREE.CatmullRomCurve3(list.map(([x, y, z]) => new THREE.Vector3(x, y, z * s)), false, "centripetal"));
    curveList.forEach((curve, number) => {
      const pointList = curve.getPoints(number ? 18 : 44).map((spot) => spot.toArray());
      const thick = number ? 0.24 : 0.4;
      antlerGather.tube(pointList, (share) => thick * (1 - share * 0.86) * (1.08 + (share < 0.6 ? 0.07 * Math.sin(share * (number ? 60 : 130)) : 0)), 28,
        (share) => antlerPaint(number ? 0.4 + share * 0.6 : share * 0.5), 0.12, 7);      // ridged and knotted like horn
      // A thorn vine twisted round each branch
      const twist = pointList.map((spot, place) => {
        const share = place / (pointList.length - 1);
        const turn = place * 0.85 + number;
        const radius = thick * (1 - share * 0.86) + 0.04;
        return [spot[0] + Math.cos(turn) * radius, spot[1] + Math.sin(turn) * radius * 0.5, spot[2] + Math.sin(turn) * radius];
      });
      antlerGather.tube(twist, (share) => 0.06 * (1 - share * 0.6), 4, paint(0.7));
      for (let place = 2; place < twist.length - 1; place += 2) {
        antlerGather.thorn(twist[place], vec.sub(twist[place], pointList[place]), [0, 1, 0], 0.22 + random() * 0.2, 0.05, (at) => (at ? [tipColour.r, tipColour.g, tipColour.b] : paint(0.7)()));
      }
      for (const share of number ? [[], [0.45], [], [0.3], [], [0.6]][number] : [0.16, 0.45, 0.72]) roseSpots.push({spot: curve.getPoint(share), s, size: number ? 0.38 : 0.55});
    });
  }
  const hornMaterial = addSurge(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.72, metalness: 0.18}), surge, {veins: 0.12, band: 0.4});
  const antlers = new THREE.Mesh(antlerGather.finish(), addGrain(hornMaterial, {across: 11, along: 3, depth: 0.014, shade: 0.35}));
  antlers.castShadow = true;
  onBone("head", antlers);
  const roseList = roseSpots.map(({spot, s, size}) => {
    const rose = buildRose(size * (0.8 + random() * 0.5));
    rose.position.copy(spot).add(new THREE.Vector3((random() - 0.5) * 0.3, (random() - 0.3) * 0.25, s * 0.22));
    rose.rotation.set(s * (0.7 + random() * 0.6), random() * 6, (random() - 0.5) * 0.9);
    onBone("head", rose);
    return rose;
  });

  const eyeMap = paintEye(iris, random);
  const eyeMaterial = new THREE.MeshPhysicalMaterial({map: eyeMap, emissiveMap: eyeMap, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.04, clearcoat: 1});
  const lidMaterial = new THREE.MeshPhysicalMaterial({color: 0x0a0607, roughness: 0.3, clearcoat: 0.8});
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.23, 40, 28), eyeMaterial);
    eye.position.set(EYE[0], EYE[1], EYE[2] * s);
    eye.rotation.y = s > 0 ? 0.42 : Math.PI - 0.42;      // looks out to the side and a little ahead
    onBone("head", eye);
    for (const [turn, high] of [[0.16, 0.035], [Math.PI - 0.16, -0.05]]) {
      const lid = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.05, 8, 24, Math.PI * 0.94), lidMaterial);
      lid.position.set(EYE[0], EYE[1] + high * 0.5, EYE[2] * s + s * 0.07);
      lid.rotation.set(0, s * 0.42, turn);
      onBone("head", lid);
    }
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), lidMaterial);
    nostril.scale.set(1.2, 0.7, 0.8);
    nostril.position.set(8.62, 12.78, s * 0.19);
    onBone("head", nostril);
  }
  const hoofMaterial = new THREE.MeshPhysicalMaterial({color: 0x0b0809, roughness: 0.22, metalness: 0.4, clearcoat: 1});
  const hoofShape = new THREE.LatheGeometry([[0.001, 0], [0.42, 0.01], [0.36, 0.3], [0.24, 0.55], [0.001, 0.56]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  LEGS.forEach((leg, number) => {
    for (const half of [-1, 1]) {          // a split hoof
      const claw = new THREE.Mesh(hoofShape, hoofMaterial);
      claw.scale.set(1.15, 1.1, 0.55);
      claw.position.set(leg.tip[0] - 0.12, 0, leg.z * leg.side + half * 0.19);
      claw.castShadow = true;
      onBone(`foot${number}`, claw);
    }
  });

  // 3. Posing: the body bones take the angles of the pose, and each leg reaches for its hoof's place
  const turnAbout = ([x, y], angle) => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
  const gap = (from, to) => [to[0] - from[0], to[1] - from[1]];
  const sum = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const angleOf = ([x, y]) => Math.atan2(y, x);

  const hipSpot = new THREE.Vector3(), inverse = new THREE.Matrix4();
  const groupTurn = new THREE.Quaternion(), aboveTurn = new THREE.Quaternion(), rollTurn = new THREE.Quaternion(), planeTurn = new THREE.Quaternion();
  const AHEAD = new THREE.Vector3(1, 0, 0), SIDEWAYS = new THREE.Vector3(0, 0, 1);

  // `target`: [x, y, z, fold]: where this hoof's tip stands in the stag's own space, and how much the leg is drawn up.
  // The leg works in one upright plane; the plane swings out about the hip until the hoof is where it must be, so a planted hoof stays put
  function placeLeg(number, [atX, atY, atZ, fold = 0]) {
    const leg = LEGS[number];
    const isFront = leg.bend < 0;
    const upper = boneDict[`upper${number}`];
    upper.getWorldPosition(hipSpot).applyMatrix4(inverse);
    const [down, out] = [atY - hipSpot.y, atZ - hipSpot.z];
    const roll = clamp(Math.atan2(-out, Math.max(1, -down)), -0.75, 0.75);
    const shoulder = [hipSpot.x, hipSpot.y];
    const footTurn = -fold * (isFront ? 1.3 : 0.9);
    const cannonTurn = -fold * (isFront ? 1.55 : 0.75) + (atX - leg.tip[0]) * 0.09;
    const tip = [atX, hipSpot.y - Math.hypot(down, out)];
    const fetlock = gap(turnAbout(gap(leg.fetlock, leg.tip), footTurn), tip);
    const ankle = gap(turnAbout(gap(leg.ankle, leg.fetlock), cannonTurn), fetlock);
    const long = Math.hypot(...gap(leg.hip, leg.knee));
    const short = Math.hypot(...gap(leg.knee, leg.ankle));
    const reach = gap(shoulder, ankle);
    const far = clamp(Math.hypot(...reach), Math.abs(long - short) + 0.05, long + short - 0.02);
    const open = Math.acos(clamp((long * long + far * far - short * short) / (2 * long * far), -1, 1));
    const upperAngle = angleOf(reach) + leg.bend * open;
    const knee = sum(shoulder, turnAbout([long, 0], upperAngle));
    const upperTurn = upperAngle - angleOf(gap(leg.hip, leg.knee));
    const foreTurn = angleOf(gap(knee, sum(shoulder, turnAbout([far, 0], angleOf(reach))))) - angleOf(gap(leg.knee, leg.ankle));
    upper.parent.getWorldQuaternion(aboveTurn).premultiply(groupTurn);
    upper.quaternion.copy(aboveTurn.invert()).multiply(rollTurn.setFromAxisAngle(AHEAD, roll)).multiply(planeTurn.setFromAxisAngle(SIDEWAYS, upperTurn));
    boneDict[`fore${number}`].rotation.z = foreTurn - upperTurn;
    boneDict[`cannon${number}`].rotation.z = cannonTurn - foreTurn;
    boneDict[`foot${number}`].rotation.z = footTurn - cannonTurn;
  }

  // `pose`: {lift, pitch, arch, neck, nod, yaw, twist (the head rolls), bend (the spine towards a side), lag (the hindquarters trail), tail,
  // feetAt: [[x, y, z, fold] of front right, front left, hind right, hind left], or feet: [{x, y, fold}] counted from their usual places}
  function pose({lift = 0, pitch = 0, arch = 0, neck = 0, nod = 0, yaw = 0, twist = 0, bend = 0, lag = 0, tail = 0, breath = 0, feet, feetAt}) {
    const root = boneDict.root;
    root.position.set(BONES.root[0], BONES.root[1] + lift, 0);
    root.rotation.set(0, lag, pitch);
    boneDict.spine.rotation.set(0, bend * 0.5 - lag, arch);
    boneDict.chest.rotation.set(0, bend * 0.5, -arch * 0.6);
    boneDict.chest.scale.set(1, 1 + breath * 0.025, 1 + breath * 0.05);
    boneDict.neck1.rotation.set(0, yaw * 0.35, neck * 0.6);
    boneDict.neck2.rotation.set(0, yaw * 0.3, neck * 0.4);
    boneDict.head.rotation.set(twist, yaw * 0.35, nod);
    boneDict.tail.rotation.z = tail;
    group.updateMatrixWorld(true);
    inverse.copy(group.matrixWorld).invert();
    group.getWorldQuaternion(groupTurn).invert();
    (feetAt ?? feet.map((foot, number) => [LEGS[number].tip[0] + foot.x, foot.y, LEGS[number].z * LEGS[number].side, foot.fold])).forEach((target, number) => placeLeg(number, target));
    group.updateMatrixWorld(true);
  }

  const boneOf = boneDict.head;
  // Where a point of the head is in the world now
  const headSpot = (point, into = new THREE.Vector3()) => into.set(point[0] - BONES.head[0], point[1] - BONES.head[1], point[2]).applyMatrix4(boneOf.matrixWorld);

  return {group, pose, headSpot, boneDict, roseList, eyeMaterial, field, antlers, onBone};
}

export const LEG_LATE = LEGS.map((leg) => leg.late);
export const HOOVES = LEGS.map((leg) => [leg.tip[0], leg.z * leg.side]);        // where each hoof usually stands: [ahead, to the side]
