// The desk under the warm lamp: the thick sketchbook, its cover with the one name, the pencil and the rest, and drawings that stand up as
// cut paper with a real shadow. One unit is 100 pixels of the page; the page lies in the ground plane.
import * as THREE from "three";
import {buildPen, chanceOf, round} from "./doodle-pen.js";
import {drawCrowd} from "./doodle-crowd.js";
import {buildCanvas, drawNote, writeName} from "./doodle-paper.js";

export function textureOf(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// White with slanted pen strokes on one side: multiplied by a flat colour it shades a thing as a pen would
let hatching = null;
function hatchTexture() {
  if (hatching) return hatching;
  const canvas = buildCanvas(256, 256);
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, 256, 256);
  const pen = buildPen(context, {colour: "rgba(40,30,70,0.55)", width: 5, seed: 41});
  for (let number = 0; number < 9; number += 1) {
    const x = 146 + number * 17;
    pen.line([[x, 40 + chanceOf(number, 1) * 40], [x - 34, 150 + chanceOf(number, 2) * 80]], {over: 0.5, pool: false});
  }
  hatching = textureOf(canvas);
  return hatching;
}

const INK = new THREE.MeshBasicMaterial({color: "#22183a", toneMapped: false});
const INK_BEHIND = new THREE.MeshBasicMaterial({color: "#22183a", side: THREE.BackSide, toneMapped: false});

// A solid thing made to look drawn: one flat colour, hatched, with a thick line of ink round it
export function inkIt(mesh, {thick = 0.055, hatch = true, hull = true} = {}) {
  const old = mesh.material;
  if (!old.transparent) {
    mesh.material = new THREE.MeshBasicMaterial({color: old.color, map: hatch ? hatchTexture() : null, side: old.side, toneMapped: false});
    mesh.material.userData.base = old.color.clone();
  }
  const geometry = mesh.geometry;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const size = box.getSize(new THREE.Vector3());
  if (hull && !old.transparent) {
    let shell;
    if (geometry.type === "TorusGeometry") {
      shell = geometry.clone();
      const [spot, normal] = [shell.attributes.position, shell.attributes.normal];
      for (let number = 0; number < spot.count; number += 1) {
        spot.setXYZ(number, spot.getX(number) + normal.getX(number) * thick, spot.getY(number) + normal.getY(number) * thick, spot.getZ(number) + normal.getZ(number) * thick);
      }
    } else {
      const middle = box.getCenter(new THREE.Vector3());
      const grow = (long) => (long + thick * 2) / Math.max(long, 0.001);
      shell = geometry.clone().translate(-middle.x, -middle.y, -middle.z).scale(grow(size.x), grow(size.y), grow(size.z)).translate(middle.x, middle.y, middle.z);
    }
    mesh.add(new THREE.Mesh(shell, INK_BEHIND));
  }
  // The sharp edges as strokes
  if (geometry.type !== "TorusGeometry" && geometry.type !== "SphereGeometry") {
    const edges = new THREE.EdgesGeometry(geometry, 35).attributes.position;
    for (let number = 0; number < edges.count; number += 2) {
      const [one, two] = [new THREE.Vector3().fromBufferAttribute(edges, number), new THREE.Vector3().fromBufferAttribute(edges, number + 1)];
      const stroke = new THREE.Mesh(new THREE.CylinderGeometry(thick * 0.6, thick * 0.6, one.distanceTo(two) + thick * 0.6, 4, 1, true), INK);
      stroke.position.copy(one).add(two).multiplyScalar(0.5);
      stroke.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), two.clone().sub(one).normalize());
      mesh.add(stroke);
    }
  }
}

