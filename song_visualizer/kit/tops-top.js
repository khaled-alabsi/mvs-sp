// The seven spinning tops: turned bodies with painted, inlaid skins. A lathe body is round, so it never has to turn: its skin runs round it,
// is smeared into streaks by the speed, and its engraved band stands still or runs backwards as a wheel does in a film.
import * as THREE from "three";
import {buildCanvasTexture, mesh, TAU} from "./tops-common.js";

// ---- the skins ----

const CANVAS_WIDE = 2048, CANVAS_HIGH = 1024;

// A painter's tools over one skin: `v` 0 at the steel point to 1 at the crown. The second canvas says what is metal and how rough
function buildPainter() {
  const skin = document.createElement("canvas"), stuff = document.createElement("canvas");
  for (const canvas of [skin, stuff]) { canvas.width = CANVAS_WIDE; canvas.height = CANVAS_HIGH; }
  const pen = skin.getContext("2d"), rough = stuff.getContext("2d");
  const y = (v) => (1 - v) * CANVAS_HIGH;
  const surface = (roughness, metal) => `rgb(0,${Math.round(roughness * 255)},${Math.round(metal * 255)})`;
  const painter = {skin, stuff, pen, rough, y,
    band(from, to, colour, roughness = 0.32, metal = 0) {
      pen.fillStyle = colour;
      pen.fillRect(0, y(to), CANVAS_WIDE, y(from) - y(to));
      rough.fillStyle = surface(roughness, metal);
      rough.fillRect(0, y(to), CANVAS_WIDE, y(from) - y(to));
    },
    brass(from, to) {
      painter.band(from, to, "#e0b25a", 0.2, 1);
      painter.line(from + 0.003, "#6a4410", 3);
      painter.line(to - 0.003, "#fff0c0", 3);
    },
    line(v, colour, thick = 4) {
      pen.fillStyle = colour;
      pen.fillRect(0, y(v) - thick / 2, CANVAS_WIDE, thick);
    },
    // shapes repeated round the top: `draw(context, share)` draws one into a cell of `wide` x `high` whose middle is the origin
    repeat(count, v, draw, {roughness = 0.22, metal = 1, shift = 0} = {}) {
      // a shape that lies over the skin's seam is drawn at both its edges, so it is whole all the way round
      for (let k = 0; k < count; k += 1) {
        const at = ((k + 0.5 + shift) / count % 1) * CANVAS_WIDE;
        for (const [context, paint, x] of [-CANVAS_WIDE, 0, CANVAS_WIDE].flatMap((wrap) => [[pen, null, at + wrap], [rough, surface(roughness, metal), at + wrap]])) {
          context.save();
          context.translate(x, y(v));
          if (paint) {
            context.fillStyle = context.strokeStyle = paint;
            draw(new Proxy(context, {set: (target, key, value) => { if (key !== "fillStyle" && key !== "strokeStyle") target[key] = value; return true; },
              get: (target, key) => (typeof target[key] === "function" ? target[key].bind(target) : target[key])}), k);
          } else draw(context, k);
          context.restore();
        }
      }
    },
    wood(from, to, base, dark, light, random) {
      painter.band(from, to, base, 0.38, 0);
      pen.save();
      pen.beginPath();
      pen.rect(0, y(to), CANVAS_WIDE, y(from) - y(to));
      pen.clip();
      for (let line = 0; line < 260; line += 1) {
        const at = y(to) + random() * (y(from) - y(to)), wave = 4 + random() * 22, turns = 1 + Math.floor(random() * 5), shift = random() * 6;
        pen.strokeStyle = random() < 0.62 ? dark : light;
        pen.globalAlpha = 0.12 + random() * 0.45;
        pen.lineWidth = 1 + random() ** 3 * 9;
        pen.beginPath();
        for (let x = 0; x <= CANVAS_WIDE; x += 16) pen.lineTo(x, at + Math.sin(x / CANVAS_WIDE * TAU * turns + shift) * wave);
        pen.stroke();
      }
      // flecks, which speed draws out into rings of streaks
      for (let fleck = 0; fleck < 500; fleck += 1) {
        pen.globalAlpha = 0.25 + random() * 0.5;
        pen.fillStyle = random() < 0.5 ? dark : light;
        pen.fillRect(random() * CANVAS_WIDE, y(to) + random() * (y(from) - y(to)), 8 + random() * 40, 2 + random() * 3);
      }
      pen.restore();
    },
  };
  return painter;
}

