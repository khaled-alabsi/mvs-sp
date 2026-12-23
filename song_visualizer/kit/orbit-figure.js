// The girl of `orbit`: a racing space suit (scuffed white and coral shells over dark stitched fabric), a round helmet with one curved
// mirror as its visor, heavy boots, a hoverboard and an electric guitar. Her limbs are one skin each, drawn anew for every pose, so a knee
// or an elbow bends like cloth over a joint and never shows a ball.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// Lengths of her body in metres: a grown woman of 1.72 m in a thick suit
const THIGH = 0.44;
const SHIN = 0.44;
const ANKLE = 0.1;            // from the sole to the ankle
const UPPER_ARM = 0.29;
const FOREARM = 0.27;
const HIP_HALF = 0.105;
const SHOULDER_HALF = 0.185;

function paintCanvas(size, paint) {
  const canvas = Object.assign(document.createElement("canvas"), {width: size, height: size});
  paint(canvas.getContext("2d"), size);
  return canvas;
}

function buildTexture(canvas, {isColour = true, repeat = [1, 1]} = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.anisotropy = 8;
  return texture;
}

// Dark woven cloth with seams and their stitches
function paintFabric(random, base, stitch) {
  return paintCanvas(512, (pen, size) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, size, size);
    for (let line = 0; line < size; line += 4) {
      pen.fillStyle = line % 16 ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.11)";
      pen.fillRect(0, line, size, 1);
      pen.fillRect(line, 0, 1, size);
    }
    for (let number = 0; number < 2600; number += 1) {
      pen.fillStyle = random() < 0.5 ? "rgba(0,0,0,0.12)" : "rgba(200,215,255,0.05)";
      pen.fillRect(random() * size, random() * size, 1 + random() * 7, 1 + random() * 3);
    }
    for (const x of [8, size * 0.27, size * 0.52, size * 0.76]) {
      pen.fillStyle = "rgba(0,0,0,0.45)";
      pen.fillRect(x - 3, 0, 6, size);
      pen.fillStyle = stitch;
      for (let y = 0; y < size; y += 15) for (const off of [-9, 8]) pen.fillRect(x + off, y, 2, 8);
    }
  });
}

// A painted shell that has been used: scratches, grime in the corners, chips down to the grey under the paint
function paintShell(random, base, {stripe = null, chips = 90} = {}) {
  return paintCanvas(512, (pen, size) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, size, size);
    if (stripe) {
      pen.fillStyle = stripe;
      pen.fillRect(size * 0.44, 0, size * 0.09, size);
      pen.fillRect(size * 0.56, 0, size * 0.025, size);
    }
    for (let number = 0; number < 60; number += 1) {
      const [x, y, wide] = [random() * size, random() * size, 20 + random() * 80];
      const soil = pen.createRadialGradient(x, y, 0, x, y, wide);
      soil.addColorStop(0, `rgba(70,55,50,${0.05 + random() * 0.09})`);
      soil.addColorStop(1, "rgba(70,55,50,0)");
      pen.fillStyle = soil;
      pen.fillRect(x - wide, y - wide, wide * 2, wide * 2);
    }
    pen.lineCap = "round";
    for (let number = 0; number < 420; number += 1) {
      const [x, y, turn, long] = [random() * size, random() * size, random() * 0.7 - 0.35 + (number % 3 ? 0 : 1.5), 3 + random() ** 3 * 50];
      pen.strokeStyle = random() < 0.6 ? "rgba(45,35,40,0.3)" : "rgba(255,255,255,0.45)";
      pen.lineWidth = 0.5 + random() * 1.2;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.cos(turn) * long, y + Math.sin(turn) * long);
      pen.stroke();
    }
    for (let number = 0; number < chips; number += 1) {
      const [x, y] = [random() * size, random() * size];
      pen.fillStyle = "rgba(90,88,100,0.75)";
      pen.beginPath();
      for (let corner = 0; corner < 6; corner += 1) {
        const far = 1 + random() ** 3 * 9;
        pen.lineTo(x + Math.cos(corner) * far, y + Math.sin(corner) * far);
      }
      pen.fill();
    }
  });
}

