// The guests, one a view at most: a moth that comes out of an eye, a porcelain cat on a red seat, a lamp that swings, a
// glove on a hook. The moths and paper birds of the storm are made here too.
import * as THREE from "three";
import {hash, meshField} from "./masks-shape.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- solids, as fields that are negative inside ----------
const ball = (center, radii) => (x, y, z) => {
  const dx = (x - center[0]) / radii[0], dy = (y - center[1]) / radii[1], dz = (z - center[2]) / radii[2];
  const near = Math.hypot(dx, dy, dz), steep = Math.hypot(dx / radii[0], dy / radii[1], dz / radii[2]);
  return steep > 1e-6 ? near * (near - 1) / steep : -Math.min(...radii);
};
// a rounded limb from `a` to `b`, so thick at each end; `flat` presses it from front and back
const limb = (a, b, thickA, thickB, flat = 1) => {
  const way = [b[0] - a[0], b[1] - a[1], (b[2] - a[2]) * flat], long = way[0] ** 2 + way[1] ** 2 + way[2] ** 2 || 1;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = (z - a[2]) * flat;
    const share = Math.min(1, Math.max(0, (px * way[0] + py * way[1] + pz * way[2]) / long));
    return (Math.hypot(px - way[0] * share, py - way[1] * share, pz - way[2] * share) - (thickA + (thickB - thickA) * share)) / Math.sqrt(flat);
  };
};
const chain = (points, thick, flat = 1) => points.slice(1).map((end, n) => limb(points[n], end, thick[n], thick[n + 1], flat));
// solids grown together, with a soft fold `k` wide where they meet
const grown = (parts, k) => (x, y, z) => parts.reduce((sum, part) => {
  const one = part(x, y, z), share = Math.max(0, k - Math.abs(sum - one)) / k;
  return Math.min(sum, one) - share * share * k * 0.25;
}, 1e3);

const WING_RINGS = 7;

// one wing of a moth, its root at the origin, spread to +x, its front edge to +z; it is cambered and its tip curls, its rim
// is uneven and fades out
export function mothWingGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.04);
  shape.bezierCurveTo(0.25, 0.42, 0.8, 0.62, 1.05, 0.46);
  shape.bezierCurveTo(1.08, 0.3, 0.92, 0.14, 0.82, 0.04);
  shape.bezierCurveTo(0.9, -0.1, 0.86, -0.34, 0.66, -0.44);
  shape.bezierCurveTo(0.52, -0.56, 0.36, -0.46, 0.3, -0.5);
  shape.bezierCurveTo(0.14, -0.46, 0.04, -0.24, 0, -0.08);
  const rim = shape.getPoints(9);
  const spots = [], uvs = [], tones = [], faces = [];
  for (let ring = 0; ring <= WING_RINGS; ring += 1) {
    const share = ring / WING_RINGS;
    rim.forEach((point, n) => {
      const ragged = ring === WING_RINGS ? 1 + (hash(n * 3.7) - 0.5) * 0.06 : 1;
      const x = point.x * share * ragged, z = point.y * share * ragged;
      spots.push(x, 0.34 * (x - 0.45) ** 2 - 0.07 + 0.1 * z * z, z);
      uvs.push(x / 1.1, (z + 0.56) / 1.2);
      tones.push(1, 1, 1, ring === WING_RINGS ? 0.15 : ring === WING_RINGS - 1 ? 0.85 : 1);
    });
  }
  for (let ring = 0; ring < WING_RINGS; ring += 1) for (let n = 0; n + 1 < rim.length; n += 1) {
    const a = ring * rim.length + n, b = a + 1, c = a + rim.length, d = c + 1;
    faces.push(a, c, d, a, d, b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(tones, 4));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}
