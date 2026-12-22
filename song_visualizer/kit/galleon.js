// An old sailing ship of wood, 32 units long, its bow towards -z: hull, deck, cabin with lit windows, three masts, sails, ropes, lamps, cannons.
import * as THREE from "three";
import {drawSkull} from "./haunted.js";
import {clamp, smooth} from "./song.js";

const LONG = 26;
const WIDE = 3.7;                    // from the middle to the side
const DECK = 1.9;
const MASTS = [{z: -6.6, high: 17, sails: [[10.4, 3.4, 8.2], [8, 8.8, 12.6], [5.6, 13.1, 15.8]]},          // of a sail: how wide, from, to
               {z: 0.2, high: 20.5, sails: [[11.6, 3.6, 9.4], [9.2, 10, 14.6], [6.4, 15.2, 18.6]]},
               {z: 7.2, high: 16, sails: [[8.6, 7, 10.8], [6.4, 11.4, 14.4]]}];
// Where men stand: x, y, z, the way they look (0 is towards the stern)
export const POSTS = [[2.5, 1.95, -7.6, 1.5], [-2.5, 1.95, -7.2, -1.6], [2.4, 1.95, 0.9, 1.4], [-2.3, 1.95, 2.2, -1.4], [2.2, 1.95, 3.9, 1.8], [-1.5, 3.25, -10.6, 2.7], [1.3, 3.25, -10.2, -2.8],
                      [1.9, 4.35, 8.7, 1.2], [-1.8, 4.35, 9.6, -1.1], [0.2, 4.35, 11.6, 3.1]];
export const CANNONS = [-7.4, -5, -2.6, -0.2, 2.2, 4.6].map((z) => ({z, y: 0.95, x: 3.75}));    // at each side

const halfAt = (u) => WIDE * Math.sin(Math.min(1, u * 2.1 + 0.015) * Math.PI / 2) ** 0.75 * (1 - 0.24 * smooth(0.68, 1, u));
const riseAt = (u) => 2.4 * smooth(0.7, 0.76, u) + 1.5 * (1 - smooth(0.06, 0.24, u));       // the deck is higher at both ends
const edgeAt = (u) => DECK + 0.95 + riseAt(u) + 0.7 * (u - 0.45) ** 2 * 4;

function paint(size, draw, {repeat = null} = {}) {
  const canvas = Object.assign(document.createElement("canvas"), {width: size[0], height: size[1]});
  draw(canvas.getContext("2d"), ...size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }

  return texture;
}

const drawPlanks = (random, base, rows) => (pen, wide, high) => {
  const step = high / rows;
  for (let row = 0; row < rows; row += 1) {
    let x = -random() * wide * 0.3;
    while (x < wide) {
      const long = wide * (0.2 + random() * 0.25);
      const [hue, much, light] = base;
      pen.fillStyle = `hsl(${hue + random() * 8} ${much}% ${light + (random() - 0.5) * 9}%)`;
      pen.fillRect(x, row * step, long, step);
      pen.fillStyle = "rgba(0,0,0,0.75)";
      pen.fillRect(x, row * step, 2.5, step);
      pen.fillStyle = "rgba(0,0,0,0.13)";
      for (let grain = 0; grain < 7; grain += 1) pen.fillRect(x + random() * long * 0.5, row * step + random() * step, long * (0.2 + random() * 0.4), 1.4);
      x += long;
    }
    pen.fillStyle = "rgba(0,0,0,0.8)";
    pen.fillRect(0, row * step, wide, 2.5);
  }
};

function buildSurface(wideCount, highCount, readPlace, material) {
  const [placeList, uvList, faceList] = [[], [], []];
  for (let one = 0; one <= wideCount; one += 1) {
    for (let two = 0; two <= highCount; two += 1) {
      placeList.push(...readPlace(one / wideCount, two / highCount));
      uvList.push(one / wideCount, two / highCount);
      if (!one || !two) continue;
      const [here, below, before, beforeBelow] = [one * (highCount + 1) + two, one * (highCount + 1) + two - 1, (one - 1) * (highCount + 1) + two, (one - 1) * (highCount + 1) + two - 1];
      faceList.push(beforeBelow, below, here, beforeBelow, here, before);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvList, 2));
  geometry.setIndex(faceList);
  geometry.computeVertexNormals();

  return new THREE.Mesh(geometry, material);
}

