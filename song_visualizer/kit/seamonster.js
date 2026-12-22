// A giant beast of the sea: arms with suckers that rise from the water, bend and strike, and a head with burning eyes. The head looks to -x.
import * as THREE from "three";
import {mix, smooth} from "./song.js";

const JOINTS = 34;                   // along an arm
const ROUND = 14;                    // round it
const SUCKERS = 17;                  // pairs along the lower side of an arm

// Wet skin: dark red above, pale below, with spots that glow. `u` 0.5 is the lower side of an arm
function paintSkin(random, isGlow, isHead = false) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 1024});
  const pen = canvas.getContext("2d");
  if (isGlow) {
    pen.fillStyle = "#000000";
    pen.fillRect(0, 0, 512, 1024);
    for (let number = 0; number < (isHead ? 46 : 90); number += 1) {
      const [x, y, size] = [isHead ? 40 + random() * 432 : random() < 0.5 ? random() * 130 : 382 + random() * 130, 30 + random() * 964, 4 + random() * 11];
      const shine = pen.createRadialGradient(x, y, 0, x, y, size * 1.8);
      shine.addColorStop(0, "#9dfcff");
      shine.addColorStop(0.35, "#19b9d8");
      shine.addColorStop(1, "rgba(0,40,70,0)");
      pen.fillStyle = shine;
      pen.fillRect(x - size * 2, y - size * 2, size * 4, size * 4);
    }
    if (isHead) {                                                // cracks with fire below them
      pen.lineCap = "round";
      for (let crack = 0; crack < 7; crack += 1) {
        let [x, y] = [random() * 512, 200 + random() * 120];
        for (let step = 0; step < 26; step += 1) {
          const to = [x + (random() - 0.5) * 40, y + 24];
          for (const [wide, tint] of [[13, "rgba(120,14,0,0.3)"], [5, "rgba(255,70,8,0.75)"], [1.8, "#ffc060"]]) {
            pen.strokeStyle = tint;
            pen.lineWidth = wide * (1 - step / 34);
            pen.beginPath();
            pen.moveTo(x, y);
            pen.lineTo(...to);
            pen.stroke();
          }
          [x, y] = to;
        }
      }
    }
  } else {
    const across = pen.createLinearGradient(0, 0, 512, 0);
    for (const [at, tint] of [[0, "#3d0f1c"], [0.22, "#5a1522"], [0.33, "#8a3034"], [0.42, "#c98474"], [0.5, "#dba692"], [0.58, "#c98474"], [0.67, "#8a3034"], [0.78, "#5a1522"], [1, "#3d0f1c"]]) across.addColorStop(at, tint);
    pen.fillStyle = isHead ? "#7d2029" : across;
    pen.fillRect(0, 0, 512, 1024);
    if (isHead) {                                                // veins that branch over the skull
      pen.lineCap = "round";
      for (let vein = 0; vein < 9; vein += 1) {
        let [x, y] = [random() * 512, 0];
        for (let step = 0; step < 34; step += 1) {
          const to = [x + (random() - 0.5) * 46, y + 31];
          pen.strokeStyle = `rgba(32,4,16,${0.35 + random() * 0.3})`;
          pen.lineWidth = 3 + random() * 7;
          pen.beginPath();
          pen.moveTo(x, y);
          pen.lineTo(...to);
          pen.stroke();
          [x, y] = to;
        }
      }
    }
    for (let number = 0; number < 2600; number += 1) {
      const [x, y, size] = [random() * 512, random() * 1024, 2 + random() * 15];
      pen.fillStyle = random() < 0.6 ? `rgba(20,3,12,${0.05 + random() * 0.16})` : `rgba(230,120,90,${random() * 0.08})`;
      pen.beginPath();
      pen.ellipse(x, y, size, size * (0.5 + random()), random() * 3, 0, 7);
      pen.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;

  return texture;
}

// Warts, folds and scars of the skin, as heights
function paintWarts(random, times) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 512});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#6a6a6a";
  pen.fillRect(0, 0, 512, 512);
  for (let number = 0; number < 900; number += 1) {
    const [x, y, size] = [random() * 512, random() * 512, 3 + random() ** 3 * 22];
    for (const [moveX, moveY] of [[0, 0], [512, 0], [0, 512], [-512, 0], [0, -512]]) {        // what leaves at one edge comes in at the other
      const bump = pen.createRadialGradient(x + moveX, y + moveY, 0, x + moveX, y + moveY, size);
      const light = random() < 0.75 ? "255,255,255" : "0,0,0";
      bump.addColorStop(0, `rgba(${light},0.55)`);
      bump.addColorStop(0.7, `rgba(${light},0.2)`);
      bump.addColorStop(1, `rgba(${light},0)`);
      pen.fillStyle = bump;
      pen.fillRect(x + moveX - size, y + moveY - size, size * 2, size * 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(times, times);
  texture.anisotropy = 8;

  return texture;
}

export function buildSkin(random, {isHead = false} = {}) {
  const skin = new THREE.MeshPhysicalMaterial({map: paintSkin(random, false, isHead), emissiveMap: paintSkin(random, true, isHead), emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.42,
                                               bumpMap: paintWarts(random, isHead ? 0.5 : 1), bumpScale: 3, clearcoat: 0.8, clearcoatRoughness: 0.25, envMapIntensity: 0.9});
  // Its edge catches a cold light, so the dark body stands out from the dark sky
  skin.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      totalEmissiveRadiance += mix(vec3(0.5, 0.1, 0.08), vec3(0.16, 0.42, 0.5), clamp(normal.y * 0.5 + 0.5, 0.0, 1.0)) * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0) * 0.55;`);
  };

  return skin;
}

// One arm. `pose` moves it: the foot, the way it strikes along the water (x, z), how far it is bent (-0.5 leans back, 2.8 lies on the water)
export function buildArm(skin, {long = 40, thick = 2.1} = {}) {
  const count = (JOINTS + 1) * (ROUND + 1);
  const geometry = new THREE.BufferGeometry();
  const place = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const side = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const uvList = [];
  const faceList = [];
  for (let joint = 0; joint <= JOINTS; joint += 1) {
    for (let corner = 0; corner <= ROUND; corner += 1) {
      uvList.push(corner / ROUND, (joint / JOINTS) * long / 18);
      if (!joint || !corner) continue;
      const [here, before] = [joint * (ROUND + 1) + corner, (joint - 1) * (ROUND + 1) + corner];
      faceList.push(before - 1, here - 1, here, before - 1, here, before);
    }
  }
  geometry.setAttribute("position", place).setAttribute("normal", side).setAttribute("uv", new THREE.Float32BufferAttribute(uvList, 2)).setIndex(faceList);
  const arm = new THREE.Mesh(geometry, skin);
  arm.frustumCulled = false;
  arm.castShadow = arm.receiveShadow = true;
  const cups = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.42, 8, 14), new THREE.MeshPhysicalMaterial({color: 0xe8b9a2, roughness: 0.3, clearcoat: 1, side: THREE.DoubleSide}), SUCKERS * 2);
  cups.frustumCulled = false;
  const group = new THREE.Group();
  group.add(arm, cups);

  const middle = new THREE.Vector3();
  const [along, down, across, out] = Array.from({length: 4}, () => new THREE.Vector3());
  const matrix = new THREE.Matrix4();
  const tip = new THREE.Vector3();
  const flat = new THREE.Vector3();
  // One ring of the arm round `middle`; `along` is the way it runs, `down` the side with the suckers
  const layRing = (joint, wideness = 1) => {
    const share = joint / JOINTS;
    flat.crossVectors(along, down).normalize();
    down.crossVectors(flat, along).normalize();
    const wide = thick * wideness * ((1 - share) ** 0.8 * 0.93 + 0.07);
    for (let corner = 0; corner <= ROUND; corner += 1) {
      const round = (corner / ROUND) * Math.PI * 2;
      out.copy(down).multiplyScalar(-Math.cos(round)).addScaledVector(flat, Math.sin(round));
      const index = joint * (ROUND + 1) + corner;
      side.setXYZ(index, out.x, out.y, out.z);
      place.setXYZ(index, middle.x + out.x * wide, middle.y + out.y * wide, middle.z + out.z * wide);
    }
    if (joint % 2 === 0) return;
    for (const half of [-1, 1]) {
      const size = wide * 0.27;
      out.copy(down).multiplyScalar(0.9).addScaledVector(flat, half * 0.42).normalize();
      matrix.makeBasis(flat, along, out).scale(new THREE.Vector3(size, size, size)).setPosition(middle.x + out.x * wide * 0.98, middle.y + out.y * wide * 0.98, middle.z + out.z * wide * 0.98);
      cups.setMatrixAt(joint - 1 + (half + 1) / 2, matrix);
    }
  };
  const finish = () => {
    tip.copy(middle);
    place.needsUpdate = side.needsUpdate = cups.instanceMatrix.needsUpdate = true;
  };
  const pose = ({x, y, z, toX, toZ, bend, start = 0, sway = 0, now = 0, curl = 0}) => {      // `start`: how it leaves its foot, 0 straight up
    middle.set(x, y, z);
    across.set(-toZ, 0, toX);
    for (let joint = 0; joint <= JOINTS; joint += 1) {
      const share = joint / JOINTS;
      const lean = start + bend * share ** 0.85 + curl * share ** 4 + 0.16 * Math.sin(share * 7 - now * 2.1) * share;
      const swing = sway * Math.sin(share * 4.2 - now * 1.7) * share;
      along.set(toX * Math.sin(lean), Math.cos(lean), toZ * Math.sin(lean)).addScaledVector(across, swing).normalize();
      down.set(toX * Math.cos(lean), -Math.sin(lean), toZ * Math.cos(lean));
      layRing(joint);
      if (joint < JOINTS) middle.addScaledVector(along, long / JOINTS);
    }
    finish();
  };
  // Lays the arm along a path: `readSpot(share, into)` gives a place on it, `readInside(place, into)` the way its suckers look
  const [before, after] = [new THREE.Vector3(), new THREE.Vector3()];
  const follow = (readSpot, readInside, wideness = 1) => {
    for (let joint = 0; joint <= JOINTS; joint += 1) {
      const share = joint / JOINTS;
      readSpot(Math.max(0, share - 0.012), before);
      readSpot(Math.min(1, share + 0.012), after);
      along.subVectors(after, before).normalize();
      readSpot(share, middle);
      readInside(middle, down);
      layRing(joint, wideness);
    }
    finish();
  };

  return {group, pose, follow, tip, long};
}

// How an arm strikes: 0 raised, 1 on the water at the very moment of the hit, then slowly up again. `lead` is how long the way down takes
export function readStrike(t, hitList, lead) {
  let value = 0;
  for (const hit of hitList) {
    const age = t - hit;
    if (age > -lead && age <= 0) value = Math.max(value, (1 + age / lead) ** 3.2);
    else if (age > 0 && age < 1.6) value = Math.max(value, 1 - smooth(0.16, 1.5, age));
  }

  return value;
}

const LUMPS = [[0.9, 0.35, 0.2, 0.09], [-0.4, 0.8, 0.45, 0.12], [0.3, 0.2, -0.9, 0.08], [-0.8, 0.1, -0.5, 0.07]];

// Where the skull's surface is, on the way (x, y, z) of length 1 from its middle
function readSkull(x, y, z, into) {
  let wide = 11.5 + 3.2 * smooth(-0.2, 0.55, y) - 2.4 * smooth(0.65, 1, y);
  for (const [lumpX, lumpY, lumpZ, much] of LUMPS) wide *= 1 + much * Math.sin(3 * (x * lumpX + y * lumpY + z * lumpZ) * 2.4 + much * 60);
  const veins = Math.abs(Math.sin(Math.atan2(z, x) * 9 + Math.sin(y * 6) * 0.8)) ** 6;
  wide += veins * 0.5 * smooth(-0.1, 0.4, y);

  return into.set(x * wide + 4.5 * smooth(0, 1, y) ** 1.4, y * (y > 0 ? 23 : 13) + 3, z * wide);
}

export const MOUTH = new THREE.Vector3(-11.6, -0.6, 0);         // in the head's own measure
const TEETH = [[3.15, 22, 1.5, 0.5], [2.35, 16, 1.15, 1.15], [1.6, 11, 0.8, 1.8]];         // rows: how far from the middle, how many, how long, how deep

// A round mouth full of teeth. It looks to -x, opens with `open` 0 to 1, and its throat burns with `heat`
function buildMouth(skin) {
  const group = new THREE.Group();
  const gum = new THREE.MeshPhysicalMaterial({color: 0x5a0f1a, roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide});
  const bone = new THREE.MeshPhysicalMaterial({color: 0xf0e2c0, roughness: 0.3, clearcoat: 0.8, emissive: 0x30200c});
  const lip = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.85, 18, 48).rotateY(Math.PI / 2), skin);
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 1.1, 4.6, 36, 6, true).rotateZ(Math.PI / 2).translate(2.1, 0, 0), gum);
  const throat = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28).rotateY(-Math.PI / 2).translate(3.9, 0, 0), new THREE.MeshBasicMaterial({color: 0xffffff}));
  const rowList = TEETH.map(([far, count, long, deep]) => {
    const row = new THREE.InstancedMesh(new THREE.ConeGeometry(0.26, long, 9).translate(0, long / 2, 0), bone, count);
    row.position.x = deep;
    row.frustumCulled = false;
    return {row, far, count};
  });
  lip.castShadow = true;
  group.add(lip, tunnel, throat, ...rowList.map(({row}) => row));
  const tooth = new THREE.Object3D();

  return {group, show({open, heat}) {
    const wide = 0.45 + open * 0.75;
    group.scale.set(1, wide * 1.12, wide);
    rowList.forEach(({row, far, count}, number) => {
      for (let index = 0; index < count; index += 1) {
        const round = (index / count) * Math.PI * 2 + number * 0.14;
        tooth.position.set(0, Math.cos(round) * far, Math.sin(round) * far);
        tooth.rotation.set(round + Math.PI, 0, 0);                  // to the middle, and a little outwards
        tooth.rotateZ(0.55 * open);
        tooth.scale.set(1 / wide, 1, 1 / wide).multiplyScalar(index % 3 ? 0.85 : 1.1);
        tooth.updateMatrix();
        row.setMatrixAt(index, tooth.matrix);
      }
      row.instanceMatrix.needsUpdate = true;
    });
    throat.material.color.setRGB(0.5, 0.06, 0.02).lerp(new THREE.Color(1.2, 6, 5.2), heat).multiplyScalar(0.7 + open * 0.8);
    gum.emissive.setRGB(0.02 + heat * 0.1, heat * 0.55, heat * 0.5);
  }};
}

export function buildHead(skin, armSkin) {
  const group = new THREE.Group();
  // 1. The skull: narrow at the eyes, a high bag behind them
  const geometry = new THREE.SphereGeometry(1, 96, 72);
  const place = geometry.attributes.position;
  const spot = new THREE.Vector3();
  for (let index = 0; index < place.count; index += 1) {
    spot.fromBufferAttribute(place, index);
    readSkull(spot.x, spot.y, spot.z, spot);
    place.setXYZ(index, spot.x, spot.y, spot.z);
  }
  geometry.computeVertexNormals();
  const uv = geometry.attributes.uv;
  for (let index = 0; index < uv.count; index += 1) uv.setXY(index, uv.getX(index) * 6, uv.getY(index) * 2.4);
  const skull = new THREE.Mesh(geometry, skin);
  skull.castShadow = skull.receiveShadow = true;
  group.add(skull);

  // Spikes of horn in five rows from its brow over the crown to its neck, the middle row the longest
  const spikeList = [];
  for (const row of [-2, -1, 0, 1, 2]) {
    for (let number = 0; number < 11; number += 1) {
      const over = mix(0.42, 2.75, (number + (row % 2 ? 0.5 : 0)) / 11);                      // from the front, over the top, to the back
      const wide = row * 0.4;
      spikeList.push({way: new THREE.Vector3(-Math.cos(over) * Math.cos(wide), Math.sin(over) * Math.cos(wide), Math.sin(wide)), long: (6.6 - Math.abs(row) * 1.3) * (0.6 + 0.55 * Math.sin((number / 10) * Math.PI))});
    }
  }
  const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.85, 1, 9).translate(0, 0.42, 0), new THREE.MeshPhysicalMaterial({color: 0x2a1714, roughness: 0.35, clearcoat: 0.9, emissive: 0x5a1206, emissiveIntensity: 0.6}), spikeList.length);
  spikes.castShadow = true;
  spikes.frustumCulled = false;
  const spike = new THREE.Object3D();
  const [near, far] = [new THREE.Vector3(), new THREE.Vector3()];
  spikeList.forEach(({way, long}, index) => {
    readSkull(way.x, way.y, way.z, near);
    far.set(way.x / 13, way.y / 23, way.z / 13).normalize();       // straight out of a body that is higher than wide
    far.x += 0.35;                                                 // and laid back
    spike.position.copy(near);
    spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), far.normalize());
    spike.scale.set(1, long, 1);
    spike.updateMatrix();
    spikes.setMatrixAt(index, spike.matrix);
  });
  skull.add(spikes);

  const mouth = buildMouth(skin);
  mouth.group.position.copy(MOUTH);
  group.add(mouth.group);

  // 2. The eyes under heavy brows
  const eyePaint = new THREE.ShaderMaterial({
    uniforms: {power: {value: 1}, open: {value: 1}},
    vertexShader: "varying vec3 vSpot; void main() { vSpot = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float power, open; varying vec3 vSpot;
      void main() {
        vec3 way = normalize(vSpot);
        float out_ = length(way.yz);
        float slit = smoothstep(0.1, 0.15, abs(way.z) + abs(way.y) * 0.17);
        float rays = 0.88 + 0.12 * sin(atan(way.y, way.z) * 26.0 + sin(out_ * 14.0) * 2.0);
        vec3 colour = mix(vec3(2.6, 1.7, 0.2), vec3(2.3, 0.4, 0.03), smoothstep(0.12, 0.62, out_)) * rays * slit;
        colour = mix(colour, vec3(0.1, 0.012, 0.01), smoothstep(0.62, 0.74, out_));
        colour = mix(colour, vec3(0.07, 0.012, 0.012), smoothstep(-0.55, -0.35, way.x));        // the back of the ball
        if (abs(way.y) > open) colour = vec3(0.09, 0.02, 0.025);
        gl_FragColor = vec4(colour * power + vec3(1.0) * smoothstep(0.985, 0.995, dot(way, normalize(vec3(-0.8, 0.45, 0.3)))) * 1.6, 1.0);
      }`});
  for (const half of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(2.7, 40, 30), eyePaint);
    readSkull(-0.83, 0.2, half * 0.52, near);                      // the eye sits in the surface, whatever lump is there
    eye.position.set(near.x + 1.05, near.y, near.z - half * 0.65);
    eye.rotation.y = -half * 0.42;
    const lid = new THREE.Mesh(new THREE.SphereGeometry(2.86, 40, 26, 0, Math.PI * 2, 0, Math.PI * 0.64).rotateZ(-Math.PI / 2), skin);        // skin round the ball, open to the front
    lid.castShadow = true;
    eye.add(lid);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(3, 1.15, 16, 40, Math.PI * 1.15), skin);
    brow.position.copy(eye.position).add(far.set(-0.8, 0.3, 0));
    brow.rotation.set(half * 0.42 + 0.1, -Math.PI / 2 - half * 0.42, 0, "YXZ");
    brow.castShadow = true;
    group.add(eye, brow);
  }

  // 3. The small arms of its face
  const beard = Array.from({length: 9}, (_, number) => {
    const share = (number - 4) / 4;
    const arm = buildArm(armSkin, {long: 17 - Math.abs(share) * 4, thick: 1.35});
    group.add(arm.group);
    return {arm, share, phase: number * 1.7};
  });

  // `open`: how far its mouth is open, `heat`: how near the beam is, 1 while it burns
  return {group, show(t, {beat, rage, open = beat, heat = 0}) {
    mouth.show({open, heat});
    const swell = 1 + beat * 0.035;
    skull.scale.set(swell, 1 + beat * 0.05, swell);
    eyePaint.uniforms.power.value = 0.55 + rage * 0.35 + beat * 1.3;
    const blink = (t * 0.31) % 1;
    eyePaint.uniforms.open.value = blink < 0.035 ? Math.abs(blink - 0.0175) / 0.0175 : 1;
    for (const {arm, share, phase} of beard) {
      // They hang down before the mouth, and their tips roll up at each beat
      arm.pose({x: -10.2 + Math.abs(share) * 3, y: -4.4 + share * share * 2.4, z: share * 8, toX: -Math.cos(share * 0.9), toZ: Math.sin(share * 0.9), start: 1.5, bend: 1.15 + 0.2 * Math.sin(t * 1.4 + phase) - beat * 0.7,
                sway: 0.4, now: t + phase, curl: -1.7 - beat * 1.1});
    }
  }};
}
