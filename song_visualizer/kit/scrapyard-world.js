// The places of the yard: its mud and puddles, the sky and the rain, sodium lamps, the hall of the press, the field of old signs, the wall
// of pressed cars that is the equalizer, the great press, the magnet, the ramp and the sign over the gate.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {KIND, PAINT, buildMetalMaterial, hash, join, part} from "./scrapyard-metal.js";
import {bolt, gear, pipe, plate, pressedCar, rod, scrap, spring, turned, wheel} from "./scrapyard-parts.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NOISE2 = `
  float chance2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance2(i), chance2(i + vec2(1, 0)), f.x), mix(chance2(i + vec2(0, 1)), chance2(i + vec2(1, 1)), f.x), f.y); }
  float cloud2(vec2 p) { return soft2(p) * 0.55 + soft2(p * 2.13 + 3.7) * 0.29 + soft2(p * 4.4 + 9.1) * 0.16; }`;

export const meshOf = (shapes, material, {cast = true, receive = true} = {}) => {
  const mesh = new THREE.Mesh(join(shapes), material);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
};

// Where water lies and tyres have run, asked for by the earth and by the mirror that lies in the water, so that they agree to the hand
const WET = `
  float track2(vec2 p, out float across) {
    float one = abs(abs(p.x - 15.0 - 5.0 * sin(p.y * 0.07)) - 2.3), two = abs(abs(p.x + p.y * 0.55 + 14.0 - 3.0 * sin(p.y * 0.11)) - 2.6);
    across = min(one, two);
    return 1.0 - smoothstep(0.55, 0.95, across);
  }
  float pool2(vec2 p, float dry) {
    float across, track = track2(p, across);
    float big = cloud2(p * 0.075), mid = cloud2(p * 0.31);
    float pool = smoothstep(0.525, 0.55, big * 0.75 + mid * 0.25);
    pool = max(pool, track * smoothstep(0.42, 0.5, cloud2(p * 0.13 + 5.0)));
    float chosen = length((p - vec2(5.0, 18.0)) / vec2(10.0, 7.5)) + (cloud2(p * 0.4) - 0.5) * 0.5;       // the pool the machine is seen in
    pool = max(pool, 1.0 - smoothstep(0.9, 1.0, chosen));
    return pool * (1.0 - dry);
  }
  float channel2(vec2 p) { float a = abs(p.x); return smoothstep(10.6, 11.2, a + (cloud2(p * 0.23) - 0.5)) * (1.0 - smoothstep(33.4, 34.0, a)); }`;

// The earth: wet mud, gravel, tyre tracks and puddles; `canal` opens two wide channels of oil
export function buildGround(shared) {
  const uniforms = {wet: shared.wet, time: shared.time, canal: {value: 0}, dry: {value: 0}, beat: shared.beat};
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.9, metalness: 0});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlace;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform float wet, time, canal, dry, beat; varying vec3 vPlace; float roughAt, highAt, metalAt; vec3 shine; ${NOISE2} ${WET}
      vec3 tilt(vec3 spot, vec3 side, float high) {
        vec3 dx = dFdx(spot), dy = dFdy(spot), r1 = cross(dy, side), r2 = cross(side, dx);
        float det = dot(dx, r1); vec3 bent = abs(det) * side - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2); float long_ = length(bent);
        return long_ > 1e-7 ? bent / long_ : side;
      }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        {
          vec2 p = vPlace.xz;
          float near = 1.0 - smoothstep(40.0, 140.0, length(vPlace - cameraPosition));
          float big = cloud2(p * 0.055), mid = cloud2(p * 0.31), grit = mix(0.5, soft2(p * 3.1), near), stone = smoothstep(0.66, 0.82, soft2(p * 1.35 + 17.0)) * near;
          vec3 mud = mix(vec3(0.026, 0.018, 0.012), vec3(0.085, 0.055, 0.032), mid);
          mud = mix(mud, vec3(0.19, 0.13, 0.08), dry * (0.5 + 0.5 * big));
          mud = mix(mud, vec3(0.12, 0.1, 0.085), stone * 0.7) * (0.75 + grit * 0.55);
          mud = mix(mud, vec3(0.13, 0.04, 0.012), smoothstep(0.6, 0.75, cloud2(p * 0.17 + 40.0)) * 0.6);   // rust washed into the earth
          float across, track = track2(p, across), pool = pool2(p, dry);
          float tread = step(0.5, fract(p.y * 0.95 + across * 0.9)) * (1.0 - smoothstep(30.0, 70.0, length(vPlace - cameraPosition)));
          mud = mix(mud, mud * (0.5 + tread * 0.75), track);
          float wetRim = smoothstep(0.47, 0.525, cloud2(p * 0.075) * 0.75 + mid * 0.25) * (1.0 - dry);
          mud *= 1.0 - wetRim * 0.35;
          float crack = dry * (1.0 - smoothstep(0.01, 0.045, abs(cloud2(p * 0.42 + cloud2(p * 0.9)) - 0.5))) * near;
          vec3 result = mud * (1.0 - crack * 0.7);
          roughAt = mix(0.95, 0.5, wet * (0.4 + 0.6 * mid)); metalAt = 0.0;
          highAt = (mid * 0.16 + stone * 0.22 + grit * 0.09 * near - crack * 0.1 - track * (0.2 - tread * 0.12)) * (1.0 - pool);
          roughAt = mix(roughAt, 0.28, max(wetRim, track * 0.6) * wet);
          result = mix(result, result * 0.25 + vec3(0.004, 0.006, 0.01), pool);
          roughAt = mix(roughAt, 0.04, pool);
          // rain rings on the pools
          if (wet > 0.0) {
            vec2 cell = floor(p * 0.9), at = fract(p * 0.9) - 0.5;
            float age = fract(time * 1.4 + chance2(cell));
            highAt += wet * pool * sin((length(at) - age * 0.6) * 38.0) * exp(-pow((length(at) - age * 0.6) * 9.0, 2.0)) * (1.0 - age) * 0.04 * near;
          }
          shine = vec3(0.0);
          float channel = channel2(p) * canal;
          result = mix(result, vec3(0.003, 0.003, 0.004), channel);
          highAt *= 1.0 - channel;
          float lip = smoothstep(0.8, 0.2, min(abs(abs(p.x) - 10.3), abs(abs(p.x) - 34.4))) * canal;
          result = mix(result, vec3(0.16, 0.09, 0.05) * (0.6 + grit), lip);
          highAt += lip * 0.5;
          diffuseColor.rgb = result;
        }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughAt, 0.04, 1.0);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalAt;")
      .replace("#include <normal_fragment_maps>", "normal = tilt(-vViewPosition, normal, highAt);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += shine;");
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, 1, 1).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  return {mesh, uniforms};
}

// The water and the oil: one mirror laid over the earth, seen only where `pool2` says water lies or the channels run
export function buildMirror(shared, ground, size) {
  const mesh = new Reflector(new THREE.PlaneGeometry(300, 300), {textureWidth: size.x, textureHeight: size.y, multisample: 2, shader: {
    name: "scrapyard water",
    uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, time: {value: 0}, canal: {value: 0}, dry: {value: 0}, wet: {value: 1}},
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vAt; varying vec3 vPlace;
      void main() { vAt = textureMatrix * vec4(position, 1.0); vPlace = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time, canal, dry, wet; varying vec4 vAt; varying vec3 vPlace; ${NOISE2} ${WET}
      void main() {
        vec2 p = vPlace.xz;
        float oil = channel2(p) * canal, much = max(pool2(p, dry), oil);
        if (much < 0.01) discard;
        // the face of the water: a slow swell, and rings where rain falls
        vec2 lean = vec2(cloud2(p * 0.7 + time * 0.35) - 0.5, cloud2(p * 0.7 - time * 0.3 + 9.0) - 0.5) * mix(0.018, 0.026, oil);
        if (wet > 0.5) {
          vec2 cell = floor(p * 0.9), at = fract(p * 0.9) - 0.5;
          float age = fract(time * 1.3 + chance2(cell)), ring = length(at) - age * 0.55;
          lean += normalize(at + 0.001) * sin(ring * 40.0) * exp(-ring * ring * 90.0) * (1.0 - age) * 0.035;
        }
        vec4 spot = vAt;
        spot.xy += lean * spot.w;
        vec3 seen = texture2DProj(tDiffuse, spot).rgb;
        float flat_ = pow(1.0 - clamp(normalize(cameraPosition - vPlace).y, 0.0, 1.0), 2.0);
        vec3 c = vec3(0.004, 0.006, 0.011) + seen * mix(0.5, 0.95, flat_);
        if (oil > 0.0) {
          float swirl = cloud2(p * vec2(0.13, 0.055) + vec2(cloud2(p * 0.1 - time * 0.05), cloud2(p * 0.08 + time * 0.07)) * 2.8);
          vec3 sheen = 0.5 + 0.5 * cos(6.283 * (swirl * 3.4 + vec3(0.0, 0.34, 0.67)));
          float film = smoothstep(0.44, 0.56, swirl) * (1.0 - smoothstep(0.6, 0.74, swirl));
          c = mix(c, c * (0.55 + sheen * 0.75) + sheen * 0.022, film * oil);
        }
        gl_FragColor = vec4(c, smoothstep(0.0, 0.7, much));
      }`,
  }});
  Object.assign(mesh.material.uniforms, {time: shared.time, wet: shared.wet, canal: ground.uniforms.canal, dry: ground.uniforms.dry});
  mesh.material.transparent = true;
  mesh.material.depthWrite = false;
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.04;
  mesh.renderOrder = -5;
  return mesh;
}

