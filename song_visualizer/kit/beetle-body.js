// One jewel beetle: two grooved and pitted shell cases over folded wings, a pitted neck shield, a head with faceted eyes and
// comb feelers, and six jointed, hairy legs with hooked feet. About ten units long, its head toward +z, the ground at y = 0.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

const hash = (number) => { const value = Math.sin(number * 83.17 + 1.13) * 29871.513; return value - Math.floor(value); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// ---------- the skin ----------
// rows of punctures between grooves, and finer pits everywhere; `grooves` 0 gives pits alone
const pitMap = (grooves, seed, size = 1024) => {
  const picture = Object.assign(document.createElement("canvas"), {width: size, height: size});
  const pen = picture.getContext("2d");
  pen.fillStyle = "#8c8c8c";
  pen.fillRect(0, 0, size, size);
  const dot = (x, y, r, depth) => {
    const fade = pen.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, `rgba(0,0,0,${depth})`); fade.addColorStop(0.65, `rgba(0,0,0,${depth * 0.6})`); fade.addColorStop(0.85, `rgba(255,255,255,${depth * 0.35})`); fade.addColorStop(1, "rgba(140,140,140,0)");
    pen.fillStyle = fade;
    pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill();
  };
  for (let line = 1; line <= grooves; line += 1) {
    const x = line / (grooves + 1) * size;
    pen.strokeStyle = "rgba(0,0,0,0.45)"; pen.lineWidth = 7;
    pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x, size); pen.stroke();
    pen.strokeStyle = "rgba(255,255,255,0.3)"; pen.lineWidth = 3;
    pen.beginPath(); pen.moveTo(x + 8, 0); pen.lineTo(x + 8, size); pen.stroke();
    for (let y = 8; y < size; y += 17) dot(x + (hash(seed + line * 71 + y) - 0.5) * 3, y + hash(seed + y) * 5, 7, 0.8);
  }
  for (let n = 0; n < (grooves ? 2600 : 5200); n += 1) dot(hash(seed + n) * size, hash(seed + n + 0.4) * size, 2.2 + hash(seed + n + 0.7) * (grooves ? 4 : 7), 0.35 + hash(seed + n + 0.9) * 0.4);
  const map = new THREE.CanvasTexture(picture);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
};
// A metal skin whose colour turns with the angle it is seen at: green face on, then blue and violet, copper at the rim.
// `stripe`: two copper bands run along it, at `uv.x` 0.42
export const jewel = ({bump = null, bumpScale = 1, stripe = 0, warm = 0, rough = 0.24} = {}) => {
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, metalness: 0.92, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.35, bumpMap: bump, bumpScale, side: THREE.DoubleSide});
  const uniforms = {shift: {value: 0}, glow: {value: 0}, stripe: {value: stripe}, warm: {value: warm}};
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 mark; varying vec2 vMark; varying vec3 vBody;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMark = mark; vBody = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform float shift, glow, stripe, warm; varying vec2 vMark; varying vec3 vBody;
      vec3 turnColour(float at) {
        vec3 green = vec3(0.02, 0.72, 0.2), teal = vec3(0.0, 0.5, 0.62), violet = vec3(0.32, 0.08, 0.72), copper = vec3(0.95, 0.3, 0.07), gold = vec3(0.85, 0.7, 0.08);
        float x = fract(at) * 5.0;
        vec3 c = x < 1.0 ? mix(green, teal, x) : x < 2.0 ? mix(teal, violet, x - 1.0) : x < 3.0 ? mix(violet, copper, x - 2.0) : x < 4.0 ? mix(copper, gold, x - 3.0) : mix(gold, green, x - 4.0);
        return c;
      }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      {
        float seen = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        float at = seen * 0.62 + sin(vBody.z * 0.45 + vBody.x * 0.3) * 0.045 + shift + warm;
        vec3 skin = turnColour(at);
        float band = stripe * (1.0 - smoothstep(0.07, 0.16, abs(vMark.x - 0.44 - sin(vMark.y * 5.0) * 0.015))) * smoothstep(0.02, 0.14, vMark.y) * smoothstep(1.0, 0.82, vMark.y);
        skin = mix(skin, turnColour(0.6 + seen * 0.35 + shift), band);
        diffuseColor.rgb = skin;
      }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * glow;");
  };
  material.userData.uniforms = uniforms;
  return material;
};

