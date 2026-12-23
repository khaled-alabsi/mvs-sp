// What moves in the air round the locomotive: rolled smoke and steam lit by the fire and the moon, the flames of the exhaust pipes,
// bursts of sparks, the rain, and the guests. Everything is worked out from the second alone.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {NOISE_GLSL} from "./locomotive-world.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrap = (value, span) => ((value % span) + span) % span;
const hash = (number) => wrap(Math.sin(number * 127.1) * 43758.5453, 1);

// Puffs of smoke and steam, each a soft ball torn at its edge, drawn from the farthest to the nearest
export function buildSmoke(count = 520) {
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.attributes.position);
  const spotList = new Float32Array(count * 4);
  const lookList = new Float32Array(count * 4);
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spotList, 4).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("aLook", new THREE.InstancedBufferAttribute(lookList, 4).setUsage(THREE.DynamicDrawUsage));
  const uniforms = {moon: {value: new THREE.Color()}, moonWay: {value: V(0, 1, 0)}, air: {value: new THREE.Color()}, fire: {value: new THREE.Color(0xff6a1c)}, fireShine: {value: 1}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aSpot, aLook; varying vec2 vPlace; varying vec4 vLook; varying vec3 vSun; uniform vec3 moonWay; varying float vHigh;
      void main() {
        vPlace = position.xy; vLook = aLook;
        vec4 seen = viewMatrix * vec4(aSpot.xyz, 1.0);
        float turn = aLook.x * 6.3 + aLook.y * 0.25;
        mat2 roll = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
        seen.xy += roll * position.xy * aSpot.w;
        vSun = normalize((viewMatrix * vec4(moonWay, 0.0)).xyz);
        vSun.xy = transpose(roll) * vSun.xy;
        vHigh = aSpot.y;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 moon, air, fire; uniform float fireShine; varying vec2 vPlace; varying vec4 vLook; varying vec3 vSun; varying float vHigh; ${NOISE_GLSL}
      void main() {
        vec2 p = vPlace * 1.7 + vLook.x * 31.0;
        float torn = fbm(p * 1.4 + vec2(vLook.y * 0.12, 0.0));
        float away = length(vPlace) + (torn - 0.5) * 0.85 + (fbm(p * 3.7) - 0.5) * 0.3;
        float body = smoothstep(1.0, 0.42, away);
        if (body < 0.004) discard;
        // The lumps of a rolled cloud: each has a lit side and a shaded one
        float here = fbm(p * 1.8);
        float there = fbm((p + vSun.xy * 0.32) * 1.8);
        vec3 bulge = normalize(vec3(vPlace * 0.9, sqrt(max(1.0 - dot(vPlace, vPlace) * 0.8, 0.05))));
        float lit = clamp(dot(bulge, vSun) * 0.55 + (here - there) * 2.6 + 0.3, 0.0, 1.0);
        float rimmed = pow(clamp(length(vPlace), 0.0, 1.0), 2.0) * clamp(-vSun.z + 0.3, 0.0, 1.0) * clamp(dot(vPlace, vSun.xy) + 0.4, 0.0, 1.0);
        float dust = step(1.5, vLook.w);            // a white of 2 marks dust from the ground
        float white = mix(vLook.w, 0.6, dust);
        vec3 base = mix(mix(vec3(0.07, 0.065, 0.075), vec3(0.72, 0.74, 0.78), white), vec3(0.62, 0.36, 0.19), dust);
        vec3 colour = base * (air * (0.7 + here * 0.8) + moon * lit * 0.85) + moon * rimmed * 0.55 * (1.0 - dust);
        float under = clamp(-vPlace.y * 0.8 + 0.45, 0.0, 1.0) * smoothstep(30.0, 13.0, vHigh) * clamp(1.0 - vLook.y * 0.55, 0.0, 1.0);
        colour += fire * under * fireShine * (0.18 + here * 0.4) * (1.0 - white * 0.6);
        gl_FragColor = vec4(colour, body * vLook.z);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;

  const puffList = Array.from({length: count}, () => ({x: 0, y: 0, z: 0, size: 0, seed: 0, age: 0, thick: 0, white: 0, far: 0}));
  const RATE = 17;                    // puffs a second from the chimney
  const LIFE = 9;
  // `wayAt(t)` the distance driven at a second; `beatAt(t)` the beats counted by then; `source` where the chimney's mouth is
  function show(t, camera, wayAt, {chimney = V(0, 15.6, 13.9), strength = 1, land, steam = 1, wind = 1, extra = []}) {
    uniforms.moon.value.set(land.sun).multiplyScalar(land.sunPower * 0.42);
    uniforms.moonWay.value.set(...land.sunWay).normalize();
    uniforms.air.value.set(land.sky).multiplyScalar(land.fill * 0.75);
    let used = 0;
    const put = (x, y, z, size, seed, age, thick, white) => {
      if (used >= count || thick <= 0.003) return;
      const puff = puffList[used++];
      Object.assign(puff, {x, y, z, size, seed, age, thick, white, far: (x - camera.position.x) ** 2 + (y - camera.position.y) ** 2 + (z - camera.position.z) ** 2});
      // A puff right before the lens would hide the whole picture
      puff.thick *= smooth(size * 0.6, size * 2.2, Math.sqrt(puff.far));
    };
    const way = wayAt(t);
    const last = Math.floor(t * RATE);
    for (let id = last; id > Math.max(-1, last - LIFE * RATE); id -= 1) {
      const born = id / RATE;
      const age = t - born;
      const one = hash(id + 1);
      const two = hash(id + 2.7);
      const behind = (way - wayAt(Math.max(0, born))) * 0.62 * wind;
      const rise = (1 - Math.exp(-age * 1.5)) * (5.5 + one * 2) + age * 0.55;
      put(chimney.x + (one - 0.5) * age * 1.6 + Math.sin(born * 2.1) * age * 0.5, chimney.y + rise + (two - 0.5) * age, chimney.z - behind + (two - 0.5) * 1.4,
          1.1 + age * 0.95 + two * 0.5, one, age, clamp(age * 9) * (1 - age / LIFE) ** 1.3 * 0.92 * strength, 0.06 + two * 0.1);
    }
    // Steam blows out low from the cylinders, in beats
    for (const side of [-1, 1]) {
      for (let number = 0; number < 26; number += 1) {
        const age = wrap(t * 1.5 + number / 26 + side * 0.13, 1) * 1.6;
        const one = hash(number * 3 + side);
        put(side * (4.5 + age * (3 + one * 2)), 2.4 + age * (0.6 + one * 2.2), 13 - age * (6 + one * 5), 0.5 + age * 1.9, one, age, clamp(age * 8) * (1 - age / 1.6) ** 1.5 * 0.55 * steam, 1);
      }
    }
    for (const one of extra) put(one.x, one.y, one.z, one.size, one.seed, one.age, one.thick, one.white ?? 0.4);
    const sorted = puffList.slice(0, used).sort((one, two) => two.far - one.far);
    sorted.forEach((puff, index) => {
      spotList.set([puff.x, puff.y, puff.z, puff.size], index * 4);
      lookList.set([puff.seed, puff.age, puff.thick, puff.white], index * 4);
    });
    geometry.instanceCount = used;
    geometry.attributes.aSpot.needsUpdate = geometry.attributes.aLook.needsUpdate = true;
  }
  return {mesh, show, uniforms};
}

// The second equalizer: a flame on each exhaust pipe, as tall as its band. Made of light, thin and torn at the edge
export function buildFlames(mouthList) {
  const group = new THREE.Group();
  const shape = new THREE.CylinderGeometry(0.16, 0.34, 1, 16, 10, true).translate(0, 0.5, 0);
  const list = mouthList.map((mouth, number) => {
    const uniforms = {now: {value: 0}, tall: {value: 1}, seed: {value: number * 7.3}, hot: {value: new THREE.Color().setHSL(0.02 + number / mouthList.length * 0.11, 1, 0.5)}};
    const material = new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `uniform float now, tall, seed; varying vec2 vPlace; varying float vFace; ${NOISE_GLSL}
        void main() {
          vPlace = vec2(atan(position.z, position.x), position.y);
          vec3 spot = position;
          float swell = 1.0 + sin(position.y * 3.1416) * 1.1;
          spot.xz *= swell * (1.0 - position.y * 0.55);
          spot.x += (fbm(vec2(position.y * 3.0 - now * 7.0, seed)) - 0.5) * 1.3 * position.y;
          spot.z += (fbm(vec2(position.y * 3.0 - now * 6.0, seed + 4.0)) - 0.5) * 1.3 * position.y - position.y * position.y * 0.7;
          spot.y *= tall;
          vec4 seen = modelViewMatrix * vec4(spot, 1.0);
          vFace = abs(dot(normalize(normalMatrix * normal), normalize(-seen.xyz)));
          gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: `uniform float now, seed; uniform vec3 hot; varying vec2 vPlace; varying float vFace; ${NOISE_GLSL}
        void main() {
          float lick = fbm(vec2(vPlace.x * 2.2 + seed, vPlace.y * 4.0 - now * 9.0));
          float body = smoothstep(vPlace.y * 0.85 - 0.05, vPlace.y * 0.85 + 0.3, lick + 0.12) * smoothstep(1.0, 0.6, vPlace.y) * smoothstep(0.05, 0.7, vFace);
          vec3 colour = mix(vec3(1.0, 0.62, 0.16), hot, smoothstep(0.0, 0.6, vPlace.y));
          gl_FragColor = vec4(colour * body * 0.72, 1.0);
        }`,
    });
    const flame = new THREE.Mesh(shape, material);
    flame.position.copy(mouth);
    flame.renderOrder = 6;
    group.add(flame);
    return {flame, uniforms};
  });
  function show(t, song) {
    list.forEach(({uniforms}, number) => {
      const band = song.bandAt(t, 0.03 + (Math.floor(number / 2) * 2 + number % 2) / list.length * 0.9);
      uniforms.now.value = t;
      uniforms.tall.value = 0.35 + band ** 1.5 * 6.2;
    });
  }
  return {group, show};
}

// Bursts of sparks: `list` holds {t, spot: [x, y, z], count, speed, life, size}; each spark is a short line along its way
export function buildBursts(most = 2600) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 1), new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false}), most);
  mesh.frustumCulled = false;
  const spot = new THREE.Object3D();
  const colour = new THREE.Color();
  const way = V();
  function show(t, list) {
    let used = 0;
    for (const burst of list) {
      const age = t - burst.t;
      if (age < 0 || age > burst.life) continue;
      for (let number = 0; number < burst.count && used < most; number += 1) {
        const seed = burst.t * 13.7 + number;
        const turn = hash(seed) * 6.3;
        const up = hash(seed + 1) * 1.6 - 0.45;
        const speed = burst.speed * (0.3 + hash(seed + 2) * 0.7);
        const flat = Math.sqrt(Math.max(0, 1 - up * up));
        const slow = (1 - Math.exp(-age * 1.8)) / 1.8;
        way.set(Math.cos(turn) * flat * speed, up * speed, Math.sin(turn) * flat * speed);
        spot.position.set(burst.spot[0] + way.x * slow, burst.spot[1] + way.y * slow - 5 * age * age, burst.spot[2] + way.z * slow - (burst.drag ?? 0) * age);
        way.y -= 10 * age;
        spot.lookAt(way.x + spot.position.x, way.y + spot.position.y, way.z + spot.position.z);
        const left = 1 - age / burst.life;
        spot.scale.set(burst.size, burst.size, (0.2 + speed * 0.06) * burst.size * left + 0.05);
        spot.updateMatrix();
        mesh.setMatrixAt(used, spot.matrix);
        colour.setRGB(2.2, 0.55 + left * 0.9, 0.08 + left * left * 0.5).multiplyScalar(left * 1.2);
        mesh.setColorAt(used, colour);
        used += 1;
      }
    }
    mesh.count = used;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  mesh.setColorAt(0, colour);
  return {mesh, show};
}

// Rain as thin slanting lines in a box round the camera
export function buildRain(random, count = 4200) {
  const list = new Float32Array(count * 6);
  const end = new Float32Array(count * 2);
  for (let number = 0; number < count; number += 1) {
    const spot = [random() * 90, random() * 50, random() * 90];
    list.set([...spot, ...spot], number * 6);
    end.set([0, 1], number * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  geometry.setAttribute("aEnd", new THREE.BufferAttribute(end, 1));
  const uniforms = {now: {value: 0}, way: {value: 0}, shine: {value: 1}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aEnd; uniform float now, way; varying float vShine;
      void main() {
        vec3 fall = position + vec3(0.0, -now * 34.0, -way * 0.9);
        vec3 spot = mod(fall - cameraPosition + vec3(45.0, 25.0, 45.0), vec3(90.0, 50.0, 90.0)) - vec3(45.0, 25.0, 45.0) + cameraPosition;
        spot += aEnd * vec3(0.04, 1.1, 0.34);
        vec4 seen = viewMatrix * vec4(spot, 1.0);
        vShine = smoothstep(2.0, 8.0, -seen.z) * smoothstep(48.0, 15.0, -seen.z) * (1.0 - aEnd * 0.7);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: "uniform float shine; varying float vShine; void main() { gl_FragColor = vec4(vec3(0.55, 0.68, 0.9) * vShine * shine * 0.34, 1.0); }",
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  lines.show = (t, way, shine) => {
    uniforms.now.value = t;
    uniforms.way.value = way % 9000;
    uniforms.shine.value = shine;
    lines.visible = shine > 0;
  };
  return lines;
}

// The guests: a raven on the great lamp and a paper map that burns as it flies past
export function buildGuests(random) {
  const group = new THREE.Group();
  const gloss = new THREE.MeshStandardMaterial({color: 0x15161c, roughness: 0.35, metalness: 0.45});
  const lofted = (rows, sides = 14) => {                 // rows: [z, y, radius across, radius up]
    const spots = [];
    const faces = [];
    rows.forEach(([z, y, wide, tall]) => {
      for (let side = 0; side < sides; side += 1) spots.push(Math.cos(side / sides * Math.PI * 2) * wide, y + Math.sin(side / sides * Math.PI * 2) * tall, z);
    });
    for (let row = 0; row < rows.length - 1; row += 1) {
      for (let side = 0; side < sides; side += 1) {
        const one = row * sides + side;
        const two = row * sides + (side + 1) % sides;
        faces.push(one, two, one + sides, two, two + sides, one + sides);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    return geometry;
  };

  // The raven
  const raven = new THREE.Group();
  raven.add(new THREE.Mesh(lofted([[-1.6, 0.35, 0.02, 0.01], [-0.9, 0.5, 0.18, 0.1], [-0.35, 0.7, 0.34, 0.32], [0.15, 0.95, 0.36, 0.4], [0.5, 1.25, 0.22, 0.24], [0.75, 1.5, 0.22, 0.22], [0.98, 1.52, 0.14, 0.15], [1.0, 1.5, 0.09, 0.09], [1.5, 1.42, 0.01, 0.01]]), gloss));
  const eye = new THREE.MeshBasicMaterial({color: 0xffb040, toneMapped: false});
  const wingShape = new THREE.Shape([[0, 0.3], [1.0, 0.5], [2.0, 0.25], [1.75, 0.02], [1.9, -0.18], [1.4, -0.14], [1.5, -0.4], [0.9, -0.28], [0.95, -0.52], [0, -0.4]].map(([x, y]) => new THREE.Vector2(x, y)));
  const wings = [-1, 1].map((side) => {
    const wing = new THREE.Mesh(new THREE.ShapeGeometry(wingShape).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x14151b, roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide}));
    wing.position.set(side * 0.28, 0.98, 0.05);
    wing.scale.x = side;
    raven.add(wing);
    const look = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), eye);
    look.position.set(side * 0.2, 1.57, 0.86);
    raven.add(look);
    for (const step of [-0.12, 0.12]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), gloss);
      leg.position.set(side * 0.16 + step * 0.2, 0.28, 0.1 + step);
      raven.add(leg);
    }
    return {side, wing};
  });
  raven.scale.setScalar(1.25);
  group.add(raven);

  // The map: a sheet of old paper with roads on it, eaten by fire from one corner
  const canvas = document.createElement("canvas");
  Object.assign(canvas, {width: 512, height: 384});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#d8c49a";
  pen.fillRect(0, 0, 512, 384);
  for (let number = 0; number < 14; number += 1) {
    pen.strokeStyle = number % 4 ? "#7a5a38" : "#9a2a1a";
    pen.lineWidth = number % 4 ? 2 : 5;
    pen.beginPath();
    let [x, y] = [random() * 512, random() * 384];
    pen.moveTo(x, y);
    for (let step = 0; step < 6; step += 1) { x += (random() - 0.5) * 190; y += (random() - 0.5) * 150; pen.lineTo(x, y); }
    pen.stroke();
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  const burning = {value: 0};
  const paper = new THREE.ShaderMaterial({
    uniforms: {map_: {value: picture}, burnt: burning, now: {value: 0}}, side: THREE.DoubleSide,
    vertexShader: `uniform float now; varying vec2 vPlace;
      void main() { vPlace = uv; vec3 spot = position; spot.z += sin(uv.x * 7.0 + now * 9.0) * 0.16 + sin(uv.y * 5.0 + now * 7.0) * 0.12;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(spot, 1.0); }`,
    fragmentShader: `uniform sampler2D map_; uniform float burnt; varying vec2 vPlace; ${NOISE_GLSL}
      void main() {
        float left = fbm(vPlace * 6.0) * 0.55 + vPlace.x * 0.55 + vPlace.y * 0.3 - burnt;
        if (left < 0.0) discard;
        vec3 colour = texture2D(map_, vPlace).rgb;
        colour = mix(vec3(0.05, 0.02, 0.01), colour, smoothstep(0.03, 0.16, left));
        colour += vec3(1.0, 0.42, 0.05) * smoothstep(0.05, 0.0, left) * 1.8;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const map = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.1, 20, 14), paper);
  group.add(map);

  // `name`: which guest this view has, or ""; `age`: seconds since the view began; `long`: how long it lasts
  function show(name, t, age, long, way, beat) {
    raven.visible = name === "raven";
    map.visible = name === "map";
    if (raven.visible) {
      raven.position.set(0, 14.2, 16.3);
      const flap = Math.max(0, Math.sin(t * 2.2)) ** 3;
      for (const {side, wing} of wings) wing.rotation.z = side * (-1.25 + flap * 1.6 + beat * 0.2);
      raven.rotation.y = Math.sin(t * 0.9) * 0.5;
    }
    if (map.visible) {
      const share = clamp(age / long);
      map.position.set(mix(13, 7, share) + Math.sin(t * 3) * 0.6, 8 + Math.sin(t * 2.3) * 1.6 + share * 2, mix(34, -22, share));
      map.rotation.set(Math.sin(t * 2.7) * 0.7, -1.2 + Math.sin(t * 1.9) * 0.6, t * 1.7);
      burning.value = share * 1.15;
      paper.uniforms.now.value = t;
    }
  }
  return {group, show};
}
