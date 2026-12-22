// The gang of `scream`: towers of loudspeakers and amplifiers stacked by hand, each listening to one frequency, with cables, torn posters
// and lamps; and crowds of punks with raised fists between them.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {NOISE} from "./scream-glsl.js";
import {clamp, mix, smooth} from "./song.js";

export const TOWERS = 11;
const PINK = new THREE.Color(1.0, 0.05, 0.38), GOLD = new THREE.Color(1.0, 0.68, 0.02), WHITE = new THREE.Color(0.9, 0.95, 1.0);

const paint = (geometry, colour) => {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new THREE.Color(colour), list = new Float32Array(flat.attributes.position.count * 3);
  for (let i = 0; i < list.length; i += 3) c.toArray(list, i);
  flat.setAttribute("color", new THREE.BufferAttribute(list, 3));
  flat.deleteAttribute("uv");
  return flat;
};

// One loudspeaker of radius 1 facing +z: a steel ring with screws, a soft surround, a paper cone and its cap
function buildDriver() {
  const lathe = (points, colour) => paint(new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), 36).rotateX(Math.PI / 2), colour);
  const parts = [
    lathe([[1.13, -0.05], [1.13, 0.1], [1.07, 0.15], [0.99, 0.12], [0.98, 0.02]], 0x8b8c98),
    lathe([[0.98, 0.02], [0.93, 0.13], [0.86, 0.14], [0.8, 0.02]], 0x0d0c12),
    lathe([[0.8, 0.02], [0.6, -0.12], [0.42, -0.24], [0.3, -0.3]], 0x35333f),
    lathe([[0.3, -0.3], [0.28, -0.2], [0.18, -0.11], [0.001, -0.08]], 0x9a9cab),
  ];
  for (let k = 0; k < 3; k += 1) parts.push(paint(new THREE.TorusGeometry(0.42 + k * 0.14, 0.012, 5, 36).translate(0, 0, -0.235 + k * 0.078), 0x15141c));
  for (let k = 0; k < 8; k += 1) parts.push(paint(new THREE.SphereGeometry(0.045, 8, 6).translate(Math.cos(k * Math.PI / 4) * 1.06, Math.sin(k * Math.PI / 4) * 1.06, 0.14), 0xd8d8e0));
  return mergeGeometries(parts);
}

