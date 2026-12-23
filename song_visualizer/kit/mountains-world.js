// The sky with its walls of cloud, the land, the sea and the stone pillars that stand in it as the equalizer.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {AIR, NOISE, air, airy, rock} from "./mountains-stone.js";
import {noise3, ridged} from "./mountains-rock.js";
import {clamp, mix, smooth} from "./song.js";

export const SEA_LEVEL = -0.2;
export const SHORE = 58;              // the land ends here, toward the camera
const colour = () => ({value: new THREE.Color()});

export const sky = {
  skyTop: colour(), skyLow: colour(), cloudLit: colour(), cloudShade: colour(), sunColour: colour(), auroraColour: {value: new THREE.Color(0.15, 1, 0.55)},
  cover: {value: 0.5}, storm: {value: 0}, stars: {value: 0}, aurora: {value: 0}, moon: {value: 0}, flash: {value: 0}, flashWay: {value: new THREE.Vector3(-0.4, 0.2, -1).normalize()},
  drift: {value: 0}, space: {value: 0},
};

export function buildSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: {...air, ...sky},
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vWay;
      ${NOISE}${AIR}
      uniform vec3 skyTop, skyLow, cloudLit, cloudShade, sunColour, auroraColour, flashWay;
      uniform float cover, storm, stars, aurora, moon, flash, drift, space;
      float heap(vec2 uv, float level) {
        vec3 p = vec3(uv, drift * 0.025);
        float big = mountNoise(p * 0.9) * 0.55 + mountNoise(p * 2.1) * 0.28 + mountNoise(p * 4.6) * 0.14 + mountNoise(p * 9.8) * 0.07;
        return smoothstep(level, level + 0.3, big);
      }
      void main() {
        vec3 way = normalize(vWay);
        float up = max(way.y, 0.0);
        vec3 colour = mix(skyLow, skyTop, pow(up, 0.55));
        float toSun = max(dot(way, sunDir), 0.0);
        colour += sunColour * (pow(toSun, 7.0) * 0.3 + pow(toSun, 80.0) * 0.45);
        if (stars > 0.001) {
          vec3 cell = way * 190.0; vec3 i = floor(cell);
          float one = mountChance(i);
          vec3 at = vec3(mountChance(i + 3.0), mountChance(i + 7.0), mountChance(i + 11.0)) * 0.5 + 0.25;
          colour += vec3(0.85, 0.9, 1.0) * step(0.955, one) * smoothstep(0.34, 0.0, length(fract(cell) - at)) * stars * (0.5 + 5.0 * (one - 0.955) * 10.0) * smoothstep(0.02, 0.2, up);
          colour += vec3(0.1, 0.11, 0.2) * stars * smoothstep(0.5, 0.85, mountClouds(way * 4.0 + 5.0)) * smoothstep(0.55, 0.0, abs(way.y - 0.45 - way.x * 0.35));
        }
        if (moon > 0.001) {
          vec3 at = normalize(vec3(-0.42, 0.42, -0.8));
          float far = length(way - at);
          colour += vec3(0.95, 0.96, 1.0) * moon * (smoothstep(0.034, 0.03, far) * (0.72 + 0.28 * smoothstep(0.35, 0.7, mountClouds(way * 90.0))) + exp(-far * 14.0) * 0.22);
        }
        if (aurora > 0.001) {
          float round_ = atan(way.x, -way.z);
          for (int k = 0; k < 3; k++) {
            float f = float(k);
            float foot = 0.2 + 0.09 * f + 0.09 * sin(round_ * (2.0 + f) + drift * 0.13 + f * 2.1) + 0.05 * mountNoise(vec3(round_ * 5.0, drift * 0.1, f));
            float high = way.y - foot;
            float fold = mountNoise(vec3(round_ * 16.0 + f * 7.0 + sin(round_ * 9.0 + drift * 0.2), drift * 0.14, f));
            float curtain = smoothstep(-0.012, 0.015, high) * exp(-max(high, 0.0) * 9.0) * (0.25 + fold * fold * 1.5);
            colour += mix(auroraColour, vec3(0.45, 0.2, 0.9), smoothstep(0.04, 0.22, high)) * curtain * aurora * 0.55 * smoothstep(3.0, 1.0, abs(round_));
          }
        }
        // the deck of cloud above
        vec2 uv = way.xz / (up + 0.13) * 1.15 + vec2(drift * 0.02, 0.0);
        float level = 0.78 - cover * 0.45;
        float thick = heap(uv, level);
        float toward = heap(uv + sunDir.xz * 0.11, level);
        float fade = smoothstep(0.015, 0.13, way.y) * (1.0 - space);
        vec3 cloud = mix(cloudShade, cloudLit, clamp(0.62 - toward * 0.75 + (1.0 - thick) * 0.45, 0.0, 1.0));
        cloud += sunColour * pow(toSun, 4.0) * (1.0 - thick) * 0.7;
        colour = mix(colour, cloud, thick * fade * 0.96);
        // walls of cloud that stand on the far edge of the world, one behind the other
        for (int k = 0; k < 2; k++) {
          float f = float(k);
          vec3 q = vec3(way.x * (3.2 + f * 2.0) + drift * 0.03 * (1.0 + f), way.y * (7.0 + f * 3.0), way.z * (3.2 + f * 2.0));
          float puff = mountNoise(q + f * 9.0) * 0.55 + mountNoise(q * 2.3) * 0.27 + mountNoise(q * 5.1) * 0.13 + mountNoise(q * 11.0) * 0.05;
          float crest = 0.05 + (0.1 + storm * 0.2) * (1.0 - f * 0.4) + (puff - 0.5) * 0.42;
          float wall = smoothstep(crest + 0.035, crest - 0.035, way.y) * clamp(cover * 0.6 + storm, 0.0, 1.0) * (1.0 - space);
          float lit = smoothstep(crest - 0.12, crest, way.y) * 0.65 + max(puff - 0.45, 0.0) * 1.3;
          vec3 body = mix(cloudShade, cloudLit, clamp(lit * (0.45 + 0.55 * max(dot(normalize(way.xz), normalize(sunDir.xz)), 0.0)), 0.0, 1.0));
          colour = mix(colour, mix(body, skyLow, smoothstep(0.1, -0.02, way.y) * 0.75 + f * 0.0), wall * 0.93);
        }
        float near = pow(max(dot(way, flashWay), 0.0), 14.0);
        colour += vec3(0.75, 0.8, 1.0) * flash * near * (0.25 + 1.5 * smoothstep(0.4, 0.75, mountClouds(way * 11.0))) * (0.4 + thick);
        colour = mix(colour, mountHaze(way), smoothstep(0.09, -0.005, way.y));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(760, 48, 32), material);
  dome.renderOrder = -2;
  dome.frustumCulled = false;
  return dome;
}

