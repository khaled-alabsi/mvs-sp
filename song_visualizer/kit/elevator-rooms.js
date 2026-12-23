// The floors of the tower of the effect `elevator`: nine rooms, each with a material, a light and a joke of its own. A room's floor is at y = 0,
// it is 12 wide, 4.2 high and reaches from the front of the tower at z = -1.75 back to z = -11.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {addSpots, buildGlowTexture} from "./elevator-light.js";
import {clamp, mix} from "./song.js";

export const FLOOR_HIGH = 4.6;
export const ROOM = {half: 6, high: 4.2, front: -1.75, back: -11};
const COLUMNS = 56;

const standard = (values) => addSpots(new THREE.MeshStandardMaterial(values));
const metal = (colour, roughness = 0.28) => standard({color: colour, metalness: 1, roughness});
const shine = (colour, power = 1) => new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power)});

function add(group, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// A painted surface that keeps a little of its own light, so no corner of a room is black
function painted(width, height, paint, {roughness = 0.75, own = 0.14, metalness = 0} = {}) {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return standard({map: texture, roughness, metalness, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: own, side: THREE.DoubleSide, envMapIntensity: 0.4});
}

function buildChance(seed) {
  let state = seed * 9973 + 11;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

// Art deco wall papers: arches, fans or tall steps, in the colours of the room
function paintWall(kind, ground, deep, gold) {
  return (pen, width, height) => {
    const fill = pen.createLinearGradient(0, 0, 0, height);
    fill.addColorStop(0, deep);
    fill.addColorStop(1, ground);
    pen.fillStyle = fill;
    pen.fillRect(0, 0, width, height);
    pen.strokeStyle = gold;
    if (kind === "fans") {
      for (let row = 0; row < 9; row += 1) for (let column = -1; column < 12; column += 1) {
        const x = column * 112 + (row % 2) * 56;
        const y = height - row * 62;
        for (let ring = 1; ring <= 4; ring += 1) {
          pen.lineWidth = ring === 4 ? 4 : 1.5;
          pen.beginPath();
          pen.arc(x, y, ring * 14, Math.PI, 0);
          pen.stroke();
        }
      }
    } else if (kind === "arches") {
      for (let column = 0; column < 6; column += 1) {
        const x = 85 + column * 171;
        for (const [wide, line] of [[70, 6], [56, 2], [40, 4]]) {
          pen.lineWidth = line;
          pen.beginPath();
          pen.moveTo(x - wide, height);
          pen.lineTo(x - wide, 200);
          pen.arc(x, 200, wide, Math.PI, 0);
          pen.lineTo(x + wide, height);
          pen.stroke();
        }
        for (let ray = -4; ray <= 4; ray += 1) {
          pen.lineWidth = 2;
          pen.beginPath();
          pen.moveTo(x + Math.sin(ray * 0.34) * 40, 200 - Math.cos(ray * 0.34) * 40);
          pen.lineTo(x + Math.sin(ray * 0.34) * 130, 200 - Math.cos(ray * 0.34) * 130);
          pen.stroke();
        }
      }
    } else {
      for (let column = 0; column < 22; column += 1) {
        const top = 40 + Math.abs((column % 6) - 3) * 46;
        for (const [shift, line] of [[0, 4], [13, 1.5], [24, 1.5]]) {
          pen.lineWidth = line;
          pen.strokeRect(column * 48 + shift, top + shift * 1.6, 40 - shift * 1.4, height);
        }
      }
    }
    pen.fillStyle = gold;
    for (const y of [8, 24, height - 40]) pen.fillRect(0, y, width, 6);
  };
}

function paintChevrons(light, dark, seam) {
  return (pen, width, height) => {
    const chance = buildChance(3);
    pen.fillStyle = seam;
    pen.fillRect(0, 0, width, height);
    for (let column = 0; column < 10; column += 1) for (let row = -4; row < 30; row += 1) {
      const x = column * 103;
      const y = row * 38;
      const lean = column % 2 ? 62 : -62;
      pen.fillStyle = chance() < 0.5 ? light : dark;
      pen.globalAlpha = 0.75 + chance() * 0.25;
      pen.beginPath();
      pen.moveTo(x + 2, y);
      pen.lineTo(x + 101, y + lean);
      pen.lineTo(x + 101, y + lean + 34);
      pen.lineTo(x + 2, y + 34);
      pen.fill();
    }
    pen.globalAlpha = 1;
  };
}

function paintMarble(ground, vein, gold) {
  return (pen, width, height) => {
    const chance = buildChance(9);
    pen.fillStyle = ground;
    pen.fillRect(0, 0, width, height);
    pen.strokeStyle = vein;
    for (let number = 0; number < 70; number += 1) {
      pen.globalAlpha = 0.1 + chance() * 0.4;
      pen.lineWidth = 0.5 + chance() * 3;
      let x = chance() * width;
      let y = chance() * height;
      pen.beginPath();
      pen.moveTo(x, y);
      for (let step = 0; step < 14; step += 1) pen.lineTo((x += (chance() - 0.3) * 60), (y += (chance() - 0.5) * 44));
      pen.stroke();
    }
    pen.globalAlpha = 1;
    pen.strokeStyle = gold;
    for (let ring = 1; ring < 8; ring += 1) {
      pen.lineWidth = ring % 3 ? 3 : 9;
      pen.beginPath();
      pen.arc(width / 2, height, ring * 105, Math.PI, 0);
      pen.stroke();
    }
  };
}

// The walls, ceiling and floor of a room, and its front in the face of the tower
function buildShell(group, {wall, floor, ceiling, frame}) {
  const {half, high, front, back} = ROOM;
  const deep = front - back;
  if (floor) add(group, new THREE.PlaneGeometry(half * 2, deep).rotateX(-Math.PI / 2), floor, 0, 0, (front + back) / 2);
  add(group, new THREE.PlaneGeometry(half * 2, high), wall, 0, high / 2, back);
  for (const side of [-1, 1]) add(group, new THREE.PlaneGeometry(deep, high).rotateY(-side * Math.PI / 2), wall, side * half, high / 2, (front + back) / 2);
  add(group, new THREE.PlaneGeometry(half * 2, deep).rotateX(Math.PI / 2), ceiling, 0, high, (front + back) / 2);
  add(group, new THREE.BoxGeometry(half * 2 + 0.5, FLOOR_HIGH - high, 0.5), frame.stone, 0, high + (FLOOR_HIGH - high) / 2, front);
  add(group, new THREE.CylinderGeometry(0.06, 0.06, half * 2 + 0.6, 14).rotateZ(Math.PI / 2), frame.brass, 0, high + 0.02, front + 0.28);
  add(group, new THREE.CylinderGeometry(0.04, 0.04, half * 2 + 0.6, 14).rotateZ(Math.PI / 2), frame.brass, 0, -0.03, front + 0.1);
  for (let ray = -7; ray <= 7; ray += 1) add(group, new THREE.BoxGeometry(0.07, 0.3, 0.04).translate(0, 0.17, 0), frame.brass, 0, high + 0.05, front + 0.27).rotation.z = ray * 0.21;
  for (const side of [-1, 1]) {
    for (const [wide, out, lower] of [[0.9, 0.25, 0], [0.55, 0.4, 0.45], [0.26, 0.54, 0.9]]) add(group, new THREE.BoxGeometry(wide, FLOOR_HIGH - lower, 0.2), frame.stone, side * (half + 0.45), (FLOOR_HIGH - lower) / 2, front + out - 0.2);
    for (const shift of [-0.09, 0, 0.09]) add(group, new THREE.CylinderGeometry(0.028, 0.028, FLOOR_HIGH - 1, 10), frame.brass, side * (half + 0.45) + shift, (FLOOR_HIGH - 1) / 2, front + 0.46);
    add(group, new THREE.SphereGeometry(0.13, 18, 14), frame.lamp, side * (half + 0.45), FLOOR_HIGH - 0.95, front + 0.55);
  }
}

// The band columns behind the dancers: glass lit from below, in stacks of light
function buildColumns(colourA, colourB) {
  const geometry = new THREE.CylinderGeometry(0.062, 0.062, 1, 14).translate(0, 0.5, 0);
  const levelList = new Float32Array(COLUMNS);
  geometry.setAttribute("aHigh", new THREE.InstancedBufferAttribute(levelList, 1));
  const uniforms = {colourA: {value: new THREE.Color(colourA)}, colourB: {value: new THREE.Color(colourB)}};
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute float aHigh; varying float vUp, vHigh, vShare; varying vec3 vSide;
      void main() {
        vUp = position.y * aHigh; vHigh = aHigh; vShare = float(gl_InstanceID) / ${COLUMNS - 1}.0; vSide = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform vec3 colourA, colourB; varying float vUp, vHigh, vShare; varying vec3 vSide;
      void main() {
        vec3 tint = mix(colourA, colourB, clamp(vUp / 2.4, 0.0, 1.0));
        float face = 0.4 + 0.6 * abs(normalize(vSide).z);
        float step_ = smoothstep(0.12, 0.24, fract(vUp / 0.14));
        float cap = smoothstep(vHigh - 0.07, vHigh - 0.02, vUp);
        gl_FragColor = vec4(tint * (0.22 + step_ * 0.85) * face + mix(tint, vec3(1.0, 0.93, 0.82), 0.6) * cap * 1.4 + tint * exp(-vUp * 5.0) * 0.8, 1.0);
      }`,
  }), COLUMNS);
  mesh.frustumCulled = false;
  const spot = new THREE.Object3D();
  mesh.show = (readBand, spread = 1) => {
    for (let number = 0; number < COLUMNS; number += 1) {
      const share = number / (COLUMNS - 1);
      const high = 0.16 + readBand(share) ** 1.3 * 2.9;
      spot.position.set((share - 0.5) * 10.8 * spread, 0, -7.9 - Math.sin(share * Math.PI) * 1.9);
      spot.scale.set(1, high, 1);
      spot.updateMatrix();
      mesh.setMatrixAt(number, spot.matrix);
      levelList[number] = high;
    }
    mesh.instanceMatrix.needsUpdate = true;
    geometry.attributes.aHigh.needsUpdate = true;
  };

  return mesh;
}

// 1. A roller rink: a banked wooden track that the skaters ride round, with chasing bulbs
function buildRink(group, frame) {
  const gold = "#e9b45c";
  buildShell(group, {frame, wall: painted(1024, 512, paintWall("fans", "#0e6b68", "#072f3a", gold)), floor: painted(1024, 1024, paintChevrons("#c98a48", "#a8672c", "#57300f"), {roughness: 0.3}),
                     ceiling: painted(512, 512, paintWall("steps", "#14414a", "#0b2430", gold))});
  const trackPaint = painted(1024, 128, (pen, width, height) => {
    paintChevrons("#e0a25a", "#c2803c", "#6b3a14")(pen, width, height);
    for (const [y, colour] of [[8, "#f5e3bd"], [30, "#b5242f"], [98, "#f5e3bd"], [112, "#0e6b68"]]) {
      pen.fillStyle = colour;
      pen.fillRect(0, y, width, 9);
    }
  }, {roughness: 0.22});
  trackPaint.map.wrapS = THREE.RepeatWrapping;
  trackPaint.map.repeat.x = 4;
  const track = new THREE.LatheGeometry([[2.2, 0.02], [2.8, 0.05], [3.5, 0.2], [4.1, 0.52], [4.35, 0.82]].map(([x, y]) => new THREE.Vector2(x, y)), 96);
  const uv = track.attributes.uv;
  for (let index = 0; index < uv.count; index += 1) uv.setXY(index, uv.getX(index), uv.getY(index));
  add(group, track, trackPaint, 0, 0, -6).scale.set(1.3, 1, 0.82);
  add(group, new THREE.TorusGeometry(4.36, 0.05, 10, 120).rotateX(Math.PI / 2), frame.brass, 0, 0.84, -6).scale.set(1.3, 1, 0.82);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), shine(0xffffff), 44);
  const spot = new THREE.Object3D();
  for (let number = 0; number < 44; number += 1) {
    const turn = (number / 44) * Math.PI * 2;
    spot.position.set(Math.cos(turn) * 4.42 * 1.3, 0.94, -6 + Math.sin(turn) * 4.42 * 0.82);
    spot.updateMatrix();
    bulbs.setMatrixAt(number, spot.matrix);
  }
  group.add(bulbs);
  const colour = new THREE.Color();

  return {lights: [[-3, 3.4, -4, 0xffb24a, 34], [3.5, 2.6, -7.5, 0x38d8d0, 30]], eq: [0x12b8a8, 0xffb24a],
    skaters: (beat) => [0, 1, 2].map((number) => {
      const turn = beat * 0.3 + number * 2.094;
      return {x: Math.cos(turn) * 3.2 * 1.3, z: -6 + Math.sin(turn) * 3.2 * 0.82, y: 0.14, yaw: Math.atan2(-Math.sin(turn) * 1.3, Math.cos(turn) * 0.82), move: number === 1 ? 5 : 1};
    }),
    update: ({beat}) => {
      for (let number = 0; number < 44; number += 1) bulbs.setColorAt(number, colour.set((number + Math.floor(beat * 2)) % 4 === 0 ? 0xfff2c8 : 0x8a4a16).multiplyScalar((number + Math.floor(beat * 2)) % 4 === 0 ? 2.2 : 0.8));
      bulbs.instanceColor.needsUpdate = true;
    },
    crowd: [[-4.6, -3], [4.7, -3.3], [-1, -6.4], [1.3, -5.8], [0.2, -7]]};
}

// 2. A library that dances: books open on the beat and the lamps bow
function buildLibrary(group, frame) {
  const gold = "#e2b868";
  buildShell(group, {frame, wall: painted(1024, 512, paintWall("steps", "#0f5a3c", "#06261c", gold)), floor: painted(1024, 1024, paintMarble("#5a1c34", "#e59aa8", gold), {roughness: 0.4}),
                     ceiling: painted(512, 512, paintWall("fans", "#1c3a26", "#0c2016", gold))});
  const chance = buildChance(5);
  const shelfWood = standard({color: 0x4a2412, roughness: 0.45});
  const books = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), standard({roughness: 0.55, emissive: 0x100804}), 900);
  const spot = new THREE.Object3D();
  const colour = new THREE.Color();
  let count = 0;
  const shelve = (x, z, turn, width) => {
    const axis = [Math.cos(turn), -Math.sin(turn)];
    for (let level = 0; level < 5; level += 1) {
      const y = 0.25 + level * 0.74;
      add(group, new THREE.BoxGeometry(width, 0.07, 0.4), shelfWood, x, y - 0.04, z).rotation.y = turn;
      for (let at = -width / 2 + 0.1; at < width / 2 - 0.15 && count < 900;) {
        const thick = 0.07 + chance() * 0.09;
        const tall = 0.42 + chance() * 0.22;
        const lean = chance() < 0.08 ? 0.3 : 0;
        spot.position.set(x + axis[0] * at, y + tall / 2, z + axis[1] * at);
        spot.rotation.set(0, turn, -lean);
        spot.scale.set(thick * 0.92, tall, 0.3);
        spot.updateMatrix();
        books.setMatrixAt(count, spot.matrix);
        books.setColorAt(count, colour.set([0x8a1f2c, 0xd8a24a, 0x1f6a54, 0x24386e, 0xc96a7a, 0x6a3a1c, 0xe8d8b0][Math.floor(chance() * 7)]));
        count += 1;
        at += thick + lean * 0.3;
      }
    }
    for (const end of [-width / 2, 0, width / 2]) add(group, new THREE.BoxGeometry(0.1, 3.9, 0.46), shelfWood, x + axis[0] * end, 1.95, z + axis[1] * end).rotation.y = turn;
  };
  shelve(-3.6, -10.6, 0, 4.2);
  shelve(3.6, -10.6, 0, 4.2);
  shelve(-5.7, -6, Math.PI / 2, 6);
  shelve(5.7, -6, -Math.PI / 2, 6);
  books.count = count;
  group.add(books);
  const paper = standard({color: 0xfff0d2, roughness: 0.8, emissive: 0x4a3c22, side: THREE.DoubleSide});
  const cover = standard({color: 0x9a2338, roughness: 0.4, side: THREE.DoubleSide});
  const openList = Array.from({length: 8}, (_, number) => {
    const book = new THREE.Group();
    const leaves = [-1, 1].map((side) => {
      const leaf = new THREE.Group();
      add(leaf, new THREE.BoxGeometry(0.36, 0.015, 0.5).translate(side * 0.18, 0, 0), cover, 0, -0.02, 0);
      add(leaf, new THREE.BoxGeometry(0.33, 0.035, 0.45).translate(side * 0.175, 0, 0), paper);
      book.add(leaf);
      return leaf;
    });
    group.add(book);
    return {book, leaves, x: -4.4 + number * 1.25 + (number % 2) * 0.2, y: 2.5 + (number % 3) * 0.45, z: -3.8 - (number % 4) * 1.2};
  });
  const shade = standard({color: 0x1c8a58, roughness: 0.2, metalness: 0.3, emissive: 0x0d5a34, emissiveIntensity: 0.7, side: THREE.DoubleSide});
  const lampList = [-4.2, -2.2, 2.2, 4.2].map((x, number) => {
    const lamp = new THREE.Group();
    lamp.position.set(x, 0, -6.6 + (number % 2) * 0.8);
    add(lamp, new THREE.CylinderGeometry(0.22, 0.28, 0.06, 20), frame.brass, 0, 0.03, 0);
    const neck = new THREE.Group();
    add(neck, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.9, 0], [0, 1.55, 0.12], [0, 1.7, 0.45]].map((at) => new THREE.Vector3(...at))), 30, 0.035, 10), frame.brass);
    add(neck, new THREE.ConeGeometry(0.34, 0.36, 24, 1, true), shade, 0, 1.62, 0.5);
    add(neck, new THREE.SphereGeometry(0.11, 14, 10), shine(0xffd69a, 2.2), 0, 1.5, 0.5);
    lamp.add(neck);
    group.add(lamp);
    return neck;
  });

  return {lights: [[-3, 3.2, -4, 0x3fe0a0, 26], [3.4, 2.4, -6.5, 0xff6f96, 36]], eq: [0x14a070, 0xff7a9a],
    update: ({beat, pulse, t}) => {
      openList.forEach(({book, leaves, x, y, z}, number) => {
        const open = Math.abs(Math.sin((beat / 2 + number * 0.125) * Math.PI)) ** 0.6;
        leaves[0].rotation.z = -mix(1.4, 0.12, open);
        leaves[1].rotation.z = mix(1.4, 0.12, open);
        book.position.set(x, y + Math.sin(t * 1.3 + number) * 0.15 + pulse * 0.16, z);
        book.rotation.set(0.75, Math.sin(t * 0.7 + number * 2) * 0.5, Math.sin(t + number) * 0.15);
      });
      lampList.forEach((neck, number) => {
        neck.rotation.x = 0.04 + pulse * 0.34 * (number % 2 === Math.floor(beat) % 2 ? 1 : 0.25);
        neck.rotation.y = Math.sin(beat * Math.PI / 4 + number) * 0.5;
      });
    },
    crowd: [[-4.3, -4.4], [4.4, -5], [-1.2, -5.8], [1, -6.6], [3, -3.8]]};
}

// 3. A swimming pool with a glass dance floor over the water
function buildPool(group, frame) {
  const gold = "#f0c470";
  buildShell(group, {frame, wall: painted(1024, 512, paintWall("arches", "#12509a", "#081f4e", gold), {own: 0.2}), floor: null, ceiling: painted(512, 512, paintWall("fans", "#132c5c", "#08163a", gold))});
  const uniforms = {now: {value: 0}, beat: {value: 0}};
  add(group, new THREE.PlaneGeometry(12, 9.25).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms,
    vertexShader: "varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, beat; varying vec2 at;
      void main() {
        vec2 p = at * 1.7;
        for (int step_ = 1; step_ < 4; step_++) p += 0.55 / float(step_) * sin(float(step_) * p.yx * 1.3 + now * vec2(1.1, 0.9) + float(step_) * 1.7);
        float net = pow(1.0 - abs(sin(p.x) * sin(p.y)), 7.0);
        vec3 colour = mix(vec3(0.0, 0.09, 0.22), vec3(0.02, 0.32, 0.5), 0.5 + 0.5 * sin(p.x * 0.4));
        colour += vec3(0.45, 0.95, 1.0) * net * (0.42 + beat * 0.35);
        float lane = 1.0 - smoothstep(0.05, 0.09, abs(fract(at.x / 2.4) - 0.5) * 2.4);
        colour = mix(colour, vec3(0.01, 0.03, 0.09), lane * 0.6);
        gl_FragColor = vec4(colour, 1.0);
      }`}), 0, -0.34, -6.4);
  add(group, new THREE.PlaneGeometry(12, 9.25).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({color: 0x9fd8ff, transparent: true, opacity: 0.12, roughness: 0.03, envMapIntensity: 1.8, depthWrite: false}), 0, 0, -6.4);
  for (let x = -6; x <= 6; x += 2.4) add(group, new THREE.BoxGeometry(0.05, 0.03, 9.25), frame.brass, x, 0.005, -6.4);
  for (const [number, z] of [-1.8, -3.6, -5.9, -8.6].entries()) add(group, new THREE.BoxGeometry(12, 0.03, 0.04 + number * 0.005), frame.brass, 0, 0.005, z);
  // The diving board on its brass ladder
  const board = new THREE.Group();
  board.position.set(-4.3, 1.9, -9);
  add(board, new THREE.BoxGeometry(0.6, 0.08, 2.4), standard({color: 0xf6ecd8, roughness: 0.3}), 0, 0, 0.9);
  for (const x of [-0.3, 0.3]) add(board, new THREE.CylinderGeometry(0.035, 0.035, 2.4, 10), frame.brass, x, -0.75, -0.1);
  for (let rung = 0; rung < 6; rung += 1) add(board, new THREE.CylinderGeometry(0.022, 0.022, 0.6, 8).rotateZ(Math.PI / 2), frame.brass, 0, -1.8 + rung * 0.34, -0.1);
  group.add(board);
  const ringList = [[2.8, -8.8, 0xe8486a], [4.6, -6.2, 0xffc24a], [-2.2, -9.6, 0xf6ecd8]].map(([x, z, tint]) => add(group, new THREE.TorusGeometry(0.42, 0.15, 16, 36).rotateX(Math.PI / 2), standard({color: tint, roughness: 0.25}), x, 0.16, z));

  return {lights: [[-3.5, 3.4, -5, 0x4aa8ff, 36], [3.6, 3, -3.5, 0xffc25a, 30]], eq: [0x1a7cff, 0xffc25a],
    update: ({t, pulse}) => {
      uniforms.now.value = t;
      uniforms.beat.value = pulse;
      ringList.forEach((ring, number) => {
        ring.position.y = 0.16 + pulse * 0.25 * ((number % 2) + 0.5);
        ring.rotation.set(Math.sin(t * 2 + number) * 0.12, t * 0.3 + number, Math.cos(t * 1.7 + number) * 0.12);
      });
    },
    crowd: [[-4.4, -4], [4.3, -4.6], [-1.4, -6.2], [1.6, -5.4], [0.1, -7], [-3, -7.4]]};
}

