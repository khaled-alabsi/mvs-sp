// The six places, each made to catch light: a shut theatre, a hall of folding mirrors, a snow globe, a greenhouse of coloured glass, a desert
// at dusk and an empty pool with tiles of gold. The heart hangs at their middle; the floor lies at FLOOR. Also the sky, the chain and the
// cloth that falls at the end.
import * as THREE from "three";
import {buildRandom, clamp, mix, smooth} from "./song.js";

export const FLOOR = -10;
const TURN = Math.PI * 2;
const GOLD = 0xd9a24a;
const metal = (colour, roughness = 0.3) => new THREE.MeshStandardMaterial({color: colour, metalness: 1, roughness});
const matte = (colour, roughness = 0.75, extra = {}) => new THREE.MeshStandardMaterial({color: colour, metalness: 0.05, roughness, ...extra});
const lamp = (colour, power = 1) => new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power)});
const put = (group, geometry, material, at = [0, 0, 0], turn = [0, 0, 0], size = null) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  if (size) mesh.scale.set(...size);
  group.add(mesh);
  return mesh;
};
// Many copies of one shape; `list` holds {at, turn, size, colour}
const many = (group, geometry, material, list) => {
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  const one = new THREE.Object3D();
  list.forEach((item, number) => {
    one.position.set(...item.at);
    one.rotation.set(...(item.turn ?? [0, 0, 0]));
    one.scale.set(...(item.size ?? [1, 1, 1]));
    one.updateMatrix();
    mesh.setMatrixAt(number, one.matrix);
    if (item.colour !== undefined) mesh.setColorAt(number, new THREE.Color(item.colour));
  });
  mesh.frustumCulled = false;
  group.add(mesh);
  return mesh;
};
const paint = (width, height, draw, repeat = null) => {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(...repeat); }
  return texture;
};
// Cloth that hangs in folds
const drape = (width, height, folds, depth) => {
  const geometry = new THREE.PlaneGeometry(width, height, folds * 10, 14);
  const places = geometry.attributes.position;
  for (let number = 0; number < places.count; number += 1) {
    const x = places.getX(number), y = places.getY(number);
    places.setZ(number, depth * Math.sin((x / width) * folds * TURN + Math.sin(y * 0.21) * 0.5) * (0.7 + 0.3 * (0.5 - y / height)));
  }
  geometry.computeVertexNormals();
  return geometry;
};
// A floor of boards, or of many small stones of one kind of colour: no two alike
const boards = (random) => paint(1024, 1024, (pen, width) => {
  for (let row = 0; row < 24; row += 1) {
    let x = -random() * 300;
    while (x < width) {
      const long = 160 + random() * 340;
      pen.fillStyle = `hsl(${20 + random() * 12}, ${40 + random() * 18}%, ${14 + random() * 12}%)`;
      pen.fillRect(x, (row * width) / 24, long - 2, width / 24 - 2);
      x += long;
    }
  }
});