// The land: hills with their own far ranges behind, low where the giants stand, and gone under the sea beyond the shore
export function landHigh(x, z) {
  const hills = noise3(x * 0.035 + 4, 1.3, z * 0.035) * 5 + noise3(x * 0.11, 2.6, z * 0.11) * 1.6 + noise3(x * 0.4, 5.6, z * 0.4) * 0.3 - 2.4;
  const floor = Math.max(0.35, hills * mix(0.35, 1, smooth(14, 40, Math.abs(z - 6))));
  const far = smooth(100, 250, -z) + smooth(150, 300, Math.abs(x)) * smooth(40, -20, z);
  const range = clamp(far) * (ridged(x * 0.014 + 3, 0.5, z * 0.014, 5) ** 1.5 * 40 + noise3(x * 0.09, 7, z * 0.09) * 3);
  const headland = 5 * Math.exp(-((x + 56) ** 2 + (z - 60) ** 2) / 90);
  const edge = SHORE + (noise3(x * 0.05, 8.1, 0.7) - 0.5) * 16 + (noise3(x * 0.2, 1.1, 2.7) - 0.5) * 4;
  return mix(floor + range, -5, smooth(edge - 5, edge + 4, z) * (1 - clamp(headland / 2.5))) + headland;
}

export const land = {
  grass: colour(), soil: colour(), dry: {value: 0}, landSnow: {value: 0}, rings: {value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]},
  // where the land tears as a giant gets up: x, z, how far the cracks have run, how open they are
  tears: {value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]},
};
export const RINGS = `
  uniform vec4 rings[4];
  float mountRing(vec2 p) {
    float sum = 0.0;
    for (int k = 0; k < 4; k++) {
      if (rings[k].w <= 0.0) continue;
      float far = length(p - rings[k].xy) - rings[k].z * 34.0;
      sum += exp(-far * far * 0.09) * rings[k].w * exp(-rings[k].z * 1.2) * 1.3;
    }
    return sum;
  }`;

