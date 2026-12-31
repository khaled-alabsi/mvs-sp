// The lens of a macro photo: one thin layer of the picture is sharp, and what stands before and behind it melts into soft discs of light. It stands right behind the pass that
// draws the scene and reads that pass's own depth, so it needs a target with a depth texture. Things that write no depth (sparks, films over the picture) take the blur of what
// is behind them: turn it down while a film covers the picture.
import * as THREE from "three";
import {FullScreenQuad, Pass} from "three/addons/postprocessing/Pass.js";

// The picture is blurred twice: first in full, by few places read for each point, which leaves grain, then once more by a small share of the same disc, which takes the grain away
const PASS_LIST = [{samples: 90, share: 1, isLast: false}, {samples: 14, share: 0.20, isLast: true}];

const buildFragment = ({samples, share, isLast}) => `uniform sampler2D tDiffuse, tDepth; uniform float near, far, focus, much, most, wideness; varying vec2 vUv;
  const float GOLDEN = 2.39996323;
  bool isBad(vec3 one) { return any(isnan(one)) || any(isinf(one)) || !(dot(abs(one), vec3(1.0)) < 1.5e5); }
  float distanceAt(vec2 at) { float depth = texture2D(tDepth, at).r; return near * far / (far - depth * (far - near)); }
  // how large a point of light becomes, as a share of the picture's height: nothing in the sharp layer, \`much\` in the far distance, \`most\` right before the eye
  float discAt(float away) { return min(abs(away - focus) / away * much, most); }
  void main() {
    float here = distanceAt(vUv), disc = discAt(here), turn = 6.28318 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec3 own = texture2D(tDiffuse, vUv).rgb, sum = isBad(own) ? vec3(0.0) : own; float count = isBad(own) ? 0.0 : 1.0;
    for (int number = 1; number <= ${samples}; number++) {
      float reach = most * sqrt((float(number) - 0.5) / ${samples}.0), way = float(number) * GOLDEN + turn;
      vec2 at = vUv + vec2(cos(way) / wideness, sin(way)) * reach * ${share.toFixed(2)};
      vec3 light = texture2D(tDiffuse, at).rgb; float away = distanceAt(at), wide = discAt(away);
      if (isBad(light)) continue;
      if (away > here) wide = min(wide, disc * 2.0);                 // a far light does not run over a sharp thing before it
      // what lies in the sharp layer sends no light to its neighbours at all, or a chequered pattern stays on it in a 4K picture
      float reaches = smoothstep(reach - most * 0.10, reach + most * 0.02, wide) * smoothstep(0.0006, 0.0020, wide);
      sum += mix(sum / max(count, 1.0), light, reaches); count += 1.0;
    }
    vec3 colour = sum / max(count, 1.0);
    ${isLast ? `// where a sharp thing stands before a soft one its edge is a stair of single points: there each takes the middle of its neighbours
    vec2 point = 1.0 / vec2(textureSize(tDiffuse, 0)); float jump = 0.0; vec3 round_ = colour * 2.0;
    // where a thing only begins to be soft, its disc is so small that hardly one of the places read lies in it, and single points stay on it like a chequer: there each takes the
    // middle of two rings round it
    vec3 wider_ = colour; float isSlight = smoothstep(0.0003, 0.0010, disc) * (1.0 - smoothstep(0.010, 0.020, disc));
    for (int number = 0; number < 8; number++) {
      float way = float(number) * 0.785398; vec2 to = vec2(cos(way), sin(way)) * point, at = vUv + to * 1.6; vec3 beside = texture2D(tDiffuse, at).rgb, further = texture2D(tDiffuse, vUv + to * 3.1).rgb;
      jump = max(jump, abs(discAt(distanceAt(at)) - disc)); round_ += isBad(beside) ? colour : beside; wider_ += (isBad(beside) ? colour : beside) + (isBad(further) ? colour : further) * 0.6;
    }
    colour = mix(colour, wider_ / 13.8, isSlight * (1.0 - smoothstep(0.004, 0.010, jump)));
    colour = mix(colour, round_ / 10.0, smoothstep(0.004, 0.010, jump));` : ""}
    gl_FragColor = vec4(colour, 1.0);
  }`;

// `focus`: how far from the eye the sharp layer lies, in the scene's own measure; `much`: how large a far light becomes, as a share of the picture's height (0.012 is soft, 0.04 a macro
// photo); 0 leaves the picture as it is and costs nothing.
export class SoftFocusPass extends Pass {
  constructor(camera, wideness) {
    super();
    this.camera = camera;
    this.uniforms = {tDiffuse: {value: null}, tDepth: {value: null}, near: {value: 0.1}, far: {value: 900}, focus: {value: 10}, much: {value: 0}, most: {value: 0}, wideness: {value: wideness}};
    this.quadList = PASS_LIST.map((one) => new FullScreenQuad(new THREE.ShaderMaterial({uniforms: this.uniforms, fragmentShader: buildFragment(one), depthTest: false, depthWrite: false,
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }"})));
    this.between = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthBuffer: false});
    this.enabled = false;
  }

  setSize(width, height) { this.between.setSize(width, height); }

  setFocus({focus, much}) {
    this.enabled = much > 0.0004;
    this.uniforms.focus.value = focus;
    this.uniforms.much.value = much;
    this.uniforms.most.value = much * 1.35;
  }

  render(renderer, writeBuffer, readBuffer) {
    if (!readBuffer.depthTexture) throw new Error("the soft focus needs a target with a depth texture");
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.tDepth.value = readBuffer.depthTexture;
    this.uniforms.near.value = this.camera.near;
    this.uniforms.far.value = this.camera.far;
    renderer.setRenderTarget(this.between);
    this.quadList[0].render(renderer);
    this.uniforms.tDiffuse.value = this.between.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quadList[1].render(renderer);
  }

  dispose() { this.between.dispose(); for (const quad of this.quadList) { quad.material.dispose(); quad.dispose(); } }
}