function woodCanvas() {
  const canvas = buildCanvas(2048, 2048);
  const context = canvas.getContext("2d");
  context.fillStyle = "#a86b3c";
  context.fillRect(0, 0, 2048, 2048);
  for (let plank = 0; plank < 8; plank += 1) {
    context.fillStyle = `rgba(${plank % 2 ? "255,220,170" : "70,30,10"},${0.05 + chanceOf(plank, 1) * 0.08})`;
    context.fillRect(0, plank * 256, 2048, 256);
    context.fillStyle = "rgba(50,20,5,0.55)";
    context.fillRect(0, plank * 256, 2048, 4);
    for (let grain = 0; grain < 70; grain += 1) {
      const y = plank * 256 + chanceOf(plank * 100 + grain, 2) * 256;
      context.strokeStyle = `rgba(70,32,8,${0.1 + chanceOf(grain, plank) * 0.22})`;
      context.lineWidth = 1 + chanceOf(grain, plank + 3) * 3;
      context.beginPath();
      for (let x = 0; x <= 2048; x += 64) context.lineTo(x, y + Math.sin(x * 0.004 + plank * 2 + grain * 0.1) * 14 + Math.sin(x * 0.013 + grain) * 3);
      context.stroke();
    }
  }
  return canvas;
}

function coverCanvas(width, height) {
  const canvas = buildCanvas(width, height);
  const context = canvas.getContext("2d");
  context.fillStyle = "#1f7a78";
  context.fillRect(0, 0, width, height);
  for (let number = 0; number < 6000; number += 1) {
    context.fillStyle = chanceOf(number, 1) < 0.5 ? "rgba(0,30,30,0.16)" : "rgba(220,255,250,0.1)";
    context.fillRect(chanceOf(number, 2) * width, chanceOf(number, 3) * height, 3, 3);
  }
  const pen = buildPen(context, {width: 7, seed: 5, colour: "#f7e9c4"});
  pen.line([[34, 34], [width - 34, 30], [width - 30, height - 34], [32, height - 30], [34, 34]], {sharp: true});
  // The label, stuck on a little crooked
  const [w, h] = [Math.min(width * 0.72, 760), 250];
  context.save();
  context.translate(width / 2, height * 0.42);
  context.rotate(-0.035);
  context.fillStyle = "rgba(0,0,0,0.22)";
  context.fillRect(-w / 2 + 10, -h / 2 + 12, w, h);
  context.fillStyle = "#fdf6e0";
  context.fillRect(-w / 2, -h / 2, w, h);
  const label = buildPen(context, {width: 6, seed: 9, colour: "#1d2f9e"});
  label.line([[-w / 2 + 18, -h / 2 + 18], [w / 2 - 18, -h / 2 + 16], [w / 2 - 16, h / 2 - 18], [-w / 2 + 18, h / 2 - 16], [-w / 2 + 18, -h / 2 + 18]], {sharp: true, width: 4});
  writeName(label, -w / 2 + 62, -52, Math.min(104, (w - 110) / 5.6));
  context.restore();
  // A snail and two notes drawn on the cover
  pen.line(round(width * 0.3, height * 0.74, 60, 56, {seed: 3, turns: 2.4, count: 12}), {width: 7});
  pen.line([[width * 0.3 - 90, height * 0.8], [width * 0.3 + 80, height * 0.8], [width * 0.3 + 100, height * 0.71]], {width: 8});
  for (const [x, y] of [[width * 0.66, height * 0.72], [width * 0.76, height * 0.67]]) {
    pen.dot(x, y, 17, "#ffd23f");
    pen.line([[x + 15, y], [x + 17, y - 80], [x + 46, y - 58]], {colour: "#ffd23f", width: 8});
  }
  return canvas;
}