function buildTheatre(random) {
  const group = new THREE.Group();
  put(group, new THREE.CylinderGeometry(19, 19, 1, 72), new THREE.MeshStandardMaterial({map: boards(random), roughness: 0.32, metalness: 0.25}), [0, FLOOR - 0.5, 0]);
  put(group, new THREE.TorusGeometry(19, 0.35, 8, 96), metal(GOLD, 0.25), [0, FLOOR, 0], [Math.PI / 2, 0, 0]);
  put(group, new THREE.PlaneGeometry(120, 90), matte(0x1c0710), [0, FLOOR - 4, 14], [-Math.PI / 2, 0, 0]);
  // The stalls: rows of dusty red seats in bows before the stage
  const backList = [], seatList = [], armList = [];
  for (let row = 0; row < 5; row += 1) {
    const far = 22 + row * 3.6;
    for (let number = -11; number <= 11; number += 1) {
      const turn = number * (2.15 / far);
      const x = Math.sin(turn) * far, z = Math.cos(turn) * far, y = FLOOR - 4 + row * 0.55;
      const dust = new THREE.Color(0x8c1830).offsetHSL((random() - 0.5) * 0.02, -random() * 0.15, (random() - 0.5) * 0.06).getHex();
      const isDown = random() < 0.85;
      backList.push({at: [x, y + 2.1, z + 0.62], turn: [-0.14, turn, 0], size: [1, 1, 1], colour: dust});
      seatList.push({at: [x, y + (isDown ? 1.0 : 1.7), z - (isDown ? 0 : -0.35)], turn: [isDown ? 0 : 1.25, turn, 0], colour: dust});
      armList.push({at: [x + Math.cos(turn) * 0.85, y + 1.35, z - Math.sin(turn) * 0.85], turn: [0, turn, 0]});
    }
  }
  many(group, new THREE.CapsuleGeometry(0.62, 0.7, 4, 12).scale(1.1, 1, 0.35), matte(0xffffff, 0.9), backList);
  many(group, new THREE.CapsuleGeometry(0.3, 0.9, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 2.2), matte(0xffffff, 0.9), seatList);
  many(group, new THREE.CapsuleGeometry(0.11, 1.0, 4, 8).rotateX(Math.PI / 2), metal(GOLD, 0.35), armList);
  // The stage's frame: two fluted pillars, an arch of gold, red cloth behind and in loops above
  const velvet = matte(0x6a0c22, 0.65, {side: THREE.DoubleSide});
  put(group, drape(52, 34, 15, 0.9), velvet, [0, FLOOR + 16, -22]);
  for (const side of [-1, 1]) {
    put(group, new THREE.CylinderGeometry(1.4, 1.7, 30, 20, 1), metal(0xa9742e, 0.42), [side * 23, FLOOR + 15, -17]);
    for (let ring = 0; ring < 3; ring += 1) put(group, new THREE.TorusGeometry(1.75 - ring * 0.08, 0.3, 8, 28), metal(GOLD, 0.25), [side * 23, FLOOR + 1 + ring * 14, -17], [Math.PI / 2, 0, 0]);
    put(group, drape(9, 30, 4, 0.8), velvet, [side * 19.5, FLOOR + 15, -17.5], [0, -side * 0.25, 0]);
  }
  put(group, new THREE.TorusGeometry(23, 0.9, 10, 80, Math.PI), metal(GOLD, 0.28), [0, FLOOR + 17, -17], [0, 0, 0], [1, 0.55, 1]);
  for (let number = 0; number < 7; number += 1) {
    put(group, new THREE.TorusGeometry(3.4, 1.1, 10, 32, Math.PI), velvet, [-19.2 + number * 6.4, FLOOR + 27.5 - Math.abs(number - 3) * 0.7, -16.8], [0, 0, Math.PI], [1, 0.75, 0.5]);
  }
  // Footlights
  const shellList = [], lightList = [];
  for (let number = -9; number <= 9; number += 1) {
    const turn = number * 0.13;
    const at = [Math.sin(turn) * 18, FLOOR + 0.25, Math.cos(turn) * 18];
    shellList.push({at, turn: [0, turn, 0]});
    lightList.push({at: [at[0], at[1] + 0.3, at[2] - 0.15], colour: [0xffc060, 0xff6a80, 0x60e0d8, 0xffc060][((number % 4) + 4) % 4]});
  }
  many(group, new THREE.SphereGeometry(0.55, 14, 8, 0, TURN, 0, Math.PI / 2), metal(GOLD, 0.3), shellList);
  many(group, new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial(), lightList);
  // The lamp sign over the stage
  const sign = new THREE.Group();
  put(sign, new THREE.BoxGeometry(23, 5.2, 0.6), matte(0x14081c, 0.4));
  put(sign, new THREE.BoxGeometry(23.8, 6, 0.35), metal(GOLD, 0.25), [0, 0, -0.25]);
  // The heart's chain crosses the middle of the sign, so the name leaves that strip free: "PJ" ends before it, "ABSI" begins after it
  // The letters are drawn here, five bulbs high by seven, so no machine's font can thin or cut one
  const GLYPHS = {P: ["1111.", "1...1", "1...1", "1111.", "1....", "1....", "1...."], J: ["..111", "...1.", "...1.", "...1.", "...1.", "1..1.", ".11.."],
                  A: [".111.", "1...1", "1...1", "11111", "1...1", "1...1", "1...1"], B: ["1111.", "1...1", "1...1", "1111.", "1...1", "1...1", "1111."],
                  S: [".1111", "1....", "1....", ".111.", "....1", "....1", "1111."], I: ["111", ".1.", ".1.", ".1.", ".1.", ".1.", "111"]};
  const bulbList = [];
  // Every dot of a letter is a block of four bulbs; `left` counts in bulbs from the chain
  const write = (word, left) => {
    let column = left;
    for (const letter of word) {
      GLYPHS[letter].forEach((row, y) => [...row].forEach((dot, x) => {
        if (dot !== "1") return;
        for (const [right, down] of [[0, 0], [1, 0], [0, 1], [1, 1]]) bulbList.push({at: [(column + x * 2 + right) * 0.22, (6.5 - y * 2 - down) * 0.24, 0.45]});
      }));
      column += GLYPHS[letter][0].length * 2 + 2;
    }
  };
  write("PJ", -27);
  write("ABSI", 5);
  const bulbs = many(sign, new THREE.SphereGeometry(0.125, 8, 6), lamp(0xffd27a, 1.5), bulbList);
  const rimList = [];
  for (let number = 0; number < 44; number += 1) {
    const share = number / 44;
    const [x, y] = share < 0.4 ? [-9.3 + share / 0.4 * 18.6, 2.75] : share < 0.5 ? [9.3, 2.75 - (share - 0.4) / 0.1 * 5.5]
      : share < 0.9 ? [9.3 - (share - 0.5) / 0.4 * 18.6, -2.75] : [-9.3, -2.75 + (share - 0.9) / 0.1 * 5.5];
    rimList.push({at: [x, y, 0.35], colour: 0xff5a7a});
  }
  for (const one of rimList) one.at[0] *= 1.2;
  const rim = many(sign, new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial(), rimList);
  group.add(sign);
  const colour = new THREE.Color();
  return {group, roomRadius: 26, surfaces: {floor: 18.5, back: -21.5}, look: {sky: [0x2a0a18, 0x3a1028, 0x100a2c], key: 0xffc47a, keyPower: 1.9, rim: 0x6a6cff, rimPower: 2.2, hemiSky: 0x4a2a60, hemiGround: 0x401018, fog: 0x200a1c, fogThick: 0.006},
    // `board`: {angle, size} hangs the sign behind the heart as seen from that angle round the chain; null leaves it dark and out
    show(t, {beat, beatNumber, board}) {
      sign.visible = Boolean(board);
      if (board) {
        // Near enough to the heart that neither end reaches into the folds of the cloth behind
        sign.position.set(-Math.sin(board.angle) * 11, FLOOR + board.high - 0.6, -Math.cos(board.angle) * 11);
        sign.rotation.y = board.angle;
        sign.scale.setScalar(board.size * 0.9);
      }
      for (let number = 0; number < rimList.length; number += 1) rim.setColorAt(number, colour.set(0xff5a7a).multiplyScalar((number + beatNumber) % 3 === 0 ? 2.2 : 0.55));
      rim.instanceColor.needsUpdate = true;
      bulbs.material.color.set(0xffd27a).multiplyScalar(1.15 + beat * 0.8);
    }};
}