// A palm: a ringed trunk that bends, and long fronds of many leaflets
function buildPalm(bark, leaf, tall, lean, seed) {
  const chance = buildChance(seed);
  const palm = new THREE.Group();
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(lean * 0.2, tall * 0.6, 0), new THREE.Vector3(lean, tall, 0));
  const trunk = [];
  for (let ring = 0; ring < 18; ring += 1) {
    const at = curve.getPoint(ring / 18);
    trunk.push(new THREE.CylinderGeometry(0.11 - ring * 0.002, 0.15 - ring * 0.003, tall / 17, 10).translate(at.x, at.y + tall / 36, at.z));
  }
  add(palm, mergeGeometries(trunk), bark);
  const crown = new THREE.Group();
  crown.position.copy(curve.v2);
  for (let frond = 0; frond < 9; frond += 1) {
    const leaflets = [];
    const spine = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(0.75, 0.55 + chance() * 0.3, 0), new THREE.Vector3(1.6 + chance() * 0.4, -0.3 - chance() * 0.3, 0));
    for (let step = 1; step < 16; step += 1) {
      const at = spine.getPoint(step / 16);
      const long = 0.5 * Math.sin((step / 16) * Math.PI * 0.85 + 0.2);
      for (const side of [-1, 1]) leaflets.push(new THREE.ConeGeometry(0.04, long, 4).scale(1, 1, 0.15).translate(0, long / 2, 0).rotateX(side * 1.95).rotateY(-side * 0.5).translate(at.x, at.y, at.z));
    }
    leaflets.push(new THREE.TubeGeometry(spine, 16, 0.018, 5));
    const made = add(crown, mergeGeometries(leaflets), leaf);
    made.rotation.y = (frond / 9) * Math.PI * 2 + chance() * 0.4;
  }
  palm.add(crown);
  palm.crown = crown;

  return palm;
}

