// The things of `campervan` that stand or hang in a line: the telegraph poles with the 64 lamps on their wires, the chain of
// bulbs of the places that have one, what lies on the ground of the parked places, and the water the wheels throw.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {wrap} from "./campervan-places.js";
import {V, paint, spot, surface, tube} from "./campervan-stuff.js";
import {mix} from "./song.js";

const GAP = 14, POLES = 16, LAMP_GAP = 1.75, LINE_Z = -6.5, TOP = 8.1;
const lampColour = (colour, n, value) => colour.setHSL(mix(0.02, 0.15, n / 63), 0.95, 0.5).multiplyScalar(value);
const dynamic = (mesh, parent) => { mesh.frustumCulled = false; parent.add(mesh); return mesh; };

// ---------- the telegraph line along the road: one arm on each pole, wires that hang in arcs and carry the wave ----------
export function buildPoles(stuff, scene) {
  const group = new THREE.Group();
  scene.add(group);
  // the arm lies on the head of the pole, so that nothing stands above it
  const shape = mergeGeometries([
    new THREE.CylinderGeometry(0.11, 0.19, TOP - 0.2, 10).translate(0, (TOP - 0.2) / 2, 0),
    new THREE.BoxGeometry(0.16, 0.16, 2.1).translate(0, TOP - 0.2, 0),
    new THREE.CylinderGeometry(0.06, 0.08, 0.2, 8).translate(0, TOP - 0.03, -0.85),
    new THREE.CylinderGeometry(0.06, 0.08, 0.2, 8).translate(0, TOP - 0.03, 0.85),
  ]);
  const posts = dynamic(new THREE.InstancedMesh(shape, stuff.of("wood", 0x8a6040), POLES), group);
  posts.castShadow = true;
  const lamps = dynamic(new THREE.InstancedMesh(new THREE.SphereGeometry(0.26, 16, 10), new THREE.MeshBasicMaterial({color: 0xffffff}), 64), group);
  const caps = dynamic(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.17, 0.14, 12).translate(0, 0.28, 0), stuff.of("steel", 0x4a4640), 64), group);
  const strings = dynamic(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4).translate(0, 0.5, 0), stuff.of("matte", 0x1c1814), 64), group);
  const POINTS = 900;
  const wires = [-0.85, 0.85].map((dz) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(POINTS * 6), 3));
    const index = [];
    for (let n = 0; n < POINTS - 1; n += 1) index.push(n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2);
    geometry.setIndex(index);
    return {mesh: dynamic(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({color: 0x241c18, side: THREE.DoubleSide})), group), dz};
  });
  const at = new THREE.Matrix4(), colour = new THREE.Color();
  return {group,
    update(t, way, bands, wave, {beat = 0, night = 0}) {
      // where the wire is at `x`: it sags between two poles and the song's wave runs along it
      const wire = (x) => {
        const share = (((x + way) / GAP) % 1 + 1) % 1;
        const sound = wave[Math.floor(Math.abs(x) * 4) % wave.length] ?? 0;
        return TOP - 4 * share * (1 - share) * (0.95 - sound * 1.1);
      };
      for (let n = 0; n < POLES; n += 1) posts.setMatrixAt(n, at.makeTranslation(wrap(n * GAP - way, POLES * GAP), 0, LINE_Z));
      for (let n = 0; n < 64; n += 1) {
        const x = wrap(n * LAMP_GAP + 0.9 - way, 64 * LAMP_GAP), band = Math.min(1, bands[n] ?? 0), hung = wire(x);
        const y = hung - 0.5 - (1 - band) * 3.4, z = LINE_Z + (n % 2 ? 0.85 : -0.85);
        lamps.setMatrixAt(n, at.makeTranslation(x, y, z));
        caps.setMatrixAt(n, at);
        strings.setMatrixAt(n, at.makeScale(1, Math.max(0.05, hung - y - 0.3), 1).setPosition(x, y + 0.3, z));
        lamps.setColorAt(n, lampColour(colour, n, 0.7 + band * 0.9 + night * 0.7 + beat * 0.3));
      }
      for (const mesh of [posts, lamps, caps, strings]) mesh.instanceMatrix.needsUpdate = true;
      lamps.instanceColor.needsUpdate = true;
      for (const {mesh, dz} of wires) {
        const position = mesh.geometry.attributes.position;
        for (let n = 0; n < POINTS; n += 1) {
          const x = -112 + (n / (POINTS - 1)) * 224, y = wire(x);
          position.setXYZ(n * 2, x, y - 0.022, LINE_Z + dz);
          position.setXYZ(n * 2 + 1, x, y + 0.022, LINE_Z + dz);
        }
        position.needsUpdate = true;
      }
    }};
}