function buildHall(random) {
  const group = new THREE.Group();
  const inlay = paint(1024, 1024, (pen, size) => {
    pen.fillStyle = "#1a0f2e";
    pen.fillRect(0, 0, size, size);
    for (let ring = 15; ring > 0; ring -= 1) {
      const pieces = 6 + ring * 5;
      for (let number = 0; number < pieces; number += 1) {
        pen.fillStyle = `hsl(${[265, 325, 38, 190][(ring + number * (ring % 2 + 1)) % 4]}, ${50 + random() * 20}%, ${10 + random() * 17}%)`;
        pen.beginPath();
        pen.moveTo(size / 2, size / 2);
        pen.arc(size / 2, size / 2, ring * 34, (number / pieces) * TURN + ring * 0.21, ((number + 0.94) / pieces) * TURN + ring * 0.21);
        pen.fill();
      }
    }
  });
  put(group, new THREE.CircleGeometry(34, 72), new THREE.MeshStandardMaterial({map: inlay, roughness: 0.14, metalness: 0.65}), [0, FLOOR, 0], [-Math.PI / 2, 0, 0]);
  // Tall folding mirrors all round, each leaning its own way, framed in gold, with a lamp between
  const glass = metal(0x9fb0d8, 0.05);
  const gilt = metal(GOLD, 0.24);
  const lampColours = [0xffc060, 0xff5a86, 0x40e0d0, 0xa070ff, 0xffa030];
  for (let number = 0; number < 18; number += 1) {
    const turn = (number / 18) * TURN;
    const far = 27;
    const panel = new THREE.Group();
    panel.position.set(Math.sin(turn) * far, FLOOR, Math.cos(turn) * far);
    panel.rotation.y = turn + Math.PI + (number % 2 ? 0.42 : -0.42);
    put(panel, new THREE.PlaneGeometry(7.2, 19), glass, [0, 9.5, 0]);
    put(panel, new THREE.TorusGeometry(3.7, 0.2, 8, 40, Math.PI), gilt, [0, 19, 0.05]);
    put(panel, new THREE.CircleGeometry(3.6, 40, 0, Math.PI), glass, [0, 19, 0]);
    for (const side of [-1, 1]) put(panel, new THREE.CylinderGeometry(0.22, 0.22, 19, 10), gilt, [side * 3.7, 9.5, 0.05]);
    group.add(panel);
    const between = turn + TURN / 36;
    const colour = lampColours[number % 5];
    for (let height = 0; height < 3; height += 1) put(group, new THREE.SphereGeometry(0.55 - height * 0.1, 12, 10), lamp(colour, 1.5), [Math.sin(between) * 24.5, FLOOR + 3 + height * 6.5, Math.cos(between) * 24.5]);
  }
  return {group, roomRadius: 26, surfaces: {floor: 24, wall: 26.6, top: 8}, look: {sky: [0x2a1040, 0x3c1858, 0x0c0c34], key: 0xffd0a0, keyPower: 1.6, rim: 0xff50a0, rimPower: 2.4, hemiSky: 0x50308a, hemiGround: 0x30102a, fog: 0x1c0c34, fogThick: 0.006}, show() {}};
}