// A flamingo of small mirrors: faceted, on one leg, its neck an S that dips on the beat
function buildFlamingo(skin, legs, beak) {
  const bird = new THREE.Group();
  add(bird, new THREE.IcosahedronGeometry(0.34, 2).scale(0.82, 0.8, 1.3), skin, 0, 1.12, 0);
  add(bird, new THREE.ConeGeometry(0.2, 0.55, 8).rotateX(-Math.PI / 2 - 0.3), skin, 0, 1.18, -0.55);
  add(bird, new THREE.CylinderGeometry(0.018, 0.018, 0.95, 8), legs, 0.08, 0.47, 0);
  add(bird, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.08, 0.95, 0], [-0.1, 0.66, 0.24], [-0.09, 0.72, -0.05]].map((at) => new THREE.Vector3(...at))), 16, 0.018, 8), legs);
  const neck = new THREE.Group();
  neck.position.set(0, 1.18, 0.3);
  add(neck, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.22, 0.3], [0, 0.55, 0.16], [0, 0.8, 0.14], [0, 0.88, 0.3]].map((at) => new THREE.Vector3(...at))), 30, 0.058, 10), skin);
  add(neck, new THREE.IcosahedronGeometry(0.105, 1), skin, 0, 0.88, 0.32);
  add(neck, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.88, 0.4), new THREE.Vector3(0, 0.88, 0.58), new THREE.Vector3(0, 0.71, 0.56)), 14, 0.034, 8), beak);
  bird.add(neck);
  bird.neck = neck;

  return bird;
}

