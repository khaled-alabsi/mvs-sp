// The open elevator of the effect `elevator`: brass, dark wood and cut glass, a mirror ball under its roof, a folding gate, an arrow over the
// gate, a plate of buttons, cables on wheels, a counterweight with a brass cat, and a floor of glass rays that are the equalizer.
// The car's floor is at y = 0, its open side with the gate looks along -z. It is 3.4 wide, 2.6 deep and 3.1 high.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {addSpots, buildGlowTexture} from "./elevator-light.js";
import {clamp, mix} from "./song.js";

export const CAR = {wide: 3.4, deep: 2.6, high: 3.1};
export const BALL_HEIGHT = 2.66;
export const BANDS = 56;

const metal = (colour, roughness) => addSpots(new THREE.MeshStandardMaterial({color: colour, metalness: 1, roughness}));
export const buildBrass = () => metal(0xd7a456, 0.27);

function buildWood() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 512});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#3a1c10";
  pen.fillRect(0, 0, 512, 512);
  for (let number = 0; number < 420; number += 1) {
    const x = (number * 137.5) % 512;
    pen.strokeStyle = number % 3 ? "rgba(12,4,2,0.35)" : "rgba(150,84,44,0.3)";
    pen.lineWidth = 1 + (number % 5) * 0.8;
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.bezierCurveTo(x + Math.sin(number) * 24, 170, x - Math.cos(number * 1.7) * 24, 340, x + Math.sin(number * 0.7) * 16, 512);
    pen.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;

  return addSpots(new THREE.MeshPhysicalMaterial({map: texture, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 0.7}));
}