const diamond = (wide, high, colour) => (pen) => {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.moveTo(0, -high / 2); pen.lineTo(wide / 2, 0); pen.lineTo(0, high / 2); pen.lineTo(-wide / 2, 0);
  pen.fill();
};

const pearl = (radius) => (pen) => {
  const shine = pen.createLinearGradient(-radius, -radius, radius, radius);
  shine.addColorStop(0, "#f4fbff"); shine.addColorStop(0.35, "#a8e8e0"); shine.addColorStop(0.65, "#e8b8e8"); shine.addColorStop(1, "#fff0d0");
  pen.fillStyle = shine;
  pen.beginPath();
  pen.arc(0, 0, radius, 0, TAU);
  pen.fill();
};

// engraved slanting strokes and dots: a band that shows whether it turns
const rope = (high, colour, lean = 1) => (pen) => {
  pen.strokeStyle = colour;
  pen.lineWidth = 16;
  pen.lineCap = "round";
  pen.beginPath();
  pen.moveTo(-18 * lean, high / 2 - 8);
  pen.quadraticCurveTo(0, 0, 18 * lean, -high / 2 + 8);
  pen.stroke();
};

const SKINS = {
  walnut(paint, random) {
    paint.wood(0, 1, "#57260e", "#1c0802", "#a8561e", random);
    paint.brass(0.0, 0.11);
    paint.brass(0.19, 0.205);
    paint.repeat(16, 0.265, diamond(62, 76, "#e9bc62"));
    paint.repeat(16, 0.265, pearl(12));
    paint.brass(0.32, 0.335);
    paint.band(0.335, 0.385, "#0f6a62", 0.14);
    paint.repeat(32, 0.36, pearl(14), {metal: 0.6});
    paint.brass(0.385, 0.405);
    // the name's band: dark walnut between two fine brass lines, the letters inlaid in bright brass
    paint.line(0.418, "#d8a44c", 7);
    paint.line(0.622, "#d8a44c", 7);
    for (const [context, ink, edge] of [[paint.pen, "#ffdc8c", "#2a1002"], [paint.rough, "rgb(0,56,255)", "rgb(0,100,0)"]]) {
      context.save();
      context.translate(0.5 * CANVAS_WIDE, paint.y(0.52));
      context.scale(0.7, 1);
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.font = "bold 185px Georgia, 'Times New Roman', serif";
      context.lineWidth = 18;
      context.lineJoin = "round";
      context.strokeStyle = edge;
      context.strokeText("PJ ABSI", 0, 8);
      context.fillStyle = ink;
      context.fillText("PJ ABSI", 0, 8);
      context.restore();
    }
    // opposite the name, and beside it, inlaid flowers of pearl
    // (0 and 1 are the same flower, its two halves at the skin's two edges)
    for (const x of [0.0, 0.1, 0.2, 0.8, 0.9, 1.0]) {
      for (let petal = 0; petal < 8; petal += 1) {
        paint.pen.save();
        paint.pen.translate(x * CANVAS_WIDE, paint.y(0.52));
        paint.pen.scale(0.66, 1);
        paint.pen.rotate(petal / 8 * TAU);
        paint.pen.translate(0, -48);
        paint.pen.scale(0.42, 1);
        paint.pen.fillStyle = "#d89838";
        paint.pen.beginPath();
        paint.pen.arc(0, 0, 40, 0, TAU);
        paint.pen.fill();
        paint.pen.restore();
      }
      paint.pen.save();
      paint.pen.translate(x * CANVAS_WIDE, paint.y(0.52));
      paint.pen.scale(0.66, 1);
      pearl(19)(paint.pen);
      paint.pen.restore();
    }
    paint.brass(0.635, 0.655);
    paint.band(0.66, 0.715, "#7c100a", 0.12);
    paint.repeat(36, 0.688, rope(52, "#ffd878"));
    paint.brass(0.72, 0.735);
    paint.repeat(24, 0.79, diamond(40, 70, "#e9bc62"));
    paint.repeat(24, 0.79, pearl(9), {shift: 0.5});
    paint.band(0.86, 0.9, "#0f6a62", 0.14);
    paint.brass(0.9, 1);
  },
  slim(paint, random) {
    paint.band(0, 1, "#b81830", 0.12);
    paint.brass(0, 0.1);
    for (let k = 0; k < 11; k += 1) {
      const from = 0.14 + k * 0.07;
      paint.band(from, from + 0.035, ["#f2ead8", "#0c7c86", "#f0a018", "#1c2a78"][k % 4], 0.14);
      paint.line(from, "#e8c070", 3);
    }
    for (let k = 0; k < 40; k += 1) paint.repeat(3, 0.16 + random() * 0.7, diamond(40, 26, "#ffe0a0"), {shift: random() * 3});
    paint.repeat(30, 0.53, rope(90, "#ffd878", -1));
    paint.brass(0.9, 1);
  },
  broad(paint, random) {
    paint.wood(0, 1, "#4a1c10", "#180604", "#8a3818", random);
    paint.brass(0, 0.12);
    for (const [from, to, colour] of [[0.26, 0.33, "#14467a"], [0.41, 0.45, "#c8781c"], [0.6, 0.68, "#14467a"], [0.8, 0.84, "#a81c14"]]) {
      paint.band(from, to, colour, 0.14);
      paint.brass(from - 0.012, from);
      paint.brass(to, to + 0.012);
    }
    paint.repeat(24, 0.53, rope(120, "#f0c468"));
    paint.repeat(24, 0.53, pearl(16), {shift: 0.5, metal: 0.6});
    paint.repeat(18, 0.3, diamond(44, 50, "#e8bc60"));
    paint.repeat(36, 0.64, pearl(17), {metal: 0.6});
    paint.repeat(12, 0.74, diamond(120, 80, "#c89440"));
    paint.brass(0.93, 1);
  },
  tin(paint, random) {
    paint.band(0, 1, "#cfd4d8", 0.26, 1);
    for (const [from, to, colour] of [[0.2, 0.34, "#e03818"], [0.34, 0.4, "#f4c020"], [0.66, 0.72, "#f4c020"], [0.72, 0.86, "#1868b0"]]) paint.band(from, to, colour, 0.22, 0.45);
    paint.repeat(14, 0.53, (pen) => {
      pen.fillStyle = "#0c0806";
      pen.beginPath();
      pen.roundRect(-18, -80, 36, 160, 18);
      pen.fill();
      pen.strokeStyle = "#f8f4e8";
      pen.lineWidth = 7;
      pen.stroke();
    }, {roughness: 0.9, metal: 0});
    paint.repeat(14, 0.53, diamond(48, 48, "#f4c020"), {shift: 0.5});
    paint.repeat(22, 0.27, pearl(19), {metal: 0.5});
    paint.repeat(22, 0.79, diamond(40, 66, "#f8f0d8"), {metal: 0.3});
    for (let k = 0; k < 500; k += 1) {                                              // scratches of a long life
      paint.pen.fillStyle = `rgba(255,255,255,${random() * 0.25})`;
      paint.pen.fillRect(random() * CANVAS_WIDE, random() * CANVAS_HIGH, 10 + random() * 60, 1.5);
    }
  },
  tiny(paint, random) {
    paint.wood(0, 1, "#c8843c", "#6a3410", "#f0b868", random);
    paint.brass(0, 0.12);
    paint.band(0.42, 0.62, "#c01818", 0.12);
    paint.brass(0.4, 0.42);
    paint.brass(0.62, 0.64);
    paint.repeat(10, 0.52, diamond(84, 120, "#ffd470"));
    paint.band(0.72, 0.8, "#1a6c44", 0.14);
    paint.brass(0.9, 1);
  },
  pearl(paint, random) {
    paint.band(0, 1, "#e8e4ee", 0.16, 0.35);
    for (let k = 0; k < 900; k += 1) {
      paint.pen.fillStyle = `hsla(${random() * 360},85%,${62 + random() * 22}%,0.45)`;
      paint.pen.beginPath();
      paint.pen.ellipse(random() * CANVAS_WIDE, random() * CANVAS_HIGH, 20 + random() * 70, 8 + random() * 26, random() * 0.5, 0, TAU);
      paint.pen.fill();
    }
    paint.brass(0, 0.1);
    for (const v of [0.3, 0.42, 0.64, 0.76]) paint.brass(v, v + 0.018);
    paint.repeat(20, 0.53, rope(110, "#4a2a7a"), {metal: 0.6});
    paint.repeat(20, 0.7, diamond(46, 60, "#2a1c50"), {metal: 0.4});
    paint.brass(0.92, 1);
  },
};