// 4. A winter garden with palms and flamingos of mirror tiles
function buildGarden(group, frame) {
  const gold = "#f2cc7c";
  buildShell(group, {frame, wall: painted(1024, 512, paintWall("arches", "#a8586a", "#10423e", "#e8d09a"), {own: 0.14}), floor: painted(1024, 1024, paintMarble("#7a7264", "#2a5a46", "#8a6420"), {roughness: 0.3, own: 0.03}),
                     ceiling: painted(512, 512, paintWall("steps", "#2a645c", "#143c3a", gold), {own: 0.12})});
  const bark = standard({color: 0x8a5a2c, roughness: 0.85});
  const leaf = standard({color: 0x1f9a58, roughness: 0.5, emissive: 0x06301a, side: THREE.DoubleSide});
  const palms = [[-4.8, -9.4, 2.9, 0.5], [-2.8, -10.2, 2.3, -0.4], [4.6, -9, 3, -0.6], [2.7, -10.3, 2.2, 0.3], [-5.2, -3.6, 2.5, 0.7], [5.3, -4.2, 2.6, -0.8]].map(([x, z, tall, lean], number) => {
    const palm = buildPalm(bark, leaf, tall, lean, number + 3);
    palm.position.set(x, 0, z);
    add(palm, new THREE.LatheGeometry([[0, 0], [0.26, 0.02], [0.4, 0.4], [0.34, 0.46]].map(([px, y]) => new THREE.Vector2(px, y)), 20), frame.brass);
    group.add(palm);
    return palm;
  });
  const feathers = addSpots(new THREE.MeshStandardMaterial({color: 0xff8cae, metalness: 0.9, roughness: 0.14, flatShading: true, envMapIntensity: 1.3}));
  const birds = [[-3.4, -4.4, 0.9], [3.6, -5.4, -0.8], [-1.6, -7, 0.3], [2.1, -7.2, -0.3], [4.5, -3.2, -1.3]].map(([x, z, turn]) => {
    const bird = buildFlamingo(feathers, metal(0xc85a7a, 0.3), standard({color: 0x281418, roughness: 0.3}));
    bird.position.set(x, 0, z);
    bird.rotation.y = turn;
    bird.scale.setScalar(1.25);
    group.add(bird);
    return bird;
  });

  return {lights: [[-3, 3.5, -5, 0xffc890, 17], [3.6, 2.2, -7.6, 0x30d898, 22]], eq: [0x18c890, 0xff86ac],
    update: ({beat, pulse, t}) => {
      birds.forEach((bird, number) => {
        const turn = (Math.floor(beat) + number) % 2;
        bird.neck.rotation.x = turn ? pulse * 0.75 : -pulse * 0.2;
        bird.neck.rotation.z = Math.sin(beat * Math.PI / 2 + number) * 0.25;
      });
      palms.forEach((palm, number) => { palm.crown.rotation.z = Math.sin(beat * Math.PI + number) * 0.06 + pulse * 0.05; palm.crown.rotation.y = Math.sin(t * 0.3 + number) * 0.2; });
    },
    crowd: [[-4.2, -6.2], [0.2, -5.8], [-0.6, -8.6], [1, -4.4]]};
}

