// The one source of sound of the effect `silentfilm`: the brass horn of an old gramophone, first small on a table, its mouth stuffed with a
// white cloth, later a tree of horns over the whole stage.
import * as THREE from "three";
import {canvas, paint, planks} from "./silentfilm-paint.js";
import {clamp, mix, smooth} from "./song.js";

export function buildBrass(random) {
  // worn polish: dull patches and fine scratches
  const rough = canvas(512, 512, (pen) => {
    pen.fillStyle = "#4a4a4a"; pen.fillRect(0, 0, 512, 512);
    for (let number = 0; number < 130; number += 1) {
      const [x, y, r] = [random() * 512, random() * 512, 8 + random() * 60];
      const fade = pen.createRadialGradient(x, y, 0, x, y, r);
      fade.addColorStop(0, `rgba(${random() < 0.5 ? "200,200,200" : "10,10,10"},0.35)`); fade.addColorStop(1, "rgba(0,0,0,0)");
      pen.fillStyle = fade; pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let number = 0; number < 500; number += 1) {
      pen.strokeStyle = `rgba(230,230,230,${random() * 0.4})`;
      const [x, y] = [random() * 512, random() * 512];
      pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + random() * 40 - 20, y + random() * 8 - 4); pen.stroke();
    }
  }, {isColour: false, isRepeated: true});
  const metal = (colour, more = {}) => new THREE.MeshStandardMaterial({color: colour, metalness: 1, roughness: 0.95, roughnessMap: rough, envMapIntensity: 2.6, emissive: colour, emissiveIntensity: 0.05, ...more});
  return {gold: metal(0xd9a648), pale: metal(0xe8c27a), copper: metal(0xc8784a), dark: metal(0x8a6a34), silver: metal(0xd8dce0),
          throat: metal(0x7a5a2a, {side: THREE.BackSide}), red: new THREE.MeshStandardMaterial({color: 0xc21a1a, metalness: 0.5, roughness: 0.3, side: THREE.BackSide}),
          inside: metal(0xb08838, {side: THREE.BackSide})};
}

const CURVE = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.55, 0.02], [0, 0.98, 0.28], [0, 1.18, 0.75], [0, 1.24, 1.35], [0, 1.25, 1.95]].map((one) => new THREE.Vector3(...one)), false, "centripetal");

// a horn about 2 long that opens towards +z, its foot at the origin: flared like a flower, fluted, with dents
export function buildHorn(random, {outer, inner, rim, petals = 10, flare = 1.05, dents = 1}) {
  const LONG = 40;
  const ROUND = 72;
  const frames = CURVE.computeFrenetFrames(LONG, false);
  const spots = [];
  const uvs = [];
  const index = [];
  const lips = [];
  const seed = random() * 20;
  for (let row = 0; row <= LONG; row += 1) {
    const u = row / LONG;
    const centre = CURVE.getPointAt(u);
    for (let n = 0; n <= ROUND; n += 1) {
      const a = (n / ROUND) * Math.PI * 2;
      const flute = Math.abs(Math.cos((a * petals) / 2));
      const dent = 1 - dents * 0.05 * Math.max(0, Math.sin(a * 3 + u * 11 + seed) * Math.sin(u * 17 + a + seed * 2)) * smooth(0.3, 0.6, u) * smooth(1, 0.85, u);
      const radius = (0.055 + 0.13 * u + flare * u ** 5.5) * (1 + (flute - 0.6) * 0.13 * u ** 2) * dent;
      const spot = centre.clone().addScaledVector(frames.normals[row], Math.cos(a) * radius).addScaledVector(frames.binormals[row], Math.sin(a) * radius);
      spot.addScaledVector(frames.tangents[row], (flute - 0.6) * 0.09 * u ** 7);
      spots.push(spot.x, spot.y, spot.z);
      uvs.push(n / ROUND, u);
      if (row === LONG && n < ROUND) lips.push(spot);
    }
    if (row) for (let n = 0; n < ROUND; n += 1) {
      const a = (row - 1) * (ROUND + 1) + n;
      const b = a + ROUND + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const horn = new THREE.Group();
  for (const material of [outer, inner]) horn.add(new THREE.Mesh(geometry, material));
  const bead = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lips, true), 144, 0.03, 8, true), rim);
  horn.add(bead);
  for (const [u, thick] of [[0.04, 0.03], [0.4, 0.018], [0.47, 0.018]]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.055 + 0.13 * u + flare * u ** 5.5 + 0.008, thick, 8, 32), rim);
    band.position.copy(CURVE.getPointAt(u));
    band.lookAt(band.position.clone().add(CURVE.getTangentAt(u)));
    horn.add(band);
  }
  horn.traverse((part) => { part.castShadow = part.receiveShadow = true; });
  horn.userData.mouth = CURVE.getPointAt(1);
  return horn;
}

