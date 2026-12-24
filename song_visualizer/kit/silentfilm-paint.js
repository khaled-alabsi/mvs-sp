// What the stage of the effect `silentfilm` is built of: painted canvas and plywood cut to shape, with brush strokes, grain and nails, and
// materials that are one thing on the card and another, real one, where a wave of sound has passed.
import * as THREE from "three";
import {alive, ALIVE_GLSL} from "./silentfilm-film.js";

export function canvas(wide, high, paint, {isColour = true, isRepeated = false} = {}) {
  const sheet = Object.assign(document.createElement("canvas"), {width: wide, height: high});
  paint(sheet.getContext("2d"), wide, high);
  const texture = new THREE.CanvasTexture(sheet);
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  if (isRepeated) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

const hex = (colour) => `#${new THREE.Color(colour).getHexString()}`;
export const shaded = (colour, light) => hex(new THREE.Color(colour).offsetHSL(0, 0, light));

// strokes of a flat brush over an area: each a bundle of hairs
export function brush(pen, random, {colour, count, x = 0, y = 0, wide, high, long = 40, thick = 12, turn = 0, wild = 0.5, spread = 0.09, alpha = 0.55}) {
  for (let number = 0; number < count; number += 1) {
    const [atX, atY] = [x + random() * wide, y + random() * high];
    const angle = turn + (random() - 0.5) * wild;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    const own = shaded(colour, (random() - 0.5) * spread);
    pen.strokeStyle = own;
    const reach = long * (0.5 + random());
    for (let hair = 0; hair < 6; hair += 1) {
      const side = (hair / 5 - 0.5) * thick;
      pen.globalAlpha = alpha * (0.4 + random() * 0.6);
      pen.lineWidth = thick / 5;
      pen.beginPath();
      pen.moveTo(atX - dy * side, atY + dx * side);
      pen.quadraticCurveTo(atX + dx * reach * 0.5 - dy * (side + (random() - 0.5) * 6), atY + dy * reach * 0.5 + dx * side, atX + dx * reach * (0.8 + random() * 0.3) - dy * side, atY + dy * reach + dx * side);
      pen.stroke();
    }
  }
  pen.globalAlpha = 1;
}

// boards with their grain, knots, gaps and nails
export function planks(random, {colour = 0x9a6b3f, boards = 8, size = 1024, nails = true} = {}) {
  return canvas(size, size, (pen) => {
    const wide = size / boards;
    for (let board = 0; board < boards; board += 1) {
      pen.fillStyle = shaded(colour, (random() - 0.5) * 0.12);
      pen.fillRect(board * wide, 0, wide + 1, size);
      for (let line = 0; line < 46; line += 1) {
        const x = board * wide + random() * wide;
        pen.strokeStyle = shaded(colour, random() < 0.6 ? -0.14 : 0.1);
        pen.globalAlpha = 0.2 + random() * 0.4;
        pen.lineWidth = 0.6 + random() * 2.2;
        pen.beginPath();
        pen.moveTo(x, -10);
        for (let y = 0; y <= size + 40; y += 40) pen.lineTo(x + Math.sin(y * 0.008 + line) * 6 * random() + Math.sin(y * 0.02 + board) * 3, y);
        pen.stroke();
      }
      for (let knot = 0; knot < 2; knot += 1) if (random() < 0.6) {
        const [x, y] = [board * wide + wide * (0.2 + random() * 0.6), random() * size];
        for (let ring = 6; ring > 0; ring -= 1) {
          pen.globalAlpha = 0.5;
          pen.strokeStyle = shaded(colour, -0.2);
          pen.lineWidth = 2;
          pen.beginPath(); pen.ellipse(x, y, ring * 2.6, ring * 7, 0, 0, 7); pen.stroke();
        }
      }
      pen.globalAlpha = 1;
      pen.fillStyle = shaded(colour, -0.3);
      pen.fillRect(board * wide, 0, 3, size);
      if (nails) for (const y of [30, size / 2 + 20, size - 40]) for (const x of [14, wide - 14]) {
        pen.fillStyle = "#3a3230"; pen.beginPath(); pen.arc(board * wide + x, y + (random() - 0.5) * 8, 4.5, 0, 7); pen.fill();
        pen.fillStyle = "#b8b0a8"; pen.beginPath(); pen.arc(board * wide + x - 1.5, y - 1.5, 1.6, 0, 7); pen.fill();
      }
    }
  }, {isRepeated: true});
}

// a face of painted canvas: a ground colour in many strokes
export function painted(random, colour, {size = 512, turn = 0.2, wild = 1.2, extra = null} = {}) {
  return canvas(size, size, (pen) => {
    pen.fillStyle = hex(colour);
    pen.fillRect(0, 0, size, size);
    brush(pen, random, {colour, count: 420, x: -40, y: -20, wide: size + 40, high: size + 40, long: size / 9, thick: size / 34, turn, wild});
    extra?.(pen, size);
    for (let number = 0; number < 1600; number += 1) {
      pen.fillStyle = random() < 0.5 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.045)";
      pen.fillRect(random() * size, random() * size, 2, 2);
    }
  });
}

