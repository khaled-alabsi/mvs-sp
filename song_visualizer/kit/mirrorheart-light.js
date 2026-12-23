// The heart's light and the song's two equalizers. Each beam leaves one mirror tile the way that tile throws the lamp that shines on it, so
// the beams turn as the heart turns; where it lands it draws a picture. Round the heart stand 64 tubes of coloured glass, filled by their
// bands, and farther out a curtain of glass beads where light climbs and falls.
import * as THREE from "three";
import {CURTAIN_Z, FLOOR} from "./mirrorheart-places.js";
import {clamp, mix} from "./song.js";

export const LIGHT_COLOURS = [0xd8e2ff, 0xffc050, 0xff5a86, 0x38e0d0, 0xffa020, 0x9a68ff];    // silver and gold first, then rose, turquoise, amber, violet
const BEAMS = 150;
const PRISM_RAYS = 6;
const PRISMS = [new THREE.Vector3(-10.5, 3.5, 5), new THREE.Vector3(11, -1.5, 3.5), new THREE.Vector3(3, 6.5, -10)];
const LAMPS = [new THREE.Vector3(-0.55, 0.62, 0.56), new THREE.Vector3(0.8, 0.25, 0.45), new THREE.Vector3(0.05, 0.9, -0.43), new THREE.Vector3(-0.85, -0.05, -0.5)].map((way) => way.normalize());

// Eight pictures the spots draw, in one row: a star, a bird, a shoe, dancing legs, notes, a heart, a ring of dots, a moon
function paintPictures() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 2048, height: 256});
  const pen = canvas.getContext("2d");
  pen.fillStyle = pen.strokeStyle = "#fff";
  pen.lineCap = pen.lineJoin = "round";
  const draw = (number, paint) => {
    pen.save();
    pen.translate(number * 256 + 128, 128);
    pen.shadowColor = "#fff";
    pen.shadowBlur = 14;
    paint();
    pen.restore();
  };
  const path = (commands) => { pen.beginPath(); pen.fill(new Path2D(commands)); };
  draw(0, () => {
    pen.beginPath();
    for (let point = 0; point < 10; point += 1) {
      const turn = (point / 10) * Math.PI * 2 - Math.PI / 2, far = point % 2 ? 42 : 100;
      pen.lineTo(Math.cos(turn) * far, Math.sin(turn) * far);
    }
    pen.fill();
  });
  draw(1, () => path("M-105 -20 Q-55 -75 0 -5 Q55 -75 105 -20 Q55 -35 15 25 L22 62 L0 45 L-22 62 L-15 25 Q-55 -35 -105 -20 Z"));
  draw(2, () => path("M-90 -70 L-55 -70 Q-30 -10 25 20 Q95 35 98 55 Q95 70 40 68 Q0 62 -30 30 Q-60 10 -66 25 L-72 75 L-86 75 Z"));
  draw(3, () => {
    pen.lineWidth = 26;
    pen.beginPath();
    pen.moveTo(-5, -80); pen.lineTo(-45, -5); pen.lineTo(-52, 75); pen.lineTo(-82, 82);
    pen.moveTo(5, -80); pen.lineTo(48, -30); pen.lineTo(98, 0); pen.lineTo(105, -28);
    pen.stroke();
  });
  draw(4, () => {
    path("M-70 45 a28 20 -20 1 0 56 0 a28 20 -20 1 0 -56 0 Z M22 30 a28 20 -20 1 0 56 0 a28 20 -20 1 0 -56 0 Z");
    pen.lineWidth = 13;
    pen.beginPath(); pen.moveTo(-18, 42); pen.lineTo(-18, -62); pen.lineTo(74, -80); pen.lineTo(74, 27); pen.stroke();
  });
  draw(5, () => path("M0 80 C-110 5 -95 -80 -45 -80 C-18 -80 0 -55 0 -38 C0 -55 18 -80 45 -80 C95 -80 110 5 0 80 Z"));
  draw(6, () => {
    for (let dot = 0; dot < 11; dot += 1) {
      pen.beginPath();
      pen.arc(Math.cos(dot * 0.571) * 80, Math.sin(dot * 0.571) * 80, 17, 0, 7);
      pen.fill();
    }
  });
  draw(7, () => path("M30 -90 A92 92 0 1 0 30 90 A105 105 0 0 1 30 -90 Z"));
  return new THREE.CanvasTexture(canvas);
}