// ---- the forms: [radius, height] from the steel point up, for a top of radius 1 ----

const FORMS = {
  walnut: {radius: 3.0, engraved: [0.66, 0.72], points: [[0, 0], [0.035, 0.02], [0.07, 0.19], [0.15, 0.22], [0.16, 0.3], [0.34, 0.42], [0.66, 0.6], [0.9, 0.76],
    [0.985, 0.86], [1.0, 1.07], [0.985, 1.3], [0.9, 1.42], [0.66, 1.52], [0.34, 1.57], [0.17, 1.63], [0.12, 1.76], [0.13, 1.9], [0.2, 1.93], [0.2, 2.02], [0.1, 2.08], [0.001, 2.09]]},
  slim: {radius: 1.9, engraved: [0.49, 0.57], points: [[0, 0], [0.04, 0.03], [0.1, 0.35], [0.2, 0.4], [0.3, 0.75], [0.62, 1.2], [0.98, 1.6], [1.0, 1.85], [0.8, 2.15], [0.42, 2.45],
    [0.22, 2.75], [0.16, 3.05], [0.24, 3.2], [0.2, 3.34], [0.001, 3.4]]},
  broad: {radius: 4.6, engraved: [0.47, 0.59], points: [[0, 0], [0.025, 0.01], [0.05, 0.14], [0.11, 0.16], [0.16, 0.24], [0.5, 0.36], [0.86, 0.46], [1.0, 0.56], [0.97, 0.64], [0.8, 0.74],
    [0.5, 0.83], [0.24, 0.9], [0.14, 1.0], [0.09, 1.22], [0.13, 1.3], [0.001, 1.36]]},
  tin: {radius: 2.6, engraved: [0.43, 0.63], points: [[0, 0], [0.04, 0.02], [0.08, 0.2], [0.3, 0.3], [0.8, 0.46], [0.98, 0.66], [1.0, 1.1], [0.98, 1.22], [0.8, 1.42], [0.4, 1.54],
    [0.1, 1.6], [0.07, 2.05], [0.2, 2.1], [0.2, 2.2], [0.001, 2.26]]},
  glass: {radius: 2.8, engraved: [0.45, 0.6], points: [[0, 0], [0.04, 0.02], [0.08, 0.22], [0.3, 0.36], [0.78, 0.6], [1.0, 0.95], [0.96, 1.25], [0.74, 1.54], [0.36, 1.74], [0.14, 1.84],
    [0.1, 2.1], [0.19, 2.18], [0.001, 2.3]]},
  tiny: {radius: 1.0, engraved: [0.43, 0.62], points: [[0, 0], [0.05, 0.03], [0.1, 0.24], [0.45, 0.46], [0.92, 0.82], [1.0, 1.08], [0.84, 1.34], [0.4, 1.52], [0.16, 1.6], [0.13, 1.95],
    [0.22, 2.02], [0.001, 2.12]]},
  pearl: {radius: 2.4, engraved: [0.48, 0.58], points: [[0, 0], [0.035, 0.02], [0.07, 0.2], [0.2, 0.3], [0.34, 0.54], [0.3, 0.66], [0.62, 0.8], [1.0, 1.06], [0.94, 1.3], [0.56, 1.5],
    [0.3, 1.58], [0.34, 1.78], [0.2, 1.98], [0.08, 2.12], [0.001, 2.2]]},
};