// A surface given by a function of (u, v) with a thickness: the outer face, the inner face and the rim round them
function buildPlate(spot, {across = 18, along = 12, thick = 0.014} = {}) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const outer = [];
  const inner = [];
  const a = V(), b = V(), normal = V();
  for (let row = 0; row <= along; row += 1) for (let column = 0; column <= across; column += 1) {
    const [u, v] = [column / across, row / along];
    const here = spot(u, v, V());
    spot(Math.min(1, u + 0.01), v, a).sub(spot(Math.max(0, u - 0.01), v, b));
    const du = a.clone();
    spot(u, Math.min(1, v + 0.01), a).sub(spot(u, Math.max(0, v - 0.01), b));
    normal.crossVectors(a, du).normalize();
    outer.push(here.clone());
    inner.push(here.clone().addScaledVector(normal, -thick));
  }
  const wide = across + 1;
  const add = (list) => {
    const first = positions.length / 3;
    list.forEach((point, number) => {
      positions.push(point.x, point.y, point.z);
      uvs.push((number % wide) / across, Math.floor(number / wide) / along);
    });
    return first;
  };
  const front = add(outer);
  const back = add(inner);
  for (let row = 0; row < along; row += 1) for (let column = 0; column < across; column += 1) {
    const one = row * wide + column;
    indices.push(front + one, front + one + wide, front + one + 1, front + one + 1, front + one + wide, front + one + wide + 1);
    indices.push(back + one, back + one + 1, back + one + wide, back + one + 1, back + one + wide + 1, back + one + wide);
  }
  // The rim has points of its own, so the edge is a hard one
  const edge = [];
  for (let column = 0; column <= across; column += 1) edge.push(column);
  for (let row = 1; row <= along; row += 1) edge.push(row * wide + across);
  for (let column = across - 1; column >= 0; column -= 1) edge.push(along * wide + column);
  for (let row = along - 1; row >= 0; row -= 1) edge.push(row * wide);
  for (let number = 0; number < edge.length - 1; number += 1) {
    const first = positions.length / 3;
    for (const point of [outer[edge[number]], outer[edge[number + 1]], inner[edge[number]], inner[edge[number + 1]]]) {
      positions.push(point.x, point.y, point.z);
      uvs.push(0.02, 0.02);
    }
    indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// A shell round a limb that hangs down the y axis: from the angle `-half` to `half` about +z, its corners rounded
function buildCuff({top, bottom, radiusTop, radiusBottom, half, deep = 1, bulge = 0.008, turn = 0, round = 0.3}) {
  return buildPlate((u, v, into) => {
    const end = Math.abs(v * 2 - 1);
    const open = half * (1 - round * end ** 4);
    const angle = turn + (u * 2 - 1) * open;
    const radius = mix(radiusTop, radiusBottom, v) + bulge * Math.sin(Math.PI * v) + 0.004 * Math.exp(-(((u - 0.5) * 9) ** 2));
    const low = mix(top, bottom, v) + (v > 0.5 ? 1 : -1) * end ** 6 * Math.abs(u - 0.5) ** 2 * (top - bottom) * -0.5;
    return into.set(Math.sin(angle) * radius, low, Math.cos(angle) * radius * deep);
  });
}

// One skin over a chain of joints. `profile` holds [share of the length, half width, half depth].
function buildLimb(material, profile, {rings = 40, around = 26} = {}) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((rings + 1) * (around + 1) * 3);
  const uvs = new Float32Array((rings + 1) * (around + 1) * 2);
  const indices = [];
  for (let ring = 0; ring < rings; ring += 1) for (let side = 0; side < around; side += 1) {
    const one = ring * (around + 1) + side;
    indices.push(one, one + around + 1, one + 1, one + 1, one + around + 1, one + around + 2);
  }
  for (let ring = 0; ring <= rings; ring += 1) for (let side = 0; side <= around; side += 1) uvs.set([side / around, ring / rings], (ring * (around + 1) + side) * 2);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;

  const spots = Array.from({length: rings + 1}, () => V());
  const tangent = V(), side = V(), front = V(), seen = V();
  const read = (share) => {
    let place = 0;
    while (place < profile.length - 2 && profile[place + 1][0] < share) place += 1;
    const [from, to] = [profile[place], profile[place + 1]];
    const part = smooth(0, 1, (share - from[0]) / (to[0] - from[0]));
    return [mix(from[1], to[1], part), mix(from[2], to[2], part)];
  };
  // `joints` are three points; the bend at the middle one is rounded over `soft` metres. `ahead` says where the front of the limb looks.
  mesh.shape = (first, middle, last, ahead, {soft = 0.1, bend = 0, share = 0.5} = {}) => {
    const one = first.distanceTo(middle);
    const two = middle.distanceTo(last);
    const long = one + two;
    const before = V().lerpVectors(middle, first, soft / one);
    const after = V().lerpVectors(middle, last, soft / two);
    for (let ring = 0; ring <= rings; ring += 1) {
      const way = (ring / rings) * long;
      if (way < one - soft) spots[ring].lerpVectors(first, middle, way / one);
      else if (way > one + soft) spots[ring].lerpVectors(middle, last, (way - one) / two);
      else {
        const part = (way - one + soft) / (soft * 2);
        spots[ring].set(0, 0, 0).addScaledVector(before, (1 - part) ** 2).addScaledVector(middle, 2 * part * (1 - part)).addScaledVector(after, part ** 2);
      }
    }
    front.copy(ahead).normalize();
    for (let ring = 0; ring <= rings; ring += 1) {
      const part = ring / rings;
      tangent.subVectors(spots[Math.min(rings, ring + 1)], spots[Math.max(0, ring - 1)]).normalize();
      front.addScaledVector(tangent, -front.dot(tangent)).normalize();
      side.crossVectors(tangent, front).normalize();
      const [wide, deep] = read(part);
      const near = Math.exp(-(((part - share) * long / 0.11) ** 2));
      for (let number = 0; number <= around; number += 1) {
        const angle = (number / around) * Math.PI * 2;
        // Cloth: folds that gather at the joint the more it bends, and soft creases everywhere
        const fold = Math.sin(part * long * 150 + Math.sin(angle * 2 + part * 9) * 2.2) * near * (0.03 + bend * 0.085)
                   + Math.sin(part * long * 46 + angle * 3) * 0.018 + Math.sin(part * long * 23 - angle * 5 + 2) * 0.02;
        const stretch = 1 + fold;
        seen.copy(spots[ring]).addScaledVector(side, Math.sin(angle) * wide * stretch).addScaledVector(front, Math.cos(angle) * deep * stretch);
        positions.set([seen.x, seen.y, seen.z], (ring * (around + 1) + number) * 3);
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    const normals = geometry.attributes.normal.array;
    for (let ring = 0; ring <= rings; ring += 1) {
      const from = ring * (around + 1) * 3;
      const to = from + around * 3;
      for (let axis = 0; axis < 3; axis += 1) normals[from + axis] = normals[to + axis] = (normals[from + axis] + normals[to + axis]) / 2;
    }
  };

  return mesh;
}

// Where the middle joint of two bones is: from `root` to `end`, bent towards `pole`
function solveLimb(root, end, first, second, pole, joint) {
  const way = V().subVectors(end, root);
  const far = clamp(way.length(), Math.abs(first - second) + 0.01, (first + second) * 0.999);
  way.normalize();
  end.copy(root).addScaledVector(way, far);
  const along = (first * first - second * second + far * far) / (2 * far);
  const out = Math.sqrt(Math.max(0, first * first - along * along));
  const bend = V().copy(pole).addScaledVector(way, -pole.dot(way)).normalize();
  return joint.copy(root).addScaledVector(way, along).addScaledVector(bend, out);
}

// Turns a part so that its -y runs from `from` to `to` and its +z looks towards `ahead`
const basis = new THREE.Matrix4();
function aimPart(part, from, to, ahead) {
  const y = V().subVectors(from, to).normalize();
  const z = V().copy(ahead).addScaledVector(y, -ahead.dot(y)).normalize();
  const x = V().crossVectors(y, z);
  part.position.copy(from);
  part.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
}

const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const one = new THREE.Mesh(geometry, material);
  one.position.set(x, y, z);
  one.castShadow = one.receiveShadow = true;
  return one;
};
const box = (wide, high, deep, round = 0.01) => new RoundedBoxGeometry(wide, high, deep, 3, Math.min(round, wide / 2.1, high / 2.1, deep / 2.1));

function buildMaterials(random) {
  const shell = (map, extra = {}) => new THREE.MeshPhysicalMaterial({map, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide, ...extra});
  const fabric = (base, stitch, repeat) => {
    const canvas = paintFabric(random, base, stitch);
    return new THREE.MeshPhysicalMaterial({map: buildTexture(canvas, {repeat}), bumpMap: buildTexture(canvas, {isColour: false, repeat}), bumpScale: 1.6,
      roughness: 0.82, sheen: 0.6, sheenColor: new THREE.Color(0x7f93c8), sheenRoughness: 0.5});
  };
  return {
    white: shell(buildTexture(paintShell(random, "#e4ded2", {stripe: "#e8543f"}))),
    plain: shell(buildTexture(paintShell(random, "#e4ded2"))),
    coral: shell(buildTexture(paintShell(random, "#ee5a44", {chips: 70}))),
    cloth: fabric("#283050", "rgba(235,150,120,0.75)", [1, 2]),
    bellows: fabric("#1b2036", "rgba(150,165,215,0.5)", [2, 1]),
    rubber: new THREE.MeshStandardMaterial({color: 0x17181f, roughness: 0.75}),
    steel: new THREE.MeshStandardMaterial({color: 0x9aa2b4, metalness: 0.95, roughness: 0.3}),
    gold: new THREE.MeshStandardMaterial({color: 0xd9a755, metalness: 1, roughness: 0.26}),
    mirror: new THREE.MeshPhysicalMaterial({color: 0x8fa8c4, metalness: 1, roughness: 0.03, clearcoat: 1, envMapIntensity: 1.5}),
    light: new THREE.MeshBasicMaterial({color: new THREE.Color(0.35, 1.9, 1.8)}),
    lamp: new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 0.7, 0.35)}),
  };
}

