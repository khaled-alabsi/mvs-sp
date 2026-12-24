// Honey as it moves: a rope that coils where it lands, the pool that takes it in with its slow folds and bubbles, a drop that
// swells and falls, falls of honey from high up, and a lake of black honey that mirrors what stands above it.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {NOISE, SKY, TAU, addThickness, buildHoneyMaterial, buildTube, vec} from "./honey-common.js";
import {buildRandom, smooth} from "./song.js";

/**
 * A rope of honey from the height `high` that lays itself in coils. `show(t, swell)`: at this moment, `swell` thicker.
 * The rope falls, turns ever wider as it nears the ground, lies down loop on loop, and each loop sinks and spreads into the pool.
 */
export function buildCoil(shared, {high = 12, radius = 0.17, turn = 0.75, period = 1.5, pool = 2.1, wrinkle = 1.6, seed = 2} = {}) {
  const group = new THREE.Group();
  const material = buildHoneyMaterial(shared, {wrinkle, thickness: 4.5, bump: 0.14, graze: 0.12});
  const rope = buildTube(material, 620, 26);
  group.add(rope);
  const surface = buildPool(shared, {radius: pool, height: radius * 1.5, wrinkle: wrinkle * 0.7, seed});
  group.add(surface);
  const OMEGA = TAU / period, LOOPS = 3.4, LAID = 0.62;

  group.show = (t, {swell = 1, source = high} = {}) => {
    const stack = radius * 5.6;
    // where the rope lay down `age` seconds ago
    const laid = (age, out) => {
      const then = t - age, angle = OMEGA * then + Math.sin(then * 0.9) * 0.5, loops = age / period;
      const wide = turn * (1 + loops * 0.14 + 0.1 * Math.sin(angle * 2.3 + seed) + 0.06 * Math.sin(then * 3.1));
      return out.set(Math.cos(angle) * wide + Math.sin(then * 0.7) * radius, radius * 0.7 + stack * Math.exp(-loops * 0.75),
        Math.sin(angle) * wide + Math.cos(then * 0.53) * radius);
    };
    const start = vec();
    laid(0, start);
    rope.set((s, out) => {
      if (s < LAID) return laid((1 - s / LAID) * LOOPS * period, out);
      const u = (s - LAID) / (1 - LAID);
      const y = start.y + (source - start.y) * u ** 1.8;
      // the whip of the landing dies out on the way up; it begins exactly where the coil ends, or a square notch shows there
      const angle = Math.atan2(start.z, start.x) - OMEGA * u * 0.9;
      const away = Math.exp(-(((y - start.y) / (turn * 1.7)) ** 1.3)) * Math.hypot(start.x, start.z);
      const bend = (1 - Math.exp(-u * 9));
      return out.set(Math.cos(angle) * away + Math.sin(y * 0.5 - t * 1.3) * radius * 0.7 * bend, y, Math.sin(angle) * away + Math.cos(y * 0.37 - t) * radius * 0.6 * bend);
    }, (s) => {
      if (s < LAID) {
        const loops = (1 - s / LAID) * LOOPS;
        return radius * swell * (1 + loops * 0.22) * smooth(0, 0.05, s) * (1 + 0.07 * Math.sin(s * 90 - t * 2));
      }
      const u = (s - LAID) / (1 - LAID), y = u ** 1.8;
      return radius * swell * (1 + 1.1 * y + 0.16 * Math.sin(y * 34 + t * 5) * smooth(0.02, 0.2, y));
    }, (s) => (s < LAID ? 1 / (1 + (1 - s / LAID) * LOOPS * 0.3) : 1));
    surface.show(t, turn);
  };

  return group;
}