// a surface from a function of (u, v), with `mark` holding u and v for the skin
const surface = (cols, rows, at, repeat = [1, 1]) => {
  const spot = [], uv = [], mark = [], index = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let col = 0; col <= cols; col += 1) {
      const u = col / cols, v = row / rows, p = at(u, v);
      spot.push(p.x, p.y, p.z);
      uv.push(u * repeat[0], v * repeat[1]);
      mark.push(u, v);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const a = row * (cols + 1) + col, b = a + 1, c = a + cols + 1, d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("mark", new THREE.Float32BufferAttribute(mark, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};
const marked = (geometry) => {
  if (!geometry.attributes.mark) geometry.setAttribute("mark", new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
  return geometry.index ? geometry.toNonIndexed() : geometry;
};
const joined = (list) => mergeGeometries(list.map(marked), false);
const cast = (mesh) => { mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh; };
// a tapering round piece from 0 up to `long` along y, a little swollen in the middle
const limb = (thick, thin, long, swell = 0.12, sides = 14) => {
  const points = [];
  for (let n = 0; n <= 12; n += 1) {
    const s = n / 12;
    points.push(new THREE.Vector2((mix(thick, thin, s) + Math.sin(Math.PI * s) ** 1.4 * swell) * Math.min(1, 0.55 + Math.sin(Math.PI * clamp(s * 0.92 + 0.04)) * 1.4), s * long));
  }
  return new THREE.LatheGeometry(points, sides);
};
const hairs = (count, long, thick, place, seed) => {
  const list = [];
  for (let n = 0; n < count; n += 1) {
    const [at, way] = place(n / count, hash(seed + n), hash(seed + n + 0.5));
    const hair = new THREE.ConeGeometry(thick, long * (0.6 + hash(seed + n + 0.2) * 0.8), 3, 1, true);
    hair.translate(0, long * 0.4, 0);
    hair.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.normalize()));
    list.push(hair.translate(at.x, at.y, at.z));
  }
  return list;
};

// ---------- the shell's shape ----------
// half width, height of the top and height of the rim, along the shell case from its front (v 0) to its tip (v 1)
const WIDE = [[0, 1.95], [0.1, 2.33], [0.32, 2.28], [0.6, 1.86], [0.82, 1.1], [0.95, 0.46], [1, 0.08]];
const HIGH = [[0, 3.35], [0.25, 3.95], [0.55, 3.65], [0.8, 2.85], [1, 1.75]];
const RIM = [[0, 1.55], [0.3, 1.3], [0.7, 1.4], [1, 1.62]];
const along = (table, v) => {
  let n = 0;
  while (n < table.length - 2 && table[n + 1][0] < v) n += 1;
  const [a, b] = [table[n], table[n + 1]], u = clamp((v - a[0]) / (b[0] - a[0]));
  return mix(a[1], b[1], u * u * (3 - 2 * u) * 0.5 + u * 0.5);
};
const FRONT = 1.3, TAIL = -5.4;
// a point of a shell case: u 0 at the seam on the back, 1 at the rim
const shellAt = (side, u, v, off = 0) => {
  const turn = u * 1.62, wide = along(WIDE, v) + off, top = along(HIGH, v) + off, rim = along(RIM, v);
  const x = Math.sin(Math.min(turn, Math.PI / 2)) ** 0.92 * wide - Math.max(0, turn - Math.PI / 2) * wide * 0.5;
  const y = rim + (top - rim) * Math.max(0, Math.cos(turn)) ** 0.82 - Math.max(0, turn - Math.PI / 2) * 1.6;
  return V(side * (x + 0.012), y, mix(FRONT, TAIL, v));
};

export function buildBody() {
  const group = new THREE.Group(), body = new THREE.Group();     // `body` rides on the legs: it dips, leans and pitches
  group.add(body);
  const caseSkin = jewel({bump: pitMap(7, 3), bumpScale: 2.2, stripe: 1});
  const plateSkin = jewel({bump: pitMap(0, 9), bumpScale: 2.6, stripe: 1});
  const limbSkin = jewel({bump: pitMap(0, 21, 512), bumpScale: 1.2, warm: 0.62, rough: 0.3});
  const bellySkin = jewel({bump: pitMap(0, 33, 512), bumpScale: 1.0, warm: 0.6, rough: 0.34});
  const dark = new THREE.MeshPhysicalMaterial({color: 0x14100c, roughness: 0.35, metalness: 0.5, clearcoat: 0.8});
  const hair = new THREE.MeshStandardMaterial({color: 0xc9a45a, roughness: 0.55, metalness: 0.3});

  // ---------- the two shell cases, each hinged at its front, near the seam ----------
  const cases = [-1, 1].map((side) => {
    const hinge = new THREE.Group(), inner = new THREE.Group();
    hinge.position.set(side * 0.5, 3.0, FRONT);
    inner.position.copy(hinge.position).negate();
    const shell = surface(48, 90, (u, v) => shellAt(side, u, v), [1, 2.2]);
    const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length: 24}, (_, n) => shellAt(side, 1, n / 23))), 60, 0.09, 8);
    const seam = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length: 24}, (_, n) => shellAt(side, 0.004, n / 23, 0.01))), 60, 0.04, 6);
    const front = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length: 16}, (_, n) => shellAt(side, n / 15, 0.004, 0.02))), 30, 0.07, 8);
    inner.add(cast(new THREE.Mesh(shell, caseSkin)), cast(new THREE.Mesh(joined([rim, front]), limbSkin)), cast(new THREE.Mesh(marked(seam), dark)));
    hinge.add(inner);
    body.add(hinge);
    return {hinge, side};
  });

  // ---------- the back under the cases, and the belly with its rings ----------
  const under = surface(36, 60, (u, v) => {
    const turn = mix(-Math.PI / 2, Math.PI / 2, u), z = mix(FRONT + 0.2, TAIL + 0.6, v);
    const wide = along(WIDE, v) * 0.82;
    return V(Math.sin(turn) * wide, 1.9 + Math.cos(turn) * (along(HIGH, v) - 2.4) * 0.7, z);
  });
  body.add(cast(new THREE.Mesh(under, dark)));
  const belly = surface(40, 120, (u, v) => {
    const turn = mix(Math.PI / 2, Math.PI * 1.5, u), z = mix(3.3, TAIL + 0.45, v);
    const wide = (z > FRONT ? mix(1.9, 1.5, clamp((z - FRONT) / 2)) : along(WIDE, clamp((FRONT - z) / (FRONT - TAIL))) * 0.93);
    const ring = 1 - smooth(0.0, 0.16, Math.abs(((v * 7.3) % 1) - 0.08)) * 0.09 + 0.09;
    return V(Math.sin(turn) * wide, 1.75 + Math.cos(turn) * Math.min(0.85, wide * 0.5) * (2 - ring), z);
  }, [2, 3]);
  body.add(cast(new THREE.Mesh(belly, bellySkin)));

  // ---------- the neck shield ----------
  const shield = surface(56, 30, (u, v) => {
    const turn = mix(-1.9, 1.9, u), z = mix(FRONT - 0.05, 3.35, v);
    const wide = mix(2.12, 1.28, smooth(0, 1, v) ** 1.1), top = mix(3.25, 2.8, v) + Math.sin(Math.PI * v) * 0.14, rim = mix(1.6, 1.85, v);
    const flat = Math.min(Math.abs(turn), Math.PI / 2);
    return V(Math.sign(turn) * (Math.sin(flat) ** 0.9 * wide - Math.max(0, Math.abs(turn) - Math.PI / 2) * 0.6), rim + (top - rim) * Math.max(0, Math.cos(turn)) ** 0.75 - Math.max(0, Math.abs(turn) - Math.PI / 2) * 1.2, z);
  }, [1.6, 1]);
  const collar = [0, 1].map((end) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length: 17}, (_, n) => {
    const turn = mix(-1.6, 1.6, n / 16), wide = end ? 1.28 : 2.12, top = end ? 2.8 : 3.25, rim = end ? 1.85 : 1.6;
    return V(Math.sin(turn) * wide, rim + (top - rim) * Math.max(0, Math.cos(turn)) ** 0.75, end ? 3.35 : FRONT - 0.05);
  })), 40, 0.09, 8));
  body.add(cast(new THREE.Mesh(shield, plateSkin)), cast(new THREE.Mesh(joined(collar), limbSkin)));
  // the little shield between the cases' fronts
  body.add(cast(new THREE.Mesh(marked(new THREE.SphereGeometry(0.34, 20, 12).scale(1, 0.5, 1.3).translate(0, 3.26, FRONT - 0.3)), plateSkin)));

  // ---------- the head ----------
  const head = new THREE.Group();
  head.position.set(0, 2.25, 3.35);
  const skull = new THREE.SphereGeometry(1, 40, 28).scale(1.12, 0.82, 0.95).translate(0, -0.05, 0.42);
  const brow = new THREE.SphereGeometry(0.5, 24, 16).scale(1.3, 0.62, 1).translate(0, 0.4, 0.75);
  const snout = new THREE.SphereGeometry(0.55, 24, 16).scale(1.15, 0.6, 0.9).translate(0, -0.3, 1.12);
  head.add(cast(new THREE.Mesh(joined([skull, brow, snout]), plateSkin)));
  const facets = (() => {
    const picture = Object.assign(document.createElement("canvas"), {width: 512, height: 256});
    const pen = picture.getContext("2d");
    pen.fillStyle = "#000"; pen.fillRect(0, 0, 512, 256);
    for (let row = 0; row < 40; row += 1) for (let col = 0; col < 60; col += 1) {
      const x = col * 9 + (row % 2) * 4.5, y = row * 7;
      const fade = pen.createRadialGradient(x, y, 0, x, y, 5);
      fade.addColorStop(0, "#fff"); fade.addColorStop(1, "#000");
      pen.fillStyle = fade; pen.beginPath(); pen.arc(x, y, 4.6, 0, 7); pen.fill();
    }
    return new THREE.CanvasTexture(picture);
  })();
  const eye = new THREE.MeshPhysicalMaterial({color: 0x4a2208, metalness: 0.55, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02, bumpMap: facets, bumpScale: 1.6, envMapIntensity: 1.8});
  for (const side of [-1, 1]) {
    const ball = cast(new THREE.Mesh(new THREE.SphereGeometry(0.56, 40, 30).scale(0.82, 0.95, 1.12), eye));
    ball.position.set(side * 0.86, 0.1, 0.62);
    ball.rotation.y = side * 0.4;
    const lid = cast(new THREE.Mesh(marked(new THREE.TorusGeometry(0.54, 0.07, 8, 40).scale(1.1, 0.96, 1).rotateY(side * (Math.PI / 2 - 0.35))), limbSkin));
    lid.position.set(side * 0.82, 0.1, 0.6);
    head.add(ball, lid);
    // the jaws, small and curved
    const jaw = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(side * 0.34, -0.42, 1.45), V(side * 0.42, -0.52, 1.75), V(side * 0.2, -0.56, 2.0), V(side * 0.05, -0.55, 2.02)]), 16, 0.1, 8);
    head.add(cast(new THREE.Mesh(jaw, dark)), cast(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(side * 0.22, -0.55, 1.4), V(side * 0.46, -0.85, 1.7), V(side * 0.36, -0.92, 2.0)]), 14, 0.055, 6), dark)));
  }
  // ---------- the feelers: eleven joints, the outer ones toothed like a comb ----------
  const feelers = [-1, 1].map((side) => {
    const root = new THREE.Group();
    root.position.set(side * 0.46, 0.42, 1.2);
    const joints = [];
    let parent = root;
    for (let n = 0; n < 11; n += 1) {
      const joint = new THREE.Group();
      const long = n === 0 ? 0.62 : 0.34;
      joint.position.y = n === 0 ? 0 : n === 1 ? 0.62 : 0.34;
      const pieces = [limb(0.075, 0.095, long * 0.95, 0.02, 8), new THREE.SphereGeometry(0.085, 8, 6).translate(0, long, 0)];
      if (n > 3) pieces.push(new THREE.ConeGeometry(0.13 - (n - 4) * 0.006, 0.34, 6).scale(1, 1, 0.45).rotateZ(-side * 1.9).translate(side * 0.16, long * 0.72, 0));
      joint.add(cast(new THREE.Mesh(joined(pieces), n < 3 ? limbSkin : dark)));
      parent.add(joint);
      joints.push(joint);
      parent = joint;
    }
    head.add(root);
    return {root, joints, side};
  });
  body.add(head);

  // ---------- the wings, clear skin folded under the cases ----------
  const wingMap = (() => {
    const picture = Object.assign(document.createElement("canvas"), {width: 1024, height: 320});
    const pen = picture.getContext("2d");
    const outline = () => { pen.beginPath(); pen.moveTo(0, 130); pen.bezierCurveTo(240, 6, 760, 0, 1010, 120); pen.bezierCurveTo(960, 260, 560, 316, 250, 270); pen.bezierCurveTo(100, 240, 20, 200, 0, 170); pen.closePath(); };
    outline(); pen.clip();
    pen.fillStyle = "rgba(190,200,190,0.3)"; pen.fillRect(0, 0, 1024, 320);
    pen.strokeStyle = "rgba(70,40,14,0.9)"; pen.lineCap = "round";
    for (const [ex, ey, w, bend] of [[1000, 112, 11, -60], [880, 70, 7, -40], [900, 210, 6, 10], [680, 285, 6, 40], [430, 290, 5, 40], [560, 20, 5, -40]]) {
      pen.lineWidth = w; pen.beginPath(); pen.moveTo(0, 150); pen.quadraticCurveTo(ex * 0.5, 150 + bend, ex, ey); pen.stroke();
    }
    pen.lineWidth = 2;
    for (let n = 0; n < 90; n += 1) { const x = hash(n) * 1000, y = 40 + hash(n + 0.5) * 250; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 40 + hash(n + 1) * 60, y + (hash(n + 2) - 0.5) * 80); pen.stroke(); }
    outline(); pen.lineWidth = 9; pen.stroke();
    const map = new THREE.CanvasTexture(picture);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  })();
  const film = new THREE.MeshPhysicalMaterial({map: wingMap, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.12, metalness: 0.2, iridescence: 1, iridescenceIOR: 1.8, emissive: 0x404038, emissiveMap: wingMap, envMapIntensity: 1.6});
  const wings = [-1, 1].map((side) => {
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.9, 24, 8).translate(4.3, 0, 0).rotateX(-Math.PI / 2), film);
    wing.position.set(side * 0.75, 2.85, 0.7);
    wing.frustumCulled = false;
    body.add(wing);
    return {wing, side, rest: wing.geometry.attributes.position.array.slice()};
  });

  // ---------- the six legs ----------
  // where each joins the body, where its foot rests, and the lengths of thigh, shin and foot
  const PLAN = [
    {z: 2.35, home: [3.5, 4.5], thigh: 2.15, shin: 2.15, toe: 1.25},
    {z: 0.35, home: [4.55, 0.3], thigh: 2.45, shin: 2.4, toe: 1.3},
    {z: -1.25, home: [3.9, -4.3], thigh: 2.9, shin: 2.95, toe: 1.5},
  ];
  const legs = [];
  for (const side of [-1, 1]) {
    PLAN.forEach((plan, pair) => {
      const thigh = cast(new THREE.Mesh(joined([limb(0.24, 0.2, plan.thigh, 0.2), new THREE.SphereGeometry(0.3, 16, 12), new THREE.SphereGeometry(0.22, 12, 10).translate(0, plan.thigh, 0)]), limbSkin));
      const spurs = [-1, 1].map((k) => new THREE.ConeGeometry(0.06, 0.42, 6).rotateX(Math.PI - k * 0.6).translate(0, plan.shin - 0.05, k * 0.17));
      const teeth = Array.from({length: 6}, (_, n) => new THREE.ConeGeometry(0.05, 0.2, 5).rotateX(1.9).translate(0, 0.5 + n * (plan.shin - 0.7) / 6, -0.17));
      const shin = cast(new THREE.Mesh(joined([limb(0.19, 0.13, plan.shin, 0.045), ...spurs, ...teeth]), limbSkin));
      const shinHair = cast(new THREE.Mesh(mergeGeometries(hairs(90, 0.36, 0.014, (s, a, b) => {
        const turn = a * 6.283, at = V(Math.cos(turn) * 0.14, s * plan.shin, Math.sin(turn) * 0.14);
        return [at, V(Math.cos(turn), 0.9 + b, Math.sin(turn))];
      }, side * 10 + pair), false), hair));
      shin.add(shinHair);
      // five small joints along the ground, and two hooks at the end
      const bits = [];
      let far = 0;
      [0.34, 0.2, 0.18, 0.15, 0.3].forEach((share, n) => {
        const long = share / 1.17 * plan.toe;
        bits.push(limb(0.085, n === 4 ? 0.07 : 0.135, long, 0.02, 10).translate(0, far, 0));
        bits.push(new THREE.SphereGeometry(0.1, 8, 6).translate(0, far, 0));
        far += long;
      });
      for (const k of [-1, 1]) bits.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(k * 0.04, far - 0.04, 0), V(k * 0.17, far + 0.16, 0.06), V(k * 0.24, far + 0.24, -0.08), V(k * 0.22, far + 0.2, -0.22)]), 14, 0.038, 6));
      const foot = cast(new THREE.Mesh(joined(bits), limbSkin));
      foot.add(cast(new THREE.Mesh(mergeGeometries(hairs(70, 0.16, 0.012, (s, a) => [V((a - 0.5) * 0.16, s * plan.toe, -0.07), V((a - 0.5) * 0.8, 0.5, -1)], side * 40 + pair), false), hair)));
      group.add(thigh, shin, foot);
      legs.push({side, pair, plan, thigh, shin, foot, hip: V(side * 0.95, 1.35, plan.z), home: V(side * plan.home[0], 0, plan.home[1]), group: (pair + (side < 0 ? 0 : 1)) % 2});
    });
  }

  // ---------- poses ----------
  const point = (mesh, from, to, side) => {
    const way = to.clone().sub(from).normalize();
    mesh.position.copy(from);
    // the flat of the limb turns forward, so teeth and hairs keep their side
    const x = V(0, 0, 1).cross(way).negate();
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    const z = x.clone().cross(way).normalize();
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, way, z));
  };
  // a foot lies along its way with its sole and its two hooks down, both hooks beside each other: one under the other goes into the floor
  const layFoot = (mesh, from, to) => {
    const way = to.clone().sub(from).normalize();
    mesh.position.copy(from);
    const x = way.clone().cross(V(0, 1, 0));
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, way, x.clone().cross(way).normalize()));
  };
  const SOLE = 0.34;                      // how far the middle of a foot's end stands over the ground: the hooks and hairs under it need that room
  // `feet`: where each foot stands on the ground, in the group's own measure; the body's matrix says where the hips are.
  // `roomOver(point)`: how far a point is over what lies under it, so that a heel is never laid into an edge or a heap
  const setLegs = (feet, roomOver = null) => {
    body.updateMatrix();
    legs.forEach((leg, n) => {
      const hip = leg.hip.clone().applyMatrix4(body.matrix), tip = feet[n].clone().add(V(0, SOLE, 0));
      const out = V(tip.x - hip.x, 0, tip.z - hip.z).normalize();
      // the ankle stands exactly a foot's length back from the tip, a little higher: a foot longer than its room runs into the floor
      let rise = Math.max(0.12, 0.36 - tip.y * 0.1);
      const heelAt = () => tip.clone().addScaledVector(out, -Math.sqrt(leg.plan.toe ** 2 - rise ** 2)).add(V(0, rise, 0));
      let ankle = heelAt();
      for (let step = 0; roomOver && step < 4; step += 1) {
        const room = roomOver(ankle);
        if (room > 0.24) break;
        rise = Math.min(leg.plan.toe * 0.97, rise + 0.28 - room);
        ankle = heelAt();
      }
      const reach = ankle.clone().sub(hip);
      const a = leg.plan.thigh, b = leg.plan.shin, far = clamp(reach.length(), Math.abs(a - b) + 0.05, a + b - 0.02);
      reach.normalize();
      const along_ = (a * a - b * b + far * far) / (2 * far), high = Math.sqrt(Math.max(0, a * a - along_ * along_));
      // the knee rises and leans outward
      const bend = V(out.x * 0.35, 1, out.z * 0.35).addScaledVector(reach, -V(out.x * 0.35, 1, out.z * 0.35).dot(reach)).normalize();
      const knee = hip.clone().addScaledVector(reach, along_).addScaledVector(bend, high);
      const end = hip.clone().addScaledVector(reach, far);
      point(leg.thigh, hip, knee, leg.side);
      point(leg.shin, knee, end, leg.side);
      layFoot(leg.foot, end, tip);
    });
  };
  // the feet at rest under a standing body
  const restFeet = () => legs.map((leg) => leg.home.clone().add(V(0, 0.08, 0)));
  // `open` 0 to 1: the cases lift and swing out; `fly` 0 to 1: the wings stretch out and beat
  const setShell = (open, fly, t) => {
    for (const {hinge, side} of cases) hinge.rotation.set(open * 0.5,-side * open * 0.55, side * open * 0.75, "YXZ");
    for (const {wing, side, rest} of wings) {
      wing.visible = fly > 0.01 || open > 0.35;
      const beat = Math.sin(t * 61 + side) * fly;
      wing.rotation.set(0, side > 0 ? mix(Math.PI / 2, 0.12, fly) : mix(Math.PI / 2, Math.PI - 0.12, fly), side * (0.06 + beat * 0.62 * fly), "YZX");
      wing.scale.set(mix(0.62, 1, fly), 1, mix(0.55, 1, fly));
      const spot = wing.geometry.attributes.position;
      for (let n = 0; n < spot.count; n += 1) spot.setY(n, rest[n * 3 + 1] + Math.sin(t * 61 - rest[n * 3] * 0.45) * rest[n * 3] * 0.05 * fly);
      spot.needsUpdate = true;
    }
  };
  // the feelers wave; `lift` raises them, `twitch` shakes them on a beat
  const setFeelers = (t, lift = 0, twitch = 0) => {
    for (const {root, joints, side} of feelers) {
      root.rotation.set(0.95 - lift * 0.55 + Math.sin(t * 2.3 + side) * 0.1 - twitch * 0.2, 0, -side * (0.55 + Math.sin(t * 1.7 + side * 2) * 0.14), "XZY");
      joints.forEach((joint, n) => joint.rotation.set(n === 1 ? 0.5 : 0.045 + Math.sin(t * 3.1 - n * 0.5 + side) * 0.025 + twitch * Math.sin(n + t * 30) * 0.02, 0, -side * (n === 1 ? 0.1 : 0.02)));
    }
  };
  // `shift` turns every colour of the shell, `glow` makes it shine by itself
  const setSkin = (shift, glow = 0) => {
    for (const material of [caseSkin, plateSkin, limbSkin, bellySkin]) { material.userData.uniforms.shift.value = shift; material.userData.uniforms.glow.value = glow; }
  };
  setFeelers(0);
  setShell(0, 0, 0);
  setLegs(restFeet());

  return {group, body, head, legs, setLegs, restFeet, setShell, setFeelers, setSkin};
}

