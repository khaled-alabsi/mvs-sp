// What is close to the road in the effect `downhill` and rushes past the lens: wheat stalks, grass, pebbles, rail fences and glittering
// snow; the dust and stones the wheels throw; and at night the lamps mirrored in the wet road. All of it is a formula of the place or the time.
import * as THREE from "three";
import {groundAt} from "./downhill-course.js";
import {bar, box, buildBin, matte} from "./pinball-shapes.js";
import {clamp, mix, smooth} from "./song.js";

const chance = (a, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export function buildNear(course, metres, song, puff) {
  const group = new THREE.Group();
  const holder = new THREE.Object3D();
  const here = {pos: new THREE.Vector3(), ahead: new THREE.Vector3(), side: new THREE.Vector3()};
  const isBuilt = (s) => [metres.stairs, metres.roofs, metres.ski].some(({from, to}) => s > from - 4 && s < to + 4);

  // ---- the roadside, cell by cell of the road ----
  const shape = (build) => {
    const bin = buildBin();
    build((geometry, material, spot) => bin.add(geometry, material, spot));
    return bin.finish(new THREE.Group()).children.map(({geometry, material}) => ({geometry, material}));
  };
  const straw = matte(0xe8bc48, {roughness: 0.8});
  const ear = matte(0xf2d070, {roughness: 0.7});
  const blade = matte(0x6c9c34, {roughness: 0.8, side: THREE.DoubleSide});
  const weed = matte(0xf4f0d0, {roughness: 0.8});
  const stone = matte(0x8a7c70, {roughness: 0.95});
  // a pebble: a ball pushed in and out, the same amount wherever two faces meet, so it stays closed and rounded
  const pebble = (size, seed) => {
    const geometry = new THREE.IcosahedronGeometry(size, 1);
    const spots = geometry.attributes.position;
    for (let number = 0; number < spots.count; number += 1) {
      const [x, y, z] = [spots.getX(number) / size, spots.getY(number) / size, spots.getZ(number) / size];
      const by = 1 + 0.32 * Math.sin(x * 3.1 + seed) + 0.24 * Math.sin(y * 4.3 + seed * 2.7) * Math.sin(z * 3.7 + seed);
      spots.setXYZ(number, x * size * by, y * size * by, z * size * by);
    }
    return geometry;
  };
  const timber = matte(0x8a6440, {roughness: 0.85});
  const KINDS = {
    // lands it grows in, metres between cells, how far from the road, how many a cell and side
    stalk: {lands: [1], step: 0.55, off: [4.0, 10], per: 7, parts: shape((add) => {
      for (let n = 0; n < 4; n += 1) {
        const [x, z, lean] = [chance(n, 1) - 0.5, chance(n, 2) - 0.5, chance(n, 3) - 0.5];
        const top = [x * 0.5 + lean * 0.3, 0.85 + chance(n, 4) * 0.4, z * 0.5];
        add(bar([x * 0.4, 0, z * 0.4], top, 0.012, 4), straw);
        add(new THREE.SphereGeometry(0.035, 5, 4), ear, {x: top[0], y: top[1] + 0.09, z: top[2], sy: 3, rz: -lean * 0.6});
        for (let k = 0; k < 4; k += 1) add(bar([top[0], top[1] + 0.04 + k * 0.035, top[2]], [top[0] + (k % 2 ? 0.07 : -0.07), top[1] + 0.2 + k * 0.035, top[2]], 0.004, 3), ear);
      }
    })},
    grass: {lands: [0, 3], step: 0.6, off: [4.1, 9], per: 3, parts: shape((add) => {
      for (let n = 0; n < 11; n += 1) add(new THREE.ConeGeometry(0.03, 0.28 + chance(n, 5) * 0.25, 3), blade, {x: (chance(n, 6) - 0.5) * 0.45, y: 0.17, z: (chance(n, 7) - 0.5) * 0.45, rx: (chance(n, 8) - 0.5) * 0.9, rz: (chance(n, 9) - 0.5) * 0.9});
      add(new THREE.SphereGeometry(0.045, 6, 4), weed, {x: 0.1, y: 0.34, z: 0.05});
    })},
    pebble: {lands: [0, 1, 3, 4], step: 0.9, off: [3.45, 4.5], per: 2, parts: shape((add) => {
      for (let n = 0; n < 4; n += 1) add(pebble(0.03 + chance(n, 10) * 0.045, n * 5), stone, {x: (chance(n, 11) - 0.5) * 0.6, y: 0.02, z: (chance(n, 12) - 0.5) * 0.6, sx: 1.3, sy: 0.55, ry: n * 2});
    })},
    fence: {lands: [1, 3], step: 3, off: [4.7, 4.7], per: 1, isFence: true, parts: shape((add) => {
      add(box(0.16, 1.0, 0.16, 0.04), timber, {y: 0.45, rz: 0.05});
      for (const y of [0.45, 0.8]) add(box(0.09, 0.1, 3.05, 0.02), timber, {y, z: 1.5, rx: y > 0.6 ? 0.012 : -0.02});
    })},
  };
  const kinds = Object.values(KINDS).map((kind) => {
    const most = Math.ceil(62 / kind.step) * kind.per * 2;
    const meshes = kind.parts.map(({geometry, material}) => {
      const mesh = new THREE.InstancedMesh(geometry, material, most);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.userData.isLow = true;
      group.add(mesh);
      return mesh;
    });
    return {...kind, most, meshes};
  });
  // the glitter of the snow: tiny grains that flash in turn
  const glints = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 1.8, 2.2)}), 1400);
  glints.frustumCulled = false;
  glints.userData.isLow = true;
  group.add(glints);

  // ---- the lamps in the wet road at night, and the car's own lights ----
  const shineOf = (colour, opacity) => new THREE.MeshBasicMaterial({map: puff, color: colour, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending});
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mirrors = new THREE.InstancedMesh(flat, shineOf(0xffb45a, 0.85), 60);
  mirrors.frustumCulled = false;
  mirrors.userData.isLow = true;
  group.add(mirrors);
  const own = [[0xfff0c0, 0.5, 6, 0.55], [0xfff0c0, 0.5, 6, -0.55], [0xff3020, 0.7, -3.4, 0.6], [0xff3020, 0.7, -3.4, -0.6]].map(([colour, opacity, ahead, side]) => {
    const mesh = new THREE.Mesh(flat, shineOf(colour, opacity));
    mesh.scale.set(1.1, 1, 7);
    group.add(mesh);
    return {mesh, ahead, side};
  });

  // ---- dust and stones from the wheels ----
  const PUFFS = 150;
  const spots = new Float32Array(PUFFS * 3);
  const looks = new Float32Array(PUFFS * 2);
  const dustShape = new THREE.BufferGeometry();
  dustShape.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  dustShape.setAttribute("aLook", new THREE.BufferAttribute(looks, 2));
  const dustPaint = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {map: {value: puff}, colour: {value: new THREE.Color()}, tall: {value: 900}},
    vertexShader: `attribute vec2 aLook; uniform float tall; varying float shade;
      void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); shade = aLook.y; gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(aLook.x * tall * projectionMatrix[1][1] * 0.5 / -seen.z, 0.0, 420.0); shade *= smoothstep(0.8, 3.0, -seen.z); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 colour; varying float shade;
      void main() { gl_FragColor = vec4(colour, texture2D(map, gl_PointCoord).a * shade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const dust = new THREE.Points(dustShape, dustPaint);
  dust.frustumCulled = false;
  group.add(dust);
  const STONES = 70;
  const stones = new THREE.InstancedMesh(pebble(0.038, 1.7), matte(0xffffff, {roughness: 0.95}), STONES);
  const EARTH = [0x6a4e36, 0x87705a, 0x8a8078, 0x574436].map((colour) => new THREE.Color(colour));
  for (let number = 0; number < STONES; number += 1) stones.setColorAt(number, EARTH[number % 4]);
  stones.frustumCulled = false;
  group.add(stones);
  const DUST = [0xd8b890, 0xf0cc78, 0xf4f8ff, 0xe8b088, 0x9aa8c8, 0xf2d8a0];

  // `spotOf(time)`: where the car was: {s, off, up}; `strength(time)`: how fast it went, 0 in the air or standing
  // `sight`: from the lens to the car as [eye, middle]; nothing that stands up grows in it
  const line = new THREE.Line3();
  const nearest = new THREE.Vector3();
  const foot = new THREE.Vector3();
  group.show = (t, s, spotOf, strength, night, tall, sight) => {
    line.set(sight[0].clone().setY(0), sight[1].clone().setY(0));
    const eye = sight[0];
    for (const kind of kinds) {
      let used = 0;
      for (let cell = Math.floor((s - 16) / kind.step); cell <= Math.floor((s + 45) / kind.step); cell += 1) {
        const at = cell * kind.step;
        const road = course.read(at, here);
        if (!kind.lands.includes(road.land) || isBuilt(at)) continue;
        for (let half = -1; half <= 1; half += 2) for (let n = 0; n < kind.per && used < kind.most; n += 1) {
          const off = half * mix(kind.off[0], kind.off[1], chance(cell, n + half * 9) ** 1.4);
          if (road.land === 5 && off < -8) continue;
          const along = kind.isFence ? at : at + chance(cell, n * 3 + half) * kind.step;
          if (kind.isFence && chance(Math.floor(at / 30), half) < 0.45) continue;
          course.spot(along, off, groundAt(along, off) + 0.02, holder.position);
          foot.copy(holder.position).setY(0);
          // a fence runs 3 m on from its post, so its middle is asked too, with more room
          if (kind.isFence && line.closestPointToPoint(course.spot(at + 1.5, off, 0, nearest).setY(0).clone(), true, new THREE.Vector3()).distanceTo(nearest) < 3) continue;
          if (Math.hypot(holder.position.x - eye.x, holder.position.z - eye.z) < 2.6 || line.closestPointToPoint(foot, true, nearest).distanceTo(foot) < 1.3) continue;
          holder.rotation.set(0, kind.isFence ? -course.read(along, here).heading + Math.PI : chance(cell, n) * 6.3, 0);
          holder.scale.setScalar(kind.isFence ? 1 : 0.75 + chance(n, cell) * 0.6);
          holder.updateMatrix();
          for (const mesh of kind.meshes) mesh.setMatrixAt(used, holder.matrix);
          used += 1;
          course.read(at, here);
        }
      }
      for (const mesh of kind.meshes) { mesh.count = used; mesh.instanceMatrix.needsUpdate = true; }
    }

    let used = 0;
    for (let cell = Math.floor((s - 14) / 0.25); cell <= Math.floor((s + 40) / 0.25) && used < 1400; cell += 1) {
      const at = cell * 0.25;
      if (course.read(at, here).land !== 2 || isBuilt(at)) continue;
      for (let n = 0; n < 4 && used < 1400; n += 1) {
        const off = (chance(cell, n) < 0.5 ? -1 : 1) * (3.6 + chance(cell, n + 20) * 10);
        const flash = Math.max(0, Math.sin(t * 7 + chance(cell, n + 40) * 40)) ** 8;
        if (flash < 0.05) continue;
        course.spot(at, off, groundAt(at, off) + 0.1, holder.position);
        holder.rotation.set(0, cell, 0);
        holder.scale.setScalar(flash * (0.6 + chance(cell, n + 60)));
        holder.updateMatrix();
        glints.setMatrixAt(used, holder.matrix);
        used += 1;
      }
    }
    glints.count = used;
    glints.instanceMatrix.needsUpdate = true;

    // the lampposts stand every 12 m of the city (downhill-world places them), so their mirrors do too
    used = 0;
    for (let cell = Math.floor((s - 30 + 40) / 12); cell <= Math.floor((s + 120 + 40) / 12) && used < 60; cell += 1) {
      const at = cell * 12 - 40;
      if (course.read(at, here).land !== 4 || isBuilt(at)) continue;
      for (const half of [-1, 1]) {
        const beat = song.pulse(half > 0 ? song.kicks : song.snares, t, 7);
        course.spot(at, half * 2.3, 0.07, holder.position);
        holder.rotation.set(0, -here.heading, 0);
        holder.scale.set(1.3 + Math.sin(t * 9 + cell) * 0.12, 1, 8 + beat * 3);
        holder.updateMatrix();
        mirrors.setMatrixAt(used, holder.matrix);
        used += 1;
        course.read(at, here);
      }
    }
    mirrors.count = used;
    mirrors.instanceMatrix.needsUpdate = true;
    const car = spotOf(t);
    for (const {mesh, ahead, side} of own) {
      course.spot(car.s + ahead, car.off + side, 0.08, mesh.position);
      mesh.rotation.y = -course.read(car.s + ahead, here).heading;
      mesh.visible = night > 0.3 && car.up < 0.5;
    }

    dustPaint.uniforms.tall.value = tall;
    dustPaint.uniforms.colour.value.set(DUST[course.read(s, here).land]);
    for (let number = 0; number < PUFFS; number += 1) {
      const born = (Math.floor(t * 70) - number) / 70;
      const age = t - born;
      const from = spotOf(born);
      const half = number % 2 ? 1 : -1;
      const at = from.s - 1.5 - chance(born, 2) * 0.5;
      const road = course.read(at, here);
      course.spot(at, from.off + half * 1.0 + (chance(born, 1) - 0.5) * age * 3, from.up + 0.15 + age * (0.5 + chance(born, 3) * 1.1), holder.position);
      spots.set([holder.position.x, holder.position.y, holder.position.z], number * 3);
      looks.set([0.45 + age * 1.9, strength(born) * 0.42 * clamp(1 - age / 2.1) * smooth(0, 0.12, age)], number * 2);
    }
    dustShape.attributes.position.needsUpdate = dustShape.attributes.aLook.needsUpdate = true;
    for (let number = 0; number < STONES; number += 1) {
      const born = (Math.floor(t * 90) - number) / 90;
      const age = t - born;
      const from = spotOf(born);
      const half = number % 2 ? 1 : -1;
      const high = from.up + 0.2 + age * (2 + chance(born, 4) * 4.5) - age * age * 9;
      course.spot(from.s - 1.4 - age * chance(born, 6) * 4, from.off + half * (1.0 + age * chance(born, 5) * 4), Math.max(0.05, high), holder.position);
      holder.rotation.set(age * 17, number, age * 11);
      // flat ones, long ones and crumbs: no two the same
      // none on the roofs, and none close to the lens, where a crumb would fill the picture like a boulder
      const clear = isBuilt(from.s) ? 0 : smooth(2.5, 5, holder.position.distanceTo(eye));
      const size = high < 0.05 && age > 0.3 ? 0.001 : Math.max(0.001, clear * strength(born) * (0.35 + chance(born, 7) ** 2 * 1.1));
      holder.scale.set(size * (1 + chance(born, 8) * 0.8), size * (0.45 + chance(born, 9) * 0.5), size);
      holder.updateMatrix();
      stones.setMatrixAt(number, holder.matrix);
    }
    stones.instanceMatrix.needsUpdate = true;
  };
  return group;
}
