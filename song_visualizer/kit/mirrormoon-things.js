// The loose things of the effect `mirrormoon`: the splinters, the large ones with a small moon in each, the moon that comes down,
// the white moth, the lost spoon.
import * as THREE from "three";
import {COMMON_GLSL, TAU} from "./mirrormoon-common.js";
import {buildRandom} from "./song.js";

// ---- the splinters ----
// They burst and hang in slow time, the eye rises through them, then they stream together into a new moon of facets.
// `uAge`: seconds since the burst; `uBall`: where the new moon hangs and how large it is
export function buildSplinters(shared, count, large) {
  const random = buildRandom(71);
  const start = new Float32Array(count * 3), way = new Float32Array(count * 3), seed = new Float32Array(count * 4), big = new Float32Array(count);
  const golden = Math.PI * (3 - Math.sqrt(5));
  // the order of the places on the new moon is mixed, so large and small pieces lie all over it
  const place = Array.from({length: count}, (_, k) => [random(), k]).sort((one, two) => one[0] - two[0]).map(([, k]) => k);
  for (let k = 0; k < count; k += 1) {
    if (k < large) {
      // the large ones in loose rows, deeper and higher, round the lane the eye takes
      const side = k % 2 ? 1 : -1;
      start.set([side * (2.5 + random() * 15), 3 + random() * 24, 3 - (k / large) * 40 + random() * 3], k * 3);
      big[k] = 1;
    } else {
      const angle = random() * TAU, far = Math.sqrt(random()) * 62;
      start.set([Math.cos(angle) * far, 0.5 + random() * 24, Math.sin(angle) * far - 30], k * 3);
    }
    const n = place[k];
    const high = 1 - 2 * (n + 0.5) / count, round = Math.sqrt(1 - high * high);
    way.set([Math.cos(n * golden) * round, high, Math.sin(n * golden) * round], k * 3);
    seed.set([random(), random(), random(), random()], k * 4);
  }
  // a broken piece of glass: a broad body with uneven straight breaks, one corner drawn out sharp; each piece bends it its own way
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, -1.0, 0.45, 0, -0.15, 1.05, 0, 0.85, 0.7, 0, 1.0, -0.35, 0, 0.35, -1.4, 0, -0.65, -0.65, 0], 3));
  geometry.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 6, 5, 0, 1, 6]);
  geometry.setAttribute("aStart", new THREE.InstancedBufferAttribute(start, 3));
  geometry.setAttribute("aWay", new THREE.InstancedBufferAttribute(way, 3));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
  geometry.setAttribute("aBig", new THREE.InstancedBufferAttribute(big, 1));
  geometry.instanceCount = count;
  const uniforms = {...shared, uAge: {value: 0}, uBall: {value: new THREE.Vector4(0, 24, -55, 13)}};
  const made = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `${COMMON_GLSL} attribute vec3 aStart, aWay; attribute vec4 aSeed; attribute float aBig; uniform float uAge; uniform vec4 uBall;
      varying vec3 vAt, vNormal_, vPlace; varying vec2 vLocal, vBreak; varying float vSeed, vGather, vBig;
      mat3 about(vec3 a, float t) {
        float c = cos(t), s = sin(t); vec3 b = a * (1.0 - c);
        return mat3(c + b.x * a.x, b.x * a.y + s * a.z, b.x * a.z - s * a.y, b.y * a.x - s * a.z, c + b.y * a.y, b.y * a.z + s * a.x, b.z * a.x + s * a.y, b.z * a.y - s * a.x, c + b.z * a.z);
      }
      void main() {
        float age = max(uAge, 0.0);
        // the blow throws them out, then time slows
        float thrown = 1.0 - exp(-age * 2.6);
        vec3 from = vec3(aStart.x * 0.35, 1.0, aStart.z);
        vec3 loose = mix(from, aStart, thrown) + vec3(0.0, age * (0.25 + 0.5 * aSeed.z), 0.0);
        loose.xz += vec2(sin(age * 0.4 + aSeed.x * 6.0), cos(age * 0.35 + aSeed.y * 6.0)) * 0.5;
        float gather = smoothstep(4.2 + aSeed.x * 1.4, 5.8 + aSeed.x * 1.4, uAge);
        float spin = uBeats * 0.11;
        vec3 face = vec3(aWay.x * cos(spin) + aWay.z * sin(spin), aWay.y, -aWay.x * sin(spin) + aWay.z * cos(spin));
        vec3 at = mix(loose, uBall.xyz + face * uBall.w * (1.0 + uKick * 0.05), gather);
        // on their way they stream round the place of the new moon
        at += cross(vec3(0.0, 1.0, 0.0), at - uBall.xyz) * sin(gather * 3.14159) * 0.8;
        vec3 axis = normalize(aSeed.xyz - 0.5);
        mat3 turning = about(axis, aSeed.x * 2.0 + age * (0.25 + aSeed.w * 0.5) * (aBig > 0.5 ? 1.0 : 2.5));
        // every piece is broken its own way: its corners stand elsewhere, and it lies at its own angle
        vec2 corner_ = position.xy;
        float n_ = float(gl_VertexID);
        if (gl_VertexID > 0) corner_ *= 0.68 + 0.62 * hash1(vec2(n_ * 7.3, aSeed.y * 31.0));
        float rolled = aSeed.z * 6.2831853;
        corner_ = mat2(cos(rolled), sin(rolled), -sin(rolled), cos(rolled)) * corner_;
        vec3 shape_ = vec3(corner_, 0.0);
        // a large one turns round its own length and never stays edge on to the eye for long
        if (aBig > 0.5) {
          vec3 eye = normalize(cameraPosition - loose);
          vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), eye)), high = cross(eye, side);
          float swing = sin(age * (0.7 + aSeed.w * 0.6) + aSeed.y * 6.0) * 0.9;
          float lean = (aSeed.z - 0.5) * 1.4 + sin(age * 0.3 + aSeed.x * 9.0) * 0.4;
          vec3 across = side * cos(swing) + eye * sin(swing), up = high * cos(lean) + across * sin(lean);
          across = across * cos(lean) - high * sin(lean);
          turning = mat3(across, up, normalize(cross(across, up)));
        }
        vec3 side = normalize(cross(face, vec3(0.0, 1.0, 0.0)) + 1e-4), high = cross(side, face);
        vec3 flying = turning * shape_, settled = side * shape_.x + high * shape_.y;
        float size = aBig > 0.5 ? 1.25 + aSeed.w * 1.1 : 0.08 + aSeed.w * aSeed.w * 0.4;
        size *= smoothstep(3.0, 8.0, distance(cameraPosition, loose));
        size = mix(size, uBall.w * 0.062, gather);
        vec3 corner = at + mix(flying, settled, gather) * size;
        vNormal_ = normalize(mix(turning * vec3(0.0, 0.0, 1.0), face, gather) + 1e-4);
        vAt = corner; vLocal = corner_; vBreak = position.xy; vSeed = aSeed.x; vPlace = aWay; vGather = gather; vBig = aBig;
        gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.0);
      }`,
    fragmentShader: `${COMMON_GLSL} varying vec3 vAt, vNormal_, vPlace; varying vec2 vLocal, vBreak; varying float vSeed, vGather, vBig;
      void main() {
        vec3 view = normalize(vAt - cameraPosition), n = normalize(vNormal_);
        if (dot(n, view) > 0.0) n = -n;
        vec3 way = reflect(view, n);
        vec3 colour = envNight(way) * 1.3 + uHor * 0.4 + 0.04;
        // how near the broken edge is: the corners' own triangle runs from the middle to it
        float a = vLocal.x, b = vLocal.y;
        float edge = 1.0 - clamp(length(vBreak) * 0.95, 0.0, 1.0);
        if (vBig > 0.5) {
          // a piece of a mirror: its own sky and dune, and a whole small moon that stands off to one side
          float level = -0.5 + 0.08 * sin(a * 3.0 + vSeed * 19.0) + 0.04 * sin(a * 7.0 + vSeed * 9.0);
          vec3 night = mix(uHor * 1.25, uTop * 1.3, clamp(b * 0.6 + 0.35, 0.0, 1.0)) + envNight(way) * 0.1;
          night += uKey * smoothstep(0.55, 0.85, noise2(vec2(a * 2.0 + vSeed * 30.0, b * 5.0))) * 0.12;
          night = mix(night, uSand * (uHor * 0.35 + uKey * 0.2 * smoothstep(-0.2, 0.3, cos(a * 3.0 + vSeed * 19.0))), smoothstep(0.015, -0.015, b - level));
          float side_ = fract(vSeed * 13.0) * 6.2831853;
          vec2 m = (vLocal - vec2(cos(side_) * 0.26, 0.1 + sin(side_) * 0.2)) / (0.34 + 0.12 * fract(vSeed * 7.0));
          float away = length(m);
          // most are a blade, which nothing takes for an eye; the full ones show only the pale cratered highlands, with no dark middle
          float blade = step(0.3, fract(vSeed * 3.0));
          float tip = fract(vSeed * 17.0) * 6.2831853;
          float shade = smoothstep(-0.04, 0.04, length(m - vec2(cos(tip), sin(tip)) * 0.55) - 0.92);
          float shown = smoothstep(1.0, 0.95, away) * mix(1.0, shade, blade);
          vec3 ground_ = texture2D(uMoonMap, m * 0.16 + vec2(0.74, 0.3)).rgb;
          night += uMoon * exp(-max(away - 1.0, 0.0) * 3.0) * 0.1;
          night = mix(night, uMoon * (ground_ * 1.1 + 0.18) * (1.0 + 0.25 * blade), shown);
          float sheen = pow(clamp(1.0 - abs(fract((a + b * 0.6) * 0.35 + dot(way, vec3(0.7, 0.3, 0.2))) - 0.5) * 2.0, 0.0, 1.0), 6.0);
          colour = night + uKey * sheen * 0.16;
        }
        colour += rainbow(vSeed * 3.0 + a + b) * smoothstep(0.1, 0.0, edge) * 0.35 + uKey * smoothstep(0.035, 0.0, edge) * 0.7;
        colour += uKey * pow(clamp(dot(way, normalize(vec3(-0.4, 0.5, 0.75))), 0.0, 1.0), 40.0) * (1.0 + uHit) * (1.0 - vBig * 0.6);
        // gathered, the facets are the face of one great moon
        if (vGather > 0.0) {
          vec3 w = normalize(vPlace);
          vec3 skin = texture2D(uMoonMap, w.xy * 0.47 + 0.5).rgb * abs(w.z) + texture2D(uMoonMap, w.zy * 0.47 + 0.5).rgb * (1.0 - abs(w.z));
          float facet = hash1(vec2(vSeed * 91.0, floor(uBeats)));
          float lit = clamp(dot(w, normalize(vec3(-0.5, 0.35, 0.8))) * 0.6 + 0.75, 0.3, 1.2);
          vec3 whole = (skin * 1.3 + 0.1) * uMoon * lit * (0.7 + 0.65 * fract(vSeed * 13.0)) + rainbow(vSeed * 5.0) * step(0.965, facet) * (0.25 + uHit * 0.4) + uMoon * step(0.99, facet) * 1.2;
          colour = mix(colour, whole, smoothstep(0.5, 1.0, vGather));
        }
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  made.frustumCulled = false;
  made.uniforms = uniforms;
  return made;
}

// ---- the moon that comes down, with weight: craters that catch the light, seas, a glow in the haze round it ----
export function buildBigMoon(shared) {
  const group = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: "varying vec3 vWay, vNormal_, vAt; void main() { vWay = position; vNormal_ = normalize(mat3(modelMatrix) * position); vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${COMMON_GLSL} varying vec3 vWay, vNormal_, vAt;
      vec3 skin(vec3 w) {
        vec3 a = abs(w); a = pow(a, vec3(4.0)); a /= dot(a, vec3(1.0));
        return texture2D(uMoonMap, w.yz * 0.48 + 0.5).rgb * a.x + texture2D(uMoonMap, w.xz * 0.48 + 0.5).rgb * a.y + texture2D(uMoonMap, w.xy * 0.48 + 0.5).rgb * a.z;
      }
      void main() {
        vec3 w = normalize(vWay), n = normalize(vNormal_);
        vec3 base = skin(w);
        vec3 light = normalize(vec3(-0.6, 0.45, 0.65));
        float lit = clamp(dot(n, light) * 0.7 + 0.55, 0.12, 1.3);
        vec3 view = normalize(cameraPosition - vAt);
        float rim = pow(clamp(1.0 - dot(n, view), 0.0, 1.0), 3.0);
        vec3 colour = (base * 0.75 + base * base * 0.8) * uMoon * lit + uHor * rim * 0.6 + uWarm * base * clamp(-n.y, 0.0, 1.0) * 0.3;
        gl_FragColor = vec4(colour * (1.0 + uHit * 0.1), 1.0);
      }`,
  }));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); seen.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * seen; }",
    fragmentShader: `${COMMON_GLSL} varying vec2 vUv;
      void main() {
        float far = length(vUv - 0.5) * 4.0;
        float round_ = smoothstep(2.0, 1.0, far) * smoothstep(0.85, 1.05, far);
        gl_FragColor = vec4(uMoon * round_ * (0.14 + uKick * 0.12), 1.0);
      }`,
  }));
  group.add(ball, glow);
  group.ball = ball;
  return group;
}

