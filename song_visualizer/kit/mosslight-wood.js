// The wood of The Forest Learned My Name: giant old trunks with roots and furrowed bark, a floor of moss, and a still pool between the roots that mirrors all of it.
// She is 7.5 high, so a trunk is as wide as a house. The height of the water is 0, and what stands above it is drawn a second time upside down below it.
import * as THREE from "three";

export const POOL = 13.5;                   // how far the water runs from the middle

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

// The edge of the pool and the height of the floor, the same numbers here and in the shaders
const edgeAt = (way) => POOL + 1.3 * Math.sin(way * 3 + 1) + 0.8 * Math.sin(way * 5 + 0.4);
const soft = (low, high, value) => { const share = Math.min(1, Math.max(0, (value - low) / (high - low))); return share * share * (3 - 2 * share); };
export function floorAt(x, z) {
  const far = Math.hypot(x, z), edge = edgeAt(Math.atan2(x, z));
  return 0.75 * soft(edge - 0.3, edge + 3.5, far) + 1.1 * soft(edge, edge + 9, far) * (0.5 + 0.25 * (Math.sin(x * 0.31 + z * 0.17) + Math.sin(z * 0.37 - x * 0.21)));
}
const FLOOR = `
  float edgeAt(float way) { return ${POOL.toFixed(1)} + 1.3 * sin(way * 3.0 + 1.0) + 0.8 * sin(way * 5.0 + 0.4); }
  float floorAt(vec2 p) { float far = length(p), edge = edgeAt(atan(p.x, p.y)); return 0.75 * smoothstep(edge - 0.3, edge + 3.5, far) + 1.1 * smoothstep(edge, edge + 9.0, far) * (0.5 + 0.25 * (sin(p.x * 0.31 + p.y * 0.17) + sin(p.y * 0.37 - p.x * 0.21))); }`;

// The air: dark crowns above, mist between the trunks, and shafts of light that fall through a gap in the crowns.
// `lightIt` gives a surface its light: a little from above, much from the green lamps, whose light has run outward as far as `wave`
export const AIR = `
  uniform vec3 crownColour, mistColour, gapColour, lampColour; uniform float time, beat, wave, alive, murk, shafts;
  float burns(float far, float own) { return smoothstep(0.0, 3.0, wave - far - own * 12.0) * alive; }
  vec3 airAt(vec3 w) {
    float h = abs(w.y), round_ = atan(w.x, -w.z), leaves = fbm2(w.xz / (h + 0.35) * 3.0), gap = smoothstep(0.52, 0.86, leaves) * smoothstep(0.35, 0.9, h);
    vec3 colour = mix(mistColour, crownColour, smoothstep(0.0, 0.62, h)) * (0.86 + 0.28 * fbm2(vec2(round_ * 5.0, h * 5.0 - time * 0.01)));
    colour += gapColour * gap * 0.35;
    return colour + gapColour * shafts * 0.32 * pow(noise2(vec2(round_ * 9.0 + h * 1.4, 3.0 + time * 0.03)), 3.0) * smoothstep(1.0, 0.15, h);
  }
  vec3 lightIt(vec3 own, vec3 n, vec3 world) {
    float far = length(world.xz), high = abs(world.y); vec3 inward = normalize(vec3(-world.x, 6.0 - high, -world.z) + 0.001);
    // the light lies in pools, brighter under a lamp and dark between two
    float pools = 0.22 + 1.5 * pow(noise2(world.xz * 0.16 + 5.0), 2.0) * exp(-high * 0.03);
    float lamps = burns(far, 0.0) * (0.22 + 0.78 * max(dot(n, inward), 0.0)) * pools * (1.0 + beat * 0.35), hers = exp(-far * 0.075) * max(dot(n, inward), 0.0) * (0.4 + 0.5 * beat) * alive;
    return own * (mix(crownColour, gapColour, 0.35 + 0.35 * shafts) * (0.35 + 0.95 * max(n.y, 0.0)) + mistColour * 0.30 + mix(lampColour, vec3(1.0, 0.93, 0.76), 0.45) * (lamps * 0.85 + hers * 0.55));
  }
  vec3 intoAir(vec3 colour, vec3 world) {
    vec3 way = world - cameraPosition; float away = length(way), left = exp(-away * murk * (1.0 + 0.7 * exp(-abs(world.y) * 0.16)));
    return clamp(mix(airAt(way / max(away, 0.001)) , colour, left), 0.0, 4.0);
  }
  // furrows and grains as light and shade: the surface leans where its height changes on the screen
  vec3 lean(vec3 n, vec3 world, float height) {
    vec3 px = dFdx(world), py = dFdy(world), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
    vec3 grade = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2), leant = abs(det) * n - grade;
    return leant / max(length(leant), 1e-9);
  }`;

