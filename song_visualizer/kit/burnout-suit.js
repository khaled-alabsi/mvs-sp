// The rider's leather suit: one closed skin drawn round the bones of a pose, so thigh, hip and back run into each other and no joint shows as a
// ball. The skin is where the distance to the bones, blended smoothly, is nothing; it is cut out of a fine grid again for every pose.
import * as THREE from "three";

const CELL = 0.0165;                  // of the grid
const BLOCK = 5;                      // cells a side of a block that is left out when no skin can be in it
const MOST = 60000;                   // points of the skin

// The leather: the rider's colour down the outer side of the whole suit, seams with their stitches, a fine grain and creases
function buildLeather({hide, mark}) {
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.62, metalness: 0.02, clearcoat: 0.16, clearcoatRoughness: 0.4});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.hide = {value: new THREE.Color(hide)};
    shader.uniforms.mark = {value: new THREE.Color(mark)};
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt, vWay;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position; vWay = normal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform vec3 hide, mark; varying vec3 vAt, vWay;
        float grain_(vec3 p) { return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float soft_(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(grain_(i), grain_(i + vec3(1, 0, 0)), f.x), mix(grain_(i + vec3(0, 1, 0)), grain_(i + vec3(1, 1, 0)), f.x), f.y),
                     mix(mix(grain_(i + vec3(0, 0, 1)), grain_(i + vec3(1, 0, 1)), f.x), mix(grain_(i + vec3(0, 1, 1)), grain_(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }
        float line_(float far, float wide) { return 1.0 - smoothstep(wide, wide + fwidth(far) + 0.001, abs(far)); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        {
          vec3 way = normalize(vWay);
          float outer = way.x * sign(vAt.x + 0.0001);
          float creased = soft_(vAt * 38.0);
          // A thin piping of the rider's colour down the outer side
          // and a panel of it over each shoulder
          float panel = smoothstep(0.62, 0.68, way.y) * smoothstep(0.07, 0.09, abs(vAt.x)) * smoothstep(1.02, 1.05, vAt.y);
          diffuseColor.rgb = mix(hide, mark, max(line_(outer - 0.9, 0.022), panel));
          // Seams where the panels meet, each with a row of stitches
          float seam = max(line_(outer - 0.55, 0.012), line_(vAt.x, 0.0022) * step(way.z, 0.2));
          float stitch = line_(outer - 0.59, 0.004) * step(0.55, fract(vAt.y * 70.0 + vAt.z * 45.0));
          // The back protector shows through as a row of plates down the spine, each with its own seam
          float spine = smoothstep(0.075, 0.06, abs(vAt.x)) * step(way.z, 0.1) * smoothstep(0.9, 0.94, vAt.y);
          seam = max(seam, spine * max(line_(fract(vAt.y * 17.0 + vAt.z * 6.0) - 0.5, 0.07), line_(abs(vAt.x) - 0.062, 0.003)));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 2.2 + 0.012, spine * 0.7);
          diffuseColor.rgb *= (0.72 + creased * 0.56) * (1.0 - seam * 0.8);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.2), stitch * 0.5);
        }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor += (soft_(vAt * 130.0) - 0.5) * 0.3 + (soft_(vAt * 21.0) - 0.5) * 0.22;");
  };
  return material;
}

// A light from the sun's side on a part of the suit: `sun` holds its way in the world and, last, its strength (0: none)
export function lightFromSun(material, sun, name) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.sun = {value: sun};
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSunward;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSunward = mat3(modelMatrix) * normal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec4 sun; varying vec3 vSunward;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += (diffuseColor.rgb * 3.0 + 0.06) * vec3(1.0, 0.52, 0.2) * sun.w * pow(max(0.0, dot(normalize(vSunward), sun.xyz)), 1.5);");
  };
  material.customProgramCacheKey = () => name;

  return material;
}

