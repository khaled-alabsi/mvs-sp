// The three extreme events. `wide`: a sky full of thousands of green eyes that open and shut in waves. `mix`: all stations at once, their
// dwellers in each other's lands, then a wheel of worlds round the pointer. `overload`: the radio blows itself up like a balloon over a night
// city.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {buildCanvasTexture, buildGlass, buildGlow, buildPoints, lathe, mesh, TAU} from "./magiceye-common.js";
import {buildEye, buildTargetMaterial, targetGeometry} from "./magiceye-eye.js";
import {buildWorld} from "./magiceye-world.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

// ---- wide: the sky of eyes ----

export function buildEyeSky(renderer, materials) {
  const random = buildRandom(97);
  const world = buildWorld(renderer, {top: 0x241060, mid: 0x0e4a5a, low: 0x1c0c48, cloud: 0x38c880, cover: 0.55, stars: 1.6, sun: 0x000000,
    key: 0xffb060, keyPower: 3, keyDir: [0.4, -0.5, 0.75], second: 0x60ff90, secondPower: 2, hemi: 1.1, fog: 0x123848, fogNear: 40, fogFar: 190, env: 1.2}, {shadow: false});
  const {scene} = world;
  const count = 2200;
  const places = [];
  for (let k = 0; k < count; k += 1) {
    const angle = random() * TAU, y = -45 + random() * 175;
    const far = k < 40 ? 7 + random() * 5 : 15 + Math.pow(random(), 0.7) * 48;
    const size = k < 40 ? 0.7 + random() * 0.9 : 0.55 + random() ** 2 * 1.6;
    places.push({at: new THREE.Vector3(Math.cos(angle) * far, y, Math.sin(angle) * far), angle, far, size});
  }
  // each eye has its own wedge
  const target = buildTargetMaterial();
  target.uniforms.uGap.value = 0;
  target.vertexShader = target.vertexShader.replace("varying vec3 vPlace;", "varying vec3 vPlace; attribute float aGap, aGlow; varying float vGap, vGlow;").replace("vPlace = position;", "vPlace = position; vGap = aGap; vGlow = aGlow;");
  target.fragmentShader = target.fragmentShader.replace("uniform float uGap, uGlow, uTime, uShut;", "uniform float uTime, uShut; varying float vGap, vGlow;").replaceAll("uGap", "vGap").replaceAll("uGlow", "vGlow");
  const discGeometry = targetGeometry();
  const gapList = new Float32Array(count), glowList = new Float32Array(count);
  discGeometry.setAttribute("aGap", new THREE.InstancedBufferAttribute(gapList, 1));
  discGeometry.setAttribute("aGlow", new THREE.InstancedBufferAttribute(glowList, 1));
  const parts = [
    new THREE.InstancedMesh(discGeometry, target, count),
    new THREE.InstancedMesh(lathe([[0, 0.14], [0.14, 0.12], [0.27, 0.03], [0.31, -0.08], [0.27, -0.3]], 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x241810, metalness: 0.9, roughness: 0.2}), count),
    new THREE.InstancedMesh(new THREE.TorusGeometry(1.04, 0.14, 8, 36), materials.brass, count),
    new THREE.InstancedMesh(lathe([[1.0, -1.3], [1.02, -0.2], [0.96, 0.22], [0.66, 0.47], [0.2, 0.56], [0, 0.57]], 24).rotateX(Math.PI / 2), buildGlass(0x80e8c0, 0.45), count),
    new THREE.InstancedMesh(new THREE.CylinderGeometry(0.95, 1.08, 1.0, 20).rotateX(Math.PI / 2).translate(0, 0, -1.7), materials.bakelite, count),
  ];
  const dummy = new THREE.Object3D();
  // two layouts of the same eyes: the tall shaft one rises through, and a round vault of rows seen from below
  const domeCount = 620;
  const domed = Array.from({length: count}, (_, k) => {
    if (k >= domeCount) return null;
    const up = 0.04 + 0.96 * (k + 0.5) / domeCount, angle = k * 2.39996, flat = Math.sqrt(1 - up * up);
    return {at: new THREE.Vector3(Math.cos(angle) * flat * 36, up * 36, Math.sin(angle) * flat * 36), up, size: 1.45 + 0.25 * Math.sin(k * 7.1)};
  });
  let laid = null;
  const lay = (isDome) => {
    if (laid === isDome) return;
    laid = isDome;
    for (let k = 0; k < count; k += 1) {
      const one = isDome ? domed[k] : places[k];
      if (one) {
        dummy.position.copy(one.at);
        dummy.lookAt(0, isDome ? 0 : one.at.y - 6, 0);
        dummy.scale.setScalar(one.size);
      } else dummy.scale.setScalar(0);
      dummy.updateMatrix();
      for (const part of parts) part.setMatrixAt(k, dummy.matrix);
    }
    for (const part of parts) part.instanceMatrix.needsUpdate = true;
  };
  lay(false);
  for (const part of parts) { part.frustumCulled = false; scene.add(part); }
  const sparks = buildPoints(1800);
  const sparkList = Array.from({length: 1800}, () => [random() * TAU, random() * 34, -40 + random() * 165, random() * 10]);
  scene.add(sparks);
  // one eye that comes close, the whole sky behind it
  const near = buildEye(renderer, materials);
  scene.add(near);

  return {world, scene,
    // `age`: seconds since the sky opened; `long`: how long it stays
    draw(ctx) {
      const {t, age, now, beat, camera, long, isTall} = ctx;
      const bands = song_bands(ctx);
      // three views, a third of the time each: one eye close, the rise through them all, and the whole vault from below
      const third = long / 3;
      const part = Math.min(2, Math.floor(age / third));
      lay(part === 2);
      for (let k = 0; k < count; k += 1) {
        const {angle, at} = places[k];
        const level = bands[Math.floor((angle / TAU) * 63)];
        if (part === 2) {
          // one wave a beat, from the crown of the vault down to its rim
          const wave = -Math.cos((beat.share - (1 - (domed[k]?.up ?? 0)) * 0.55) * TAU);
          gapList[k] = clamp(1.05 + wave * 1.5, -0.3, 2.4);
          glowList[k] = 0.22 + 1.25 * Math.pow(Math.max(0, -wave), 1.5);
          continue;
        }
        // waves run round the shaft and up it, one a beat
        const wave = Math.sin(angle * 3 + at.y * 0.11 - (beat.number + Math.min(1, beat.share * 1.6)) * 1.9);
        gapList[k] = clamp(0.95 + wave * 1.15 - level * 0.5, -0.3, 2.3);
        glowList[k] = 0.5 + 0.55 * Math.max(0, -wave) + beat.hit * 0.45 + level * 0.3;
      }
      discGeometry.attributes.aGap.needsUpdate = discGeometry.attributes.aGlow.needsUpdate = true;
      target.uniforms.uTime.value = t;
      sparkList.forEach(([angle, far, y, phase], k) => {
        const level = 0.25 + now.high * 0.8 + beat.hit * 0.4;
        sparks.set(k, Math.cos(angle + t * 0.05) * (far + (part === 2 ? 4 : 0)), ((y + t * 3 + 40) % 165) - 40,Math.sin(angle + t * 0.05) * far, 0.09 + 0.09 * Math.sin(phase * 5 + t * 6) ** 2, level * 0.45, level, level * 0.5);
      });
      sparks.finish();
      let fov = 62;
      camera.up.set(0, 1, 0);
      near.visible = part === 0;
      if (part === 0) {
        near.position.set(0, 8, 0);
        near.set(clamp(2.3 - beat.hit * 3 - now.loud * 0.9, -0.2, 2.2), 1.1 + beat.hit, t);
        const round = -0.5 + age * 0.22;
        const reach = (isTall ? 5.4 : 3.9) - age * 0.18;
        near.rotation.y = round * 0.35;
        camera.position.set(Math.sin(round) * reach, 8 + Math.sin(age * 0.8) * 0.3 - 0.3, Math.cos(round) * reach);
        camera.lookAt(0, 8, 0);
      } else if (part === 1) {
        const since = age - third;
        const rise = -12 + since * 9 + since * since * 1.6;
        camera.position.set(Math.sin(age * 0.4) * 3, rise, Math.cos(age * 0.4) * 3);
        camera.up.set(Math.sin(age * 0.33), 0, Math.cos(age * 0.33));
        camera.lookAt(Math.sin(age * 0.7) * 12, rise + 18, 0);
        fov = isTall ? 58 : 72;
      } else {
        const since = age - third * 2;
        // from the floor of the vault, tipped a little so that its rim curves across the foot of the picture
        camera.position.set(0, since * 0.8, 0.01);
        camera.up.set(Math.sin(since * 0.14), 0, Math.cos(since * 0.14));
        camera.lookAt(Math.sin(since * 0.14) * 9, 30, Math.cos(since * 0.14) * 9);
        fov = isTall ? 66 : 82;
      }
      return fov;
    }};
}

