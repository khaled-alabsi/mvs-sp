// Everything of the effect `sheep` that is no animal is drawn with one kind of material that reads the flock's light: rows
// of instances of one shape, each with its own place, colour and glow. `surface` says what it is made of.
import * as THREE from "three";
import {LIGHT_GLSL} from "./sheep-flock.js";
import {buildRandom} from "./song.js";

export const SURFACE = {wood: 0, paint: 1, stone: 2, leaf: 3, metal: 4, tile: 5, sign: 6, cloud: 7, water: 8, moon: 9};

function buildNein() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 320});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#e8dcc0";
  pen.fillRect(0, 0, 512, 320);
  for (let n = 0; n < 1400; n += 1) {
    pen.fillStyle = n % 2 ? "rgba(90,70,40,0.12)" : "rgba(255,255,255,0.18)";
    pen.fillRect((n * 197) % 512, (n * 89) % 320, 3 + n % 23, 1 + n % 3);
  }
  pen.strokeStyle = "#9c2016";
  pen.lineWidth = 16;
  pen.strokeRect(20, 20, 472, 280);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "bold 190px Arial, Helvetica, sans-serif";
  pen.fillStyle = "#8c1a12";
  pen.fillText("NEIN", 256, 172);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

export function buildProps(light) {
  const nein = buildNein();
  const materials = new Map();
  const materialOf = (surface) => {
    if (!materials.has(surface)) materials.set(surface, new THREE.ShaderMaterial({
      uniforms: {...light, uNein: {value: nein}}, side: THREE.DoubleSide,
      defines: {SURF: surface},
      vertexShader: `attribute vec4 aTint; varying vec3 vAt, vNormal_, vLocal, vFront; varying vec4 vTint; varying vec2 vUv; varying float vSeed;
        void main() {
          mat4 m = modelMatrix * instanceMatrix;
          vec4 at = m * vec4(position, 1.0);
          mat3 n = mat3(m);
          vec3 q = normal / vec3(dot(n[0], n[0]), dot(n[1], n[1]), dot(n[2], n[2]));
          vNormal_ = n * q;
          vAt = at.xyz; vLocal = position * vec3(length(n[0]), length(n[1]), length(n[2])); vTint = aTint; vUv = uv; vFront = normal;
          vSeed = float(gl_InstanceID);
          gl_Position = projectionMatrix * viewMatrix * at;
        }`,
      fragmentShader: `${LIGHT_GLSL} uniform sampler2D uNein;
        varying vec3 vAt, vNormal_, vLocal, vFront; varying vec4 vTint; varying vec2 vUv; varying float vSeed;
        void main() {
          vec3 view = normalize(cameraPosition - vAt), n = normalize(vNormal_);
          if (dot(n, view) < 0.0) n = -n;
          vec3 albedo = vTint.rgb, p = vLocal + vec3(vSeed * 1.7, vSeed * 0.9, vSeed * 0.3);
          float near = 1.0 - smoothstep(9.0, 30.0, distance(cameraPosition, vAt));
          float gloss = 0.0, wrap = 0.0;
          #if SURF == ${SURFACE.wood}
            float fibre = grain(p * vec3(38.0, 3.2, 38.0) + vec3(grain(p * 5.0) * 3.0, 0.0, 0.0));
            float knot = smoothstep(0.74, 0.86, grain(p * vec3(9.0, 4.0, 9.0)));
            albedo *= (0.6 + 0.8 * mix(0.5, fibre, near)) * (1.0 - 0.55 * knot * near) * (0.75 + 0.5 * grain(p * 1.6));
          #elif SURF == ${SURFACE.paint}
            albedo *= 0.85 + 0.3 * grain(p * 9.0);
            albedo = mix(albedo, vec3(0.16, 0.11, 0.07), smoothstep(0.66, 0.74, grain(p * vec3(24.0, 9.0, 24.0))) * 0.45 * near);
          #elif SURF == ${SURFACE.stone}
            albedo *= (0.6 + 0.5 * grain(p * 7.0) + 0.35 * mix(0.5, grain(p * 31.0), near));
            albedo = mix(albedo, albedo * vec3(0.7, 0.85, 0.6), smoothstep(0.62, 0.8, grain(p * 3.0 + 9.0)) * 0.6);
          #elif SURF == ${SURFACE.moon}
            vec3 q = normalize(vFront + 1e-4);
            float seas = smoothstep(0.45, 0.66, grain(q * 2.2 + 3.0) * 0.7 + grain(q * 5.0) * 0.3);
            float pits = grain(q * 11.0), rim = smoothstep(0.62, 0.7, pits) - smoothstep(0.72, 0.8, pits);
            albedo *= (1.0 - 0.3 * seas + rim * 0.25 - smoothstep(0.72, 0.8, pits) * 0.18) * (0.85 + 0.3 * grain(q * 34.0));
          #elif SURF == ${SURFACE.leaf}
            albedo *= 0.55 + 0.9 * grain(p * 23.0);
            wrap = 0.6;
          #elif SURF == ${SURFACE.metal}
            albedo *= 0.8 + 0.4 * grain(p * vec3(20.0, 60.0, 20.0));
            gloss = 0.5;
          #elif SURF == ${SURFACE.tile}
            albedo *= 0.65 + 0.5 * grain(p * 5.0) + 0.2 * grain(p * 21.0);
            albedo *= 1.0 - 0.3 * near * smoothstep(0.75, 0.98, fract(vLocal.y * 7.0));
          #elif SURF == ${SURFACE.sign}
            if (abs(vFront.z) > 0.5 && vFront.z > 0.0) albedo *= texture2D(uNein, vUv).rgb;
            else albedo *= vec3(0.34, 0.22, 0.12) * (0.6 + 0.8 * grain(p * vec3(30.0, 3.0, 30.0)));
          #elif SURF == ${SURFACE.cloud}
            wrap = 1.0;
            albedo *= 0.85 + 0.3 * grain(p * 2.0);
          #endif
          float key = max((dot(n, uKeyDir) + wrap) / (1.0 + wrap), 0.0);
          vec3 around = mix(uLandCol, uSkyCol, n.y * 0.5 + 0.5);
          vec3 colour = albedo * (uKeyCol * key + around * 1.1 + uRimCol * max(dot(n, uRimDir), 0.0) * 0.4 + lamps(vAt, n));
          float edge = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
          colour += uRimCol * edge * clamp(dot(-view, uRimDir) + 0.3, 0.0, 1.0) * (albedo + 0.02) * 0.6;
          if (gloss > 0.0) colour += uKeyCol * gloss * pow(max(dot(n, normalize(uKeyDir + view)), 0.0), 40.0) * 0.4 + uRimCol * pow(max(dot(n, normalize(uRimDir + view)), 0.0), 30.0) * gloss * 0.3;
          #if SURF == ${SURFACE.cloud}
            colour += uRimCol * edge * 0.22;
          #endif
          #if SURF == ${SURFACE.water}
            vec3 wave = normalize(vec3((grain(vec3(vAt.xz * 1.7 + uTime * 0.6, 0.0)) - 0.5) * 0.5, 1.0, (grain(vec3(vAt.xz * 2.3 - uTime * 0.5, 3.0)) - 0.5) * 0.5));
            vec3 back = reflect(-view, wave);
            colour = albedo * 0.3 + mix(uFogCol, uSkyCol, clamp(back.y * 3.0, 0.0, 1.0)) * 0.7 + uRimCol * pow(max(dot(back, uRimDir), 0.0), 60.0) * 1.4;
          #endif
          colour += vTint.rgb * vTint.a;
          gl_FragColor = vec4(fogged(colour, vAt), 1.0);
        }`,
    }));
    return materials.get(surface);
  };

  const spot = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), euler = new THREE.Euler(), matrix = new THREE.Matrix4(), colour = new THREE.Color();
  /** A row of `count` instances. `put(i, [x,y,z], [sx,sy,sz], [rx,ry,rz], hex, glow)`; `show()` after the last change of a frame */
  const row = (shape, surface, count) => {
    const geometry = shape.clone();
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    geometry.setAttribute("aTint", tint);
    const mesh = new THREE.InstancedMesh(geometry, materialOf(surface), count);
    mesh.frustumCulled = false;
    mesh.put = (n, at, scale, rotation = [0, 0, 0], hex = 0xffffff, glow = 0) => {
      turn.setFromEuler(euler.set(rotation[0], rotation[1], rotation[2], "YXZ"));
      mesh.setMatrixAt(n, matrix.compose(spot.set(at[0], at[1], at[2]), turn, size.set(scale[0], scale[1], scale[2])));
      colour.set(hex);
      tint.setXYZW(n, colour.r, colour.g, colour.b, glow);
    };
    mesh.matrixOf = (n, value, hex, glow = 0) => {
      mesh.setMatrixAt(n, value);
      colour.set(hex);
      tint.setXYZW(n, colour.r, colour.g, colour.b, glow);
    };
    mesh.show = () => { mesh.instanceMatrix.needsUpdate = true; tint.needsUpdate = true; };
    return mesh;
  };
  return {row};
}