// A hill of wrecks that the machine can stand on top of: pressed cars heaped in rings
export function buildHill(shared, random) {
  const material = buildMetalMaterial(shared, {own: 0, tone: 0.62});
  const group = new THREE.Group();
  const one = new THREE.Object3D();
  [PAINT.red, PAINT.teal, PAINT.yellow, PAINT.cream, PAINT.blue].forEach((paint, kind) => {
    const mesh = new THREE.InstancedMesh(join(pressedCar(kind + 11, paint)), material, 90);
    mesh.castShadow = mesh.receiveShadow = true;
    let used = 0, count = 0;
    for (let layer = 0; layer < 8; layer += 1) {
      const out = 31 - layer * 2.7, high = 0.6 + layer * 1.78;
      for (let ring = out; ring > (layer === 7 ? 0 : out - 7); ring -= 3.6) {
        const many = Math.max(1, Math.round(ring * 6.283 / 7));
        for (let n = 0; n < many; n += 1, count += 1) {
          if (count % 5 !== kind || used >= 90) continue;
          const turn = n / many * 6.283 + layer * 0.7;
          one.position.set(Math.cos(turn) * ring, high + (random() - 0.5) * 0.8, Math.sin(turn) * ring);
          one.rotation.set((random() - 0.5) * 0.35, -turn + Math.PI / 2 + (random() - 0.5) * 0.8, (random() - 0.5) * 0.35);
          one.scale.setScalar(0.85 + random() * 0.2);
          one.updateMatrix();
          mesh.setMatrixAt(used, one.matrix);
          used += 1;
        }
      }
    }
    mesh.count = used;
    group.add(mesh);
  });
  return group;
}