const song_bands = (ctx) => ctx.song.bandsAt(ctx.t);

// ---- mix: all stations at once ----

export function buildMix(renderer, materials, station, {makeChair, makeSnail}) {
  const random = buildRandom(101);
  // 1. Snails on the moon
  const moon = station("moon");
  const moonSnails = [[-5.5, 3.2, 0.2], [-2.2, 3.8, 0.4], [1.6, 3.4, -3.4], [5.2, 3.0, -2.8], [-0.2, 0, 0.1], [-7.5, -0.5, 0.8], [7.4, 0.2, -3.6], [2.8, 0, 0.2]].map(([x, z, turn], k) => {
    const snail = makeSnail(k, k % 4);
    snail.scale.setScalar(k === 4 || k === 7 ? 0.75 : 1.15);
    snail.rotation.y = turn;
    snail.visible = false;
    moon.scene.add(snail);
    return {snail, x, z, high: k === 4 || k === 7 ? 1.72 : 0};
  });
  // 2. Armchairs through the market
  const market = station("market");
  const chairs = Array.from({length: 11}, () => {
    const chair = makeChair();
    chair.visible = false;
    market.scene.add(chair);
    return chair;
  });
  // 3. Dunes of cloth that run through the tiles
  const town = station("town");
  const weave = materials.clothMap.clone();
  weave.repeat.set(9, 5);
  const waveGeometry = new THREE.PlaneGeometry(60, 30, 180, 90).rotateX(-Math.PI / 2);
  const stripeList = [];
  const corner = waveGeometry.attributes.position;
  for (let k = 0; k < corner.count; k += 1) {
    // wide bands of dyed cloth that wind across it
    const band = Math.sin(corner.getZ(k) * 1.1 + Math.sin(corner.getX(k) * 0.35) * 2.5);
    const tone = new THREE.Color(band > 0.3 ? 0xff8a30 : band > -0.4 ? 0x30c8b8 : 0xc83070);
    stripeList.push(tone.r, tone.g, tone.b);
  }
  waveGeometry.setAttribute("color", new THREE.Float32BufferAttribute(stripeList, 3));
  const wave = new THREE.Mesh(waveGeometry, new THREE.MeshPhysicalMaterial({bumpMap: weave, bumpScale: 2, color: 0xffffff, vertexColors: true, roughness: 0.75, sheen: 1, sheenColor: 0xffd090, emissive: 0x1a0810, side: THREE.DoubleSide}));
  wave.castShadow = wave.receiveShadow = true;
  wave.visible = false;
  town.scene.add(wave);
  const spot = wave.geometry.attributes.position;

  // 4. The wheel of worlds: each station drawn small into a card
  const names = ["meadow", "moon", "market", "band", "dunes", "aerials", "town"];
  const world = buildWorld(renderer, {top: 0x30106a, mid: 0xc03c80, low: 0x103848, cloud: 0xffa850, cover: 0.55, stars: 1, sun: 0x000000,
    key: 0xffc880, keyPower: 3, keyDir: [-0.4, 0.5, 0.75], second: 0x40ffa0, secondPower: 2.4, hemi: 1, fog: 0x402060, fogNear: 40, fogFar: 120, env: 1.1}, {shadow: false});
  const {scene} = world;
  const cardList = names.map(() => {
    const target = new THREE.WebGLRenderTarget(1024, 768, {type: THREE.HalfFloatType, samples: 4});
    const card = new THREE.Group();
    const picture = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.6), new THREE.MeshBasicMaterial({map: target.texture, side: THREE.DoubleSide, fog: false}));
    card.add(picture);
    for (const [wide, high, x, y] of [[5.1, 0.18, 0, 1.86], [5.1, 0.18, 0, -1.86], [0.18, 3.9, -2.46, 0], [0.18, 3.9, 2.46, 0]]) card.add(mesh(new RoundedBoxGeometry(wide, high, 0.24, 3, 0.08), materials.brass, x, y, 0));
    scene.add(card);
    return {card, target};
  });
  const cardCamera = new THREE.PerspectiveCamera(52, 4 / 3, 0.1, 900);
  // the pointer as a bright hand on its hub, drawn over the cards so it is never hidden
  const needle = new THREE.Group();
  const flat = (colour) => new THREE.MeshBasicMaterial({color: colour, depthTest: false, transparent: true, fog: false});
  const hand = [[new THREE.CylinderGeometry(0.035, 0.1, 2.7, 12).translate(0, 1.35, 0), flat(0xff2a10), 30], [new THREE.CylinderGeometry(0.012, 0.03, 2.7, 8).translate(0, 1.35, 0), flat(0xffe0b0), 31],
    [new THREE.ConeGeometry(0.17, 0.55, 20).translate(0, 2.95, 0), flat(0xff3a18), 32], [new THREE.TorusGeometry(0.24, 0.07, 14, 40), flat(0xffc050), 33], [new THREE.SphereGeometry(0.13, 20, 14), flat(0xfff0c0), 34]];
  for (const [geometry, material, order] of hand) {
    const part = new THREE.Mesh(geometry, material);
    part.renderOrder = order;
    needle.add(part);
  }
  const halo = buildGlow(0xff5020, 2.2, 0.55);
  halo.material.depthTest = false;
  halo.renderOrder = 29;
  needle.add(halo);
  scene.add(needle);
  const rays = buildPoints(1500);
  const rayList = Array.from({length: 1500}, () => [random() * TAU, 1 + random() * 16, (random() - 0.5) * 6, random() * 10]);
  scene.add(rays);
  const colour = new THREE.Color();
  const hidden = () => {
    for (const {snail} of moonSnails) snail.visible = false;
    for (const chair of chairs) chair.visible = false;
    wave.visible = false;
  };

  return {scene, hidden,
    // returns the scene to show and the view's angle; `beats`: beats since the event began
    draw(ctx) {
      const {t, age, now, beat, camera, beats, travel, isTall} = ctx;
      hidden();
      if (beats < 8) {
        moonSnails.forEach(({snail, x, z, high}, k) => {
          const hop = Math.sin(Math.min(1, beat.share * 1.8) * Math.PI) * ((beat.number + k) % 2 ? 0.9 : 0.1);
          snail.visible = true;
          const forward = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), snail.rotation.y);
          const gone = (age * 0.55) % 3;
          snail.position.set(x + forward.x * gone, (high || moon.high(x, z)) + hop * (high ? 0.4 : 1), z + forward.z * gone);
          snail.play(t + k, now.loud, beat.hit);
        });
        const fov = moon.draw({...ctx, view: 0, age: 1 + age * 2.2});
        return {shown: moon.scene, fov};
      }
      if (beats < 14) {
        chairs.forEach((chair, k) => {
          const share = (age * 0.22 + k / 11) % 1;
          chair.visible = true;
          chair.position.set((k % 2 ? 1 : -1) * (-13 + share * 26), 1.2 + (k % 4) * 1.25 + Math.sin(share * 9 + k) * 0.6, -6 + Math.sin(k * 2.4) * 5);
          // the head leads, and the chair rolls as it flies
          chair.rotation.set(Math.sin(t * 2 + k) * 0.3, k % 2 ? Math.PI / 2 : -Math.PI / 2, Math.sin(t * 2.7 + k) * 0.3, "YXZ");
          chair.pose(t * 7 + k, 0, 0, 1);
          chair.scale.setScalar(0.9 + beat.hit * 0.15);
        });
        const fov = market.draw({...ctx, view: 0, age: age * 1.6});
        return {shown: market.scene, fov};
      }
      if (beats < 18) {
        wave.visible = true;
        for (let k = 0; k < spot.count; k += 1) {
          const x = spot.getX(k), z = spot.getZ(k);
          const front = -26 + (age * 9) % 36;
          const lift = Math.exp(-((x - front - Math.sin(z * 0.3) * 2) ** 2) * 0.09) * 2.1 + Math.exp(-((x - front + 14) ** 2) * 0.1) * 1.4;
          spot.setY(k, lift * (0.85 + 0.3 * Math.sin(z * 0.45 + t * 3)) - 0.45 + beat.hit * 0.3 * Math.sin(x * 0.8));
        }
        wave.position.z = -12;
        spot.needsUpdate = true;
        wave.geometry.computeVertexNormals();
        const fov = town.draw({...ctx, view: 2, age: age * 1.4, softness: 0.55});
        return {shown: town.scene, fov};
      }
      // the wheel: one card after another comes to the front, each beat's change quicker than the last, each card resting there a moment
      const since = Math.max(0, beats - 18 + beat.share);
      const passed = 0.45 * since + 0.11 * since * since;
      const turned = Math.floor(passed) + smooth(0.22, 0.85, passed - Math.floor(passed));
      const before = renderer.getRenderTarget();
      cardList.forEach(({card, target}, number) => {
        const angle = (number - turned) / 7 * TAU;
        const back = 1 - Math.cos(angle);
        // wide: a ring that lies flat, the far cards a little higher. Tall: a wheel that stands, with cards above and below the front one
        if (isTall) card.position.set(Math.sin(angle) * 1.2, Math.sin(angle) * 4.6 + back * 0.3, -back * 2.6);
        else card.position.set(Math.sin(angle) * 5.6, back * 0.85, -back * 2.4);
        card.rotation.set(0, -Math.sin(angle) * 0.35, Math.sin(angle) * 0.06);
        card.scale.setScalar(1 + beat.hit * 0.05);
        const own = station(names[number]);
        const fov = own.draw({...ctx, camera: cardCamera, isTall: false, view: number === 5 ? 1 : 0, age: 2 + age % 5});
        cardCamera.fov = fov;
        cardCamera.updateProjectionMatrix();
        renderer.setRenderTarget(target);
        renderer.render(own.scene, cardCamera);
      });
      renderer.setRenderTarget(before);
      // the hand swings one notch for each card
      needle.position.set(0, isTall ? -1.9 : -1.45, 0.3);
      needle.rotation.z = Math.sin(turned / 7 * TAU) * 0.75;
      needle.scale.setScalar((isTall ? 1.25 : 1) * (1 + beat.hit * 0.12));
      rayList.forEach(([angle, far, deep, phase], k) => {
        const out = 1 + ((far + age * 7 + phase) % 17);
        colour.setHSL((angle / TAU + t * 0.1) % 1, 0.9, 0.55);
        rays.set(k, Math.cos(angle + turned) * out, Math.sin(angle + turned) * out, deep - 9, 0.1 + out * 0.008, colour.r * 0.8, colour.g * 0.8, colour.b * 0.8);
      });
      rays.finish();
      camera.up.set(0, 1, 0);
      camera.position.set(Math.sin(since * 0.6) * 0.25, isTall ? 0 : 0.55, isTall ? 6 : 6.1);
      camera.lookAt(0, isTall ? 0 : 0.35, 0);
      return {shown: scene, fov: 52};
    }};
}

