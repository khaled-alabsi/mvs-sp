// The lamp's beams in the mist, the lightning, and what flies: hiss where the beam meets the spikes, spray at the rock.
import * as THREE from "three";
import {NOISE} from "./lighthouse-glsl.js";

// Two beams from the lamp. The first tilts down and touches the liquid, the second runs out level into the mist
export function buildBeams(shared) {
  const material = (strength) => new THREE.ShaderMaterial({
    uniforms: {...shared, uStrength: {value: strength}, uPower: {value: 1}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vSpot, vNormal_, vAxis; varying float vAlong;
      void main() {
        vAlong = position.z;
        vAxis = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        vec4 spot = modelMatrix * vec4(position, 1.0);
        vSpot = spot.xyz;
        vNormal_ = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * spot;
      }`,
    fragmentShader: `uniform float uNow, uPower, uStrength, uBeat; uniform vec3 uLamp;
      varying vec3 vSpot, vNormal_, vAxis; varying float vAlong;
      ${NOISE}
      void main() {
        vec3 view = normalize(cameraPosition - vSpot);
        float facing = abs(dot(view, normalize(vNormal_)));
        float body = pow(facing, 4.0);
        float thin = pow(fbm3(vSpot * 0.13 + vec3(uNow * 0.7, -uNow * 0.3, 0.0)), 2.0) * 2.2;
        float fade = pow(1.0 - vAlong, 1.5) * smoothstep(0.0, 0.03, vAlong) * smoothstep(1.0, 8.0, length(cameraPosition - vSpot));
        // A beam that comes at the lens would stand before the tower as a flat triangle, so it thins out there
        float head_ = 1.0 - smoothstep(0.82, 0.98, abs(dot(vAxis, view)));
        float shine = body * fade * head_ * (0.45 + thin * 1.1) * uPower * uStrength;
        gl_FragColor = vec4(mix(vec3(1.0, 0.66, 0.3), vec3(1.0, 0.92, 0.74), body) * shine, 1.0);
      }`,
  });
  // A cone from the lamp along +z, one unit long and one unit wide at its end
  const cone = new THREE.CylinderGeometry(1, 0.035, 1, 40, 30, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const down = new THREE.Mesh(cone, material(0.75));
  const level = new THREE.Mesh(cone, material(0.3));
  const group = new THREE.Group();
  group.add(down, level);
  const target = new THREE.Vector3();

  // `aim`: a place the first beam holds instead of its turn, to cut the great wave
  return {group, show({turn, power, lamp, aim}) {
    group.visible = power > 0.01;
    down.position.copy(lamp);
    level.position.copy(lamp);
    if (aim) target.copy(aim); else target.set(Math.cos(turn) * 44, 0, Math.sin(turn) * 44);
    down.lookAt(target);
    const wide = aim ? 3 : 5.5;
    down.scale.set(wide, wide, lamp.distanceTo(target) * (aim ? 1.5 : 1.22));
    level.visible = !aim;
    level.lookAt(target.set(lamp.x - Math.cos(turn) * 100, lamp.y - 1, lamp.z - Math.sin(turn) * 100));
    level.scale.set(8, 8, 150);
    down.material.uniforms.uPower.value = level.material.uniforms.uPower.value = power;
  }};
}

// Jagged bolts from the sky to the sea, far off, one on a strong snare
export function buildLightning(random, hitList) {
  const material = new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 2.7, 4.6), fog: false});
  const group = new THREE.Group();
  const buildBolt = () => {
    const bolt = new THREE.Group();
    const turn = -Math.PI / 2 + (random() - 0.5) * 3.4;
    const away = 210 + random() * 170;
    let point = new THREE.Vector3(Math.cos(turn) * away, 130 + random() * 50, Math.sin(turn) * away);
    const points = [point];
    while (point.y > 0) {
      point = point.clone().add(new THREE.Vector3((random() - 0.5) * 22, -8 - random() * 12, (random() - 0.5) * 14));
      points.push(point);
    }
    const addLine = (list, wide) => {
      const path = new THREE.CurvePath();
      for (let number = 1; number < list.length; number += 1) path.add(new THREE.LineCurve3(list[number - 1], list[number]));
      bolt.add(new THREE.Mesh(new THREE.TubeGeometry(path, list.length * 4, wide, 5), material));
    };
    addLine(points, 0.55);
    for (let number = 2; number < points.length - 2; number += 3) {
      const branch = [points[number]];
      for (let step = 0; step < 4; step += 1) branch.push(branch.at(-1).clone().add(new THREE.Vector3((random() - 0.3) * 20, -4 - random() * 8, (random() - 0.5) * 14)));
      addLine(branch, 0.22);
    }
    group.add(bolt);
    return bolt;
  };
  const list = hitList.map(({t}) => ({t, bolt: buildBolt()}));

  return {group, show(t, seen) {
    let flash = 0;
    for (const item of list) {
      const age = t - item.t;
      item.bolt.visible = seen && age >= 0 && age < 0.26 && !(age > 0.08 && age < 0.13);
      if (seen && age >= 0 && age < 1) flash = Math.max(flash, Math.exp(-age * 8));
    }
    return flash;
  }};
}

// Many drops of the liquid or puffs of spray, each by a formula from its moment on. `list`: {t, x, y, z, vx, vy, vz, size, life}
export function buildFlying(list, material, {fall = 14, shape = new THREE.IcosahedronGeometry(1, 1), most = 1400} = {}) {
  const mesh = new THREE.InstancedMesh(shape, material, most);
  mesh.frustumCulled = false;
  const sorted = [...list].sort((one, two) => one.t - two.t);
  const longest = Math.max(1, ...sorted.map((one) => one.life));
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const way = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  mesh.show = (t) => {
    let low = 0;
    let high = sorted.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (sorted[middle].t < t - longest) low = middle + 1; else high = middle;
    }
    let number = 0;
    for (let index = low; index < sorted.length && number < most; index += 1) {
      const one = sorted[index];
      if (one.t > t) break;
      const age = t - one.t;
      if (age > one.life) continue;
      place.set(one.x + one.vx * age, one.y + one.vy * age - fall * age * age * 0.5, one.z + one.vz * age);
      way.set(one.vx, one.vy - fall * age, one.vz);
      const speed = way.length();
      turned.setFromUnitVectors(up, way.divideScalar(Math.max(speed, 1e-4)));
      const wide = one.size * Math.min(1, (one.life - age) * 3);
      matrix.compose(place, turned, size.set(wide * 0.8, wide * (1.15 + speed * 0.075), wide * 0.8));
      mesh.setMatrixAt(number, matrix);
      number += 1;
    }
    mesh.count = number;
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}
