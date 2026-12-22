// A ride down the shaft of a buried forge, past giant hammers and rivers of molten iron, to a king of stone
import * as THREE from "three";

export function buildForge({renderer}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);

  return {draw() { renderer.render(scene, camera); }};
}