// 5. A kitchen where the copper pans swing and the stove's flames jump
function buildKitchen(group, frame) {
  const gold = "#f6d08a";
  buildShell(group, {frame, wall: painted(1024, 512, paintWall("steps", "#a86428", "#4a1c10", gold), {own: 0.09}), floor: painted(1024, 1024, paintChevrons("#7a2c1c", "#b09468", "#2a0e08"), {roughness: 0.4, own: 0.08}),
                     ceiling: painted(512, 512, paintWall("fans", "#7a3a1c", "#3c180c", gold))});
  const copper = metal(0xd8744a, 0.22);
  copper.side = THREE.DoubleSide;            // the pans are seen from both sides
  const rail = [];
  const panList = [];
  for (const [z, y] of [[-4.4, 3.75], [-7.4, 3.55]]) {
    add(group, new THREE.CylinderGeometry(0.035, 0.035, 10.4, 10).rotateZ(Math.PI / 2), frame.brass, 0, y, z);
    for (let number = 0; number < 9; number += 1) {
      const size = 0.2 + ((number * 7) % 5) * 0.045;
      const pan = new THREE.Group();
      pan.position.set(-4.6 + number * 1.15 + (z < -6 ? 0.55 : 0), y, z);
      add(pan, new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8), copper, 0, -0.2, 0);
      add(pan, new THREE.CylinderGeometry(size, size * 0.82, size * 0.6, 28, 1, true).rotateX(Math.PI / 2), copper, 0, -0.4 - size, 0);
      add(pan, new THREE.CircleGeometry(size * 0.82, 28), copper, 0, -0.4 - size, -size * 0.3);
      add(pan, new THREE.TorusGeometry(size, 0.015, 8, 30), frame.brass, 0, -0.4 - size, size * 0.3);
      group.add(pan);
      panList.push(pan);
    }
  }
  const range = standard({color: 0x1f6a6e, roughness: 0.18, metalness: 0.5});
  add(group, new THREE.BoxGeometry(6, 1.05, 1.1), range, 0, 0.52, -10.2);
  add(group, new THREE.BoxGeometry(6.2, 0.09, 1.2), frame.brass, 0, 1.08, -10.2);
  for (const x of [-2, 0, 2]) {
    add(group, new THREE.BoxGeometry(1.3, 0.6, 0.05), frame.stone, x, 0.5, -9.63);
    add(group, new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8).rotateZ(Math.PI / 2), frame.brass, x, 0.88, -9.6);
  }
  const flames = [];
  const potList = [];
  for (const x of [-2.1, 0, 2.1]) {
    const pot = add(group, new THREE.LatheGeometry([[0, 0], [0.36, 0.02], [0.42, 0.36], [0.46, 0.4], [0.4, 0.42]].map(([px, y]) => new THREE.Vector2(px, y)), 32), copper, x, 1.32, -10.2);
    const lid = add(group, new THREE.SphereGeometry(0.4, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1), copper, x, 1.74, -10.2);
    add(lid, new THREE.SphereGeometry(0.07, 14, 10), frame.brass, 0, 0.21, 0);
    potList.push({pot, lid});
    for (let number = 0; number < 8; number += 1) {
      const turn = (number / 8) * Math.PI * 2;
      flames.push(add(group, new THREE.ConeGeometry(0.05, 0.22, 8).translate(0, 0.11, 0), shine(number % 2 ? 0x2a7aff : 0xff9a3a, 1.8), x + Math.cos(turn) * 0.34, 1.11, -10.2 + Math.sin(turn) * 0.34));
    }
  }

  return {lights: [[-3, 3.2, -4.4, 0xffa040, 24], [3.6, 2.4, -8, 0x4aa0ff, 30]], eq: [0xff6a1a, 0xffd27a],
    update: ({beat, pulse, t}) => {
      panList.forEach((pan, number) => {
        pan.rotation.z = Math.sin(beat * Math.PI + number * 0.7) * (0.16 + pulse * 0.2);
        pan.rotation.y = Math.sin(t * 0.8 + number) * 0.7;
      });
      flames.forEach((flame, number) => flame.scale.set(1, 0.5 + pulse * 1.6 + Math.sin(t * 17 + number * 2) * 0.2, 1));
      potList.forEach(({lid}, number) => {
        const jump = (Math.floor(beat) + number) % 2 ? pulse : 0;
        lid.position.y = 1.74 + jump * 0.34;
        lid.rotation.z = jump * 0.3 * (number - 1 || 1);
      });
    },
    crowd: [[-4.4, -5.4], [4.4, -4.4], [-1.6, -6], [1.5, -6.8], [3.4, -8.2]]};
}