export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, middle: {value: new THREE.Color()}, low: {value: new THREE.Color()}, orb: {value: new THREE.Color()}, way: {value: V(0.3, 0.2, -1)}, time: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(760, 48, 32), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 look; void main() { look = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `uniform vec3 top, middle, low, orb, way; uniform float time; varying vec3 look; ${NOISE2}
      void main() {
        vec3 w = normalize(look);
        float h = max(w.y, 0.0);
        vec3 c = mix(low, middle, smoothstep(0.0, 0.2, h));
        c = mix(c, top, smoothstep(0.16, 0.7, h));
        vec2 at = w.xz / (h + 0.16);
        float cloud = cloud2(at * 1.3 + vec2(time * 0.03, 0.0) + cloud2(at * 2.6));
        c = mix(c, c * 0.45 + low * 0.25, smoothstep(0.4, 0.75, cloud) * (1.0 - smoothstep(0.5, 0.9, h)));
        c += middle * smoothstep(0.62, 0.85, cloud2(at * 2.1 - time * 0.02)) * 0.35;
        float near = max(dot(w, normalize(way)), 0.0);
        c += orb * (smoothstep(0.99962, 0.99978, near) * 0.45 + pow(near, 220.0) * 0.14 + pow(near, 8.0) * 0.14);
        float round = atan(w.x, w.z);
        float skyline = 0.022 + 0.03 * soft2(vec2(round * 14.0, 1.0)) + 0.018 * soft2(vec2(round * 47.0, 5.0)) + 0.06 * step(0.83, soft2(vec2(round * 30.0, 9.0))) * soft2(vec2(round * 90.0, 2.0));
        c = mix(c, low * 0.16, smoothstep(skyline + 0.002, skyline - 0.002, w.y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {mesh, uniforms};
}

export function buildRain(count, shared) {
  const spot = new Float32Array(count * 6), end = new Float32Array(count * 2), own = new Float32Array(count * 2);
  for (let n = 0; n < count; n += 1) {
    const at = [(hash(n) - 0.5) * 90, hash(n + 0.3) * 40, (hash(n + 0.6) - 0.5) * 90];
    spot.set([...at, ...at], n * 6);
    end.set([0, 1], n * 2);
    own.set([hash(n + 0.9), hash(n + 0.9)], n * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spot, 3));
  geometry.setAttribute("end", new THREE.BufferAttribute(end, 1));
  geometry.setAttribute("own", new THREE.BufferAttribute(own, 1));
  const uniforms = {time: shared.time, strength: {value: 1}, centre: {value: V()}};
  const lines = new THREE.LineSegments(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float time; uniform vec3 centre; attribute float end, own; varying float vFade;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - time * (34.0 + own * 16.0), 40.0);
        p.xz = mod(p.xz - centre.xz + 45.0, 90.0) - 45.0 + centre.xz;
        p += vec3(0.12, 1.0, 0.04) * end * (0.7 + own * 0.8);
        vec4 seen = viewMatrix * vec4(p, 1.0);
        vFade = smoothstep(2.0, 9.0, -seen.z) * (1.0 - end * 0.8);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: "uniform float strength; varying float vFade; void main() { gl_FragColor = vec4(vec3(0.5, 0.62, 0.9) * 0.5, vFade * strength); }",
  }));
  lines.frustumCulled = false;
  return {lines, uniforms};
}

// A sodium lamp on a crooked post. Returns the group and where its light is
export function buildLampPost(shared, at, lean) {
  const group = new THREE.Group();
  const metal = buildMetalMaterial(shared, {own: 0});
  const top = V(at[0] + lean * 1.4, 17, at[1]), head = V(top.x + lean * 3.6, 16.2, at[1]);
  group.add(meshOf([pipe([[at[0], 0, at[1]], [at[0] + lean * 0.3, 8, at[1]], top.toArray(), head.toArray()], 0.28, PAINT.dark, {flanges: false}),
                    turned([[0, 0.7], [0.5, 0.6], [1.1, 0.1], [1.3, -0.25], [1.1, -0.3], [0.9, 0]], PAINT.green, {at: head.toArray()}),
                    turned([[0, 0], [0.9, 0], [0.9, 0.5], [0.5, 0.9], [0, 0.9]], PAINT.iron, {kind: KIND.iron, at: [at[0], 0, at[1]]})], metal));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.6, 0.35)}));
  bulb.position.copy(head).add(V(0, -0.1, 0));
  group.add(bulb);
  return {group, bulb, light: head.clone().add(V(0, -0.8, 0))};
}

// Junk lying about: a few pieces, copied many times, never near the middle where the machine stands
export function buildJunk(shared, random) {
  const material = buildMetalMaterial(shared, {own: 0, tone: 0.42});
  const makers = [
    () => wheel(1.5, 1, PAINT.cream, 3),
    () => gear(1.7, 16, 0.4, PAINT.iron, {seed: 5}),
    () => scrap(3.4, 2.2, PAINT.red, 7),
    () => scrap(2.6, 3.1, PAINT.teal, 11),
    () => pipe([[-2.4, 0, 0], [-0.6, 0.2, 0.3], [0.6, 1.1, 0], [1.8, 1.2, -0.8]], 0.34, PAINT.iron, {seed: 13}),
    () => scrap(4.4, 1.6, PAINT.yellow, 17),
    () => [spring([-1, 0, 0], [1, 0.4, 0.2], 0.55, 0.13, PAINT.iron, 19)],
    () => [turned([[0, 0], [0.95, 0], [1.05, 0.12], [0.95, 0.24], [0.95, 1.1], [1.05, 1.22], [0.95, 1.34], [0.95, 2.3], [1.05, 2.42], [0.9, 2.5], [0, 2.45]], PAINT.blue, {seed: 23})],
  ];
  const group = new THREE.Group();
  const one = new THREE.Object3D();
  makers.forEach((make, kind) => {
    const mesh = new THREE.InstancedMesh(join(make()), material, 90);
    mesh.castShadow = mesh.receiveShadow = true;
    for (let n = 0; n < 90; n += 1) {
      let x, z;
      do {
        x = (random() - 0.5) * 170;
        z = -50 + random() * 120;
      } while (Math.hypot(x, z) < 19 || (z > 8 && Math.abs(x) < 20) || (x > 18 && x < 76 && Math.abs(z) < 11));
      const big = 0.5 + random() * random() * 1.7;
      one.position.set(x, (kind === 7 ? -0.2 : 0.25) * big, z);
      one.rotation.set((random() - 0.5) * (kind === 7 ? 0.3 : 1.6) - (kind === 0 || kind === 1 ? 1.57 : 0), random() * 6.28, (random() - 0.5) * 1.2);
      one.scale.setScalar(big);
      one.updateMatrix();
      mesh.setMatrixAt(n, one.matrix);
    }
    group.add(mesh);
  });
  // the heap the engine lies on: a mound of rubbish
  const heap = new THREE.InstancedMesh(join(scrap(3, 2.2, PAINT.iron, 29)), material, 150);
  // small scrap trodden into the earth all round: bolts, shards, cogs, bits of pipe
  [() => bolt([0, 0, 0], [0.3, 1, 0], 0.5), () => [gear(0.8, 10, 0.2, PAINT.iron, {seed: 31})], () => [plate([[-0.9, -0.3], [0.5, -0.6], [1.0, 0.2], [-0.2, 0.5]], 0.12, PAINT.red, {seed: 33, bevel: 0.03})],
   () => [plate([[-0.7, -0.5], [0.8, -0.2], [0.1, 0.7]], 0.1, PAINT.teal, {seed: 35, bevel: 0.02})], () => [rod([-0.9, 0, 0], [0.9, 0.1, 0], 0.16, PAINT.brass, {kind: KIND.brass, seed: 37})]].forEach((make, kind) => {
    const mesh = new THREE.InstancedMesh(join(make()), material, 420);
    mesh.receiveShadow = true;
    for (let n = 0; n < 420; n += 1) {
      const turn = random() * 6.283, out = 8 + random() ** 1.3 * 46;
      one.position.set(Math.cos(turn) * out, 0.05 + random() * 0.08, Math.sin(turn) * out);
      one.rotation.set((random() - 0.5) * 0.5 - (kind === 1 || kind === 2 || kind === 3 ? 1.57 : 0), random() * 6.283, random() * 6.283 * (kind === 0 || kind === 4 ? 0.05 : 1));
      one.scale.setScalar(0.22 + random() * random() * 0.55);
      one.updateMatrix();
      mesh.setMatrixAt(n, one.matrix);
    }
    group.add(mesh);
  });
  const mound = new THREE.ConeGeometry(11, 4.2, 40, 8);
  const spot = mound.attributes.position;
  for (let index = 0; index < spot.count; index += 1) {
    const bump = hash(Math.round(spot.getX(index) * 7) + Math.round(spot.getZ(index) * 13) * 31);
    spot.setXYZ(index, spot.getX(index) * (0.85 + bump * 0.3), spot.getY(index) + (bump - 0.5) * 0.9, spot.getZ(index) * (0.85 + bump * 0.3));
  }
  mound.computeVertexNormals();
  const hill = meshOf([part(mound, 0x241a14, {kind: KIND.rubber, at: [0, 1.6, 0]})], material);
  for (let n = 0; n < 150; n += 1) {
    const turn = random() * 6.28, out = Math.sqrt(random()) * 10.5;
    one.position.set(Math.cos(turn) * out, Math.max(0.15, 4.0 * (1 - out / 10.8)), Math.sin(turn) * out);
    one.rotation.set((random() - 0.5) * 1.6 - 1.2, random() * 6.28, (random() - 0.5) * 1.6);
    one.scale.setScalar(0.35 + random() * 0.7);
    one.updateMatrix();
    heap.setMatrixAt(n, one.matrix);
    heap.setColorAt(n, new THREE.Color().setHSL(random(), 0.4, 0.5 + random() * 0.5));
  }
  heap.castShadow = heap.receiveShadow = true;
  group.add(hill, heap);
  return group;
}

// The equalizer: 64 stacks of pressed cars at the end of the yard, each rising and sinking with its band, a lamp on top that lights at its peak
export function buildCarWall(shared) {
  const material = buildMetalMaterial(shared, {own: 0.55});
  const STACKS = 64, HIGH = 5, KINDS = 6;
  const paints = [PAINT.red, PAINT.teal, PAINT.yellow, PAINT.blue, PAINT.cream, PAINT.green];
  const group = new THREE.Group();
  const spots = Array.from({length: STACKS}, (_, n) => {
    const row = n % 2, place = n / (STACKS - 1) - 0.5;
    return {x: place * 196, z: -52 - row * 9 + Math.abs(place) ** 2 * 60, turn: -place * 0.9 + (hash(n) - 0.5) * 0.18};
  });
  const perKind = Math.ceil(STACKS * HIGH / KINDS);
  const meshes = paints.map((paint, kind) => {
    const mesh = new THREE.InstancedMesh(join(pressedCar(kind + 1, paint)), material, perKind);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.75, 12, 8), new THREE.MeshBasicMaterial(), STACKS);
  lamps.frustumCulled = false;
  group.add(lamps);
  const one = new THREE.Object3D(), colour = new THREE.Color();
  const update = (band, beat) => {
    const used = new Array(KINDS).fill(0);
    spots.forEach((spot, n) => {
      const level = band(n / (STACKS - 1));
      const rise = -4.5 + level * 13 + beat * 0.4;
      for (let floor = 0; floor < HIGH; floor += 1) {
        const kind = (n * 7 + floor * 3) % KINDS;
        one.position.set(spot.x + (hash(n * 9 + floor) - 0.5) * 0.9, rise + 1.1 + floor * 2.25, spot.z);
        one.rotation.set((hash(n + floor * 5) - 0.5) * 0.09, spot.turn + Math.PI / 2 + (hash(n * 3 + floor) - 0.5) * 0.16, (hash(n * 5 + floor) - 0.5) * 0.08);
        one.scale.setScalar(0.74);
        one.updateMatrix();
        meshes[kind].setMatrixAt(used[kind], one.matrix);
        used[kind] += 1;
      }
      one.position.set(spot.x, rise + HIGH * 2.25 + 0.6, spot.z + 0.6);
      one.rotation.set(0, 0, 0);
      one.scale.setScalar(0.7 + level * 0.8);
      one.updateMatrix();
      lamps.setMatrixAt(n, one.matrix);
      const glow = 0.12 + Math.max(0, level - 0.28) * 4.2;
      lamps.setColorAt(n, colour.setHSL(0.09 - n / STACKS * 0.1 + (n > 42 ? 0.55 : 0), 0.95, 0.5).multiplyScalar(glow));
    });
    meshes.forEach((mesh, kind) => { mesh.count = used[kind]; mesh.instanceMatrix.needsUpdate = true; });
    lamps.instanceMatrix.needsUpdate = true;
    lamps.instanceColor.needsUpdate = true;
  };
  return {group, update, spots};
}

// The hall of the press: riveted columns, trusses overhead, furnace mouths behind bars
export function buildHall(shared) {
  const group = new THREE.Group();
  const material = buildMetalMaterial(shared, {own: 0});
  const shapes = [];
  for (const side of [-1, 1]) {
    for (let n = 0; n < 6; n += 1) {
      const x = side * (34 + (n % 2) * 3), z = -46 + n * 19;
      for (const face of [-1, 1]) shapes.push(plate([[-1.6, 0], [1.6, 0], [1.6, 40], [-1.6, 40]], 0.5, PAINT.dark, {at: [x, 0, z + face * 1.3], seed: n, holes: [5, 12, 19, 26, 33].map((y) => [0, y, 0.9])}));
      shapes.push(plate([[-1.3, 0], [1.3, 0], [1.3, 40], [-1.3, 40]], 0.4, PAINT.iron, {at: [x, 0, z], turn: [0, Math.PI / 2, 0], kind: KIND.iron, seed: n + 2}));
      for (let y = 2; y < 40; y += 3) for (const face of [-1, 1]) shapes.push(bolt([x - 1.1, y, z + face * 1.55], [0, 0, face], 0.22), bolt([x + 1.1, y, z + face * 1.55], [0, 0, face], 0.22));
    }
  }
  for (let n = 0; n < 6; n += 1) {
    const z = -46 + n * 19;
    shapes.push(rod([-36, 38, z], [36, 38, z], 0.55, PAINT.red, {seed: n}), rod([-36, 34, z], [36, 34, z], 0.45, PAINT.dark, {seed: n}));
    for (let x = -32; x <= 28; x += 8) shapes.push(rod([x, 34, z], [x + 4, 38, z], 0.3, PAINT.dark, {seed: x}), rod([x + 4, 38, z], [x + 8, 34, z], 0.3, PAINT.dark, {seed: x}));
  }
  group.add(meshOf(shapes, material, {cast: false}));
  const fire = {time: shared.time, beat: shared.beat};
  const flame = new THREE.ShaderMaterial({
    uniforms: fire,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time, beat; varying vec2 vUv; ${NOISE2}
      void main() {
        float f = cloud2(vec2(vUv.x * 7.0, vUv.y * 5.0 - time * 1.7) + cloud2(vUv * 9.0 + time * 0.4));
        float heat = smoothstep(0.75, 0.0, vUv.y) * (0.5 + f) + f * 0.3;
        vec3 c = mix(vec3(0.06, 0.004, 0.0), vec3(1.1, 0.2, 0.01), smoothstep(0.3, 0.8, heat));
        c = mix(c, vec3(1.7, 0.85, 0.2), smoothstep(0.85, 1.15, heat));
        gl_FragColor = vec4(c * (0.8 + beat * 0.5), 1.0);
      }`,
  });
  const bars = [];
  for (const x of [-24, 0, 24]) {
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(6.5, 40, 0, Math.PI), flame);
    mouth.position.set(x, 13, -70);
    mouth.scale.setScalar(1.3);
    group.add(mouth);
    for (let n = -7; n <= 7; n += 2.8) bars.push(rod([x + n, 13, -69.4], [x + n, 13 + Math.sqrt(71 - n * n), -69.4], 0.3, PAINT.dark));
    const rim = [];
    for (let n = 0; n <= 14; n += 1) rim.push([x + Math.cos(n / 14 * Math.PI) * 9, 13 + Math.sin(n / 14 * Math.PI) * 9, -69.5]);
    bars.push(pipe(rim, 0.7, PAINT.iron, {flanges: false, kind: KIND.iron}), rod([x - 9.6, 13, -69.2], [x + 9.6, 13, -69.2], 0.7, PAINT.dark));
    for (let n = 0; n <= 10; n += 1) bars.push(bolt([x + Math.cos(n / 10 * Math.PI) * 9, 13 + Math.sin(n / 10 * Math.PI) * 9, -68.8], [0, 0, 1], 0.45));
  }
  group.add(meshOf(bars, material, {cast: false}));
  return group;
}

