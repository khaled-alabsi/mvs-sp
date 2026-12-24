// The guests of the effect `silentfilm`, one a view at most: a paper gull, a wooden fish on a stick, a cat of card and a spotlight that
// follows the wrong thing. And the blossom that overgrows the stage at the end.
import * as THREE from "three";
import {canvas, cutout, painted, plyEdge, rope, ropePaint, twoFaced} from "./silentfilm-paint.js";
import {mix, smooth} from "./song.js";

export function buildGuests(random) {
  const edge = plyEdge(random);
  const ropes = ropePaint();
  const two = (grey, colour, more) => twoFaced(painted(random, grey, more), painted(random, colour, more), {roughness: 0.8});

  const gull = new THREE.Group();
  const white = two(0xe8e6e0, 0xfaf6ec, {turn: 0.2});
  const slate = two(0x8a8884, 0x6a8ab0, {turn: 0.2});
  gull.add(cutout([[-1.5, 0.1], [-0.9, 0.3], [0, 0.32], [0.6, 0.55], [0.95, 0.5], [1.45, 0.34], [0.95, 0.22], [0.6, -0.15], [-0.1, -0.3], [-0.9, -0.1], [-1.6, -0.3]], white, edge, {deep: 0.26}));
  const beak = cutout([[1.35, 0.42], [1.85, 0.3], [1.38, 0.24]], two(0x6a6864, 0xf0a020), edge, {deep: 0.14});
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({color: 0x101010}));
  eye.position.set(0.9, 0.4, 0.17);
  gull.add(beak, eye);
  const wings = [0.2, -0.2].map((z, number) => {
    const wing = new THREE.Group();
    wing.add(cutout([[-0.5, 0], [0.35, 0], [0.2, 0.75], [-0.25, 1.5], [-1.15, 2.1], [-0.95, 1.6], [-1.2, 1.45], [-0.85, 1.1], [-1.05, 0.9], [-0.7, 0.55]], number ? slate : white, edge, {deep: 0.07}));
    wing.position.set(0, 0.15, z);
    gull.add(wing);
    return wing;
  });
  gull.add(rope([0, 0.4, 0], [0, 14, 0], {thick: 0.016, material: ropes}));

  const fish = new THREE.Group();
  const scales = (pen, size) => {
    pen.strokeStyle = "rgba(40,30,20,0.5)"; pen.lineWidth = 6;
    for (let y = 40; y < size; y += 44) for (let x = (y / 44) % 2 ? 0 : 30; x < size * 0.68; x += 60) { pen.beginPath(); pen.arc(x, y, 30, -1.2, 1.2); pen.stroke(); }
    pen.fillStyle = "#f4f0e4"; pen.beginPath(); pen.arc(size * 0.82, size * 0.4, 36, 0, 7); pen.fill();
    pen.fillStyle = "#141414"; pen.beginPath(); pen.arc(size * 0.83, size * 0.4, 16, 0, 7); pen.fill();
  };
  fish.add(cutout([[-1.9, 0.75], [-1.05, 0.15], [-0.4, 0.55], [0.4, 0.75], [1.25, 0.4], [1.7, 0], [1.25, -0.45], [0.4, -0.7], [-0.4, -0.5], [-1.05, -0.15], [-1.9, -0.75], [-1.6, 0]], two(0x9a968e, 0xf06a2a, {turn: 0, extra: scales}), edge, {deep: 0.22}));
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7, 10), two(0x8a8078, 0x8a5a30));
  stick.position.y = -3.9;
  fish.add(stick);

  const cat = new THREE.Group();
  const fur = two(0x3e3c40, 0x3a2430, {turn: 1.3, wild: 0.5});
  cat.add(cutout([[-0.75, 0], [0.75, 0], [0.85, 0.5], [0.6, 1.2], [0.35, 1.55], [0.62, 1.85], [0.66, 2.55], [0.38, 2.3], [0, 2.38], [-0.38, 2.3], [-0.66, 2.55], [-0.62, 1.85], [-0.35, 1.55], [-0.6, 1.2], [-0.85, 0.5]], fur, edge, {deep: 0.24}));
  for (const half of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({color: 0xf0e070, emissive: 0x807020, roughness: 0.2}));
    lamp.position.set(half * 0.24, 1.96, 0.14);
    lamp.scale.set(1, 0.85, 0.4);
    const slit = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({color: 0x101008}));
    slit.position.set(half * 0.24, 1.96, 0.19);
    slit.scale.set(0.3, 1, 0.3);
    cat.add(lamp, slit);
  }
  const tail = new THREE.Group();
  tail.add(cutout([[0, -0.14], [0.8, -0.05], [1.25, 0.5], [1.2, 1.3], [1.45, 1.7], [1.05, 1.62], [0.9, 1.2], [0.95, 0.6], [0.65, 0.25], [0, 0.18]], fur, edge, {deep: 0.14}));
  tail.position.set(0.7, 0.3, -0.05);
  cat.add(tail);

  const spot = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.1, 20, 40, 1, true).translate(0, -10, 0), new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec3 at, side, look; void main() { at = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "varying vec3 at, side, look; void main() { float face = abs(dot(normalize(side), normalize(look))); gl_FragColor = vec4(vec3(1.0, 0.92, 0.7) * pow(face, 2.0) * 0.22 * smoothstep(-20.0, -2.0, at.y), 1.0); }"}));
  const pool = new THREE.SpotLight(0xfff0c8, 500, 30, 0.12, 0.3, 1.3);
  spot.add(beam, pool, pool.target);

  const group = new THREE.Group();
  group.add(gull, fish, cat, spot);
  const up = new THREE.Vector3(0, -1, 0);
  // `kind` of this view, `u` how far through it
  group.show = (kind, u, t, pulse) => {
    gull.visible = kind === "gull";
    fish.visible = kind === "fish";
    cat.visible = kind === "cat";
    spot.visible = kind === "spot";
    gull.position.set(-10 + u * 19, 9.5 + Math.sin(t * 2) * 0.5 + pulse * 0.4, -3);
    gull.rotation.z = Math.sin(t * 2.3) * 0.08;
    wings.forEach((wing, number) => { wing.rotation.x = (number ? -1 : 1) * (0.5 + Math.sin(t * 7) * 0.6 + pulse * 0.3); });
    fish.position.set(7.5 - u * 2, 1.2 + Math.sin(Math.min(1, u * 1.3) * Math.PI) * 3.4 + pulse * 0.6, 4.4);
    fish.rotation.z = Math.sin(t * 3.3) * 0.2;
    cat.position.set(10.8 - smooth(0, 0.35, u) * 3.4, pulse * 0.25, 5.4);
    tail.rotation.z = Math.sin(t * 3) * 0.3 - pulse * 0.4;
    cat.rotation.z = pulse * 0.04;
    // the spot hunts about and never finds the horn
    spot.position.set(8, 17, 9);
    const aim = new THREE.Vector3(Math.sin(t * 1.7) * 8 + 2, 0, Math.cos(t * 1.1) * 4 - 1).sub(spot.position);
    beam.quaternion.setFromUnitVectors(up, aim.clone().normalize());
    pool.target.position.copy(aim);
  };
  return group;
}

