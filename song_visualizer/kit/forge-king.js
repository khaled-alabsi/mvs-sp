// The king of stone: a giant of broken rock and rusted iron plates with a furnace in his chest, a low jaw full of stone teeth, a crown of broken
// gear shards and a hammer as big as a tower. He is built of many parts on joints (hips, knees, waist, neck, shoulders, elbows, hands).
// Origin at his feet, his front looks along +z, about 40 units tall.
import * as THREE from "three";
import {BUMP_GLSL, NOISE_GLSL,box, buildGear, buildIron, drum, rivetRow, weld} from "./forge-common.js";

// Rock with seams of fire that open wider with `heat`
function buildKingRock(colour, uniforms) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness: 0.92, metalness: 0.05, flatShading: true});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 rockSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nrockSpot = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 rockSpot; uniform float heat, beat, now; float rockHigh, rockVein;\n${NOISE_GLSL}\n${BUMP_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float crag = fCloud(rockSpot * 1.1);
        float fine = fNoise(rockSpot * 5.0);
        rockHigh = crag * 0.55 + fine * 0.09;
        float moss = smoothstep(0.55, 0.75, fCloud(rockSpot * 0.45 + 9.0));
        diffuseColor.rgb *= 0.5 + crag * 0.85 + fine * 0.25;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.075, 0.03) * (0.6 + fine), moss * 0.55);
        float crack = abs(fNoise(rockSpot * 0.62) - 0.5) + abs(fNoise(rockSpot * 2.0) - 0.5) * 0.3;
        rockVein = (1.0 - smoothstep(0.01, 0.028 + heat * 0.035, crack)) * smoothstep(0.42, 0.62, fNoise(rockSpot * 0.33 + 4.0));
        rockHigh -= rockVein * 0.25;`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = fBump(-vViewPosition, normal, rockHigh);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.27, 0.03) * rockVein * heat * (0.8 + beat * 2.0 + 0.3 * sin(now * 3.0 + rockSpot.y));`);
  };
  material.customProgramCacheKey = () => "king rock";

  return material;
}

// A broken boulder: a ball pushed in and out by a few waves and cut flat on some sides
function buildBoulder(random, wide, high, deep, detail = 3) {
  const shape = new THREE.IcosahedronGeometry(1, detail);
  const spot = shape.attributes.position;
  const at = new THREE.Vector3();
  const waveList = Array.from({length: 7}, (_, number) => ({way: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), long: 2 + number * 1.4, late: random() * 6, high: 0.2 / (1 + number * 0.55)}));
  const cutList = Array.from({length: 9}, () => ({way: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), far: 0.72 + random() * 0.22}));
  for (let index = 0; index < spot.count; index += 1) {
    at.fromBufferAttribute(spot, index).normalize();
    let far = 1;
    for (const wave of waveList) far += wave.high * (Math.abs(Math.sin(at.dot(wave.way) * wave.long + wave.late)) - 0.6);
    for (const cut of cutList) {
      const toward = at.dot(cut.way);
      if (toward > 0.3) far = Math.min(far, cut.far / toward);
    }
    at.multiplyScalar(far * 1.06);
    spot.setXYZ(index, at.x * wide / 2, at.y * high / 2, at.z * deep / 2);
  }
  shape.computeVertexNormals();

  return shape;
}

// A torn plate of iron: an uneven outline, thick, with rivets along its edge
function buildPlate(random, wide, high) {
  const pointList = Array.from({length: 8}, (_, number) => {
    const turn = (number / 8) * Math.PI * 2 + 0.35;
    const far = 0.82 + random() * 0.3;
    return new THREE.Vector2(Math.cos(turn) * wide * 0.56 * far, Math.sin(turn) * high * 0.56 * far);
  });
  const slab = new THREE.ExtrudeGeometry(new THREE.Shape(pointList), {depth: 0.5, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.18, bevelSegments: 1}).translate(0, 0, -0.25);
  const rivets = pointList.map((point) => new THREE.SphereGeometry(0.27, 7, 5).translate(point.x * 0.82, point.y * 0.82, 0.45));

  return weld([slab, ...rivets, ...pointList.slice(0, 3).map((point, number) => box(wide * 0.7, 0.3, 0.3, 0, (number - 1) * high * 0.26, 0.38))]);
}

