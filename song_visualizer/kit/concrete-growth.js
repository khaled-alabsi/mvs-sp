// What grows and stays grown: vines that climb the walls, great roots, fern, poppies, foxglove and bushes, and the cracks that jump
// on by a slab's length. Each thing has its own moment of birth, so the city of any second can be drawn alone.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildBlossom, buildClump} from "./concrete-city.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const flat = (geometry) => (geometry.index ? geometry.toNonIndexed() : geometry);

// A limb along `points`, thick at its foot, knotted, its triangles running from foot to tip
export function limbShape(points, thick, random) {
  const curve = new THREE.CatmullRomCurve3(points);
  const long = 70, round = 12;
  const frames = curve.computeFrenetFrames(long, false);
  const places = [], index = [];
  const phase = random() * 6;
  for (let i = 0; i <= long; i += 1) {
    const s = i / long, middle = curve.getPointAt(s);
    for (let j = 0; j <= round; j += 1) {
      const a = (j / round) * Math.PI * 2;
      const radius = thick * (1 - s * 0.82) * (1 + 0.22 * Math.sin(a * 3 + s * 17 + phase) + 0.16 * Math.sin(s * 61 + phase) * Math.sin(a * 2));
      places.push(...middle.clone().addScaledVector(frames.normals[i], Math.cos(a) * radius).addScaledVector(frames.binormals[i], Math.sin(a) * radius).toArray());
      if (i < long && j < round) {
        const k = i * (round + 1) + j;
        index.push(k, k + 1, k + round + 1, k + 1, k + round + 2, k + round + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return {geometry, curve, long, round};
}

// Bark with a slow light that runs through it: `pulse.value` moves the light on, `shine.value` makes it strong
export function buildBark(tone = 0x4a3222) {
  const material = new THREE.MeshStandardMaterial({color: tone, roughness: 0.78});
  const uniforms = {pulse: {value: 0}, shine: {value: 0}, sap: {value: new THREE.Color(0xff8a20)}};
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform float pulse, shine; uniform vec3 sap; varying vec3 vAt;
      float ridge(vec3 p) { return sin(p.x * 3.1 + sin(p.y * 2.3 + p.z * 1.7) * 2.0) * sin(p.z * 2.9 + sin(p.x * 1.9) * 2.0) * sin(p.y * 1.3 + sin(p.z * 2.1)); }`)
      .replace("#include <map_fragment>", `float groove = abs(ridge(vAt * 1.6));
      float fibre = ridge(vAt * vec3(9.0, 2.0, 9.0));
      diffuseColor.rgb *= 0.55 + smoothstep(0.0, 0.25, groove) * 0.7 + fibre * 0.22;`)
      .replace("#include <normal_fragment_maps>", `{
        float high = (smoothstep(0.0, 0.3, abs(ridge(vAt * 1.6))) * 0.22 + ridge(vAt * vec3(9.0, 2.0, 9.0)) * 0.05);
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
        vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
        float det = dot(sx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2));
      }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float wave = pow(0.5 + 0.5 * sin((vAt.y + vAt.x * 0.6 + vAt.z * 0.4) * 0.55 - pulse), 10.0);
      totalEmissiveRadiance += sap * shine * wave * (1.0 - smoothstep(0.01, 0.07, abs(ridge(vAt * 1.6)))) * 1.1;`);
  };
  material.customProgramCacheKey = () => "concrete-bark";
  return material;
}

export function buildGrowth({city, random}) {
  const group = new THREE.Group();
  const clump = buildClump(random, 26);
  const leafMaterial = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide, emissive: 0x0d1d03});
  const bark = buildBark(0x56702a);
  const colour = new THREE.Color();
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), at = V(0, 0, 0), size = V(1, 1, 1), up = V(0, 1, 0);

  // 1. Vines on the street fronts of the towers. `born` is a share 0 to 1 of the song's growth
  const vines = [];
  const leaves = [];
  city.towers.forEach((tower, number) => {
    for (let vine = 0; vine < 3; vine += 1) {
      const out = tower.front - tower.side * (0.55 + random() * 0.3);
      let z = tower.z + (random() - 0.5) * (tower.deep - 1), y = -0.3;
      const points = [V(out - tower.side * 0.9, y, z)];
      const top = tower.high * (0.35 + random() * 0.65);
      while (y < top) {
        y += 1.6 + random() * 1.4;
        z = clamp(z + (random() - 0.5) * 3, tower.z - tower.deep / 2 + 0.4, tower.z + tower.deep / 2 - 0.4);
        points.push(V(out + (random() - 0.5) * 0.35, y, z));
      }
      const limb = limbShape(points, 0.14 + random() * 0.2, random);
      const mesh = new THREE.Mesh(limb.geometry, bark);
      mesh.castShadow = true;
      group.add(mesh);
      const born = vine === 0 ? (number % 7) / 9 : random() * 0.85;
      vines.push({mesh, limb, born, z: tower.z});
      for (let step = 0; step < 34; step += 1) {
        const s = random();
        const spot = limb.curve.getPointAt(s);
        spot.x -= tower.side * 0.25;
        spot.y += (random() - 0.5) * 0.7;
        spot.z += (random() - 0.5) * 1.1;
        leaves.push({spot, born: born + s * 0.12, size: 0.5 + random() * 0.9, turn: random() * 6, tint: random()});
      }
    }
  });

  // 2. Low growth along the walks, round the foot of everything and on the roofs: bushes of leaves, fern and poppies
  // The ground before the name in the wall stays clear
  const spotOnStreet = () => {
    for (;;) {
      const side = random() < 0.5 ? -1 : 1;
      const spot = V(side * (8.4 + random() * 5), 0.15, 46 - random() * 140);
      if (side > 0 || spot.z > -6 || spot.z < -23) return spot;
    }
  };
  for (let number = 0; number < 900; number += 1) {
    const spot = spotOnStreet();
    leaves.push({spot, born: 0.12 + random() * 0.8, size: 0.45 + random() ** 2 * 2.4, turn: random() * 6, tint: random()});
  }
  for (const tower of city.towers) for (let number = 0; number < 22; number += 1) {
    const spot = V(tower.x + (random() - 0.5) * tower.wide, tower.high + 0.7, tower.z + (random() - 0.5) * tower.deep);
    leaves.push({spot, born: 0.45 + random() * 0.5, size: 1.2 + random() * 2.6, turn: random() * 6, tint: random()});
  }
  const leafMesh = new THREE.InstancedMesh(clump, leafMaterial, leaves.length);
  leaves.forEach((leaf, number) => leafMesh.setColorAt(number, colour.setHSL(0.2 + leaf.tint * 0.13, 0.78, 0.2 + leaf.tint * 0.2)));

  // A fern: fronds that arch out of one foot, each a rib with pointed leaflets
  const frond = (() => {
    const parts = [];
    const leaflet = new THREE.BufferGeometry();
    leaflet.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0.45, 0.06, 0.1, 1, 0.02, 0.3, 0, 0, 0, 1, 0.02, 0.3, 0.4, 0.02, 0.26], 3));
    leaflet.computeVertexNormals();
    const rib = (s) => V(0, Math.sin(s * 2.1) * 0.62, s * 0.9);
    for (let step = 1; step < 19; step += 1) {
      const s = step / 19, here = rib(s), length = 0.26 * Math.sin(Math.PI * s * 0.86 + 0.25);
      const slope = Math.atan2(rib(s + 0.02).y - here.y, rib(s + 0.02).z - here.z);
      for (const side of [-1, 1]) parts.push(leaflet.clone().scale(side * length, length, length * 0.75).applyMatrix4(matrix.makeRotationX(-slope)).translate(here.x, here.y, here.z));
    }
    parts.push(flat(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([rib(0), rib(0.33), rib(0.66), rib(1)]), 12, 0.012, 4)));
    for (const part of parts) part.deleteAttribute("uv");
    return mergeGeometries(parts);
  })();
  const ferns = [];
  for (let number = 0; number < 130; number += 1) {
    const spot = spotOnStreet();
    const born = 0.2 + random() * 0.7;
    const long = 1.2 + random() * 2.2;
    for (let one = 0; one < 7; one += 1) ferns.push({spot, born, long: long * (0.7 + random() * 0.4), turn: one * 0.9 + random() * 0.4});
  }
  const fernMesh = new THREE.InstancedMesh(frond, leafMaterial, ferns.length);
  ferns.forEach((one, number) => fernMesh.setColorAt(number, colour.setHSL(0.21 + random() * 0.08, 0.85, 0.3 + random() * 0.14)));

  // Poppies and daisies of silk on thin stems, and spikes of foxglove bells
  const flowers = [];
  const HUES = [[0.99, 0.95, 0.5], [0.07, 1, 0.52], [0.89, 0.92, 0.52], [0.76, 0.85, 0.58]];
  for (let number = 0; number < 330; number += 1) {
    const spot = spotOnStreet();
    const born = 0.15 + random() * 0.82;
    const hue = HUES[number % 4];
    for (let one = 0; one < 3; one += 1) {
      flowers.push({foot: spot.clone().add(V((random() - 0.5) * 1.4, 0, (random() - 0.5) * 1.4)), born: born + one * 0.02, high: 0.7 + random() * 1.7, size: 0.36 + random() * 0.55,
                    hue, turn: random() * 6, phase: random() * 6});
    }
  }
  const petalMaterial = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.42, side: THREE.DoubleSide});
  petalMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.ownLight = petalMaterial.userData.ownLight;
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float ownLight;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ownLight;");
  };
  petalMaterial.userData.ownLight = {value: 0.1};
  const flowerMesh = new THREE.InstancedMesh(buildBlossom(), petalMaterial, flowers.length);
  flowers.forEach((one, number) => flowerMesh.setColorAt(number, colour.setHSL(...one.hue)));
  const stemMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.04, 1, 5).translate(0, 0.5, 0), bark, flowers.length);

  const bellShape = new THREE.LatheGeometry([[0.05, 0], [0.19, -0.1], [0.24, -0.34], [0.22, -0.52], [0.33, -0.66]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const bells = [];
  for (let number = 0; number < 90; number += 1) {
    const foot = spotOnStreet();
    const born = 0.3 + random() * 0.65, high = 2.6 + random() * 3, hue = random() < 0.5 ? 0.86 : 0.74;
    for (let one = 0; one < 16; one += 1) {
      const s = 0.36 + (one / 16) * 0.64, a = one * 2.4;
      bells.push({foot, born: born + s * 0.06, y: s * high, out: 0.3 * (1.15 - s), a, size: (1.25 - s) * 1.1, hue: hue + random() * 0.04});
    }
  }
  const bellMesh = new THREE.InstancedMesh(bellShape, petalMaterial, bells.length);
  bells.forEach((one, number) => bellMesh.setColorAt(number, colour.setHSL(one.hue, 0.9, 0.55)));
  const spikes = bells.filter((_, number) => number % 16 === 0);
  const spikeMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.09, 1, 6).translate(0, 0.5, 0), bark, spikes.length);
  const spikeHigh = spikes.map((_, number) => bells[number * 16 + 15].y + 0.3);

  // 3. Roots as thick as buses that split the street and heave over it
  const roots = [];
  group.userData.rootSpots = [];
  const rootBark = buildBark(0x5c3b26);
  for (const [z, side, born] of [[-18, 1, 0.34], [-44, -1, 0.52], [22, -1, 0.66], [-70, 1, 0.74], [-30, -1, 0.86], [8, 1, 0.9]]) {
    const x = side * (6.5 + random() * 3);
    const points = [V(x, -2, z), V(x - side * 2.5, 2.6 + random() * 2, z - 3), V(x - side * 8, 1.2, z - 5 - random() * 3), V(x - side * 11, -1.4, z - 8), V(x - side * 13, 2 + random() * 3, z - 12)];
    const limb = limbShape(points, 1.25 + random() * 0.7, random);
    const mesh = new THREE.Mesh(limb.geometry, rootBark);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    roots.push({mesh, limb, born, points});
    // Where the root is, for a camera that must keep clear of it
    const curve = new THREE.CatmullRomCurve3(points);
    for (const spot of curve.getPoints(16)) if (spot.y > -0.5) group.userData.rootSpots.push({x: spot.x, y: spot.y, z: spot.z, born});
  }

  for (const mesh of [leafMesh, fernMesh, flowerMesh, stemMesh, bellMesh, spikeMesh]) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  // `grown`: the growth of the whole city, 0 grey to 1 a jungle; `glow`: how much the flowers give light of their own
  // `torn`: {x, z, radius, open}: ground that is torn away, on which nothing stands, and round which, within `open`, no
  // great root arches between the eye and it
  // `clear`: {x, z}, where a large thing stands that no great root may pass through
  group.show = (grown, t, {beat = 0, glow = 0.1, bass = 0, torn = null, clear = null} = {}) => {
    const near = (spot, radius) => torn !== null && Math.hypot(spot.x - torn.x, spot.z - torn.z) < radius;
    const isGone = (spot) => spot.y < 1 && near(spot, torn?.radius ?? 0);
    for (const {mesh, limb, born, points} of [...vines, ...roots]) {
      const reach = smooth(born, born + 0.14, grown);
      const isInTheWay = points?.some((point) => near(point, torn?.open ?? 0) || (clear !== null && Math.hypot(point.x - clear.x, point.z - clear.z) < 9));
      mesh.visible = reach > 0.001 && !isInTheWay;
      limb.geometry.setDrawRange(0, Math.ceil(reach * limb.long) * limb.round * 6);
    }
    leaves.forEach((leaf, number) => {
      const out = isGone(leaf.spot) ? 0 : smooth(leaf.born, leaf.born + 0.06, grown);
      if (out <= 0) return leafMesh.setMatrixAt(number, hidden);
      // The order is named each time: the ferns use another one on the same object
      turn.setFromEuler(euler.set(Math.sin(t * 1.6 + leaf.turn) * 0.09, leaf.turn, 0, "XYZ"));
      leafMesh.setMatrixAt(number, matrix.compose(leaf.spot, turn, size.setScalar(leaf.size * out * (1 + beat * 0.08))));
    });
    ferns.forEach((one, number) => {
      const out = isGone(one.spot) ? 0 : smooth(one.born, one.born + 0.08, grown);
      if (out <= 0) return fernMesh.setMatrixAt(number, hidden);
      // It uncurls: from rolled upright to arched out
      turn.setFromEuler(euler.set(mix(-1.5, -0.15, out) + Math.sin(t * 1.4 + one.turn) * 0.05 - beat * 0.08, one.turn, 0, "YXZ"));
      fernMesh.setMatrixAt(number, matrix.compose(one.spot, turn, size.setScalar(one.long * (0.25 + 0.75 * out))));
    });
    flowers.forEach((one, number) => {
      const out = isGone(one.foot) ? 0 : smooth(one.born, one.born + 0.05, grown);
      if (out <= 0) { flowerMesh.setMatrixAt(number, hidden); return stemMesh.setMatrixAt(number, hidden); }
      const sway = Math.sin(t * 1.8 + one.phase) * 0.06 + beat * 0.05;
      turn.setFromEuler(euler.set(sway, 0, sway * 0.7, "XYZ"));
      stemMesh.setMatrixAt(number, matrix.compose(one.foot, turn, size.set(1, one.high * out, 1)));
      at.set(0, one.high * out, 0).applyQuaternion(turn).add(one.foot);
      turn.setFromEuler(euler.set(-1.1 + sway * 3, one.turn, 0, "YXZ"));
      flowerMesh.setMatrixAt(number, matrix.compose(at, turn, size.setScalar(one.size * smooth(0.4, 1, out) * (1 + beat * 0.16))));
    });
    bells.forEach((one, number) => {
      const out = isGone(one.foot) ? 0 : smooth(one.born, one.born + 0.05, grown);
      if (out <= 0) return bellMesh.setMatrixAt(number, hidden);
      at.set(Math.cos(one.a) * one.out, one.y, Math.sin(one.a) * one.out).add(one.foot);
      turn.setFromEuler(euler.set(Math.sin(one.a) * -0.5, 0, Math.cos(one.a) * 0.5 + Math.sin(t * 2 + one.a) * 0.08, "XYZ"));
      bellMesh.setMatrixAt(number, matrix.compose(at, turn, size.setScalar(one.size * out * (1 + beat * 0.1))));
    });
    spikes.forEach((one, number) => {
      const out = isGone(one.foot) ? 0 : smooth(one.born - 0.04, one.born + 0.03, grown);
      spikeMesh.setMatrixAt(number, out <= 0 ? hidden : matrix.compose(one.foot, turn.identity(), size.set(1, spikeHigh[number] * out, 1)));
    });
    for (const mesh of [leafMesh, fernMesh, flowerMesh, stemMesh, bellMesh, spikeMesh]) mesh.instanceMatrix.needsUpdate = true;
    petalMaterial.userData.ownLight.value = glow;
    bark.userData.uniforms.shine.value = rootBark.userData.uniforms.shine.value = 0.06 + bass * 0.35 + glow * 0.4;
    bark.userData.uniforms.pulse.value = rootBark.userData.uniforms.pulse.value = t * 5;
  };
  return group;
}

// What fills a bare piece of road before the eye: a root that has broken through, the slabs it stood on end, and a
// puddle beside it that mirrors the sky. The root runs along x, the puddle lies towards +z
export function buildRootBreak({stone, random}) {
  const group = new THREE.Group();
  const points = [V(-2.3, -0.8, 0.3), V(-1.3, 0.75, 0), V(0.1, 1.15, -0.25), V(1.4, 0.55, 0.1), V(2.3, -0.8, -0.1)];
  const root = new THREE.Mesh(limbShape(points, 0.42, random).geometry, buildBark(0x5c3b26));
  root.castShadow = root.receiveShadow = true;
  group.add(root);
  const slab = stone.make("slab", {tone: 0x8e8e92, scale: 3});
  for (const foot of [-1.95, 1.95]) for (let number = 0; number < 5; number += 1) {
    const a = (number / 5) * Math.PI * 2 + random();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.6 + random() * 0.5, 0.16, 0.5 + random() * 0.4), slab);
    plate.position.set(foot + Math.cos(a) * 0.65, 0.2 + random() * 0.12, Math.sin(a) * 0.65);
    plate.rotation.set(Math.sin(a) * 0.55, -a, -Math.cos(a) * 0.55);
    plate.castShadow = plate.receiveShadow = true;
    group.add(plate);
  }
  // An uneven shore round the water
  const shore = Array.from({length: 36}, (_, number) => {
    const a = (number / 36) * Math.PI * 2, reach = 1 + Math.sin(a * 3 + 1) * 0.18 + Math.sin(a * 5) * 0.12 + random() * 0.06;
    return new THREE.Vector2(Math.cos(a) * reach * 2.2, Math.sin(a) * reach * 1.3);
  });
  const water = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(shore)).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x9c9ea0, roughness: 0.06, metalness: 1, envMapIntensity: 1.7}));
  water.position.set(0.4, 0.05, 1.7);
  water.receiveShadow = true;
  group.add(water);
  return group;
}

// Cracks on the ground that jump on by a slab's length on a strong beat and stay. `runs`: [{x, z, way, times: [seconds]}]
export function buildCracks(runs, random) {
  const places = [], born = [], across = [];
  for (const run of runs) {
    let {x, z, way} = run;
    for (const time of run.times) {
      way += (random() - 0.5) * 0.9;
      // One slab's length in short crooked pieces, with a twig off the side
      const pieces = [];
      let [px, pz] = [x, z];
      for (let step = 0; step < 6; step += 1) {
        const bend = way + (random() - 0.5) * 1.4;
        const next = [px + Math.cos(bend) * 0.55, pz + Math.sin(bend) * 0.55];
        pieces.push([px, pz, ...next, 0.09 + random() * 0.08]);
        if (step === 3) pieces.push([px, pz, px + Math.cos(bend + 1.3) * 0.9, pz + Math.sin(bend + 1.3) * 0.9, 0.05]);
        [px, pz] = next;
      }
      for (const [ax, az, bx, bz, wide] of pieces) {
        const length = Math.hypot(bx - ax, bz - az) || 1;
        const nx = (-(bz - az) / length) * wide, nz = ((bx - ax) / length) * wide;
        for (const [qx, qz, side] of [[ax - nx, az - nz, -1], [bx - nx, bz - nz, -1], [bx + nx, bz + nz, 1], [ax - nx, az - nz, -1], [bx + nx, bz + nz, 1], [ax + nx, az + nz, 1]]) {
          places.push(qx, 0.275, qz);
          born.push(time);
          across.push(side);
        }
      }
      [x, z] = [px, pz];
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  geometry.setAttribute("aBorn", new THREE.Float32BufferAttribute(born, 1));
  geometry.setAttribute("aAcross", new THREE.Float32BufferAttribute(across, 1));
  const material = new THREE.ShaderMaterial({uniforms: {now: {value: 0}, shine: {value: 0}}, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: "attribute float aBorn, aAcross; uniform float now; varying float vAge, vAcross; void main() { vAge = now - aBorn; vAcross = aAcross; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float shine; varying float vAge, vAcross;
      void main() {
        if (vAge < 0.0) discard;
        float deep = 1.0 - smoothstep(0.35, 1.0, abs(vAcross));
        float hot = exp(-vAge * 1.6) * 3.0 + shine;
        gl_FragColor = vec4(mix(vec3(0.015), vec3(1.0, 0.16, 0.5) * hot, smoothstep(0.55, 1.0, 1.0 - abs(vAcross))), max(deep, 0.25));
      }`});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.show = (now, shine) => {
    material.uniforms.now.value = now;
    material.uniforms.shine.value = shine;
  };
  return mesh;
}