// blossoms and leaves that open over the stage and everything standing on it
export function buildBlossom(random) {
  const group = new THREE.Group();
  const petal = new THREE.Shape();
  petal.moveTo(0, 0);
  for (let n = 0; n <= 60; n += 1) { const a = (n / 60) * Math.PI * 2; const r = 0.22 + 0.11 * Math.abs(Math.cos(a * 2.5)); petal.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  const flower = new THREE.ShapeGeometry(petal);
  const at = flower.attributes.position;
  for (let number = 0; number < at.count; number += 1) at.setZ(number, (at.getX(number) ** 2 + at.getY(number) ** 2) * 1.4);
  flower.computeVertexNormals();
  const COUNT = 1500;
  const ALL = COUNT + 1100;
  const heads = new THREE.InstancedMesh(flower, new THREE.MeshStandardMaterial({roughness: 0.55, side: THREE.DoubleSide, emissive: 0x2a1410}), ALL);
  const hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshStandardMaterial({color: 0xffd020, emissive: 0x6a4a00}), ALL);
  const leaf = new THREE.SphereGeometry(0.34, 8, 4).scale(1, 0.42, 0.12);
  const leaves = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({color: 0x3a9a34, roughness: 0.6}), ALL);
  const colours = [0xff4a6a, 0xff8a1a, 0xfff0f0, 0xc050ff, 0xff2a2a, 0x40a0ff, 0xff70c0];
  // clumps: along the apron and the floor, up the pillars, over the arch
  const spots = Array.from({length: COUNT}, (_, number) => {
    const where = number % 10;
    if (where < 4) { const x = (random() - 0.5) * 30; return {x, y: 0.05 + random() ** 2 * 0.9 * (Math.abs(x) / 8), z: -11 + random() * 18 * (Math.abs(x) > 7 ? 1 : 0.25) + (Math.abs(x) > 7 ? 0 : -1.5), tilt: -1.2}; }
    if (where < 7) { const half = random() < 0.5 ? -1 : 1; const y = random() * 14; return {x: half * (13.8 + Math.sin(y * 1.6) * 1.2 + random() * 0.8), y, z: 8.9 + random() * 0.4, tilt: 0}; }
    if (where < 9) { const x = (random() - 0.5) * 30; return {x, y: 13.4 + Math.sin(x * 0.9) * 0.5 + random() * 1.1, z: 8.7 + random() * 0.3, tilt: 0}; }
    return {x: (random() - 0.5) * 30, y: -1.2 - random() * 1.4, z: 8.8, tilt: 0};
  });
  // five garlands swung across the stage, one behind another, and posies on the boards
  for (let number = COUNT; number < ALL; number += 1) {
    if (number < COUNT + 750) {
      const swag = number % 5;
      const u = random();
      const [left, right] = [[-13.5, -1], [1, 13.5], [-8, 8], [-13, 5], [-5, 13]][swag];
      const sag = Math.sin(u * Math.PI) * (2.2 + swag * 0.35);
      spots.push({x: mix(left, right, u) + (random() - 0.5) * 0.4, y: 13.6 - sag + (random() - 0.5) * 0.55, z: 6.5 - swag * 3.3 + (random() - 0.5) * 0.4, tilt: 0});
    } else {
      const bunch = number % 14;
      const [cx, cz] = [-12.5 + bunch * 1.95, 6.2 - (bunch % 3) * 1.1];
      const a = random() * 6.283;
      const r = random() ** 0.5 * 0.9;
      spots.push({x: cx + Math.cos(a) * r, y: 0.25 + (1 - r) * random() * 1.1, z: cz + Math.sin(a) * r * 0.6, tilt: -0.5});
    }
  }
  spots.forEach((spot, number) => {
    heads.setColorAt(number, new THREE.Color(colours[Math.floor(random() * colours.length)]));
    spot.size = 0.4 + random() * 0.55;
    spot.turn = random() * 7;
    spot.late = random();
  });
  for (const mesh of [heads, hearts, leaves]) { mesh.frustumCulled = false; mesh.castShadow = true; group.add(mesh); }
  // butterflies, petals on the air and shafts of morning from the upper left
  const wing = new THREE.Shape();
  wing.moveTo(0, 0);
  wing.bezierCurveTo(0.2, 0.65, 0.85, 0.7, 0.75, 0.2);
  wing.bezierCurveTo(0.7, 0.02, 0.4, 0, 0.3, -0.03);
  wing.bezierCurveTo(0.65, -0.12, 0.55, -0.55, 0.25, -0.45);
  wing.lineTo(0, -0.05);
  const wingShape = new THREE.ShapeGeometry(wing, 10).rotateX(-Math.PI / 2);
  const FLIERS = 46;
  const wings = [0, 1].map(() => new THREE.InstancedMesh(wingShape, new THREE.MeshStandardMaterial({roughness: 0.6, side: THREE.DoubleSide, emissive: 0x3a2a18}), FLIERS));
  const BRIGHT = [0xffa018, 0x30c8ff, 0xffe830, 0xff58b0, 0xf8f4ff];
  const fliers = Array.from({length: FLIERS}, (_, number) => {
    for (const mesh of wings) mesh.setColorAt(number, new THREE.Color(BRIGHT[number % 5]));
    return {x: (random() - 0.5) * 24, y: 2 + random() * 10, z: -8 + random() * 15, at: random() * 7, size: 0.55 + random() * 0.6};
  });
  const PETALS = 500;
  const petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.13, 7).scale(1, 0.65, 1), new THREE.MeshStandardMaterial({color: 0xffc8dc, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x6a3040}), PETALS);
  const falling = Array.from({length: PETALS}, () => ({x: (random() - 0.5) * 30, y: random() * 15, z: -10 + random() * 19, speed: 0.6 + random(), at: random() * 7}));
  const shaftMap = canvas(128, 512, (pen) => {
    const across = pen.createLinearGradient(0, 0, 128, 0);
    across.addColorStop(0, "rgba(255,230,160,0)"); across.addColorStop(0.5, "rgba(255,230,160,1)"); across.addColorStop(1, "rgba(255,230,160,0)");
    pen.fillStyle = across; pen.fillRect(0, 0, 128, 512);
    const down = pen.createLinearGradient(0, 0, 0, 512);
    down.addColorStop(0, "rgba(0,0,0,0)"); down.addColorStop(1, "rgba(0,0,0,1)");
    pen.fillStyle = down; pen.fillRect(0, 0, 128, 512);
  });
  const shine = new THREE.MeshBasicMaterial({map: shaftMap, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
  const shafts = [0, 1, 2, 3, 4].map((number) => {
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1.4 + (number % 3), 26), shine);
    shaft.position.set(-10 + number * 4.6, 8, -5 + (number % 2) * 6);
    shaft.rotation.z = 0.52;
    group.add(shaft);
    return shaft;
  });
  for (const mesh of [...wings, petals]) { mesh.frustumCulled = false; group.add(mesh); }
  const side = new THREE.Matrix4();

  const holder = new THREE.Object3D();
  group.show = (grow, t, pulse) => {
    group.visible = grow > 0;
    if (!group.visible) return;
    shine.opacity = grow * (0.09 + pulse * 0.05);
    shafts.forEach((shaft, number) => { shaft.position.x = -10 + number * 4.6 + Math.sin(t * 0.3 + number) * 0.8; });
    fliers.forEach(({x, y, z, at, size}, number) => {
      holder.position.set(x + Math.sin(t * 0.7 + at) * 2.2, y + Math.sin(t * 1.9 + at * 2) * 0.8, z + Math.cos(t * 0.6 + at) * 1.6);
      // tipped towards the hall, so the wings are seen
      holder.rotation.set(1 + Math.sin(t + at) * 0.2, 0, Math.sin(t * 0.8 + at) * 0.5);
      holder.scale.setScalar(size * smooth(0.2, 0.7, grow) * 1.25 + 1e-4);
      holder.updateMatrix();
      const flap = Math.sin(t * 13 + at * 3) * 0.75 + 0.3;
      wings.forEach((mesh, hand) => {
        side.makeRotationZ(hand ? -flap : flap);
        if (hand) side.scale(new THREE.Vector3(-1, 1, 1));
        mesh.setMatrixAt(number, holder.matrix.clone().multiply(side));
      });
    });
    falling.forEach(({x, y, z, speed, at}, number) => {
      holder.position.set(x + Math.sin(t * speed + at) * 0.9, ((y - t * speed * 0.9) % 15 + 15) % 15, z + Math.cos(t * 0.8 + at) * 0.5);
      holder.rotation.set(t * 2 * speed + at, at, t * speed);
      holder.scale.setScalar(grow + 1e-4);
      holder.updateMatrix();
      petals.setMatrixAt(number, holder.matrix);
    });
    for (const mesh of [...wings, petals]) mesh.instanceMatrix.needsUpdate = true;
    spots.forEach(({x, y, z, tilt, size, turn, late}, number) => {
      const open = smooth(late * 0.7, late * 0.7 + 0.3, grow);
      holder.position.set(x, y, z);
      holder.rotation.set(tilt + Math.sin(t * 1.5 + turn) * 0.1, Math.sin(turn) * 0.4, turn);
      holder.scale.setScalar(Math.max(0.001, open * size * (1 + pulse * 0.25)));
      holder.updateMatrix();
      heads.setMatrixAt(number, holder.matrix);
      holder.position.z += 0.05;
      holder.updateMatrix();
      hearts.setMatrixAt(number, holder.matrix);
      holder.position.set(x + Math.cos(turn) * 0.28, y + Math.sin(turn) * 0.2, z - 0.06);
      holder.updateMatrix();
      leaves.setMatrixAt(number, holder.matrix);
    });
    heads.instanceMatrix.needsUpdate = hearts.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
  };
  return group;
}
