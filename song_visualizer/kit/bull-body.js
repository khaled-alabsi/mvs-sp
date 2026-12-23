// The bull himself: a porcelain shell over a skeleton, the gold that fills his cracks, the holes that show the steel ribs and the great heart,
// horns, eyes, hooves and tail. `pose` sets him for one moment; nothing is remembered from the moment before.
import * as THREE from "three";
import {BONES, buildSkinShape} from "./bull-shape.js";

export const HOLES = 6;
export const HEART = new THREE.Vector3(1.7, 8.2, 0);

const NOISE = `
  float bHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  vec3 bHash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float bSoft(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(bHash(i), bHash(i + vec3(1,0,0)), f.x), mix(bHash(i + vec3(0,1,0)), bHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(bHash(i + vec3(0,0,1)), bHash(i + vec3(1,0,1)), f.x), mix(bHash(i + vec3(0,1,1)), bHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  // the plates of the glaze: how far to the nearest seam, a number of this plate, a number of the seam, and the plate's middle
  struct Plate { float edge; float own; float seam; vec3 middle; };
  Plate bPlate(vec3 p) {
    vec3 i = floor(p), f = fract(p), one = vec3(0), two = vec3(0);
    float first = 9.0, second = 9.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 g = vec3(x, y, z), spot = g + 0.12 + bHash3(i + g) * 0.76;
      float d = dot(spot - f, spot - f);
      if (d < first) { second = first; two = one; first = d; one = spot; } else if (d < second) { second = d; two = spot; }
    }
    // the true distance to the plane between the two middles, so a seam keeps one width
    float edge = dot((one + two) * 0.5 - f, normalize(two - one + 1e-5));
    return Plate(edge, bHash(i + one + 3.1), bHash(i * 2.0 + one + two + 7.7), i + one);
  }`;

const GOLD = new THREE.Color(1.0, 0.63, 0.19);

export function buildBullUniforms() {
  return {uNow: {value: 0}, uFill: {value: 0}, uWet: {value: 0}, uNight: {value: 0}, uRim: {value: new THREE.Color(0x99bbff)}, uBeat: {value: 0},
          uHoles: {value: Array.from({length: HOLES}, () => new THREE.Vector4(0, 0, 0, 0))}};
}