// A round floor of glass rays round a brass rosette, one ray for each band of the song: the light runs out along a ray as far as its band is loud
export function buildRayFloor(wide, deep, colourA, colourB) {
  const uniforms = {bands: {value: new Float32Array(BANDS)}, beat: {value: 0}, colourA: {value: new THREE.Color(colourA)}, colourB: {value: new THREE.Color(colourB)}, halfSize: {value: new THREE.Vector2(wide / 2, deep / 2)}};
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float bands[${BANDS}]; uniform float beat; uniform vec3 colourA, colourB; uniform vec2 halfSize; varying vec2 at;
      void main() {
        float turn = atan(at.x, at.y) / 6.2831853 + 0.5;
        float mirrorTurn = abs(turn * 2.0 - 1.0);
        float ray = turn * 112.0;
        int band = int(clamp(floor(mirrorTurn * ${BANDS}.0), 0.0, ${BANDS - 1}.0));
        float level = bands[band];
        float far = length(at / halfSize);
        float reach = 0.24 + level * 0.92;
        float inRay = smoothstep(0.05, 0.16, fract(ray)) * (1.0 - smoothstep(0.84, 0.95, fract(ray)));
        float step_ = smoothstep(0.08, 0.18, fract(far * 9.0));
        float lit = (1.0 - smoothstep(reach - 0.04, reach, far)) * smoothstep(0.2, 0.23, far);
        vec3 tint = mix(colourA, colourB, smoothstep(0.25, 0.95, far));
        vec3 colour = vec3(0.018, 0.011, 0.022) + tint * inRay * step_ * (0.07 + lit * (0.55 + level * 0.9 + beat * 0.25));
        float ring = exp(-pow((far - 0.205) * 80.0, 2.0)) + exp(-pow((far - 1.19) * 90.0, 2.0));
        colour += vec3(1.0, 0.7, 0.32) * ring * 0.7;
        colour += tint * exp(-far * far * 26.0) * (0.25 + beat * 0.6);
        float edge = max(abs(at.x) / halfSize.x, abs(at.y) / halfSize.y);
        colour = mix(colour, vec3(0.42, 0.27, 0.1) * (0.7 + 0.5 * sin(at.x * 3.0 + at.y * 2.0)), step(0.93, edge));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  mesh.show = (readBand, beat) => {
    for (let band = 0; band < BANDS; band += 1) uniforms.bands.value[band] = readBand(band / (BANDS - 1));
    uniforms.beat.value = beat;
  };

  return mesh;
}

// A ball of small square mirrors, each set a little askew
export function buildMirrorBall(radius, rows = 22) {
  const group = new THREE.Group();
  const spotList = [];
  for (let row = 0; row < rows; row += 1) {
    const lat = ((row + 0.5) / rows - 0.5) * Math.PI;
    const count = Math.max(4, Math.round(rows * 2 * Math.cos(lat)));
    for (let number = 0; number < count; number += 1) spotList.push([lat, ((number + (row % 2) * 0.5) / count) * Math.PI * 2]);
  }
  const size = (Math.PI * radius) / rows;
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(size * 0.9, size * 0.9, size * 0.16), new THREE.MeshStandardMaterial({color: 0xc4c8d8, metalness: 1, roughness: 0.12, envMapIntensity: 0.75}), spotList.length);        // brighter, and one tile's glow fills the picture
  const place = new THREE.Object3D();
  spotList.forEach(([lat, lon], number) => {
    place.position.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).multiplyScalar(radius);
    place.lookAt(place.position.x * 2, place.position.y * 2, place.position.z * 2);
    place.rotateX(Math.sin(number * 12.9) * 0.09);
    place.rotateY(Math.sin(number * 78.2) * 0.09);
    place.updateMatrix();
    tiles.setMatrixAt(number, place.matrix);
    tiles.setColorAt(number, new THREE.Color().setHSL((number * 0.137) % 1, 0.25, 0.72 + 0.26 * Math.abs(Math.sin(number * 5.1))));
  });
  tiles.frustumCulled = false;
  group.add(tiles, new THREE.Mesh(new THREE.SphereGeometry(radius * 0.96, 32, 24), new THREE.MeshStandardMaterial({color: 0x202432, metalness: 0.9, roughness: 0.4})));
  const glints = Array.from({length: 7}, (_, number) => {
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({map: buildGlowTexture(), color: 0xfff0d0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    group.add(glint);
    return {glint, lat: Math.sin(number * 9.7) * 0.8, lon: number * 2.39};
  });
  group.show = (t, turn, beat, eye) => {
    tiles.rotation.y = turn;
    const centre = group.getWorldPosition(new THREE.Vector3());
    const toEye = eye.clone().sub(centre).normalize();
    for (const [number, {glint, lat, lon}] of glints.entries()) {
      glint.position.set(Math.cos(lat) * Math.cos(lon - turn), Math.sin(lat), Math.cos(lat) * Math.sin(lon - turn)).multiplyScalar(radius * 1.03);
      const facing = clamp(glint.position.clone().normalize().dot(toEye));
      const flare = Math.max(0, Math.sin(t * 3.1 + number * 2.2)) ** 6 * facing;
      const near = clamp((eye.distanceTo(centre) - 1.2) / 4, 0.08, 1);          // close to the lens a glint would fill it
      glint.scale.setScalar(radius * (0.25 + flare * 0.9 + beat * 0.2 * facing) * (0.35 + near * 0.65));
      glint.material.opacity = (0.2 + flare * 0.6) * near;
    }
  };

  return group;
}

// The plate with the buttons: engraved brass, the maker's name under them
function paintButtonPlate() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 320, height: 640});
  const pen = canvas.getContext("2d");
  const paint = pen.createLinearGradient(0, 0, 320, 640);
  paint.addColorStop(0, "#e9bd6e");
  paint.addColorStop(0.5, "#a8742c");
  paint.addColorStop(1, "#e0ac58");
  pen.fillStyle = paint;
  pen.fillRect(0, 0, 320, 640);
  pen.strokeStyle = "#3b2408";
  pen.lineWidth = 5;
  pen.strokeRect(14, 14, 292, 612);
  pen.strokeRect(24, 24, 272, 592);
  pen.lineWidth = 2;
  for (let ray = -6; ray <= 6; ray += 1) {
    pen.beginPath();
    pen.moveTo(160, 112);
    pen.lineTo(160 + Math.sin(ray * 0.21) * 82, 112 - Math.cos(ray * 0.21) * 82);
    pen.stroke();
  }
  pen.fillStyle = "#2c1a05";
  pen.textAlign = "center";
  pen.font = "bold 54px Didot, Georgia, serif";
  pen.fillText("PJ ABSI", 160, 578);
  pen.font = "20px Didot, Georgia, serif";
  pen.fillText("LIFTS · EVERY FLOOR", 160, 606);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return texture;
}

function paintLabel(text) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 64, height: 64});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#f4e6c2";                     // ivory keys with dark figures
  pen.fillRect(0, 0, 64, 64);
  pen.fillStyle = "#1d1206";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "bold 36px Didot, Georgia, serif";
  pen.fillText(text, 32, 35);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  return texture;
}

