// Shapes and surfaces the machines and riders of `burnout` are made of: smooth lofted bodies, bent limbs, tubes, and painted or grained materials.
import * as THREE from "three";

// A closed body whose cross sections change along +z. A section is [z, centreY, halfWide, halfHigh, sharpTop, sharpBottom]: sharpness 2 is an
// ellipse, more is boxier, less is a crease along the middle. `dent` may push single points in or out (a ridge, a knee hollow).
export function buildLoft(sectionList, {round = 36, fine = 4, dent = null} = {}) {
  const rowList = [];
  for (let place = 0; place < sectionList.length - 1; place += 1) {
    const four = [-1, 0, 1, 2].map((step) => sectionList[Math.min(sectionList.length - 1, Math.max(0, place + step))]);
    for (let part = 0; part < fine; part += 1) {
      const u = part / fine;
      rowList.push(four[1].map((_, index) => {
        const [a, b, c, d] = four.map((section) => section[index] ?? 2);
        return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3);
      }));
    }
  }
  rowList.push(sectionList.at(-1).slice());

  const spotList = [];
  const uvList = [];
  const indexList = [];
  rowList.forEach(([z, y, wide, high, top = 2, bottom = 2], row) => {
    for (let step = 0; step <= round; step += 1) {
      const turn = (step / round) * Math.PI * 2 - Math.PI / 2;            // the seam lies underneath
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const power = 2 / Math.max(0.6, sin > 0 ? top : bottom);
      let x = Math.sign(cos) * Math.abs(cos) ** power * Math.max(wide, 0.001);
      let up = Math.sign(sin) * Math.abs(sin) ** power * Math.max(high, 0.001);
      if (dent) {
        const push = 1 + dent(row / (rowList.length - 1), turn, z);
        x *= push;
        up *= push;
      }
      spotList.push(x, y + up, z);
      uvList.push(step / round, row / (rowList.length - 1));
    }
  });
  const wide = round + 1;
  for (let row = 0; row < rowList.length - 1; row += 1) for (let step = 0; step < round; step += 1) {
    const at = row * wide + step;
    indexList.push(at, at + 1, at + wide, at + 1, at + wide + 1, at + wide);
  }
  for (const [row, isEnd] of [[0, false], [rowList.length - 1, true]]) {
    const middle = spotList.length / 3;
    spotList.push(0, rowList[row][1], rowList[row][0]);
    uvList.push(0.5, isEnd ? 1 : 0);
    for (let step = 0; step < round; step += 1) {
      const at = row * wide + step;
      indexList.push(middle, isEnd ? at : at + 1, isEnd ? at + 1 : at);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvList, 2));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  joinSeam(geometry, rowList.length, wide);

  return geometry;
}

// The first and the last point of a ring are the same place: give both the same side, or a line is seen there
function joinSeam(geometry, rows, wide) {
  const sideList = geometry.attributes.normal;
  const one = new THREE.Vector3();
  const two = new THREE.Vector3();
  for (let row = 0; row < rows; row += 1) {
    one.fromBufferAttribute(sideList, row * wide);
    two.fromBufferAttribute(sideList, row * wide + wide - 1);
    one.add(two).normalize();
    sideList.setXYZ(row * wide, one.x, one.y, one.z);
    sideList.setXYZ(row * wide + wide - 1, one.x, one.y, one.z);
  }
}

