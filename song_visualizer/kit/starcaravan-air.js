// The air of Caravan of Stars: copper dusk over sand, indigo, violet with a green edge, and silver before morning. A river of stars (`band`) grows brighter through the song, and the
// artist's name stands once in the sky, written in small stars (`named`). `fallen`: how far one falling star has come, from 0 to 1.
import * as THREE from "three";

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

// Where the name stands: its middle as an angle round the eye and a height, and how wide it is
export const NAME = {round: 0.0, up: 0.64, wide: 0.60};

// `airAt`: the sky in a direction; `lightIt` lights a surface by the sky, by the last sun (or the moon) and by the lamp at the well; `throughIt`: the light through a thin leaf; `intoAir`: haze
export const AIR = `
  uniform vec3 skyTop, skyLow, edgeColour, hazeColour, sunColour, sunWay, lampAt; uniform float time, beat, murk, stars, wind, band, disc, named, lamp, starLight; uniform sampler2D nameSheet;
  float starsAt(vec2 at, float most, float big) { vec2 cell = floor(at); float own = hash2(cell); vec2 off = fract(at) - 0.5 - 0.6 * (vec2(fract(own * 31.0), fract(own * 57.0)) - 0.5); return smoothstep((0.05 + 0.10 * pow(fract(own * 73.0), 4.0)) * big, 0.0, length(off)) * step(1.0 - most, own) * (0.72 + 0.28 * sin(time * (0.8 + 1.6 * fract(own * 17.0)) + own * 90.0)); }
  vec3 airAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), round_ = atan(w.x, -w.z), toSun = max(dot(w, sunWay), 0.0); vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.62, pow(h, 0.62))); colour = mix(colour, edgeColour, 0.65 * smoothstep(0.02, 0.10, h) * smoothstep(0.34, 0.10, h));
    colour += sunColour * (0.20 * pow(toSun, 5.0) + 0.34 * pow(toSun, 60.0)); float round2 = smoothstep(0.99900, 0.99920, toSun); colour = mix(colour, max(colour, sunColour * 1.3 + 0.5), round2 * disc * fine);
    // the river of stars: a slanting band with dark clouds of dust in it
    vec3 pole = normalize(vec3(0.62, 0.42, 0.66)); float off = dot(w, pole), along = atan(dot(w, normalize(cross(pole, vec3(0.0, 1.0, 0.0)))), dot(w, normalize(cross(pole, cross(pole, vec3(0.0, 1.0, 0.0)))))); vec2 q = vec2(along * 3.0, off * 7.0); float cloud = fbm2(q + 3.0), dust = smoothstep(0.42, 0.68, fbm2(q * vec2(1.3, 2.4) + 11.0)), milk = exp(-off * off * 26.0) * (0.35 + 0.95 * cloud) * (1.0 - 0.70 * dust * exp(-off * off * 60.0));
    colour += band * milk * mix(vec3(0.30, 0.36, 0.72), vec3(0.92, 0.70, 0.62), smoothstep(0.35, 0.75, cloud)) * 0.62 * smoothstep(0.0, 0.22, h);
    if (stars > 0.0) {
      float up_ = asin(clamp(w.y, 0.0, 1.0)), clear = smoothstep(0.02, 0.22, h); vec2 at = vec2(round_ * max(cos(up_), 0.25), up_); vec3 light = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.88, 0.70), hash2(floor(at * 34.0) + 5.0));
      colour += light * stars * clear * (starsAt(at * 34.0, 0.30, 1.0) * 1.15 + starsAt(at * 74.0 + 9.0, 0.22 + 0.55 * milk * band, 0.9) * 0.62);
      // his name: small stars that stand close together, and a breath of light behind them
      if (named > 0.0) { vec2 n = vec2((round_ - ${NAME.round.toFixed(2)}) * ${Math.cos(NAME.up).toFixed(3)} / ${NAME.wide.toFixed(2)} + 0.5, (up_ - ${NAME.up.toFixed(2)}) / ${NAME.wide.toFixed(2)} + 0.5); if (n.x > 0.0 && n.x < 1.0 && n.y > 0.0 && n.y < 1.0) { float letter = texture2D(nameSheet, n).a, wide = smoothstep(0.35, 0.65, letter); float halo = texture2D(nameSheet, n, 5.0).a; colour *= 1.0 - 0.30 * named * smoothstep(0.50, 0.15, length(n - 0.5)); colour += named * (halo * 0.16 * vec3(0.40, 0.55, 1.0) + wide * (vec3(0.30, 0.42, 0.90) * 0.34 + vec3(1.0, 0.95, 0.86) * (starsAt(n * 64.0, 0.92, 2.7) * 1.7 + starsAt(n * 150.0 + 3.0, 0.7, 2.2) * 0.6))); } }
    }
    return colour;
  }
  vec3 lightIt(vec3 own, vec3 n, vec3 world) { vec3 to = lampAt - world; float far = dot(to, to), flame = lamp * 26.0 / (14.0 + far) * (0.25 + 0.75 * max(dot(n, to * inversesqrt(max(far, 0.01))), 0.0)); return own * (mix(skyLow, skyTop, 0.45 + 0.35 * n.y) * (0.52 + 0.30 * n.y) + sunColour * (0.06 + 1.05 * max(dot(n, sunWay), 0.0)) + vec3(1.0, 0.62, 0.26) * flame + vec3(0.42, 0.55, 1.0) * starLight * (0.30 + 0.30 * n.y)); }
  vec3 throughIt(vec3 own, vec3 n, vec3 world) { return own * sunColour * (0.12 + 0.95 * max(-dot(n, sunWay), 0.0)); }
  vec3 intoAir(vec3 colour, vec3 world) { vec3 to = world - cameraPosition; float away = length(to), warm = pow(max(dot(to / max(away, 0.001), sunWay), 0.0), 5.0); return clamp(mix(hazeColour + sunColour * 0.25 * warm, colour, exp(-away * murk)), 0.0, 4.0); }`;

function drawName() {
  const pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 1024}).getContext("2d");
  Object.assign(pen, {fillStyle: "#fff", textAlign: "center", textBaseline: "middle", font: "800 330px Helvetica, Arial, sans-serif", letterSpacing: "24px"});
  pen.fillText("PJ", 524, 330, 860);
  pen.fillText("ABSI", 524, 690, 860);
  const sheet = new THREE.CanvasTexture(pen.canvas);
  Object.assign(sheet, {anisotropy: 8, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});

  return sheet;
}

export function buildAir() {
  const colour = () => ({value: new THREE.Color(0x888888)}), number = (value) => ({value});

  // `lamp`: the oil lamp on the rim of the well at `lampAt`; `starLight`: the blue light that the camels of stars throw on the sand; `cast`-free names only, since GLSL reserves that word
  return {time: number(0), beat: number(0), murk: number(0.002), stars: number(0), wind: number(0.5), band: number(0), disc: number(0), named: number(0), lamp: number(0), starLight: number(0), lampAt: {value: new THREE.Vector3()}, nameSheet: {value: drawName()},
    skyTop: colour(), skyLow: colour(), edgeColour: colour(), hazeColour: colour(), sunColour: colour(), sunWay: {value: new THREE.Vector3(-0.6, 0.2, -0.7).normalize()}, landHigh: {value: null}};
}

export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), new THREE.ShaderMaterial({uniforms: air, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }", fragmentShader: `${NOISE} ${AIR} varying vec3 vWay; void main() { gl_FragColor = vec4(airAt(normalize(vWay), 1.0), 1.0); }`}));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  return mesh;
}
