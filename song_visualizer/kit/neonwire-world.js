// What every place of the city shares: a ring of street with a cable on pylons where the spark runs, the two equalizers, rain, the sky, and the few
// things that live there.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

export const STREET = 70;                  // the radius of the street; the cable runs at its inner edge
export const CABLE = {radius: 61, high: 7.5, pylons: 24};
export const onRing = (angle, radius, high = 0, into = new THREE.Vector3()) => into.set(Math.cos(angle) * radius, high, Math.sin(angle) * radius);
// how high the ground stands at a radius: flat street, the inner hill, the outer slope
export const groundAt = (radius) => (radius < 56 ? Math.min((56 - radius) * 0.45, 22) : radius > 86 ? Math.min((radius - 86) * 0.5, 55) : 0);

function canvasTexture(width, height, draw) {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function buildSky() {
  const uniforms = {time: {value: 0}, flash: {value: 0}, tint: {value: new THREE.Color(0x000000)}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), new THREE.ShaderMaterial({uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time, flash; uniform vec3 tint; varying vec3 way;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(way);
        float high = clamp(d.y, 0.0, 1.0);
        vec3 colour = mix(vec3(0.075, 0.125, 0.27), vec3(0.012, 0.028, 0.095), pow(high, 0.55));
        colour += vec3(0.17, 0.14, 0.24) * exp(-abs(d.y - 0.02) * 9.0);
        vec2 p = d.xz / (abs(d.y) + 0.18);
        float cloud = soft(p * 1.7 + time * 0.03) * 0.55 + soft(p * 4.1 - time * 0.05) * 0.3 + soft(p * 9.0) * 0.15;
        colour = mix(colour, vec3(0.05, 0.07, 0.15) + vec3(0.09, 0.07, 0.11) * exp(-high * 4.0), smoothstep(0.45, 0.8, cloud) * 0.85);
        colour += tint * exp(-high * 3.5) + vec3(0.6, 0.7, 1.0) * flash * smoothstep(0.35, 0.8, cloud);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  dome.frustumCulled = false;
  return {dome, uniforms};
}

// The cable with its pylons; its current shows the song's wave as it is. The spark is a hot knot that runs along it
export function buildCable(random) {
  const group = new THREE.Group();
  const iron = [];
  for (let n = 0; n < CABLE.pylons; n += 1) {
    const angle = n / CABLE.pylons * Math.PI * 2;
    const parts = [new THREE.CylinderGeometry(0.16, 0.34, CABLE.high + 1.2, 8).translate(0, (CABLE.high + 1.2) / 2, 0), new THREE.TorusGeometry(0.35, 0.09, 6, 14).translate(0, CABLE.high + 1.4, 0),
      new THREE.CylinderGeometry(0.1, 0.1, 2, 6).rotateZ(0.7).translate(0.6, CABLE.high - 0.8, 0)];
    for (const part of parts) iron.push(part.rotateY(-angle).translate(...onRing(angle, CABLE.radius).toArray()));
  }
  group.add(new THREE.Mesh(mergeGeometries(iron), new THREE.MeshStandardMaterial({color: 0x39404e, roughness: 0.4, metalness: 0.8})));
  const sag = (angle) => {
    const share = ((angle / (Math.PI * 2) * CABLE.pylons) % 1 + 1) % 1;
    return CABLE.high + 1.1 - 4 * share * (1 - share) * 1.6;
  };
  const points = Array.from({length: 1441}, (_, n) => onRing(n / 1440 * Math.PI * 2, CABLE.radius, sag(n / 1440 * Math.PI * 2)));
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 1440, 0.09, 6), new THREE.MeshStandardMaterial({color: 0x05060a, roughness: 0.3, metalness: 0.8}));
  group.add(wire);
  const COUNT = 700;
  const current = new THREE.BufferGeometry();
  current.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 2 * 3), 3));
  current.setIndex(Array.from({length: COUNT - 1}, (_, n) => [n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2]).flat());
  const currentMaterial = new THREE.MeshBasicMaterial({color: new THREE.Color(0.4, 1.2, 2.4), side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false});
  const flow = new THREE.Mesh(current, currentMaterial);
  flow.frustumCulled = false;
  const knot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 2), new THREE.MeshBasicMaterial({color: new THREE.Color(4.5, 3.2, 2)}));
  const prongs = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(18 * 6), 3)),
    new THREE.LineBasicMaterial({color: new THREE.Color(4, 4, 6)}));
  prongs.frustumCulled = false;
  const light = new THREE.PointLight(0xffc890, 0, 30, 1.4);
  group.add(flow, knot, prongs, light);
  const point = new THREE.Vector3();
  // the wave lies along the cable from behind the spark to before it
  const show = (t, angle, wave, strength, colour, isFree = true) => {
    knot.visible = prongs.visible = isFree;
    const position = current.attributes.position;
    for (let n = 0; n < COUNT; n += 1) {
      const share = n / (COUNT - 1), at = angle - 1.1 + share * 1.4;
      const value = wave[Math.floor(share * 127)] ?? 0;
      const near = Math.sin(Math.PI * share);
      const high = sag(at) + value * 4.5 * near;
      for (const edge of [0, 1]) position.setXYZ(n * 2 + edge, ...onRing(at, CABLE.radius + 0.12, high + (edge - 0.5) * (0.12 + 0.12 * near), point).toArray());
    }
    position.needsUpdate = true;
    currentMaterial.color.set(colour).multiplyScalar(1.1 + strength * 1.6);
    onRing(angle, CABLE.radius, sag(angle), knot.position);
    knot.scale.setScalar(0.7 + strength * 0.8);
    light.position.copy(knot.position);
    light.intensity = isFree ? 30 + strength * 60 : 0;
    knot.material.color.setRGB(4.5, 3.2, 2);
    const spikes = prongs.geometry.attributes.position;
    for(let n = 0; n < 18; n += 1) {
      const seed = Math.floor(t * 24) * 7.31 + n * 3.17;
      const way = point.set(Math.sin(seed * 1.7), Math.sin(seed * 2.9 + 1), Math.sin(seed * 4.3 + 2)).normalize().multiplyScalar(0.8 + strength * 2 * Math.abs(Math.sin(seed)));
      spikes.setXYZ(n * 2, ...knot.position.toArray());
      spikes.setXYZ(n * 2 + 1, knot.position.x + way.x, knot.position.y + way.y, knot.position.z + way.z);
    }
    spikes.needsUpdate = true;
  };
  // a spark close to the eye would white out the picture: it is made small and mild there; call after `show`, when the eye is placed
  const near = (eye) => {
    const k = Math.min(1, Math.max(0, (eye.distanceTo(knot.position) - 4) / 24));
    knot.scale.multiplyScalar(0.2 + 0.8 * k);
    knot.material.color.multiplyScalar(0.25 + 0.75 * k);
    prongs.visible &&= k > 0.25;
    light.intensity *= 0.3 + 0.7 * k;
  };
  return {group, show, near, sag};
}

