// The army nobody sees whole: helmed shapes with spears, pennants and torches that march outside the walls toward the gate, stand in the broken
// gateway, or stand in a row before the glow. No faces: each is a black outline with fire above it. Their torches light the side walls, inside and
// out, and cast their shadows on them as large as giants.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp} from "./song.js";
import {buildFlames} from "./thronefire.js";
import {FAR, NEAR, NOISE, WALL, WINDOW_Z} from "./throne.js";

const SIDE = 70;                 // marchers along each side wall
const FRONT = 46;                // before the gate
const DOOR = 16;                 // in the gateway
const ROW = 28;                  // of those before the gate, who stand in one row inside the hall for the view from the gate
const ROW_Z = -62;

// A long rag: deep folds that are darker in their hollows, a ragged lower edge, a torn end with holes
function buildPennant(random) {
  const [along, down] = [30, 8];
  const rag = new THREE.PlaneGeometry(3.2, 1.6, along, down).translate(1.6, -0.8, 0);
  const cloth = rag.attributes.position;
  const shades = [];
  for (let index = 0; index < cloth.count; index += 1) {
    const x = cloth.getX(index);
    const y = cloth.getY(index);
    const fold = Math.sin(x * 4.6 + y * 1.7);
    const isLow = y < -1.55;
    const isEnd = x > 3.15;
    cloth.setXYZ(index, x - (isEnd ? random() * 0.9 : 0), y * (1 - x * 0.17) - x * 0.16 + Math.sin(x * 2.9) * 0.16 + (isLow ? random() * 0.45 : 0), fold * 0.11 * x);
    const shade = 0.55 + 0.45 * Math.cos(x * 4.6 + y * 1.7);
    shades.push(0.003 + shade * shade * 0.05, 0.001 + shade * 0.004, 0.001 + shade * 0.003);
  }
  rag.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  // holes toward the torn end
  const order = [...rag.index.array];
  const kept = [];
  for (let first = 0; first < order.length; first += 3) {
    const triangle = order.slice(first, first + 3);
    if (cloth.getX(triangle[0]) < 1.9 || random() > 0.14) kept.push(...triangle);
  }
  rag.setIndex(kept);

  return rag;
}