// ---------- the walk ----------
// Three feet stand while three move. `pathAt(d)` gives {x, z, yaw} after `d` units of way; a standing foot keeps its spot on
// the floor, so it cannot slide. `settle(spot)` moves a spot a foot cannot stand on, such as an edge; `heightAt(x, z)`: how high the ground is
export const buildGait = (beetle, pathAt, {settle = (spot) => spot, heightAt = () => 0, stride = 3.2} = {}) => {
  const spot = V(), place = (d, leg) => {
    const at = pathAt(d), cos = Math.cos(at.yaw), sin = Math.sin(at.yaw);
    const one = settle(V(at.x + leg.home.x * cos + leg.home.z * sin, 0, at.z - leg.home.x * sin + leg.home.z * cos));
    one.y = heightAt(one.x, one.z) + 0.08;
    return one;
  };
  return (d) => beetle.legs.map((leg) => {
    const turns = d / stride + leg.group * 0.5, phase = turns - Math.floor(turns);
    const middle = d - (phase - 0.25) * stride;                 // the way at which this stand is at its middle
    if (phase < 0.5) return {world: place(middle, leg), lift: 0, stands: true};
    const u = (phase - 0.5) * 2, from = place(middle, leg), to = place(middle + stride, leg);
    const world = spot.copy(from).lerp(to, smooth(0, 1, u)).clone();
    // going up it is lifted before it goes forward, going down it goes forward first
    world.y = mix(from.y, to.y, to.y > from.y ? smooth(0, 0.42, u) : smooth(0.58, 1, u)) + Math.sin(u * Math.PI) * 0.95;
    return {world, lift: Math.sin(u * Math.PI), stands: false};
  });
};
