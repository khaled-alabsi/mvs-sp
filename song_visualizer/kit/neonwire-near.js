// What stands near the eye or is seen only in one view: the splashes under the paws, the near glass out of focus, the bright line the panther draws as
// seen from high up, the pool of its light and the flash of each sign that blows.
import * as THREE from "three";
import {drawingTubes, mergeTubes} from "./neonwire-glass.js";
import {onRing} from "./neonwire-world.js";

const glowTexture = () => {
  const canvas = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const pen = canvas.getContext("2d");
  const fill = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  fill.addColorStop(0, "rgba(255,255,255,1)");
  fill.addColorStop(0.35, "rgba(255,255,255,0.35)");
  fill.addColorStop(1, "rgba(255,255,255,0)");
  pen.fillStyle = fill;
  pen.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
};
const light = (more) => new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...more});

// a ring on the water and drops thrown up under each paw that is down; `feet` as the panther gives them
export function buildSplashes(random) {
  const DROPS = 26, group = new THREE.Group();
  const paws = Array.from({length: 4}, () => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2), light({color: 0x6fc8ff}));
    const drops = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3)),
      new THREE.LineBasicMaterial({color: new THREE.Color(1.2, 2.2, 3.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
    drops.frustumCulled = false;
    group.add(ring, drops);
    return {ring, drops, ways: Array.from({length: DROPS}, () => ({turn: random() * 7, out: 1 + random() * 4, up: 2 + random() * 5}))};
  });
  return {group, show(t, feet, run, forward) {
    paws.forEach((paw, n) => {
      const foot = feet[n];
      const on = foot && foot.down >= 0 && run > 0.3 && foot.at.y < 1.6;
      paw.ring.visible = paw.drops.visible = Boolean(on);
      if (!on) return;
      const age = foot.down * 0.2;                            // seconds since it struck
      paw.ring.position.set(foot.at.x, 0.06, foot.at.z);
      paw.ring.scale.setScalar(0.5 + age * 9);
      paw.ring.material.opacity = 0.8 * (1 - foot.down);
      paw.drops.material.opacity = 1 - foot.down * 0.8;
      const list = paw.drops.geometry.attributes.position;
      paw.ways.forEach((way, k) => {
        for (const [end, back] of [[0, 0], [1, 0.028]]) {
          const a = Math.max(0, age + 0.03 - back);
          list.setXYZ(k * 2 + end, foot.at.x + Math.cos(way.turn) * way.out * a * 2 + forward.x * a * 4, Math.max(0.05, way.up * a * 2 - 22 * a * a), foot.at.z + Math.sin(way.turn) * way.out * a * 2 + forward.z * a * 4);
        }
      });
      list.needsUpdate = true;
    });
  }};
}

// great drawings of soft light in a ring just inside the eye of the `through` view: glass too near to be sharp
export function buildThrough(random) {
  const group = new THREE.Group();
  const kinds = ["waves", "star", "moon", "bird", "wheel", "heart", "leaf"];
  const wide = light({opacity: 0.05}), core = light({opacity: 0.14});
  for (let n = 0; n < 26; n += 1) {
    const size = 7 + random() * 5, angle = (n + random() * 0.4) / 26 * Math.PI * 2;
    for (const [radius, material] of [[0.75, wide], [0.3, core]]) {
      const mesh = new THREE.Mesh(mergeTubes(drawingTubes(kinds[n % kinds.length], size, 0xffffff, 0xffffff, {radius, detail: 0.6})), material);
      onRing(angle, 79, n % 2 ? 9 + random() * 3 : 0.5 + random() * 2, mesh.position);
      mesh.rotation.y = Math.PI / 2 - angle;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
  }
  return {group, show(on, tints) {
    group.visible = on;
    wide.color.set(tints[0]);
    core.color.set(tints[1]);
  }};
}

// the way it has come in the last moments, as one bright line; `at(back)` is where it was `back` seconds ago
export function buildTrail() {
  const COUNT = 90;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 6), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(COUNT * 6), 3));
  geometry.setIndex(Array.from({length: COUNT - 1}, (_, n) => [n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2]).flat());
  const mesh = new THREE.Mesh(geometry, light({vertexColors: true}));
  mesh.frustumCulled = false;
  return {mesh, show(at) {
    mesh.visible = Boolean(at);
    if (!at) return;
    const place = geometry.attributes.position, colour = geometry.attributes.color;
    for (let n = 0; n < COUNT; n += 1) {
      const share = n / (COUNT - 1), spot = at(share * 2.6), wide = 3 * (1 - share) + 0.3;
      const radius = Math.hypot(spot.x, spot.z), x = spot.x / radius, z = spot.z / radius, y = spot.y;
      const shine = (1 - share) ** 1.3;
      for (const [edge, side] of [[0, -1], [1, 1]]) {
        place.setXYZ(n * 2 + edge, x * (radius + side * wide), y, z * (radius + side * wide));
        colour.setXYZ(n * 2 + edge, shine * 3.5, shine * 6, shine * 10);
      }
    }
    place.needsUpdate = colour.needsUpdate = true;
  }};
}

// the light of its body on the wet ground
export function buildGlowDisc() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), light({map: glowTexture(), color: 0x5aa8ff}));
  return {mesh, show(at, power) {
    mesh.visible = power > 0;
    mesh.position.set(at.x, 0.1, at.z);
    mesh.material.opacity = Math.min(0.75, power * 0.6);
  }};
}

// a flash at each hero sign the moment it blows
export function buildBlasts(signs) {
  const group = new THREE.Group(), map = glowTexture();
  const list = signs.map((sign) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map, color: sign.tints[0], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    sprite.position.copy(sign.position);
    group.add(sprite);
    return {sign, sprite};
  });
  return {group, show(t, crackAt) {
    group.visible = t >= 0;
    if (t < 0) return;
    for (const {sign, sprite} of list) {
      const age = t - crackAt(sign);
      sprite.visible = age >= 0 && age < 0.9;
      if (!sprite.visible) continue;
      sprite.scale.setScalar(sign.size * (1.4 + age * 4));
      sprite.material.color.set(sign.tints[0]).multiplyScalar(3.2 * (1 - age / 0.9) ** 2);
    }
  }};
}