// A dry field of old signs: enamel arrows, rounds, stars and boards on single posts, all leaning
export function buildSigns(shared, random) {
  const material = buildMetalMaterial(shared, {own: 0});
  const ring = (count, outer, inner) => Array.from({length: count}, (_, n) => {
    const turn = n / count * Math.PI * 2, far = n % 2 ? inner : outer;
    return [Math.cos(turn) * far, Math.sin(turn) * far];
  });
  const faces = [
    () => [plate(ring(24, 2.6, 2.6), 0.2, PAINT.red), plate(ring(24, 1.7, 1.7), 0.24, PAINT.cream), bolt([0, 0, 0.14], [0, 0, 1], 0.3)],
    () => [plate([[-3.4, -0.9], [1.4, -0.9], [1.4, -1.9], [3.8, 0], [1.4, 1.9], [1.4, 0.9], [-3.4, 0.9]], 0.2, PAINT.yellow), plate([[-2.8, -0.35], [1.6, -0.35], [1.6, 0.35], [-2.8, 0.35]], 0.25, PAINT.blue)],
    () => [plate(ring(16, 2.9, 1.3), 0.2, PAINT.teal), plate(ring(20, 0.9, 0.9), 0.26, PAINT.orange)],
    () => [...scrap(5.2, 2.6, PAINT.cream, 41), gear(0.9, 12, 0.3, PAINT.red, {at: [0, 0, 0.25]})],
  ];
  const group = new THREE.Group();
  const one = new THREE.Object3D();
  faces.forEach((face, kind) => {
    const board = face().flat();
    for (const shape of board) shape.translate(0, 6.4, 0);
    const mesh = new THREE.InstancedMesh(join([board, rod([0, 0, -0.2], [0, 5.6, -0.2], 0.2, PAINT.iron, {kind: KIND.iron, seed: kind})]), material, 16);
    mesh.castShadow = mesh.receiveShadow = true;
    for (let n = 0; n < 16; n += 1) {
      const side = random() < 0.5 ? -1 : 1;
      one.position.set(side * (19 + random() * 56), -0.3, -44 + random() * 90);
      one.rotation.set((random() - 0.5) * 0.25, -side * random() * 0.8, (random() - 0.5) * 0.4);
      one.scale.setScalar(0.7 + random() * 0.9);
      one.updateMatrix();
      mesh.setMatrixAt(n, one.matrix);
    }
    group.add(mesh);
  });
  return group;
}