// Sixty-four tall glass pipes of a dead sign, whose gas climbs by its band; three such rows stand on the inner hill
export function buildPipes() {
  const places = [0.35, 2.45, 4.55];
  const count = places.length * 64;
  const geometry = new THREE.CylinderGeometry(0.16, 0.16, 1, 10, 1, true).translate(0, 0.5, 0);
  const level = new THREE.InstancedBufferAttribute(new Float32Array(count), 1), band = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute("aLevel", level);
  geometry.setAttribute("aBand", band);
  const uniforms = {power: {value: 1}, low: {value: new THREE.Color()}, mid: {value: new THREE.Color()}, high: {value: new THREE.Color()}};
  const material = new THREE.ShaderMaterial({uniforms,
    vertexShader: `attribute float aLevel, aBand; varying float vHigh, vLevel, vBand; varying vec3 vNormal_, vLook;
      void main() { vHigh = position.y; vLevel = aLevel; vBand = aBand;
        vec4 seen = viewMatrix * instanceMatrix * vec4(position, 1.0); vNormal_ = normalize(mat3(viewMatrix) * mat3(instanceMatrix) * normal); vLook = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float power; uniform vec3 low, mid, high; varying float vHigh, vLevel, vBand; varying vec3 vNormal_, vLook;
      void main() {
        float facing = clamp(abs(dot(normalize(vNormal_), normalize(vLook))), 0.0, 1.0);
        vec3 glass = vec3(0.012, 0.018, 0.035) + vec3(0.12, 0.17, 0.28) * pow(1.0 - facing, 3.0) * 0.5;
        vec3 gas = mix(mix(low, mid, smoothstep(0.0, 0.5, vBand)), high, smoothstep(0.5, 1.0, vBand));
        float on = step(vHigh, vLevel);
        float head = smoothstep(0.035, 0.0, abs(vHigh - vLevel));
        gl_FragColor = vec4(glass + gas * on * (0.6 + 1.3 * facing) * power + vec3(2.0) * head * power, 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const place = new THREE.Object3D();
  const rails = [];
  places.forEach((angle, row) => {
    for (let n = 0; n < 64; n += 1) {
      const at = angle + (n - 31.5) * 0.0105;
      onRing(at, 58.6, 0.3, place.position);
      place.scale.set(1, 7.5 + 3.5 * Math.sin(Math.PI * n / 63), 1);      // the pipes of an organ-shaped sign, tallest in the middle
      place.updateMatrix();
      mesh.setMatrixAt(row * 64 + n, place.matrix);
      band.setX(row * 64 + n, n / 63);
      rails.push(new THREE.BoxGeometry(0.66, 0.5, 0.66).translate(...onRing(at, 58.6, 0.25).toArray()));
    }
  });
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh, new THREE.Mesh(mergeGeometries(rails), new THREE.MeshStandardMaterial({color: 0x2a2f3c, roughness: 0.4, metalness: 0.8})));
  return {group, places, show(read, power, tints) {
    for (let n = 0; n < count; n += 1) level.setX(n, 0.04 + 0.96 * read((n % 64) / 63));
    level.needsUpdate = true;
    uniforms.power.value = power;
    uniforms.low.value.set(tints[0]);
    uniforms.mid.value.set(tints[1]);
    uniforms.high.value.set(tints[2]);
  }};
}

export function buildRain(random) {
  const COUNT = 2200;
  const list = new Float32Array(COUNT * 6), end = new Float32Array(COUNT * 2);
  for (let n = 0; n < COUNT; n += 1) {
    const at = [(random() - 0.5) * 90, random() * 50, (random() - 0.5) * 90];
    list.set([...at, ...at], n * 6);
    end.set([0, 1], n * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  geometry.setAttribute("aEnd", new THREE.BufferAttribute(end, 1));
  const uniforms = {time: {value: 0}, middle: {value: new THREE.Vector3()}, amount: {value: 1}};
  const rain = new THREE.LineSegments(geometry, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aEnd; uniform float time; uniform vec3 middle; varying float vShine;
      void main() {
        vec3 place = position;
        place.y = mod(position.y - time * 34.0, 50.0) + aEnd * 1.3;
        place.xz = mod(position.xz - middle.xz + 45.0, 90.0) - 45.0 + middle.xz + vec2(aEnd * 0.12, 0.0);
        place.y += max(middle.y - 25.0, 0.0);
        vec4 seen = viewMatrix * vec4(place, 1.0);
        vShine = aEnd * smoothstep(60.0, 8.0, -seen.z);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: "uniform float amount; varying float vShine; void main() { gl_FragColor = vec4(vec3(0.28, 0.38, 0.6) * vShine * amount * 0.55, 1.0); }"}));
  rain.frustumCulled = false;
  return {rain, uniforms};
}

// The guests, one a view at most: a moth on a tube, an owl on a pylon, a lamp man's ladder left against a sign, a frog in a puddle of light; and
// the name scratched into the grey paint of an old frame
export function buildGuests(random) {
  const wood = new THREE.MeshStandardMaterial({color: 0x6a4a30, roughness: 0.9});
  const ladder = new THREE.Group();
  for (const x of [-0.7, 0.7]) ladder.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 9, 0.22), wood));
  ladder.children.forEach((rail, n) => { rail.position.set(n ? 0.7 : -0.7, 4.5, 0); });
  for (let n = 0; n < 11; n += 1) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.4, 7).rotateZ(Math.PI / 2), wood);
    rung.position.set(0, 0.6 + n * 0.78, 0);
    ladder.add(rung);
  }

  const feather = new THREE.MeshStandardMaterial({color: 0x57483a, roughness: 1, flatShading: true});
  const owl = new THREE.Group();
  const part = (geometry, material, x, y, z, parent = owl) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  part(new THREE.SphereGeometry(0.7, 20, 16).scale(0.9, 1.25, 0.85), feather, 0, 0.8, 0);
  const owlHead = part(new THREE.SphereGeometry(0.55, 20, 16).scale(1.05, 0.95, 0.95), feather, 0, 1.95, 0);
  for (const side of [-1, 1]) {
    part(new THREE.ConeGeometry(0.16, 0.45, 6), feather, 0.34 * side, 0.55, 0, owlHead).rotation.z = -0.35 * side;
    part(new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({color: new THREE.Color(3, 1.8, 0.3)}), 0.22 * side, 0.02, 0.53, owlHead);
    part(new THREE.CircleGeometry(0.07, 14), new THREE.MeshBasicMaterial({color: 0x000000}), 0.22 * side, 0.02, 0.54, owlHead);
    for (let n = 0; n < 5; n += 1) part(new THREE.ConeGeometry(0.14, 0.95 - n * 0.08, 5).rotateX(Math.PI), feather, side * (0.55 - n * 0.02), 0.75 - n * 0.12, -0.05 - n * 0.09).rotation.z = side * 0.14;
  }
  part(new THREE.ConeGeometry(0.09, 0.24, 6).rotateX(Math.PI), new THREE.MeshStandardMaterial({color: 0xc8a040}), 0, -0.13, 0.56, owlHead);

  // a moth: a long fore wing and a round hind wing a side, with veins, bands, an eye spot and a ragged fringe, a furry body and two feelers
  const painted = canvasTexture(256, 256, (pen) => {
    const wing = (points, fill) => {
      pen.beginPath();
      points.forEach(([x, y], n) => (n ? pen.lineTo(x, y) : pen.moveTo(x, y)));
      pen.closePath();
      pen.fillStyle = fill;
      pen.fill();
    };
    wing([[4, 120], [60, 70], [150, 22], [232, 14], [250, 44], [214, 92], [150, 122], [70, 134]], "#b7a183");
    wing([[6, 134], [90, 134], [160, 150], [182, 196], [150, 238], [96, 236], [50, 200]], "#8f7a66");
    pen.lineCap = "round";
    for (const [x, y] of [[232, 18], [244, 42], [212, 88], [160, 116], [130, 30], [178, 192], [148, 232], [98, 230]]) {
      pen.strokeStyle = "rgba(60,44,32,0.75)";
      pen.lineWidth = 2.5;
      pen.beginPath();
      pen.moveTo(6, y < 130 ? 122 : 136);
      pen.quadraticCurveTo(x * 0.5, y * 0.75 + 30, x, y);
      pen.stroke();
    }
    for (let n = 0; n < 1400; n += 1) { pen.globalCompositeOperation = "source-atop"; pen.fillStyle = `rgba(${random() < 0.5 ? "50,36,26" : "232,216,188"},0.45)`; pen.fillRect(random() * 256, random() * 256, 3, 3); }
    pen.strokeStyle = "rgba(66,46,32,0.7)";
    pen.lineWidth = 9;
    for (const r of [96, 158]) { pen.beginPath(); pen.arc(0, 128, r, -0.75, 0.75); pen.stroke(); }
    for (const [r, fill] of [[17, "#2a1c14"], [10, "#d9a44a"], [4, "#120c08"]]) { pen.fillStyle = fill; pen.beginPath(); pen.arc(176, 58, r, 0, 7); pen.fill(); }
    pen.globalCompositeOperation = "source-over";
  });
  const dust = new THREE.MeshStandardMaterial({map: painted, emissiveMap: painted, emissive: 0x6a5a48, roughness: 1, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5});
  const moth = new THREE.Group();
  const wings = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15).translate(0.575, 0, 0), dust);
    wing.scale.x = side;
    pivot.add(wing);
    moth.add(pivot);
    return pivot;
  });
  moth.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.5, 4, 8).translate(0, -0.08, 0.02), feather));
  part(new THREE.SphereGeometry(0.11, 10, 8), feather, 0, 0.29, 0.03, moth);
  for (const side of [-1, 1]) {
    const feeler = new THREE.CatmullRomCurve3([[0.04 * side, 0.34, 0.03], [0.14 * side, 0.56, 0.08], [0.3 * side, 0.68, 0.06]].map((spot) => new THREE.Vector3(...spot)));
    moth.add(new THREE.Mesh(new THREE.TubeGeometry(feeler, 10, 0.014, 4), feather));
  }

  const skin = new THREE.MeshStandardMaterial({color: 0x2f7a3c, roughness: 0.25, metalness: 0.1});
  const frog = new THREE.Group();
  part(new THREE.SphereGeometry(0.6, 20, 14).scale(1.2, 0.65, 1), skin, 0, 0.5, 0, frog);
  part(new THREE.SphereGeometry(0.38, 18, 12).scale(1.1, 0.7, 1), skin, 0.6, 0.82, 0, frog);
  for (const side of [-1, 1]) {
    part(new THREE.SphereGeometry(0.15, 12, 10), skin, 0.68, 1.1, 0.24 * side, frog);
    part(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 1.6, 0.2)}), 0.78, 1.14, 0.27 * side, frog);
    part(new THREE.CapsuleGeometry(0.17, 0.7, 4, 8).rotateZ(1.2), skin, -0.35, 0.35, 0.65 * side, frog);
    part(new THREE.CapsuleGeometry(0.09, 0.5, 4, 8).rotateZ(0.3), skin, 0.6, 0.27, 0.45 * side, frog);
  }

  const scratched = canvasTexture(512, 256, (pen) => {
    pen.fillStyle = "#343a47";                                // old grey paint, the letters scratched through it with a nail
    pen.fillRect(0, 0, 512, 256);
    for (let n = 0; n < 900; n += 1) { pen.fillStyle = `rgba(${random() < 0.5 ? "30,34,44" : "160,166,178"},${0.15 + random() * 0.3})`; pen.fillRect(random() * 512, random() * 256, 1 + random() * 14, 1 + random() * 4); }
    pen.strokeStyle = "rgba(186,194,210,0.8)";
    pen.lineCap = "round";
    const letters = {P: [[0, 100, 0, 0, 40, 0, 52, 18, 40, 46, 0, 50]], J: [[10, 0, 55, 0], [40, 0, 38, 82, 22, 100, 0, 84]], A: [[0, 100, 28, 0, 56, 100], [12, 62, 44, 62]],
      B: [[0, 100, 0, 0, 38, 4, 46, 22, 34, 46, 0, 50, 42, 54, 52, 76, 38, 98, 0, 100]], S: [[50, 10, 26, 0, 4, 18, 14, 44, 42, 56, 50, 82, 28, 100, 2, 90]], I: [[8, 0, 8, 100]]};
    let x = 48;
    for (const letter of "PJ ABSI") {
      for (const stroke of letters[letter] ?? []) {
        for (let pass = 0; pass < 3; pass += 1) {
          pen.lineWidth = 1 + random() * 2.5;
          pen.beginPath();
          for (let n = 0; n < stroke.length; n += 2) pen[n ? "lineTo" : "moveTo"](x + stroke[n] + (random() - 0.5) * 13, 78 + stroke[n + 1] + (random() - 0.5) * 16 + x * 0.05);
          pen.stroke();
        }
      }
      x += letter === " " ? 34 : letter === "I" ? 30 : 74;
    }
  });
  const name = new THREE.Group();
  name.add(new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.8, 0.2), new THREE.MeshStandardMaterial({color: 0x262b36, roughness: 0.5, metalness: 0.7})));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.4), new THREE.MeshStandardMaterial({map: scratched, roughness: 0.7, emissiveMap: scratched, emissive: 0x14181f}));
  face.position.z = 0.12;
  name.add(face);
  return {ladder, owl, owlHead, moth, wings, frog, name};
}