// A shallow pool with rounded rim; rings run out from where the rope lands and the skin wrinkles
export function buildPool(shared, {radius = 2, height = 0.3, wrinkle = 1, seed = 3} = {}) {
  const chance = buildRandom(seed + 31);
  const group = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(2, 2, 180, 90);
  const positions = geometry.attributes.position;
  // the plane is bent into a disc: its first axis runs round, its second outwards
  const list = Array.from({length: positions.count}, (_, k) => [(positions.getX(k) + 1) * Math.PI, (positions.getY(k) + 1) / 2]);
  addThickness(geometry, 1);
  const material = buildHoneyMaterial(shared, {wrinkle});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  group.add(mesh);
  const bubble = addThickness(new THREE.SphereGeometry(1, 24, 14, 0, TAU, 0, Math.PI / 2), 0.035 / radius);
  const bubbles = Array.from({length: 16}, () => {
    const one = new THREE.Mesh(bubble, material);
    one.layers.set(1);
    one.userData = {angle: chance() * TAU, far: 0.35 + chance() * 0.55, size: 0.015 + chance() ** 2 * 0.06, phase: chance(), span: 5 + chance() * 6};
    group.add(one);
    return one;
  });
  const edge = (angle) => radius * (1 + 0.13 * Math.sin(angle * 3 + seed) + 0.08 * Math.sin(angle * 5 + seed * 2.7));
  const heightAt = (angle, share, t, inner) => {
    const far = share * edge(angle);
    const rim = Math.max(0, 1 - share ** 6);
    const rings = Math.sin(far * 9 - t * 3.3) * 0.11 * Math.exp(-(((far - inner) * 1.4) ** 2)) + Math.sin(far * 17 - t * 4.2 + angle * 3) * 0.035;
    return height * Math.sqrt(rim) * (1 + rings * 1.6 + 0.6 * Math.exp(-(((far - inner) * 1.8) ** 2)));
  };
  group.show = (t, inner = 0) => {
    const thick = geometry.attributes.aThick;
    list.forEach(([angle, share], k) => {
      const far = share * edge(angle), y = heightAt(angle, share, t, inner);
      positions.setXYZ(k, Math.cos(angle) * far, y, -Math.sin(angle) * far);
      thick.setX(k, 0.04 + y * 3.2);
    });
    positions.needsUpdate = thick.needsUpdate = true;
    geometry.computeVertexNormals();
    // the disc is closed where its two ends meet, so no seam shows there
    const normals = geometry.attributes.normal;
    for (let row = 0; row <= 90; row += 1) {
      const first = row * 181, last = first + 180;
      const x = normals.getX(first) + normals.getX(last), y = normals.getY(first) + normals.getY(last), z = normals.getZ(first) + normals.getZ(last);
      const long = Math.hypot(x, y, z) || 1;
      normals.setXYZ(first, x / long, y / long, z / long);
      normals.setXYZ(last, x / long, y / long, z / long);
    }
    for (const one of bubbles) {
      const {angle, far, size, phase, span} = one.userData;
      const age = (t / span + phase) % 1;
      const reach = far * edge(angle);
      one.position.set(Math.cos(angle) * reach, heightAt(angle, far, t, inner) - size * 0.3, -Math.sin(angle) * reach);
      // it rises through a whole bar, stands, and bursts
      one.scale.setScalar(radius * size * smooth(0, 0.6, age) * (age > 0.93 ? 0 : 1));
    }
  };
  group.show(0);

  return group;
}

// A drop: a round belly with a neck that thins. `show(swell, stretch)`: how full it is and how long its neck
export function buildDrop(shared, {wrinkle = 2} = {}) {
  const tube = buildTube(buildHoneyMaterial(shared, {wrinkle, thickness: 1.9, drop: 1, night: 0}), 140, 64);
  // `free`: it has let go, and its tail runs out to a point
  tube.show = (top, size, hang, wobble = 0, free = false) => {
    // from the hold at `top`, a thread of the length `hang`, then the belly of the size `size`
    tube.set((s, out) => out.set(top.x + Math.sin(wobble * 2.1) * s * s * size * 0.12, top.y - s * (hang + size * 2), top.z),
      (s) => {
        const length = hang + size * 2, down = s * length, bellyAt = hang + size;
        if (down >= bellyAt) return Math.sqrt(Math.max(0, size * size - (down - bellyAt) ** 2)) + 0.003;
        // above the belly the sides run in smoothly to a thread, with no edge and no flare: a drop, not a flask
        const share = down / bellyAt;
        // the sides run in one long hollow curve from the hold down into the belly and meet it level, as honey hangs
        const thread = size * (0.075 + 0.02 * Math.sin(share * 11 + wobble * 2)) * (free ? smooth(0, 0.5, share) : 1);
        return thread + (size - thread) * share ** 2.4 * (1 + 2.4 / 2 * (1 - share ** 2));
      });
  };

  return tube;
}

