// The lakes of the tipping land in the effect `downhill`: each lies beside the road and pours over its lower edge. The lake tips with the
// land; the water that leaves it falls straight down in the world, in a long sheet that breaks into foam.
import * as THREE from "three";

const PIECES = 16;
const ACROSS = 14;
const LAKES = 4;

export function buildFalls(land, puff) {
  const world = new THREE.Group();                          // in the world: the water in the air and its foam
  const beds = new THREE.Group();                           // in the land: the lakes
  land.add(beds);
  const uniforms = {t: {value: 0}, much: {value: 0}};
  const water = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t, much; varying vec2 at;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float fallen = at.y;
        float streak = soft(vec2(at.x * 26.0, fallen * 3.0 - t * 5.0)) * 0.55 + soft(vec2(at.x * 70.0, fallen * 7.0 - t * 9.0)) * 0.45;
        float foam = smoothstep(0.45, 0.8, streak + fallen * 0.35) + smoothstep(0.09, 0.0, fallen);
        vec3 colour = mix(vec3(0.03, 0.3, 0.5), vec3(0.92, 0.97, 1.0), clamp(foam, 0.0, 1.0));
        float edge = smoothstep(0.0, 0.12 + fallen * 0.2, at.x) * smoothstep(1.0, 0.88 - fallen * 0.2, at.x);
        float torn = 1.0 - smoothstep(0.55, 1.0, fallen) * (1.0 - smoothstep(0.35, 0.7, streak));
        gl_FragColor = vec4(colour, edge * torn * (0.72 + 0.28 * foam) * much);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const lakePaint = new THREE.MeshStandardMaterial({color: 0x3ab0d8, roughness: 0.08, metalness: 0.15, envMapIntensity: 2, emissive: 0x0a3a58});
  const foamPaint = new THREE.SpriteMaterial({map: puff, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0.85});
  const lakes = Array.from({length: LAKES}, () => {
    const lake = new THREE.Group();
    const water_ = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), lakePaint);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 6, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x8a7a68, roughness: 0.95, flatShading: true}));
    water_.receiveShadow = true;
    lake.add(water_, rim);
    beds.add(lake);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PIECES * ACROSS * 3), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(PIECES * ACROSS * 2), 2));
    const index = [];
    for (let row = 0; row < PIECES - 1; row += 1) for (let n = 0; n < ACROSS - 1; n += 1) {
      const a = row * ACROSS + n;
      index.push(a, a + 1, a + ACROSS, a + 1, a + ACROSS + 1, a + ACROSS);
    }
    geometry.setIndex(index);
    const sheet = new THREE.Mesh(geometry, water);
    sheet.frustumCulled = false;
    world.add(sheet);
    const foam = Array.from({length: 26}, () => {
      const one = new THREE.Sprite(foamPaint);
      world.add(one);
      return one;
    });
    return {lake, sheet, foam};
  });
  const lip = new THREE.Vector3();
  const downhill = new THREE.Vector3();
  const across = new THREE.Vector3();

  // `much`: 0 to 1; call after the land has been tipped
  world.show = (course, t, s, much) => {
    world.visible = beds.visible = much > 0.01;
    if (!world.visible) return;
    uniforms.t.value = t;
    uniforms.much.value = much;
    const first = Math.floor((s - 20) / 34);
    lakes.forEach((own, place) => {
      const cell = first + place;
      const side = cell % 2 ? 1 : -1;
      const at = cell * 34 + 12;
      const off = side * (13 + (cell % 3) * 3);
      const wide = 6 + (cell % 3);
      const road = course.read(at);
      course.spot(at, off, 0.9, own.lake.position);
      own.lake.rotation.set(0, -road.heading, 0);
      own.lake.scale.set(wide * much, 1, wide * 1.4 * much);
      // the lip is the lake's lower edge: the one further down the road
      lip.copy(own.lake.position).addScaledVector(road.ahead, wide * 1.35 * much).applyMatrix4(land.matrixWorld);
      downhill.copy(road.ahead).transformDirection(land.matrixWorld);
      across.copy(road.side).transformDirection(land.matrixWorld);
      const spots = own.sheet.geometry.attributes.position;
      const uvs = own.sheet.geometry.attributes.uv;
      for (let row = 0; row < PIECES; row += 1) for (let n = 0; n < ACROSS; n += 1) {
        const u = n / (ACROSS - 1);
        const v = row / (PIECES - 1);
        const air = v * 2.0;                                 // seconds in the air
        const spread = (u - 0.5) * wide * 1.5 * (1 + v * 0.35);
        const x = lip.x + across.x * spread + downhill.x * air * 4 + Math.sin(t * 6 + n + row * 0.7) * 0.25 * v;
        const y = lip.y + across.y * spread + Math.min(0, downhill.y) * air * 4 - 7.5 * air * air - Math.cos((u - 0.5) * 3) * 0.2;
        const z = lip.z + across.z * spread + downhill.z * air * 4 + Math.sin((u - 0.5) * 9) * 0.5 * v;
        spots.setXYZ(row * ACROSS + n, x, y, z);
        uvs.setXY(row * ACROSS + n, u, v);
      }
      spots.needsUpdate = uvs.needsUpdate = true;
      own.foam.forEach((one, number) => {
        const age = (number / own.foam.length + t * 0.8 + cell * 0.37) % 1;
        const atLip = number % 3 === 0;
        const air = atLip ? age * 0.25 : 0.9 + age * 1.1;
        const spread = (((number * 7) % 13) / 13 - 0.5) * wide * 1.6;
        one.position.set(lip.x + across.x * spread + downhill.x * air * 4, lip.y + across.y * spread + Math.min(0, downhill.y) * air * 4 - 7.5 * air * air + (atLip ? 0.4 : 0), lip.z + across.z * spread + downhill.z * air * 4);
        one.scale.setScalar(much * (atLip ? 1.6 : 2.5 + age * 4) * Math.sin(Math.PI * Math.min(0.98, age * 0.9 + 0.05)));
      });
    });
  };
  world.visible = false;
  return world;
}
