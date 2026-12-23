// The equalizers of `orbit` and its guests. The ring of the big planet is a road of stone with thousands of stones beyond it in 56
// bands, mirrored: from the road they are walls that rise, from above a sun of bars. A row of moons swings, one for each band. The guests
// are a small robot in a suit, paper kites and a parachute with a basket.
import * as THREE from "three";
import {box, buildGround, crag, fbm, lump, matte, mesh} from "./orbit-planets.js";
import {clamp, mix, smooth} from "./song.js";

export const ROAD = 24.5;              // the radius of the road she rides
const SECTORS = 112;
const ROWS = 14;
const FIRST = 27.2;
const ROW_STEP = 1.25;
const MOONS = 40;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function buildRing(random) {
  const group = new THREE.Group();
  const count = SECTORS * ROWS;
  // Real stone: broken shapes of four kinds, with grain, small dents and pale dust on what looks up
  const stoneSkin = buildGround({roughness: 0.93, grain: 0.34, bump: 0.12, scale: 3.6, dust: 0.62});
  const KINDS = 4;
  const stoneKinds = Array.from({length: KINDS}, (_, kind) => new THREE.InstancedMesh(crag(0.72, 11 + kind * 13, random), stoneSkin, Math.ceil(count / KINDS)));
  // The glowing top of a raised stone is a broken slab: its sides darker than its face, so it keeps a shape while it glows
  const chip = crag(0.55, 5, random).scale(1, 0.3, 1);
  const face = chip.attributes.normal;
  for (let index = 0; index < face.count; index += 1) {
    const light = 0.42 + 0.58 * clamp(face.getY(index)) + (random() - 0.5) * 0.12;
    chip.attributes.color.setXYZ(index, light, light, light);
  }
  const caps = new THREE.InstancedMesh(chip, new THREE.MeshBasicMaterial({color: 0xffffff, vertexColors: true}), count);
  const pillar = new THREE.CylinderGeometry(0.36, 0.22, 1, 11, 7).translate(0, -0.5, 0);
  const flank = pillar.attributes.position;
  for (let index = 0; index < flank.count; index += 1) {
    const [x, y, z] = [flank.getX(index), flank.getY(index), flank.getZ(index)];
    const swell = 1 + (fbm(x * 6, y * 5, z * 6) - 0.5) * 1.1;
    flank.setXYZ(index, x * swell, y, z * swell);
  }
  pillar.computeVertexNormals();
  pillar.setAttribute("color", new THREE.BufferAttribute(new Float32Array(flank.count * 3).fill(1), 3));
  const stems = new THREE.InstancedMesh(pillar, stoneSkin, count);
  for (const list of [...stoneKinds, caps, stems]) {
    list.frustumCulled = false;
    list.castShadow = stoneKinds.includes(list);
    list.receiveShadow = list !== caps;
    group.add(list);
  }
  // Gravel and splinters between the stones
  const gravel = new THREE.InstancedMesh(crag(0.3, 31, random), stoneSkin, 2600);
  {
    const bit = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let number = 0; number < gravel.count; number += 1) {
      const angle = random() * Math.PI * 2;
      const far = FIRST - 0.9 + random() * (ROWS * ROW_STEP + 1.6);
      bit.position.set(Math.cos(angle) * far, -0.95 + random() * 0.85, Math.sin(angle) * far);
      bit.rotation.set(random() * 6, random() * 6, random() * 6);
      bit.scale.set(0.3 + random() ** 3 * 1.4, 0.25 + random() ** 3 * 0.9, 0.3 + random() ** 3 * 1.4);
      bit.updateMatrix();
      gravel.setMatrixAt(number, bit.matrix);
      gravel.setColorAt(number, tint.set([0x8d7f86, 0x6e7488, 0xa08b7c, 0x5f566e][number % 4]));
    }
    gravel.receiveShadow = true;
    group.add(gravel);
  }
  const stoneList = Array.from({length: count}, (_, number) => {
    const sector = Math.floor(number / ROWS);
    const row = number % ROWS;
    const angle = (sector / SECTORS) * Math.PI * 2 + (random() - 0.5) * 0.012;
    const far = FIRST + row * ROW_STEP + (random() - 0.5) * 0.35;
    const half = sector < SECTORS / 2 ? sector : SECTORS - 1 - sector;
    return {row, angle, far, band: half / (SECTORS / 2 - 1), sector, size: 0.55 + random() ** 1.5 * 0.85, drop: random() - 0.5, turn: [random() * 6, random() * 6, random() * 6],
      rock: new THREE.Color([0x8a7d88, 0x6d7a8c, 0xa48e80, 0x71667f][Math.floor(random() * 4)])};
  });
  // The road: flat slabs of stone, a bright line at each edge
  const slab = new THREE.InstancedMesh(box(1.62, 0.5, 3.3, 0.1), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.55}), 108);
  const colour = new THREE.Color();
  const place = new THREE.Object3D();
  for (let number = 0; number < 108; number += 1) {
    const angle = (number / 108) * Math.PI * 2;
    place.position.set(Math.cos(angle) * ROAD, -0.25 + (random() - 0.5) * 0.05, Math.sin(angle) * ROAD);
    place.rotation.set(0, -angle + Math.PI / 2, 0);
    place.updateMatrix();
    slab.setMatrixAt(number, place.matrix);
    slab.setColorAt(number, colour.set(number % 2 ? 0xcbb9a8 : 0xb4a3ae).offsetHSL(0, 0, (random() - 0.5) * 0.08));
  }
  slab.receiveShadow = true;
  group.add(slab);
  for (const [far, hue] of [[ROAD - 1.68, [0.15, 0.85, 0.8]], [ROAD + 1.68, [1.05, 0.38, 0.24]]]) {
    group.add(mesh(new THREE.TorusGeometry(far, 0.028, 6, 260).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(...hue)}), 0, 0, 0));
  }
  // Dust and pebbles that drift under it
  const pebbles = new THREE.InstancedMesh(lump(0.3, 2, 0.7, 0), matte(0x9a8aa8, {flatShading: true}), 900);
  for (let number = 0; number < 900; number += 1) {
    const angle = random() * Math.PI * 2;
    const far = FIRST - 1 + random() * ROWS * ROW_STEP * 1.25;
    place.position.set(Math.cos(angle) * far, -1.6 - random() * 2.4, Math.sin(angle) * far);
    place.rotation.set(random() * 6, random() * 6, 0);
    place.scale.setScalar(0.3 + random() ** 2 * 1.6);
    place.updateMatrix();
    pebbles.setMatrixAt(number, place.matrix);
  }
  group.add(pebbles);

  const rock = new THREE.Color();
  const low = new THREE.Color(0x14b8b0), middle = new THREE.Color(0xff6a4a), high = new THREE.Color(0xffd257);
  // `levels(share)` is the band's loudness. `wave` is {from: angle, age, power} of a burst. `paintList` holds {angle, t, colour}
  group.show = (t, {levels, beat, wave = null, paintList = [], tear = 0}) => {
    const levelList = Array.from({length: SECTORS / 2}, (_, number) => clamp(levels(number / (SECTORS / 2 - 1)) ** 1.5 * 1.12));
    for (let number = 0; number < count; number += 1) {
      const stone = stoneList[number];
      const level = levelList[stone.sector < SECTORS / 2 ? stone.sector : SECTORS - 1 - stone.sector];
      const lit = clamp(level * ROWS - stone.row);
      const share = stone.row / (ROWS - 1);
      let rise = lit * (0.6 + level * 4.6 * (0.3 + share * 0.7)) + beat * lit * 0.5;
      let out = 0;
      if (wave) {
        const turn = Math.abs(Math.atan2(Math.sin(stone.angle - wave.from), Math.cos(stone.angle - wave.from)));
        const reach = wave.age * 2.6 - turn - share * 0.5;
        const swell = reach > 0 ? Math.sin(Math.min(reach * 3.2, Math.PI)) * Math.exp(-wave.age * 0.7) * wave.power : 0;
        rise += swell * (7 + stone.drop * 6);
        out = swell * (3 + stone.drop * 5);
      }
      // In the spin the outer stones leave the ring
      const far = stone.far + out + tear * stone.row * (1.5 + stone.drop);
      place.position.set(Math.cos(stone.angle) * far, stone.drop * 0.35 - 0.35 + rise + tear * Math.sin(stone.angle * 3 + t * 2) * stone.row * 0.5, Math.sin(stone.angle) * far);
      place.rotation.set(stone.turn[0] + tear * t * 2, stone.turn[1], stone.turn[2] * (1 - lit));
      place.scale.set(stone.size, stone.size * 0.85, stone.size);
      place.updateMatrix();
      const stones = stoneKinds[number % KINDS];
      const slot = Math.floor(number / KINDS);
      stones.setMatrixAt(slot, place.matrix);
      const hue = share < 0.5 ? colour.copy(low).lerp(middle, share * 2) : colour.copy(middle).lerp(high, share * 2 - 1);
      let painted = null;
      for (const paint of paintList) if (t > paint.t && Math.abs(Math.atan2(Math.sin(stone.angle - paint.angle), Math.cos(stone.angle - paint.angle))) < 0.36 * clamp((t - paint.t) * 3) + stone.drop * 0.08) painted = paint.colour;
      if (painted) hue.copy(painted);
      if (lit > 0.02) rock.copy(hue).lerp(stone.rock, 1 - lit);
      else rock.copy(stone.rock).lerp(painted ?? stone.rock, 0.85);
      stones.setColorAt(slot, rock);
      place.position.y += 0.55 * stone.size;
      place.rotation.set(stone.drop * 0.3, stone.turn[1], stone.drop * -0.25);
      place.scale.setScalar(lit > 0.05 ? lit * stone.size : 0);
      place.updateMatrix();
      caps.setMatrixAt(number, place.matrix);
      caps.setColorAt(number, hue.multiplyScalar(1.05 + beat * 0.7 + (stone.row > level * ROWS - 2 ? 0.7 : 0)));
      place.position.y -= 0.9 * stone.size;
      place.scale.set(stone.size * (lit > 0.05 ? 1 : 0), rise + 0.001, stone.size);
      place.updateMatrix();
      stems.setMatrixAt(number, place.matrix);
      stems.setColorAt(number, hue.multiplyScalar(0.34));
    }
    for (const list of [...stoneKinds, caps, stems]) {
      list.instanceMatrix.needsUpdate = true;
      list.instanceColor.needsUpdate = true;
    }
  };

  return group;
}