export function buildGalleon(random) {
  const group = new THREE.Group();
  const hullPaint = paint([2048, 512], (pen, wide, high) => {
    drawPlanks(random, [24, 42, 22], 18)(pen, wide, high);
    for (const [from, size, tint] of [[0.03, 0.035, "#d9a441"], [0.085, 0.11, "rgba(130,22,18,0.82)"], [0.215, 0.022, "#d9a441"], [0.6, 0.4, "rgba(20,34,30,0.6)"]]) {
      pen.fillStyle = tint;
      pen.fillRect(0, from * high, wide, size * high);
    }
  });
  const hullWood = new THREE.MeshStandardMaterial({map: hullPaint, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide});
  const deckWood = new THREE.MeshStandardMaterial({map: paint([1024, 1024], drawPlanks(random, [32, 38, 38], 26)), roughness: 0.6, side: THREE.DoubleSide});
  const darkWood = new THREE.MeshStandardMaterial({color: 0x3a2413, roughness: 0.7});
  const gold = new THREE.MeshStandardMaterial({color: 0xe0a63c, metalness: 0.9, roughness: 0.3});
  const iron = new THREE.MeshStandardMaterial({color: 0x23262b, metalness: 0.85, roughness: 0.4});
  const glass = new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 1.15, 0.35)});
  const add = (geometry, material, x = 0, y = 0, z = 0, turn = [0, 0, 0], parent = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...turn);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // 1. The hull, the deck, the back with its windows
  const zAt = (u, v) => -LONG / 2 + LONG * u - 3.6 * v * (1 - u) ** 5 + 1.3 * v * smooth(0.85, 1, u);
  for (const side of [-1, 1]) {
    const hull = buildSurface(60, 16, (u, v) => {
      const high = clamp(v);
      return [side * halfAt(u) * Math.sin(high * Math.PI / 2) ** 0.55, -3.4 + (edgeAt(u) + 3.4) * high ** 1.15, zAt(u, high)];
    }, hullWood);
    hull.castShadow = hull.receiveShadow = true;
    group.add(hull);
    const rail = new THREE.CatmullRomCurve3(Array.from({length: 40}, (_, number) => {
      const u = number / 39;
      return new THREE.Vector3(side * halfAt(u), edgeAt(u) + 0.05, zAt(u, 1));
    }));
    add(new THREE.TubeGeometry(rail, 80, 0.15, 6), gold);
  }
  group.add(buildSurface(60, 8, (u, v) => [(v * 2 - 1) * halfAt(u) * 0.985, DECK + riseAt(u) + 0.12 * Math.sin(v * Math.PI), zAt(u, 0.9)], deckWood));
  const back = LONG / 2 + 0.75;
  add(new THREE.BoxGeometry(halfAt(1) * 1.85, 5.4, 0.35), hullWood, 0, 2.6, back, [-0.22, 0, 0]);
  for (const [y, count] of [[2.1, 4], [3.9, 5]]) {
    for (let number = 0; number < count; number += 1) {
      const x = (number - (count - 1) / 2) * 1.02;
      add(new THREE.BoxGeometry(0.66, 1.05, 0.12), glass, x, y, back + 0.26 + (y - 2.6) * 0.22, [-0.22, 0, 0]);
      add(new THREE.BoxGeometry(0.84, 0.1, 0.2), gold, x, y + 0.6, back + 0.4 + (y - 2.6) * 0.22, [-0.22, 0, 0]);
    }
  }
  for (const side of [-1, 1]) for (const z of [7.6, 9.3, 11]) add(new THREE.BoxGeometry(0.1, 0.7, 0.75), glass, side * (halfAt((z + 13) / 26) + 0.02), 3.1, z);
  add(new THREE.BoxGeometry(4.2, 1.9, 0.2), hullWood, 0, DECK + 1.1, 5.6);

  // 2. Masts, yards, the bowsprit, ropes
  const ropeList = [];
  const mastTop = [];
  add(new THREE.CylinderGeometry(0.12, 0.3, 9.5, 10), darkWood, 0, 5.7, -LONG / 2 - 6.3, [-Math.PI / 2 + 0.36, 0, 0]);
  const sailList = [];
  // `mark`: a black sail with a skull in place of red stripes
  const buildCloth = (mark) => new THREE.MeshStandardMaterial({
    map: paint([1024, 1024], (pen, wide, high) => {
      pen.fillStyle = mark ? "#2b2624" : "#cfc0a2";
      pen.fillRect(0, 0, wide, high);
      for (let number = 0; number < 900; number += 1) {
        pen.fillStyle = `rgba(${random() < 0.5 ? "70,50,30" : "255,250,235"},0.05)`;
        pen.fillRect(random() * wide, random() * high, 20 + random() * 90, 3 + random() * 26);
      }
      pen.fillStyle = "rgba(60,42,26,0.55)";
      for (let x = 0; x < wide; x += wide / 8) pen.fillRect(x, 0, 2, high);
      for (const y of [0.3, 0.62]) pen.fillRect(0, y * high, wide, 3);
      if (mark) {
        drawSkull(pen, wide / 2, high * 0.52, high * 0.86, "#e9e0cb", "#1c1816");
      } else {
        pen.fillStyle = "rgba(128,18,16,0.88)";
        for (const x of [1, 3, 5]) pen.fillRect((x + 0.5) * wide / 7, 0, wide / 14, high);
      }
      for (let number = 0; number < 14; number += 1) {             // old cloth: patches and dark stains
        pen.fillStyle = number % 3 ? "rgba(20,14,10,0.16)" : "rgba(160,130,95,0.3)";
        pen.beginPath();
        pen.ellipse(random() * wide, random() * high, 20 + random() * 60, 14 + random() * 50, random() * 3, 0, 7);
        pen.fill();
      }
    }), roughness: 0.85, side: THREE.DoubleSide, emissive: 0xffa050, emissiveIntensity: 0.05});
  const [cloth, skullCloth] = [buildCloth(false), buildCloth(true)];
  for (const one of [cloth, skullCloth]) one.emissiveMap = one.map;
  for (const {z, high, sails} of MASTS) {
    const foot = DECK + (z > 6 ? 2.4 : 0);
    add(new THREE.CylinderGeometry(0.16, 0.42, high - foot + 1, 12), darkWood, 0, (high + foot) / 2, z);
    add(new THREE.CylinderGeometry(0.85, 0.6, 0.55, 14), darkWood, 0, high * 0.66, z);
    mastTop.push(new THREE.Vector3(0, high, z));
    for (const [wide, from, to] of sails) {
      add(new THREE.CylinderGeometry(0.13, 0.13, wide + 1, 8), darkWood, 0, to + 0.12, z - 0.42, [0, 0, Math.PI / 2]);
      const sail = buildSurface(16, 12, (u, v) => {
        const narrow = 1 - 0.06 * v;
        return [(u - 0.5) * wide * narrow, from + (to - from) * v + (1 - v) * 0.5 * Math.sin(u * Math.PI), -1.5 * Math.sin(u * Math.PI) ** 0.8 * Math.sin((v * 0.86 + 0.02) * Math.PI) ** 0.8];
      }, sails[0][1] === from && z < 7 ? skullCloth : cloth);
      sail.position.z = z - 0.5;
      sail.castShadow = true;
      sailList.push(sail);
      group.add(sail);
    }
    for (const side of [-1, 1]) {
      const u = (z + LONG / 2) / LONG;
      for (const shift of [-1.3, -0.5, 0.4, 1.2]) ropeList.push(new THREE.Vector3(side * halfAt(u), edgeAt(u), z + shift + 0.6), new THREE.Vector3(side * 0.2, high * 0.67, z));
      for (let step = 1; step < 9; step += 1) {
        const share = step / 10;
        const at = (shift) => new THREE.Vector3(side * halfAt(u), edgeAt(u), z + shift + 0.6).lerp(new THREE.Vector3(side * 0.2, high * 0.67, z), share);
        ropeList.push(at(-1.3), at(1.2));
      }
    }
  }
  const nose = new THREE.Vector3(0, 7.3, -LONG / 2 - 10.6);
  ropeList.push(nose, mastTop[0], nose.clone().setZ(nose.z + 3).setY(6.2), new THREE.Vector3(0, 11, MASTS[0].z), mastTop[0], mastTop[1], mastTop[1], mastTop[2], mastTop[2], new THREE.Vector3(0, 5.4, back));
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ropeList), new THREE.LineBasicMaterial({color: 0x15100c})));
  // Two sails with three corners before the first mast
  for (const [low, high_] of [[2.4, 14.5], [5.4, 12]]) {
    const jib = buildSurface(10, 10, (u, v) => {
      const front = nose.clone().setZ(nose.z + low).lerp(new THREE.Vector3(0, high_, MASTS[0].z - 0.6), v);
      const rear = new THREE.Vector3(0, 4.4, MASTS[0].z - 1.2).lerp(new THREE.Vector3(0, high_, MASTS[0].z - 0.6), v);
      const at = front.lerp(rear, u);
      return [Math.sin(u * Math.PI) * (1 - v) * 1.1, at.y, at.z];
    }, cloth);
    group.add(jib);
  }

  // 3. Flag, lamps, cannons
  const flagPaint = paint([512, 320], (pen, wide, high) => {
    pen.fillStyle = "#0b0a0c";
    pen.fillRect(0, 0, wide, high);
    drawSkull(pen, wide * 0.46, high * 0.52, high * 0.95, "#f3ead6", "#0b0a0c");
  });
  const flag = buildSurface(18, 6, (u, v) => [0, v * 2.7, u * 4.4], new THREE.MeshStandardMaterial({map: flagPaint, side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: flagPaint, emissiveIntensity: 0.3}));
  flag.position.copy(mastTop[1]).setY(mastTop[1].y - 1.4);
  const flagRest = flag.geometry.attributes.position.array.slice();
  group.add(flag);
  const lampPaint = new THREE.MeshBasicMaterial({color: 0xffffff});
  for (const [x, y, z] of [[-1.7, 6.9, back + 0.5], [0, 7.4, back + 0.6], [1.7, 6.9, back + 0.5], [0, 5, -LONG / 2 - 2.4], [0, 6.2, 0.9], [0, 5.6, -5.8]]) {
    add(new THREE.SphereGeometry(0.27, 14, 10), lampPaint, x, y, z).castShadow = false;
    add(new THREE.CylinderGeometry(0.05, 0.34, 0.24, 8), gold, x, y + 0.33, z);
    add(new THREE.CylinderGeometry(0.24, 0.1, 0.16, 8), gold, x, y - 0.3, z);
  }
  for (const side of [-1, 1]) {
    for (const {x, y, z} of CANNONS) {
      add(new THREE.CylinderGeometry(0.23, 0.3, 1.9, 14), iron, side * (x + 0.2), y, z, [0, 0, side * Math.PI / 2]);
      add(new THREE.TorusGeometry(0.25, 0.07, 8, 16), iron, side * (x + 1.1), y, z, [0, Math.PI / 2, 0]);
      add(new THREE.BoxGeometry(0.12, 0.95, 1.05), gold, side * (x - 0.28), y, z);
      add(new THREE.BoxGeometry(0.16, 0.76, 0.86), darkWood, side * (x - 0.25), y, z);
    }
  }
  const lamp = new THREE.PointLight(0xffa04a, 60, 40, 1.6);
  lamp.position.set(0, 6.5, 3);
  const lampBow = new THREE.PointLight(0xffa04a, 40, 30, 1.6);
  lampBow.position.set(0, 6, -10);
  group.add(lamp, lampBow);

  return {group, show(t, beat) {
    for (const sail of sailList) sail.scale.z = 1 + 0.12 * Math.sin(t * 1.3 + sail.position.z) + beat * 0.55;     // the wind blows into them at each beat
    cloth.emissiveIntensity = 0.05 + beat * 0.16;
    skullCloth.emissiveIntensity = 0.12 + beat * 0.5;
    lampPaint.color.setRGB(2.4, 1.2, 0.36).multiplyScalar(0.7 + beat * 1.6);
    glass.color.setRGB(2.2, 1.1, 0.32).multiplyScalar(0.6 + beat * 0.9);
    lamp.intensity = 34 + beat * 46;
    lampBow.intensity = 14 + beat * 14;
    const place = flag.geometry.attributes.position;
    for (let index = 0; index < place.count; index += 1) {
      const z = flagRest[index * 3 + 2];
      place.setX(index, Math.sin(z * 1.9 - t * 9) * 0.13 * z);
    }
    place.needsUpdate = true;
    flag.geometry.computeVertexNormals();
  }};
}