export function mothWingMaterial(base = "#b89a78") {
  const canvas = Object.assign(document.createElement("canvas"), {width: 256, height: 256}), pen = canvas.getContext("2d");
  pen.fillStyle = base;
  pen.fillRect(0, 0, 256, 256);
  for (let n = 0; n < 2400; n += 1) { pen.fillStyle = n % 2 ? "rgba(40,20,10,0.22)" : "rgba(255,245,225,0.25)"; pen.fillRect(hash(n) * 256, hash(n + 0.5) * 256, 2, 3); }
  // veins: each thick at the root, thinner outwards, with two side branches
  pen.strokeStyle = "rgba(58,32,18,0.85)";
  pen.lineCap = "round";
  for (let n = 0; n < 8; n += 1) {
    const end = [250 - Math.abs(n - 3) * 12, 8 + n * 33], bend = [95, 100 + n * 11];
    const on = (s) => [0, 1].map((k) => (1 - s) ** 2 * [0, 138][k] + 2 * (1 - s) * s * bend[k] + s * s * end[k]);
    for (let part = 0; part < 12; part += 1) {
      pen.lineWidth = 6 - part * 0.42;
      pen.beginPath(); pen.moveTo(...on(part / 12)); pen.lineTo(...on((part + 1) / 12)); pen.stroke();
    }
    for (const [from, way] of [[0.42, -1], [0.66, 1]]) {
      const [x, y] = on(from);
      pen.lineWidth = 1.6;
      pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + 24, y + way * 6, x + 44, y + way * 24); pen.stroke();
    }
  }
  for (const [r, fill] of [[34, "#3a2030"], [25, "#e0b060"], [13, "#241830"]]) { pen.fillStyle = fill; pen.beginPath(); pen.arc(170, 96, r, 0, 7); pen.fill(); }
  pen.strokeStyle = "rgba(240,220,190,0.7)";
  pen.lineWidth = 10;
  pen.beginPath(); pen.arc(0, 138, 215, -1.2, 1.2); pen.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  // the soft rim comes from the covering of the picture's own samples, so wings need no order of drawing
  return new THREE.MeshStandardMaterial({map, roughness: 0.8, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.18, vertexColors: true, alphaToCoverage: true});
}
export function mothBodyGeometry() {
  const profile = [[0, -0.5], [0.07, -0.42], [0.11, -0.24], [0.08, -0.06], [0.13, 0.08], [0.12, 0.22], [0.07, 0.27], [0.09, 0.34], [0.06, 0.42], [0, 0.45]].map(([r, z]) => new THREE.Vector2(r, z));
  return new THREE.LatheGeometry(profile, 12).rotateX(Math.PI / 2);
}

export function buildMoth() {
  const group = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({color: 0x8a6c52, roughness: 0.95});
  const body = new THREE.Mesh(mothBodyGeometry(), fur);
  group.add(body);
  const wingShape = mothWingGeometry(), wingSkin = mothWingMaterial("#d8bc94");
  const wings = [1, -1].map((side) => {
    const pivot = new THREE.Group();
    const wing = new THREE.Mesh(wingShape, wingSkin);
    wing.scale.x = side;
    pivot.add(wing);
    pivot.position.set(side * 0.06, 0.05, 0.12);
    group.add(pivot);
    return pivot;
  });
  // fine hairs on the thorax and two feathered feelers
  const hairs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.006, 0.09, 3).translate(0, 0.045, 0), fur, 420);
  const one = new THREE.Object3D(), up = V(0, 1, 0);
  for (let n = 0; n < 420; n += 1) {
    const a = hash(n) * 6.283, z = -0.05 + hash(n + 1) * 0.4;
    one.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, z);
    one.quaternion.setFromUnitVectors(up, V(Math.cos(a), Math.sin(a), -0.4).normalize());
    one.updateMatrix();
    hairs.setMatrixAt(n, one.matrix);
  }
  group.add(hairs);
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([V(side * 0.03, 0.06, 0.4), V(side * 0.14, 0.18, 0.58), V(side * 0.3, 0.2, 0.72)]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.008, 5), fur));
    for (let k = 1; k < 14; k += 1) {
      const at = curve.getPointAt(k / 14);
      for (const way of [-1, 1]) {
        const barb = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.08 * Math.sin(k / 14 * 3), 3), fur);
        barb.position.set(at.x + way * 0.02 * side, at.y, at.z - way * 0.02);
        barb.rotation.z = way * 1.3;
        group.add(barb);
      }
    }
  }
  // `lift`: how far the wings stand up; `bend`: which way and how far their curve goes (-1 to 1)
  group.userData.pose = (lift, bend) => {
    wings.forEach((pivot, n) => {
      pivot.rotation.z = n ? -lift : lift;
      pivot.children[0].scale.y = bend;
    });
  };
  return group;
}