// ---- guests ----

function paintWing() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext("2d");
  const random = buildRandom(33);
  const soft = pen.createRadialGradient(20, 128, 10, 60, 128, 230);
  soft.addColorStop(0, "#d8d0c0");
  soft.addColorStop(0.45, "#fffaf0");
  soft.addColorStop(1, "#d4dcf0");
  pen.fillStyle = soft;
  pen.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 17; k += 1) {
    pen.strokeStyle = "rgba(150,135,120,0.45)";
    pen.lineWidth = 1.6;
    pen.beginPath();
    pen.moveTo(4, 128);
    const to = -1.4 + k * 0.175;
    pen.quadraticCurveTo(110, 128 + Math.sin(to) * 40, 250 * Math.cos(to * 0.5), 128 + Math.sin(to) * 190);
    pen.stroke();
  }
  for (let k = 0; k < 2600; k += 1) {
    pen.fillStyle = random() < 0.5 ? "rgba(255,255,255,0.5)" : "rgba(150,140,150,0.22)";
    pen.fillRect(random() * 256, random() * 256, 2, 2);
  }
  for (const [x, y, r] of [[160, 100, 13], [150, 170, 9]]) {
    pen.fillStyle = "rgba(90,70,110,0.55)";
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// a white moth: two pairs of wings that beat, a furry body, feathered feelers. Its head is towards +z
function buildMoth() {
  const moth = new THREE.Group();
  const map = paintWing();
  const wingMaterial = new THREE.MeshBasicMaterial({map, color: 0xd8dcee, side: THREE.DoubleSide, transparent: true, opacity: 0.96});
  const wing = (points) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    for (const [control, end] of points) shape.quadraticCurveTo(...control, ...end);
    const geometry = new THREE.ShapeGeometry(shape, 14);
    const place = geometry.attributes.position, uv = geometry.attributes.uv;
    for (let k = 0; k < place.count; k += 1) {
      uv.setXY(k, place.getX(k) / 1.5, place.getY(k) / 1.7 + 0.5);
      place.setXYZ(k, place.getX(k), Math.pow(place.getX(k), 2) * 0.1, place.getY(k));
    }
    return geometry;
  };
  const front = wing([[[0.5, 0.75], [1.45, 0.8]], [[1.55, 0.35], [1.15, 0.05]], [[0.6, -0.1], [0, 0]]]);
  const hind = wing([[[0.6, -0.05], [1.0, -0.3]], [[1.05, -0.85], [0.55, -0.9]], [[0.15, -0.7], [0, -0.1]]]);
  const wingList = [];
  for (const side of [-1, 1]) {
    const pair = new THREE.Group();
    pair.add(new THREE.Mesh(front, wingMaterial), new THREE.Mesh(hind, wingMaterial));
    pair.scale.x = side;
    moth.add(pair);
    wingList.push(pair);
  }
  const fur = new THREE.MeshBasicMaterial({color: 0xb8ac9c});
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), fur);
  body.scale.set(0.13, 0.13, 0.55);
  body.position.z = -0.18;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), fur);
  head.position.z = 0.4;
  moth.add(body, head);
  const random = buildRandom(41);
  const hairList = [];
  for (let k = 0; k < 500; k += 1) hairList.push((random() - 0.5) * 0.3, (random() - 0.3) * 0.28, 0.4 - random() * 0.7);
  const hair = new THREE.BufferGeometry();
  hair.setAttribute("position", new THREE.Float32BufferAttribute(hairList, 3));
  moth.add(new THREE.Points(hair, new THREE.PointsMaterial({color: 0xf0e8d8, size: 0.04})));
  for (const side of [-1, 1]) {
    const lineList = [];
    for (let k = 0; k < 12; k += 1) {
      const share = k / 12, x = side * share * 0.45, z = 0.48 + share * 0.55, y = 0.06 + share * 0.25;
      lineList.push(x, y, z, side * (share + 1 / 12) * 0.45, y + 0.02, z + 0.046, x, y, z, x + side * 0.09 * (1 - share), y, z - 0.02, x, y, z, x - side * 0.05 * (1 - share), y, z + 0.07);
    }
    const feeler = new THREE.BufferGeometry();
    feeler.setAttribute("position", new THREE.Float32BufferAttribute(lineList, 3));
    moth.add(new THREE.LineSegments(feeler, new THREE.LineBasicMaterial({color: 0xe0d4c0})));
  }
  moth.beat = (t) => wingList.forEach((pair, k) => { pair.rotation.z = (k ? 1 : -1) * (0.15 + Math.sin(t * 17) * 0.75); });
  return moth;
}