export const TOP_KINDS = ["walnut", "slim", "broad", "tin", "glass", "tiny", "pearl"];
export const topSize = (kind) => ({radius: FORMS[kind].radius, height: FORMS[kind].points.at(-1)[1] * FORMS[kind].radius});

// The radius of a top at a height, in world units
export function radiusAt(kind, high) {
  const {radius, points} = FORMS[kind];
  const y = high / radius;
  for (let k = 1; k < points.length; k += 1) {
    if (points[k][1] < y) continue;
    const share = (y - points[k - 1][1]) / Math.max(1e-6, points[k][1] - points[k - 1][1]);
    return radius * (points[k - 1][0] + (points[k][0] - points[k - 1][0]) * share);
  }
  return 0;
}

// A turned body: a smooth line through the form's points with the chisel's fine grooves; the skin lies by height
export function buildBodyGeometry(kind, {sides = 96, fine = 7} = {}) {
  const {radius, points} = FORMS[kind];
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  const high = points.at(-1)[1];
  const lineList = curve.getPoints(points.length * fine).map((point) => {
    const share = point.y / high;
    const groove = [0.195, 0.33, 0.405, 0.635, 0.72, 0.855].some((at) => Math.abs(share - at) < 0.007) ? 0.012 : 0;
    return new THREE.Vector2(Math.max(0.001, point.x - groove) * radius, point.y * radius);
  });
  const geometry = new THREE.LatheGeometry(lineList, sides);
  const spot = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let k = 0; k < spot.count; k += 1) uv.setY(k, spot.getY(k) / (high * radius));
  return geometry;
}

