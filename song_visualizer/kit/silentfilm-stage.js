// The stage builder's house of the effect `silentfilm`: the boards, the painted arch with its curtain, the row of foot lamps that is one of
// the equalizers, the sky canvas at the back, ropes, pulleys and sandbags.
import * as THREE from "three";
import {brush, canvas, cutout, paint, painted, planks, plyEdge, rope, ropePaint, twoFaced} from "./silentfilm-paint.js";
import {aliveAt} from "./silentfilm-film.js";

export const LAMPS = 24;

// the sky: a canvas of brush strokes, and what it turns into, a deep night with stars and clouds lit from behind
function skyPictures(random) {
  const draw = (isReal) => canvas(2048, 1024, (pen, wide, high) => {
    const fade = pen.createLinearGradient(0, 0, 0, high);
    for (const [at, colour] of isReal ? [[0, "#0a1246"], [0.45, "#2a3a9a"], [0.75, "#8a4a9a"], [1, "#f0905a"]] : [[0, "#4a4a52"], [0.5, "#7a7880"], [1, "#c8c4b8"]]) fade.addColorStop(at, colour);
    pen.fillStyle = fade;
    pen.fillRect(0, 0, wide, high);
    let seed = 11;
    const own = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let swirl = 0; swirl < 26; swirl += 1) {
      const [x, y, r] = [own() * wide, own() * high * 0.75, 50 + own() * 170];
      const colour = isReal ? [0x3a54c0, 0x6a3aa8, 0x1a6a9a, 0x9a4a8a][swirl % 4] : [0x9a98a0, 0x605e68, 0xb4b0a8][swirl % 3];
      for (let n = 0; n < 34; n += 1) {
        const a = own() * 6.3;
        const out = r * (0.3 + own() * 0.8);
        brush(pen, own, {colour, count: 1, x: x + Math.cos(a) * out, y: y + Math.sin(a) * out * 0.55, wide: 1, high: 1, long: 70, thick: 16, turn: a + 1.6, wild: 0.2, alpha: 0.4});
      }
    }
    for (let number = 0; number < 420; number += 1) {
      const [x, y] = [own() * wide, own() * high * 0.7];
      const r = 1 + own() ** 4 * (isReal ? 5 : 3);
      pen.fillStyle = isReal ? "#fff4d8" : "#e8e4d8";
      pen.globalAlpha = 0.4 + own() * 0.6;
      pen.beginPath();
      for (let n = 0; n < (r > 2.6 ? 10 : 4); n += 1) {
        const a = (n / (r > 2.6 ? 10 : 4)) * 6.283;
        const out = n % 2 ? r * 0.45 : r * 1.5;
        pen[n ? "lineTo" : "moveTo"](x + Math.cos(a) * out, y + Math.sin(a) * out);
      }
      pen.fill();
    }
    pen.globalAlpha = 1;
    // the seams of the sewn canvas
    for (let x = 256; x < wide; x += 341) { pen.fillStyle = "rgba(0,0,0,0.16)"; pen.fillRect(x, 0, 3, high); pen.fillStyle = "rgba(255,255,255,0.09)"; pen.fillRect(x + 3, 0, 2, high); }
  });
  return [draw(false), draw(true)];
}

