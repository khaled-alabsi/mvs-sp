// The one small white room: plaster walls with cracks, worn boards, a window with rain, the crooked chair, the coffee cup, the lamp and
// the floating guitar. Nobody is in it. Units are about half a metre; the floor is at y 0, the window in the back wall.
import * as THREE from "three";
import {clamp} from "./song.js";

export const ROOM = {half: 4.6, tall: 4.6};

export function chanceOf(one, two = 0) {
  const value = Math.sin(one * 127.1 + two * 311.7 + 13.7) * 43758.5453;
  return value - Math.floor(value);
}

export const buildCanvas = (width, height) => Object.assign(document.createElement("canvas"), {width, height});

export function textureOf(canvas, {repeat = 1, colour = true} = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat !== 1) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat, repeat);
  }
  return texture;
}

// A soft round glow, for lamps, sparks and the reading heads
export function glowTexture() {
  const canvas = buildCanvas(128, 128);
  const context = canvas.getContext("2d");
  const shade = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  shade.addColorStop(0, "rgba(255,255,255,1)");
  shade.addColorStop(0.25, "rgba(255,255,255,0.55)");
  shade.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = shade;
  context.fillRect(0, 0, 128, 128);
  return textureOf(canvas);
}

export const buildGlow = (texture, colour, size) => {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: texture, color: colour, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true}));
  sprite.scale.setScalar(size);
  return sprite;
};

