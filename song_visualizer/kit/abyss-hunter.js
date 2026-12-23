// The hunter: a colossal fish of the deep, longer than a ship. A lamp on a stalk, long glass teeth, scarred and folded skin, small lights
// along its flank. It faces +z; the middle of its head is at the group's zero.
import * as THREE from "three";
import {buildGlow, fbm, loft, noise, paintGrime, paintTexture, readKeys, softDot} from "./abyss-common.js";
import {clamp, smooth} from "./song.js";

// Along its length from the snout back: [z, half width, height of the back, depth of the belly]
const BODY = [[13, 0.4, 0.5, 0.2], [12, 2.6, 1.7, 0.3], [9, 4.4, 3.2, 0.4], [5, 5.6, 4.9, 0.6], [1, 6.2, 6.8, 1.2], [-3, 6.4, 7.6, 6.2], [-8, 5.8, 7.4, 7.6],
              [-16, 4.3, 5.6, 6], [-26, 2.8, 3.6, 3.7], [-38, 1.6, 2.1, 2], [-50, 0.7, 1, 1], [-58, 0.15, 0.3, 0.3]];
const bodyAt = (z, column) => readKeys([...BODY].reverse(), z, column);
// Of the lower jaw: [z, half width, depth]
const JAW = [[-4, 6.1, 5], [-1, 6, 5.4], [4, 5.3, 4.2], [8, 4.2, 3.1], [11, 2.9, 2.2], [13.6, 0.9, 1], [14.6, 0.15, 0.2]];
const HINGE = -4;

