// The stuff the table-top world of `oldshoes` is built from, painted by code: canvas, rubber, silver tape, lace, blanket
// wool, plastic bags, cardboard, cotton, sand paper, sugar, tin and the table's own wood.
import * as THREE from "three";
import {buildRandom, clamp} from "./song.js";

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SIZE = 512;

export function paint(draw, {repeat = [1, 1], colour = true, width = SIZE, height = SIZE, seed = 5} = {}) {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  draw(canvas.getContext("2d"), buildRandom(seed), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const fill = (pen, colour, w = SIZE, h = SIZE) => { pen.fillStyle = colour; pen.fillRect(0, 0, w, h); };

export function blotches(pen, random, count, small, large, colourList, alpha, w = SIZE, h = SIZE) {
  for (let n = 0; n < count; n += 1) {
    const x = random() * w, y = random() * h, r = small + random() * (large - small);
    const colour = colourList[Math.floor(random() * colourList.length)];
    const soft = pen.createRadialGradient(x, y, 0, x, y, r);
    soft.addColorStop(0, `rgba(${colour},${alpha})`);
    soft.addColorStop(1, `rgba(${colour},0)`);
    pen.fillStyle = soft;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function specks(pen, random, count, dark, light, w = SIZE, h = SIZE) {
  for (let n = 0; n < count; n += 1) {
    pen.fillStyle = n % 2 ? `rgba(30,22,15,${dark})` : `rgba(255,250,240,${light})`;
    pen.fillRect(random() * w, random() * h, 1 + random() * 2.5, 1 + random() * 2.5);
  }
}

// a finger's mark left in the glue
function fingerprint(pen, random, x, y, alpha) {
  pen.strokeStyle = `rgba(60,40,20,${alpha})`;
  pen.lineWidth = 1.5;
  for (let r = 3; r < 26; r += 3.4) {
    pen.beginPath();
    pen.ellipse(x, y, r * 0.7, r, 0.5, random() * 1.2, 5.2 + random());
    pen.stroke();
  }
}

// plain weave: the warp and the weft cross over and under
const weave = (base, light, dark) => (pen, random) => {
  fill(pen, base);
  for (let y = 0; y < SIZE; y += 6) for (let x = 0; x < SIZE; x += 6) {
    const over = ((x + y) / 6) % 2 === 0;
    pen.fillStyle = over ? `rgba(${light},${0.15 + random() * 0.22})` : `rgba(${dark},${0.15 + random() * 0.22})`;
    pen.fillRect(x + (over ? 0 : 1), y + (over ? 1 : 0), over ? 5 : 3.5, over ? 3.5 : 5);
  }
  blotches(pen, random, 45, 20, 100, [light, dark, "150,130,100"], 0.14);
  specks(pen, random, 1500, 0.2, 0.1);
};

export function buildStuff() {
  const map = {
    canvas: paint(weave("#565760", "215,212,208", "15,15,20")),
    lining: paint(weave("#4a3c34", "200,180,150", "20,12,8"), {repeat: [2, 2]}),
    rubber: paint((pen, random) => {
      fill(pen, "#e6dfcd");
      blotches(pen, random, 60, 15, 90, ["120,95,60", "255,252,240", "90,80,70"], 0.16);
      specks(pen, random, 3500, 0.2, 0.2);
      for (let n = 0; n < 60; n += 1) {
        pen.strokeStyle = `rgba(70,55,40,${0.15 + random() * 0.3})`;
        pen.lineWidth = 0.6 + random() * 2;
        const x = random() * SIZE, y = random() * SIZE;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.quadraticCurveTo(x + 20 * random(), y - 6, x + 30 * random() - 4, y + 8 * random() - 4);
        pen.stroke();
      }
    }),
    tape: paint((pen, random) => {
      fill(pen, "#b9bcc2");
      for (let y = 0; y < SIZE; y += 7) { pen.fillStyle = `rgba(60,62,70,${0.1 + random() * 0.14})`; pen.fillRect(0, y, SIZE, 2.5); }
      for (let x = 0; x < SIZE; x += 9) { pen.fillStyle = `rgba(255,255,255,${0.06 + random() * 0.1})`; pen.fillRect(x, 0, 2, SIZE); }
      blotches(pen, random, 70, 10, 70, ["255,255,255", "60,62,70"], 0.3);
      for (let n = 0; n < 40; n += 1) {
        pen.strokeStyle = n % 2 ? "rgba(255,255,255,0.55)" : "rgba(50,52,60,0.4)";
        pen.lineWidth = 1 + random() * 3;
        const x = random() * SIZE, y = random() * SIZE;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(x + (random() - 0.5) * 90, y + (random() - 0.5) * 30);
        pen.stroke();
      }
    }),
    lace: paint((pen, random) => {
      fill(pen, "#c8332a");
      pen.lineWidth = 10;
      for (let x = -SIZE; x < SIZE * 2; x += 34) {
        pen.strokeStyle = "rgba(70,5,5,0.45)";
        pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x + 180, SIZE); pen.stroke();
        pen.strokeStyle = "rgba(255,150,120,0.35)";
        pen.beginPath(); pen.moveTo(x + 17, 0); pen.lineTo(x - 163, SIZE); pen.stroke();
      }
      blotches(pen, random, 30, 20, 80, ["60,30,20"], 0.25);
    }),
    wool: paint((pen, random) => {
      // an old blanket with a check
      fill(pen, "#dcd6c8");
      for (let x = 0; x < SIZE; x += 128) {
        pen.fillStyle = "rgba(60,40,30,0.3)"; pen.fillRect(x, 0, 36, SIZE); pen.fillRect(0, x, SIZE, 36);
        pen.fillStyle = "rgba(255,240,200,0.5)"; pen.fillRect(x + 60, 0, 6, SIZE); pen.fillRect(0, x + 60, SIZE, 6);
      }
      for (let n = 0; n < 9000; n += 1) {
        pen.strokeStyle = n % 2 ? `rgba(40,25,15,${0.12 + random() * 0.2})` : `rgba(255,250,235,${0.12 + random() * 0.2})`;
        pen.lineWidth = 1.2;
        const x = random() * SIZE, y = random() * SIZE, a = random() * 6.3;
        pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6, x + Math.cos(a + 1) * 10, y + Math.sin(a + 1) * 10); pen.stroke();
      }
    }),
    wrinkle: paint((pen, random) => {
      fill(pen, "#808080");
      for (let n = 0; n < 420; n += 1) {
        const x = random() * SIZE, y = random() * SIZE, a = random() * 6.3, l = 20 + random() * 80;
        const soft = pen.createLinearGradient(x, y, x - Math.sin(a) * 9, y + Math.cos(a) * 9);
        soft.addColorStop(0, "rgba(255,255,255,0.5)");
        soft.addColorStop(1, "rgba(0,0,0,0)");
        pen.fillStyle = soft;
        pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); pen.lineTo(x + Math.cos(a) * l * 0.5 - Math.sin(a) * 14, y + Math.sin(a) * l * 0.5 + Math.cos(a) * 14); pen.fill();
      }
    }, {colour: false}),
    kraft: paint((pen, random) => {
      fill(pen, "#b98c58");
      for (let n = 0; n < 5000; n += 1) {
        pen.strokeStyle = n % 2 ? "rgba(70,45,20,0.25)" : "rgba(255,225,180,0.2)";
        const x = random() * SIZE, y = random() * SIZE;
        pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + random() * 9 - 4, y + random() * 3); pen.stroke();
      }
      blotches(pen, random, 30, 20, 120, ["90,60,30"], 0.2);
      for (let n = 0; n < 5; n += 1) fingerprint(pen, random, random() * SIZE, random() * SIZE, 0.25);
    }),
    wood: paint((pen, random) => {
      fill(pen, "#8a5c38");
      for (let row = 0; row < 4; row += 1) {
        const tone = 0.85 + random() * 0.3;
        pen.fillStyle = `rgb(${Math.round(142 * tone)},${Math.round(96 * tone)},${Math.round(60 * tone)})`;
        pen.fillRect(0, row * 128, SIZE, 128);
        for (let n = 0; n < 70; n += 1) {
          const y = row * 128 + random() * 128, wave = random() * 6.3;
          pen.strokeStyle = `rgba(50,26,10,${0.1 + random() * 0.3})`;
          pen.lineWidth = 0.5 + random() * 2;
          pen.beginPath();
          for (let x = 0; x <= SIZE; x += 16) pen.lineTo(x, y + Math.sin((x / SIZE) * 6.283 + wave) * (1 + random() * 2));
          pen.stroke();
        }
        pen.fillStyle = "rgba(25,12,4,0.7)"; pen.fillRect(0, row * 128, SIZE, 2);
      }
      // scratches, rings of cups, dried drops of glue
      for (let n = 0; n < 50; n += 1) {
        pen.strokeStyle = "rgba(230,200,160,0.25)";
        const x = random() * SIZE, y = random() * SIZE;
        pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + random() * 60 - 30, y + random() * 14 - 7); pen.stroke();
      }
      blotches(pen, random, 16, 4, 12, ["250,240,200"], 0.4);
      for (let n = 0; n < 2; n += 1) {
        pen.strokeStyle = "rgba(60,30,10,0.3)"; pen.lineWidth = 5;
        pen.beginPath(); pen.arc(random() * SIZE, random() * SIZE, 36, 0.3, 5.8); pen.stroke();
      }
      specks(pen, random, 2500, 0.15, 0.08);
    }),
    fuzz: paint((pen, random) => {
      fill(pen, "#808080");
      blotches(pen, random, 500, 6, 34, ["255,255,255", "0,0,0"], 0.35);
      specks(pen, random, 5000, 0.4, 0.4);
    }, {colour: false}),
    grit: paint((pen, random) => {
      fill(pen, "#d8b070");
      for (let n = 0; n < 16000; n += 1) {
        const tone = random();
        pen.fillStyle = tone < 0.5 ? `rgba(90,60,30,${0.2 + random() * 0.5})` : `rgba(255,240,200,${0.3 + random() * 0.6})`;
        pen.fillRect(random() * SIZE, random() * SIZE, 1.5 + random() * 2, 1.5 + random() * 2);
      }
      blotches(pen, random, 20, 30, 130, ["120,80,40"], 0.2);
    }),
  };

  // one material of a kind and colour, made once
  const made = new Map();
  const kinds = {
    canvas: {roughness: 0.92, map: map.canvas, bumpMap: map.canvas, bumpScale: 1.6, side: THREE.DoubleSide},
    lining: {roughness: 0.95, map: map.lining, side: THREE.DoubleSide},
    rubber: {roughness: 0.55, map: map.rubber, bumpMap: map.rubber, bumpScale: 0.8, side: THREE.DoubleSide},
    tape: {roughness: 0.34, metalness: 0.75, map: map.tape, bumpMap: map.wrinkle, bumpScale: 1.6, envMapIntensity: 1.6, side: THREE.DoubleSide},
    lace: {roughness: 0.75, map: map.lace, bumpMap: map.lace, bumpScale: 1.2},
    wool: {roughness: 1, map: map.wool, bumpMap: map.fuzz, bumpScale: 2.2},
    bag: {roughness: 0.16, metalness: 0.15, bumpMap: map.wrinkle, bumpScale: 4, envMapIntensity: 1.3, side: THREE.DoubleSide},
    foil: {roughness: 0.22, metalness: 0.9, bumpMap: map.wrinkle, bumpScale: 3, envMapIntensity: 1.4, side: THREE.DoubleSide},
    kraft: {roughness: 0.9, map: map.kraft, side: THREE.DoubleSide},
    cotton: {roughness: 1, bumpMap: map.fuzz, bumpScale: 4, emissive: 0x0e0c0c},
    grit: {roughness: 0.95, map: map.grit, bumpMap: map.grit, bumpScale: 3},
    wood: {roughness: 0.6, map: map.wood, bumpMap: map.wood, bumpScale: 1},
    tin: {roughness: 0.3, metalness: 0.85, bumpMap: map.fuzz, bumpScale: 0.3, envMapIntensity: 1.3},
    plastic: {roughness: 0.28, envMapIntensity: 0.9},
    cloth: {roughness: 0.95, map: map.canvas, side: THREE.DoubleSide},
    matte: {roughness: 0.85, bumpMap: map.fuzz, bumpScale: 0.5, side: THREE.DoubleSide},
    glass: {roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55, envMapIntensity: 2},
  };
  const of = (kind, tint = 0xffffff) => {
    const key = `${kind}-${tint}`;
    if (!made.has(key)) {
      const material = new THREE.MeshStandardMaterial({envMapIntensity: 0.5, color: tint, ...kinds[kind]});
      // white wool, china and paint are held back, so the lamp does not burn them out
      if (["cotton", "plastic", "tin", "foil"].includes(kind)) material.color.multiplyScalar(kind === "tin" ? 0.82 : kind === "cotton" ? 0.56 : 0.68);
      made.set(key, material);
    }
    return made.get(key);
  };

  return {of, map,
    // a mesh of that stuff, placed; it casts and takes shadow
    part(parent, geometry, kind, tint, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) {
      const mesh = new THREE.Mesh(geometry, of(kind, tint));
      mesh.position.set(...at);
      mesh.rotation.set(...turn);
      mesh.scale.set(...size);
      mesh.castShadow = kind !== "glass";
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }};
}

