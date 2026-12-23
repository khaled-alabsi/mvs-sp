// The things only the loudest parts bring: rows of towers that fold, burst and fall as he charges through them, and the wave of
// his roar. A tower is built floor by floor: a slab, steel columns, windows of glass, some of them lit.
import * as THREE from "three";
import {clamp} from "./song.js";

const HIDE_HEAD = 4.5;         // a piece this near the line from the camera to his head is left out
const THIN_BODY = 10;          // of the flying pieces this near the line to his body, one in three stays
const FLOOR = 2.3;
const PATH_WIDE = 4;           // a tower nearer to his way than this is run through; the others topple

// A pane of glass with its frame and mullions, drawn once; the frame stays dull, the glass is a mirror
function paintPane() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 128, height: 96});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#3a3d44";
  pen.fillRect(0, 0, 128, 96);
  const sky = pen.createLinearGradient(0, 0, 128, 96);
  sky.addColorStop(0, "#f4f8ff");
  sky.addColorStop(0.45, "#8ea6c8");
  sky.addColorStop(0.55, "#d8e4f6");
  sky.addColorStop(1, "#46587c");
  pen.fillStyle = sky;
  for (let column = 0; column < 4; column += 1) pen.fillRect(4 + column * 31, 7, 27, 82);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return texture;
}

// `towerList` holds {x, z, t, seed, high}: a tower `high` units tall that is hit at `t`
export function buildTowers(towerList, random) {
  const group = new THREE.Group();
  const pane = paintPane();
  const paints = {
    slab: new THREE.MeshStandardMaterial({color: 0xbdb4ac, roughness: 0.82, flatShading: true}),
    column: new THREE.MeshStandardMaterial({color: 0x555b68, metalness: 0.9, roughness: 0.32}),
    // the glass gives back light, so the black bull never stands against a dark wall
    glass: new THREE.MeshStandardMaterial({color: 0xffffff, map: pane, emissiveMap: pane, metalness: 0.7, roughness: 0.08, emissive: 0x6a74a8, side: THREE.DoubleSide}),
    lit: new THREE.MeshBasicMaterial({color: new THREE.Color(1.9, 1.15, 0.5), map: pane, side: THREE.DoubleSide}),
  };
  const shapes = {slab: new THREE.BoxGeometry(1, 1, 1), column: new THREE.BoxGeometry(1, 1, 1), glass: new THREE.PlaneGeometry(1, 1), lit: new THREE.PlaneGeometry(1, 1)};
  const pieceList = {slab: [], column: [], glass: [], lit: []};
  const addPiece = (kind, tower, floor, [x, y, z], size, turn = 0) => {
    const pathward = Math.abs(tower.z) < PATH_WIDE;
    const glass = kind === "glass" || kind === "lit";
    pieceList[kind].push({tower, floor, pathward, x, y, z, size, turn, number: pieceList[kind].length,
      // how it flies when the tower bursts: forward and aside, glass furthest, the lower floors first
      speed: [(pathward ? 14 : 2) + random() * (glass ? 34 : 22), -4 + random() * 12 + y * 0.4, (z + (random() - 0.5) * 6) * (1 + random() * 2.5)],
      spin: [random() * 6 - 3, random() * 6 - 3, random() * 6 - 3], late: random() * 0.06 + floor * 0.022, odd: random()});
  };
  for (const tower of towerList) {
    const wide = 4.4 + random() * 3.2;
    const deep = 3.6 + random() * 2.4;
    const floors = Math.ceil(tower.high / FLOOR);
    for (let floor = 0; floor < floors; floor += 1) {
      // it steps in twice on the way up
      const narrow = floor > floors * 0.8 ? 0.6 : floor > floors * 0.55 ? 0.8 : 1;
      const [w, d, y] = [wide * narrow, deep * narrow, floor * FLOOR];
      addPiece("slab", tower, floor, [0, y + 0.14, 0], [w + 0.5, 0.28, d + 0.5]);
      for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, -1], [0, 1]]) addPiece("column", tower, floor, [(x * w) / 2, y + FLOOR / 2, (z * d) / 2], [0.24, FLOOR, 0.24]);
      for (const side of [-1, 1]) {
        for (const half of [-1, 1]) addPiece(random() < 0.34 ? "lit" : "glass", tower, floor, [(half * w) / 4, y + FLOOR / 2 + 0.14, (side * d) / 2], [w / 2 - 0.2, FLOOR - 0.42, 1]);
        addPiece(random() < 0.34 ? "lit" : "glass", tower, floor, [(side * w) / 2, y + FLOOR / 2 + 0.14, 0], [d - 0.25, FLOOR - 0.42, 1], Math.PI / 2);
      }
    }
    // the crane or mast on top
    addPiece("column", tower, floors, [0, floors * FLOOR + 3, 0], [0.3, 6, 0.3]);
    addPiece("column", tower, floors, [1.6, floors * FLOOR + 5.6, 0], [4.6, 0.22, 0.22]);
  }
  const meshes = Object.fromEntries(Object.entries(shapes).map(([kind, shape]) => {
    const mesh = new THREE.InstancedMesh(shape, paints[kind], Math.max(1, pieceList[kind].length));
    const colour = new THREE.Color();
    if (kind !== "lit") {
      const tints = {slab: [0xffffff, 0xd8c8bc, 0xc8ccd4], column: [0xffffff, 0xc89a78, 0x9aa4b8], glass: [0xffffff, 0x9fd0e0, 0xc0b0e8]}[kind];
      pieceList[kind].forEach((piece, index) => mesh.setColorAt(index, colour.set(tints[Math.floor(piece.tower.seed * 3) % 3])));
    }
    mesh.frustumCulled = false;
    mesh.castShadow = kind === "slab";
    mesh.receiveShadow = kind === "slab";
    group.add(mesh);
    return [kind, mesh];
  }));

  const place = new THREE.Object3D();
  const way = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const tilt = new THREE.Quaternion();
  const sideways = new THREE.Vector3(1, 0, 0);
  const readGap = (from, to) => {          // how far `place` is from the line between two points
    way.copy(to).sub(from);
    const share = clamp(spot.copy(place.position).sub(from).dot(way) / way.lengthSq(), 0, 0.96);
    return spot.copy(from).addScaledVector(way, share).distanceTo(place.position);
  };

  // `eye` the camera, `body` and `head` the places of his chest and head, which must stay readable
  return {group, show(t, seen, eye, body, head) {
    group.visible = seen;
    if (!seen) return;
    for (const [kind, list] of Object.entries(pieceList)) {
      list.forEach((piece, index) => {
        const tower = piece.tower;
        const age = t - tower.t - piece.late;
        let gone = 1;
        place.rotation.set(0, piece.turn, 0);
        let [x, y, z] = [tower.x + piece.x, piece.y, tower.z + piece.z];
        // only the towers near him are stood: the far end of the run costs nothing
        if (Math.abs(tower.x - body.x) > 90) gone = 0;
        else if (piece.pathward) {
          if (age > 0) {
            const land = (piece.speed[1] + Math.sqrt(piece.speed[1] ** 2 + 4 * 13 * piece.y)) / 26;
            const flown = Math.min(age, land);
            x += piece.speed[0] * flown;
            y = Math.max(0.3, piece.y + piece.speed[1] * flown - 13 * flown * flown);
            z += piece.speed[2] * flown;
            place.rotation.set(piece.spin[0] * flown, piece.turn + piece.spin[1] * flown, piece.spin[2] * flown);
            gone = clamp(2.1 - age);
          }
        } else if (age > -0.6) {
          // it folds at its foot and falls toward the lens, the upper floors lagging, so that it bends and breaks as it goes
          const since = Math.max(0, age + 0.6);
          const angle = Math.min(1.56, since * since * 0.55);
          const toward = tower.z < 0 ? 1 : -1;
          tilt.setFromAxisAngle(sideways, toward * angle);
          spot.set(0, piece.y, piece.z).applyQuaternion(tilt);
          const broke = Math.max(0, angle - 0.55 - piece.odd * 0.5);
          [y, z] = [Math.max(0.3 + piece.odd * 1.2, spot.y - broke * broke * (piece.odd * 9)), tower.z + spot.z + toward * broke * piece.odd * 6];
          x += broke * (piece.odd - 0.5) * 9;
          place.quaternion.setFromAxisAngle(way.set(0, 1, 0), piece.turn);
          place.quaternion.premultiply(tilt);
          place.rotateX(broke * piece.spin[0] * 0.6);
          place.rotateZ(broke * piece.spin[2] * 0.6);
          gone = clamp(3.4 - age);
        }
        place.position.set(x, y, z);
        let size = gone > 0 ? gone * clamp((place.position.distanceTo(eye) - 9 - Math.max(piece.size[0], piece.size[1]) * 0.8) / 4) : 0;
        if (size > 0 && readGap(eye, head) < HIDE_HEAD) size = 0;
        else if (size > 0 && age > 0 && piece.number % 3 && readGap(eye, body) < THIN_BODY) size = 0;
        else if (size > 0 && !piece.pathward && Math.abs(x - body.x) < 13 && Math.abs(z) < 4 && y < 15) size = 0;      // nothing passes through him
        place.scale.set(piece.size[0] * size, piece.size[1] * size, piece.size[2] * size);
        place.updateMatrix();
        meshes[kind].setMatrixAt(index, place.matrix);
      });
      meshes[kind].instanceMatrix.needsUpdate = true;
    }
  }};
}

