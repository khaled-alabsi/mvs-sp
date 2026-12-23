// The living storm between the hands: a cloud with depth, drawn as slices that look at the camera and are lit from inside; lightning as
// ribbons of light; the rain that falls out of the cloud.
import * as THREE from "three";
import {clamp, mix} from "./song.js";

const SIDE = 64;                    // points along one side of the noise the cloud is made of
const SLICES = 72;

// Soft noise that repeats, in three directions
function buildNoise(random) {
  const data = new Uint8Array(SIDE ** 3);
  const lattice = (count) => Float32Array.from({length: count ** 3}, () => random());
  const octaves = [[4, 0.52], [8, 0.27], [16, 0.14], [32, 0.07]].map(([count, weight]) => ({count, weight, values: lattice(count)}));
  const ease = (x) => x * x * (3 - 2 * x);
  for (let z = 0; z < SIDE; z += 1) for (let y = 0; y < SIDE; y += 1) for (let x = 0; x < SIDE; x += 1) {
    let sum = 0;
    for (const {count, weight, values} of octaves) {
      const fx = x / SIDE * count, fy = y / SIDE * count, fz = z / SIDE * count;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), z0 = Math.floor(fz);
      const u = ease(fx - x0), v = ease(fy - y0), w = ease(fz - z0);
      const at = (i, j, k) => values[((x0 + i) % count) + count * (((y0 + j) % count) + count * ((z0 + k) % count))];
      sum += weight * mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
    }
    data[x + SIDE * (y + SIDE * z)] = clamp((sum - 0.5) * 1.55 + 0.5) * 255;
  }
  const texture = new THREE.Data3DTexture(data, SIDE, SIDE, SIDE);
  texture.format = THREE.RedFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.needsUpdate = true;

  return texture;
}

