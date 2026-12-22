// The superhero: a man of 1.9 units who looks to -z, in a costume of our own: graphite cloth, plates of dark metal with lines of gold light, a mask
// with burning lenses, and a violet cape in two tails. PJ ABSI stands on his chest and on the cape. His origin is between his hips.
import * as THREE from "three";
import {boneNames, buildPart, eyes, joints, pictures} from "./human.js";
import {clamp, mix, smooth} from "./song.js";

export const HIP = joints.hips.y;            // how high the hips are when he stands
export const LANDED_HIP = 0.43;              // and when he kneels after a landing
const CAPE = {wide: 25, long: 34, length: 1.46};
const CAPE_LAG = 0.16;                       // seconds until the cape's end follows what the shoulders do
const CAPE_AT = [0, 0.3, 0.1];               // from the chest's joint
const PARENT = {spine: "hips", chest: "spine", neck: "chest", head: "neck", clav: "chest", shoulder: "clav", arm: "clav", fore: "arm", hand: "fore", thigh: "hips", leg: "hips", shin: "leg", foot: "shin"};
const CLAV_SHARE = 0.2;                      // how much of the arm's turn the collar bone makes

const LETTERS = "900 150px 'Arial Black', 'Helvetica Neue', Impact, sans-serif";
function paintLetters(wide, high, draw) {
  const canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high});
  const pen = canvas.getContext("2d");
  Object.assign(pen, {textAlign: "center", textBaseline: "middle", font: LETTERS});
  draw(pen);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;

  return texture;
}
const writeWide = (pen, text, x, y, wide, high) => {
  pen.save();
  pen.translate(x, y);
  const long = pen.measureText(text).width;
  pen.scale(wide / long, high / 110);
  pen.fillText(text, 0, 6);
  pen.restore();
};

// What every part of the costume shares: its place while he stands (`vRest`), and small forms (`relief`, in units) that bend the light
const RELIEF = `
  varying vec3 vRest, vRestSide; varying float vEdge; uniform float glow, heat; uniform sampler2D chest;
  float chance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float cloud(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(chance(i), chance(i + vec3(1, 0, 0)), f.x), mix(chance(i + vec3(0, 1, 0)), chance(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(chance(i + vec3(0, 0, 1)), chance(i + vec3(1, 0, 1)), f.x), mix(chance(i + vec3(0, 1, 1)), chance(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  vec2 flatPlace() { vec3 a = abs(vRestSide); return a.z > a.x && a.z > a.y ? vRest.xy : a.x > a.y ? vRest.zy : vRest.xz; }
  // 1 in the middle of a cell of a honeycomb, 0 at its border
  float comb(vec2 p) {
    const vec2 s = vec2(1.0, 1.7320508);
    vec4 cell = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
    vec4 off = vec4(p - cell.xy * s, p - (cell.zw + 0.5) * s);
    vec2 near = dot(off.xy, off.xy) < dot(off.zw, off.zw) ? off.xy : off.zw;
    near = abs(near);
    return 1.0 - max(dot(near, s * 0.5), near.x) * 2.0;
  }
  float loose() { return length(fwidth(vRest)); }
  vec3 bend(vec3 normal, float high) {
    vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
    float size = dot(dx, r1);
    vec3 slope = sign(size) * (dFdx(high) * r1 + dFdy(high) * r2);
    return normalize(abs(size) * normal - slope + normal * 1e-12);
  }
`;
function buildCloth(live, name, settings, {paint, relief = "0.0", rough = "", metal = "", shine = ""}) {
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, ...settings});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float edge; varying vec3 vRest, vRestSide; varying float vEdge;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position; vRestSide = normal; vEdge = edge;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${RELIEF}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${paint}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${rough}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${metal}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\nnormal = bend(normal, ${relief});`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${shine}`);
  };
  material.customProgramCacheKey = () => `hero: ${name}`;

  return material;
}

