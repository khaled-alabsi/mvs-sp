// The star of `dawn`: a small roof terrace where nobody is seen. Two chairs lean to each other, two cups give two threads
// of steam that dance, a coat hangs with its sleeve reaching out, bulbs on a string. Its floor is at y = 0.
import * as THREE from "three";
import {V, lump, mottle, paint, surface, tube} from "./campervan-stuff.js";
import {clamp, mix, smooth} from "./song.js";

// how far each cup stands from the table's middle: the saucers (radius 0.2) then leave the plate (0.13 each way) free
const CUP = 0.44;

const lathe = (points, sides = 36) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);

// a porcelain cup painted round with waves and dots in one colour
const paintCup = (colour) => paint((pen, random, w, h) => {
  mottle(pen, random, w, h, "#e8dcc4", ["#d8c8a8", "#f4ecd8"], 120, 20, 0.3);
  pen.strokeStyle = pen.fillStyle = colour;
  for (const [y, thick, wave] of [[h * 0.14, 14, 0], [h * 0.3, 6, 12], [h * 0.72, 6, 12], [h * 0.9, 10, 0]]) {
    pen.lineWidth = thick;
    pen.beginPath();
    for (let x = 0; x <= w; x += 4) pen[x ? "lineTo" : "moveTo"](x, y + Math.sin((x / w) * Math.PI * 16) * wave);
    pen.stroke();
  }
  for (let x = 16; x < w; x += 42) for (let k = 0; k < 5; k += 1) { pen.beginPath(); pen.arc(x + Math.cos(k * 1.257) * 11, h * 0.51 + Math.sin(k * 1.257) * 11, 6, 0, 7); pen.fill(); }
}, {width: 512, height: 256});

const paintPlate = () => paint((pen, random, w, h) => {
  mottle(pen, random, w, h, "#b08440", ["#d8b060", "#70501c"], 90, 14, 0.35);
  pen.strokeStyle = "#3a2408";
  pen.lineWidth = 7;
  pen.strokeRect(8, 8, w - 16, h - 16);
  pen.fillStyle = "#241604";
  // a face whose J stands on the line: one that hangs below it reads as an L here
  pen.font = "bold 76px Arial, Helvetica, sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", w / 2, h / 2 + 3);
}, {width: 384, height: 112});