function paintDial() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 256});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#f3e2bd";
  pen.beginPath();
  pen.arc(256, 250, 240, Math.PI, 0);
  pen.fill();
  pen.strokeStyle = "#3b2408";
  pen.fillStyle = "#3b2408";
  pen.lineWidth = 4;
  for (const radius of [232, 150]) {
    pen.beginPath();
    pen.arc(256, 250, radius, Math.PI, 0);
    pen.stroke();
  }
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "bold 36px Didot, Georgia, serif";
  const labelList = ["G", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "★"];
  labelList.forEach((label, number) => {
    const angle = Math.PI * (0.94 - (number / (labelList.length - 1)) * 0.88);
    pen.fillText(label, 256 + Math.cos(angle) * 192, 250 - Math.sin(angle) * 192);
    pen.beginPath();
    pen.moveTo(256 + Math.cos(angle) * 154, 250 - Math.sin(angle) * 154);
    pen.lineTo(256 + Math.cos(angle) * 166, 250 - Math.sin(angle) * 166);
    pen.stroke();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return texture;
}

// A wheel with spokes, in the x-y plane
export function buildWheel(radius, thick, material) {
  const list = [new THREE.TorusGeometry(radius, thick, 10, 48), new THREE.TorusGeometry(radius * 0.8, thick * 0.4, 8, 40), new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, thick * 3, 20).rotateX(Math.PI / 2)];
  for (let spoke = 0; spoke < 6; spoke += 1) list.push(new THREE.CylinderGeometry(thick * 0.45, thick * 0.8, radius, 8).translate(0, radius / 2, 0).rotateZ((spoke / 6) * Math.PI * 2));
  return new THREE.Mesh(mergeGeometries(list), material);
}

// A round-backed brass cat that sits, its tail swinging
function buildCat(brass) {
  const group = new THREE.Group();
  const body = new THREE.LatheGeometry([[0, 0], [0.17, 0.01], [0.2, 0.1], [0.165, 0.24], [0.105, 0.36], [0.07, 0.44], [0, 0.47]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  const head = new THREE.SphereGeometry(0.115, 24, 18).scale(1.1, 0.95, 1).translate(0, 0.53, 0.04);
  const list = [body, head];
  for (const side of [-1, 1]) {
    list.push(new THREE.ConeGeometry(0.05, 0.11, 12).rotateZ(-side * 0.35).translate(side * 0.077, 0.645, 0.035), new THREE.CapsuleGeometry(0.035, 0.2, 4, 10).translate(side * 0.06, 0.13, 0.17),
              new THREE.SphereGeometry(0.1, 16, 12).scale(0.75, 0.9, 1.25).translate(side * 0.13, 0.09, 0));
  }
  group.add(new THREE.Mesh(mergeGeometries(list), brass));
  const eyes = new THREE.MeshBasicMaterial({color: new THREE.Color(0.5, 2.2, 1.6)});
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), eyes);
    eye.position.set(side * 0.045, 0.55, 0.148);
    group.add(eye);
  }
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.04, -0.17], [0.22, 0.03, -0.14], [0.3, 0.12, 0.02], [0.28, 0.3, 0.08], [0.34, 0.42, 0.06]].map((spot) => new THREE.Vector3(...spot))), 30, 0.028, 10), brass);
  group.add(tail);
  group.tail = tail;

  return group;
}

