// A fractal dive inside a dancing video, without a cut: a ball on the stage holds a folded world of the kit `foldworld`, the camera flies into the ball until the world fills
// the picture, and at the end a round opening in the world shows the stage again and grows until one is through. What one sees in the ball is the very world one then
// flies through, at the same moment. Only the pixels inside the ball, or outside the opening, are worked out, so a small ball costs little.
import * as THREE from "three";
import {buildFoldPicture} from "./foldworld-render.js";
import {buildFoldScene} from "./foldworld-scene.js";
import {clamp, mix, smooth} from "./song.js";

const FIRST_RADIUS = 0.008;             // of an opening, in half heights of the picture

// `look`: the world as kit/foldworld-scene.js takes it; `order`: where the ball is drawn among the things of the stage; `tiles`: how many mirrors go round half of the ball
export function buildDive(parent, parts, look, {order = 50, tiles = 9} = {}) {
  const picture = buildFoldPicture(parts.renderer, look), gate = picture.uniforms.gate.value;
  const world = buildFoldScene(parts, {...look, picture: {uniforms: picture.uniforms, isTall: picture.isTall, render: () => picture.march()}});
  const corner = picture.isTall ? 1.16 : 2.05;                      // from the middle to the farthest point of the picture
  const uniforms = {map: {value: picture.texture}, size: {value: picture.uniforms.size.value}, ring: {value: new THREE.Vector4()}, mirrors: {value: 0}, turn: {value: 0}, film: {value: 0}, torn: {value: 0}, light: {value: new THREE.Color()}, edge: {value: new THREE.Color()}, dim: {value: 1}};
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D map; uniform vec2 size; uniform vec4 ring; uniform float mirrors, turn, dim, film, torn; uniform vec3 light, edge;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      // a value that wanders round the rim in \`many\` steps and meets itself again
      float wander(float share, float many) { float low = min(floor(share * many), many - 1.0), in_ = share * many - low, next = low > many - 1.5 ? 0.0 : low + 1.0; return mix(chance(vec2(low, many)), chance(vec2(next, many)), in_ * in_ * (3.0 - 2.0 * in_)); }
      vec3 soapOf(float thick_) { vec3 waves = 0.5 + 0.5 * cos(6.2831853 * (thick_ * vec3(0.90, 1.02, 1.18) + vec3(0.02, 0.24, 0.52))); return mix(vec3(dot(waves, vec3(0.33))), waves, 0.72); }
      void main() {
        vec2 at = (2.0 * gl_FragCoord.xy - size) / size.y, off = (at - ring.xy) / ring.z;
        float far = length(off), point = 2.0 / size.y / ring.z;
        vec3 colour;
        float cover;
        if (ring.w > 1.5) {
          // the ball: near its edge it bends the world, and as long as it is small it is laid with mirrors that each show another piece of it
          vec3 n = vec3(off, sqrt(max(1.0 - far * far, 0.0)));
          float high = asin(clamp(n.y, -1.0, 1.0)) / 3.14159265 * ${tiles.toFixed(1)}, row = floor(high), many = max(3.0, floor(${(tiles * 2).toFixed(1)} * cos((row + 0.5) / ${tiles.toFixed(1)} * 3.14159265)));
          float round_ = (atan(n.x, n.z) + turn) / 6.2831853 * many, place = floor(round_), name = chance(vec2(place, row + 40.0));
          vec2 in_ = vec2(fract(round_), fract(high)) - 0.5;
          float gap = smoothstep(0.50, 0.44, max(abs(in_.x), abs(in_.y)));
          vec2 shift = (vec2(name, chance(vec2(row, place))) - 0.5) * 0.9 * ring.z * mirrors, seen = ring.xy + off * ring.z * (1.0 - 0.35 * pow(far, 4.0) * (1.0 - mirrors) * (1.0 - smoothstep(0.8, 2.0, ring.z))) * mix(1.0, 0.55, mirrors) + shift;
          colour = texture2D(map, (seen * size.y / size + 1.0) * 0.5).rgb * mix(1.0, 1.9, mirrors);
          float flash = pow(chance(vec2(place + floor(turn * 7.0), row)), 14.0) * mirrors;
          colour = mix(colour, colour * gap + (light * (0.10 + 0.9 * n.z * n.y * 0.5) + edge * 1.6 * flash) * gap, mirrors);
          colour += edge * pow(far, 7.0) * mix(0.55, 0.30, mirrors);
          cover = smoothstep(1.0 + point, 1.0 - point, far);
          if (film > 0.0) {
            // a soap bubble: clear in its middle, so that one sees through it, its colours in bands at the rim, and the light of a window on it
            float round_ = atan(off.y, off.x), thick_ = 1.1 * far * far + 0.35 * sin(round_ * 2.0 + turn * 1.3) + 0.25 * sin(off.y * 5.0 - turn * 2.0);
            // a tall window with a round top, bent along the skin. Four square panes would be the mark of a software company
            vec2 pane = off - vec2(-0.44, 0.40);
            pane.x += 0.75 * pane.y * pane.y - 0.42 * pane.y;
            float frame_ = smoothstep(0.012, 0.0, max(abs(pane.x) - 0.09, -0.24 - pane.y)) * smoothstep(0.012, 0.0, length(vec2(pane.x, max(0.0, pane.y - 0.08))) - 0.09);
            float window_ = frame_ * smoothstep(0.004, 0.012, abs(pane.x)) * smoothstep(0.004, 0.012, abs(fract((pane.y + 0.24) / 0.107 + 0.5) - 0.5) * 0.107);
            float held = cover * (1.0 - film * (1.0 - smoothstep(0.15, 0.95, far)) * 0.55);
            colour += (soapOf(thick_) * (0.10 + 0.95 * pow(far, 6.0)) * (light + 0.35) + light * window_ * 0.9 + edge * 0.8 * pow(far, 24.0)) * film;
            cover = held;
          }
        } else if (torn > 0.0) {
          // the bubble bursts: its skin tears open from one point, the edge of the hole runs outwards in tongues, bright and thick, and drops fly before it
          float round_ = atan(off.y, off.x) / 6.2831853 + 0.5, tongue = 1.0 + 0.22 * (wander(round_, 13.0) - 0.5) + 0.13 * (wander(round_, 41.0) - 0.5);
          float beyond = far / tongue - 1.0;
          vec2 cell = vec2(floor(round_ * 64.0), floor(far * 9.0)), in_ = vec2(fract(round_ * 64.0), fract(far * 9.0)) - 0.5;
          float name = chance(cell + 7.0), size_ = 0.04 + 0.16 * pow(chance(cell + 31.0), 3.0);
          in_ -= 0.56 * (vec2(chance(cell + 13.0), chance(cell + 19.0)) - 0.5);
          float drop_ = smoothstep(size_, size_ * 0.4, length(in_)) * step(0.74, name) * exp(-beyond * 3.0) * step(0.0, beyond);
          colour = texture2D(map, gl_FragCoord.xy / size).rgb;
          colour += (soapOf(1.2 + beyond * 3.0 + 0.6 * sin(round_ * 12.5663706)) * 1.1 * exp(-beyond * 9.0) + edge * 1.6 * exp(-beyond * 46.0) + edge * drop_) * torn;
          cover = smoothstep(-point, point, beyond);
        } else {
          // the opening: its edge is a ring of light, and the world is dark round it
          colour = texture2D(map, gl_FragCoord.xy / size).rgb * (1.0 - 0.65 * exp(-(far - 1.0) * 3.2));
          colour += edge * (exp(-(far - 1.0) * 16.0) * 1.5 + 0.22 * exp(-(far - 1.0) * 3.0));
          cover = ring.z < 0.0001 ? 1.0 : smoothstep(1.0 - point, 1.0 + point, far);
        }
        if (cover < 0.004) discard;
        gl_FragColor = vec4(colour * dim, cover);
      }`}));
  mesh.frustumCulled = false;
  parent.add(mesh);

  // Draws the world where the ring lets it be seen; `side` 2 inside of it, 1 outside
  function lay(t, {x, y, radius, side, mirrors = 0, turn = 0, film = 0, torn = 0, light = [0, 0, 0], edge = [1, 1, 1], dim = 1}) {
    gate.set(x, y, radius * 1.02, side);
    if (side === 1) gate.z = radius * (torn > 0 ? 0.80 : 0.96);          // the edge of a torn skin reaches further in
    uniforms.film.value = film;
    uniforms.torn.value = torn;
    // A mirror shows a piece of the world beside its own place, so the whole surroundings of a small ball are worked out
    if (side === 2 && mirrors > 0) gate.z = radius * (1.02 + 0.7 * mirrors);
    world.draw(t);
    uniforms.ring.value.set(x, y, radius, side);
    uniforms.mirrors.value = mirrors;
    uniforms.turn.value = turn;
    uniforms.light.value.setRGB(...light);
    uniforms.edge.value.setRGB(...edge);
    uniforms.dim.value = dim;
    mesh.renderOrder = side === 2 ? order : 100;
    mesh.visible = true;
  }

  return {
    hide() { mesh.visible = false; },
    // The ball hangs at `at` in the stage and is `size` metres from its middle to its edge; it is hidden while it is behind the camera. True once it fills the picture
    showBall(t, camera, at, size, own = {}) {
      camera.updateMatrixWorld();
      const away = camera.position.distanceTo(at), seen = at.clone().project(camera), wide = picture.uniforms.size.value.x / picture.uniforms.size.value.y;
      const radius = (size / Math.sqrt(Math.max(away * away - size * size, 1e-4))) * camera.projectionMatrix.elements[5], [x, y] = [seen.x * wide, seen.y];
      mesh.visible = false;
      if (seen.z > 1 || Math.abs(x) - radius > wide || Math.abs(y) - radius > 1) return false;
      lay(t, {x, y, radius, side: 2, mirrors: 1 - smooth(0.35, 1.0, radius), ...own});

      return radius - Math.hypot(x, y) > corner;
    },
    // The world fills the picture; with `share` from 0 to 1 a round opening grows in it, as a thing does that one flies to at an even speed, and at 1 one is through
    showWorld(t, share = 0, own = {}) {
      if (share >= 1) { mesh.visible = false; return; }
      const radius = share > 0 ? FIRST_RADIUS * Math.pow((corner * 1.1) / FIRST_RADIUS, clamp(share)) : 0, aside = 1 - smooth(0.4, 0.9, share);
      lay(t, {x: mix(0, 0.16, aside), y: mix(0, 0.10, aside), radius, side: 1, ...own});
    },
    // The bubble bursts: from \`share\` 0 to 1 its skin tears open from a point beside the middle, quick at first
    showBurst(t, share, own = {}) {
      if (share >= 1) { mesh.visible = false; return; }
      lay(t, {x: -0.22, y: 0.16, radius: Math.max(FIRST_RADIUS, corner * 1.7 * Math.pow(clamp(share), 0.75)), side: 1, torn: 1, ...own});
    },
    facts: () => world.facts(),
  };
}
