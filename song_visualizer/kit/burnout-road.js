// The road of the race: one long way through the city that winds, rises into waves, turns a corkscrew and a loop. It knows for any distance
// where it lies and which way is up, and builds the asphalt, what carries it where it is lifted, and the burning tracks.
import * as THREE from "three";
import {NOISE, glowing} from "./burnout-fire.js";
import {clamp, mix, smooth} from "./song.js";

export const HALF = 7.5;             // half the width of the road
const STEP = 1;
const CHUNK = 120;
const LOOP_R = 15;

// The way the road heads at a distance along the ground; it never turns back, so it never crosses itself
export const headingAt = (ground) => 0.5 * Math.sin(ground / 131) + 0.38 * Math.sin(ground / 57 + 2) + 0.2 * Math.sin(ground / 233 + 4);

// `liftList`: [{from, long, kind: "wave" | "screw" | "loop", high}], distances along the road
export function buildCourse(length, liftList) {
  const count = Math.ceil(length / STEP) + 2;
  const spotList = new Float32Array(count * 3);
  const upList = new Float32Array(count * 3);
  const groundList = new Float32Array(count);
  let [x, z, ground] = [0, 0, 0];
  for (let index = 0; index < count; index += 1) {
    const s = index * STEP;
    let high = 0;
    let roll = 0;
    let loop = null;
    for (const lift of liftList) {
      const share = (s - lift.from) / lift.long;
      if (share <= 0 || share >= 1) continue;
      const swell = smooth(0, 0.28, share) * smooth(1, 0.72, share);
      high += lift.high * swell * (lift.kind === "wave" ? 0.72 + 0.28 * Math.sin(share * Math.PI * 7) : 1);
      if (lift.kind === "screw") roll = smooth(0.3, 0.72, share) * Math.PI * 2;
      if (lift.kind === "loop") {
        const at = s - (lift.from + lift.long * 0.5 - Math.PI * LOOP_R);
        if (at > 0 && at < Math.PI * 2 * LOOP_R) loop = {turn: at / LOOP_R};
      }
    }
    const heading = headingAt(ground);
    const [fx, fz] = [Math.sin(heading), Math.cos(heading)];
    const up = new THREE.Vector3(0, 1, 0);
    let [px, py, pz] = [x, high, z];
    if (loop) {
      const {turn} = loop;
      const along = LOOP_R * Math.sin(turn);
      const aside = 9 * (turn / (Math.PI * 2));                    // it steps aside, so it does not run into itself
      px += fx * along - fz * aside;
      pz += fz * along + fx * aside;
      py += LOOP_R * (1 - Math.cos(turn));
      up.set(-fx * Math.sin(turn), Math.cos(turn), -fz * Math.sin(turn));
    } else {
      // Back from the loop's sideways step, little by little
      for (const lift of liftList) {
        if (lift.kind !== "loop") continue;
        const end = lift.from + lift.long * 0.5 + Math.PI * LOOP_R;
        if (s >= end && s < end + 60) {
          const aside = 9 * (1 - smooth(end, end + 60, s));
          px -= fz * aside;
          pz += fx * aside;
        }
      }
      if (roll) {
        const axis = new THREE.Vector3(fx, 0, fz);
        up.applyAxisAngle(axis, roll);
        py += (1 - Math.cos(roll)) * 4;                            // the road turns about a line above itself
        px += -fz * Math.sin(roll) * 4;
        pz += fx * Math.sin(roll) * 4;
      }
      x += fx * STEP;
      z += fz * STEP;
      ground += STEP;
    }
    spotList.set([px, py, pz], index * 3);
    upList.set([up.x, up.y, up.z], index * 3);
    groundList[index] = ground;
  }

  const read = (list, s, into) => {
    const place = clamp(s / STEP, 0, count - 1.001);
    const low = Math.floor(place);
    const share = place - low;
    return into.set(mix(list[low * 3], list[low * 3 + 3], share), mix(list[low * 3 + 1], list[low * 3 + 4], share), mix(list[low * 3 + 2], list[low * 3 + 5], share));
  };
  const [before, after] = [new THREE.Vector3(), new THREE.Vector3()];
  const frame = (s, into = {spot: new THREE.Vector3(), ahead: new THREE.Vector3(), up: new THREE.Vector3(), right: new THREE.Vector3()}) => {
    read(spotList, s, into.spot);
    read(spotList, s - 1.5, before);
    read(spotList, s + 1.5, after);
    into.ahead.subVectors(after, before).normalize();
    read(upList, s, into.up);
    into.up.addScaledVector(into.ahead, -into.up.dot(into.ahead)).normalize();
    into.right.crossVectors(into.ahead, into.up);
    return into;
  };
  const scratch = frame(0);
  // A place on the road: `across` to the right, `over` above the asphalt
  const place = (s, across, over, into) => {
    frame(s, scratch);
    return into.copy(scratch.spot).addScaledVector(scratch.right, across).addScaledVector(scratch.up, over);
  };
  const groundAt = (s) => groundList[Math.round(clamp(s / STEP, 0, count - 1))];

  return {length, frame, place, groundAt};
}