// ---- overload: the radio as a balloon over a night city ----

const paintWindows = (pen, width, height, random) => {
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, width, height);
  for (let row = 0; row < 6; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      if (random() < 0.3) continue;
      pen.fillStyle = ["#ffc060", "#ffd890", "#60e0c0", "#ff8060"][Math.floor(random() * 4)];
      pen.fillRect(column * 84 + 26, row * 84 + 20, 36, 46);
      pen.fillStyle = "#000000";
      pen.fillRect(column * 84 + 42, row * 84 + 20, 4, 46);
      pen.fillRect(column * 84 + 26, row * 84 + 40, 36, 4);
    }
  }
};

export function buildOverload(renderer, materials, makeTube) {
  const random = buildRandom(113);
  const world = buildWorld(renderer, {top: 0x0a1048, mid: 0x8a3480, low: 0x5a2470, cloud: 0xff7a40, cover: 0.45, stars: 1.3, sun: 0xff9050, sunDir: [-0.6, 0.02, -0.8],
    key: 0xffa870, keyPower: 2.8, keyDir: [-0.55, 0.55, 0.65], second: 0x4080ff, secondPower: 1.0, hemi: 0.9, fog: 0x6a2a74, fogNear: 45, fogFar: 300, env: 0.6}, {reach: 30});
  const {scene} = world;

  // 1. The town below: houses of many heights under pitched roofs, pyramids and domes, their windows lit; far off a skyline and hills in haze
  const windows = buildCanvasTexture(256, 512, paintWindows);
  const skin = [0x9a5a78, 0x50709a, 0xb06a48, 0x6a5090].map((color) => new THREE.MeshStandardMaterial({color, roughness: 0.75, emissive: 0xffffff, emissiveMap: windows, emissiveIntensity: 0.95}));
  const roofSkin = [0xc04a30, 0x2a8a80, 0x8a3a6a].map((color) => new THREE.MeshStandardMaterial({color, roughness: 0.45, metalness: 0.3}));
  const trunks = [new THREE.BoxGeometry(1, 1, 1), new THREE.CylinderGeometry(0.52, 0.56, 1, 20)].map((geometry) => geometry.translate(0, 0.5, 0));
  const gable = new THREE.CylinderGeometry(0.64, 0.64, 1.1, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, 0.32, 0);
  const crowns = [gable, new THREE.ConeGeometry(0.78, 0.9, 4).rotateY(Math.PI / 4).translate(0, 0.45, 0), new THREE.SphereGeometry(0.55, 20, 12, 0, TAU, 0, Math.PI / 2)];
  const houseList = [];
  for (let gx = -10; gx <= 10; gx += 1) {
    for (let gz = -10; gz <= 10; gz += 1) {
      const x = gx * 7 + (random() - 0.5) * 2.2, z = gz * 7 + (random() - 0.5) * 2.2 - 4;
      const far = Math.hypot(x, z + 4);
      if (far > 72 || random() < 0.08) continue;
      houseList.push({x, z, wide: 3 + random() * 2.2, deep: 3 + random() * 1.8, tall: far < 11 ? 2 + random() * 3 : 2.5 + random() ** 1.6 * 9.5, turn: Math.floor(random() * 4) * Math.PI / 2 + (random() - 0.5) * 0.3});
    }
  }
  for (let k = 0; k < 260; k += 1) {                                  // the skyline at the edge of the town
    const angle = random() * TAU, far = 80 + random() * 45;
    houseList.push({x: Math.cos(angle) * far, z: Math.sin(angle) * far - 4, wide: 3.5 + random() * 4, deep: 4 + random() * 3, tall: 5 + random() ** 2 * 24, turn: random() * TAU});
  }
  const floor = -18;
  const dummy = new THREE.Object3D();
  const bodies = [];
  for (const [kind, geometry] of trunks.entries()) for (const [tone, material] of skin.entries()) bodies.push({set: new THREE.InstancedMesh(geometry, material, houseList.length), kind, tone, count: 0});
  const roofs = [];
  for (const [kind, geometry] of crowns.entries()) for (const material of roofSkin) roofs.push({set: new THREE.InstancedMesh(geometry, material, houseList.length), kind, count: 0});
  houseList.forEach(({x, z, wide, deep, tall, turn}) => {
    const round = random() < 0.22, tone = Math.floor(random() * 4);
    const body = bodies[(round ? 4 : 0) + tone];
    dummy.position.set(x, floor, z);
    dummy.rotation.set(0, turn, 0);
    dummy.scale.set(wide, tall, round ? wide : deep);
    dummy.updateMatrix();
    body.set.setMatrixAt(body.count++, dummy.matrix);
    const crown = roofs[(round ? 2 : tall > 9 ? 1 : 0) * 3 + Math.floor(random() * 3)];
    dummy.position.y = floor + tall;
    dummy.scale.set(wide * 1.06, wide * (round ? 0.9 : 0.55 + random() * 0.4), (round ? wide : deep) * 1.02);
    dummy.updateMatrix();
    crown.set.setMatrixAt(crown.count++, dummy.matrix);
  });
  for (const one of [...bodies, ...roofs]) {
    one.set.count = one.count;
    one.set.castShadow = one.set.receiveShadow = true;
    scene.add(one.set);
  }
  const streets = buildPoints(1400);
  for (let k = 0; k < 1400; k += 1) {
    const along = (random() - 0.5) * 150, lane = (Math.floor(random() * 19) - 9) * 7 + 3.5;
    const tone = random();
    streets.set(k, k % 2 ? along : lane, floor + 0.3, (k % 2 ? lane : along) - 4, 0.4 + random() * 0.4, 0.9, 0.45 + tone * 0.3, 0.15 + tone * 0.25);
  }
  streets.finish();
  scene.add(streets);
  scene.add(mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x3a2250, roughness: 0.85}), 0, floor, 0));
  // two rings of hills, the further one higher and paler in the haze
  for (const [radius, low, more, color] of [[150, 16, 16, 0x241048], [215, 32, 26, 0x3c1860]]) {
    const ring = new THREE.CylinderGeometry(radius, radius, 1, 240, 1, true);
    const spot = ring.attributes.position;
    for (let k = 0; k < spot.count; k += 1) {
      const angle = Math.atan2(spot.getZ(k), spot.getX(k));
      const top = low + more * (0.5 + 0.28 * Math.sin(angle * 5 + radius) + 0.16 * Math.sin(angle * 13 + 2) + 0.06 * Math.sin(angle * 31));
      spot.setY(k, spot.getY(k) > 0 ? floor + top : floor - 1);
    }
    scene.add(new THREE.Mesh(ring, new THREE.MeshBasicMaterial({color, side: THREE.BackSide})));
  }

  // the aerials of the city, which all bend to the radio
  const aerials = Array.from({length: 46}, (_, k) => {
    const angle = k / 46 * TAU * 3 + random(), far = 33 + (k % 3) * 10 + random() * 5;
    const mast = new THREE.Group();
    const stem = new THREE.Group();
    stem.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 1, 8).translate(0, 0.5, 0), materials.brass));
    const tall = 9 + random() * 5;
    stem.scale.y = tall;
    const top = new THREE.Group();
    top.add(new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 8, 28), materials.copper), new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 24), materials.copper), buildGlow(0x60ffb0, 2.2, 0.6));
    mast.add(stem, top);
    mast.position.set(Math.cos(angle) * far, floor + 5, Math.sin(angle) * far - 4);
    scene.add(mast);
    return {mast, stem, top, tall};
  });

  // 2. The radio itself: a walnut case that swells, a cloth front with brass rings, its dial, its lid lifted
  const radio = new THREE.Group();
  const swell = {value: 0};
  const balloon = (material) => {
    const copy = material.clone();
    copy.onBeforeCompile = (shader) => {
      shader.uniforms.uSwell = swell;
      // the box blows up towards a ball: each point goes out along its way from the middle, and what stood proud of a side stays proud
      shader.vertexShader = "uniform float uSwell;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 q = position / vec3(4.0, 2.3, 2.2);
        float deep = max(abs(q.x), max(abs(q.y), abs(q.z)));
        vec3 ball = normalize(q + vec3(0.0, 0.0, 1e-4)) * deep * vec3(4.5, 4.1, 4.1);
        transformed = mix(position, ball * (1.0 + max(0.0, uSwell - 1.0)), clamp(uSwell, 0.0, 1.0));`);
    };
    return copy;
  };
  const walnut = balloon(materials.walnut), cloth = balloon(materials.cloth), brass = balloon(materials.brass);
  cloth.map = cloth.bumpMap = materials.clothMap.clone();
  cloth.map.repeat.set(3, 2);
  // cut into many small squares, so its flat sides can round
  const box = (wide, high, deep, material, x, y, z) => {
    const one = mesh(new THREE.BoxGeometry(wide, high, deep, Math.ceil(wide * 5), Math.ceil(high * 5), Math.ceil(deep * 5)).translate(x, y, z), material);
    radio.add(one);
    return one;
  };
  box(8, 4.6, 4.4, walnut, 0, 0, 0);
  box(3.4, 3.4, 0.2, cloth, -1.9, 0, 2.26);
  box(3.3, 1.9, 0.2, balloon(new THREE.MeshStandardMaterial({color: 0x8a5a20, emissive: 0xc87820, emissiveIntensity: 0.6, roughness: 0.3})), 1.9, 0.6, 2.26);
  for (const r of [1.5, 1.05, 0.6]) radio.add(mesh(new THREE.TorusGeometry(r, 0.09, 10, 120).translate(-1.9, 0, 2.44), brass));
  for (let k = 0; k < 24; k += 1) box(0.04, k % 4 ? 0.3 : 0.6, 0.05, balloon(materials.bakelite), 0.45 + k * 0.125, 0.75, 2.42);
  box(0.07, 1.7, 0.08, balloon(new THREE.MeshBasicMaterial({color: 0xff3010})), 1.7, 0.6, 2.46);
  for (const x of [1.0, 2.8]) radio.add(mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.45, 40, 3).rotateX(Math.PI / 2).translate(x, -1.15, 2.5), brass));
  for (const [wide, high, x, y] of [[7.6, 0.16, 0, 1.95], [7.6, 0.16, 0, -1.95], [0.16, 4, -3.8, 0], [0.16, 4, 3.8, 0]]) box(wide, high, 0.24, brass, x, y, 2.3);
  // the seams of the wood, round the case from front to back, which stretch into the gores of a balloon
  for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) {
    const path = new THREE.CurvePath();
    const corner = [[2.33, 2.23], [2.33, -2.23], [-2.33, -2.23], [-2.33, 2.23]].map(([y, z]) => new THREE.Vector3(x, y, z));
    for (let k = 0; k < 4; k += 1) path.add(new THREE.LineCurve3(corner[k], corner[(k + 1) % 4]));
    radio.add(mesh(new THREE.TubeGeometry(path, 320, 0.075, 8), brass));
  }
  // below, the neck of the balloon, tied off, and the rope that hangs from it
  const neck = new THREE.Group();
  neck.add(mesh(lathe([[0.55, -1.15], [0.82, -1.08], [0.5, -0.82], [0.3, -0.52], [0.52, -0.15], [1.25, 0.3]], 40), materials.walnut));
  for (const y of [-0.46, -0.6]) neck.add(mesh(new THREE.TorusGeometry(0.36, 0.09, 12, 40).rotateX(Math.PI / 2), materials.flex, 0, y, 0));
  const rope = new THREE.Mesh(new THREE.BufferGeometry(), materials.paper);
  rope.frustumCulled = false;
  const tassel = mesh(lathe([[0.5, -0.9], [0.2, -0.25], [0.24, -0.1], [0, 0]], 24), materials.flexYellow);
  neck.add(rope, tassel);
  radio.add(neck);
  const plate = buildCanvasTexture(512, 128, (pen) => {
    pen.clearRect(0, 0, 512, 128);
    pen.font = "italic 700 84px Georgia, serif";
    pen.textAlign = "center";
    pen.lineWidth = 9;
    pen.strokeStyle = "#241004";
    pen.strokeText("PJ ABSI", 256, 92);
    pen.fillStyle = "#ffd070";
    pen.fillText("PJ ABSI", 256, 92);
  });
  // its own copy of the plate's board, swelling with the front
  radio.add(mesh(new THREE.PlaneGeometry(2.4, 0.6, 30, 8).translate(1.9, -0.55, 2.48), balloon(new THREE.MeshBasicMaterial({map: plate, transparent: true}))));
  const lid = new THREE.Group();
  lid.add(mesh(new RoundedBoxGeometry(8.2, 0.5, 4.6, 6, 0.24).translate(0, 0, 2.3), materials.walnut), mesh(new RoundedBoxGeometry(7.4, 0.12, 3.9, 3, 0.05).translate(0, -0.3, 2.3), materials.cloth));
  lid.position.set(0, 2.5, -2.2);
  radio.add(lid);
  const tubes = Array.from({length: 7}, (_, k) => {
    const tube = makeTube(k % 2);
    tube.position.set(-3 + k, 2.0, k % 2 ? -0.5 : 0.4);
    tube.scale.setScalar(0.7);
    radio.add(tube);
    return tube;
  });
  const glow = new THREE.PointLight(0xffd8a0, 0, 20, 1.3);
  glow.position.set(0, 4, 0);
  radio.add(glow);
  scene.add(radio);

  // 3. The snakes of copper, the sparks, the rings of light
  const snakes = Array.from({length: 5}, (_, k) => {
    const body = new THREE.Mesh(new THREE.BufferGeometry(), materials.copper);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12).scale(1.5, 0.9, 1), materials.brass);
    const spark = buildGlow(0xfff0c0, 1.2, 0.8);
    body.frustumCulled = false;
    radio.add(body, head, spark);
    return {body, head, spark, k};
  });
  const sparks = buildPoints(1600);
  const sparkList = Array.from({length: 1600}, () => [(random() - 0.5) * 7, random() * TAU, random(), random()]);
  scene.add(sparks);
  const rings = Array.from({length: 6}, () => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.016, 10, 160).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x70ffd0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
    scene.add(ring);
    return ring;
  });

  return {world, scene,
    draw(ctx) {
      const {t, age, now, beat, camera, long, isTall} = ctx;
      const bands = song_bands(ctx);
      const open = smooth(0.2, 2.2, age);
      const blown = smooth(0.5, long * 0.42, age);
      swell.value = blown * (1.0 + beat.hit * 0.1);
      const round = Math.min(1, swell.value);
      neck.position.set(0, -2.3 - round * 1.7, 0);
      neck.scale.setScalar(Math.max(0.001, smooth(0.15, 0.7, round)));
      const ropeCurve = new THREE.CatmullRomCurve3(Array.from({length: 8}, (_, n) => new THREE.Vector3(Math.sin(n * 0.9 - t * 4) * 0.09 * n, -1.1 - n * 0.55, Math.cos(n * 0.7 - t * 3) * 0.06 * n)));
      rope.geometry.dispose();
      rope.geometry = new THREE.TubeGeometry(ropeCurve, 48, 0.1, 8);
      tassel.position.copy(ropeCurve.getPoint(1));
      lid.rotation.x = -open * 2.0 - beat.hit * 0.22;
      lid.position.set(0, 2.5 + swell.value * 1.6, -2.2 - swell.value * 0.6);
      radio.position.set(Math.sin(age * 0.55) * 0.7, smooth(1.5, long, age) * 4 + Math.sin(age * 1.3) * 0.25, -4);
      radio.rotation.set(Math.sin(age * 0.8) * 0.06, Math.sin(age * 0.42) * 0.32, Math.sin(age * 0.63) * 0.09);
      radio.scale.setScalar(1 + blown * 0.3 + beat.hit * 0.05);
      glow.intensity = 11 * open * (0.6 + beat.hit);
      radio.updateMatrixWorld(true);
      tubes.forEach((tube, k) => {
        // each stands on the back of the ball, wherever that has got to
        const top = 4.1 * Math.sqrt(Math.max(0.05, 1 - (tube.position.x / 4.5) ** 2 - (tube.position.z / 4.1) ** 2));
        tube.position.y = mix(2.3, top, round) + open * 0.15 + bands[k * 8] * 0.5;
        tube.fire(t, 0.4 + bands[k * 8] * 0.5, open * 0.7, 0.6);
      });
      // each snake: a coil that lets go of itself and dances, head first
      for (const {body, head, spark, k} of snakes) {
        const loose = smooth(0.6 + k * 0.2, 3 + k * 0.2, age);
        const side = k - 2;
        const root = new THREE.Vector3(side * 1.7, mix(2.2, 3.7 - Math.abs(side) * 0.45, round), -0.7 + (k % 2) * 1.2);
        const points = Array.from({length: 26}, (_, n) => {
          const u = n / 25;
          const tight = new THREE.Vector3(Math.cos(u * TAU * 2.6) * 0.55, u * 2.4, Math.sin(u * TAU * 2.6) * 0.55);
          const free = new THREE.Vector3(side * u * 3.2 + Math.sin(u * 4.4 - t * 4 + k) * 1.5 * u,
            u * (6.2 + (k % 2) * 1.6) - u * u * Math.abs(side) * 1.1,
            Math.cos(u * 3.6 - t * 3.4 + k) * 1.5 * u);
          return tight.lerp(free, loose).add(root);
        });
        body.geometry.dispose();
        const curve = new THREE.CatmullRomCurve3(points);
        const thick = 0.4 + beat.hit * 0.08;
        body.geometry = new THREE.TubeGeometry(curve, 180, thick, 14);
        // the ribs of the coil it was, and a thinner tail
        const skinSpot = body.geometry.attributes.position;
        for (let n = 0; n <= 180; n += 1) {
          const centre = curve.getPointAt(n / 180);
          const rib = (0.82 + 0.3 * Math.abs(Math.sin(n / 180 * Math.PI * 30))) * (0.45 + 0.55 * smooth(0, 0.3, n / 180));
          for (let j = 0; j <= 14; j += 1) {
            const m = n * 15 + j;
            skinSpot.setXYZ(m, centre.x + (skinSpot.getX(m) - centre.x) * rib, centre.y + (skinSpot.getY(m) - centre.y) * rib, centre.z + (skinSpot.getZ(m) - centre.z) * rib);
          }
        }
        body.geometry.computeVertexNormals();
        head.scale.setScalar(3);
        head.position.copy(points[25]);
        head.lookAt(points[25].clone().add(curve.getTangent(1)).applyMatrix4(radio.matrixWorld));
        head.rotateY(-Math.PI / 2);
        spark.position.copy(points[25]).addScaledVector(curve.getTangent(1), 0.8);
        spark.material.opacity = 0.2 + beat.hit;
      }
      sparkList.forEach(([x, angle, speed, phase], k) => {
        const life = (t * (0.5 + speed * 0.7) + phase) % 1;
        const fade = (1 - life) * open * (0.25 + beat.hit * 0.5);
        sparks.set(k, radio.position.x + x * (1 + life) + Math.sin(angle + life * 6) * life, radio.position.y + 2.5 + life * 11 * (0.5 + speed), -4 + Math.cos(angle) * life * 4, 0.07 + 0.08 * (1 - life), fade * 1.4, fade * 0.9, fade * 0.35);
      });
      sparks.finish();
      rings.forEach((ring, number) => {
        const since = ((beat.number - number) % 6 + 6) % 6 + beat.share;
        ring.position.set(radio.position.x, radio.position.y - 1.2, -4);
        ring.scale.setScalar(6 + since * 8);
        ring.material.opacity = blown * Math.max(0, 1 - since / 6) * 0.9;
      });
      for (const {mast, stem, top, tall} of aerials) {
        // bent towards the radio, the more the higher it swells
        const way = new THREE.Vector3().subVectors(radio.position, mast.position);
        const bend = blown * 0.75 + beat.hit * 0.06;
        const lean = new THREE.Vector3(0, 1, 0).lerp(way.clone().normalize(), bend).normalize();
        stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lean);
        top.position.copy(lean).multiplyScalar(tall);
        top.lookAt(radio.position);
      }
      // four views: close as the lid lifts, under the balloon, far with all the city, from above
      const share = age / long;
      let fov = 56;
      camera.up.set(0, 1, 0);
      const far = isTall ? 1.35 : 1;
      if (share < 0.27) {
        camera.position.set(-7 * far + age * 0.9, 7.2 - age * 0.3, -4 + 10.5 * far);
        camera.lookAt(radio.position.x, radio.position.y + 2.2, -4);
      } else if (share < 0.5) {
        // from its side and a little below, where the belly of the balloon shows
        camera.position.set(14 * far - (share - 0.27) * 16, radio.position.y - 3, -4 + 10 * far);
        camera.lookAt(radio.position.x, radio.position.y + 0.8, -4);
        fov = 60;
      } else if (share < 0.76) {
        const round = (share - 0.5) * 2.4 - 0.4;
        camera.position.set(Math.sin(round) * 21 * far, radio.position.y + 4, -4 + Math.cos(round) * 21 * far);
        camera.lookAt(0, radio.position.y - 0.8, -4);
        fov = 54;
      } else {
        const round = (share - 0.76) * 2.2 + 0.5;
        camera.position.set(Math.sin(round) * 11 * far, radio.position.y + 14 * far, -4 + Math.cos(round) * 11 * far);
        camera.lookAt(radio.position.x, radio.position.y - 1, -4);
        fov = 62;
      }
      world.follow(radio.position);
      return fov;
    }};
}