// 6. A cinema of red velvet, whose picture dances too
function buildCinema(group, frame) {
  const gold = "#e8b860";
  buildShell(group, {frame, wall: painted(1024, 512, paintWall("fans", "#7a0f22", "#35040f", gold)), floor: painted(1024, 1024, paintMarble("#3a0616", "#a82a44", gold), {roughness: 0.6}),
                     ceiling: painted(512, 512, paintWall("arches", "#4a0818", "#20030a", gold))});
  const velvet = addSpots(new THREE.MeshPhysicalMaterial({color: 0x8a0a20, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xff5a70), sheenRoughness: 0.4, emissive: 0x1c0206, side: THREE.DoubleSide}));
  const curtain = (width, x) => {
    const sheet = new THREE.PlaneGeometry(width, 4, 60, 8);
    const at = sheet.attributes.position;
    for (let index = 0; index < at.count; index += 1) {
      const u = at.getX(index);
      const v = at.getY(index);
      const gather = 1 - Math.exp(-((v + 0.3) ** 2) * 2) * 0.35;
      at.setXYZ(index, u * gather, v, Math.sin(u * 11) * 0.17 + Math.sin(u * 27) * 0.035);
    }
    sheet.computeVertexNormals();
    add(group, sheet, velvet, x, 2.05, -10.3);
    add(group, new THREE.TorusGeometry(0.2, 0.05, 10, 30), frame.brass, x, 1.75, -10.05).scale.set(width * 1.6, 0.5, 1);
  };
  curtain(2.2, -4.5);
  curtain(2.2, 4.5);
  const uniforms = {now: {value: 0}, beat: {value: 0}};
  add(group, new THREE.PlaneGeometry(6.6, 3), new THREE.ShaderMaterial({uniforms,
    vertexShader: "varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, beat; varying vec2 at;
      void main() {
        vec2 p = at - vec2(0.0, -1.5);
        float turn = atan(p.y, p.x), far = length(p);
        float rays = smoothstep(-0.2, 0.2, sin(turn * 22.0 + now * 0.7));
        vec3 colour = mix(vec3(0.95, 0.55, 0.3), vec3(0.62, 0.22, 0.55), smoothstep(0.3, 3.4, far));
        colour *= 0.62 + rays * 0.3;
        float sun = smoothstep(1.02, 0.98, far - beat * 0.16) * (1.0 - step(0.5, fract(p.y * 5.0 - now)) * step(far, 0.75));
        colour = mix(colour, vec3(1.0, 0.9, 0.62), sun);
        colour += vec3(0.5, 0.4, 0.8) * exp(-pow((far - fract(now * 0.95) * 3.6) * 9.0, 2.0));
        colour *= 1.0 - 0.35 * pow(abs(at.x) / 3.3, 4.0);
        gl_FragColor = vec4(colour * 0.82, 1.0);
      }`}), 0, 2.2, -10.7);
  add(group, new THREE.BoxGeometry(7, 0.14, 0.2), frame.brass, 0, 3.78, -10.62);
  add(group, new THREE.BoxGeometry(7, 0.14, 0.2), frame.brass, 0, 0.62, -10.62);
  const seats = new THREE.InstancedMesh(mergeGeometries([new THREE.CapsuleGeometry(0.19, 0.3, 4, 12).scale(1.5, 1, 0.55).translate(0, 0.66, 0.2), new THREE.BoxGeometry(0.6, 0.18, 0.5).translate(0, 0.33, 0),
                                                        new THREE.CapsuleGeometry(0.06, 0.4, 4, 8).rotateX(Math.PI / 2).translate(0.34, 0.5, 0), new THREE.CapsuleGeometry(0.06, 0.4, 4, 8).rotateX(Math.PI / 2).translate(-0.34, 0.5, 0)]), velvet, 16);
  const spot = new THREE.Object3D();
  for (let number = 0; number < 16; number += 1) {
    const side = number % 2 ? 1 : -1;
    spot.position.set(side * (3.3 + (Math.floor(number / 2) % 2) * 0.85), 0, -4 - Math.floor(number / 4) * 1.25);
    spot.rotation.y = side * 0.25;
    spot.updateMatrix();
    seats.setMatrixAt(number, spot.matrix);
  }
  group.add(seats);
  const beam = new THREE.ConeGeometry(1.7, 8, 32, 1, true).translate(0, -4, 0).rotateX(Math.PI / 2 + 0.14);
  add(group, beam, new THREE.MeshBasicMaterial({color: 0xffd8e0, transparent: true, opacity: 0.045, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}), 0, 3.9, -2.6).rotation.y = Math.PI;

  return {lights: [[-3.4, 3.2, -4.4, 0xff4050, 36], [3, 3.2, -7.6, 0x8a6aff, 30]], eq: [0xd81038, 0xb070ff],
    update: ({t, pulse}) => { uniforms.now.value = t; uniforms.beat.value = pulse; },
    crowd: [[-2.2, -6.2], [2.2, -5.6], [-0.7, -7.2], [1, -7.8]]};
}

// 7. The floor that is upside down: the furniture and the dancers live on the ceiling
function buildUpside(group, frame) {
  const gold = "#d8c0ff";
  buildShell(group, {frame, wall: painted(1024, 512, paintWall("arches", "#3a246a", "#9a8cbc", "#6a3ca8"), {own: 0.1}), floor: painted(512, 512, paintWall("fans", "#8a80a8", "#5c5080", "#3c2870"), {own: 0.08}),
                     ceiling: painted(1024, 1024, paintChevrons("#b8a888", "#5a3a88", "#1a0e30"), {roughness: 0.4, own: 0.14})});
  const cloth = standard({color: 0x6a2aa8, roughness: 0.55, emissive: 0x140628});
  const top = new THREE.Group();
  top.position.y = ROOM.high;
  top.rotation.z = Math.PI;
  for (const [x, z] of [[-4, -5], [4, -6.6]]) {
    add(top, new THREE.CylinderGeometry(0.75, 0.75, 0.07, 36), frame.brass, x, 0.85, z);
    add(top, new THREE.LatheGeometry([[0.4, 0], [0.09, 0.06], [0.06, 0.8], [0.14, 0.85]].map(([px, y]) => new THREE.Vector2(px, y)), 20), frame.brass, x, 0, z);
    add(top, new THREE.LatheGeometry([[0, 0], [0.1, 0.02], [0.17, 0.25], [0.09, 0.42], [0.13, 0.5]].map(([px, y]) => new THREE.Vector2(px, y)), 20), standard({color: 0x40d0c0, roughness: 0.15, metalness: 0.4}), x, 0.88, z);
    for (const side of [-1, 1]) {
      add(top, new THREE.CylinderGeometry(0.3, 0.26, 0.16, 24), cloth, x + side * 1.1, 0.5, z);
      add(top, new THREE.TorusGeometry(0.28, 0.055, 10, 28, Math.PI).rotateY(Math.PI / 2), cloth, x + side * 1.37, 0.86, z);
      for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) add(top, new THREE.CylinderGeometry(0.025, 0.018, 0.46, 8), frame.brass, x + side * 1.1 + dx, 0.23, z + dz);
    }
  }
  add(top, new THREE.BoxGeometry(2.6, 0.55, 0.9), cloth, 0, 0.4, -10);
  add(top, new THREE.CapsuleGeometry(0.28, 2, 6, 14).rotateZ(Math.PI / 2), cloth, 0, 0.95, -10.3);
  group.add(top);
  // A chandelier that stands up from what should be the ceiling
  const chandelier = new THREE.Group();
  chandelier.position.set(0, 0, -7);
  add(chandelier, new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8), frame.brass, 0, 0.85, 0);
  for (const [radius, y, count] of [[0.95, 1.3, 14], [0.58, 1.72, 9], [0.26, 2.05, 5]]) {
    add(chandelier, new THREE.TorusGeometry(radius, 0.025, 8, 48).rotateX(Math.PI / 2), frame.brass, 0, y, 0);
    for (let number = 0; number < count; number += 1) {
      const turn = (number / count) * Math.PI * 2;
      add(chandelier, new THREE.OctahedronGeometry(0.075).scale(1, 1.9, 1), shine(number % 2 ? 0xe8d8ff : 0xfff4dc, 1.5), Math.cos(turn) * radius, y + 0.17, Math.sin(turn) * radius);
    }
  }
  group.add(chandelier);

  return {lights: [[-3, 1, -4.4, 0xffe4c8, 18], [3.4, 1.6, -7.4, 0x9a50ff, 32]], eq: [0x8a40e8, 0xf4e8ff], upside: true,
    update: ({beat, pulse}) => { chandelier.rotation.z = Math.sin(beat * Math.PI / 2) * 0.07; chandelier.rotation.y = beat * 0.2; chandelier.position.y = pulse * 0.08; },
    crowd: [[-2, -7.6], [2.2, -8], [0, -5]]};
}

// 8. A laundry whose turning drums are coloured lamps, with soap bubbles everywhere
function buildLaundry(group, frame) {
  const gold = "#b8f0ea";
  buildShell(group, {frame, wall: painted(1024, 512, paintWall("steps", "#7a9ca8", "#2a3c6c", "#c8e4ec"), {own: 0.1}), floor: painted(1024, 1024, paintMarble("#5c6c80", "#283060", "#1a6a68"), {roughness: 0.26, own: 0.03}),
                     ceiling: painted(512, 512, paintWall("fans", "#38508a", "#1c2a58", gold))});
  const enamel = standard({color: 0xbfe8e2, roughness: 0.16, metalness: 0.35});
  const chrome = metal(0xf0f4ff, 0.09);
  const TINTS = [0xff4a9a, 0x3ae8d8, 0xffc24a, 0x8a6aff, 0x4ab0ff, 0xff7a4a];
  const drumList = [];
  const drum = (x, y, z, turn, number) => {
    const machine = new THREE.Group();
    machine.position.set(x, y, z);
    machine.rotation.y = turn;
    add(machine, new THREE.BoxGeometry(1.5, 1.5, 0.7), enamel, 0, 0, -0.4);
    add(machine, new THREE.TorusGeometry(0.55, 0.09, 16, 48), chrome);
    const uniforms = {turn: {value: 0}, tint: {value: new THREE.Color(TINTS[number % TINTS.length])}, level: {value: 0}};
    add(machine, new THREE.CircleGeometry(0.52, 48), new THREE.ShaderMaterial({uniforms,
      vertexShader: "varying vec2 at; void main() { at = position.xy / 0.52; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float turn, level; uniform vec3 tint; varying vec2 at;
        void main() {
          float far = length(at), round_ = atan(at.y, at.x) + turn + far * 2.6;
          float cloth = smoothstep(-0.35, 0.35, sin(round_ * 3.0)) * 0.6 + smoothstep(-0.2, 0.2, sin(round_ * 5.0 - far * 7.0)) * 0.4;
          vec3 colour = tint * (0.14 + cloth * 0.7) * (0.45 + level * 1.25);
          colour += vec3(0.75, 0.9, 1.0) * (exp(-pow((far - 0.93) * 14.0, 2.0)) * 0.4 + exp(-dot(at - vec2(-0.35, 0.42), at - vec2(-0.35, 0.42)) * 14.0) * 0.55);
          gl_FragColor = vec4(colour, 1.0);
        }`}), 0, 0, -0.03);
    group.add(machine);
    drumList.push({uniforms, machine, number});
  };
  for (let column = 0; column < 7; column += 1) for (let row = 0; row < 2; row += 1) drum(-4.86 + column * 1.62, 0.95 + row * 1.7, -10.3, 0, column * 2 + row);
  for (const side of [-1, 1]) for (let number = 0; number < 4; number += 1) drum(side * 5.6, 0.95, -8.4 + number * 1.65, -side * Math.PI / 2, number + 3);
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({color: 0xcfeaff, transparent: true, opacity: 0.2, roughness: 0.02, iridescence: 1, envMapIntensity: 3.2, depthWrite: false}), 40);
  bubbles.frustumCulled = false;
  group.add(bubbles);
  const spot = new THREE.Object3D();
  const chance = buildChance(17);
  const seedList = Array.from({length: 40}, () => [chance(), chance(), chance(), chance()]);

  return {lights: [[-3.4, 3.5, -4.6, 0xd8e0ff, 24], [3.4, 2.2, -7.4, 0xff5ab0, 34]], eq: [0x30d8cc, 0x9a7aff],
    update: ({beat, pulse, t, readBand}) => {
      for (const {uniforms, number} of drumList) {
        uniforms.turn.value = (number % 2 ? 1 : -1) * (beat * 1.6 + number);
        uniforms.level.value = readBand(((number * 3) % 14) / 14) * 0.6 + ((number + Math.floor(beat)) % 3 === 0 ? pulse : 0) * 0.7;
      }
      seedList.forEach(([a, b, c, d], number) => {
        const rise = (b + t * (0.08 + d * 0.1)) % 1;
        spot.position.set((a - 0.5) * 11 + Math.sin(t + number) * 0.2, rise * 4, -3 - c * 7);
        spot.scale.setScalar((0.05 + d * d * 0.2) * (1 + pulse * 0.25) * Math.min(1, (1 - rise) * 6));
        spot.updateMatrix();
        bubbles.setMatrixAt(number, spot.matrix);
      });
      bubbles.instanceMatrix.needsUpdate = true;
    },
    crowd: [[-4, -5], [4, -5.6], [-1.4, -7], [1.3, -8], [-2.8, -8.4]]};
}

