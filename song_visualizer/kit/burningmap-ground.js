// The sheet and what lies under it: paper with ink, fibres, stains and a burning, curling edge; and where it has burnt away the
// real land with grass, rock, sand or water. Both are one net of points that the card lifts to its height.
import * as THREE from "three";
import {FIELD_GLSL, FOLD_GLSL, SIZE} from "./burningmap-field.js";

// the light every part of this world shares: one low sun, the blue of the sky, haze far off, and the glow of the fire
export const LIGHT_GLSL = `
  uniform vec3 sunWay, sunColour, skyColour, haze;
  vec3 lightUp(vec3 base, vec3 normal) { return base * (sunColour * max(dot(normal, sunWay), 0.0) + skyColour * (0.55 + 0.45 * normal.y)); }
  vec3 hazed(vec3 colour, float far) { return mix(colour, haze, smoothstep(110.0, 330.0, far) * 0.9); }`;

export function buildShared() {
  return {land: {value: 0}, reach: {value: 0}, now: {value: 0}, island: {value: 0},source: {value: new THREE.Vector2(-40, 30)}, second: {value: new THREE.Vector2(30, -34)},
          third: {value: new THREE.Vector2(45, 40)}, fold: {value: 0}, bloom: {value: 0}, sunWay: {value: new THREE.Vector3(-0.5, 0.5, 0.4).normalize()},
          sunColour: {value: new THREE.Color()}, skyColour: {value: new THREE.Color()}, haze: {value: new THREE.Color()}, ember: {value: 0},
          ink: {value: null}, inkShare: {value: 1}, flood: {value: 0}, draws: {value: 0}, night: {value: 0}};
}

function buildNet(cells) {
  const shape = new THREE.PlaneGeometry(SIZE, SIZE, cells, cells).rotateX(-Math.PI / 2);
  shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(), SIZE * 2);
  return shape;
}

