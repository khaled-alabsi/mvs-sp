// The storm's funnel: heavy things grown huge, wheeling round the bull until the roar throws them off - wrecking balls, anvils,
// harpoons, anchors, bells and stone columns. A few of the greatest hang close over him and shade him.
import * as THREE from "three";
import {clamp, smooth} from "./song.js";

// Many shapes as one, their faces kept sharp
function join(shapeList) {
  const placeList = [];
  const normalList = [];
  for (const shape of shapeList) {
    const flat = shape.index ? shape.toNonIndexed() : shape;
    placeList.push(...flat.attributes.position.array);
    normalList.push(...flat.attributes.normal.array);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normalList, 3));

  return geometry;
}

function roughen(shape, much) {
  const spots = shape.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const rough = 1 + much * (Math.sin(x * 4.1 + 1) * Math.sin(y * 3.7 + 2) * Math.sin(z * 4.6) + 0.5 * Math.sin(x * 9 + y * 7 + z * 8));
    spots.setXYZ(index, x * rough, y * rough, z * rough);
  }
  shape.computeVertexNormals();

  return shape;
}

// Each weapon about two units from its middle to its end
function buildShapes() {
  const spikes = Array.from({length: 26}, (_, number) => {
    const way = new THREE.Vector3().setFromSphericalCoords(1, Math.acos(1 - (2 * (number + 0.5)) / 26), number * 2.39996);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
    return new THREE.ConeGeometry(0.2, 0.8, 8).applyQuaternion(turn).translate(way.x * 1.75, way.y * 1.75, way.z * 1.75);
  });
  const links = Array.from({length: 6}, (_, number) => new THREE.TorusGeometry(0.28, 0.08, 8, 16).scale(1, 1.45, 1).rotateY(number % 2 ? Math.PI / 2 : 0).translate(0, 1.85 + number * 0.58, 0));
  const ball = join([new THREE.SphereGeometry(1.5, 32, 22), new THREE.TorusGeometry(1.52, 0.11, 8, 48), new THREE.TorusGeometry(1.52, 0.11, 8, 48).rotateX(Math.PI / 2), ...spikes, ...links]);
  const side = new THREE.Shape([[-1.5, 1.6], [0.9, 1.6], [2.5, 1.35], [0.9, 1.05], [0.45, 0.95], [0.3, 0.45], [1.0, 0], [-1.0, 0], [-0.3, 0.45], [-0.55, 1.0], [-1.5, 1.05]].map(([x, y]) => new THREE.Vector2(x, y)));
  const anvil = join([new THREE.ExtrudeGeometry(side, {depth: 0.9, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2}).translate(0, -0.8, -0.45)]);
  const barbs = [0, 1, 2, 3].map((number) => new THREE.ConeGeometry(0.09, 0.9, 6).rotateZ(2.6).translate(0.24, 1.75, 0).rotateY((number * Math.PI) / 2));
  const harpoon = join([new THREE.CylinderGeometry(0.11, 0.11, 4.6, 10), new THREE.ConeGeometry(0.36, 1.3, 4).translate(0, 2.9, 0), ...barbs,
    new THREE.TorusGeometry(0.28, 0.07, 8, 16).translate(0, -2.4, 0)]);
  const drum = join([new THREE.CylinderGeometry(0.95, 1.0, 2.6, 20), new THREE.CylinderGeometry(1.25, 1.25, 0.3, 20).translate(0, 1.45, 0), new THREE.CylinderGeometry(1.3, 1.3, 0.3, 20).translate(0, -1.45, 0),
    ...Array.from({length: 14}, (_, number) => new THREE.CylinderGeometry(0.1, 0.1, 2.6, 6).translate(Math.cos((number / 14) * Math.PI * 2) * 0.96, 0, Math.sin((number / 14) * Math.PI * 2) * 0.96))]);
  // a ship's anchor: ring, stock, shank, two curved arms with broad flukes
  const anchor = join([new THREE.CylinderGeometry(0.17, 0.2, 3.6, 12), new THREE.TorusGeometry(0.42, 0.1, 10, 24).translate(0, 2.2, 0),
    new THREE.CylinderGeometry(0.11, 0.11, 2.3, 10).rotateX(Math.PI / 2).translate(0, 1.45, 0),
    new THREE.TorusGeometry(1.35, 0.17, 10, 36, Math.PI).rotateZ(Math.PI).translate(0, -0.45, 0),
    ...[-1, 1].map((side) => new THREE.ConeGeometry(0.46, 0.85, 3).scale(1, 1, 0.3).rotateZ(side * 0.25).translate(side * 1.35, -0.2, 0))]);
  // a great bell: the flared mouth, the waist, the crown with its loop, two raised bands and the clapper hanging in it
  const wall = [[1.55, -1.5], [1.42, -1.28], [1.12, -0.9], [0.94, -0.2], [0.86, 0.55], [0.7, 0.98], [0.34, 1.18], [0.02, 1.22]].map(([x, y]) => new THREE.Vector2(x, y));
  const inner = [[0.02, 1.0], [0.6, 0.8], [0.74, 0.0], [0.92, -0.85], [1.3, -1.42], [1.55, -1.5]].map(([x, y]) => new THREE.Vector2(x, y));
  const bell = join([new THREE.LatheGeometry(wall, 40), new THREE.LatheGeometry(inner, 40),
    new THREE.TorusGeometry(1.14, 0.06, 8, 48).rotateX(Math.PI / 2).translate(0, -0.88, 0), new THREE.TorusGeometry(0.87, 0.05, 8, 48).rotateX(Math.PI / 2).translate(0, 0.5, 0),
    new THREE.TorusGeometry(0.34, 0.11, 10, 20).translate(0, 1.5, 0), new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8).translate(0, -0.3, 0), new THREE.SphereGeometry(0.27, 16, 12).translate(0, -1.5, 0)]);
  // a stone column: fluted shaft, square base and capital
  const flutes = new THREE.CylinderGeometry(0.62, 0.72, 3.6, 40, 1);
  const sides = flutes.attributes.position;
  for (let index = 0; index < sides.count; index += 1) {
    const [x, z] = [sides.getX(index), sides.getZ(index)];
    const deep = 1 - 0.1 * Math.abs(Math.sin(Math.atan2(z, x) * 10));
    sides.setXYZ(index, x * deep, sides.getY(index), z * deep);
  }
  flutes.computeVertexNormals();
  const column = join([flutes, ...[-1, 1].flatMap((end) => [new THREE.BoxGeometry(1.85, 0.28, 1.85).translate(0, end * 2.2, 0),
    new THREE.TorusGeometry(0.72, 0.14, 10, 40).rotateX(Math.PI / 2).translate(0, end * 1.92, 0)])]);

  return {ball, anvil, harpoon, anchor, bell, column};
}