// The round helmet: a shell, one mirror from ear to ear with a rim, ear pods, a chin guard and a ridge
function buildHelmet(paint) {
  const head = new THREE.Group();
  const size = V(0.158, 0.162, 0.172);
  const spot = (turn, tip, far, into) => into.set(Math.sin(tip) * Math.sin(turn) * size.x * far, Math.cos(tip) * size.y * far, Math.sin(tip) * Math.cos(turn) * size.z * far);
  head.add(mesh(new THREE.SphereGeometry(1, 48, 34).scale(size.x, size.y, size.z), paint.white));
  // The visor: its top and bottom lines are curves, high over the brow and low at the cheeks
  const top = (side) => 0.95 + 0.32 * side ** 4;
  const low = (side) => 2.12 - 0.22 * side ** 2 - 0.3 * side ** 6;
  const span = 1.62;
  const visor = buildPlate((u, v, into) => {
    const side = u * 2 - 1;
    return spot(side * span, mix(top(side), low(side), v), 1.035 + 0.03 * Math.sin(Math.PI * v) * (1 - side * side), into);
  }, {across: 40, along: 18, thick: 0.006});
  head.add(mesh(visor, paint.mirror));
  const rimList = [];
  for (let number = 0; number <= 30; number += 1) { const side = number / 15 - 1; rimList.push(spot(side * span, top(side), 1.05, V())); }
  for (let number = 30; number >= 0; number -= 1) { const side = number / 15 - 1; rimList.push(spot(side * span, low(side), 1.05, V())); }
  head.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimList, true, "centripetal"), 140, 0.0085, 8, true), paint.gold));
  head.add(mesh(buildPlate((u, v, into) => spot((u * 2 - 1) * (1.05 - v * 0.35), mix(2.16, 2.5, v), 1.075 + 0.04 * Math.sin(Math.PI * v), into), {across: 24, along: 8, thick: 0.016}), paint.coral));
  for (const x of [-0.028, 0, 0.028]) head.add(mesh(box(0.014, 0.012, 0.018, 0.004), paint.rubber, x, -0.108, 0.146 - Math.abs(x) * 0.3));
  for (const half of [-1, 1]) {
    const pod = new THREE.Group();
    pod.add(mesh(new THREE.CylinderGeometry(0.05, 0.062, 0.035, 28).rotateZ(Math.PI / 2 * -half), paint.coral),
            mesh(new THREE.TorusGeometry(0.036, 0.007, 10, 28).rotateY(Math.PI / 2), paint.steel, half * 0.02),
            mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 18).rotateZ(Math.PI / 2), paint.light, half * 0.02));
    pod.position.set(half * 0.155, -0.012, -0.012);
    head.add(pod);
  }
  const ridge = [];
  for (let number = 0; number <= 24; number += 1) {
    const tip = -0.55 + (number / 24) * 2.7;
    ridge.push(V(0, Math.cos(tip) * size.y * 1.035, -Math.sin(tip) * size.z * 1.035));
  }
  head.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ridge), 60, 0.012, 10), paint.coral));
  head.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 8), paint.steel, -0.12, 0.14, -0.06), mesh(new THREE.SphereGeometry(0.011, 12, 10), paint.lamp, -0.12, 0.195, -0.06));
  head.add(mesh(new THREE.TorusGeometry(0.098, 0.024, 14, 40).rotateX(Math.PI / 2), paint.steel, 0, -0.142, -0.006));
  head.add(mesh(new THREE.TorusGeometry(0.11, 0.012, 10, 40).rotateX(Math.PI / 2), paint.coral, 0, -0.168, -0.006));

  return head;
}