// Sheets and ropes of honey that fall from a height, thick where the honey bulges as it runs
export function buildFalls(shared, placeList, {wrinkle = 0.45} = {}) {
  const group = new THREE.Group();
  const material = buildHoneyMaterial(shared, {wrinkle, thickness: 1.4, bump: 0.1, graze: 0.2});
  const list = placeList.map((place) => {
    const tube = buildTube(material, 90, 18);
    group.add(tube);
    return {tube, ...place};
  });
  // `width(k)` says how thick the fall k is, `run` how fast the honey goes down
  group.show = (t, width = () => 1) => {
    list.forEach(({tube, x, y, z, long, radius, flat = 1}, k) => {
      const thick = radius * width(k);
      tube.set((s, out) => out.set(x + Math.sin(s * 7 + k + t * 0.8) * radius * 0.5 * s, y - s * long, z + Math.cos(s * 5 + k * 2 + t * 0.6) * radius * 0.4 * s),
        (s) => thick * (1.5 - 0.9 * smooth(0, 0.3, s) + 0.28 * Math.sin(s * long * 0.9 - t * 4 + k) * Math.sin(s * long * 0.37 - t * 2.1)
          + 2.2 * smooth(0.93, 1, s) + 1.2 * Math.exp(-s * 40)), () => flat);
    });
  };

  return group;
}

