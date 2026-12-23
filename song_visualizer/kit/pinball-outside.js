// What makes the table of the effect `pinball` a table when seen from far off (its legs and the glass over it), and what keeps the car found
// there (a light trail behind it and a glow round it).
import * as THREE from "three";
import {buildBin, can, gloss, lamp, metal, picture, ring} from "./pinball-shapes.js";
import {BACK, FRONT, HALF_WIDE} from "./pinball-course.js";
import {smooth} from "./song.js";

const FLOOR = -72;

// Four legs from the land below up to the table's corners: a thick tube, a chrome rod that grows out of it, collars and lamps
export function buildLegs() {
  const group = new THREE.Group();
  const chrome = metal(0xdfe6f2, 0.14);
  const teal = gloss(0x14808a);
  const brass = metal(0xe0a846, 0.22);
  const bulb = lamp(0xffc860, 2.6);
  const UP = new THREE.Vector3(0, 1, 0);
  const legs = [FRONT - 6, -520, BACK + 8].flatMap((z) => [[-1, z], [1, z]]).map(([half, z]) => {
    const tube = new THREE.Mesh(can(6.5, 8, 1, 24), teal);
    const rod = new THREE.Mesh(can(3.6, 3.6, 1, 20), chrome);
    const foot = new THREE.Group();
    const bin = buildBin();
    bin.add(can(8, 9.5, 2.5, 32), brass);
    for (let number = 0; number < 10; number += 1) bin.add(new THREE.SphereGeometry(0.9, 10, 8), bulb, {x: Math.cos(number * 0.628) * 8.4, y: 1.6, z: Math.sin(number * 0.628) * 8.4});
    bin.finish(foot, {isShadowed: false});
    const knot = new THREE.Group();
    const top = buildBin();
    top.add(ring(3.4, 1, 32, 10), brass, {rx: Math.PI / 2});
    for (let number = 0; number < 8; number += 1) top.add(new THREE.SphereGeometry(0.8, 10, 8), bulb, {x: Math.cos(number * 0.785) * 4.6, z: Math.sin(number * 0.785) * 4.6});
    top.finish(knot, {isShadowed: false});
    const collars = Array.from({length: 11}, () => { const own = knot.clone(); group.add(own); return own; });   // lit collars all the way up
    group.add(tube, rod, foot, knot);
    return {corner: new THREE.Vector3(half * (HALF_WIDE + 6), -10, z), tube, rod, foot, knot, half, collars};
  });
  const end = new THREE.Vector3();
  const base = new THREE.Vector3();
  const way = new THREE.Vector3();
  const stretch = (mesh, from, to) => {
    way.copy(to).sub(from);
    mesh.scale.y = way.length();
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP, way.normalize());
  };
  const middle = new THREE.Vector3();
  group.show = (table) => {
    for (const {corner, tube, rod, foot, knot, half, collars} of legs) {
      end.copy(corner).applyMatrix4(table.matrixWorld);
      base.set(end.x + half * 9, FLOOR, end.z);
      middle.copy(base).lerp(end, 0.55);
      stretch(tube, base, middle);
      stretch(rod, middle, end);
      foot.position.copy(base);
      knot.position.copy(middle);
      knot.quaternion.copy(tube.quaternion);
      collars.forEach((own, number) => {
        own.position.copy(base).lerp(end, (number + 0.6) / 11.4);
        own.quaternion.copy(tube.quaternion);
        own.scale.setScalar(number < 6 ? 1.7 : 1.15);
      });
    }
  };
  return group;
}