// The body of a bass: two bouts and a waist
function bassShape(size) {
  const shape = new THREE.Shape();
  const half = [[0, -1.5], [0.78, -1.38], [1.05, -0.92], [0.9, -0.45], [0.55, -0.18], [0.55, 0.18], [0.76, 0.42], [0.74, 0.86], [0.45, 1.14], [0, 1.2]];
  const pointList = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x * size, y * size));
  shape.moveTo(pointList[0].x, pointList[0].y);
  shape.splineThru([...pointList.slice(1), pointList[0]]);

  return shape;
}

// 9. A jungle of instruments, where a bass as tall as a house plays itself
function buildJungle(group, frame) {
  const gold = "#f0c060";
  buildShell(group, {frame, wall: painted(1024, 512, paintWall("fans", "#1f6a3a", "#08281c", gold), {own: 0.18}), floor: painted(1024, 1024, paintChevrons("#6a3a18", "#8a5424", "#241004"), {roughness: 0.3}),
                     ceiling: painted(512, 512, paintWall("arches", "#14401f", "#072012", gold))});
  const varnish = addSpots(new THREE.MeshPhysicalMaterial({color: 0xa84410, roughness: 0.22, clearcoat: 1, emissive: 0x1c0802}));
  const ebony = standard({color: 0x140a08, roughness: 0.25});
  const bass = new THREE.Group();
  bass.position.set(0.6, 0, -9.4);
  const belly = {depth: 0.5, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.12, bevelSegments: 3, curveSegments: 40};
  add(bass, new THREE.ExtrudeGeometry(bassShape(1.12), belly), varnish, 0, 1.78, -0.25);
  for (const side of [-1, 1]) add(bass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.52, 0.42, 0], [0.4, 0.16, 0], [0.52, -0.16, 0], [0.4, -0.42, 0]].map(([x, y, z]) => new THREE.Vector3(side * x, y, z))), 30, 0.028, 8), ebony, 0, 1.6, 0.4);
  add(bass, new THREE.BoxGeometry(0.2, 2.2, 0.14), ebony, 0, 3, 0.43);
  add(bass, new THREE.TorusGeometry(0.14, 0.07, 12, 30, Math.PI * 1.6), varnish, 0, 4.02, 0.4);
  add(bass, new THREE.BoxGeometry(0.52, 0.1, 0.12), ebony, 0, 1.12, 0.5);
  add(bass, new THREE.ConeGeometry(0.16, 0.6, 3), ebony, 0, 0.7, 0.45).rotation.z = Math.PI;
  add(bass, new THREE.CylinderGeometry(0.035, 0.02, 0.5, 8), frame.brass, 0, 0.2, 0);
  const PIECES = 30;
  const strings = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0), shine(0xffe0a0, 1.1), PIECES * 4);
  strings.frustumCulled = false;
  bass.add(strings);
  group.add(bass);
  const brass = frame.brass;
  const horns = [[-4.4, -8.4, 2.6, 0xffc060], [-3.1, -9.8, 3.2, 0xffd080], [-5.1, -5.6, 1.9, 0xffb050], [4.6, -8, 2.8, 0xffc060], [3.4, -10, 1.8, 0xffd080], [5.2, -5, 2.3, 0xffb050]].map(([x, z, tall], number) => {
    const horn = new THREE.Group();
    horn.position.set(x, 0, z);
    add(horn, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.18 * (number % 2 ? 1 : -1), tall * 0.5, 0], [0, tall, 0.1], [0, tall + 0.14, 0.34]].map((at) => new THREE.Vector3(...at))), 30, 0.05, 10), brass);
    const bell = add(horn, new THREE.LatheGeometry([[0.05, 0], [0.07, 0.3], [0.14, 0.48], [0.32, 0.6], [0.52, 0.64]].map(([px, y]) => new THREE.Vector2(px, y)), 36), metal(0xe8b050, 0.18), 0, tall + 0.1, 0.3);
    bell.rotation.x = 1.15;
    bell.material.side = THREE.DoubleSide;
    for (let vine = 0; vine < 4; vine += 1) {
      const leaf = add(horn, new THREE.SphereGeometry(0.22, 12, 8).scale(1, 0.12, 0.5), standard({color: 0x2aa058, roughness: 0.45, emissive: 0x073018}), (vine % 2 ? 0.2 : -0.2), 0.4 + vine * tall * 0.19, 0);
      leaf.rotation.z = vine % 2 ? 0.6 : -0.6;
    }
    group.add(horn);
    return bell;
  });
  const drums = [[-2.6, -7.2, 0.6], [3, -6.6, 0.5]].map(([x, z, size]) => {
    const kit = new THREE.Group();
    kit.position.set(x, 0, z);
    add(kit, new THREE.CylinderGeometry(size, size, size * 0.9, 36, 1, true), standard({color: 0xc02848, roughness: 0.2, metalness: 0.4}), 0, size * 0.45, 0);
    add(kit, new THREE.CircleGeometry(size, 36).rotateX(-Math.PI / 2), standard({color: 0xf0e4c8, roughness: 0.6}), 0, size * 0.9, 0);
    for (const y of [0, size * 0.9]) add(kit, new THREE.TorusGeometry(size, 0.035, 8, 48).rotateX(Math.PI / 2), brass, 0, y, 0);
    group.add(kit);
    return kit;
  });
  const spot = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const from = new THREE.Vector3();
  const way = new THREE.Vector3();

  return {lights: [[-3.2, 3.4, -5, 0xffb040, 36], [3.4, 2.6, -7.6, 0x38d870, 34]], eq: [0x20b860, 0xffc040],
    update: ({beat, pulse, t, readBand}) => {
      const loud = readBand(0.05);
      for (let string = 0; string < 4; string += 1) {
        const x = (string - 1.5) * 0.065;
        const shake = (string === Math.floor(beat) % 4 ? pulse : 0.1) * 0.16 * (0.5 + loud);
        const at = (share, into) => into.set(x * mix(1.8, 0.8, share) + Math.sin(share * Math.PI) * Math.sin(t * 47 + string * 2 + share * 4) * shake, mix(1.14, 3.95, share), 0.55);
        for (let piece = 0; piece < PIECES; piece += 1) {
          at(piece / PIECES, from);
          at((piece + 1) / PIECES, way).sub(from);
          spot.position.copy(from);
          spot.quaternion.setFromUnitVectors(up, way.clone().normalize());
          spot.scale.set(0.009 + (3 - string) * 0.002, way.length(), 0.009 + (3 - string) * 0.002);
          spot.updateMatrix();
          strings.setMatrixAt(string * PIECES + piece, spot.matrix);
        }
      }
      strings.instanceMatrix.needsUpdate = true;
      bass.rotation.z = Math.sin(beat * Math.PI) * 0.045;
      bass.scale.set(1 + pulse * 0.035, 1 - pulse * 0.02, 1);
      horns.forEach((bell, number) => bell.scale.setScalar(1 + ((number + Math.floor(beat)) % 2 ? pulse * 0.35 : 0)));
      drums.forEach((kit, number) => kit.scale.set(1, 1 - ((Math.floor(beat) + number) % 2 ? pulse * 0.2 : 0), 1));
    },
    crowd: [[-3.8, -4.4], [4, -4.2], [-1.4, -6], [2, -5.2]]};
}