// ---------- shapes ----------
// A lump: a ball pushed in and out, for stones, leaves' clumps and clouds
export function buildLump(seed, rough = 0.3, detail = 3) {
  const random = buildRandom(seed);
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const spot = geometry.attributes.position;
  const bumps = Array.from({length: 14}, () => [new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), (random() - 0.45) * rough * 2]);
  const at = new THREE.Vector3();
  for (let n = 0; n < spot.count; n += 1) {
    at.fromBufferAttribute(spot, n);
    let out = 1;
    for (const [way, much] of bumps) out += much * Math.max(0, at.dot(way)) ** 4;
    spot.setXYZ(n, at.x * out, at.y * out, at.z * out);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A pale with a pointed top, its foot at 0 and its tip at 1
export function buildPale() {
  const outline = new THREE.Shape();
  outline.moveTo(-0.5, 0); outline.lineTo(0.5, 0); outline.lineTo(0.47, 0.9); outline.lineTo(0.05, 1); outline.lineTo(-0.5, 0.91);
  const geometry = new THREE.ExtrudeGeometry(outline, {depth: 0.6, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.14, bevelSegments: 2, steps: 1});
  return geometry.translate(0, 0, -0.3);
}

export const buildBlock = () => new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
export const buildPost = () => new THREE.CylinderGeometry(0.5, 0.56, 1, 12).translate(0, 0.5, 0);

// A leaf, pointed and a little folded, about one unit long
export function buildLeaf() {
  const geometry = new THREE.PlaneGeometry(1, 0.6, 4, 2);
  const spot = geometry.attributes.position;
  for (let n = 0; n < spot.count; n += 1) {
    const x = spot.getX(n), y = spot.getY(n);
    spot.setXYZ(n, x, y * Math.max(0.04, Math.cos(x * 3.0)), Math.abs(y) * 0.5 - x * x * 0.4);
  }
  geometry.computeVertexNormals();
  return geometry;
}