// A ribbon along the road from `from` to `to`, across the places [{x, y}] of its section
function buildStrip(course, from, to, section, step = 2) {
  const spotList = [];
  const uvList = [];
  const indexList = [];
  const rows = Math.round((to - from) / step) + 1;
  const spot = new THREE.Vector3();
  for (let row = 0; row < rows; row += 1) {
    const s = from + row * step;
    section.forEach(([across, over]) => {
      course.place(s, across, over, spot);
      spotList.push(spot.x, spot.y, spot.z);
      uvList.push(across, s);
    });
  }
  const wide = section.length;
  for (let row = 0; row < rows - 1; row += 1) for (let index = 0; index < wide - 1; index += 1) {
    const at = row * wide + index;
    indexList.push(at, at + 1, at + wide, at + 1, at + wide + 1, at + wide);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvList, 2));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();

  return geometry;
}

// Wet asphalt with broad patches and puddles that mirror, lane marks, kerbs with a line of light. Behind `gone` the road is bitten away.
export function buildAsphalt(course) {
  const shared = {gone: {value: -1e6}, kerb: {value: new THREE.Color(0x2a8cff)}, beat: {value: 0}, wet: {value: 1}, older: {value: 0},
                  mirrorMap: {value: null}, mirrorMatrix: {value: new THREE.Matrix4()}, planeY: {value: -999}};
  const buildRoadMaterial = (isTop) => {
    const material = new THREE.MeshStandardMaterial({color: isTop ? 0x1b1c22 : 0x24232a, roughness: 0.78, metalness: 0.05, side: THREE.DoubleSide, envMapIntensity: 0.35});
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRoad; varying vec3 vWorld, vUpWay;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRoad = uv; vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; vUpWay = normal;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vRoad; varying vec3 vWorld, vUpWay;
        uniform float gone, beat, wet, planeY, older; uniform vec3 kerb; uniform sampler2D mirrorMap; uniform mat4 mirrorMatrix;\n${NOISE}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
          float edge_ = vRoad.y - gone - (torn(vRoad * vec2(0.5, 0.45) + 3.0) - 0.5) * 7.0;
          if (edge_ < 0.0) discard;
          float fine_ = fwidth(vRoad.x) + fwidth(vRoad.y) * 0.3;
          float puddle = smoothstep(0.5, 0.68, soft2(vRoad * vec2(0.23, 0.075)) * 0.7 + soft2(vRoad * vec2(0.7, 0.29)) * 0.3) * wet;
          float patch_ = soft2(vRoad * vec2(0.5, 0.09) + 9.0);
          diffuseColor.rgb *= 0.72 + patch_ * 0.55 + (soft2(vRoad * 13.0) - 0.5) * 0.5 * clamp(1.0 - fine_ * 9.0, 0.0, 1.0);
          float mark = 0.0;
          ${isTop ? `mark = (1.0 - smoothstep(0.09, 0.09 + fine_, abs(abs(vRoad.x) - 2.4))) * step(fract(vRoad.y / 9.0), 0.45);
          mark = max(mark, 1.0 - smoothstep(0.07, 0.07 + fine_, abs(abs(vRoad.x) - 6.6)));
          float worn = smoothstep(0.22, 0.6, torn(vRoad * vec2(2.3, 0.8)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.42, 0.36) * (0.55 + patch_ * 0.6), mark * worn);
          // Repairs: oblongs of newer and older asphalt with a tarred seam round each
          vec2 plot = floor(vec2(vRoad.x / 4.6 + 0.3, vRoad.y / 13.0));
          if (chance2(plot + 4.0) > 0.66) {
            vec2 in_ = vec2(fract(vRoad.x / 4.6 + 0.3) * 4.6, fract(vRoad.y / 13.0) * 13.0) - vec2(2.3, 6.5);
            vec2 size = vec2(0.8 + chance2(plot) * 1.2, 1.5 + chance2(plot + 9.0) * 4.0);
            float far_ = max(abs(in_.x) - size.x, abs(in_.y) - size.y) + (soft2(vRoad * 5.0) - 0.5) * 0.14;
            if (far_ < 0.0) diffuseColor.rgb *= chance2(plot + 2.0) > 0.5 ? 0.62 : 1.45;
            diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.03, 0.09 + fine_, abs(far_))) * 0.7;
          }
          // Joints across the deck, and cracks that wander
          diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.035, 0.07 + fine_, abs(fract(vRoad.y / 26.0) - 0.5) * 26.0)) * 0.75;
          diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.008, 0.02 + fine_ * 0.3, abs(torn(vRoad * vec2(0.5, 0.28)) - 0.5))) * 0.55 * step(0.55, soft2(vRoad * 0.09));
          // Tyre marks of those who braked here
          float lane = floor(vRoad.y / 37.0);
          float black_ = 0.0;
          for (float side = -1.0; side <= 1.0; side += 2.0) {
            float middle = (chance2(vec2(lane, side)) - 0.5) * 10.0 + sin(vRoad.y * 0.09 + side) * 1.4 * chance2(vec2(lane, 7.0));
            black_ = max(black_, (1.0 - smoothstep(0.07, 0.13 + fine_, abs(vRoad.x - middle))) * sin(fract(vRoad.y / 37.0) * 3.14159));
          }
          diffuseColor.rgb *= 1.0 - black_ * 0.6 * (0.5 + soft2(vRoad * vec2(9.0, 1.1)));
          // Iron drain covers
          vec2 lid = vec2(vRoad.x - (chance2(vec2(floor(vRoad.y / 21.0), 1.0)) - 0.5) * 11.0, (fract(vRoad.y / 21.0) - 0.5) * 21.0);
          float disc = length(lid);
          float iron_ = 1.0 - smoothstep(0.55, 0.57 + fine_, disc);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.075, 0.065) * (0.6 + 0.9 * step(0.5, fract(disc * 7.0)) + 0.5 * step(0.5, fract(atan(lid.y, lid.x) * 2.5))), iron_);
          diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.02, 0.05 + fine_, abs(disc - 0.6))) * 0.7;
          puddle *= 1.0 - iron_;` : ""}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor + 0.08 - patch_ * 0.16, 0.45, puddle);`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          totalEmissiveRadiance += kerb * (1.0 - smoothstep(0.05, 0.05 + fine_, abs(abs(vRoad.x) - ${(HALF - 0.12).toFixed(2)}))) * (0.55 + beat * 1.6);
          totalEmissiveRadiance += vec3(1.3, 0.3, 0.03) * exp(-max(edge_, 0.0) * 1.8) * step(edge_, 4.0) * (0.3 + torn(vRoad * 1.7));
          // Older tracks of the race cross the road: pairs of burnt lines that come from one side and leave by the other, still glowing
          ${isTop ? `for (int old = 0; old < 3; old++) {
            float long_ = 19.0 + float(old) * 6.0;
            float turn_ = fract(vRoad.y / long_ + float(old) * 0.37);
            float lot = chance2(vec2(floor(vRoad.y / long_ + float(old) * 0.37), float(old)));
            // Each swings as a rider does: a long bend with a smaller weave in it, ragged at its edges
            float middle = (turn_ - 0.5) * (30.0 + lot * 14.0) * (lot > 0.5 ? 1.0 : -1.0) + sin(turn_ * 9.0 + lot * 9.0) * 3.2
                           + sin(turn_ * 23.0 + lot * 4.0) * 0.6 + (torn(vRoad * vec2(0.6, 0.9)) - 0.5) * 0.7;
            float ragged = torn(vRoad * vec2(3.0, 1.3) + float(old));
            float pair = exp(-pow((abs(vRoad.x - middle) - 0.55) / (0.07 + ragged * 0.11), 2.0));
            totalEmissiveRadiance += vec3(1.1, 0.2, 0.02) * pair * older * smoothstep(0.25, 0.75, ragged) * 1.3;
            diffuseColor.rgb *= 1.0 - pair * older * 0.5;
          }` : ""}
          // What stands above mirrors in the wet: drawn out into long streaks on the rough asphalt, clear in a puddle
          float level_ = smoothstep(2.6, 0.3, abs(vWorld.y - planeY)) * smoothstep(0.93, 0.99, abs(vUpWay.y));
          if (level_ > 0.0) {
            vec4 at_ = mirrorMatrix * vec4(vWorld, 1.0);
            vec2 uv_ = at_.xy / at_.w;
            float grit = soft2(vRoad * vec2(7.0, 2.2)) - 0.5;
            float spread = mix(0.2, 0.02, puddle);
            uv_.x += grit * mix(0.012, 0.002, puddle);
            vec3 seen_ = vec3(0.0); float sum_ = 0.0;
            for (int tap = -9; tap <= 9; tap++) {
              float k = (float(tap) + chance2(gl_FragCoord.xy + float(tap)) - 0.5) / 9.0;
              float weight = exp(-k * k * 3.0);
              seen_ += min(texture2D(mirrorMap, uv_ + vec2(0.0, k * spread + grit * 0.02 * (1.0 - puddle))).rgb, vec3(3.0)) * weight;
              sum_ += weight;
            }
            float slant = 1.0 - clamp(dot(normalize(cameraPosition - vWorld), vec3(0.0, 1.0, 0.0)), 0.0, 1.0);
            totalEmissiveRadiance += seen_ / sum_ * (0.16 + 0.84 * slant * slant) * (0.5 + puddle * 0.75) * level_ * wet * step(edge_, 1e8);
          }`);
    };
    material.customProgramCacheKey = () => "burnout road " + isTop;
    return material;
  };
  const top = buildRoadMaterial(true);
  const under = buildRoadMaterial(false);
  const group = new THREE.Group();
  for (let from = 0; from < course.length - CHUNK; from += CHUNK) {
    group.add(new THREE.Mesh(buildStrip(course, from, from + CHUNK, [[-HALF, 0], [-2.5, 0], [2.5, 0], [HALF, 0]]), top));
    group.add(new THREE.Mesh(buildStrip(course, from, from + CHUNK, [[HALF, 0], [HALF, 0.35], [HALF + 0.5, 0.35], [HALF + 0.5, -0.9], [3, -1.7], [-3, -1.7], [-HALF - 0.5, -0.9], [-HALF - 0.5, 0.35], [-HALF, 0.35], [-HALF, 0]]), under));
  }
  for (const part of group.children) part.receiveShadow = true;

  // Columns under the road wherever it is off the ground
  const pillarList = [];
  const frame = course.frame(0);
  for (let s = 10; s < course.length; s += 17) {
    course.frame(s, frame);
    if (frame.spot.y > 3 && frame.up.y > 0.9) pillarList.push([frame.spot.x, frame.spot.y - 1.6, frame.spot.z]);
  }
  const pillars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.65, 1.3, 1, 12).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({color: 0x34323c, roughness: 0.6, metalness: 0.3}), Math.max(1, pillarList.length));
  const holder = new THREE.Object3D();
  pillarList.forEach(([x, y, z], index) => {
    holder.position.set(x, 0, z);
    holder.scale.set(1, y, 1);
    holder.updateMatrix();
    pillars.setMatrixAt(index, holder.matrix);
  });
  pillars.count = pillarList.length;
  pillars.frustumCulled = false;
  group.add(pillars);
  group.shared = shared;

  return group;
}

