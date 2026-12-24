// What the machine sells, each alive in a great glass tube with a tag on a thread: a cloud that rains, a wave of deep water,
// a sunset with depth, a feather and a breath. When the tag falls the glass bursts and the thing fills the hall.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildPuffs, hash, meshOf, readBothWays, tagPicture, turned} from "./beetle-machine.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const GOODS = ["cloud", "wave", "sunset", "feather", "breath"];
const one = new THREE.Object3D();
const instances = (geometry, material, count, group) => {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  group.add(mesh);
  return mesh;
};
const put = (mesh, n, x, y, z, scale = 1, turnX = 0, turnY = 0, turnZ = 0) => {
  one.position.set(x, y, z);
  one.rotation.set(turnX, turnY, turnZ);
  one.scale.setScalar(scale);
  one.updateMatrix();
  mesh.setMatrixAt(n, one.matrix);
};
const shine = (color, opacity = 0.8) => new THREE.MeshBasicMaterial({color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending});

// each thing: {group (about 7 across, round its middle), hall (the part that fills the hall), move(t, free)}
const makers = {
  cloud() {
    const group = new THREE.Group(), hall = new THREE.Group();
    const lumps = (colour, list, opacity) => buildPuffs(colour, list, {opacity});
    const at = (n) => { const a = hash(n) * 6.28, r = Math.sqrt(hash(n + 1)); return [Math.cos(a) * r * 3.1, hash(n + 2) * 1.7 * (1 - r * 0.6), Math.sin(a) * r * 2]; };
    const under = lumps(0x5a6c94, Array.from({length: 40}, (_, n) => { const p = at(n); return [p[0], p[1] * 0.3 - 0.5, p[2], 1.4 + hash(n + 3)]; }), 0.9);
    const body = lumps(0xc4d4f0, Array.from({length: 60}, (_, n) => { const p = at(n + 90); return [p[0] * 0.95, p[1] + 0.2, p[2], 1.1 + hash(n + 93)]; }), 0.85);
    const tops = lumps(0xffffff, Array.from({length: 30}, (_, n) => { const p = at(n + 200); return [p[0] * 0.7, p[1] + 0.8, p[2] + 0.3, 0.8 + hash(n + 203)]; }), 0.9);
    group.add(under, body, tops);
    const drop = new THREE.CylinderGeometry(0.035, 0.035, 1, 4);
    const small = instances(drop, shine(0x9ad8ff, 0.7), 140, group), rain = instances(drop, shine(0x8accff, 0.36), 1100, hall);
    const rings = instances(new THREE.TorusGeometry(1, 0.06, 4, 20).rotateX(Math.PI / 2), shine(0xbfe8ff, 0.55), 160, hall);
    return {group, hall, move: (t, free, place) => {
      for (const puffs of [under, body, tops]) puffs.children.forEach((sprite, n) => { sprite.scale.setScalar((1.3 + hash(n + 3)) * (1 + Math.sin(t * 1.1 + n) * 0.08)); });
      group.rotation.y = Math.sin(t * 0.3) * 0.3;
      for (let n = 0; n < 140; n += 1) { const fall = (hash(n) + t * 1.7) % 1; put(small, n, (hash(n + 1) - 0.5) * 5.4, -0.7 - fall * 4.6, (hash(n + 2) - 0.5) * 3, 0.55); }
      small.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < 1100; n += 1) {
        const fall = (hash(n + 5) + t * (1.1 + hash(n + 6) * 0.5)) % 1;
        put(rain, n, place.x + (hash(n + 7) - 0.5) * 62, place.y * (1 - fall), place.z + (hash(n + 8) - 0.5) * 62, 1.7 * smooth(0.3, 1, free));
      }
      for (let n = 0; n < 160; n += 1) {
        const life = (hash(n + 9) + t * 1.6) % 1;
        put(rings, n, place.x + (hash(n + 10) - 0.5) * 56, 0.15, place.z + (hash(n + 11) - 0.5) * 56, (0.2 + life * 1.8) * smooth(0.5, 1, free) * (1 - life * life));
      }
      rain.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true;
    }};
  },
  wave() {
    const group = new THREE.Group(), hall = new THREE.Group();
    // a breaking wave as a body of water: its outline (z, y) from the back, over the lip and down into the hollow
    const OUTLINE = [[-3.4, -2.6], [-2.4, -1.3], [-1.4, 0.4], [-0.3, 1.9], [0.8, 2.6], [1.9, 2.5], [2.8, 1.7], [3.0, 0.7], [2.6, 0.9], [2.1, 1.3], [1.3, 1.2], [0.8, 0.4], [0.9, -0.7], [1.6, -1.8], [3.2, -2.6]];
    const curve = new THREE.CatmullRomCurve3(OUTLINE.map(([z, y]) => V(0, y, z)));
    const COLS = 70, ROWS = 60;
    const geometry = new THREE.PlaneGeometry(1, 1, COLS, ROWS), spot = geometry.attributes.position;
    const rest = Array.from({length: spot.count}, (_, n) => ({x: spot.getX(n) * 6.4, s: clamp(spot.getY(n) + 0.5)}));
    const tones = [], deep = new THREE.Color(0x02264a), mid = new THREE.Color(0x0a7a94), crest = new THREE.Color(0x8af0e8);
    for (const {s} of rest) {
      const p = curve.getPoint(s), high = clamp((p.y + 2.6) / 5.2), c = deep.clone().lerp(mid, smooth(0.1, 0.65, high)).lerp(crest, smooth(0.72, 1, high));
      tones.push(c.r, c.g, c.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
    // its own light, seen from both sides: a glow under the crest, streaks running down its back and foam on the lip.
    // The picture's foot is the back of the wave, its top the hollow.
    const picture = Object.assign(document.createElement("canvas"), {width: 512, height: 512}), pen = picture.getContext("2d");
    const fade = pen.createLinearGradient(0, 512, 0, 0);
    for (const [at, colour] of [[0, "#02121e"], [0.22, "#043a52"], [0.4, "#17a8b4"], [0.5, "#d8fffa"], [0.62, "#1fb8c0"], [0.8, "#06607a"], [1, "#021a28"]]) fade.addColorStop(at, colour);
    pen.fillStyle = fade; pen.fillRect(0, 0, 512, 512);
    pen.lineCap = "round";
    for (let n = 0; n < 90; n += 1) {
      const x = hash(n + 60) * 512, from = 512 * (1 - 0.46 - hash(n + 61) * 0.06), long = 80 + hash(n + 62) * 190;
      pen.strokeStyle = `rgba(225,255,250,${0.25 + hash(n + 63) * 0.55})`;
      pen.lineWidth = 1.5 + hash(n + 64) * 4;
      pen.beginPath(); pen.moveTo(x, from); pen.bezierCurveTo(x + 14, from + long * 0.3, x - 18, from + long * 0.6, x + (hash(n + 65) - 0.5) * 30, from + long); pen.stroke();
    }
    for (let n = 0; n < 70; n += 1) {
      const x = hash(n + 80) * 512, from = hash(n + 81) * 440;
      pen.strokeStyle = `rgba(190,255,245,${0.3 + hash(n + 82) * 0.5})`;
      pen.lineWidth = 2 + hash(n + 83) * 5;
      pen.beginPath(); pen.moveTo(x, from); pen.quadraticCurveTo(x + (hash(n + 84) - 0.5) * 50, from + 40, x + (hash(n + 85) - 0.5) * 30, from + 60 + hash(n + 86) * 90); pen.stroke();
    }
    for (let n = 0; n < 1400; n += 1) {
      pen.fillStyle = `rgba(255,255,255,${0.35 + hash(n + 70) * 0.6})`;
      pen.beginPath(); pen.arc(hash(n + 71) * 512, 512 * (1 - 0.5) + (hash(n + 72) - 0.5) * (hash(n + 73) * 130), 1 + hash(n + 74) ** 3 * 7, 0, 7); pen.fill();
    }
    const light = new THREE.CanvasTexture(picture);
    light.colorSpace = THREE.SRGBColorSpace;
    const water = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.06, metalness: 0.25, clearcoat: 1, transparent: true, opacity: 0.94, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: light, emissiveIntensity: 0.85, envMapIntensity: 0.7});
    const sheet = new THREE.Mesh(geometry, water);
    sheet.frustumCulled = false;
    group.add(sheet);
    const foam = buildPuffs(0xffffff, Array.from({length: 150}, () => [0, 0, 0, 0.3]), {opacity: 0.85});
    group.add(foam);
    // lines of foam and light running up its back, which read from every side
    const streaks = buildPuffs(0xd8fff8, Array.from({length: 260}, () => [0, 0, 0, 0.2]), {opacity: 0.8});
    group.add(streaks);
    // the flood that runs out over the floor and through the wheels
    const flood = new THREE.PlaneGeometry(90, 90, 120, 120).rotateX(-Math.PI / 2), floodSpot = flood.attributes.position, floodRest = floodSpot.array.slice();
    const floodMesh = new THREE.Mesh(flood, new THREE.MeshPhysicalMaterial({color: 0x0a6a8a, roughness: 0.05, metalness: 0.3, clearcoat: 1, transparent: true, opacity: 0.66, depthWrite: false, emissive: 0x022830, envMapIntensity: 2.2}));
    floodMesh.frustumCulled = false;
    const spray = buildPuffs(0xe8ffff, Array.from({length: 130}, () => [0, 0, 0, 1]), {opacity: 0.6});
    hall.add(floodMesh, spray);
    return {group, hall, move: (t, free, place) => {
      for (let n = 0; n < spot.count; n += 1) {
        const {x, s} = rest[n], swell = 1 + Math.sin(x * 1.1 + t * 2.2) * 0.14 + Math.sin(x * 2.7 - t * 3.1) * 0.05;
        const p = curve.getPoint(clamp(s + Math.sin(x * 0.9 - t * 1.6) * 0.012));
        spot.setXYZ(n, x, p.y * swell, p.z * swell + Math.sin(x * 0.7 + t) * 0.3 + Math.sin(x * 5 + s * 26 - t * 4) * 0.05);
      }
      spot.needsUpdate = true;
      geometry.computeVertexNormals();
      // turned so that its curl is seen
      group.rotation.y = -1.15 + Math.sin(t * 0.4) * 0.12;
      foam.children.forEach((sprite, n) => {
        const x = (hash(n) - 0.5) * 6.4, lip = n < 100, p = curve.getPoint(lip ? 0.4 + hash(n + 1) * 0.14 : 0.93 + hash(n + 1) * 0.07);
        const swell = 1 + Math.sin(x * 1.1 + t * 2.2) * 0.14, jump = (hash(n + 2) + t * 1.3) % 1;
        sprite.position.set(x, p.y * swell + (lip ? jump * (1 - jump) * 1.6 : jump * 0.5), p.z * swell + jump * 0.6);
        sprite.scale.setScalar(0.14 + hash(n + 3) * 0.42 * (1 - jump * 0.6));
      });
      streaks.children.forEach((sprite, n) => {
        const line = n % 13, s = (hash(n + 90) + t * 0.22) % 1 * 0.5, x = (line - 6) * 0.5 + Math.sin(s * 14 + line) * 0.16, p = curve.getPoint(s);
        const swell = 1 + Math.sin(x * 1.1 + t * 2.2) * 0.14;
        sprite.position.set(x, p.y * swell, p.z * swell - 0.14);
        sprite.scale.setScalar(0.06 + hash(n + 91) * 0.2 * smooth(0, 0.2, s));
      });
      floodMesh.visible = spray.visible = free > 0.05;
      floodMesh.position.set(place.x, mix(-0.5, 0.5, smooth(0.1, 1, free)), place.z);
      for (let n = 0; n < floodSpot.count; n += 1) {
        const x = floodRest[n * 3], z = floodRest[n * 3 + 2], far = Math.hypot(x, z);
        // shallow where the beetle walks: deeper water hides its shins, and its feet then seem to lie loose beside it
        const high = mix(1, 0.45, smooth(1, 6, far));
        floodSpot.setY(n, (Math.sin(far * 0.55 - t * 5) * 0.55 * Math.exp(-far / 40) + Math.sin(x * 0.5 + t * 2) * Math.sin(z * 0.4 - t * 2.6) * 0.3) * high - smooth(36, 45, far) * 2.4);
      }
      floodSpot.needsUpdate = true;
      flood.computeVertexNormals();
      spray.children.forEach((sprite, n) => {
        const life = (hash(n) + t * 0.9) % 1, a = hash(n + 1) * 6.28, far = 6 + hash(n + 2) * 30;
        sprite.position.set(place.x + Math.cos(a) * (far + life * 5), 1.2 + life * (1 - life) * 12 * hash(n + 3), place.z + Math.sin(a) * (far + life * 5));
        sprite.scale.setScalar((0.3 + hash(n + 4) * 1.1) * (1 - life) * smooth(0.3, 1, free));
      });
    }};
  },
  sunset() {
    const group = new THREE.Group(), hall = new THREE.Group();
    const sun = new THREE.Mesh(new THREE.SphereGeometry(1.15, 40, 28), new THREE.MeshBasicMaterial({color: new THREE.Color(5, 2.6, 0.8)}));
    sun.position.set(0, -0.1, 0);
    const halo = buildPuffs(0xff6a1a, [[0, -0.1, -0.6, 9], [0, -0.1, 0.3, 4.6]], {opacity: 0.7, glow: true});
    group.add(sun, halo);
    const bank = (colour, seed, count, y, z, wide, opacity) => {
      const puffs = buildPuffs(colour, Array.from({length: count}, (_, n) => [(hash(seed + n) - 0.5) * wide, y + (hash(seed + n + 1) - 0.5) * 0.5 + Math.sin(n) * 0.2, z + hash(seed + n + 2) - 0.5, 0.7 + hash(seed + n + 3) * 0.9]), {opacity});
      puffs.children.forEach((sprite) => { sprite.scale.set(sprite.scale.x * 1.9, sprite.scale.y * 0.55, 1); });
      group.add(puffs);
      return puffs;
    };
    const banks = [bank(0x3a1a6a, 1, 20, 2.6, -1.9, 6, 0.9), bank(0xa8286a, 40, 18, 1.5, -1.0, 6.4, 0.8), bank(0xff5a3a, 80, 16, 0.6, -0.4, 6, 0.75), bank(0xffc250, 120, 14, -0.5, -0.9, 4.6, 0.65), bank(0x7a1a54, 160, 14, -1.1, 0.9, 6, 0.55)];
    const sea = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.8, 0.5, 48), new THREE.MeshPhysicalMaterial({color: 0x8a2a6a, roughness: 0.1, metalness: 0.6, clearcoat: 1, envMapIntensity: 1.8, emissive: 0x4a0c30, transparent: true, opacity: 0.85}));
    sea.position.y = -2.1;
    group.add(sea);
    const glints = instances(new THREE.PlaneGeometry(0.6, 0.07).rotateX(-Math.PI / 2), shine(0xffb060, 0.9), 70, group);
    const beams = Array.from({length: 11}, (_, n) => {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(3.2, 60, 12, 1, true).translate(0, -30, 0), shine(n % 2 ? 0xff7a3a : 0xff4a8a, 0.07));
      beam.rotation.z = (n - 5) * 0.21 + Math.PI;
      hall.add(beam);
      return beam;
    });
    const motes = buildPuffs(0xffb060, Array.from({length: 90}, () => [0, 0, 0, 1]), {opacity: 0.55, glow: true});
    hall.add(motes);
    return {group, hall, move: (t, free, place) => {
      banks.forEach((puffs, n) => { puffs.position.x = Math.sin(t * 0.25 + n * 1.7) * 0.5; });
      for (let n = 0; n < 70; n += 1) { const z = hash(n) * 3 - 0.6; put(glints, n, (hash(n + 1) - 0.5) * (1 + z), -1.66, z, 0.4 + Math.max(0, Math.sin(t * 5 + n * 2.3))); }
      glints.instanceMatrix.needsUpdate = true;
      beams.forEach((beam, n) => { beam.position.copy(place); beam.position.y = 30; beam.visible = free > 0.3; beam.material.opacity = 0.06 * smooth(0.3, 1, free) * (1 + Math.sin(t * 1.3 + n) * 0.3); });
      motes.children.forEach((sprite, n) => {
        sprite.position.set(place.x + (hash(n) - 0.5) * 60 + Math.sin(t * 0.6 + n) * 2, (hash(n + 1) * 30 + t * 0.8) % 30, place.z + (hash(n + 2) - 0.5) * 60);
        sprite.scale.setScalar((0.2 + hash(n + 3) * 0.7) * smooth(0.4, 1, free));
      });
    }};
  },
  feather() {
    const group = new THREE.Group(), hall = new THREE.Group();
    const build = () => {
      const barbs = [];
      for (let n = 0; n < 190; n += 1) {
        const s = Math.floor(n / 2) / 95, side = n % 2 ? 1 : -1, long = Math.sin(Math.PI * clamp(s * 0.9 + 0.06)) * 1.7 * (1 + (hash(n) - 0.5) * 0.2);
        const barb = new THREE.PlaneGeometry(long, 0.13, 8, 1).translate(long / 2, 0, 0), p = barb.attributes.position, colour = [];
        for (let k = 0; k < p.count; k += 1) {
          const out = p.getX(k) / Math.max(long, 1e-3);
          p.setXYZ(k, p.getX(k) * side * 0.82, p.getY(k) * (1 - out * 0.8) + out * out * long * 0.75, Math.sin(out * 2.4) * 0.35 + (hash(n + 3) - 0.5) * 0.08);
          // an eye of colour near the tip
          const eye = Math.hypot(out * 1.7 * side * 0.6, (s - 0.74) * 4.4 + out * 0.6);
          const c = new THREE.Color().setHSL(eye < 0.35 ? 0.62 : eye < 0.6 ? 0.12 : eye < 0.8 ? 0.47 : 0.8 - s * 0.35 - out * 0.12, 0.9, eye < 0.35 ? 0.3 : 0.45 + out * 0.15);
          colour.push(c.r, c.g, c.b);
        }
        barb.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
        barbs.push(barb.translate(0, -2.6 + s * 4.4, 0));
      }
      const vane = mergeGeometries(barbs, false);
      vane.computeVertexNormals();
      return vane;
    };
    const vane = build(), skin = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.3, metalness: 0.35, iridescence: 1, iridescenceIOR: 1.6, side: THREE.DoubleSide, emissive: 0x141c28});
    const quill = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.2, -3.4, 0), V(0, -2.4, 0), V(0, 0, 0.1), V(0, 2.2, 0)]), 24, 0.07, 6);
    const whole = new THREE.Group();
    whole.add(new THREE.Mesh(vane, skin), new THREE.Mesh(quill, new THREE.MeshStandardMaterial({color: 0xf4ead0, roughness: 0.4})));
    group.add(whole);
    const drifting = instances(vane, skin, 46, hall);
    return {group, hall, move: (t, free, place) => {
      whole.rotation.set(0, Math.sin(t * 0.9) * 0.55, Math.sin(t * 0.7) * 0.16);
      for (let n = 0; n < 46; n += 1) {
        const fall = (hash(n) + t * 0.09) % 1;
        put(drifting, n, place.x + (hash(n + 1) - 0.5) * 56 + Math.sin(t * 1.2 + n) * 3, 34 * (1 - fall), place.z + (hash(n + 2) - 0.5) * 56, (0.35 + hash(n + 3) * 0.55) * smooth(0.3, 1, free),
          Math.sin(t * 0.8 + n) * 0.9, n, 1.2 + Math.sin(t * 1.4 + n * 2) * 0.6);
      }
      drifting.instanceMatrix.needsUpdate = true;
    }};
  },
  breath() {
    const group = new THREE.Group(), hall = new THREE.Group();
    const wisps = buildPuffs(0x9ae0ff, Array.from({length: 150}, () => [0, 0, 0, 1]), {opacity: 0.35, glow: true});
    const heart = buildPuffs(0xffffff, [[0, 0, 0, 2.6], [0, 0, 0, 1.2]], {opacity: 0.7, glow: true});
    group.add(wisps, heart);
    const air = buildPuffs(0xbff0ff, Array.from({length: 260}, () => [0, 0, 0, 1]), {opacity: 0.3, glow: true});
    hall.add(air);
    return {group, hall, move: (t, free, place) => {
      wisps.children.forEach((sprite, n) => {
        const s = (n / 150 + t * 0.14) % 1, arm = n % 3 * 2.09, turn = s * 9 + t * 0.8 + arm, wide = 0.3 + Math.sin(Math.PI * s) * 2.5;
        sprite.position.set(Math.cos(turn) * wide, -3 + s * 6, Math.sin(turn) * wide);
        sprite.scale.setScalar(0.25 + Math.sin(Math.PI * s) * 0.9);
      });
      heart.children.forEach((sprite, n) => sprite.scale.setScalar((n ? 1.2 : 2.8) * (1 + Math.sin(t * 1.9) * 0.22)));
      air.children.forEach((sprite, n) => {
        const s = (hash(n) + t * 0.05) % 1, turn = n % 4 * 1.57 + s * 8 + t * 0.35, wide = 5 + s * 26;
        sprite.position.set(place.x + Math.cos(turn) * wide, 2 + s * 26 + Math.sin(t + n) * 1.2, place.z + Math.sin(turn) * wide);
        sprite.scale.setScalar((0.4 + hash(n + 1) * 1.6) * smooth(0.3, 1, free));
      });
    }};
  },
};