// The great press: two posts of laced steel, a crosshead, a ram on polished shafts, and the plate it forces down, which can bend
export function buildPress(shared) {
  const group = new THREE.Group();
  const material = buildMetalMaterial(shared, {own: 0.3});
  const frame = [];
  for (const side of [-1, 1]) {
    for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) frame.push(rod([side * 16 + dx, 0, dz], [side * 16 + dx, 34, dz], 0.5, PAINT.yellow, {seed: side}));
    for (let y = 0; y < 32; y += 4) for (const face of [-1.3, 1.3]) frame.push(rod([side * 16 - 1.3, y, face], [side * 16 + 1.3, y + 4, face], 0.2, PAINT.dark), rod([side * 16 + 1.3, y, face], [side * 16 - 1.3, y + 4, face], 0.2, PAINT.dark));
    frame.push(plate([[-3, 0], [3, 0], [2.2, 1.4], [-2.2, 1.4]], 6, PAINT.dark, {at: [side * 16, 0, 0], bevel: 0.2}));
  }
  frame.push(plate([[-19, 33], [19, 33], [19, 37], [14, 39], [-14, 39], [-19, 37]], 6, PAINT.yellow, {bevel: 0.35, seed: 3, holes: [-12, -6, 0, 6, 12].map((x) => [x, 35.6, 1.3])}));
  for (let x = -17; x <= 17; x += 2) frame.push(bolt([x, 33.9, 3.2], [0, 0, 1], 0.4));
  group.add(meshOf(frame, material));
  const ram = new THREE.Group();
  const head = [plate([[-13, 0], [13, 0], [11, 3], [-11, 3]], 11, PAINT.red, {bevel: 0.4, seed: 5})];
  for (let x = -10; x <= 10; x += 4) head.push(plate([[-0.35, 1], [0.35, 1], [0.35, 4.4], [-0.35, 4.4]], 11.4, PAINT.dark, {at: [x, 0, 0]}));
  for (let x = -11; x <= 11; x += 2.2) head.push(bolt([x, 0.9, 5.6], [0, 0, 1], 0.42));
  for (const x of [-7, 0, 7]) head.push(turned([[1.1, 0], [1.1, 24]], PAINT.iron, {kind: KIND.iron, at: [x, 3, 0]}));
  ram.add(meshOf(head, material));
  group.add(ram);
  // the plate under it, thick and ribbed, fine enough to bow; it is made of two halves whose ragged edges fit, so that it can tear
  const slab = new THREE.Group();
  const jag = (z) => (hash(Math.round(z * 2) + 40) - 0.5) * 2.1;
  const halves = [-1, 1].map((hand) => {
    const box = new THREE.BoxGeometry(10, 1.1, 12, 24, 1, 16);
    const spot = box.attributes.position;
    for (let index = 0; index < spot.count; index += 1) {
      const x = spot.getX(index), inner = -hand * 5;
      if (Math.abs(x - inner) < 0.3) spot.setXYZ(index, x + jag(spot.getZ(index)), spot.getY(index) * (0.55 + hash(index) * 0.4), spot.getZ(index));
    }
    box.computeVertexNormals();
    const shapes = [part(box, PAINT.iron, {kind: KIND.iron, at: [hand * 5, 0, 0], seed: 9 + hand})];
    for (let x = 2.25; x <= 9; x += 2.25) for (const z of [-5, 5]) shapes.push(bolt([hand * x, 0.55, z], [0, 1, 0], 0.42, {seed: 9}));
    for (const z of [-2.4, 2.4]) shapes.push(part(new THREE.BoxGeometry(8.2, 0.4, 0.7, 24, 1, 1), PAINT.yellow, {at: [hand * 5.4, 0.75, z], seed: 9}));
    // torn metal curls up along the rent
    for (let z = -5; z <= 5; z += 1.7) shapes.push(plate([[-0.35, 0], [0.35, 0], [hand * 0.1, 0.7 + hash(z + 7) * 0.8]], 0.14, PAINT.dark, {at: [jag(z) + hand * 0.4, 0.4, z], turn: [0, Math.PI / 2, 0], seed: 9}));
    const mesh = meshOf(shapes, material);
    mesh.frustumCulled = false;
    slab.add(mesh);
    return {mesh, base: mesh.geometry.attributes.position.array.slice()};
  });
  const bend = (much) => {
    for (const {mesh, base} of halves) {
      const spot = mesh.geometry.attributes.position;
      for (let index = 0; index < spot.count; index += 1) {
        const x = base[index * 3], z = base[index * 3 + 2];
        spot.array[index * 3 + 1] = base[index * 3 + 1] + much * (3.4 * Math.exp(-x * x / 22) - 0.12 * Math.abs(x) - z * z * 0.02);
      }
      spot.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  };
  return {group, ram, slab, halves, bend, material};
}