// The picture of the world as the road mirrors it: the scene drawn once more from under the road, at half size
export function buildMirror(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(Math.ceil(size.x / 2), Math.ceil(size.y / 2), {type: THREE.HalfFloatType});
  const lens = new THREE.PerspectiveCamera();
  const matrix = new THREE.Matrix4();
  const [ahead, up] = [new THREE.Vector3(), new THREE.Vector3()];
  // `fov`: what the picture's camera really sees, which in a tall picture is more than it says
  const render = (scene, camera, planeY, fov, hideList) => {
    lens.fov = fov;
    lens.aspect = camera.aspect;
    lens.near = camera.near;
    lens.far = camera.far;
    ahead.set(0, 0, -1).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    lens.position.set(camera.position.x, 2 * planeY - camera.position.y, camera.position.z);
    ahead.y *= -1;
    up.y *= -1;
    lens.up.copy(up);
    lens.lookAt(ahead.add(lens.position));
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld();
    matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(lens.projectionMatrix).multiply(lens.matrixWorldInverse);
    const seen = hideList.map((part) => part.visible);
    for (const part of hideList) part.visible = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, lens);
    renderer.setRenderTarget(null);
    hideList.forEach((part, number) => { part.visible = seen[number]; });
  };

  return {render, texture: target.texture, matrix};
}

