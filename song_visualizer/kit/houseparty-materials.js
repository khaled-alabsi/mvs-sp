// The materials of the effect `houseparty`: painted by code on canvases, and lit, besides the scene's own lights, by the
// warm lamp of the room each part belongs to (`aRoom`, -1 for what stands outside).
import * as THREE from "three";
import {buildRandom} from "./song.js";

export const ROOMS = 20;
const SIZE = 512;

const paint = (draw, {repeat = true, colour = true} = {}) => {
  const canvas = Object.assign(document.createElement("canvas"), {width: SIZE, height: SIZE});
  draw(canvas.getContext("2d"), buildRandom(71));
  const texture = new THREE.CanvasTexture(canvas);
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

const fill = (pen, colour) => { pen.fillStyle = colour; pen.fillRect(0, 0, SIZE, SIZE); };

// soft blotches that go on over the edges, so the picture repeats without a seam
const blotches = (pen, random, count, small, large, colourList, alpha) => {
  for (let n = 0; n < count; n += 1) {
    const x = random() * SIZE, y = random() * SIZE, r = small + random() * (large - small);
    const colour = colourList[Math.floor(random() * colourList.length)];
    for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) {
      if (x + dx < -r || x + dx > SIZE + r || y + dy < -r || y + dy > SIZE + r) continue;
      const soft = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      soft.addColorStop(0, `rgba(${colour},${alpha})`);
      soft.addColorStop(1, `rgba(${colour},0)`);
      pen.fillStyle = soft;
      pen.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
};

const specks = (pen, random, count, alpha) => {
  for (let n = 0; n < count; n += 1) {
    pen.fillStyle = n % 2 ? `rgba(40,25,10,${alpha})` : `rgba(255,250,235,${alpha})`;
    pen.fillRect(random() * SIZE, random() * SIZE, 1 + random() * 2.5, 1 + random() * 2.5);
  }
};

// a crack: thin, uneven, branching
const crack = (pen, random, x, y, turn, length, width) => {
  pen.strokeStyle = "rgba(60,40,22,0.5)";
  pen.lineWidth = width;
  for (let n = 0; n < length; n += 1) {
    pen.beginPath();
    pen.moveTo(x, y);
    turn += (random() - 0.5) * 1.1;
    x += Math.cos(turn) * 7;
    y += Math.sin(turn) * 7;
    pen.lineTo(x, y);
    pen.stroke();
    if (width > 0.8 && random() < 0.09) crack(pen, random, x, y, turn + (random() < 0.5 ? 1 : -1), length * 0.35, width * 0.55);
  }
};

function paintPlaster() {
  return paint((pen, random) => {
    fill(pen, "#d9d4ca");
    blotches(pen, random, 90, 20, 110, ["120,100,70", "255,250,240", "150,135,110"], 0.16);
    specks(pen, random, 5000, 0.09);
    for (let n = 0; n < 4; n += 1) crack(pen, random, random() * SIZE, random() * SIZE, random() * 6.3, 26, 1.5);
  });
}

// floorboards, each with its own tone, grain, knots and nails
function paintWood() {
  return paint((pen, random) => {
    const high = SIZE / 6;
    for (let row = 0; row < 6; row += 1) {
      const tone = 0.82 + random() * 0.3, split = random() * SIZE;
      for (const [from, to] of [[0, split], [split, SIZE]]) {
        const own = tone * (from ? 0.9 + random() * 0.2 : 1);
        pen.fillStyle = `rgb(${Math.round(196 * own)},${Math.round(156 * own)},${Math.round(112 * own)})`;
        pen.fillRect(from, row * high, to - from, high);
      }
      for (let n = 0; n < 46; n += 1) {
        const y = row * high + random() * high, wave = random() * 6.3;
        pen.strokeStyle = `rgba(90,48,20,${0.1 + random() * 0.28})`;
        pen.lineWidth = 0.6 + random() * 1.8;
        pen.beginPath();
        for (let x = 0; x <= SIZE; x += 16) pen.lineTo(x, y + Math.sin((x / SIZE) * Math.PI * 2 + wave) * (1 + random()));
        pen.stroke();
      }
      const kx = random() * SIZE, ky = row * high + high * (0.3 + random() * 0.4);
      for (let ring = 5; ring > 0; ring -= 1) {
        pen.strokeStyle = `rgba(70,36,14,${0.5 - ring * 0.06})`;
        pen.beginPath();
        pen.ellipse(kx, ky, ring * 4.5, ring * 1.9, 0, 0, 6.3);
        pen.stroke();
      }
      pen.fillStyle = "rgba(30,16,6,0.65)";
      pen.fillRect(0, row * high, SIZE, 2);
      pen.fillRect(split, row * high, 2, high);
      for (const x of [split + 8, split - 10]) pen.fillRect(x, row * high + 12, 4, 4);
    }
    specks(pen, random, 2000, 0.07);
  });
}

// old wallpaper: stripes or sprigs, faded in places, a seam every strip
function paintPaper(kind) {
  return paint((pen, random) => {
    fill(pen, "#d8d8d8");
    if (kind === 0) {
      for (let x = 0; x < SIZE; x += 64) {
        pen.fillStyle = "rgba(60,60,60,0.3)";
        pen.fillRect(x, 0, 24, SIZE);
        pen.fillStyle = "rgba(255,255,255,0.6)";
        pen.fillRect(x + 30, 0, 3, SIZE);
        pen.fillRect(x + 56, 0, 3, SIZE);
      }
    } else if (kind === 1) {
      for (let row = 0; row < 8; row += 1) {
        for (let col = 0; col < 8; col += 1) {
          const x = col * 64 + (row % 2) * 32 + 16, y = row * 64 + 32;
          pen.strokeStyle = "rgba(70,90,60,0.55)";
          pen.lineWidth = 2.5;
          pen.beginPath();
          pen.moveTo(x, y + 20);
          pen.quadraticCurveTo(x - 9, y + 6, x, y - 8);
          pen.stroke();
          for (const [dx, dy, turn] of [[-10, 6, 0.6], [8, 0, -0.6]]) {
            pen.fillStyle = "rgba(70,100,60,0.45)";
            pen.beginPath();
            pen.ellipse(x + dx, y + dy, 8, 3.5, turn, 0, 6.3);
            pen.fill();
          }
          for (let petal = 0; petal < 5; petal += 1) {
            pen.fillStyle = "rgba(120,50,50,0.45)";
            pen.beginPath();
            pen.ellipse(x + Math.cos(petal * 1.257) * 6, y - 12 + Math.sin(petal * 1.257) * 6, 4.6, 4.6, 0, 0, 6.3);
            pen.fill();
          }
        }
      }
    } else {
      for (let row = 0; row < 7; row += 1) {
        for (let col = 0; col < 6; col += 1) {
          const x = col * 85.4 + (row % 2) * 42 + 20, y = row * 73 + 36;
          pen.strokeStyle = "rgba(70,70,70,0.4)";
          pen.lineWidth = 4;
          for (const r of [30, 20, 10]) {
            pen.beginPath();
            pen.arc(x, y + 14, r, Math.PI, Math.PI * 2);
            pen.stroke();
          }
        }
      }
    }
    for (let x = 0; x < SIZE; x += 171) { pen.fillStyle = "rgba(60,40,20,0.25)"; pen.fillRect(x, 0, 1.5, SIZE); }
    blotches(pen, random, 40, 30, 120, ["110,85,50", "255,250,235"], 0.17);
    specks(pen, random, 2600, 0.06);
  });
}

function paintTiles(count, mix) {
  return paint((pen, random) => {
    const size = SIZE / count;
    fill(pen, "#8d857a");
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        const tone = 228 + Math.floor(random() * 26) - (mix && (row + col) % 2 ? 120 : 0);
        pen.fillStyle = `rgb(${tone},${tone},${tone - 6})`;
        pen.fillRect(col * size + 2, row * size + 2, size - 4, size - 4);
        const shine = pen.createLinearGradient(col * size, row * size, (col + 1) * size, (row + 1) * size);
        shine.addColorStop(0, "rgba(255,255,255,0.22)");
        shine.addColorStop(1, "rgba(0,0,0,0.12)");
        pen.fillStyle = shine;
        pen.fillRect(col * size + 2, row * size + 2, size - 4, size - 4);
        if (random() < 0.1) crack(pen, random, col * size + 4, row * size + random() * size, random() - 0.5, size / 9, 1);
      }
    }
    blotches(pen, random, 30, 20, 90, ["90,75,50"], 0.12);
  });
}