export const THEMES = [buildRink, buildLibrary, buildPool, buildGarden, buildKitchen, buildCinema, buildUpside, buildLaundry, buildJungle];

// One room of a theme, with its band columns and the far dancers of `crowd` (from `bakeCrowd`)
export function buildRoom(number, crowdList) {
  const group = new THREE.Group();
  const frame = {stone: standard({color: [0x6a5a68, 0x8a7060, 0x54607a, 0x7a6a58][number % 4], roughness: 0.7, emissive: 0x100a10}), brass: metal(0xd7a456), lamp: shine(0xffc880, 1.7)};
  const theme = THEMES[number](group, frame);
  const columns = buildColumns(...theme.eq);
  group.add(columns);
  const crowd = theme.crowd.map(([x, z], place) => {
    const poses = [0, 1].map((half) => {
      const figure = crowdList[(number * 3 + place * 2 + half * 7) % crowdList.length];
      const mesh = new THREE.Mesh(figure.geometry, figure.materials);
      mesh.frustumCulled = false;
      group.add(mesh);
      return mesh;
    });
    return {x, z, poses, turn: Math.sin(place * 5.3 + number) * 0.9};
  });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: buildGlowTexture(), color: theme.lights[0][3], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.2}));
  glow.position.set(theme.lights[0][0], theme.lights[0][1], theme.lights[0][2]);
  glow.scale.setScalar(1.5);
  group.add(glow);

  return {group, theme,
    show(state) {
      theme.update(state);
      columns.show(state.readBand);
      crowd.forEach(({x, z, poses, turn}, place) => {
        const half = (Math.floor(state.beat) + place) % 2;
        poses.forEach((mesh, index) => {
          mesh.visible = index === half;
          mesh.position.set(x, (theme.upside ? ROOM.high - state.pulse * 0.1 : state.pulse * 0.1) * 1, z);
          mesh.rotation.set(0, turn + Math.sin(state.beat * Math.PI / 4 + place) * 0.6, theme.upside ? Math.PI : 0);
          mesh.scale.y = 1 - clamp(state.pulse) * 0.025;
        });
      });
    }};
}
