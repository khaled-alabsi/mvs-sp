// The sheet and what lies under it: paper with ink and a thin black burning edge that curls; and where it has burnt away the
// real land with mountains, a river and its falls, grass and trees. Both are nets of points that the card lifts to their height.
import * as THREE from "three";
import {FIELD_GLSL, FOLD_GLSL, HOLES, SIZE, landHeight, relief} from "./burningmap-field.js";

// the light every part of this world shares: one low sun, the sky, haze far off, shadows of clouds, and the glow of the fire
export const LIGHT_GLSL = `
  uniform vec3 sunWay, sunColour, skyColour, haze; uniform float thin, shade, dawn;
  float cloudAt(vec2 p, float t) { vec2 q = p * 0.028 + vec2(t * 0.11, t * 0.045);
    float a = sin(q.x * 1.7 + sin(q.y * 1.3) * 1.8) * sin(q.y * 2.1 + sin(q.x * 0.9) * 1.6); float b = sin(q.x * 4.3 + q.y * 1.1) * sin(q.y * 3.7 - q.x);
    return smoothstep(0.05, 0.65, a + b * 0.35); }
  vec3 lightUp(vec3 base, vec3 normal) { return base * (sunColour * max(dot(normal, sunWay), 0.0) + skyColour * (0.55 + 0.45 * normal.y) + vec3(0.55, 0.3, 0.14) * dawn * max(normal.y, 0.0)); }
  vec3 hazed(vec3 colour, float far) { return mix(colour, haze, smoothstep(100.0, 320.0, far * (1.0 - thin)) * 0.9); }`;

