// The small visitors, one a view at most: a ladybird on a crown, a feather in the wind of a top, a marble drawn into an orbit, a cat's paw.
import * as THREE from "three";
import {buildCanvasTexture, mesh, TAU} from "./tops-common.js";
import {buildRandom, smooth} from "./song.js";

const physical = (settings) => new THREE.MeshPhysicalMaterial(settings);

function buildLadybird() {
  const bird = new THREE.Group();
  const shell = buildCanvasTexture(512, 256, (pen, width, height) => {
    pen.fillStyle = "#d81c10";
    pen.fillRect(0, 0, width, height);
    pen.fillStyle = "#14060a";
    for (const [u, v, r] of [[0.11, 0.38, 26], [0.2, 0.7, 20], [0.34, 0.45, 22], [0.66, 0.45, 22], [0.8, 0.7, 20], [0.89, 0.38, 26], [0.0, 0.62, 18], [1.0, 0.62, 18]]) {
      pen.beginPath();
      pen.ellipse(u * width, v * height, r, r * 1.1, 0, 0, TAU);
      pen.fill();
    }
    pen.fillRect(width * 0.5 - 3, 0, 6, height);
  });
  const black = physical({color: 0x141018, roughness: 0.25, clearcoat: 1});
  // the back: half a ball, its seam from head to tail
  const back = mesh(new THREE.SphereGeometry(0.55, 48, 24, 0, TAU, 0, Math.PI * 0.52), physical({map: shell, roughness: 0.16, clearcoat: 1}), 0, 0.18, 0);
  back.scale.set(1, 0.85, 1.2);
  bird.add(back);
  const belly = mesh(new THREE.SphereGeometry(0.5, 32, 16), black, 0, 0.18, 0);
  belly.scale.set(1, 0.35, 1.18);
  const chest = mesh(new THREE.SphereGeometry(0.33, 32, 20), black, 0, 0.28, 0.6);
  chest.scale.set(1.15, 0.8, 0.8);
  const head = mesh(new THREE.SphereGeometry(0.2, 24, 16), black, 0, 0.24, 0.86);
  bird.add(belly, chest, head);
  for (const side of [-1, 1]) {
    bird.add(mesh(new THREE.SphereGeometry(0.085, 16, 10), physical({color: 0xfff0e0, roughness: 0.3}), side * 0.21, 0.4, 0.77));
    const feeler = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 0.09, 0.34, 0.98), new THREE.Vector3(side * 0.22, 0.52, 1.14), new THREE.Vector3(side * 0.38, 0.5, 1.22)]);
    bird.add(mesh(new THREE.TubeGeometry(feeler, 12, 0.02, 6), black), mesh(new THREE.SphereGeometry(0.04, 8, 6), black, side * 0.38, 0.5, 1.22));
  }
  const legList = [];
  for (const side of [-1, 1]) {
    for (const z of [-0.36, 0.05, 0.45]) {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.14, 0), new THREE.Vector3(side * 0.34, 0.2, 0.04), new THREE.Vector3(side * 0.56, -0.02, 0.08)]);
      const leg = mesh(new THREE.TubeGeometry(curve, 10, 0.038, 6), black, side * 0.32, 0, z);
      bird.add(leg);
      legList.push(leg);
    }
  }
  bird.walk = (step) => legList.forEach((leg, k) => { leg.rotation.y = Math.sin(step + (k % 2) * Math.PI) * 0.3; });
  return bird;
}