const fresnel = (colour, power, strength) => new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: {colour: {value: new THREE.Color(colour)}},
  vertexShader: "varying vec3 vNormal_, vSeen; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); vNormal_ = normalMatrix * normal; vSeen = -seen.xyz; gl_Position = projectionMatrix * seen; }",
  fragmentShader: `uniform vec3 colour; varying vec3 vNormal_, vSeen;
    void main() { float edge = 1.0 - abs(dot(normalize(vNormal_), normalize(vSeen))); gl_FragColor = vec4(colour * pow(clamp(edge, 0.0, 1.0), ${power.toFixed(2)}) * ${strength.toFixed(2)}, 1.0); }`});

function buildGlobe(random) {
  const group = new THREE.Group();
  const snow = new THREE.PlaneGeometry(70, 70, 90, 90).rotateX(-Math.PI / 2);
  const places = snow.attributes.position;
  for (let number = 0; number < places.count; number += 1) {
    const x = places.getX(number), z = places.getZ(number), far = Math.hypot(x, z);
    places.setY(number, smooth(10, 26, far) * (2.2 + 1.3 * Math.sin(x * 0.27) * Math.cos(z * 0.31)) - smooth(31, 34, far) * 9);
  }
  snow.computeVertexNormals();
  put(group, snow, matte(0x9fb2e0, 0.55), [0, FLOOR, 0]);
  put(group, new THREE.SphereGeometry(33, 64, 40), fresnel(0x7ab0ff, 3.2, 0.8), [0, FLOOR + 9, 0]);
  put(group, new THREE.CylinderGeometry(32, 35, 4, 72), matte(0x5a2a18, 0.35), [0, FLOOR - 3.4, 0]);
  put(group, new THREE.TorusGeometry(32, 0.6, 10, 96), metal(GOLD, 0.28), [0, FLOOR - 1.3, 0], [Math.PI / 2, 0, 0]);
  // A little town round the rim, its windows warm
  const houseList = [], roofList = [], windowList = [], treeList = [], capList = [];
  for (let number = 0; number < 30; number += 1) {
    const turn = (number / 30) * TURN + random() * 0.12;
    const far = 19 + random() * 7;
    const x = Math.sin(turn) * far, z = Math.cos(turn) * far;
    const ground = FLOOR + smooth(10, 26, far) * (2.2 + 1.3 * Math.sin(x * 0.27) * Math.cos(z * 0.31)) - 0.2;
    if (number % 3 === 2) {
      for (let tier = 0; tier < 3; tier += 1) {
        treeList.push({at: [x, ground + 1.3 + tier * 1.1, z], size: [1.6 - tier * 0.4, 1.9 - tier * 0.25, 1.6 - tier * 0.4]});
        capList.push({at: [x, ground + 2.05 + tier * 1.1, z], size: [(1.6 - tier * 0.4) * 0.45, 0.6, (1.6 - tier * 0.4) * 0.45]});
      }
      continue;
    }
    const wide = 1.8 + random(), high = 1.8 + random() * 2.4;
    houseList.push({at: [x, ground + high / 2, z], turn: [0, turn, 0], size: [wide, high, 2], colour: [0x8a3c48, 0x3c5a8a, 0x9a6a2a, 0x4a7a6a][number % 4]});
    roofList.push({at: [x, ground + high + 0.75, z], turn: [0, turn + Math.PI / 4, 0], size: [wide * 0.85, 1.5, 1.7]});
    for (const [dx, dy] of [[-0.28, 0.3], [0.28, 0.3], [0.28, 0.72], [-0.28, 0.72]]) {
      if (random() < 0.3) continue;
      const out = -1.03;
      windowList.push({at: [x + Math.cos(turn) * dx * wide + Math.sin(turn) * out, ground + high * dy, z - Math.sin(turn) * dx * wide + Math.cos(turn) * out], turn: [0, turn + Math.PI, 0]});
    }
  }
  many(group, new THREE.BoxGeometry(1, 1, 1), matte(0xffffff), houseList);
  many(group, new THREE.ConeGeometry(1, 1, 4), matte(0xdbe6ff, 0.5), roofList);
  many(group, new THREE.PlaneGeometry(0.42, 0.55), new THREE.MeshBasicMaterial({color: new THREE.Color(0xffb040).multiplyScalar(1.6), side: THREE.DoubleSide}), windowList);
  many(group, new THREE.ConeGeometry(1, 1, 9), matte(0x145048), treeList);
  many(group, new THREE.ConeGeometry(1, 1, 9), matte(0xdbe6ff, 0.5), capList);
  const flakeCount = 1500;
  const flakeList = Array.from({length: flakeCount}, () => [(random() - 0.5) * 52, random() * 34, (random() - 0.5) * 52, 0.7 + random()]);
  const flakes = many(group, new THREE.IcosahedronGeometry(0.075, 0), lamp(0xcfe0ff, 0.9), flakeList.map(() => ({at: [0, 0, 0]})));
  const matrix = new THREE.Matrix4();
  return {group, roomRadius: 25, surfaces: {floor: 12}, look: {sky: [0x101c4a, 0x243c7a, 0x0a1038], key: 0xbcd0ff, keyPower: 1.7, rim: 0xffa050, rimPower: 2.2, hemiSky: 0x40509a, hemiGround: 0x281830, fog: 0x14204a, fogThick: 0.006},
    show(t, {beat}) {
      flakeList.forEach(([x, y, z, pace], number) => {
        const high = FLOOR + (((y - t * pace * 1.3) % 34) + 34) % 34;
        matrix.makeTranslation(x + Math.sin(t * 0.7 + number) * 0.8, high, z + Math.cos(t * 0.6 + number * 1.7) * 0.8);
        flakes.setMatrixAt(number, matrix);
      });
      flakes.instanceMatrix.needsUpdate = true;
    }};
}