function buildBoot(paint) {
  const boot = new THREE.Group();                                  // its origin is the sole under the ankle, the toe towards +z
  const outline = (wide, back, front) => {
    const shape = new THREE.Shape();
    shape.moveTo(-wide, -back + 0.04);
    shape.quadraticCurveTo(-wide, -back, -wide + 0.04, -back);
    shape.lineTo(wide - 0.04, -back);
    shape.quadraticCurveTo(wide, -back, wide, -back + 0.04);
    shape.lineTo(wide * 1.08, front - 0.07);
    shape.quadraticCurveTo(wide, front, 0, front);
    shape.quadraticCurveTo(-wide, front, -wide * 1.08, front - 0.07);
    return shape;
  };
  const slab = (wide, back, front, high, bevel) => new THREE.ExtrudeGeometry(outline(wide, back, front), {depth: high, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10})
    .rotateX(Math.PI / 2).translate(0, high, 0);
  boot.add(mesh(slab(0.07, 0.085, 0.19, 0.028, 0.008), paint.rubber, 0, 0.006, 0),
           mesh(slab(0.063, 0.078, 0.18, 0.012, 0.004), paint.coral, 0, 0.044, 0),
           mesh(box(0.128, 0.075, 0.23, 0.035), paint.plain, 0, 0.085, 0.04),
           mesh(box(0.134, 0.052, 0.085, 0.024), paint.coral, 0, 0.074, 0.137),
           mesh(new THREE.CylinderGeometry(0.077, 0.072, 0.13, 24), paint.white, 0, 0.158, -0.004),
           mesh(new THREE.TorusGeometry(0.079, 0.016, 10, 28).rotateX(Math.PI / 2), paint.bellows, 0, 0.226, -0.004));
  for (const [high, ahead] of [[0.13, 0.008], [0.185, -0.002]]) {
    boot.add(mesh(new THREE.TorusGeometry(0.079, 0.01, 8, 30).rotateX(Math.PI / 2), paint.rubber, 0, high, ahead - 0.01),
             mesh(box(0.035, 0.025, 0.016, 0.004), paint.steel, 0.025, high, ahead + 0.072));
  }
  for (let number = 0; number < 6; number += 1) boot.add(mesh(box(0.152, 0.012, 0.018, 0.004), paint.rubber, 0, 0.008, -0.065 + number * 0.045));

  return boot;
}

// A glove: a palm, four fingers of two joints that curl by `curl`, and a thumb. The wrist is at the origin, the fingers run down -y
function buildGlove(paint, half) {
  const glove = new THREE.Group();
  const fingerList = [];
  glove.add(mesh(box(0.082, 0.085, 0.044, 0.02), paint.bellows, 0, -0.045, 0), mesh(box(0.078, 0.04, 0.02, 0.008), paint.coral, 0, -0.062, -0.022),
            mesh(new THREE.CylinderGeometry(0.047, 0.042, 0.045, 20), paint.steel, 0, 0.004, 0));
  for (let number = 0; number < 4; number += 1) {
    const root = new THREE.Group();
    root.position.set((number - 1.5) * 0.02, -0.09, 0);
    const tip = new THREE.Group();
    tip.position.y = -0.036;
    root.add(mesh(new THREE.CapsuleGeometry(0.0105, 0.028, 4, 10), paint.cloth, 0, -0.018, 0), tip);
    tip.add(mesh(new THREE.CapsuleGeometry(0.01, 0.022, 4, 10), paint.rubber, 0, -0.016, 0));
    glove.add(root);
    fingerList.push({root, tip, number});
  }
  const thumb = mesh(new THREE.CapsuleGeometry(0.014, 0.038, 4, 10), paint.cloth, -half * 0.048, -0.055, 0.018);
  thumb.rotation.set(-0.5, 0, -half * 0.6);
  glove.add(thumb);
  glove.curl = (amount) => {
    for (const {root, tip, number} of fingerList) {
      root.rotation.x = -amount * (0.75 + number * 0.05);
      tip.rotation.x = -amount * 0.9;
    }
  };

  return glove;
}