const instanced = (base, attributes, count) => {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.setAttribute("position", base.attributes.position);
  geometry.setAttribute("uv", base.attributes.uv);
  for (const [name, size] of attributes) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = count;
  return geometry;
};

export function buildBeams(random, tileCount) {
  const total = BEAMS + PRISMS.length * (PRISM_RAYS + 1);
  const emitterList = Array.from({length: BEAMS}, (_, number) => ({tile: Math.floor(random() * tileCount), lamp: number % LAMPS.length,
    colour: new THREE.Color(LIGHT_COLOURS[number < BEAMS * 0.5 ? number % 2 : 2 + (number % 4)]), picture: Math.floor(random() * 8), size: 0.8 + random() * 1.1,
    band: random(), rank: random()}));
  const beamGeometry = instanced(new THREE.PlaneGeometry(1, 2).translate(0.5, 0, 0), [["aFrom", 3], ["aTo", 3], ["aColour", 3]], total);
  const haze = {time: {value: 0}};
  const beams = new THREE.Mesh(beamGeometry, new THREE.ShaderMaterial({uniforms: haze, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aFrom, aTo, aColour; varying vec3 vColour, vPlace; varying vec2 vAt;
      void main() {
        vec3 along = aTo - aFrom;
        vec3 point = aFrom + along * position.x;
        vec3 side = cross(along, cameraPosition - point);
        side = dot(side, side) > 1e-8 ? normalize(side) : vec3(0.0);
        float wide = 0.06 + position.x * 0.34;
        // A beam that would pass close by the eye thins away
        float near = smoothstep(2.0, 9.0, distance(point, cameraPosition));
        point += side * position.y * wide;
        vColour = aColour * near; vPlace = point; vAt = vec2(position.x, position.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);
      }`,
    fragmentShader: `uniform float time; varying vec3 vColour, vPlace; varying vec2 vAt;
      void main() {
        float across = clamp(1.0 - abs(vAt.y), 0.0, 1.0);
        float dust = 0.78 + 0.22 * sin(vPlace.x * 1.1 + time * 1.3) * sin(vPlace.y * 1.4 - time) * sin(vPlace.z * 1.2 + time * 0.7);
        gl_FragColor = vec4(vColour * across * across * dust * mix(1.0, 0.4, vAt.x) * smoothstep(0.0, 0.05, vAt.x), 1.0);
      }`}));
  const spotGeometry = instanced(new THREE.PlaneGeometry(2, 2), [["aAt", 3], ["aNormal", 3], ["aColour", 3], ["aShape", 3]], total);
  const spots = new THREE.Mesh(spotGeometry, new THREE.ShaderMaterial({uniforms: {pictures: {value: paintPictures()}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4,
    vertexShader: `attribute vec3 aAt, aNormal, aColour, aShape; varying vec3 vColour; varying vec2 vUv;
      void main() {
        vec3 side = abs(aNormal.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), aNormal));
        vec3 up = cross(aNormal, side);
        float c = cos(aShape.z), s = sin(aShape.z);
        vec2 turned = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * aShape.y;
        vColour = aColour; vUv = vec2((aShape.x + uv.x) / 8.0, uv.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(aAt + side * turned.x + up * turned.y + aNormal * 0.12, 1.0);
      }`,
    fragmentShader: `uniform sampler2D pictures; varying vec3 vColour; varying vec2 vUv;
      void main() { gl_FragColor = vec4(vColour * texture2D(pictures, vUv).a, 1.0); }`}));
  beams.frustumCulled = spots.frustumCulled = false;
  beams.renderOrder = 4;
  spots.renderOrder = 3;
  // Three glass prisms hang about the heart: a white ray goes in, a fan of colours comes out
  const prisms = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({color: 0xbfe0ff, metalness: 0.9, roughness: 0.03, transparent: true, opacity: 0.62});
  for (const place of PRISMS) {
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.1, 3), glass);
    prism.position.copy(place);
    prisms.add(prism);
  }
  const rainbow = [0xff4060, 0xffa020, 0xffe060, 0x40e890, 0x30b8ff, 0x9060ff].map((value) => new THREE.Color(value));
  const from = new THREE.Vector3(), front = new THREE.Vector3(), way = new THREE.Vector3(), end = new THREE.Vector3(), normal = new THREE.Vector3(), colour = new THREE.Color();
  const attribute = (geometry, name) => geometry.attributes[name];

  // Where a ray from `start` ends. A spot is drawn only where the ray meets a real surface of the place: its floor, its wall, the cloth
  // at the back of a stage, or the cloth that hangs before the heart. `surfaces` holds what the place has
  const hit = (start, direction, radius, curtain, surfaces) => {
    const b = start.dot(direction), c = start.lengthSq() - radius * radius;
    let far = -b + Math.sqrt(Math.max(0, b * b - c));
    let isOnSurface = false;
    if (surfaces.floor && direction.y < -1e-3) {
      const toFloor = (FLOOR + 0.05 - start.y) / direction.y;
      const across = Math.hypot(start.x + direction.x * toFloor, start.z + direction.z * toFloor);
      if (toFloor > 0 && toFloor < far && across < surfaces.floor) { far = toFloor; normal.set(0, 1, 0); isOnSurface = true; }
    }
    if (!isOnSurface && surfaces.wall) {
      // The wall stands upright round the chain
      const a = direction.x ** 2 + direction.z ** 2, half = start.x * direction.x + start.z * direction.z;
      const toWall = (-half + Math.sqrt(Math.max(0, half * half - a * (start.x ** 2 + start.z ** 2 - surfaces.wall ** 2)))) / Math.max(a, 1e-4);
      const high = start.y + direction.y * toWall;
      if (high < surfaces.top && high > FLOOR) {
        far = toWall;
        normal.set(-(start.x + direction.x * toWall), 0, -(start.z + direction.z * toWall)).normalize();
        isOnSurface = true;
      }
    }
    if (!isOnSurface && surfaces.back && direction.z < -1e-3) {
      const toBack = (surfaces.back - start.z) / direction.z;
      if (Math.abs(start.x + direction.x * toBack) < 24 && start.y + direction.y * toBack < 20) { far = toBack; normal.set(0, 0, 1); isOnSurface = true; }
    }
    end.copy(start).addScaledVector(direction, far);
    if (curtain && direction.z > 1e-3) {
      const toCloth = (CURTAIN_Z - 0.7 - start.z) / direction.z;
      if (toCloth < far) {
        end.copy(start).addScaledVector(direction, toCloth);
        // The spot of a ray on the cloth is seen from the front, through it
        end.z = CURTAIN_Z + 0.75;
        normal.set(0, 0, 1);
        isOnSurface = true;
      }
    }
    if (!isOnSurface) normal.set(0, 1, 0);
    return isOnSurface;
  };
  const set = (number, start, stop, beamShine, spotShine, shape, size, turn) => {
    attribute(beamGeometry, "aFrom").setXYZ(number, start.x, start.y, start.z);
    attribute(beamGeometry, "aTo").setXYZ(number, stop.x, stop.y, stop.z);
    attribute(beamGeometry, "aColour").setXYZ(number, colour.r * beamShine, colour.g * beamShine, colour.b * beamShine);
    attribute(spotGeometry, "aAt").setXYZ(number, stop.x, stop.y, stop.z);
    attribute(spotGeometry, "aNormal").setXYZ(number, normal.x, normal.y, normal.z);
    attribute(spotGeometry, "aColour").setXYZ(number, colour.r * spotShine, colour.g * spotShine, colour.b * spotShine);
    attribute(spotGeometry, "aShape").setXYZ(number, shape, size, turn);
  };

  // The way the mirror `front` throws the light of emitter `number`'s lamp, drawn outwards from the heart so the beams stand as a star
  const findWay = (number, front_, out) => {
    const lampWay = LAMPS[emitterList[number].lamp];
    out.copy(front_).multiplyScalar(2 * front_.dot(lampWay)).sub(lampWay);
    if (out.dot(front_) < 0) out.negate();
    return out.addScaledVector(front_, 0.7).normalize();
  };

  // `readTile` says where a tile is and where it looks. `many`: the share of the beams that are lit
  const show = (t, {song, readTile, radius, power, many = 1, spotPower = 1, curtain = false, middle, prismPower = 1, surfaces = {}}) => {
    haze.time.value = t;
    for (let number = 0; number < BEAMS; number += 1) {
      const emitter = emitterList[number];
      readTile(emitter.tile, from, front);
      const facing = front.dot(LAMPS[emitter.lamp]);
      findWay(number, front, way);
      const band = song.bandAt(t, emitter.band);
      const lit = clamp((many - emitter.rank) * 8) * clamp(Math.abs(facing) * 1.6 - 0.15);
      colour.copy(emitter.colour);
      // Every other beam draws a picture, a soft one
      const hasSpot = hit(from, way, radius, curtain, surfaces) && number % 2 === 0;
      set(number, from, end, lit * power * (0.05 + band * band * 0.36), hasSpot ? lit * spotPower * (0.09 + band * 0.3) : 0, emitter.picture,
          emitter.size * (0.75 + band * 0.4), t * 0.4 * (emitter.tile % 2 ? 1 : -1));
    }
    PRISMS.forEach((prism, place) => {
      const base = BEAMS + place * (PRISM_RAYS + 1);
      const lit = prismPower * clamp(many * 1.6 - 0.2);
      way.copy(prism).normalize();
      from.copy(way).multiplyScalar(4.8).add(middle);
      way.copy(prism).sub(from).normalize();
      colour.set(0xfff0e0);
      normal.set(0, 1, 0);
      set(base, from, prism, lit * power * 0.55, 0, 0, 0, 0);
      for (let ray = 0; ray < PRISM_RAYS; ray += 1) {
        const bend = (ray - 2.5) * 0.07 + Math.sin(t * 0.5 + place * 2) * 0.25;
        from.copy(way).applyAxisAngle(front.set(0.25, 0.3, 1).normalize(), bend);
        colour.copy(rainbow[ray]);
        const isOn = hit(prism, from, radius, curtain, surfaces);
        set(base + 1 + ray, prism, end, lit * power * 0.42, isOn && ray % 2 === 0 ? lit * spotPower * 0.25 : 0, 6, 0.65, t);
      }
    });
    for (const geometry of [beamGeometry, spotGeometry]) {
      for (const one of Object.values(geometry.attributes)) if (one.isInstancedBufferAttribute) one.needsUpdate = true;
    }
  };
  const group = new THREE.Group();
  group.add(beams, spots, prisms);
  return {group, beams, spots, prisms, show, findWay, emitterList};
}

const TUBES = 64;
const TUBE_RADIUS = 15;
export const TUBE_HIGH = 6;

export function buildTubes() {
  const group = new THREE.Group();
  const glass = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vNormal_, vSeen; varying float vHigh;
      void main() {
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vNormal_ = normalMatrix * mat3(instanceMatrix) * normal; vSeen = -seen.xyz; vHigh = position.y;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `varying vec3 vNormal_, vSeen; varying float vHigh;
      void main() {
        float facing = abs(dot(normalize(vNormal_), normalize(vSeen)));
        float edge = pow(clamp(1.0 - facing, 0.0, 1.0), 2.0);
        float shine = smoothstep(0.93, 1.0, facing) * 0.12;
        gl_FragColor = vec4(vec3(0.4, 0.5, 0.75) * (edge * 0.55 + shine), 1.0);
      }`});
  const gold = new THREE.MeshStandardMaterial({color: 0xd9a24a, metalness: 1, roughness: 0.25});
  const make = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const tubes = make(new THREE.CylinderGeometry(0.42, 0.42, 1, 16, 1, true).translate(0, 0.5, 0), glass, TUBES);
  const fill = make(new THREE.CylinderGeometry(0.27, 0.27, 1, 12).translate(0, 0.5, 0), new THREE.MeshBasicMaterial(), TUBES);
  const heads = make(new THREE.SphereGeometry(0.34, 12, 8), new THREE.MeshBasicMaterial(), TUBES);
  const feet = make(new THREE.CylinderGeometry(0.52, 0.66, 0.7, 14), gold, TUBES);
  const crowns = make(new THREE.SphereGeometry(0.46, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold, TUBES);
  const one = new THREE.Object3D(), colour = new THREE.Color();
  const bandColours = [0xff3c6a, 0xffa020, 0xffd060, 0x38e0c0, 0x3090ff, 0x9a58ff].map((value) => new THREE.Color(value));
  const place = (mesh, number, x, y, z, high) => {
    one.position.set(x, y, z);
    one.scale.set(1, high, 1);
    one.updateMatrix();
    mesh.setMatrixAt(number, one.matrix);
  };

  const show = (t, {song, radius = TUBE_RADIUS, lift = 0, beat = 0, shine = 1}) => {
    for (let number = 0; number < TUBES; number += 1) {
      // Low to high on one side, high to low on the other, so the ring has no seam
      const share = (number < TUBES / 2 ? number : TUBES - 1 - number) / (TUBES / 2 - 1);
      const turn = ((number + 0.5) / TUBES) * Math.PI * 2;
      const x = Math.sin(turn) * radius, z = Math.cos(turn) * radius;
      const high = TUBE_HIGH * (0.75 + 0.25 * Math.cos(turn * 3) ** 2) + (z < -5 ? 2.2 : 0);
      const level = clamp(song.bandAt(t, share) * 1.25 - 0.08);
      const filled = 0.25 + level * (high - 0.5);
      const floor = FLOOR + lift;
      place(feet, number, x, floor + 0.35, z, 1);
      place(tubes, number, x, floor + 0.6, z, high);
      place(fill, number, x, floor + 0.6, z, filled);
      place(heads, number, x, floor + 0.6 + filled, z, 1);
      place(crowns, number, x, floor + 0.6 + high, z, 1);
      const at = share * (bandColours.length - 1), low = Math.floor(at);
      colour.copy(bandColours[low]).lerp(bandColours[Math.min(low + 1, bandColours.length - 1)], at - low);
      fill.setColorAt(number, colour.multiplyScalar((0.42 + level * 0.55 + beat * 0.25) * shine));
      heads.setColorAt(number, colour.multiplyScalar(1.7));
    }
    for (const mesh of [tubes, fill, heads, feet, crowns]) mesh.instanceMatrix.needsUpdate = true;
    fill.instanceColor.needsUpdate = heads.instanceColor.needsUpdate = true;
  };
  return {group, show};
}

const STRINGS = 84;
const BEADS = 30;

export function buildBeadCurtain() {
  const beads = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.17, 0), new THREE.MeshBasicMaterial(), STRINGS * BEADS);
  beads.frustumCulled = false;
  const one = new THREE.Object3D(), colour = new THREE.Color();
  const colourList = LIGHT_COLOURS.map((value) => new THREE.Color(value));
  beads.show = (t, {song, radius, shine = 1}) => {
    for (let string = 0; string < STRINGS; string += 1) {
      const turn = (string / STRINGS) * Math.PI * 2 + 0.02;
      const share = Math.abs((string % 42) / 21 - 1);
      const level = clamp(song.bandAt(t, share) * 1.3 - 0.1);
      const swing = Math.sin(t * 1.1 + string * 0.6) * 0.25;
      for (let bead = 0; bead < BEADS; bead += 1) {
        const up = bead / (BEADS - 1);
        const at = radius - 1.2 * Math.sin(string * 0.9);
        one.position.set(Math.sin(turn) * at + swing * (1 - up), FLOOR + 2.5 + up * 22, Math.cos(turn) * at);
        const isLit = up < level;
        const top = Math.abs(up - level) < 0.018;
        one.scale.setScalar(top ? 1.7 : isLit ? 1 : 0.65);
        one.updateMatrix();
        beads.setMatrixAt(string * BEADS + bead, one.matrix);
        beads.setColorAt(string * BEADS + bead, colour.copy(colourList[1 + Math.floor(string / 7) % 5]).multiplyScalar((top ? 1.6 : isLit ? mix(0.42, 0.7, up) : 0.11) * shine));
      }
    }
    beads.instanceMatrix.needsUpdate = true;
    beads.instanceColor.needsUpdate = true;
  };
  return beads;
}