// a lost silver spoon, half in the sand: a hollow bowl, a neck and a flat handle that widens to its end
function buildSpoon(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vAt, vNormal_; void main() { vNormal_ = mat3(modelMatrix) * normal; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${COMMON_GLSL} varying vec3 vAt, vNormal_;
      void main() {
        vec3 view = normalize(vAt - cameraPosition), n = normalize(vNormal_);
        if (dot(n, view) > 0.0) n = -n;
        gl_FragColor = vec4(envNight(reflect(view, n)) * vec3(0.85, 0.86, 0.9), 1.0);
      }`,
  });
  const spoon = new THREE.Group();
  const bowl = new THREE.SphereGeometry(1, 40, 24, 0, TAU, Math.PI / 2, Math.PI / 2);
  bowl.scale(0.55, 0.28, 0.8);
  spoon.add(new THREE.Mesh(bowl, material));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 10, 60).rotateX(Math.PI / 2), material);
  lip.scale.set(0.55, 0.6, 0.8);
  spoon.add(lip);
  const handle = new THREE.CylinderGeometry(1, 1, 2.6, 24, 30, false).rotateX(Math.PI / 2);
  const place = handle.attributes.position;
  for (let k = 0; k < place.count; k += 1) {
    const share = (place.getZ(k) + 1.3) / 2.6;
    const wide = 0.09 + 0.22 * Math.pow(share, 3) + 0.05 * Math.pow(1 - share, 4);
    place.setXYZ(k, place.getX(k) * wide, place.getY(k) * 0.07 + Math.sin(share * 3) * 0.2, place.getZ(k));
  }
  handle.computeVertexNormals();
  const long = new THREE.Mesh(handle, material);
  long.position.z = 2.05;
  spoon.add(long);
  return spoon;
}

export function buildGuests(shared) {
  const group = new THREE.Group();
  const moth = buildMoth(), spoon = buildSpoon(shared);
  group.add(moth, spoon);
  group.hide = () => { moth.visible = spoon.visible = false; };
  group.moth = (t, x, y, z, size = 0.5) => {
    moth.visible = true;
    const at = (time) => new THREE.Vector3(x + Math.sin(time * 0.9) * 1.5, y + Math.sin(time * 2.3) * 0.25, z + Math.cos(time * 0.9) * 0.8);
    moth.position.copy(at(t));
    moth.scale.setScalar(size);
    // its head leads: it looks where it will be a moment later
    moth.lookAt(at(t + 0.1));
    moth.beat(t);
  };
  group.spoon = (x, y, z, turn = 0.6, size = 0.7) => {
    spoon.visible = true;
    spoon.position.set(x, y, z);
    spoon.rotation.set(0.1, turn, 0.12);
    spoon.scale.setScalar(size);
  };
  return group;
}
