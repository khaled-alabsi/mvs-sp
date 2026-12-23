// The four guests, one a view at most: a cleaner's broom that dances by itself, a cat made of light spots that walks the floor, a white
// glove that turns the chain's crank, and a paper heart that tumbles by. Each stands on the side of the heart that the eye is on.
import * as THREE from "three";

const matte = (colour, roughness = 0.6) => new THREE.MeshStandardMaterial({color: colour, roughness, metalness: 0.05});
const add = (group, geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  group.add(mesh);
  return mesh;
};

function buildBroom(random) {
  const group = new THREE.Group();
  add(group, new THREE.CylinderGeometry(0.2, 0.2, 6.6, 14), matte(0xc08a50, 0.4), [0, 5.2, 0]);
  add(group, new THREE.SphereGeometry(0.3, 14, 10), matte(0xc0283c, 0.3), [0, 8.6, 0]);
  add(group, new THREE.BoxGeometry(2.5, 0.55, 0.9), matte(0x8a2430, 0.35), [0, 2.0, 0]);
  const straw = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.055, 1.9, 5).translate(0, -0.95, 0), new THREE.MeshStandardMaterial({color: 0xf0c060, roughness: 0.55, emissive: 0x3a2400}), 190);
  const one = new THREE.Object3D();
  for (let number = 0; number < 190; number += 1) {
    const x = (random() - 0.5) * 2.3;
    one.position.set(x, 1.85, (random() - 0.5) * 0.7);
    one.rotation.set((random() - 0.5) * 0.35, 0, x * 0.32 + (random() - 0.5) * 0.2);
    one.scale.set(1, 0.85 + random() * 0.3, 1);
    one.updateMatrix();
    straw.setMatrixAt(number, one.matrix);
  }
  group.add(straw);
  group.pose = (t, beats, beat) => {
    // A hop on each beat, a lean to each side in turn, and a whirl at the end of each second bar
    const whirl = Math.max(0, (beats % 8) - 6) / 2;
    return {hop: Math.abs(Math.sin(beats * Math.PI)) * 1.1, lean: Math.sin(beats * Math.PI) * 0.38, spin: whirl * Math.PI * 2, size: 1.05 + beat * 0.08};
  };
  group.stand = (t, beats, beat, at, facing) => {
    const {hop, lean, spin, size} = group.pose(t, beats, beat);
    group.position.copy(at);
    group.position.y += hop * 0.4;
    group.rotation.set(0, facing + spin, lean);
    group.scale.setScalar(size);
  };
  return group;
}

// The outline of a sitting cat in profile, filled with dots of light
function buildCat() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 96, height: 72});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#fff";
  pen.fill(new Path2D("M14 30 C4 24 4 8 14 4 C18 3 20 8 16 9 C11 12 12 22 20 26 C28 22 50 22 60 26 L62 14 L68 4 L72 13 L80 13 L86 4 L88 18 C94 26 90 38 80 40 L76 46 L76 68 L68 68 L67 52 L60 50 L58 68 L50 68 L50 50 L34 50 L34 68 L26 68 L25 50 L20 68 L12 68 L17 44 C14 40 14 34 14 30 Z"));
  const dots = pen.getImageData(0, 0, 96, 72).data;
  const spotList = [];
  for (let y = 1; y < 72; y += 3) for (let x = 1 + ((y - 1) / 3 % 2) * 1.5; x < 96; x += 3) if (dots[(y * 96 + Math.floor(x)) * 4 + 3] > 120) spotList.push([(x - 48) * 0.085, (68 - y) * 0.085]);
  const group = new THREE.Group();
  const cat = new THREE.InstancedMesh(new THREE.CircleGeometry(0.14, 10), new THREE.MeshBasicMaterial({transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}), spotList.length);
  const eyes = new THREE.MeshBasicMaterial({color: 0x102018, side: THREE.DoubleSide});
  const colour = new THREE.Color(), one = new THREE.Object3D();
  cat.frustumCulled = false;
  group.add(cat);
  const eye = add(group, new THREE.CircleGeometry(0.2, 12), eyes, [(81 - 48) * 0.085, (68 - 23) * 0.085, 0.02]);
  group.stand = (t, beats, beat, at, facing) => {
    spotList.forEach(([x, y], number) => {
      // It walks: the legs below swing in pairs, the tail above its back waves
      const isLeg = y < 1.6;
      const swing = isLeg ? Math.sin(beats * Math.PI + (x > 0.8 ? 0 : x > -0.5 ? Math.PI : x > -2 ? Math.PI : 0)) * (1.6 - y) * 0.4 : 0;
      const tail = x < -2.2 && y > 3 ? Math.sin(t * 3 + y) * (y - 3) * 0.3 : 0;
      one.position.set(x + swing + tail, y, 0);
      one.scale.setScalar(1 + 0.25 * Math.sin(number * 7 + t * 5));
      one.updateMatrix();
      cat.setMatrixAt(number, one.matrix);
      cat.setColorAt(number, colour.set(number % 9 === 0 ? 0xffd070 : 0x70e8ff).multiplyScalar(0.85 + beat * 0.5));
    });
    eye.visible = Math.sin(t * 1.3) < 0.96;
    cat.instanceMatrix.needsUpdate = true;
    cat.instanceColor.needsUpdate = true;
    group.position.copy(at);
    group.position.y += Math.abs(Math.sin(beats * Math.PI)) * 0.15;
    group.rotation.set(0, facing, 0);
    group.scale.setScalar(1);
  };
  return group;
}