// A limb that bends at a joint, one smooth skin from root to end. `radiusList` gives the thickness at even steps along it, `set` bends it.
export function buildLimb(radiusList, material, {round = 28, steps = 44, soft = 0.22, crease = 0.14} = {}) {
  const spots = new Float32Array((steps + 1) * (round + 1) * 3);
  const uvList = [];
  const indexList = [];
  for (let row = 0; row <= steps; row += 1) for (let step = 0; step <= round; step += 1) uvList.push(step / round, row / steps);
  for (let row = 0; row < steps; row += 1) for (let step = 0; step < round; step += 1) {
    const at = row * (round + 1) + step;
    indexList.push(at, at + 1, at + round + 1, at + 1, at + round + 2, at + round + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvList, 2));
  geometry.setIndex(indexList);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const [spot, ahead, side, over, from, to] = Array.from({length: 6}, () => new THREE.Vector3());
  const path = new THREE.CurvePath();
  const [inner, outer] = [new THREE.Vector3(), new THREE.Vector3()];
  path.add(new THREE.LineCurve3(new THREE.Vector3(), inner));
  path.add(new THREE.QuadraticBezierCurve3(inner, new THREE.Vector3(), outer));
  path.add(new THREE.LineCurve3(outer, new THREE.Vector3()));

  mesh.set = (root, joint, end) => {
    path.curves[0].v1.copy(root);
    inner.lerpVectors(joint, root, soft);
    path.curves[1].v1.copy(joint);
    outer.lerpVectors(joint, end, soft);
    path.curves[2].v2.copy(end);
    path.curves.forEach((curve) => curve.updateArcLengths());
    path.cacheLengths = null;
    const lengthList = path.getCurveLengths();
    const bendAt = (lengthList[0] + lengthList[1]) / 2 / lengthList[2];
    from.copy(joint).sub(root);
    to.copy(end).sub(joint);
    side.crossVectors(from, to).normalize();
    if (side.lengthSq() < 0.5) side.set(1, 0, 0);
    for (let row = 0; row <= steps; row += 1) {
      const share = row / steps;
      path.getPointAt(share, spot);
      path.getTangentAt(share, ahead).normalize();
      side.addScaledVector(ahead, -side.dot(ahead)).normalize();
      over.crossVectors(ahead, side);
      const place = share * (radiusList.length - 1);
      const low = Math.min(radiusList.length - 2, Math.floor(place));
      let radius = THREE.MathUtils.lerp(radiusList[low], radiusList[low + 1], THREE.MathUtils.smoothstep(place - low, 0, 1));
      const near = (share - bendAt) / 0.11;
      const fold = crease * Math.sin(near * 10) * Math.exp(-near * near * 1.6);          // leather folds at the joint
      if (row === 0 || row === steps) radius *= 0.55;
      for (let step = 0; step <= round; step += 1) {
        const turn = (step / round) * Math.PI * 2;
        const at = (row * (round + 1) + step) * 3;
        // The folds are deeper on one side, and two seams run the whole length
        const seam = Math.min(Math.abs(Math.sin((turn - 0.5) / 2)), Math.abs(Math.sin((turn - 3.6) / 2)));
        const wide = radius * (1 + fold * (0.55 + 0.45 * Math.sin(turn * 2 + share * 9))) * (1 - 0.1 * Math.exp(-((seam / 0.07) ** 2)));
        spots[at] = spot.x + (side.x * Math.cos(turn) + over.x * Math.sin(turn)) * wide;
        spots[at + 1] = spot.y + (side.y * Math.cos(turn) + over.y * Math.sin(turn)) * wide;
        spots[at + 2] = spot.z + (side.z * Math.cos(turn) + over.z * Math.sin(turn)) * wide;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
  };

  return mesh;
}

// Where the joint of two bones lies: `bend` says to which side it gives way
export function findJoint(root, end, first, second, bend, into) {
  const way = new THREE.Vector3().subVectors(end, root);
  const far = Math.min(way.length(), (first + second) * 0.999);
  way.normalize();
  const along = (first * first - second * second + far * far) / (2 * far);
  const out = Math.sqrt(Math.max(0, first * first - along * along));
  const side = new THREE.Vector3().copy(bend).addScaledVector(way, -bend.dot(way)).normalize();

  return into.copy(root).addScaledVector(way, along).addScaledVector(side, out);
}

export const vec = (x, y, z) => new THREE.Vector3(x, y, z);

export const buildTube = (pointList, radius, material, {steps = 40, round = 14, taper = null} = {}) => {
  const curve = new THREE.CatmullRomCurve3(pointList.map(([x, y, z]) => vec(x, y, z)), false, "centripetal");
  const geometry = new THREE.TubeGeometry(curve, steps, radius, round, false);
  if (taper) {
    const spots = geometry.attributes.position;
    const spot = new THREE.Vector3();
    for (let row = 0; row <= steps; row += 1) {
      const middle = curve.getPointAt(row / steps);
      const scale = taper(row / steps);
      for (let step = 0; step <= round; step += 1) {
        const at = row * (round + 1) + step;
        spot.fromBufferAttribute(spots, at).sub(middle).multiplyScalar(scale).add(middle);
        spots.setXYZ(at, spot.x, spot.y, spot.z);
      }
    }
  }

  return new THREE.Mesh(geometry, material);
};

// A round bar from one point to another
export function buildRod(from, to, radius, material, {round = 14, endRadius = radius} = {}) {
  const [one, two] = [vec(...from), vec(...to)];
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(endRadius, radius, one.distanceTo(two), round), material);
  mesh.position.lerpVectors(one, two, 0.5);
  mesh.quaternion.setFromUnitVectors(vec(0, 1, 0), two.sub(one).normalize());

  return mesh;
}

// A plate cut to an outline seen from the side ([z, y] points), `thick` from left to right, with bevelled edges
export function buildPlate(pointList, thick, material, {x = 0, bevel = 0.008} = {}) {
  const shape = new THREE.Shape(pointList.map(([z, y]) => new THREE.Vector2(z, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: thick, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2});
  geometry.rotateY(-Math.PI / 2).translate(x + thick / 2, 0, 0);

  return new THREE.Mesh(geometry, material);
}

export function paintCanvas(wide, high, draw, {isColour = true, repeat = null} = {}) {
  const canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high});
  draw(canvas.getContext("2d"), wide, high);
  const texture = new THREE.CanvasTexture(canvas);
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }

  return texture;
}

// Small dents and folds, for leather and rubber
export const buildGrain = (random, {count = 5000, least = 1, most = 3, repeat = [2, 3]} = {}) => paintCanvas(256, 256, (pen) => {
  pen.fillStyle = "#808080";
  pen.fillRect(0, 0, 256, 256);
  for (let number = 0; number < count; number += 1) {
    pen.fillStyle = random() < 0.5 ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.2)";
    pen.beginPath();
    pen.arc(random() * 256, random() * 256, least + random() * (most - least), 0, Math.PI * 2);
    pen.fill();
  }
}, {isColour: false, repeat});

export const shadowAll = (group) => {
  group.traverse((part) => { if (part.isMesh) part.castShadow = part.receiveShadow = true; });
  return group;
};