export function buildStageHouse(random) {
  const house = new THREE.Group();
  const edge = plyEdge(random);
  const ropes = ropePaint();

  const boards = planks(random, {colour: 0x9a6a40, boards: 10});
  boards.repeat.set(3, 2);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(34, 0.8, 23), paint(boards, {roughness: 0.6}));
  floor.position.set(0, -0.4, -3);
  floor.receiveShadow = true;
  house.add(floor);
  // the apron: a painted front board with shells of light
  const apron = new THREE.Mesh(new THREE.BoxGeometry(30, 2.6, 0.3), twoFaced(painted(random, 0x77706a, {turn: 1.5, wild: 0.2}), painted(random, 0x7a1c22, {turn: 1.5, wild: 0.2})));
  apron.position.set(0, -1.75, 8.55);
  house.add(apron);
  // the hall's floor in the dark below
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(120, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x6a4a3c, roughness: 0.9}));
  hall.position.set(0, -3.2, 22);
  hall.receiveShadow = true;
  house.add(hall);
  // empty rows of velvet seats with round backs, a gilt rim on each and a gilt knob, catching the light off the stage
  const backShape = new THREE.Shape();
  backShape.moveTo(-0.62, -0.9);
  backShape.lineTo(-0.62, 0.3);
  backShape.absarc(0, 0.3, 0.62, Math.PI, 0, true);
  backShape.lineTo(0.62, -0.9);
  const pile = canvas(256, 256, (pen) => {
    const sheen = pen.createRadialGradient(128, 80, 10, 128, 110, 190);
    sheen.addColorStop(0, "#d8343c"); sheen.addColorStop(0.55, "#8a1420"); sheen.addColorStop(1, "#3a060e");
    pen.fillStyle = sheen; pen.fillRect(0, 0, 256, 256);
    brush(pen, random, {colour: 0x8a1420, count: 120, wide: 256, high: 256, long: 30, thick: 8, turn: 1.57, wild: 0.2, alpha: 0.2});
    // buttons drawn into the velvet
    for (const [x, y] of [[88, 90], [168, 90], [128, 150], [88, 205], [168, 205]]) { pen.fillStyle = "#3a060c"; pen.beginPath(); pen.arc(x, y, 9, 0, 7); pen.fill(); pen.fillStyle = "#e86a60"; pen.beginPath(); pen.arc(x - 3, y - 3, 3, 0, 7); pen.fill(); }
  });
  pile.repeat.set(1 / 1.3, 1 / 1.9);
  pile.offset.set(0.5, 0.48);
  const backGeometry = new THREE.ExtrudeGeometry(backShape, {depth: 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.14, bevelSegments: 4, curveSegments: 24});
  const rim = new THREE.MeshStandardMaterial({color: 0xd8a848, metalness: 0.75, roughness: 0.3, emissive: 0x3a2608});
  const parts = [
    [backGeometry, new THREE.MeshStandardMaterial({map: pile, roughness: 0.88, emissive: 0xffffff, emissiveMap: pile, emissiveIntensity: 0.12})],
    [new THREE.TorusGeometry(0.68, 0.055, 8, 32, Math.PI).translate(0, 0.3, 0.22), rim],
    [new THREE.SphereGeometry(0.11, 12, 8).translate(0, 1.05, 0.22), rim],
    // the walnut arms that stand out between the seats, each with its gilt end
    [new THREE.BoxGeometry(0.2, 0.24, 1.1).translate(0.82, -0.25, 0.62), new THREE.MeshStandardMaterial({color: 0x4a2410, roughness: 0.35, metalness: 0.2})],
    [new THREE.SphereGeometry(0.15, 12, 8).translate(0.82, -0.18, 1.2), rim],
    [new THREE.CylinderGeometry(0.06, 0.1, 1.1, 8).translate(0.82, -0.85, 0.9), rim],
  ].map(([geometry, material]) => new THREE.InstancedMesh(geometry, material, 4 * 18));
  const place = new THREE.Object3D();
  for (let number = 0; number < 4 * 18; number += 1) {
    const [column, row] = [number % 18, Math.floor(number / 18)];
    // an aisle down the middle, and room between the rows
    place.position.set((column - 8.5) * 1.68 + Math.sign(column - 8.5) * 1.1, -2.7 - row * 0.12, 11.6 + row * 3.3);
    place.rotation.set(-0.16, -(column - 8.5) * 0.022, 0);
    place.updateMatrix();
    for (const part of parts) part.setMatrixAt(number, place.matrix);
  }
  house.add(...parts);
  // an old projector's beam from high at the side, thick with dust, and the lamp it comes from
  const haze = canvas(512, 64, (pen) => {
    for (let number = 0; number < 260; number += 1) {
      pen.fillStyle = `rgba(255,244,214,${0.04 + random() * 0.1})`;
      pen.fillRect(random() * 512, 0, 2 + random() * 16, 64);
    }
  }, {isRepeated: true});
  const from = new THREE.Vector3(17, 9, 30);
  const to = new THREE.Vector3(-2, 2, -2);
  const length = from.distanceTo(to);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 0.35, length, 48, 1, true).translate(0, length / 2, 0),
    new THREE.MeshBasicMaterial({map: haze, color: 0xffeec4, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
  beam.position.copy(from);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  house.add(beam);

  // the arch: two painted pillars with a curling crest, and the valance's scallops above
  const gold = twoFaced(painted(random, 0x8a8478, {turn: 1.57, wild: 0.15, extra: (pen, size) => {
    pen.strokeStyle = "rgba(255,250,230,0.75)"; pen.lineWidth = 7;
    for (let y = 30; y < size; y += 74) { pen.beginPath(); pen.arc(size / 2, y, 30, 0.3, 5.4); pen.arc(size / 2 + 8, y + 4, 13, 5.4, 9); pen.stroke(); }
    pen.lineWidth = 12; pen.strokeRect(36, -20, size - 72, size + 40);
  }}), painted(random, 0xb87a1a, {turn: 1.57, wild: 0.15, extra: (pen, size) => {
    pen.strokeStyle = "rgba(255,226,120,0.95)"; pen.lineWidth = 7;
    for (let y = 30; y < size; y += 74) { pen.beginPath(); pen.arc(size / 2, y, 30, 0.3, 5.4); pen.arc(size / 2 + 8, y + 4, 13, 5.4, 9); pen.stroke(); }
    pen.strokeStyle = "#8a1418"; pen.lineWidth = 12; pen.strokeRect(36, -20, size - 72, size + 40);
  }}), {roughness: 0.55, realRoughness: 0.35, realMetalness: 0.5});
  for (const half of [-1, 1]) {
    const pillar = cutout([[-1.5, 0], [1.5, 0], [1.3, 0.8], [1, 1.1], [1, 12], [1.5, 12.7], [1.7, 13.6], [1, 14.2], [-1, 14.2], [-1.7, 13.6], [-1.5, 12.7], [-1, 12], [-1, 1.1], [-1.3, 0.8]], gold, edge, {deep: 0.6});
    pillar.position.set(half * 15.2, -0.2, 8.2);
    house.add(pillar);
  }
  const velvet = twoFaced(painted(random, 0x55505a, {turn: 1.57, wild: 0.1}), painted(random, 0x8a0f1e, {turn: 1.57, wild: 0.1}), {roughness: 0.95, realRoughness: 0.7, side: THREE.DoubleSide});
  const drape = (wide, high, folds, deep) => {
    const sheet = new THREE.PlaneGeometry(wide, high, folds * 8, 16);
    const spots = sheet.attributes.position;
    for (let number = 0; number < spots.count; number += 1) {
      const [x, y] = [spots.getX(number), spots.getY(number)];
      const down = 0.5 - y / high;
      const fold = Math.sin((x / wide) * Math.PI * 2 * folds);
      spots.setXYZ(number, x, y - (down ** 3) * (0.5 + 0.5 * Math.cos((x / wide) * Math.PI * 2 * folds * 0.5)) * 0.9, fold * deep * (0.4 + down * 0.6) + Math.sin(x * 2.3 + y) * 0.04);
    }
    sheet.computeVertexNormals();
    const mesh = new THREE.Mesh(sheet, velvet);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const valance = drape(31, 2.6, 16, 0.3);
  valance.position.set(0, 14.4, 8.3);
  house.add(valance);
  for (const half of [-1, 1]) {
    const side = drape(3.2, 14.5, 5, 0.42);
    side.position.set(half * 13.2, 7.3, 7.6);
    house.add(side);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.11, 8, 30), new THREE.MeshStandardMaterial({color: 0xc8a050, metalness: 0.7, roughness: 0.4}));
    tie.position.set(half * 13.2, 4.6, 7.7);
    tie.rotation.x = Math.PI / 2;
    tie.scale.set(1.9, 0.7, 1);
    house.add(tie);
  }

  // the wings: flats of painted drapery at both sides, one behind the other, so no view looks past the stage into the dark
  const wingPaint = twoFaced(painted(random, 0x5e5a64, {turn: 1.57, wild: 0.2}), painted(random, 0x34205a, {turn: 1.57, wild: 0.2}), {roughness: 1});
  for (const half of [-1, 1]) for (const [x, z, high] of [[17.5, -1, 17], [20.5, -7, 19], [24, -13, 21], [18.5, 5, 15]]) {
    const outline = [[-3, 0], [3, 0], [2.6, high * 0.3], [3.2, high * 0.55], [2.4, high * 0.8], [3, high], [-3, high], [-2.2, high * 0.75], [-3.1, high * 0.5], [-2.4, high * 0.25]];
    const flat_ = cutout(outline, wingPaint, edge, {deep: 0.2});
    flat_.position.set(half * x, -0.2, z);
    flat_.rotation.y = -half * 0.35;
    house.add(flat_);
  }

  // the sky canvas, hung from a batten
  const [greySky, realSky] = skyPictures(random);
  // its ends come forward round the stage, so no view looks past it into the dark
  greySky.wrapS = realSky.wrapS = THREE.MirroredRepeatWrapping;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(100, 34, 90, 4), twoFaced(greySky, realSky, {roughness: 1, realRoughness: 1, glow: 0.45, side: THREE.DoubleSide}));
  const skySpots = sky.geometry.attributes.position;
  const skyUvs = sky.geometry.attributes.uv;
  for (let number = 0; number < skySpots.count; number += 1) {
    const x = skySpots.getX(number);
    skySpots.setZ(number, Math.sin(x * 0.9) * 0.18 + Math.max(0, Math.abs(x) - 22) ** 2 * 0.045);
    skyUvs.setX(number, x / 58 + 0.5);
  }
  sky.geometry.computeVertexNormals();
  sky.position.set(0, 12, -15);
  sky.receiveShadow = true;
  house.add(sky);

  // ropes, pulleys and sandbags at the back and sides
  const iron = new THREE.MeshStandardMaterial({color: 0x3a3634, metalness: 0.8, roughness: 0.45});
  const sacking = paint(canvas(256, 256, (pen) => {
    pen.fillStyle = "#a88a5c"; pen.fillRect(0, 0, 256, 256);
    for (let at = 0; at < 256; at += 6) { pen.fillStyle = "rgba(60,40,20,0.3)"; pen.fillRect(at, 0, 2, 256); pen.fillRect(0, at, 256, 2); }
    pen.fillStyle = "#3a2a1a"; pen.font = "bold 44px Georgia"; pen.textAlign = "center"; pen.fillText("40 LB", 128, 150);
  }), {roughness: 1});
  const bagShape = new THREE.LatheGeometry([[0.001, 0], [0.45, 0.05], [0.56, 0.4], [0.46, 1.0], [0.2, 1.3], [0.12, 1.45], [0.2, 1.56]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const bags = [];
  for (let number = 0; number < 10; number += 1) {
    const x = (number < 5 ? -1 : 1) * (11.5 + (number % 5) * 1.1);
    const z = -6 - (number % 3) * 2.2;
    const high = 4 + ((number * 7) % 11) * 0.55;
    const own = new THREE.Group();
    const bag = new THREE.Mesh(bagShape, sacking);
    bag.castShadow = true;
    own.add(bag, rope([0, 1.5, 0], [0, 22 - high, 0], {thick: 0.045, material: ropes}));
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 8, 24), iron);
    wheel.position.set(0, 18.5 - high, 0);
    own.add(wheel);
    own.position.set(x, high, z);
    house.add(own);
    bags.push({own, high, number});
  }
  for (const [from, to] of [[[-16, 16, -9], [16, 16.6, -9]], [[-16, 17, -13], [16, 16.2, -13]]]) house.add(rope(from, to, {thick: 0.09, material: ropes, sag: 0.5}));

  // the foot lamps: a fluted shell of tin behind each, and a flame of light that stands as high as its band
  const tin = new THREE.MeshStandardMaterial({color: 0xc8b890, metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide});
  const shellShape = new THREE.SphereGeometry(0.46, 24, 10, Math.PI, Math.PI, 0.25, 1.35);
  const spots_ = shellShape.attributes.position;
  for (let number = 0; number < spots_.count; number += 1) {
    const a = Math.atan2(spots_.getY(number), spots_.getX(number));
    const by = 1 + 0.09 * Math.abs(Math.cos(a * 9));
    spots_.setXYZ(number, spots_.getX(number) * by, spots_.getY(number) * by, spots_.getZ(number) * by);
  }
  shellShape.computeVertexNormals();
  const flame = new THREE.LatheGeometry([[0.001, 0], [0.15, 0.07], [0.22, 0.24], [0.19, 0.42], [0.09, 0.62], [0.05, 0.82], [0.001, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const lamps = Array.from({length: LAMPS}, (_, number) => {
    const x = -12.6 + (number / (LAMPS - 1)) * 25.2;
    const shell = new THREE.Mesh(shellShape, tin);
    shell.position.set(x, 0.3, 8.1);
    shell.rotation.set(-0.25, Math.PI, 0);
    shell.castShadow = true;
    const light = new THREE.Mesh(flame, new THREE.MeshBasicMaterial({color: 0xffffff}));
    light.position.set(x, 0.12, 7.85);
    house.add(shell, light);
    return {light, band: Math.abs((number / (LAMPS - 1)) * 2 - 1)};
  });

  const hue = new THREE.Color();
  house.show = (t, song, pulse) => {
    haze.offset.x = t * 0.03;
    beam.material.opacity = 0.11 + pulse * 0.05 + Math.sin(t * 37) * 0.012;
    lamps.forEach(({light, band}, number) => {
      const level = song.bandAt(t, band * 0.92) ** 1.4;
      light.scale.set(0.85 + level * 0.35, 0.35 + level * 1.15, 0.85 + level * 0.35);
      light.rotation.z = Math.sin(t * 9 + number * 1.7) * 0.11;
      hue.setHSL((0.02 + (number / LAMPS) * 0.75) % 1, 0.95, 0.55).lerp(new THREE.Color(1, 0.93, 0.8), 1 - aliveAt(light.position));
      light.material.color.copy(hue).multiplyScalar(0.8 + level * 0.9);
    });
    for (const {own, high, number} of bags) {
      own.position.y = high + Math.sin(t * 1.3 + number * 2) * 0.12 + pulse * (number % 2 ? 0.5 : -0.4);
      own.rotation.z = Math.sin(t * 1.1 + number) * 0.03;
    }
    valance.position.y = 14.4 + pulse * 0.08;
  };
  house.sky = sky;
  house.valance = valance;
  // what hides the tower horns: the valance, the side drapes with their ties, and the wings
  house.front = house.children.filter((part) => part === valance || part.material === velvet || part.geometry?.type === "TorusGeometry" && part.position.y === 4.6 || part.geometry && part.material?.[0] === wingPaint);
  return house;
}