export function buildShared() {
  return {land: {value: 0}, reach: {value: 0}, now: {value: 0}, island: {value: 0}, lift: {value: 0}, source: {value: new THREE.Vector2(-40, 30)},
          second: {value: new THREE.Vector2(30, -34)}, third: {value: new THREE.Vector2(45, 40)}, holes: {value: Array.from({length: HOLES}, () => new THREE.Vector3())},
          fold: {value: 0}, bloom: {value: 0}, sunWay: {value: new THREE.Vector3(-0.5, 0.5, 0.4).normalize()},
          sunColour: {value: new THREE.Color()}, skyColour: {value: new THREE.Color()}, haze: {value: new THREE.Color()}, ember: {value: 0},
          thin: {value: 0}, shade: {value: 0}, drained: {value: 0}, dawn: {value: 0}, thrown: {value: 0}, blaze: {value: 0}, underneath: {value: 0}, storm: {value: 0},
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
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} uniform float flood, drained; varying vec2 vAt; varying vec3 vWorld;
      void main() {
        vec2 p = position.xz; vAt = p;
        float b = burnt(p);
        float y = paperHeight(p);
        // the last three units of paper curl up and over, as a thin burning sheet does, and tremble
        float s = clamp(b + 3.0, 0.0, 3.6);
        float radius = 0.5 + fbm(p * 0.13 + 4.0) * 1.3;
        float theta = min(s / radius, 2.8);
        vec2 out_ = vec2(burnt(p - vec2(2.0, 0.0)) - burnt(p + vec2(2.0, 0.0)), burnt(p - vec2(0.0, 2.0)) - burnt(p + vec2(0.0, 2.0)));
        s *= smoothstep(0.7, 2.6, length(out_));      // where two holes meet there is no one way to roll, so the paper lies flat
        out_ /= max(length(out_), 0.001);
        float back = (s - radius * sin(theta)) * step(0.001, s);
        y += radius * (1.0 - cos(theta)) + sin(now * 9.0 + p.x * 1.9 + p.y * 2.3) * 0.09 * s;
        // the flood is thick: its front stands up as a roll of liquid
        if (flood > 0.0) { float f = flood * 1.7 - (0.5 - p.x / ${SIZE.toFixed(1)}) - (fbm(vec2(p.y * 0.09, 3.0)) - 0.5) * 0.3 - (grain(p * 0.16) - 0.5) * 0.07;
          float gone = drained > 0.0 ? drained * 1.7 - (0.5 - p.x / ${SIZE.toFixed(1)}) - (fbm(vec2(p.y * 0.11, 9.0)) - 0.5) * 0.3 : -1.0;
          y += smoothstep(-0.004, 0.012, f) * (0.35 + exp(-f * 38.0) * 1.9) * (1.0 - smoothstep(-0.02, 0.0, gone)); }
        vec3 at = vec3(p.x + out_.x * back, y, p.y + out_.y * back);
        vec4 world = vec4(folded(at), 1.0); vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `${FIELD_GLSL} ${LIGHT_GLSL} uniform sampler2D ink; uniform float inkShare, flood, drained, draws, ember, night, blaze, underneath, thrown; varying vec2 vAt; varying vec3 vWorld;
      void main() {
        vec2 p = vAt;
        float b = burnt(p);
        if (b > 0.0) discard;
        vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        vec3 view = normalize(cameraPosition - vWorld);
        if (dot(normal, view) < 0.0) normal = -normal;
        float border = max(abs(p.x), abs(p.y)) + (fbm(p * 0.2) - 0.5) * 6.0;
        if (border > ${(SIZE / 2 - 3).toFixed(1)}) discard;
        // paper: fibres in two directions, mottle, old water stains with their dark rims
        float fibre = grain(p * vec2(19.0, 3.0)) * 0.5 + grain(p * vec2(3.0, 21.0) + 5.0) * 0.5;
        float tooth = grain(p * 11.0);
        float mottle = fbm(p * 0.09);
        float stain = fbm(p * 0.045 + 31.0);
        vec3 paper = mix(vec3(0.43, 0.27, 0.11), vec3(0.66, 0.48, 0.25), smoothstep(0.25, 0.7, mottle));
        paper *= 0.82 + fibre * 0.28 + tooth * 0.1;
        paper *= 1.0 - smoothstep(0.6, 0.63, stain) * 0.16 - smoothstep(0.012, 0.0, abs(stain - 0.61)) * 0.3;
        // the flood: how far its front has passed this place
        float front = flood > 0.0 ? flood * 1.7 - (0.5 - p.x / ${SIZE.toFixed(1)}) - (fbm(vec2(p.y * 0.09, 3.0)) - 0.5) * 0.3 - (grain(p * 0.16) - 0.5) * 0.07 : -1.0;
        float gone = drained > 0.0 ? drained * 1.7 - (0.5 - p.x / ${SIZE.toFixed(1)}) - (fbm(vec2(p.y * 0.11, 9.0)) - 0.5) * 0.3 : -1.0;
        float white = max(1.0 - inkShare, smoothstep(-0.003, 0.003, gone));     // behind the flood's tail the sheet is bare
        paper = mix(paper, vec3(0.66, 0.62, 0.53) * (0.82 + fibre * 0.26 + tooth * 0.1), white);
        normal = normalize(normal + (vec3(grain(p * 7.0), 0.0, grain(p * 7.0 + 9.0)) - 0.5) * 0.18);
        vec3 light = lightUp(paper, normal);
        float reverse = gl_FrontFacing ? 0.0 : 1.0;                // the back of a curled edge has no drawing
        vec2 uv = p / ${SIZE.toFixed(1)} + 0.5;
        vec4 drawn = texture2D(ink, uv, -0.6);
        float pen = smoothstep(0.12, 0.55, drawn.a);               // hard edges to every line of the pen
        light = mix(light, lightUp(drawn.rgb, normal) * 0.7, pen * (1.0 - white) * (1.0 - reverse * 0.85));
        light = mix(light, max(light, paper * vec3(0.62, 0.55, 0.45)), reverse);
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
        // from below: the day comes through the thin sheet, the ink and the folds stand dark in it
        if (underneath > 0.5) light = paper * mix(vec3(1.25, 0.8, 0.42), skyColour * 2.0, 0.15) * (0.45 + fibre * 0.6 + (1.0 - mottle) * 0.45) * (1.0 - pen * 0.8);
        // the burning edge: brown, then a thin black rim, and along its very end a thin line that glows
        float uneven = (grain(p * 0.7) - 0.5) * 0.6;
        float scorch = smoothstep(-5.5, -1.0, b + uneven * 2.6);
        light = mix(light, light * vec3(0.42, 0.18, 0.07), scorch);
        float char_ = smoothstep(-1.15, -0.75, b + uneven * 0.7);
        vec3 black = vec3(0.012, 0.009, 0.01) + skyColour * pow(1.0 - abs(dot(normal, view)), 3.0) * 0.25;
        light = mix(light, black, char_);
        float line = smoothstep(-0.2, -0.03, b);
        light += vec3(1.7, 0.46, 0.03) * line * (0.85 + 0.3 * grain(p * 0.9 + vec2(now * 3.0, -now * 2.0))) * (1.0 + ember);
        // what the flames throw on the sheet, far wider when the wall of fire stands
        light += paper * vec3(0.7, 0.19, 0.02) * exp(b * mix(0.2, 0.055, thrown)) * blaze * (0.7 + ember * 0.5 + thrown * 0.3 * sin(now * 11.0 + p.x * 0.3)) * (1.0 - char_);
        light = mix(light, light * 0.3, pen * thrown * (1.0 - white));                          // the ink stays dark in that glow
        light *= 1.0 - shade * cloudAt(p, now) * 0.55;
        light = hazed(light, length(cameraPosition - vWorld));
        if (front > -0.004) {
          // black, thick and wet: it mirrors the sky in hard streaks and keeps no drawing under it
          float wet = smoothstep(-0.004, 0.006, front) * (1.0 - smoothstep(-0.006, 0.0, gone));
          vec3 ripple = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
          if (dot(ripple, view) < 0.0) ripple = -ripple;
          ripple = normalize(ripple + vec3(fbm(p * 0.19 + vec2(now * 0.9, 0.0)) - 0.47, 0.0, fbm(p * 0.19 + 7.0 - vec2(0.0, now * 0.7)) - 0.47) * 0.75);
          vec3 mirror = reflect(-view, ripple);
          float glint = pow(max(dot(mirror, sunWay), 0.0), 60.0) * 2.6 + pow(max(dot(mirror, normalize(vec3(0.6, 0.35, -0.7))), 0.0), 30.0) * 0.9;
          float band = smoothstep(0.02, 0.09, mirror.y) * (1.0 - smoothstep(0.14, 0.5, mirror.y));
          // the whole bright sky lies in it, broken by long waves that run with the front
          float wave = sin(p.x * 0.34 + fbm(p * 0.07) * 7.0 + now * 3.2);
          vec3 rolling = normalize(ripple + vec3(cos(p.x * 0.34 + fbm(p * 0.07) * 7.0 + now * 3.2) * 0.3, 0.0, 0.0));
          vec3 up = reflect(-view, rolling);
          up.y = abs(up.y);
          vec3 sky = mix(vec3(0.85, 0.72, 0.55), vec3(0.16, 0.36, 0.78), smoothstep(0.05, 0.6, up.y));
          float patch_ = smoothstep(0.5, 0.66, fbm(p * vec2(0.022, 0.05) + up.xz * 1.3 + vec2(now * 0.16, 0.0)));      // clouds lying in it
          float much = 0.035 + 0.45 * patch_ + 0.35 * pow(1.0 - clamp(dot(view, rolling), 0.0, 1.0), 4.0);
          vec3 oil = vec3(0.004, 0.003, 0.004) + sky * much * (0.35 + 0.9 * smoothstep(-0.3, 1.0, wave));
          oil += vec3(1.0, 0.86, 0.6) * (glint * 0.5 + smoothstep(0.965, 1.0, wave) * 0.45);
          oil += vec3(1.3, 0.9, 0.45) * exp(-front * 85.0);                            // the lit crest of the front
          // the houses of the drawn town stand up out of it, pale with their dark roofs
          float house = smoothstep(0.45, 0.75, drawn.a) * smoothstep(0.35, 0.6, drawn.r);
          float wall = smoothstep(0.4, 0.8, drawn.a) * step(drawn.r, 0.3) * step(0.62, grain(p * 0.16 + 11.0));
          float stands = step(0.45, grain(p * 0.11 + 5.0));                            // not every one stays above it
          oil = mix(oil, vec3(0.72, 0.52, 0.28) * (0.75 + 0.25 * wave), house * stands * 0.9);
          oil = mix(oil, vec3(0.5, 0.15, 0.04), wall * stands * 0.6);
          light = mix(light, oil, wet);
        }
        gl_FragColor = vec4(light, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(buildNet(640), material);
  mesh.frustumCulled = false;
  return mesh;
}

// the height of the real land at a place: its own shape and the wonders, which grow as one goes from the edge into the burnt
const EARTH_GLSL = `
  float earthHeight(vec2 p, float b) {
    float y = landHeight(p) + (lift > 1.0 ? 1.0 : smoothstep(1.0, 13.0, b)) * relief(p);
    if (island <= 0.0 && lift < 1.0) y = mix(min(y, paperHeight(p) - 0.8), y, smoothstep(0.0, 6.0, b));
    return y;
  }`;

export function buildEarth(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${EARTH_GLSL} varying vec2 vAt; varying vec3 vWorld;
      void main() {
        vec2 p = position.xz; vAt = p;
        float b = burnt(p);
        float y = earthHeight(p, b);
        if (land > 0.5 && land < 1.5) {
          float swell = sin(p.x * 0.21 + now * 1.7) * 0.34 + sin(p.y * 0.33 - now * 2.2 + p.x * 0.11) * 0.26 + sin((p.x + p.y) * 0.71 + now * 3.0) * 0.09 - 0.3;
          y = max(swell, y);                                        // the islands stand out of the water
        } else y += (fbm(p * 0.6) - 0.47) * 0.7;
        vec4 world = vec4(folded(vec3(p.x, y, p.y)), 1.0); vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `${FIELD_GLSL} ${LIGHT_GLSL} uniform float ember, night, blaze; varying vec2 vAt; varying vec3 vWorld;
      void main() {
        vec2 p = vAt;
        float b = burnt(p);
        if (max(abs(p.x), abs(p.y)) > ${(SIZE / 2 - 3).toFixed(1)}) discard;
        vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        vec3 view = normalize(cameraPosition - vWorld);
        if (dot(normal, view) < 0.0) normal = -normal;
        float far = length(cameraPosition - vWorld);
        float close = 1.0 / (1.0 + far * 0.03);
        float patchy = fbm(p * 0.11), fine = fbm(p * 1.7), speck = grain(p * 9.0);
        bool sea = land > 0.5 && land < 1.5;
        float grown = lift > 1.0 ? 1.0 : smoothstep(3.0, 9.0, b);
        float river = sea || land > 3.5 ? 0.0 : smoothstep(0.15, 0.11, riverAway(p) + (fbm(p * 0.8) - 0.5) * 0.06) * grown;
        float water = sea ? step(vWorld.y, 0.55) : river;
        // where the river steps over the rock it falls
        float falls = river * smoothstep(0.82, 0.6, normal.y);
        vec3 base;
        if (land > 2.5 && land < 3.5) {                              // sand in bands of red and gold, rock in layers
          float ripple = sin(p.x * 4.0 + p.y * 1.3 + fbm(p * 0.5) * 6.0);
          base = mix(vec3(0.72, 0.3, 0.07), vec3(0.95, 0.62, 0.22), patchy) * (0.9 + speck * 0.18);
          normal = normalize(normal + vec3(ripple * 0.28 * close, 0.0, 0.0));
        } else {                                                     // meadow with flowers, bare earth, and rock on the steep
          vec3 meadow = mix(vec3(0.02, 0.17, 0.03), vec3(0.17, 0.42, 0.02), smoothstep(0.35, 0.65, patchy));
          meadow = mix(meadow, vec3(0.62, 0.42, 0.02), smoothstep(0.6, 0.74, fbm(p * 0.05 + 9.0)));
          meadow = mix(meadow, vec3(0.45, 0.06, 0.32), smoothstep(0.67, 0.75, fbm(p * 0.085 + 21.0)) * step(0.55, speck));
          meadow *= 0.65 + fine * 0.7 + (speck - 0.5) * 0.3 * close;
          base = mix(meadow, vec3(0.19, 0.09, 0.04) * (0.7 + fine * 0.7), smoothstep(0.6, 0.7, fbm(p * 0.23 + 3.0)));
          base = mix(base, vec3(0.75, 0.8, 0.86), smoothstep(8.0, 11.5, vWorld.y + (fine - 0.5) * 5.0));       // snow on the tops
        }
        float layers = fbm(vec2(vWorld.y * 1.3, (p.x + p.y) * 0.12));
        vec3 rock = mix(vec3(0.07, 0.055, 0.065), vec3(0.42, 0.25, 0.17), smoothstep(0.3, 0.7, layers)) * (0.7 + fine * 0.6);
        base = mix(base, rock, smoothstep(0.82, 0.62, normal.y));
        normal = normalize(normal + (vec3(fbm(p * 2.3 + vWorld.y), 0.0, fbm(p * 2.3 + 5.0 - vWorld.y)) - 0.47) * 1.1 * close);
        vec3 light;
        if (water > 0.01) {
          vec3 flat_ = normalize(vec3(fbm(p * 0.9 + now * 0.9) - 0.47, 1.8, fbm(p * 0.9 - now * 0.7 + 7.0) - 0.47));
          float glance = pow(1.0 - max(dot(flat_, view), 0.0), 3.0);
          vec3 wet = mix(vec3(0.0, 0.055, 0.085) * (sunColour + skyColour), skyColour * 1.1 + haze * 0.2, 0.08 + glance * 0.7);
          wet += sunColour * pow(max(dot(reflect(-view, flat_), sunWay), 0.0), 120.0) * 2.0;
          float foam = smoothstep(0.66, 0.8, fbm(p * 0.7 + vec2(now * 0.6, now * 1.4))) * (sea ? smoothstep(0.05, 0.4, vWorld.y) : 0.8);
          if (falls > 0.0) {
            float streak = grain(vec2((p.x + p.y * 0.3) * 4.0, vWorld.y * 0.45 + now * 7.0)) * 0.6 + grain(vec2(p.x * 11.0, vWorld.y * 1.1 + now * 12.0)) * 0.4;
            wet = mix(wet, (vec3(0.25, 0.5, 0.62) + vec3(0.75, 0.62, 0.45) * smoothstep(0.42, 0.75, streak)) * (sunColour * 0.55 + skyColour), falls);
          }
          wet = mix(wet, vec3(0.75, 0.85, 0.88) * (sunColour * 0.6 + skyColour), clamp(foam, 0.0, 1.0) * 0.8);
          light = mix(lightUp(base, normal), wet, clamp(water, 0.0, 1.0));
        } else light = lightUp(base, normal);
        light *= 1.0 - shade * cloudAt(p, now) * 0.72;
        // the shade under the sheet and its curled rim, fresh ash with embers in it
        light *= mix(0.42, 1.0, smoothstep(-2.5, 4.0, b));
        float ash = smoothstep(2.4, 0.2, b + (fbm(p * 0.45) - 0.5) * 1.2) * smoothstep(-2.0, -0.6, b) * step(lift, 1.0) * (1.0 - clamp(water, 0.0, 1.0));
        light = mix(light, vec3(0.03, 0.024, 0.028) * (0.8 + fine * 0.4), ash);
        light += vec3(0.5, 0.1, 0.004) * ash * smoothstep(0.45, 0.85, fbm(p * 0.8 + now * 0.25)) * (1.0 + ember);
        // the road the map had drawn, real now: two ruts in pale earth with stones
        if (water < 0.3) {
          float along = dot(p - vec2(-40.0, 30.0), vec2(0.833, -0.553));
          float off = dot(p - vec2(-40.0, 30.0), vec2(0.553, 0.833)) - sin(along * 0.05) * 8.0 + (fbm(p * 0.4) - 0.5) * 0.8;
          float road = smoothstep(2.5, 1.7, abs(off)) * step(-2.0, along);
          float rut = smoothstep(0.5, 0.15, abs(abs(off) - 1.0));
          vec3 dust = vec3(0.5, 0.32, 0.16) * (0.7 + fine * 0.5 + (speck - 0.5) * 0.35) * (1.0 - rut * 0.35) + vec3(0.2) * step(0.8, grain(p * 4.0)) * (1.0 - rut);
          light = mix(light, lightUp(dust, normal), road);
        }
        light += base * vec3(1.6, 0.45, 0.06) * exp(-max(b, 0.0) * 0.12) * blaze * (0.8 + 0.4 * sin(now * 13.0 + p.x * 0.4)) * step(0.0, b);
        gl_FragColor = vec4(hazed(light, far), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(buildNet(520), material);
  mesh.frustumCulled = false;
  return mesh;
}

function buildCrowd(base, count, random) {
  const geometry = new THREE.InstancedBufferGeometry();
  for (const [name, attribute] of Object.entries(base.attributes)) geometry.setAttribute(name, attribute);
  geometry.index = base.index;
  const seeds = new Float32Array(count * 4);
  for (let index = 0; index < seeds.length; index += 1) seeds[index] = random();
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  return geometry;
}

// Grass in tufts on the real land; gusts of wind run through it
export function buildGrass(shared, random) {
  const blade = new THREE.BufferGeometry();
  const corners = [];
  for (let one = 0; one < 3; one += 1) {
    const turn = one * 2.1;
    const [x, z] = [Math.cos(turn) * 0.16, Math.sin(turn) * 0.16];
    corners.push(x - 0.07, 0, z, x + 0.07, 0, z, x * 2.6, 1, z * 2.6);
  }
  blade.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, centre: {value: new THREE.Vector2()}, clearing: {value: new THREE.Vector3(0, 0, -1)}}, side: THREE.DoubleSide,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${LIGHT_GLSL} ${EARTH_GLSL} attribute vec4 aSeed; uniform vec2 centre; uniform vec3 clearing; varying vec3 vColour;
      void main() {
        // the tufts lie round the middle of what the camera sees, thick there and thin farther off
        float r = pow(aSeed.x, 0.75) * 48.0, a = aSeed.y * 6.2832;
        vec2 p = centre + vec2(cos(a), sin(a)) * r;
        float b = lift > 1.0 ? 20.0 : burnt(p) - 2.0;
        float tall = (0.45 + aSeed.z * aSeed.z * 1.3) * clamp(b * 0.4, 0.0, 1.0) * step(0.42, fbm(p * 0.11) + aSeed.w * 0.25);
        tall *= step(land, 0.5) + step(1.5, land) * step(land, 2.5) * 0.8;
        tall *= step(0.17, riverAway(p));
        if (clearing.z > 0.0) tall *= 0.18 + 0.82 * smoothstep(clearing.z * 0.7, clearing.z * 1.6, length(p - clearing.xy));
        vec3 at = vec3(position.x * (0.7 + aSeed.w), position.y * tall, position.z * (0.7 + aSeed.w));
        float gust = sin(now * 3.1 - p.x * 0.16 - p.y * 0.09) * sin(now * 1.3 - p.x * 0.05 + p.y * 0.07);
        float wind = sin(now * 2.6 + p.x * 0.2 + p.y * 0.13) * 0.3 + 0.35 + gust * gust * 1.4;
        at.x += wind * position.y * position.y * tall * 0.65;
        at.y -= wind * wind * position.y * position.y * tall * 0.12;
        at.xz += p;
        at.y += earthHeight(p, b + 2.0) + (fbm(p * 0.6) - 0.47) * 0.7 - 0.05;
        vec3 base = mix(vec3(0.03, 0.2, 0.03), vec3(0.55, 0.48, 0.04), aSeed.w) * (0.35 + position.y * 1.1);
        if (aSeed.z > 0.965) base = mix(vec3(0.8, 0.12, 0.3), vec3(0.95, 0.75, 0.1), step(0.5, aSeed.w)) * position.y * 1.4;
        vColour = base * (sunColour * 0.75 + skyColour * 0.8) * (1.0 + gust * gust * 0.35 * position.y) * (1.0 - shade * cloudAt(p, now) * 0.72);
        vec4 world = vec4(folded(at), 1.0);
        vColour = hazed(vColour, length(cameraPosition - world.xyz));
        gl_Position = tall > 0.02 ? projectionMatrix * viewMatrix * world : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: "varying vec3 vColour; void main() { gl_FragColor = vec4(vColour, 1.0); }",
  });
  const mesh = new THREE.Mesh(buildCrowd(blade, 90000, random), material);
  mesh.frustumCulled = false;
  return mesh;
}

// Trees in woods on the land the fire has bared: a trunk and a ragged crown of clumps, no two the same size
export function buildTrees(shared, random) {
  const corners = [];
  const kinds = [];
  const add = (geometry, kind) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const points = flat.attributes.position;
    for (let index = 0; index < points.count; index += 1) {
      corners.push(points.getX(index), points.getY(index), points.getZ(index));
      kinds.push(kind);
    }
  };
  add(new THREE.CylinderGeometry(0.07, 0.16, 1.1, 5).translate(0, 0.5, 0), 0);
  // the crown is a cloud of single leaves round a few boughs, so that its rim is ragged and the sky shows through
  const boughs = Array.from({length: 6}, () => [(random() - 0.5) * 1.1, 1.15 + random() * 0.85, (random() - 0.5) * 1.1]);
  for (let number = 0; number < 330; number += 1) {
    const [bx, by, bz] = boughs[number % boughs.length];
    const [u, v] = [random() * Math.PI * 2, random() * 2 - 1];
    const far = 0.22 + random() * 0.26;
    const leaf = new THREE.CircleGeometry(0.11 + random() * 0.07, 3).rotateX(random() * 6).rotateY(random() * 6);
    add(leaf.translate(bx + Math.cos(u) * Math.sqrt(1 - v * v) * far, by + v * far, bz + Math.sin(u) * Math.sqrt(1 - v * v) * far), 1);
  }
  const base = new THREE.BufferGeometry();
  base.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  base.setAttribute("aKind", new THREE.Float32BufferAttribute(kinds, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, centre: {value: new THREE.Vector2()}, clearing: {value: new THREE.Vector3(0, 0, -1)}}, side: THREE.DoubleSide,
    vertexShader: `${FIELD_GLSL} ${FOLD_GLSL} ${EARTH_GLSL} attribute vec4 aSeed; attribute float aKind; uniform vec2 centre; uniform vec3 clearing;
      varying vec3 vWorld; varying float vKind, vTone, vHigh;
      void main() {
        float r = sqrt(aSeed.x) * 85.0, a = aSeed.y * 6.2832;
        vec2 p = floor((centre + vec2(cos(a), sin(a)) * r) / 2.2) * 2.2 + vec2(aSeed.z, aSeed.w) * 2.2;
        float b = lift > 1.0 ? 30.0 : burnt(p);
        bool sea = land > 0.5 && land < 1.5;
        float y = earthHeight(p, b);
        float size = (1.0 + aSeed.z * aSeed.z * 2.2) * smoothstep(7.0, 13.0, b) * step(0.5, fbm(p * 0.075 + 5.0) + aSeed.w * 0.06);
        size *= step(0.27, riverAway(p)) * step(land, 2.5) * step(y, 8.5);
        if (sea) size *= step(0.9, y);
        float off = dot(p - vec2(-40.0, 30.0), vec2(0.553, 0.833)) - sin(dot(p - vec2(-40.0, 30.0), vec2(0.833, -0.553)) * 0.05) * 8.0;
        size *= step(4.5, abs(off));
        if (clearing.z > 0.0) size *= step(clearing.z * 2.4, length(p - clearing.xy));
        vec3 at = position * vec3(1.0, 0.85 + aSeed.w * 0.6, 1.0) * size;
        at.x += sin(now * 2.2 + p.x * 0.3 + p.y * 0.2) * position.y * position.y * size * 0.035;
        at += vec3(p.x, y - 0.1, p.y);
        vec4 world = vec4(folded(at), 1.0); vWorld = world.xyz; vKind = aKind; vTone = aSeed.w; vHigh = position.y;
        gl_Position = size > 0.05 ? projectionMatrix * viewMatrix * world : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `${FIELD_GLSL} ${LIGHT_GLSL} uniform float blaze; varying vec3 vWorld; varying float vKind, vTone, vHigh;
      void main() {
        vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (dot(normal, cameraPosition - vWorld) < 0.0) normal = -normal;
        float leaf = grain(vWorld.xz * 7.0 + vWorld.y * 5.0);
        vec3 green = mix(vec3(0.008, 0.065, 0.032), vec3(0.075, 0.16, 0.012), fract(vTone * 7.0));
        if (vTone > 0.9) green = mix(vec3(0.36, 0.14, 0.01), vec3(0.24, 0.045, 0.015), step(0.95, vTone));
        float spray = grain(vWorld.xz * 19.0 - vWorld.y * 13.0);
        vec3 base = vKind < 0.5 ? vec3(0.1, 0.05, 0.025) : green * (0.25 + leaf * 1.1 + step(0.62, spray) * 0.7) * (0.3 + vHigh * 0.42);
        vec3 light = lightUp(base, normal) + base * skyColour * 0.35;
        // at sunrise the low light comes through the leaves toward the eye
        light += (base * 3.5 + vec3(0.04, 0.018, 0.0)) * sunColour * pow(max(dot(normalize(vWorld - cameraPosition), sunWay), 0.0), 3.0) * dawn * step(0.5, vKind);
        light *= 1.0 - shade * cloudAt(vWorld.xz, now) * 0.72;
        light += base * vec3(2.0, 0.5, 0.05) * blaze * exp(-max(burnt(vWorld.xz) - 7.0, 0.0) * 0.2);
        gl_FragColor = vec4(hazed(light, length(cameraPosition - vWorld)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(buildCrowd(base, 3400, random), material);
  mesh.frustumCulled = false;
  return mesh;
}

// Mist that lies along the river at sunrise, one soft cloud after another
export function buildMist(shared, random) {
  const COUNT = 420;
  const spots = new Float32Array(COUNT * 3);
  for (let number = 0; number < COUNT; number += 1) {
    const z = (random() - 0.5) * 230;
    const x = (number % 5 - 2) * Math.PI / 0.058 - Math.sin(z * 0.07) * 9 - Math.sin(z * 0.19) * 2.5 + (random() - 0.5) * 7;
    spots.set([x, landHeight(0, x, z) + relief(0, x, z) + 1 + random() * 1.6, z], number * 3);
  }
  const shape = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", shape.attributes.position);
  geometry.setAttribute("uv", shape.attributes.uv);
  geometry.index = shape.index;
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spots, 3));
  geometry.instanceCount = COUNT;
  const material = new THREE.ShaderMaterial({uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: `uniform float now; attribute vec3 aSpot; varying vec2 vUv; varying float vSeed, vNear;
      void main() {
        vUv = uv; vSeed = fract(aSpot.x * 0.37 + aSpot.z * 0.11);
        vec4 seen = viewMatrix * vec4(aSpot + vec3(sin(now * 0.3 + vSeed * 9.0) * 1.5, 0.0, now * 0.4), 1.0);
        seen.xy += position.xy * vec2(14.0, 3.6) * (0.7 + vSeed);
        vNear = smoothstep(9.0, 24.0, -seen.z);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 haze; uniform float dawn; varying vec2 vUv; varying float vSeed, vNear;
      void main() {
        float much = smoothstep(0.5, 0.05, length(vUv - 0.5)) * 0.27 * dawn * vNear;
        gl_FragColor = vec4(mix(haze, vec3(0.86, 0.8, 0.8), 0.6), much);
      }`});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

// The sky over it all, as the moment's light has it: clouds that travel, a storm's dark roof, stars by night
export function buildSky(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${FIELD_GLSL} ${LIGHT_GLSL} uniform float night, storm; varying vec3 vWay;
      void main() {
        vec3 way = normalize(vWay);
        float up = max(way.y, 0.0);
        vec3 colour = mix(haze, skyColour * 0.9, smoothstep(0.02, 0.4, up));
        colour = mix(colour, skyColour * 0.4, smoothstep(0.4, 1.0, up));
        vec2 q = way.xz / (up + 0.16) * 1.3 + vec2(now * (0.02 + storm * 0.09), 0.0);
        float cloud = smoothstep(0.48 - storm * 0.14, 0.76, fbm(q + fbm(q * 2.0 - now * 0.03) * 0.6));
        vec3 lit = mix(haze * 1.1 + sunColour * 0.2, skyColour * 0.6, storm * smoothstep(0.4, 0.7, fbm(q * 1.7 + 3.0)));
        colour = mix(colour, lit, cloud * smoothstep(0.0, 0.12, up) * (0.8 + storm * 0.2));
        colour += sunColour * (pow(max(dot(way, sunWay), 0.0), 600.0) * 1.5 + pow(max(dot(way, sunWay), 0.0), 8.0) * 0.14) * (1.0 - storm);
        if (dawn > 0.0) {      // the sun just up: its disk, a golden bloom round it and rays that fan out
          float s = max(dot(way, sunWay), 0.0);
          vec3 right = normalize(cross(sunWay, vec3(0.0, 1.0, 0.0)));
          float turn = atan(dot(way, cross(right, sunWay)), dot(way, right));
          float rays = smoothstep(0.1, 1.6, sin(turn * 17.0 + now * 0.2) + sin(turn * 29.0 + 1.3 - now * 0.13));
          // blue overhead already low down, and long thin clouds lit pink and gold from below
          colour = mix(colour, skyColour * 1.1, dawn * smoothstep(0.02, 0.15, way.y) * 0.8);
          float streak = smoothstep(0.47, 0.72, fbm(vec2(way.x * 7.0 + way.z * 4.0 + now * 0.012, way.y * 60.0)));
          colour = mix(colour, vec3(1.05, 0.3, 0.24) + vec3(0.7, 0.45, 0.06) * pow(s, 8.0), dawn * streak * smoothstep(0.012, 0.045, way.y) * 0.85);
          colour += dawn * (vec3(0.8, 0.42, 0.12) * pow(s, 140.0) + vec3(0.36, 0.13, 0.04) * pow(s, 9.0) + vec3(0.7, 0.4, 0.16) * rays * pow(s, 12.0));
          colour += dawn * vec3(3.0, 2.0, 0.9) * smoothstep(0.99935, 0.99962, s);
        }
        colour += night * step(0.9975, chance(floor(way.xz / (abs(way.y) + 0.25) * 190.0))) * step(0.05, way.y) * 0.8 * (1.0 - cloud);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), material);
  mesh.frustumCulled = false;
  return mesh;
}