const leafShape = () => {
  const outline = new THREE.Shape();
  outline.moveTo(0, 0);
  outline.bezierCurveTo(1.4, 0.8, 1.3, 2.6, 0, 4);
  outline.bezierCurveTo(-1.3, 2.6, -1.4, 0.8, 0, 0);
  const geometry = new THREE.ShapeGeometry(outline, 20);
  const places = geometry.attributes.position;
  for (let number = 0; number < places.count; number += 1) {
    const x = places.getX(number), y = places.getY(number);
    places.setZ(number, -y * y * 0.11 + Math.abs(x) * 0.35);
  }
  geometry.computeVertexNormals();
  return geometry;
};

function buildGreenhouse(random) {
  const group = new THREE.Group();
  put(group, new THREE.CircleGeometry(34, 64), matte(0x1c2418, 0.5, {metalness: 0.2}), [0, FLOOR, 0], [-Math.PI / 2, 0, 0]);
  // A vault of coloured panes, their corners pushed about so that none are alike, led in gold
  const vault = new THREE.SphereGeometry(30, 26, 11, 0, TURN, 0.18, 1.45);
  const places = vault.attributes.position;
  for (let number = 0; number < places.count; number += 1) {
    const x = places.getX(number), y = places.getY(number), z = places.getZ(number);
    const push = (a) => 1.3 * Math.sin(x * 0.9 + a) * Math.sin(y * 0.8 + a * 2) * Math.sin(z * 0.85 + a * 3);
    places.setXYZ(number, x + push(1), y + push(2), z + push(3));
  }
  const panes = vault.toNonIndexed();
  const at = panes.attributes.position;
  const colours = new Float32Array(at.count * 3);
  const colour = new THREE.Color(), edgeList = [];
  for (let face = 0; face < at.count; face += 3) {
    colour.set([0x1e7a6a, 0x8a2a5a, 0xb06a18, 0x3a2a8a, 0x1a4a7a, 0x0c3028][Math.floor(random() * 6)]).multiplyScalar(0.7 + random() * 0.6);
    for (let corner = 0; corner < 3; corner += 1) colours.set([colour.r, colour.g, colour.b], (face + corner) * 3);
    for (const [a, b] of [[0, 1], [1, 2]]) edgeList.push([new THREE.Vector3().fromBufferAttribute(at, face + a), new THREE.Vector3().fromBufferAttribute(at, face + b)]);
  }
  panes.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  put(group, panes, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, opacity: 0.62, side: THREE.BackSide, depthWrite: false}), [0, FLOOR - 2, 0]);
  const lead = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 5), metal(0x9a7030, 0.4), edgeList.length);
  const one = new THREE.Object3D(), way = new THREE.Vector3();
  edgeList.forEach(([from, to], number) => {
    way.subVectors(to, from);
    one.position.addVectors(from, to).multiplyScalar(0.5).y += FLOOR - 2;
    one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
    one.scale.set(1, way.length(), 1);
    one.updateMatrix();
    lead.setMatrixAt(number, one.matrix);
  });
  lead.frustumCulled = false;
  group.add(lead);
  // Great leaves round the rim, and lanterns among them
  const leafList = [], potList = [];
  for (let clump = 0; clump < 24; clump += 1) {
    const turn = (clump / 24) * TURN + random() * 0.1;
    const far = 20 + random() * 6;
    const x = Math.sin(turn) * far, z = Math.cos(turn) * far;
    potList.push({at: [x, FLOOR + 0.9, z], size: [1, 1, 1]});
    for (let leaf = 0; leaf < 9; leaf += 1) {
      const grow = 0.8 + random() * 1.1;
      leafList.push({at: [x, FLOOR + 1.6, z], turn: [0.2 + random() * 0.75, (leaf / 9) * TURN + random(), 0], size: [grow, grow * 1.25, grow],
                     colour: new THREE.Color(0x1f7a48).offsetHSL((random() - 0.5) * 0.14, 0, (random() - 0.6) * 0.14).getHex()});
    }
  }
  const leaves = many(group, leafShape(), matte(0xffffff, 0.45, {side: THREE.DoubleSide}), leafList);
  leaves.material.shadowSide = THREE.DoubleSide;
  many(group, new THREE.CylinderGeometry(1.3, 0.9, 1.8, 20), matte(0x8a3a20, 0.6), potList);
  const lantern = [0xffb048, 0xff5c7c, 0x50e0c8, 0xffb048, 0xb080ff];
  for (let number = 0; number < 16; number += 1) {
    const turn = (number / 16) * TURN + 0.1;
    const at_ = [Math.sin(turn) * 18.5, FLOOR + 4.5 + (number % 3) * 2.6, Math.cos(turn) * 18.5];
    put(group, new THREE.SphereGeometry(0.55, 16, 12), lamp(lantern[number % 5], 1.4), at_, [0, 0, 0], [1, 1.3, 1]);
    put(group, new THREE.ConeGeometry(0.65, 0.45, 12), metal(GOLD, 0.3), [at_[0], at_[1] + 0.85, at_[2]]);
  }
  return {group, roomRadius: 26, surfaces: {floor: 19}, look: {sky: [0x0a2a28, 0x144a44, 0x141a40], key: 0xffd090, keyPower: 2, rim: 0x50e0c0, rimPower: 2, hemiSky: 0x2a6a5a, hemiGround: 0x2a2010, fog: 0x0c201c, fogThick: 0.005}, show() {}};
}