export function buildHunter(random) {
  const group = new THREE.Group();
  const scars = paintTexture(1024, 1024, (pen, w, h) => {
    paintGrime(pen, w, h, "#4c5864", [["#14181e", 900, 9, 0.55], ["#8f9aa2", 320, 5, 0.4], ["#4a2e52", 200, 22, 0.35], ["#20424a", 200, 30, 0.35]], random);
    pen.lineCap = "round";
    for (let number = 0; number < 46; number += 1) {
      const [x, y, turn, long] = [random() * w, random() * h, random() * 3.14, 30 + random() * 130];
      for (const [colour, wide, shift] of [["rgba(10,8,12,0.8)", 7, 3], ["rgba(214,178,176,0.75)", 3, 0]]) {
        pen.strokeStyle = colour;
        pen.lineWidth = wide;
        pen.beginPath();
        pen.moveTo(x, y + shift);
        pen.quadraticCurveTo(x + Math.cos(turn) * long / 2 + 9, y + Math.sin(turn) * long / 2 - 9 + shift, x + Math.cos(turn) * long, y + Math.sin(turn) * long + shift);
        pen.stroke();
      }
    }
  }, {repeat: [2, 3]});
  const pores = paintTexture(512, 512, (pen, w, h) => paintGrime(pen, w, h, "#808080", [["#f0f0f0", 1100, 6, 0.6], ["#101010", 700, 5, 0.6]], random), {isColour: false, repeat: [4, 7]});
  const clock = {value: 0};
  const sway = {value: 0};
  // The tail swims: what lies far back is bent from side to side
  const swim = (material) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.now = clock;
      shader.uniforms.sway = sway;
      shader.vertexShader = "uniform float now, sway;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        float back = clamp((-position.z - 7.0) / 45.0, 0.0, 1.0);
        transformed.x += sin(now * 2.0 + position.z * 0.12) * back * back * (7.0 + sway * 4.0);`);
    };
    return material;
  };
  const skin = swim(new THREE.MeshPhysicalMaterial({map: scars, bumpMap: pores, bumpScale: 4, roughness: 0.55, metalness: 0.1, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.45, color: 0xa8b0c0, side: THREE.DoubleSide, emissive: 0x080a16}));
  const gums = new THREE.MeshStandardMaterial({color: 0x3a0814, roughness: 0.35, metalness: 0.1, emissive: 0x2a0206, side: THREE.DoubleSide, bumpMap: pores, bumpScale: 5});
  const glass = new THREE.MeshPhysicalMaterial({color: 0xcfeef8, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.62, clearcoat: 1, envMapIntensity: 3.5, emissive: 0x1a4a58});

  const fold = (z, angle) => (fbm(Math.cos(angle) * 3, z * 0.45, Math.sin(angle) * 3) - 0.5) * 0.14
    + Math.sin(z * 2.6 + Math.sin(angle * 2) * 1.5) * 0.045 * smooth(2, -3, z) * smooth(-16, -9, z)
    - Math.pow(Math.max(0, Math.sin(z * 1.45 + 1)), 8) * 0.075 * smooth(1, -4, z) * smooth(-13, -8, z) * smooth(0.95, 0.3, Math.abs(Math.sin(angle)));
  // Head and body: the back all round the top, the belly below only behind the mouth
  const upper = loft((v, angle) => {
    const z = 13 - v * 71;
    const [wide, up, down] = [bodyAt(z, 1), bodyAt(z, 2), bodyAt(z, 3)];
    const sin = Math.sin(angle);
    const grow = 1 + fold(z, angle) + Math.exp(-((z - 6) ** 2) * 0.12) * smooth(0.3, 0.8, sin) * smooth(0.99, 0.75, sin) * 0.16;          // a brow
    return [Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.85 * wide * grow, sin * (sin > 0 ? up : down) * grow, z];
  }, 190, 64);
  group.add(new THREE.Mesh(upper, skin));
  // The roof of the mouth and the throat
  group.add(new THREE.Mesh(loft((v, angle) => {
    const z = 12.4 - v * 15.4;
    const across = Math.cos(angle);
    return [across * bodyAt(z, 1) * 0.93, -0.35 + (1 - across * across) * (0.5 + smooth(0, 1, v) * 1.6) * (Math.sin(angle) > 0 ? 1 : 0.55) + Math.sin(z * 4) * 0.12, z];
  }, 30, 30), gums));
  // The lower jaw on its hinge
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.6, HINGE);
  group.add(jaw);
  const jawAt = (z, column) => readKeys(JAW, z, column);
  const jawShell = loft((v, angle) => {
    const z = -4 + v * 18.6;
    const sin = Math.sin(angle);
    const [wide, down] = [jawAt(z, 1), jawAt(z, 2)];
    const grow = 1 + fold(z + 40, angle);
    const floor = sin >= 0 ? -sin * Math.min(1.7, down * 0.55) : sin * down;           // above: the floor of the mouth, sunk
    return [Math.cos(angle) * wide * grow, (floor + smooth(8, 14.6, z) * 1.2) * grow, z - HINGE];
  }, 90, 48);
  jaw.add(new THREE.Mesh(jawShell, skin));
  jaw.add(new THREE.Mesh(loft((v, angle) => {
    const z = -3.8 + v * 16.6;
    const across = Math.cos(angle);
    return [across * jawAt(z, 1) * 0.86, -(1 - across * across) * Math.min(1.55, jawAt(z, 2) * 0.5) + smooth(8, 14.6, z) * 1.2 + 0.12 + Math.sin(angle) * 0.05, z - HINGE];
  }, 30, 30), gums));
  // Teeth: long, thin, bent glass
  const tooth = (long, thick) => loft((v, angle) => {
    const radius = thick * (1 - v) ** 0.8 + 0.012;
    return [Math.cos(angle) * radius, v * long, -Math.sin(angle) * radius - v * v * long * 0.22];
  }, 14, 8);
  const addTeeth = (parent, placeAt, count, down) => {
    for (let number = 0; number < count; number += 1) {
      for (const half of [-1, 1]) {
        const big = number % 3 === 0 ? 1 : 0.45 + random() * 0.3;
        const long = (1.6 + Math.sin(number / count * Math.PI) * 2.6) * big + 0.5;
        const mesh = new THREE.Mesh(tooth(long, 0.13 + big * 0.2), glass);
        const [x, y, z] = placeAt(number / (count - 1), half);
        mesh.position.set(x, y, z);
        mesh.rotation.set(down * (-0.1 - random() * 0.16), 0, (down < 0 ? Math.PI : 0) + down * -half * (0.02 + random() * 0.16), "XYZ");
        mesh.renderOrder = 2;
        parent.add(mesh);
      }
    }
  };
  addTeeth(group, (share, half) => { const z = 12.3 - share * 11; return [half * bodyAt(z, 1) * 0.9, -0.15, z]; }, 13, -1);
  addTeeth(jaw, (share, half) => { const z = 14 - share * 13; return [half * jawAt(z, 1) * 0.9, smooth(8, 14.6, z) * 1.2, z - HINGE]; }, 14, 1);
  // Eyes: small and deep, a slit that glows
  const eyeSkin = paintTexture(256, 128, (pen, w, h) => {
    pen.fillStyle = "#9fdc2a";
    pen.fillRect(0, 0, w, h);
    for (let line = 0; line < 200; line += 1) { pen.fillStyle = random() < 0.5 ? "rgba(255,220,80,0.5)" : "rgba(30,70,10,0.45)"; pen.fillRect(random() * w, random() * h, 1.5, 30); }
    pen.fillStyle = "#050804";
    pen.beginPath();
    pen.ellipse(w / 4, h / 2, 5, 40, 0, 0, Math.PI * 2);
    pen.fill();
  });
  const eyeMaterial = new THREE.MeshPhysicalMaterial({map: eyeSkin, emissiveMap: eyeSkin, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.04, clearcoat: 1});
  for (const half of [-1, 1]) {
    const spot = new THREE.Vector3(half * 4.65, 2.5, 6.4);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.85, 30, 20), eyeMaterial);
    eye.position.copy(spot);
    eye.rotation.y = half * 0.75;
    group.add(eye);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.38, 12, 30), skin);
    lid.position.copy(spot);
    lid.rotation.y = half * 0.95;
    group.add(lid);
  }
  // Fins: membranes on spines
  const membrane = swim(new THREE.MeshStandardMaterial({color: 0x2a3a5a, emissive: 0x141a48, roughness: 0.4, transparent: true, opacity: 0.66, side: THREE.DoubleSide, depthWrite: false}));
  const spine = swim(new THREE.MeshStandardMaterial({color: 0x1a2030, roughness: 0.4, metalness: 0.3}));
  const addFin = (baseList, tipList) => {
    const sheet = loft((v, angle) => {
      const share = angle / (Math.PI * 2);
      const at = v * (baseList.length - 1);
      const low = Math.min(baseList.length - 2, Math.floor(at));
      const between = (list) => [0, 1, 2].map((axis) => list[low][axis] + (list[low + 1][axis] - list[low][axis]) * (at - low));
      const [from, to] = [between(baseList), between(tipList)];
      const notch = 1 - Math.abs(Math.sin((at % 1) * Math.PI)) * 0.3 * share;
      return from.map((value, axis) => value + (to[axis] - value) * share * notch);
    }, (baseList.length - 1) * 8, 8, {closed: false});
    group.add(new THREE.Mesh(sheet, membrane));
    baseList.forEach((from, number) => {
      const curve = new THREE.LineCurve3(new THREE.Vector3(...from), new THREE.Vector3(...tipList[number]));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.14, 6), spine));
    });
  };
  addFin([[0, 7, -5], [0, 7.2, -8], [0, 6.4, -12], [0, 5.4, -17], [0, 4, -23]], [[0, 12.5, -8], [0, 11.6, -13], [0, 10, -17], [0, 8, -22], [0, 4.6, -27]]);
  addFin([[0, -0.8, -52], [0, 0, -54], [0, 0.6, -52]], [[0, -7, -63], [0, 0, -61], [0, 7, -63]]);
  for (const half of [-1, 1]) addFin([[half * 5.6, -2, -6], [half * 5.8, -3.4, -7.5], [half * 5.4, -4.6, -9], [half * 4.8, -5.4, -11]], [[half * 14, -1, -12], [half * 13, -5, -15], [half * 11, -8, -16], [half * 8, -10, -16]]);
  // Small lights along the flanks and under the throat
  const photo = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), swim(new THREE.MeshStandardMaterial({color: 0x000000, emissive: 0x40e8ff, emissiveIntensity: 2.4})), 120);
  const stand = new THREE.Object3D();
  for (let index = 0; index < 120; index += 1) {
    const row = Math.floor(index / 30);
    const half = row % 2 ? 1 : -1;
    const z = 1 - (index % 30) * 1.45 - noise(index) * 0.6;
    const angle = (row < 2 ? -0.08 : -0.55) + noise(index * 3.3) * 0.12;
    const grow = 1.02 + fold(z, half > 0 ? angle : Math.PI - angle);
    stand.position.set(half * Math.cos(angle) * bodyAt(z, 1) * grow, Math.sin(angle) * bodyAt(z, 3) * grow, z);
    stand.scale.setScalar((index % 5 === 0 ? 1.5 : 0.6 + noise(index * 7) * 0.5) * (1 - (index % 30) / 45));
    stand.updateMatrix();
    photo.setMatrixAt(index, stand.matrix);
  }
  group.add(photo);
  // The lamp on its stalk
  const stalk = new THREE.Group();
  stalk.position.set(0, 4.6, 5);
  group.add(stalk);
  const line = new THREE.CatmullRomCurve3([[0, -0.3, 0], [0, 4, 1], [0, 6, 5], [0, 5.4, 9.5], [0, 3, 11.5]].map((spot) => new THREE.Vector3(...spot)));
  const at = new THREE.Vector3();
  stalk.add(new THREE.Mesh(loft((v, angle) => {
    line.getPointAt(v, at);
    const radius = 0.55 * (1 - v) + 0.12 + Math.sin(v * 70) * 0.025;
    return [at.x + Math.cos(angle) * radius, at.y + Math.sin(angle) * radius * 0.7, at.z + Math.sin(angle) * radius * 0.7];
  }, 70, 12), new THREE.MeshStandardMaterial({color: 0x26304a, roughness: 0.35, metalness: 0.2, emissive: 0x0a1028})));
  const bulbGeometry = new THREE.IcosahedronGeometry(0.75, 4);
  const spots = bulbGeometry.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    at.fromBufferAttribute(spots, index);
    at.multiplyScalar(0.7 + fbm(at.x * 4, at.y * 4, at.z * 4) * 0.7);
    spots.setXYZ(index, at.x, at.y * 1.3, at.z);
  }
  bulbGeometry.computeVertexNormals();
  const bulbMaterial = new THREE.MeshStandardMaterial({color: 0x102018, emissive: 0xb8ffb0, emissiveIntensity: 2, roughness: 0.3});
  const bulb = new THREE.Mesh(bulbGeometry, bulbMaterial);
  bulb.position.set(0, 2.5, 11.7);
  const dot = softDot();
  const glow = buildGlow(dot, 0x9affc0, 6, 0.8);
  glow.position.copy(bulb.position);
  glow.material.fog = bulbMaterial.fog = false;          // its light reaches further than its body can be seen
  const lamp = new THREE.PointLight(0x9affc8, 200, 60, 1.5);
  lamp.position.set(0, 2, 12.5);
  stalk.add(bulb, glow, lamp);
  for (let number = 0; number < 9; number += 1) {          // threads that hang from the lamp
    const from = new THREE.Vector3((number - 4) * 0.14, 2, 11.7);
    const curve = new THREE.CatmullRomCurve3([from, from.clone().add(new THREE.Vector3((number - 4) * 0.2, -1.2, 0.3)), from.clone().add(new THREE.Vector3((number - 4) * 0.3, -2.4 - (number % 3) * 0.5, -0.4))]);
    stalk.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.035, 5), bulbMaterial));
  }
  const throat = new THREE.PointLight(0xff3020, 0, 26, 1.6);
  throat.position.set(0, -1.5, 3);
  group.add(throat);
  group.traverse((part) => { if (part.isMesh) part.frustumCulled = false; });

  return {group,
    // `open` 0 to 1 of the jaw, `rage` 0 to 1, `beat` the last beat's strength, `lampShine` of the lamp on the stalk
    show(t, {open, rage = 0, beat = 0, lampShine = 1}) {
      clock.value = t;
      sway.value = rage;
      jaw.rotation.x = 0.06 + clamp(open) * 0.72;
      stalk.rotation.set(Math.sin(t * 1.4) * 0.07 - rage * 0.16, Math.sin(t * 0.9) * 0.14, 0);
      lamp.intensity = lampShine * (170 + beat * 260);
      glow.material.opacity = lampShine * (0.6 + beat * 0.4);
      glow.scale.setScalar(4.5 + beat * 3);
      bulbMaterial.emissiveIntensity = lampShine * (1.2 + beat * 2);
      throat.intensity = rage * open * 260;
      eyeMaterial.emissiveIntensity = 0.55 + rage * 0.5 + beat * 0.6;
      photo.material.emissiveIntensity = 1.2 + beat * 2.6;
    },
  };
}