function buildDriverMaterial(punch) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.38, metalness: 0.55, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.punch = punch;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float punch; varying float vIn;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float out_ = 1.0 - smoothstep(0.25, 0.92, length(position.xy));
        transformed.z += punch * out_ * 0.55; vIn = out_;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float punch; varying float vIn;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.06, 0.4) * max(0.0, punch) * vIn * (1.0 - vIn) * 0.9;`);
  };
  material.customProgramCacheKey = () => "scream driver";
  return material;
}

// Black vinyl and painted wood with scuffs
function buildTolex(colour) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness: 0.55, metalness: 0.2});
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vAt;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float scuff = smoothstep(0.55, 0.78, fbm3(vAt * 0.9));
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.7 + 0.7 * noise3(vAt * 9.0)), vec3(0.22, 0.2, 0.19), scuff * 0.55);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - scuff * 0.25 + (noise3(vAt * 3.0) - 0.5) * 0.3, 0.2, 0.9);");
  };
  material.customProgramCacheKey = () => "scream tolex";
  return material;
}

const canvasTexture = (wide, high, draw) => {
  const canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high});
  draw(canvas.getContext("2d"), wide, high);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

const LOUD = "'Arial Black', Impact, 'Helvetica Neue', sans-serif";

// A concert poster with halftone dots, ink splashes and torn borders
function posterTexture(random, kind) {
  return canvasTexture(384, 512, (pen, wide, high) => {
    const [paper, ink, accent] = [["#f2c200", "#141016", "#e0145c"], ["#e0145c", "#140b14", "#ffd21a"], ["#e9e4da", "#17121a", "#e0145c"]][kind % 3];
    pen.beginPath();
    pen.moveTo(8, 10 + random() * 20);
    for (let x = 40; x <= wide; x += 34) pen.lineTo(x - 8, 6 + random() * 26);
    for (let y = 40; y <= high; y += 40) pen.lineTo(wide - 6 - random() * 22, y);
    for (let x = wide; x >= 0; x -= 30) pen.lineTo(x, high - 8 - random() * (x > wide * 0.6 ? 90 : 24));
    for (let y = high; y > 0; y -= 40) pen.lineTo(6 + random() * 18, y);
    pen.closePath();
    pen.clip();
    pen.fillStyle = paper;
    pen.fillRect(0, 0, wide, high);
    pen.fillStyle = accent;
    for (let y = 0; y < high; y += 12) for (let x = (y / 12) % 2 * 6; x < wide; x += 12) {
      pen.beginPath();
      pen.arc(x, y, clamp(5.6 * (y / high - 0.25), 0, 5), 0, 7);
      pen.fill();
    }
    pen.fillStyle = ink;
    for (let k = 0; k < 26; k += 1) {
      const x = random() * wide, y = high * (0.3 + random() * 0.4), r = random() ** 3 * 22;
      pen.beginPath();
      pen.arc(x, y, r, 0, 7);
      pen.fill();
    }
    // a raised fist
    pen.save();
    pen.translate(wide / 2, high * 0.52);
    pen.rotate((random() - 0.5) * 0.2);
    pen.beginPath();
    pen.moveTo(-42, 120);
    pen.lineTo(-52, 20);
    pen.lineTo(-74, -20);
    pen.lineTo(-62, -62);
    pen.lineTo(62, -70);
    pen.lineTo(72, -8);
    pen.lineTo(48, 30);
    pen.lineTo(44, 120);
    pen.fill();
    for (let k = 0; k < 4; k += 1) { pen.beginPath(); pen.roundRect(-62 + k * 32, -100 - (k === 1 || k === 2 ? 8 : 0), 28, 50, 12); pen.fill(); }
    pen.strokeStyle = paper;
    pen.lineWidth = 7;
    pen.beginPath();
    pen.moveTo(-58, -28);
    pen.lineTo(30, -34);
    pen.lineTo(48, -4);
    pen.stroke();
    pen.restore();
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = `900 96px ${LOUD}`;
    pen.fillStyle = ink;
    const word = ["SCREAM", "LET IT OUT", "MY VOICE"][kind % 3];
    pen.save();
    pen.translate(wide / 2, 76);
    pen.rotate(-0.05);
    pen.fillText(word, 0, 0, wide - 36);
    pen.restore();
    pen.fillRect(30, high - 116, wide - 60, 56);
    pen.fillStyle = paper;
    pen.font = `900 34px ${LOUD}`;
    pen.fillText(["TILL THE SKY BREAKS", "OPEN YOUR MOUTH", "MY KNIFE"][kind % 3], wide / 2, high - 87, wide - 80);
  });
}

// PJ ABSI sprayed through a stencil on the face of an amplifier
function stencilTexture(random) {
  return canvasTexture(1024, 320, (pen, wide, high) => {
    pen.fillStyle = "#17141c";
    pen.fillRect(0, 0, wide, high);
    pen.fillStyle = "rgba(255,210,30,0.1)";
    for (let k = 0; k < 900; k += 1) pen.fillRect(random() * wide, high * 0.5 + (random() - 0.5) * random() * high, 2 + random() * 3, 2 + random() * 3);
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = `900 200px ${LOUD}`;
    pen.fillStyle = "#ffd21a";
    pen.fillText("PJ ABSI", wide / 2, high / 2 + 8, wide - 90);
    pen.fillStyle = "#17141c";
    for (let x = 150; x < wide - 90; x += 121) pen.fillRect(x, 0, 9, high);
    pen.fillStyle = "#ffd21a";
    for (let k = 0; k < 14; k += 1) { const x = 90 + random() * (wide - 180); pen.fillRect(x, high * 0.78, 3 + random() * 5, random() * 50); }
    pen.strokeStyle = "#e0145c";
    pen.lineWidth = 12;
    pen.strokeRect(14, 14, wide - 28, high - 28);
  });
}

export function buildTowers(random) {
  const group = new THREE.Group();
  const driver = buildDriver();
  const tolexList = [buildTolex(0x141219), buildTolex(0x1c1a22), buildTolex(0x2a0f1e)];
  const trim = new THREE.MeshStandardMaterial({color: 0xaaa9b6, roughness: 0.3, metalness: 0.95});
  const grille = new THREE.MeshStandardMaterial({color: 0x07060a, roughness: 0.8, metalness: 0.3});
  const knob = new THREE.MeshStandardMaterial({color: 0xd9c9a0, roughness: 0.25, metalness: 0.9});
  const boxCache = new Map();
  const box = (w, h, d, r) => {
    const key = `${w},${h},${d}`;
    if (!boxCache.has(key)) boxCache.set(key, new RoundedBoxGeometry(w, h, d, 2, r));
    return boxCache.get(key);
  };
  const metal = new THREE.BoxGeometry(1, 1, 1);
  const lamp = new THREE.BoxGeometry(1, 1, 1);
  const posters = [0, 1, 2].map((kind) => new THREE.MeshStandardMaterial({map: posterTexture(random, kind), alphaTest: 0.5, roughness: 0.85, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.16}));
  for (const material of posters) material.emissiveMap = material.map;
  const stencil = stencilTexture(random);

  const list = [];
  for (let n = 0; n < TOWERS; n += 1) {
    // round the colossus, with a way left open in front of her
    const turn = mix(0.68, Math.PI * 2 - 0.68, n / (TOWERS - 1)) + (random() - 0.5) * 0.12;
    const far = 82 + (random() - 0.5) * 14;
    const home = new THREE.Vector3(Math.sin(turn) * far, 0, Math.cos(turn) * far);
    const pivot = new THREE.Group(), body = new THREE.Group();
    pivot.add(body);
    group.add(pivot);
    pivot.position.copy(home);
    pivot.scale.setScalar(1.3);
    // their fronts to the crowd that comes from ahead of her, each turned a little its own way
    pivot.rotation.y = Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.24 + (random() - 0.5) * 0.3;
    const punch = {value: 0};
    const driverMaterial = buildDriverMaterial(punch);
    const places = [], metalPlaces = [], lampList = [];
    let y = 0, drift = 0;
    const tall = 4 + Math.floor(random() * 2);
    const drivers = [];
    for (let k = 0; k < tall; k += 1) {
      const isHead = k === tall - 1 && random() < 0.5;
      const wide = Math.round(isHead ? 7 + random() * 2 : 11 - k * 1.0 + random() * 2.4), high = Math.round(isHead ? 3 : k === 0 ? 8 : 5 + random() * 2.5), deep = 6;
      drift += (random() - 0.5) * 1.5;
      drift *= 0.7;
      const cab = new THREE.Group();
      cab.position.set(drift, y + high / 2, (random() - 0.5) * 0.9);
      cab.rotation.set(0, (random() - 0.5) * 0.3, (random() - 0.5) * 0.05);
      const shell = new THREE.Mesh(box(wide, high, deep, 0.35), tolexList[(n + k) % 3]);
      shell.castShadow = shell.receiveShadow = true;
      cab.add(shell);
      const front = deep / 2;
      // a frame round the front and steel corners
      for (const [w, h, x, yy] of [[wide - 0.5, 0.18, 0, high / 2 - 0.28], [wide - 0.5, 0.18, 0, -high / 2 + 0.28], [0.18, high - 0.5, wide / 2 - 0.28, 0], [0.18, high - 0.5, -wide / 2 + 0.28, 0]]) {
        const rail = new THREE.Mesh(metal, trim);
        rail.scale.set(w, h, 0.14);
        rail.position.set(x, yy, front + 0.04);
        cab.add(rail);
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        const corner = new THREE.Mesh(box(1, 1, 1, 0.3), trim);
        corner.position.set(sx * (wide / 2 - 0.36), sy * (high / 2 - 0.36), sz * (front - 0.36));
        cab.add(corner);
      }
      const inner = new THREE.Mesh(metal, grille);
      inner.scale.set(wide - 1, high - 1, 0.08);
      inner.position.z = front + 0.01;
      cab.add(inner);
      if (isHead) {
        for (let i = 0; i < 6; i += 1) {
          const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.5, 14), knob);
          dial.rotation.x = Math.PI / 2;
          dial.position.set(mix(-wide / 2 + 1.2, wide / 2 - 1.2, i / 5), -0.7, front + 0.25);
          cab.add(dial);
        }
      } else {
        const four = high >= 6 && random() < 0.4;
        const radius = four ? Math.min(high, wide) * 0.19 : Math.min((high - 1.4) / 2.3, (wide - 2) / 4.6);
        const spots = four ? [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => [a * wide * 0.22, b * high * 0.22])
          : radius * 4.8 < wide - 1 ? [[-wide * 0.23, 0], [wide * 0.23, 0]] : [[0, 0]];
        for (const [x, yy] of spots) drivers.push({cab, x, y: yy, z: front + 0.12, radius});
      }
      body.add(cab);
      if (k === 1 && random() < 0.85 && n !== 0) {
        const poster = new THREE.Mesh(new THREE.PlaneGeometry(high * 0.68, high * 0.9), posters[n % 3]);
        poster.position.set((random() < 0.5 ? -1 : 1) * wide * 0.3, -0.2, front + 0.55);
        poster.rotation.z = (random() - 0.5) * 0.3;
        cab.add(poster);
      }
      y += high + 0.04;
      cab.userData = {wide, high, deep};
    }
    body.updateMatrixWorld(true);
    pivot.updateMatrixWorld(true);
    // the drivers of one tower in one mesh, so they punch together
    const mesh = new THREE.InstancedMesh(driver, driverMaterial, drivers.length);
    const place = new THREE.Object3D();
    drivers.forEach(({cab, x, y: yy, z, radius}, i) => {
      place.position.set(x, yy, z).applyMatrix4(cab.matrix);
      place.quaternion.copy(cab.quaternion);
      place.scale.setScalar(radius);
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
    });
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    body.add(mesh);
    // the column of lamps beside it: its level is this tower's frequency
    const LAMPS = 18;
    const column = new THREE.InstancedMesh(lamp, new THREE.MeshBasicMaterial({color: 0xffffff}), LAMPS);
    const step = (y - 1) / LAMPS;
    const beside = random() < 0.5 ? -1 : 1;
    for (let i = 0; i < LAMPS; i += 1) {
      place.position.set(beside * 7.2, 1 + i * step, 1.6);
      place.quaternion.identity();
      place.scale.set(1.5, step * 0.66, 0.6);
      place.updateMatrix();
      column.setMatrixAt(i, place.matrix);
      column.setColorAt(i, WHITE);
    }
    const mast = new THREE.Mesh(metal, grille);
    mast.scale.set(1.9, y - 0.2, 0.5);
    mast.position.set(beside * 7.2, y / 2, 1.2);
    body.add(mast, column);
    // a horn and a lamp on top
    const horn = new THREE.Mesh(new THREE.LatheGeometry([[0.4, 0], [0.55, 1.2], [1.0, 2.3], [2.1, 3.2], [2.3, 3.25]].map(([r, z]) => new THREE.Vector2(r, z)), 28).rotateX(Math.PI / 2), trim);
    horn.material = trim;
    horn.position.set((random() - 0.5) * 3, y + 1.6, 0);
    horn.rotation.set((random() - 0.5) * 0.4, (random() - 0.5) * 0.9, 0);
    horn.castShadow = true;
    const post = new THREE.Mesh(metal, grille);
    post.scale.set(0.5, 2.4, 0.5);
    post.position.set(horn.position.x, y + 0.5, 0.4);
    body.add(horn, post);
    list.push({turn, far, home, pivot, body, punch, column, height: y * 1.3,yaw: pivot.rotation.y, band: n / (TOWERS - 1), phase: random() * 6, beside});
  }
  // the one stencil with her band's name, on the tower at the front right
  {
    const tower = list[0];
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 3.25), new THREE.MeshStandardMaterial({map: stencil, roughness: 0.6, emissive: 0xffffff, emissiveMap: stencil, emissiveIntensity: 0.3}));
    sign.position.set(0, 10.2, 4.7);
    sign.rotation.z = -0.025;
    tower.body.add(sign);
  }

  // cables: from tower to tower, and down onto the plain
  const rubber = new THREE.MeshStandardMaterial({color: 0x0b0a10, roughness: 0.45, metalness: 0.2});
  const cables = new THREE.Group();
  const hang = (a, b, sag) => {
    const middle = a.clone().lerp(b, 0.5);
    middle.y -= sag;
    middle.y = Math.max(0.2, middle.y);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, middle, b), 24, 0.19 + random() * 0.14, 5), rubber);
    mesh.castShadow = true;
    return mesh;
  };
  const top = (t, share = 0.85) => new THREE.Vector3(0, (t.height / 1.3) * share, -2.6).applyMatrix4(t.pivot.matrixWorld);
  for (let n = 0; n < list.length; n += 1) {
    if (n + 1 < list.length) for (let k = 0; k < 2; k += 1) cables.add(hang(top(list[n], 0.55 + random() * 0.4), top(list[n + 1], 0.55 + random() * 0.4), 7 + random() * 12));
    for (let k = 0; k < 3; k += 1) {
      const from = top(list[n], 0.2 + random() * 0.5);
      const to = from.clone().multiplyScalar(0.5 + random() * 0.55).add(new THREE.Vector3((random() - 0.5) * 20, 0, (random() - 0.5) * 20));
      to.y = 0.2;
      cables.add(hang(from, to, 8 + random() * 8));
    }
  }
  group.add(cables);

  const colour = new THREE.Color();
  return {group, list, cables,
    // `level(band)` is how loud that frequency is now, `fallAt(tower)` how far it has tipped over (0 upright, 1 down)
    show(t, {level, beat, kick, fallAt, lift}) {
      list.forEach((tower, n) => {
        const own = clamp(level(tower.band));
        tower.punch.value = Math.pow(own, 1.6) * (0.35 + kick * 1.1) + Math.sin(t * 47 + n) * 0.06 * own;
        const lit = Math.round(clamp(Math.pow(own, 1.25) * 1.12) * 18);
        for (let i = 0; i < 18; i += 1) {
          colour.copy(i < 7 ? GOLD : i < 14 ? PINK : WHITE).multiplyScalar(i < lit ? 2.1 + beat * 1.2 : 0.06);
          tower.column.setColorAt(i, colour);
        }
        tower.column.instanceColor.needsUpdate = true;
        const tip = fallAt(tower, n);
        tower.pivot.position.copy(tower.home);
        tower.pivot.position.y = lift(tower.home.x, tower.home.z);
        // it tips sideways onto the next one, about the edge of its foot
        tower.body.rotation.z = -tip * 1.35 + Math.sin(t * 2.3 + tower.phase) * 0.006 + Math.sin(t * 31 + n) * 0.004 * kick;
        const c = Math.cos(tower.body.rotation.z), s = Math.sin(tower.body.rotation.z);
        tower.body.position.set(6 - 6 * c, -6 * s * (tip > 0 ? 1 : 0), 0);
        tower.body.scale.set(1 + kick * own * 0.02, 1 - kick * own * 0.018, 1);
      });
      cables.visible = fallAt(list[1], 1) < 0.08 && lift(list[1].home.x, list[1].home.z) === 0;
    },
  };
}

// One punk: legs apart, a jacket, a head with a crest of hair, one fist high
function buildPunk(random, pose) {
  const parts = [];
  const limb = (from, to, thick, thin) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const way = b.clone().sub(a);
    const geometry = new THREE.CylinderGeometry(thin, thick, way.length(), 7, 1);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
    geometry.translate(...a.clone().lerp(b, 0.5).toArray());
    parts.push(geometry);
    parts.push(new THREE.SphereGeometry(thin * 1.05, 7, 5).translate(...b.toArray()));
  };
  for (const s of [-1, 1]) {
    limb([s * 0.13, 0.95, 0], [s * 0.25, 0.5, 0.03], 0.12, 0.085);
    limb([s * 0.25, 0.5, 0.03], [s * 0.3, 0.04, 0], 0.09, 0.075);
    parts.push(new THREE.BoxGeometry(0.17, 0.13, 0.33).translate(s * 0.31, 0.06, 0.07));
  }
  parts.push(new THREE.CylinderGeometry(0.25, 0.17, 0.66, 9).scale(1, 1, 0.66).translate(0, 1.28, 0));
  parts.push(new THREE.SphereGeometry(0.25, 10, 8).scale(1.15, 0.6, 0.72).translate(0, 1.55, 0));
  parts.push(new THREE.CylinderGeometry(0.19, 0.2, 0.2, 9).scale(1, 1, 0.7).translate(0, 0.94, 0));
  parts.push(new THREE.SphereGeometry(0.155, 12, 10).scale(0.9, 1.08, 0.95).translate(0, 1.84, 0.02));
  for (let k = 0; k < 6; k += 1) {                  // the crest
    const a = mix(-0.7, 1.3, k / 5);
    const spike = new THREE.ConeGeometry(0.035, pose === 2 ? 0.1 : 0.24 - Math.abs(k - 2) * 0.02, 4).scale(0.5, 1, 1.2);
    spike.translate(0, 0.1, 0).rotateX(-a).translate(0, 1.87 + Math.cos(a) * 0.1, 0.02 - Math.sin(a) * 0.14);
    parts.push(spike);
  }
  const raise = pose === 1 ? [[-1, true], [1, true]] : [[-1, pose !== 0], [1, pose === 0]];
  for (const [s, up] of raise) {
    const elbow = up ? [s * 0.52, 1.78, 0.06] : [s * 0.45, 1.18, 0.02], hand = up ? [s * 0.46, 2.3, 0.14] : [s * 0.4, 0.84, 0.16];
    limb([s * 0.27, 1.55, 0], elbow, 0.1, 0.07);
    limb(elbow, hand, 0.072, 0.055);
    parts.push(new THREE.BoxGeometry(0.13, 0.15, 0.13).translate(hand[0], hand[1] + (up ? 0.07 : -0.05), hand[2]));
  }
  return mergeGeometries(parts.map((g) => { const flat = g.index ? g.toNonIndexed() : g; flat.deleteAttribute("uv"); return flat; }));
}

export function buildPunkMaterial(live) {
  const material = new THREE.MeshStandardMaterial({color: 0x0d0b14, roughness: 0.6, metalness: 0.2});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float beat, loud;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.4);
          vec3 world = (vec4(normal, 0.0) * viewMatrix).xyz;
          vec3 tint = mix(vec3(1.0, 0.05, 0.4), vec3(1.0, 0.65, 0.03), smoothstep(-0.3, 0.3, world.x));
          totalEmissiveRadiance += tint * rim * (0.3 + 0.7 * beat * loud);
        }`);
  };
  material.customProgramCacheKey = () => "scream punk";
  return material;
}