function buildDesert(random) {
  const group = new THREE.Group();
  const duneAt = (x, z) => smooth(11, 30, Math.hypot(x, z)) * (3.4 * Math.sin(x * 0.085 + Math.sin(z * 0.06) * 2) ** 2 + 1.6 * Math.sin(z * 0.11 + x * 0.04) ** 2) + 0.12 * Math.sin(x * 1.3 + Math.sin(z * 0.5) * 2);
  const sand = new THREE.PlaneGeometry(190, 190, 260, 260).rotateX(-Math.PI / 2);
  const places = sand.attributes.position;
  for (let number = 0; number < places.count; number += 1) places.setY(number, duneAt(places.getX(number), places.getZ(number)));
  sand.computeVertexNormals();
  put(group, sand, matte(0xd09a5a, 0.85), [0, FLOOR, 0]);
  // Arches and standing rocks of red stone far off, rough and no two alike
  const rock = (geometry, rough) => {
    const spots = geometry.attributes.position;
    for (let number = 0; number < spots.count; number += 1) {
      const x = spots.getX(number), y = spots.getY(number), z = spots.getZ(number);
      const push = 1 + rough * (Math.sin(x * 1.9 + y * 2.3) * Math.sin(z * 2.1 - y * 1.3) + 0.6 * Math.sin(y * 4.7 + x * 3.1));
      spots.setXYZ(number, x * push, y, z * push);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const stone = matte(0x8a3830, 0.9, {flatShading: true});
  for (let number = 0; number < 13; number += 1) {
    const turn = (number / 13) * TURN + random() * 0.3;
    const far = 34 + random() * 24;
    const at = [Math.sin(turn) * far, FLOOR, Math.cos(turn) * far];
    if (number % 4 === 1) put(group, rock(new THREE.TorusGeometry(6 + random() * 3, 1.6, 9, 40, Math.PI), 0.05), stone, [at[0], at[1] + 1, at[2]], [0, turn + (random() - 0.5), 0]);
    else put(group, rock(new THREE.CylinderGeometry(1 + random() * 2, 3 + random() * 2.5, 7 + random() * 11, 11, 9), 0.13), stone, [at[0], at[1] + 3, at[2]], [0, random() * 6, 0]);
  }
  // Lanterns of paper stand in the sand in a wide ring
  const paperList = [];
  for (let number = 0; number < 46; number += 1) {
    const turn = (number / 46) * TURN;
    const far = 18 + (number % 3) * 2.4;
    paperList.push({at: [Math.sin(turn) * far, FLOOR + duneAt(Math.sin(turn) * far, Math.cos(turn) * far) + 0.6, Math.cos(turn) * far], size: [1, 1.4, 1], colour: [0xffa040, 0xff5870, 0xffc860][number % 3]});
  }
  many(group, new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshBasicMaterial(), paperList);
  return {group, roomRadius: 30, surfaces: {floor: 12}, look: {sky: [0xff9a48, 0x6a3a8a, 0x0c1454], key: 0xffa858, keyPower: 2.6, rim: 0x6088ff, rimPower: 2.6, hemiSky: 0x4a58b0, hemiGround: 0x602818, fog: 0x6a3c70, fogThick: 0.0035, stars: 1}, show() {}};
}

function buildPool(random) {
  const group = new THREE.Group();
  // Small hand broken tiles of gold and turquoise: a jittered net of corners, so no tile is square
  const mosaic = (hue, spread, light) => paint(1024, 512, (pen, width, height) => {
    pen.fillStyle = "#2a1608";
    pen.fillRect(0, 0, width, height);
    const wide = 48, high = 24, step = width / wide;
    const corner = [];
    for (let y = 0; y <= high; y += 1) corner.push(Array.from({length: wide + 1}, (_, x) => [x * step + (random() - 0.5) * step * 0.55, y * step + (random() - 0.5) * step * 0.55]));
    for (let y = 0; y <= high; y += 1) corner[y][wide] = [corner[y][0][0] + width, corner[y][0][1]];
    for (let y = 0; y < high; y += 1) for (let x = 0; x < wide; x += 1) {
      const points = [corner[y][x], corner[y][x + 1], corner[y + 1][x + 1], corner[y + 1][x]];
      const middle = [0, 1].map((axis) => points.reduce((sum, p) => sum + p[axis], 0) / 4);
      pen.fillStyle = `hsl(${hue + (random() - 0.5) * spread}, ${62 + random() * 25}%, ${light + random() * 26}%)`;
      pen.beginPath();
      points.forEach((p, number) => pen[number ? "lineTo" : "moveTo"](p[0] + (middle[0] - p[0]) * 0.1, p[1] + (middle[1] - p[1]) * 0.1));
      pen.fill();
    }
  }, [3, 1]);
  const gilt = new THREE.MeshStandardMaterial({map: mosaic(40, 16, 30), metalness: 0.85, roughness: 0.24, side: THREE.DoubleSide});
  const floor = mosaic(40, 18, 22);
  floor.repeat.set(3, 6);
  put(group, new THREE.CircleGeometry(23, 72), new THREE.MeshStandardMaterial({map: floor, metalness: 0.75, roughness: 0.22}), [0, FLOOR, 0], [-Math.PI / 2, 0, 0]);
  put(group, new THREE.CylinderGeometry(23, 23, 7, 96, 1, true), gilt, [0, FLOOR + 3.5, 0]);
  put(group, new THREE.TorusGeometry(23.2, 0.65, 10, 120), matte(0x9adcd8, 0.3), [0, FLOOR + 7.1, 0], [Math.PI / 2, 0, 0]);
  put(group, new THREE.RingGeometry(23.4, 60, 96), matte(0x1c4a58, 0.6), [0, FLOOR + 7, 0], [-Math.PI / 2, 0, 0]);
  const chrome = metal(0xc8d8e0, 0.16);
  for (const turn of [2.5, 4.1]) {
    const ladder = new THREE.Group();
    ladder.position.set(Math.sin(turn) * 22.4, FLOOR, Math.cos(turn) * 22.4);
    ladder.rotation.y = turn + Math.PI;
    for (const side of [-1, 1]) {
      put(ladder, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[side, 1, 0], [side, 7.5, 0], [side, 9, -0.6], [side, 7.4, -1.6]].map((p) => new THREE.Vector3(...p))), 40, 0.16, 8), chrome);
    }
    for (let rung = 0; rung < 5; rung += 1) put(ladder, new THREE.CylinderGeometry(0.11, 0.11, 2, 8), chrome, [0, 2 + rung * 1.15, 0], [0, 0, Math.PI / 2]);
    group.add(ladder);
  }
  const frond = matte(0x0c5048, 0.55, {side: THREE.DoubleSide});
  const leaf = leafShape().scale(0.55, 1.25, 1);
  for (let number = 0; number < 9; number += 1) {
    const turn = (number / 9) * TURN + 0.35;
    const x = Math.sin(turn) * 27, z = Math.cos(turn) * 27, high = 11 + random() * 6;
    put(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, FLOOR + 6.5, z), new THREE.Vector3(x + 0.8, FLOOR + 7 + high * 0.6, z), new THREE.Vector3(x + 2, FLOOR + 7 + high, z)]), 24, 0.42, 8), matte(0x5a3a28, 0.9));
    for (let blade = 0; blade < 8; blade += 1) {
      const one = put(group, leaf, frond, [x + 2, FLOOR + 7 + high, z], [0, (blade / 8) * TURN, 0], [1.2, 1.6, 1.2]);
      one.rotateX(1.25);
    }
    put(group, new THREE.SphereGeometry(0.6, 14, 10), lamp([0xffc060, 0x50e8e0, 0xff6090][number % 3], 1.1), [Math.sin(turn + 0.33) * 25, FLOOR + 8.2, Math.cos(turn + 0.33) * 25]);
  }
  return {group, roomRadius: 22.6, surfaces: {floor: 22.5, wall: 22.8, top: -3.2}, look: {sky: [0x0c4a60, 0x1a2a6a, 0x080c30], key: 0xffd890, keyPower: 2.1, rim: 0x40e8e0, rimPower: 2.4, hemiSky: 0x2a7a90, hemiGround: 0x6a4810, fog: 0x0a2440, fogThick: 0.004, stars: 1}, show() {}};
}

