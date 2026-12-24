// The daylight of the effect `lipstick`: a soft pastel room for every shine to mirror, so the black wax never turns a picture dark, a warm
// sun with true shadows, a hard cool second light, and the painted pictures the materials are made of (marble, scratches, glaze).
import * as THREE from "three";

export function canvas(wide, high, paint, {isColour = true, repeat = 0} = {}) {
  const sheet = Object.assign(document.createElement("canvas"), {width: wide, height: high});
  paint(sheet.getContext("2d"), wide, high);
  const texture = new THREE.CanvasTexture(sheet);
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  if (repeat) texture.repeat.set(repeat, repeat);
  texture.anisotropy = 8;
  return texture;
}

// marble: a soft clouded ground with branching veins
export function marble(random, {ground = "#f4eee8", cloud = "150,130,140", vein = "120,104,128", size = 1024, veins = 16} = {}) {
  return canvas(size, size, (pen) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, size, size);
    for (let number = 0; number < 140; number += 1) {
      const [x, y, r] = [random() * size, random() * size, 20 + random() * size / 6];
      const fade = pen.createRadialGradient(x, y, 0, x, y, r);
      fade.addColorStop(0, `rgba(${random() < 0.5 ? cloud : "255,255,255"},${0.06 + random() * 0.12})`);
      fade.addColorStop(1, "rgba(255,255,255,0)");
      pen.fillStyle = fade;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const walk = (x, y, a, wide, alpha, steps) => {
      for (let n = 0; n < steps; n += 1) {
        const [nx, ny] = [x + Math.cos(a) * 11, y + Math.sin(a) * 11];
        pen.strokeStyle = `rgba(${vein},${alpha * (0.5 + random() * 0.5)})`;
        pen.lineWidth = wide * (1 - n / steps) + 0.4;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(nx, ny);
        pen.stroke();
        [x, y] = [nx, ny];
        a += (random() - 0.5) * 0.85;
        if (random() < 0.04 && wide > 1) walk(x, y, a + (random() < 0.5 ? 0.8 : -0.8), wide * 0.55, alpha * 0.8, steps - n);
      }
    };
    for (let number = 0; number < veins; number += 1) walk(random() * size, random() * size, 0.9 + (random() - 0.5) * 0.8, 1 + random() * 4, 0.3 + random() * 0.3, 40 + random() * 60);
  });
}

// worn metal for a roughness map: dull patches and fine scratches
export function scratches(random, base = 70) {
  return canvas(512, 512, (pen) => {
    pen.fillStyle = `rgb(${base},${base},${base})`;
    pen.fillRect(0, 0, 512, 512);
    for (let number = 0; number < 120; number += 1) {
      const [x, y, r] = [random() * 512, random() * 512, 6 + random() * 50];
      const fade = pen.createRadialGradient(x, y, 0, x, y, r);
      fade.addColorStop(0, `rgba(${random() < 0.5 ? "190,190,190" : "20,20,20"},0.3)`);
      fade.addColorStop(1, "rgba(0,0,0,0)");
      pen.fillStyle = fade;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let number = 0; number < 420; number += 1) {
      pen.strokeStyle = `rgba(225,225,225,${random() * 0.45})`;
      const [x, y] = [random() * 512, random() * 512];
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + random() * 46 - 23, y + random() * 8 - 4);
      pen.stroke();
    }
  }, {isColour: false});
}

export function buildDaylight(renderer, scene, {background = 0xf2d8d4} = {}) {
  scene.background = new THREE.Color(background);
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(30, 48, 24), new THREE.ShaderMaterial({side: THREE.BackSide,
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 at; void main() { float up = at.y / 30.0;
      vec3 c = mix(vec3(0.5, 0.34, 0.36), vec3(0.92, 0.66, 0.66), smoothstep(-0.5, 0.05, up));
      c = mix(c, vec3(0.56, 0.72, 0.92), smoothstep(0.1, 0.8, up)); gl_FragColor = vec4(c, 1.0); }`})));
  // tall soft windows and lamps: their long reflections are what draws the shape of the black
  for (const [x, y, z, wide, high, colour] of [[-18, 6, 12, 6, 22, [7, 6.4, 5.4]], [20, 8, 4, 3, 24, [3.4, 4.6, 9]], [4, 24, 6, 14, 1.5, [5, 4.6, 4]], [-8, 2, -22, 5, 14, [8, 2.4, 4]],
                                              [14, -2, -18, 4, 8, [1.5, 6, 5]], [0, -6, 22, 20, 2.5, [3, 2.2, 1.8]]]) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({color: new THREE.Color(...colour), side: THREE.DoubleSide}));
    lamp.position.set(x, y, z);
    lamp.lookAt(0, 0, 0);
    room.add(lamp);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.012).texture;
  scene.environmentIntensity = 0.55;

  const sun = new THREE.DirectionalLight(0xfff0dc, 1.7);
  sun.position.set(-16, 24, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -26, right: 26, top: 26, bottom: -26, near: 2, far: 90});
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 4;
  const hard = new THREE.DirectionalLight(0x9ab8ff, 1.3);
  hard.position.set(18, 10, -12);
  const sky = new THREE.HemisphereLight(0xfff4f8, 0xc8a8b0, 0.3);
  scene.add(sun, sun.target, hard, sky);

  return {sun, hard, sky};
}
