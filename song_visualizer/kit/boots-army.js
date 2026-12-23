// The march: ranks of empty boots and shoes to the horizon, made as the red pair is made (leather, seams, laces, soles), worn
// and dull, all landing on one beat with dust and light under every step. And the last grey wall, which breaks as it falls.
import * as THREE from "three";
import {buildBoot} from "./boots-boot.js";
import {buildCards, buildPuffMap} from "./boots-dust.js";
import {clamp, mix, smooth} from "./song.js";

const hash = (number) => { const value = Math.sin(number * 67.13 + 0.9) * 31718.927; return value - Math.floor(value); };
const RANK = {x: 5.0, z: 8.2, half: 290, back: 200, ahead: 330};
const STEP = 4;                                                              // the red boots' stride in the march, a beat
// leather and how high the shaft stands: 0 the high boot, 2.4 an ankle boot, 3.9 a shoe
const KINDS = [[0x6a4226, 0], [0x2c2a30, 0], [0x9a764e, 2.4], [0x4e2a20, 3.9], [0x47525a, 0], [0x574032, 2.4]];

// grain and creases of old leather, and of the dust on it
const grainMap = () => {
  const picture = Object.assign(document.createElement("canvas"), {width: 256, height: 256});
  const pen = picture.getContext("2d");
  pen.fillStyle = "#888";
  pen.fillRect(0, 0, 256, 256);
  for (let n = 0; n < 2600; n += 1) {
    pen.fillStyle = hash(n) > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.4)";
    pen.beginPath(); pen.arc(hash(n + 0.2) * 256, hash(n + 0.4) * 256, 0.7 + hash(n + 0.6) * 1.8, 0, 7); pen.fill();
  }
  for (let n = 0; n < 90; n += 1) {
    const x = hash(n + 5) * 256, y = hash(n + 6) * 256, long = 14 + hash(n + 7) * 50;
    pen.strokeStyle = "rgba(0,0,0,0.55)";
    pen.lineWidth = 1 + hash(n + 8) * 1.4;
    pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + long / 2, y + (hash(n + 9) - 0.5) * 16, x + long, y + (hash(n + 10) - 0.5) * 8); pen.stroke();
  }
  const map = new THREE.CanvasTexture(picture);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};