// Old white plaster: patches of lime, fine grain, hair cracks, paint that peels to the brown coat under it
export function plasterCanvases(seed) {
  const [colour, bump, cracks] = [0, 1, 2].map(() => buildCanvas(1024, 1024));
  const [paint, relief, light] = [colour, bump, cracks].map((canvas) => canvas.getContext("2d"));
  paint.fillStyle = "#e9e3d6";
  paint.fillRect(0, 0, 1024, 1024);
  relief.fillStyle = "#808080";
  relief.fillRect(0, 0, 1024, 1024);
  for (let number = 0; number < 420; number += 1) {
    const [x, y, radius] = [chanceOf(number, seed) * 1024, chanceOf(number, seed + 1) * 1024, 20 + chanceOf(number, seed + 2) * 130];
    const shade = paint.createRadialGradient(x, y, 0, x, y, radius);
    const tone = ["255,252,240", "196,186,166", "214,206,188", "170,160,140"][number % 4];
    shade.addColorStop(0, `rgba(${tone},0.2)`);
    shade.addColorStop(1, `rgba(${tone},0)`);
    paint.fillStyle = shade;
    paint.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  for (let number = 0; number < 26000; number += 1) {
    const [x, y] = [chanceOf(number, seed + 3) * 1024, chanceOf(number, seed + 4) * 1024];
    const dark = number % 2;
    paint.fillStyle = dark ? "rgba(90,75,55,0.14)" : "rgba(255,255,250,0.2)";
    paint.fillRect(x, y, 2, 2);
    relief.fillStyle = dark ? "#6c6c6c" : "#949494";
    relief.fillRect(x, y, 3, 3);
  }
  // Damp at the foot of the wall
  const damp = paint.createLinearGradient(0, 1024, 0, 700);
  damp.addColorStop(0, "rgba(120,100,70,0.3)");
  damp.addColorStop(1, "rgba(120,100,70,0)");
  paint.fillStyle = damp;
  paint.fillRect(0, 700, 1024, 324);
  // Peeled places with ragged edges
  for (let patch = 0; patch < 4; patch += 1) {
    const [x, y, radius] = [chanceOf(patch, seed + 5) * 1024, chanceOf(patch, seed + 6) * 1024, 16 + chanceOf(patch, seed + 7) * 38];
    const points = Array.from({length: 22}, (_, number) => {
      const reach = radius * (0.55 + chanceOf(patch * 30 + number, seed) * 0.8);
      return [x + Math.cos((number / 22) * 6.283) * reach, y + Math.sin((number / 22) * 6.283) * reach * 0.7];
    });
    for (const [context, fill, edge] of [[paint, "#b4a084", "rgba(255,255,250,0.85)"], [relief, "#3c3c3c", "#c0c0c0"]]) {
      context.beginPath();
      points.forEach(([px, py], number) => (number ? context.lineTo(px, py) : context.moveTo(px, py)));
      context.closePath();
      context.fillStyle = fill;
      context.fill();
      context.strokeStyle = edge;
      context.lineWidth = 3;
      context.stroke();
    }
  }
  // Cracks, the same in the paint, the relief and the light that later fills them
  light.fillStyle = "#000000";
  light.fillRect(0, 0, 1024, 1024);
  const walk = (x, y, heading, steps, wide, number) => {
    for (let step = 0; step < steps; step += 1) {
      const turn = heading + (chanceOf(number * 97 + step, seed + 8) - 0.5) * 1.5;
      const [nx, ny] = [x + Math.cos(turn) * 16, y + Math.sin(turn) * 16];
      for (const [context, style, extra] of [[paint, "rgba(70,58,44,0.6)", 0], [relief, "#303030", 1], [light, "#ffffff", 1.5]]) {
        context.strokeStyle = style;
        context.lineWidth = Math.max(0.8, wide * (1 - step / steps)) + extra;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(nx, ny);
        context.stroke();
      }
      [x, y] = [nx, ny];
      if (step === Math.floor(steps / 2) && wide > 2) walk(x, y, heading + 1, Math.floor(steps / 2), wide * 0.5, number + 40);
    }
  };
  for (let number = 0; number < 6; number += 1) walk(chanceOf(number, seed + 9) * 1024, number % 2 ? 0 : chanceOf(number, seed + 10) * 700, 1.2 + chanceOf(number, seed + 11), 26, 4, number);

  return {colour, bump, cracks};
}

export function woodCanvas(seed, base = "#8a5a32", dark = "58,30,12") {
  const canvas = buildCanvas(256, 1024);
  const context = canvas.getContext("2d");
  context.fillStyle = base;
  context.fillRect(0, 0, 256, 1024);
  for (let grain = 0; grain < 90; grain += 1) {
    const x = chanceOf(grain, seed) * 256;
    context.strokeStyle = `rgba(${dark},${0.12 + chanceOf(grain, seed + 1) * 0.3})`;
    context.lineWidth = 0.8 + chanceOf(grain, seed + 2) * 3.4;
    context.beginPath();
    for (let y = 0; y <= 1024; y += 32) context.lineTo(x + Math.sin(y * 0.006 + grain) * 9 + Math.sin(y * 0.021 + grain * 3) * 2.5, y);
    context.stroke();
  }
  for (let knot = 0; knot < 3; knot += 1) {
    const [x, y] = [chanceOf(knot, seed + 3) * 256, chanceOf(knot, seed + 4) * 1024];
    for (let ring = 6; ring > 0; ring -= 1) {
      context.strokeStyle = `rgba(${dark},0.4)`;
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(x, y, ring * 3, ring * 8, 0, 0, 7);
      context.stroke();
    }
  }
  // Worn pale where feet have gone, scratched
  for (let number = 0; number < 160; number += 1) {
    const [x, y] = [chanceOf(number, seed + 5) * 256, chanceOf(number, seed + 6) * 1024];
    context.strokeStyle = number % 3 ? "rgba(235,205,160,0.2)" : "rgba(30,14,4,0.25)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (chanceOf(number, seed + 7) - 0.5) * 40, y + (chanceOf(number, seed + 8) - 0.5) * 60);
    context.stroke();
  }
  return canvas;
}

// A rod from one point to another
export function rod(from, to, radius, material, endRadius = radius, sides = 10) {
  const [one, two] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(endRadius, radius, one.distanceTo(two), sides), material);
  mesh.position.copy(one).add(two).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), two.sub(one).normalize());
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function buildRoom(glow) {
  const room = new THREE.Group();
  const {half, tall} = ROOM;
  const standard = (more) => new THREE.MeshStandardMaterial({roughness: 0.85, ...more});

  // 1. The walls, each on a hinge at its foot so it can fall outwards, and breathe
  const walls = [];
  const lightList = [];
  function buildWall(seed, at, turn, hasWindow) {
    const canvases = plasterCanvases(seed);
    const material = standard({map: textureOf(canvases.colour), bumpMap: textureOf(canvases.bump, {colour: false}), bumpScale: 2.2, roughness: 0.93});
    const shine = new THREE.MeshBasicMaterial({map: textureOf(canvases.cracks), color: "#ffb45e", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0});
    lightList.push(shine);
    const outline = new THREE.Shape([[-half, 0], [half, 0], [half, tall], [-half, tall]].map(([x, y]) => new THREE.Vector2(x, y)));
    if (hasWindow) outline.holes.push(new THREE.Path([[-0.5, 1.5], [2.3, 1.5], [2.3, 3.8], [-0.5, 3.8]].map(([x, y]) => new THREE.Vector2(x, y))));
    const geometry = new THREE.ExtrudeGeometry(outline, {depth: 0.24, bevelEnabled: false});
    const uv = geometry.attributes.uv;
    for (let number = 0; number < uv.count; number += 1) uv.setXY(number, (uv.getX(number) + half) / (half * 2), uv.getY(number) / tall);
    const hinge = new THREE.Group();
    hinge.position.set(at[0], 0, at[1]);
    hinge.rotation.y = turn;
    const fold = new THREE.Group();
    const wall = new THREE.Mesh(geometry, material);
    wall.position.z = -0.24;
    wall.castShadow = wall.receiveShadow = true;
    const cracks = new THREE.Mesh(new THREE.ShapeGeometry(outline), shine);
    const spots = cracks.geometry.attributes.uv;
    for (let number = 0; number < spots.count; number += 1) spots.setXY(number, (spots.getX(number) + half) / (half * 2), spots.getY(number) / tall);
    cracks.position.z = 0.006;
    fold.add(wall, cracks);
    hinge.add(fold);
    room.add(hinge);
    walls.push({hinge, fold, inward: new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)), at: new THREE.Vector3(at[0], 0, at[1])});
    return fold;
  }
  const back = buildWall(3, [0, -half], 0, true);
  buildWall(29, [-half, 0], Math.PI / 2, false);
  buildWall(57, [half, 0], -Math.PI / 2, false);
  buildWall(83, [0, half], Math.PI, false);

  // The window: a wooden frame with two uprights, and the glass with its rain
  const frameWood = standard({map: textureOf(woodCanvas(7, "#cfc6b0", "90,76,56")), roughness: 0.6});
  const timber = (from, to, radius = 0.075) => back.add(rod(from, to, radius, frameWood, radius, 4));
  timber([-0.56, 1.47, -0.06], [2.36, 1.47, -0.06], 0.1);
  timber([-0.56, 3.83, -0.06], [2.36, 3.83, -0.06]);
  for (const x of [-0.5, 0.43, 1.37, 2.3]) timber([x, 1.5, -0.07], [x, 3.8, -0.07], x > -0.4 && x < 2.2 ? 0.035 : 0.075);
  const rain = buildCanvas(560, 460);
  const rainTexture = textureOf(rain);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.3), new THREE.MeshBasicMaterial({map: rainTexture, transparent: true, depthWrite: false}));
  pane.position.set(0.9, 2.65, -0.12);
  back.add(pane);
  function drawRain(t, snare, strength) {
    const context = rain.getContext("2d");
    context.clearRect(0, 0, 560, 460);
    context.fillStyle = `rgba(150,180,200,${0.07 + strength * 0.05})`;
    context.fillRect(0, 0, 560, 460);
    context.lineCap = "round";
    for (let number = 0; number < 190 * strength; number += 1) {
      const speed = 40 + chanceOf(number, 1) * 190;
      const long = 8 + chanceOf(number, 2) * 34;
      const y = ((((chanceOf(number, 3) * 520 + t * speed - snare * (50 + chanceOf(number, 4) * 60)) % 520) + 520) % 520) - 30;
      const x = chanceOf(number, 5) * 560 + Math.sin(y * 0.05 + number) * 3;
      context.strokeStyle = "rgba(225,240,255,0.5)";
      context.lineWidth = 1 + chanceOf(number, 6) * 2.4;
      context.beginPath();
      context.moveTo(x, y - long);
      context.lineTo(x + Math.sin(number) * 2, y);
      context.stroke();
      context.fillStyle = "rgba(245,250,255,0.85)";
      context.beginPath();
      context.arc(x + Math.sin(number) * 2, y, 1.6 + chanceOf(number, 6) * 2.6, 0, 7);
      context.fill();
    }
    rainTexture.needsUpdate = true;
  }

  // 2. The floor: boards that each lift with their band
  const boards = [];
  const count = 22;
  const wide = (half * 2) / count;
  for (let number = 0; number < count; number += 1) {
    const material = standard({map: textureOf(woodCanvas(100 + number, ["#8a5a32", "#9a6a3e", "#7d4f2b", "#93613a"][number % 4])), roughness: 0.55 + chanceOf(number, 8) * 0.25});
    const board = new THREE.Mesh(new THREE.BoxGeometry(wide - 0.025, 0.2, half * 2), material);
    board.position.set(-half + wide * (number + 0.5), -0.1, 0);
    board.receiveShadow = board.castShadow = true;
    room.add(board);
    boards.push(board);
  }

  // Under the floor: joists, pipes and torn cable, seen when the room has flown
  const under = new THREE.Group();
  const beam = standard({map: textureOf(woodCanvas(211, "#5e3c22"))});
  const copper = standard({color: "#b86a3c", metalness: 0.9, roughness: 0.35});
  for (let z = -3.9; z <= 4; z += 1.56) under.add(rod([-half, -0.36, z], [half, -0.36, z], 0.17, beam, 0.17, 4));
  for (let number = 0; number < 7; number += 1) {
    const [x, z] = [(chanceOf(number, 12) - 0.5) * 7, (chanceOf(number, 13) - 0.5) * 7];
    const points = [[x, -0.5, z], [x + (chanceOf(number, 14) - 0.5), -1.2 - chanceOf(number, 15), z], [x + (chanceOf(number, 16) - 0.5) * 2, -1.8 - chanceOf(number, 17) * 1.6, z + (chanceOf(number, 18) - 0.5) * 2]];
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((one) => new THREE.Vector3(...one))), 30, 0.05 + chanceOf(number, 19) * 0.09, 8), copper);
    under.add(pipe);
  }
  room.add(under);

  // 3. The crooked chair, rocking on its two left feet, the name scratched into its back
  const chair = new THREE.Group();
  const rocker = new THREE.Group();
  chair.add(rocker);
  const oak = standard({map: textureOf(woodCanvas(301, "#a87440")), roughness: 0.5});
  const add = (mesh) => rocker.add(mesh) && mesh;
  for (const [x, z, lean] of [[-0.55, 0.5, -0.07], [0.6, 0.52, 0.12], [-0.52, -0.52, -0.1], [0.55, -0.48, 0.05]]) add(rod([x + lean, 0, z + lean * 0.5], [x, 1.18, z], 0.07, oak, 0.085));
  const seat = add(new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 1.25), oak));
  seat.position.set(0.02, 1.22, 0);
  seat.rotation.z = 0.035;
  add(rod([-0.55, 0.45, 0.5], [0.62, 0.38, 0.52], 0.04, oak));
  add(rod([-0.55, 0.55, -0.52], [-0.55, 0.5, 0.5], 0.04, oak));
  for (const [x, top, bend] of [[-0.55, 2.85, -0.12], [0.55, 2.72, 0.04]]) add(rod([x, 1.2, -0.52], [x + bend, top, -0.72], 0.075, oak, 0.055));
  for (const x of [-0.24, 0.06, 0.34]) add(rod([x, 1.26, -0.54], [x - 0.04, 2.3, -0.66], 0.03, oak));
  const carved = buildCanvas(512, 160);
  {
    const context = carved.getContext("2d");
    context.drawImage(woodCanvas(303, "#a87440"), 0, 0, 256, 1024, 0, 0, 512, 160);
    context.font = "bold 92px Courier";
    context.textAlign = "center";
    context.textBaseline = "middle";
    // Scratched: a dark cut with a pale lip under it, several times a little off
    for (let pass = 0; pass < 4; pass += 1) {
      context.fillStyle = "rgba(252,226,180,0.55)";
      context.fillText("PJ ABSI", 258 + pass, 86 + (pass % 2));
      context.strokeStyle = "rgba(40,18,4,0.8)";
      context.lineWidth = 2.5;
      context.strokeText("PJ ABSI", 255 + (pass % 3) - 1, 80 + pass - 1);
    }
  }
  const slat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.38, 0.09), [oak, oak, oak, oak, standard({map: textureOf(carved)}), standard({map: textureOf(carved)})]);
  slat.position.set(-0.03, 2.5, -0.68);
  slat.rotation.set(-0.12, 0, -0.07);
  slat.castShadow = true;
  add(slat);
  rocker.children.forEach((part) => (part.castShadow = part.receiveShadow = true));
  chair.position.set(0, 0, -0.1);
  chair.rotation.y = 0.12;
  room.add(chair);

  // 4. The coffee cup on a crate, rain rings in the coffee
  const crate = new THREE.Group();
  for (let row = 0; row < 3; row += 1) for (const [z, turn] of [[0.45, 0], [-0.45, 0]]) crate.add(rod([-0.55, 0.16 + row * 0.32, z], [0.55, 0.16 + row * 0.32, z], 0.13 + turn, oak, 0.13, 4));
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.09, 1.1), oak);
  lid.position.y = 1.01;
  lid.castShadow = lid.receiveShadow = true;
  crate.add(lid);
  const china = standard({color: "#dfe6ea", roughness: 0.22, side: THREE.DoubleSide});
  const profile = [[0, 0], [0.19, 0], [0.24, 0.04], [0.28, 0.45], [0.3, 0.47], [0.28, 0.49], [0.255, 0.46], [0.22, 0.08], [0, 0.07]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), china);
  cup.position.y = 1.06;
  cup.castShadow = true;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 10, 24, 4.4), china);
  handle.position.set(0.31, 1.32, 0);
  handle.rotation.z = -2.2;
  const coffee = buildCanvas(256, 256);
  const coffeeTexture = textureOf(coffee);
  const surface = new THREE.Mesh(new THREE.CircleGeometry(0.255, 40), new THREE.MeshStandardMaterial({map: coffeeTexture, roughness: 0.15}));
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 1.47;
  crate.add(cup, handle, surface);
  crate.position.set(3.75, 0, 3.7);                              // in the corner, outside every ring
  room.add(crate);
  function drawCoffee(ages) {
    const context = coffee.getContext("2d");
    context.fillStyle = "#3a1d0d";
    context.fillRect(0, 0, 256, 256);
    for (const [age, strength] of ages) {
      for (let ring = 0; ring < 2; ring += 1) {
        const radius = age * 190 - ring * 26;
        if (radius < 4 || radius > 130) continue;
        context.strokeStyle = `rgba(226,170,112,${clamp(strength * (1 - radius / 140))})`;
        context.lineWidth = 7 - ring * 3;
        context.beginPath();
        context.arc(128, 128, radius, 0, 7);
        context.stroke();
      }
    }
    coffeeTexture.needsUpdate = true;
  }

  // 5. The floor lamp with a cloth shade, the only warm light
  const lampGroup = new THREE.Group();
  const iron = standard({color: "#2c2622", metalness: 0.7, roughness: 0.45});
  lampGroup.add(rod([0, 0, 0], [0, 0.09, 0], 0.42, iron, 0.36, 24), rod([0, 0.05, 0], [0.06, 2.9, 0], 0.045, iron), rod([0.06, 2.9, 0], [0.5, 3.15, 0], 0.035, iron));
  const cloth = new THREE.MeshStandardMaterial({color: "#e8c58a", roughness: 0.8, side: THREE.DoubleSide, emissive: "#c2761f", emissiveIntensity: 0.75});
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.62, 0.66, 28, 1, true), cloth);
  shade.position.set(0.55, 2.95, 0);
  const bulbGlow = buildGlow(glow, "#ffc070", 1.5);
  bulbGlow.position.set(0.55, 2.82, 0);
  bulbGlow.material.opacity = 0.55;
  lampGroup.add(shade, bulbGlow);
  lampGroup.position.set(-3.95, 0, -3.95);                       // in the other corner, outside every ring
  room.add(lampGroup);
  const warm = new THREE.PointLight("#ffb05c", 26, 0, 1.7);
  warm.position.set(-3.35, 2.75, -3.75);
  warm.castShadow = true;
  warm.shadow.mapSize.set(1024, 1024);
  warm.shadow.bias = -0.003;
  warm.shadow.radius = 4;
  room.add(warm);

  // Cables that lie on the boards, from the pedals to the lamp and the chair
  const rubber = standard({color: "#1d1a1c", roughness: 0.5});
  const cablePaths = [[[0.4, 0.08, 2], [-1.2, 0.06, 2.4], [-2.4, 0.06, 0.6], [-3.6, 0.06, -1], [-3.95, 0.1, -3.7]],
                      [[-0.6, 0.08, 2], [-1.4, 0.06, 1], [-0.7, 0.06, -0.4], [-0.5, 0.5, -0.6]],
                      [[1.1, 0.08, 2], [2, 0.06, 2.6], [3.4, 0.06, 1.8], [2.9, 0.06, -0.4], [1.2, 0.06, -2.6], [-1.6, 0.06, -3.9], [-3.8, 0.08, -3.9]]];
  const cables = cablePaths.map((points) => new THREE.CatmullRomCurve3(points.map((one) => new THREE.Vector3(...one))));
  for (const curve of cables) {
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.045, 7), rubber);
    cable.castShadow = true;
    room.add(cable);
  }

  // Pedals that press themselves
  const pedals = ["#b23b32", "#2f7d6d", "#c9912c", "#5a4a9c"].map((colour, number) => {
    const pedal = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.62), standard({color: colour, metalness: 0.5, roughness: 0.35}));
    body.position.y = 0.07;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.3), standard({color: "#c8c6c0", metalness: 0.9, roughness: 0.3}));
    plate.position.set(0, 0.17, 0.12);
    const lamp = buildGlow(glow, colour, 0.25);
    lamp.position.set(0, 0.2, -0.2);
    pedal.add(body, plate, lamp);
    for (const x of [-0.11, 0.11]) pedal.add(rod([x, 0.14, -0.1], [x, 0.23, -0.1], 0.055, rubber));
    pedal.position.set(-0.85 + number * 0.6, 0.02, 2 + (number % 2) * 0.12);
    pedal.rotation.y = (chanceOf(number, 30) - 0.5) * 0.4;
    pedal.children.forEach((part) => part.isMesh && (part.castShadow = true));
    room.add(pedal);
    return {group: pedal, plate, lamp};
  });

  return {group: room, walls, lightList, boards, chair, rocker, crate, lamp: lampGroup, warm, bulbGlow, cables, pedals, under, drawRain, drawCoffee, pane};
}