export const PLACE_NAMES = ["theatre", "hall", "globe", "greenhouse", "desert", "pool"];

export function buildPlaces(seed) {
  const builderList = [buildTheatre, buildHall, buildGlobe, buildGreenhouse, buildDesert, buildPool];
  return Object.fromEntries(builderList.map((build, number) => [PLACE_NAMES[number], build(buildRandom(seed + number * 31))]));
}

// The sky round everything: three colours from the ground up, soft clouds of light and stars. It follows the eye.
export function buildSky(random) {
  const uniforms = {low: {value: new THREE.Color()}, middle: {value: new THREE.Color()}, high: {value: new THREE.Color()}};
  const sky = new THREE.Mesh(new THREE.SphereGeometry(95, 48, 32), new THREE.ShaderMaterial({uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 low, middle, high; varying vec3 vWay;
      void main() {
        vec3 way = normalize(vWay);
        vec3 colour = mix(low, middle, smoothstep(-0.25, 0.12, way.y));
        colour = mix(colour, high, smoothstep(0.1, 0.7, way.y));
        float cloud = sin(way.x * 7.0 + sin(way.y * 9.0 + way.z * 4.0)) * sin(way.z * 6.0 + way.y * 5.0);
        colour *= 1.0 + 0.16 * cloud;
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  sky.renderOrder = -2;
  const count = 900;
  const stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({color: 0xbfd0ff, fog: false}), count);
  const one = new THREE.Object3D();
  for (let number = 0; number < count; number += 1) {
    const y = random() * 0.95 + 0.04, turn = random() * TURN, flat = Math.sqrt(1 - y * y);
    one.position.set(Math.cos(turn) * flat * 90, y * 90, Math.sin(turn) * flat * 90);
    one.scale.setScalar(0.07 + random() ** 4 * 0.3);
    one.updateMatrix();
    stars.setMatrixAt(number, one.matrix);
  }
  const group = new THREE.Group();
  group.add(sky, stars);
  return {group, uniforms, stars};
}

// Gold chain links from the heart's notch up out of sight
export function buildChain() {
  const link = new THREE.TorusGeometry(0.34, 0.1, 8, 20).scale(1, 1.55, 1);
  const chain = new THREE.InstancedMesh(link, metal(GOLD, 0.22), 34);
  const one = new THREE.Object3D();
  chain.frustumCulled = false;
  chain.show = (at, turn, size = 1) => {
    for (let number = 0; number < 34; number += 1) {
      one.position.set(at.x, at.y + 4.1 * size + number * 0.82, at.z);
      one.rotation.set(0, turn + (number % 2) * Math.PI / 2, 0);
      one.updateMatrix();
      chain.setMatrixAt(number, one.matrix);
    }
    chain.instanceMatrix.needsUpdate = true;
  };
  return chain;
}

export const CURTAIN_Z = 8.5;

// The last cloth: it falls before the heart, and the heart's spots shine through it
export function buildCurtain() {
  const material = matte(0x7a0e2a, 0.6, {side: THREE.DoubleSide, transparent: true, opacity: 0.66, emissive: 0x2a0410, depthWrite: false});
  const curtain = new THREE.Mesh(drape(46, 36, 13, 0.55), material);
  const hem = new THREE.Mesh(new THREE.BoxGeometry(46, 0.45, 1.3), metal(GOLD, 0.3));
  hem.position.y = -18;
  curtain.add(hem);
  curtain.show = (down) => {
    curtain.visible = down > 0.001;
    curtain.position.set(0, mix(FLOOR + 50, FLOOR + 18.4, smooth(0, 1, clamp(down))), CURTAIN_Z);
  };
  return curtain;
}