// The cloud. `show(state)`: centre, radii, twist, amount (how much there is of it), split (two halves that are pulled apart), ring (a crown),
// flash (light inside it), flashAt, colours
export function buildCloud(random) {
  const noise = buildNoise(random);
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.attributes.position);
  geometry.setAttribute("slice", new THREE.InstancedBufferAttribute(Float32Array.from({length: SLICES}, (_, number) => number / (SLICES - 1) * 2 - 1), 1));
  geometry.instanceCount = SLICES;
  const colour = () => ({value: new THREE.Color()});
  const uniforms = {noise: {value: noise}, centre: {value: new THREE.Vector3()}, radii: {value: new THREE.Vector3(1, 1, 1)}, reach: {value: 1}, time: {value: 0}, amount: {value: 1},
                    split: {value: 0}, ring: {value: 0}, flash: {value: 0}, flashAt: {value: new THREE.Vector3()}, deep: colour(), lit: colour(), glowColour: colour(),
                    lightWay: {value: new THREE.Vector3(-0.5, 0.8, 0.4).normalize()}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute float slice; uniform vec3 centre; uniform float reach, split; varying vec3 vWorld;
      void main() {
        vec3 away = normalize(cameraPosition - centre);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), away) + vec3(1e-5, 0.0, 0.0));
        vec3 up = cross(away, side);
        float wide = reach + split;
        vWorld = centre + away * slice * reach + side * position.x * wide + up * position.y * reach;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform vec3 centre, radii, flashAt, deep, lit, glowColour, lightWay; uniform float time, amount, split, ring, flash, reach;
      varying vec3 vWorld;
      float density(vec3 world, out float high) {
        vec3 p = world - centre;
        // pulled apart like the two wings of a door, each edge torn into tongues and hollows at every depth
        float edge = 1.0;
        if (split > 0.0) {
          float half_ = sign(p.x);
          p.x -= half_ * split;
          float torn_ = (texture(noise, vec3(p.y / 23.0, p.z / 17.0, time * 0.04 + half_ * 0.3)).r - 0.5) * 34.0 + (texture(noise, vec3(p.y / 7.0, p.z / 7.0, time * 0.09)).r - 0.5) * 11.0;
          edge = smoothstep(-3.0, 8.0, p.x * half_ + torn_ * smoothstep(0.0, 6.0, split));
          if (edge <= 0.0) { high = 0.0; return 0.0; }
        }
        vec3 q = p / radii;
        high = clamp(q.y * 0.5 + 0.5, 0.0, 1.0);
        // a tower: wide crown, a waist, a dark foot
        float wide = mix(1.0, 0.72 + 0.55 * smoothstep(0.15, 0.95, high) - 0.12 * sin(high * 9.0), 1.0 - ring);
        float away = length(vec3(q.x / wide, q.y, q.z / wide));
        if (ring > 0.0) away = mix(away, length(vec2(length(q.xz) - 0.78, q.y * 2.3)) * 1.9, ring);
        float turn = time * 0.11 + q.y * 1.4;
        vec3 spun = vec3(cos(turn) * p.x - sin(turn) * p.z, p.y - time * 0.7, sin(turn) * p.x + cos(turn) * p.z);
        float billow = texture(noise, spun / 52.0).r;
        float torn = texture(noise, spun / 19.0 + vec3(0.0, time * 0.035, 0.0)).r;
        float shape = 0.98 - away + (billow - 0.5) * 1.8 + (torn - 0.5) * 0.75;
        // thin away just before the camera, so it never stands in front of the lens
        return clamp(shape * 3.0, 0.0, 1.0) * edge * smoothstep(12.0, 46.0, length(world - cameraPosition));
      }
      void main() {
        float high, above;
        float d = density(vWorld, high) * amount;
        if (d < 0.012) discard;
        float shade = density(vWorld + lightWay * 4.5, above);
        float shade2 = density(vWorld + lightWay * 10.0, above);
        float light = clamp(1.0 - shade * 0.62 - shade2 * 0.42, 0.0, 1.0);
        vec3 colour = mix(deep, lit, light * light * (0.2 + 0.95 * high));
        float near = length(vWorld - flashAt) / reach;
        float inner = texture(noise, vWorld / 17.0 + time * 0.2).r;
        colour += glowColour * flash * exp(-near * near * 7.0) * (0.25 + inner * inner * 2.6) * (1.1 - d * 0.5);
        // the heart of it always glows a little
        colour += glowColour * 0.11 * smoothstep(0.55, 0.0, length((vWorld - centre) / radii)) * inner;
        float alpha = 1.0 - pow(1.0 - d * 0.8, reach * 2.0 / float(${SLICES}) * 0.75);
        gl_FragColor = vec4(colour * alpha, alpha);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;

  return {mesh, noise, show({centre, radii, time, amount = 1, split = 0, ring = 0, flash = 0, flashAt, deep, lit, glow}) {
    mesh.visible = amount > 0.01;
    uniforms.centre.value.copy(centre);
    uniforms.radii.value.copy(radii);
    uniforms.reach.value = Math.max(radii.x, radii.y, radii.z) * 1.45;
    uniforms.time.value = time;
    uniforms.amount.value = amount;
    uniforms.split.value = split;
    uniforms.ring.value = ring;
    uniforms.flash.value = flash;
    uniforms.flashAt.value.copy(flashAt ?? centre);
    uniforms.deep.value.copy(deep);
    uniforms.lit.value.copy(lit);
    uniforms.glowColour.value.copy(glow);
  }};
}

const chance = (number) => { const value = Math.sin(number * 127.1) * 43758.5453; return value - Math.floor(value); };

