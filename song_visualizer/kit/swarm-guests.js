// The guests of the calm views of the swarm, one per view: ravens on a gutter, a cat that backs away, coins that roll down the stairs,
// a chandelier that sways and a banner that burns. Each is built once; `show(t, …)` moves it.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {MeshSurfaceSampler} from "three/addons/math/MeshSurfaceSampler.js";
import {ball, loft} from "./swarm-rabbit.js";
import {NOISE} from "./swarm-kings.js";

const bare = (geometry) => {
  geometry.deleteAttribute("uv");
  if (!geometry.index) geometry.setIndex(Array.from({length: geometry.attributes.position.count}, (_, index) => index));
  return geometry;
};
const body = (stationList, sides = 14) => loft(stationList, {sides, steps: 4});

// Hairs or small feathers that stand out of every part made of `material`, so it is not smooth like clay
function coat(root, material, {count, long, thick, back, random}) {
  const meshList = [];
  root.traverse((part) => { if (part.isMesh && part.material === material) meshList.push(part); });
  const hair = new THREE.MeshStandardMaterial({color: material.color.clone().multiplyScalar(2.4), roughness: 0.6, side: THREE.DoubleSide});
  const spot = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const way = new THREE.Vector3();
  const wide = new THREE.Vector3();
  for (const mesh of meshList) {
    const sampler = new MeshSurfaceSampler(mesh).setRandomGenerator(random).build();
    const spotList = [];
    const normalList = [];
    for (let number = 0; number < count; number += 1) {
      sampler.sample(spot, normal);
      way.copy(normal).multiplyScalar(0.55).add(back).addScaledVector(wide.set(random() - 0.5, random() - 0.5, random() - 0.5), 0.6).normalize();
      wide.crossVectors(way, normal).normalize().multiplyScalar(thick);
      const length = long * (0.5 + random());
      spotList.push(spot.x + wide.x, spot.y + wide.y, spot.z + wide.z, spot.x - wide.x, spot.y - wide.y, spot.z - wide.z, spot.x + way.x * length, spot.y + way.y * length, spot.z + way.z * length);
      for (let corner = 0; corner < 3; corner += 1) normalList.push(normal.x, normal.y, normal.z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normalList, 3));
    mesh.add(new THREE.Mesh(geometry, hair));
  }
}

// Black birds with a blue sheen; they sit, turn their heads, and open their wings on a hard beat
export function buildRavens(count, random) {
  const feather = new THREE.MeshPhysicalMaterial({color: 0x0a0b12, roughness: 0.72, metalness: 0.05, specularIntensity: 0.25, sheen: 1, sheenColor: 0x2b3c7a, side: THREE.DoubleSide});
  const plain = new THREE.MeshStandardMaterial({color: 0x07080e, roughness: 0.9, side: THREE.DoubleSide});        // of the wings: dull and bare, or a folded wing shines like a blade
  const beak = new THREE.MeshStandardMaterial({color: 0x23222a, roughness: 0.2, metalness: 0.5});
  const eye = new THREE.MeshBasicMaterial({color: new THREE.Color(0.9, 0.85, 1)});
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.18);
  wingShape.bezierCurveTo(0.5, 0.42, 1.1, 0.25, 1.55, -0.15);
  for (const [x, y] of [[1.2, -0.14], [1.3, -0.4], [0.95, -0.3], [0.98, -0.55], [0.65, -0.4], [0.6, -0.62], [0.3, -0.42], [0, -0.42]]) wingShape.lineTo(x, y);
  const wing = new THREE.ShapeGeometry(wingShape, 10).rotateX(Math.PI / 2);
  const group = new THREE.Group();
  const birdList = Array.from({length: count}, () => {
    const bird = new THREE.Group();
    bird.add(new THREE.Mesh(body([[0, 0.3, -0.75, 0.04, 0.02], [0, 0.34, -0.42, 0.15, 0.08], [0, 0.45, -0.1, 0.24, 0.26], [0, 0.6, 0.18, 0.23, 0.27], [0, 0.78, 0.35, 0.13, 0.14]]), feather));
    const head = new THREE.Group();
    head.position.set(0, 0.8, 0.36);
    head.add(new THREE.Mesh(body([[0, -0.06, -0.06, 0.11, 0.11], [0, 0.08, 0.06, 0.15, 0.14], [0, 0.09, 0.2, 0.09, 0.09]]), feather));
    head.add(new THREE.Mesh(body([[0, 0.09, 0.19, 0.07, 0.075], [0, 0.075, 0.36, 0.04, 0.045], [0, 0.01, 0.52, 0.004, 0.004]], 8), beak));
    for (const half of [-1, 1]) head.add(new THREE.Mesh(ball(0.026, half * 0.115, 0.13, 0.13), eye));
    bird.add(head);
    const wingList = [-1, 1].map((half) => {
      const mesh = new THREE.Mesh(wing, plain);
      mesh.scale.x = half;
      mesh.position.set(half * 0.17, 0.6, 0.06);
      bird.add(mesh);
      for (const toe of [-0.6, 0, 0.6]) bird.add(new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.26, 5).rotateX(Math.PI / 2).translate(0, 0, 0.12).rotateY(toe).translate(half * 0.11, 0.015, 0), beak));
      bird.add(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.34, 6).translate(half * 0.11, 0.17, 0), beak));
      return mesh;
    });
    group.add(bird);
    return {bird, head, wingList};
  });
  coat(group, feather, {count: 420, long: 0.09, thick: 0.012, back: new THREE.Vector3(0, -0.15, -1), random});

  return {group, birdList, show(t, kick) {
    birdList.forEach(({head, wingList}, number) => {
      const open = Math.max(0, Math.sin(t * 2.3 + number * 2.2) - 0.35) * kick * 2.4;
      head.rotation.set(Math.sin(t * 2.9 + number) * 0.12 - kick * 0.25, Math.sin(Math.floor(t * 1.6 + number * 0.7) * 2.7) * 0.75, 0);
      wingList.forEach((wing_, side) => {
        const half = side ? 1 : -1;
        wing_.rotation.set(0, half * (1.35 - open * 1.3), half * (-0.55 + open * 1.1));
        wing_.scale.x = half * (0.55 + Math.min(1, open) * 0.45);        // drawn in while folded
      });
    });
  }};
}