export function buildPaper(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} varying vec2 vAt; varying vec3 vWorld; varying float vBurn;
      void main() {
        vec2 p = position.xz; vAt = p;
        float b = burnt(p); vBurn = b;
        float y = paperHeight(p);
        // near the fire the paper curls up and back from it, blistering
        // the last four units of paper roll up and back, as a real burning sheet does
        float s = clamp(b + 4.0, 0.0, 4.6);
        float radius = 0.75 + fbm(p * 0.09 + 4.0) * 1.7;
        float theta = min(s / radius, 2.5);
        vec2 out_ = vec2(burnt(p - vec2(3.0, 0.0)) - burnt(p + vec2(3.0, 0.0)), burnt(p - vec2(0.0, 3.0)) - burnt(p + vec2(0.0, 3.0)));
        out_ /= max(length(out_), 0.001);
        float back = (s - radius * sin(theta)) * step(0.001, s);
        y += radius * (1.0 - cos(theta));
        vec3 at = vec3(p.x + out_.x * back, y, p.y + out_.y * back);
        vec4 world = vec4(folded(at), 1.0); vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `${FIELD_GLSL} ${LIGHT_GLSL} uniform sampler2D ink; uniform float inkShare, flood, draws, ember, night; varying vec2 vAt; varying vec3 vWorld; varying float vBurn;
      void main() {
        vec2 p = vAt;
        float b = burnt(p);
        if (b > 0.0) discard;
        vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        vec3 view = normalize(cameraPosition - vWorld);
        bool under = cameraPosition.y < -8.0;                    // only the view from below the sheet
        if (dot(normal, view) < 0.0) normal = -normal;
        // the sheet ends in a torn border
        float border = max(abs(p.x), abs(p.y)) + (fbm(p * 0.2) - 0.5) * 6.0;
        if (border > ${(SIZE / 2 - 3).toFixed(1)}) discard;
        // paper: fibres in two directions, mottle, old water stains with their dark rims
        float fibre = grain(p * vec2(19.0, 3.0)) * 0.5 + grain(p * vec2(3.0, 21.0) + 5.0) * 0.5;
        float tooth = grain(p * 11.0);
        float mottle = fbm(p * 0.09);
        float stain = fbm(p * 0.045 + 31.0);
        vec3 paper = mix(vec3(0.43, 0.27, 0.11), vec3(0.66, 0.48, 0.25), smoothstep(0.25, 0.7, mottle));
        paper *= 0.8 + fibre * 0.3 + tooth * 0.14 - smoothstep(0.55, 0.8, fbm(p * 0.6 + 2.0)) * 0.1;
        paper *= 1.0 - smoothstep(0.6, 0.63, stain) * 0.16 - smoothstep(0.012, 0.0, abs(stain - 0.61)) * 0.3;
        paper = mix(paper, vec3(0.66, 0.62, 0.53) * (0.82 + fibre * 0.26 + tooth * 0.1 - smoothstep(0.55, 0.62, stain) * 0.14), 1.0 - inkShare);
        normal = normalize(normal + (vec3(grain(p * 7.0), 0.0, grain(p * 7.0 + 9.0)) - 0.5) * 0.22);
        vec3 light = lightUp(paper, normal);
        // the ink, and in the flood all of it running off the sheet toward one side, black as oil
        vec2 uv = p / ${SIZE.toFixed(1)} + 0.5;
        float run = smoothstep(0.0, 0.35, flood * 1.7 - (0.5 - p.x / ${SIZE.toFixed(1)}) - (fbm(vec2(p.y * 0.09, 3.0)) - 0.5) * 0.3);
        vec4 drawn = texture2D(ink, uv + vec2(run * run * 0.12, (grain(p * 0.3) - 0.5) * run * 0.03));
        float reverse = gl_FrontFacing ? 0.0 : 1.0;                // the back of a curled edge has no drawing
        light = mix(light, lightUp(drawn.rgb, normal) * 0.8, drawn.a * inkShare * (1.0 - smoothstep(0.55, 0.9, run)) * (1.0 - reverse * 0.85));
        light = mix(light, max(light, paper * vec3(0.62, 0.55, 0.45)), reverse);     // the back of the sheet stays paper in the shade
        if (flood > 0.0 && flood < 1.0) {
          float wave = exp(-pow((flood * 1.7 - (0.5 - p.x / ${SIZE.toFixed(1)}) - 0.16 - (fbm(p * vec2(0.03, 0.13)) - 0.5) * 0.35) * 4.2, 2.0));
          float thick = smoothstep(0.25, 0.6, wave + (fbm(p * 0.25) - 0.5) * 0.5);
          vec3 oil = vec3(0.016, 0.008, 0.012) + sunColour * pow(max(dot(reflect(-view, normalize(normal + vec3(fbm(p * 0.4) - 0.5, 0.0, fbm(p * 0.4 + 7.0) - 0.5) * 0.9)), sunWay), 0.0), 20.0) * 0.8;
          light = mix(light, oil, thick);
        }
        // the riff draws a new map on the white sheet with fire: coasts with their lines of height, and a star for north
        if (draws > 0.0) {
          float r = length(p), a = atan(p.y, p.x);
          float hill = fbm(p * 0.034 + 40.0) * 9.0;
          float slope = max(fwidth(hill), 0.02) / max(length(fwidth(p)), 0.01);
          float lines = abs(fract(hill) - 0.5) / slope;
          float point = pow(abs(cos(a * 4.0)), 14.0) * 13.0 + 6.0;
          float star = min(abs(r - point), abs(r - 23.0));
          lines = r < 25.0 ? star : lines;
          float done = draws * 120.0 - (r + fbm(p * 0.05) * 34.0);
          float line_ = smoothstep(0.85, 0.2, lines) * step(0.0, done) * step(r, 90.0);
          float hot = exp(-max(done, 0.0) * 0.12);
          light = mix(light, vec3(0.06, 0.025, 0.01), smoothstep(2.0, 0.4, lines) * step(0.0, done) * step(r, 90.0));
          light += vec3(1.6, 0.45, 0.05) * line_ * (0.35 + hot * 1.4) * (0.7 + 0.6 * grain(p * 2.0 + now * 4.0));
        }
        // from below: the day comes through the paper, the ink stands dark in it
        if (under) light = paper * vec3(1.0, 0.72, 0.42) * (0.55 + fibre * 0.5 - mottle * 0.2) * (1.0 - drawn.a * 0.75);
        // the burning edge: brown, then black and blistered, then the glowing line
        float scorch = smoothstep(-8.0, -2.6, b + (fbm(p * 1.3) - 0.5) * 3.0);
        light = mix(light, light * vec3(0.46, 0.2, 0.08), scorch);
        float char_ = smoothstep(-3.0, -1.8, b + (fbm(p * 1.9) - 0.5) * 2.2);
        float blister = smoothstep(0.55, 0.75, grain(p * 5.0)) * scorch;
        light = mix(light, vec3(0.022, 0.012, 0.01) + vec3(0.1, 0.075, 0.065) * blister, max(char_, blister * 0.6));
        float crack = smoothstep(0.08, 0.0, abs(fbm(p * 2.2) - 0.5)) * char_;
        float line = smoothstep(-0.4, -0.04, b + (grain(p * 9.0) - 0.5) * 0.25);
        float flicker = 0.7 + 0.6 * grain(p * 2.5 + vec2(now * 5.0, -now * 3.0));
        light += vec3(1.25, 0.3, 0.01) * (line * line * 1.1 + crack * 0.35) * flicker * (1.0 + ember * 0.5);
        light += vec3(0.4, 0.08, 0.0) * exp(b * 1.3) * 0.3 * (1.0 + ember);
        light *= 1.0 - night * 0.55 * (1.0 - line);
        gl_FragColor = vec4(hazed(light, length(cameraPosition - vWorld)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(buildNet(640), material);
  mesh.frustumCulled = false;
  return mesh;
}

export function buildEarth(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} varying vec2 vAt; varying vec3 vWorld;
      void main() {
        vec2 p = position.xz; vAt = p;
        float y = landHeight(p);
        if (land > 0.5 && land < 1.5) y = sin(p.x * 0.21 + now * 1.7) * 0.34 + sin(p.y * 0.33 - now * 2.2 + p.x * 0.11) * 0.26 + sin((p.x + p.y) * 0.71 + now * 3.0) * 0.09 - 0.3;
        else y += (fbm(p * 0.6) - 0.47) * 0.7;
        vec4 world = vec4(folded(vec3(p.x, y, p.y)), 1.0); vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `${FIELD_GLSL} ${LIGHT_GLSL} uniform float ember, night; varying vec2 vAt; varying vec3 vWorld;
      void main() {
        vec2 p = vAt;
        float b = burnt(p);
        if (b < -6.0 || max(abs(p.x), abs(p.y)) > ${(SIZE / 2 - 3).toFixed(1)}) discard;
        vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        vec3 view = normalize(cameraPosition - vWorld);
        if (dot(normal, view) < 0.0) normal = -normal;
        float far = length(cameraPosition - vWorld);
        float close = 1.0 / (1.0 + far * 0.03);
        float patchy = fbm(p * 0.11), fine = fbm(p * 1.7), speck = grain(p * 9.0);
        vec3 base;
        float water = 0.0;
        if (land > 0.5 && land < 1.5) water = 1.0;
        else if (land > 2.5 && land < 3.5) {                               // sand, with the wind's ripples
          float ripple = sin(p.x * 4.0 + p.y * 1.3 + fbm(p * 0.5) * 6.0);
          base = mix(vec3(0.62, 0.34, 0.13), vec3(0.85, 0.57, 0.26), patchy) * (0.92 + speck * 0.14);
          normal = normalize(normal + vec3(ripple * 0.28 * close, 0.0, 0.0));
        } else {                                                           // meadow, bare earth and rock on the steep
          vec3 meadow = mix(vec3(0.045, 0.16, 0.035), vec3(0.2, 0.33, 0.05), smoothstep(0.35, 0.65, patchy));
          meadow = mix(meadow, vec3(0.4, 0.34, 0.08), smoothstep(0.62, 0.75, fbm(p * 0.05 + 9.0)));
          meadow *= 0.65 + fine * 0.7 + (speck - 0.5) * 0.3 * close;
          vec3 earth = vec3(0.17, 0.09, 0.045) * (0.7 + fine * 0.7);
          vec3 rock = mix(vec3(0.14, 0.13, 0.13), vec3(0.34, 0.29, 0.24), fbm(vec2(vWorld.y * 1.6, (p.x + p.y) * 0.3))) * (0.75 + fine * 0.5);
          base = mix(meadow, earth, smoothstep(0.58, 0.68, fbm(p * 0.23 + 3.0)));
          base = mix(base, rock, max(smoothstep(0.88, 0.7, normal.y), smoothstep(0.66, 0.73, fbm(p * 0.13 + 17.0))));
          normal = normalize(normal + (vec3(fbm(p * 2.3), 0.0, fbm(p * 2.3 + 5.0)) - 0.47) * 1.1 * close);
        }
        vec3 light;
        if (water > 0.5) {
          normal = normalize(normal + (vec3(fbm(p * 0.9 + now * 0.5), 0.0, fbm(p * 0.9 - now * 0.4 + 7.0)) - 0.47) * 0.55);
          float glance = pow(1.0 - max(dot(normal, view), 0.0), 3.0);
          light = mix(vec3(0.005, 0.085, 0.11), skyColour * 1.6 + haze * 0.3, 0.12 + glance * 0.8);
          light += sunColour * pow(max(dot(reflect(-view, normal), sunWay), 0.0), 120.0) * 2.0;
          float foam = smoothstep(0.66, 0.8, fbm(p * 0.7 + vec2(now * 0.6, 0.0))) * smoothstep(0.05, 0.4, vWorld.y) + smoothstep(2.5, 0.0, b) * smoothstep(0.35, 0.6, fbm(p * 1.4 + now));
          light = mix(light, vec3(0.7, 0.8, 0.8), clamp(foam, 0.0, 1.0));
        } else light = lightUp(base, normal);
        // the road the map had drawn, real now: two ruts in pale earth with stones
        if (water < 0.5) {
          float along = dot(p - vec2(-40.0, 30.0), vec2(0.833, -0.553));
          float off = dot(p - vec2(-40.0, 30.0), vec2(0.553, 0.833)) - sin(along * 0.05) * 8.0 + (fbm(p * 0.4) - 0.5) * 0.8;
          float road = smoothstep(2.5, 1.7, abs(off)) * step(-2.0, along);
          float rut = smoothstep(0.5, 0.15, abs(abs(off) - 1.0));
          vec3 dust = vec3(0.46, 0.31, 0.17) * (0.7 + fine * 0.5 + (speck - 0.5) * 0.35) * (1.0 - rut * 0.35) + vec3(0.2) * step(0.8, grain(p * 4.0)) * (1.0 - rut);
          light = mix(light, lightUp(dust, normal), road);
        }
        // the shade of the curled paper, fresh ash with embers in it
        light *= 1.0 - smoothstep(3.5, 0.0, b) * 0.55;
        float ash = smoothstep(2.6, 0.2, b + (fbm(p * 1.1) - 0.5) * 2.0);
        light = mix(light, vec3(0.035, 0.028, 0.03) * (0.6 + speck), ash * (1.0 - water));
        light += vec3(1.4, 0.3, 0.01) * ash * smoothstep(0.7, 0.82, grain(p * 4.0 + now * 0.7)) * (1.0 + ember) * (1.0 - water);
        light += vec3(1.0, 0.25, 0.01) * exp(-abs(b) * 1.4) * 0.28 * (1.0 + ember);
        light *= 1.0 - night * 0.6;
        gl_FragColor = vec4(hazed(light, far), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(buildNet(480), material);
  mesh.frustumCulled = false;
  return mesh;
}

// Grass in tufts and small stones on the real land, only where the fire has passed; the wind runs through the grass
export function buildGrass(shared, random) {
  const COUNT = 90000;
  const blade = new THREE.BufferGeometry();
  const corners = [];
  for (let one = 0; one < 3; one += 1) {
    const turn = one * 2.1;
    const [x, z] = [Math.cos(turn) * 0.16, Math.sin(turn) * 0.16];
    corners.push(x - 0.07, 0, z, x + 0.07, 0, z, x * 2.6, 1, z * 2.6);
  }
  blade.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", blade.getAttribute("position"));
  const seeds = new Float32Array(COUNT * 4);
  for (let index = 0; index < seeds.length; index += 1) seeds[index] = random();
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = COUNT;
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, centre: {value: new THREE.Vector2()}, clearing: {value: new THREE.Vector3(0, 0, -1)}}, side: THREE.DoubleSide,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${LIGHT_GLSL} attribute vec4 aSeed; uniform vec2 centre; uniform vec3 clearing; varying vec3 vColour;
      void main() {
        // the tufts lie round the middle of what the camera sees, thick there and thin farther off
        float r = pow(aSeed.x, 0.75) * 48.0, a = aSeed.y * 6.2832;
        vec2 p = centre + vec2(cos(a), sin(a)) * r;
        float b = burnt(p) - 3.0;
        float tall = (0.45 + aSeed.z * aSeed.z * 1.3) * clamp(b * 0.4, 0.0, 1.0) * step(0.42, fbm(p * 0.11) + aSeed.w * 0.25);
        tall *= step(land, 0.5) + step(1.5, land) * step(land, 2.5) * 0.8;
        if (clearing.z > 0.0) tall *= 0.18 + 0.82 * smoothstep(clearing.z * 0.7, clearing.z * 1.6, length(p - clearing.xy));   // pressed down round the compass
        vec3 at = vec3(position.x * (0.7 + aSeed.w), position.y * tall, position.z * (0.7 + aSeed.w));
        float wind = sin(now * 2.6 + p.x * 0.2 + p.y * 0.13) * 0.5 + 0.35;
        at.x += wind * position.y * position.y * tall * 0.55;
        at.xz += vec2(p.x, p.y);
        at.y += landHeight(p) + (fbm(p * 0.6) - 0.47) * 0.7 - 0.05;
        vec3 base = mix(vec3(0.07, 0.2, 0.03), vec3(0.45, 0.45, 0.09), aSeed.w) * (0.35 + position.y * 1.0);
        vColour = base * (sunColour * 0.75 + skyColour * 0.8);
        vec4 world = vec4(folded(at), 1.0);
        vColour = hazed(vColour, length(cameraPosition - world.xyz));
        gl_Position = tall > 0.02 ? projectionMatrix * viewMatrix * world : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: "uniform float night; varying vec3 vColour; void main() { gl_FragColor = vec4(vColour * (1.0 - night * 0.6), 1.0); }",
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

// The sky over it all: paper warm low down on the side of the fire, clear cold blue above, clouds, stars by night
export function buildSky(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${FIELD_GLSL} ${LIGHT_GLSL} uniform float night; varying vec3 vWay;
      void main() {
        vec3 way = normalize(vWay);
        float up = max(way.y, 0.0);
        vec3 colour = mix(haze, skyColour * 0.9, smoothstep(0.02, 0.45, up));
        colour = mix(colour, skyColour * 0.4, smoothstep(0.4, 1.0, up));
        float cloud = smoothstep(0.48, 0.78, fbm(way.xz / (up + 0.16) * 1.3 + vec2(now * 0.02, 0.0)));
        colour = mix(colour, haze * 1.1 + sunColour * 0.18, cloud * smoothstep(0.0, 0.15, up) * 0.75);
        colour += sunColour * (pow(max(dot(way, sunWay), 0.0), 600.0) * 1.5 + pow(max(dot(way, sunWay), 0.0), 8.0) * 0.12);
        colour *= 1.0 - night * 0.7;
        colour += night * step(0.9975, chance(floor(way.xz / (abs(way.y) + 0.25) * 190.0))) * step(0.05, way.y) * 0.8;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), material);
  mesh.frustumCulled = false;
  return mesh;
}