function buildFeather() {
  const vane = buildCanvasTexture(512, 1024, (pen, width, height, random) => {
    for (let n = 0; n < 700; n += 1) {
      const side = n % 2 ? 1 : -1, share = random();
      const y = height * (0.04 + share * 0.82), reach = Math.sin(Math.min(1, share * 0.85 + 0.12) * Math.PI) * width * 0.44;
      const tone = share < 0.3 ? `hsl(${185 + random() * 30},75%,${35 + random() * 25}%)` : share < 0.55 ? `hsl(${40 + random() * 12},90%,${55 + random() * 20}%)` : `hsl(30,35%,${82 + random() * 14}%)`;
      pen.strokeStyle = tone;
      pen.lineWidth = 3 + random() * 4;
      pen.beginPath();
      pen.moveTo(width / 2, y + 70);
      pen.quadraticCurveTo(width / 2 + side * reach * 0.55, y + 40, width / 2 + side * reach * (0.82 + random() * 0.18), y - 20 - random() * 20);
      pen.stroke();
    }
    pen.strokeStyle = "#f8ecd8";
    pen.lineWidth = 9;
    pen.beginPath();
    pen.moveTo(width / 2, 20);
    pen.lineTo(width / 2, height);
    pen.stroke();
  });
  const geometry = new THREE.PlaneGeometry(1.7, 4.6, 16, 32);
  const spot = geometry.attributes.position;
  for (let k = 0; k < spot.count; k += 1) spot.setZ(k, Math.pow(spot.getY(k) / 2.3, 2) * 0.55 - Math.abs(spot.getX(k)) * 0.22);
  geometry.computeVertexNormals();
  return mesh(geometry, physical({map: vane, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6, emissive: 0xffffff, emissiveMap: vane, emissiveIntensity: 0.22}));
}

function buildMarble() {
  const marble = new THREE.Group();
  const core = new THREE.Group();
  for (let k = 0; k < 3; k += 1) {
    const pointList = Array.from({length: 24}, (_, n) => {
      const share = n / 23;
      const angle = k * TAU / 3 + share * 5, far = Math.sin(share * Math.PI) * 0.6;
      return new THREE.Vector3(Math.sin(angle) * far, share * 1.5 - 0.75, Math.cos(angle) * far);
    });
    const colour = [0xff3060, 0xffd030, 0x20d0ff][k];
    core.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pointList), 48, 0.11, 8), physical({color: colour, emissive: colour, emissiveIntensity: 0.5, roughness: 0.2})));
  }
  marble.add(core, mesh(new THREE.SphereGeometry(1, 48, 32), physical({color: 0xd8f0ff, transparent: true, opacity: 0.28, roughness: 0.02, clearcoat: 1,
    envMapIntensity: 3.5, iridescence: 0.5, depthWrite: false})));
  return marble;
}

// A striped paw with soft fur: thousands of fine hairs laid along the leg and the toes
function buildPaw() {
  const paw = new THREE.Group();
  const random = buildRandom(61);
  const skin = new THREE.MeshStandardMaterial({color: 0xc87830, roughness: 0.9});
  const partList = [                                               // x, y, z, radius, stretched along the leg
    [0, 0, 0, 0.82, 1.2],[1.9, 0.25, 0, 0.82, 1.9], [4.0, 0.7, 0, 0.9, 2.0], [6.4, 1.35, 0, 1.05, 2.1], [9.0, 2.1, 0, 1.2, 2.2],
    [-1.25, -0.35, -1.12, 0.46, 1.45], [-1.85, -0.4, -0.4, 0.52, 1.45], [-1.85, -0.4, 0.43, 0.52, 1.45], [-1.25, -0.35, 1.14, 0.46, 1.45]];
  const hairs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.022, 0.5, 4).translate(0, 0.25, 0), new THREE.MeshStandardMaterial({roughness: 0.75, emissive: 0x281004}), 16000);
  const up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(), dummy = new THREE.Object3D(), colour = new THREE.Color();
  const orange = new THREE.Color(0xe89440), dark = new THREE.Color(0x7a3810), cream = new THREE.Color(0xf8ecd8);
  const areaList = partList.map(([, , , r, stretch]) => r * r * stretch);
  const whole = areaList.reduce((sum, value) => sum + value, 0);
  let index = 0;
  partList.forEach(([x, y, z, r, stretch], part) => {
    const blob = mesh(new THREE.SphereGeometry(r * 0.94, 28, 20), skin, x, y, z);
    blob.scale.x = stretch;
    paw.add(blob);
    const count = Math.floor(16000 * areaList[part] / whole);
    for (let k = 0; k < count && index < 16000; k += 1, index += 1) {
      const lift = random() * 2 - 1, turn = random() * TAU, flat = Math.sqrt(1 - lift * lift);
      const nx = Math.cos(turn) * flat, ny = lift, nz = Math.sin(turn) * flat;
      dummy.position.set(x + nx * r * stretch * 0.93, y + ny * r * 0.93, z + nz * r * 0.93);
      way.set(nx * 0.45 - 0.9, ny * 0.45, nz * 0.45).normalize();           // the fur lies towards the toes
      dummy.quaternion.setFromUnitVectors(up, way);
      dummy.scale.set(1, (0.7 + random() * 0.6) * (part > 4 ? 0.42 : 1), 1);
      dummy.updateMatrix();
      hairs.setMatrixAt(index, dummy.matrix);
      const along = x + nx * r * stretch;
      const stripe = Math.sin(along * 3.1 + nz * 1.5 + Math.sin(ny * 3) * 0.8) > 0.55 && along > 1.2;
      colour.copy(part > 4 || along < -0.2 ? cream : stripe ? dark : orange).multiplyScalar(0.8 + random() * 0.4);
      hairs.setColorAt(index, colour);
    }
  });
  hairs.count = index;
  paw.add(hairs);
  // the pink of the toes' pads, seen from below and at their tips
  const pad = new THREE.MeshPhysicalMaterial({color: 0xe0808c, roughness: 0.5, clearcoat: 0.3});
  for (const [x, y, z, r] of partList.slice(5)) {
    const bean = mesh(new THREE.SphereGeometry(r * 0.55, 20, 14), pad, x - r * 0.95, y - r * 0.55, z);
    bean.scale.set(1, 0.8, 0.9);
    paw.add(bean);
  }
  return paw;
}

