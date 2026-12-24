// Draws the sheep of the effect `sheep`: one call for all their bodies, one for all their curls. A row of a small picture
// holds, for each sheep of a frame, how its 19 bones stand and what colour its wool and face are. It also holds the light
// that the effect's own materials share.
import * as THREE from "three";
import {BONE_COUNT, PART, buildCurls, buildSheepShape} from "./sheep-body.js";

const ROW = BONE_COUNT * 3 + 3;
export const LAMPS = 4;

// The light of one view; the scene sets its values, the shaders of the effect read them
export function buildLight() {
  const colour = () => ({value: new THREE.Color()});
  return {uKeyDir: {value: new THREE.Vector3(0.4, 0.7, 0.6)}, uKeyCol: colour(), uRimDir: {value: new THREE.Vector3(-0.3, 0.5, -0.8)}, uRimCol: colour(),
    uSkyCol: colour(), uLandCol: colour(), uFogCol: colour(), uFog: {value: 0.02}, uTime: {value: 0}, uKick: {value: 0},
    uLampAt: {value: Array.from({length: LAMPS}, () => new THREE.Vector3())}, uLampCol: {value: Array.from({length: LAMPS}, () => new THREE.Color(0))}};
}

export const LIGHT_GLSL = `
  uniform vec3 uKeyDir, uKeyCol, uRimDir, uRimCol, uSkyCol, uLandCol, uFogCol;
  uniform float uFog, uTime, uKick;
  uniform vec3 uLampAt[${LAMPS}], uLampCol[${LAMPS}];
  vec3 fogged(vec3 colour, vec3 at) {
    float d = max(distance(cameraPosition, at) - 5.0, 0.0);
    float low = 1.0 + 0.8 * exp(-max(at.y, 0.0) * 1.6);
    return mix(colour, uFogCol, 1.0 - exp(-d * uFog * low));
  }
  vec3 lamps(vec3 at, vec3 n) {
    vec3 sum = vec3(0.0);
    for (int k = 0; k < ${LAMPS}; k++) {
      vec3 to = uLampAt[k] - at;
      float d2 = dot(to, to);
      sum += uLampCol[k] * max(dot(n, to * inversesqrt(d2 + 1e-4)) * 0.6 + 0.4, 0.0) / (1.0 + d2 * 0.7);
    }
    return sum;
  }
  // the black one's wool and skin stay blue-black under every light, with a cold edge that sets it off
  vec3 blueBlack(vec3 colour, float edge) {
    float lum = dot(colour, vec3(0.3, 0.55, 0.15));
    lum = lum / (1.0 + lum * 3.5);
    return vec3(0.36, 0.45, 0.72) * lum + vec3(0.004, 0.006, 0.012) + vec3(0.06, 0.15, 0.36) * edge * edge * edge;
  }
  // white wool near the lens takes less light, so that its curls are seen and it never glows like a lamp
  vec3 tamed(vec3 colour, vec3 at) {
    colour *= mix(0.62, 0.9, smoothstep(2.0, 7.0, distance(cameraPosition, at)));
    float lum = dot(colour, vec3(0.3, 0.55, 0.15));
    float over = max(lum - 0.26, 0.0);
    return colour * ((min(lum, 0.26) + over / (1.0 + over * 3.0)) / max(lum, 1e-4));
  }
  float hashed(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float grain(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hashed(i), hashed(i + vec3(1, 0, 0)), f.x), mix(hashed(i + vec3(0, 1, 0)), hashed(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hashed(i + vec3(0, 0, 1)), hashed(i + vec3(1, 0, 1)), f.x), mix(hashed(i + vec3(0, 1, 1)), hashed(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

const BONES = `
  uniform highp sampler2D uRows;
  vec4 row(int k) { return texelFetch(uRows, ivec2(k, gl_InstanceID), 0); }
  vec3 placed(int bone, vec3 p) { vec4 h = vec4(p, 1.0); return vec3(dot(row(bone * 3), h), dot(row(bone * 3 + 1), h), dot(row(bone * 3 + 2), h)); }
  vec3 turned(int bone, vec3 n) {
    // the rows of a bone that is stretched along one side: a normal takes each column divided by its length squared
    vec3 a = row(bone * 3).xyz, b = row(bone * 3 + 1).xyz, c = row(bone * 3 + 2).xyz;
    vec3 q = n / max(vec3(a.x * a.x + b.x * b.x + c.x * c.x, a.y * a.y + b.y * b.y + c.y * c.y, a.z * a.z + b.z * b.z + c.z * c.z), vec3(1e-8));
    return vec3(dot(a, q), dot(b, q), dot(c, q));
  }`;

function buildTag() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 512});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#c8964a";
  pen.fillRect(0, 0, 512, 512);
  for (let n = 0; n < 900; n += 1) {
    pen.strokeStyle = n % 2 ? "rgba(255,230,170,0.16)" : "rgba(60,30,6,0.16)";
    const x = (n * 197) % 512, y = (n * 89) % 512;
    pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 30 + (n % 7) * 8, y + (n % 5) - 2); pen.stroke();
  }
  pen.strokeStyle = "rgba(50,24,4,0.75)";
  pen.lineWidth = 9;
  pen.beginPath(); pen.arc(256, 256, 218, 0, 7); pen.stroke();
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "bold 104px Georgia, serif";
  pen.fillStyle = "#ffeab4";
  pen.fillText("PJ ABSI", 260, 262);
  pen.fillStyle = "#2a1404";
  pen.fillText("PJ ABSI", 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

function buildSkin(light, rows, shape, tag) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = shape.index;
  for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
  const material = new THREE.ShaderMaterial({
    uniforms: {...light, uRows: rows, uTag: {value: tag}}, side: THREE.DoubleSide,
    vertexShader: `${BONES} attribute float aBone, aPart, aShade; attribute vec2 aFlat;
      varying vec3 vAt, vNormal_, vRest, vWool, vFace; varying vec2 vFlat; varying float vPart, vShade, vBlack;
      void main() {
        int bone = int(aBone + 0.5);
        vec4 wool = row(${ROW - 3}), face = row(${ROW - 2});
        vec3 p = position;
        vBlack = face.w;
        // the bell, its strap and its tag belong to the black one alone
        if (aPart > 5.5 && aPart < 8.5 && face.w < 0.5) p = vec3(0.0);
        vAt = placed(bone, p); vNormal_ = turned(bone, normal); vRest = position; vPart = aPart; vShade = aShade; vFlat = aFlat;
        vWool = wool.rgb; vFace = face.rgb;
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: `${LIGHT_GLSL} uniform sampler2D uTag;
      varying vec3 vAt, vNormal_, vRest, vWool, vFace; varying vec2 vFlat; varying float vPart, vShade, vBlack;
      void main() {
        int part = int(vPart + 0.5);
        vec3 view = normalize(cameraPosition - vAt), n = normalize(vNormal_);
        if (dot(n, view) < 0.0 && (part == ${PART.ear})) n = -n;
        vec3 albedo = vWool;
        float gloss = 0.0, sharp = 20.0, fuzz = 0.55, occ = vShade;
        float fine = grain(vRest * 420.0);
        if (part == ${PART.fleece}) {
          albedo = vWool * (0.62 + 0.5 * grain(vRest * 60.0) + 0.2 * fine);
          albedo = mix(albedo, albedo * vec3(0.62, 0.5, 0.36), smoothstep(-0.02, -0.2, vRest.y) * 0.8);
          occ = vShade * vShade;
          fuzz = 1.0;
        } else if (part == ${PART.face} || part == ${PART.shin}) {
          // short hair that lies along the face and down the legs
          float hair = grain(vRest * vec3(380.0, 90.0, 380.0)) - 0.5;
          albedo = vFace * (0.85 + hair * 0.55 + (grain(vRest * 26.0) - 0.5) * 0.5);
          fuzz = 0.45; gloss = 0.05; sharp = 14.0;
          if (part == ${PART.face}) {
            // the soft skin of nose and lips, two slanted nostrils and the split under them
            float soft = smoothstep(0.155, 0.19, vRest.z) * smoothstep(0.02, -0.03, vRest.y + (grain(vRest * 90.0) - 0.5) * 0.02);
            albedo = mix(albedo, vec3(0.045, 0.028, 0.026) + vFace * 0.12, soft);
            gloss = mix(gloss, 0.3, soft);
            vec2 q = vec2(abs(vRest.x) - 0.022, vRest.y + 0.033);
            q = mat2(0.78, 0.62, -0.62, 0.78) * q;
            float nostril = (1.0 - smoothstep(0.55, 1.0, length(q / vec2(0.0075, 0.015)))) * smoothstep(0.19, 0.2, vRest.z);
            float split = (1.0 - smoothstep(0.0008, 0.003, abs(vRest.x))) * step(vRest.y, -0.046) * smoothstep(0.2, 0.215, vRest.z);
            float lip = (1.0 - smoothstep(0.001, 0.004, abs(vRest.y + 0.068 + (vRest.z - 0.19) * 0.14))) * smoothstep(0.1, 0.13, vRest.z);
            albedo *= 1.0 - 0.9 * max(nostril, max(split, lip * 0.8));
          }
        } else if (part == ${PART.hoof}) {
          albedo = vec3(0.022, 0.017, 0.013) * (0.6 + grain(vRest * vec3(300.0, 40.0, 300.0)));
          gloss = 0.35; sharp = 34.0; fuzz = 0.0;
        } else if (part == ${PART.eye}) {
          float phi = vFlat.x * 6.2831853, theta = (1.0 - vFlat.y) * 3.1415927;
          vec3 d = vec3(-cos(phi) * sin(theta), cos(theta), sin(phi) * sin(theta));
          float iris = smoothstep(0.58, 0.66, d.z);
          float pupil = 1.0 - smoothstep(0.8, 1.05, length(vec2(d.x / 0.5, d.y / 0.22)));
          albedo = mix(vec3(0.05, 0.03, 0.022), vec3(0.055, 0.024, 0.009) * (0.7 + 0.6 * grain(d * 26.0)), iris);
          albedo = mix(albedo, vec3(0.002), pupil);
          vec3 half_ = normalize(normalize(uKeyDir + vec3(0.0, 0.3, 0.0)) + view);
          vec3 other = normalize(normalize(uRimDir) + view);
          vec3 colour = albedo * (uKeyCol * max(dot(n, uKeyDir), 0.0) + uSkyCol * 1.2 + uLandCol + lamps(vAt, n));
          // the glint stays under what the glow takes up, so that no eye becomes a lamp far off
          colour += min((uKeyCol * 0.4 + 0.2) * pow(max(dot(n, half_), 0.0), 220.0) + uRimCol * pow(max(dot(n, other), 0.0), 120.0) * 0.15, vec3(0.7)) * (1.0 - smoothstep(5.0, 10.0, distance(cameraPosition, vAt)) * 0.9);
          colour += uSkyCol * pow(1.0 - max(dot(n, view), 0.0), 3.0) * 0.6;
          if (vBlack > 0.5) {
            // the black one's eye is clear: a warm dark brown ring round the pupil and one small light in it
            colour += vec3(0.2, 0.11, 0.035) * iris * (1.0 - pupil);
            colour = mix(colour, vec3(0.78), 1.0 - smoothstep(0.1, 0.17, length(d.xy - vec2(-0.24, 0.3))));
          }
          gl_FragColor = vec4(min(fogged(colour, vAt), vec3(0.8)), 1.0);
          return;
        } else if (part == ${PART.ear}) {
          float along = vFlat.x, across = vFlat.y;
          // the black one's left ear has a torn notch
          if (vBlack > 0.5 && vRest.x > 0.0 && across > 0.56 - 0.0 && abs(along - 0.6) < (across - 0.56) * 0.34 + 0.012 * grain(vRest * 260.0)) discard;
          float inner = 1.0 - step(0.75, vShade);
          albedo = vFace * (0.8 + 0.45 * grain(vRest * vec3(90.0, 300.0, 300.0)));
          float middle = inner * (1.0 - smoothstep(0.16, 0.34, abs(across - 0.5))) * smoothstep(0.05, 0.25, along) * (1.0 - smoothstep(0.62, 0.9, along));
          albedo = mix(albedo, vec3(0.1, 0.055, 0.05) * (0.6 + vFace.r * 1.4), middle * 0.7);
          occ = inner > 0.5 ? 0.6 + along * 0.4 : 1.0;
          fuzz = 0.7;
        } else if (part == ${PART.brass}) {
          albedo = vec3(0.5, 0.3, 0.07) * (0.75 + 0.5 * grain(vRest * 130.0));
          gloss = 1.0; sharp = 40.0; fuzz = 0.0;
        } else if (part == ${PART.leather}) {
          albedo = vec3(0.16, 0.035, 0.02) * (0.7 + 0.6 * grain(vRest * 200.0));
          gloss = 0.2; fuzz = 0.0;
        } else if (part == ${PART.tag}) {
          albedo = texture2D(uTag, vFlat).rgb * 0.5;
          gloss = 0.12; sharp = 24.0; fuzz = 0.0;
        }
        float key = dot(n, uKeyDir), back = dot(n, uRimDir);
        float wrap = part == ${PART.fleece} ? clamp((key + 0.5) / 1.5, 0.0, 1.0) : max(key, 0.0);
        vec3 around = mix(uLandCol, uSkyCol, n.y * 0.5 + 0.5);
        vec3 colour = albedo * (uKeyCol * wrap + around * (part == ${PART.fleece} ? occ : 0.5 + 0.5 * occ) + uRimCol * max(back, 0.0) * 0.45 + lamps(vAt, n));
        float edge = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 2.6);
        colour += uRimCol * edge * clamp(back * 0.9 + 0.55, 0.0, 1.0) * fuzz * (albedo * 1.6 + 0.022) * occ;
        colour += uSkyCol * edge * fuzz * 0.04;
        if (gloss > 0.0) {
          vec3 shine = part == ${PART.brass} || part == ${PART.tag} ? albedo * 3.0 : vec3(0.3);
          colour += shine * gloss * (uKeyCol * pow(max(dot(n, normalize(uKeyDir + view)), 0.0), sharp) + uRimCol * pow(max(dot(n, normalize(uRimDir + view)), 0.0), sharp));
          if (part == ${PART.brass}) colour += albedo * (uSkyCol * 1.5 + 0.12) * (0.4 + 0.6 * pow(abs(reflect(-view, n).y), 2.0));
        }
        // the bell, its strap and the tag keep their own colours
        if (part != ${PART.brass} && part != ${PART.tag} && part != ${PART.leather}) colour = vBlack > 0.5 ? blueBlack(colour, edge * fuzz) : part == ${PART.fleece} ? tamed(colour, vAt) : colour;
        // the moon's soft sheen on the black one's short hair: along the brow, the bridge of the nose and the cheek
        if (vBlack > 0.5 && part == ${PART.face}) {
          float facing = clamp(dot(n, view), 0.0, 1.0);
          float above = smoothstep(0.1, 0.95, n.y * 0.75 + dot(n, uRimDir) * 0.25 + 0.15);
          float hairs = 0.7 + 0.6 * grain(vRest * vec3(520.0, 130.0, 520.0));
          colour += vec3(0.09, 0.14, 0.27) * (above * above * 0.75 + pow(1.0 - facing, 2.0) * 0.5 + pow(facing, 6.0) * 0.12) * hairs;
          // a thin light ring of skin round each eye
          float ring = length(vec3(abs(vRest.x) - 0.08, vRest.y - 0.022, vRest.z - 0.068));
          colour += vec3(0.035, 0.05, 0.095) * (1.0 - smoothstep(0.002, 0.01, abs(ring - 0.029))) * smoothstep(-0.01, 0.02, vRest.y - 0.022);
        }
        // no sheep is ever bright enough to glow
        gl_FragColor = vec4(min(fogged(colour, vAt), vec3(0.9)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

function buildWool(light, rows, curls) {
  const material = new THREE.ShaderMaterial({
    uniforms: {...light, uRows: rows}, side: THREE.DoubleSide,
    vertexShader: `${BONES} uniform float uTime, uKick; attribute vec3 aAxis, aLook; attribute vec4 aWind; attribute vec2 aAlong;
      varying vec3 vAt, vNormal_, vTangent, vColour; varying float vAlong, vSide, vStraw, vBlack;
      void main() {
        vBlack = row(${ROW - 2}).w;
        int bone = int(aLook.x + 0.5);
        float s = aAlong.x, radius = aWind.x, span = aWind.y, phase = aWind.z, width = aWind.w;
        vStraw = aLook.z;
        vec4 wool = row(${ROW - 3}), extra = row(${ROW - 1});
        vec3 axis = normalize(aAxis);
        vec3 one = normalize(cross(axis, abs(axis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
        vec3 two = cross(axis, one);
        float turn = phase + s * (vStraw > 0.5 ? 1.0 : 8.6);
        float r = radius * (0.45 + 0.75 * sin(min(s * 1.25, 1.0) * 2.5));
        vec3 local = position + axis * span * s * (1.0 - 0.3 * s) + (one * cos(turn) + two * sin(turn)) * r;
        vec3 ahead = axis * span * (1.0 - 0.6 * s) + (two * cos(turn) - one * sin(turn)) * r * (vStraw > 0.5 ? 1.0 : 8.6);
        vec3 at = placed(bone, local);
        vec3 out_ = normalize(turned(bone, axis));
        // the wool hangs a little and shakes on the beat
        at.y -= s * s * span * 0.35;
        at += out_ * s * s * uKick * 0.006 + vec3(sin(uTime * 17.0 + phase) * 0.0015, 0.0, 0.0) * s * extra.y;
        vec3 tangent = normalize(mat3(vec3(row(bone * 3).x, row(bone * 3 + 1).x, row(bone * 3 + 2).x), vec3(row(bone * 3).y, row(bone * 3 + 1).y, row(bone * 3 + 2).y),
                                      vec3(row(bone * 3).z, row(bone * 3 + 1).z, row(bone * 3 + 2).z)) * ahead);
        vec3 across = normalize(cross(tangent, cameraPosition - at) + 1e-5);
        float far = distance(cameraPosition, at);
        // far off the ribbons grow wider, so that they do not break into dots
        at += across * aAlong.y * width * (1.0 - s * s * 0.7) * clamp(far * 0.22, 1.0, 1.8);
        vAt = at; vNormal_ = out_; vTangent = tangent; vAlong = s; vSide = aAlong.y;
        float low = smoothstep(0.0, -0.75, out_.y);
        vec3 colour = wool.rgb * (0.78 + aLook.y * 0.42);
        colour = mix(colour, colour * vec3(0.7, 0.55, 0.36), clamp(wool.w * (low * 0.9 + step(0.9, aLook.y) * 0.5), 0.0, 1.0) * smoothstep(0.3, 1.0, s));
        if (vStraw > 0.5) colour = vec3(0.2, 0.135, 0.05) * (0.6 + aLook.y * 0.8);
        vColour = colour;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `${LIGHT_GLSL}
      varying vec3 vAt, vNormal_, vTangent, vColour; varying float vAlong, vSide, vStraw, vBlack;
      void main() {
        vec3 view = normalize(cameraPosition - vAt), t = normalize(vTangent), root = normalize(vNormal_);
        // the ribbon is lit as a round thread
        vec3 across = normalize(cross(t, view) + 1e-5);
        vec3 face = normalize(cross(across, t));
        if (dot(face, view) < 0.0) face = -face;
        vec3 n = normalize(face * sqrt(max(1.0 - vSide * vSide, 0.05)) + across * vSide + root * 0.9);
        float occ = vStraw > 0.5 ? 1.0 : 0.3 + 0.7 * smoothstep(0.0, 0.85, vAlong);
        float key = clamp((dot(n, uKeyDir) + 0.55) / 1.55, 0.0, 1.0);
        float back = dot(root, uRimDir);
        vec3 around = mix(uLandCol, uSkyCol, n.y * 0.5 + 0.5);
        vec3 colour = vColour * (uKeyCol * key * (0.55 + 0.45 * occ) + around * occ + uRimCol * max(back, 0.0) * 0.35 + lamps(vAt, n));
        float edge = pow(1.0 - clamp(dot(root, view), 0.0, 1.0), 2.0);
        colour += uRimCol * edge * clamp(back + 0.65, 0.0, 1.0) * (vColour * 1.3 + 0.055) * occ * occ;
        // the single hairs that stand out at the tips catch the sky
        colour += uSkyCol * smoothstep(0.55, 1.0, vAlong) * (vColour * 0.9 + 0.022);
        float th = dot(t, normalize(uKeyDir + view));
        colour += uKeyCol * pow(max(1.0 - th * th, 0.0), 14.0) * (vColour * 0.25 + 0.006) * occ;
        colour = vBlack > 0.5 ? blueBlack(colour, edge * occ) : tamed(colour, vAt);
        gl_FragColor = vec4(min(fogged(colour, vAt), vec3(0.9)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(curls, material);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * `count` sheep at most. `begin()`, then `add(bones, coat)` for each one of a frame, then `end()`.
 * bones: an array of BONE_COUNT Matrix4 (the pose); coat: {wool: Color, dirt, face: Color, black, shake}
 */
function buildHerd(light, count, {detail, curls, straw, wide, seed, tag}) {
  const data = new Float32Array(ROW * count * 4);
  const texture = new THREE.DataTexture(data, ROW, count, THREE.RGBAFormat, THREE.FloatType);
  const rows = {value: texture};
  const skin = buildSkin(light, rows, buildSheepShape(detail), tag);
  const wool = buildWool(light, rows, buildCurls(curls, {seed, straw, wide, segments: detail < 1 ? 7 : 10}));
  const group = new THREE.Group();
  group.add(skin, wool);
  let used = 0;
  group.begin = () => { used = 0; };
  group.add_ = (bones, coat) => {
    if (used >= count) return;
    const start = used * ROW * 4;
    for (let bone = 0; bone < BONE_COUNT; bone += 1) {
      const e = bones[bone].elements;
      data.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], start + bone * 12);
    }
    data.set([coat.wool.r, coat.wool.g, coat.wool.b, coat.dirt, coat.face.r, coat.face.g, coat.face.b, coat.black ? 1 : 0, 0, coat.shake ?? 0, 0, 0], start + (ROW - 3) * 4);
    used += 1;
  };
  group.end = () => {
    texture.needsUpdate = true;
    skin.geometry.instanceCount = used;
    wool.geometry.instanceCount = used;
    group.visible = used > 0;
  };
  return group;
}

export function buildCoat(wool, face, {dirt = 0.6, black = false} = {}) {
  return {wool: new THREE.Color(wool), face: new THREE.Color(face), dirt, black, shake: 0};
}

// The flock: the near ones drawn with all their curls, the others with fewer and thicker ones
export function buildFlock(light, {near = 9, far = 90} = {}) {
  const tag = buildTag();
  const close = buildHerd(light, near, {detail: 1, curls: 5200, straw: 46, wide: 1, seed: 21, tag});
  const rest = buildHerd(light, far, {detail: 0.45, curls: 950, straw: 6, wide: 1.9, seed: 33, tag});
  const group = new THREE.Group();
  group.add(close, rest);
  const listed = [];
  group.begin = () => { listed.length = 0; };
  group.add_ = (bones, coat) => listed.push({bones, coat});
  // the nearest ones, seen from `eye`, get all their curls
  group.end = (eye) => {
    const at = new THREE.Vector3();
    for (const one of listed) one.far = at.setFromMatrixPosition(one.bones[0]).distanceTo(eye) - (one.coat.black ? 3 : 0);
    listed.sort((one, two) => one.far - two.far);
    close.begin();
    rest.begin();
    listed.forEach((one, place) => (place < near && one.far < 9 ? close : rest).add_(one.bones, one.coat));
    close.end();
    rest.end();
  };
  group.listed = listed;
  return group;
}