// The hoverboard: her feet stand on its top at y = 0; its nose is towards +z
function buildBoard(paint, random) {
  const board = new THREE.Group();
  const outline = new THREE.Shape();
  outline.moveTo(-0.14, -0.62);
  outline.quadraticCurveTo(-0.17, -0.78, 0, -0.79);
  outline.quadraticCurveTo(0.17, -0.78, 0.14, -0.62);
  outline.bezierCurveTo(0.2, -0.3, 0.15, 0.05, 0.19, 0.4);
  outline.bezierCurveTo(0.21, 0.68, 0.08, 0.84, 0, 0.9);
  outline.bezierCurveTo(-0.08, 0.84, -0.21, 0.68, -0.19, 0.4);
  outline.bezierCurveTo(-0.15, 0.05, -0.2, -0.3, -0.14, -0.62);
  const slab = (depth, bevel, scale) => {
    const geometry = new THREE.ExtrudeGeometry(outline, {depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24})
      .rotateX(Math.PI / 2).scale(scale, 1, scale);
    const spots = geometry.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {             // the nose and the tail turn up
      const z = spots.getZ(index);
      spots.setY(index, spots.getY(index) + Math.max(0, z - 0.45) ** 2 * 0.8 + Math.max(0, -z - 0.5) ** 2 * 0.7);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const deck = buildTexture(paintShell(random, "#22263c", {chips: 160}), {repeat: [2.6, 1.1]});
  board.add(mesh(slab(0.034, 0.016, 1), paint.plain, 0, -0.05, 0),
            mesh(slab(0.004, 0.003, 0.88), new THREE.MeshStandardMaterial({map: deck, roughness: 0.9}), 0, -0.022, 0),
            mesh(slab(0.02, 0.008, 1.035), paint.coral, 0, -0.066, 0));
  const glow = new THREE.MeshBasicMaterial({color: new THREE.Color(0.3, 1.6, 1.7)});
  const beam = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: {power: {value: 0.5}, t: {value: 0}},
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float power, t; varying vec2 vUv;
      void main() {
        float ring = 0.55 + 0.45 * sin(vUv.y * 22.0 + t * 24.0);
        gl_FragColor = vec4(vec3(0.25, 0.95, 1.0) * clamp(vUv.y, 0.0, 1.0) * vUv.y * ring * power * 0.55, 1.0);
      }`});
  const beamList = [];
  for (const z of [-0.45, 0.5]) {
    board.add(mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.05, 32), paint.steel, 0, -0.085, z),
              mesh(new THREE.TorusGeometry(0.095, 0.014, 10, 40).rotateX(Math.PI / 2), glow, 0, -0.114, z),
              mesh(new THREE.CircleGeometry(0.06, 32).rotateX(Math.PI / 2), glow, 0, -0.112, z));
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 1, 28, 1, true).translate(0, -0.5, 0), beam);
    jet.position.set(0, -0.11, z);
    board.add(jet);
    beamList.push(jet);
  }
  for (const half of [-1, 1]) board.add(mesh(new THREE.CapsuleGeometry(0.008, 0.55, 4, 8).rotateX(Math.PI / 2), glow, half * 0.172, -0.052, 0.04));
  board.show = (t, power, reach) => {
    beam.uniforms.power.value = power;
    beam.uniforms.t.value = t;
    glow.color.setRGB(0.3, 1.6, 1.7).multiplyScalar(0.45 + power);
    for (const jet of beamList) jet.scale.set(1, Math.max(0.01, reach), 1);
  };

  return board;
}

// The guitar: its origin is the middle of its body, the neck runs along +y, the strings are on +z
function buildGuitar(paint, random) {
  const guitar = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.21);
  shape.bezierCurveTo(0.13, -0.23, 0.2, -0.12, 0.15, -0.035);
  shape.bezierCurveTo(0.11, 0.025, 0.11, 0.045, 0.16, 0.17);
  shape.bezierCurveTo(0.09, 0.16, 0.06, 0.1, 0.035, 0.11);
  shape.lineTo(-0.035, 0.11);
  shape.bezierCurveTo(-0.07, 0.11, -0.085, 0.14, -0.13, 0.12);
  shape.bezierCurveTo(-0.11, 0.05, -0.1, 0.01, -0.15, -0.05);
  shape.bezierCurveTo(-0.2, -0.15, -0.12, -0.23, 0, -0.21);
  const lacquer = paintCanvas(512, (pen, size) => {
    const burst = pen.createRadialGradient(size / 2, size / 2, 30, size / 2, size / 2, size * 0.56);
    burst.addColorStop(0, "#38d3c4");
    burst.addColorStop(0.6, "#12879a");
    burst.addColorStop(1, "#14204a");
    pen.fillStyle = burst;
    pen.fillRect(0, 0, size, size);
    for (let number = 0; number < 140; number += 1) {
      pen.strokeStyle = `rgba(230,240,255,${random() * 0.3})`;
      pen.lineWidth = random() * 1.5;
      const [x, y] = [random() * size, random() * size];
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + random() * 30 - 15, y + random() * 16 - 8);
      pen.stroke();
    }
    // PJ ABSI, scratched into the lacquer with a point, beside the strings
    pen.translate(size * 0.5, size * 0.8);
    pen.rotate(-0.08);
    pen.strokeStyle = "#f6f0dc";
    pen.lineWidth = 6;
    pen.lineCap = "round";
    const letters = [[[0, 60], [0, 0], [26, 4], [28, 26], [0, 32]], [[42, 0], [68, 0], [68, 48], [56, 60], [42, 50]], [], [[100, 60], [115, 0], [132, 60]], [[105, 38], [127, 38]],
      [[146, 0], [146, 60], [168, 56], [172, 40], [146, 30], [167, 22], [166, 4], [146, 0]], [[212, 6], [190, 2], [186, 24], [210, 34], [210, 56], [186, 58]], [[226, 0], [226, 60]]];
    for (const line of letters) {
      pen.beginPath();
      for (const [x, y] of line) pen.lineTo(x - 113 + random() * 3, y - 30 + random() * 3);
      pen.stroke();
    }
  });
  const skin = buildTexture(lacquer, {repeat: [1 / 0.42, 1 / 0.42]});
  skin.offset.set(0.5, 0.53);
  const body = new THREE.ExtrudeGeometry(shape, {depth: 0.042, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 30}).translate(0, 0, -0.021);
  guitar.add(mesh(body, new THREE.MeshPhysicalMaterial({map: skin, roughness: 0.22, clearcoat: 1})),
             mesh(box(0.105, 0.02, 0.012, 0.003), paint.plain, 0, 0.035, 0.038), mesh(box(0.105, 0.02, 0.012, 0.003), paint.plain, 0, -0.03, 0.038),
             mesh(box(0.08, 0.018, 0.018, 0.004), paint.steel, 0, -0.085, 0.04));
  for (const [x, y] of [[0.085, -0.11], [0.115, -0.07]]) guitar.add(mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.018, 18).rotateX(Math.PI / 2), paint.gold, x, y, 0.042));
  const wood = new THREE.MeshPhysicalMaterial({color: 0x7a4a26, roughness: 0.3, clearcoat: 0.8});
  guitar.add(mesh(box(0.052, 0.5, 0.026, 0.01), wood, 0, 0.34, 0.012), mesh(box(0.05, 0.48, 0.008, 0.002), paint.rubber, 0, 0.33, 0.029));
  for (let number = 0; number < 14; number += 1) guitar.add(mesh(box(0.052, 0.004, 0.005, 0.001), paint.steel, 0, 0.56 - (1 - 0.944 ** (number + 1)) * 0.7, 0.034));
  const headShape = new THREE.Shape([[-0.028, 0], [0.028, 0], [0.05, 0.06], [0.06, 0.15], [0.02, 0.17], [-0.035, 0.09]].map(([x, y]) => new THREE.Vector2(x, y)));
  guitar.add(mesh(new THREE.ExtrudeGeometry(headShape, {depth: 0.018, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005}), paint.coral, 0, 0.58, 0));
  for (let number = 0; number < 6; number += 1) {
    guitar.add(mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 0.68, 5), paint.steel, (number - 2.5) * 0.007, 0.255, 0.042),
               mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.026, 10).rotateZ(Math.PI / 2), paint.gold, 0.035 + number * 0.004, 0.6 + number * 0.022, 0.008));
  }

  return guitar;
}

// A ribbon that streams from a point against the way she moves and flutters
function buildRibbon(colour, long) {
  const COUNT = 22;
  const geometry = new THREE.PlaneGeometry(1, 1, 1, COUNT - 1);
  const ribbon = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({color: colour, roughness: 0.55, side: THREE.DoubleSide, emissive: colour, emissiveIntensity: 0.18}));
  ribbon.frustumCulled = false;
  ribbon.castShadow = true;
  const spot = V(), side = V(), step = V();
  ribbon.stream = (root, way, t, flutter, phase) => {
    spot.copy(root);
    side.set(way.z, 0, -way.x);
    if (side.lengthSq() < 0.01) side.set(1, 0, 0);
    side.normalize();
    for (let number = 0; number < COUNT; number += 1) {
      const share = number / (COUNT - 1);
      const wave = Math.sin(t * (7 + flutter * 6) - share * 9 + phase) * share * (0.25 + flutter * 0.35);
      const wide = 0.028 * (1 - share * 0.7);
      for (const half of [0, 1]) geometry.attributes.position.setXYZ(number * 2 + half,
        spot.x + side.x * (half * 2 - 1) * wide, spot.y + (half * 2 - 1) * wide * 0.55 * Math.cos(share * 5 + t * 3 + phase), spot.z + side.z * (half * 2 - 1) * wide);
      step.copy(way).addScaledVector(side, wave).addScaledVector(UP, Math.cos(t * 9 - share * 11 + phase) * share * 0.35).normalize();
      spot.addScaledVector(step, long / COUNT);
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
  };

  return ribbon;
}

// The whole figure. Its origin is the top of the board between her feet, +z the way the board travels, +x to the nose's left.
export function buildSkater(random) {
  const paint = buildMaterials(random);
  const group = new THREE.Group();
  const body = new THREE.Group();                // everything of her, without the board
  group.add(body);
  const board = buildBoard(paint, random);
  group.add(board);

  const legList = [-1, 1].map((half) => {
    const skin = buildLimb(paint.cloth, [[0, 0.098, 0.105], [0.18, 0.096, 0.1], [0.44, 0.068, 0.07], [0.53, 0.068, 0.072], [0.66, 0.082, 0.09], [0.86, 0.064, 0.066], [1, 0.062, 0.064]]);
    const thigh = new THREE.Group();
    thigh.add(mesh(buildCuff({top: -0.06, bottom: -0.34, radiusTop: 0.113, radiusBottom: 0.086, half: 1.05}), half < 0 ? paint.coral : paint.white),
              mesh(box(0.012, 0.16, 0.06, 0.005), paint.rubber, half * 0.103, -0.2, 0), mesh(box(0.014, 0.05, 0.012, 0.003), paint.light, half * 0.11, -0.16, 0));
    const shin = new THREE.Group();
    shin.add(mesh(buildCuff({top: -0.12, bottom: -0.38, radiusTop: 0.102, radiusBottom: 0.082, half: 1.25, bulge: 0.012}), paint.white),
             mesh(buildCuff({top: -0.14, bottom: -0.33, radiusTop: 0.101, radiusBottom: 0.093, half: 0.6, turn: Math.PI, round: 0.5}), paint.rubber),
             mesh(box(0.018, 0.17, 0.012, 0.005), paint.coral, 0, -0.25, 0.111));
    const knee = new THREE.Group();
    knee.add(mesh(new THREE.SphereGeometry(0.082, 30, 18, 0, Math.PI * 2, 0, 1.25).rotateX(Math.PI / 2).scale(0.95, 1.15, 0.62), paint.coral, 0, 0, 0.05),
             mesh(new THREE.TorusGeometry(0.076, 0.008, 8, 34).scale(0.95, 1.15, 1), paint.steel, 0, 0, 0.066),
             mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.162, 12).rotateZ(Math.PI / 2), paint.steel));
    const boot = buildBoot(paint);
    body.add(skin, thigh, shin, knee, boot);
    return {half, skin, thigh, shin, knee, boot, hip: V(), joint: V(), foot: V()};
  });

  const armList = [-1, 1].map((half) => {                       // -1 is her right arm, +1 her left
    const skin = buildLimb(paint.cloth, [[0, 0.076, 0.078], [0.2, 0.066, 0.068], [0.45, 0.05, 0.05], [0.54, 0.052, 0.054], [0.68, 0.058, 0.058], [1, 0.042, 0.042]], {rings: 34, around: 20});
    const pauldron = new THREE.Group();
    pauldron.add(mesh(new THREE.SphereGeometry(0.099, 30, 18, 0, Math.PI * 2, 0, 1.5).scale(1, 0.9, 1.05).rotateZ(-half * 0.55), paint.white, half * 0.008, 0.002, 0),
                 mesh(new THREE.TorusGeometry(0.096, 0.008, 8, 34).rotateX(Math.PI / 2).scale(1, 1, 1.05), paint.coral, half * 0.008, 0, 0));
    pauldron.children[1].rotation.z = -half * 0.55;
    const upper = new THREE.Group();
    upper.add(mesh(buildCuff({top: -0.09, bottom: -0.2, radiusTop: 0.077, radiusBottom: 0.064, half: 1.2, turn: half * 1.5}), paint.coral));
    const fore = new THREE.Group();
    fore.add(mesh(buildCuff({top: -0.07, bottom: -0.245, radiusTop: 0.071, radiusBottom: 0.053, half: 2.3, turn: half * 1.2, bulge: 0.008}), paint.white),
             mesh(box(0.014, 0.06, 0.04, 0.005), paint.rubber, half * 0.076, -0.15, 0), mesh(box(0.016, 0.035, 0.018, 0.004), paint.light, half * 0.08, -0.145, 0));
    const elbow = mesh(new THREE.SphereGeometry(0.05, 20, 14).scale(1, 1, 0.7), paint.rubber);
    const glove = buildGlove(paint, half);
    body.add(skin, pauldron, upper, fore, elbow, glove);
    return {half, skin, pauldron, upper, fore, elbow, glove, shoulder: V(), joint: V(), hand: V()};
  });

  // The torso: a skin from the hips to the neck, a chest shell, a back pack, a belt and a neck ring
  const torso = buildLimb(paint.cloth, [[0, 0.11, 0.09], [0.09, 0.162, 0.118], [0.33, 0.112, 0.092], [0.46, 0.118, 0.096], [0.68, 0.158, 0.122], [0.84, 0.172, 0.104], [0.95, 0.1, 0.076], [1, 0.07, 0.065]], {rings: 40, around: 34});
  body.add(torso);
  const pelvis = new THREE.Group();
  pelvis.add(mesh(new THREE.TorusGeometry(0.127, 0.021, 10, 44).rotateX(Math.PI / 2).scale(1.05, 1, 0.84), paint.rubber, 0, 0.085, 0),
             mesh(box(0.07, 0.05, 0.026, 0.008), paint.gold, 0, 0.085, 0.108),
             mesh(buildCuff({top: 0.055, bottom: -0.055, radiusTop: 0.153, radiusBottom: 0.168, half: 0.85, deep: 0.8, turn: Math.PI / 2 + 0.25, round: 0.5}), paint.white),
             mesh(buildCuff({top: 0.055, bottom: -0.055, radiusTop: 0.153, radiusBottom: 0.168, half: 0.85, deep: 0.8, turn: -Math.PI / 2 - 0.25, round: 0.5}), paint.white),
             mesh(box(0.06, 0.08, 0.05, 0.015), paint.coral, -0.13, 0.05, -0.08), mesh(box(0.06, 0.08, 0.05, 0.015), paint.bellows, 0.13, 0.05, -0.08));
  const chest = new THREE.Group();                // its origin is the middle of the ribs
  const breast = (u, v, into) => {
    const side = u * 2 - 1;
    const angle = side * (1.5 - v * 0.55 - 0.25 * (1 - v) ** 4);
    const wide = mix(0.19, 0.138, smooth(0.2, 1, v)) - 0.008 * (1 - v);
    const deep = 0.132 + 0.022 * Math.sin(Math.PI * clamp(v * 1.1));
    return into.set(Math.sin(angle) * wide, mix(0.125, -0.045, v) - side * side * 0.02, Math.cos(angle) * deep);
  };
  chest.add(mesh(buildPlate(breast, {across: 30, along: 14}), paint.white),
            mesh(buildCuff({top: -0.058, bottom: -0.112, radiusTop: 0.14, radiusBottom: 0.127, half: 1.3, deep: 0.82}), paint.coral),
            mesh(buildCuff({top: -0.12, bottom: -0.16, radiusTop: 0.125, radiusBottom: 0.122, half: 0.9, deep: 0.82}), paint.rubber),
            mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.018, 30).rotateX(Math.PI / 2), paint.gold, 0.058, 0.045, 0.152),
            mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 24).rotateX(Math.PI / 2), paint.light, 0.058, 0.045, 0.163),
            mesh(box(0.062, 0.022, 0.016, 0.004), paint.rubber, -0.058, 0.06, 0.151), mesh(box(0.012, 0.012, 0.01, 0.002), paint.lamp, -0.075, 0.06, 0.161),
            mesh(box(0.014, 0.1, 0.014, 0.004), paint.steel, 0, 0.01, 0.156));
  const pack = new THREE.Group();
  pack.add(mesh(box(0.23, 0.29, 0.11, 0.045), paint.plain), mesh(box(0.14, 0.2, 0.03, 0.012), paint.coral, 0, 0, -0.062));
  for (const half of [-1, 1]) pack.add(mesh(new THREE.CapsuleGeometry(0.036, 0.2, 6, 16), paint.steel, half * 0.135, -0.01, -0.01),
                                       mesh(new THREE.CylinderGeometry(0.026, 0.035, 0.035, 18), paint.rubber, half * 0.135, -0.16, -0.01),
                                       mesh(new THREE.TorusGeometry(0.038, 0.007, 8, 22).rotateX(Math.PI / 2), paint.coral, half * 0.135, 0.06, -0.01));
  for (let number = 0; number < 4; number += 1) pack.add(mesh(box(0.1, 0.008, 0.012, 0.002), paint.rubber, 0, -0.06 + number * 0.022, -0.079));
  pack.position.set(0, 0.02, -0.17);
  chest.add(pack, mesh(new THREE.TorusGeometry(0.096, 0.028, 12, 40).rotateX(Math.PI / 2), paint.bellows, 0, 0.178, 0));
  for (const half of [-1, 1]) chest.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(half * 0.1, 0.1, -0.16), V(half * 0.14, 0.19, -0.05), V(half * 0.11, 0.15, 0.07), V(half * 0.1, 0.08, 0.135)]), 30, 0.014, 8), paint.rubber),
                                        mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(half * 0.08, -0.1, -0.2), V(half * 0.168, -0.12, -0.09), V(half * 0.15, -0.085, 0.035), V(half * 0.085, -0.05, 0.12)]), 36, 0.012, 8), paint.bellows));
  const neck = mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.12, 20), paint.bellows);
  const helmet = buildHelmet(paint);
  body.add(pelvis, chest, neck, helmet);

  const guitar = buildGuitar(paint, random);
  body.add(guitar);
  const ribbonList = [buildRibbon(0xff6a4c, 1.5), buildRibbon(0xf4efe2, 1.15)];
  body.add(...ribbonList);

  const pelvisSpot = V(), chestSpot = V(), neckSpot = V(), ahead = V(), across = V();
  const hipTurn = new THREE.Quaternion(), chestTurn = new THREE.Quaternion(), headTurn = new THREE.Quaternion(), flipTurn = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const backTurn = new THREE.Quaternion(), frontTurn = new THREE.Quaternion();
  const backSpot = V(), frontSpot = V(), middle = V(), pole = V(), wind = V(), root = V();

  // `pose` is one of kit/orbit-poses.js; `way` is the way she moves in her own space, `speed` how fast
  group.show = (t, pose, {way = V(0, 0, 1), speed = 0, power = 0.5, reach = 0.5} = {}) => {
    const lengthSpine = 0.46;
    pelvisSpot.fromArray(pose.hip);
    hipTurn.setFromEuler(euler.set(pose.lean * 0.45, pose.turn, pose.side * 0.5));
    chestTurn.setFromEuler(euler.set(pose.lean, pose.turn + pose.twist, pose.side));
    headTurn.setFromEuler(euler.set(pose.nod, pose.turn + pose.twist + pose.look, pose.side * 0.3));
    const spineUp = V(0, 1, 0).applyQuaternion(chestTurn);
    const hipUp = V(0, 1, 0).applyQuaternion(hipTurn);
    const waist = V().copy(pelvisSpot).addScaledVector(hipUp, lengthSpine * 0.36);
    chestSpot.copy(waist).addScaledVector(spineUp, lengthSpine * 0.54);
    neckSpot.copy(chestSpot).addScaledVector(spineUp, 0.19);

    ahead.set(0, 0, 1).applyQuaternion(chestTurn);
    torso.shape(V().copy(pelvisSpot).addScaledVector(hipUp, -0.1), waist, V().copy(neckSpot).addScaledVector(spineUp, 0.005), ahead, {soft: 0.14, bend: Math.abs(pose.lean), share: 0.34});
    pelvis.position.copy(pelvisSpot);
    pelvis.quaternion.copy(hipTurn);
    chest.position.copy(chestSpot);
    chest.quaternion.copy(chestTurn);
    neck.position.copy(neckSpot).addScaledVector(spineUp, 0.04);
    neck.quaternion.copy(chestTurn);
    helmet.quaternion.copy(headTurn);
    helmet.position.copy(neckSpot).addScaledVector(spineUp, 0.07).add(V(0, 0.13, 0.012).applyQuaternion(headTurn));

    for (const leg of legList) {
      const isLeft = leg.half > 0;
      const spot = isLeft ? pose.footL : pose.footR;
      const footTurn = isLeft ? pose.footTurnL : pose.footTurnR;
      const tip = isLeft ? pose.tipL : pose.tipR;
      leg.hip.set(leg.half * HIP_HALF, -0.02, 0).applyQuaternion(hipTurn).add(pelvisSpot);
      leg.boot.rotation.set(tip, footTurn, 0, "YXZ");
      leg.boot.position.fromArray(spot);
      leg.foot.set(0, ANKLE, 0).applyQuaternion(leg.boot.quaternion).add(leg.boot.position);
      // The knee looks where the toe looks, and a little out
      pole.set(leg.half * 0.22, 0, 1).applyAxisAngle(UP, mix(pose.turn, footTurn, 0.6));
      pole.y += pose.kneeUp;
      solveLimb(leg.hip, leg.foot, THIGH, SHIN, pole, leg.joint);
      const bend = 1 - leg.hip.distanceTo(leg.foot) / (THIGH + SHIN);
      leg.skin.shape(leg.hip, leg.joint, leg.foot, pole, {soft: 0.11, bend: clamp(bend * 2.4), share: 0.5});
      aimPart(leg.thigh, leg.hip, leg.joint, pole);
      aimPart(leg.shin, leg.joint, leg.foot, pole);
      const front = V().set(0, 0, 1).applyQuaternion(leg.thigh.quaternion).add(V(0, 0, 1).applyQuaternion(leg.shin.quaternion)).normalize();
      aimPart(leg.knee, leg.joint, leg.foot, front);
    }

    // The guitar, on her back or held before her
    const front = pose.guitar;
    backSpot.set(-0.02, -0.06, -0.285).applyQuaternion(chestTurn).add(chestSpot);
    backTurn.copy(chestTurn).multiply(flipTurn.setFromEuler(new THREE.Euler(0, Math.PI, 0.62)));
    frontSpot.set(-0.07, -0.27, 0.235).applyQuaternion(chestTurn).add(chestSpot);
    frontTurn.copy(chestTurn).multiply(flipTurn.setFromEuler(new THREE.Euler(-0.12, 0.1, -1.08 - pose.neck)));
    guitar.position.lerpVectors(backSpot, frontSpot, front);
    guitar.position.addScaledVector(across.set(-1, 0, 0).applyQuaternion(chestTurn), Math.sin(Math.PI * front) * 0.55);
    guitar.quaternion.slerpQuaternions(backTurn, frontTurn, front);
    guitar.scale.setScalar(1.08);
    guitar.updateMatrix();

    for (const arm of armList) {
      const isLeft = arm.half > 0;
      arm.shoulder.set(arm.half * SHOULDER_HALF, 0.11, -0.01).applyQuaternion(chestTurn).add(chestSpot);
      arm.hand.fromArray(isLeft ? pose.handL : pose.handR).applyQuaternion(chestTurn).add(chestSpot);
      if (front > 0.001) {                                 // the left hand on the neck, the right one strums over the body
        const hold = isLeft ? V(0.005, 0.3 + pose.fret * 0.14, -0.015) : V(0.05 + pose.strum * 0.035, -0.035 - pose.strum * 0.02, 0.1);
        arm.hand.lerp(hold.applyMatrix4(guitar.matrix), smooth(0.55, 1, front));
      }
      pole.fromArray(isLeft ? pose.elbowL : pose.elbowR).applyQuaternion(chestTurn);
      solveLimb(arm.shoulder, arm.hand, UPPER_ARM, FOREARM + 0.03, pole, arm.joint);
      across.set(0, 0, 1).applyQuaternion(chestTurn);
      const bend = 1 - arm.shoulder.distanceTo(arm.hand) / (UPPER_ARM + FOREARM + 0.03);
      const wrist = V().lerpVectors(arm.joint, arm.hand, FOREARM / arm.joint.distanceTo(arm.hand));
      const root = V().copy(arm.shoulder).add(V(-arm.half * 0.045, 0, 0).applyQuaternion(chestTurn));
      arm.skin.shape(root, arm.joint, wrist, across, {soft: 0.075, bend: clamp(bend * 2.4), share: 0.52});
      aimPart(arm.upper, arm.shoulder, arm.joint, across);
      aimPart(arm.fore, arm.joint, wrist, across);
      arm.pauldron.position.copy(arm.shoulder);
      arm.pauldron.quaternion.copy(chestTurn).slerp(arm.upper.quaternion, 0.45);
      arm.elbow.position.copy(arm.joint).addScaledVector(pole.normalize(), 0.028);
      arm.elbow.quaternion.copy(arm.fore.quaternion);
      aimPart(arm.glove, wrist, arm.hand, across);
      arm.glove.curl(isLeft ? mix(pose.curlL, 1.25, front) : mix(pose.curlR, 0.9, front));
    }

    // The ribbons stream from the pack against her way; standing still they hang
    wind.copy(way).multiplyScalar(-clamp(speed / 9)).add(V(0, -0.75 * (1 - clamp(speed / 7)) * (1 - pose.float), -0.3)).normalize();
    ribbonList.forEach((ribbon, number) => ribbon.stream(root.set((number ? -1 : 1) * 0.11, 0.13, -0.24).applyQuaternion(chestTurn).add(chestSpot), wind, t, clamp(speed / 12), number * 2.4));

    board.position.fromArray(pose.board);
    board.rotation.set(pose.boardPitch, pose.boardYaw, pose.boardRoll, "YXZ");
    board.visible = pose.hasBoard > 0.5;
    board.show(t, power, reach);
    group.updateMatrixWorld(true);
  };
  group.helmet = helmet;
  group.board = board;
  group.body = body;
  group.paint = paint;

  return group;
}
