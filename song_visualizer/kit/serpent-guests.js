// The one guest of a calm view of `serpent`: moths of glass, a small glowing frog, a paper thin shed skin that drifts by, lotus buds, a white
// heron that stands very still. Each is built around its own middle and `show(t, {beat, share})` moves it.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {mix} from "./song.js";

const MOTHS = 9;
function buildMoths(random) {
  const group = new THREE.Group();
  const wing = new THREE.Shape();
  wing.moveTo(0, 0);
  wing.bezierCurveTo(0.3, 0.9, 1.5, 1.2, 1.55, 0.55);
  wing.bezierCurveTo(1.5, 0.15, 0.9, 0.05, 0.6, -0.1);
  wing.bezierCurveTo(1.0, -0.4, 0.9, -0.95, 0.45, -0.8);
  wing.bezierCurveTo(0.15, -0.6, 0.05, -0.3, 0, 0);
  const shape = new THREE.ShapeGeometry(wing, 10).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({color: 0xbfe8ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending});
  const rim = new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.8});
  const outline = new THREE.BufferGeometry().setFromPoints(wing.getPoints(10).map((point) => new THREE.Vector3(point.x, 0, -point.y)));
  const mothList = Array.from({length: MOTHS}, () => {
    const moth = new THREE.Group();
    const wingList = [1, -1].map((half) => {
      const side = new THREE.Group();
      side.add(new THREE.Mesh(shape, material), new THREE.Line(outline, rim));
      side.scale.x = half;
      moth.add(side);
      return {side, half};
    });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.8, 4, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x9aff70}));
    moth.add(body);
    group.add(moth);
    return {moth, wingList, seed: [random(), random(), random()]};
  });
  group.show = (t, {share}) => {
    for (const {moth, wingList, seed: [a, b, c]} of mothList) {
      moth.position.set(Math.sin(t * (0.3 + a * 0.3) + b * 6) * 5 + (a - 0.5) * 8, Math.sin(t * 0.7 + c * 6) * 1.6 + (b - 0.5) * 6, Math.cos(t * 0.4 + a * 6) * 3);
      moth.rotation.set(0.3, t * 0.4 + c * 6, Math.sin(t + a * 6) * 0.3);
      moth.scale.setScalar(0.55 + c * 0.4);
      const lift = Math.cos(share * Math.PI * 2 * 2 + a) * 0.9;
      for (const {side, half} of wingList) side.rotation.z = lift * half;
    }
  };

  return group;
}

function buildFrog() {
  const group = new THREE.Group();
  const skin = new THREE.MeshPhysicalMaterial({color: 0x0f8a46, roughness: 0.2, clearcoat: 1, emissive: 0x0a5a28});
  const pale = new THREE.MeshPhysicalMaterial({color: 0xbfe070, roughness: 0.3, clearcoat: 1, emissive: 0x3a5a10});
  const ball = (material, x, y, z, wide, high, deep, turn = 0) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), material);
    mesh.position.set(x, y, z);
    mesh.scale.set(wide, high, deep);
    mesh.rotation.z = turn;
    group.add(mesh);
    return mesh;
  };
  ball(skin, 0, 0.75, 0, 1.15, 0.75, 0.85, 0.35);
  ball(skin, 0.85, 1.25, 0, 0.72, 0.5, 0.7, 0.1);
  const throat = ball(pale, 0.95, 0.9, 0, 0.55, 0.4, 0.55);
  for (const half of [-1, 1]) {
    ball(skin, 1.0, 1.65, half * 0.45, 0.3, 0.3, 0.3);
    ball(new THREE.MeshBasicMaterial({color: 0xffc830}), 1.13, 1.7, half * 0.55, 0.19, 0.19, 0.19);
    ball(new THREE.MeshBasicMaterial({color: 0x050505}), 1.29, 1.71, half * 0.6, 0.05, 0.12, 0.08);
    ball(skin, -0.35, 0.5, half * 0.85, 0.85, 0.38, 0.32, 0.5);
    ball(skin, 0.15, 0.18, half * 1.02, 0.8, 0.14, 0.18, -0.1);
    ball(skin, 0.95, 0.5, half * 0.68, 0.16, 0.6, 0.16, 0.25);
    for (let toe = -1; toe <= 1; toe += 1) ball(pale, 1.15 - Math.abs(toe) * 0.1, 0.06, half * 0.75 + toe * 0.24, 0.24, 0.07, 0.07);
  }
  const leaf = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40, 0.3, Math.PI * 2 - 0.3).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({color: 0x10382a, roughness: 0.35, clearcoat: 1, side: THREE.DoubleSide, emissive: 0x031a10}));
  group.add(leaf);
  group.show = (t, {beat, share}) => {
    throat.scale.setScalar(0.45 + Math.sin(share * Math.PI) * 0.18);
    throat.scale.y *= 0.8;
    skin.emissiveIntensity = 0.5 + beat * 1.4;
  };

  return group;
}

