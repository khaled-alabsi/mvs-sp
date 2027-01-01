// The land of Ink River: white paper with fibres in it, mountains that a brush draws one behind the other, and a floor of wet paper over which thin ink runs as a river.
// Everything here is ink on paper: a surface says how much ink lies on it (0 to 1), and `inked` turns that into a colour. `flood` turns the sheet round, white lines on black.
import * as THREE from "three";

export const FLOOR = 150;                   // how far the wet paper runs
export const BLOOMS = 8;                    // how many flowers of wet colour the sheet holds at one time

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

export const AIR = `
  uniform vec3 paperColour, nightColour, goldColour, sunColour, sunWay; uniform float time, beat, flood, gold, red, murk, wash, pale; uniform sampler2D nameSheet;
  // Thin ink lets the paper through: a little is grey, much is a cool black. At the flood the sheet is black and the drawing is what stays white; the black comes in stains.
  // \`pale\`: how far everything drawn has been washed out again
  vec3 inked(float d, vec2 at) {
    float grain = noise2(at * 7.0) * 0.6 + noise2(at * 23.0) * 0.4, stain = smoothstep(0.0, 0.35, flood * 1.35 - 0.55 * noise2(at * 0.45 + 3.0) - 0.30 * noise2(at * 1.6) - 0.15 * grain); d = max(d, 0.0) * (0.78 + 0.44 * grain) * (1.0 - pale);
    return mix(paperColour * exp(-d * vec3(3.15, 2.95, 2.60)), mix(nightColour, paperColour * 0.90, 1.0 - exp(-d * 2.6)), stain);
  }
  // A pigment in the wet sheet: it takes away the light of the other colours, on the white paper as on what stays white in the flood. \`tint\`: how far the colours have come
  uniform float tint;
  vec3 dyed(vec3 colour, vec3 pigment, float much) { return colour * exp(-max(much, 0.0) * tint * (1.0 - pale) * (1.05 - pigment) * 1.7); }
  // Flowers of wet colour that bleed open on the sheet itself. \`bloomAt\`: the way round, the height, the size and the turn; \`bloomMore\`: how far it is open, how much of its
  // colour is left, its petals and its seed. The pigment gathers at the wet edge and in fine veins; on the black sheet the flower is light
  uniform vec4 bloomAt[${BLOOMS}], bloomMore[${BLOOMS}]; uniform vec3 bloomColour[${BLOOMS}];
  vec3 bloomOn(vec3 colour, float round_, float h) {
    for (int number = 0; number < ${BLOOMS}; number++) {
      vec4 at = bloomAt[number], more = bloomMore[number]; if (more.y < 0.004) continue;
      vec2 p = vec2((round_ - at.x) * cos(h), h - at.y) / at.z; if (dot(p, p) > 2.4) continue;
      float seed = more.w, a = atan(p.x, p.y) + at.w, far = length(p), petal = pow(abs(cos(a * more.z * 0.5)), 0.55), bleed = fbm2(p * 2.6 + seed * 17.0) - 0.5, fine = noise2(p * 11.0 + seed * 31.0) - 0.5;
      float edge = more.x * (0.44 + 0.50 * petal * (0.86 + 0.28 * noise2(vec2(floor(a * more.z / 6.28318 + 0.5), seed * 9.0)))) + (0.34 * bleed + 0.07 * fine) * more.x, under = edge - far;
      float body = smoothstep(0.0, 0.05, under), rim = exp(-max(under, 0.0) * 17.0), vein = smoothstep(0.62, 0.95, noise2(vec2(a * 15.0 + 3.0 * bleed, far * 2.2 + seed * 5.0))) * smoothstep(0.10, 0.45, far), fold = 1.0 - petal, heart = smoothstep(0.24, 0.05, far + 0.10 * bleed), dots = smoothstep(0.62, 0.80, noise2(vec2(a * 9.0, far * 26.0))) * smoothstep(0.34, 0.22, far) * smoothstep(0.10, 0.18, far);
      float d = body * (0.26 + 0.55 * smoothstep(-0.25, 0.35, bleed) * (1.0 - 0.45 * far) + 0.75 * rim + 0.42 * vein + 0.50 * fold * smoothstep(0.9, 0.2, far) + 0.9 * heart + 0.9 * dots) * more.y;
      colour = mix(colour * exp(-d * (1.04 - bloomColour[number]) * 1.9), colour + bloomColour[number] * bloomColour[number] * d * 0.85, flood);
    }
    return colour;
  }
  vec3 airBase() { return mix(paperColour * 0.985, nightColour * 1.5, flood); }
  vec3 airAt(vec3 w, float fine) {
    float h = w.y, round_ = atan(w.x, -w.z); vec2 at = vec2(round_ * 6.0, h * 7.0);
    // long pale washes, and the fibres of the paper
    float cloud = smoothstep(0.42, 0.85, fbm2(at * vec2(0.45, 1.1) + vec2(time * 0.010, 0.0))) * smoothstep(0.02, 0.35, h), hair = smoothstep(0.035, 0.0, abs(noise2(at * vec2(3.0, 16.0) + 4.0 * noise2(at * 1.7)) - 0.5)) * step(0.62, noise2(at * 2.3 + 8.0));
    vec3 colour = bloomOn(inked(cloud * wash * 0.34 + hair * 0.045 * fine + 0.015, at), round_, asin(clamp(h, -1.0, 1.0)));
    // the red sun: one wet round stroke, a little uneven at its edge
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), sunWay)); vec2 on = vec2(dot(w, side), dot(w, cross(sunWay, side))); float turn_ = atan(on.x, on.y), far = length(on) + 0.0012 * sin(turn_ * 3.0 + 1.0) + 0.0007 * sin(turn_ * 7.0) + 0.0012 * (noise2(on * 300.0) - 0.5), disc = smoothstep(0.118, 0.112, far) * step(0.0, dot(w, sunWay));
    // the artist's name is left open in the red, like the letters of a stamp, a little eaten at their edges
    float open_ = smoothstep(0.42, 0.58, texture2D(nameSheet, vec2(0.5 - on.x / 0.20, 0.5 + on.y / 0.10)).r - 0.22 * (noise2(on * 520.0) - 0.5)) * step(abs(on.x), 0.099) * step(abs(on.y), 0.049) * smoothstep(0.55, 1.0, red);
    colour = mix(colour, sunColour * (0.90 + 0.16 * noise2(on * 22.0) + 0.10 * smoothstep(0.08, 0.118, far)), disc * red * (1.0 - 0.94 * open_));
    // gold leaf: thin squares with torn edges that settle on the sheet
    float leaf = 0.0, bright = 0.0;
    for (int size = 0; size < 3; size++) {
      float fine_ = 3.0 + 5.5 * float(size) * float(size + 1) * 0.5, lean = 0.5 + float(size) * 0.9; mat2 spin = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)); vec2 cell = spin * at * fine_ * 0.6 + float(size) * 7.3 + 0.30 * noise2(at * 4.0), in_ = abs(fract(cell) - 0.5);
      float one = hash2(floor(cell)), torn = 0.10 + 0.30 * hash2(floor(cell) + 3.0) * noise2(at * 14.0 + one * 9.0), drift = fbm2(at * 0.7 + 3.0), here = step(max(in_.x, in_.y * 1.3), torn) * step(1.0 - 0.75 * gold * smoothstep(0.34, 0.66, drift), one) * smoothstep(0.0, 0.22, h + 0.1 * one);
      bright = mix(bright, 0.66 + 0.60 * hash2(floor(cell) + 5.0), here); leaf = max(leaf, here);
    }
    return mix(colour, goldColour * bright, leaf * 0.92 * (1.0 - disc * red));
  }
  vec3 intoAir(vec3 colour, vec3 world) { float away = max(length(world - cameraPosition) - 9.0, 0.0); return mix(airBase(), colour, exp(-away * murk)); }`;

