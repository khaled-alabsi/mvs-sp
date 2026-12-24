// What the three extreme events bring: great figures of glass that step out of their signs and run beside the panther, splinters and banners of free
// gas, and close tall pylons up into a thunder cloud.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildGlassMaterial, buildTube, drawingTubes, mergeTubes, TINTS} from "./neonwire-glass.js";
import {buildPanther} from "./neonwire-panther.js";

// A bird, a wave, dice, a wheel and a guitar of glowing glass, each as large as the panther, in the order they join it
export function buildFigures() {
  const group = new THREE.Group();
  const figures = [["bird", 12, TINTS.pink, TINTS.ice], ["waves", 12, 0x10e8d0, TINTS.blue], ["dice", 9, TINTS.green, 0xe4ecff], ["wheel", 10, TINTS.amber, TINTS.red], ["guitar", 12.5, 0xffd840, TINTS.pink]]
    .map(([kind, size, a, b]) => {
      const material = buildGlassMaterial();
      const mesh = new THREE.Mesh(mergeTubes(drawingTubes(kind, size, a, b, {radius: 0.27})), material);
      mesh.frustumCulled = false;
      group.add(mesh);
      return {kind, size, mesh, material};
    });
  return {group, figures};
}

const splinter = () => {
  const shape = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, -0.12, 0, 0.55, 0.02, 0.06, -0.1, 0.22, -0.05]), 3));
  shape.computeVertexNormals();
  return shape;
};

// Splinters that rise from the signs in slow time, each with light in it, and `lens` ones that hang close before the eye
export function buildShards(signs, random, origin) {
  const PER = 26, LENS = 110;
  const mesh = new THREE.InstancedMesh(splinter(), new THREE.MeshBasicMaterial({side: THREE.DoubleSide}), signs.length * PER);
  const list = [];
  const colour = new THREE.Color();
  signs.forEach((sign, number) => {
    for (let n = 0; n < PER; n += 1) {
      list.push({sign, from: sign.position.clone().add(new THREE.Vector3((random() - 0.5) * sign.size, (random() - 0.5) * sign.size, (random() - 0.5) * sign.size * 0.4)),
        way: new THREE.Vector3((random() - 0.5) * 11, 3 + random() * 13, (random() - 0.5) * 11)      // and on the way the wave goes
          .add(sign.position.clone().sub(origin).setY(0).setLength(12)), spin:random() * 7, size: (0.3 + random() ** 2 * 1.4) * (0.6 + sign.size / 25)});
      mesh.setColorAt(number * PER + n, colour.set(random() < 0.3 ? 0xe8f4ff : sign.tints[n % 2]).multiplyScalar(1.6 + random()));
    }
  });
  // close to the eye: in its own frame, z toward the eye; kept off the middle so that the panther stays clear
  const lens = new THREE.InstancedMesh(splinter(), new THREE.MeshBasicMaterial({side: THREE.DoubleSide}), LENS);
  const close = Array.from({length: LENS}, (_, n) => {
    let x = 0, y = 0;
    do { x = random() * 2 - 1; y = random() * 2 - 1; } while (x * x + y * y < 0.3);
    lens.setColorAt(n, colour.set([0xe8f4ff, 0xff3ca8, 0x6fd0ff, 0xffd840, 0x9a50ff][n % 5]).multiplyScalar(1.3 + random()));
    return {x, y, far: 3 + random() * 9, spin: random() * 7, size: 0.08 + random() ** 3 * 0.55, rise: 0.05 + random() * 0.12};
  });
  mesh.frustumCulled = lens.frustumCulled = false;
  const place = new THREE.Object3D();
  return {mesh, lens, show(t, crackAt, camera, halfHigh, aspect) {
    list.forEach((one, n) => {
      const age = (t - crackAt(one.sign)) * 0.55;
      if (age < 0) { place.scale.setScalar(0); } else {
        place.position.copy(one.from).addScaledVector(one.way, age);
        place.position.y -= age * age * 0.55;
        place.rotation.set(age * 1.3 + one.spin, age * 0.9 + one.spin * 2, one.spin);
        place.scale.setScalar(one.size);
      }
      place.updateMatrix();
      mesh.setMatrixAt(n, place.matrix);
    });
    close.forEach((one, n) => {
      const high = halfHigh * one.far, y = ((one.y + t * one.rise + 1) % 2) - 1;
      place.position.set(one.x * high * aspect, y * high * 1.1, -one.far).applyMatrix4(camera.matrixWorld);
      place.rotation.set(t * 0.7 + one.spin, t * 0.5 + one.spin * 2, one.spin);
      place.scale.setScalar(one.size);
      place.updateMatrix();
      lens.setMatrixAt(n, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = lens.instanceMatrix.needsUpdate = true;
  }};
}

// The free gas: curtains of coloured light a mile high
export function buildBanners(random) {
  const uniforms = {time: {value: 0}, grow: {value: 0}, power: {value: 0}};
  const group = new THREE.Group();
  const tints = [TINTS.red, TINTS.blue, TINTS.green, TINTS.pink, TINTS.violet, TINTS.amber, TINTS.ice];
  for (let n = 0; n < 40; n += 1) {
    const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: {...uniforms, tint: {value: new THREE.Color(tints[n % tints.length])}, seed: {value: random() * 20}},
      vertexShader: `uniform float time, grow, seed; varying vec2 vUv;
        void main() { vUv = uv; vec3 p = position; p.y *= grow;
          p.x += sin(uv.y * 9.0 + time * 1.4 + seed) * 7.0 * uv.y + sin(uv.y * 23.0 - time * 2.3 + seed * 2.0) * 1.6;
          p.z += cos(uv.y * 7.0 + time + seed) * 6.0 * uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform vec3 tint; uniform float time, power, seed; varying vec2 vUv;
        void main() {
          float thread = 0.5 + 0.5 * sin(vUv.x * 27.0 + sin(vUv.y * 31.0 - time * 3.0 + seed) * 2.5);
          float edge = pow(max(sin(3.14159 * vUv.x), 0.0), 2.0);
          float run = 0.55 + 0.45 * sin(vUv.y * 40.0 - time * 9.0 + seed * 3.0);
          gl_FragColor = vec4(tint * edge * (0.1 + 0.9 * thread * thread * thread) * run * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.55, vUv.y) * power, 1.0);
        }`});
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(9 + random() * 12, 190, 8, 80).translate(0, 95, 0), material);
    const angle = n / 40 * Math.PI * 2 + random() * 0.15, radius = n % 2 ? 30 + random() * 18 : 100 + random() * 50;
    banner.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    banner.rotation.y = -angle + Math.PI / 2 + (random() - 0.5);
    banner.frustumCulled = false;
    group.add(banner);
  }
  return {group, uniforms};
}