export function buildGuests() {
  const group = new THREE.Group();
  const ladybird = buildLadybird(), feather = buildFeather(), marble = buildMarble(), paw = buildPaw();
  group.add(ladybird, feather, marble, paw);
  const hide = () => { ladybird.visible = feather.visible = marble.visible = paw.visible = false; };

  return {group, hide,
    // walks round the knob of a top's crown, riding its lean
    ladybird(t, top, height) {
      ladybird.visible = true;
      const angle = t * 0.5;
      const spot = new THREE.Vector3(Math.sin(angle) * 0.28, height - 0.06, Math.cos(angle) * 0.28).applyQuaternion(top.quaternion).add(top.position);
      ladybird.position.copy(spot);
      ladybird.quaternion.copy(top.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle + Math.PI / 2));
      ladybird.scale.setScalar(1.15);
      ladybird.walk(t * 14);
    },
    // circles a top in its wind, rising and turning over
    feather(t, x, z, age) {
      feather.visible = true;
      const angle = t * 1.3, far = 5.6 - smooth(0, 4, age) * 1.2;
      feather.position.set(x + Math.cos(angle) * far, 5.4 + Math.sin(t * 2.3) * 0.8 + age * 0.2, z + Math.sin(angle) * far);
      feather.rotation.set(Math.sin(t * 1.7) * 0.3 - 0.4, Math.sin(t * 1.1) * 0.6 - 0.3, 1.0 + Math.sin(t * 2.9) * 0.35);
      feather.scale.setScalar(1.35);
    },
    // rolls in and is drawn round the middle top, tighter and faster
    marble(t, age) {
      marble.visible = true;
      const far = 4.6 + 9 * Math.exp(-age * 0.8), angle = age * 2.2 + age * age * 0.12;
      marble.position.set(Math.cos(angle) * far, 1.0, Math.sin(angle) * far);
      marble.rotation.set(age * 6, -angle, 0);
      marble.scale.setScalar(1.0);
    },
    // reaches in from the side, waits, taps the air, and draws back
    paw(age) {
      paw.visible = true;
      const near = smooth(0.3, 1.9, age), flinch = smooth(2.6, 2.85, age), leave = smooth(3.4, 4.8, age);
      paw.position.set(12 - near * 8.4 + flinch * 1.6 + leave * 9, 2.3 + Math.sin(near * Math.PI) * 1.2 + flinch * 1.3 * (1 - leave), 1.6);
      paw.rotation.set(0.25, 0.62, 0.12 -Math.sin(Math.max(0, age - 1.9) * 9) * 0.1 * (1 - flinch));
    }};
}