// The magnet: a drum as large as a house with its coil showing, hung on three chains
export function buildMagnet(shared) {
  const material = buildMetalMaterial(shared, {own: 0.4});
  const shapes = [turned([[0, 0], [7.6, 0], [9, 0.5], [9.2, 2.6], [8.2, 3.2], [7.6, 4.4], [4.4, 5], [2, 5.2], [1.6, 6.2], [0, 6.3]], PAINT.orange, {sides: 56, seed: 2}),
                  turned([[5.2, -0.16], [8, -0.16], [8, 0.05], [5.2, 0.05]], PAINT.dark, {sides: 56}), turned([[0, -0.2], [3.2, -0.2], [3.2, 0.05], [0, 0.05]], PAINT.iron, {sides: 40, kind: KIND.iron})];
  for (let n = 0; n < 28; n += 1) {
    const turn = n / 28 * 6.283;
    shapes.push(bolt([Math.cos(turn) * 9.15, 1.6, Math.sin(turn) * 9.15], [Math.cos(turn), 0, Math.sin(turn)], 0.42));
    shapes.push(turned([[0.55, -0.25], [0.85, -0.25], [0.85, 0.25], [0.55, 0.25]], PAINT.brass, {sides: 12, kind: KIND.brass, at: [Math.cos(turn) * 6.6, -0.2, Math.sin(turn) * 6.6], turn: [0, -turn, Math.PI / 2]}));
  }
  for (let chain = 0; chain < 3; chain += 1) {
    const turn = chain / 3 * 6.283, foot = V(Math.cos(turn) * 6.4, 4.2, Math.sin(turn) * 6.4), top = V(0, 17, 0);
    for (let n = 0; n < 15; n += 1) {
      const at = foot.clone().lerp(top, n / 15);
      shapes.push(part(new THREE.TorusGeometry(0.62, 0.17, 8, 16).scale(1, 1.5, 1), PAINT.iron, {kind: KIND.iron, at: at.toArray(), turn: [0, turn + (n % 2) * 1.57, 0]}));
    }
  }
  const group = new THREE.Group();
  group.add(meshOf(shapes, material));
  const rings = new THREE.Group();
  for (const [radius, deep] of [[9.8, -0.4], [7.4, -2.2], [4.8, -4]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.16, 8, 90).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(0.5, 1.4, 2.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    ring.position.y = deep;
    rings.add(ring);
  }
  group.add(rings);
  return {group, rings};
}

// The ramp of pressed cars and the sign over the gate, which the machine bursts through: its pieces fly and stay where they fall
export function buildRamp(shared, random) {
  const material = buildMetalMaterial(shared, {own: 0.4});
  const group = new THREE.Group();
  const paints = [PAINT.red, PAINT.teal, PAINT.yellow, PAINT.blue];
  paints.forEach((paint, kind) => {
    const mesh = new THREE.InstancedMesh(join(pressedCar(kind + 3, paint)), material, 24);
    mesh.castShadow = mesh.receiveShadow = true;
    const one = new THREE.Object3D();
    let used = 0;
    for (let step = 0; step < 8; step += 1) {
      const x = 24 + step * 4, top = (step + 1) * 1.6;
      for (let floor = 0, y = top - 0.9; y > -1; floor += 1, y -= 1.9) {
        for (const z of [-4.2, 4.2]) {
          if ((step * 3 + floor + (z > 0 ? 1 : 0)) % 4 !== kind || used >= 24) continue;
          one.position.set(x, y, z);
          one.rotation.set((random() - 0.5) * 0.1, Math.PI / 2 + (random() - 0.5) * 0.14, 0);
          one.scale.set(0.92, 0.92, 1.0);
          one.updateMatrix();
          mesh.setMatrixAt(used, one.matrix);
          used += 1;
        }
      }
    }
    mesh.count = used;
    group.add(mesh);
  });
  const posts = [];
  for (const z of [-12, 12]) {
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) posts.push(rod([62 + dx, 0, z + dz], [62 + dx * 0.5, 30, z + dz * 0.5], 0.36, PAINT.green, {seed: z}));
    for (let y = 0; y < 28; y += 4) posts.push(rod([61, y, z - 1], [63, y + 4, z - 0.9], 0.18, PAINT.dark), rod([63, y, z + 1], [61, y + 4, z + 0.9], 0.18, PAINT.dark));
    posts.push(turned([[0, 0], [1.6, 0.3], [1.1, 1.1], [0, 1.4]], PAINT.brass, {kind: KIND.brass, at: [62, 30, z]}));
  }
  group.add(meshOf(posts, material));
  // the way up: two edges of yellow and black boards with lamps along them, so the slope is read from far off
  const boards = [];
  const bulb = new THREE.SphereGeometry(0.42, 12, 8), hot = new THREE.MeshBasicMaterial({color: new THREE.Color(1.5, 0.62, 0.08)});
  const slope = Math.atan(0.4);
  for (let n = 0; n < 26; n += 1) {
    const x = 21 + n * 1.34, y = (x - 20) * 0.4 + 0.15;
    for (const z of [-9.4, 9.4]) {
      boards.push(part(new THREE.BoxGeometry(1.45, 0.85, 0.45), n % 2 ? PAINT.yellow : PAINT.dark, {at: [x, y, z], turn: [0, 0, slope], seed: n}));
      if (n % 3 === 0) {
        const lamp = new THREE.Mesh(bulb, hot);
        lamp.position.set(x, y + 0.85, z);
        group.add(lamp);
      }
      if (n % 5 === 0) boards.push(rod([x, 0, z], [x, y - 0.3, z], 0.28, PAINT.iron, {kind: KIND.iron}));
    }
    boards.push(part(new THREE.BoxGeometry(1.25, 0.2, 18.6), n % 2 ? PAINT.iron : PAINT.dark, {kind: KIND.iron, at: [x, y - 0.4, 0], turn: [0, 0, slope], seed: n}));
  }
  group.add(meshOf(boards, material));
  // the sign: an arch of enamel plates with a great cog in it, in pieces that hang together until they are struck
  const pieces = Array.from({length: 18}, (_, n) => {
    const column = n % 6, row = Math.floor(n / 6);
    const z = -9.4 + column * 3.76, y = 17 + row * 3.4 + Math.sin((column + 0.5) / 6 * Math.PI) * 2.6;
    const shapes = scrap(3.7, 3.35, [PAINT.cream, PAINT.red, PAINT.cream][row], n + 50).flat(Infinity);
    for (const shape of shapes) shape.rotateY(-Math.PI / 2);
    if (n === 8 || n === 9) shapes.push(gear(1.5, 14, 0.3, PAINT.yellow, {at: [-0.4, 0, n === 8 ? 1.2 : -1.2], turn: [0, -Math.PI / 2, 0]}));
    const mesh = meshOf(shapes, material);
    for (const [dy, dz] of row === 1 ? [] : [[row ? 1.5 : -1.5, -1], [row ? 1.5 : -1.5, 1]]) {
      const lamp = new THREE.Mesh(bulb, new THREE.MeshBasicMaterial({color: new THREE.Color((n + (dz > 0 ? 1 : 0)) % 2 ? 0x40d0ff : 0xffb020).multiplyScalar(1.5)}));
      lamp.position.set(-0.4, dy, dz);
      mesh.add(lamp);
    }
    mesh.position.set(62, y, z);
    group.add(mesh);
    return {mesh, home: V(62, y, z), speed: V(12 + random() * 16, 2 + random() * 10, z * (0.8 + random())), spin: V(random() * 6 - 3, random() * 6 - 3, random() * 6 - 3)};
  });
  // `age`: seconds since the machine went through, below zero while the sign still hangs
  const breakSign = (age) => {
    for (const piece of pieces) {
      const {mesh, home, speed, spin} = piece;
      if (age < 0) { mesh.position.copy(home); mesh.rotation.set(0, 0, 0); continue; }
      const fall = (speed.y + Math.sqrt(speed.y * speed.y + 2 * 24 * (home.y - 0.6))) / 24;
      const gone = Math.min(age, fall);
      mesh.position.set(home.x + speed.x * gone, Math.max(0.6, home.y + speed.y * gone - 12 * gone * gone), home.z + speed.z * gone * 0.5);
      mesh.rotation.set(spin.x * gone, spin.y * gone, spin.z * gone);
      if (age >= fall) mesh.rotation.set(-Math.PI / 2 + spin.x * 0.05, 0, spin.z);
    }
  };
  return {group, breakSign};
}