// a lumpy form, as of clay, cotton or a stuffed rag: a ball pushed in and out
export function lump(radius, rough, random, detail = 4) {
  const shape = new THREE.IcosahedronGeometry(radius, detail);
  const spot = shape.attributes.position, seeds = Array.from({length: 6}, () => [random() * 9 - 4.5, random() * 9 - 4.5, random() * 9 - 4.5, random() * 6.3]);
  const at = V();
  for (let n = 0; n < spot.count; n += 1) {
    at.fromBufferAttribute(spot, n);
    const u = at.clone().normalize();
    let push = 0;
    for (const [a, b, c, d] of seeds) push += Math.sin(u.x * a + u.y * b + u.z * c + d);
    at.multiplyScalar(1 + (push / 6) * rough);
    spot.setXYZ(n, at.x, at.y, at.z);
  }
  shape.computeVertexNormals();
  return shape;
}

// a surface given as a function of two numbers from 0 to 1
export function surface(across, up, at) {
  const list = [], uv = [], index = [];
  for (let j = 0; j <= up; j += 1) for (let i = 0; i <= across; i += 1) {
    const p = at(i / across, j / up);
    list.push(p.x, p.y, p.z);
    uv.push(i / across, j / up);
  }
  for (let j = 0; j < up; j += 1) for (let i = 0; i < across; i += 1) {
    const a = j * (across + 1) + i, b = a + 1, c = a + across + 1, d = c + 1;
    index.push(a, b, c, b, d, c);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
  shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

export const tube = (pointList, thick, sides = 8, along = 32) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pointList.map((p) => (Array.isArray(p) ? V(...p) : p))), along, thick, sides);

// a number that looks random, the same for the same step: the small shake of a thing moved by hand between two pictures
export const boil = (step, n) => {
  const x = Math.sin(step * 127.1 + n * 311.7) * 43758.5453;
  return clamp(x - Math.floor(x)) - 0.5;
};