// a sitting cat of white porcelain: one seamless body, a head that turns, glass eyes, silver whiskers
export function buildCat() {
  const group = new THREE.Group(), head = new THREE.Group();
  const glaze = new THREE.MeshPhysicalMaterial({color: 0xd9d3c8, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.26, envMapIntensity: 0.45});
  const pink = new THREE.MeshPhysicalMaterial({color: 0xc47c84, roughness: 0.25, clearcoat: 1});
  const eye = new THREE.MeshPhysicalMaterial({color: 0x6ad88a, emissive: 0x2a9050, emissiveIntensity: 0.55, roughness: 0.05, clearcoat: 1});
  const dark = new THREE.MeshStandardMaterial({color: 0x140c10, roughness: 0.2});
  const silver = new THREE.MeshStandardMaterial({color: 0xb8b4ac, metalness: 0.7, roughness: 0.35});
  const add = (to, geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    mesh.castShadow = mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };
  // the body: haunches, an upright chest and neck, two straight forelegs with paws, the hind paws, and the tail round them
  const trunk = grown([ball([0, 0.46, -0.14], [0.5, 0.5, 0.56]), ball([0, 0.86, 0.1], [0.32, 0.54, 0.34]), limb([0, 1.08, 0.18], [0, 1.46, 0.31], 0.235, 0.18),
    ball([-0.34, 0.36, -0.02], [0.22, 0.36, 0.4]), ball([0.34, 0.36, -0.02], [0.22, 0.36, 0.4])], 0.16);
  const legs = [-1, 1].flatMap((side) => [limb([side * 0.15, 0.9, 0.3], [side * 0.17, 0.11, 0.47], 0.135, 0.08), ball([side * 0.17, 0.08, 0.56], [0.11, 0.085, 0.16]),
    ball([side * 0.46, 0.085, 0.3], [0.11, 0.085, 0.22])]);
  const tail = chain([[0, 0.14, -0.6], [0.45, 0.11, -0.56], [0.68, 0.1, -0.2], [0.72, 0.1, 0.18], [0.54, 0.1, 0.52], [0.24, 0.1, 0.72], [-0.04, 0.11, 0.74]],
    [0.14, 0.13, 0.12, 0.11, 0.105, 0.095, 0.08]);
  add(group, meshField(grown([grown([trunk, ...legs], 0.055), grown(tail, 0.02)], 0.035), [-0.72, -0.04, -0.82], [0.9, 1.74, 0.92], 0.024), glaze);
  // the head, with cheeks, muzzle and two ears that are part of it
  const ears = [-1, 1].map((side) => limb([side * 0.19, 0.17, -0.02], [side * 0.31, 0.53, -0.03], 0.15, 0.012, 1.9));
  const skull = grown([ball([0, 0, 0], [0.37, 0.31, 0.33]), ball([-0.14, -0.1, 0.16], [0.18, 0.13, 0.15]), ball([0.14, -0.1, 0.16], [0.18, 0.13, 0.15]),
    ball([-0.055, -0.11, 0.29], [0.085, 0.068, 0.08]), ball([0.055, -0.11, 0.29], [0.085, 0.068, 0.08]), ball([0, -0.19, 0.22], [0.1, 0.07, 0.1])], 0.07);
  add(head, meshField(grown([skull, ...ears], 0.045), [-0.46, -0.34, -0.38], [0.46, 0.6, 0.44], 0.016), glaze);
  add(head, new THREE.SphereGeometry(0.035, 16, 12).scale(1.3, 0.8, 0.8), pink, [0, -0.065, 0.372]);
  for (const side of [-1, 1]) {
    add(head, new THREE.ConeGeometry(0.075, 0.2, 24).scale(1, 1, 0.16), pink, [side * 0.245, 0.3, 0.052], [-0.09, 0, -side * 0.32]);
    add(head, new THREE.SphereGeometry(0.07, 24, 18).scale(1.15, 0.85, 0.55), eye, [side * 0.135, 0.025, 0.292], [0, side * 0.36, side * 0.2]);
    add(head, new THREE.SphereGeometry(0.028, 12, 10).scale(0.42, 1.65, 0.5), dark, [side * 0.149, 0.025, 0.327], [0, side * 0.36, 0]);
    for (let k = 0; k < 3; k += 1) {
      const curve = new THREE.CatmullRomCurve3([V(side * 0.1, -0.105 - k * 0.022, 0.355), V(side * 0.33, -0.09 - k * 0.045, 0.37), V(side * 0.55, -0.13 - k * 0.075, 0.3)]);
      add(head, new THREE.TubeGeometry(curve, 12, 0.0035, 5), silver);
    }
  }
  head.position.set(0, 1.62, 0.33);
  group.add(head);
  group.userData.update = (t, ctx) => {
    // it sits still; only its head follows the eye
    head.lookAt(ctx.eye);
    if (Math.abs(head.rotation.y) > 1 || Math.abs(head.rotation.x) > 0.6) head.rotation.set(0, Math.sin(t * 0.4) * 0.3, 0);
    head.rotation.z = Math.sin(t * 0.7) * 0.06;
  };
  return group;
}

