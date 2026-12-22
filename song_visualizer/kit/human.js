// The body of the superhero, as `build_hero_body.py` wrote it to `assets/`: a real human form with fists, his costume's plates, the head with a
// photographed skin, and the hair. It is read once, before the page starts.
import * as THREE from "three";

const ASSETS = new URL("../assets/", import.meta.url);

// A page opened from a file may read its neighbours with XMLHttpRequest, never with fetch
const readFile = (name) => new Promise((resolve, reject) => {
  const request = new XMLHttpRequest();
  request.open("GET", new URL(name, ASSETS));
  request.responseType = "arraybuffer";
  request.onload = () => (request.response?.byteLength ? resolve(request.response) : reject(new Error(`${name} is empty`)));
  request.onerror = () => reject(new Error(`${name} could not be read`));
  request.send();
});
const readPicture = async (name) => {
  const texture = await new THREE.TextureLoader().loadAsync(new URL(name, ASSETS).href);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return texture;
};

const [file, skin, hair] = await Promise.all([readFile("hero-body.bin"), readPicture("hero-skin.jpg"), readPicture("hero-hair.png")]);
const headerSize = new DataView(file).getUint32(0, true);
const header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, headerSize)));

export const pictures = {skin, hair};
export const boneNames = header.bones;
export const joints = Object.fromEntries(Object.entries(header.joints).map(([name, place]) => [name, new THREE.Vector3(...place)]));
export const eyes = header.eyes;

// All parts of one kind ("suit", "armour", "leather", "gold", "skin", "mask", "lens", "hair") as one geometry. `edge` is the distance to the edge of its plate
export function buildPart(kind) {
  const partList = header.parts.filter((part) => part.kind === kind);
  const take = (Type, [at, count]) => new Type(file, 4 + headerSize + at, count);
  const join = (name, Type, Out, change) => {
    const total = partList.reduce((sum, part) => sum + part[name][1], 0);
    const whole = new Out(total);
    let filled = 0;
    partList.forEach((part, number) => {
      const own = take(Type, part[name]);
      if (change) for (let index = 0; index < own.length; index += 1) whole[filled + index] = change(own[index], number);
      else whole.set(own, filled);
      filled += own.length;
    });
    return whole;
  };
  const firstList = [];
  partList.reduce((sum, part) => { firstList.push(sum); return sum + part.edge[1]; }, 0);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(join("place", Int16Array, Float32Array, (value) => (value / 32767) * header.reach), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(join("side", Int16Array, Int16Array), 3, true));
  geometry.setAttribute("uv", new THREE.BufferAttribute(join("picture", Uint16Array, Uint16Array), 2, true));
  geometry.setAttribute("edge", new THREE.BufferAttribute(join("edge", Uint8Array, Float32Array, (value) => value * header.edgeUnit), 1));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(join("bone", Uint8Array, Uint8Array), 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(join("weight", Uint8Array, Uint8Array), 4, true));
  geometry.setIndex(new THREE.BufferAttribute(join("corner", Uint32Array, Uint32Array, (value, number) => value + firstList[number]), 1));

  return geometry;
}