/** The artist's name, white on black, for the red sun of the last part. */
function drawName() {
  const sheet = Object.assign(document.createElement("canvas"), {width: 1024, height: 512}), pen = sheet.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 1024, 512);
  pen.fillStyle = "#fff";
  pen.font = "700 220px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", 512, 266, 860);

  return Object.assign(new THREE.CanvasTexture(sheet), {generateMipmaps: false, minFilter: THREE.LinearFilter});
}

export function buildAir() {
  const colour = (value) => ({value: new THREE.Color(value)}), number = (value) => ({value});
  return {nameSheet: {value: drawName()}, bloomAt: {value: Array.from({length: BLOOMS}, () => new THREE.Vector4(0, 0, 1, 0))}, bloomMore: {value: Array.from({length: BLOOMS}, () => new THREE.Vector4(0, 0, 5, 0))}, bloomColour: {value: Array.from({length: BLOOMS}, () => new THREE.Color(0xffffff))}, time: number(0), beat: number(0), flood: number(0), gold: number(0), tint: number(0), red: number(0), murk: number(0.008), wash: number(0.4), pale: number(0), flower: number(0), drawn: number(0), run: number(0), wide: number(1), sunWay: {value: new THREE.Vector3(0.25, 0.30, -0.92).normalize()},
    paperColour: colour(0xfffbf1), nightColour: colour(0x07090d), goldColour: colour(0xe0ac3e), sunColour: colour(0xc8281c)};
}