// Firelight on a side wall with the shadows of those who pass, far larger than they are; the windows are left out
function buildFireWall() {
  const long = NEAR - FAR;
  const holes = WINDOW_Z.map((z) => `step(abs(spot.z - (${z.toFixed(1)})), 4.9)`).join(" + ");
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {travel: {value: 0}, clock: {value: 0}, beat: {value: 0}, strength: {value: 0}},
    vertexShader: "varying vec3 spot; void main() { vec4 world = modelMatrix * vec4(position, 1.0); spot = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float travel, clock, beat, strength; varying vec3 spot; ${NOISE}
      // one giant shadow: a round brimmed helm on broad shoulders, a ragged cloak, a spear; never a pointed head
      float giant(vec2 at, float top) {
        float head = smoothstep(1.15, 0.95, length((at - vec2(0.0, top)) * vec2(1.0, 1.1))) * step(top - 0.2, at.y);
        head = max(head, smoothstep(1.0, 0.85, length(vec2(at.x / 1.7, (at.y - top) * 3.0))));
        head = max(head, step(abs(at.x), 0.6) * step(top - 1.6, at.y) * step(at.y, top));
        head = max(head, smoothstep(1.05, 0.88, length(vec2(at.x / 2.5, (at.y - top + 2.6) / 1.4))));
        float wide = mix(2.6, 1.6, clamp(at.y / max(top - 2.6, 1.0), 0.0, 1.0)) + (thSoft(vec2(at.y * 1.3, at.x)) - 0.5) * 0.7;
        float cloak = smoothstep(0.25, 0.0, abs(at.x) - wide) * step(at.y, top - 2.4);
        float lean = at.x - 2.5 - (at.y - 14.0) * 0.08;
        float spear = smoothstep(0.24, 0.14, abs(lean)) * step(at.y, top + 8.0) + smoothstep(0.12, 0.0, abs(lean) - max(0.0, top + 10.0 - at.y) * 0.3) * step(top + 8.0, at.y);
        return max(max(head, cloak), spear);
      }
      void main() {
        if (${holes} > 0.5 && spot.y > 9.0 && spot.y < 41.0) discard;
        float along = spot.z + travel * sign(spot.x) * 1.4;
        float shadow = 0.0;
        for (int step_ = -1; step_ <= 1; step_++) {
          float cell = floor(along / 6.4) + float(step_);
          float one = thChance(vec2(cell, sign(spot.x) + 3.0));
          vec2 at = vec2(along - (cell + 0.5) * 6.4, spot.y - abs(sin(travel * 2.1 + one * 6.0)) * 0.7);
          shadow = max(shadow, giant(at, 11.0 + one * 10.0));
        }
        float flicker = 0.6 + 0.8 * thCloud(vec2(spot.z * 0.12 + clock * 1.7, clock * 2.3));
        float low = exp(-max(spot.y - 3.0, 0.0) / 17.0);
        vec3 fire = vec3(1.0, 0.34, 0.045) * low * flicker * (0.3 + beat * 0.5);
        gl_FragColor = vec4(fire * (1.0 - shadow * 0.94) * strength, 1.0);
      }`});
  const group = new THREE.Group();
  for (const [far, facing] of [[WALL - 0.55, "in"], [WALL + 1.72, "out"]]) {
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(long, 36).translate(0, 18, 0), material);
      wall.position.set(side * far, 0, (NEAR + FAR) / 2);
      wall.rotation.y = Math.PI / 2;
      wall.userData.facing = facing;
      group.add(wall);
    }
  }

  return {group, uniforms: material.uniforms};
}

export function buildArmy(random) {
  // cloth and iron give back nothing, so each shape stands black against the lit stone
  const dark = new THREE.MeshBasicMaterial({color: 0x050203});
  // armoured soldiers: a ragged cloak, round plates on the shoulders and a shield on the back; a knight's barrel helm, flat on top, with a low comb
  // (never a pointed head: a dark robe, a point and a torch can be read as a real hate group)
  const hang = new THREE.LatheGeometry([[1.3, 0], [0.92, 1.2], [0.72, 2.3], [0.9, 3.1], [1.02, 3.45], [0.55, 3.8], [0.2, 4.0]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const spots = hang.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const turn = Math.atan2(spots.getX(index), spots.getZ(index));
    const y = spots.getY(index);
    const fold = 1 + Math.sin(turn * 9 + y) * 0.17 * clamp(1 - y / 3);
    spots.setXYZ(index, spots.getX(index) * fold, y + (y < 0.1 ? Math.abs(Math.sin(turn * 7)) * 0.7 : 0), spots.getZ(index) * fold * 0.62);
  }
  hang.computeVertexNormals();
  const cloak = mergeGeometries([hang, ...[-1, 1].flatMap((side) => [0, 1].map((plate) => new THREE.SphereGeometry(0.52 - plate * 0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    .scale(1.1, 0.75, 0.9).rotateZ(-side * (0.45 + plate * 0.4)).translate(side * (0.92 + plate * 0.2), 3.35 - plate * 0.3, 0)))]);
  const helm = mergeGeometries([new THREE.CylinderGeometry(0.34, 0.42, 0.5, 16).translate(0, 4.02, 0), new THREE.SphereGeometry(0.52, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 4.22, 0),
                                new THREE.CylinderGeometry(0.62, 0.76, 0.14, 24).translate(0, 4.22, 0),
                                new THREE.SphereGeometry(0.56, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.14, 1.12, 1).translate(0, 4.22, 0),
                                new THREE.CylinderGeometry(0.8, 0.8, 0.12, 8).rotateX(Math.PI / 2).translate(-0.15, 2.5, 0.68),
                                new THREE.ConeGeometry(0.2, 0.4, 8).rotateX(Math.PI / 2).translate(-0.15, 2.5, 0.9)]).toNonIndexed();
  const spear = mergeGeometries([new THREE.CylinderGeometry(0.07, 0.07, 8.4, 6).translate(1.05, 4.2, 0.2), new THREE.ConeGeometry(0.22, 1.1, 4).scale(1, 1, 0.3).translate(1.05, 8.9, 0.2)]);
  const count = SIDE * 2 + FRONT + DOOR;
  const meshList = [cloak, helm, spear].map((shape) => {
    const mesh = new THREE.InstancedMesh(shape, dark, count);
    mesh.frustumCulled = false;
    return mesh;
  });
  const pennant = new THREE.InstancedMesh(buildPennant(random), new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}), count);
  pennant.frustumCulled = false;
  const flames = buildFlames(count);
  const stick = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.08, 2.2, 6), dark, count);
  stick.frustumCulled = false;
  const fireWall = buildFireWall();

  const list = Array.from({length: count}, (_, index) => {
    const base = {one: random(), two: random(), torch: random() < 0.42, flag: random() < 0.16, size: 0.92 + random() * 0.55};
    if (index < SIDE * 2) return {...base, kind: "side", side: index % 2 ? 1 : -1, x: WALL + 3.5 + (Math.floor(index / 2) % 3) * 3.2 + random(), z: random() * (NEAR - FAR)};
    if (index < SIDE * 2 + FRONT) {
      const place = index - SIDE * 2;
      const side = place % 2 ? 1 : -1;
      return {...base, kind: "front", place, side, x: side * (4.5 + (Math.floor(place / 2) % 5) * 3.1 + random()), z: FAR - 7 - Math.floor(place / 10) * 4.4 - random() * 2};
    }
    const place = index - SIDE * 2 - FRONT;
    return {...base, kind: "door", torch: place % 3 === 0, size: 1.15 + random() * 0.25, x: -7.5 + (place % 8) * 2.15 + random() * 0.6, z: FAR - 0.5 - Math.floor(place / 8) * 0.6};
  });
  const figures = new THREE.Group();
  figures.add(...meshList, pennant, stick, flames);
  // the ground they march on, outside, red from their fire
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 230).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x2a0d06}));
  ground.position.set(0, -0.3, -50);
  figures.add(ground);
  const group = new THREE.Group();
  group.add(figures, fireWall.group);
  const place = new THREE.Object3D();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  return {group,
    // `travel`: how far they have marched; `step`: share of the beat now, on which they rise and fall; `where`: "out" all who are outside,
    // "door" only those in the gateway, "row" the row inside the hall, "" none; `fire`: how strongly their torches light the walls
    show({t, travel, step, where, beat, fire}) {
      figures.visible = Boolean(where);
      fireWall.group.visible = fire > 0.01;
      fireWall.uniforms.travel.value = travel;
      fireWall.uniforms.clock.value = t;
      fireWall.uniforms.beat.value = beat;
      fireWall.uniforms.strength.value = fire;
      for (const wall of fireWall.group.children) wall.visible = (wall.userData.facing === "out") === (where === "out");
      if (!where) return;
      ground.visible = where === "out";
      ground.material.color.setHex(0x2a0d06).multiplyScalar(1.3 + beat * 1.5);
      const long = NEAR - FAR + 12;
      list.forEach((man, index) => {
        const inRow = man.kind === "front" && man.place < ROW;
        const isShown = where === "out" ? man.kind !== "door" : where === "row" ? inRow : man.kind === "door";
        if (!isShown) {
          for (const mesh of [...meshList, pennant, stick]) mesh.setMatrixAt(index, hidden);
          flames.set(index, 0, 0, 0, 0, 0, 0);
          return;
        }
        let x = man.kind === "side" ? man.side * man.x : man.x;
        let z = man.kind === "side" ? NEAR - ((man.z + travel) % long) : man.z;
        let turn = man.kind === "side" ? Math.PI : (man.one - 0.5) * 0.5;
        const isTorch = where === "row" ? man.place % 3 === 1 : man.torch;
        if (where === "row") {
          x = (man.place - (ROW - 1) / 2) * 1.25 + (man.one - 0.5) * 0.7;
          z = ROW_Z + (man.two - 0.5) * 2.6;
        }
        const bob = Math.abs(Math.sin((step + (man.one > 0.5 ? 0.06 : 0)) * Math.PI)) * 0.35;
        place.position.set(x, bob, z);
        place.rotation.set(man.kind === "side" ? -0.08 : 0, turn, (man.two - 0.5) * 0.09);
        place.scale.setScalar(man.size);
        place.updateMatrix();
        for (const mesh of meshList) mesh.setMatrixAt(index, place.matrix);
        if (man.flag) {
          place.position.set(x + (man.kind === "side" ? -1.05 : 1.05) * man.size, 8.3 * man.size + bob, z - 0.2);
          place.rotation.set(0, Math.PI / 2 + Math.sin(t * 5 + man.one * 9) * 0.35, Math.sin(t * 6.3 + man.two * 9) * 0.06 - beat * 0.12);
          place.updateMatrix();
          pennant.setMatrixAt(index, place.matrix);
        } else pennant.setMatrixAt(index, hidden);
        if (!isTorch) {
          stick.setMatrixAt(index, hidden);
          flames.set(index, 0, 0, 0, 0, 0, 0);
          return;
        }
        const tx = x - 1.25 * man.size;
        place.position.set(tx, 4.5 * man.size + bob, z);
        place.rotation.set(0, 0, 0.12);
        place.updateMatrix();
        stick.setMatrixAt(index, place.matrix);
        const high = (2.4 + man.one * 1.8) * (1 + beat * 0.6);
        flames.set(index, tx - 0.1, 4.5 * man.size + bob + 1.1 * man.size, z, (1.6 + man.two) * (1 + beat * 0.25), high, 1);
      });
      for (const mesh of [...meshList, pennant, stick]) mesh.instanceMatrix.needsUpdate = true;
      flames.finish(t);
    },
  };
}