export function buildAir() {
  const colour = (value) => ({value: new THREE.Color(value)}), number = (value) => ({value});
  return {time: number(0), beat: number(0), wave: number(0), alive: number(1), murk: number(0.012), shafts: number(0), crownColour: colour(0x030c0a), mistColour: colour(0x0f2b26), gapColour: colour(0x2f6a5a), lampColour: colour(0xa6ff8c)};
}

export function buildDome(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({
    uniforms: air, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} varying vec3 way; void main() { gl_FragColor = vec4(airAt(normalize(way)), 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return mesh;
}

const BARK = `
  // long furrows that fork and close, and plates between them. x: way round in units, y: height
  float barkAt(vec2 p) {
    vec2 q = vec2(p.x * 0.9 + (fbm2(p * vec2(0.35, 0.10)) - 0.5) * 3.2, p.y * 0.13); float ridge = 1.0 - abs(noise2(q) * 2.0 - 1.0), fine = 1.0 - abs(noise2(q * vec2(2.7, 3.1) + 7.0) * 2.0 - 1.0);
    return 0.62 * smoothstep(0.15, 0.95, ridge) + 0.26 * fine + 0.12 * noise2(p * vec2(6.0, 2.2));
  }
  vec3 barkColour(float bark, float moss, vec2 p) {
    vec3 wood = mix(vec3(0.055, 0.045, 0.040), vec3(0.40, 0.34, 0.28), bark * bark) * (0.8 + 0.4 * noise2(p * 0.4));
    vec3 green = mix(vec3(0.06, 0.10, 0.04), vec3(0.30, 0.37, 0.13), noise2(p * 5.0) * 0.6 + 0.4 * noise2(p * 13.0));
    return mix(wood, green, moss);
  }`;

function buildNameSheet() {
  const sheet = Object.assign(document.createElement("canvas"), {width: 2048, height: 512}), pen = sheet.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 2048, 512);
  pen.fillStyle = "#fff";
  pen.font = "600 300px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", 1024, 270, 1700);
  return Object.assign(new THREE.CanvasTexture(sheet), {generateMipmaps: false, minFilter: THREE.LinearFilter});      // smaller copies would draw a line round the sheet
}

// `trunkList`: [{x, z, wide, turn, seed, hasName}]. Returns {meshList, name}: `name.value` 0 to 1 lets the letters grow in the bark of the trunk with `hasName`
export function buildTrunks(air, trunkList) {
  const AROUND = 96, UP = 54, HIGH = 110, spot = [], list = [], name = {value: 0}, sheet = {value: buildNameSheet()};
  for (let up = 0; up <= UP; up += 1) for (let around = 0; around <= AROUND; around += 1) spot.push(around / AROUND * Math.PI * 2, (up / UP) ** 1.9 * HIGH, 0);
  for (let up = 0; up < UP; up += 1) for (let around = 0; around < AROUND; around += 1) { const at = up * (AROUND + 1) + around; list.push(at, at + 1, at + AROUND + 2, at, at + AROUND + 2, at + AROUND + 1); }
  const geometry = new THREE.InstancedBufferGeometry(), place = new Float32Array(trunkList.length * 4), more = new Float32Array(trunkList.length * 2);
  trunkList.forEach(({x, z, wide, turn, seed, hasName = false}, number) => { place.set([x, z, wide, turn], number * 4); more.set([seed, hasName ? 1 : 0], number * 2); });
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(place, 4));
  geometry.setAttribute("aMore", new THREE.InstancedBufferAttribute(more, 2));
  geometry.setIndex(list);
  geometry.instanceCount = trunkList.length;
  const build = (flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: {...air, flip: {value: flip}, name, sheet}, side: THREE.DoubleSide,
      vertexShader: `uniform float flip, time; attribute vec4 aPlace; attribute vec2 aMore; varying vec3 vWorld, vNormal_; varying vec2 vBark; varying float vHasName, vSeed, vAcross;
        vec3 on(float way, float high) {
          float wide = aPlace.z, foot = exp(-high / (wide * 0.75)), roots = 0.5 + 0.5 * cos(way * 5.0 + aMore.x * 9.0 + 1.3 * sin(way * 2.0 + aMore.x * 5.0));
          float far = wide * (0.94 - 0.0028 * high + foot * (0.10 + 1.5 * roots * roots) + 0.05 * sin(way * 7.0 + aMore.x * 20.0 + high * 0.05) + 0.03 * sin(way * 13.0 + high * 0.11));
          way += aPlace.w;                 // the seam of the bark looks this way
          return vec3(sin(way) * far + sin(high * 0.03 + aMore.x * 7.0) * high * 0.04, high - 1.4, cos(way) * far + cos(high * 0.026 + aMore.x * 4.0) * high * 0.03);
        }
        void main() {
          float way = position.x, high = position.y; vec3 here = on(way, high), across = on(way + 0.02, high) - here, up = on(way, high + 0.1) - here;
          vNormal_ = normalize(cross(across, up)) * vec3(1.0, flip, 1.0); vWorld = here + vec3(aPlace.x, 0.0, aPlace.y); vWorld.y *= flip;
          if (flip < 0.0) vWorld.x += sin(time * 0.9 + vWorld.y * 0.8) * 0.05;
          vBark = vec2(way * aPlace.z, high); vAcross = (way - 3.14159) * aPlace.z; vHasName = aMore.y; vSeed = aMore.x;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${BARK} uniform float flip, name; uniform sampler2D sheet; varying vec3 vWorld, vNormal_; varying vec2 vBark; varying float vHasName, vSeed, vAcross;
        void main() {
          if (flip < 0.0 && vWorld.y > 0.0) discard;
          vec2 p = vBark + vSeed * 40.0; float bark = barkAt(p), high = vBark.y; vec3 n = normalize(vNormal_);
          float moss = smoothstep(0.30, 0.75, fbm2(p * vec2(0.45, 0.22)) + 0.55 * exp(-high * 0.10) + 0.35 * max(n.y * flip, 0.0) - 0.30 * bark) * 0.92;
          n = lean(n, vWorld, bark * mix(1.1, 0.45, moss) + moss * 0.10 * noise2(p * 9.0));
          vec3 colour = lightIt(barkColour(bark, moss, p) * (0.35 + 0.65 * smoothstep(0.05, 0.5, bark + moss)), n, vWorld);
          if (vHasName > 0.5 && name > 0.0) {
            // the letters stand in the bark as grooves full of light, and come from left to right
            vec2 at = vec2(vAcross / 11.5, (high - 11.5) / 2.9); float ink = at.x > -0.5 && at.x < 0.5 && at.y > 0.0 && at.y < 1.0 ? texture2D(sheet, vec2(at.x + 0.5, at.y)).r : 0.0, come = smoothstep(0.0, 0.12, name * 1.12 - (at.x + 0.5));
            colour = mix(colour, mix(lampColour, vec3(1.0, 0.86, 0.42), 0.55) * (1.5 + 0.4 * noise2(p * 3.0) + beat * 0.2), ink * come * 0.96);
          }
          gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -1 : 0;

    return mesh;
  };

  return {meshList: [build(1), build(-1)], name};
}

// The floor: cushions of moss with wet dark earth at the water. It is open over the pool
export function buildFloor(air) {
  const AROUND = 220, OUT = 70, spot = [], list = [];
  for (let out = 0; out <= OUT; out += 1) for (let around = 0; around <= AROUND; around += 1) {
    const way = around / AROUND * Math.PI * 2, far = 10.8 + (out / OUT) ** 2.1 * 190;
    spot.push(Math.sin(way) * far, floorAt(Math.sin(way) * far, Math.cos(way) * far), Math.cos(way) * far);
  }
  for (let out = 0; out < OUT; out += 1) for (let around = 0; around < AROUND; around += 1) { const at = out * (AROUND + 1) + around; list.push(at, at + AROUND + 1, at + AROUND + 2, at, at + AROUND + 2, at + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: air, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} ${FLOOR} varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz; float far = length(p), edge = edgeAt(atan(p.x, p.y)), shore = far - edge + (noise2(p * 1.7) - 0.5) * 0.7;
        if (shore < 0.0) discard;
        // cushions as large as a fist, a head and a pillow, each covered with fine tips
        float pillow = fbm2(p * 0.55), head = 1.0 - abs(noise2(p * 1.5) * 2.0 - 1.0), tip = noise2(p * 11.0) * 0.6 + 0.4 * noise2(p * 23.0), height = pillow * 1.5 + head * 0.34 + tip * 0.07;
        vec2 e = vec2(0.15, 0.0); vec3 n = normalize(vec3(floorAt(p - e) - floorAt(p + e), 0.3, floorAt(p - e.yx) - floorAt(p + e.yx)));
        n = lean(n, vWorld, height * 0.55);
        vec3 moss = mix(vec3(0.045, 0.075, 0.028), vec3(0.34, 0.41, 0.13), clamp(tip * 0.55 + head * 0.35 + (pillow - 0.5) * 0.7, 0.0, 1.0)), earth = vec3(0.045, 0.036, 0.028) * (0.7 + 0.6 * tip);
        float wet = smoothstep(1.1, 0.0, shore), leaf = step(0.86, noise2(p * 2.6 + 30.0)) * step(0.4, tip);
        vec3 own = mix(mix(moss, vec3(0.20, 0.13, 0.07), leaf * 0.7), earth, wet * 0.85);
        // drops of dew that catch the light of the lamps
        vec2 cell = floor(p * 5.0); float dew = step(0.93, hash2(cell)) * smoothstep(0.16, 0.03, length(fract(p * 5.0) - 0.5)) * burns(far, 0.1) * (0.5 + 0.5 * sin(time * 1.5 + hash2(cell + 3.0) * 40.0)) * smoothstep(40.0, 12.0, length(vWorld - cameraPosition));
        gl_FragColor = vec4(intoAir(lightIt(own, n, vWorld) + lampColour * dew * 0.9, vWorld), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;

  return mesh;
}

// The still water over the mirrored wood: it darkens what lies in it, moves a little, and near the end shows the year rings of a tree as lanes of light.
// `rings`: 0 to 1, how far the lanes have run outward; `lanes`: how strongly they shine
export function buildPool(air) {
  const uniforms = {...air, rings: {value: 0}, lanes: {value: 0}, laneColour: {value: new THREE.Color(0xffb45c)}};
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(POOL + 2.4, 128).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${AIR} uniform float rings, lanes; uniform vec3 laneColour; varying vec3 vWorld;
      float swell(vec2 p) { return fbm2(p * 0.7 + vec2(time * 0.07, time * 0.05)) + 0.5 * fbm2(p * 1.9 - vec2(time * 0.08, time * 0.11)); }
      void main() {
        vec2 p = vWorld.xz; vec3 look = normalize(vWorld - cameraPosition); float here = swell(p), e = 0.07; vec2 slope = vec2(swell(p + vec2(e, 0.0)) - here, swell(p + vec2(0.0, e)) - here) / e * 0.05;
        float glance = 0.10 + 0.90 * pow(clamp(1.0 - max(-look.y, 0.0), 0.0, 1.0), 3.0), far = length(p), way = atan(p.x, p.y);
        // the mist shines on the flanks of the small waves
        vec3 back = reflect(look, normalize(vec3(-slope.x, 1.0, -slope.y))), shine = (airAt(vec3(back.x, abs(back.y), back.z)) - airAt(vec3(look.x, abs(look.y), look.z))) * glance * 1.6;
        // looking straight down one sees dark water, looking across it one sees the wood in it
        float dark = mix(0.80, 0.16, glance);
        vec3 deep = crownColour * 0.8 + mistColour * 0.10;
        // year rings: no two are equally wide, they bend together, and thin rays cross them
        float bend = 0.55 * sin(way * 2.0 + 0.7) + 0.35 * sin(way * 3.0 + 2.0) + 0.16 * sin(way * 7.0) + 0.5 * (fbm2(p * 0.22) - 0.5), out_ = far * (1.0 + bend * 0.055), year = out_ * 1.25 + 0.36 * sin(out_ * 1.9) + 0.09 * sin(out_ * 4.3);
        float wide = 1.25 + 0.68 * cos(out_ * 1.9) + 0.39 * cos(out_ * 4.3), line = smoothstep(0.17, 0.02, (1.0 - fract(year)) / max(wide, 0.2)), edge = smoothstep(13.4, 12.2, far), body = 0.10 + 0.34 * fract(year), grain = 0.75 + 0.5 * noise2(vec2(way * 60.0, out_ * 2.0)), come = smoothstep(0.0, 1.6, rings * 17.5 - out_);
        float front = exp(-pow((rings * 17.5 - out_ - 0.3) * 3.2, 2.0)) * step(0.01, rings) * smoothstep(1.0, 0.92, rings);
        vec3 wood = edge * laneColour * ((line * 1.25 + body * 0.42) * come * (1.0 + beat * 0.25) + front * 0.6) * grain;          // the slice ends before the bank: no line runs on over the dark water
        gl_FragColor = vec4(mix(deep, wood + deep, lanes) + shine, mix(dark, 0.90, lanes * come));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1.5;

  return {mesh, uniforms};
}

// A fallen trunk behind the pool. Returns {meshList, topAt(share)}: the place on its upper side, 0 left to 1 right
export function buildLog(air) {
  const LONG = 46, WIDE = 2.3, curve = new THREE.CatmullRomCurve3([[-25, 1.9, -13], [-14, 1.8, -19], [0, 2.2, -21.5], [14, 2.6, -20], [26, 3.6, -14]].map((one) => new THREE.Vector3(...one)));
  const geometry = new THREE.TubeGeometry(curve, 160, WIDE, 40, false), along = geometry.attributes.uv;
  const build = (flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `uniform float flip; varying vec3 vWorld, vNormal_; varying vec2 vBark;
        void main() { float bump = 0.16 * sin(uv.y * 25.0 + uv.x * 9.0) + 0.12 * sin(uv.y * 44.0 - uv.x * 30.0); vWorld = position + normal * bump; vWorld.y *= flip; vNormal_ = normal * vec3(1.0, flip, 1.0); vBark = vec2(uv.y * ${(WIDE * 6.28318).toFixed(2)}, uv.x * ${LONG.toFixed(1)}); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${BARK} uniform float flip; varying vec3 vWorld, vNormal_; varying vec2 vBark;
        void main() {
          if (flip < 0.0 && vWorld.y > 0.0) discard;
          vec2 p = vBark + 11.0; float bark = barkAt(p); vec3 n = normalize(vNormal_); float moss = smoothstep(0.35, 0.8, fbm2(p * vec2(0.6, 0.35)) + 0.75 * n.y * flip - 0.25 * bark);
          n = lean(n, vWorld, bark * mix(0.8, 0.35, moss) + moss * 0.10 * noise2(p * 9.0));
          gl_FragColor = vec4(intoAir(lightIt(barkColour(bark, moss, p) * (0.4 + 0.6 * smoothstep(0.05, 0.5, bark + moss)), n, vWorld), vWorld), 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -1 : 0;

    return mesh;
  };
  along.needsUpdate = true;

  return {meshList: [build(1), build(-1)], topAt: (share) => curve.getPointAt(share).add(new THREE.Vector3(0, WIDE * 0.94, 0.5))};
}