// Lightning as ribbons that look at the camera. Fill it anew for each picture: `clear`, `bolt` as often as wanted, `finish`
export function buildLightning(most = 3200) {
  const positions = new Float32Array(most * 4 * 3), sides = new Float32Array(most * 4), shine = new Float32Array(most * 4 * 3);
  const indices = new Uint32Array(most * 6);
  for (let number = 0; number < most; number += 1) indices.set([0, 1, 2, 2, 1, 3].map((corner) => number * 4 + corner), number * 6);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("across", new THREE.BufferAttribute(sides, 1));
  geometry.setAttribute("shine", new THREE.BufferAttribute(shine, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "attribute float across; attribute vec3 shine; varying float vAcross; varying vec3 vShine; void main() { vAcross = across; vShine = shine; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying float vAcross; varying vec3 vShine;
      void main() {
        float away = abs(vAcross);
        float core = smoothstep(0.22, 0.04, away);
        float halo = pow(max(1.0 - away, 0.0), 2.2);
        gl_FragColor = vec4(vShine * halo * 0.55 + (vShine * 0.6 + vec3(0.9)) * core * clamp(length(vShine), 0.0, 1.4), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;

  let count = 0;
  const along = new THREE.Vector3(), across = new THREE.Vector3(), seen = new THREE.Vector3();
  const segment = (a, b, wideA, wideB, colour, eye) => {
    if (count >= most) return;
    along.subVectors(b, a);
    seen.subVectors(eye, a);
    across.crossVectors(along, seen).normalize();
    // near the camera a ribbon grows thinner, so no string ever fills the picture
    const thin = Math.min(1, seen.length() / 90);
    wideA *= thin;
    wideB *= thin;
    const at = count * 4;
    // a little longer than the piece, so the joints close
    const ends = [a, b];
    for (let corner = 0; corner < 4; corner += 1) {
      const end = ends[corner >> 1];
      const side = corner & 1 ? 1 : -1;
      const wide = corner >> 1 ? wideB : wideA;
      positions[(at + corner) * 3] = end.x + across.x * wide * side;
      positions[(at + corner) * 3 + 1] = end.y + across.y * wide * side;
      positions[(at + corner) * 3 + 2] = end.z + across.z * wide * side;
      sides[at + corner] = side;
      shine[(at + corner) * 3] = colour.r;
      shine[(at + corner) * 3 + 1] = colour.g;
      shine[(at + corner) * 3 + 2] = colour.b;
    }
    count += 1;
  };
  const point = new THREE.Vector3(), last = new THREE.Vector3();

  return {mesh,
    clear() { count = 0; },
    // From `a` to `b` in `steps` jagged pieces. `seed` gives the shape, `wild` how far it leaves the straight way, `swing` a wave of a plucked string
    bolt(a, b, {seed, wild, wide, colour, eye, steps = 28, branch = 0, swing = null, taper = 0.4}) {
      const reach = a.distanceTo(b);
      last.copy(a);
      for (let step = 1; step <= steps; step += 1) {
        const share = step / steps;
        point.lerpVectors(a, b, share);
        const room = Math.sin(share * Math.PI) ** 0.6 * wild * reach;
        for (const [axis, offset] of [["x", 0], ["y", 17], ["z", 31]]) {
          const rough = (number) => chance(seed * 3.17 + offset + number) - 0.5;
          const coarse = share * 6;
          const whole = Math.floor(coarse);
          point[axis] += room * (mix(rough(whole), rough(whole + 1), coarse - whole) * 1.5 + rough(step + 40) * 0.55);
        }
        if (swing) point.addScaledVector(swing, Math.sin(share * Math.PI));
        const thick = wide * (1 - taper * Math.abs(share - 0.5) * 2);
        segment(last, point, thick, thick, colour, eye);
        if (branch && step % 6 === 3 && chance(seed + step) < branch) {
          const twig = point.clone();
          const way = new THREE.Vector3(chance(seed + step * 3) - 0.5, -chance(seed + step * 5) * 0.6, chance(seed + step * 7) - 0.5).multiplyScalar(reach * 0.32);
          let from = twig.clone();
          for (let piece = 1; piece <= 5; piece += 1) {
            const to = twig.clone().addScaledVector(way, piece / 5);
            to.x += (chance(seed + step + piece) - 0.5) * reach * 0.05;
            to.y += (chance(seed + step * 2 + piece) - 0.5) * reach * 0.05;
            segment(from, to, thick * 0.55 * (1 - piece / 6), thick * 0.55 * (1 - (piece + 1) / 6), colour, eye);
            from = to;
          }
        }
        last.copy(point);
      }
    },
    finish() {
      geometry.setDrawRange(0, count * 6);
      for (const name of ["position", "across", "shine"]) geometry.attributes[name].needsUpdate = true;
    },
  };
}

// Rain: short slanted streaks that fall from a disc; each drop's place is a formula of the time
export function buildRain(random, count = 2600) {
  const seed = new Float32Array(count * 2 * 4);
  const tip = new Float32Array(count * 2);
  for (let number = 0; number < count; number += 1) {
    const four = [random(), random(), random(), random()];
    seed.set([...four, ...four], number * 8);
    tip[number * 2 + 1] = 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 2 * 3), 3));
  geometry.setAttribute("seed", new THREE.BufferAttribute(seed, 4));
  geometry.setAttribute("tip", new THREE.BufferAttribute(tip, 1));
  const uniforms = {time: {value: 0}, centre: {value: new THREE.Vector3()}, wide: {value: 10}, deep: {value: 8}, drop: {value: 50}, shine: {value: 0.5}, colour: {value: new THREE.Color(0x9fbdf0)}, streak: {value: 2.4}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 seed; attribute float tip; uniform float time, wide, deep, drop, streak; uniform vec3 centre; varying float vShine;
      void main() {
        float share = fract(seed.z + time * (0.55 + seed.w * 0.35));
        float turn = seed.x * 6.2832, far = sqrt(seed.y);
        vec3 place = centre + vec3(cos(turn) * far * wide, -share * drop, sin(turn) * far * deep);
        place += vec3(0.16, 1.0, 0.0) * tip * streak * (0.5 + seed.w);
        vShine = (1.0 - tip) * smoothstep(0.0, 0.12, share) * smoothstep(1.0, 0.55, share);
        gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: "uniform vec3 colour; uniform float shine; varying float vShine; void main() { gl_FragColor = vec4(colour * vShine * shine, 1.0); }",
  });
  const mesh = new THREE.LineSegments(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;

  return {mesh, show({time, centre, wide, deep, drop, shine, colour, long = 2.4}) {
    mesh.visible = shine > 0.01;
    uniforms.time.value = time;
    uniforms.centre.value.copy(centre);
    uniforms.wide.value = wide;
    uniforms.deep.value = deep;
    uniforms.drop.value = drop;
    uniforms.shine.value = shine;
    uniforms.streak.value = long;
    if (colour) uniforms.colour.value.copy(colour);
  }};
}

// Points of light or matter that are placed anew for each picture: falling ice and earth, a waterfall, spray, sparks
export function buildMotes(most, {additive = true, size = 1} = {}) {
  const positions = new Float32Array(most * 3), looks = new Float32Array(most * 4), sizes = new Float32Array(most);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("look", new THREE.BufferAttribute(looks, 4));
  geometry.setAttribute("wide", new THREE.BufferAttribute(sizes, 1));
  const uniforms = {pixels: {value: 600}, size: {value: size}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute vec4 look; attribute float wide; uniform float pixels, size; varying vec4 vLook;
      void main() { vLook = look; vec4 seen = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen; gl_PointSize = clamp(wide * size * pixels / -seen.z, 1.0, 48.0); vLook.a *= smoothstep(14.0, 48.0, -seen.z); }`,
    fragmentShader: `varying vec4 vLook;
      void main() { float away = length(gl_PointCoord - 0.5) * 2.0; if (away > 1.0) discard; float soft = 1.0 - smoothstep(0.25, 1.0, away); gl_FragColor = vec4(vLook.rgb, vLook.a * soft); }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  let count = 0;

  return {points, uniforms,
    clear() { count = 0; },
    add(x, y, z, wide, r, g, b, alpha = 1) {
      if (count >= most) return;
      positions.set([x, y, z], count * 3);
      looks.set([r, g, b, alpha], count * 4);
      sizes[count] = wide;
      count += 1;
    },
    finish(pixels) {
      uniforms.pixels.value = pixels;
      geometry.setDrawRange(0, count);
      for (const name of ["position", "look", "wide"]) geometry.attributes[name].needsUpdate = true;
    },
  };
}