// `set(boneList)`: each bone {a, b, ra, rb, soft, fold}; `fold` is the end where the leather creases, 0 or 1, or null for none.
// `skin(from, way, lift, out)`: where a ray meets the skin of the last pose, `lift` before it
export function buildSuit(colours, sun) {
  const spots = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3);
  const sides = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3);
  const order = new THREE.BufferAttribute(new Uint32Array(MOST * 6), 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", spots);
  geometry.setAttribute("normal", sides);
  geometry.setIndex(order);
  const mesh = new THREE.Mesh(geometry, lightFromSun(buildLeather(colours), sun, "burnout leather " + colours.hide));
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;

  // The distance of a point to one bone, a rounded cone
  const farFrom = (bone, x, y, z) => {
    const {ax, ay, az, dx, dy, dz, over, long, ra, rb, fold} = bone;
    let u = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) * over;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const px = x - ax - dx * u;
    const py = y - ay - dy * u;
    const pz = z - az - dz * u;
    let far = Math.sqrt(px * px + py * py + pz * pz) - ra - (rb - ra) * u;
    if (fold !== null) {
      const off = (u - fold) * long;
      far -= 0.0075 * Math.sin(off * 135 + px * 40) * Math.exp(-off * off * 190);
    }
    return far;
  };
  // All bones blended: where two come close they run into each other over the length `soft`
  const farOf = (list, x, y, z) => {
    let far = 10;
    for (const bone of list) {
      const own = farFrom(bone, x, y, z);
      const soft = bone.soft;
      const near = soft - Math.abs(far - own);
      far = Math.min(far, own) - (near > 0 ? near * near * 0.25 / soft : 0);
    }
    return far;
  };

  let values = new Float32Array(0);
  let pointOf = new Int32Array(0);
  let posed = [];

  mesh.skin = (from, way, lift, out) => {
    let gone = 0;
    for (let step = 0; step < 80 && gone < 0.6; step += 1) {
      const far = farOf(posed, from.x + way.x * gone, from.y + way.y * gone, from.z + way.z * gone);
      if (far < 0.0006) break;
      gone += Math.max(far * 0.7, 0.0008);
    }
    return out.copy(from).addScaledVector(way, gone - lift);
  };

  mesh.set = (boneList) => {
    // 1. The bones in numbers, and the box they fill
    const list = boneList.map(({a, b, ra, rb = ra, soft = 0.045, fold = null}) => {
      const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
      const square = dx * dx + dy * dy + dz * dz;
      return {ax: a.x, ay: a.y, az: a.z, dx, dy, dz, over: square > 1e-8 ? 1 / square : 0, long: Math.sqrt(square), ra, rb, soft, fold};
    });
    posed = list;
    const low = [9, 9, 9];
    const high = [-9, -9, -9];
    for (const {a, b, ra, rb = ra} of boneList) {
      const wide = Math.max(ra, rb) + 0.05;
      for (const [axis, key] of ["x", "y", "z"].entries()) {
        low[axis] = Math.min(low[axis], a[key] - wide, b[key] - wide);
        high[axis] = Math.max(high[axis], a[key] + wide, b[key] + wide);
      }
    }
    const [nx, ny, nz] = [0, 1, 2].map((axis) => Math.ceil((high[axis] - low[axis]) / CELL / BLOCK) * BLOCK + 1);
    const [row, slab] = [nx, nx * ny];
    const total = slab * nz;
    if (values.length < total) {
      values = new Float32Array(total);
      pointOf = new Int32Array(total);
    }

    // 2. The distance on the grid: block by block, and only the bones near a block count in it
    const half = BLOCK * CELL * Math.sqrt(3) / 2;
    const blockList = [];
    for (let k = 0; k < nz - 1; k += BLOCK) for (let j = 0; j < ny - 1; j += BLOCK) for (let i = 0; i < nx - 1; i += BLOCK) {
      const [x, y, z] = [low[0] + (i + BLOCK / 2) * CELL, low[1] + (j + BLOCK / 2) * CELL, low[2] + (k + BLOCK / 2) * CELL];
      const own = list.map((bone) => farFrom(bone, x, y, z));
      const least = Math.min(...own);
      const near = list.filter((_, number) => own[number] < least + half * 2 + 0.05);
      const middle = farOf(near, x, y, z);
      if (Math.abs(middle) > half + 0.03) {
        for (let c = k; c <= k + BLOCK; c += 1) for (let b = j; b <= j + BLOCK; b += 1) values.fill(middle, c * slab + b * row + i, c * slab + b * row + i + BLOCK + 1);
      } else blockList.push({i, j, k, near});
    }
    for (const {i, j, k, near} of blockList) {
      for (let c = k; c <= k + BLOCK; c += 1) for (let b = j; b <= j + BLOCK; b += 1) for (let a = i; a <= i + BLOCK; a += 1) {
        values[c * slab + b * row + a] = farOf(near, low[0] + a * CELL, low[1] + b * CELL, low[2] + c * CELL);
      }
    }

    // 3. One point in every cell the skin passes through, between the crossings of its edges, then drawn onto the skin
    let points = 0;
    const corner = [0, 1, row, row + 1, slab, slab + 1, slab + row, slab + row + 1];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const STEP = 0.004;
    for (const {i, j, k, near} of blockList) {
      for (let c = k; c < k + BLOCK; c += 1) for (let b = j; b < j + BLOCK; b += 1) for (let a = i; a < i + BLOCK; a += 1) {
        const at = c * slab + b * row + a;
        pointOf[at] = -1;
        let inside = 0;
        for (let n = 0; n < 8; n += 1) if (values[at + corner[n]] < 0) inside += 1;
        if (inside === 0 || inside === 8 || points >= MOST) continue;
        let [x, y, z, count] = [0, 0, 0, 0];
        for (const [one, two] of edges) {
          const [v, w] = [values[at + corner[one]], values[at + corner[two]]];
          if ((v < 0) === (w < 0)) continue;
          const share = v / (v - w);
          x += (one & 1) + ((two & 1) - (one & 1)) * share;
          y += ((one >> 1) & 1) + (((two >> 1) & 1) - ((one >> 1) & 1)) * share;
          z += (one >> 2) + ((two >> 2) - (one >> 2)) * share;
          count += 1;
        }
        x = low[0] + (a + x / count) * CELL;
        y = low[1] + (b + y / count) * CELL;
        z = low[2] + (c + z / count) * CELL;
        // The way out of the skin, from four points round this one
        const one = farOf(near, x + STEP, y - STEP, z - STEP);
        const two = farOf(near, x - STEP, y - STEP, z + STEP);
        const three = farOf(near, x - STEP, y + STEP, z - STEP);
        const four = farOf(near, x + STEP, y + STEP, z + STEP);
        const [gx, gy, gz] = [one - two - three + four, -one - two + three + four, -one + two - three + four];
        const long = Math.hypot(gx, gy, gz) || 1;
        const off = (one + two + three + four) / 4;
        spots.setXYZ(points, x - gx / long * off, y - gy / long * off, z - gz / long * off);
        sides.setXYZ(points, gx / long, gy / long, gz / long);
        pointOf[at] = points;
        points += 1;
      }
    }

    // 4. A face across every edge of the grid that goes through the skin, joining the four cells round that edge
    let count = 0;
    const join = (at, step, one, two) => {
      const inside = values[at] < 0;
      if (inside === (values[at + step] < 0)) return;
      const a = pointOf[at - one - two];
      const b = pointOf[at - two];
      const c = pointOf[at];
      const d = pointOf[at - one];
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      for (const point of inside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) order.array[count++] = point;
    };
    const isCell = new Uint8Array(total);
    for (const {i, j, k} of blockList) {
      for (let c = k; c < k + BLOCK; c += 1) for (let b = j; b < j + BLOCK; b += 1) isCell.fill(1, c * slab + b * row + i, c * slab + b * row + i + BLOCK);
    }
    for (const {i, j, k} of blockList) {
      for (let c = k; c < k + BLOCK; c += 1) for (let b = j; b < j + BLOCK; b += 1) for (let a = i; a < i + BLOCK; a += 1) {
        const at = c * slab + b * row + a;
        const has = (x, y) => isCell[at - x - y] && isCell[at - x] && isCell[at - y];
        if (b && c && has(row, slab)) join(at, 1, row, slab);
        if (a && c && has(slab, 1)) join(at, row, slab, 1);
        if (a && b && has(1, row)) join(at, slab, 1, row);
      }
    }
    for (const attribute of [spots, sides, order]) {
      attribute.clearUpdateRanges();
      attribute.needsUpdate = true;
    }
    spots.addUpdateRange(0, points * 3);
    sides.addUpdateRange(0, points * 3);
    order.addUpdateRange(0, count);
    geometry.setDrawRange(0, count);
  };

  return mesh;
}
