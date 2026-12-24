// The stuffs an old radio is made of: walnut, woven cloth, brass, copper, bakelite, dull steel, wax paper.
import * as THREE from "three";
import {buildCanvasTexture, paintBrushed, paintCloth, paintWalnut} from "./magiceye-common.js";

export function buildMaterials() {
  const standard = (settings) => new THREE.MeshStandardMaterial(settings);
  const walnut = buildCanvasTexture(1024, 512, paintWalnut, {repeat: [1, 1]});
  const cloth = buildCanvasTexture(512, 512, paintCloth, {repeat: [7, 7]});
  const brushed = buildCanvasTexture(1024, 1024, paintBrushed, {repeat: [3, 3]});
  return {
    walnut: new THREE.MeshPhysicalMaterial({map: walnut, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.18}),
    cloth: standard({map: cloth, bumpMap: cloth, bumpScale: 1.4, roughness: 0.92}),
    chassis: standard({map: brushed, color: 0xa89f90, metalness: 0.75, roughness: 0.42}),
    brass: standard({color: 0xd2a250, metalness: 0.95, roughness: 0.27}),
    copper: standard({color: 0xd9764a, metalness: 0.92, roughness: 0.3}),
    steel: standard({color: 0xb6b4ae, metalness: 0.9, roughness: 0.34}),
    darkSteel: standard({color: 0x4a4744, metalness: 0.75, roughness: 0.45}),
    bakelite: new THREE.MeshPhysicalMaterial({color: 0x2c1610, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2}),
    wax: new THREE.MeshPhysicalMaterial({color: 0xc99a52, roughness: 0.55, clearcoat: 0.35}),
    paper: standard({color: 0xd8c49c, roughness: 0.8}),
    flex: standard({color: 0x8a2c22, roughness: 0.7}),
    flexGreen: standard({color: 0x2e6a4a, roughness: 0.7}),
    flexYellow: standard({color: 0xc08a2a, roughness: 0.7}),
    walnutMap: walnut,
    clothMap: cloth,
  };
}