export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    uniforms: air, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} varying vec3 way; void main() { gl_FragColor = vec4(airAt(normalize(way), 1.0), 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return mesh;
}

// Five rows of mountains, each a round curtain. `air.drawn` counts the rows a brush has drawn: 2.4 means two stand and the third is 40 % of the way round
export function buildMountains(air) {
  const ROWS = [[330, 118], [250, 84], [185, 60], [135, 38], [100, 21]];
  return ROWS.flatMap(([far, high], row) => [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(far, far, high, 160, 1, true).translate(0, high / 2, 0), new THREE.ShaderMaterial({
      uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide, blending: THREE.CustomBlending, depthWrite: false,          // blended, yet drawn in the order of the solid things: before the plants
      vertexShader: "uniform float flip; varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position * vec3(1.0, flip, 1.0), 1.0); }",
      fragmentShader: `${NOISE} ${AIR} uniform float flip, drawn; varying vec3 vWorld;
        void main() {
          float round_ = atan(vWorld.x, -vWorld.z), row = ${row.toFixed(1)}, h = vWorld.y / ${high.toFixed(1)}; vec2 at = vec2(abs(round_) < 3.1 ? round_ : 3.1, h);
          // steep single peaks between long saddles, as a brush sets them
          float s = round_ * (3.0 + row * 1.3) + row * 17.0, peak = pow(noise2(vec2(s, row)), 2.2) * 0.95 + 0.26 * fbm2(vec2(s * 3.1, row + 4.0)) + 0.05 * noise2(vec2(s * 19.0, 2.0)), ridge = clamp(peak * 0.80 + 0.05, 0.0, 0.97);
          float under = ridge - h; if (under < 0.0) discard;
          // the brush goes round from the left; its front is wet and frayed
          float share = clamp(drawn - row, 0.0, 1.0), front = (round_ / 3.14159 * 0.5 + 0.5) + 0.05 * noise2(vec2(h * 14.0, row)) + 0.02 * noise2(vec2(h * 60.0, row)), here = smoothstep(0.0, 0.03, share * 1.10 - front);
          // dark along the ridge, creases that run down from it, and mist below
          float crease = smoothstep(0.55, 0.85, noise2(vec2(s * 9.0 + under * 7.0 * (noise2(vec2(s * 2.0, 7.0)) - 0.5), under * 5.0))), dry = noise2(vec2(s * 40.0, h * 26.0));
          float d = (0.16 + 0.10 * row) * (0.42 + 1.9 * exp(-under * 26.0) + 0.95 * crease * exp(-under * 5.5) * (0.55 + 0.75 * dry)), mist = smoothstep(0.0, 0.10 + 0.55 * ridge, h) * exp(-under * 2.2);
          // the far rows are violet, the near ones jade; the colour lies in pools and is strongest under the ridge
          float pool = fbm2(vec2(s * 1.3 + row, h * 5.0)); vec3 pigment = mix(vec3(0.52, 0.24, 0.88), mix(vec3(0.12, 0.42, 0.92), vec3(0.04, 0.60, 0.50), smoothstep(1.6, 4.0, row)), smoothstep(0.0, 1.8, row));
          gl_FragColor = vec4(dyed(inked(d * 1.35, vec2(s * 3.0, h * 20.0)), pigment, 0.25 + 1.5 * smoothstep(0.30, 0.72, pool) + 0.8 * exp(-under * 9.0)), here * mist * (flip > 0.0 ? 1.0 : 0.34));
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = (flip < 0 ? -8.9 : -3.9) + row * 0.1;

    return mesh;
  }));
}

// Where the middle of the river lies at the depth z, and how the shader asks for it
export const riverAt = (z) => 5.5 * Math.sin(z * 0.075 + 0.6) + 2.2 * Math.sin(z * 0.19 + 2.0);
const RIVER = `uniform float run, wide, flower; float riverAt(float z) { return 5.5 * sin(z * 0.075 + 0.6) + 2.2 * sin(z * 0.19 + 2.0); }
  // A flower with eight petals seen from above, each petal a stroke that leaves the middle and comes back to it
  float flowerInk(vec2 p, float share) {
    float round_ = atan(p.x, p.y), far = length(p), petal = abs(cos(round_ * 4.0)), rim = 3.2 + 7.4 * pow(petal, 0.62), inner_ = 1.6 + 4.2 * pow(petal, 1.3), press = 0.20 + 0.16 * noise2(p * 0.9), come = share * 13.0 - far, dry = 0.55 + 0.6 * noise2(p * 2.4);
    float ink = smoothstep(press, press * 0.4, abs(far - rim)) + 0.6 * smoothstep(press * 0.6, 0.02, abs(far - inner_)) + 0.35 * smoothstep(0.16, 0.0, abs(sin(round_ * 24.0)) * far * 0.04) * smoothstep(rim, rim * 0.5, far) * smoothstep(1.4, 2.4, far) + 0.22 * smoothstep(rim, 0.5, far);
    return ink * dry * smoothstep(0.0, 1.2, come);
  }`;

// The floor in two sheets with the mirror images between them. `air.run`: how far the river has come, from the far end (0) to behind the eye (1); `air.wide`: its width
export function buildFloor(air) {
  const VERTEX = "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", shape = new THREE.CircleGeometry(FLOOR, 96).rotateX(-Math.PI / 2);
  const under = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} varying vec3 vWorld;
    void main() { vec3 back = normalize(vWorld - cameraPosition); gl_FragColor = vec4(airAt(vec3(back.x, abs(back.y), back.z), 0.0), smoothstep(${FLOOR.toFixed(1)}, ${(FLOOR * 0.55).toFixed(1)}, length(vWorld.xz))); }`}));
  under.renderOrder = -9;
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false}));
  wipe.renderOrder = -4;
  wipe.onBeforeRender = (renderer) => renderer.clearDepth();
  const skin = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: air, transparent: true, depthWrite: false, vertexShader: VERTEX, fragmentShader: `${NOISE} ${AIR} ${RIVER} varying vec3 vWorld;
    void main() {
      vec2 p = vWorld.xz; vec3 look = normalize(vWorld - cameraPosition); float away = length(vWorld - cameraPosition), glance = 0.10 + 0.72 * pow(clamp(1.0 + look.y, 0.0, 1.0), 2.4);
      // the edge bleeds along the fibres, the ink inside draws long threads that move with the stream
      float bleed = 1.5 * (fbm2(p * 0.55) - 0.5) + 0.55 * (fbm2(p * 2.6 + 5.0) - 0.5), across = p.x - riverAt(p.y) + bleed, half_ = wide * (1.5 + 0.8 * noise2(vec2(p.y * 0.11, 3.0)));
      float come = smoothstep(0.0, 6.0, run * 170.0 - 110.0 - p.y + 5.0 * noise2(p * 0.7) - 0.06 * across * across), body = smoothstep(half_ + 0.35, half_ - 0.25, abs(across)) * come, halo = smoothstep(half_ + 2.6, half_, abs(across)) * come;
      float stream = p.y - time * 1.5, thread = fbm2(vec2(across * 2.6 + 1.2 * noise2(vec2(across, stream * 0.30)), stream * 0.22)), rim = smoothstep(0.55, 0.05, abs(abs(across) - half_)) * come;
      float d = body * (0.34 + 0.85 * smoothstep(0.30, 0.75, thread)) + halo * 0.10 + rim * 0.30, hair = smoothstep(0.03, 0.0, abs(noise2(p * vec2(0.9, 5.0) + 3.0 * noise2(p * 0.6)) - 0.5)) * step(0.6, noise2(p * 0.7 + 8.0)) * exp(-away * 0.05);
      d *= 1.0 - 0.85 * smoothstep(0.0, 0.5, flower); if (flower > 0.0) d = max(d, flowerInk(p, flower));
      // where pigment runs in the river its black is thinner, or it would swallow the colour; the round flower goes from saffron in its heart over rose to violet
      d *= 1.0 - 0.62 * body * tint * (1.0 - flood); vec3 pigment = mix(vec3(0.06, 0.34, 0.95), vec3(0.50, 0.18, 0.92), smoothstep(0.35, 0.65, noise2(p * 0.16)));
      vec3 colour = dyed(inked(d + hair * 0.05 + 0.02, p * 0.8), pigment, body * (0.75 + 0.9 * thread) + halo * 0.45);
      if (flower > 0.0) { float far = length(p); colour = dyed(colour, mix(vec3(1.0, 0.55, 0.05), mix(vec3(0.95, 0.20, 0.45), vec3(0.42, 0.22, 0.95), smoothstep(5.5, 9.5, far)), smoothstep(1.5, 5.5, far)), 1.5 * smoothstep(0.05, 0.4, flowerInk(p, flower)) * (1.0 - body * 0.5)); } colour = mix(colour, goldColour * (0.7 + 0.5 * thread), gold * 0.55 * body * smoothstep(0.55, 0.75, thread));
      // at the flood the river would be one flat blue: it is deep in its middle, carries dark and light veils of ink, and thin bright threads run on it with the stream
      float night = flood * body; if (night > 0.01) {
        float bend = 1.6 * fbm2(vec2(across * 0.5, stream * 0.10)) + 0.5 * noise2(vec2(across * 1.8, stream * 0.45)), veil = fbm2(vec2(across * 0.9 + 2.0 * bend, stream * 0.13 + 4.0)), lineA = 1.0 - abs(noise2(vec2(across * 1.5 + 2.4 * bend, stream * 0.09)) * 2.0 - 1.0), lineB = 1.0 - abs(noise2(vec2(across * 4.2 + 4.0 * bend, stream * 0.16 + 9.0)) * 2.0 - 1.0), stepA = fwidth(across * 1.5) + 0.004, deep = smoothstep(0.0, 0.85, 1.0 - abs(across) / max(half_, 0.1));
        colour *= mix(1.0, mix(1.25, 0.42, deep) * mix(0.55, 1.45, smoothstep(0.32, 0.66, veil)), night); vec3 lit_ = mix(vec3(0.30, 0.62, 1.0), vec3(0.78, 0.52, 1.0), smoothstep(0.35, 0.65, noise2(p * 0.16)));
        colour += lit_ * night * tint * (0.50 * smoothstep(0.95 - stepA, 1.0, lineA) + 0.28 * smoothstep(0.93 - 2.0 * stepA, 1.0, lineB) * exp(-away * 0.03) + 0.05 * smoothstep(0.5, 0.8, veil)) * (0.55 + 0.45 * beat); }
      gl_FragColor = vec4(intoAir(colour, vWorld), (1.0 - glance * mix(0.78, 0.62, body)) * smoothstep(${FLOOR.toFixed(1)}, ${(FLOOR * 0.55).toFixed(1)}, length(p)));
    }`}));
  skin.renderOrder = 1.5;
  for (const mesh of [under, wipe, skin]) mesh.frustumCulled = false;

  return [under, wipe, skin];
}