function softTexture(random) {
  const soft = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const pen = soft.getContext("2d");
  for (let n = 0; n < 60; n += 1) {
    const [x, y, r] = [34 + random() * 60, 34 + random() * 60, 10 + random() * 24];
    const fill = pen.createRadialGradient(x, y, 0, x, y, r);
    fill.addColorStop(0, "rgba(255,255,255,0.16)");
    fill.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(soft);
}

// Four pylons close together and tall, a leap apart, and past them a thunder cloud with the panther's running shape of light in it. In its own frame:
// x along the climb, y up, the eye on +z; the scene places and turns it
export function buildRidge(random) {
  const group = new THREE.Group();
  const tops = [[0, 34], [17, 46], [34, 58], [51, 70]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  const iron = [], lights = [];
  const beam = (from, to, thick) => {
    const way = to.clone().sub(from), leg = new THREE.CylinderGeometry(thick, thick, way.length(), 6);
    leg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
    iron.push(leg.translate(...from.clone().lerp(to, 0.5).toArray()));
  };
  for (const top of tops) {
    const corner = (share, dx, dz) => new THREE.Vector3(top.x + dx * (4.6 - 3 * share), (top.y - 0.3) * share, dz * (4.6 - 3 * share));
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) beam(corner(0, dx, dz), corner(1, dx, dz), 0.22);
    for (let n = 0; n < 6; n += 1) {
      const low = n / 6, high = (n + 1) / 6;
      for (const side of [-1, 1]) {
        beam(corner(low, -1, side), corner(high, 1, side), 0.09);
        beam(corner(low, side, 1), corner(high, side, -1), 0.09);
        beam(corner(high, -1, side), corner(high, 1, side), 0.1);
      }
    }
    iron.push(new THREE.BoxGeometry(4.2, 0.4, 3.4).translate(top.x, top.y - 0.2, 0));
    // a violet tube up every leg and round the top, so that the tower reads against the night
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lights.push(buildTube([corner(0, dx * 1.04, dz * 1.04), corner(1, dx * 1.04, dz * 1.04)], 0.11, 0x9a50ff, {detail: 0.4}));
    lights.push(buildTube([[top.x - 2.2, top.y - 0.2, 1.75], [top.x + 2.2, top.y - 0.2, 1.75]], 0.13, 0xe4ecff, {detail: 0.4}));
  }
  const glass = buildGlassMaterial();
  glass.uniforms.power.value = 0.8;
  group.add(new THREE.Mesh(mergeTubes(lights), glass));
  group.add(new THREE.Mesh(mergeGeometries(iron), new THREE.MeshStandardMaterial({color: 0x515a70, roughness: 0.35, metalness: 0.8, emissive: 0x141024})));

  // sparks that the claws strike from the iron
  const SPARKS = 90;
  const sparks = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKS * 6), 3)),
    new THREE.LineBasicMaterial({color: new THREE.Color(8, 4.5, 1.5)}));
  sparks.frustumCulled = false;
  group.add(sparks);
  const flights = Array.from({length: SPARKS}, () => ({way: new THREE.Vector3((random() - 0.5) * 22, random() * 13, (random() - 0.5) * 14), life: 0.25 + random() * 0.55, x: (random() - 0.5) * 6}));
  const spark = (from, age) => {
    const list = sparks.geometry.attributes.position;
    flights.forEach((one, n) => {
      const on = age >= 0 && age < one.life;
      for (const [end, back] of [[0, 0], [1, 0.07]]) {
        const a = Math.max(0, age - back);
        if (on) list.setXYZ(n * 2 + end, from.x + one.x + one.way.x * a, from.y + one.way.y * a - 20 * a * a, from.z + one.way.z * a);
        else list.setXYZ(n * 2 + end, 0, -100, 0);
      }
    });
    list.needsUpdate = true;
  };

  const map = softTexture(random);
  const centre = new THREE.Vector3(80, 190, -10);             // high over every sign, so that nothing stands before the shape in it
  const puffs = Array.from({length: 190}, (_, n) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map, color: 0x1c2440, transparent: true, depthWrite: false, opacity: 0.85}));
    const at = new THREE.Vector3((random() - 0.5) * 2, (random() - 0.5) * 2, (random() - 0.5) * 2);
    sprite.position.copy(centre).add(at.clone().multiply(new THREE.Vector3(52, 30, 24)));
    if (n % 4) sprite.position.z -= 30;                       // most of it behind the shape, a few wisps before it
    sprite.scale.setScalar(n % 4 ? 20 + random() * 24 : 12 + random() * 14);
    sprite.renderOrder = n % 4 ? 2 : 4;
    group.add(sprite);
    return {sprite, inner: 1 - Math.min(1, at.length() / 1.5)};
  });

  const boltMaterial = new THREE.MeshBasicMaterial({color: new THREE.Color(4, 5, 9)});
  const boltBetween = (from, to, thick) => {
    const points = [from];
    for (let k = 1; k < 9; k += 1) points.push(from.clone().lerp(to, k / 9).add(new THREE.Vector3((random() - 0.5) * 7, (random() - 0.5) * 5, (random() - 0.5) * 5)));
    points.push(to);
    const path = new THREE.CurvePath();
    for (let k = 0; k < points.length - 1; k += 1) path.add(new THREE.LineCurve3(points[k], points[k + 1]));
    const bolt = new THREE.Mesh(new THREE.TubeGeometry(path, 120, thick, 5), boltMaterial);
    bolt.visible = false;
    group.add(bolt);
    return bolt;
  };
  const bolts = Array.from({length: 7}, () => boltBetween(centre.clone().add(new THREE.Vector3((random() - 0.5) * 50, 10, -12)),
    new THREE.Vector3(centre.x + (random() - 0.5) * 100, centre.y - 50 - random() * 50, -20 - random() * 30), 0.3));
  // the one it catches: from the cloud down into its mouth, where it rears on the last pylon
  const mouth = tops[3].clone().add(new THREE.Vector3(4.6, 7.3, 0));
  const caughtBolts = [0, 1, 2].map(() => boltBetween(new THREE.Vector3(66 + random() * 14, 128, -6 + random() * 6), mouth, 0.4));

  const ghost = buildPanther({lights: false});               // the whole running shape, of light alone, inside the cloud
  ghost.root.scale.setScalar(5.4);
  ghost.root.position.set(centre.x - 2, centre.y - 20, centre.z);
  group.add(ghost.root);
  const light = new THREE.PointLight(0x9fc0ff, 0, 180, 1.2);
  light.position.copy(centre);
  group.add(light);
  return {group, tops, centre, mouth, puffs, bolts, caughtBolts, ghost, light, spark};
}