// ---------- the chain of bulbs, and the bulbs mirrored on the wet ground under it ----------
export function buildChain(stuff, scene) {
  const group = new THREE.Group();
  scene.add(group);
  const POSTS = [-13.5, -4.5, 4.5, 13.5];
  const posts = POSTS.map((x) => stuff.part(group, new THREE.CylinderGeometry(0.06, 0.09, 1, 8).translate(0, 0.5, 0), "wood", 0x7a5838, [x, 0, 0]));
  const bulbs = dynamic(new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 12, 8), new THREE.MeshBasicMaterial({color: 0xffffff}), 64), group);
  const mirror = new THREE.MeshBasicMaterial({map: spot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4});
  const mirrors = dynamic(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mirror, 64), group);
  const cable = dynamic(new THREE.Mesh(new THREE.BufferGeometry(), stuff.of("matte", 0x18120e)), group);
  const at = new THREE.Matrix4(), colour = new THREE.Color();
  let built = 0;
  return {group,
    update(bands, beat, {z, high}) {
      group.position.z = z;
      const hung = (x) => { const n = POSTS.findLastIndex((post) => post <= x + 1e-6), from = POSTS[Math.min(n, 2)], share = (x - from) / 9; return high - 4 * share * (1 - share) * 0.7; };
      if (built !== high) {
        built = high;
        cable.geometry.dispose();
        cable.geometry = tube(Array.from({length: 61}, (_, n) => { const x = -13.5 + n * 0.45; return V(x, hung(x), 0); }), 0.018, 4, 200);
        for (const post of posts) post.scale.y = high + 0.1;
      }
      for (let n = 0; n < 64; n += 1) {
        const x = -13.4 + n * (26.8 / 63), band = Math.min(1, bands[n] ?? 0);
        bulbs.setMatrixAt(n, at.makeTranslation(x, hung(x) - 0.18 - (1 - band) * 1.3, 0));
        mirrors.setMatrixAt(n, at.makeScale(0.55, 1, 1.4 + band * 2.2).setPosition(x, 0.035, 1.4));
        bulbs.setColorAt(n, lampColour(colour, n, 0.8 + band * 1.1 + beat * 0.4));
        mirrors.setColorAt(n, lampColour(colour, n, 0.25 + band * 0.75));
      }
      bulbs.instanceMatrix.needsUpdate = mirrors.instanceMatrix.needsUpdate = true;
      bulbs.instanceColor.needsUpdate = mirrors.instanceColor.needsUpdate = true;
    }};
}

