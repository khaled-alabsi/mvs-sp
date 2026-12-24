// The three extreme events of `waterstairs`, each a pure function of its own age:
// `fallup` all water leaves the treads and falls, each flight its own way, meets in one great turning ball and runs back;
// `fan` the flights fold, turn round one pillar and open again as a shell of thousands of treads, a flower of water;
// `melt` the stone runs down, the water stands up, and the palace is one liquid form with a rainbow edge.
import * as THREE from "three";
import {NOISE, SKY} from "./waterstairs-glsl.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

// A great body of water that shows the palace upside down in itself. `uShape` 0 a ball, 1 a fluted twisted pillar, 2 a knot of waves
export function buildLiquid(shared) {
  const uniforms = {...shared, uCube: {value: null}, uShape: {value: 0}, uWobble: {value: 0.1}, uRainbow: {value: 0}, uSpin: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms,
    vertexShader: `uniform float uTime, uShape, uWobble, uSpin, uBass; varying vec3 vWorld, vDir; ${NOISE}
      vec3 form(vec3 d) {
        float turn = atan(d.z, d.x), up = d.y;
        float wave = noise3(d * 2.2 + vec3(0.0, uTime * 0.9, 0.0)) - 0.5;
        float fine = (noise3(d * 3.5 - vec3(uTime * 1.6, 0.0, 0.0)) - 0.5) * (1.0 - clamp(uShape, 0.0, 1.0));
        float ball = 1.0 + uWobble * (wave * 1.3 + fine * 0.5) + uBass * 0.06 * sin(up * 13.0 - uTime * 7.0);
        vec3 one = d * ball;
        if (uShape <= 0.0) return one;
        // a pillar that twists up in three lobes, with steps that stand out of it like a stair
        float a = turn + up * 3.6 + uSpin;
        float lobes = 1.0 + 0.3 * sin(a * 3.0);
        float steps = 0.07 + 0.07 * sin(up * 17.0 + turn * 3.0);
        float waist = 0.46 + 0.34 * abs(sin(up * 3.3 + uTime * 0.5)) + 0.22 * pow(abs(up), 6.0);
        float ring = sqrt(max(0.0, 1.0 - pow(abs(up), 10.0)));
        vec3 pillar = vec3(cos(turn) * ring * (waist * lobes + steps), up * 2.05, sin(turn) * ring * (waist * lobes + steps)) * (1.0 + uWobble * wave * 0.6);
        return mix(one, pillar, clamp(uShape, 0.0, 1.0));
      }
      void main() {
        vec3 d = normalize(position);
        vec3 side = normalize(cross(d, vec3(0.01, 1.0, 0.02))), other = cross(d, side);
        vec3 p = form(d);
        vec3 a = form(normalize(d + side * 0.012)), b = form(normalize(d + other * 0.012));
        vec3 n = normalize(cross(a - p, b - p));
        vDir = normalize(mat3(modelMatrix) * n);
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform samplerCube uCube; uniform float uRainbow; varying vec3 vWorld, vDir; ${NOISE} ${SKY}
      void main() {
        vec3 n = normalize(vDir), v = normalize(cameraPosition - vWorld);
        float facing = clamp(dot(n, v), 0.0, 1.0);
        vec3 inside = refract(-v, n, 0.78);
        // the far wall of a ball of water throws the light over and bends it wide: the whole palace stands on its head in it
        vec3 through = normalize(-v + vec3(-n.x, -n.y, -n.z * 0.15) * 1.7 + v * 0.3 * facing + (inside + v) * 0.3);
        vec3 seen;
        seen.r = textureCube(uCube, through + n * 0.02).r; seen.g = textureCube(uCube, through).g; seen.b = textureCube(uCube, through - n * 0.025).b;
        seen *= vec3(0.62, 1.0, 0.95);
        float fresnel = 0.03 + 0.97 * pow(1.0 - facing, 4.0);
        vec3 mirrored = reflect(-v, n);
        vec3 colour = mix(seen * 2.8 + uHorizon * 0.08, textureCube(uCube, mirrored).rgb * 1.4, fresnel);
        colour += uSun * (pow(max(dot(mirrored, uSunDir), 0.0), 120.0) * 3.5 + pow(max(dot(mirrored, normalize(vec3(-0.5, 0.6, 0.6))), 0.0), 40.0) * 0.8);
        colour += vec3(0.5, 1.0, 0.9) * caustic(vWorld.xy * 1.3 + vWorld.z * 0.7, uTime * 1.3) * 0.035 * facing;
        float edge = pow(1.0 - facing, 2.2);
        colour += oilColour(edge * 1.2 + vWorld.y * 0.09 - uTime * 0.17) * edge * uRainbow * (0.45 + 1.3 * uBass);
        colour += vec3(0.6, 1.0, 0.92) * edge * 0.25;
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const liquid = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 64), material);
  liquid.frustumCulled = false;
  liquid.visible = false;
  liquid.uniforms = uniforms;
  return liquid;
}

const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
const basis = new THREE.Matrix4(), axisX = new THREE.Vector3(), axisY = new THREE.Vector3(), axisZ = new THREE.Vector3();

// ---- fallup ----

const FALL_WAYS = [[0, -1, 0], [0, 1, 0], [-1, 0.1, 0], [1, 0.1, 0]];

// `treadList`: [{matrix, flight, seed}] of the hall as it stands; `centre` where the ball forms. `water.add` draws them
export function drawFallup(water, treadList, age, length, centre, spin) {
  const gather = smooth(2.3, 4.9, age) * (1 - smooth(length - 3.2, length - 1.1, age));
  const leave = smooth(0, 2.4, age) * (1 - smooth(length - 1.8, length - 0.1, age));
  const loose = smooth(0, 0.8, age) * (1 - smooth(length - 1.2, length - 0.2, age));
  const out = new THREE.Vector3(), rest = new THREE.Vector3(), target = new THREE.Vector3(), scale = new THREE.Vector3();
  for (const tread of treadList) {
    const way = FALL_WAYS[tread.flight % FALL_WAYS.length];
    tread.matrix.decompose(rest, turn, scale);
    const late = tread.seed * 0.6;
    const fallen = Math.max(0, age - late);
    const reach = Math.min(1.9 * fallen * fallen, 3.2 + tread.seed * 3.5);
    out.set(...way).multiplyScalar(reach * leave);
    position.copy(rest).add(out);
    // to the ball: along a swirl that tightens
    const angle = tread.seed * 40 + spin + age * 1.7;
    const around = mix(7.5, 2.0, smooth(2.3, 5.2, age));
    target.set(Math.cos(angle) * around, Math.sin(tread.seed * 91) * around * 0.75, Math.sin(angle) * around * 0.7).add(centre);
    position.lerp(target, gather);
    const sheet = 1 - loose;
    size.set(mix(0.42 + tread.seed * 0.3, 1, sheet), mix(1.1 + tread.seed * 0.7, 1, sheet), mix(0.7, 1, sheet)).multiplyScalar(1 - smooth(4.2, 5.2, age) * (1 - smooth(length - 3.2, length - 2.2, age)));
    matrix.compose(position, turn, size);
    water.add(matrix, [9, 0, 9, 0], [0, loose * 0.3, 9, 0], [tread.seed, loose * 0.12, loose * 0.45, 0]);
    // the drops that trail each falling sheet
    for (let k = 1; k <= 3; k += 1) {
      if (loose < 0.05) break;
      const behind = out.clone().multiplyScalar(-k * 0.16);
      const jitter = new THREE.Vector3(Math.sin(tread.seed * 71 + k * 2.3), Math.sin(tread.seed * 43 + k * 5.1), Math.sin(tread.seed * 29 + k * 3.7)).multiplyScalar(0.55);
      size.setScalar((0.3 - k * 0.05) * loose * (1 - smooth(3.9, 4.9, age) * (1 - smooth(length - 3, length - 2, age))));
      if (size.x <= 0.01) continue;
      matrix.compose(position.clone().add(behind).add(jitter), turn, size);
      water.add(matrix, [9, 0, 9, 0], [0, 0, 9, 0], [tread.seed + k * 0.13, 0, 1, 0]);
    }
  }
  const grown = smooth(3.3, 5.3, age) * (1 - smooth(length - 3.1, length - 1.6, age));
  return {radius: 4.2 * grown, gather};
}

// ---- fan ----

export const SHELL_ARMS = 9, ARM_TREADS = 56;

// Where the tread `n` of arm `arm` of the shell `layer` stands when the shell is `open` (0 to 1)
function shellPose(layer, arm, n, age, open) {
  const share = n / ARM_TREADS;
  const sense = layer ? -1 : 1;
  const radius = (0.75 + 11.5 * Math.pow(share, 1.5)) * (0.55 + 0.45 * open) * (layer ? 0.82 : 1);
  const angle = (arm / SHELL_ARMS) * Math.PI * 2 + sense * (share * (2.2 + 1.9 * (1 - open)) + age * 0.16) + layer * 0.45;
  position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -15 * Math.pow(1 - share, 1.6) - layer * 3.5 + 1.2 * Math.sin(share * 9 - age * 2.2) * share);
  // a tread lies across its arm, its top turned half to the eye
  const bend = sense * 0.85;
  axisX.set(Math.cos(angle + bend + Math.PI / 2), Math.sin(angle + bend + Math.PI / 2), 0).normalize();
  axisY.set(-Math.cos(angle) * 0.45, -Math.sin(angle) * 0.45, 0.9).normalize();
  axisZ.crossVectors(axisX, axisY).normalize();
  axisY.crossVectors(axisZ, axisX);
  basis.makeBasis(axisX, axisY, axisZ);
  turn.setFromRotationMatrix(basis);
  size.set(0.04 + radius * 0.16, 0.3 + radius * 0.13, 0.05 + radius * 0.06);       // thin enough that each tread is seen as one
}

export function drawFan(water, treadList, age, length, centre, beatShare, beatNumber) {
  const fold = smooth(0, 2.2, age) * (1 - smooth(length - 1.7, length - 0.1, age));
  const open = 0.55 + 0.45 * Math.sin(Math.min(1, (age - 2) / 2.2) * Math.PI / 2) - 0.34 * (0.5 - 0.5 * Math.cos(Math.max(0, age - 5) * 1.6)) * smooth(5, 6, age);
  const grow = smooth(1.3, 3.6, age) * (1 - smooth(length - 2.6, length - 0.9, age));
  const from = new THREE.Vector3(), fromTurn = new THREE.Quaternion(), fromSize = new THREE.Vector3();
  const wave = (beatNumber + beatShare) % 2;                      // the echo runs out along the arms, one run every two beats
  let index = 0;
  for (let layer = 0; layer < 2; layer += 1) {
    for (let arm = 0; arm < SHELL_ARMS; arm += 1) {
      for (let n = 0; n < ARM_TREADS; n += 1, index += 1) {
        const tread = treadList[index % treadList.length];
        const own = index < treadList.length;
        if (!own && grow <= 0.01) continue;
        shellPose(layer, arm, n, age, open);
        position.add(centre);
        let lit = 0;
        for (let k = 0; k < 2; k += 1) lit += Math.exp(-(((n / ARM_TREADS) - (wave + k) * 0.62 + 0.12) ** 2) * 900) * Math.pow(0.6, k);
        const share = own ? fold : grow;
        if (own) {
          tread.matrix.decompose(from, fromTurn, fromSize);
          // round the pillar: the way from the flight to the shell goes about the axis
          const swing = (1 - share) * share * 9;
          position.lerpVectors(from, position.clone(), share);
          position.x += Math.cos(tread.seed * 30 + age * 2) * swing;
          position.y += Math.sin(tread.seed * 30 + age * 2) * swing;
          turn.slerpQuaternions(fromTurn, turn.clone(), share);
          size.lerpVectors(fromSize, size.clone(), share);
        } else size.multiplyScalar(grow);
        matrix.compose(position, turn, size);
        water.add(matrix, [9, 0, 9, 0], [0, 0.35 + 0.3 * Math.sin(n * 0.16 + arm * 0.7), 9, 0], [(index % 97) / 97, lit * share * 2.4, 0, 0]);
      }
    }
  }
}

// ---- melt ----

// Water that stands up into stairs round the liquid form
export function drawRisingStairs(water, age, length, centre, spin) {
  const up = smooth(1.6, 4.4, age) * (1 - smooth(length - 2.8, length - 0.8, age));
  if (up <= 0.001) return;
  const chance = buildRandom(17);
  for (let k = 0; k < 120; k += 1) {
    const seed = chance(), strand = k % 3, n = Math.floor(k / 3);
    const angle = strand * 2.094 + n * 0.3 + spin * 0.55;
    const radius = 5.4 + 0.8 * Math.sin(n * 0.22 + age) + strand * 0.2;
    const own = clamp(up * 1.8 - (n / 40) * 0.8);
    position.set(Math.cos(angle) * radius, mix(-7, -5.4 + n * 0.285, own), Math.sin(angle) * radius * 0.75).add(centre);
    turn.setFromAxisAngle(axisY.set(0, 1, 0), -angle);
    size.set(0.72, 1, 0.82).multiplyScalar(smooth(0, 0.25, own));
    matrix.compose(position, turn, size);
    water.add(matrix, [9, 0, 9, 0], [0, 0.35, 9, 0], [seed, 0.5 * Math.exp(-(((n / 40) - ((age * 1.2) % 1.3)) ** 2) * 200), (1 - own) * 0.7, 0]);
  }
}