// The glaze. Everything is painted in the place a point has when he stands, so cracks and ornament stay on him as he moves
function buildPorcelain(uniforms, {hasCracks = true} = {}) {
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, side: hasCracks ? THREE.DoubleSide : THREE.FrontSide});
  material.defines = {...material.defines, ...(hasCracks ? {HAS_CRACKS: ""} : {})};
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aCrack, aThin; varying vec3 vBind; varying float vCrack, vThin;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position; vCrack = aCrack; vThin = aThin;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uNow, uFill, uWet, uNight, uBeat; uniform vec3 uRim; uniform vec4 uHoles[${HOLES}];
        varying vec3 vBind; varying float vCrack, vThin; ${NOISE}
        float gGold = 0.0, gHot = 0.0, gHigh = 0.0;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vBind;
        float grain = bSoft(p * 2.3);
        vec3 warp = vec3(bSoft(p * 1.4), bSoft(p * 1.4 + 11.0), bSoft(p * 1.4 + 23.0)) - 0.5;
        vec3 fine = vec3(bSoft(p * 5.0), bSoft(p * 5.0 + 5.0), bSoft(p * 5.0 + 9.0)) - 0.5;
        float rimHole = 9.0;
        #ifdef HAS_CRACKS
          Plate chip = bPlate(p * 2.1 + warp * 0.8);
          for (int i = 0; i < ${HOLES}; i++) {
            if (uHoles[i].w <= 0.02) continue;
            float away = length(chip.middle / 2.1 - uHoles[i].xyz) - uHoles[i].w;
            if (away < 0.0) discard;
            rimHole = min(rimHole, length(p - uHoles[i].xyz) - uHoles[i].w);
          }
        #endif
        // warm ivory white, cooler where the glaze lies thick, with a faint craze of fine lines
        vec3 glaze = mix(vec3(0.76, 0.75, 0.74), vec3(0.83, 0.79, 0.72), bSoft(p * 0.5)) * (0.95 + grain * 0.08);
        // our own painted blue: curling stems and leaves on the saddle, rosettes on shoulder, haunch and brow
        float paint = 0.0;
        vec3 q = vec3(p.x, p.y, abs(p.z));
        float wide = max(fwidth(p.x) + fwidth(p.y), 0.012);
        #define STROKE(dist, thick) (1.0 - smoothstep((thick) * 1.5 - wide, (thick) * 1.5 + wide, abs(dist)))
        for (int i = 0; i < 4; i++) {
          vec3 c = i == 0 ? vec3(3.3, 8.9, 2.8) : i == 1 ? vec3(-5.5, 8.7, 2.5) : i == 2 ? vec3(9.6, 10.9, 0.0) : vec3(-0.9, 9.6, 2.5);
          float size = i == 0 ? 1.45 : i == 1 ? 1.6 : i == 2 ? 0.62 : 0.8;
          vec3 d = (q - c) / size;
          float r = length(d.xy) + abs(d.z) * 0.25;
          if (r > 1.35) continue;
          float a = atan(d.y, d.x);
          float petal = r - (0.56 + 0.17 * abs(sin(a * 4.0)));
          paint = max(paint, STROKE(petal * size, 0.04));
          paint = max(paint, STROKE((r - 0.26 - 0.05 * sin(a * 8.0)) * size, 0.03));
          paint = max(paint, step(r, 0.11));
          paint = max(paint, step(abs(r - 0.43), 0.09) * STROKE(sin(a * 16.0 + r * 9.0) * 0.1, 0.022) * 0.75);
          paint = max(paint, STROKE((r - 0.98 - 0.2 * sin(a * 3.0 + r * 5.0)) * size, 0.028) * step(0.1, sin(a * 2.5 + 1.0)));
          paint = max(paint, step(abs(r - 0.92), 0.12) * step(0.82, sin(a * 11.0 + r * 8.0)) * 0.8);
        }
        float saddle = smoothstep(10.1, 10.7, p.y) * smoothstep(-6.5, -5.5, p.x) * smoothstep(6.8, 5.8, p.x);
        if (saddle > 0.0) {
          float stem = q.z - 0.75 - 0.32 * sin(p.x * 2.3);
          float leaf = sin(p.x * 9.2 - q.z * 5.0 * sign(stem));
          paint = max(paint, saddle * max(STROKE(stem, 0.045), step(abs(stem), 0.34) * smoothstep(0.75, 0.9, leaf) * 0.8));
          paint = max(paint, saddle * STROKE(q.z - 0.12, 0.03));
        }
        paint *= 0.8 + grain * 0.2;
        glaze = mix(glaze, vec3(0.012, 0.05, 0.25), min(paint * 1.15, 1.0));
        float gold = 0.0, dark = 0.0, leaf = 0.5, vein = 0.0;
        #ifdef HAS_CRACKS
          float since = uNow - vCrack;
          float open = smoothstep(0.0, 0.18, since);
          vec3 at = p * 0.82 + warp * 0.75 + fine * 0.13;
          float thick = 0.012 + min(uFill, 1.0) * 0.02;
          float soft = fwidth(at.x) + fwidth(at.y) + 0.002;
          if (open > 0.0 || uFill > 0.01) {
            Plate big = bPlate(at);
            float seam = open * step(big.seam, 0.86) * (1.0 - smoothstep(thick - soft, thick + soft, big.edge));
            float line = open * step(big.seam, 0.86) * (1.0 - smoothstep(thick * 2.0, thick * 2.0 + soft, big.edge));
            // gold creeps from the seams over whole plates, one after another
            float creep = (uFill - 0.12 - big.own) * 0.75 + (grain - 0.5) * 0.18;
            float plate = smoothstep(-soft, soft, creep - big.edge);
            gold = max(seam, plate);
            leaf = big.own;
            vein = plate * (1.0 - smoothstep(0.035, 0.035 + soft, big.edge));
            dark = max(line - seam, plate * (1.0 - smoothstep(0.035, 0.06 + soft, big.edge)) * smoothstep(0.02, 0.035, big.edge) * 0.7);
            gHot = seam * exp(-max(since, 0.0) * 1.1);
            gHigh = seam * 0.05 - (1.0 - smoothstep(0.0, 0.06, big.edge)) * plate * 0.02;
          }
          if (since > 0.5) {
            Plate small = bPlate(p * 2.1 + warp * 0.8 + fine * 0.3);
            float hair = step(small.seam, 0.5) * (1.0 - smoothstep(0.012, 0.012 + soft * 2.0, small.edge)) * smoothstep(0.5, 1.6, since);
            gold = max(gold, hair * 0.95);
          }
          if (rimHole < 0.2) { gold = max(gold, 1.0 - smoothstep(0.08, 0.2, rimHole)); }
        #endif
        gGold = gold;
        vec3 goldColour = vec3(${GOLD.r.toFixed(3)}, ${GOLD.g.toFixed(3)}, ${GOLD.b.toFixed(3)}) * (0.8 + bSoft(p * 3.1) * 0.35);
        goldColour *= (1.0 - paint * 0.6) * (0.62 + leaf * 0.6);      // the painting can still be read through the leaf, and every plate has its own tone
        goldColour = mix(goldColour, vec3(1.0, 0.86, 0.52), vein * 0.8);
        diffuseColor.rgb = mix(mix(glaze, vec3(0.04, 0.025, 0.02), dark * (1.0 - gold)), mix(goldColour, vec3(0.13, 0.06, 0.012), dark), gold);
        if (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.025, 0.02, 0.025); gGold = 0.0; gHot = 0.0; }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float speck = smoothstep(0.62, 0.75, bSoft(vBind * 6.0));
        roughnessFactor = mix(mix(0.24, 0.05, uWet * speck), 0.26 + bSoft(vBind * 4.0) * 0.2, gGold);
        if (!gl_FrontFacing) roughnessFactor = 0.6;`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = gGold * 0.95;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          float high = gHigh * 1.0 + bSoft(vBind * 1.7) * 0.012;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          float facing = clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
          vec3 goldGlow = vec3(1.0, 0.52, 0.1);
          totalEmissiveRadiance += goldGlow * (gHot * 1.7 + gGold * (0.03 + uNight * (0.32 + uBeat * 0.25)));
          // light shines into the thin glaze at ears, fold and edges, and along the outline
          totalEmissiveRadiance += (1.0 - gGold) * (vThin * vThin * vec3(0.12, 0.05, 0.025) + uRim * pow(1.0 - facing, 3.0) * 0.2);
          if (!gl_FrontFacing) totalEmissiveRadiance = vec3(0.3, 0.07, 0.01) * (0.15 + uBeat) * smoothstep(4.0, 0.0, length(vBind - vec3(${HEART.x}, ${HEART.y}, 0.0)));
        }`);
  };
  material.customProgramCacheKey = () => (hasCracks ? "bull-glaze" : "bull-horn");

  return material;
}

