// The giant himself: one picture of an athlete, cut out, on a sheet that breathes. The fire behind him lights his edges, and his eyes turn red.
// In the song's extreme moments he stands in another pose for a few beats. `POSES` names each picture in `assets/`, all with a see-through
// background, and where his eyes are in it (0,0 is the picture's lower left corner).
import * as THREE from "three";
import track from "./sportgiant-face-track.js";

// `armsOut`: at and below this height his arms are cut by the picture's own sides, measured on the cut-out pictures. A wide frame ends above it, so
// whatever is seen of his arms is whole. The owner, of arms that melted into the flames there: "Armes are covered with fire"
const POSES = {
  stand: {file: "sportgiant.png", eyes: [[0.436, 0.858], [0.549, 0.864]], armsOut: 0.335},
  fight: {file: "sportgiant-fight.png", eyes: [[0.443, 0.782], [0.566, 0.783]], armsOut: 0.27},
  roar: {file: "sportgiant-roar.png", eyes: [[0.430, 0.852], [0.557, 0.853]], armsOut: 0.292},
};
const HOOD_TOP = 0.965;       // the tip of his hood in every picture
const TALL_WAIST = 0.04;      // a tall frame cuts his arms by itself, so it may show him down to here
const CHEST = new THREE.Vector2(0.5, 0.42);     // what a breath lifts most
const NOSE_UNDER_EYES = 0.036;                  // how far his nostrils lie under his eyes, in shares of the picture's height
const LUNGE = 0.16;                             // how much larger he is in the moment he takes a new pose

const pictureDict = Object.fromEntries(await Promise.all(Object.entries(POSES).map(async ([name, {file}]) => {
  const picture = await new THREE.TextureLoader().loadAsync(new URL(`../assets/${file}`, import.meta.url).href);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  return [name, picture];
})));

// His living face: the frames of a clip in which he breathes, blinks and moves his head, side by side in sheets, and the head's moves
// (scripts/song-videos/pack_living_face.py of media-vibe-studio writes both)
const FACE_SQUARE = {left: 190 / 768, bottom: 1 - 380 / 1024, wide: 380 / 768, high: 380 / 1024};     // where the clip lies in his picture
const FACE_MIDDLE = new THREE.Vector2(0.495, 0.5);                 // the face inside the clip, 0,0 at its lower left corner ...
const FACE_REACH = new THREE.Vector2(0.235, 0.36);                 // ... and how far it reaches: the hood's shadow begins there
const FACE_SPEED = 0.85;                                           // a giant moves a little slower than a man
// A track that names no sheets leaves him his still face
const sheetList = await Promise.all(Array.from({length: track.sheets}, async (_, number) => {
  const sheet = await new THREE.TextureLoader().loadAsync(new URL(`../assets/sportgiant-face-${number}.jpg`, import.meta.url).href);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.generateMipmaps = false;                                  // smaller copies would mix neighbouring frames
  sheet.minFilter = THREE.LinearFilter;
  return sheet;
}));

// Which frame of the clip stands at a moment: forward to its end and backward again, so it never jumps
function findFaceFrame(t) {
  const last = track.frames - 1;
  if (!last) return 0;
  const place = (t * track.fps * FACE_SPEED) % (2 * last);
  return place <= last ? place : 2 * last - place;
}

function readHeadMove(frame) {
  const first = Math.floor(frame), next = Math.min(first + 1, track.frames - 1), share = frame - first;
  return [0, 1].map((axis) => track.moves[first][axis] * (1 - share) + track.moves[next][axis] * share);
}