// ---------- what lies on the ground: straw or grass, tyre tracks, the dog's prints, shells, pools of lamp light ----------
function paintTread() {
  return paint((pen, random, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      pen.fillStyle = `rgba(20,12,8,${0.35 + random() * 0.3})`;
      pen.beginPath();
      pen.moveTo(x, 6); pen.lineTo(x + 8, h / 2); pen.lineTo(x, h - 6); pen.lineTo(x + 6, h - 6); pen.lineTo(x + 14, h / 2); pen.lineTo(x + 6, 6);
      pen.fill();
    }
  }, {width: 256, height: 64, repeat: [30, 1]});
}
function paintPaw() {
  return paint((pen, random, w) => {
    pen.clearRect(0, 0, w, w);
    pen.fillStyle = "rgba(24,14,8,0.75)";
    for (const [x, y, rx, ry] of [[64, 84, 24, 19], [30, 52, 10, 13], [50, 32, 10, 13], [78, 32, 10, 13], [98, 52, 10, 13]]) { pen.beginPath(); pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); pen.fill(); }
  }, {width: 128, height: 128});
}
export function buildDressing(stuff, parent, random, {straw, count = 700, shells = 0, pools = [], paws = true, tracks = true}) {
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = V(0, 1, 0);
  // short blades, thick near the van, too low to hide anything
  const blades = mergeGeometries(Array.from({length: 7}, () => {
    const a = random() * 6.3, lean = 0.3 + random() * 0.8;
    return new THREE.ConeGeometry(0.035, 1, 3).translate(0, 0.5, 0).rotateZ(lean * 0.7).rotateY(a);
  }));
  const grass = new THREE.InstancedMesh(blades, stuff.of("matte", straw), count);
  for (let n = 0; n < count; n += 1) {
    const x = (random() - 0.5) * 36, z = (random() < 0.6 ? 1 : -1) * (1.5 + random() ** 1.5 * 13), size = 0.1 + random() ** 2 * 0.28;
    grass.setMatrixAt(n, at.compose(V(x, 0, z), turn.setFromAxisAngle(up, random() * 6.3), V(size, size, size)));
  }
  grass.receiveShadow = true;
  parent.add(grass);
  const flat = (map, w, d, x, z, angle = 0, material = {}) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, ...material}));
    mesh.position.set(x, 0.022, z);
    mesh.rotation.y = angle;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  if (tracks) for (const z of [-0.87, 0.87]) flat(paintTread(), 34, 0.3, -18.6, z);
  if (paws) {
    const paw = paintPaw();
    for (let n = 0; n < 22; n += 1) flat(paw, 0.24, 0.24, 1.5 - n * 0.3 - Math.sin(n * 0.35) * 0.4, 1.5 + n * 0.14 + Math.sin(n * 0.5) * 0.3 + (n % 2 ? 0.16 : -0.16), 1.2 + Math.sin(n * 0.3) * 0.3);
  }
  const light = spot();
  for (const [x, z, r, colour] of pools) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: light, color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.34}));
    mesh.position.set(x, 0.03, z);
    parent.add(mesh);
  }
  if (shells) {
    // fans with ribs
    const fan = surface(18, 5, (u, v) => { const a = (u - 0.5) * 2.3, r = v * (1 + Math.abs(Math.sin(u * 28)) * 0.06); return V(Math.sin(a) * r, Math.sin(v * 2.6) * 0.28 + Math.abs(Math.sin(u * 28)) * 0.07 * v, Math.cos(a) * r - 0.5); });
    const mesh = new THREE.InstancedMesh(fan, new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide}), shells);
    const colour = new THREE.Color();
    for (let n = 0; n < shells; n += 1) {
      const size = 0.08 + random() * 0.12;
      mesh.setMatrixAt(n, at.compose(V((random() - 0.5) * 26, 0.01, (random() < 0.7 ? 1 : -1) * (1.6 + random() * 7)), turn.setFromAxisAngle(up, random() * 6.3), V(size, size, size)));
      mesh.setColorAt(n, colour.set([0xf4e4d0, 0xe8b8a0, 0xd8d0c8, 0xe89880][n % 4]));
    }
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
}

// ---------- the water the wheels throw: a fan at each, high and wide ----------
export function buildFans(scene) {
  const COUNT = 1100;
  const water = new THREE.MeshBasicMaterial({color: 0xc4d8f4, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending});
  const drops = dynamic(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), water, COUNT), scene);
  const seeds = Array.from({length: COUNT}, (_, n) => ({wheel: n % 4, start: (n * 0.6180339) % 1, a: (n * 0.3819661 * 7) % 1, b: (n * 0.7548776) % 1}));
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), way = V(), X = V(1, 0, 0);
  return {mesh: drops,
    set(t, beat) {
      seeds.forEach((one, n) => {
        const life = (t * 2.4 + one.start) % 1, x = one.wheel < 2 ? 2.02 : -1.62, side = one.wheel % 2 ? 1 : -1;
        const up = (2.2 + one.a * 2.6) * (1 + beat * 0.25), back = 2.5 + one.b * 4, out = 0.3 + one.b * one.a * 2.6;
        const y = 0.12 + up * life - 4.6 * life * life;
        way.set(-back, up - 9.2 * life, side * out).normalize();
        const size = 0.014 + one.a * 0.016;
        at.compose(V(x - back * life, Math.max(0.03, y), side * (0.98 + out * life)), turn.setFromUnitVectors(X, way), V(size * 7, size, size));
        drops.setMatrixAt(n, at);
      });
      drops.instanceMatrix.needsUpdate = true;
    }};
}