export function buildDesk(scene, {width, height, isTall}) {
  const [w, h] = [width / 100, height / 100];
  const group = new THREE.Group();
  scene.add(group);
  const add = (mesh, x, y, z, {cast = true, to = group} = {}) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };
  const paint = (colour, more = {}) => new THREE.MeshStandardMaterial({color: colour, roughness: 0.62, ...more});

  const ambient = new THREE.HemisphereLight("#fff4e4", "#6a4a3a", 1.7);
  const lamp = new THREE.DirectionalLight("#ffe2b0", 1.9);
  lamp.position.set(-7, 14, -6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, {left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 45});
  lamp.shadow.bias = -0.0008;
  lamp.shadow.radius = 4;
  scene.add(ambient, lamp);

  const wood = textureOf(woodCanvas());
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(2.5, 2.5);
  const table = add(new THREE.Mesh(new THREE.PlaneGeometry(80, 80), paint("#ffffff", {map: wood})), 0, -0.62, 0, {cast: false});
  table.rotation.x = -Math.PI / 2;

  // The book: a block of leaves under the open page, the back board and a spiral on the spine
  const leaves = buildCanvas(64, 64);
  const leaf = leaves.getContext("2d");
  leaf.fillStyle = "#f3ecd8";
  leaf.fillRect(0, 0, 64, 64);
  leaf.fillStyle = "#bfae8c";
  for (let y = 4; y < 64; y += 9) leaf.fillRect(0, y, 64, 2);
  add(new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.44, h - 0.04), paint("#ffffff", {map: textureOf(leaves)})), 0, -0.245, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.12, h + 0.34), paint("#1f7a78")), 0, -0.53, 0);
  const wire = paint("#c9ced6", {metalness: 0.8, roughness: 0.3});
  const along = isTall ? w : h;
  for (let at = -along / 2 + 0.45; at < along / 2 - 0.3; at += 0.62) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.045, 8, 20), wire);
    if (isTall) {
      ring.rotation.y = Math.PI / 2;
      add(ring, at, -0.16, -h / 2 + 0.02);
    } else add(ring, -w / 2 + 0.02, -0.16, at);
  }

  // The cover hinges on the spine: closed it lies over the page, open it lies beside the book
  const coverTexture = textureOf(coverCanvas(width, height));
  const hinge = new THREE.Group();
  group.add(hinge);
  const board = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.1, h + 0.34),
                               [paint("#1f7a78"), paint("#1f7a78"), paint("#ffffff", {map: coverTexture, roughness: 0.8}), paint("#efe6cd"), paint("#1f7a78"), paint("#1f7a78")]);
  board.castShadow = board.receiveShadow = true;
  hinge.add(board);
  if (isTall) {
    hinge.position.set(0, 0.07, -h / 2 - 0.1);
    board.position.set(0, 0, h / 2 + 0.1);
  } else {
    hinge.position.set(-w / 2 - 0.1, 0.07, 0);
    board.position.set(w / 2 + 0.1, 0, 0);
  }
  const setCover = (open) => {
    const angle = open * (Math.PI - 0.06);
    if (isTall) hinge.rotation.x = -angle;
    else hinge.rotation.z = angle;
    board.visible = open < 0.985;
  };

  // The pencil: the one that lies by the book, and the one that draws
  function buildPencil() {
    const pencil = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 4.2, 6), paint("#ffc21f", {flatShading: true}));
    body.position.y = 2.75;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.55, 6), paint("#e8c89a", {flatShading: true}));
    tip.rotation.x = Math.PI;
    tip.position.y = 0.375;
    const lead = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.19, 6), paint("#26262e"));
    lead.rotation.x = Math.PI;
    lead.position.y = 0.1;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 10), wire);
    band.position.y = 5.02;
    const rubber = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.36, 10), paint("#f48fa8"));
    rubber.position.y = 5.36;
    for (const part of [body, tip, lead, band, rubber]) {
      part.castShadow = true;
      pencil.add(part);
    }
    return pencil;
  }
  const lying = buildPencil();
  lying.rotation.set(-Math.PI / 2, 0, 0.35);
  lying.position.set(w / 2 + 1.3, -0.42, h / 2 - 0.4);
  const writing = buildPencil();
  writing.visible = false;
  group.add(lying, writing);

  const sharpener = new THREE.Group();
  sharpener.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.75), paint("#3d8fe0", {metalness: 0.3})));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.19, 16), paint("#10233f"));
  hole.position.set(0, 0, 0.38);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.32), wire);
  blade.position.y = 0.27;
  sharpener.add(hole, blade);
  sharpener.children.forEach((part) => (part.castShadow = true));
  sharpener.position.set(w / 2 + 1.2, -0.35, -h * 0.16);
  sharpener.rotation.y = -0.5;
  group.add(sharpener);
  // Shavings curl beside it, and rubber crumbs
  for (let number = 0; number < 5; number += 1) {
    const shaving = new THREE.Mesh(new THREE.TorusGeometry(0.2 + chanceOf(number, 3) * 0.1, 0.05, 4, 16, 4.2), paint(number % 2 ? "#e8c89a" : "#ffc21f"));
    shaving.rotation.set(-1.3, chanceOf(number, 4), chanceOf(number, 5) * 6);
    add(shaving, w / 2 + 0.6 + chanceOf(number, 6) * 1.7, -0.5, -h * 0.05 + chanceOf(number, 7) * 1.4);
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.5, 0.72), paint("#f48fa8")), -w * 0.18, -0.36, h / 2 + 1.1).rotation.y = 0.4;
  add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.74), paint("#4f7fd8")), -w * 0.18 + 0.5, -0.36, h / 2 + 0.88).rotation.y = 0.4;
  const crumb = new THREE.IcosahedronGeometry(0.07, 0);
  for (let number = 0; number < 46; number += 1) {
    const bit = add(new THREE.Mesh(crumb, paint("#f4a9bd")), -w * 0.18 + (chanceOf(number, 8) - 0.3) * 4, -0.57, h / 2 + 0.4 + chanceOf(number, 9) * 1.2, {cast: false});
    bit.scale.set(1 + chanceOf(number, 10) * 1.6, 0.7, 0.8);
  }

  // A mug of coffee at the far corner
  const mug = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.88, 2, 32, 1, true), paint("#e8503c", {side: THREE.DoubleSide, roughness: 0.3}));
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.94, 32), paint("#4a2716", {roughness: 0.2}));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.7;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.07, 8, 32), paint("#f6d9c9"));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.15, 10, 24, Math.PI), paint("#e8503c", {roughness: 0.3}));
  handle.rotation.z = -Math.PI / 2;
  handle.position.x = 0.95;
  mug.add(cup, coffee, rim, handle);
  mug.children.forEach((part) => (part.castShadow = true));
  mug.position.set(w / 2 + 1.6, 0.4, -h / 2 + 0.3);
  group.add(mug);

  // The lamp: a foot, two arms and a shade that looks down on the page
  const stand = new THREE.Group();
  const dark = paint("#2f8f6a", {roughness: 0.35, metalness: 0.2});
  const part = (mesh, x, y, z, turn = 0) => {
    mesh.position.set(x, y, z);
    mesh.rotation.z = turn;
    mesh.castShadow = false;
    stand.add(mesh);
    return mesh;
  };
  part(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.35, 32), dark), 0, -0.42, 0);
  part(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 4.6, 8), dark), -0.55, 1.8, 0, 0.24);
  part(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 3.4, 8), dark), 0.2, 4.6, 0, -0.95);
  const shade = part(new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.6, 32, 1, true), paint("#2f8f6a", {side: THREE.DoubleSide, roughness: 0.35})), 1.9, 5.2, 0, 0.5);
  const bulb = part(new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshBasicMaterial({color: "#ffedb8"})), 2.1, 4.7, 0);
  stand.position.set(-w / 2 - 2.6, 0, -h / 2 - 0.6);
  group.add(stand);

  // Everything on the desk is drawn as the page is; the wood and the two boards of the book stay as they are
  const things = [];
  for (const root of [group, writing]) {
    root.traverse((one) => one.isMesh && one !== table && one !== board && one.material.isMeshStandardMaterial && !things.includes(one) && things.push(one));
  }
  for (const thing of things) {
    thing.geometry.computeBoundingSphere();
    if (thing.geometry.boundingSphere.radius < 0.2) thing.material = new THREE.MeshBasicMaterial({color: thing.material.color, toneMapped: false});
    else inkIt(thing, {hull: thing.geometry.parameters?.openEnded !== true || thing.geometry.type === "ConeGeometry"});
  }
  // Flat colours know no lamp, so the evening is painted on them
  const flats = [];
  group.traverse((one) => one.isMesh && one.material.userData?.base && flats.push(one.material));
  const setDim = (dim) => flats.forEach((material) => material.color.copy(material.userData.base).multiplyScalar(1 - dim * 0.65));

  // In a tall frame much bare wood shows round the book: there it is drawn over in coloured chalk
  const chalk = isTall ? [0, 1].map((hand) => {
    const canvas = buildCanvas(1536, 2304);
    const context = canvas.getContext("2d");
    const [wide, long] = [2600, 3900];                          // in the page's pixels
    context.scale(1536 / wide, 2304 / long);
    const bright = ["#ff8a7a", "#8fd8ff", "#ffb3d4", "#b6ef8a", "#ffe27a", "#d3c2ff"];
    const inBook = (x, y) => Math.abs(x - wide / 2) < width / 2 + 110 && Math.abs(y - long / 2) < height / 2 + 110;
    let place = 0;
    for (let row = 0; row * 210 < long; row += 1) {
      for (let column = 0; column * 190 < wide; column += 1) {
        const x = column * 190 + 90 + (row % 2) * 90 + (chanceOf(column, row) - 0.5) * 70;
        const y = row * 210 + 190 + (chanceOf(row, column) - 0.5) * 60;
        if (inBook(x, y - 90)) continue;
        place += 1;
        const colour = bright[place % 6];
        const pen = buildPen(context, {style: "chalk", colour, width: 7, seed: place + hand * 500});
        if (place % 3) drawCrowd(pen, (place * 11) % 48, {ink: "#fff3d6", colours: bright, paper: "#a86b3c"}, {x, y, size: 1.35});
        else if (place % 2) {
          drawNote(pen, x - 30, y - 40, 2, colour, 0.3);
          drawNote(pen, x + 40, y - 80, 1.5, "#fff3d6", -0.3);
        } else {
          pen.line(Array.from({length: 34}, (_, step) => [x + Math.cos(step * 0.5) * step * 2.4, y - 80 + Math.sin(step * 0.5) * step * 2.4]));
          pen.line([[x - 80, y], [x - 40, y - 22], [x, y], [x + 40, y - 22], [x + 80, y]], {colour: "#fff3d6"});
        }
      }
    }
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(wide / 100, long / 100), new THREE.MeshBasicMaterial({map: textureOf(canvas), transparent: true, depthWrite: false, toneMapped: false}));
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.y = -0.6;
    group.add(sheet);
    return sheet;
  }) : [];
  const setChalk = (boil, shown, dim) => chalk.forEach((sheet, hand) => {
    sheet.visible = shown && boil % 2 === hand;
    sheet.material.color.setScalar(1 - dim * 0.65);
  });

  return {group, setCover, setDim, setChalk, chalk, writing, lying, lamp, ambient, bulb, stand, buildPencil, w, h};
}

