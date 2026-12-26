// The athlete of a sport film: cut-out photos of the same person in poses one step apart. The pose changes on the beat, hidden in a short smear, and the mirrored
// picture is the other foot. The light behind the athlete burns on the edges with every kick.
import * as THREE from "three";
import {buildSheet, VIEW_GLSL} from "./sportfilm-view.js";

function buildFigure(viewUniforms, order) {
  const uniforms = {...viewUniforms, picture: {value: null}, box: {value: new THREE.Vector4(0, 0, 1, 1)}, own: {value: new THREE.Vector2(0.5, 0.5)}, spot: {value: new THREE.Vector2(0.5, 0.5)},
                    size: {value: 1}, side: {value: 1}, lean: {value: 0}, smear: {value: new THREE.Vector2()}, cover: {value: 1}, breath: {value: 0}, chest: {value: new THREE.Vector2(0.5, 0.6)},
                    edge: {value: 0}, edgeColour: {value: new THREE.Color(1, 0.45, 0.12)}, light: {value: 1}, isCut: {value: false}};
  const sheet = buildSheet(uniforms, `uniform sampler2D picture; uniform vec4 box; uniform vec2 own, spot, smear, chest; uniform float size, side, lean, cover, breath, edge, light; uniform vec3 edgeColour; uniform bool isCut;
    varying vec2 vAt; ${VIEW_GLSL}
    // The athlete's own picture at a place of the view, its colour multiplied by its cover
    vec4 readHim(vec2 p) {
      vec2 from = (p - spot) * vec2(SHAPE, 1.0);
      from = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * from / size;
      vec2 q = own + vec2(from.x * side / SHAPE, from.y);
      vec2 away = (q - chest) * vec2(SHAPE, 1.0);
      q -= (q - chest) * breath * 0.035 * exp(-dot(away, away) * 22.0);          // the chest fills
      vec2 inBox = (q - box.xy) / box.zw;
      // who is cut by the picture's lower edge goes on below it, so the eye may move without baring the cut
      if (isCut) inBox.y = max(inBox.y, 0.002);
      if (inBox.x <= 0.0 || inBox.x >= 1.0 || inBox.y <= 0.0 || inBox.y >= 1.0) return vec4(0.0);
      vec4 one = texture2D(picture, inBox);
      one.a = smoothstep(0.3, 0.9, one.a);                                       // the rim of the cut-out holds the old background: it goes
      return vec4(one.rgb * one.a, one.a);
    }
    void main() {
      vec2 p = findPlace(vAt, 1.0);
      vec4 him = vec4(0.0);
      float shift = chance(floor(gl_FragCoord.xy) * 0.0137);                       // each pixel reads other places of the smear, so no comb of copies shows
      for (int i = 0; i < 7; i++) him += readHim(p + smear * ((float(i) + shift) / 7.0 - 0.5));
      him /= 7.0;
      if (him.a < 0.004) { gl_FragColor = vec4(0.0); return; }                     // nobody stands here
      float bright = him.a > 0.01 ?dot(him.rgb / him.a, vec3(0.3, 0.59, 0.11)) : 0.0;
      float outside = 0.0;
      for (int turn = 0; turn < 10; turn++) {
        float angle = float(turn) * 0.62832;
        outside += 1.0 - readHim(p + vec2(cos(angle) / SHAPE, sin(angle)) * 0.007).a;
      }
      outside = smoothstep(0.05, 0.6, outside / 10.0) * him.a;
      // white cloth and white shoes are bright enough: the kick lights skin and dark cloth
      float white = smoothstep(0.45, 0.8, bright);
      vec3 colour = him.rgb * light * (1.0 + edge * 0.35 * smoothstep(0.1, 0.5, bright) * (1.0 - white)) * (1.0 - 0.25 * white);
      colour += edgeColour * outside * edge * (0.25 + bright * 3.0) * (1.0 - 0.8 * white);
      gl_FragColor = vec4(colour, him.a) * cover;
    }`, order);

  // `pose`: the picture, where its cut-out lies in it (`box`), the point of it (`own`) that stands on the view's `spot`, how large and which way round
  sheet.show = (pose, {spot, bob = 0, lean = 0, smear = [0, 0], cover = 1, breath = 0, edge = 0, light = 1}) => {
    uniforms.picture.value = pose.picture;
    uniforms.box.value.set(...pose.box);
    uniforms.own.value.set(...pose.own);
    uniforms.chest.value.set(...(pose.chest ?? [pose.own[0], pose.box[1] + pose.box[3] * 0.66]));
    uniforms.spot.value.set(spot[0], spot[1] + bob);
    uniforms.smear.value.set(...smear);
    Object.entries({size: pose.size ?? 1, side: pose.isMirrored ? -1 : 1, lean, cover, breath, edge, light, isCut: Boolean(pose.isCut)}).forEach(([name, value]) => { uniforms[name].value = value; });
  };

  return sheet;
}

export function buildAthlete(viewUniforms) {
  const group = new THREE.Group(), last = buildFigure(viewUniforms, 1), now = buildFigure(viewUniforms, 2);
  group.add(last, now);
  // `since` is how many seconds ago this pose was taken: the one before fades out behind it, both smeared along `way`, the way the limbs went
  group.show = ({pose, before = null, since = 9, way = [0, 0.02], ...rest}) => {
    group.visible = Boolean(pose);
    if (!pose) return;
    const fresh = Math.exp(-since * 26);
    now.show(pose, {...rest, smear: way.map((one) => one * fresh)});
    last.visible = Boolean(before) && fresh > 0.03;
    if (last.visible) last.show(before, {...rest, cover: fresh * 0.75, smear: way.map((one) => one * (0.4 + fresh))});
  };

  return group;
}