// The wave of the roar: a wall of light that runs out over the plain, and a ring high in the air
export function buildWave() {
  const uniforms = {power: {value: 0}, now: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 at, side, look; varying vec2 vUv; void main() { at = position; vUv = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float power, now; varying vec3 at, side, look; varying vec2 vUv;
      void main() {
        float turn = atan(at.z, at.x);
        float streak = 0.55 + 0.45 * sin(turn * 37.0 + sin(turn * 11.0) * 3.0 + now * 9.0) * sin(turn * 19.0 - now * 13.0);
        float high = pow(clamp(1.0 - at.y, 0.0, 1.0), 2.0);
        gl_FragColor = vec4(vec3(1.0, 0.76, 0.4) * power * high * streak, 1.0);
      }`});
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 1, 96, 8, true).translate(0, 0.5, 0), material);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.008, 8, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 1.8, 0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
  const group = new THREE.Group();
  group.add(wall, ring);
  wall.frustumCulled = ring.frustumCulled = false;

  return {group, show(t, age) {
    group.visible = age >= 0 && age < 2.4;
    if (!group.visible) return;
    const reach = 6 + age * 85;
    wall.scale.set(reach, 3.5 + age * 3, reach);
    ring.scale.setScalar(reach * 0.62);
    ring.position.y = 13 + age * 26;
    uniforms.power.value = 0.45 * clamp(1 - age / 1.6) ** 1.5;
    uniforms.now.value = t;
    ring.material.opacity = clamp(1 - age / 1.6);
  }};
}
