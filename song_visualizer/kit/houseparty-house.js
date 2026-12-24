// The house of `houseparty`, cut open: twenty rooms, four beside each other and five above each other, each a box of its
// own, so the rooms can come loose like drawers. It takes each room's things and moves them.
import * as THREE from "three";
import {box, buildPiece} from "./houseparty-shapes.js";
import {buildKitchen} from "./houseparty-kitchen.js";
import {buildBikes, buildEntrance, buildJars, buildPlants, buildSewing, buildShoes, buildWasher, buildWorkshop} from "./houseparty-lower.js";
import {buildBalcony, buildBath, buildDining, buildParlour, buildPiano, buildPigeons, buildSpeakers, buildStairHall, buildTrunks, buildWashing} from "./houseparty-upper.js";
import {buildRandom} from "./song.js";

// from the cellar up to the attic, each floor from left to right
const PLAN = [
  buildBikes, buildJars, buildWasher, buildWorkshop,
  buildSewing, buildEntrance, buildPlants, buildShoes,
  buildKitchen, buildStairHall, buildParlour, buildBath,
  buildSpeakers, buildStairHall, buildDining, buildBalcony,
  buildWashing, buildTrunks, buildPiano, buildPigeons,
];

export const COLS = 4, ROWS = 5, PITCH_X = 4.25, PITCH_Y = 3.25, LOW = -3.25;
export const roomIndex = (col, row) => row * COLS + col;
// the floor's middle at the front, where the room stands in the whole house
export const roomHome = (col, row) => new THREE.Vector3((col - 1.5) * PITCH_X, LOW + row * PITCH_Y + 0.125, 0);

// the box of one room: floor, ceiling, walls, and at the cut edges what a house is made of
function buildShell(materials, random, index, look) {
  const piece = buildPiece(materials);
  piece.add(look.floor, box(4, 0.125, 3.1, 0), look.floorTint, [0, -0.0625, -1.55]);
  piece.add("plaster", box(4.25, 0.125, 3.2, 0), 0xf0e6d2, [0, 3.0625, -1.6]);
  piece.add(look.wall, box(4.25, 3.125, 0.14, 0), look.wallTint, [0, 1.5, -3.07]);
  for (const sx of [-1, 1]) piece.add(look.wall, box(0.125, 3.0, 3.06, 0), look.wallTint, [sx * 2.0625, 1.5, -1.54]);
  piece.add("wood", box(4, 0.11, 0.05, 0.012), 0x8a5a36, [0, 0.055, -2.975]);
  for (const sx of [-1, 1]) piece.add("wood", box(0.05, 0.11, 3, 0.012), 0x8a5a36, [sx * 1.975, 0.055, -1.5]);
  // the cut edges: old bricks in the walls, the joists' ends under the floor
  for (const sx of [-1, 1]) piece.add("brick", box(0.12, 3.0, 0.07, 0.008), 0xe8d0c0, [sx * 2.0625, 1.5, 0.02]);
  piece.add("wood", box(4.25, 0.12, 0.07, 0.01), 0x7a5232, [0, -0.062, 0.022]);
  piece.add("plaster", box(4.25, 0.12, 0.08, 0.02), 0xe2b865, [0, 3.062, 0.02]);
  for (let n = 0; n < 8; n += 1) piece.add("wood", box(0.13, 0.1, 0.05, 0.01), 0x4a2e1c, [-1.8 + n * 0.52 + (random() - 0.5) * 0.08, 3.06, 0.07]);
  // the outer faces, seen only when the room has left the house
  piece.add("wood", box(4.2, 3.2, 0.03, 0), 0x9a6a44, [0, 1.5, -3.16]);
  return piece.build(index);
}

export function buildHouse(materials, lamps, seed) {
  const group = new THREE.Group();
  const rooms = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const index = roomIndex(col, row);
      const own = new THREE.Group(), pieces = [], movers = [];
      const room = {materials, index, col, row, random: buildRandom(seed + index * 131),
        piece(one) { pieces.push(one); own.add(one); return one; },
        move(fn) { movers.push(fn); }};
      const look = PLAN[index](room);
      own.add(buildShell(materials, room.random, index, look));
      for (const one of pieces) { one.userData.home = one.position.clone(); one.userData.turnHome = one.rotation.clone(); one.userData.drift = [room.random(), room.random(), room.random()]; }
      own.position.copy(roomHome(col, row));
      group.add(own);
      rooms.push({group: own, pieces, movers, look, index, col, row, home: roomHome(col, row), lamp: new THREE.Vector3(...look.lamp),
        light: new THREE.Color(look.light), party: new THREE.Color(look.party)});
    }
  }

  const spot = new THREE.Vector3();
  return {group, rooms,
    // only the named guest of a view is there
    guest(name) {
      for (const room of rooms) for (const one of room.pieces) if (one.userData.guest) one.visible = one.userData.guest === name;
    },
    // `of(room)` gives each room its moment: the song's hits, how awake it is, and how high its things float
    move(of) {
      for (const room of rooms) {
        const m = of(room);
        for (const one of room.pieces) { one.position.copy(one.userData.home); one.rotation.copy(one.userData.turnHome); }
        for (const fn of room.movers) fn(m);
        if (m.float > 0) {
          for (const one of room.pieces) {
            const [a, b, c] = one.userData.drift;
            one.position.y += m.float * (0.35 + a * 0.9);
            one.rotation.z += m.float * (b - 0.5) * 0.9;
            one.rotation.x += m.float * (c - 0.5) * 0.5;
          }
        }
      }
    },
    // the lamps go where their rooms are; `shine(room)` says how bright and how far into the party's colour
    light(shine) {
      group.updateMatrixWorld(true);
      for (const room of rooms) {
        const [much, party] = shine(room);
        spot.copy(room.lamp).applyMatrix4(room.group.matrixWorld);
        lamps.lampAt.value[room.index].copy(spot);
        lamps.lampColour.value[room.index].copy(room.light).lerp(room.party, party).multiplyScalar(much);
      }
    }};
}