export function buildCar() {
  const group = new THREE.Group();
  const brass = buildBrass();
  const darkBrass = metal(0x8a5e28, 0.4);
  const wood = buildWood();
  const {wide, deep, high} = CAR;
  const halfX = wide / 2;
  const halfZ = deep / 2;
  const add = (geometry, material, x = 0, y = 0, z = 0, into = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  };

  // 1. The floor: wood, a brass rim and the rays of glass
  add(new THREE.BoxGeometry(wide + 0.16, 0.22, deep + 0.16), wood, 0, -0.13, 0);
  for (const y of [-0.03, -0.24]) {
    for (const z of [-halfZ - 0.08, halfZ + 0.08]) add(new THREE.CylinderGeometry(0.035, 0.035, wide + 0.2, 12).rotateZ(Math.PI / 2), brass, 0, y, z);
    for (const x of [-halfX - 0.08, halfX + 0.08]) add(new THREE.CylinderGeometry(0.035, 0.035, deep + 0.2, 12).rotateX(Math.PI / 2), brass, x, y, 0);
  }
  const floor = buildRayFloor(wide - 0.12, deep - 0.12, 0xff8a3c, 0xc0286e);
  floor.position.y = 0.002;
  group.add(floor);

  // 2. Under the floor: an inverted crown of brass, two wheels and a lamp
  add(new THREE.LatheGeometry([[0, -0.98], [0.09, -0.96], [0.12, -0.84], [0.42, -0.76], [0.5, -0.62], [1.02, -0.5], [1.14, -0.34], [1.5, -0.3], [1.54, -0.24]].map(([x, y]) => new THREE.Vector2(x, y)), 12), darkBrass).scale.set(1, 1, 0.75);
  const lowWheels = [-1, 1].map((side) => {
    const wheel = buildWheel(0.36, 0.05, brass);
    wheel.position.set(side * 1.25, -0.56, halfZ - 0.15);
    group.add(wheel);
    return wheel;
  });

  // 3. Four fluted posts with lamps
  const shaft = new THREE.CylinderGeometry(0.075, 0.085, high, 24, 1);
  const shaftSpot = shaft.attributes.position;
  for (let index = 0; index < shaftSpot.count; index += 1) {
    const [x, z] = [shaftSpot.getX(index), shaftSpot.getZ(index)];
    const flute = 1 - 0.13 * Math.max(0, Math.cos(Math.atan2(z, x) * 8)) ** 0.5;
    shaftSpot.setXYZ(index, x * flute, shaftSpot.getY(index), z * flute);
  }
  shaft.computeVertexNormals();
  const collar = new THREE.LatheGeometry([[0.09, 0], [0.14, 0.02], [0.12, 0.07], [0.15, 0.1], [0.09, 0.15]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  const lampMaterial = new THREE.MeshBasicMaterial({color: new THREE.Color(1.7, 1.15, 0.62)});
  const glowTexture = buildGlowTexture();
  const glowList = [];
  for (const x of [-halfX, halfX]) for (const z of [-halfZ, halfZ]) {
    add(shaft, brass, x, high / 2, z);
    for (const y of [0, 0.95, high - 0.3]) add(collar, brass, x, y, z);
    add(new THREE.SphereGeometry(0.09, 18, 14), lampMaterial, x, high - 0.02 + 0.28, z);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTexture, color: 0xffb568, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5}));
    glow.position.set(x, high + 0.26, z);
    glow.scale.setScalar(0.9);
    group.add(glow);
    glowList.push(glow);
  }

  // 4. Cut glass at the sides and the back, up to the hips and in a low rail above, with brass fans in the lower panels
  const glass = new THREE.MeshPhysicalMaterial({color: 0xbfd8ff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.13, envMapIntensity: 2.6, side: THREE.DoubleSide, depthWrite: false});
  const panel = (width, x, z, turn) => {
    const wall = new THREE.Group();
    wall.position.set(x, 0, z);
    wall.rotation.y = turn;
    group.add(wall);
    const pane = add(new THREE.PlaneGeometry(width, 0.9), glass, 0, 0.5, 0, wall);
    pane.castShadow = false;
    for (const y of [0.06, 0.95, 1.01]) add(new THREE.CylinderGeometry(0.022, 0.022, width, 10).rotateZ(Math.PI / 2), brass, 0, y, 0, wall);
    for (let ray = -5; ray <= 5; ray += 1) add(new THREE.CylinderGeometry(0.008, 0.008, 0.8, 6).translate(0, 0.4, 0), brass, 0, 0.06, 0, wall).rotation.z = ray * 0.2;
    add(new THREE.TorusGeometry(0.3, 0.018, 8, 32, Math.PI), brass, 0, 0.06, 0, wall);
    add(new THREE.TorusGeometry(0.8, 0.012, 8, 48, Math.PI * 0.62).rotateZ(Math.PI * 0.19), brass, 0, 0.06, 0, wall);
  };
  panel(deep, -halfX, 0, Math.PI / 2);
  panel(deep, halfX, 0, Math.PI / 2);
  panel(wide, 0, halfZ, 0);

  // 5. The roof: a stepped crown with a fan of rays at the front and the back
  const roof = new THREE.Group();
  group.add(roof);
  add(new THREE.BoxGeometry(wide + 0.3, 0.14, deep + 0.3), wood, 0, high + 0.07, 0, roof);
  for (const [shrink, y] of [[0, 0.19], [0.55, 0.31], [1.15, 0.43]]) add(new THREE.BoxGeometry(wide + 0.2 - shrink, 0.1, deep + 0.2 - shrink * 0.8), shrink === 0.55 ? darkBrass : brass, 0, high + y, 0, roof);
  for (const z of [-halfZ - 0.1, halfZ + 0.1]) {
    for (let ray = -6; ray <= 6; ray += 1) {
      const long = 0.62 - Math.abs(ray) * 0.035;
      add(new THREE.BoxGeometry(0.045, long, 0.035).translate(0, long / 2 + 0.2, 0), ray % 2 ? darkBrass : brass, 0, high + 0.08, z, roof).rotation.z = ray * 0.2;
    }
    add(new THREE.TorusGeometry(0.2, 0.035, 10, 32, Math.PI), brass, 0, high + 0.08, z, roof);
  }
  for (let ray = 0; ray < 16; ray += 1) add(new THREE.BoxGeometry(0.03, 0.015, 1.15).translate(0, 0, 0.62), brass, 0, high - 0.01, 0, roof).rotation.y = (ray / 16) * Math.PI * 2;
  add(new THREE.CylinderGeometry(0.015, 0.015, high - BALL_HEIGHT - 0.2, 8), brass, 0, (high + BALL_HEIGHT + 0.2) / 2, 0, roof);
  const ball = buildMirrorBall(0.27, 20);
  ball.position.set(0, BALL_HEIGHT, 0);
  group.add(ball);

  // 6. The folding gate at the front: upright bars with crossed links, that fold to both sides
  const BARS = 9;                    // in each half
  const LINK = 0.34;
  const ROWS = 6;
  const barMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 10), brass, BARS * 2);
  const linkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 1, 0.01), darkBrass, BARS * 2 * ROWS * 2);
  barMesh.frustumCulled = linkMesh.frustumCulled = false;
  group.add(barMesh, linkMesh);
  const place = new THREE.Object3D();
  function setGate(open) {
    let link = 0;
    for (const [half, side] of [-1, 1].entries()) {
      const gap = mix((halfX - 0.1) / BARS, 0.035, open);
      const tall = Math.sqrt(LINK * LINK - Math.min(gap, LINK * 0.98) ** 2);
      for (let bar = 0; bar < BARS; bar += 1) {
        const x = side * (halfX - 0.09 - bar * gap);
        const long = 0.05 + ROWS * tall;
        place.position.set(x, long / 2, -halfZ);
        place.rotation.set(0, 0, 0);
        place.scale.set(1, long, 1);
        place.updateMatrix();
        barMesh.setMatrixAt(half * BARS + bar, place.matrix);
        for (let row = 0; row < ROWS; row += 1) for (const lean of [-1, 1]) {
          const isThere = bar < BARS - 1;
          place.position.set(x - side * gap / 2, 0.05 + (row + 0.5) * tall, -halfZ);
          place.rotation.set(0, 0, lean * Math.atan2(gap, tall));
          place.scale.set(1, isThere ? LINK : 0, 1);
          place.updateMatrix();
          linkMesh.setMatrixAt(link++, place.matrix);
        }
      }
    }
    barMesh.instanceMatrix.needsUpdate = linkMesh.instanceMatrix.needsUpdate = true;
  }

  // 7. The lintel over the gate, and the arrow that shows the floor, to be seen from both sides
  add(new THREE.BoxGeometry(wide, 0.14, 0.12), darkBrass, 0, 2.34, -halfZ);
  add(new THREE.CylinderGeometry(0.03, 0.03, wide, 12).rotateZ(Math.PI / 2), brass, 0, 2.42, -halfZ);
  const dialPaint = paintDial();
  const arrowList = [1, -1].map((face) => {
    const dial = new THREE.Group();
    dial.position.set(0, 2.43, -halfZ + face * 0.075);
    dial.rotation.y = face > 0 ? 0 : Math.PI;
    group.add(dial);
    add(new THREE.PlaneGeometry(1.06, 0.53).translate(0, 0.265, 0), new THREE.MeshStandardMaterial({color: 0xb8a888, map: dialPaint, transparent: true, alphaTest: 0.5, roughness: 0.65, emissive: 0xffffff, emissiveMap: dialPaint, emissiveIntensity: 0.07, envMapIntensity: 0.25}), 0, 0, 0, dial);
    add(new THREE.TorusGeometry(0.515, 0.024, 10, 48, Math.PI), brass, 0, 0, 0, dial);
    const arrow = new THREE.Group();
    arrow.position.z = 0.025;
    add(new THREE.ConeGeometry(0.03, 0.4, 8).translate(0, 0.2, 0), metal(0x3a1408, 0.3), 0, 0, 0, arrow);
    add(new THREE.SphereGeometry(0.045, 16, 12), brass, 0, 0, 0, arrow);
    dial.add(arrow);
    return arrow;
  });

  // 8. The plate of buttons beside the gate, turned into the car
  const panelGroup = new THREE.Group();
  panelGroup.position.set(halfX - 0.3, 1.3, -halfZ + 0.12);
  panelGroup.rotation.y = -0.35;
  group.add(panelGroup);
  const platePaint = paintButtonPlate();
  add(new THREE.BoxGeometry(0.42, 0.84, 0.04), [darkBrass, darkBrass, darkBrass, darkBrass, addSpots(new THREE.MeshStandardMaterial({map: platePaint, metalness: 0.75, roughness: 0.34})), darkBrass], 0, 0, 0, panelGroup);
  const buttonList = Array.from({length: 10}, (_, number) => {
    const x = number % 2 ? 0.075 : -0.075;
    const y = 0.21 - Math.floor(number / 2) * 0.108;
    add(new THREE.TorusGeometry(0.038, 0.008, 8, 24), brass, x, y, 0.025, panelGroup);
    const cap = new THREE.MeshStandardMaterial({color: 0xf6e7c4, roughness: 0.25, emissive: 0xffa040, emissiveIntensity: 0, map: paintLabel(String(10 - number))});
    cap.color.set(0xfff0d0);
    add(new THREE.CircleGeometry(0.033, 24), cap, x, y, 0.028, panelGroup);
    return cap;
  });

  // 9. Cables to a great wheel high above, and the counterweight with its cat, behind the car
  const steel = metal(0x8c8f99, 0.35);
  const rig = new THREE.Group();
  group.add(rig);
  for (const x of [-0.16, 0.16]) add(new THREE.CylinderGeometry(0.018, 0.018, 60, 8), steel, x, high + 30.4, 0, rig).castShadow = false;
  const yoke = buildWheel(0.3, 0.05, brass);
  yoke.position.set(0, high + 0.72, 0);
  rig.add(yoke);
  for (const x of [-0.3, 0.3]) add(new THREE.BoxGeometry(0.06, 0.6, 0.1), darkBrass, x, high + 0.68, 0, rig);
  const weight = new THREE.Group();
  group.add(weight);
  add(new THREE.BoxGeometry(0.62, 1.5, 0.34), darkBrass, 0, -0.75, 0, weight);
  for (let number = 0; number < 5; number += 1) add(new THREE.BoxGeometry(0.7, 0.07, 0.42), brass, 0, -0.1 - number * 0.34, 0, weight);
  add(new THREE.CylinderGeometry(0.012, 0.012, 40, 6).translate(0, 20, 0), steel, 0, 0, 0, weight).castShadow = false;
  const cat = buildCat(brass);
  cat.position.set(0, 0.02, 0);
  weight.add(cat);

  return {group, ball, roof, rig, floor,
    show(t, {floorPlace, gate, beat, eye, readBand, hasCat, ballTurn}) {
      floor.show(readBand, beat);
      setGate(gate);
      ball.show(t, ballTurn, beat, eye);
      const needle = 1.33 - clamp(floorPlace / 11) * 2.66;
      for (const arrow of arrowList) arrow.rotation.z = needle + Math.sin(t * 9) * 0.012 + beat * 0.02;
      buttonList.forEach((cap, number) => {
        const isPressed = 10 - number === 10 || number === 9 - (Math.floor(floorPlace) % 9);
        cap.emissiveIntensity = isPressed ? 0.8 + beat * 1.2 : 0.05;
      });
      const turned = floorPlace * 6.5;
      yoke.rotation.z = turned;
      lowWheels.forEach((wheel, number) => { wheel.rotation.z = (number ? -1 : 1) * turned; });
      // The counterweight goes down as the car goes up, in runs of eight floors
      const run = (floorPlace % 8) / 8;
      weight.position.set(hasCat ? 2.35 : -2.35, hasCat ? mix(2.2, 0.1, run) : mix(7, -9, run), -1.22);      // back by the tower, never before the two
      cat.visible = hasCat;
      cat.rotation.y = hasCat ? -0.35 : 0;
      cat.tail.rotation.y = Math.sin(t * 3) * 0.35;
      for (const glow of glowList) glow.scale.setScalar(0.75 + beat * 0.35);
    }};
}
