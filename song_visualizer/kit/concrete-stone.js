// Raw concrete that reads as real: textures painted once from the seed (form boards, tie holes, pores, stains, rust, hairline cracks),
// laid on any shape from three sides by its own places, so a broken piece keeps its face while it moves.
import * as THREE from "three";

const SIZE = 1024;

// Soft value noise that repeats every `SIZE` pixels, in several grains
function buildNoise(random) {
  const table = Float32Array.from({length: 65536}, random);
  const at = (x, y, cells) => {
    const fx = (x / SIZE) * cells, fy = (y / SIZE) * cells;
    const ix = Math.floor(fx), iy = Math.floor(fy);
    let sx = fx - ix, sy = fy - iy;
    sx *= sx * (3 - 2 * sx);
    sy *= sy * (3 - 2 * sy);
    const get = (a, b) => table[((((b % cells) + cells) % cells) * 257 + (((a % cells) + cells) % cells) + cells * 131) & 65535];
    return (get(ix, iy) * (1 - sx) + get(ix + 1, iy) * sx) * (1 - sy) + (get(ix, iy + 1) * (1 - sx) + get(ix + 1, iy + 1) * sx) * sy;
  };
  return (x, y, cells = 4) => at(x, y, cells) * 0.5 + at(x, y, cells * 4) * 0.3 + at(x, y, cells * 16) * 0.2;
}

// One painted face: colour in `map`, height in `bump`. `kind`: "wall" (boards and tie holes), "slab" (paving), "asphalt", "earth"
function paintFace(kind, random) {
  const noise = buildNoise(random);
  const colour = document.createElement("canvas"), height = document.createElement("canvas");
  colour.width = colour.height = height.width = height.height = SIZE;
  const pen = colour.getContext("2d"), deep = height.getContext("2d");
  const image = pen.createImageData(SIZE, SIZE), relief = deep.createImageData(SIZE, SIZE);
  const boards = Array.from({length: 8}, () => random() - 0.5);
  const base = {wall: [170, 168, 162], slab: [150, 147, 141], asphalt: [74, 75, 80], earth: [92, 62, 44]}[kind];
  const isWall = kind === "wall";
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const place = (y * SIZE + x) * 4;
      const cloud = noise(x, y, 3) - 0.5, fine = noise(x, y, 40) - 0.5, speck = random() - 0.5;
      let tone = 1 + cloud * 0.42 + fine * 0.22 + speck * 0.1;
      let high = 0.5 + fine * 0.3 + speck * 0.12;
      if (isWall) {
        // Calm: large soft clouds, boards told apart by a shade, their joints a fine soft line
        const board = Math.floor(y / 128), in_ = (y % 128) / 128;
        const grain = noise(x * 0.12 + board * 311, y * 3, 32) - 0.5;
        tone = 1 + cloud * 0.2 + fine * 0.06 + speck * 0.03 + boards[board] * 0.07 + grain * 0.07;
        high = 0.5 + fine * 0.1 + speck * 0.04 + boards[board] * 0.06 + grain * 0.1;
        if (in_ < 0.025) { tone *= 0.87; high -= 0.16; }
      }
      if (kind === "asphalt" && random() < 0.07) { const stone = random(); tone += stone * 0.9 - 0.25; high += stone * 0.5; }
      for (let channel = 0; channel < 3; channel += 1) image.data[place + channel] = base[channel] * tone;
      image.data[place + 3] = 255;
      relief.data[place] = relief.data[place + 1] = relief.data[place + 2] = Math.max(0, Math.min(255, high * 255));
      relief.data[place + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  deep.putImageData(relief, 0, 0);
  const dot = (context, x, y, radius, style) => { context.fillStyle = style; context.beginPath(); context.arc(x, y, radius, 0, 7); context.fill(); };
  // Every mark is drawn again over each edge, so the face repeats without a seam
  const wrapped = (x, y, draw) => { for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) draw(x + dx, y + dy); };
  // Pores: small dark holes with a lit lip
  if (kind !== "asphalt") for (let number = 0; number < (kind === "earth" ? 500 : isWall ? 500 : 2600); number += 1) {
    const x = random() * SIZE, y = random() * SIZE, radius = 0.7 + random() ** 4 * (kind === "earth" ? 16 : isWall ? 4 : 6);
    wrapped(x, y, (a, b) => {
      dot(pen, a, b + radius * 0.35, radius, "rgba(255,250,240,0.2)");
      dot(pen, a, b, radius, "rgba(38,32,28,0.6)");
      dot(deep, a, b, radius, "rgba(0,0,0,0.85)");
    });
  }
  // Stains: damp patches, and on walls long runs of rain and of rust under the irons
  const patch = (x, y, wide, high, tint) => wrapped(x, y, (a, b) => {
    pen.save();
    pen.translate(a, b);
    pen.scale(wide, high);
    const fade = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, tint);
    fade.addColorStop(1, tint.replace(/[\d.]+\)$/, "0)"));
    pen.fillStyle = fade;
    pen.fillRect(-1, -1, 2, 2);
    pen.restore();
  });
  for (let number = 0; number < 26; number += 1) patch(random() * SIZE, random() * SIZE, 30 + random() * 120, 30 + random() * 90, `rgba(30,26,24,${isWall ? 0.03 + random() * 0.07 : 0.1 + random() * 0.2})`);
  if (isWall) {
    for (let number = 0; number < 18; number += 1) patch(random() * SIZE, random() * SIZE, 8 + random() * 26, 120 + random() * 300, `rgba(48,48,54,${0.07 + random() * 0.1})`);
    for (let row = 0; row < 4; row += 1) for (let column = 0; column < 4; column += 1) {
      const x = column * 256 + 128 + (random() - 0.5) * 8, y = row * 256 + 64;
      dot(pen, x, y, 8, "rgba(60,54,50,0.55)");
      dot(deep, x, y, 8, "rgba(0,0,0,0.7)");
      if (random() < 0.2) patch(x, y + 60, 5 + random() * 7, 60 + random() * 100, `rgba(150,78,34,${0.3 + random() * 0.2})`);
    }
  }
  if (kind === "slab" || kind === "asphalt") for (let number = 0; number < 30; number += 1) patch(random() * SIZE, random() * SIZE, 10 + random() * 40, 10 + random() * 40, `rgba(16,14,14,${0.2 + random() * 0.25})`);
  // Hairline cracks that wander and branch
  for (let number = 0; number < (kind === "earth" ? 0 : isWall ? 3 : 9); number += 1) {
    let x = random() * SIZE, y = random() * SIZE, way = random() * 7;
    for (let step = 0; step < 90; step += 1) {
      way += (random() - 0.5) * 1.1;
      const to = [x + Math.cos(way) * 5, y + Math.sin(way) * 5];
      for (const context of [pen, deep]) {
        context.strokeStyle = context === pen ? "rgba(26,22,20,0.65)" : "#000";
        context.lineWidth = 1.6 * (1 - step / 100);
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(...to);
        context.stroke();
      }
      [x, y] = to;
    }
  }
  const map = new THREE.CanvasTexture(colour), bump = new THREE.CanvasTexture(height);
  for (const texture of [map, bump]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
  }
  map.colorSpace = THREE.SRGBColorSpace;
  return {map, bump};
}