// One pose of him on its own sheet. Only the standing one wears the living face, which was made from that picture
// `frame`: {top, bottom, isTall, view}, the heights in the scene between which he stands, and the picture's size in pixels
function buildPose(name, frame) {
  const picture = pictureDict[name];
  const HEIGHT = (frame.top - frame.bottom) / (HOOD_TOP - (frame.isTall ? TALL_WAIST : POSES[name].armsOut));
  const shape = picture.image.width / picture.image.height;
  const restList = POSES[name].eyes.map(([aside, up]) => new THREE.Vector2(aside, up));
  const eyeList = restList.map((eye) => eye.clone());
  const isFaceAlive = name === "stand" && sheetList.length > 0;
  const uniforms = {picture: {value: picture}, now: {value: 0}, breath: {value: 0}, strength: {value: 0}, kick: {value: 0}, red: {value: 0}, glint: {value: 0}, blood: {value: 0},
                    view: {value: frame.view}, eyeList: {value: eyeList}, chest: {value: CHEST}, shape: {value: shape},
                    isFaceAlive: {value: isFaceAlive}, faceNow: {value: sheetList[0] ?? null}, faceNext: {value: sheetList[0] ?? null}, cellNow: {value: new THREE.Vector2()}, cellNext: {value: new THREE.Vector2()},
                    light: {value: 1}, sides: {value: new THREE.Vector2(1, 1)}, blue: {value: 0}, headMove: {value: new THREE.Vector2()},
                    faceShare: {value: 0}, faceMiddle: {value: FACE_MIDDLE}, faceReach: {value: FACE_REACH},
                    square: {value: new THREE.Vector4(FACE_SQUARE.left, FACE_SQUARE.bottom, FACE_SQUARE.wide, FACE_SQUARE.high)}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float breath, now, kick; uniform vec2 chest; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec2 away = (uv - chest) * vec2(1.0, 1.35);
        float near = exp(-dot(away, away) * 9.0);
        vec3 at = position;
        at.xy += (uv - vec2(0.5, 0.1)) * near * breath * 0.62;                     // the chest fills
        at.y += smoothstep(0.35, 0.75, uv.y) * breath * 0.16;                       // the shoulders and the head rise with it
        float head = smoothstep(0.52, 0.72, uv.y);
        at.x += head * (sin(now * 0.43) * 0.1 + sin(now * 1.07) * 0.04);            // a head is never quite still
        at.y -= head * kick * 0.1;                                                 // and it nods on the kick
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `uniform sampler2D picture; uniform float now, strength, kick, red, glint, shape, light, blue, blood; uniform vec2 eyeList[2], view, sides, headMove; varying vec2 vUv;
      uniform sampler2D faceNow, faceNext; uniform vec2 cellNow, cellNext, faceMiddle, faceReach; uniform float faceShare; uniform vec4 square; uniform bool isFaceAlive;
      // a place of the clip in the sheet: half a pixel stays free at the cell's edge, or its neighbour shines in
      vec3 readFace(sampler2D sheet, vec2 cell, vec2 at) {
        return texture2D(sheet, (cell + clamp(at, 0.002, 0.998)) / ${track.columns}.0).rgb;
      }
      void main() {
        vec4 him = texture2D(picture, vUv);
        // the living face lies over the still one, and ends softly in the shadow of the hood
        vec2 inFace = (vUv - square.xy) / square.zw;
        float cover = smoothstep(1.0, 0.72, length((inFace - faceMiddle) / faceReach));
        if (isFaceAlive && cover > 0.0) {
          vec3 alive = mix(readFace(faceNow, cellNow, inFace), readFace(faceNext, cellNext, inFace), faceShare);
          // the clip is small: pores, sweat and beard come from the sharp still picture, moved with the head
          vec3 fine = texture2D(picture, vUv - headMove).rgb - textureLod(picture, vUv - headMove, 2.3).rgb;
          him.rgb = mix(him.rgb, max(alive + fine * 0.85, 0.0), cover);
        }
        // two red sparks the picture model left in the hood beside his cheek: no place there is redder than it is blue, so no ring of them stays
        float sparkNear = smoothstep(0.026, 0.017, length((vUv - vec2(0.389, 0.7655)) * vec2(shape, 1.0)));
        him.rgb = mix(him.rgb, min(him.rgb, vec3(him.b * 1.5 + 0.004)), sparkNear);
        // white cloth and teeth are no lamps: only his eyes and the fire may glow
        // wet skin shines, but it keeps its drops: bright places are pressed together and never burnt out
        float bright = dot(him.rgb, vec3(0.3, 0.59, 0.11));
        him.rgb *= 1.35 / (1.0 + bright * 2.6);
        // the edge the fire lights: where the picture's own cover ends a little further out. Torn by the flicker of the flames
        float outside = 0.0;
        for (int turn = 0; turn < 12; turn++) {
          float angle = float(turn) * 0.5236;
          vec2 way = vec2(cos(angle), sin(angle) * shape);
          outside += (1.0 - texture2D(picture, vUv + way * 0.006).a) * 0.6 + (1.0 - texture2D(picture, vUv + way * 0.016).a) * 0.4;
        }
        outside /= 12.0;
        float flicker = 0.8 + 0.2 * sin(now * 13.0 + vUv.y * 21.0) * sin(now * 7.3 + vUv.x * 9.0);
        // it comes from the flames beside this very place, so it is strong where they are high and nearly gone where they are low
        float beside = mix(sides.x, sides.y, smoothstep(0.35, 0.65, vUv.x));
        float torn = 0.45 + 0.75 * smoothstep(0.25, 0.8, sin(vUv.y * 31.0 - now * 5.0) * 0.25 + sin(vUv.y * 13.0 + vUv.x * 17.0 - now * 3.1) * 0.25 + 0.5);
        vec3 fireLight = mix(mix(vec3(1.5, 0.42, 0.06), vec3(1.6, 0.07, 0.04), blood), vec3(0.5, 0.85, 1.7), blue);
        vec3 edge = fireLight * smoothstep(0.1, 0.62, outside) * flicker * torn * (0.12 + beside * (0.9 + strength * 0.7) + kick * strength * 0.7);
        // a wide soft part of the same light lies on the skin of that side
        float turned = smoothstep(0.3, 0.0, vUv.x) * sides.x + smoothstep(0.7, 1.0, vUv.x) * sides.y;
        vec3 colour = him.rgb * (0.5 + strength * 0.62 + kick * strength * 0.35) * light * mix(1.0, 0.34, blue) + edge * (0.2 + him.rgb * 2.2) * mix(1.0, 1.7, blue) + him.rgb * fireLight * turned * 0.8;
        // his eyes: his own ones, with a glint of the fire in them where it is dark, and red in the extreme moments, when their light falls on his lids
        float glow = 0.0, fire = 0.0, core = 0.0;
        for (int one = 0; one < 2; one++) {
          vec2 away = (vUv - eyeList[one]) * vec2(shape, 1.0) * vec2(0.62, 1.7);      // as wide as an eye, never a round spot
          fire += exp(-dot(away, away) * 15000.0);
          core += exp(-dot(away, away) * 52000.0);
          glow += exp(-length((vUv - eyeList[one]) * vec2(shape, 1.0)) * 34.0);
        }
        colour += vec3(1.7, 0.62, 0.16) * core * glint;
        colour = mix(colour, colour * vec3(0.5, 0.05, 0.04), min(fire * 1.4, 1.0) * min(red, 1.0));       // the white of the eye goes first, or the red turns pink
        colour += (vec3(3.6, 0.34, 0.16) * core + vec3(2.7, 0.045, 0.025) * fire + vec3(1.5, 0.05, 0.03) * glow * (0.03 + him.rgb * 0.8)) * red;
        #ifdef IS_COAT
          // his body once more, over the finished picture: the fire's glow lies behind his arms and never on them. The head keeps the glow of the eyes
          vec2 corner = gl_FragCoord.xy / view - 0.5;
          gl_FragColor = vec4(colour * (1.0 - 0.9 * dot(corner, corner)), him.a * smoothstep(0.66, 0.56, vUv.y) * 0.94);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        #else
          gl_FragColor = vec4(colour, him.a);
        #endif
      }`,
  });
  // his sheet hangs from the tip of the hood, so he grows downwards and his head never leaves the frame
  const giant = new THREE.Mesh(new THREE.PlaneGeometry(HEIGHT * shape, HEIGHT, 48, 64).translate(0, HEIGHT * (0.5 - HOOD_TOP), 0), material);
  giant.position.y = frame.top;
  giant.renderOrder = 2;
  const coatMaterial = new THREE.ShaderMaterial({uniforms, defines: {IS_COAT: 1}, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: material.vertexShader, fragmentShader: material.fragmentShader});
  giant.coat = new THREE.Mesh(giant.geometry, coatMaterial);
  giant.coat.position.copy(giant.position);
  // `breath` 0 to 1 is how full his chest is, `light` how much light falls on him, `sides` how high the fire stands left and right of him,
  // `red` how red his eyes are, `glint` how much of the fire shines in them
  giant.show = ({t, strength, kick, red, glint, breath, light, sides, blue, blood}) => {
    Object.entries({now: t, breath, strength, kick, red, glint, light, blue, blood}).forEach(([name, value]) => { uniforms[name].value = value; });
    uniforms.sides.value.set(...sides);

    // the two frames of the living face around this moment, and his eyes where they are in them
    const frame = findFaceFrame(t);
    [["faceNow", "cellNow", Math.floor(frame)], ["faceNext", "cellNext", Math.min(Math.floor(frame) + 1, track.frames - 1)]].forEach(([sheet, cell, number]) => {
      const place = number % track.framesASheet;
      uniforms[sheet].value = sheetList[Math.floor(number / track.framesASheet)] ?? null;
      uniforms[cell].value.set(place % track.columns, track.columns - 1 - Math.floor(place / track.columns));      // a sheet's first row is its top
    });
    uniforms.faceShare.value = frame - Math.floor(frame);
    const [aside, down] = isFaceAlive ? readHeadMove(frame) : [0, 0];
    uniforms.headMove.value.set(aside * FACE_SQUARE.wide, -down * FACE_SQUARE.high);
    eyeList.forEach((eye, number) => eye.set(restList[number].x + aside * FACE_SQUARE.wide, restList[number].y - down * FACE_SQUARE.high));
  };
  const findPlace = (aside, up) => giant.localToWorld(new THREE.Vector3((aside - 0.5) * HEIGHT * shape, (up - HOOD_TOP) * HEIGHT, 0.1));
  giant.findEyes = () => eyeList.map((eye) => findPlace(eye.x, eye.y));
  giant.findNose = () => findPlace((eyeList[0].x + eyeList[1].x) / 2, (eyeList[0].y + eyeList[1].y) / 2 - NOSE_UNDER_EYES);

  return giant;
}

// He in all his poses; one stands there at a time. `pose` is its name, `since` how many seconds ago he took it
export function buildGiant(frame) {
  const group = new THREE.Group();
  const poseDict = Object.fromEntries(Object.keys(POSES).map((name) => [name, buildPose(name, frame)]));
  group.add(...Object.values(poseDict));
  group.coatScene = new THREE.Scene();                                // what is drawn over the finished picture
  group.coatScene.add(...Object.values(poseDict).map((one) => one.coat));
  let standing = poseDict.stand;
  group.show = ({pose, since, ...rest}) => {
    standing = poseDict[pose];
    for (const one of Object.values(poseDict)) one.visible = one.coat.visible = one === standing;
    // he lunges towards the viewer as he takes a pose and settles within half a second; every kick drives him forward again
    const lunge = Math.exp(-since * 6);
    const push = pose === "stand" ? 0 : rest.kick * 0.035;
    standing.scale.setScalar(1 + lunge * LUNGE + push);
    standing.coat.scale.copy(standing.scale);
    standing.show(rest);
  };
  group.findEyes = () => standing.findEyes();
  group.findNose = () => standing.findNose();

  return group;
}