// Forty moons on threads of light in an arc; each swings with its own band, all of them in step with the beat
export function buildMoonRack(random) {
  const group = new THREE.Group();
  const thread = new THREE.MeshBasicMaterial({color: new THREE.Color(0.9, 0.75, 0.6), transparent: true, opacity: 0.45, depthWrite: false});
  const hues = [0xf2e6d0, 0x9fd8d0, 0xf0a890, 0xc0a8e8];
  const shapes = [lump(1, 4, 0.14, 4), lump(1, 9, 0.2, 4), lump(1, 15, 0.12, 4)];
  const list = Array.from({length: MOONS}, (_, number) => {
    const arm = new THREE.Group();
    const share = number / (MOONS - 1);
    const angle = -0.4 + share * 3.9;
    arm.position.set(Math.cos(angle) * 50, 19 + Math.sin(share * Math.PI) * 9, Math.sin(angle) * 50);
    arm.rotation.y = -angle;
    const swing = new THREE.Group();
    const long = 8 + share * 4;
    const moon = mesh(shapes[number % 3], new THREE.MeshStandardMaterial({color: hues[number % 4], roughness: 0.8, emissive: hues[number % 4], emissiveIntensity: 0}), 0, -long, 0);
    moon.scale.setScalar(1.15 + random() * 0.55);
    moon.rotation.set(random() * 6, random() * 6, 0);
    swing.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, long, 4), thread, 0, -long / 2, 0), moon);
    swing.children[0].castShadow = false;
    arm.add(swing);
    group.add(arm);
    return {swing, moon, share};
  });
  group.moonList = list.map(({moon}) => moon);
  group.show = ({levels, beatPhase, beat}) => {
    list.forEach(({swing, moon, share}, number) => {
      const level = levels(share);
      swing.rotation.x = Math.sin(beatPhase * Math.PI + number * 0.19) * (0.05 + level ** 1.6 * 0.85);
      moon.material.emissiveIntensity = level ** 2 * 0.55 + beat * level * 0.4;
    });
  };

  return group;
}

