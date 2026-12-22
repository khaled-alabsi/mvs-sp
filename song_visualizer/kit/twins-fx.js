// What flies and flows in the song "War Inside": soft clouds of spray and smoke, drifting ice and embers, lightning, the thread between the two
// hearts, the walls of light that a strike sends out, falling feathers, and the wave of both worlds that is as high as a mountain.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {NOISE, readEdge} from "./twins-world.js";
import {clamp, mix} from "./song.js";

// Soft shapes torn by noise, always turned to the camera. `set(number, spot, size, colour, alpha, seed)`, then `finish(used)`
export function buildClouds(most, {isLit = false, order = 3} = {}) {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const attribute = (name, size) => {
    const list = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size);
    geometry.setAttribute(name, list);
    return list;
  };
  const middle = attribute("aMiddle", 3);
  const colour = attribute("aColour", 3);
  const look = attribute("aLook", 4);                    // size, alpha, seed, how long it is stretched upwards
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: isLit ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: {uTime: {value: 0}},
    vertexShader: `attribute vec3 aMiddle, aColour; attribute vec4 aLook; varying vec3 vColour; varying vec3 vLook; varying vec2 vAt; varying float vNear;
      void main() {
        vColour = aColour; vLook = aLook.yzw; vAt = position.xy;
        vec4 seen = viewMatrix * vec4(aMiddle, 1.0);
        vNear = smoothstep(2.0, 2.0 + aLook.x * 1.2, -seen.z);
        seen.xy += position.xy * aLook.x * vec2(1.0, aLook.w);
        gl_Position = aLook.y > 0.0 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform float uTime; varying vec3 vColour; varying vec3 vLook; varying vec2 vAt; varying float vNear; ${NOISE}
      void main() {
        vec2 p = vAt * 2.1 + vLook.y * 37.0;
        p += (vec2(fbm2(p * 0.8 + uTime * 0.35), fbm2(p * 0.8 - uTime * 0.3 + 5.0)) - 0.5) * 1.9;
        float cloud = fbm2(p * 1.25);
        float body = smoothstep(1.0, 0.15, length(vAt) + (0.5 - cloud) * 1.25) * smoothstep(1.0, 0.72, length(vAt));
        float alpha = body * (0.35 + cloud * 0.9) * vLook.x * vNear;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vColour * (0.7 + cloud * 0.65 + max(vAt.y, 0.0) * 0.25), ${isLit ? "alpha" : "clamp(alpha, 0.0, 1.0)"});
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  let used = 0;
  mesh.start = (t) => {
    used = 0;
    material.uniforms.uTime.value = t;
  };
  mesh.add = (x, y, z, size, rgb, alpha, seed, tall = 1) => {
    if (used >= most || alpha <= 0.003 || size <= 0) return;
    middle.setXYZ(used, x, y, z);
    colour.setXYZ(used, rgb[0], rgb[1], rgb[2]);
    look.setXYZW(used, size, alpha, seed, tall);
    used += 1;
  };
  mesh.finish = () => {
    mesh.count = used;
    middle.needsUpdate = colour.needsUpdate = look.needsUpdate = true;
  };

  return mesh;
}

// Ice that glitters on the cold side and embers that climb on the hot side, everywhere and always
export function buildMotes(count, random) {
  const position = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    position.set([(random() - 0.5) * 120, random() * 46, 45 - random() * 130], index * 3);
    seed[index] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uTime: {value: 0}, uEdge: {value: 0}, uBeat: {value: 0}, uScale: {value: 1}},
    vertexShader: `attribute float aSeed; uniform float uTime, uEdge, uBeat, uScale; varying vec3 vColour; varying float vShine;
      void main() {
        float warm = step(uEdge, position.x);
        vec3 place = position;
        place.y = mod(position.y + uTime * mix(-1.1, 2.4, warm) * (0.5 + aSeed), 46.0);
        place.x += sin(uTime * (0.5 + aSeed) + aSeed * 40.0) * 1.4;
        place.z += cos(uTime * 0.4 + aSeed * 17.0) * 1.1;
        vec4 seen = viewMatrix * vec4(place, 1.0);
        vColour = mix(vec3(0.35, 0.6, 1.1), vec3(2.0, 0.55, 0.07), warm);
        vShine = (0.45 + 0.55 * sin(uTime * (3.0 + aSeed * 5.0) + aSeed * 90.0)) * smoothstep(0.0, 4.0, place.y) * smoothstep(46.0, 34.0, place.y) * (1.0 + uBeat);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(uScale * (60.0 + aSeed * 130.0) * (1.0 + uBeat * 0.5) / -seen.z, 1.0, 14.0);
      }`,
    fragmentShader: `varying vec3 vColour; varying float vShine;
      void main() { float away = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vColour * vShine * smoothstep(1.0, 0.0, away), 1.0); }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.show = (t, edgeX, beat, scale) => {
    material.uniforms.uTime.value = t;
    material.uniforms.uEdge.value = edgeX;
    material.uniforms.uBeat.value = beat;
    material.uniforms.uScale.value = scale;
  };

  return points;
}