export function buildKing(random) {
  const uniforms = {heat: {value: 0}, beat: {value: 0}, now: {value: 0}};
  const rock = buildKingRock(0x524b58, uniforms);
  const darkRock = buildKingRock(0x3e3a48, uniforms);
  const rust = buildIron(0x5a463c, {rust: 0x7a3814, much: 0.55, roughness: 0.6, metalness: 0.6, grain: 0.55});
  const iron = buildIron(0x454252, {rust: 0x7a3a18, much: 0.5, roughness: 0.55, metalness: 0.65, grain: 0.7});
  const bone = buildKingRock(0xb0a090, {...uniforms, heat: {value: 0}});
  const ember = new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 1.3, 0.2)});
  const hollow = new THREE.MeshBasicMaterial({color: 0x120402});
  const group = new THREE.Group();

  const node = (parent, x = 0, y = 0, z = 0) => {
    const made = new THREE.Group();
    made.position.set(x, y, z);
    parent.add(made);
    return made;
  };
  const put = (parent, shape, material, x = 0, y = 0, z = 0, turnX = 0, turnY = 0, turnZ = 0) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(turnX, turnY, turnZ);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const rockAt = (parent, size, place, material = rock) => put(parent, buildBoulder(random, ...size), material, ...place, random() * 0.4 - 0.2, random() * 3, random() * 0.4 - 0.2);
  const plateAt = (parent, size, place, turn = [0, 0, 0], material = rust) => put(parent, buildPlate(random, ...size), material, ...place, ...turn);

  // 1. Hips and legs
  const body = node(group, 0, 17, 0);
  rockAt(body, [11, 5, 7], [0, 0, 0], darkRock);
  put(body, weld([new THREE.TorusGeometry(4.7, 0.75, 8, 28).rotateX(Math.PI / 2).scale(1.12, 1, 0.78), ...rivetRow([-4, 0, 4.2], [4, 0, 4.2], 7, 0.5)]), iron, 0, 1.6, 0);
  plateAt(body, [5, 6], [0, -2.2, 3.7], [-0.16, 0, 0]);
  const legList = [-1, 1].map((half) => {
    const hip = node(body, half * 4.1, -0.6, 0);
    rockAt(hip, [5.6, 9.6, 5.8], [half * 0.5, -3.6, 0]);
    plateAt(hip, [3.8, 6], [half * 0.8, -3.6, 2.9], [-0.05, half * 0.2, half * -0.08]);
    const knee = node(hip, half * 0.6, -8, 0);
    put(knee, buildGear(2.4, {teeth: 14, spokes: 4, deep: 1.6}), iron, half * 2.3, 0, 0, 0, Math.PI / 2, 0);
    rockAt(knee, [3.8, 3.8, 4.4], [0, 0, 0.4], darkRock);
    rockAt(knee, [5.8, 9.4, 6.2], [0, -4.4, 0]);
    plateAt(knee, [4.6, 7], [0, -4, 3.2], [-0.08, 0, 0], iron);
    const foot = node(knee, 0, -8.2, 0);
    rockAt(foot, [7.4, 3.2, 10], [0, 0.6, 1.4], darkRock);
    for (const x of [-2.2, 0, 2.2]) put(foot, weld([box(1.8, 1.5, 3.4, 0, 0, 0, 0.4), new THREE.ConeGeometry(0.8, 2.2, 6).rotateX(Math.PI / 2).translate(0, -0.1, 2.5)]), iron, x, 0, 5.8);
    return {half, hip, knee, foot};
  });

  // 2. A narrow waist of iron rings with fire between them
  const waist = node(body, 0, 2.2, 0);
  for (let ring = 0; ring < 3; ring += 1) {
    put(waist, new THREE.TorusGeometry(3.1 + ring * 0.28, 0.62, 8, 24).rotateX(Math.PI / 2).scale(1.15, 1, 0.82), iron, 0, ring * 1.55, 0);
  }
  put(waist, drum(2.5, 2.3, 4.6, 16), ember, 0, 1.6, 0).scale.set(0.9, 1, 0.66);
  for (let number = 0; number < 9; number += 1) {
    const turn = (number / 9) * Math.PI * 2;
    put(waist, box(0.8, 5.2, 0.7, 0, 0, 0, 0.2), darkRock, Math.sin(turn) * 3.6, 1.7, Math.cos(turn) * 2.7, 0, turn, (random() - 0.5) * 0.3);
  }

  // 3. The chest with its furnace
  const chest = node(waist, 0, 4.6, 0);
  rockAt(chest, [12, 8, 8.4], [0, 3.6, -0.8], darkRock);
  for (const half of [-1, 1]) {
    rockAt(chest, [8.6, 8.8, 7.6], [half * 5.2, 4.6, -0.2]);
    rockAt(chest, [5, 5.6, 5.6], [half * 4.2, 1, 0.6]);
    plateAt(chest, [6, 6.6], [half * 6, 5.2, 3.8], [-0.1, half * 0.36, half * 0.14]);
    plateAt(chest, [6, 4], [half * 3.6, 9.4, 2.4], [-0.75, half * 0.22, half * -0.16], iron);
    rockAt(chest, [5.4, 4.4, 5], [half * 3.4, 8.8, -2.6]);
    put(chest, weld([drum(0.8, 1, 7, 10, 0, 3.5, 0), drum(1.15, 1.15, 0.7, 10, 0, 7, 0), drum(1.1, 1.1, 0.5, 10, 0, 3.4, 0)]), iron, half * 3, 7, -4.2, -0.4, 0, half * -0.22);
  }
  const arch = (wide, high) => {
    const shape = new THREE.Shape();
    shape.moveTo(-wide, -high);
    shape.lineTo(wide, -high);
    shape.lineTo(wide, high - wide);
    shape.absarc(0, high - wide, wide, 0, Math.PI, false);
    shape.lineTo(-wide, -high);
    return shape;
  };
  const surround = arch(3.8, 4.4);
  surround.holes.push(new THREE.Path(arch(2.6, 3.2).getPoints(24)));
  put(chest, weld([new THREE.ExtrudeGeometry(surround, {depth: 1.8, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 1}),
                   ...Array.from({length: 13}, (_, number) => {
                     const turn = (number / 12) * Math.PI;
                     return new THREE.SphereGeometry(0.3, 7, 5).translate(Math.cos(turn) * 3.2, 0.6 + Math.sin(turn) * 3.2, 2.15);
                   })]), iron, 0, 3.6, 3);
  const fire = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float heat, beat, now; varying vec2 at; ${NOISE_GLSL}
      void main() {
        vec3 p = vec3(at.x * 0.9, at.y * 0.6 - now * 3.4, now);
        float flame = fCloud(p + fNoise(p * 2.0));
        float hot = clamp((flame - 0.35) * 2.4 + (0.5 - at.y * 0.22 - abs(at.x) * 0.14), 0.0, 1.0);
        vec3 colour = mix(vec3(0.14, 0.01, 0.0), vec3(1.2, 0.26, 0.02), smoothstep(0.05, 0.5, hot));
        colour = mix(colour, vec3(2.2, 1.3, 0.4), smoothstep(0.55, 0.95, hot));
        gl_FragColor = vec4(colour * (0.15 + heat * 0.85) * (0.85 + beat * 0.8), 1.0);
      }`,
  });
  put(chest, new THREE.ShapeGeometry(arch(2.65, 3.25), 20), fire, 0, 3.6, 3.7);
  for (const x of [-1.7, -0.57, 0.57, 1.7]) put(chest, box(0.36, 6.2 - Math.abs(x) * 0.7, 0.36, 0, 0, 0, 0.12), iron, x, 3.5 - Math.abs(x) * 0.3, 4.55);
  put(chest, box(7.8, 1, 2.6, 0, 0, 0, 0.3), iron, 0, -0.5, 4.2);

  // 4. Neck and head
  const neck = node(chest, 0, 9.6, 0.6);
  for (let ring = 0; ring < 2; ring += 1) put(neck, new THREE.TorusGeometry(1.9 - ring * 0.2, 0.55, 8, 18).rotateX(Math.PI / 2), iron, 0, 0.2 + ring * 1.05, 0);
  put(neck, drum(1.4, 1.6, 2.6, 12), darkRock, 0, 0.8, 0);
  const head = node(neck, 0, 2.2, 1);
  head.scale.setScalar(1.35);
  rockAt(head, [6.8, 5, 6.2], [0, 2.8, -0.4]);
  rockAt(head, [4, 3, 4], [0, 4.6, -0.6]);
  for (const half of [-1, 1]) {
    put(head, buildBoulder(random, 3.9, 1.5, 2.8), darkRock, half * 1.55, 3.55, 2.25, 0.22, 0, half * 0.24);       // a heavy brow over each eye
    put(head, new THREE.SphereGeometry(0.62, 12, 8).scale(1.1, 0.8, 0.5), hollow, half * 1.45, 2.55, 2.55);
    put(head, new THREE.SphereGeometry(0.34, 12, 8).scale(1.2, 0.7, 0.6), ember, half * 1.45, 2.5, 2.9);
    rockAt(head, [2.2, 2.6, 3], [half * 2.9, 1.7, 1.1], darkRock);
    put(head, buildGear(1.35, {teeth: 10, spokes: 3, deep: 0.8}), rust, half * 3.55, 2.2, -0.2, 0, Math.PI / 2, 0);
  }
  put(head, buildBoulder(random, 1.5, 2.4, 2), rock, 0, 2.1, 2.9, -0.2, 0, 0);
  put(head, box(4.4, 2.2, 3.6, 0, 0, 0, 0.8), hollow, 0, 0.3, 0.7);
  put(head, new THREE.SphereGeometry(1.2, 12, 8).scale(1.4, 0.55, 0.7), ember, 0, 0.1, 1.3);
  for (let tooth = 0; tooth < 6; tooth += 1) {
    const x = -1.9 + tooth * 0.76;
    put(head, new THREE.ConeGeometry(0.32 + random() * 0.15, 0.8 + random() * 0.8, 5).rotateX(Math.PI), bone, x, 0.95, 2.75 - Math.abs(x) * 0.25);
  }
  const jaw = node(head, 0, 0.3, -0.6);
  put(jaw, buildBoulder(random, 6.6, 2.4, 5.2), rock, 0, -1.4, 1.5);
  plateAt(jaw, [4.6, 1.5], [0, -1.6, 4.1], [0, 0, 0], iron);
  for (let tooth = 0; tooth < 5; tooth += 1) {
    const x = -1.7 + tooth * 0.85;
    put(jaw, new THREE.ConeGeometry(0.34, 0.8 + random() * (tooth % 4 === 0 ? 1.6 : 0.5), 5), bone, x, -0.1, 3.6 - Math.abs(x) * 0.25);
  }
  // A crown of what broke off great wheels: shards of different heights, leaning their own ways
  for (let shard = 0; shard < 9; shard += 1) {
    const turn = -2.4 + shard * 0.6 + random() * 0.2;
    const high = 1.6 + random() * 2.6;
    const shape = weld([new THREE.ConeGeometry(0.75, high, 4).translate(0, high / 2, 0).scale(1, 1, 0.45), box(1.4, 0.9, 0.7, 0, 0.2, 0, 0.15)]);
    put(head, shape, shard % 3 ? rust : iron, Math.sin(turn) * 2.9, 4.6 + random() * 0.4, Math.cos(turn) * 2.4 - 0.5, Math.cos(turn) * 0.35, turn, (random() - 0.5) * 0.5);
  }
  put(head, new THREE.TorusGeometry(2.9, 0.5, 6, 28).rotateX(Math.PI / 2).scale(1.05, 1, 0.9), iron, 0, 4.5, -0.4, -0.06, 0, 0.05);

  // 5. Arms
  const hammer = new THREE.Group();
  const armList = [-1, 1].map((half) => {
    const shoulder = node(chest, half * 9.3, 6.8, -0.4);
    rockAt(shoulder, [7, 5.8, 6.4], [half * 0.8, 0.6, 0]);
    plateAt(shoulder, [6.4, 6], [half * 1.4, 3.6, 0.8], [-1.35, 0, half * -0.3]);
    plateAt(shoulder, [5, 4.4], [half * 3.9, 1.2, 0.6], [0, half * 1.35, 0], iron);
    for (let spike = 0; spike < 3; spike += 1) {
      put(shoulder, new THREE.ConeGeometry(0.9 - spike * 0.15, 3.6 - spike * 0.6, 5), darkRock, half * (0.6 + spike * 1.5), 4.6 - spike * 0.6, -1 - spike * 0.3, -0.3, 0, -half * (0.2 + spike * 0.3));
    }
    rockAt(shoulder, [4.2, 8.4, 4.4], [half * 1, -3.8, 0], darkRock);
    const elbow = node(shoulder, half * 1.2, -8.2, 0);
    put(elbow, buildGear(2.3, {teeth: 14, spokes: 4, deep: 2}), iron, half * 1.4, 0, 0, 0, Math.PI / 2, 0);
    rockAt(elbow, [3.4, 3.4, 3.4], [0, 0, 0]);
    rockAt(elbow, [6, 8.2, 6.2], [0, -4.4, 0]);
    for (const y of [-2.6, -6]) put(elbow, new THREE.TorusGeometry(2.85 + (y < -4 ? -0.3 : 0.1), 0.42, 6, 22).rotateX(Math.PI / 2), iron, 0, y, 0);
    plateAt(elbow, [3.6, 5.6], [half * 2.4, -4.2, 1], [0, half * 1.1, 0]);
    const hand = node(elbow, 0, -9.2, 0);
    rockAt(hand, [3.8, 3, 3], [0, -0.4, -0.6], darkRock);
    const fist = new THREE.Group();
    hand.add(fist);
    for (let finger = 0; finger < 3; finger += 1) {
      const y = -1.5 + finger * 1.25;
      put(fist, box(1.15, 1.05, 2.3, 0, 0, 0, 0.42), rock, -1.75, y, 0.5, 0, -0.25, 0);
      put(fist, box(2.4, 1.05, 1.1, 0, 0, 0, 0.42), rock, -0.6, y, 1.8, 0, 0.05, 0);
      put(fist, box(1.1, 1, 1.4, 0, 0, 0, 0.4), darkRock, 1.05, y, 1.3, 0, 0.55, 0);
    }
    put(fist, box(1.4, 2.8, 1.5, 0, 0, 0, 0.5), rock, 1.75, -0.3, -0.1, 0.35, 0, -0.25);
    fist.scale.set(1.15, 1.15, 1.15);
    if (half > 0) {
      fist.scale.x = -1.15;
      hand.add(hammer);
    } else hand.add(new THREE.Group());
    return {half, shoulder, elbow, hand};
  });

  // 6. The hammer: its haft runs along +z of the holding hand, its head at the far end
  put(hammer, drum(0.75, 0.85, 24, 12).rotateX(Math.PI / 2), iron, 0, -0.2, 7);
  for (const z of [-4.6, -2, 2.6, 13]) put(hammer, new THREE.TorusGeometry(1, 0.34, 6, 16), rust, 0, -0.2, z);
  const hammerHead = node(hammer, 0, -0.2, 19);
  put(hammerHead, weld([box(7.4, 12, 7, 0, 0, 0, 0.9), box(8.4, 2, 8, 0, 6, 0, 0.4), box(8.4, 2, 8, 0, -6, 0, 0.4), box(8, 1, 7.6, 0, 0, 0, 0.3),
                        ...[-6, 6].flatMap((y) => rivetRow([-3.4, y, 4.1], [3.4, y, 4.1], 6, 0.36)), ...rivetRow([-3.8, -0, 3.9], [3.8, 0, 3.9], 7, 0.32)]), iron);
  put(hammerHead, weld([box(6, 0.5, 5.8, 0, 7.2, 0, 0.2), box(6, 0.5, 5.8, 0, -7.2, 0, 0.2)]), new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 0.75, 0.1)}));
  plateAt(hammerHead, [4.6, 4.4], [0, 2.8, 3.7], [0, 0, 0], rust);

  return {
    group, hammerHead, head, chest, uniforms,
    // `swing`: 0 the hammer at rest over the shoulder, 1 struck down in front. `rise`: 0 folded down asleep, 1 standing. `kneel` at the end.
    pose(t, {swing = 0.3, rise = 1, kneel = 0, beat = 0, heat = 1, roar = 0, turn = 0} = {}) {
      uniforms.now.value = t;
      uniforms.beat.value = beat;
      uniforms.heat.value = heat;
      ember.color.setRGB(3.4, 1.3, 0.2).multiplyScalar(0.12 + heat * (0.75 + beat * 0.7));
      const sag = 1 - rise;
      const breath = Math.sin(t * 1.9) * 0.02;
      body.position.y = 17 - sag * 7 - kneel * 5.6 - beat * 0.5;
      body.rotation.set(sag * 0.25 + kneel * 0.12, turn * 0.3, 0);
      for (const {half, hip, knee, foot} of legList) {
        const down = half > 0 ? kneel : 0;
        const bend = sag * 1.1 + beat * 0.06;
        hip.rotation.set(-bend - (half < 0 ? kneel * 1.45 : -kneel * 0.1), 0, half * (0.07 + sag * 0.12));
        knee.rotation.set(bend * 1.8 + (half < 0 ? kneel * 1.5 : down * 1.5), 0, -half * 0.05);
        foot.rotation.x = -bend * 0.8 - down * 0.4;
      }
      waist.rotation.set(sag * 0.3 + swing * 0.42 - (1 - swing) * 0.08 + kneel * 0.1 + breath, turn * 0.4, 0);
      chest.rotation.set(sag * 0.3 + swing * 0.3 - roar * 0.18, turn * 0.3, (1 - swing) * 0.04);
      neck.rotation.set(sag * 0.7 + kneel * 0.1 - roar * 0.3 - swing * 0.6,-turn * 0.5 + Math.sin(t * 0.7) * 0.07 * (1 - roar), 0);
      jaw.rotation.x = 0.05 + roar * 0.55 + beat * 0.16 * rise;
      const [left, right] = armList;
      // The hammer arm: up and back, then down in front
      right.shoulder.rotation.set(THREE.MathUtils.lerp(-2.45, -0.65, swing) * rise * (1 - kneel) - kneel * 0.7, 0, 0.42 - swing * 0.22 + sag * 0.1);
      right.elbow.rotation.set(THREE.MathUtils.lerp(-1.3, -0.62, swing) * rise * (1 - kneel) - kneel * 0.55, 0, -0.1);
      right.hand.rotation.set(THREE.MathUtils.lerp(-0.25, 0.75, swing) * (1 - kneel) + kneel * 2.5, -0.1, 0);
      left.shoulder.rotation.set(-0.5 * rise - roar * 0.55 + kneel * -0.4 + Math.sin(t * 1.2) * 0.06, 0, -0.42 - roar * 0.55 - sag * 0.15);
      left.elbow.rotation.set(-0.9 * rise - (1 - swing) * 0.3 * (1 - kneel), 0, 0.12);
      left.hand.rotation.set(-0.2, 0.2, 0);
      group.updateMatrixWorld();
    },
  };
}