// A drawing cut out of paper, standing on its lower edge. `draw` paints it on `canvas`; the white rim and the shadow come by themselves
export function buildStandee(parent, {pixels = [640, 640], size = [6, 6], foot = 0.94, rim = "#fffdf6", rimWide = 9} = {}) {
  const ink = buildCanvas(...pixels);
  const canvas = buildCanvas(...pixels);
  const texture = textureOf(canvas);
  const geometry = new THREE.PlaneGeometry(size[0], size[1]);
  geometry.translate(0, size[1] * (foot - 0.5), 0);
  const group = new THREE.Group();
  const front = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({map: texture, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false}));
  front.castShadow = true;
  front.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: texture, alphaTest: 0.5, side: THREE.DoubleSide});
  const back = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({map: texture, alphaTest: 0.5, side: THREE.DoubleSide, color: "#8f7f64"}));
  back.position.set(0.03, -0.01, -0.05);
  group.add(front, back);
  parent.add(group);

  return {
    group,
    paint(draw, rimColour = rim) {
      const inner = ink.getContext("2d");
      inner.setTransform(1, 0, 0, 1, 0, 0);
      inner.clearRect(0, 0, ...pixels);
      draw(inner, pixels);
      const context = canvas.getContext("2d");
      context.globalCompositeOperation = "source-over";
      context.clearRect(0, 0, ...pixels);
      for (let step = 0; step < 12; step += 1) context.drawImage(ink, Math.cos((step / 12) * Math.PI * 2) * rimWide, Math.sin((step / 12) * Math.PI * 2) * rimWide);
      context.globalCompositeOperation = "source-in";
      context.fillStyle = rimColour;
      context.fillRect(0, 0, ...pixels);
      context.globalCompositeOperation = "source-over";
      context.drawImage(ink, 0, 0);
      texture.needsUpdate = true;
    },
  };
}