// The empty skin of an old moult: a thin, ringed, see-through hose that turns over slowly in the air
function buildOldSkin() {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 30, 140, true);
  const material = new THREE.ShaderMaterial({
    uniforms: {time: {value: 0}},
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float time; varying vec2 vUv; varying vec3 vN, vV;
      void main() {
        vUv = uv;
        float s = uv.y;
        float wide = (0.25 + 0.9 * sin(3.14159 * min(1.0, s * 1.3 + 0.02))) * (1.0 - s * 0.6) * (0.75 + 0.25 * sin(s * 31.0 + uv.x * 12.0 + time));
        vec3 middle = vec3((s - 0.5) * 17.0, sin(s * 9.0 + time * 0.8) * 1.4, cos(s * 6.0 + time * 0.6) * 1.8);
        vec3 out_ = vec3(0.0, position.z, position.x);
        vec4 seen = modelViewMatrix * vec4(middle + out_ * wide, 1.0);
        vN = normalMatrix * out_; vV = -seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN, vV;
      void main() {
        vec2 at = vec2(vUv.y * 80.0, vUv.x * 22.0);
        at.y += mod(floor(at.x), 2.0) * 0.5;
        vec2 q = fract(at) - 0.5;
        float edge = smoothstep(0.55, 0.85, abs(q.x) + abs(q.y));
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
        float torn = step(0.93, fract(sin(dot(floor(at / 3.0), vec2(12.9, 78.2))) * 43758.5));
        vec3 colour = mix(vec3(0.85, 0.82, 0.7), vec3(0.6, 0.85, 1.0), rim);
        gl_FragColor = vec4(colour, (0.07 + edge * 0.3 + rim * 0.5) * (1.0 - torn * 0.9));
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.show = (t) => { material.uniforms.time.value = t; };

  return mesh;
}

function buildLotus(random) {
  const group = new THREE.Group();
  const petal = new THREE.SphereGeometry(1, 16, 12).scale(0.34, 1.25, 0.14).translate(0, 1.15, 0);
  const flesh = new THREE.MeshPhysicalMaterial({color: 0xf0d8e8, roughness: 0.25, clearcoat: 1, emissive: 0x7a1c58});
  const pad = new THREE.MeshPhysicalMaterial({color: 0x123a2a, roughness: 0.35, clearcoat: 1, side: THREE.DoubleSide});
  const budList = Array.from({length: 6}, (_, number) => {
    const bud = new THREE.Group();
    const shapeList = [];
    for (let leaf = 0; leaf < 14; leaf += 1) {
      const inner = leaf >= 7;
      shapeList.push(petal.clone().scale(1, inner ? 1.12 : 0.9, 1).rotateX(inner ? 0.12 : 0.42).rotateY(((leaf % 7) / 7) * Math.PI * 2 + (inner ? 0.45 : 0)));
    }
    bud.add(new THREE.Mesh(mergeGeometries(shapeList), flesh), new THREE.Mesh(new THREE.CircleGeometry(1.9 + random(), 32, 0.4, Math.PI * 2 - 0.4).rotateX(-Math.PI / 2), pad));
    bud.position.set((number - 2.5) * 2.6 + random() * 1.4, 0, Math.sin(number * 2.4) * 3);
    bud.scale.setScalar(0.6 + random() * 0.5);
    group.add(bud);
    return bud;
  });
  group.show = (t, {beat}) => {
    flesh.emissiveIntensity = 0.5 + beat * 1.3;
    budList.forEach((bud, number) => {
      bud.position.y = Math.sin(t * 1.1 + number) * 0.12;
      bud.rotation.y = t * 0.08 + number;
    });
  };

  return group;
}

function buildHeron() {
  const group = new THREE.Group();
  const feather = new THREE.MeshStandardMaterial({color: 0xe8eef2, roughness: 0.6, emissive: 0x20262c});
  const horn = new THREE.MeshStandardMaterial({color: 0xd8a040, roughness: 0.35});
  const leg = new THREE.MeshStandardMaterial({color: 0x3a3a30, roughness: 0.5});
  const add = (geometry, material, x = 0, y = 0, z = 0, turn = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.z = turn;
    group.add(mesh);
    return mesh;
  };
  const tube = (spotList, thick, material) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spotList.map((spot) => new THREE.Vector3(...spot))), 30, thick, 10), material);
  const body = new THREE.LatheGeometry([[0, -2], [0.25, -1.6], [0.7, -0.8], [0.85, 0.1], [0.65, 0.9], [0.3, 1.4], [0, 1.6]].map(([wide, high]) => new THREE.Vector2(wide, high)), 24);
  add(body, feather, -0.2, 4.6, 0, -1.15);
  tube([[0.9, 5.0, 0], [1.6, 5.8, 0], [1.15, 6.7, 0], [1.25, 7.6, 0], [1.75, 7.95, 0]], 0.2, feather);
  add(new THREE.SphereGeometry(0.36, 18, 14).scale(1.35, 1, 0.85), feather, 1.95, 7.98, 0);
  add(new THREE.ConeGeometry(0.15, 1.9, 8), horn, 3.2, 7.86, 0, -Math.PI / 2 - 0.1);
  for (const half of [-1, 1]) {
    add(new THREE.SphereGeometry(0.07, 8, 6), leg, 2.15, 8.06, half * 0.26);
    const wing = add(new THREE.SphereGeometry(1, 24, 16).scale(1.9, 0.62, 0.16), feather, -0.55, 4.6, half * 0.72, 0.28);
    wing.rotation.y = half * 0.08;
  }
  for (let plume = 0; plume < 5; plume += 1) add(new THREE.ConeGeometry(0.16, 1.9, 5), feather, -2.4, 3.9 - plume * 0.12, (plume - 2) * 0.16, 1.9);
  tube([[0, 3.9, 0.25], [0.35, 2.2, 0.25], [0.1, 0, 0.25]], 0.07, leg);
  tube([[-0.3, 3.9, -0.25], [0.2, 2.9, -0.25], [-0.9, 2.3, -0.25], [-0.6, 1.6, -0.25]], 0.07, leg);
  group.show = () => {};

  return group;
}