// a thread of steam: a ribbon that rises, turns and thins; `side` -1 or 1, and the two wind round each other
function buildSteam(parent, from, side) {
  const uniforms = {time: {value: 0}, grow: {value: 0}, side: {value: side}, tint: {value: new THREE.Color(0xfff0e4)}, power: {value: 0.6}, meet: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float time, grow, side, meet; varying vec2 at;
      varying float deep;
      void main() {
        at = uv;
        float v = uv.y;
        float high = v * (1.0 + grow * 1.4);
        float turn = v * 6.5 - time * 1.7 + (side > 0.0 ? 3.14159 : 0.0);
        float reach = (0.04 + v * 0.2) * (1.0 + grow);
        // they come towards each other, circle, part and meet again
        float near = -side * meet * smoothstep(0.0, 0.55, v);
        vec3 p = vec3(near + cos(turn) * reach, high, sin(turn) * reach);
        float wide = (0.02 + v * 0.065) * (1.0 + grow * 0.5);
        p.x += (uv.x - 0.5) * wide * 2.0 * cos(turn * 0.5);
        p.z += (uv.x - 0.5) * wide * 2.0 * sin(turn * 0.5);
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        deep = -seen.z;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float time, power; uniform vec3 tint; varying vec2 at; varying float deep;
      void main() {
        float soft = sin(at.x * 3.14159);
        float torn = 0.6 + 0.4 * sin(at.y * 23.0 - time * 5.0 + at.x * 7.0) * sin(at.y * 9.0 - time * 2.3);
        float life = smoothstep(0.0, 0.1, at.y) * (1.0 - smoothstep(0.45, 1.0, at.y));
        // steam close to the eye is gone, so that it never lies across the lens as a band
        float clear = smoothstep(0.9, 1.75, deep);
        gl_FragColor = vec4(tint * soft * soft * torn * life * power * clear, 1.0);
      }`});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 6, 90), material);
  mesh.position.copy(from);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  parent.add(mesh);
  return uniforms;
}

export function buildTerrace(stuff, random) {
  const group = new THREE.Group();
  const add = (geometry, kind, tint, at, turn, size, parent = group) => stuff.part(parent, geometry, kind, tint, at, turn, size);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const wet = new THREE.MeshStandardMaterial({color: 0x9a6a48, map: stuff.map.wood, roughness: 0.26, metalness: 0.2});

  // ---------- the floor: wet planks, the rim, and under it the beams and tiles seen when it flies ----------
  for (let n = 0; n < 17; n += 1) {
    const x = -3.2 + n * 0.4;
    add(box(0.385, 0.09, 4.2), wet.clone(), 0, [x, -0.045, 0]).material.color.setHSL(0.06 + random() * 0.02, 0.4, 0.27 + random() * 0.12);
  }
  for (const z of [-1.9, 0, 1.9]) add(box(6.9, 0.2, 0.22), "wood", 0x4a3020, [0, -0.2, z]);
  for (const [x, z, w, d] of [[0, 2.16, 6.9, 0.14], [0, -2.16, 6.9, 0.14], [3.42, 0, 0.14, 4.3], [-3.42, 0, 0.14, 4.3]]) add(box(w, 0.22, d), "wood", 0x6a4830, [x, -0.04, z]);
  // hanging tiles round the foot, each its own red
  const tile = new THREE.CylinderGeometry(0.11, 0.11, 0.34, 8, 1, true, 0, Math.PI);
  for (const [fixed, along, turn] of [[2.26, "x", 0], [-2.26, "x", Math.PI], [3.52, "z", Math.PI / 2], [-3.52, "z", -Math.PI / 2]]) {
    const span = along === "x" ? 6.8 : 4.2;
    for (let n = 0; n < span / 0.21; n += 1) {
      const where = -span / 2 + 0.1 + n * 0.21;
      add(tile, "leaf", [0x9a4a34, 0xb05a3a, 0x7a3a34, 0x8a4a48][Math.floor(random() * 4)], [along === "x" ? where : fixed, -0.36, along === "x" ? fixed : where], [0, turn, 0]);
    }
  }
  // the iron railing, with curls between the posts
  const iron = (points, r = 0.022) => add(tube(points, r, 6, points.length * 6), "steel", 0x2a2630);
  const rail = (a, b) => {
    const long = a.distanceTo(b), count = Math.round(long / 0.34), way = b.clone().sub(a).normalize();
    iron([a.clone().add(V(0, 0.86, 0)), b.clone().add(V(0, 0.86, 0))], 0.04);
    iron([a.clone().add(V(0, 0.1, 0)), b.clone().add(V(0, 0.1, 0))]);
    for (let n = 0; n <= count; n += 1) {
      const foot = a.clone().lerp(b, n / count);
      iron([foot, foot.clone().add(V(0, 0.86, 0))], 0.016);
      if (n < count && n % 2 === 0) {
        const mid = foot.clone().addScaledVector(way, long / count / 2);
        add(new THREE.TorusGeometry(0.11, 0.014, 6, 24, 5.2), "steel", 0x2a2630, [mid.x, 0.55, mid.z], [0, -Math.atan2(way.z, way.x), 0.9]);
      }
    }
  };
  rail(V(-3.3, 0, -2.05), V(3.3, 0, -2.05));
  rail(V(3.3, 0, -2.05), V(3.3, 0, 2.05));
  rail(V(-3.3, 0, 0.4), V(-3.3, 0, 2.05));

  // ---------- a warm rug, and the two chairs that lean to each other ----------
  add(surface(20, 14, (u, v) => V(mix(-1.55, 1.55, u), 0.012 + Math.sin(u * 21) * Math.sin(v * 17) * 0.004, mix(-0.85, 1.05, v))), "cloth", 0x8a2a44);
  for (const [w, d, tint] of [[2.7, 1.5, 0xd89a50], [2.3, 1.14, 0x2a6a70]]) add(box(w, 0.006, d), "cloth", tint, [0, 0.022 + (w < 2.5 ? 0.006 : 0), 0.1]);
  const chairs = [-1, 1].map((side) => {
    const chair = new THREE.Group();
    chair.position.set(side * 0.98, 0.04, 0.16);
    chair.rotation.set(0, side * -0.5, side * 0.07);
    group.add(chair);
    const tint = side < 0 ? 0x2a7a80 : 0xc8603a;
    const bent = (points, r = 0.035) => add(tube(points, r, 8, 24), "plastic", tint, [0, 0, 0], [0, 0, 0], [1, 1, 1], chair);
    for (const x of [-0.27, 0.27]) {
      bent([V(x * 1.15, 0, 0.3), V(x, 0.28, 0.25), V(x, 0.5, 0.24)]);
      bent([V(x * 1.15, 0, -0.34), V(x, 0.3, -0.27), V(x, 0.52, -0.25), V(x, 0.9, -0.33), V(x * 0.85, 1.14, -0.39)]);
    }
    bent([V(-0.23, 1.14, -0.39), V(0, 1.22, -0.41), V(0.23, 1.14, -0.39)], 0.045);
    for (let n = -2; n <= 2; n += 1) bent([V(n * 0.09, 0.52, -0.25), V(n * 0.11, 0.86, -0.33), V(n * 0.09, 1.12, -0.39)], 0.018);
    for (let n = 0; n < 5; n += 1) add(box(0.6, 0.035, 0.092), "wood", 0xc89060, [0, 0.52, -0.22 + n * 0.115], [0, 0, 0], [1, 1, 1], chair);
    add(new THREE.SphereGeometry(0.27, 24, 14), "cloth", side < 0 ? 0xe0a848 : 0x7a3a70, [0, 0.6, -0.02], [0, 0, 0], [1.05, 0.28, 0.95], chair);
    return chair;
  });

  // ---------- the little table: two cups on saucers, the kettle on its base ----------
  const table = new THREE.Group();
  table.position.set(0, 0, 0.42);
  group.add(table);
  add(new THREE.CylinderGeometry(0.66, 0.66, 0.06, 48), "wood", 0xa87850, [0, 0.66, 0], [0, 0, 0], [1, 1, 1], table);
  add(new THREE.TorusGeometry(0.66, 0.028, 8, 56), "steel", 0xc89850, [0, 0.66, 0], [Math.PI / 2, 0, 0], [1, 1, 1], table);
  add(lathe([[0.26, 0], [0.07, 0.07], [0.04, 0.3], [0.08, 0.42], [0.045, 0.62]], 20), "steel", 0x2a2630, [0, 0, 0], [0, 0, 0], [1, 1, 1], table);
  const steams = [];
  const cups = [-1, 1].map((side) => {
    const cup = new THREE.Group();
    // wide apart, so that the kettle's plate between them stays free
    cup.position.set(side * CUP, 0.69, 0.12);
    cup.rotation.y = side * -0.5;
    table.add(cup);
    const glaze = new THREE.MeshPhysicalMaterial({map: paintCup(side < 0 ? "#1f5a86" : "#b0442c"), roughness: 0.24, clearcoat: 0.8, side: THREE.DoubleSide});
    add(lathe([[0.001, 0.02], [0.07, 0.012], [0.105, 0.05], [0.128, 0.13], [0.138, 0.21], [0.128, 0.212], [0.116, 0.13], [0.09, 0.06]]), glaze, 0, [0, 0, 0], [0, 0, 0], [1, 1, 1], cup);
    add(lathe([[0.001, 0], [0.12, 0.004], [0.2, 0.03], [0.19, 0.036], [0.11, 0.015]]), "plastic", 0xd8ccb0, [0, -0.008, 0], [0, 0, 0], [1, 1, 1], cup);
    add(new THREE.TorusGeometry(0.052, 0.015, 8, 24, Math.PI * 1.3), glaze, 0, [side * 0.155, 0.12, 0], [0, 0, side < 0 ? 2.4 - 1.6 : -2.4 + 1.6 + Math.PI * 0.0], [1, 1.15, 1], cup);
    const tea = add(new THREE.CircleGeometry(0.117, 28), "plastic", 0x6a3010, [0, 0.175, 0], [-Math.PI / 2, 0, 0], [1, 1, 1], cup);
    add(new THREE.TorusGeometry(0.133, 0.006, 6, 40), "chrome", 0xd8a850, [0, 0.212, 0], [Math.PI / 2, 0, 0], [1, 1, 1], cup);
    steams.push(buildSteam(table, V(side * CUP, 0.89, 0.12), side));
    return {cup, tea};
  });
  // the kettle, on a round base with a brass plate
  const kettle = new THREE.Group();
  kettle.position.set(0.04, 0.69, -0.24);
  table.add(kettle);
  add(lathe([[0.001, 0], [0.22, 0], [0.22, 0.06], [0.19, 0.07]]), "steel", 0x3a3440, [0, 0, 0], [0, 0, 0], [1, 1, 1], kettle);
  const plate = add(new THREE.CylinderGeometry(0.224, 0.224, 0.074, 28, 1, true, -0.62, 1.24), new THREE.MeshStandardMaterial({map: paintPlate(), roughness: 0.34, metalness: 0.5}), 0, [0, 0.04, 0], [0, 0, 0], [1, 1, 1], kettle);
  add(lathe([[0.17, 0.07], [0.205, 0.13], [0.2, 0.24], [0.15, 0.33], [0.07, 0.365], [0.001, 0.37]]), "steel", 0xc86a3c, [0, 0, 0], [0, 0, 0], [1, 1, 1], kettle);
  add(new THREE.SphereGeometry(0.036, 14, 10), "wood", 0x3a2418, [0, 0.4, 0], [0, 0, 0], [1, 1, 1], kettle);
  add(tube([V(0.16, 0.19, 0), V(0.27, 0.24, 0), V(0.31, 0.34, 0), V(0.36, 0.36, 0)], 0.026, 10, 20), "chrome", 0xd87a48, [0, 0, 0], [0, 0, 0], [1, 1, 1], kettle);
  add(tube([V(-0.14, 0.3, 0), V(-0.1, 0.5, 0), V(0.1, 0.5, 0), V(0.14, 0.3, 0)], 0.022, 8, 24), "wood", 0x3a2418, [0, 0, 0], [0, 0, 0], [1, 1, 1], kettle);
  // a drop that hangs at the spout and falls
  const drop = add(new THREE.SphereGeometry(0.016, 10, 8), "chrome", 0xbcd8ff, [0.375, 0.34, 0], [0, 0, 0], [1, 1.5, 1], kettle);

  // ---------- the chimney wall with the coat on its hook ----------
  const brick = new THREE.MeshStandardMaterial({roughness: 0.9, map: paint((pen, rand, w, h) => {
    pen.fillStyle = "#6a5a56";
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < 24; row += 1) for (let col = -1; col < 9; col += 1) {
      pen.fillStyle = `hsl(${8 + rand() * 18} ${36 + rand() * 20}% ${30 + rand() * 20}%)`;
      pen.fillRect(col * 64 + (row % 2) * 32 + 3, row * 22 + 3, 58, 17);
    }
  }, {width: 512, height: 512})});
  add(box(0.5, 2.5, 1.9), brick, 0, [-3.1, 1.25, -1.1]);
  add(box(0.62, 0.14, 2.02), "rock", 0x9a8a80, [-3.1, 2.56, -1.1]);
  for (const z of [-1.6, -0.8]) add(lathe([[0.16, 0], [0.13, 0.42], [0.17, 0.46], [0.15, 0.5]], 16), "leaf", 0xb0603c, [-3.1, 2.62, z]);
  const hook = V(-2.82, 2.02, -0.62);
  add(tube([hook.clone().add(V(-0.05, 0, 0)), hook.clone().add(V(0.12, -0.02, 0)), hook.clone().add(V(0.16, 0.08, 0))], 0.022, 8, 16), "chrome", 0xc89850);
  const coat = new THREE.Group();
  coat.position.copy(hook).add(V(0.14, 0, 0));
  group.add(coat);
  const wool = new THREE.MeshStandardMaterial({color: 0x9a2a3a, map: stuff.map.weave, roughness: 0.95, side: THREE.DoubleSide});
  // every piece of the coat is laid out in the coat's own measures (out of the wall is +x, down is -y, across is z),
  // so that one wind bends them all alike and nothing comes off
  const pieces = [];
  const onCoat = (geometry, kind, tint) => {
    const mesh = add(geometry, kind, tint, [0, 0, 0], [0, 0, 0], [1, 1, 1], coat);
    pieces.push({mesh, flat: mesh.geometry.attributes.position.array.slice()});
    return mesh;
  };
  // how wide it is at a height, and how far its front stands out: sloping shoulders, a waist, a flaring hem
  const halfAt = (y) => (y > -0.28 ? mix(0.13, 0.42, smooth(-0.08, -0.28, y) ** 0.6) : mix(0.42, 0.3, smooth(-0.28, -0.72, y)) + 0.16 * smooth(-0.72, -1.45, y));
  const frontAt = (y, u) => 0.04 + 0.15 * Math.sqrt(Math.max(0, 1 - u * u)) + Math.sin(u * 14 + 0.6) * 0.038 * smooth(-0.6, -1.4, y) + Math.sin(u * 7) * 0.012;
  const onFront = (y, z, out) => V(frontAt(y, clamp(z / halfAt(y), -1, 1)) + out, y, z);
  onCoat(surface(40, 34, (u, v) => { const a = u * 2 - 1, y = mix(-0.08 - Math.abs(a) ** 2 * 0.19, -1.45 + Math.sin(a * 11) * 0.015, v); return V(frontAt(y, a), y, a * halfAt(y)); }), wool, 0);
  // a patch that lies on the front between two edges, each a list of [y, z]
  const patch = (left, right, out, kind, tint) => {
    const edge = (list, v) => { const at = v * (list.length - 1), n = Math.min(list.length - 2, Math.floor(at)), s = at - n; return [mix(list[n][0], list[n + 1][0], s), mix(list[n][1], list[n + 1][1], s)]; };
    return onCoat(surface(6, 18, (u, v) => { const [y0, z0] = edge(left, v), [y1, z1] = edge(right, v); return onFront(mix(y0, y1, u), mix(z0, z1, u), out); }), kind, tint);
  };
  const line = (list, thick, tint, out = 0.02) => onCoat(tube(list.map(([y, z]) => onFront(y, z, out)), thick, 6, list.length * 8), "cloth", tint);
  // the open neck shows a light lining, and the front edge runs down with its seam
  patch([[-0.09, -0.11], [-0.55, -0.005]], [[-0.09, 0.11], [-0.55, 0.005]], 0.008, "cloth", 0xe8c890);
  line([[-0.55, 0], [-0.8, 0.025], [-1.1, 0.035], [-1.45, 0.05]], 0.011, 0x3a0c18, 0.012);
  for (const side of [-1, 1]) {
    // a broad notched lapel on each side, lighter than the coat and edged dark
    const inner = [[-0.08, side * 0.11], [-0.3, side * 0.055], [-0.58, side * 0.006]], outer = [[-0.11, side * 0.24], [-0.27, side * 0.17], [-0.29, side * 0.27], [-0.58, side * 0.02]];
    patch(inner, outer, 0.026, "cloth", 0xc8485c);
    line(outer, 0.011, 0x3a0c18, 0.032);
    line(inner, 0.008, 0x3a0c18, 0.032);
    // the collar stands round the neck with its two points
    onCoat(tube([V(-0.02, -0.02, side * 0.02), V(0.05, -0.03, side * 0.14), V(0.17, -0.075, side * 0.15), V(0.21, -0.16, side * 0.2)], 0.035, 8, 20), "cloth", 0xb03c52);
    // a pocket with its flap and the flap's button
    patch([[-0.93, side * 0.1], [-1.01, side * 0.1]], [[-0.93, side * 0.33], [-1.01, side * 0.33]], 0.03, "cloth", 0xc8485c);
    line([[-0.93, side * 0.1], [-1.015, side * 0.1], [-1.035, side * 0.215], [-1.015, side * 0.33], [-0.93, side * 0.33]], 0.01, 0x3a0c18, 0.038);
    // the two sleeves hang from the shoulders, each with its cuff and a button on it
    const arm = [V(0.02, -0.22, side * 0.34), V(0.09, -0.42, side * 0.45), V(0.1, -0.72, side * 0.49), V(0.15, -1.08, side * 0.52)];
    onCoat(tube(arm, 0.085, 14, 30), wool, 0);
    onCoat(new THREE.CylinderGeometry(0.098, 0.094, 0.14, 18, 1, true).translate(0.146, -1.04, side * 0.515), "cloth", 0xc8485c).material.side = THREE.DoubleSide;
    onCoat(new THREE.SphereGeometry(0.024, 10, 8).translate(0.248, -1.04, side * 0.515), "chrome", 0xe8c060);
    line([[-0.24, side * 0.33], [-0.42, side * 0.3], [-0.5, side * 0.31]], 0.008, 0x3a0c18);
  }
  for (let n = 0; n < 4; n += 1) {
    const at = onFront(-0.66 - n * 0.17, 0.075, 0.03);
    onCoat(new THREE.SphereGeometry(0.038, 14, 10).scale(0.5, 1, 1).translate(at.x, at.y, at.z), "chrome", 0xe8c060);
    line([[-0.66 - n * 0.17, 0.02], [-0.66 - n * 0.17, 0.055]], 0.006, 0x3a0c18, 0.012);
  }

  // ---------- plants in pots, a snail on one, a cat, washing ----------
  const leaf = (long, wide) => surface(8, 4, (u, v) => V((v - 0.5) * wide * Math.sin(Math.PI * (0.08 + u * 0.9)), u * long, Math.sin(u * 2.4) * long * 0.28 - u * u * long * 0.22));
  const shapes = [leaf(0.34, 0.16), leaf(0.6, 0.07), leaf(0.24, 0.2)];
  const pots = [[2.85, -1.6, 0.3, 0], [2.9, -0.85, 0.2, 1], [2.3, -1.7, 0.19, 2], [-2.5, 1.7, 0.24, 1], [2.9, 1.5, 0.27, 2], [-1.9, -1.72, 0.17, 0], [1.3, -1.75, 0.2, 1]];
  for (const [x, z, r, kind] of pots) {
    add(lathe([[0.001, 0], [r * 0.72, 0], [r, r * 1.5], [r * 1.14, r * 1.55], [r * 1.1, r * 1.75], [r * 0.9, r * 1.7]], 20), "leaf", [0xb8603a, 0x2f6a80, 0xc8904c][kind], [x, 0, z]);
    for (let n = 0; n < 26; n += 1) {
      const one = add(shapes[kind], "leaf", [0x3a7a4a, 0x5a8a30, 0x2a6a58][(n + kind) % 3], [x, r * 1.6, z], [0.2 + random() * 1.0, random() * 6.3, 0], [0.8 + random() * 0.6, 0.7 + random() * 0.8, 1]);
      one.rotation.order = "YXZ";
      if (n % 7 === 0 && kind !== 1) add(new THREE.SphereGeometry(0.035, 8, 6), "plastic", [0xf07890, 0xf0b048, 0xd86ab0][kind], [x + Math.cos(n) * r * 0.9, r * 1.6 + 0.2 + random() * 0.2, z + Math.sin(n) * r * 0.9]);
    }
  }
  // the snail on the pot by the rail
  const snail = new THREE.Group();
  snail.position.set(2.9, 0.52, 1.79);
  group.add(snail);
  for (let n = 0; n < 4; n += 1) add(new THREE.TorusGeometry(0.075 - n * 0.015, 0.03 - n * 0.005, 8, 24), "plastic", n % 2 ? 0xc88a4c : 0x8a5030, [0, 0.085, n * 0.012], [0, 0, n], [1, 1, 1], snail);
  add(tube([V(-0.13, 0.015, 0), V(0, 0.022, 0), V(0.12, 0.03, 0), V(0.17, 0.09, 0)], 0.022, 8, 20), "plastic", 0xd8b890, [0, 0, 0], [0, 0, 0], [1, 1, 1], snail);
  for (const z of [-0.02, 0.02]) add(tube([V(0.165, 0.09, z), V(0.19, 0.17, z * 2.4)], 0.006, 5, 4), "plastic", 0xd8b890, [0, 0, 0], [0, 0, 0], [1, 1, 1], snail);
  // a cat asleep in a curl on a cushion, by the chimney
  const cat = new THREE.Group();
  cat.position.set(-2.3, 0, 0.0);
  group.add(cat);
  add(new THREE.SphereGeometry(0.42, 24, 12), "cloth", 0x3a5a90, [0, 0.07, 0], [0, 0, 0], [1, 0.24, 0.85], cat);
  const fur = (r, at, size, tint = 0xd8883c) => add(lump(r, 0.04, random, 4), "cloth", tint, at, [0, 0, 0], size, cat);
  const flank = fur(0.25, [0, 0.27, 0], [1.25, 0.72, 1]);
  fur(0.135, [0.25, 0.27, 0.15], [1, 0.9, 1], 0xe09448);
  for (const z of [0.09, 0.22]) add(new THREE.ConeGeometry(0.048, 0.09, 10), "cloth", 0xc87430, [0.27, 0.4, z], [(z - 0.155) * 3, 0, -0.2], [1, 1, 1], cat);
  for (const z of [0.115, 0.2]) add(new THREE.TorusGeometry(0.02, 0.004, 5, 12, Math.PI), "matte", 0x3a1c08, [0.38, 0.29, z], [0, Math.PI / 2, Math.PI], [1, 1, 1], cat);
  const tail = add(tube([V(-0.27, 0.24, -0.05), V(-0.27, 0.16, 0.24), V(-0.02, 0.15, 0.33), V(0.22, 0.14, 0.3)], 0.048, 10, 30), "cloth", 0xc87430, [0, 0, 0], [0, 0, 0], [1, 1, 1], cat);
  // the washing on its line behind the chairs
  const sag = (x) => 1.72 - Math.sin(Math.PI * clamp((x - 0.9) / 2.4)) * 0.14;
  for (const x of [0.9, 3.3]) add(new THREE.CylinderGeometry(0.03, 0.04, 1.75, 8), "wood", 0x7a5838, [x, 0.87, -2.0]);
  iron(Array.from({length: 9}, (_, n) => V(0.9 + n * 0.3, sag(0.9 + n * 0.3), -2.0)), 0.008);
  const washing = [[1.3, 0.42, 0.62, 0xe8b0a0], [1.85, 0.34, 0.5, 0x3a7a90], [2.35, 0.5, 0.74, 0xe0c070], [2.95, 0.3, 0.56, 0x8a4a80]].map(([x, w, h, tint]) => {
    const mesh = add(new THREE.PlaneGeometry(w, h, 10, 10).translate(0, -h / 2, 0), "cloth", tint, [x, sag(x), -2.0]);
    mesh.userData = {flat: mesh.geometry.attributes.position.array.slice(), x};
    for (const side of [-1, 1]) add(box(0.04, 0.09, 0.04), "wood", 0xc89860, [x + side * w * 0.36, sag(x + side * w * 0.36) - 0.01, -2.0]);
    return mesh;
  });

  // ---------- the string of bulbs, the second equalizer ----------
  const posts = [V(-3.25, 0, 2.0), V(-3.25, 0, -2.0), V(3.25, 0, -2.0), V(3.25, 0, 2.0)];
  for (const at of posts) add(new THREE.CylinderGeometry(0.035, 0.055, 2.9, 10), "wood", 0x6a4830, [at.x, 1.45, at.z]);
  const corners = posts.map((at) => at.clone().add(V(0, 2.88, 0)));
  const path = new THREE.CurvePath();
  for (let n = 0; n < 3; n += 1) path.add(new THREE.QuadraticBezierCurve3(corners[n], corners[n].clone().lerp(corners[n + 1], 0.5).add(V(0, -1.0, 0)), corners[n + 1]));
  add(new THREE.TubeGeometry(path, 160, 0.012, 5), "matte", 0x241c22);
  const BULBS = 40;
  const glassOf = new THREE.MeshBasicMaterial({color: 0xffffff});
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 14, 10).scale(1, 1.3, 1), glassOf, BULBS);
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 8).translate(0, 0.11, 0), stuff.of("steel", 0x8a6a40), BULBS);
  const at = new THREE.Matrix4(), colour = new THREE.Color();
  const places = Array.from({length: BULBS}, (_, n) => path.getPointAt((n + 0.5) / BULBS));
  places.forEach((point, n) => { at.makeTranslation(point.x, point.y - 0.14, point.z); bulbs.setMatrixAt(n, at); caps.setMatrixAt(n, at); bulbs.setColorAt(n, colour.set(0xffb050)); });
  bulbs.frustumCulled = caps.frustumCulled = false;
  group.add(bulbs, caps);

  return {group, path, places, corners, kettle, coat, plate, cups: cups.map(({cup}) => cup),
    update(t, {beat = 0, bands, loud = 0.5, light = 0, slip = 0, tint = 0xfff0e4, spin = 0}) {
      places.forEach((point, n) => {
        const band = Math.min(1, bands[Math.floor((n / BULBS) * 64)] ?? 0);
        bulbs.setColorAt(n, colour.setHSL(0.085 + (n % 5) * 0.008, 0.95, 0.55).multiplyScalar((0.55 + band * 1.5 + beat * 0.45) * mix(1, 0.6, light)));
      });
      bulbs.instanceColor.needsUpdate = true;
      steams.forEach((uniforms) => {
        uniforms.time.value = t;
        uniforms.grow.value = smooth(0.62, 0.95, loud) * 0.55;
        uniforms.meet.value = 0.24 + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.8)) + beat * 0.03;
        uniforms.power.value = 0.42 + beat * 0.25;
        uniforms.tint.value.set(tint);
      });
      cups.forEach(({cup}, n) => { cup.position.y = 0.69 + beat * 0.012 * (n ? 1 : 0.6); cup.rotation.y = (n ? -0.5 : 0.5) + spin * (n ? -1 : 1); });
      chairs.forEach((chair, n) => { chair.rotation.z = (n ? 1 : -1) * (0.065 + Math.sin(t * 0.45 + n) * 0.012 + beat * 0.012); });
      // the coat sways, and in the quiet of the night it nearly slides from its hook
      coat.rotation.set(Math.sin(t * 1.1) * 0.03 + beat * 0.02, 0, -slip * 0.42 + Math.sin(t * 0.7) * 0.015);
      coat.position.set(hook.x + 0.14 + slip * 0.05, hook.y - slip * 0.3, hook.z + slip * 0.06);
      // the wind fills it: still at the collar, more the lower, every piece by the same rule
      for (const {mesh, flat} of pieces) {
        const position = mesh.geometry.attributes.position;
        for (let n = 0; n < position.count; n += 1) {
          const x = flat[n * 3], y = flat[n * 3 + 1], z = flat[n * 3 + 2], low = clamp(-y / 1.45) ** 2;
          position.setXYZ(n, x + low * (0.09 + Math.sin(t * 2.3 - y * 3 + z * 2) * 0.08 + beat * 0.05), y, z + low * Math.sin(t * 1.7 - y * 2.4) * 0.06);
        }
        position.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
        mesh.geometry.computeBoundingSphere();
      }
      for (const mesh of washing) {
        const position = mesh.geometry.attributes.position, {flat, x} = mesh.userData;
        for (let n = 0; n < position.count; n += 1) {
          const y = flat[n * 3 + 1];
          position.setZ(n, Math.sin(flat[n * 3] * 9 + t * 2.6 + x * 3) * 0.04 - y * Math.sin(t * 1.9 + x) * 0.2 - y * beat * 0.08);
        }
        position.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      }
      flank.scale.y = 0.72 + Math.sin(t * 1.7) * 0.03;
      tail.position.y = Math.max(0, Math.sin(t * 0.9)) * 0.015;
      snail.position.x = 2.9 - ((t * 0.006) % 0.4);
      const fall = (t * 0.45) % 1;
      drop.position.y = 0.34 - (fall > 0.65 ? (fall - 0.65) ** 2 * 2.6 : 0);
      drop.scale.setScalar(Math.min(1, fall * 1.8));
    }};
}
