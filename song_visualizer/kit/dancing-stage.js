// What the stages of dancing videos share: moving noise for shaders, light that is added to the picture, photographed surfaces, and the artist's name on the ground
import * as THREE from "three";

// For a material whose colour is light: it is added to what is behind it, however bright
export const ADDED = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide};

// grain(p): soft noise from 0 to 1; cloud(p): the same with finer parts in it
export const NOISE = `
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1.0, 0.0)), f.x), mix(chance(i + vec2(0.0, 1.0)), chance(i + vec2(1.0, 1.0)), f.x), f.y); }
  float cloud(vec2 p) { return grain(p) * 0.55 + grain(p * 2.1 + 7.0) * 0.3 + grain(p * 4.3 + 3.0) * 0.15; }`;

// A photo of a surface, assets/<effect>-<name>.webp, that repeats itself mirrored, so that no seam shows
export async function loadSurface(effect, name) {
  const picture = await new THREE.TextureLoader().loadAsync(new URL(`../assets/${effect}-${name}.webp`, import.meta.url).href);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  picture.wrapS = picture.wrapT = THREE.MirroredRepeatWrapping;

  return picture;
}

// A soft dark place under each of `most` dancers, so that she stands on the ground
export function buildFootShade(parent, most) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 0.75).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false, depthTest: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vAt; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.72 * pow(max(0.0, 1.0 - length(vAt)), 1.3)); }"}), most);
  const place = new THREE.Matrix4();
  mesh.frustumCulled = false;
  mesh.renderOrder = 1.5;
  parent.add(mesh);

  return {show(list) {      // [{x, z, size}], `size` 1 for a dancer of her own height
    list.forEach(({x, z, size = 1}, number) => mesh.setMatrixAt(number, place.makeScale(size, 1, size).setPosition(x, 0.004, z)));
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
  }};
}

// The artist's name, small on the ground before the dancer; it is seen once its material's `opacity` is set
export function buildGroundName(parent, {wide = 1.5, z = 0.95, order = 2.6, colour = "#fff"} = {}) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 256}), pen = canvas.getContext("2d");
  pen.font = "600 150px Helvetica, Arial, sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = colour;
  pen.letterSpacing = "30px";
  pen.fillText("PJ ABSI", 527, 132);
  const picture = new THREE.CanvasTexture(canvas);
  picture.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide / 4).rotateX(-Math.PI / 2).translate(0, 0.006, z), new THREE.MeshBasicMaterial({map: picture, transparent: true, depthWrite: false, opacity: 0}));
  mesh.renderOrder = order;
  parent.add(mesh);

  return mesh;
}
