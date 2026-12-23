// The first two places: a crossing at night where cars are only streaks of light, and an old listening room with a record as large as a
// carousel, valves as tall as towers, brass horns and heavy curtains.
import * as THREE from "three";
import {NOISE, ROOM} from "./silk-light.js";
import {buildBent, buildSolid, buildTurned} from "./silk-things.js";

export const CROSSING_FLOOR = -6;
export const ROOM_FLOOR = -6.5;
const STREAKS = 150;
const RECORD = 17;           // its radius
const BANDS = 64;

// `show(now, way)`: `way` is the time the cars have driven, which stands still at every snap
export function buildCrossing(light, random) {
  const group = new THREE.Group();
  // 1. Wet asphalt that holds long smears of the lamps, with the stripes of the crossing
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {...light, way: {value: 0}},
    vertexShader: "varying vec3 vPlace; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float way; varying vec3 vPlace;
      ${NOISE}
      ${ROOM}
      void main() {
        vec3 look = normalize(cameraPosition - vPlace);
        float wet = smoothstep(0.35, 0.65, cloud(vPlace.xz * 0.11));
        vec3 normal = normalize(vec3((soft(vPlace.xz * 2.3) - 0.5) * 0.12 * (1.0 - wet), 1.0, (soft(vPlace.xz * 2.3 + 9.0) - 0.5) * 0.12 * (1.0 - wet)));
        float stripe = step(0.5, fract(vPlace.x / 3.4)) * step(abs(vPlace.z), 7.0) * step(abs(vPlace.x), 22.0);
        vec3 base = mix(vec3(0.014, 0.012, 0.02), vec3(0.16, 0.13, 0.12), stripe * (0.55 + 0.45 * cloud(vPlace.xz * 1.7)));
        vec3 colour = base * (skyColour * 4.0 + keyColour * 0.3);
        vec3 back = reflect(-look, normal);
        float shine = pow(1.0 - max(look.y, 0.0), 3.0) * 0.9 + 0.08;
        // The lamps far off, drawn out towards the eye by the wet ground
        float round_ = atan(back.x, back.z);
        float column = floor(round_ * 38.0);
        float lamp = step(0.66, chance(vec2(column, 1.0))) * smoothstep(0.5, 0.0, abs(fract(round_ * 38.0) - 0.5)) * smoothstep(0.5, 0.02, back.y);
        vec3 tint = chance(vec2(column, 3.0)) < 0.55 ? vec3(1.0, 0.45, 0.12) : chance(vec2(column, 4.0)) < 0.5 ? vec3(1.0, 0.1, 0.2) : vec3(0.15, 0.4, 0.8);
        colour += (roomSeen(back, 2.0) * 0.5 + tint * lamp * 0.55 * (0.5 + 0.5 * soft(vPlace.xz * vec2(0.5, 2.4)))) * shine * (0.25 + wet * 0.75);
        gl_FragColor = vec4(fogged(colour, distance(cameraPosition, vPlace)), 1.0);
      }`,
  }));
  ground.position.y = CROSSING_FLOOR;
  group.add(ground);

  // 2. The streaks: long exposures of head and tail lamps, in lanes behind and before the silks
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.copy(new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0));
  geometry.instanceCount = STREAKS;
  const spot = new Float32Array(STREAKS * 4);
  const tint = new Float32Array(STREAKS * 3);
  const colour = new THREE.Color();
  for (let index = 0; index < STREAKS; index += 1) {
    const lane = Math.floor(random() * 6);
    const z = [-11, -15, -21, -29, -40, -54][lane] + (random() - 0.5) * 1.6;
    const height = CROSSING_FLOOR + 0.55 + (index % 7 === 0 ? 2 + random() * 2.5 : random() * 0.9);
    spot.set([random() * 170, height, z, 6 + random() * 22], index * 4);
    colour.set(lane % 2 ? [0xff1830, 0xff4a20, 0xd01048][index % 3] : [0xffd9a0, 0xffb050, 0xbfd8ff][index % 3]);
    tint.set([colour.r, colour.g, colour.b], index * 3);
  }
  geometry.setAttribute("spot", new THREE.InstancedBufferAttribute(spot, 4));
  geometry.setAttribute("tint", new THREE.InstancedBufferAttribute(tint, 3));
  const uniforms = {way: {value: 0}};
  const streaks = [1, -1].map((half) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: {...uniforms, mirrored: {value: half}, floorAt: {value: CROSSING_FLOOR}},
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 spot; attribute vec3 tint; uniform float way, mirrored, floorAt; varying vec3 vTint; varying vec2 vAt;
        void main() {
          float side = mod(floor(spot.z), 2.0) < 0.5 ? 1.0 : -1.0;
          float x = side * (mod(spot.x + way * (13.0 + mod(spot.w * 7.0, 9.0)), 170.0) - 85.0);
          vec3 place = vec3(x + side * position.x * spot.w, spot.y + position.y * 0.42, spot.z);
          if (mirrored < 0.0) place.y = 2.0 * floorAt - place.y;
          vTint = tint * (mirrored < 0.0 ? 0.16 : 1.0); vAt = vec2(-position.x, position.y * 2.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
        }`,
      fragmentShader: `varying vec3 vTint; varying vec2 vAt;
        void main() {
          float across = max(1.0 - abs(vAt.y), 0.0);
          float along = pow(max(1.0 - vAt.x, 0.0), 1.4) * smoothstep(0.0, 0.03, vAt.x);
          gl_FragColor = vec4(vTint * (pow(across, 2.0) * 0.55 + pow(across, 9.0) * 1.5) * along * 1.5, 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    return mesh;
  });
  group.add(...streaks);

  // 3. Street lamps far back: slim curved posts with a warm globe
  const iron = buildSolid(light, {colour: 0x17141c, gloss: 0.5, mirror: 0.2});
  const globe = new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.9, 0.8)});
  for (let number = 0; number < 9; number += 1) {
    const x = (number - 4) * 17 + (random() - 0.5) * 6;
    const z = -34 - (number % 3) * 9;
    const post = buildBent(iron, [[x, CROSSING_FLOOR, z], [x, 4, z], [x + 0.8, 6.4, z], [x + 2.2, 6.6, z]], 0.16, {along: 24, around: 8});
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), globe);
    lamp.position.set(x + 2.4, 6.3, z);
    group.add(post, lamp);
  }
  group.show = (now, way) => { uniforms.way.value = way; };

  return group;
}

const paintLabel = () => {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 1024});
  const pen = canvas.getContext("2d");
  const ground = pen.createRadialGradient(512, 512, 60, 512, 512, 512);
  ground.addColorStop(0, "#c98a3a");
  ground.addColorStop(0.7, "#8a1f34");
  ground.addColorStop(1, "#4a0f22");
  pen.fillStyle = ground;
  pen.fillRect(0, 0, 1024, 1024);
  pen.strokeStyle = "#e8c478";
  for (const [wide, radius] of [[9, 488], [3, 462], [3, 190]]) {
    pen.lineWidth = wide;
    pen.beginPath();
    pen.arc(512, 512, radius, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.fillStyle = "#f6dfb0";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "600 150px Didot, Georgia, serif";
  pen.fillText("PJ ABSI", 512, 300);
  pen.font = "italic 76px Didot, Georgia, serif";
  pen.fillText("Say It Slowly", 512, 730);
  pen.fillStyle = "#1a0a0e";
  pen.beginPath();
  pen.arc(512, 512, 34, 0, Math.PI * 2);
  pen.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

// The record: its grooves stand up as waves of black glass with light in them, each ring by its own band
function buildRecord(light) {
  const group = new THREE.Group();
  const uniforms = {bands: {value: new Float32Array(BANDS)}, turn: {value: 0}, rise: {value: 1}, beat: {value: 0}};
  const geometry = new THREE.RingGeometry(RECORD * 0.3, RECORD, 420, 150).rotateX(-Math.PI / 2);
  const disc = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: {...light, ...uniforms},
    vertexShader: `uniform float bands[${BANDS}]; uniform float turn, rise, beat; varying vec3 vPlace; varying float vHigh, vOut, vTurn, vBand;
      float bandAt(float share) {
        float at = clamp(share, 0.0, 1.0) * ${BANDS - 1}.0;
        int i = int(min(floor(at), ${BANDS - 2}.0));
        return mix(bands[i], bands[i + 1], at - float(i));
      }
      void main() {
        float out_ = length(position.xz) / ${RECORD}.0;
        float round_ = atan(position.z, position.x) + turn;
        float share = (out_ - 0.3) / 0.7;
        float level = 0.2 + pow(bandAt(share), 1.2);
        float wave = pow(0.5 + 0.5 * sin(out_ * 104.0 + sin(round_ * 7.0 + out_ * 9.0) * 1.3), 4.0);
        float high = level * wave * (0.7 + 0.3 * sin(round_ * 9.0 - out_ * 23.0)) * 1.0 * rise * smoothstep(1.0, 0.95, out_) * smoothstep(0.3, 0.36, out_);
        vec3 place = position + vec3(0.0, high, 0.0);
        vec4 world = modelMatrix * vec4(place, 1.0);
        vPlace = world.xyz; vHigh = high; vOut = out_; vTurn = round_; vBand = level;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float beat; varying vec3 vPlace; varying float vHigh, vOut, vTurn, vBand;
      ${NOISE}
      ${ROOM}
      void main() {
        vec3 normal = normalize(cross(dFdx(vPlace), dFdy(vPlace)));
        vec3 look = normalize(cameraPosition - vPlace);
        if (dot(normal, look) < 0.0) normal = -normal;
        vec3 out_ = normalize(vec3(cos(vTurn), 0.0, sin(vTurn)));
        float fine = vOut * 620.0;
        float near = 1.0 - smoothstep(0.6, 2.0, fwidth(fine));
        normal = normalize(normal + out_ * cos(fine) * 0.16 * near);
        vec3 colour = vec3(0.004, 0.003, 0.005);
        colour += roomSeen(reflect(-look, normal), 0.18) * (0.035 + 0.22 * pow(1.0 - max(dot(normal, look), 0.0), 4.0));
        // The two wedges of sheen a record shows
        vec3 tangent = normalize(vec3(-sin(vTurn), 0.0, cos(vTurn)));
        vec3 half_ = normalize(keyDir + look);
        colour += keyColour * pow(sqrt(max(1.0 - pow(dot(tangent, half_), 2.0), 0.0)), 60.0) * 0.12 * (0.6 + 0.4 * near * sin(fine * 0.37));
        vec3 glowTint = mix(vec3(1.0, 0.42, 0.06), mix(vec3(1.0, 0.08, 0.24), vec3(0.25, 0.18, 1.0), smoothstep(0.55, 0.95, vOut)), smoothstep(0.3, 0.65, vOut));
        colour += glowTint * (pow(clamp(vHigh / 0.7, 0.0, 1.0), 3.0) * 1.7 + vBand * 0.008) * (1.0 + beat * 0.7);
        // Thin rings of light where the groove's walls turn to the lamp
        colour += keyColour * 0.05 * near * pow(0.5 + 0.5 * sin(fine), 6.0) * pow(abs(dot(normalize(vec2(look.x, look.z)), normalize(vec2(cos(vTurn), sin(vTurn))))), 4.0);
        colour *= 1.0 - 0.5 * step(abs(fract(vOut * 9.0) - 0.5), 0.02);
        gl_FragColor = vec4(fogged(colour, distance(cameraPosition, vPlace)), 1.0);
      }`,
  }));
  const label = new THREE.Mesh(new THREE.CircleGeometry(RECORD * 0.305, 96), new THREE.MeshBasicMaterial({map: paintLabel(), color: 0x9a8a80}));
  label.rotation.x = -Math.PI / 2;
  label.position.y = 0.05;
  const rimEdge = new THREE.Mesh(new THREE.TorusGeometry(RECORD, 0.22, 10, 200), buildSolid(light, {colour: 0xc08a3a, gloss: 1, sharp: 60, mirror: 0.5}));
  rimEdge.rotation.x = Math.PI / 2;
  const spindle = buildTurned(rimEdge.material, [[0.5, 0], [0.45, 0.5], [0.22, 0.7], [0.18, 1.1], [0.01, 1.25]], {around: 24, smooth: 20});
  group.add(disc, label, rimEdge, spindle);
  group.show = (song, at, turn, beat, rise) => {
    for (let band = 0; band < BANDS; band += 1) uniforms.bands.value[band] = song.bandAt(at, band / (BANDS - 1));
    uniforms.turn.value = turn;
    uniforms.beat.value = beat;
    uniforms.rise.value = rise;
    label.rotation.z = -turn;
  };

  return group;
}

// A valve of an old amplifier: a clear glass bulb, a hot wire and grey plates inside, a brass foot
function buildValve(light) {
  const group = new THREE.Group();
  const brass = buildSolid(light, {colour: 0x9a6a2a, gloss: 0.9, sharp: 50, mirror: 0.45, grain: 2, scale: 1.4});
  const plate = buildSolid(light, {colour: 0x35302e, gloss: 0.4, mirror: 0.2, glow: 0x2a0c02, grain: 2, scale: 3, side: THREE.DoubleSide});
  group.add(buildTurned(brass, [[0.01, 0], [1.7, 0], [1.75, 0.3], [1.5, 0.45], [1.55, 1.7], [1.7, 1.85], [1.4, 2], [0.01, 2]], {around: 40, smooth: 40}));
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 3.4, 28, 1, true), plate);
  sleeve.position.y = 4.4;
  group.add(sleeve);
  for (const high of [2.6, 6.3]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.1, 28), brass);
    disc.position.y = high;
    group.add(disc);
  }
  const hot = new THREE.MeshBasicMaterial({color: new THREE.Color(4, 1.5, 0.35)});
  for (let number = 0; number < 3; number += 1) {
    const x = (number - 1) * 0.42;
    group.add(buildBent(hot, [[x - 0.12, 2, 0.82], [x - 0.1, 5.6, 0.84], [x, 6, 0.84], [x + 0.1, 5.6, 0.84], [x + 0.12, 2, 0.82]], 0.035, {along: 30, around: 6}));
  }
  const glass = buildTurned(new THREE.ShaderMaterial({
    uniforms: {...light, heat: {value: 1}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vPlace, vNormal_; varying float vUp; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal); vUp = position.y; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float heat; varying vec3 vPlace, vNormal_; varying float vUp;
      ${ROOM}
      void main() {
        vec3 look = normalize(cameraPosition - vPlace);
        vec3 normal = normalize(vNormal_);
        if (dot(normal, look) < 0.0) normal = -normal;
        float edge = pow(1.0 - clamp(dot(normal, look), 0.0, 1.0), 2.5);
        vec3 colour = roomSeen(reflect(-look, normal), 0.5) * (0.06 + edge * 0.9);
        colour += vec3(1.0, 0.36, 0.08) * heat * (0.1 * exp(-abs(vUp - 3.6) * 0.5) + edge * 0.18 * exp(-abs(vUp - 3.0) * 0.4));
        colour += vec3(0.35, 0.2, 0.9) * heat * edge * smoothstep(5.0, 8.0, vUp) * 0.25;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }), [[1.42, 1.9], [1.62, 2.8], [1.66, 5.6], [1.5, 7], [1.0, 8], [0.35, 8.4], [0.14, 8.9], [0.01, 9]], {around: 48, smooth: 60});
  group.add(glass);
  group.heat = glass.material.uniforms.heat;

  return group;
}

// A heavy curtain: deep folds that hang, lit from the side
function buildCurtain(light, colour, wide, high) {
  const geometry = new THREE.PlaneGeometry(wide, high, 200, 40);
  const spots = geometry.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const x = spots.getX(index);
    const down = 0.5 - spots.getY(index) / high;
    spots.setZ(index, Math.sin(x * 1.05 + Math.sin(x * 0.37) * 2.6) * (0.8 + down * 1.3) + Math.sin(x * 2.9 + down * 3) * 0.2);
  }
  geometry.computeVertexNormals();
  // Velvet: dark where one looks into it, bright on the flanks of the folds, warm from the floor's candles and lost in the dark above
  return new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: {...light, colour: {value: new THREE.Color(colour)}, high: {value: high}}, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vPlace, vNormal_, vOwn; void main() { vOwn = position; vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * world; }`,
    fragmentShader: `uniform vec3 colour; uniform float high; varying vec3 vPlace, vNormal_, vOwn;
      ${NOISE}
      ${ROOM}
      void main() {
        vec3 look = normalize(cameraPosition - vPlace);
        vec3 normal = normalize(vNormal_) * (gl_FrontFacing ? 1.0 : -1.0);
        float facing = clamp(dot(normal, look), 0.0, 1.0);
        float up = clamp(vOwn.y / high + 0.5, 0.0, 1.0);
        float nap = 0.7 + 0.6 * cloud(vOwn.xy * vec2(1.7, 0.25));
        vec3 lit = colour * (0.08 + 1.5 * pow(1.0 - facing, 2.0)) * (keyColour * 0.35 + rimColour * 0.2 + skyColour * 4.0) * nap;
        lit += colour * vec3(1.0, 0.55, 0.2) * exp(-up * 4.0) * (0.3 + facing) * 1.4;
        lit *= 0.25 + 0.75 * smoothstep(0.95, 0.15, up);
        gl_FragColor = vec4(fogged(lit, distance(cameraPosition, vPlace)), 1.0);
      }`,
  }));
}