function paintBrick() {
  return paint((pen, random) => {
    fill(pen, "#8f867a");
    for (let row = 0; row < 12; row += 1) {
      for (let col = -1; col < 6; col += 1) {
        const tone = 0.7 + random() * 0.45;
        pen.fillStyle = `rgb(${Math.round(165 * tone)},${Math.round(92 * tone)},${Math.round(68 * tone)})`;
        pen.fillRect(col * 85.4 + (row % 2) * 42 + 3, row * 42.7 + 3, 79 + random() * 3, 36 + random() * 3);
      }
    }
    blotches(pen, random, 70, 10, 70, ["40,25,15", "220,205,180"], 0.2);
    specks(pen, random, 5000, 0.12);
  });
}

function paintCloth() {
  return paint((pen, random) => {
    fill(pen, "#dcdcdc");
    for (let x = 0; x < SIZE; x += 4) {
      pen.fillStyle = `rgba(60,60,60,${0.05 + random() * 0.1})`;
      pen.fillRect(x, 0, 2, SIZE);
      pen.fillRect(0, x, SIZE, 2);
    }
    for (let x = 0; x < SIZE; x += 128) {
      pen.fillStyle = "rgba(90,90,90,0.22)";
      pen.fillRect(x, 0, 30, SIZE);
      pen.fillRect(0, x, SIZE, 30);
    }
    blotches(pen, random, 25, 30, 90, ["110,90,70"], 0.12);
  });
}