// A tube that narrows from its foot to its tip
export function buildTaper(spots, radiusAt, {steps = 40, around = 16} = {}) {
  const curve = new THREE.CatmullRomCurve3(spots.map((spot) => new THREE.Vector3(...spot)), false, "centripetal");
  const frames = curve.computeFrenetFrames(steps, false);
  const placeList = [];
  const indexList = [];
  const point = new THREE.Vector3();
  for (let i = 0; i <= steps; i += 1) {
    const share = i / steps;
    const middle = curve.getPointAt(share);
    for (let j = 0; j <= around; j += 1) {
      const turn = (j / around) * Math.PI * 2;
      point.copy(middle).addScaledVector(frames.normals[i], Math.cos(turn) * radiusAt(share)).addScaledVector(frames.binormals[i], Math.sin(turn) * radiusAt(share));
      placeList.push(point.x, point.y, point.z);
    }
  }
  for (let i = 0; i < steps; i += 1) for (let j = 0; j < around; j += 1) {
    const a = i * (around + 1) + j;
    const b = a + around + 1;
    indexList.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  geometry.userData.curve = curve;

  return geometry;
}

// The maker's mark, on the gold ring of one horn
function paintMark() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 128});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#d9a53e";
  pen.fillRect(0, 0, 1024, 128);
  pen.fillStyle = "#14276e";
  pen.fillRect(0, 6, 1024, 8);
  pen.fillRect(0, 114, 1024, 8);
  pen.font = "bold 68px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (const x of [256, 768]) pen.fillText("PJ ABSI", x, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return texture;
}

