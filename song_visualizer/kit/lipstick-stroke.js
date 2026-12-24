// What the lipstick of the effect `lipstick` draws: a flat, waxy, glossy smear that lies on its surface, broad where it is pressed, thin and
// streaky at its end, with soft crumbs beside its edge and a clear shine along it. In the sky it stands free as a ribbon (`isRibbon`).
// It draws itself by a share of its length.
import * as THREE from "three";
import {clamp, smooth} from "./song.js";

const ACROSS = 24;

const wave = (seed, x) => Math.sin(x * 1.7 + seed) * 0.5 + Math.sin(x * 4.3 + seed * 2.1) * 0.3 + Math.sin(x * 11.9 + seed * 4.7) * 0.2;
const noise = (seed) => { const v = Math.sin(seed * 127.1) * 43758.5453; return v - Math.floor(v); };

const basePaint = (more = {}) => new THREE.MeshPhysicalMaterial({color: 0x0a0509, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.05,
  side: THREE.DoubleSide, ...more});

// each stroke has a material of its own, since it knows where its wet end is. `vAlong` is (length so far in widths, across -1..1)
function ownPaint(head, seed, isRibbon) {
  const material = basePaint(isRibbon ? {iridescence: 0.5, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 240, iridescenceThicknessMaximum: 560}
    : {polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {head, seed: {value: seed}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 along; varying vec2 vAlong;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlong = along;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vAlong; uniform float head, seed;")
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        // where the wax runs out it breaks into streaks
        if (${isRibbon ? "false" : "true"} && vAlong.y < 1.5) {
          float left_ = clamp((head - vAlong.x) / 1.5, 0.0, 1.0);
          float hair_ = 0.5 + 0.28 * sin(vAlong.y * 17.0 + sin(vAlong.y * 7.0 + seed) * 3.0 + vAlong.x * 0.5) + 0.22 * sin(vAlong.y * 39.0 + seed * 3.0 + vAlong.x * 1.7);
          if (hair_ > left_ * 0.85 + 0.42) discard;
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float wet_ = smoothstep(2.2, 0.0, head - vAlong.x);
        float drag_ = sin(vAlong.y * 23.0 + sin(vAlong.x * 1.3 + seed) * 1.5) * sin(vAlong.y * 9.0 + vAlong.x * 0.4);
        roughnessFactor = clamp(roughnessFactor - wet_ * 0.14 + drag_ * 0.07, 0.07, 1.0);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        // one clear shine beside the middle and a finer one near the other edge, both broken as the light breaks on wax
        float run_ = smoothstep(-0.35, 0.45, sin(vAlong.x * 1.9 + seed) + 0.45 * sin(vAlong.x * 4.7 + seed * 2.0));
        float at_ = vAlong.y + 0.42 - 0.07 * sin(vAlong.x * 2.3 + seed);
        float shine_ = exp(-at_ * at_ / 0.007) * run_ + exp(-pow((vAlong.y - 0.55) / 0.035, 2.0)) * (1.0 - run_) * 0.5;
        if (vAlong.y > 1.5) shine_ = 0.0;
        totalEmissiveRadiance += vec3(0.34, 0.28, 0.4) * shine_ * ${isRibbon ? "0.35" : "0.8"};
        float oil_ = vAlong.x * 1.1 + vAlong.y * 1.3 + sin(vAlong.x * 2.6 + vAlong.y * 4.0) * 0.5;
        vec3 film_ = mix(0.5 + 0.5 * cos(vec3(0.0, 2.3, 4.2) + oil_), vec3(0.55, 0.05, 0.6), 0.5);
        float slant_ = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += film_ * (0.008 + pow(slant_, 2.0) * ${isRibbon ? "0.16" : "0.07"});`);
  };
  material.customProgramCacheKey = () => (isRibbon ? "lipstick-ribbon" : "lipstick-smear");
  return material;
}

// `points`: the way of the middle of the stroke, as Vector3; `normal(spot, share)`: the surface's way out there; `wide` in units;
// `snap(spot, lift)` puts a spot onto a curved surface, `lift` above it
export function buildStroke(points, {normal = () => new THREE.Vector3(0, 0, 1), wide = 1, thick = 0.14, seed = 1, isSharp = false, isRibbon = false, snap = null, lift = 0.035} = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, isSharp ? "catmullrom" : "centripetal", isSharp ? 0.05 : 0.5);
  const length = curve.getLength();
  const LONG = Math.max(24, Math.min(600, Math.round(length / (wide * 0.09))));
  const [spots, alongs, index, ends] = [[], [], [], []];
  const side = new THREE.Vector3();
  const flat = Math.min(0.06, thick * 0.3);
  const put = (spot, x, s) => {
    spots.push(spot.x, spot.y, spot.z);
    alongs.push(x, s);
  };
  // the crumbs that fell beside the edge, in the order of the way
  const crumbs = isRibbon ? [] : Array.from({length: Math.round(length / wide * 2.6)}, (_, n) => ({u: (n + noise(seed + n * 3.1)) / Math.round(length / wide * 2.6),
    side: noise(seed * 3 + n) < 0.5 ? -1 : 1, out: 0.52 + noise(seed + n * 7.7) ** 2 * 0.24, size: wide * (0.018 + noise(seed * 7 + n) ** 3 * 0.06)})).sort((a, b) => a.u - b.u);
  const bit = new THREE.IcosahedronGeometry(1, 0);
  let next = 0;
  let before = 0;
  for (let i = 0; i <= LONG; i += 1) {
    const u = i / LONG;
    const centre = curve.getPointAt(u);
    const way = curve.getTangentAt(u);
    const up = normal(centre, u).clone().normalize();
    side.crossVectors(up, way).normalize();
    const x = u * length / wide;
    // pressed broad where it begins, thinner where the hand lets go
    const head = Math.min(1, Math.sqrt(clamp(x * 2.2 + 0.08)));
    const tail = Math.min(1, 0.35 + clamp((length / wide - x) / 1.6));
    const press = (1.06 - 0.34 * smooth(0.5, 1, u) + 0.13 * Math.sin(x * 0.9 + seed)) * head * tail;
    const ring = spots.length / 3;
    for (let j = 0; j <= ACROSS; j += 1) {
      const s = j / ACROSS * 2 - 1;
      const uneven = Math.abs(s) > 0.8 ? 1 + wave(seed + (s > 0 ? 3 : 9), x * 2.6) * 0.075 : 1;
      let spot;
      let high;
      if (isRibbon) {
        const ridge = 0.8 + 0.2 * Math.sin(s * 9 + wave(seed, u * 6) * 1.6);
        high = thick * Math.max(0, 1 - Math.abs(s) ** 4) * ridge + 0.012;
      } else {
        // flat, with the wax pushed up into a low bead at both edges; later parts lie a hair above earlier ones
        const bead = Math.exp(-(((Math.abs(s) - 0.8) / 0.11) ** 2)) * flat * 0.9;
        high = lift + u * 0.02 + flat * Math.max(0, 1 - s ** 8) + bead;
      }
      spot = centre.clone().addScaledVector(side, s * wide * 0.5 * press * uneven).addScaledVector(up, high);
      if (snap) spot = snap(spot, high);
      put(spot, x, s);
    }
    if (i) for (let j = 0; j < ACROSS; j += 1) {
      const a = before + j;
      const b = ring + j;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
    before = ring;
    while (next < crumbs.length && crumbs[next].u <= u) {
      const crumb = crumbs[next];
      next += 1;
      let middle = centre.clone().addScaledVector(side, crumb.side * crumb.out * wide * press).addScaledVector(up, lift + crumb.size * 0.35);
      if (snap) middle = snap(middle, lift + crumb.size * 0.35);
      const first = spots.length / 3;
      const at = bit.attributes.position;
      for (let n = 0; n < at.count; n += 1) {
        const corner = new THREE.Vector3().fromBufferAttribute(at, n).multiplyScalar(crumb.size);
        corner.addScaledVector(up, -corner.dot(up) * 0.45);
        put(corner.add(middle), x, 2);
        index.push(first + n);
      }
    }
    ends.push(index.length);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("along", new THREE.Float32BufferAttribute(alongs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const head = {value: 1e4};
  const mesh = new THREE.Mesh(geometry, ownPaint(head, seed, isRibbon));
  mesh.castShadow = isRibbon;
  mesh.receiveShadow = true;
  // shows the first `share` of the stroke
  mesh.draw = (share) => {
    mesh.visible = share > 0.001;
    geometry.setDrawRange(0, share <= 0 ? 0 : ends[Math.floor(clamp(share) * LONG)]);
    head.value = (share >= 1 ? 1 + smooth(1, 1.6, share) * 0.4 : share) * length / wide;
  };
  // where the tip is at `share`: its place, the way it runs and the surface's way out
  mesh.tipAt = (share, into) => {
    const u = clamp(share);
    curve.getPointAt(u, into.spot);
    curve.getTangentAt(u, into.way);
    into.up.copy(normal(into.spot, u)).normalize();
    into.spot.addScaledVector(into.up, isRibbon ? thick : lift + flat);
    return into;
  };
  mesh.long = length;
  return mesh;
}

export const newTip = () => ({spot: new THREE.Vector3(), way: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 0, 1)});

// stands a lipstick (from lipstick-tube.js) with the middle of its slanted face on `tip`, leaning against the way it moves
export function holdAtTip(lipstick, tip, {lift = 0, lean = 0.25, scale = 1, spin = 0} = {}) {
  const face = new THREE.Vector3(-Math.sin(0.62), Math.cos(0.62), 0);
  const down = tip.up.clone().negate().addScaledVector(tip.way, lean).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(face, down);
  // turned about the surface's way out, so the long side of the cut lies across the stroke
  const long = new THREE.Vector3(Math.cos(0.62), Math.sin(0.62), 0).applyQuaternion(turn);
  const want = tip.way.clone().addScaledVector(tip.up, -tip.way.dot(tip.up)).normalize().negate();
  long.addScaledVector(down, -long.dot(down)).normalize();
  want.addScaledVector(down, -want.dot(down)).normalize();
  const twist = Math.atan2(new THREE.Vector3().crossVectors(long, want).dot(down), long.dot(want));
  turn.premultiply(new THREE.Quaternion().setFromAxisAngle(down, twist + spin));
  lipstick.quaternion.copy(turn);
  lipstick.scale.setScalar(scale);
  lipstick.position.copy(tip.spot).addScaledVector(tip.up, lift).sub(lipstick.tip.clone().multiplyScalar(scale).applyQuaternion(turn));
}