function buildMaterials(live) {
  const near = "smoothstep(0.0022, 0.0006, loose())";                  // the finest forms only where the camera is close enough to see them
  return {
    suit: buildCloth(live, "suit", {roughness: 0.6, metalness: 0.05, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.16, 0.2, 0.3)}, {
      paint: `float cell = comb(flatPlace() * 170.0), seam = smoothstep(0.0, 0.25, cell);
        diffuseColor.rgb = vec3(0.034, 0.039, 0.052) * mix(1.0, 0.55 + 0.6 * seam, ${near});`,
      relief: `smoothstep(0.0, 0.35, comb(flatPlace() * 170.0)) * 0.0009 * ${near}`,
    }),
    armour: buildCloth(live, "armour", {roughness: 0.34, metalness: 0.88, clearcoat: 0.55, clearcoatRoughness: 0.22}, {
      paint: `float worn = cloud(vRest * 90.0) * 0.6 + cloud(vRest * 260.0) * 0.4;
        float rim = smoothstep(0.0015, 0.0, abs(vEdge - 0.0062)) * smoothstep(0.35, 0.7, cloud(vRest * 55.0));
        float scratch = smoothstep(0.93, 1.0, cloud(vec3(vRest.x * 40.0 + vRest.y * 300.0, vRest.y * 24.0, vRest.z * 300.0)));
        diffuseColor.rgb = mix(vec3(0.115, 0.13, 0.17) * (0.8 + 0.4 * worn), vec3(0.62, 0.64, 0.68), clamp(rim * 0.8 + scratch * 0.35, 0.0, 1.0));`,
      rough: "roughnessFactor = clamp(roughnessFactor + (cloud(vRest * 38.0) - 0.5) * 0.24, 0.12, 0.8);",
      relief: `-smoothstep(0.0022, 0.0008, abs(vEdge - 0.0145)) * 0.0012 + cloud(vRest * 700.0) * 0.00006 * ${near}`,
      shine: `float line = smoothstep(0.0016 + loose() * 0.6, 0.0006, abs(vEdge - 0.0145));
        vec2 at = vec2(-vRest.x / 0.25 + 0.5, (vRest.y - 1.432) / 0.062);
        float letter = vRestSide.z < 0.0 && all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(1.0))) && vRest.y > 1.3 ? texture2D(chest, at).r : 0.0;
        totalEmissiveRadiance += vec3(1.0, 0.5, 0.1) * (line * 0.8 + letter * 1.5) * glow;`,
    }),
    leather: buildCloth(live, "leather", {roughness: 0.5, metalness: 0.15, clearcoat: 0.25, clearcoatRoughness: 0.5}, {
      paint: "diffuseColor.rgb = vec3(0.014, 0.015, 0.02) * (0.7 + 0.6 * cloud(vRest * 60.0));",
      relief: `cloud(vRest * 420.0) * 0.0006 * ${near}`,
    }),
    gold: buildCloth(live, "gold", {roughness: 0.24, metalness: 1, clearcoat: 0.4}, {
      paint: "diffuseColor.rgb = vec3(1.0, 0.6, 0.19) * (0.8 + 0.3 * cloud(vRest * 120.0));",
      rough: "roughnessFactor = clamp(roughnessFactor + (cloud(vRest * 70.0) - 0.5) * 0.3, 0.1, 0.8);",
      shine: "totalEmissiveRadiance += vec3(1.0, 0.45, 0.08) * 0.16 * glow;",
    }),
    skin: buildCloth(live, "skin", {map: pictures.skin, roughness: 0.52, metalness: 0, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0.5, 0.16, 0.1), specularIntensity: 0.6}, {
      paint: `diffuseColor.rgb *= vec3(0.8, 0.74, 0.7);
        float ax = abs(vRest.x);
        float beard = smoothstep(1.735, 1.70, vRest.y - max(0.0, ax - 0.03) * 0.75) * smoothstep(1.64, 1.67, vRest.y) * smoothstep(0.02, -0.06, vRest.z);
        diffuseColor.rgb *= 1.0 - beard * (0.3 + 0.35 * cloud(vRest * 1500.0));`,
      rough: "roughnessFactor = clamp(roughnessFactor + (cloud(vRest * 300.0) - 0.5) * 0.2, 0.2, 0.8);",
      relief: `cloud(vRest * 900.0) * 0.00012 * ${near}`,
      shine: "totalEmissiveRadiance += vec3(1.0, 0.1, 0.02) * heat * 0.5 * exp(-length(vec2(abs(vRest.x) - 0.034, vRest.y - 1.777)) * 60.0) * step(vRest.z, -0.1);",
    }),
    mask: buildCloth(live, "mask", {roughness: 0.3, metalness: 0.7, clearcoat: 0.8, clearcoatRoughness: 0.15}, {
      paint: "diffuseColor.rgb = vec3(0.03, 0.034, 0.046);",
      shine: `totalEmissiveRadiance += vec3(1.0, 0.5, 0.1) * smoothstep(0.0008 + loose() * 0.5, 0.0003, abs(vEdge - 0.003)) * glow * 0.3;
        totalEmissiveRadiance += vec3(1.3, 0.12, 0.03) * heat * exp(-length(vec2(abs(vRest.x) - 0.034, vRest.y - 1.777)) * 75.0);`,
    }),
    lens: buildCloth(live, "lens", {roughness: 0.1, metalness: 0}, {
      paint: "diffuseColor.rgb = vec3(0.6);",
      shine: "totalEmissiveRadiance += mix(vec3(0.85, 0.93, 1.05), vec3(9.0, 1.3, 0.5), heat) * (0.75 + heat);",
    }),
    hair: buildCloth(live, "hair", {map: pictures.hair, roughness: 0.42, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.42, sheen: 0.5, sheenRoughness: 0.35, sheenColor: new THREE.Color(0.2, 0.22, 0.3)}, {
      paint: "diffuseColor.rgb *= 0.55;",
    }),
  };
}

