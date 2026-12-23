// The solid things of the map: the brass compass, the walls of ink that show the sound, the roads that stand up like ropes,
// the storm of torn-off roads, and the guests (a moth of burnt paper, a paper ship, a lost shoe, a crow).
import * as THREE from "three";

const {sin, cos, PI} = Math;
const clamp01 = (value) => Math.min(1, Math.max(0, value));

function buildCanvasTexture(wide, high, draw) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, {width: wide, height: high});
  draw(canvas.getContext("2d"));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// old brass: scratches and dark spots
function buildWear(random, base, marks) {
  return buildCanvasTexture(512, 512, (pen) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, 512, 512);
    for (let number = 0; number < 900; number += 1) {
      pen.strokeStyle = marks[number % marks.length];
      pen.lineWidth = random() * 1.6;
      pen.beginPath();
      const [x, y, turn, long] = [random() * 512, random() * 512, random() * PI, random() ** 3 * 90];
      pen.moveTo(x, y);
      pen.lineTo(x + cos(turn) * long, y + sin(turn) * long);
      pen.stroke();
      pen.fillStyle = "rgba(60,35,10,0.14)";
      pen.beginPath();
      pen.arc(random() * 512, random() * 512, random() ** 3 * 22, 0, PI * 2);
      pen.fill();
    }
  });
}

export const COMPASS_RADIUS = 3.4;

// A compass as large as a cart wheel. It stands on its rim, its face looks along the group's +z, and `dial` turns as it rolls
export function buildCompass(random) {
  const wear = buildWear(random, "#c9973f", ["rgba(255,235,180,0.5)", "rgba(90,55,15,0.5)"]);
  const brass = new THREE.MeshStandardMaterial({map: wear, metalness: 0.85, roughness: 0.32, side: THREE.DoubleSide});
  const darkBrass = new THREE.MeshStandardMaterial({map: wear, color: 0x8a6a3a, metalness: 0.8, roughness: 0.45});
  const wheel = new THREE.Group();
  const profile = [[0, -0.85], [2.6, -0.85], [2.95, -0.75], [3.1, -0.9], [3.34, -0.72], [3.4, -0.4], [3.27, -0.26], [3.4, -0.1], [3.4, 0.45], [3.25, 0.8], [3.05, 0.9], [2.88, 0.72], [2.74, 0.9], [2.62, 0.84], [2.56, 0.4]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  wheel.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 80).rotateX(PI / 2), brass));
  for (let number = 0; number < 28; number += 1) {                          // the notched grip round the rim
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.5), darkBrass);
    const angle = number / 28 * PI * 2;
    notch.position.set(cos(angle) * 3.4, sin(angle) * 3.4, 0.16);
    notch.rotation.z = angle;
    wheel.add(notch);
  }
  const face = buildCanvasTexture(1024, 1024, (pen) => {
    const shade = pen.createRadialGradient(512, 512, 40, 512, 512, 512);
    shade.addColorStop(0, "#f2e3bc");
    shade.addColorStop(1, "#b9965c");
    pen.fillStyle = shade;
    pen.fillRect(0, 0, 1024, 1024);
    pen.strokeStyle = pen.fillStyle = "#3a200e";
    for (const radius of [490, 420, 190]) { pen.lineWidth = 5; pen.beginPath(); pen.arc(512, 512, radius, 0, PI * 2); pen.stroke(); }
    for (let mark = 0; mark < 120; mark += 1) {
      pen.lineWidth = mark % 5 ? 3 : 8;
      pen.beginPath();
      pen.moveTo(512 + cos(mark / 120 * PI * 2) * 420, 512 + sin(mark / 120 * PI * 2) * 420);
      pen.lineTo(512 + cos(mark / 120 * PI * 2) * (mark % 5 ? 455 : 480), 512 + sin(mark / 120 * PI * 2) * (mark % 5 ? 455 : 480));
      pen.stroke();
    }
    pen.font = "bold 92px Georgia";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    ["N", "E", "S", "W"].forEach((letter, place) => {
      const angle = place * PI / 2 - PI / 2;
      pen.fillText(letter, 512 + cos(angle) * 340, 512 + sin(angle) * 340);
      pen.beginPath();
      pen.moveTo(512 + cos(angle + PI / 4) * 410, 512 + sin(angle + PI / 4) * 410);
      pen.lineTo(512 + cos(angle + PI / 4 + 0.3) * 80, 512 + sin(angle + PI / 4 + 0.3) * 80);
      pen.lineTo(512 + cos(angle + PI / 4 - 0.3) * 80, 512 + sin(angle + PI / 4 - 0.3) * 80);
      pen.fill();
    });
    for (let spot = 0; spot < 90; spot += 1) {
      pen.fillStyle = "rgba(110,70,20,0.12)";
      pen.beginPath();
      pen.arc(random() * 1024, random() * 1024, random() ** 2 * 60, 0, PI * 2);
      pen.fill();
    }
  });
  const dial = new THREE.Mesh(new THREE.CircleGeometry(2.6, 72), new THREE.MeshStandardMaterial({map: face, roughness: 0.7}));
  dial.position.z = 0.42;
  wheel.add(dial);
  const needle = new THREE.Group();
  for (const [way, colour] of [[1, 0xc4361c], [-1, 0x2c3a48]]) {
    const shape = new THREE.Shape([new THREE.Vector2(0, way * 2.25), new THREE.Vector2(0.27, 0), new THREE.Vector2(-0.27, 0)]);
    needle.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {depth: 0.05, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05}),
      new THREE.MeshStandardMaterial({color: colour, metalness: 0.6, roughness: 0.3})));
  }
  needle.position.z = 0.56;
  wheel.add(needle);
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), brass);
  pin.position.z = 0.66;
  wheel.add(pin);
  const scratches = buildCanvasTexture(512, 512, (pen) => {
    pen.strokeStyle = "rgba(255,255,255,0.45)";
    for (let number = 0; number < 70; number += 1) {
      pen.lineWidth = random() * 1.5;
      pen.beginPath();
      const [x, y] = [random() * 512, random() * 512];
      pen.moveTo(x, y);
      pen.quadraticCurveTo(x + random() * 60 - 30, y + random() * 60 - 30, x + random() * 100 - 50, y + random() * 100 - 50);
      pen.stroke();
    }
    pen.lineWidth = 5;                                                       // one crack
    pen.beginPath();
    pen.moveTo(90, 120);
    for (const [x, y] of [[180, 170], [200, 250], [290, 280], [330, 390], [430, 440]]) pen.lineTo(x, y);
    pen.stroke();
  });
  const glass = new THREE.Mesh(new THREE.SphereGeometry(5.6, 48, 12, 0, PI * 2, 0, 0.485).rotateX(PI / 2),
    new THREE.MeshStandardMaterial({map: scratches, transparent: true, opacity: 0.34, roughness: 0.05, metalness: 0.2, depthWrite: false}));
  glass.position.z = 0.78 - 5.6 * cos(0.485);
  wheel.add(glass);
  return {wheel, needle, glass};
}