// gives the leather a place for its grain, and rubs its colour pale and dirty in patches
const age = (geometry, seed) => {
  const spot = geometry.attributes.position, tone = geometry.attributes.color;
  const uv = new Float32Array(spot.count * 2);
  const patch = (x, y, z) => Math.sin(x * 3.1 + seed + Math.sin(z * 2.3)) * Math.sin(y * 2.2 + seed * 2) * Math.sin(z * 1.9 + x);
  for (let n = 0; n < spot.count; n += 1) {
    const x = spot.getX(n), y = spot.getY(n), z = spot.getZ(n);
    uv.set([(x + z) * 0.42, y * 0.42], n * 2);
    const rubbed = smooth(0.12, 0.6, patch(x, y, z)) * 0.5 + smooth(1.8, 0.8, y) * 0.35;
    const worn = 0.85 + hash(n + seed) * 0.3;
    tone.setXYZ(n, mix(tone.getX(n) * worn, 0.2, rubbed * 0.55), mix(tone.getY(n) * worn, 0.16, rubbed * 0.55), mix(tone.getZ(n) * worn, 0.12, rubbed * 0.55));
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
};

export function buildArmy(random) {
  const group = new THREE.Group();
  const grain = grainMap();
  const leather = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.6, bumpMap: grain, bumpScale: 2.4, roughnessMap: grain, envMapIntensity: 0.75, side: THREE.DoubleSide});
  const dark = new THREE.MeshBasicMaterial({color: 0x0d0907, side: THREE.BackSide});
  const under = new THREE.MeshStandardMaterial({color: 0x232124, roughness: 0.75, side: THREE.DoubleSide});

  // ---------- the places ----------
  const places = [];
  for (let z = -RANK.back; z < RANK.ahead; z += RANK.z) {
    for (let x = -RANK.half; x < RANK.half; x += RANK.x) {
      const gx = x + RANK.x / 2 + (random() - 0.5) * 0.5, gz = z + (random() - 0.5) * 0.7;
      // the ranks stand open for the red pair and in front of it
      if (Math.abs(gx) < 8.6 && gz > -12) continue;
      const far = Math.hypot(gx, gz);
      places.push({x: gx, z: gz, tier: far < 42 ? 0 : far < 115 ? 1 : 2, kind: Math.floor(random() * KINDS.length), foot: Math.round((x + RANK.half) / RANK.x) % 2, size: 0.84 + random() * 0.16});
    }
  }
  const DETAIL = [0.62, 0.16, 0.07];
  const setList = [];
  KINDS.forEach(([colour, top], kind) => {
    DETAIL.forEach((detail, tier) => {
      const mine = places.filter((one) => one.kind === kind && one.tier === tier);
      const boot = buildBoot(kind % 2 ? 1 : -1, colour, {detail, top});
      const names = tier === 2 ? ["patent", "rubber"] : Object.keys(boot.meshDict);
      const meshes = names.map((name) => {
        const from = boot.meshDict[name];
        const geometry = name === "patent" ? age(from.geometry, kind * 7 + 1) : from.geometry;
        const material = name === "patent" ? leather : name === "lining" ? dark : name === "tread" ? under : from.material;
        const mesh = new THREE.InstancedMesh(geometry, material, mine.length);
        mesh.castShadow = tier === 0;
        mesh.receiveShadow = tier === 0;
        mesh.frustumCulled = false;
        group.add(mesh);
        return mesh;
      });
      setList.push({meshes, mine});
    });
  });

  // ---------- the light and the dust of each landing, one set for the left feet and one for the right ----------
  const near = places.filter((one) => one.tier < 2);
  const puff = buildPuffMap();
  const steps = [0, 1].map((foot) => {
    const mine = near.filter((one) => one.foot === foot);
    const light = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: buildPuffMap(0.2), color: new THREE.Color(foot ? 0xff2a86 : 0xff8416).multiplyScalar(3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), mine.length);
    light.frustumCulled = false;
    const close = mine.filter((one) => one.tier === 0);
    const dust = buildCards(puff, 0xc4bccb, close.length * 3, {opacity: 1});
    group.add(light, dust.mesh);
    return {mine, light, close, dust};
  });

  const one = new THREE.Object3D();
  const spotOf = [];
  // `beat`: the song's beats counted from a landing of the march; `origin`: where the pair stood at that landing;
  // `come` 0 to 1: the ranks rise out of the floor, the near ones first
  // `stop`: no rank stands beyond this z, where the wall is
  const update = ({origin, beat, come, camera, stop}) => {
    group.visible = come > 0;
    if (!group.visible) return;
    const eye = camera.position;
    // a boot goes forward two strides while it is in the air, then stands
    const goneOf = (foot) => {
      const phase = ((beat + foot) % 2 + 2) % 2, cycle = Math.floor((beat + foot) / 2);
      const u = clamp(phase - 1);
      return {since: phase < 1 ? phase : 9, lift: phase > 1 ? Math.sin(u * Math.PI) : 0, pitch: phase > 1 ? Math.sin(u * Math.PI * 2) * -0.32 : 0, z: origin.z + STEP * 2 * (cycle + smooth(0, 1, u)) - (foot ? STEP : 0)};
    };
    const gait = [goneOf(0), goneOf(1)];
    const place = (spot) => {
      const step = gait[spot.foot];
      spotOf[0] = origin.x + spot.x;
      spotOf[1] = -(1 - smooth(0, 1, come * 1.8 - Math.hypot(spot.x, spot.z) / 400)) * 14;
      spotOf[2] = step.z + spot.z;
      return step;
    };
    for (const {meshes, mine} of setList) {
      mine.forEach((spot, n) => {
        const step = place(spot);
        one.position.set(spotOf[0], spotOf[1] + step.lift * 2.3, spotOf[2]);
        one.rotation.set(step.pitch, 0, 0);
        const close = spotOf[2] > stop || (eye.y < 13 && Math.hypot(spotOf[0] - eye.x, spotOf[2] + 1 - eye.z) < 6.5);
        one.scale.setScalar(close ? 0 : spot.size);
        one.updateMatrix();
        for (const mesh of meshes) mesh.setMatrixAt(n, one.matrix);
      });
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    }
    steps.forEach(({mine, light, close, dust}, foot) => {
      const {since} = gait[foot];
      light.visible = since < 1;
      dust.mesh.visible = since < 1;
      if (since >= 1) return;
      light.material.opacity = Math.exp(-since * 1.6);
      dust.material.opacity = (1 - since) ** 1.4;
      mine.forEach((spot, n) => {
        place(spot);
        one.position.set(spotOf[0], 0.08, spotOf[2] + 1.1);
        one.rotation.set(0, 0, 0);
        const hidden = spotOf[1] < -0.1 || spotOf[2] > stop;
        one.scale.set(hidden ? 0 : 10 + since * 4, 1, hidden ? 0 : 14 + since * 4);
        one.updateMatrix();
        light.setMatrixAt(n, one.matrix);
      });
      light.instanceMatrix.needsUpdate = true;
      close.forEach((spot, n) => {
        place(spot);
        for (let k = 0; k < 3; k += 1) {
          const turn = hash(n * 3 + k) * 6.283, out = 1.4 + since * (1.4 + hash(n + k * 17) * 2);
          const x = spotOf[0] + Math.cos(turn) * out, z = spotOf[2] + 1.1 + Math.sin(turn) * out * 1.6;
          dust.set(n * 3 + k, x, 0.5 + since * (0.6 + hash(n + k) * 1.4), z, Math.hypot(x - eye.x, z - eye.z) < 9 ? 0 : (1.6 + since * 3.4) * spot.size, camera, turn + since);
        }
      });
      dust.done();
    });
  };
  return {group, update};
}

