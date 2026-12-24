// The things of the good-manners world of the effect `lipstick`: porcelain, marble, books with gold edges, cakes, hedges, ties, a mirror,
// and its four guests: a white cat with one black paw, a sugar swan, a fly, a goldfish in a glass.
import * as THREE from "three";
import {canvas, marble} from "./lipstick-light.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildKit(random) {
  const glaze = (colour, more = {}) => new THREE.MeshPhysicalMaterial({color: colour, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 0.9, ...more});
  const soft = (colour, more = {}) => new THREE.MeshPhysicalMaterial({color: colour, roughness: 0.75, sheen: 0.6, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.5, ...more});
  const gold = new THREE.MeshPhysicalMaterial({color: 0xe4b25a, metalness: 1, roughness: 0.28});
  const stoneMap = marble(random);
  const pinkMap = marble(random, {ground: "#f2cfd0", cloud: "170,90,110", vein: "150,80,100", size: 512, veins: 10});
  const greenMap = marble(random, {ground: "#cfe3d6", cloud: "60,110,100", vein: "70,110,100", size: 512, veins: 10});
  const stone = (map, more = {}) => new THREE.MeshPhysicalMaterial({map, roughness: 0.24, clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 0.8, ...more});
  const M = {glaze, soft, gold, white: glaze(0xf6f1ee), pink: glaze(0xf0aebc), mint: glaze(0xa8dcc8), blue: glaze(0xaac6ec), butter: glaze(0xf6dd9a), lilac: glaze(0xcbb6e6),
    marble: stone(stoneMap), rose: stone(pinkMap), jade: stone(greenMap), ink: new THREE.MeshPhysicalMaterial({color: 0x07060a, roughness: 0.2, clearcoat: 1, iridescence: 0.5, side: THREE.DoubleSide}),
    cherry: glaze(0xc81838), sugar: new THREE.MeshPhysicalMaterial({color: 0xfaf6f4, roughness: 0.45, sheen: 1, sheenColor: new THREE.Color(0xffd8e4), clearcoat: 0.3}),
    glass: new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.2, clearcoat: 1, envMapIntensity: 2, depthWrite: false})};

  const mesh = (geometry, material, at, parent) => {
    const one = new THREE.Mesh(geometry, material);
    one.castShadow = one.receiveShadow = true;
    if (at) one.position.set(...at);
    if (parent) parent.add(one);
    return one;
  };
  const group = (at, parent, ...children) => {
    const one = new THREE.Group();
    if (at) one.position.set(...at);
    if (children.length) one.add(...children);
    if (parent) parent.add(one);
    return one;
  };
  const lathe = (profile, material, round = 64) => mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), round), material);
  const tube = (points, radius, material, parts = 48) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), parts, radius, 10, false), material);
  const ball = (r, material, at, parent, scale) => {
    const one = mesh(new THREE.SphereGeometry(r, 40, 28), material, at, parent);
    if (scale) one.scale.set(...scale);
    return one;
  };
  const torus = (r, thick, material, at, parent) => {
    const one = mesh(new THREE.TorusGeometry(r, thick, 12, 64), material, at, parent);
    one.rotation.x = Math.PI / 2;
    return one;
  };

  // a cup on its saucer, 2.6 high; `print` adds the black print of a kiss on the rim, on the side that faces +z
  function cup({material = M.white, print = false} = {}) {
    const one = group();
    one.add(lathe([[0, 0], [1.6, 0], [2.6, 0.18], [3, 0.45], [2.95, 0.52], [2.4, 0.32], [1.2, 0.22], [0, 0.22]], material),
      lathe([[0, 0.3], [0.85, 0.3], [0.95, 0.45], [1.5, 1.0], [1.78, 1.9], [1.86, 2.8], [1.79, 2.86], [1.7, 2.8], [1.62, 1.95], [1.34, 1.1], [0, 0.8]], material, 96));
    torus(1.82, 0.045, gold, [0, 2.84, 0], one);
    torus(2.96, 0.04, gold, [0, 0.5, 0], one);
    torus(0.72, 0.18, material, [1.95, 1.75, 0], one).rotation.set(0, 0, 0);
    mesh(new THREE.CircleGeometry(1.6, 48).rotateX(-Math.PI / 2), glaze(0x6a3a22, {roughness: 0.05}), [0, 2.45, 0], one);
    if (print) {
      // the print: two soft shapes with the fine lines a print has
      const map = canvas(512, 256, (pen) => {
        const lip = (path) => {
          pen.save();
          pen.beginPath();
          path();
          pen.clip();
          pen.fillStyle = "rgba(8,4,12,0.96)";
          pen.fillRect(0, 0, 512, 256);
          pen.globalCompositeOperation = "destination-out";
          for (let number = 0; number < 64; number += 1) {
            const x = random() * 512;
            pen.strokeStyle = `rgba(0,0,0,${0.2 + random() * 0.45})`;
            pen.lineWidth = 0.8 + random() * 2.2;
            pen.beginPath();
            pen.moveTo(x, 0);
            pen.quadraticCurveTo(x + random() * 30 - 15, 128, x + (x - 256) * 0.35 + random() * 20 - 10, 256);
            pen.stroke();
          }
          pen.restore();
        };
        lip(() => { pen.moveTo(40, 112); pen.bezierCurveTo(130, 70, 180, 20, 256, 62); pen.bezierCurveTo(332, 20, 382, 70, 472, 112); pen.bezierCurveTo(360, 108, 310, 128, 256, 122); pen.bezierCurveTo(200, 128, 150, 108, 40, 112); });
        lip(() => { pen.moveTo(52, 124); pen.bezierCurveTo(170, 122, 200, 134, 256, 130); pen.bezierCurveTo(312, 134, 342, 122, 460, 124); pen.bezierCurveTo(408, 212, 320, 244, 256, 242); pen.bezierCurveTo(192, 244, 104, 212, 52, 124); });
      });
      const band = new THREE.CylinderGeometry(1.875, 1.8, 0.95, 48, 1, true, -0.62, 1.24);
      const stamp = mesh(band, new THREE.MeshPhysicalMaterial({map, transparent: true, roughness: 0.25, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -4}), [0, 2.36, 0], one);
      stamp.castShadow = false;
    }
    return one;
  }

  function teapot(material = M.white) {
    const one = group();
    one.add(lathe([[0, 0], [1.2, 0], [1.3, 0.2], [2.1, 0.9], [2.3, 1.9], [1.9, 2.9], [1.0, 3.35], [0.95, 3.45], [0, 3.5]], material, 80),
      tube([V(2, 1.3, 0), V(3, 1.8, 0), V(3.3, 2.8, 0), V(3.9, 3.35, 0)], 0.28, material));
    torus(1.05, 0.22, material, [-2.35, 1.9, 0], one).rotation.set(0, 0, 0);
    ball(0.35, gold, [0, 3.75, 0], one);
    torus(1.02, 0.05, gold, [0, 3.38, 0], one);
    torus(2.31, 0.05, gold, [0, 1.9, 0], one);
    return one;
  }

  // a round table with turned legs; its top is at `high`
  function table(radius, high, material = M.marble) {
    const one = group();
    one.add(lathe([[0, high - 0.6], [radius - 0.2, high - 0.6], [radius, high - 0.35], [radius, high - 0.1], [radius - 0.12, high], [0, high]], material, 96),
      lathe([[0, 0], [radius * 0.5, 0], [radius * 0.48, 0.4], [0.9, 1.2], [0.55, high * 0.45], [1.1, high * 0.65], [0.7, high * 0.8], [1.6, high - 0.6], [0, high - 0.6]], M.white));
    torus(radius - 0.02, 0.07, gold, [0, high - 0.22, 0], one);
    return one;
  }

  function pillar(high, material = M.marble) {
    const one = group();
    const shaft = new THREE.CylinderGeometry(1.45, 1.7, high - 3, 96, 1, true);
    const at = shaft.attributes.position;
    for (let number = 0; number < at.count; number += 1) {
      const [x, z] = [at.getX(number), at.getZ(number)];
      const by = 1 - 0.06 * Math.abs(Math.sin(Math.atan2(z, x) * 10));
      at.setX(number, x * by);
      at.setZ(number, z * by);
    }
    shaft.computeVertexNormals();
    mesh(shaft, material, [0, high / 2, 0], one);
    one.add(lathe([[0, 0], [2.5, 0], [2.5, 0.6], [2.1, 0.8], [2.2, 1.1], [1.7, 1.5], [0, 1.5]], material),
      lathe([[0, high - 1.5], [1.45, high - 1.5], [1.9, high - 1.1], [1.6, high - 0.95], [2.3, high - 0.45], [2.45, high], [0, high]], material));
    torus(1.52, 0.09, gold, [0, high - 1.45, 0], one);
    return one;
  }

  function urn(material = M.white) {
    const one = group();
    one.add(lathe([[0, 0], [1.3, 0], [1.3, 0.3], [0.45, 0.8], [0.6, 1.2], [2, 2.2], [2.25, 3.2], [1.5, 4], [1.15, 4.6], [1.7, 5.1], [1.55, 5.15], [0, 4.6]], material, 80));
    torus(2.24, 0.08, gold, [0, 3.15, 0], one);
    torus(1.68, 0.08, gold, [0, 5.1, 0], one);
    for (const side of [-1, 1]) one.add(tube([V(side * 1.9, 3.6, 0), V(side * 2.9, 4.3, 0), V(side * 2.3, 5, 0), V(side * 1.4, 4.7, 0)], 0.16, gold));
    return one;
  }

  // a lamp on its foot with a lit shade; `light(k)` puts it out
  function lamp() {
    const one = group();
    one.add(lathe([[0, 0], [1.5, 0], [1.4, 0.3], [0.3, 0.7], [0.55, 2], [0.2, 3.4], [0.14, 5.2], [0, 5.2]], gold));
    const shade = new THREE.MeshStandardMaterial({color: 0xf8d8d0, emissive: 0xffc890, emissiveIntensity: 0.9, roughness: 0.8, side: THREE.DoubleSide});
    mesh(new THREE.CylinderGeometry(1.1, 2.3, 2.6, 64, 1, true), shade, [0, 5.9, 0], one);
    torus(1.1, 0.07, gold, [0, 7.2, 0], one);
    torus(2.3, 0.07, gold, [0, 4.6, 0], one);
    const glow = new THREE.PointLight(0xffb060, 60, 30, 1.7);
    glow.position.y = 5.6;
    one.add(glow);
    one.light = (k) => { glow.intensity = 60 * k; shade.emissiveIntensity = 0.9 * k; };
    return one;
  }

  // a wall of rule books: `wide` x `high`, on shelves
  function bookWall(wide, high) {
    const one = group();
    const colours = [0xe9a6b4, 0x9fc8b8, 0x9db4e0, 0xf1d592, 0xc3ade0, 0xf4ede6, 0xd98a98];
    const list = [];
    const step = 3.5;
    for (let row = 0; row < Math.floor(high / step); row += 1) {
      mesh(new THREE.BoxGeometry(wide, 0.3, 2.3), M.white, [0, row * step + 0.15, 0], one);
      mesh(new THREE.BoxGeometry(wide, 0.1, 0.08), gold, [0, row * step + 0.15, 1.18], one);
      for (let x = -wide / 2 + 0.3; x < wide / 2 - 1; ) {
        const [w, h] = [0.45 + random() * 0.6, 2.4 + random() * 0.75];
        list.push({x: x + w / 2, y: row * step + 0.3 + h / 2, w, h, lean: random() < 0.06 ? 0.16 : (random() - 0.5) * 0.02, colour: colours[Math.floor(random() * colours.length)], out: random() * 0.03});
        x += w + 0.06;
      }
    }
    const spine = canvas(64, 256, (pen) => {
      pen.fillStyle = "#fff";
      pen.fillRect(0, 0, 64, 256);
      pen.fillStyle = "#c99a3a";
      for (const [y, h] of [[18, 6], [30, 3], [200, 3], [210, 8], [232, 4]]) pen.fillRect(0, y, 64, h);
      pen.fillRect(14, 70, 36, 50);
    });
    const covers = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 20, 1), new THREE.MeshPhysicalMaterial({map: spine, roughness: 0.45, clearcoat: 0.3}), list.length);
    const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), soft(0xffffff, {sheen: 0.2}), list.length);
    const edges = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), gold, list.length);
    const stand = new THREE.Object3D();
    const colour = new THREE.Color();
    list.forEach((book, number) => {
      const put = (where, dy, dz, sx, sy, sz) => {
        stand.position.set(book.x, book.y + dy, dz + book.out);
        stand.rotation.set(0, 0, book.lean);
        stand.scale.set(sx, sy, sz);
        stand.updateMatrix();
        where.setMatrixAt(number, stand.matrix);
        if (where !== edges) where.setColorAt(number, colour.setHex(book.colour));
      };
      put(covers, 0, 0.75, book.w, book.h, 0.7);
      put(bodies, 0, 0, book.w, book.h, 1.5);
      put(edges, book.h / 2 + 0.03, 0, book.w * 0.8, 0.07, 1.45);
    });
    for (const part of [covers, bodies, edges]) { part.castShadow = part.receiveShadow = true; one.add(part); }
    return one;
  }

  // a cake of round tiers with icing that runs, pearls and cherries
  function cake(tiers, radius, tierHigh, colours = [M.pink, M.white, M.mint, M.butter]) {
    const one = group();
    let y = 0;
    for (let n = 0; n < tiers; n += 1) {
      const r = radius * (1 - n / (tiers + 0.8));
      one.add(lathe([[0, y], [r, y], [r, y + tierHigh - 0.15], [r - 0.15, y + tierHigh], [0, y + tierHigh]], M.sugar, 96));
      const icing = colours[n % colours.length];
      const top = new THREE.LatheGeometry([[r + 0.08, y + tierHigh * 0.62], [r + 0.12, y + tierHigh - 0.1], [r - 0.1, y + tierHigh + 0.12], [0, y + tierHigh + 0.14]].map(([a, b]) => new THREE.Vector2(a, b)), 144);
      const at = top.attributes.position;
      for (let number = 0; number < at.count; number += 4) {
        const a = Math.atan2(at.getZ(number), at.getX(number));
        at.setY(number, y + tierHigh * (0.62 - 0.24 * Math.max(0, Math.sin(a * 17 + n)) - 0.14 * Math.max(0, Math.sin(a * 7))));
      }
      top.computeVertexNormals();
      mesh(top, icing, null, one);
      const pearls = Math.floor(r * 9);
      for (let number = 0; number < pearls; number += 1) {
        const a = number / pearls * Math.PI * 2;
        ball(0.2, number % 2 ? M.sugar : gold, [Math.cos(a) * (r + 0.05), y + 0.18, Math.sin(a) * (r + 0.05)], one);
      }
      for (let number = 0; number < pearls / 4; number += 1) {
        const a = number / (pearls / 4) * Math.PI * 2 + n;
        ball(0.42, M.cherry, [Math.cos(a) * (r - 0.55), y + tierHigh + 0.45, Math.sin(a) * (r - 0.55)], one);
      }
      y += tierHigh;
    }
    one.high = y;
    return one;
  }

  function cakeStand(radius, high) {
    const one = group();
    one.add(lathe([[0, 0], [radius * 0.6, 0], [radius * 0.55, 0.3], [0.45, 0.9], [0.4, high - 0.8], [radius + 0.3, high - 0.2], [radius + 0.4, high], [0, high]], M.glaze(0xd8ecf4), 80));
    torus(radius + 0.4, 0.07, gold, [0, high, 0], one);
    return one;
  }

  // a hedge cut to a ball, of many small leaves, on a stem in a pot
  function hedge(radius) {
    const one = group();
    const leaf = new THREE.SphereGeometry(1, 7, 5);
    const count = Math.round(radius * radius * 170);
    const leaves = new THREE.InstancedMesh(leaf, new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.55, clearcoat: 0.25, sheen: 0.5, sheenColor: new THREE.Color(0xd0ffe0)}), count);
    const stand = new THREE.Object3D();
    const colour = new THREE.Color();
    for (let number = 0; number < count; number += 1) {
      const y = 1 - 2 * (number + 0.5) / count;
      const a = number * 2.39996;
      const r = Math.sqrt(1 - y * y);
      const out = radius * (0.93 + random() * 0.09);
      stand.position.set(Math.cos(a) * r * out, y * out + radius + 3.4, Math.sin(a) * r * out);
      stand.rotation.set(random() * 3, random() * 3, random() * 3);
      stand.scale.set(0.3, 0.07, 0.19);
      stand.updateMatrix();
      leaves.setMatrixAt(number, stand.matrix);
      leaves.setColorAt(number, colour.setHSL(0.36 + random() * 0.07, 0.38, 0.36 + random() * 0.26));
    }
    leaves.castShadow = leaves.receiveShadow = true;
    ball(radius * 0.9, soft(0x4f8a68), [0, radius + 3.4, 0], one);
    one.add(leaves);
    mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.6, 16), soft(0x8a6a58), [0, 2.6, 0], one);
    one.add(lathe([[0, 0], [1.1, 0], [1.6, 1.8], [1.8, 1.85], [1.8, 2.2], [0, 2.2]], M.rose));
    return one;
  }

  function tie(colour) {
    const one = group();
    const map = canvas(128, 512, (pen) => {
      pen.fillStyle = colour;
      pen.fillRect(0, 0, 128, 512);
      pen.strokeStyle = "rgba(255,255,255,0.55)";
      pen.lineWidth = 9;
      for (let y = -128; y < 640; y += 46) {
        pen.beginPath();
        pen.moveTo(0, y);
        pen.lineTo(128, y + 80);
        pen.stroke();
      }
    }, {repeat: 0});
    map.repeat.set(0.25, 0.09);
    map.offset.set(0.5, 0.9);
    const cloth = new THREE.MeshPhysicalMaterial({map, roughness: 0.42, sheen: 1, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.3});
    const flat = (points) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), {depth: 0.16, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 2});
    mesh(flat([[-0.45, 0], [0.45, 0], [0.32, -0.9], [-0.32, -0.9]]), cloth, [0, 0, 0.14], one);
    mesh(flat([[-0.28, -0.8], [0.28, -0.8], [0.95, -7.2], [0, -8.4], [-0.95, -7.2]]), cloth, null, one);
    return one;
  }

  // a great mirror with a gold frame of shells and balls; the glass itself is a soft silvered sheet (the scene mirrors by the room's light)
  function mirror(wide, high) {
    const one = group();
    const glass = canvas(512, 512, (pen) => {
      const wash = pen.createLinearGradient(0, 0, 512, 512);
      for (const [at, colour] of [[0, "#dfeaf6"], [0.35, "#b9c8dd"], [0.42, "#f4f8ff"], [0.5, "#b4c2da"], [0.72, "#d8d4e8"], [0.78, "#f8f4ff"], [1, "#c0c8e0"]]) wash.addColorStop(at, colour);
      pen.fillStyle = wash;
      pen.fillRect(0, 0, 512, 512);
    });
    mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshPhysicalMaterial({map: glass, roughness: 0.06, metalness: 0.55, envMapIntensity: 0.9}), null, one);
    const corner = [V(-wide / 2, -high / 2, 0.1), V(wide / 2, -high / 2, 0.1), V(wide / 2, high / 2, 0.1), V(-wide / 2, high / 2, 0.1)];
    corner.forEach((from, number) => {
      const to = corner[(number + 1) % 4];
      one.add(tube([from, from.clone().lerp(to, 0.5), to], 0.5, gold, 8), tube([from.clone().multiplyScalar(1.05), to.clone().multiplyScalar(1.05)], 0.18, M.white, 4));
      const beads = Math.round(from.distanceTo(to) / 1.6);
      for (let n = 0; n < beads; n += 1) ball(0.38, gold, from.clone().lerp(to, n / beads).toArray(), one, [1, 1, 0.6]);
      ball(1.1, gold, from.toArray(), one, [1, 1, 0.55]);
    });
    for (let n = -3; n <= 3; n += 1) ball(1.4 - Math.abs(n) * 0.28, gold, [n * 1.45, high / 2 + 1 - Math.abs(n) * 0.18, 0.1], one, [0.65, 1, 0.4]);
    return one;
  }

  function chair(material = M.white) {
    const one = group();
    mesh(new THREE.CylinderGeometry(2.2, 2.1, 0.8, 48), M.soft(0xf3b6c4), [0, 4.4, 0], one);
    torus(2.2, 0.14, gold, [0, 4.1, 0], one);
    for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) one.add(tube([V(x, 4, z), V(x * 0.85, 2.4, z * 0.85), V(x * 1.15, 0, z * 1.15)], 0.22, material, 16));
    one.add(tube([V(-1.7, 4.4, -1.5), V(-2.1, 8.4, -1.9), V(0, 10.4, -2), V(2.1, 8.4, -1.9), V(1.7, 4.4, -1.5)], 0.26, material, 64),
      tube([V(0, 4.6, -1.7), V(0.7, 6.6, -1.85), V(-0.7, 8.4, -1.95), V(0, 10.3, -2)], 0.14, gold, 40));
    return one;
  }

  // the white cat with one black paw, sitting; about 5 high, facing +z
  function cat() {
    const one = group();
    const fur = soft(0xf8f4f2, {roughness: 0.92, sheen: 1});
    const black = soft(0x141018, {roughness: 0.6, sheen: 0.3});
    const body = lathe([[0, 0], [1.3, 0.05], [1.65, 0.8], [1.45, 1.9], [0.95, 2.8], [0.7, 3.5], [0, 3.7]], fur, 48);
    body.scale.z = 1.08;
    one.add(body);
    ball(0.9, fur, [0, 2.5, 0.55], one, [1, 1.3, 0.85]);
    for (const side of [-1, 1]) {
      ball(1, fur, [side * 1.05, 0.75, -0.35], one, [0.8, 0.85, 1.25]);
      one.add(tube([V(side * 0.5, 2.6, 0.9), V(side * 0.55, 1.3, 1.45), V(side * 0.55, 0.25, 1.65)], 0.33, fur, 20));
      ball(0.42, side > 0 ? black : fur, [side * 0.55, 0.28, 1.85], one, [1, 0.7, 1.25]);
    }
    one.add(tube([V(0.55, 1.0, 1.55), V(0.55, 0.3, 1.66)], 0.335, black, 6));           // the black paw, on the right
    const head = group([0, 4.1, 0.45], one);
    ball(1.02, fur, [0, 0, 0], head, [1.08, 0.92, 0.95]);
    ball(0.5, fur, [-0.3, -0.33, 0.72], head, [1, 0.75, 0.8]);
    ball(0.5, fur, [0.3, -0.33, 0.72], head, [1, 0.75, 0.8]);
    ball(0.11, M.pink, [0, -0.18, 1.15], head, [1.2, 0.8, 1]);
    for (const side of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.46, 0.95, 24), fur, [side * 0.65, 0.88, -0.05], head);
      ear.rotation.z = -side * 0.38;
      const inside = mesh(new THREE.ConeGeometry(0.28, 0.65, 20), M.pink, [side * 0.64, 0.85, 0.16], head);
      inside.rotation.z = -side * 0.38;
      inside.scale.z = 0.5;
      ball(0.2, glaze(0x8ac860), [side * 0.42, 0.12, 0.83], head, [1, 0.8, 0.6]);
      ball(0.075, black, [side * 0.42, 0.12, 0.97], head, [0.5, 1.6, 0.6]);
      for (const n of [-1, 0, 1]) head.add(tube([V(side * 0.4, -0.3 + n * 0.08, 1.05), V(side * 1.55, -0.3 + n * 0.3, 0.8)], 0.012, M.white, 4));
    }
    const tail = tube([V(0, 0.5, -1.3), V(1.9, 0.35, -1.1), V(2.3, 0.35, 0.4), V(1.6, 0.4, 1.6), V(0.9, 0.7, 2.1)], 0.3, fur);
    one.add(tail);
    one.move = (t) => { head.rotation.set(Math.sin(t * 0.7) * 0.08, Math.sin(t * 0.9) * 0.35, Math.sin(t * 1.3) * 0.08); };
    return one;
  }

  // a swan of sugar; about 4.5 high, facing +x
  function swan() {
    const one = group();
    const ice = M.sugar;
    ball(1.5, ice, [0, 1.3, 0], one, [1.5, 0.85, 1]);
    one.add(tube([V(1.5, 1.6, 0), V(2.6, 2.3, 0), V(2.1, 3.4, 0), V(1.7, 4.1, 0), V(2.2, 4.6, 0)], 0.3, ice));
    ball(0.42, ice, [2.35, 4.6, 0], one, [1.3, 0.9, 0.9]);
    const beak = mesh(new THREE.ConeGeometry(0.2, 0.8, 16), glaze(0xf0a050), [3.05, 4.45, 0], one);
    beak.rotation.z = -Math.PI / 2 - 0.3;
    ball(0.08, M.ink, [2.55, 4.72, 0.33], one);
    for (const side of [-1, 1]) for (let n = 0; n < 6; n += 1) {
      const plume = ball(1, ice, [-0.5 - n * 0.28, 1.75 + n * 0.22, side * (1.15 - n * 0.07)], one, [1.35 - n * 0.06, 0.34, 0.16]);
      plume.rotation.set(side * -0.25, 0, -0.22 - n * 0.11);
    }
    return one;
  }

  // a fly, about 2.6 long, facing +x, with great red eyes and two clear veined wings; `move(t)` beats them
  function fly() {
    const one = group();
    const body = glaze(0x55606a, {metalness: 0.5, roughness: 0.4});
    const eye = glaze(0xc01c28, {emissive: 0x380008, roughness: 0.12});
    ball(0.42, body, [-0.55, 0.62, 0], one, [1.55, 0.85, 0.85]);
    for (const x of [-0.95, -0.65, -0.35]) torus(0.33, 0.03, M.ink, [x, 0.62, 0], one).rotation.set(0, Math.PI / 2, 0);
    ball(0.34, body, [0.18, 0.72, 0], one, [1.1, 0.95, 1]);
    ball(0.24, body, [0.62, 0.74, 0], one);
    for (const side of [-1, 1]) {
      ball(0.3, eye, [0.74, 0.84, side * 0.24], one, [0.95, 1.1, 0.9]);
      ball(0.06, M.white, [0.98, 0.98, side * 0.27], one);
      one.add(tube([V(0.78, 0.74, side * 0.07), V(1.08, 0.95, side * 0.14), V(1.16, 0.82, side * 0.24)], 0.022, M.ink, 10));
    }
    const veins = canvas(256, 128, (pen) => {
      pen.clearRect(0, 0, 256, 128);
      pen.beginPath();
      pen.ellipse(128, 64, 124, 56, 0, 0, 7);
      pen.fillStyle = "rgba(225,242,255,0.55)";
      pen.fill();
      pen.strokeStyle = "rgba(60,60,85,0.95)";
      pen.lineWidth = 4;
      pen.stroke();
      pen.lineWidth = 2.5;
      for (const [y, bend] of [[20, -20], [44, -8], [68, 4], [94, 18]]) {
        pen.beginPath();
        pen.moveTo(250, 64);
        pen.quadraticCurveTo(128, y + bend, 14, y);
        pen.stroke();
      }
    });
    const clear = new THREE.MeshPhysicalMaterial({map: veins, transparent: true, roughness: 0.1, clearcoat: 1, iridescence: 0.8, side: THREE.DoubleSide, depthWrite: false});
    const wings = [-1, 1].map((side) => {
      const wing = group([0.1, 1.02, side * 0.16], one);
      const sheet = mesh(new THREE.PlaneGeometry(1.9, 0.85).rotateX(-Math.PI / 2), clear, [-0.82, 0.06, side * 0.52], wing);
      sheet.rotation.y = side * 0.5;
      sheet.castShadow = false;
      return wing;
    });
    for (const x of [-0.45, 0.05, 0.45]) for (const side of [-1, 1]) one.add(tube([V(x * 0.6, 0.5, side * 0.2), V(x * 1.4, 0.55, side * 0.62), V(x * 1.9, 0, side * 0.82)], 0.028, M.ink, 10));
    one.move = (t) => wings.forEach((wing, n) => { wing.rotation.x = (n ? -1 : 1) * (0.28 + Math.max(0, Math.sin(t * 2.3)) * Math.abs(Math.sin(t * 40)) * 0.5); });
    one.move(0);
    return one;
  }

  // a goldfish in a glass bowl, about 4.5 high
  function goldfish() {
    const one = group();
    one.add(lathe([[0, 0], [1.3, 0], [2.1, 0.7], [2.35, 1.9], [1.9, 3.3], [1.35, 3.8], [1.6, 4.25]], M.glass));
    torus(1.6, 0.06, M.white, [0, 4.25, 0], one);
    mesh(new THREE.CircleGeometry(2.05, 48).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({color: 0x90d8e8, transparent: true, opacity: 0.35, roughness: 0.03}), [0, 3.15, 0], one);
    const skin = glaze(0xf87828, {emissive: 0x501800});
    const fish = group(null, one);
    ball(0.55, skin, [0, 0, 0], fish, [1.5, 0.95, 0.7]);
    const tail = group([-0.7, 0, 0], fish);
    mesh(new THREE.ConeGeometry(0.55, 0.85, 20), glaze(0xffa848), [-0.35, 0, 0], tail).rotation.z = -Math.PI / 2;
    tail.scale.z = 0.2;
    for (const side of [-1, 1]) ball(0.11, M.ink, [0.55, 0.14, side * 0.3], fish);
    one.move = (t) => {
      const a = t * 0.9;
      fish.position.set(Math.cos(a) * 1.15, 1.7 + Math.sin(t * 0.6) * 0.45, Math.sin(a) * 1.15);
      fish.rotation.y = -a - Math.PI / 2;                                        // it looks the way it swims
      tail.rotation.y = Math.sin(t * 9) * 0.5;
    };
    one.move(0);
    return one;
  }

  return {M, mesh, group, lathe, tube, ball, torus, cup, teapot, table, pillar, urn, lamp, bookWall, cake, cakeStand, hedge, tie, mirror, chair, cat, swan, fly, goldfish};
}