export function buildLand() {
  const [wide, deep] = [300, 300];
  const geometry = new THREE.PlaneGeometry(2, 2, wide, deep).rotateX(-Math.PI / 2);
  const spot = geometry.attributes.position;
  const reach = (value) => Math.sign(value) * (Math.abs(value) * 110 + Math.abs(value) ** 3 * 370);
  for (let index = 0; index < spot.count; index += 1) {
    const x = reach(spot.getX(index));
    const z = reach(spot.getZ(index)) + 14;
    spot.setXYZ(index, x, landHigh(x, z), z);
  }
  geometry.computeVertexNormals();
  const material = airy(new THREE.MeshStandardMaterial({roughness: 0.95}), (shader) => {
    Object.assign(shader.uniforms, land, {rockDark: rock.rockDark, rockWarm: rock.rockWarm, snowColour: rock.snowColour});
    shader.fragmentShader = `uniform vec3 grass, soil, rockDark, rockWarm, snowColour; uniform float dry, landSnow; uniform vec4 tears[3];${RINGS}\n${shader.fragmentShader}`
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vPlace;
        vec3 upward = normalize(cross(dFdx(p), dFdy(p)));
        float wander = mountClouds(p * 0.11), fine = mountClouds(p * 1.4);
        vec3 ground = mix(soil, grass, smoothstep(0.38, 0.62, wander + fine * 0.2 - 0.1));
        ground *= 0.65 + 0.7 * fine;
        float steep = smoothstep(0.82, 0.55, upward.y + (fine - 0.5) * 0.3);
        vec3 stone = mix(rockDark, rockWarm, mountNoise(vec3(p.y * 1.3 + wander * 3.0, 1.0, 2.0))) * (0.6 + fine * 0.8);
        ground = mix(ground, stone, steep);
        float snow = landSnow * smoothstep(0.45, 0.75, upward.y * 0.7 + wander * 0.55 + fine * 0.2 - 0.1);
        float high = smoothstep(20.0, 30.0, p.y + (wander - 0.5) * 14.0) * smoothstep(0.55, 0.8, upward.y + fine * 0.2);
        ground = mix(ground, snowColour * (0.85 + fine * 0.25), clamp(max(snow, high), 0.0, 1.0));
        if (dry > 0.001) {
          vec2 q = p.xz * 0.55 + vec2(mountNoise(p * 0.7), mountNoise(p * 0.7 + 9.0)) * 1.1;
          vec2 i = floor(q), f = fract(q);
          float one = 8.0, two = 8.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(x, y);
            vec2 o = vec2(mountChance(vec3(i + g, 1.0)), mountChance(vec3(i + g, 4.0)));
            float d = length(g + o - f);
            if (d < one) { two = one; one = d; } else if (d < two) two = d;
          }
          float crack = smoothstep(0.09, 0.02, two - one) * smoothstep(200.0, 40.0, length(p - cameraPosition));
          vec3 bed = soil * (0.8 + fine * 0.5 + mountNoise(vec3(i, 3.0)) * 0.3);
          ground = mix(ground, bed * (1.0 - crack * 0.65), dry * (1.0 - steep));
        }
        float shore = smoothstep(1.1, -0.1, p.y) * (1.0 - dry);
        ground *= 1.0 - shore * 0.45;
        for (int k = 0; k < 3; k++) {
          if (tears[k].w <= 0.0) continue;
          vec2 away = p.xz - tears[k].xy; float far = length(away);
          float turn = atan(away.y, away.x) * 2.2 + (mountNoise(vec3(p.xz * 0.16, 1.0)) - 0.5) * 3.0 + (mountNoise(vec3(p.xz * 0.7, 2.0)) - 0.5);
          float reach = smoothstep(tears[k].z, tears[k].z * 0.55, far);
          float crack = smoothstep(0.085, 0.02, abs(fract(turn) - 0.5) * (0.35 + far * 0.035)) * reach;
          float round_ = smoothstep(1.3, 0.25, abs(far - tears[k].z * 0.62 - (mountNoise(vec3(p.xz * 0.35, 3.0)) - 0.5) * 7.0));
          float torn = max(crack, round_ * reach) * tears[k].w;
          ground = mix(ground, soil * 1.7 * (0.7 + fine * 0.6), smoothstep(0.0, 0.3, torn) * 0.75);
          ground = mix(ground, vec3(0.012, 0.009, 0.008), smoothstep(0.35, 0.75, torn));
        }
        float ring = mountRing(p.xz);
        // behind the bright crest the ground lies dark for a moment, so that the ring is seen on snow too
        for (int k = 0; k < 4; k++) {
          if (rings[k].w <= 0.0) continue;
          float behind = length(p.xz - rings[k].xy) - rings[k].z * 34.0 + 6.0;
          ground *= 1.0 - clamp(exp(-behind * behind * 0.08) * rings[k].w * exp(-rings[k].z * 1.2), 0.0, 0.65);
        }
        ground = mix(ground, ground * 2.4 + vec3(0.14, 0.15, 0.17), clamp(ring, 0.0, 0.85));
        diffuseColor.rgb = ground;`);
  }, "land");
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

export const water = {deep: colour(), seaGlow: colour(), seaRough: {value: 0.5}, seaTime: {value: 0}};
export function buildSea() {
  const material = new THREE.ShaderMaterial({
    uniforms: {...air, ...sky, ...water, rings: land.rings},
    vertexShader: "varying vec3 vPlace; void main() { vPlace = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0); }",
    fragmentShader: `varying vec3 vPlace;
      ${NOISE}${AIR}${RINGS}
      uniform vec3 deep, seaGlow, skyTop, skyLow, cloudLit, sunColour; uniform float seaRough, seaTime, flash;
      float swell(vec2 p) {
        return mountNoise(vec3(p * vec2(0.11, 0.2), seaTime * 0.35)) * 1.3 + mountNoise(vec3(p * 0.45 + 7.0, seaTime * 0.7)) * 0.45
             + mountNoise(vec3(p * 1.4, seaTime * 1.3)) * 0.14 + mountNoise(vec3(p * 3.8, seaTime * 2.0)) * 0.045;
      }
      void main() {
        vec3 way = vPlace - cameraPosition; float far = length(way); way /= far;
        vec2 p = vPlace.xz;
        float step_ = max(0.12, far * 0.004);
        float here = swell(p);
        float strength = seaRough * (1.0 - smoothstep(120.0, 500.0, far) * 0.75);
        vec3 normal = normalize(vec3((here - swell(p + vec2(step_, 0.0))) / step_ * strength, 1.0, (here - swell(p + vec2(0.0, step_))) / step_ * strength));
        vec3 back = reflect(way, normal); back.y = abs(back.y);
        float fresnel = 0.03 + 0.97 * pow(1.0 - clamp(dot(-way, normal), 0.0, 1.0), 4.0);
        vec3 above = mix(skyLow, mix(skyTop, cloudLit, 0.35), pow(back.y, 0.5));
        vec3 colour = mix(deep * (0.7 + here * 0.3), above, fresnel);
        colour += sunColour * (pow(max(dot(back, sunDir), 0.0), 90.0) * 1.6 + pow(max(dot(back, sunDir), 0.0), 12.0) * 0.14);
        colour += seaGlow * smoothstep(1.15, 1.75, here) * 0.6;
        float crest = smoothstep(1.32, 1.62, here + mountNoise(vec3(p * 2.7, seaTime)) * 0.3) * seaRough;
        colour = mix(colour, above * 1.25 + 0.06, clamp(crest * 0.55, 0.0, 1.0));
        float ring = mountRing(p);
        colour = mix(colour, above * 1.6 + 0.1, clamp(ring * 0.7, 0.0, 0.75));
        colour += vec3(0.3, 0.33, 0.45) * flash * fresnel;
        gl_FragColor = vec4(mountAir(colour, vPlace), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), material);
  mesh.position.y = SEA_LEVEL;
  mesh.frustumCulled = false;
  return mesh;
}

// Dark stone of the columns: cracked across, pale where it broke, wet and green at the foot
export function buildBasalt() {
  // wet: it shines, water runs down it, the edges catch the sky, and its top lights up with its band
  return airy(new THREE.MeshStandardMaterial({roughness: 0.22, metalness: 0.15, flatShading: true}), (shader) => {
    Object.assign(shader.uniforms, {rockDark: rock.rockDark, rockPale: rock.rockPale, lichen: rock.lichen, gold: rock.gold, flame: rock.flame, rimColour: rock.rimColour});
    shader.vertexShader = `attribute float aShine; varying float vShine, vTop;\n${shader.vertexShader}`
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vShine = aShine; vTop = position.y;");
    shader.fragmentShader = `uniform vec3 rockDark, rockPale, lichen, gold, rimColour; uniform float flame; varying float vShine, vTop;\n${shader.fragmentShader}`
      .replace("#include <color_fragment>", `#include <color_fragment>
        float wander = mountClouds(vPlace * 0.8), fine = mountClouds(vPlace * 4.0);
        float joint = smoothstep(0.035, 0.0, abs(fract(vPlace.y * 0.9 + wander * 1.6) - 0.5));
        vec3 stone = rockDark * (0.7 + fine * 0.9 + mountNoise(vec3(vPlace.x * 3.0, vPlace.y * 0.3, vPlace.z * 3.0)) * 0.4);
        stone = mix(stone, rockPale * 0.8, smoothstep(0.62, 0.78, wander) * 0.5);
        stone *= 1.0 - joint * 0.6;
        float low = smoothstep(2.4, 0.2, vPlace.y + (wander - 0.5) * 2.0);
        stone = mix(stone, lichen * 0.5, low * smoothstep(0.4, 0.6, fine));
        diffuseColor.rgb = stone * (0.6 + vShine * 0.8);                   // dark with wet, paler as its band rises`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += gold * flame * joint * 1.2;
        {
          float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 4.0);
          float run = smoothstep(0.68, 0.9, mountNoise(vec3(vPlace.x * 5.0, vPlace.y * 0.45 + airTime * 3.2, vPlace.z * 5.0)));
          vec3 light = rimColour * vec3(0.75, 0.9, 1.0);
          totalEmissiveRadiance += light * (rim * (0.3 + vShine * 1.1)+ run * (0.1 + vShine * 0.25) + smoothstep(0.9, 0.995, vTop) * (0.04 + vShine * vShine * 1.3)
            + vShine * vShine * 0.09);
        }`);
  }, "basalt");
}

// 64 columns as cooled lava stands: six sides each, a few of different height side by side, their tops broken
export function buildPillars(random, stoneMaterial, waterMaterial) {
  const count = 64;
  const parts = [];
  for (const [x, z, high, thick] of [[0, 0, 1, 0.62], [0.82, 0.45, 0.84, 0.46], [-0.72, 0.55, 0.7, 0.42], [0.25, -0.85, 0.9, 0.4]]) {
    const column = new THREE.CylinderGeometry(thick * 0.94, thick, 1, 6, 14).translate(x, 0.5, z);
    const spot = column.attributes.position;
    for (let index = 0; index < spot.count; index += 1) {
      const [px, py, pz] = [spot.getX(index), spot.getY(index), spot.getZ(index)];
      const joint = Math.abs(((py * 7 + x * 3) % 1) - 0.5) < 0.1 ? 0.9 : 1;
      const wear = (noise3(px * 3, py * 9, pz * 3) - 0.5) * 0.12;
      spot.setXYZ(index, x + (px - x) * (joint + wear), py * high + (py > 0.99 ? (noise3(px * 4, 3, pz * 4) - 0.5) * 0.09 : 0), z + (pz - z) * (joint + wear));
    }
    parts.push(column.toNonIndexed());
  }
  const shape = mergeGeometries(parts);
  shape.computeVertexNormals();
  shape.setAttribute("aOpen", new THREE.BufferAttribute(new Float32Array(shape.attributes.position.count).fill(0.85), 1));
  const columns = new THREE.InstancedMesh(shape, stoneMaterial, count);
  columns.castShadow = columns.receiveShadow = true;
  columns.frustumCulled = false;
  const shine = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  shape.setAttribute("aShine", shine);
  // the foam that breaks round each foot
  const canvas = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const pen = canvas.getContext("2d");
  for (let n = 0; n < 420; n += 1) {
    const turn = random() * Math.PI * 2, out = 20 + random() ** 0.7 * 38;
    pen.fillStyle = `rgba(255,255,255,${(1 - (out - 20) / 44) * (0.25 + random() * 0.55)})`;
    pen.beginPath();
    pen.arc(64 + Math.cos(turn) * out, 64 + Math.sin(turn) * out, 1.5 + random() * 5, 0, Math.PI * 2);
    pen.fill();
  }
  const foam = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    airy(new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(canvas), color: new THREE.Color(1.15, 1.3, 1.45), transparent: true, depthWrite: false}), null, "foam"), count);
  foam.frustumCulled = false;
  const falls =new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 8).translate(0, -0.5, 0), waterMaterial, count);
  falls.frustumCulled = false;
  const own = Array.from({length: count}, () => [random(), random(), random()]);
  const at = new THREE.Object3D();
  return {columns, falls, foam,
    // The shore of columns stands round (x, z), turned by `yaw`, so wide apart as `step`, its two ends coming `bend` nearer so that it runs out
    // of the picture in a curve; `highOf(number)` says how high a column stands now (0 to 1), `tall` the height of the highest,
    // `wetOf(number)` how much water runs off it. `t` turns the foam.
    show({x, z, yaw, step, tall, flat = false, bend = 0}, highOf, wetOf, t = 0) {      // `flat`: the columns stand in open water
      const [alongX, alongZ] = [Math.cos(yaw), -Math.sin(yaw)];
      own.forEach(([a, b, c], number) => {
        // eight stacks of eight along the shore, each high in its middle, with open water between them: a row of even posts is a fence
        const stack = Math.floor(number / 8), within = (number % 8 - 3.5) / 3.5;
        const out = ((stack - 3.5) * 8 + within * 2.5 + (b - 0.5) * 0.7) * step;
        const along = out / (32 * step);
        const rise = 1 - 0.68 * within * within;
        const aside = ((number % 2) * 1.5 + a * 0.7) * step + bend * along * along + Math.sin(along * 5.5) * bend * 0.12;
        const [px, pz] = [x + alongX * out - alongZ * aside, z + alongZ * out + alongX * aside];
        const base = flat ? SEA_LEVEL : Math.max(landHigh(px, pz), SEA_LEVEL);
        const band = highOf(number);
        shine.setX(number, band);
        const high = ((0.16 + b * 0.22) * tall + band * tall * 0.8) * rise * (0.75 + 0.35 * Math.abs(Math.sin(stack * 2.3 + 1)));
        const wide = step * (0.74 + b * 0.26);
        at.position.set(px, base + 0.06 + (number % 3) * 0.015, pz);
        at.rotation.set(0, c * 6 + t * (number % 2 ? 0.3 : -0.3), 0);
        at.scale.setScalar(wide * (4 + 0.6 * Math.sin(t * 2 + number) + band * 1.5));
        at.updateMatrix();
        foam.setMatrixAt(number, at.matrix);
        at.position.set(px, base - 5, pz);
        at.rotation.set(0, c * 6, 0);
        at.scale.set(wide, 5 + high, wide);
        at.updateMatrix();
        columns.setMatrixAt(number, at.matrix);
        const wet = wetOf(number);
        at.position.set(px + alongZ * wide * 0.8, base + high * 0.96, pz + alongX * wide * 0.8);
        at.rotation.set(0, yaw, 0);
        at.scale.set(number % 8 === 3 ? step * 0.75 * wet : 0, Math.max(high * 0.96, 0.01), 1);       // one thread of water a stack
        at.updateMatrix();
        falls.setMatrixAt(number, at.matrix);
      });
      shine.needsUpdate = true;
      columns.instanceMatrix.needsUpdate = falls.instanceMatrix.needsUpdate = foam.instanceMatrix.needsUpdate = true;
    }};
}

// Falling water: white threads that run down an upright strip and spread into spray at its foot
export function buildFallMaterial() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {...air, shine: colour()},
    vertexShader: `varying vec3 vPlace; varying vec2 vAt; varying float vSeed, vLong;
      void main() {
        vec3 p = position;
        p.x *= 1.0 + p.y * p.y * 1.6;
        mat4 own = modelMatrix * instanceMatrix;
        vLong = length(own[1].xyz);
        vAt = vec2(position.x + 0.5, -position.y);
        vSeed = float(gl_InstanceID);
        vPlace = (own * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
      }`,
    fragmentShader: `varying vec3 vPlace; varying vec2 vAt; varying float vSeed, vLong;
      ${NOISE}${AIR}
      uniform vec3 shine;
      void main() {
        float run = vAt.y * vLong * 0.55 - airTime * 2.6;
        float thread = mountNoise(vec3(vAt.x * 7.0 + vSeed * 3.1, run * 0.5, vSeed));
        float drop = mountNoise(vec3(vAt.x * 17.0, run * 2.2, vSeed + 4.0));
        // the sides are torn and swing, so that it is no straight strip
        float across = vAt.x + (mountNoise(vec3(vSeed, vAt.y * vLong * 0.35 - airTime, 2.0)) - 0.5) * 0.45
          + (mountNoise(vec3(vSeed + 8.0, run * 1.1, 5.0)) - 0.5) * 0.25;
        float sides = smoothstep(0.02, 0.36, across) * smoothstep(0.98, 0.64, across);
        float seen = sides * smoothstep(0.0, 0.04, vAt.y) * clamp(thread * 1.5 - 0.35 + drop * 0.6 + smoothstep(0.75, 1.0, vAt.y) * 0.35, 0.0, 1.0);
        if (seen < 0.02) discard;
        gl_FragColor = vec4(mountAir(shine * (0.75 + drop * 0.5), vPlace), seen * 0.82);
      }`,
  });
  return material;
}
