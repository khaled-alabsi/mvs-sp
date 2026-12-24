// The eight materials of the masks, outside and inside, all painted by hand on canvases; the carver's mark; what the
// polished ones mirror.
import * as THREE from "three";
import {hash} from "./masks-shape.js";

const SIZE = 1024;

function sheet(base, size = SIZE) {
  const canvas = Object.assign(document.createElement("canvas"), {width: size, height: size});
  const pen = canvas.getContext("2d");
  pen.fillStyle = base;
  pen.fillRect(0, 0, size, size);
  return [canvas, pen];
}
const textureOf = (canvas, colour = true) => {
  const texture = new THREE.CanvasTexture(canvas);
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
};
// a deterministic row of numbers for one picture
const dice = (seed) => { let n = seed * 977; return () => hash(n += 1.37); };

const blot = (pen, x, y, r, colour) => {
  const soft = pen.createRadialGradient(x, y, 0, x, y, r);
  soft.addColorStop(0, colour);
  soft.addColorStop(1, "rgba(0,0,0,0)");
  pen.fillStyle = soft;
  pen.fillRect(x - r, y - r, r * 2, r * 2);
};
const speckle = (pen, roll, count, colours, small, large) => {
  for (let n = 0; n < count; n += 1) {
    pen.fillStyle = colours[n % colours.length];
    pen.fillRect(roll() * pen.canvas.width, roll() * pen.canvas.height, small + roll() * large, small + roll() * large);
  }
};

function grain(pen, roll, dark, light, count = 420) {
  for (let n = 0; n < count; n += 1) {
    const x0 = roll() * SIZE, wave = roll() * 9, turn = 0.004 + roll() * 0.006;
    pen.strokeStyle = n % 3 ? dark : light;
    pen.lineWidth = 0.6 + roll() * 3.4;
    pen.beginPath();
    for (let y = -20; y <= SIZE + 20; y += 24) {
      const knot = Math.exp(-(((y - 620) / 150) ** 2)) * Math.sign(x0 - 340) * 34 * Math.exp(-(((x0 - 340) / 130) ** 2));
      const x = x0 + Math.sin(y * turn + wave) * 12 + knot;
      if (y < 0) pen.moveTo(x, y); else pen.lineTo(x, y);
    }
    pen.stroke();
  }
}

// cracks: thin, uneven, branching from a few points off the centre
function cracks(pen, roll, colour, seeds, wide) {
  pen.strokeStyle = colour;
  pen.lineCap = "round";
  const walk = (x, y, way, long, thick) => {
    for (let n = 0; n < long; n += 1) {
      const nx = x + Math.cos(way) * (7 + roll() * 9), ny = y + Math.sin(way) * (7 + roll() * 9);
      pen.lineWidth = thick * (1 - n / long) + 0.5;
      pen.beginPath(); pen.moveTo(x, y); pen.lineTo(nx, ny); pen.stroke();
      x = nx; y = ny;
      way += (roll() - 0.5) * 1.05;
      if (roll() < 0.11 && thick > 0.7) walk(x, y, way + (roll() < 0.5 ? -1 : 1) * (0.7 + roll() * 0.6), Math.floor(long * 0.45), thick * 0.55);
    }
  };
  for (let n = 0; n < seeds; n += 1) {
    const x = SIZE * (0.15 + roll() * 0.7), y = SIZE * (0.1 + roll() * 0.8), start = roll() * 6.3;
    for (let k = 0; k < 3; k += 1) walk(x, y, start + k * 2.2 + roll() * 0.8, 18 + Math.floor(roll() * 30), wide);
  }
}

