// What only the extreme events of `twoskies` and their traces need: the rocks that let go, the balls of water that mirror a horse,
// the walls of falling water, the little sun inside the ring and the bending of a flat land into a ring and a ball.
import * as THREE from "three";
import {GLSL_NOISE} from "./twoskies-noise.js";
import {SKY_GLSL, rockGeometry, rockMaterial} from "./twoskies-land.js";
import {buildRandom} from "./song.js";

// ---- the bend: a point of the flat land (x, height, z) on the ring of radius `ring.radius`, then on the ball ----
export function bendPoint(ring, x, h, z, out) {
  const {bend, ball, radius, cx, cz} = ring;
  if (bend < 0.001) return out.set(x, h, z);
  const k = bend / radius, a = (x - cx) * k, r = 1 / k - h;
  out.set(cx + r * Math.sin(a), 1 / k - r * Math.cos(a), z);
  if (ball > 0) {
    const lat = (z - cz) / radius, lon = (x - cx) / radius, far = radius - h;
    out.lerp(SPHERE.set(cx + far * Math.cos(lat) * Math.sin(lon), radius - far * Math.cos(lat) * Math.cos(lon), cz + far * Math.sin(lat)), ball);
  }
  return out;
}
const SPHERE = new THREE.Vector3();

// the turn a thing takes that stands at (x, z) on the bent land
export function bendTurn(ring, x, z, out) {
  out.setFromAxisAngle(Z_AXIS, (x - ring.cx) * ring.bend / ring.radius);
  if (ring.ball > 0) out.multiply(TILT.setFromAxisAngle(X_AXIS, -(z - ring.cz) / ring.radius * ring.ball));
  return out;
}
const Z_AXIS = new THREE.Vector3(0, 0, 1), X_AXIS = new THREE.Vector3(1, 0, 0), TILT = new THREE.Quaternion();

// ---- loose rocks, placed one by one each frame ----
export function buildLooseRocks(shared, up, count, seed = 51) {
  const shapes = [0, 1, 2, 3].map((k) => {
    const geometry = rockGeometry(seed + k, {round: 30, high: 20, taper: 0.5}).translate(0, -0.5, 0);
    const place = geometry.attributes.position;
    for (let n = 0; n < place.count; n += 1) {    // rounded and broken below as well
      const y = place.getY(n), pinch = 1 - 0.75 * Math.pow(Math.max(0, -y - 0.1) / 0.4, 2);
      place.setXYZ(n, place.getX(n) * pinch, y + Math.sin(place.getX(n) * 7 + k) * 0.08, place.getZ(n) * pinch);
    }
    geometry.computeVertexNormals();
    return geometry;
  });
  const material = rockMaterial(shared, up);
  const group = new THREE.Group();
  const rocks = Array.from({length: count}, (_, k) => {
    const mesh = new THREE.Mesh(shapes[k % 4], material);
    group.add(mesh);
    return mesh;
  });
  group.rocks = rocks;
  return group;
}