function buildCape(live) {
  const {wide, long} = CAPE;
  const letters = paintLetters(1024, 1024, (pen) => {
    pen.fillStyle = "#fff";
    writeWide(pen, "PJ", 512, 268, 300, 190);
    writeWide(pen, "ABSI", 512, 480, 470, 190);
    pen.strokeStyle = "#fff";
    pen.lineWidth = 9;
    pen.beginPath();
    pen.moveTo(16, 0);
    for (const [x, y] of [[16, 1008], [430, 1008], [512, 632], [594, 1008], [1008, 1008], [1008, 0]]) pen.lineTo(x, y);
    pen.stroke();
  });
  const geometry = new THREE.PlaneGeometry(1, 1, wide - 1, long - 1);
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.62, metalness: 0, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0.32, 0.12, 0.6), side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live, {letters: {value: letters}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = uv;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vAt; uniform float glow; uniform sampler2D letters;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float down = 1.0 - vAt.y;
        if (abs(vAt.x - 0.5) < (down - 0.635) * 0.178) discard;              // the two tails
        bool isOut = gl_FrontFacing;
        float thread = 0.86 + 0.14 * sin(vAt.x * 1400.0) * sin(vAt.y * 1900.0);
        diffuseColor.rgb = (isOut ? mix(vec3(0.085, 0.012, 0.21), vec3(0.03, 0.006, 0.09), down) : vec3(0.05, 0.007, 0.09)) * thread;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float letter = texture2D(letters, vAt).r * (isOut || down > 0.66 || abs(vAt.x - 0.5) > 0.47 ? 1.0 : 0.0);
        totalEmissiveRadiance += vec3(1.0, 0.5, 0.1) * letter * glow * 0.7;`);
  };
  material.customProgramCacheKey = () => "cape of the hero";
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  return mesh;
}

// Every pose: where each part of a limb points while he stands and looks to -z (x to his right, y up, z behind him), and how the body bends
const pair = (dict) => Object.fromEntries(Object.entries(dict).flatMap(([name, [x, y, z]]) => [[`${name}R`, [x, y, z]], [`${name}L`, [-x, y, z]]]));
const STAND = {...pair({arm: [0.45, -0.88, 0.08], fore: [0.2, -0.95, -0.2], leg: [0.12, -1, -0.02], shin: [0.06, -1, 0.06], foot: [0.12, -0.15, -1]}), lean: 0, twist: 0, tilt: 0, up: 0, look: 0};
export const POSES = {
  stand: STAND,
  // one fist ahead, over the head, and the other arm along the body
  fly: {...STAND, armR: [0.12, 1, -0.12], foreR: [-0.05, 1, 0], armL: [-0.42, -0.9, 0.12], foreL: [-0.16, -0.98, -0.1], legR: [0.06, -1, 0.04], legL: [-0.06, -1, -0.12], shinR: [0.03, -1, 0.1], shinL: [-0.03, -0.92, 0.42],
        footR: [0.02, -1, -0.12], footL: [-0.02, -1, 0.05], lean: -0.16, up: 1.15},
  // both fists ahead
  dash: {...STAND, ...pair({arm: [0.2, 1, -0.1], fore: [-0.1, 1, 0.02], leg: [0.05, -1, 0.06], shin: [0.02, -1, 0.14], foot: [0.02, -1, -0.1]}), lean: -0.2, up: 1.2},
  // he stands in the air, his chest out, his fists low
  hover: {...STAND, ...pair({arm: [0.62, -0.76, 0.16], fore: [0.3, -0.88, -0.34]}), legR: [0.1, -0.86, -0.5], legL: [-0.1, -1, 0.06], shinR: [0.02, -0.78, 0.62], shinL: [-0.03, -0.97, 0.22], footR: [0.02, -0.96, -0.1], footL: [-0.02, -0.98, -0.18], lean: -0.14, up: 0.02},
  // his arms thrown back while his eyes burn
  gaze: {...STAND, ...pair({arm: [0.74, -0.6, 0.36], fore: [0.42, -0.86, -0.12], leg: [0.2, -0.96, 0.06], shin: [0.06, -0.92, 0.38], foot: [0.06, -0.96, -0.2]}), lean: 0.08, up: -0.04},
  // something heavy over his head
  lift: {...STAND, ...pair({arm: [0.42, 0.9, -0.12], fore: [0.02, 1, 0.03]}), legR: [0.1, -0.94, -0.3], legL: [-0.1, -1, 0.05], shinR: [0.02, -0.82, 0.56], shinL: [-0.03, -0.97, 0.22], footR: [0.02, -0.96, -0.1], footL: [-0.02, -0.98, -0.18], lean: -0.12, up: 0.3},
  // and thrown away
  throw: {...STAND, ...pair({arm: [0.24, 0.12, -1], fore: [0.02, 0.05, -1]}), legR: [0.1, -0.9, 0.42], legL: [-0.1, -0.9, -0.42], shinR: [0.02, -0.7, 0.7], shinL: [-0.03, -0.97, 0.22], footR: [0.02, -0.96, -0.1], footL: [-0.02, -0.98, -0.18], lean: 0.34, up: 0},
  // one knee and one fist on the ground, the other arm behind him
  land: {...STAND, armR: [0.1, -0.98, -0.18], foreR: [-0.06, -1, -0.02], armL: [-0.72, 0.26, 0.64], foreL: [-0.5, 0.42, 0.76], legR: [0.24, -0.75, 0.55], shinR: [0.08, -0.04, 1], footR: [0.05, -0.55, 0.83],
         legL: [-0.3, 0.3, -0.95], shinL: [-0.02, -1, 0.1], footL: [-0.12, -0.1, -1], lean: 1.5, twist: -0.2, up: 1.15},
};
// A blow with the right arm (half 1) or the left one, while he flies: `reach` 0 is the fist drawn back, 1 the arm straight ahead
const PUNCH_ARM = [[0.72, -0.12, 0.68], [0.12, 0.99, -0.12]];
const PUNCH_FORE = [[0.05, 0.98, -0.2], [-0.04, 1, 0]];

export const blendPose = (from, to, share) => Object.fromEntries(Object.entries(from).map(([name, value]) => [name, typeof value === "number" ? mix(value, to[name], share) : value.map((one, axis) => mix(one, to[name][axis], share))]));
export function readPunch(half, reach) {
  const other = POSES.fly;
  const [own, rest] = half > 0 ? ["R", "L"] : ["L", "R"];
  const turn = ([x, y, z]) => [x * half, y, z];
  const [arm, fore] = [PUNCH_ARM, PUNCH_FORE].map(([low, high]) => turn(low.map((value, axis) => mix(value, high[axis], reach))));

  return {...other, [`arm${own}`]: arm, [`fore${own}`]: fore, [`arm${rest}`]: [-0.5 * half, -0.8, 0.3 - reach * 0.2], [`fore${rest}`]: [-0.1 * half, -0.5 - reach * 0.3, -0.8 + reach * 0.6],
          twist: half * mix(-0.55, 0.45, reach), lean: mix(-0.1, 0.05, reach), up: 1.05};
}

export function buildHero() {
  // 1. The bones
  const chestLetters = paintLetters(1024, 256, (pen) => { pen.fillStyle = "#fff"; writeWide(pen, "PJ ABSI", 512, 128, 960, 190); });
  const live = {glow: {value: 1}, heat: {value: 0}, chest: {value: chestLetters}};
  const boneDict = Object.fromEntries(boneNames.map((name) => [name, Object.assign(new THREE.Bone(), {name})]));
  for (const name of boneNames) {
    boneDict[name].position.copy(joints[name]);
    if (name === "hips") continue;
    const isMiddle = name in PARENT;
    const base = isMiddle ? PARENT[name] : PARENT[name.slice(0, -1)];
    const parent = isMiddle || ["hips", "chest"].includes(base) ? base : base + name.at(-1);
    boneDict[name].position.sub(joints[parent]);
    boneDict[parent].add(boneDict[name]);
  }

  // 2. The parts that hang on them
  const inner = new THREE.Group();
  inner.position.y = -HIP;
  inner.add(boneDict.hips);
  inner.updateMatrixWorld(true);
  const group = new THREE.Group();
  group.add(inner);
  const skeleton = new THREE.Skeleton(boneNames.map((name) => boneDict[name]), boneNames.map((name) => new THREE.Matrix4().makeTranslation(joints[name].clone().negate())));
  for (const [kind, material] of Object.entries(buildMaterials(live))) {
    const mesh = new THREE.SkinnedMesh(buildPart(kind), material);
    inner.add(mesh);
    mesh.bindMode = THREE.DetachedBindMode;
    mesh.bind(skeleton, new THREE.Matrix4());
    Object.assign(mesh, {castShadow: true, receiveShadow: true, frustumCulled: false});
    mesh.bindMode = THREE.AttachedBindMode;
  }
  const cape = buildCape(live);

  // 3. A limb turns by the shortest way from where it points to where it shall point, so no joint is wrung
  const [want, have] = [new THREE.Vector3(), new THREE.Vector3()];
  const step = new THREE.Quaternion();
  const findTurn = (parentTurn, rest, aim) => {
    have.copy(rest).applyQuaternion(parentTurn);
    want.set(...aim).normalize();
    return step.setFromUnitVectors(have, want).clone().multiply(parentTurn);
  };
  const setTurn = (name, parentTurn, whole) => boneDict[name].quaternion.copy(parentTurn).invert().multiply(whole);
  const straight = new THREE.Quaternion();
  const bent = new THREE.Quaternion();
  const restOf = (from, to) => joints[to].clone().sub(joints[from]).normalize();
  const restLimbs = Object.fromEntries(["R", "L"].map((half) => [half, {arm: restOf(`arm${half}`, `fore${half}`), fore: restOf(`fore${half}`, `hand${half}`), leg: restOf(`leg${half}`, `shin${half}`),
                                                                        shin: restOf(`shin${half}`, `foot${half}`), foot: new THREE.Vector3(0, -0.12, -1).normalize()}]));
  const eyeDict = Object.fromEntries(Object.entries(eyes).map(([half, place]) => [half, new THREE.Vector3(...place).sub(joints.head)]));

  const spots = cape.geometry.attributes.position;
  const [spot, down, across, back, side, wind] = Array.from({length: 6}, () => new THREE.Vector3());
  const bodyTurn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const home = new THREE.Matrix4();

  return {
    group, cape,
    pose({armR, foreR, armL, foreL, legR, shinR, footR, legL, shinL, footL, lean, twist, tilt, up, look}) {
      boneDict.spine.rotation.set(-lean * 0.5, -twist * 0.4, tilt * 0.5);
      boneDict.chest.rotation.set(-lean * 0.5, -twist * 0.6, tilt * 0.5);
      boneDict.neck.rotation.set(up * 0.42, -look * 0.35, 0);
      boneDict.head.rotation.set(up * 0.58, -look * 0.65, 0);
      bent.copy(boneDict.spine.quaternion).multiply(boneDict.chest.quaternion);
      for (const [half, arm, fore, leg, shin, foot] of [["R", armR, foreR, legR, shinR, footR], ["L", armL, foreL, legL, shinL, footL]]) {
        const rest = restLimbs[half];
        // The collar bone and the shoulder follow the arm a part of its way
        const armTurn = findTurn(bent, rest.arm, arm);
        const clavTurn = bent.clone().slerp(armTurn, CLAV_SHARE);
        setTurn(`clav${half}`, bent, clavTurn);
        setTurn(`shoulder${half}`, clavTurn, bent.clone().slerp(armTurn, 0.55));
        setTurn(`arm${half}`, clavTurn, armTurn);
        const foreTurn = findTurn(armTurn, rest.fore, fore);
        setTurn(`fore${half}`, armTurn, foreTurn);
        const legTurn = findTurn(straight, rest.leg, leg);
        setTurn(`leg${half}`, straight, legTurn);
        setTurn(`thigh${half}`, straight, straight.clone().slerp(legTurn, 0.5));
        const shinTurn = findTurn(legTurn, rest.shin, shin);
        setTurn(`shin${half}`, legTurn, shinTurn);
        setTurn(`foot${half}`, shinTurn, findTurn(shinTurn, rest.foot, foot));
      }
      group.updateMatrixWorld(true);
    },
    // `glow` is how bright the lines of light are, `heat` how much his eyes burn
    shine(glow, heat) {
      live.glow.value = glow;
      live.heat.value = heat;
    },
    // Where a point is that lies `off` away from a bone's joint
    readPoint: (bone, off, into) => boneDict[bone].localToWorld(into.set(...off)),
    // Where an eye is: 1 the right one, -1 the left one, 0 between them
    readEye(half, into) { return boneDict.head.localToWorld(into.copy(eyeDict.R).setX(eyeDict.R.x * half)); },
    // The cape. `readWind(late, into)` gives the wind he felt `late` seconds ago, in units a second; the cape hangs in the space of his parent
    showCape(t, readWind) {
      const {wide, long, length} = CAPE;
      boneDict.chest.getWorldQuaternion(bodyTurn);
      group.getWorldScale(size);
      back.set(0, 0, 1).applyQuaternion(bodyTurn);
      across.set(1, 0, 0).applyQuaternion(bodyTurn);
      const from = boneDict.chest.localToWorld(spot.set(...CAPE_AT)).clone();
      const stepLong = (length / (long - 1)) * size.x;
      const line = from.clone();
      for (let row = 0; row < long; row += 1) {
        const share = row / (long - 1);
        readWind(share * CAPE_LAG, wind);
        const speed = wind.length();
        down.copy(wind).multiplyScalar(0.16);
        down.y -= 1.5;                                             // its weight
        down.addScaledVector(back, -Math.min(0, down.dot(back)) + down.length() * ((1 - share) * 0.16 + 0.07));        // never through his body
        down.normalize();
        side.crossVectors(down, across).normalize();
        const flutter = share ** 1.1 * (0.05 + clamp(speed / 60) * 0.1);
        const wideNow = mix(0.19, 0.5, smooth(0, 0.8, share)) * size.x;
        for (let place = 0; place < wide; place += 1) {
          const beside = (place / (wide - 1)) * 2 - 1;
          const wave = Math.sin(share * 7 - t * (7 + clamp(speed / 60) * 9) + beside * 1.7) * flutter + Math.sin(share * 12 - t * 17 + beside * 4) * flutter * 0.35;
          const fold = Math.cos(beside * 12.6) * 0.026 * (0.35 + share) - Math.abs(beside) ** 2 * mix(0.055, 0.02, share);
          spot.copy(line).addScaledVector(across, beside * wideNow).addScaledVector(side, (wave + fold) * size.x * -1);
          spots.setXYZ(row * wide + place, spot.x, spot.y, spot.z);
        }
        line.addScaledVector(down, stepLong);
      }
      cape.parent.updateWorldMatrix(true, false);
      home.copy(cape.parent.matrixWorld).invert();
      for (let index = 0; index < spots.count; index += 1) {
        spot.fromBufferAttribute(spots, index).applyMatrix4(home);
        spots.setXYZ(index, spot.x, spot.y, spot.z);
      }
      spots.needsUpdate = true;
      cape.geometry.computeVertexNormals();
    },
  };
}