export function buildCyclone(random) {
  const iron = new THREE.MeshStandardMaterial({color: 0x6a707e, metalness: 0.9, roughness: 0.3});
  const paints = {
    ball: iron,
    anvil: new THREE.MeshStandardMaterial({color: 0x4b4f5c, metalness: 0.92, roughness: 0.36}),
    harpoon: new THREE.MeshStandardMaterial({color: 0x9a6a48, metalness: 0.85, roughness: 0.34}),
    anchor: new THREE.MeshStandardMaterial({color: 0x5a5e68, metalness: 0.9, roughness: 0.34, flatShading: true}),
    bell: new THREE.MeshStandardMaterial({color: 0xb0813a, metalness: 0.95, roughness: 0.27, side: THREE.DoubleSide}),
    column: new THREE.MeshStandardMaterial({color: 0xcfc4b4, roughness: 0.6, flatShading: true}),
  };
  const shapes = buildShapes();
  const kinds = Object.keys(shapes);
  const axis = () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
  const pieceList = Array.from({length: 190}, (_, number) => {
    const kind = kinds[number % kinds.length];
    const far = random() ** 0.7;

    return {kind, radius: 21 + far * 52, start: random() * Math.PI * 2, speed: (1.15 - far * 0.65) * (0.8 + random() * 0.4), high: 0.5 + random() ** 1.3 * 40,
            wait: random() * 1.6, size: 0.9 + random() ** 2.5 * 3.4, tumble: axis(), spin: 0.4 + random() * 1.5};
  });
  // the great ones over him, one of each weapon
  kinds.forEach((kind, number) => {
    pieceList.push({kind, great: true, radius: 12 + (number % 3) * 3.5, start: (number / kinds.length) * Math.PI * 2, speed: 0.34, high: 19 + (number % 2) * 6 + random() * 3,
                    wait: number * 0.22, size: kind === "harpoon" ? 4.6 : 3.2, tumble: axis(), spin: 0.3});
  });
  const group = new THREE.Group();
  const meshes = Object.fromEntries(kinds.map((kind) => {
    const mesh = new THREE.InstancedMesh(shapes[kind], paints[kind], pieceList.filter((piece) => piece.kind === kind).length);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
    return [kind, mesh];
  }));
  for (const kind of kinds) pieceList.filter((piece) => piece.kind === kind).forEach((piece, index) => { piece.index = index; });
  const place = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const spot = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const line = new THREE.Line3();
  const near = new THREE.Vector3();

  // `from`: the storm's first second; `roarAt`: the roar; `eye` and `sight`: the camera and the head it looks at, which stay free
  return {group, show(t, from, roarAt, eye, sight) {
    group.visible = t >= from && t < roarAt + 2.6;
    if (!group.visible) return;
    const thrown = smooth(roarAt, roarAt + 2.4, t);
    line.set(eye, sight);
    for (const piece of pieceList) {
      const up = smooth(from + piece.wait * 0.6, from + piece.wait * 0.6 + 1.6, t);
      const angle = piece.start + piece.speed * ((t - from) + (piece.great ? 0 : 0.07 * (t - from) ** 2));
      const radius = piece.radius + thrown * 130;
      // the great ones come down from the sky to hang over him; the rest rise off the plain
      const high = piece.great ? piece.high + (1 - up) * 60 : -2 + (piece.high + 2) * up;
      spot.set(Math.cos(angle) * radius, high + Math.sin(t * 1.7 + piece.start) * 1.2 + thrown * 30, Math.sin(angle) * radius);
      const size = piece.size * clamp(up * 2) * (1 - thrown * 0.6);
      const isInTheWay = spot.distanceTo(eye) < 8 + size * 3 || spot.distanceTo(line.closestPointToPoint(spot, true, near)) < 3.5 + size * 2.2;
      // a great one keeps its broad side down and only sways
      turn.setFromAxisAngle(piece.tumble, piece.great ? Math.sin(t * 0.8 + piece.start) * 0.5 + (piece.kind === "harpoon" ? 1.3 : 0.2) : t * piece.spin + piece.start);
      place.compose(spot, turn, scale.setScalar(isInTheWay ? 0 : size));
      meshes[piece.kind].setMatrixAt(piece.index, place);
    }
    for (const mesh of Object.values(meshes)) mesh.instanceMatrix.needsUpdate = true;
  }};
}