// ---- balls of water, each mirroring what stands about it ----
export function buildWaterBalls(shared, count = 7) {
  const target = new THREE.WebGLCubeRenderTarget(384, {type: THREE.HalfFloatType, generateMipmaps: false});
  const eye = new THREE.CubeCamera(0.3, 5000, target);
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, uMirror: {value: target.texture}, uCentre: {value: new THREE.Vector3()}},
    vertexShader: `${GLSL_NOISE} uniform float uTime; varying vec3 vAt, vNormal_;
      void main() {
        vec3 p = position + normal * (noise(position * 2.2 + uTime * 1.6 + modelMatrix[3].xyz) - 0.5) * 0.16;
        vec4 at = modelMatrix * vec4(p, 1.0); vAt = at.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} uniform samplerCube uMirror; varying vec3 vAt, vNormal_;
      void main() {
        vec3 n = normalize(vNormal_ + (vec3(noise(vAt * 1.7 + uTime), noise(vAt * 1.7 + 9.0 - uTime), noise(vAt * 1.7 + 4.0)) - 0.5) * 0.14);
        vec3 view = normalize(vAt - cameraPosition);
        float facing = clamp(dot(n, -view), 0.0, 1.0);
        vec3 back = textureCube(uMirror, reflect(view, n)).rgb;
        vec3 through = textureCube(uMirror, refract(view, n, 0.8)).rgb;
        float f = 0.08 + 0.7 * pow(1.0 - facing, 3.0);
        vec3 colour = mix(through * vec3(0.72, 0.92, 0.95), back, f);
        colour *= 0.55 + 0.45 * smoothstep(0.0, 0.5, facing);
        colour += uSunCol * pow(max(dot(reflect(view, n), normalize(uSunDir)), 0.0), 90.0) * 2.2;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const sphere = new THREE.SphereGeometry(1, 48, 32);
  const group = new THREE.Group();
  const balls = Array.from({length: count}, () => {
    const mesh = new THREE.Mesh(sphere, material);
    group.add(mesh);
    return mesh;
  });
  group.balls = balls;
  group.mirror = (renderer, scene, at) => {
    group.visible = false;
    eye.position.copy(at);
    eye.update(renderer, scene);
    group.visible = true;
  };
  return group;
}

// ---- walls of water that pour from one land into the other; one unit high, scaled to the gap ----
export function buildWaterWalls(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, uShare: {value: 1}}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} uniform float uTime; varying vec3 vAt; varying vec2 vUv;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        at.z += (noise(vec3(at.x * 0.3, at.y * 0.12 + uTime * 3.0, 1.0)) - 0.5) * 6.0;
        // the fall spreads where it leaves one land and where it strikes the other
        at.x += (uv.x - 0.5) * pow(abs(uv.y - 0.5) * 2.0, 3.0) * 9.0 + (noise(vec3(at.y * 0.25 + uTime * 6.0, at.z, 3.0)) - 0.5) * 2.5;
        vUv = uv; vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} uniform float uShare; varying vec3 vAt; varying vec2 vUv;
      void main() {
        float fall = fbm(vec3(vAt.x * 0.9, vAt.y * 0.16 + uTime * 5.0, 2.0)), thin = fbm(vec3(vAt.x * 3.2, vAt.y * 0.5 + uTime * 9.0, 6.0));
        float foam = smoothstep(0.5, 0.75, thin);
        float ragged = vUv.x + (fall - 0.5) * 0.85 + (thin - 0.5) * 0.3;
        float torn = smoothstep(0.02, 0.4, ragged) * smoothstep(0.98, 0.6, ragged);
        torn *= smoothstep(0.3, 0.55, fbm(vec3(vAt.x * 1.3, vAt.y * 0.07 + uTime * 2.4, 9.0)));    // it parts into strands
        float through = pow(max(dot(normalize(vAt - cameraPosition), normalize(uSunDir)), 0.0), 2.0);
        vec3 colour = vec3(0.015, 0.1, 0.12) * (uSkyCol * 1.5 + 0.35) + vec3(0.05, 0.3, 0.3) * (through + fall * 0.25) + vec3(0.55, 0.66, 0.68) * foam * (uSunCol * 0.45 + uSkyCol);
        gl_FragColor = vec4(hazed(colour, vAt), min(1.0, torn * uShare * (0.6 + fall * 0.4 + foam * 0.5)) * smoothstep(2.0, 12.0, distance(cameraPosition, vAt)));
      }`,
  });
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 48).translate(0, 0.5, 0);
  const group = new THREE.Group();
  const random = buildRandom(61);
  for (let k = 0; k < 14; k += 1) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData = {dx: -90 + k * 15 + random() * 8, z: (k % 2 ? 1 : -1) * (14 + random() * 14), wide: 10 + random() * 14};
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  group.show = (x, gap, share) => {
    group.visible = share > 0.01;
    material.uniforms.uShare.value = share;
    for (const mesh of group.children) {
      mesh.position.set(x + mesh.userData.dx, -1.5, mesh.userData.z);
      mesh.scale.set(mesh.userData.wide, gap + 3, 1);
    }
  };
  return group;
}

// the small sun in the middle of the ring: a ball of moving light with a thin glow
export function buildInnerSun(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: "varying vec3 vAt, vNormal_; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${GLSL_NOISE} uniform float uTime, uKick; varying vec3 vAt, vNormal_;
      void main() {
        float facing = abs(dot(normalize(vNormal_), normalize(cameraPosition - vAt)));
        float boil = fbm(vAt * 0.7 + vec3(0.0, uTime * 0.8, 0.0));
        vec3 colour = mix(vec3(0.9, 0.3, 0.06), vec3(1.25, 0.9, 0.5), smoothstep(0.35, 0.7, boil) * facing);
        gl_FragColor = vec4(colour * (1.0 + uKick * 0.25), 1.0);
      }`,
  });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material));
  return group;
}