// A guitar of our own: a lopsided body like a leaning pear with one horn, a painted sunburst, six strings that shake where they are played
export function buildGuitar(glow) {
  const guitar = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.75);
  shape.bezierCurveTo(0.8, -0.82, 0.86, -0.05, 0.42, 0.06);
  shape.bezierCurveTo(0.34, 0.2, 0.52, 0.34, 0.66, 0.66);
  shape.bezierCurveTo(0.3, 0.56, 0.16, 0.46, 0.1, 0.62);
  shape.lineTo(-0.14, 0.62);
  shape.bezierCurveTo(-0.48, 0.6, -0.5, 0.2, -0.36, 0.04);
  shape.bezierCurveTo(-0.7, -0.3, -0.66, -0.7, 0, -0.75);
  const paint = buildCanvas(512, 512);
  const context = paint.getContext("2d");
  const burst = context.createRadialGradient(256, 290, 30, 256, 290, 300);
  burst.addColorStop(0, "#f2b23c");
  burst.addColorStop(0.55, "#c8582a");
  burst.addColorStop(0.85, "#53202a");
  context.fillStyle = burst;
  context.fillRect(0, 0, 512, 512);
  for (let number = 0; number < 90; number += 1) {
    context.strokeStyle = `rgba(60,24,8,${0.1 + chanceOf(number, 40) * 0.2})`;
    context.beginPath();
    context.moveTo(number * 5.8, 0);
    context.bezierCurveTo(number * 5.8 + 9, 160, number * 5.8 - 9, 340, number * 5.8 + 3, 512);
    context.stroke();
  }
  // Two dark sound holes in the shape of a comma, so it reads as a guitar however small it stands
  context.strokeStyle = "#160804";
  context.lineCap = "round";
  context.lineWidth = 15;
  for (const way of [-1, 1]) {
    context.beginPath();
    context.moveTo(256 + way * 72, 262);
    context.bezierCurveTo(256 + way * 122, 300, 256 + way * 72, 344, 256 + way * 112, 388);
    context.stroke();
  }
  const top = textureOf(paint);
  top.repeat.set(1 / 1.7, 1 / 1.5);
  top.offset.set(0.5, 0.53);
  // Its wood keeps its own colour in every light: no lamp close by can wash it out, from any side
  const lacquer = new THREE.MeshBasicMaterial({map: top, color: "#b4a494"});
  const side = new THREE.MeshBasicMaterial({color: "#4a2a14"});
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {depth: 0.2, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 24}), [lacquer, side]);
  body.position.z = -0.1;
  body.castShadow = true;
  guitar.add(body);
  // The pale binding that draws its outline
  const rim = new THREE.CatmullRomCurve3(shape.getSpacedPoints(120).slice(0, -1).map((spot) => new THREE.Vector3(spot.x, spot.y, 0.125)), true);
  guitar.add(new THREE.Mesh(new THREE.TubeGeometry(rim, 160, 0.022, 6, true), new THREE.MeshBasicMaterial({color: "#f4e4bc"})));
  const ebony = new THREE.MeshStandardMaterial({color: "#2a1a12", roughness: 0.4});
  const chrome = new THREE.MeshStandardMaterial({color: "#dcd8d0", metalness: 1, roughness: 0.22});
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.19, 1.35, 0.09), ebony);
  neck.position.set(-0.02, 1.26, 0.09);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.08), lacquer);
  head.position.set(0.03, 2.08, 0.08);
  head.rotation.z = -0.3;
  guitar.add(neck, head);
  for (let number = 0; number < 12; number += 1) guitar.add(rod([-0.11, 0.66 + number * 0.105, 0.14], [0.07, 0.66 + number * 0.105, 0.14], 0.007, chrome));
  for (const x of [-0.13, 0.18]) for (const y of [2, 2.12, 2.22]) guitar.add(rod([x - 0.02, y, 0.08], [x + (x > 0 ? 0.08 : -0.08), y, 0.08], 0.03, chrome));
  for (const y of [-0.42, -0.12]) {
    const pickup = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.07), chrome);
    pickup.position.set(0, y, 0.14);
    guitar.add(pickup);
  }
  const wire = new THREE.MeshStandardMaterial({color: "#f4ead0", metalness: 0.8, roughness: 0.25, emissive: "#ffc870", emissiveIntensity: 0.15});
  const strings = Array.from({length: 6}, (_, number) => {
    const x = -0.075 + number * 0.03;
    return Array.from({length: 18}, () => {
      const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 5), wire);
      guitar.add(piece);
      return {piece, x};
    });
  });
  const up = new THREE.Vector3(0, 1, 0);
  // Each string swings by its own band
  function pluck(t, song) {
    strings.forEach((pieces, number) => {
      const swing = Math.pow(song.bandAt(t, 0.2 + number * 0.11), 1.5) * 0.07;
      const at = (share) => new THREE.Vector3(pieces[0].x + Math.sin(share * Math.PI) * Math.sin(t * 80 + number * 2 + share * 5) * swing, -0.55 + share * 2.55, 0.19);
      pieces.forEach(({piece}, place) => {
        const [one, two] = [at(place / 18), at((place + 1) / 18)];
        piece.position.copy(one).add(two).multiplyScalar(0.5);
        piece.scale.y = one.distanceTo(two);
        piece.quaternion.setFromUnitVectors(up, two.sub(one).normalize());
      });
    });
  }

  return {group: guitar, pluck};
}