// A dog-sized robot in a space suit that tries to keep up, puffing with its little jets
export function buildRobotDog() {
  const dog = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({color: 0xeae4d8, roughness: 0.35, clearcoat: 0.6});
  const coral = new THREE.MeshPhysicalMaterial({color: 0xee5a44, roughness: 0.35, clearcoat: 0.6});
  const dark = matte(0x22263a);
  const visor = new THREE.MeshPhysicalMaterial({color: 0x6f90b8, metalness: 1, roughness: 0.04});
  dog.add(mesh(new THREE.CapsuleGeometry(0.17, 0.3, 8, 20).rotateX(Math.PI / 2), white, 0, 0.36, 0), mesh(new THREE.TorusGeometry(0.175, 0.025, 8, 30), coral, 0, 0.36, 0.02),
          mesh(box(0.16, 0.1, 0.24, 0.04), coral, 0, 0.55, -0.06));
  const head = new THREE.Group();
  head.add(mesh(new THREE.SphereGeometry(0.17, 30, 22), white), mesh(new THREE.SphereGeometry(0.174, 30, 16, 0.35, Math.PI - 0.7, 0.9, 1.0), visor),
           mesh(new THREE.ConeGeometry(0.055, 0.16, 12), coral, -0.12, 0.16, -0.02), mesh(new THREE.ConeGeometry(0.055, 0.16, 12), coral, 0.12, 0.16, -0.02));
  head.position.set(0, 0.56, 0.27);
  dog.add(head);
  const legs = [[-0.14, 0.18], [0.14, 0.18], [-0.14, -0.18], [0.14, -0.18]].map(([x, z]) => {
    const leg = new THREE.Group();
    leg.add(mesh(new THREE.CapsuleGeometry(0.045, 0.13, 6, 10), dark, 0, -0.09, 0), mesh(box(0.11, 0.08, 0.14, 0.035), coral, 0, -0.2, 0.02));
    leg.position.set(x, 0.28, z);
    dog.add(leg);
    return leg;
  });
  const tail = mesh(new THREE.CapsuleGeometry(0.025, 0.18, 4, 8), coral, 0, 0.52, -0.34);
  const jet = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.4, 16, 1, true).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(0.4, 1.6, 1.8), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false}));
  jet.position.set(0, 0.36, -0.55);
  dog.add(tail, jet);
  dog.show = (t, beat) => {
    legs.forEach((leg, number) => { leg.rotation.x = Math.sin(t * 11 + (number === 0 || number === 3 ? 0 : Math.PI)) * 0.65; });
    tail.rotation.set(-0.7, 0, Math.sin(t * 14) * 0.6);
    head.rotation.z = Math.sin(t * 2.4) * 0.14;
    jet.scale.set(1, 1, 0.5 + beat * 1.4);
  };

  return dog;
}