// The skin smeared round: `uShift` turns it, `uBlur` is how much of a turn is smeared, and the engraved band is smeared far less
// `gloss` is how much of the lamps' highlight it throws back; `streak` how strongly the spin shows as slanting strokes
export function buildSkinMaterial(map, stuff, {engraved = [0.5, 0.6], gloss = 1, streak = 0, ...settings} = {}) {
  const material = new THREE.MeshPhysicalMaterial({map, roughnessMap: stuff, metalnessMap: stuff, roughness: 1, metalness: 1, clearcoat: 0.7,
    clearcoatRoughness: 0.26, envMapIntensity: 1.1, ...settings});
  const uniforms = {uShift: {value: 0}, uBlur: {value: 0}, uBandShift: {value: 0}, uGlowShare: {value: 0}, uTime: {value: 0},
    uEngraved: {value: new THREE.Vector2(...engraved)}, uGloss: {value: gloss}, uStreak: {value: streak}};
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_pars_fragment>", `#include <map_pars_fragment>
        uniform float uShift, uBlur, uBandShift, uGlowShare, uTime, uGloss, uStreak; uniform vec2 uEngraved;
        float engravedShare() { return smoothstep(uEngraved.x - 0.012, uEngraved.x, vMapUv.y) * (1.0 - smoothstep(uEngraved.y, uEngraved.y + 0.012, vMapUv.y)); }
        vec4 smeared(sampler2D skin, vec2 at) {
          float inBand = engravedShare();
          float wide = uBlur * (1.0 - inBand * 0.9);
          vec2 from = at + vec2(mix(uShift, uBandShift, inBand), 0.0);
          if (wide < 0.001) return texture2D(skin, from);
          vec2 dx = dFdx(at), dy = dFdy(at);
          dx.x += wide / 16.0 * 0.7;
          vec4 sum = vec4(0.0);
          for (int k = 0; k < 16; k++) sum += textureGrad(skin, from + vec2((float(k) / 15.0 - 0.5) * wide, 0.0), dx, dy);
          return sum / 16.0;
        }`)
      // the strokes of the spin move with the engraved band: backwards on the beat, or standing still
      .replace("#include <map_fragment>", `vec4 sampledDiffuseColor = smeared(map, vMapUv); diffuseColor *= sampledDiffuseColor;
        float turning = uStreak * smoothstep(0.03, 0.16, uBlur) * smoothstep(0.17, 0.24, vMapUv.y) * (1.0 - smoothstep(0.84, 0.92, vMapUv.y));
        float slant = (vMapUv.x + uBandShift) * 11.0 + vMapUv.y * 5.0;
        float stroke = smoothstep(0.35, 0.95, cos(6.2831853 * slant));
        float shadow = smoothstep(0.35, 0.95, -cos(6.2831853 * slant));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.62, 0.22), stroke * turning);
        diffuseColor.rgb *= 1.0 - shadow * turning * 0.85;`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        reflectedLight.directSpecular *= uGloss;
        #ifdef USE_CLEARCOAT
          clearcoatSpecularDirect *= uGloss;
        #endif`)
      .replace("#include <roughnessmap_fragment>", "vec4 texelStuff = smeared(roughnessMap, vMapUv); float roughnessFactor = max(0.24, roughness * texelStuff.g);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness * texelStuff.b;")
      // the engraved band melts into colour as it turns
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float hue = fract(vMapUv.x * 3.0 + uBandShift * 3.0 + vMapUv.y * 4.0 - uTime * 0.11);
        totalEmissiveRadiance += (0.5 + 0.5 * cos(6.2831853 * (hue + vec3(0.0, 0.33, 0.67)))) * engravedShare() * uGlowShare * (0.25 + diffuseColor.rgb * 0.9);`);
  };
  material.customProgramCacheKey = () => "tops-skin";
  material.uniforms = uniforms;
  return material;
}

const paintedMap = new Map();

// A kind's skin is painted once and shared by every top of that kind: [the colours, what is metal and how rough]
function skinTextures(kind) {
  if (paintedMap.has(kind)) return paintedMap.get(kind);
  const painted = buildPainter();
  SKINS[kind](painted, seededChance(TOP_KINDS.indexOf(kind) + 11));
  const texture = (canvas, colour) => buildCanvasTexture(canvas.width, canvas.height, (pen) => pen.drawImage(canvas, 0, 0), {colour});
  const made = [texture(painted.skin, true), texture(painted.stuff, false)];
  paintedMap.set(kind, made);
  return made;
}

// thin arcs of light round a spinning top: the wind it makes
function buildWind(kind) {
  const {radius, height} = topSize(kind);
  const group = new THREE.Group();
  const material = new THREE.ShaderMaterial({
    uniforms: {uStrength: {value: 1}, uColour: {value: new THREE.Color(1.0, 0.82, 0.55)}},
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uStrength; uniform vec3 uColour; varying vec2 vUv;
      void main() {
        float tail = vUv.x * vUv.x * smoothstep(1.0, 0.94, vUv.x);
        gl_FragColor = vec4(uColour * tail * uStrength, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const arcList = [[0.1, 0.55, 0.0], [0.27, 1.16, 2.2], [0.46, 1.22, 4.1], [0.62, 1.14, 1.3], [0.78, 0.8, 5.2], [0.4, 1.4, 3.0]].map(([share, out, start]) => {
    const high = share * height;
    const ring = Math.min(radius * 1.45, Math.max(radiusAt(kind, high) * 1.06, radius * out * 0.8));
    const arc = new THREE.Mesh(new THREE.TorusGeometry(ring, radius * 0.006 + 0.008, 4, 64, TAU * 0.34), material);
    arc.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group();
    holder.position.y = high;
    holder.add(arc);
    holder.start = start;
    group.add(holder);
    return holder;
  });
  return {group, turn(angle, strength) {
    material.uniforms.uStrength.value = strength;
    group.visible = strength > 0.02;
    arcList.forEach((arc, k) => { arc.rotation.y = arc.start + angle * (1 + k * 0.13); });
  }};
}

const standard = (settings) => new THREE.MeshPhysicalMaterial(settings);

// One top with its foot at the origin. `set({shift, band, blur, glow, wind, turn, t})`
export function buildTop(kind, {wind = true} = {}) {
  const {radius, height} = topSize(kind);
  const group = new THREE.Group();
  const spinning = new THREE.Group();                             // what truly turns: the parts that are not round
  group.add(spinning);
  const steel = standard({color: 0xc8ccd4, metalness: 1, roughness: 0.18});
  const brass = standard({color: 0xe0ac50, metalness: 1, roughness: 0.22});
  let material = null, inner = null;
  if (kind === "glass") {
    const glass = standard({color: 0xbfe8e0, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.2, clearcoat: 1, envMapIntensity: 3,
      iridescence: 0.6, iridescenceIOR: 1.4, depthWrite: false, side: THREE.DoubleSide, specularIntensity: 1});
    const body = mesh(buildBodyGeometry(kind), glass);
    body.renderOrder = 3;
    group.add(body);
    // ribbons of coloured glass wound through the wall
    for (let k = 0; k < 6; k += 1) {
      const pointList = [];
      for (let n = 0; n <= 40; n += 1) {
        const share = 0.1 + n / 40 * 0.74;
        const high = share * height, round = k / 6 * TAU + share * 3.4;
        pointList.push(new THREE.Vector3(Math.sin(round) * radiusAt(kind, high) * 0.985, high, Math.cos(round) * radiusAt(kind, high) * 0.985));
      }
      const colour = [0x20d0c0, 0xff5090, 0xffc030][k % 3];
      spinning.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pointList), 80, 0.045, 6), standard({color: colour, emissive: colour, emissiveIntensity: 0.35, roughness: 0.15})));
    }
    for (const [y, r] of [[height * 0.41, radius], [height * 0.77, radius * 0.4]]) group.add(mesh(new THREE.TorusGeometry(r, 0.06, 12, 96).rotateX(Math.PI / 2), brass, 0, y, 0));
    inner = buildTop("tiny", {wind: false});
    inner.scale.setScalar(1.15);
    inner.position.y = height * 0.22;
    group.add(inner);
    group.add(mesh(new THREE.ConeGeometry(0.22, height * 0.22, 24).rotateX(Math.PI), steel, 0, height * 0.11, 0));
  } else {
    const [map, stuff] = skinTextures(kind);
    material = buildSkinMaterial(map, stuff, {engraved: FORMS[kind].engraved,
      ...(kind === "pearl" ? {iridescence: 1, iridescenceIOR: 1.5} : {}), ...(kind === "walnut" ? {envMapIntensity: 0.65, clearcoat: 0.35, clearcoatRoughness: 0.45, gloss: 0.3, streak: 0.5} : {})});
    group.add(mesh(buildBodyGeometry(kind), material));
    group.add(mesh(new THREE.ConeGeometry(radius * 0.05, radius * 0.13, 20).rotateX(Math.PI), steel, 0, radius * 0.065, 0));
  }
  const blades = wind ? buildWind(kind) : null;
  if (blades) group.add(blades.group);

  group.kind = kind;
  group.skin = material;
  group.radius = radius;
  group.height = height;
  group.set = ({shift = 0, band = shift, blur = 0, glow = 0, strength = 0, turn = 0, t = 0}) => {
    if (material) {
      const uniforms = material.uniforms;
      uniforms.uShift.value = shift % 1;
      uniforms.uBandShift.value = band % 1;
      uniforms.uBlur.value = blur;
      uniforms.uGlowShare.value = glow;
      uniforms.uTime.value = t;
    }
    spinning.rotation.y = -(kind === "glass" ? band : shift) * TAU;
    inner?.set({shift: -band * 2, band: -band * 3, blur: blur * 0.6, glow: glow + 0.25, t});
    blades?.turn(turn, strength);
  };
  return group;
}

function seededChance(seed) {
  let state = seed * 2654435761 >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