// enamel and painted iron: nearly white, chipped down to the dark metal at a few spots
function paintEnamel() {
  return paint((pen, random) => {
    fill(pen, "#f2f0e8");
    blotches(pen, random, 30, 30, 120, ["150,140,110", "255,255,255"], 0.14);
    for (let n = 0; n < 26; n += 1) {
      const x = random() * SIZE, y = random() * SIZE;
      for (const [r, colour] of [[1, "rgba(130,90,50,0.6)"], [0.55, "rgba(35,35,40,0.9)"]]) {
        pen.fillStyle = colour;
        pen.beginPath();
        for (let k = 0; k < 9; k += 1) {
          const far = (2 + ((n * 7) % 9)) * r * (0.6 + 0.8 * ((k * 13 + n * 5) % 7) / 7);
          pen.lineTo(x + Math.cos(k * 0.7) * far, y + Math.sin(k * 0.7) * far);
        }
        pen.fill();
      }
    }
    specks(pen, random, 900, 0.06);
  });
}

// ---------- the lamp of each room ----------
export function buildLamps() {
  return {
    lampAt: {value: Array.from({length: ROOMS}, () => new THREE.Vector3())},
    lampColour: {value: Array.from({length: ROOMS}, () => new THREE.Color())},
  };
}

// Adds the room's lamp to a standard material: soft light that wraps a little round the form, a shine on glossy things,
// and darker where a wall meets the floor or the ceiling
function lampPatch(material, lamps, shine) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lamps);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aRoom; varying float vRoom; varying vec3 vWorld;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 worldAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          worldAt = instanceMatrix * worldAt;
        #endif
        vWorld = (modelMatrix * worldAt).xyz; vRoom = aRoom;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 lampAt[${ROOMS}]; uniform vec3 lampColour[${ROOMS}]; varying float vRoom; varying vec3 vWorld;`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        if (vRoom > -0.5) {
          int room = int(vRoom + 0.5);
          vec3 away = lampAt[room] - vWorld;
          float far = length(away);
          vec3 toLamp = away / max(far, 0.001);
          vec3 worldNormal = inverseTransformDirection(normal, viewMatrix);
          float facing = clamp((dot(worldNormal, toLamp) + 0.3) / 1.3, 0.0, 1.0);
          vec3 light = lampColour[room] / (1.0 + far * far * 0.42);
          reflectedLight.directDiffuse += diffuseColor.rgb * light * facing;
          vec3 toEye = normalize(cameraPosition - vWorld);
          float gleam = pow(max(dot(worldNormal, normalize(toEye + toLamp)), 0.0), ${shine.toFixed(1)});
          reflectedLight.directSpecular += light * gleam * ${(Math.min(1, shine / 90) * 0.5).toFixed(3)};
        }`);
  };
  material.customProgramCacheKey = () => `houseparty-${shine}`;
  return material;
}

// Every material by its name. Parts take their own colour from the vertices, so few materials serve the whole house.
export function buildMaterials(lamps) {
  const wood = paintWood(), plaster = paintPlaster(), cloth = paintCloth(), enamel = paintEnamel(), brick = paintBrick();
  const make = (settings, shine) => lampPatch(new THREE.MeshStandardMaterial({vertexColors: true, envMapIntensity: 0.35, ...settings}), lamps, shine);
  return {
    matte: make({roughness: 0.92, map: plaster}, 8),
    wood: make({roughness: 0.6, map: wood, bumpMap: wood, bumpScale: 1.2}, 30),
    cloth: make({roughness: 0.95, map: cloth, side: THREE.DoubleSide}, 4),
    enamel: make({roughness: 0.22, map: enamel}, 90),
    ceramic: make({roughness: 0.16}, 120),
    metal: make({roughness: 0.34, metalness: 0.85, map: plaster, envMapIntensity: 1.1}, 80),
    brass: make({roughness: 0.28, metalness: 0.8, envMapIntensity: 1.2}, 90),
    brick: make({roughness: 0.95, map: brick, bumpMap: brick, bumpScale: 2.5}, 6),
    plaster: make({roughness: 0.95, map: plaster, bumpMap: plaster, bumpScale: 1.4}, 6),
    stripes: make({roughness: 0.9, map: paintPaper(0)}, 6),
    sprigs: make({roughness: 0.9, map: paintPaper(1)}, 6),
    fans: make({roughness: 0.9, map: paintPaper(2)}, 6),
    tiles: make({roughness: 0.22, map: paintTiles(8, false)}, 70),
    checks: make({roughness: 0.4, map: paintTiles(6, true)}, 40),
    leaf: make({roughness: 0.65, side: THREE.DoubleSide}, 20),
    glass: make({roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 0.7}, 160),
    shade: make({roughness: 0.9, map: cloth, side: THREE.DoubleSide, emissive: 0xffa24a, emissiveIntensity: 0.55, emissiveMap: cloth}, 4),
    glow: new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false}),
  };
}

export const NO_SHADOW = new Set(["glass", "glow", "shade"]);