// Three paper kites, each with a tail of bows
export function buildKites() {
  const group = new THREE.Group();
  const list = [[0xff6a50, 0xffd257], [0x2fb3b0, 0xf4f0e6], [0xd96aa8, 0xff9a4a]].map(([one, two], number) => {
    const kite = new THREE.Group();
    const half = (side, hue) => {
      const geometry = new THREE.BufferGeometry().setFromPoints([V(0, 0.75, 0), V(side * 0.52, 0.18, -0.1), V(0, -0.8, 0)]);
      geometry.computeVertexNormals();
      return mesh(geometry, matte(hue, {side: THREE.DoubleSide, emissive: hue, emissiveIntensity: 0.3}));
    };
    kite.add(half(-1, one), half(1, two), mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.55, 5), matte(0x6a4a32), 0, -0.02, 0.01));
    const bows = Array.from({length: 9}, (_, bow) => {
      const shape = mesh(new THREE.OctahedronGeometry(0.09).scale(1.5, 0.6, 0.3), matte(bow % 2 ? one : two, {emissive: bow % 2 ? one : two, emissiveIntensity: 0.3}));
      kite.add(shape);
      return shape;
    });
    group.add(kite);
    return {kite, bows, number};
  });
  group.show = (t, beat) => {
    for (const {kite, bows, number} of list) {
      kite.position.set((number - 1) * 2.1, number === 1 ? 0.9 : 0, -number * 0.8);
      kite.position.y += Math.sin(t * 1.7 + number * 2) * 0.3 + beat * 0.25;
      kite.rotation.set(-0.3, Math.sin(t + number) * 0.4, Math.sin(t * 2.3 + number * 3) * 0.25);
      bows.forEach((bow, place) => {
        bow.position.set(Math.sin(t * 6 - place * 0.8 + number) * 0.04 * place, -0.95 - place * 0.19, Math.cos(t * 5 - place * 0.7) * 0.02 * place);
        bow.rotation.z = Math.sin(t * 6 - place + number) * 0.7;
      });
    }
  };

  return group;
}