// the last grey wall: broken pieces that stand fitted together, tip over as one, then come apart and lie where they land
export function buildWall(materials, random) {
  const group = new THREE.Group();
  const WIDE = 190, ROW = 5.4, ROWS = 6;
  const shapes = Array.from({length: 5}, (_, kind) => {
    const jag = (n) => (hash(kind * 13 + n) - 0.5) * 0.14;
    const outline = [[-0.5, -0.5], [jag(1), -0.5 + jag(2)], [0.5, -0.5], [0.5 + jag(3), jag(4)], [0.5, 0.5], [jag(5), 0.5 + jag(6)], [-0.5, 0.5], [-0.5 + jag(7), jag(8)]];
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(shape, {depth: 1, bevelEnabled: false}).translate(0, 0, -0.5);
  });
  const material = materials.wall.clone();
  material.color.set(0x8d919c);
  material.map = materials.wall.map.clone();
  material.map.wrapS = material.map.wrapT = THREE.RepeatWrapping;
  material.map.repeat.set(0.9, 0.9);
  const pieces = [];
  for (let row = 0; row < ROWS; row += 1) {
    let x = -WIDE / 2 - (row % 2) * 2.5;
    while (x < WIDE / 2) {
      const wide = 7 + random() * 7;
      pieces.push({kind: Math.floor(random() * shapes.length), x: x + wide / 2, y: row * ROW + ROW / 2, wide: wide - 0.14, high: ROW - 0.14 + (row === ROWS - 1 ? random() * 2.6 : 0),
        side: (random() - 0.5) * 7, out: 1 + random() * 6, up: random() * 3,spin: [(random() - 0.5) * 6, (random() - 0.5) * 3, (random() - 0.5) * 4], late: random() * 0.22});
      x += wide;
    }
  }
  const meshes = shapes.map((shape, kind) => {
    const mine = pieces.filter((piece) => piece.kind === kind);
    const mesh = new THREE.InstancedMesh(shape, material, mine.length);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    // every block its own grey, so the joints and the pieces read
    const tone = new THREE.Color();
    mine.forEach((piece, n) => { const grey = 0.55 + hash(n * 7 + kind) * 0.65; mesh.setColorAt(n, tone.setRGB(grey * 0.9, grey, grey * 1.05)); });
    group.add(mesh);
    return {mesh, mine};
  });
  // a row of lamps along its top, which come down with it
  const crown = Array.from({length: 24}, (_, n) => {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({color: new THREE.Color(3, 2.1, 0.8)}));
    lamp.userData.x = -WIDE / 2 + n * WIDE / 23;
    group.add(lamp);
    return lamp;
  });
  const dust = buildCards(buildPuffMap(), 0xb8b2c2, 170, {opacity: 0.8});
  group.add(dust.mesh);
  const one = new THREE.Object3D();
  const GRAVITY = 42;
  // `fell`: seconds since it began to go, below 0 it stands; `z`: where its foot is
  const update = (z, fell, camera) => {
    for (const {mesh, mine} of meshes) {
      mine.forEach((piece, n) => {
        // it tips about its foot, faster and faster, the lower rows a little sooner
        const tipAt = fell - Math.abs(piece.x) * 0.002;
        const apart = 0.34 + piece.late + (1 - piece.y / (ROWS * ROW)) * 0.3;
        const lean = clamp(Math.min(tipAt, apart) / 1.1) ** 2 * 1.5;
        let px = piece.x, py = piece.y * Math.cos(lean), pz = z + piece.y * Math.sin(lean), rx = lean, ry = 0, rz = 0;
        const free = tipAt - apart;
        if (free > 0) {
          const speed = piece.y * Math.min(apart, 1.1) * 2.2, rise = -Math.sin(lean) * speed + piece.up;
          const low = piece.high * 0.3 + 0.2;
          const land = (rise + Math.sqrt(rise * rise + 2 * GRAVITY * Math.max(0, py - low))) / GRAVITY, flight = Math.min(free, land);
          px += piece.side * flight;
          py = Math.max(low, py + rise * flight - GRAVITY / 2 * flight * flight);
          pz += (Math.cos(lean) * speed + piece.out) * flight;
          const settle = smooth(0, land, free);
          rx = mix(lean + piece.spin[0] * flight, Math.PI / 2 + piece.spin[0] * 0.04, settle * settle);
          ry = piece.spin[1] * flight;
          rz = piece.spin[2] * flight;
        }
        one.position.set(px, py, pz);
        one.rotation.set(rx, ry, rz);
        one.scale.set(piece.wide, piece.high, 1.7);
        one.updateMatrix();
        mesh.setMatrixAt(n, one.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const lamp of crown) {
      const lean = clamp((fell - Math.abs(lamp.userData.x) * 0.002) / 1.1) ** 2 * 1.5, high = ROWS * ROW + 1;
      lamp.position.set(lamp.userData.x, Math.max(0.5, high * Math.cos(lean) - Math.max(0, fell - 0.6) ** 2 * 30), z + high * Math.sin(lean) + Math.max(0, fell - 0.6) * 8);
    }
    for (let n = 0; n < 170; n += 1) {
      const since = fell - 0.55 - hash(n) * 0.5;
      const x = (hash(n + 0.3) - 0.5) * WIDE, far = z + 6 + hash(n + 0.5) * ROWS * ROW + since * 5;
      const big = since > 0 && since < 2.4 ? (6 + since * 9) * Math.min(1, since * 5) * (1 - since / 2.4) : 0;
      dust.set(n, x, 1.5 + since * (1 + hash(n + 0.7) * 3), far, big, camera, hash(n + 0.9) * 6 + since * 0.3);
    }
    dust.done();
  };
  return {group, update};
}