const LAKE_SHADER = {
  name: "honeyLake",
  uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}},
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vAt;
    void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vUv = textureMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * at; }`,
};

/**
 * The lake: black honey that mirrors the sky and comb above it, with slow folds and rings, gold that glows up from its depth and a
 * heart where it can rise. `show(t, {rise, rings, under})`.
 */
export function buildLake(shared, {size = 600, resolution = 1024} = {}) {
  const uniforms = {uRise: {value: 0}, uRings: {value: 1}, uRain: {value: 0}, uRingAge: {value: -1}};
  const lake = new Reflector(new THREE.PlaneGeometry(size, size, 1, 1), {textureWidth: resolution, textureHeight: resolution, multisample: 2,
    clipBias: 0.003, shader: {...LAKE_SHADER, uniforms: {...LAKE_SHADER.uniforms}, fragmentShader: "void main() { gl_FragColor = vec4(0.0); }"}});
  const made = lake.material;
  made.fragmentShader = `uniform sampler2D tDiffuse; uniform float uTime, uKick, uRings, uRain, uRise, uRingAge; uniform vec3 uFog; uniform float uFogNear, uFogFar;
    varying vec4 vUv; varying vec3 vAt; ${NOISE}${SKY}
    float waves(vec2 p) {
      vec2 warp = vec2(fbm3(vec3(p * 0.09, uTime * 0.07)), fbm3(vec3(p * 0.09 + 5.0, uTime * 0.07))) * 7.0;
      float high = fbm3(vec3((p + warp) * 0.17, uTime * 0.09)) * 0.9;
      float far = length(p);
      high += sin(far * 1.15 - uTime * 3.0) * 0.07 * uRings * exp(-far * 0.035) * (0.4 + uKick);
      if (uRain > 0.0) {
        for (int i = 0; i < 2; i++) {
          vec2 q = p * (0.22 + float(i) * 0.11) + float(i) * 7.3, cell = floor(q);
          vec2 off = fract(q) - 0.5 - (vec2(hash13(vec3(cell, 1.0)), hash13(vec3(cell, 2.0))) - 0.5) * 0.5;
          float age = fract(uTime * 0.6 + hash13(vec3(cell, 3.0)));
          float r = length(off);
          high += uRain * sin((r - age * 0.45) * 40.0) * exp(-abs(r - age * 0.45) * 18.0) * (1.0 - age) * 0.2;
        }
      }
      return high;
    }
    void main() {
      vec3 view = normalize(cameraPosition - vAt);
      float far = length(cameraPosition - vAt);
      float step_ = 0.12 + far * 0.004;
      float here = waves(vAt.xz);
      vec3 n = normalize(vec3(here - waves(vAt.xz + vec2(step_, 0.0)), step_ * 1.15, here - waves(vAt.xz + vec2(0.0, step_))));
      float facing = clamp(dot(n, view), 0.0, 1.0);
      vec4 at = vUv; at.xy += n.xz * at.w * 0.07;
      vec3 mirrored = texture2DProj(tDiffuse, at).rgb;
      float fresnel = 0.32 + 0.68 * pow(1.0 - facing, 2.5);
      // gold that lies deep in the black and shows where one looks down into it
      vec2 p = vAt.xz * 0.11;
      p += vec2(fbm3(vec3(p, uTime * 0.05)), fbm3(vec3(p + 9.0, uTime * 0.05))) * 2.4;
      float vein = smoothstep(0.55, 0.78, fbm3(vec3(p * 1.3, uTime * 0.04)));
      vec3 deep = vec3(0.008, 0.0028, 0.0008) + vec3(0.32, 0.11, 0.004) * vein * vein * (0.3 + 0.7 * facing) * (0.7 + uKick * 0.8);
      deep += vec3(1.0, 0.5, 0.05) * uRise * exp(-length(vAt.xz) * 0.11) * (0.25 + vein);
      vec3 way = reflect(-view, n);
      // rings that the queen's wings throw outwards, one at each beat of a bar
      float ringAt = uRingAge * 70.0;
      if (uRingAge >= 0.0) {
        float off = length(vAt.xz) - ringAt;
        n = normalize(n + vec3(vAt.x, 0.0, vAt.z) / max(length(vAt.xz), 1.0) * sin(off * 0.7) * exp(-abs(off) * 0.16) * (1.0 - uRingAge) * 0.5);
        facing = clamp(dot(n, view), 0.0, 1.0);
      }
      vec3 colour = deep * (1.0 - fresnel * 0.6) + mirrored * vec3(0.78, 0.72, 0.68) * fresnel;
      colour += uSunCol * pow(max(dot(way, uSunDir), 0.0), 260.0) * 3.0 + uMoonCol * pow(max(dot(way, uMoonDir), 0.0), 160.0) * 2.5;
      float fog = smoothstep(uFogNear, uFogFar * 1.4, far);
      gl_FragColor = vec4(mix(colour, uFog, fog), 1.0);
    }`;
  Object.assign(made.uniforms, shared, uniforms);
  made.needsUpdate = true;
  lake.rotation.x = -Math.PI / 2;
  lake.show = ({rise = 0, rings = 1, rain = 0, ring = -1} = {}) => {
    uniforms.uRingAge.value = ring;
    uniforms.uRise.value = rise;
    uniforms.uRings.value = rings;
    uniforms.uRain.value = rain;
  };

  return lake;
}

// Threads and drops that hang still or fall: many at once, for rain after the queen and for the end
export function buildRain(shared, count, {seed = 9, size = 0.18} = {}) {
  const chance = buildRandom(seed);
  const shape = addThickness(new THREE.SphereGeometry(1, 16, 12), 1.1);
  const mesh = new THREE.InstancedMesh(shape, buildHoneyMaterial(shared, {wrinkle: 2, night: 0.75}), count);
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  const list = Array.from({length: count}, () => ({x: chance() - 0.5, y: chance(), z: chance() - 0.5, big: 0.4 + chance() ** 2 * 1.1, speed: 0.6 + chance() * 0.7}));
  const dummy = new THREE.Object3D();
  // the drops fill a box of `wide` by `high` round `centre`; `fallen` is how far they have gone
  mesh.show = (fallen, {centre = vec(), wide = 30, high = 20, long = 2.4, shine = 1} = {}) => {
    list.forEach((one, k) => {
      const down = (one.y + fallen * one.speed / high) % 1;
      dummy.position.set(centre.x + one.x * wide, centre.y + high * (0.5 - down), centre.z + one.z * wide);
      const s = size * one.big * shine;
      dummy.scale.set(s, s * long, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}