// a plain white linen cloth stuffed into the mouth: soft gathered folds in the middle, two long corners hanging out over the rim
function buildCloth(random) {
  const map = canvas(512, 512, (pen) => {
    pen.fillStyle = "#f4f0e6"; pen.fillRect(0, 0, 512, 512);
    // the weave, hardly seen, and a stitched hem
    for (let number = 0; number < 5000; number += 1) {
      pen.fillStyle = `rgba(${random() < 0.5 ? "150,138,118" : "255,255,255"},${random() * 0.12})`;
      pen.fillRect(random() * 512, random() * 512, number % 2 ? 9 : 1, number % 2 ? 1 : 9);
    }
    pen.strokeStyle = "rgba(160,148,128,0.45)"; pen.lineWidth = 3; pen.setLineDash([10, 7]); pen.strokeRect(20, 20, 472, 472);
  });
  const material = new THREE.MeshStandardMaterial({map, roughness: 1, side: THREE.DoubleSide, emissive: 0x2a2824});
  const cloth = new THREE.Group();
  // the gathered part: a disc whose folds run from the middle out, bulging from the mouth
  const bulge = new THREE.PlaneGeometry(2, 2, 60, 60);
  const spots = bulge.attributes.position;
  for (let number = 0; number < spots.count; number += 1) {
    const [u, v] = [spots.getX(number), spots.getY(number)];
    const [a, r] = [Math.atan2(v, u), Math.min(1, Math.max(Math.abs(u), Math.abs(v)))];
    const fold = Math.sin(a * 6 + r * 2.5 + Math.sin(a * 2) * 1.5) * 0.75 + Math.sin(a * 11 - r * 4) * 0.25;
    const out = r * (0.78 + fold * 0.13 * r);
    spots.setXYZ(number, Math.cos(a) * out, Math.sin(a) * out, (1 - r * r) * 0.6 + fold * 0.24 * Math.sqrt(r) * (1.15 - r));
  }
  bulge.computeVertexNormals();
  cloth.add(new THREE.Mesh(bulge, material));
  // two loose corners of a tea cloth hanging over the lip: wide at the hem, one longer than the other
  for (const [side, long, wide] of [[-0.45, 1.1, 1.15], [0.75, 0.6, 0.8]]) {
    const flap = new THREE.PlaneGeometry(wide, long, 12, 18);
    const at = flap.attributes.position;
    for (let number = 0; number < at.count; number += 1) {
      const down = 0.5 - at.getY(number) / long;
      const x = at.getX(number);
      at.setXYZ(number, x * (0.75 + down * 0.5) + side * (0.34 + down * 0.3), -0.35 - down * long + x * side * down * 0.5, 0.3 - down * down * 0.25 + Math.sin(x * 12 + down * 3 * side) * 0.16 * (0.35 + down));
    }
    flap.computeVertexNormals();
    cloth.add(new THREE.Mesh(flap, material));
  }
  cloth.traverse((part) => { part.castShadow = part.receiveShadow = true; });
  return cloth;
}