// A lean cat with an arched back and its hair up, its tail high; it looks along +z and backs away
export function buildCat(random) {
  const pelt = new THREE.MeshPhysicalMaterial({color: 0x1d1512, roughness: 0.62, sheen: 1, sheenColor: 0xb4763c, sheenRoughness: 0.4});
  const eye = new THREE.MeshBasicMaterial({color: new THREE.Color(1.5, 2.2, 0.25)});
  const dark = new THREE.MeshBasicMaterial({color: 0x000000});
  const whisker = new THREE.MeshStandardMaterial({color: 0xcbb79c, roughness: 0.5});
  const group = new THREE.Group();
  const add = (parent, geometry, material = pelt) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  add(group, body([[0, 0.95, -0.85, 0.12, 0.14], [0, 1.02, -0.62, 0.26, 0.33], [0, 1.28, -0.25, 0.23, 0.29], [0, 1.34, 0.12, 0.21, 0.26], [0, 1.05, 0.48, 0.25, 0.34], [0, 0.98, 0.68, 0.14, 0.2]], 20));
  const head = new THREE.Group();
  head.position.set(0, 0.98, 0.72);
  add(head, body([[0, 0, -0.1, 0.14, 0.14], [0, 0.02, 0.1, 0.27, 0.23], [0, 0.0, 0.28, 0.21, 0.17], [0, -0.04, 0.4, 0.08, 0.07]], 20));
  for (const half of [-1, 1]) {
    add(head, new THREE.ConeGeometry(0.11, 0.26, 12).scale(1, 1, 0.45).rotateZ(-half * 0.6).translate(half * 0.21, 0.24, 0.08));
    add(head, ball(0.062, half * 0.105, 0.04, 0.33, 14, 10), eye);
    add(head, ball(0.04, half * 0.105, 0.04, 0.375, 8, 8).scale(0.45, 1, 1).translate(half * 0.058, 0, 0), dark);
    for (let number = 0; number < 4; number += 1) add(head, body([[half * 0.06, -0.06, 0.38, 0.004, 0.004], [half * 0.34, -0.06 + (number - 1.5) * 0.07, 0.34, 0.0015, 0.0015], [half * 0.56, -0.13 + (number - 1.5) * 0.11, 0.24, 0.0004, 0.0004]], 3), whisker);
  }
  group.add(head);
  const legList = [[-0.18, 0.5], [0.18, 0.5], [-0.2, -0.55], [0.2, -0.55]].map(([x, z]) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.9, z);
    add(leg, body(z > 0 ? [[0, 0.05, 0, 0.1, 0.13], [0, -0.45, -0.03, 0.07, 0.075], [0, -0.82, 0.02, 0.055, 0.055], [0, -0.86, 0.14, 0.07, 0.04]]
                        : [[0, 0.1, 0, 0.12, 0.2], [0, -0.35, 0.16, 0.08, 0.11], [0, -0.68, -0.12, 0.052, 0.055], [0, -0.86, 0.04, 0.07, 0.04]], 10));
    group.add(leg);
    return leg;
  });
  const tail = add(group, body([[0, 0, 0, 0.11, 0.11], [0, 0.45, -0.28, 0.1, 0.1], [0, 1.0, -0.22, 0.095, 0.095], [0, 1.4, 0.05, 0.08, 0.08], [0, 1.52, 0.28, 0.02, 0.02]], 12));
  tail.position.set(0, 1.02, -0.8);
  coat(group, pelt, {count: 2600, long: 0.085, thick: 0.006, back: new THREE.Vector3(0, -0.2, -0.8), random});

  // back: how far it has backed away, 0 to 1
  return {group, show(t, {back, beat}) {
    legList.forEach((leg, number) => { leg.rotation.x = Math.sin(back * 24 + number * 1.9) * 0.24 * (back > 0 && back < 1 ? 1 : 0); });
    head.rotation.set(0.12 + beat * 0.12, Math.sin(t * 1.4) * 0.28, 0);
    tail.rotation.set(0, 0, Math.sin(t * 5) * 0.14 + beat * 0.1);
    eye.color.setRGB(1.5 + beat, 2.2 + beat, 0.25);
  }};
}

