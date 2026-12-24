// The strong plants that break the city: a giant thistle with ridged stem, spiny folded leaves, bracts and a burning tuft of florets.
// `show(grow, t, beat)`: 0 a shoot not yet seen, 1 full grown.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// A leaf's skin: deep green, pale midrib and side veins, mottled
function paintLeaf(random, {dark, light, vein}) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 256, height: 512});
  const pen = canvas.getContext("2d");
  const across = pen.createLinearGradient(0, 0, 256, 0);
  for (const [at, tint] of [[0, light], [0.3, dark], [0.5, light], [0.7, dark], [1, light]]) across.addColorStop(at, tint);
  pen.fillStyle = across;
  pen.fillRect(0, 0, 256, 512);
  for (let number = 0; number < 2600; number += 1) {
    pen.fillStyle = random() < 0.5 ? "rgba(0,20,0,0.16)" : "rgba(220,255,170,0.09)";
    pen.beginPath();
    pen.arc(random() * 256, random() * 512, 1 + random() * 5, 0, 7);
    pen.fill();
  }
  pen.strokeStyle = vein;
  pen.lineCap = "round";
  const line = (from, bend, to, width) => { pen.lineWidth = width; pen.beginPath(); pen.moveTo(...from); pen.quadraticCurveTo(...bend, ...to); pen.stroke(); };
  line([128, 512], [126, 250], [128, 0], 7);
  for (let number = 0; number < 11; number += 1) {
    const y = 500 - number * 44;
    for (const side of [-1, 1]) {
      line([128, y], [128 + side * 56, y - 24], [128 + side * 124, y - 66], 3.2);
      line([128 + side * 56, y - 24], [128 + side * 70, y - 60], [128 + side * 84, y - 80], 1.3);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// A thistle leaf of length 1 along +z: deep lobes that end in a spine, folded along the rib, waved edges, arched
function leafShape(random) {
  const long = 34, across = 5;
  const places = [], uvs = [], index = [], spines = [];
  const edge = (s, side) => {
    const lobe = (s * 5.2 + (side > 0 ? 0.3 : 0)) % 1;
    const tooth = lobe < 0.62 ? lobe / 0.62 : (1 - lobe) / 0.38;
    return 0.25 * Math.sin(Math.PI * Math.min(1, s * 0.93 + 0.07)) ** 0.7 * (0.34 + tooth ** 1.6 * 0.82);
  };
  const point = (s, a) => {
    const side = Math.sign(a) || 1;
    const half = edge(s, side);
    const x = a * half;
    const y = Math.abs(a) * half * 0.55 + Math.sin(s * 34 + side * 2) * 0.028 * Math.abs(a) + Math.sin(s * Math.PI * 0.9) * 0.2 - s * s * 0.12;
    return V(x, y, s + Math.abs(a) ** 2 * half * 0.5);
  };
  for (let i = 0; i <= long; i += 1) {
    for (let j = -across; j <= across; j += 1) {
      const s = i / long, a = j / across;
      places.push(...point(s, a).toArray());
      uvs.push(0.5 + a * edge(s, Math.sign(a) || 1) * 1.8, s);
      if (i < long && j < across) {
        const k = i * (across * 2 + 1) + j + across, n = across * 2 + 1;
        index.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
      }
    }
  }
  for (let i = 2; i < long - 1; i += 1) {
    for (const side of [-1, 1]) {
      const here = edge(i / long, side);
      if (here < edge((i - 1) / long, side) || here < edge((i + 1) / long, side)) continue;
      const foot = point(i / long, side), way = foot.clone().sub(point(i / long - 0.03, side * 0.5)).normalize();
      spines.push({foot, way, size: 0.07 + random() * 0.05});
    }
  }
  spines.push({foot: point(1, 0), way: V(0, 0.1, 1).normalize(), size: 0.11});
  const blade = new THREE.BufferGeometry();
  blade.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  blade.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  blade.setIndex(index);
  blade.computeVertexNormals();
  const needle = new THREE.ConeGeometry(0.011, 1, 5).translate(0, 0.5, 0);
  const thorns = mergeGeometries(spines.map(({foot, way, size}) => needle.clone().applyMatrix4(new THREE.Matrix4().compose(foot, new THREE.Quaternion().setFromUnitVectors(UP, way), V(1, size, 1)))));
  return {blade, thorns};
}

// A stem along `curve`, ridged, thinner to the top; its triangles run from foot to tip, so it can be grown
function stemShape(curve, thick, ridges) {
  const long = 90, round = 36;
  const frames = curve.computeFrenetFrames(long, false);
  const places = [], colours = [], index = [];
  const low = new THREE.Color(0x3c5c14), high = new THREE.Color(0x86b02c), rib = new THREE.Color(0xc6dc7a), mixed = new THREE.Color();
  for (let i = 0; i <= long; i += 1) {
    const s = i / long, middle = curve.getPointAt(s);
    for (let j = 0; j <= round; j += 1) {
      const a = (j / round) * Math.PI * 2;
      const crest = Math.max(0, Math.cos(a * ridges + s * 3)) ** 3;
      const radius = thick * mix(1, 0.42, s) * (1 + crest * 0.24 + Math.sin(s * 40 + j) * 0.015);
      places.push(...middle.clone().addScaledVector(frames.normals[i], Math.cos(a) * radius).addScaledVector(frames.binormals[i], Math.sin(a) * radius).toArray());
      mixed.copy(low).lerp(high, s).lerp(rib, crest * 0.7);
      colours.push(mixed.r, mixed.g, mixed.b);
      if (i < long && j < round) {
        const k = i * (round + 1) + j;
        index.push(k, k + 1, k + round + 1, k + 1, k + round + 2, k + round + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildThistleKind(random) {
  const skin = paintLeaf(random, {dark: "#1f4a12", light: "#4f8420", vein: "rgba(214,240,160,0.85)"});
  // A little of its own light stands for the sun that comes through a leaf
  const leafMaterial = new THREE.MeshStandardMaterial({map: skin, roughness: 0.55, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: skin, emissiveIntensity: 0.14});
  const thornMaterial = new THREE.MeshStandardMaterial({color: 0xf0e2a0, roughness: 0.4, emissive: 0x282008});
  const stemMaterial = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.6});
  const hairMaterial = new THREE.MeshStandardMaterial({color: 0xe8f4d8, roughness: 0.7, emissive: 0x40482c});
  const bractMaterial = new THREE.MeshStandardMaterial({color: 0x4c7422, roughness: 0.5});
  const floretMaterial = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.6, emissive: 0xc8107a, emissiveIntensity: 0.55});
  const dewMaterial = new THREE.MeshStandardMaterial({color: 0xdff4ff, roughness: 0.02, metalness: 0.9, envMapIntensity: 2.6});
  const leaves = Array.from({length: 4}, () => leafShape(random));
  const hair = new THREE.ConeGeometry(0.005, 1, 3).translate(0, 0.5, 0);
  const floret = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.02, 0.4, 0), V(0.1, 0.78, 0), V(0.2, 1, 0)]), 8, 0.012, 4);
  const tip = new THREE.SphereGeometry(0.022, 6, 5).translate(0.2, 1, 0);
  const tuft = mergeGeometries([floret, tip]);
  const bract = new THREE.ConeGeometry(0.11, 1, 5, 6).translate(0, 0.5, 0);
  const bent = bract.attributes.position;
  for (let number = 0; number < bent.count; number += 1) bent.setZ(number, bent.getZ(number) * 0.45 + bent.getY(number) ** 2 * 0.35);
  bract.computeVertexNormals();
  const drop = new THREE.SphereGeometry(1, 14, 10);
  const matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion(), spot = new THREE.Vector3(), way = new THREE.Vector3(), size = new THREE.Vector3(), colour = new THREE.Color();

  const scatter = (geometry, material, count, set) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    for (let number = 0; number < count; number += 1) set(number, mesh);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  };

  // `high`: how tall it grows
  return function buildThistle(high = 7) {
    const group = new THREE.Group(), body = new THREE.Group();
    group.add(body);
    const bendX = (random() - 0.5) * 0.22, bendZ = (random() - 0.5) * 0.22;
    const curve = new THREE.CatmullRomCurve3([V(0, -0.6, 0), V(bendX * high * 0.5, high * 0.3, bendZ * high * 0.5), V(bendX * high * 0.2, high * 0.66, bendZ * high), V(bendX * high, high, bendZ * high * 0.4)]);
    const stemGeometry = stemShape(curve, high * 0.042, 7);
    const stem = new THREE.Mesh(stemGeometry, stemMaterial);
    stem.castShadow = stem.receiveShadow = true;
    body.add(stem);
    const hairs = scatter(hair, hairMaterial, 900, (number, mesh) => {
      const s = (number + 0.5) / 900, a = random() * 6.3;
      curve.getPointAt(s, spot);
      way.set(Math.cos(a), 0.25 + random() * 0.5, Math.sin(a)).normalize();
      spot.addScaledVector(way, high * 0.042 * mix(1, 0.42, s));
      mesh.setMatrixAt(number, matrix.compose(spot, quaternion.setFromUnitVectors(UP, way), size.set(high * 0.14, high * (0.016 + random() * 0.016), high * 0.14)));
    });
    body.add(hairs);
    const leafList = Array.from({length: 10}, (_, number) => {
      const s = 0.04 + (number / 10) * 0.8;
      const turn = number * 2.4 + random() * 0.6;
      const length = high * mix(0.62, 0.24, s) * (0.85 + random() * 0.3);
      const shape = leaves[number % leaves.length];
      const hold = new THREE.Group();
      hold.position.copy(curve.getPointAt(s));
      hold.rotation.order = "YXZ";
      for (const [geometry, material] of [[shape.blade, leafMaterial], [shape.thorns, thornMaterial]]) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = mesh.receiveShadow = true;
        hold.add(mesh);
      }
      const dew = scatter(drop, dewMaterial, 6, (one, mesh) => {
        const at = 0.2 + random() * 0.6, size_ = 0.008 + random() * 0.012;
        mesh.setMatrixAt(one, matrix.compose(spot.set((random() - 0.5) * 0.14, Math.sin(at * Math.PI * 0.9) * 0.2 - at * at * 0.12 + 0.05, at), quaternion.identity(), size.set(size_, size_ * 0.8, size_)));
      });
      hold.add(dew);
      body.add(hold);
      return {hold, s, turn, length, droop: -0.5 + s * 0.2 + random() * 0.3, phase: random() * 6};
    });
    // The head: a swelled cup of spiny bracts and the tuft
    const head = new THREE.Group();
    const wide = high * 0.11;
    const cup = new THREE.Mesh(new THREE.LatheGeometry([[0, -1.25], [0.55, -1.05], [0.98, -0.35], [0.95, 0.25], [0.66, 0.8], [0, 0.95]].map(([x, y]) => new THREE.Vector2(x * wide, y * wide)), 28), bractMaterial);
    cup.castShadow = true;
    head.add(cup);
    const bracts = scatter(bract, bractMaterial, 90, (number, mesh) => {
      const share = number / 90, y = mix(-0.95, 0.55, share), ring = Math.sqrt(Math.max(0.15, 1 - y * y * 0.75)), a = number * 2.39996;
      way.set(Math.cos(a) * ring, 0.45 + share * 0.4, Math.sin(a) * ring).normalize();
      quaternion.setFromUnitVectors(UP, way);
      spot.set(Math.cos(a) * ring * wide * 0.92, y * wide, Math.sin(a) * ring * wide * 0.92);
      mesh.setMatrixAt(number, matrix.compose(spot, quaternion, size.set(wide * 0.9, wide * (1.3 - share * 0.4), wide * 0.9)));
    });
    head.add(bracts);
    const florets = scatter(tuft, floretMaterial, 640, (number, mesh) => {
      const share = (number + 0.5) / 640, lean = Math.sqrt(share) * 0.95, a = number * 2.39996;
      way.set(Math.sin(lean) * Math.cos(a), Math.cos(lean), Math.sin(lean) * Math.sin(a));
      quaternion.setFromUnitVectors(UP, way).multiply(new THREE.Quaternion().setFromAxisAngle(UP, -a + (random() - 0.5)));
      spot.set(way.x * wide * 0.66, wide * 0.55 + way.y * wide * 0.1, way.z * wide * 0.66);
      const length = wide * (1.5 + random() * 0.5) * (1 - share * 0.2);
      mesh.setMatrixAt(number, matrix.compose(spot, quaternion, size.set(length, length, length)));
      mesh.setColorAt(number, colour.setHSL(0.9 - random() * 0.09, 0.95, 0.42 + random() * 0.2));
    });
    head.add(florets);
    body.add(head);

    const tangent = new THREE.Vector3();
    group.show = (grow, t, beat = 0) => {
      group.visible = grow > 0.001;
      if (!group.visible) return;
      // First thick and short, then it shoots up
      const tall = clamp(grow / 0.85), girth = 0.35 + 0.65 * smooth(0, 0.7, grow);
      body.scale.set(girth, 1, girth);
      const reach = 0.12 + 0.88 * (1 - (1 - tall) ** 2);
      stemGeometry.setDrawRange(0, Math.ceil(reach * 90) * 36 * 6);
      hairs.count = Math.ceil(reach * 900);
      for (const leaf of leafList) {
        const open = smooth(leaf.s, leaf.s + 0.3, reach);
        leaf.hold.visible = reach > leaf.s;
        leaf.hold.scale.setScalar(leaf.length * (0.25 + 0.75 * open));
        leaf.hold.rotation.set(mix(-1.35, leaf.droop, open) - beat * 0.1 + Math.sin(t * 1.3 + leaf.phase) * 0.04, leaf.turn, Math.sin(t * 1.7 + leaf.phase) * 0.05);
      }
      curve.getPointAt(reach, head.position);
      curve.getTangentAt(reach, tangent);
      head.quaternion.setFromUnitVectors(UP, tangent);
      head.scale.setScalar(mix(0.34, 1, smooth(0.55, 1, grow)) * (1 + beat * 0.07));
      florets.scale.set(smooth(0.5, 0.95, grow) * 0.85 + 0.15, smooth(0.45, 0.9, grow) * 0.9 + 0.1, smooth(0.5, 0.95, grow) * 0.85 + 0.15);
      body.rotation.set(Math.sin(t * 0.9) * 0.015 + beat * 0.018, 0, Math.sin(t * 1.1 + 1) * 0.02);
    };
    group.head = head;
    return group;
  };
}