// gouge strokes of the inside, painted to match the scoops of the shape
function scoops(pen, bumpPen, roll, light, dark, count = 1500) {
  for (let n = 0; n < count; n += 1) {
    const x = roll() * SIZE, y = roll() * SIZE, long = 30 + roll() * 60, wide = 9 + roll() * 12, turn = -1.05 + (roll() - 0.5) * 0.4;
    for (const [target, fill] of [[pen, n % 2 ? light : dark], [bumpPen, n % 2 ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.16)"]]) {
      target.fillStyle = fill;
      target.beginPath(); target.ellipse(x, y, long / 2, wide / 2, turn, 0, 7); target.fill();
    }
  }
}

function paintWood(seed, base, dark, light) {
  const roll = dice(seed), [map, pen] = sheet(base), [bump, up] = sheet("#808080");
  grain(pen, roll, dark, light);
  grain(up, dice(seed), "rgba(0,0,0,0.16)", "rgba(255,255,255,0.1)");
  speckle(pen, roll, 5000, ["rgba(30,12,4,0.25)", "rgba(255,220,170,0.12)"], 1, 3);
  for (let n = 0; n < 70; n += 1) blot(pen, roll() * SIZE, roll() * SIZE, 40 + roll() * 120, n % 2 ? "rgba(40,16,4,0.22)" : "rgba(255,200,140,0.14)");
  return [map, bump, pen, up, roll];
}

export function buildLooks() {
  const physical = (map, bump, more) => new THREE.MeshPhysicalMaterial({
    map: textureOf(map), ...(bump ? {bumpMap: textureOf(bump, false)} : {}), ...more,
  });
  const leather = (() => {
    const [map, pen] = sheet("#4a2c1a", 256), roll = dice(91);
    speckle(pen, roll, 2600, ["rgba(20,8,2,0.4)", "rgba(190,130,80,0.22)"], 1, 3);
    return new THREE.MeshStandardMaterial({map: textureOf(map), roughness: 0.68, metalness: 0.05});
  })();

  // raw carved wood, the inside of most masks
  const inner = (seed, base, dark, light, more = {}) => {
    const roll = dice(seed), [map, pen] = sheet(base), [bump, up] = sheet("#808080");
    grain(pen, roll, "rgba(70,34,10,0.28)", "rgba(255,220,170,0.18)", 220);
    scoops(pen, up, roll, light, dark);
    speckle(pen, roll, 4000, ["rgba(40,18,4,0.22)"], 1, 3);
    return physical(map, bump, {bumpScale: 1.1, roughness: 0.68, ...more});
  };
  const woodInner = inner(3, "#a8703c", "rgba(60,26,6,0.14)", "rgba(255,214,150,0.16)");

  const [woodMap, woodBump] = paintWood(1, "#7a4421", "rgba(34,14,4,0.55)", "rgba(230,160,90,0.3)");
  const wood = physical(woodMap, woodBump, {bumpScale: 3, roughness: 0.46, clearcoat: 0.5, clearcoatRoughness: 0.35});

  const lacquer = (() => {
    const roll = dice(2), [map, pen] = sheet("#e9e5dc"), [bump, up] = sheet("#909090");
    for (let n = 0; n < 140; n += 1) blot(pen, roll() * SIZE, roll() * SIZE, 50 + roll() * 150, n % 2 ? "rgba(150,130,100,0.13)" : "rgba(255,255,255,0.3)");
    cracks(pen, dice(12), "rgba(70,52,36,0.8)", 12, 2.2);
    cracks(up, dice(12), "rgba(0,0,0,0.9)", 12, 3);
    // flakes where the lacquer fell and the wood shows
    for (let n = 0; n < 26; n += 1) {
      const x = roll() * SIZE, y = roll() * SIZE, r = 5 + roll() * roll() * 34;
      for (const [target, fill] of [[pen, "#8a5a34"], [up, "#404040"]]) {
        const own = dice(n + 40);
        target.fillStyle = fill;
        target.beginPath();
        for (let k = 0; k < 11; k += 1) target.lineTo(x + Math.cos(k / 11 * 6.283) * r * (0.45 + own() * 0.8), y + Math.sin(k / 11 * 6.283) * r * (0.45 + own() * 0.8));
        target.fill();
      }
    }
    return physical(map, bump, {bumpScale: 2.4, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12});
  })();

  const copper = (() => {
    const roll = dice(4), [map, pen] = sheet("#c4713f"), [bump, up] = sheet("#808080"), [rough, gloss] = sheet("#4a4a4a");
    for (let n = 0; n < 2600; n += 1) {
      const x = roll() * SIZE, y = roll() * SIZE, r = 13 + roll() * 18;
      blot(up, x, y, r, "rgba(0,0,0,0.55)");
      blot(pen, x - r * 0.25, y - r * 0.25, r * 0.7, "rgba(255,196,140,0.2)");
    }
    for (let n = 0; n < 110; n += 1) {
      const x = roll() * SIZE, y = roll() * SIZE, r = 20 + roll() * 80;
      blot(pen, x, y, r, n % 3 ? "rgba(70,140,112,0.6)" : "rgba(60,24,10,0.55)");
      blot(gloss, x, y, r, "rgba(230,230,230,0.6)");
    }
    return physical(map, bump, {bumpScale: 4, roughnessMap: textureOf(rough, false), roughness: 1, metalness: 0.92});
  })();

  const porcelain = (() => {
    const roll = dice(5), [map, pen] = sheet("#eef0f2");
    for (let n = 0; n < 90; n += 1) blot(pen, roll() * SIZE, roll() * SIZE, 60 + roll() * 180, n % 2 ? "rgba(150,180,205,0.14)" : "rgba(255,250,240,0.3)");
    cracks(pen, dice(15), "rgba(120,140,160,0.35)", 7, 0.9);
    // a brush's few strokes in blue: swelling lines that end in a point
    for (let k = 0; k < 14; k += 1) {
      let x = SIZE * (0.2 + roll() * 0.6), y = SIZE * (0.15 + roll() * 0.7), way = roll() * 6.3;
      const curl = (roll() - 0.5) * 0.16;
      for (let n = 0; n < 44; n += 1) {
        pen.fillStyle = "rgba(34,58,128,0.5)";
        pen.beginPath(); pen.arc(x, y, Math.sin((n + 1) / 46 * Math.PI) * 5, 0, 7); pen.fill();
        x += Math.cos(way) * 3.4; y += Math.sin(way) * 3.4; way += curl;
      }
    }
    return physical(map, null, {roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.2});
  })();

  const glass = (() => {
    const roll = dice(6), [map, pen] = sheet("#14121c");
    for (let n = 0; n < 120; n += 1) blot(pen, roll() * SIZE, roll() * SIZE, 40 + roll() * 120, ["rgba(60,20,90,0.3)", "rgba(10,60,70,0.28)", "rgba(0,0,0,0.3)"][n % 3]);
    speckle(pen, roll, 900, ["rgba(190,200,255,0.35)"], 1, 1.5);
    return physical(map, null, {roughness: 0.04, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6});
  })();

  const gold = (() => {
    const roll = dice(7), [map, pen] = sheet("#d9a63c"), [bump, up] = sheet("#808080");
    // leaves of gold laid over each other, each at its own slant
    for (let n = 0; n < 420; n += 1) {
      const x = roll() * SIZE, y = roll() * SIZE, wide = 50 + roll() * 80, turn = roll() * 3, tone = roll();
      for (const [target, fill] of [[pen, `rgba(${210 + tone * 45},${150 + tone * 70},${40 + tone * 60},0.55)`], [up, `rgba(${tone * 255},${tone * 255},${tone * 255},0.22)`]]) {
        target.save(); target.translate(x, y); target.rotate(turn);
        target.fillStyle = fill; target.fillRect(-wide / 2, -wide / 2.4, wide, wide / 1.2);
        target.restore();
      }
    }
    for (let n = 0; n < 60; n += 1) blot(pen, roll() * SIZE, roll() * SIZE, 8 + roll() * 30, "rgba(130,40,20,0.7)");
    cracks(up, dice(17), "rgba(0,0,0,0.6)", 8, 1.6);
    // rough enough and dim enough in the mirror that a flat gold plane never turns into a white glare
    return physical(map, bump, {bumpScale: 2, roughness: 0.48, metalness: 0.95, envMapIntensity: 0.5});
  })();

  const felt = (() => {
    const roll = dice(8), [map, pen] = sheet("#77706c"), [bump, up] = sheet("#808080");
    for (let n = 0; n < 26000; n += 1) {
      const x = roll() * SIZE, y = roll() * SIZE, way = roll() * 6.3, long = 4 + roll() * 10;
      for (const [target, style] of [[pen, n % 2 ? "rgba(225,215,205,0.28)" : "rgba(20,16,14,0.3)"], [up, n % 2 ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.35)"]]) {
        target.strokeStyle = style; target.lineWidth = 1;
        target.beginPath(); target.moveTo(x, y); target.lineTo(x + Math.cos(way) * long, y + Math.sin(way) * long); target.stroke();
      }
    }
    return physical(map, bump, {bumpScale: 1.6, roughness: 0.96, sheen: 1, sheenColor: new THREE.Color(0xb8a8a0), sheenRoughness: 0.5});
  })();

  const paper = (() => {
    const roll = dice(9), [map, pen] = sheet("#d9cfb8"), [bump, up] = sheet("#808080");
    // torn strips pasted over each other
    for (let n = 0; n < 190; n += 1) {
      const x = roll() * SIZE, y = roll() * SIZE, wide = 90 + roll() * 190, high = 28 + roll() * 60, turn = roll() * 3, tone = roll();
      for (const [target, fill] of [[pen, `rgba(${180 + tone * 70},${166 + tone * 72},${134 + tone * 76},0.7)`], [up, `rgba(${90 + tone * 130},${90 + tone * 130},${90 + tone * 130},0.4)`]]) {
        const own = dice(n + 300);
        target.save(); target.translate(x, y); target.rotate(turn);
        target.fillStyle = fill; target.beginPath();
        for (let k = 0; k <= 12; k += 1) target.lineTo(-wide / 2 + wide * k / 12, -high / 2 + (own() - 0.5) * 10);
        for (let k = 12; k >= 0; k -= 1) target.lineTo(-wide / 2 + wide * k / 12, high / 2 + (own() - 0.5) * 10);
        target.fill(); target.restore();
      }
    }
    speckle(pen, roll, 8000, ["rgba(90,66,40,0.35)", "rgba(255,255,255,0.3)"], 1, 3);
    return physical(map, bump, {bumpScale: 2.4, roughness: 0.86});
  })();

  // a mask for each material: what its outside is and what its inside is
  const kinds = {
    wood: [wood, woodInner],
    lacquer: [lacquer, woodInner],
    copper: [copper, inner(21, "#8a4c2c", "rgba(30,10,2,0.22)", "rgba(255,180,120,0.2)", {metalness: 0.85, roughness: 0.42})],
    porcelain: [porcelain, inner(22, "#d8d2c6", "rgba(110,90,66,0.1)", "rgba(255,255,250,0.2)", {roughness: 0.8})],
    glass: [glass, inner(23, "#272234", "rgba(0,0,0,0.3)", "rgba(150,130,220,0.16)", {metalness: 0.4, roughness: 0.12, clearcoat: 1, envMapIntensity: 2.4})],
    gold: [gold, inner(24, "#8e3220", "rgba(40,6,2,0.2)", "rgba(255,170,90,0.2)", {roughness: 0.5})],
    felt: [felt, felt],
    paper: [paper, inner(25, "#bfae8c", "rgba(90,66,36,0.14)", "rgba(255,246,220,0.2)", {roughness: 0.9})],
  };
  // the inside takes a little light of its own, so it is never a black bowl and reads as if it stood out
  for (const [, inside] of Object.values(kinds)) {
    if (inside === felt) continue;
    inside.emissive = new THREE.Color(0xffffff);
    inside.emissiveMap = inside.map;
    inside.emissiveIntensity = 0.07;
  }
  const materials = Object.fromEntries(Object.entries(kinds).map(([name, [outer, inside]]) => [name, [outer, inside, leather]]));

  // the carver's own mask: the name cut into the inside of the chin
  materials.carver = (() => {
    const roll = dice(3), [map, pen] = sheet("#a8703c"), [bump, up] = sheet("#808080");
    grain(pen, roll, "rgba(70,34,10,0.28)", "rgba(255,220,170,0.18)", 220);
    scoops(pen, up, roll, "rgba(255,214,150,0.16)", "rgba(60,26,6,0.14)");
    // the inside of the chin lies low on the sheet
    const x = SIZE * 0.5, y = SIZE * 0.73;
    for (const target of [pen, up]) { target.textAlign = "center"; target.textBaseline = "middle"; target.font = "bold 74px Georgia, serif"; }
    pen.fillStyle = "#f0c88c"; pen.fillText("PJ ABSI", x + 3, y + 3);
    pen.fillStyle = "#2a1204"; pen.fillText("PJ ABSI", x, y);
    up.fillStyle = "#000000"; up.fillText("PJ ABSI", x, y);
    const inside = physical(map, bump, {bumpScale: 3, roughness: 0.62, emissive: 0xffffff, emissiveIntensity: 0.09});
    inside.emissiveMap = inside.map;
    return [wood, inside, leather];
  })();

  return {materials, leather, wood, woodInner, lacquer, gold, copper};
}

// what gold, glass and iron mirror: a few lamps and windows round a dim house
export function buildMirror(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x2a2430);
  const panel = (w, h, at, colour, shine) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(shine), side: THREE.DoubleSide}));
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel(8, 14, [-16, 5, 8], 0xfff0dc, 3.2);
  panel(3, 16, [15, 3, 6], 0x8affc8, 2.2);
  panel(26, 3, [0, -10, 8], 0xffe8c0, 2);
  panel(20, 8, [0, 14, -4], 0xb090ff, 1.4);
  panel(30, 10, [0, -2, -20], 0x7a1420, 1.2);
  panel(2, 10, [6, 4, 18], 0xffffff, 2.4);
  return new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;
}