function buildGlove() {
  const group = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({color: 0xd9a24a, metalness: 1, roughness: 0.24});
  add(group, new THREE.CylinderGeometry(0.35, 0.8, 5, 16), brass, [0, 2.5, -0.6]);
  const wheel = new THREE.Group();
  wheel.position.set(0, 5, 0);
  add(wheel, new THREE.TorusGeometry(2, 0.22, 10, 48), brass);
  for (let spoke = 0; spoke < 5; spoke += 1) {
    const turn = (spoke / 5) * Math.PI * 2;
    add(wheel, new THREE.CylinderGeometry(0.11, 0.11, 2, 8), brass, [-Math.sin(turn), Math.cos(turn), 0], [0, 0, turn]);
  }
  add(wheel, new THREE.SphereGeometry(0.45, 16, 12), brass);
  add(wheel, new THREE.CylinderGeometry(0.16, 0.16, 1.3, 10), brass, [0, 2, 0.6], [Math.PI / 2, 0, 0]);
  group.add(wheel);
  // The glove: a plump palm, four round fingers curled over the handle, a thumb and a flared cuff
  const white = new THREE.MeshStandardMaterial({color: 0xf2ead8, roughness: 0.5, emissive: 0x2a261c});
  const hand = new THREE.Group();
  const palm = add(hand, new THREE.SphereGeometry(0.75, 20, 14), white, [0, -0.15, 0]);
  palm.scale.set(1, 0.95, 0.75);
  for (let finger = 0; finger < 4; finger += 1) add(hand, new THREE.TorusGeometry(0.48, 0.2, 10, 20, Math.PI * 1.15), white, [-0.57 + finger * 0.38, 0.35, -0.02], [0, Math.PI / 2, -0.1]);
  add(hand, new THREE.CapsuleGeometry(0.24, 0.6, 6, 12), white, [0.72, -0.1, 0.35], [0.3, 0, -0.8]);
  add(hand, new THREE.CylinderGeometry(0.55, 0.95, 1.1, 24), white, [0, -1.3, 0]);
  add(hand, new THREE.TorusGeometry(0.95, 0.13, 8, 32), new THREE.MeshStandardMaterial({color: 0xc02a44, roughness: 0.4}), [0, -1.82, 0], [Math.PI / 2, 0, 0]);
  for (const x of [-0.28, 0, 0.28]) add(hand, new THREE.BoxGeometry(0.07, 0.8, 0.06), matte(0x403830), [x, -0.25, 0.57]);
  group.add(hand);
  group.stand = (t, beats, beat, at, facing) => {
    const turn = beats * Math.PI / 2;
    wheel.rotation.z = turn;
    hand.position.set(-Math.sin(turn) * 2, 5 + Math.cos(turn) * 2 - 0.25, 0.95);
    hand.rotation.z = Math.sin(turn) * 0.3;
    group.position.copy(at);
    group.rotation.set(0, facing, 0);
    group.scale.setScalar(1);
  };
  return group;
}