// The pane of glass over the table, seen as streaks of light on it and a bright edge
export function buildGlass(random) {
  const streaks = picture(512, 2048, (pen) => {
    for (let number = 0; number < 16; number += 1) {
      const y = random() * 2400 - 300;
      pen.fillStyle = `rgba(150,190,255,${0.1 + random() * 0.14})`;
      pen.beginPath(); pen.moveTo(0, y); pen.lineTo(512, y - 260); pen.lineTo(512, y - 260 + 8 + random() * 70); pen.lineTo(0, y + 8 + random() * 70); pen.fill();
    }
    pen.strokeStyle = "rgba(190,230,255,0.9)"; pen.lineWidth = 5; pen.strokeRect(3, 3, 506, 2042);
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(HALF_WIDE * 2, FRONT - BACK).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({map: streaks, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
  glass.position.set(0, 46, (FRONT + BACK) / 2);
  return glass;
}

// A ribbon of red and warm light behind the car and a glow round it, for the views from far off
export function buildTrail() {
  const COUNT = 36;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 6), 3));
  geometry.setAttribute("aLook", new THREE.BufferAttribute(new Float32Array(COUNT * 4), 2));
  geometry.setIndex(Array.from({length: COUNT - 1}, (_, number) => [number * 2, number * 2 + 2, number * 2 + 1, number * 2 + 1, number * 2 + 2, number * 2 + 3]).flat());
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {power: {value: 0}},
    vertexShader: "attribute vec2 aLook; varying vec2 vLook; void main() { vLook = aLook; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float power; varying vec2 vLook;
      void main() {
        float soft = 1.0 - abs(vLook.y);
        vec3 colour = mix(vec3(1.0, 0.04, 0.02), vec3(1.0, 0.66, 0.3), pow(soft, 5.0) * (1.0 - vLook.x));
        gl_FragColor = vec4(colour * power * (1.0 - vLook.x) * pow(soft, 0.7) * 1.5, 1.0);
      }`});
  const ribbon = new THREE.Mesh(geometry, material);
  ribbon.frustumCulled = false;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, map: picture(128, 128, (pen) => {
    const soft = pen.createRadialGradient(64, 64, 6, 64, 64, 64);
    soft.addColorStop(0, "rgba(255,230,200,0.85)"); soft.addColorStop(0.2, "rgba(255,50,30,0.75)"); soft.addColorStop(1, "rgba(255,0,0,0)");
    pen.fillStyle = soft; pen.fillRect(0, 0, 128, 128);
  })}));
  const group = new THREE.Group();
  group.add(ribbon, glow);
  const spots = [];
  const along = new THREE.Vector3();
  const across = new THREE.Vector3();
  const toEye = new THREE.Vector3();
  // `read(back, into)` gives the car's place `back` seconds ago; `eye` is the camera, both in the group's measure
  group.show = (t, eye, read) => {
    for (let number = 0; number < COUNT; number += 1) spots[number] = read(number * 0.035, spots[number] ?? new THREE.Vector3());
    const far = eye.distanceTo(spots[0]);
    const power = smooth(13, 32, far);
    group.visible = power > 0.01;
    if (!group.visible) return;
    material.uniforms.power.value = power;
    const wide = 0.5 + far * 0.012;
    const position = geometry.attributes.position;
    const look = geometry.attributes.aLook;
    for (let number = 0; number < COUNT; number += 1) {
      const spot = spots[number];
      along.copy(spots[Math.max(0, number - 1)]).sub(spots[Math.min(COUNT - 1, number + 1)]);
      toEye.copy(eye).sub(spot);
      across.crossVectors(along, toEye).normalize().multiplyScalar(wide * (1 - number / COUNT * 0.6));
      for (const [edge, side] of [[0, -1], [1, 1]]) {
        position.setXYZ(number * 2 + edge, spot.x + across.x * side, spot.y + 0.75 + across.y * side, spot.z + across.z * side);
        look.setXY(number * 2 + edge, number / (COUNT - 1), side);
      }
    }
    position.needsUpdate = look.needsUpdate = true;
    glow.position.copy(spots[0]).y += 0.8;
    glow.scale.setScalar(far * (far > 120 ? 0.16 : 0.11));
    glow.material.opacity = power;
  };
  return group;
}