// The map's drawn mountains rising out of the paper, one for each band of the sound, each apart from the next
export function buildPeaks(random) {
  const COUNT = 18;
  const profile = [[1, 0], [0.82, 0.13], [0.7, 0.2], [0.52, 0.42], [0.42, 0.5], [0.3, 0.68], [0.17, 0.83], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y));
  const geometry = new THREE.LatheGeometry(profile, 22);
  const points = geometry.attributes.position;
  for (let index = 0; index < points.count; index += 1) {
    const [x, y, z] = [points.getX(index), points.getY(index), points.getZ(index)];
    const turn = Math.atan2(z, x);
    const rough = 1 + sin(turn * 3 + y * 5) * 0.34 + sin(turn * 7 - y * 13) * 0.14;        // ridges and gullies, never a cone
    points.setXYZ(index, x * rough, y * (1 + sin(turn * 2 + 1) * 0.08 * (y < 0.9 ? 1 : 0)), z * rough);
  }
  geometry.computeVertexNormals();
  const levels = new Float32Array(COUNT);
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {shine: {value: 0}, night: {value: 0}},
    vertexShader: `attribute float aLevel; varying vec3 vLocal, vNormal_, vView; varying float vLevel, vWhich;
      void main() {
        vLocal = position; vLevel = aLevel; vWhich = float(gl_InstanceID);
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vNormal_ = normalize(mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
        vView = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float shine, night; varying vec3 vLocal, vNormal_, vView; varying float vLevel, vWhich;
      void main() {
        vec3 normal = normalize(vNormal_);
        float turn = atan(vLocal.z, vLocal.x);
        // as a mapmaker draws a hill: pale paper, strokes down the shaded flank, a firm outline
        float sunlit = max(dot(normal, normalize(vec3(-0.5, 0.55, 0.4))), 0.0);
        float hatch = smoothstep(0.55, 0.9, abs(sin(turn * 34.0 + sin(vLocal.y * 23.0 + vWhich) * 0.8))) * smoothstep(0.55, 0.1, sunlit);
        float ring = smoothstep(0.1, 0.02, abs(fract(vLocal.y * 6.0 + sin(turn * 5.0 + vWhich) * 0.2) - 0.5));
        float edge = smoothstep(0.42, 0.2, abs(dot(normal, normalize(vView))));
        vec3 paper = mix(vec3(0.16, 0.07, 0.025), vec3(0.6, 0.36, 0.13), sunlit) * (0.75 + vLocal.y * 0.35);
        vec3 colour = mix(paper, vec3(0.04, 0.017, 0.01), max(max(hatch * 0.9, ring * 0.55), edge));
        colour = mix(colour, vec3(0.9, 0.85, 0.75) * (0.55 + sunlit * 0.55), smoothstep(0.76, 0.8, vLocal.y + sin(turn * 9.0 + vWhich) * 0.05));
        colour += vec3(1.8, 0.5, 0.03) * smoothstep(0.7, 1.0, vLocal.y) * smoothstep(0.35, 0.85, vLevel) * (0.8 + shine);
        gl_FragColor = vec4(colour * (1.0 - night * 0.45), 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, COUNT);
  mesh.frustumCulled = false;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
  const turns = Array.from({length: COUNT}, () => random() * PI * 2);
  const dummy = new THREE.Object3D();
  // `footAt(share)` gives [x, y, z] along the curve, `levelAt(share)` how loud that band is, `space` the room from one to the next
  const set = (footAt, levelAt, space) => {
    for (let number = 0; number < COUNT; number += 1) {
      const share = (number + 0.5) / COUNT;
      const level = clamp01(levelAt(share));
      const [x, y, z] = footAt(share);
      levels[number] = level;
      dummy.position.set(x, y - 0.5, z);
      dummy.rotation.set(0, turns[number], 0);
      dummy.scale.set(space * 0.68, 1.4 + level ** 1.8 * 13, space * 0.62);
      dummy.updateMatrix();
      mesh.setMatrixAt(number, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    geometry.attributes.aLevel.needsUpdate = true;
  };
  return {mesh, set, material};
}

function buildRoadTexture(random) {
  return buildCanvasTexture(256, 1024, (pen) => {
    pen.fillStyle = "#c9a262";
    pen.fillRect(0, 0, 256, 1024);
    for (let number = 0; number < 2600; number += 1) {
      pen.fillStyle = number % 2 ? "rgba(255,240,200,0.25)" : "rgba(110,70,25,0.2)";
      pen.fillRect(random() * 256, random() * 1024, 2, 3 + random() * 16);
    }
    // the map's sign for a road: two firm rails and a broad dashed line between them
    pen.strokeStyle = "#1e0d04";
    pen.lineWidth = 24;
    for (const x of [30, 226]) { pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x, 1024); pen.stroke(); }
    pen.strokeStyle = "#9a2410";
    pen.setLineDash([78, 50]);
    pen.lineWidth = 36;
    pen.beginPath();
    pen.moveTo(128, 0);
    pen.lineTo(128, 1024);
    pen.stroke();
  });
}

// Roads of the map that peel off the paper: the first part still lies flat on it, the rest has come loose and whips like a cable
export function buildRopes(random) {
  const COUNT = 7, STEPS = 80, LONG = 40;
  const texture = buildRoadTexture(random);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 3);
  const material = new THREE.MeshStandardMaterial({map: texture, roughness: 0.85, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.03});
  const group = new THREE.Group();
  const ropes = Array.from({length: COUNT}, () => {
    const geometry = new THREE.PlaneGeometry(1, 1, 1, STEPS);
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, lean: random() * 2 - 1, turn: random() * PI * 2, long: 0.7 + random() * 0.6};
  });
  // `startAt(share)` gives where road `share` begins, `run` the way it goes on the paper, `heightAt(x, z)` the paper's height
  const set = (t, startAt, run, heightAt, levelAt, rise) => ropes.forEach((rope, number) => {
    const share = (number + 0.5) / COUNT;
    const [startX, startZ] = startAt(share);
    const level = levelAt(share);
    const points = rope.mesh.geometry.attributes.position;
    const across = [-run[1], run[0]];
    const peel = 0.42 - level * 0.2;                      // the louder its band, the more of the road has come loose
    for (let step = 0; step <= STEPS; step += 1) {
      const u = step / STEPS;
      const free = Math.max(0, u - peel) / (1 - peel);
      const wave = u * 12 - t * (7 + number % 3 * 1.3) + rope.turn;
      const whip = sin(wave) * free * (2 + level * 6) + rope.lean * free * free * 5;
      const along = u * LONG - free * free * LONG * 0.3;
      const x = startX + run[0] * along + across[0] * (whip + sin(u * 9 + rope.turn) * 1.2);
      const z = startZ + run[1] * along + across[1] * (whip + sin(u * 9 + rope.turn) * 1.2);
      const height = free ** 1.3 * (9 + level * 17) * rope.long * rise + cos(wave) * free * (1 + level * 4) * rise;
      const y = heightAt(x, z) + 0.2 + Math.max(0, height);
      const twist = sin(free * 6 - t * 3 + rope.turn) * free * 1.1;
      for (const [corner, edge] of [[0, -1], [1, 1]]) {
        points.setXYZ(step * 2 + corner, x + across[0] * edge * 1.4 * cos(twist), y + edge * 1.4 * sin(twist), z + across[1] * edge * 1.4 * cos(twist));
      }
    }
    points.needsUpdate = true;
    rope.mesh.geometry.computeVertexNormals();
  });
  return {group, set};
}

const funnelWide = (up) => 2.5 + 27 * up ** 1.7;                  // how wide the twister is at the share `up` of its height
const FUNNEL_HIGH = 52;

// Hundreds of torn-off pieces of road that rise, twist into a funnel and lie down again as a new country
export function buildStorm(random) {
  const COUNT = 620;
  const geometry = new THREE.PlaneGeometry(2.1, 11, 2, 10).rotateX(-PI / 2);
  const points = geometry.attributes.position;
  for (let index = 0; index < points.count; index += 1) {
    const [x, z] = [points.getX(index), points.getZ(index)];
    points.setY(index, sin(z * 0.55) * 0.75 + x * sin(z * 0.3) * 0.25);
    if (Math.abs(z) > 5) points.setZ(index, z + (random() - 0.5) * 1.8);      // torn ends
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({map: buildRoadTexture(random), roughness: 0.85, side: THREE.DoubleSide}), COUNT);
  mesh.frustumCulled = false;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
  const list = Array.from({length: COUNT}, (_, number) => ({
    from: [(random() - 0.5) * 120, (random() - 0.5) * 120], to: [(random() - 0.5) * 150, (random() - 0.5) * 150], turn: random() * PI * 2, lastTurn: random() * PI * 2,
    radius: 9 + random() ** 0.7 * 34, high: random(), late: random(), spin: random() * 6 - 3, long: 0.55 + random() * 0.9, number}));
  const dummy = new THREE.Object3D();
  const ease = (value) => { const v = Math.min(1, Math.max(0, value)); return v * v * (3 - 2 * v); };
  // `share` goes 0 to 1 over the event, `spun` is how far the storm has turned, `groundAt(x, z)` the height there
  const set = (share, spun, groundAt) => {
    for (const piece of list) {
      const up = ease((share - piece.late * 0.18) / 0.18);
      const down = ease((share - 0.66 - piece.late * 0.14) / 0.2);
      const air = up * (1 - down);
      // on the wall of the funnel, lying along the way it turns, faster low down
      const angle = piece.turn + spun * (3.4 - piece.high * 1.8);
      const radius = funnelWide(piece.high) * (0.88 + piece.radius * 0.006);
      const home = [piece.from[0] + (piece.to[0] - piece.from[0]) * down, piece.from[1] + (piece.to[1] - piece.from[1]) * down];
      const x = home[0] + (cos(angle) * radius + sin(spun * 0.6 + piece.high * 3) * 4 * piece.high - home[0]) * air;
      const z = home[1] + (sin(angle) * radius + cos(spun * 0.5 + piece.high * 3) * 4 * piece.high - home[1]) * air;
      const ground = groundAt(x, z) + 0.9;
      dummy.position.set(x, ground + (2 + piece.high * FUNNEL_HIGH - ground) * air, z);
      const tumble = 1 - air;
      dummy.rotation.set(-0.3 * air + sin(spun * 2 + piece.number) * 0.18 * air, piece.turn * tumble + (piece.lastTurn - piece.turn) * down - angle * air, 0.75 * air, "YXZ");
      dummy.scale.set(1 - air * 0.3, 1, piece.long * (1 - air * 0.45 + piece.high * air * 0.9));
      dummy.updateMatrix();
      mesh.setMatrixAt(piece.number, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    funnel.visible = share > 0.08 && share < 0.86;
    cone.uniforms.turned.value = spun;
    cone.uniforms.much.value = ease((share - 0.08) / 0.2) * (1 - ease((share - 0.66) / 0.2));
  };
  // the dust the twister drags round, so that its funnel is seen whole
  const shape = new THREE.CylinderGeometry(1, 1, 1, 72, 40, true).translate(0, 0.5, 0);
  const spots = shape.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const up = spots.getY(index);
    const wide = funnelWide(up) * 0.9;
    spots.setXYZ(index, spots.getX(index) * wide, up * FUNNEL_HIGH, spots.getZ(index) * wide);
  }
  const cone = new THREE.ShaderMaterial({uniforms: {turned: {value: 0}, much: {value: 0}}, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `uniform float turned; varying vec2 vUv;
      void main() { vUv = uv; vec3 at = position; at.x += sin(turned * 0.6 + uv.y * 3.0) * 4.0 * uv.y; at.z += cos(turned * 0.5 + uv.y * 3.0) * 4.0 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0); }`,
    fragmentShader: `uniform float turned, much; varying vec2 vUv;
      void main() {
        float a = vUv.x * 6.2832;
        float streak = sin(a * 7.0 + vUv.y * 26.0 - turned * 7.0) * 0.5 + sin(a * 13.0 + vUv.y * 41.0 - turned * 11.0) * 0.3 + sin(a * 3.0 - vUv.y * 9.0 - turned * 4.0) * 0.2;
        float dust = smoothstep(-0.35, 0.8, streak);
        vec3 colour = mix(vec3(0.16, 0.07, 0.04), vec3(0.62, 0.4, 0.2), dust);
        colour = mix(colour, vec3(1.0, 0.35, 0.04), smoothstep(0.25, 0.0, vUv.y));
        gl_FragColor = vec4(colour, (0.22 + dust * 0.5) * much * smoothstep(1.0, 0.75, vUv.y));
      }`});
  const funnel = new THREE.Mesh(shape, cone);
  funnel.frustumCulled = false;
  funnel.visible = false;
  return {mesh, funnel, set};
}

// thin three-sided hairs standing out of a ball, all in one piece
function addFur(corners, random, centre, radii, count, long) {
  const [root, tip, side] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let number = 0; number < count; number += 1) {
    const way = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize();
    root.set(centre[0] + way.x * radii[0] * 0.9, centre[1] + way.y * radii[1] * 0.9, centre[2] + way.z * radii[2] * 0.9);
    tip.copy(way).multiplyScalar(long * (0.5 + random())).add(root);
    tip.z -= long * 0.6;                                          // the fur lies toward the tail
    side.set(random() - 0.5, random() - 0.5, random() - 0.5).cross(way).normalize().multiplyScalar(0.03);
    corners.push(root.x + side.x, root.y + side.y, root.z + side.z, root.x - side.x, root.y - side.y, root.z - side.z, tip.x, tip.y, tip.z);
  }
}

// A wing as a sheet between its front and hind rim, `u` out from the body and `v` across it, closing round at the tip
function buildMothWing(wide, front, hind, hindWing) {
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 10);
  const points = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let index = 0; index < points.count; index += 1) {
    const [u, v] = [uv.getX(index), uv.getY(index)];
    const middle = (front(u) + hind(u)) / 2;
    const half = (front(u) - hind(u)) / 2 * Math.sqrt(Math.max(0, 1 - u ** 8));
    const scallop = 1 - (1 - v) * 0.09 * Math.abs(sin(u * 21));
    points.setXYZ(index, u * wide, sin(v * PI) * 0.12, middle + half * (v * 2 - 1) * scallop);
  }
  geometry.computeVertexNormals();
  const material = new THREE.ShaderMaterial({uniforms: {hindWing: {value: hindWing}}, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; varying vec3 vNormal_; void main() { vUv = uv; vNormal_ = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    // soft scales in bands, one eye on each wing, a dark hem with pale spots; the light behind shines through between the veins
    fragmentShader: `uniform float hindWing; varying vec2 vUv; varying vec3 vNormal_;
      float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float u = vUv.x, v = vUv.y;
        float soft = grain(vUv * vec2(9.0, 6.0)) - 0.5, scales = grain(vUv * vec2(70.0, 45.0));
        vec3 colour = mix(vec3(0.78, 0.55, 0.3), vec3(0.3, 0.13, 0.055), smoothstep(0.05, 0.9, u + soft * 0.35));
        if (hindWing > 0.5) colour = mix(vec3(0.95, 0.4, 0.06), vec3(0.45, 0.1, 0.03), smoothstep(0.1, 0.85, u + (1.0 - v) * 0.3 + soft * 0.3));
        for (float band = 0.3; band < 0.9; band += 0.24) colour = mix(colour, vec3(0.1, 0.045, 0.025), smoothstep(0.055, 0.0, abs(u - band - sin(v * 11.0) * 0.035 - soft * 0.06)) * 0.75);
        float eye = length((vUv - vec2(0.62, hindWing > 0.5 ? 0.38 : 0.56)) * vec2(1.6, 1.0));
        colour = mix(colour, vec3(0.95, 0.82, 0.55), smoothstep(0.19, 0.16, eye));
        colour = mix(colour, vec3(0.05, 0.025, 0.02), smoothstep(0.14, 0.11, eye));
        colour = mix(colour, vec3(0.18, 0.4, 0.55), smoothstep(0.065, 0.045, eye));
        colour += vec3(0.5) * smoothstep(0.022, 0.0, length((vUv - vec2(0.6, hindWing > 0.5 ? 0.4 : 0.59)) * vec2(1.6, 1.0)));
        float hem = max(smoothstep(0.17, 0.08, v), smoothstep(0.87, 0.95, u));
        colour = mix(colour, vec3(0.12, 0.055, 0.03), hem);
        colour = mix(colour, vec3(0.92, 0.75, 0.48), hem * step(0.7, sin(u * 42.0 + v * 9.0)) * smoothstep(0.02, 0.05, v) * smoothstep(0.11, 0.07, v));
        float vein = smoothstep(0.035, 0.0, abs(fract((v - 0.5) / (0.25 + u * 0.75) * 4.0) - 0.5)) * (1.0 - hem);
        colour *= 0.82 + scales * 0.36;
        float face = abs(dot(normalize(vNormal_), normalize(vec3(-0.4, 0.7, 0.5))));
        vec3 light = colour * (0.4 + face * 0.75) + colour * vec3(1.0, 0.6, 0.3) * 0.5 * (1.0 - hem) * (1.0 - u * 0.5);
        gl_FragColor = vec4(light * (1.0 - vein * 0.35), 1.0);
      }`});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.rest = geometry.attributes.position.array.slice();
  return mesh;
}

// A moth: a thick furred body, feathered feelers, and two pairs of wings that bend as they beat
function buildMoth(random) {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({color: 0x5a3418, roughness: 1, emissive: 0x1c0c04});
  const hair = new THREE.MeshStandardMaterial({color: 0xc89860, roughness: 1, side: THREE.DoubleSide, emissive: 0x3a2008});
  const corners = [];
  for (const [z, radius, long, count] of [[0.4, 0.5, 1.2, 900], [-0.45, 0.4, 1.3, 500], [-1.1, 0.31, 1.3, 350], [-1.6, 0.2, 1.3, 200], [1.12, 0.33, 0.9, 250]]) {
    const part = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.92, 20, 14), skin);
    part.position.z = z;
    part.scale.z = long;
    group.add(part);
    addFur(corners, random, [0, 0, z], [radius, radius, radius * long], count, 0.24);
  }
  const fur = new THREE.BufferGeometry();
  fur.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  fur.computeVertexNormals();
  group.add(new THREE.Mesh(fur, hair));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshStandardMaterial({color: 0x0c0603, roughness: 0.1, metalness: 0.6}));
    eye.position.set(side * 0.26, 0.08, 1.34);
    group.add(eye);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(side * 0.15, 0.2, 1.3), new THREE.Vector3(side * 0.5, 0.6, 2.4), new THREE.Vector3(side * 1.4, 0.5, 2.7));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.035, 5), skin));
    for (let barb = 2; barb < 20; barb += 1) {
      const at = curve.getPoint(barb / 20);
      for (const way of [-1, 1]) {
        const one = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.018, 0.3 * (1 - barb / 26), 4), hair);
        one.position.set(at.x + way * 0.1, at.y, at.z + 0.05);
        one.rotation.set(PI / 2 - 0.5, 0, -way * 1.2);
        group.add(one);
      }
    }
  }
  const wings = [];
  const hinges = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    const fore = buildMothWing(3.7, (u) => 0.35 + u * 2.0 - u * u * 0.5, (u) => -0.3 + u * u * 0.55, 0);
    fore.position.set(0.1, 0.12, 0.45);
    const hind = buildMothWing(2.7, (u) => 0.1 - u * 0.35, (u) => -0.5 - sin(u * 2.3) * 1.75, 1);
    hind.position.set(0.1, 0.02, -0.15);
    wings.push([fore, 3.7, 0], [hind, 2.7, -0.7]);
    hinge.add(fore, hind);
    hinge.scale.x = side;
    group.add(hinge);
    return hinge;
  });
  const move = (t) => {
    hinges.forEach((hinge) => { hinge.rotation.z = hinge.scale.x * (sin(t * 9) * 0.34 + 0.12); });
    for (const [mesh, wide, late] of wings) {
      const points = mesh.geometry.attributes.position;
      const rest = mesh.userData.rest;
      for (let index = 0; index < points.count; index += 1) {
        const out = rest[index * 3] / wide;
        points.setY(index, rest[index * 3 + 1] + out * out * sin(t * 9 - 1.3 + late) * wide * 0.26);
      }
      points.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  };
  return {group, move};
}

// One feather: a long leaf with a raised quill, darker at its rim than along the quill
function buildFeatherShape(long, wide, tone) {
  const geometry = new THREE.PlaneGeometry(1, 1, 8, 2);
  const points = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const colours = [];
  for (let index = 0; index < points.count; index += 1) {
    const [u, v] = [uv.getX(index), uv.getY(index) * 2 - 1];
    const half = wide / 2 * Math.min(1, u * 5) * Math.sqrt(Math.max(0, 1 - u ** 5)) * (v > 0 ? 0.75 : 1.1);
    points.setXYZ(index, u * long, (1 - Math.abs(v)) * wide * 0.14 - u * u * long * 0.03, v * half);
    const quill = v === 0 ? 2.2 : 0.75;
    colours.push(tone[0] * quill, tone[1] * quill, tone[2] * quill);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// A crow: layer on layer of feathers, each wing bent at the wrist, long gliding and now and then a few strong beats
function buildCrow(random) {
  const group = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.42, metalness: 0.45, side: THREE.DoubleSide});
  const skin = new THREE.MeshStandardMaterial({color: 0x10121c, roughness: 0.55, metalness: 0.3});
  const horn = new THREE.MeshStandardMaterial({color: 0x2e2a2a, roughness: 0.28, metalness: 0.3});
  const tones = [[0.045, 0.055, 0.11], [0.03, 0.036, 0.075], [0.018, 0.02, 0.038]];
  // `turn` 0 points the feather out along the wing, a quarter turn points it back
  const add = (to, long, wide, tone, x, y, z, turn) => {
    const one = new THREE.Mesh(buildFeatherShape(long, wide, tones[tone]), black);
    one.position.set(x, y, z);
    one.rotation.y = turn;
    to.add(one);
  };
  const bodyShape = [[0, -1.8], [0.3, -1.5], [0.6, -0.8], [0.74, 0], [0.64, 0.7], [0.4, 1.15], [0.5, 1.55], [0.44, 1.95], [0.18, 2.2], [0, 2.25]].map(([r, y]) => new THREE.Vector2(r, y));
  group.add(new THREE.Mesh(new THREE.LatheGeometry(bodyShape, 24).rotateX(PI / 2), skin));
  for (let number = 0; number < 190; number += 1) {                       // small feathers over back and breast
    const [z, round] = [1.5 - random() * 3.1, random() * PI * 2];
    const radius = 0.4 + 0.34 * Math.max(0, 1 - ((z + 0.1) / 1.7) ** 2);
    add(group, 0.45 + random() * 0.35, 0.22, number % 2, cos(round) * radius, sin(round) * radius, z, PI / 2 + cos(round) * 0.12);
  }
  for (let number = -5; number <= 5; number += 1) add(group, 2.3 - Math.abs(number) * 0.09, 0.46, Math.abs(number) % 2, number * 0.08, -0.04 - Math.abs(number) * 0.012, -1.4, PI / 2 + number * 0.11);
  for (const [r0, r1, z, long] of [[0.24, 0.03, 2.75, 1.1]]) {
    const beak = new THREE.Mesh(new THREE.ConeGeometry(r0, long, 10).rotateX(PI / 2), horn);
    beak.position.set(0, 0.02, z - r1);
    beak.scale.y = 0.75;
    group.add(beak);
  }
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshStandardMaterial({color: 0xd8b060, roughness: 0.08, metalness: 0.7, emissive: 0x302000}));
    eye.position.set(side * 0.4, 0.14, 1.82);
    group.add(eye);
  }
  const wrists = [];
  const hinges = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.45, 0.18, 0.35);
    const wrist = new THREE.Group();
    wrist.position.set(2.1, 0, 0.55);
    for (let number = 0; number < 10; number += 1) {                        // the long feathers of the arm, their coverts in two rows
      const x = number * 0.23;
      const front = 0.05 + x * 0.27;
      add(hinge, 1.9 + number * 0.03, 0.4, number % 2 + 1, x, number * 0.008, front, PI / 2 - number * 0.035);
      add(hinge, 1.15, 0.36, number % 2, x + 0.05, 0.07 + number * 0.008, front + 0.14, PI / 2 - number * 0.04);
      add(hinge, 0.66, 0.3, (number + 1) % 2, x, 0.14 + number * 0.008, front + 0.25, PI / 2 - number * 0.05);
    }
    for (let number = 0; number < 9; number += 1) {                         // the fingers of the hand, spread apart at their ends
      const share = number / 8;
      add(wrist, 2.0 + sin(share * PI * 0.8) * 0.6 + share * 0.5, 0.3 - share * 0.07, 2 - (number % 2), share * 0.85, number * 0.012, 0.02 - share * 0.14, PI / 2 * (1 - share * 0.94));
      add(wrist, 0.85, 0.28, number % 2, share * 0.8, 0.09 + number * 0.008, 0.08 - share * 0.1, PI / 2 * (1 - share * 0.8));
    }
    for (const [to, x, y, z, long, thick, lean] of [[hinge, 1.05, 0.1, 0.34, 2.1, 0.17, -0.26], [wrist, 0.45, 0.08, 0.04, 0.9, 0.1, 0.14]]) {
      const bone = new THREE.Mesh(new THREE.CapsuleGeometry(thick, long, 4, 10).rotateZ(PI / 2), skin);
      bone.position.set(x, y, z);
      bone.rotation.y = lean;
      bone.scale.y = 0.6;
      to.add(bone);
    }
    hinge.add(wrist);
    wrists.push(wrist);
    hinge.scale.x = side;
    group.add(hinge);
    return hinge;
  });
  const move = (t) => {
    const beating = clamp01((sin(t * 1.9) - 0.55) * 3);
    hinges.forEach((hinge) => { hinge.rotation.z = hinge.scale.x * (0.16 + beating * sin(t * 10) * 0.55); });
    wrists.forEach((wrist) => { wrist.rotation.set(0, 0.16 * (1 - beating) + beating * 0.3 * Math.max(0, cos(t * 10)), -0.12 + beating * sin(t * 10 - 1.3) * 0.65); });
  };
  return {group, move};
}

// The guests. Each is a group whose head is at +z, and `move(t)` works its limbs
export function buildGuests(random) {
  const moth = buildMoth(random);
  const crow = buildCrow(random);

  // a ship folded from a piece of the map
  const sheet = new THREE.MeshStandardMaterial({color: 0xf0d9a4, side: THREE.DoubleSide, roughness: 0.85, flatShading: true, map: buildRoadTexture(random)});
  const ship = new THREE.Group();
  const triangles = (list) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(list.flat(2), 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(list.flatMap((face) => face.flatMap(([x, y, z]) => [x * 0.2 + z * 0.1 + 0.5, y * 0.2 + z * 0.15 + 0.3])), 2));
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, sheet);
  };
  const [bow, stern, keelFront, keelBack] = [[0, 1.3, 4.2], [0, 1.3, -4.2], [0, -0.7, 2.2], [0, -0.7, -2.2]];
  for (const side of [-1.5, 1.5]) ship.add(triangles([[bow, [side, 0.8, 0], keelFront], [keelFront, [side, 0.8, 0], keelBack], [keelBack, [side, 0.8, 0], stern]]));
  ship.add(triangles([[[0, 4.6, 0], [0, 0.4, 2.4], [0, 0.4, -2.4]]]));

  // the wake behind the ship: two arms of foam that open astern, and the churned water between them
  const foam = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {t: {value: 0}},
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t; varying vec2 vUv;
      void main() {
        float aft = 1.0 - vUv.y, off = abs(vUv.x - 0.5) * 2.0;
        float arm = smoothstep(0.2, 0.0, abs(off - 0.2 - aft * 0.7));
        float churn = smoothstep(0.35, 0.0, off) * (0.5 + 0.5 * sin(aft * 70.0 - t * 14.0 + sin(vUv.x * 40.0) * 2.0));
        gl_FragColor = vec4(vec3(0.93, 0.97, 1.0), (arm * (0.7 + 0.3 * sin(aft * 40.0 - t * 9.0)) + churn * 0.6) * (1.0 - aft) * 0.95);
      }`});
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(9, 17).rotateX(-PI / 2), foam);
  wake.position.set(0, 0.12, -9.5);
  ship.add(wake);

  // one lost shoe: a sole, an upper of creased leather, a dark opening and a loose lace
  const shoe = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({color: 0x7a3c1c, roughness: 0.55, map: buildWear(random, "#b07048", ["rgba(60,25,10,0.6)", "rgba(230,170,120,0.35)"])});
  const upper = new THREE.SphereGeometry(1, 48, 32);
  const points = upper.attributes.position;
  for (let index = 0; index < points.count; index += 1) {
    const [x, y, z] = [points.getX(index), points.getY(index), points.getZ(index)];
    const ankle = Math.exp(-((z + 0.55) ** 2) * 6) * Math.max(0, y);
    const crease = sin(z * 14 + x * 3) * 0.05 * Math.exp(-((z - 0.2) ** 2) * 8);
    points.setXYZ(index, x * (1.0 - z * 0.08) * 1.15, Math.max(-0.15, y) * (0.95 - z * 0.3) + ankle * 1.0 + crease, z * 2.5);
  }
  upper.computeVertexNormals();
  shoe.add(new THREE.Mesh(upper, leather));
  const sole = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.2, 0.38, 40).scale(1, 1, 2.1), new THREE.MeshStandardMaterial({color: 0x2e2018, roughness: 0.8}));
  sole.position.y = -0.3;
  shoe.add(sole);
  const opening = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.13, 10, 36).rotateX(PI / 2), leather);
  opening.position.set(0, 1.62, -1.35);
  opening.rotation.x = 0.12;
  shoe.add(opening);
  const lace = new THREE.MeshStandardMaterial({color: 0xd8c8a0, roughness: 0.9});
  for (const way of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([[0, 1.15, -0.35], [way * 0.7, 1.3, 0.1], [way * 1.5, 0.3, 0.3], [way * 2.3, -0.4, 0.9 * way], [way * 2.9, -0.45, 0.2]].map((one) => new THREE.Vector3(...one)));
    shoe.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.07, 6), lace));
  }
  for (let row = 0; row < 4; row += 1) {
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8).rotateZ(PI / 2 + (row % 2 ? 0.35 : -0.35)), lace);
    cross.position.set(0, 1.02 - row * 0.12, -0.45 + row * 0.38);
    shoe.add(cross);
  }

  const move = (t) => {
    foam.uniforms.t.value = t;
    moth.move(t);
    crow.move(t);
  };
  return {groups: {moth: moth.group, crow: crow.group, ship, shoe}, move};
}