// the small horn on its box and table at the stage's left, and the tree that grows out of its stem
export function buildGramophone(random, brass) {
  const group = new THREE.Group();
  const wood = paint(planks(random, {colour: 0x6a3a22, boards: 3, nails: false}), {roughness: 0.45});
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.42, 0.16, 40), wood);
  top.position.y = 1.5;
  table.add(top);
  for (let n = 0; n < 3; n += 1) {
    const a = (n / 3) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.45, 0), new THREE.Vector3(Math.cos(a) * 0.45, 0.85, Math.sin(a) * 0.45),
      new THREE.Vector3(Math.cos(a) * 0.55, 0.35, Math.sin(a) * 0.55), new THREE.Vector3(Math.cos(a) * 1.15, 0.05, Math.sin(a) * 1.15)]), 20, 0.09, 8), wood);
    table.add(leg);
  }
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.62, 1.5), wood);
  box.position.y = 1.9;
  const record = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.04, 40), new THREE.MeshStandardMaterial({color: 0x14120f, roughness: 0.28, metalness: 0.4}));
  record.position.set(0.08, 2.24, 0.1);
  const label = new THREE.Mesh(new THREE.CircleGeometry(0.22, 32), paint(canvas(128, 128, (pen) => {
    pen.fillStyle = "#b8302a"; pen.fillRect(0, 0, 128, 128);
    pen.strokeStyle = "#f0d890"; pen.lineWidth = 5; pen.beginPath(); pen.arc(64, 64, 52, 0, 7); pen.stroke();
    pen.fillStyle = "#f4e2a8"; pen.font = "bold 26px Georgia"; pen.textAlign = "center"; pen.fillText("SILENCE", 64, 40); pen.fillText("78", 64, 104);
  })));
  label.rotation.x = -Math.PI / 2;
  label.position.set(0.08, 2.265, 0.1);
  const crank = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.75, 1.9, 0], [1.05, 1.9, 0], [1.1, 1.72, 0.05], [1.3, 1.7, 0.05]].map((one) => new THREE.Vector3(...one))), 16, 0.035, 8), brass.gold);
  table.add(box, record, label, crank);
  table.traverse((part) => { part.castShadow = part.receiveShadow = true; });
  group.add(table);

  const main = buildHorn(random, {outer: brass.gold, inner: brass.inside, rim: brass.pale});
  main.position.set(-0.35, 2.2, -0.35);
  group.add(main);
  const cloth = buildCloth(random);
  group.add(cloth);

  // the tree: a stem up from the little horn's foot, and horns on branches like flowers
  const tree = new THREE.Group();
  group.add(tree);
  const BRANCHES = [[[-1.2, 6, -0.6], 1.5, 0.5, "gold"], [[2.4, 7.4, -1.6], 1.9, -0.2, "pale"], [[-3.2, 8.6, -1], 1.6, 0.9, "copper"], [[5.6, 9.4, -2.4], 2.3, -0.5, "gold"],
    [[0.6, 10.8, -2], 2.6, 0.1, "red"], [[-2, 12.4, -2.6], 1.8, 0.6, "silver"], [[9, 11, -2.6], 2.0, -0.8, "copper"], [[4, 13, -3], 2.2, -0.1, "pale"], [[12.5, 9, -2], 1.6, -1.1, "gold"]];
  const branches = BRANCHES.map(([tip, size, turn, kind], number) => {
    const own = new THREE.Group();
    const foot = new THREE.Vector3(-0.35 + number * 0.02, 2.2 + Math.min(number, 3) * 0.3, -0.6);
    const end = new THREE.Vector3(...tip);
    const curve = new THREE.CatmullRomCurve3([foot, new THREE.Vector3(mix(foot.x, end.x, 0.12), mix(foot.y, end.y, 0.6), -1.6), end]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.08 + size * 0.04, 10), brass.dark);
    stem.castShadow = true;
    const horn = buildHorn(random, {outer: brass[kind === "red" ? "gold" : kind], inner: kind === "red" ? brass.red : brass.inside, rim: brass.pale, petals: 8 + (number % 3) * 2, flare: 0.9 + (number % 3) * 0.2});
    horn.position.copy(end);
    horn.rotation.set(-0.15 - (number % 3) * 0.12, turn, 0, "YXZ");
    horn.scale.setScalar(size);
    own.add(stem, horn);
    tree.add(own);
    return {own, stem, horn, size, turn, number};
  });

  // `grow`: 0 the little horn alone, 1 the whole tree. `voice`: how loud, the mouths open and close with it. `out`: how long ago the cloth shot out
  group.show = (t, {grow, voice, out}) => {
    const big = 1.45 + grow * 0.8;
    main.scale.setScalar(big * (1 + voice * 0.1));
    branches.forEach(({own, stem, horn, size, turn, number}) => {
      const share = smooth(number / 10, number / 10 + 0.18, grow);
      own.visible = share > 0.001;
      stem.geometry.setDrawRange(0, Math.floor(clamp(share * 1.4) * 40) * 60);
      horn.visible = share > 0.55;
      horn.scale.setScalar(size * smooth(0.55, 1, share) * (1 + voice * 0.16 * (number % 2 ? 1 : 0.6)));
      horn.rotation.y = turn + Math.sin(t * 0.7 + number) * 0.08;
    });
    // the cloth sits in the mouth until the first shout, then flies out across the stage, turning, and lies until the next set
    cloth.visible = out < 7;
    const mouth = main.userData.mouth.clone().multiplyScalar(main.scale.x).add(main.position);
    mouth.z += 0.1;
    if (out < 0) {
      // plugged into the middle of the mouth, the brass rim all round it
      cloth.position.copy(mouth);
      cloth.position.y += 0.15 * big;
      cloth.rotation.set(0.1, 0, Math.sin(t * 2) * 0.04);
      cloth.scale.setScalar(big * 0.62);
    } else {
      const air = Math.min(out, 1.25);
      cloth.position.set(mouth.x + air * 7.5, Math.max(0.45, mouth.y + air * 4.4 - 6.4 * air * air), mouth.z + air * 4);
      cloth.rotation.set(air * 9, air * 5, air * 7 + 0.5);
      cloth.scale.setScalar(big * 0.9);
    }
  };
  group.main = main;
  return group;
}