// A heart folded from one sheet of paper: two flat wings that meet in a crease
function buildPaper() {
  const group = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({color: 0xf02850, roughness: 0.85, emissive: 0x500818, side: THREE.DoubleSide, flatShading: true});
  const red = new THREE.MeshStandardMaterial({color: 0xfff0d8, roughness: 0.7, emissive: 0x605040, side: THREE.DoubleSide});
  const half = new THREE.Shape();
  half.moveTo(0, -2.2);
  half.bezierCurveTo(1.3, -0.9, 2.5, 0.1, 2.3, 1.1);
  half.bezierCurveTo(2.1, 2.2, 0.6, 2.2, 0, 1.0);
  const wingList = [-1, 1].map((side) => {
    const wing = new THREE.Group();
    const sheet = add(wing, new THREE.ShapeGeometry(half, 24), paper);
    const edge = add(wing, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(half.getPoints(30).map((p) => new THREE.Vector3(p.x, p.y, 0))), 90, 0.09, 6), red);
    sheet.scale.x = edge.scale.x = side;
    group.add(wing);
    return {wing, side};
  });
  group.stand = (t, beats, beat, at, facing) => {
    for (const {wing, side} of wingList) wing.rotation.y = side * (0.22 + 0.2 * Math.sin(beats * Math.PI));
    group.position.copy(at);
    group.position.y += Math.sin(t * 0.55) * 0.5;
    group.rotation.set(Math.sin(t * 0.8) * 0.12, facing + Math.sin(t * 0.9) * 0.25, Math.sin(t * 0.6) * 0.22);
    group.scale.setScalar(1.05);
  };
  return group;
}

export const GUEST_NAMES = ["broom", "cat", "glove", "paper"];

export function buildGuests(random) {
  const guestDict = {broom: buildBroom(random), cat: buildCat(), glove: buildGlove(), paper: buildPaper()};
  const group = new THREE.Group();
  group.add(...Object.values(guestDict));
  const at = new THREE.Vector3(), forward = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  // How each guest is shown: its own height, the lowest point of it, the share of half the picture's height it takes, and its side
  const PLACE = {broom: {tall: 9, foot: 0, share: 0.95, side: 1}, cat: {tall: 4.6, foot: 0, share: 0.55, side: -1},
                 glove: {tall: 7.2, foot: 0, share: 0.9, side: -1}, paper: {tall: 4.4, foot: -2.2, share: 0.5, side: 1}};
  const FAR = 9;
  // `name` or null. A guest is placed by where it is to stand in the picture: beside the heart, toward a lower corner, facing the eye.
  // `halfTan` is the tangent of half the picture's height in view
  const show = (t, name, {beats, beat, camera, halfTan, isTall}) => {
    for (const [other, guest] of Object.entries(guestDict)) guest.visible = other === name;
    if (!name) return;
    const {tall, foot, share, side} = PLACE[name];
    camera.updateMatrixWorld();
    camera.matrixWorld.extractBasis(right, up, forward);
    const half = FAR * halfTan;
    const scale = (share * (isTall ? 0.62 : 1) * half) / tall;
    const across = side * (isTall ? 0.62 : 0.68) * half * camera.aspect + (name === "cat" ? Math.sin(t * 0.3) * 0.9 : 0);
    const low = name === "paper" ? -0.05 : -0.9;
    at.copy(camera.position).addScaledVector(forward, -FAR).addScaledVector(right, across).addScaledVector(up, low * half);
    const guest = guestDict[name];
    guest.stand(t, beats, beat, at, Math.atan2(camera.position.x - at.x, camera.position.z - at.z));
    guest.scale.multiplyScalar(scale);
    guest.position.y -= foot * scale;
  };
  return {group, show};
}