export const paint = (map, more = {}) => new THREE.MeshStandardMaterial({map, roughness: 0.82, ...more});

// a material that shows `card` as long as no sound has been there, and `real` after it
export function twoFaced(card, real, {roughness = 0.82, realRoughness = 0.4, realMetalness = 0, glow = 0, ...more} = {}) {
  const material = new THREE.MeshStandardMaterial({map: card, roughness, ...more});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, alive, {realMap: {value: real}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 spot_ = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          spot_ = instanceMatrix * spot_;
        #endif
        vSpot = (modelMatrix * spot_).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSpot; uniform sampler2D realMap; ${ALIVE_GLSL}`)
      .replace("#include <map_fragment>", "float life_ = aliveAt(vSpot);\n vec4 real_ = texture2D(realMap, vMapUv); diffuseColor *= mix(texture2D(map, vMapUv), real_, life_);")
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, ${realRoughness.toFixed(3)}, life_);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, ${realMetalness.toFixed(3)}, life_);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n totalEmissiveRadiance += real_.rgb * ${glow.toFixed(3)} * life_;`);
  };
  material.customProgramCacheKey = () => `twoFaced-${roughness}-${realRoughness}-${realMetalness}-${glow}`;
  return material;
}

// plywood cut to the outline `points` ([x, y] around), `deep` thick: the painted face in front and behind, the raw edge round it.
// The face's picture lies over the outline's whole width and height, so it is painted as if on the cut piece
export function cutout(points, face, edge, {deep = 0.16, curve = false} = {}) {
  const shape = new THREE.Shape();
  if (curve) {
    shape.moveTo(...points[0]);
    shape.splineThru(points.slice(1).map((one) => new THREE.Vector2(...one)));
  } else shape.setFromPoints(points.map((one) => new THREE.Vector2(...one)));
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: deep, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 12});
  geometry.translate(0, 0, -deep / 2);
  geometry.computeBoundingBox();
  const {min, max} = geometry.boundingBox;
  const spots = geometry.attributes.position;
  const uvs = geometry.attributes.uv;
  const cap = geometry.groups[0];
  for (let number = cap.start; number < cap.start + cap.count; number += 1) uvs.setXY(number, (spots.getX(number) - min.x) / (max.x - min.x), (spots.getY(number) - min.y) / (max.y - min.y));
  const mesh = new THREE.Mesh(geometry, [face, edge]);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export const plyEdge = (random) => paint(canvas(64, 256, (pen) => {
  for (let x = 0; x < 64; x += 8) { pen.fillStyle = x % 16 ? "#c99a62" : "#8a6038"; pen.fillRect(x, 0, 8, 256); }
  for (let number = 0; number < 300; number += 1) { pen.fillStyle = `rgba(60,35,15,${random() * 0.4})`; pen.fillRect(random() * 64, random() * 256, 1 + random() * 3, 1 + random() * 9); }
}, {isRepeated: true}));

// a rope of twisted strands between two places; `sag` lets it hang
export function rope(from, to, {sag = 0, thick = 0.05, material}) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const middle = a.clone().lerp(b, 0.5);
  middle.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(a, middle, b);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, thick, 6), material);
  mesh.castShadow = true;
  return mesh;
}

export const ropePaint = () => {
  const map = canvas(64, 64, (pen) => {
    pen.fillStyle = "#b89a68"; pen.fillRect(0, 0, 64, 64);
    pen.strokeStyle = "#6a5030"; pen.lineWidth = 7;
    for (let x = -64; x < 128; x += 16) { pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x + 40, 64); pen.stroke(); }
  }, {isRepeated: true});
  map.repeat.set(30, 1);
  return new THREE.MeshStandardMaterial({map, roughness: 1});
};