// Each guest with how far before the lens it stands, how large, and where in the picture (-1 to 1 across and up)
export const GUESTS = {
  moths: {build: buildMoths, far: 13, size: 0.75, across: 0.55, up: 0.3},
  frog: {build: buildFrog, far: 13, size: 1.0, across: -0.55, up: -0.5},
  skin: {build: buildOldSkin, far: 22, size: 0.75, across: -0.2, up: 0.55},
  lotus: {build: buildLotus, far: 20, size: 0.75, across: 0.45, up: -0.55},
  heron: {build: buildHeron, far: 20, size: 0.8, across: -0.62, up: -0.25},
};

export function buildGuests(random) {
  const group = new THREE.Group();
  const guestDict = Object.fromEntries(Object.entries(GUESTS).map(([name, guest]) => {
    const part = guest.build(random);
    part.visible = false;
    group.add(part);
    return [name, part];
  }));
  const way = new THREE.Vector3();
  // `spot` is set once for a view, so the guest stays in the world while the lens moves
  group.show = (t, name, place, state) => {
    for (const [own, part] of Object.entries(guestDict)) part.visible = own === name;
    if (!name) return;
    const part = guestDict[name];
    const guest = GUESTS[name];
    const drift = name === "skin" ? (state.since - 2) * 2 : 0;
    way.copy(place.right).multiplyScalar(drift);
    part.position.copy(place.spot).add(way);
    part.scale.setScalar(guest.size * mix(1, 0.8, place.isTall ? 1 : 0));
    part.rotation.y = place.turn;
    part.show(t, state);
  };
  return group;
}