// a tube of glass with brass ends on a foot, its thing alive in it, its tag on a thread. `set(t, free)`: 0 shut, 1 free
export const buildGoods = (kind, metals, seed) => {
  const group = new THREE.Group(), thing = makers[kind]();
  const HIGH = 13;
  thing.group.position.y = HIGH;
  const glass = meshOf(new THREE.CylinderGeometry(5.2, 5.2, 15, 48, 1, true), metals.glass, [0, HIGH, 0]);
  glass.castShadow = false;
  const gleam = [-1, 1].map((side) => meshOf(new THREE.BoxGeometry(0.16, 14, 0.16), new THREE.MeshBasicMaterial({color: 0xbfeaff, transparent: true, opacity: 0.5}), [side * 4.1, HIGH, 3.2]));
  // the cap is thrown off when the thing bursts out
  const cap = new THREE.Group();
  cap.add(meshOf(turned([[0, 20.5], [5.6, 20.5], [5.4, 21.4], [3.4, 22.4], [0.8, 24.6], [0, 25]], 40), metals.gold), meshOf(new THREE.TorusGeometry(5.3, 0.34, 10, 60).rotateX(Math.PI / 2), metals.gold, [0, 20.4, 0]));
  group.add(thing.group, glass, ...gleam, cap,
    meshOf(turned([[0, 0], [6.6, 0], [6.6, 0.9], [3.6, 2], [2.4, 4], [5.4, 4.8], [5.6, 5.5], [0, 5.5]], 40), metals.brass),
    meshOf(new THREE.TorusGeometry(5.3, 0.34, 10, 60).rotateX(Math.PI / 2), metals.gold, [0, 5.6, 0]));
  const tag = meshOf(new THREE.PlaneGeometry(3.2, 4.8), readBothWays(new THREE.MeshStandardMaterial({map: tagPicture(seed), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x2a241a})), [4.2, 9, 4.6]);
  const thread = meshOf(new THREE.CylinderGeometry(0.06, 0.06, 9, 5), metals.silver, [4.2, 15.6, 4.6]);
  group.add(tag, thread);
  // the last two burst near each other, so they throw half as many
  const pieces = kind === "feather" || kind === "breath" ? 120 : 260;
  const shards = instances(new THREE.BufferGeometry().setFromPoints([V(-0.7, -0.5, 0), V(0.8, -0.3, 0), V(-0.1, 0.9, 0)]), new THREE.MeshBasicMaterial({color: 0xcfeeff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false}), pieces, group);
  const place = V();
  // `hall`, the part that fills the hall, goes into the scene beside the tube, not onto it
  const set = (t, free, age) => {
    const open = smooth(0, 1, free);
    place.set(group.position.x * 0.35, 30, group.position.z);
    thing.hall.visible = free > 0.05;
    thing.move(t, free, place);
    thing.group.scale.setScalar(1 + open * (kind === "feather" ? 2.6 : 3));
    thing.group.position.set(-Math.sign(group.position.x) * open * 8, HIGH + open * 6, 0);
    const thrown = Math.max(0, age);
    cap.visible = age < 1;
    cap.position.set(Math.sign(group.position.x) * thrown * 12, thrown * 26 - thrown * thrown * 14, 0);
    cap.rotation.z = -thrown * 2 * Math.sign(group.position.x);
    glass.visible = free <= 0;
    for (const bar of gleam) bar.visible = free <= 0;
    shards.visible = age > 0 && age < 2.4;
    for (let n = 0; n < pieces && shards.visible; n += 1) {
      const a = hash(n) * 6.28, y = 5.8 + hash(n + 1) * 14.4, out = 5.2 + age * (5 + hash(n + 2) * 22);
      put(shards, n, Math.cos(a) * out, Math.max(0.2, y + age * (hash(n + 3) * 12 - 2) - age * age * 9), Math.sin(a) * out, 0.6 + hash(n + 4) * 1.4, age * 9 * hash(n + 5), age * 7 * hash(n + 6), a);
    }
    shards.instanceMatrix.needsUpdate = true;
    const fallen = smooth(-0.9, 0, age);
    tag.position.set(4.2, mix(9, 0.3, fallen), mix(4.6, 7.4, fallen));
    tag.rotation.set(-Math.PI / 2 * fallen + Math.sin(t * 1.7 + seed) * 0.2 * (1 - fallen), Math.sin(t * 1.1 + seed) * 0.5 * (1 - fallen), 0);
    thread.visible = age < -0.9;
  };
  return {group, hall: thing.hall, set};
};