// a stage lamp on a long cord
export function buildLamp(material) {
  const group = new THREE.Group(), swing = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 9, 6).translate(0, -4.5, 0), material);
  const hood = new THREE.Mesh(new THREE.LatheGeometry([[0.1, 0.55], [0.22, 0.5], [0.3, 0.2], [0.82, -0.3], [0.86, -0.34]].map(([r, y]) => new THREE.Vector2(r, y)), 36),
    new THREE.MeshStandardMaterial({color: 0x2c6a58, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide}));
  hood.position.y = -9.2;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 2.5, 1.5)}));
  bulb.position.y = -9.4;
  swing.add(cord, hood, bulb);
  group.add(swing);
  group.userData.update = (t) => { swing.rotation.z = Math.sin(t * 1.9) * 0.16; swing.rotation.x = Math.sin(t * 1.3) * 0.05; };
  return group;
}

// a glove of petrol green leather, hung by its cuff on an iron hook: a thick palm, four bent fingers, the thumb out at the side,
// a flared cuff with its lining, and the stitched seams
export function buildGlove(metal) {
  const group = new THREE.Group(), glove = new THREE.Group();
  const leather = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.6, side: THREE.DoubleSide});
  const thread = new THREE.MeshStandardMaterial({color: 0xf0d8a0, roughness: 0.5, emissive: 0x3a2c10});
  // the hand: each finger a chain of three bones that curls a little more at every joint
  const fingers = [[-0.205, 0.54, -0.09], [-0.07, 0.66, -0.025], [0.07, 0.64, 0.035], [0.2, 0.48, 0.11]].flatMap(([x, long, splay]) => {
    const points = [[x * 0.85, -1.2, 0]];
    let px = x, py = -1.42, pz = 0;
    points.push([px, py, pz]);
    [[0.42, 0.14], [0.32, 0.38], [0.26, 0.66]].forEach(([part, curl]) => {
      px += Math.sin(splay) * long * part;
      py -= Math.cos(curl) * long * part;
      pz += Math.sin(curl) * long * part;
      points.push([px, py, pz]);
    });
    return [grown(chain(points, [0.075, 0.072, 0.066, 0.061, 0.055]), 0.015)];
  });
  const palm = grown([ball([0, -1.18, 0], [0.285, 0.36, 0.11]), limb([0, -1.15, 0], [0, -0.72, 0], 0.2, 0.15, 1.7)], 0.1);
  const thumb = grown(chain([[-0.12, -0.98, 0.02], [-0.33, -1.2, 0.05], [-0.45, -1.43, 0.1], [-0.49, -1.63, 0.2]], [0.11, 0.095, 0.075, 0.064]), 0.03);
  const hand = grown([palm, thumb], 0.07);
  const solid = (x, y, z) => {
    // the fingers grow out of the palm, but never into one another
    let finger = 1e3;
    for (const one of fingers) finger = Math.min(finger, one(x, y, z));
    return grown([hand, () => finger], 0.045)(x, y, z);
  };
  const skin = meshField(solid, [-0.62, -2.22, -0.18], [0.46, -0.62, 0.62], 0.016);
  // petrol green, far from any colour of skin, so it reads as a thing of leather and never as a hand
  const tan = new THREE.Color(0x1f7a72), deep = new THREE.Color(0x0c3c3e), colour = new THREE.Color();
  const tint = (geometry) => {
    const spot = geometry.attributes.position;
    const tones = [];
    for (let n = 0; n < spot.count; n += 1) {
      const x = spot.getX(n), y = spot.getY(n), z = spot.getZ(n);
      const worn = 0.5 + 0.35 * Math.sin(x * 17 + y * 5) * Math.sin(y * 11 - z * 13) + 0.3 * (hash(Math.round(x * 90) * 3.1 + Math.round(y * 90) * 7.3 + Math.round(z * 90)) - 0.5);
      colour.copy(deep).lerp(tan, Math.min(1, Math.max(0, worn + 0.15)));
      tones.push(colour.r, colour.g, colour.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
    return geometry;
  };
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    glove.add(mesh);
    return mesh;
  };
  add(tint(skin), leather);
  // the cuff: open at the top, flaring, with a rolled edge
  const profile = [[0.34, 0], [0.27, -0.2], [0.2, -0.48], [0.168, -0.74]].map(([r, y]) => new THREE.Vector2(r, y));
  add(tint(new THREE.LatheGeometry(profile, 48).scale(1, 1, 0.55)), leather);
  add(tint(new THREE.TorusGeometry(0.34, 0.028, 10, 48).rotateX(Math.PI / 2).scale(1, 1, 0.55)), leather);
  // stitches: short dashes laid on the skin, three lines down the back of the hand and two round the cuff
  const front = (x, y) => { let z = 0.3; while (z > -0.1 && solid(x, y, z) > 0) z -= 0.004; return z + 0.004; };
  const dash = new THREE.CapsuleGeometry(0.0065, 0.03, 2, 6);
  const stitch = (from, to) => {
    const one = add(dash, thread);
    one.position.copy(from).add(to).multiplyScalar(0.5);
    one.quaternion.setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize());
  };
  for (const lean of [-0.11, 0, 0.11]) for (let n = 0; n < 9; n += 1) {
    const at = (s) => { const x = lean * (0.55 + s * 0.75), y = -0.92 - s * 0.5; return V(x, y, front(x, y)); };
    stitch(at(n / 9), at((n + 0.62) / 9));
  }
  for (const [y, r] of [[-0.07, 0.319], [-0.66, 0.186]]) for (let n = 0; n < 34; n += 1) {
    const at = (s) => { const a = s / 34 * Math.PI * 2; return V(Math.cos(a) * (r + 0.006), y, Math.sin(a) * (r + 0.006) * 0.55); };
    stitch(at(n), at(n + 0.6));
  }
  group.add(glove);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 24, Math.PI * 1.5), metal);
  hook.position.set(0, 0.17, 0);
  group.add(hook);
  group.userData.update = (t) => { glove.rotation.z = Math.sin(t * 1.1) * 0.05; };
  return group;
}

// a bird folded of paper: the body with neck and tail, and one wing (the other is its mirror)
export function paperBirdGeometry() {
  const build = (points, faces) => {
    const list = faces.flatMap((face) => face.flatMap((n) => points[n]));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    geometry.computeVertexNormals();
    return geometry;
  };
  const body = build([[0, 0, 0.35], [0, -0.22, 0], [0, 0, -0.35], [0.09, 0, 0], [-0.09, 0, 0], [0, 0.34, 0.78], [0, 0.26, 0.95], [0, 0.4, -0.86]],
    [[0, 3, 1], [0, 1, 4], [3, 2, 1], [4, 1, 2], [0, 5, 3], [0, 4, 5], [5, 6, 0], [2, 3, 7], [2, 7, 4]]);
  // the wings sweep far back, so a bird seen from above is an arrowhead, never a cross
  const wing = build([[0, 0, 0.34], [0, 0, -0.3], [0.56, 0.07, -0.22], [1.0, 0.02, -0.8]], [[0, 2, 1], [2, 3, 1]]);
  return [body, wing];
}