// The burning tracks: each rider's line over the whole song, seen only up to the present moment. `readPlace(rider, t, into)` gives where the
// wheel touches and `false` when it is in the air.
export function buildTracks(course, seconds, readPlace, riders = 3) {
  const shared = {now: {value: 0}, shine: {value: 1}, beat: {value: 0}};
  const flat = glowing({
    uniforms: shared,
    vertexShader: "attribute float aWhen, aAir; attribute vec2 aAcross; varying float vWhen, vAir; varying vec2 vAcross; void main() { vWhen = aWhen; vAir = aAir; vAcross = aAcross; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, shine, beat; varying float vWhen, vAir; varying vec2 vAcross;
      ${NOISE}
      void main() {
        float age = now - vWhen;
        if (age < 0.0 || vAir < 0.5) discard;
        float lines = exp(-pow((abs(vAcross.x) - 0.55) * 5.0, 2.0));
        float ember = torn(vec2(vAcross.y * 1.7, vAcross.x * 2.0 + now * 0.6));
        float fresh = exp(-age * 1.1);
        vec3 colour = mix(vec3(1.0, 0.16, 0.02) * (0.35 + ember * 0.8), vec3(2.0, 0.9, 0.2), fresh) * lines + vec3(0.5, 0.08, 0.0) * fresh * (1.0 - abs(vAcross.x));
        gl_FragColor = vec4(colour * shine * (0.5 + beat * 0.45) * smoothstep(0.0, 0.1, age), 1.0);
      }`,
  });
  const tall = glowing({
    uniforms: shared,
    vertexShader: flat.vertexShader,
    fragmentShader: `uniform float now, shine; varying float vWhen, vAir; varying vec2 vAcross;
      ${NOISE}
      void main() {
        float age = now - vWhen;
        if (age < 0.02 || age > 2.6 || vAir < 0.5) discard;
        float tongue = torn(vec2(vAcross.y * 2.6, vAcross.x * 2.4 - now * 4.6));
        float heat = clamp((tongue * 2.0 - vAcross.x * 1.5 - age * 0.34 - 0.2) * 1.5, 0.0, 1.0);
        gl_FragColor = vec4(fireColour(heat) * heat * shine * 0.7 * smoothstep(0.02, 0.25, age), 1.0);
      }`,
  });
  const group = new THREE.Group();
  const spot = new THREE.Vector3();
  const before = new THREE.Vector3();
  const side = new THREE.Vector3();
  const frame = course.frame(0);
  const STEP_S = 0.04;
  const SPAN = 8;
  for (let rider = 0; rider < riders; rider += 1) for (let start = 0; start < seconds; start += SPAN) {
    const parts = [[], [], []].map(() => []);
    const buffers = [{spot: [], when: [], air: [], across: []}, {spot: [], when: [], air: [], across: []}];
    let way = 0;
    const rows = Math.round(SPAN / STEP_S) + 1;
    for (let row = 0; row < rows; row += 1) {
      const t = start + row * STEP_S;
      const {s, across, isDown} = readPlace(rider, t);
      course.frame(s, frame);
      spot.copy(frame.spot).addScaledVector(frame.right, across).addScaledVector(frame.up, 0.03);
      if (row) way += spot.distanceTo(before);
      before.copy(spot);
      side.copy(frame.right);
      for (const [number, edge] of [[0, -1], [0, 1], [1, 0], [1, 1]]) {
        const list = buffers[number];
        if (number === 0) list.spot.push(spot.x + side.x * edge * 0.42, spot.y + side.y * edge * 0.42, spot.z + side.z * edge * 0.42);
        else list.spot.push(spot.x + frame.up.x * edge * 0.75, spot.y + frame.up.y * edge * 0.75, spot.z + frame.up.z * edge * 0.75);
        list.when.push(t);
        list.air.push(isDown ? 1 : 0);
        list.across.push(edge, s);
      }
    }
    buffers.forEach((list, number) => {
      const indexList = [];
      for (let row = 0; row < rows - 1; row += 1) indexList.push(row * 2, row * 2 + 1, row * 2 + 2, row * 2 + 1, row * 2 + 3, row * 2 + 2);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(list.spot, 3));
      geometry.setAttribute("aWhen", new THREE.Float32BufferAttribute(list.when, 1));
      geometry.setAttribute("aAir", new THREE.Float32BufferAttribute(list.air, 1));
      geometry.setAttribute("aAcross", new THREE.Float32BufferAttribute(list.across, 2));
      geometry.setIndex(indexList);
      const mesh = new THREE.Mesh(geometry, number ? tall : flat);
      mesh.userData.start = start;
      group.add(mesh);
    });
  }
  group.show = (t, beat, shine = 1) => {
    shared.now.value = t;
    shared.beat.value = beat;
    shared.shine.value = shine;
    for (const mesh of group.children) mesh.visible = mesh.userData.start <= t;
  };

  return group;
}