// The faces of this video, and materials that wear them. `scale`: units that one painted face covers
export function buildStone(random) {
  const faces = Object.fromEntries(["wall", "slab", "asphalt", "earth"].map((kind) => [kind, paintFace(kind, random)]));
  // The heave of a kick runs out from under one crossing: `from` (x, z), `age` since the kick, `high` of the lift, `shine` of what
  // glows under the cracks, and up to 12 `holes` (x, z, half side, born) where the ground has been broken open
  const street = {waveFrom: {value: new THREE.Vector2()}, waveAge: {value: 9}, waveHigh: {value: 0}, shine: {value: 0}, shineColour: {value: new THREE.Color(1, 0.16, 0.5)},
                  holes: {value: Array.from({length: 12}, () => new THREE.Vector4(0, 0, 0, 1e9))}, now: {value: 0}, wet: {value: 0.5}};
  // `ground`: this stone is part of the walked street, so it heaves, glows in its cracks and can be broken open
  // `wet`: rain stands on it in pools that mirror the sky. `streaks`: the wall of a house, streaked by rain and rust under its ledges
  // `dries`: poured concrete, wet and dark above the height `driedTo`, matte and pale below it
  const make = (kind, {tone = 0xffffff, scale = 7, rough = 0.86, depth = 1, moss = 0, ground = false, pieces = false, wet = ground && kind === "asphalt", streaks = false, dries = false} = {}) => {
    const material = new THREE.MeshStandardMaterial({color: tone, roughness: rough, metalness: 0});
    const uniforms = {face: {value: faces[kind].map}, relief: {value: faces[kind].bump}, clumps: {value: faces.earth.bump}, faceScale: {value: 1 / scale}, faceDepth: {value: depth * 0.05 * scale},
                      moss: {value: moss}, mossFrom: {value: new THREE.Vector3()}, mossReach: {value: 0}, driedTo: {value: -10}};
    material.userData.uniforms = uniforms;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, ground ? street : {}, wet ? {wet: street.wet} : {});
      if (wet) {
        shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPool;")
          .replace("#include <project_vertex>", "vPool = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>");
        shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
          uniform float wet; varying vec2 vPool;
          float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            vec4 n = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453);
            return mix(mix(n.x, n.y, f.x), mix(n.z, n.w, f.x), f.y); }`);
      }
      if (dries) shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float driedTo;");
      if (ground) {
        shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
          uniform vec2 waveFrom; uniform float waveAge, waveHigh; varying vec3 vWorld;`).replace("#include <project_vertex>", `{
            vec4 world = modelMatrix * vec4(transformed, 1.0);
            float ring = length(world.xz - waveFrom) - waveAge * 34.0;
            transformed.y += waveHigh * exp(-ring * ring / 14.0);
          }
          #include <project_vertex>`);
        shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
          uniform vec2 waveFrom; uniform float waveAge, shine, now; uniform vec3 shineColour; uniform vec4 holes[12]; varying vec3 vWorld;
          vec2 spotOf(vec2 cell) { return cell + 0.5 + 0.42 * sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))); }
          // How near a place is to a joint between two crooked cells: the lines the ground cracks along
          float joint(vec2 at) {
            // Small sharp kinks, not waves
            at += 0.05 * vec2(abs(fract(at.y * 2.3) - 0.5) * 4.0 + abs(fract(at.y * 6.1) - 0.5), abs(fract(at.x * 2.7) - 0.5) * 4.0 + abs(fract(at.x * 5.3) - 0.5));
            vec2 cell = floor(at); float one = 9.0, two = 9.0;
            for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
              float far = length(spotOf(cell + vec2(i, j)) - at);
              if (far < one) { two = one; one = far; } else if (far < two) two = far;
            }
            return two - one;
          }`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          {
            ${pieces ? "" : "for (int n = 0; n < 12; n++) if (now >= holes[n].w && max(abs(vWorld.x - holes[n].x), abs(vWorld.z - holes[n].y)) < holes[n].z) discard;"}
            float ring = length(vWorld.xz - waveFrom) - waveAge * 34.0;
            float lit = exp(-ring * ring / 22.0) * shine;
            if (lit > 0.01) totalEmissiveRadiance += shineColour * lit * (1.0 - smoothstep(0.0, 0.035, joint(vWorld.xz * 0.34))) * 1.7;
          }`);
        shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", "vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>");
      }
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
        varying vec3 vPlace, vSide;`).replace("#include <begin_vertex>", `#include <begin_vertex>
        vPlace = position; vSide = normal;
        #ifdef USE_INSTANCING
          vPlace = (instanceMatrix * vec4(position, 1.0)).xyz; vSide = mat3(instanceMatrix) * normal;
        #endif`);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform sampler2D face, relief, clumps; uniform float faceScale, faceDepth, moss, mossReach; uniform vec3 mossFrom; varying vec3 vPlace, vSide;
        vec3 sides() { vec3 w = pow(abs(normalize(vSide)), vec3(6.0)); return w / (w.x + w.y + w.z); }
        vec4 threeSided(sampler2D picture, vec3 at) { vec3 w = sides();
          return texture2D(picture, at.zy) * w.x + texture2D(picture, at.xz) * w.y + texture2D(picture, at.xy) * w.z; }
        vec4 threeCalm(sampler2D picture, vec3 at) { vec3 w = sides();
          return texture2D(picture, at.zy, 5.0) * w.x + texture2D(picture, at.xz, 5.0) * w.y + texture2D(picture, at.xy, 5.0) * w.z; }
        vec4 threeSoft(sampler2D picture, vec3 at) { vec3 w = sides();
          return texture2D(picture, at.zy, 1.2) * w.x + texture2D(picture, at.xz, 1.2) * w.y + texture2D(picture, at.xy, 1.2) * w.z; }
        float line(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(fract(sin(i * 127.1) * 43758.5453), fract(sin((i + 1.0) * 127.1) * 43758.5453), f); }`)
        .replace("#include <map_fragment>", `// Far off the detail goes out of it, so a wall is calm and never flickers
        float far = smoothstep(16.0, 70.0, length(vViewPosition));
        vec4 faceColour = mix(threeSided(face, vPlace * faceScale), threeCalm(face, vPlace * faceScale), far * 0.85);
        // A second, far larger laying of the same face breaks up every repeat
        float broad = threeSided(relief, vPlace * faceScale * 0.19 + 0.37).r;
        diffuseColor.rgb *= faceColour.rgb * (0.82 + broad * 0.36);
        ${streaks ? `if (abs(normalize(vSide).y) < 0.5) {
          float along = vPlace.x + vPlace.z;
          float storey = (vPlace.y - 0.1) / 2.3;
          float fall = smoothstep(0.1, 0.95, fract(storey));
          float rain = smoothstep(0.45, 0.85, line(along * 1.3 + floor(storey) * 7.3)) * (0.5 + 0.5 * line(along * 6.0 + floor(storey)));
          diffuseColor.rgb *= 1.0 - rain * fall * 0.34 * (1.0 - far * 0.5);
          float rust = smoothstep(0.8, 0.94, line(along * 0.8 + floor(storey) * 31.7)) * line(along * 9.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.15, 0.62, 0.36), rust * fall * (1.0 - far * 0.4));
        }` : ""}
        float green = 0.0;
        if (moss > 0.0) {
          // Cut out by the grain of earth: a wall's own grain has board lines, which would stripe the moss
          float patchy = threeSided(clumps, vPlace * faceScale * 0.63).r * 1.4 + threeSided(clumps, vPlace * faceScale * 1.9).r * 0.7 * (1.0 - far);
          patchy += 0.35 * far;
          float near = 1.0 - smoothstep(mossReach - 3.0, mossReach, length(vPlace - mossFrom) + patchy * 3.0);
          green = near * smoothstep(1.28 - moss * 0.6, 1.5 - moss * 0.55, patchy);
          // Far off the moss is one soft colour: its grain would flicker
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.03, 0.09, 0.008), vec3(0.24, 0.42, 0.02), mix(threeSoft(relief, vPlace * faceScale * 6.0).r, 0.45, max(far, 0.65))), green * (1.0 - far * 0.55));
        }`)
        .replace("#include <roughnessmap_fragment>", `float roughnessFactor = roughness * (0.82 + faceColour.g * 0.5);
        float pool = 0.0;
        ${wet ? `// Wet asphalt: broad pools with a clear edge, and a film of damp between them
        // By the place in the world, so a pool runs on unbroken over a slab that is about to tear loose
        pool = smoothstep(0.6, 0.68, soft(vPool * 0.21) * 0.72 + soft(vPool * 0.57) * 0.28 + (wet - 0.6) * 0.16) * step(0.5, normalize(vSide).y);
        roughnessFactor = mix(roughnessFactor * (1.0 - wet * 0.2), 0.2, pool);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.15, 0.19), pool);` : ""}`)
        .replace("#include <metalnessmap_fragment>", `float metalnessFactor = mix(metalness, 0.5, pool);
        ${dries ? `// The shine dies from the foot upwards
        float dry = 1.0 - smoothstep(driedTo - 2.5, driedTo + 0.5, vPlace.y);
        roughnessFactor = mix(roughnessFactor, 0.94, dry);
        metalnessFactor *= 1.0 - dry;
        diffuseColor.rgb *= mix(0.74, 1.02, dry);` : ""}`)
        .replace("#include <normal_fragment_maps>", `{
          // The height comes from a smoothed level of the face, and only close by: further off, the slope of its grain
          // turns into speckle that differs from pixel to pixel
          float close = 1.0 - smoothstep(5.0, 16.0, length(vViewPosition));
          float high = (threeSoft(relief, vPlace * faceScale).r + green * threeSoft(relief, vPlace * faceScale * 3.0).r * 0.2) * faceDepth * 0.45 * close * (1.0 - pool);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
          normal = normalize(abs(det) * normal - slope);
        }`);
    };
    material.customProgramCacheKey = () => `concrete-stone-${ground}-${pieces}-${wet}-${streaks}-${dries}`;
    return material;
  };
  return {faces, make, street};
}