export function buildParachute() {
  const group = new THREE.Group();
  const lines = matte(0x3a3448);
  for (let number = 0; number < 12; number += 1) {
    group.add(mesh(new THREE.SphereGeometry(1.5, 6, 12, (number / 12) * Math.PI * 2, Math.PI / 6, 0, 1.25).scale(1, 0.72, 1), matte(number % 2 ? 0xee5a44 : 0xf4efe2, {side: THREE.DoubleSide, emissive: number % 2 ? 0x551a10 : 0x4a453c}), 0, 1.4, 0));
    const angle = (number / 12) * Math.PI * 2;
    const from = V(Math.cos(angle) * 1.42, 1.74, Math.sin(angle) * 1.42);
    const to = V(Math.cos(angle) * 0.24, -0.5, Math.sin(angle) * 0.24);
    const line = mesh(new THREE.CylinderGeometry(0.009, 0.009, from.distanceTo(to), 4), lines);
    line.position.lerpVectors(from, to, 0.5);
    line.quaternion.setFromUnitVectors(V(0, 1, 0), from.clone().sub(to).normalize());
    group.add(line);
  }
  group.add(mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.42, 18, 3), matte(0xb8834a, {roughness: 0.95}), 0, -0.68, 0), mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 24).rotateX(Math.PI / 2), matte(0x8a5a30), 0, -0.47, 0),
            mesh(new THREE.SphereGeometry(0.14, 14, 10), matte(0x2fb3b0), 0.08, -0.45, 0.04));
  group.show = (t, beat) => { group.rotation.z = Math.sin(t * 1.3) * 0.12; group.scale.set(1 + beat * 0.05, 1 - beat * 0.04, 1 + beat * 0.05); };

  return group;
}

// Small moons that float by in the quiet bridge
export function buildDrifters(random) {
  const group = new THREE.Group();
  const list = Array.from({length: 7}, (_, number) => {
    const moon = mesh(lump(0.5 + random() * 0.9, number * 3, 0.22, 4), matte([0xf2e6d0, 0xf0a890, 0x9fd8d0][number % 3]));
    group.add(moon);
    return {moon, far: 5 + random() * 9, high: -1 + random() * 6, start: number * 1.1 + random(), speed: 0.05 + random() * 0.05};
  });
  group.show = (t) => {
    for (const {moon, far, high, start, speed} of list) {
      const angle = start + t * speed;
      moon.position.set(Math.cos(angle) * far, high + Math.sin(t * 0.6 + start) * 0.4, Math.sin(angle) * far);
      moon.rotation.y = t * 0.2 + start;
    }
  };

  return group;
}

// How strongly the ring is torn at `share` of the spin
export const tearAt = (share) => smooth(0.1, 0.55, share) * smooth(1, 0.86, share) * mix(0.6, 1, share);