// Gold coins that roll and hop down the stairs: `readPath(share, into)` gives a place on the way down
export function buildCoins(count, random, material) {
  const coin = mergeGeometries([new THREE.CylinderGeometry(0.42, 0.42, 0.07, 28), new THREE.TorusGeometry(0.34, 0.035, 8, 28).rotateX(Math.PI / 2).translate(0, 0.045, 0),
                                new THREE.TorusGeometry(0.34, 0.035, 8, 28).rotateX(Math.PI / 2).translate(0, -0.045, 0)].map(bare)).rotateX(Math.PI / 2);
  const mesh = new THREE.InstancedMesh(coin, material, count);
  mesh.frustumCulled = false;
  const seedList = Array.from({length: count}, () => [random(), random(), random()]);
  const holder = new THREE.Object3D();
  const next = new THREE.Vector3();
  mesh.show = (t, from, readPath) => {
    seedList.forEach(([one, two, three], index) => {
      const share = Math.min(1, Math.max(0, (t - from) * (0.1 + one * 0.08) + two * 0.45 - 0.2));
      readPath(share, holder.position, (three - 0.5) * 3.2);
      readPath(share + 0.01, next, (three - 0.5) * 3.2);
      holder.position.y += 0.42 + Math.abs(Math.sin((t * 5 + one * 9))) * two * 0.7;
      holder.rotation.set(0, Math.atan2(next.x - holder.position.x, next.z - holder.position.z) + Math.PI / 2, -t * (7 + three * 4) - index, "YXZ");
      holder.updateMatrix();
      mesh.setMatrixAt(index, holder.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// Tiers of rings with candles on a chain, swaying; `glow` is a picture of a soft light
export function buildChandelier(gold, glow) {
  const group = new THREE.Group();
  const hang = new THREE.Group();
  const flameMaterial = new THREE.SpriteMaterial({map: glow, color: new THREE.Color(2.4, 1.3, 0.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false});
  const wax = new THREE.MeshStandardMaterial({color: 0xe8d9b4, roughness: 0.5, emissive: 0x3a2408});
  const crystal = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.02, metalness: 0.2, clearcoat: 1, emissive: 0x332a1a, flatShading: true});
  const flameList = [];
  const goldList = [];
  const waxList = [];
  const dropList = [];
  for (let link = 0; link < 22; link += 1) goldList.push(new THREE.TorusGeometry(0.28, 0.08, 6, 14).rotateY(link % 2 ? Math.PI / 2 : 0).translate(0, -link * 0.42, 0));
  for (const [radius, y, count] of [[4.2, -12.6, 18], [2.7, -10.8, 12], [1.3, -9.3, 7]]) {
    goldList.push(new THREE.TorusGeometry(radius, 0.2, 10, 64).rotateX(Math.PI / 2).translate(0, y, 0));
    for (let number = 0; number < count; number += 1) {
      const angle = (number / count) * Math.PI * 2;
      const [x, z] = [Math.sin(angle) * radius, Math.cos(angle) * radius];
      waxList.push(new THREE.CylinderGeometry(0.13, 0.13, 0.8, 8).translate(x, y + 0.55, z));
      goldList.push(new THREE.CylinderGeometry(0.3, 0.14, 0.18, 10).translate(x, y + 0.15, z));
      dropList.push(new THREE.OctahedronGeometry(0.24).scale(1, 1.9, 1).translate(x, y - 0.7, z));
      const flame = new THREE.Sprite(flameMaterial);
      flame.position.set(x, y + 1.25, z);
      hang.add(flame);
      flameList.push(flame);
    }
    for (let number = 0; number < 5; number += 1) {
      const angle = (number / 5) * Math.PI * 2;
      goldList.push(loft([[0, -9, 0, 0.09, 0.09], [Math.sin(angle) * radius * 0.45, y + 0.9, Math.cos(angle) * radius * 0.45, 0.09, 0.09], [Math.sin(angle) * radius, y, Math.cos(angle) * radius, 0.09, 0.09]], {sides: 6, steps: 8}));
    }
  }
  goldList.push(ball(0.9, 0, -13.2, 0, 20, 14));
  hang.add(new THREE.Mesh(mergeGeometries(goldList.map(bare)), gold), new THREE.Mesh(mergeGeometries(waxList.map(bare)), wax), new THREE.Mesh(mergeGeometries(dropList.map(bare)), crystal));
  group.add(hang);

  return {group, hang, show(t, {beat, sway}) {
    hang.rotation.set(Math.sin(t * 1.9) * 0.1 * sway, 0, Math.sin(t * 2.4 + 1) * 0.16 * sway);
    flameList.forEach((flame, number) => flame.scale.set(0.75 + beat * 0.25, 1.25 + Math.sin(t * 17 + number * 2.7) * 0.25 + beat * 0.8, 1));
  }};
}

// A long red cloth that waves while fire eats it from below
export function buildBanner() {
  const uniforms = {now: {value: 0}, burnt: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 14, 40, 90), new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `uniform float now; varying vec2 vUv; varying float vFold;
      void main() {
        vUv = uv; vec3 at = position;
        float loose = 1.0 - uv.y;
        float wave = sin(uv.y * 11.0 - now * 5.0 + uv.x * 3.0) * 0.55 + sin(uv.x * 13.0 + now * 3.0) * 0.2;
        at.z += wave * loose * 1.6;
        vFold = cos(uv.y * 11.0 - now * 5.0 + uv.x * 3.0) * loose + cos(uv.x * 13.0 + now * 3.0) * 0.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `${NOISE} uniform float now, burnt; varying vec2 vUv; varying float vFold;
      void main() {
        vec3 p = vec3(vUv * vec2(6.0, 14.0), 0.0);
        float edge = vUv.y * 1.15 - burnt + (rock(p * 0.9 + vec3(0.0, -now * 0.4, 0.0)) - 0.5) * 0.5 + (rock(p * 3.1) - 0.5) * 0.14;
        if (edge < 0.0) discard;
        float weave = 0.8 + 0.3 * rock(p * 9.0);
        float hem = step(abs(vUv.x - 0.5), 0.43) * step(0.4, abs(vUv.x - 0.5));
        vec3 cloth = mix(vec3(0.2, 0.012, 0.02), vec3(0.5, 0.3, 0.06), hem) * weave * (0.75 + vFold * 0.45);
        float char_ = smoothstep(0.2, 0.05, edge);
        float fire = smoothstep(0.075, 0.0, edge);
        float flicker = rock(p * 2.5 + vec3(0.0, -now * 6.0, now));
        vec3 colour = mix(cloth, vec3(0.012, 0.008, 0.006), char_) + vec3(3.2, 1.0, 0.1) * fire * (0.4 + flicker) + vec3(1.2, 0.25, 0.02) * char_ * smoothstep(0.62, 0.8, flicker);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  return {group: mesh, show(t, burnt) {
    uniforms.now.value = t;
    uniforms.burnt.value = burnt;
  }};
}