// The steel heart: a pointed bag of two sides with seams of light, and the pipes that leave it
function buildHeart(uniforms) {
  const shape = new THREE.IcosahedronGeometry(1, 24);
  const spots = shape.attributes.position;
  const spot = new THREE.Vector3();
  for (let index = 0; index < spots.count; index += 1) {
    spot.fromBufferAttribute(spots, index);
    const down = Math.max(0, -spot.y);
    const cleft = Math.exp(-(spot.x * spot.x) * 14) * Math.max(0, spot.y) * 0.35;
    const lobe = 1 + 0.16 * Math.abs(spot.x) * Math.max(0, spot.y + 0.3) - cleft;
    spots.setXYZ(index, spot.x * lobe * (1 - down * down * 0.55) * 1.35 + down * down * 0.45, spot.y * lobe * 1.55, spot.z * lobe * (1 - down * 0.4) * 1.15);
  }
  shape.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({color: 0x6b7686, metalness: 0.9, roughness: 0.32});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBeat = uniforms.uBeat;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uBeat; varying vec3 vSpot; ${NOISE}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        Plate plate = bPlate(vSpot * 2.0 + bSoft(vSpot * 3.0) * 0.5);
        totalEmissiveRadiance += vec3(1.0, 0.24, 0.03) * ((1.0 - smoothstep(0.03, 0.14, plate.edge)) * (1.2 + uBeat * 4.0) + 0.1 + uBeat * 0.3);`);
  };
  material.customProgramCacheKey = () => "bull-heart";
  const heart = new THREE.Group();
  const body = new THREE.Mesh(shape, material);
  heart.add(body);
  const pipe = new THREE.MeshStandardMaterial({color: 0x454d5a, metalness: 0.95, roughness: 0.3});
  for (const [spotList, thick] of [[[[0.1, 1.1, 0], [0.2, 2.1, 0], [-0.7, 2.5, 0], [-1.8, 2.0, 0]], 0.42],
                                   [[[0.6, 1.0, 0.3], [1.0, 1.9, 0.3], [1.9, 2.2, 0.4]], 0.3],
                                   [[[-0.6, 0.9, -0.2], [-1.2, 1.7, -0.5], [-2.1, 1.4, -0.7]], 0.28]]) {
    heart.add(new THREE.Mesh(buildTaper(spotList, (share) => thick * (1 - share * 0.35), {steps: 24, around: 12}), pipe));
  }

  return heart;
}

export function buildBullBody(uniforms) {
  const boneList = BONES.map(([name]) => Object.assign(new THREE.Bone(), {name}));
  const bone = {};
  const rest = {};
  BONES.forEach(([name, parent, x, y, z], number) => {
    bone[name] = boneList[number];
    rest[name] = new THREE.Vector3(x, y, z);
    if (parent) {
      boneList[number].position.copy(rest[name]).sub(rest[parent]);
      bone[parent].add(boneList[number]);
    } else boneList[number].position.copy(rest[name]);
  });
  const group = new THREE.Group();
  const geometry = buildSkinShape();
  geometry.setAttribute("aCrack", new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(1e5), 1));
  const skin = new THREE.SkinnedMesh(geometry, buildPorcelain(uniforms));
  skin.add(bone.root);
  group.add(skin);
  group.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(boneList));
  skin.frustumCulled = false;
  skin.castShadow = true;
  skin.receiveShadow = true;

  // What rides on one bone, given in the standing pose's places
  const carry = (name, mesh, spot = null) => {
    mesh.position.copy(spot ?? new THREE.Vector3()).sub(rest[name]);
    mesh.traverse((part) => { part.castShadow = true; part.receiveShadow = true; });
    bone[name].add(mesh);
    return mesh;
  };
  const plain = (shape) => {
    const count = shape.attributes.position.count;
    shape.setAttribute("aCrack", new THREE.BufferAttribute(new Float32Array(count).fill(1e5), 1));
    shape.setAttribute("aThin", new THREE.BufferAttribute(new Float32Array(count), 1));
    return shape;
  };

  // 1. Horns: ivory porcelain with gold points, forward and up in a long curve
  const horn = buildPorcelain(uniforms, {hasCracks: false});
  const goldMetal = new THREE.MeshStandardMaterial({color: 0xe8ac42, metalness: 1, roughness: 0.24});
  const darkSteel = new THREE.MeshStandardMaterial({color: 0x2a2f3a, metalness: 0.9, roughness: 0.35});
  const tipList = [];
  for (const z of [-1, 1]) {
    const spotList = [[8.55, 10.85, z * 0.85], [8.55, 11.25, z * 2.1], [9.2, 11.55, z * 3.0], [10.45, 12.15, z * 3.05], [11.25, 13.2, z * 2.55], [11.45, 14.0, z * 2.25]];
    const radius = (share) => 0.44 * (1 - share) ** 0.75 + 0.025;
    const shape = plain(buildTaper(spotList, radius, {steps: 56, around: 20}));
    carry("head", new THREE.Mesh(shape, horn));
    const curve = shape.userData.curve;
    const tip = buildTaper([0.74, 0.82, 0.9, 1].map((share) => curve.getPointAt(share).toArray()), (share) => radius(0.74 + share * 0.26) * 1.05, {steps: 20, around: 20});
    carry("head", new THREE.Mesh(tip, goldMetal));
    tipList.push(curve.getPointAt(1));
    // the rings at the root; the one toward the camera's usual side carries the maker's mark
    for (const [share, long, isMark] of [[0.14, 0.42, z > 0], [0.24, 0.1, false]]) {
      const middle = curve.getPointAt(share);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius(share) * 1.13, radius(share) * 1.19, long, 40, 1, true), isMark
        ? new THREE.MeshStandardMaterial({map: paintMark(), metalness: 0.55, roughness: 0.3, emissive: 0x2a1c08}) : goldMetal);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangentAt(share));
      carry("head", ring, middle);
    }
  }

  // 2. Eyes: deep dark glass with a gold ring that glows
  const eyeGlass = new THREE.MeshPhysicalMaterial({color: 0x0a0806, roughness: 0.03, clearcoat: 1});
  const irisLight = new THREE.MeshStandardMaterial({color: 0x301800, emissive: 0xff9a1e, emissiveIntensity: 1.6, roughness: 0.2});
  const lidList = [];
  for (const z of [-1, 1]) {
    const eye = new THREE.Group();
    eye.add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 32, 24), eyeGlass));
    const way = new THREE.Vector3(0.5, -0.05, z * 0.86).normalize();
    for (const [size, far, paint] of [[0.105, 0.253, irisLight], [0.05, 0.276, eyeGlass]]) {
      const disc = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 16).scale(1, 1, 0.34), paint);
      disc.position.copy(way).multiplyScalar(far);
      disc.lookAt(way.clone().multiplyScalar(2));
      eye.add(disc);
    }
    carry("head", eye, new THREE.Vector3(9.95, 9.72, z * 0.93));
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.075, 10, 32), horn);
    plain(lid.geometry);
    lid.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), way);
    carry("head", lid, new THREE.Vector3(9.95, 9.72, z * 0.93).addScaledVector(way, 0.1));
    lidList.push(eye);
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshStandardMaterial({color: 0x120606, roughness: 0.8, emissive: 0x3a0e02}));
    carry("head", nostril, new THREE.Vector3(11.62, 8.02, z * 0.42));
  }

  // 3. Cloven hooves of dark steel with a gold band
  for (const [name, x, z] of [["fHoofL", 3.95, 2.05], ["fHoofR", 3.95, -2.05], ["rHoofL", -6.17, 1.9], ["rHoofR", -6.17, -1.9]]) {
    const hoof = new THREE.Group();
    for (const half of [-1, 1]) {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.54, 0.74, 24, 1, false).scale(1.15, 1, 0.52), darkSteel);
      toe.position.set(half * 0.02, 0.37, half * 0.25);
      hoof.add(toe);
    }
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.07, 10, 36).rotateX(Math.PI / 2), goldMetal);
    band.position.y = 0.72;
    hoof.add(band);
    carry(name, hoof, new THREE.Vector3(x, 0, z));
  }

  // 4. The tassel of the tail: long strands
  const strand = new THREE.MeshStandardMaterial({color: 0x1c2a5c, metalness: 0.6, roughness: 0.35});
  const tassel = new THREE.Group();
  for (let number = 0; number < 46; number += 1) {
    const turn = number * 2.4;
    const out = 0.08 + (number % 7) * 0.045;
    const long = 1.5 + (number % 5) * 0.22;
    const hair = buildTaper([[0, 0.1, 0], [Math.cos(turn) * out * 1.6, -long * 0.45, Math.sin(turn) * out * 1.6], [Math.cos(turn) * out - 0.15, -long, Math.sin(turn) * out]],
                            (share) => 0.055 * (1 - share) + 0.008, {steps: 8, around: 5});
    tassel.add(new THREE.Mesh(hair, number % 5 ? strand : goldMetal));
  }
  carry("tail4", tassel, new THREE.Vector3(-9.75, 4.8, 0));

  // 5. Under the shell: ribs, spine and the heart
  const ribSteel = new THREE.MeshStandardMaterial({color: 0x333a47, metalness: 0.95, roughness: 0.42});
  for (let number = 0; number < 6; number += 1) {
    const x = -2.6 + number * 1.25;
    const name = x < 0 ? "spine" : "chest";
    const [high, wide] = [1.75 + Math.sin((number / 5) * Math.PI) * 0.45, 1.3 + Math.sin((number / 5) * Math.PI) * 0.55];
    for (const z of [-1, 1]) {
      const spotList = [0, 0.2, 0.4, 0.6, 0.8, 1].map((share) => {
        const turn = 0.12 + share * 2.6;
        return [x - share * 0.55, 9.0 + Math.cos(turn) * high, z * Math.sin(turn) * wide];
      });
      carry(name, new THREE.Mesh(buildTaper(spotList, (share) => 0.13 - share * 0.07, {steps: 26, around: 8}), ribSteel));
    }
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.14, 8, 18).rotateY(Math.PI / 2), ribSteel);
    carry(name, knot, new THREE.Vector3(x, 11.15, 0));
  }
  const heart = carry("chest", buildHeart(uniforms), HEART);
  heart.scale.setScalar(1.2);
  const heartLight = new THREE.PointLight(0xff6a1c, 0, 9, 1.5);
  carry("chest", heartLight, HEART.clone().add(new THREE.Vector3(0, 0.3, 1.9)));
  heartLight.castShadow = false;

  const turnList = BONES.map(([name]) => name);
  const spotList = new THREE.Vector3();

  return {group, skin, bone, rest, tipList,
    // a point of the standing bull, given where it is now
    where(name, spot, into = spotList) {
      return bone[name].localToWorld(into.copy(spot).sub(rest[name]));
    },
    pose({x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0, neck = 0, head = 0, turn = 0, tilt = 0, jaw = 0, tail = 0, tailSide = 0, breath = 0, beat = 0, legs = []}) {
      for (const name of turnList) bone[name].rotation.set(0, 0, 0);
      group.position.set(x, y, z);
      group.rotation.set(roll, yaw, pitch, "YXZ");
      bone.neck1.rotation.set(0, turn * 0.35, neck * 0.55);
      bone.neck2.rotation.set(0, turn * 0.35, neck * 0.45);
      bone.head.rotation.set(tilt, turn * 0.3, head);
      bone.jaw.rotation.z = -jaw;
      bone.tail1.rotation.set(tailSide * 0.5, 0, -tail * 0.7);
      bone.tail2.rotation.set(tailSide * 0.4, 0, -tail * 0.45);
      bone.tail3.rotation.set(tailSide * 0.45, 0, -tail * 0.2);
      bone.tail4.rotation.set(tailSide * 0.5, 0, tail * 0.1);
      bone.chest.scale.set(1, 1 + breath * 0.025, 1 + breath * 0.055);
      bone.neck1.scale.set(1, 1 / (1 + breath * 0.025), 1 / (1 + breath * 0.055));
      ["fL", "fR", "rL", "rR"].forEach((key, number) => {
        const [swing = 0, bend = 0, spread = 0] = legs[number] ?? [];
        const [isFront, side, end] = [number < 2, number % 2 ? "R" : "L", number % 2 ? 1 : -1];
        const top = bone[isFront ? `fScap${side}` : `rThigh${side}`];
        top.rotation.set(end * spread, 0, isFront ? swing * 0.4 : swing);
        if (isFront) {
          bone[`fUp${side}`].rotation.z = swing * 0.6 + bend * 0.25;
          bone[`fCan${side}`].rotation.z = -bend * 1.35;
          bone[`fHoof${side}`].rotation.set(-end * spread, 0, -bend * 0.4);
        } else {
          bone[`rShin${side}`].rotation.z = -bend * 0.55;
          bone[`rCan${side}`].rotation.z = bend * 0.9;
          bone[`rHoof${side}`].rotation.set(-end * spread, 0, -swing * 0.5);
        }
      });
      const pulse = 1 + beat * 0.16;
      heart.scale.set(1.2 * pulse, 1.2 * (1 + beat * 0.1), 1.2 * pulse);
      group.updateMatrixWorld(true);
    },
    setHeartLight(power) { heartLight.intensity = power; },
  };
}