export function buildCrowd(random, live, count = 900) {
  const group = new THREE.Group();
  const material = buildPunkMaterial(live);
  const meshes = [0, 1, 2].map((pose) => {
    const mesh = new THREE.InstancedMesh(buildPunk(random, pose), material, count / 3);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    group.add(mesh);
    return mesh;
  });
  const knots = Array.from({length: 18}, (_, i) => {
    const turn = (i / 18) * Math.PI * 2 + random() * 0.2;
    return {turn, far: 52 + random() * 16 + (i % 3) * 3};
  });
  const list = Array.from({length: count}, (_, i) => {
    const knot = knots[Math.floor(random() * knots.length)];
    let turn = knot.turn + (random() - 0.5) * 0.22;
    const far = knot.far + (random() - 0.5) * 11;
    // a lane stays open straight ahead of her, so that the close views see her over no wall of fists
    const ahead = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(ahead) < 0.3) turn = Math.sign(ahead || 1) * (0.3 + Math.abs(ahead));
    const x = Math.sin(turn) * far, z = Math.cos(turn) * far;
    return {mesh: meshes[i % 3], number: Math.floor(i / 3), x, z, yaw: Math.atan2(-x, -z) + (random() - 0.5) * 0.7, size: 2.0 + random() * 0.8, high: 0.8 + random() * 2.0, late: random() * 0.08, half: random() < 0.3};
  });
  const place = new THREE.Object3D();
  return {group, list,
    show(t, {beatShare, beatLength, power, number, lift}) {
      for (const one of list) {
        // every jumper leaves the ground on the beat and lands before the next
        const share = clamp(beatShare - one.late / Math.max(0.2, beatLength));
        const jumps = !one.half || number % 2 === 0;
        const up = jumps ? Math.sin(Math.min(1, share / 0.85) * Math.PI) * one.high * (0.3 + power) : 0;
        const ground = lift(one.x, one.z);
        place.position.set(one.x, ground + up, one.z);
        place.rotation.set(ground ? Math.sin(t * 4 + one.x) * 0.25 : 0, one.yaw, Math.sin(t * 5.2 + one.z) * 0.06);
        place.scale.set(one.size, one.size * (1 - (share > 0.85 ? (share - 0.85) * 0.8 : 0)), one.size);
        place.updateMatrix();
        one.mesh.setMatrixAt(one.number, place.matrix);
      }
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export {buildPunk, smooth};