// `show(song, at, beat, glow, rise)`: `at` is the moment the record and the valves are seen at
export function buildRoom(light, random) {
  const group = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), buildSolid(light, {colour: 0x3a1c10, gloss: 0.05, sharp: 60, mirror: 0.015, grain: 1, scale: 0.6}));
  floor.position.y = ROOM_FLOOR - 0.6;
  const record = buildRecord(light);
  record.position.y = ROOM_FLOOR;
  group.add(floor, record);

  const valveList = [[-25, -12, 1.7], [-18.5, -21, 2.2], [24, -13, 1.8], [18, -23, 1.45], [31, -5, 1.2], [-32, -2, 1.1]].map(([x, z, size]) => {
    const valve = buildValve(light);
    valve.position.set(x, ROOM_FLOOR - 0.6, z);
    valve.scale.setScalar(size);
    valve.rotation.y = -Math.atan2(x, 30);
    group.add(valve);
    return valve;
  });

  // Brass horns that open towards the middle
  const brass = buildSolid(light, {colour: 0x8a5a1c, gloss: 1, sharp: 45, mirror: 0.7, side: THREE.DoubleSide, grain: 2, scale: 0.8, deep: 8.9});
  const mouth = buildSolid(light, {colour: 0x3a1a0a, gloss: 0.3, mirror: 0.15, side: THREE.DoubleSide});
  for (const [x, y, z, size] of [[-10, -1, -25, 1.25], [11, 1, -27, 1.45], [1, -3, -31, 1]]) {
    const horn = new THREE.Group();
    const bell = buildTurned(brass, [[0.35, 0], [0.55, 2.4], [0.95, 4.6], [1.6, 6.4], [2.6, 7.8], [3.9, 8.7], [4.6, 8.9]], {around: 56, smooth: 50});
    const lip = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.2, 10, 80), brass);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 8.9;
    // Collars on the neck, as a horn is put together
    for (const [high, wide] of [[1.2, 0.46], [3.4, 0.72], [5.4, 1.2]]) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(wide, 0.13, 8, 48), brass);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = high;
      horn.add(collar);
    }
    const inside = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2), mouth);
    inside.position.y = 3;
    horn.add(bell, lip, inside);
    horn.scale.setScalar(size);
    horn.position.set(x, y, z);
    horn.rotation.set(1.2, x > 5 ? -1.0 : x < -5 ? 1.0 : 0.6, 0, "YXZ");
    const stem = buildBent(brass, [[x, y, z], [x * 1.02, y - 3, z - 2.5], [x * 1.05, ROOM_FLOOR - 0.6, z - 3]], 0.45, {along: 30, around: 14});
    group.add(horn, stem);
  }
  for (const [x, z, turn, colour] of [[-50, -15, 1.0, 0x3a0c38], [50, -15, -1.0, 0x3a0c38], [-34, -30, 0.5, 0x5a0a20],[34, -30, -0.5, 0x5a0a20], [-12, -42, 0.05, 0x2a1048], [13, -43, -0.05, 0x3a0c38]]) {
    const curtain = buildCurtain(light, colour, 26, 48);
    curtain.position.set(x, ROOM_FLOOR + 22, z);
    curtain.rotation.y = turn;
    group.add(curtain);
  }
  // On the second visit a metronome stands on the record where the cup stood: a wooden tower, its brass arm swinging with the beat
  const metronome = new THREE.Group();
  const wood = buildSolid(light, {colour: 0x5a2410, gloss: 0.7, sharp: 70, mirror: 0.3, grain: 1, scale: 1.2});
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.7, 5.4, 4).rotateY(Math.PI / 4).translate(0, 2.7, 0), wood);
  const arm = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 10).translate(0, 2.6, 0), brass);
  const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 0.7, 4).rotateY(Math.PI / 4), brass);
  weight.position.y = 3.7;
  arm.add(rod, weight);
  arm.position.set(0, 0.9, 1.3);
  metronome.add(tower, arm);
  metronome.position.set(8.5, ROOM_FLOOR + 0.1, 5.5);
  metronome.rotation.y = -0.25;
  group.add(metronome);

  // `isBare`: only the record and its floor stay, when the walls of the room are gone. `beats`: beats since the song began, on a second visit
  group.show = (song, at, beat, glow, rise, isBare = false, beats = null) => {
    for (const part of group.children) part.visible = !isBare || part === record || part === floor;
    metronome.visible = beats !== null;
    if (beats !== null) arm.rotation.z = 0.55 * Math.cos(beats * Math.PI);        // it stands at a side on each beat
    record.show(song, at, at * 0.55, beat, rise);
    // On the second visit the valves have nearly cooled
    valveList.forEach((valve, number) => { valve.heat.value = (0.55 + glow * 0.6 + song.bandAt(at, (number + 0.5) / valveList.length) * 1.3) * (beats === null ? 1 : 0.22); });
  };

  return group;
}