// Bolts as ribbons turned to the camera. `strike(number, from, to, {seed, wide, jag, rgb})` lays bolt `number`, `finish` hides the rest
export function buildBolts(most, steps = 28) {
  const position = new THREE.BufferAttribute(new Float32Array(most * steps * 2 * 3), 3);
  const colour = new THREE.BufferAttribute(new Float32Array(most * steps * 2 * 3), 3);
  const across = new Float32Array(most * steps * 2);
  const index = [];
  for (let bolt = 0; bolt < most; bolt += 1) {
    for (let step = 0; step < steps; step += 1) {
      const first = (bolt * steps + step) * 2;
      across[first] = -1;
      across[first + 1] = 1;
      if (step < steps - 1) index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", position);
  geometry.setAttribute("aColour", colour);
  geometry.setAttribute("aAcross", new THREE.BufferAttribute(across, 1));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "attribute vec3 aColour; attribute float aAcross; varying vec3 vColour; varying float vAcross; void main() { vColour = aColour; vAcross = aAcross; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vColour; varying float vAcross;
      void main() { float away = abs(vAcross); float core = smoothstep(0.24, 0.04, away); float glow = pow(max(1.0 - away, 0.0), 2.4);
        gl_FragColor = vec4(vColour * glow * 0.8 + mix(vColour, vec3(2.2), 0.75) * core, 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  let used = 0;
  const spotList = Array.from({length: steps}, () => new THREE.Vector3());
  const way = new THREE.Vector3();
  const side = new THREE.Vector3();
  const seen = new THREE.Vector3();
  mesh.start = () => { used = 0; };
  mesh.strike = (camera, from, to, {seed, wide = 0.2, jag = 1, rgb = [0.6, 0.9, 2.0], arc = 0}) => {
    if (used >= most) return;
    const chance = (number) => {
      const value = Math.sin(seed * 127.1 + number * 311.7) * 43758.5453;
      return value - Math.floor(value) - 0.5;
    };
    // midpoint displacement by a sum of kinked waves: the same ends every time
    for (let step = 0; step < steps; step += 1) {
      const share = step / (steps - 1);
      const spot = spotList[step].lerpVectors(from, to, share);
      spot.y += Math.sin(share * Math.PI) * arc;
      const hold = Math.min(1, Math.min(share, 1 - share) * 8);
      for (const [every, much] of [[7, 1], [3, 0.5], [1, 0.22]]) {
        const low = Math.floor(step / every);
        const at = step / every - low;
        spot.x += mix(chance(low + every * 50), chance(low + 1 + every * 50), at) * jag * much * hold * 2;
        spot.y += mix(chance(low + every * 90), chance(low + 1 + every * 90), at) * jag * much * hold * 1.2;
        spot.z += mix(chance(low + every * 130), chance(low + 1 + every * 130), at) * jag * much * hold * 2;
      }
    }
    for (let step = 0; step < steps; step += 1) {
      way.subVectors(spotList[Math.min(steps - 1, step + 1)], spotList[Math.max(0, step - 1)]);
      seen.subVectors(camera.position, spotList[step]);
      side.crossVectors(way, seen).normalize().multiplyScalar(wide * (1 - 0.6 * Math.abs(step / (steps - 1) - 0.5)));
      const first = (used * steps + step) * 2;
      position.setXYZ(first, spotList[step].x - side.x, spotList[step].y - side.y, spotList[step].z - side.z);
      position.setXYZ(first + 1, spotList[step].x + side.x, spotList[step].y + side.y, spotList[step].z + side.z);
      colour.setXYZ(first, ...rgb);
      colour.setXYZ(first + 1, ...rgb);
    }
    used += 1;
  };
  mesh.finish = () => {
    geometry.setDrawRange(0, used * (steps - 1) * 6);
    position.needsUpdate = colour.needsUpdate = true;
  };

  return mesh;
}

// The wall of light and fire that a strike sends out: a low open ring that grows
export function buildShell(most = 4) {
  const group = new THREE.Group();
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0);
  const list = Array.from({length: most}, () => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {uAge: {value: 0}, uPower: {value: 0}, uEdge: {value: 0}, uSeed: {value: 0}},
      vertexShader: "varying vec3 spot; varying float up; void main() { up = position.y; spot = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0); }",
      fragmentShader: `uniform float uAge, uPower, uEdge, uSeed; varying vec3 spot; varying float up; ${NOISE}
        void main() {
          float tongue = fbm2(vec2(atan(spot.z, spot.x - uEdge) * 14.0 + uSeed, up * 2.0 - uAge * 9.0));
          float shape = pow(max(1.0 - up / (0.35 + tongue * 0.9), 0.0), 1.6) * (0.25 + 1.3 * smoothstep(0.3, 0.75, tongue));
          vec3 colour = spot.x < uEdge ? vec3(0.08, 0.3, 0.8) : vec3(2.0, 0.55, 0.06);
          gl_FragColor = vec4(colour * shape * uPower * smoothstep(8.0, 30.0, distance(spot, cameraPosition)), 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  });
  group.show = (waveList, edgeX) => {
    list.forEach((mesh, number) => {
      const wave = waveList[number];
      mesh.visible = Boolean(wave);
      if (!wave) return;
      const reach = 3 + wave.age * 40;
      mesh.position.set(wave.x, wave.y ?? 0, wave.z);
      mesh.scale.set(reach, (3.5 + wave.power * 4) * (1 - wave.age * 0.6), reach);
      mesh.material.uniforms.uAge.value = wave.age;
      mesh.material.uniforms.uPower.value = wave.power * Math.exp(-wave.age * 3.2) * 0.5;
      mesh.material.uniforms.uEdge.value = edgeX;
      mesh.material.uniforms.uSeed.value = wave.seed * 30;
    });
  };

  return group;
}

// Feathers that fall slowly, white and blue on one side, black with a glowing rim on the other
export function buildFalling(count, random) {
  const outline = new THREE.Shape();
  // a quill at one end, and barbs with splits in them
  [[-1.25, 0], [-0.75, 0.05], [-0.62, 0.2], [-0.25, 0.27], [-0.2, 0.19], [0.05, 0.27], [0.55, 0.19], [1.05, 0.02], [0.62, -0.11], [0.36, -0.19], [0.32, -0.1], [0.02, -0.26], [-0.42, -0.24], [-0.46, -0.14], [-0.68, -0.15], [-0.78, -0.04]]
    .forEach(([x, y], number) => (number ? outline.lineTo(x, y) : outline.moveTo(x, y)));
  const geometry = new THREE.ShapeGeometry(outline, 1);
  const spotList = geometry.attributes.position;
  for (let index = 0; index < spotList.count; index += 1) spotList.setZ(index, spotList.getX(index) ** 2 * 0.25 - Math.abs(spotList.getY(index)) * 0.3);
  geometry.computeVertexNormals();
  const material = [new THREE.MeshStandardMaterial({color: 0xe4f2ff, roughness: 0.3, metalness: 0.3, side: THREE.DoubleSide, emissive: 0x3f7fc0, emissiveIntensity: 0.6}),
                    new THREE.MeshStandardMaterial({color: 0x1c1210, roughness: 0.7, side: THREE.DoubleSide, emissive: 0xb03a04, emissiveIntensity: 0.55})];
  const group = new THREE.Group();
  const list = material.map((skin, side) => {
    const mesh = new THREE.InstancedMesh(geometry, skin, count);
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, side, pieceList: Array.from({length: count}, () => ({x: random() ** 1.3 * 26 + 0.5, y: random() * 30, z: 22 - random() * 50, size: 0.3 + random() * 0.65, seed: random() * 30}))};
  });
  const place = new THREE.Object3D();
  group.show = (t, edgeX, amount, eye) => {
    group.visible = amount > 0.01;
    if (!group.visible) return;
    for (const {mesh, side, pieceList} of list) {
      pieceList.forEach((piece, number) => {
        const y = 30 - ((t * (1.1 + (piece.seed % 1)) + piece.y) % 30);
        place.position.set(edgeX + (side ? 1 : -1) * (piece.x + Math.sin(t * 0.9 + piece.seed) * 1.6), y, piece.z + Math.cos(t * 0.7 + piece.seed) * 0.8);
        place.rotation.set(Math.sin(t * 1.6 + piece.seed) * 0.9 - 0.3, t * 0.5 + piece.seed, Math.sin(t * 1.2 + piece.seed * 2) * 0.7);
        // one that comes close to the lens shrinks away, it never stands as a great shape before the picture
        place.scale.setScalar(piece.size * amount * clamp((place.position.distanceTo(eye) - 9) / 10) + 0.0001);
        place.updateMatrix();
        mesh.setMatrixAt(number, place.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  return group;
}

// ---- The wave of both worlds ----

// The side view of the wave, from the foot in front, up the hollow face, out to the lip, over the crest and down its back: [z, height 0 to 1]
const PROFILE = [[26, 0], [16, 0.04], [8, 0.2], [3, 0.46], [1.2, 0.68], [2.6, 0.82], [6.8, 0.83], [11, 0.68], [11.2, 0.52], [11.9, 0.7], [9.8, 0.89], [6.2, 1.0], [1.5, 1.04], [-4, 1.0], [-11, 0.78], [-22, 0.36], [-40, 0]];
const WAVE_WIDE = 220;

export function buildWave(uniforms) {
  const curve = new THREE.CatmullRomCurve3(PROFILE.map(([z, y]) => new THREE.Vector3(z, y * 16, 0)), false, "centripetal");
  const along = 520;
  const across = 170;
  const outline = curve.getSpacedPoints(across);
  const position = [];
  const share = [];
  const next = [];
  const index = [];
  for (let i = 0; i <= along; i += 1) {
    for (let j = 0; j <= across; j += 1) {
      position.push((i / along - 0.5) * WAVE_WIDE, outline[j].y / 16, outline[j].x);
      share.push(j / across);
      const after = outline[Math.min(across, j + 1)];
      next.push(after.y / 16 - outline[j].y / 16 || -0.001, after.x - outline[j].x || -0.01);
      if (i < along && j < across) {
        const first = i * (across + 1) + j;
        index.push(first, first + across + 1, first + 1, first + 1, first + across + 1, first + across + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aShare", new THREE.Float32BufferAttribute(share, 1));
  geometry.setAttribute("aNext", new THREE.Float32BufferAttribute(next, 2));
  geometry.setIndex(index);
  // the share of the way along the side view at which the lip ends
  const tip = outline.reduce((best, spot, number) => (spot.y > 0.6 * 16 && spot.x > outline[best].x ? number : best), Math.round(across * 0.6)) / across;
  const own = {uHigh: {value: 0}, uZ: {value: 0}, uTip: {value: tip}};
  const material = new THREE.ShaderMaterial({
    uniforms: {...uniforms, ...own}, side: THREE.DoubleSide,
    vertexShader: `attribute float aShare; attribute vec2 aNext; uniform float uTime, uHigh, uZ, uEdge; varying vec3 spot, side; varying float vShare; ${NOISE}
      // a spot of the wave: \`x\` along it, \`s\` the share of the way along its side view, \`base\` that view's height 0 to 1 and depth
      vec3 wave(float x, float s, vec2 base) {
        float warm = smoothstep(-3.0, 3.0, x - uEdge);
        // away from where the two stand the crest rises and breaks as it likes
        float high = uHigh * (1.0 + (fbm2(vec2(x * 0.075 + 3.0, uTime * 0.35)) - 0.5) * (0.2 + 0.9 * smoothstep(9.0, 26.0, abs(x))));
        vec3 place = vec3(x, base.x * high, uZ + base.y * clamp(uHigh / 15.0, 0.25, 1.6) + (fbm2(vec2(x * 0.06, uTime * 0.4)) - 0.5) * 9.0);
        float lip = smoothstep(0.3, 0.55, s) * smoothstep(0.86, 0.62, s);
        float grow = smoothstep(0.0, 0.14, s);
        // water: quick swells, ribs up the face and torn tongues that curl from the lip
        vec2 p = vec2(x * 0.2, s * 13.0 - uTime * 2.4);
        float torn = pow(noise2(vec2(x * 0.5 + fbm2(vec2(x * 0.2, uTime)) * 3.0, uTime * 0.9)), 3.0);
        float rib = noise2(vec2(x * 0.62, s * 2.0 - uTime * 0.5)) - 0.5;
        vec3 water = vec3(0.0, (fbm2(p * 1.6 + 7.0) - 0.5) * 2.4 - lip * smoothstep(0.46, 0.57, s) * torn * 4.5,
                          (fbm2(p) - 0.5) * 3.0 + lip * (torn * 5.5 + (fbm2(vec2(x * 0.19 + 11.0, uTime * 0.6)) - 0.5) * 6.0) + rib * 2.2 * smoothstep(0.6, 0.3, s));
        // lava: slow heavy folds that roll over one another
        float fold = sin(s * 46.0 - uTime * 1.3 + fbm2(vec2(x * 0.11, s * 3.0)) * 8.0);
        float bulge = fbm2(vec2(x * 0.13, s * 6.0 - uTime * 0.55)) - 0.5;
        vec3 lava = vec3(0.0, fold * 0.55 + bulge * 3.4, fold * 0.9 + bulge * 6.0 + lip * (fbm2(vec2(x * 0.16, uTime * 0.3)) - 0.4) * 5.0);
        return place + mix(water, lava, warm) * grow;
      }
      void main() {
        vShare = aShare;
        vec3 here = wave(position.x, aShare, position.yz);
        vec3 alongX = wave(position.x + 0.45, aShare, position.yz) - here;
        vec3 alongS = wave(position.x, aShare + 0.006, position.yz + aNext) - here;
        side = cross(alongS, alongX);
        spot = here;
        gl_Position = projectionMatrix * viewMatrix * vec4(here, 1.0);
      }`,
    fragmentShader: `uniform float uTime, uBeat, uEdge, uTip; varying vec3 spot, side; varying float vShare; ${NOISE}
      void main() {
        // the lip is torn into claws of water: holes eat in from its end
        float atTip = 1.0 - smoothstep(0.0, 0.085, abs(vShare - uTip));
        if (atTip > fbm2(vec2(spot.x * 0.9, vShare * 30.0 - uTime * 3.0)) * 1.55 - 0.12) discard;
        vec2 p = vec2(spot.x * 0.3, vShare * 22.0 - uTime * 3.2);
        vec3 face = normalize(side);
        vec3 eye = normalize(cameraPosition - spot);
        if (dot(face, eye) < 0.0) face = -face;
        float ripple = fbm2(p * 2.6);
        face = normalize(face + vec3(fbm2(p * 2.6 + vec2(0.3, 0.0)) - ripple, fbm2(p * 2.6 + vec2(0.0, 0.3)) - ripple, 0.0) * 1.6);
        float from = spot.x - uEdge + (fbm2(vec2(spot.y * 0.25 - uTime, spot.z * 0.2)) - 0.5) * 7.0;
        float warm = smoothstep(-0.4, 0.4, from);
        float crest = smoothstep(0.34, 0.6, vShare) * smoothstep(0.8, 0.62, vShare);
        float streak = fbm2(vec2(spot.x * 0.85 + fbm2(p * 0.7) * 2.4, vShare * 9.0 - uTime * 1.9));
        // water: deep and green-blue, light through its thin top, torn foam
        float shine = pow(max(dot(reflect(-eye, face), normalize(vec3(-0.3, 0.6, 0.7))), 0.0), 18.0);
        vec3 water = mix(vec3(0.008, 0.055, 0.14), vec3(0.03, 0.3, 0.46), smoothstep(0.05, 0.6, vShare) * (0.4 + ripple));
        water += vec3(0.02, 0.36, 0.48) * crest * smoothstep(0.3, 0.75, streak) * (0.5 + ripple * 0.7);
        water += vec3(0.35, 0.6, 0.85) * (pow(1.0 - max(dot(face, eye), 0.0), 3.0) * 0.6 + shine);
        // thin lines of foam drawn out along the flow, and lace on the crest
        float strand = 1.0 - smoothstep(0.0, 0.09, abs(fbm2(vec2(spot.x * 1.5 + fbm2(p * 0.9) * 3.0, vShare * 6.0 - uTime * 1.3)) - 0.5));
        float lace = (1.0 - smoothstep(0.02, 0.16, abs(fbm2(p * 2.4 + fbm2(p * 1.3) * 2.0) - 0.5))) * crest;
        float foam = smoothstep(0.6, 0.8, streak + crest * 0.12) * 0.8 + strand * 0.55 + lace * 0.75 + smoothstep(0.14, 0.02, vShare) * smoothstep(0.35, 0.6, fbm2(p * 3.0));
        water = mix(water, vec3(0.78, 0.92, 1.02) * (0.6 + ripple * 0.6), clamp(foam, 0.0, 1.0) * 0.9);
        // lava: a heavy dark crust in folds, with fire in the troughs between them and in the splits of the crust
        float fold = sin(vShare * 46.0 - uTime * 1.3 + fbm2(vec2(spot.x * 0.11, vShare * 3.0)) * 8.0);
        float trough = smoothstep(-0.55, -0.98, fold + (fbm2(spot.xy * 0.35) - 0.5) * 0.9);
        vec3 cell = cells(vec2(spot.x * 0.16, vShare * 9.0 - uTime * 0.8) + (streak - 0.5) * 1.4);
        float split = 1.0 - smoothstep(0.02, 0.1 + crest * 0.2, cell.y - cell.x);
        float grain = fbm2(vec2(spot.x * 1.3, vShare * 60.0 - uTime * 3.0));
        float lit = max(dot(face, normalize(vec3(0.25, 0.75, 0.6))), 0.0);
        vec3 lava = vec3(0.028, 0.016, 0.016) * (0.4 + grain * 1.6) + vec3(0.26, 0.085, 0.045) * pow(lit, 2.0) * (0.3 + grain) + vec3(0.5, 0.12, 0.03) * pow(1.0 - max(dot(face, eye), 0.0), 3.0) * 0.5;
        lava += mix(vec3(0.95, 0.07, 0.003), vec3(2.5, 0.85, 0.06), smoothstep(0.3, 0.75, ripple)) * clamp(trough * 1.1 + split * 0.75 + crest * smoothstep(0.55, 0.85, ripple) * 0.8 + smoothstep(0.12, 0.0, vShare), 0.0, 1.2) * (0.7 + uBeat * 0.5);
        vec3 colour = mix(water, lava, warm);
        colour += vec3(2.4, 2.0, 2.2) * exp(-abs(from) * 1.3) * (0.5 + ripple);       // where they meet they hiss white
        gl_FragColor = vec4(mix(colour, vec3(0.5, 0.35, 0.4), smoothstep(100.0, 420.0, distance(spot, cameraPosition))), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  // `high` of the crest, `z` of it
  mesh.show = (high, z) => {
    own.uHigh.value = high;
    own.uZ.value = z;
    mesh.visible = high > 0.3;
  };

  return mesh;
}

// The spray that flies off the crest and boils at the foot of the wave, as soft clouds
export function addSpray(clouds, t, {high, z, edgeX, random, list}) {
  if (high < 0.5) return;
  list.forEach((drop) => {
    const age = (t * drop.speed + drop.late) % 1;
    const x = drop.x;
    const warm = x > readEdge(z, t, edgeX);
    const tone = warm ? (age < 0.35 ? [2.0, 0.6, 0.07] : [0.16, 0.07, 0.06]) : [0.72, 0.86, 1.05];
    const top = high * (0.9 + 0.12 * Math.sin(x * 0.13 + t));
    if (drop.kind === 0) {
      clouds.add(x + age * 1.5, top + age * (3 + drop.lift * 7), z + 8 - age * (10 + drop.lift * 6), 0.8 + age * 3.4, tone, (1 - age) * 0.75, drop.seed);
      // and the small drops thrown ahead of it
      clouds.add(x - age * 3, top + Math.sin(age * Math.PI) * (2 + drop.lift * 6), z + 7 + age * 7, 0.22 + drop.lift * 0.35, tone, (1 - age) * 0.95, drop.seed + 0.4);
      clouds.add(x + 2 + age * 2, top - 0.6 + age * drop.lift * 4, z + 7.5 + drop.lift * 2, 0.5 + age * 1.2, tone, (1 - age) * 0.9, drop.seed + 0.7, 1.7);
    }
    else if (drop.kind === 1) clouds.add(x, 0.4 + age * (1.2 + drop.lift * 2.5), z + 17 + drop.lift * 8 + age * 6, 1.1 + age * 2.6, tone, Math.sin(Math.PI * age) * 0.34, drop.seed);
    else if (drop.kind === 2) clouds.add(x, top * (0.72 - age * 0.55), z + 11 + age * 4, 0.45 + drop.lift * 0.8, tone, (1 - age) * 0.8, drop.seed, 2.4);
    else if (!warm) {                                     // foam that boils on the lip itself and rolls down from it
      const scale = clamp(high / 15, 0.25, 1.6);
      clouds.add(x + Math.sin(drop.seed * 40) * 2, high * (0.9 - age * 0.3 + drop.lift * 0.14), z + (7 + drop.lift * 4 + age * 1.5) * scale, 0.4 + drop.lift * 1.1, [0.86, 0.96, 1.06], Math.sin(Math.PI * age) * 0.9, drop.seed + 0.2);
    }
  });
}

export const planSpray = (count, random) => Array.from({length: count}, (_, number) => ({kind: number % 4, x: (random() - 0.5) * (number % 5 ? 80 : 200), late: random(), speed: 0.6 + random() * 0.9,
                                                                                        lift: random(), seed: random()}));

// ---- What flies off a blow ----

// Splinters of ice to the side of light, drops of lava to the side of embers: each flies by a formula from the moment of its blow on.
// `eventList` holds {t, x, y, z, power}
export function buildShards(eventList, random) {
  const most = 260;
  const ice = new THREE.CylinderGeometry(0, 0.2, 1, 4, 1).translate(0, 0.5, 0);
  const iceAll = mergeGeometries([ice, ice.clone().rotateX(Math.PI)]);
  const skinList = [new THREE.MeshStandardMaterial({color: 0xd8f0ff, roughness: 0.1, metalness: 0.4, flatShading: true, emissive: 0x2a6aa8}),
                    new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 0.72, 0.05)})];
  const shapeList = [iceAll, new THREE.IcosahedronGeometry(0.2, 1)];
  const group = new THREE.Group();
  const sideList = [-1, 1].map((half, side) => {
    const mesh = new THREE.InstancedMesh(shapeList[side], skinList[side], most);
    mesh.frustumCulled = false;
    group.add(mesh);
    const pieceList = eventList.flatMap((event) => Array.from({length: Math.round(34 * event.power)}, () => ({
      ...event, speed: new THREE.Vector3(half * (4 + random() * 24), random() * 24 - 7, random() * 16 - 7), life: 0.5 + random() * 0.6, size: (0.3 + random() ** 2 * 1.1) * (0.6 + event.power * 0.4), spin: random() * 30 - 15})));
    return {mesh, side, half, pieceList};
  });
  const place = new THREE.Object3D();
  const flying = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  group.show = (t) => {
    for (const {mesh, side, half, pieceList} of sideList) {
      const seenList = pieceList.filter((piece) => t >= piece.t && t < piece.t + piece.life).slice(-most);
      seenList.forEach((piece, number) => {
        const age = t - piece.t;
        const gone = (1 - Math.exp(-2.2 * age)) / 2.2;
        const fall = side ? 26 : 12;
        place.position.set(piece.x + half * 0.3, piece.y, piece.z).addScaledVector(piece.speed, gone);
        place.position.y -= fall * age * age * 0.5;
        flying.copy(piece.speed).multiplyScalar(Math.exp(-2.2 * age)).y -= fall * age;
        const fast = flying.length();
        place.quaternion.setFromUnitVectors(up, flying.normalize());
        if (!side) place.rotateX(piece.spin * age);
        const size = piece.size * (1 - (age / piece.life) ** 2);
        place.scale.set(size, size * (side ? 1 + fast * 0.09 : 1.5), size);          // a fast drop is drawn long
        place.updateMatrix();
        mesh.setMatrixAt(number, place.matrix);
      });
      mesh.count = seenList.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  return group;
}
