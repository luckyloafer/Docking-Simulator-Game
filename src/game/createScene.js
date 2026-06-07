import * as THREE from 'three';

export function createStarfield(scene) {
  const count = 14000;
  const positions = new Float32Array(count * 3);
  const colors    = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const r     = 60000 + Math.random() * 80000;
    const theta = Math.random() * Math.PI * 2;
    const phi   = Math.acos(2 * Math.random() - 1);
    positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);

    // Slight colour tint — blue-white stars
    const t = Math.random();
    colors[i * 3]     = 0.75 + t * 0.25;
    colors[i * 3 + 1] = 0.80 + t * 0.20;
    colors[i * 3 + 2] = 0.90 + t * 0.10;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color',    new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: 2.4,
    vertexColors: true,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.92,
  });

  const stars = new THREE.Points(geo, mat);
  scene.add(stars);
  return stars;
}

export function createEarth(scene) {
  const loader = new THREE.TextureLoader();
  const group  = new THREE.Group();

  // ── Main globe with real NASA textures ───────────────────
  const earthGeo  = new THREE.SphereGeometry(6371, 64, 64);
  const earthMat  = new THREE.MeshPhongMaterial({
    map:         loader.load('/textures/earth_color.jpg'),
    specularMap: loader.load('/textures/earth_specular.jpg'),
    normalMap:   loader.load('/textures/earth_normal.jpg'),
    normalScale: new THREE.Vector2(0.85, 0.85),
    specular:    new THREE.Color(0x4488aa),
    shininess:   38,
  });
  const earthMesh = new THREE.Mesh(earthGeo, earthMat);
  group.add(earthMesh);
  group.userData.earthMesh = earthMesh;  // for rotation speed control

  // ── Cloud layer (slightly larger sphere) ─────────────────
  const cloudGeo = new THREE.SphereGeometry(6418, 48, 48);
  const cloudMat = new THREE.MeshPhongMaterial({
    map:         loader.load('/textures/earth_clouds.png'),
    transparent: true,
    opacity:     0.62,
    depthWrite:  false,
  });
  const clouds = new THREE.Mesh(cloudGeo, cloudMat);
  group.add(clouds);
  group.userData.clouds = clouds;  // referenced in Game for slow rotation

  // ── Atmosphere halo (BackSide glow) ───────────────────────
  const atmoGeo = new THREE.SphereGeometry(6530, 32, 32);
  const atmoMat = new THREE.MeshPhongMaterial({
    color:       0x55aaff,
    emissive:    0x1155cc,
    transparent: true,
    opacity:     0.16,
    side:        THREE.BackSide,
    depthWrite:  false,
  });
  group.add(new THREE.Mesh(atmoGeo, atmoMat));

  group.position.set(-500, -7200, -5000);
  scene.add(group);
  return group;
}

export function addLighting(scene) {
  // Sun-like directional light
  const sun = new THREE.DirectionalLight(0xfff8ee, 2.2);
  sun.position.set(12000, 6000, -8000);
  scene.add(sun);

  // Subtle ambient so the station's dark side isn't pitch black
  const ambient = new THREE.AmbientLight(0x1a2244, 0.55);
  scene.add(ambient);

  // Faint blue fill from "Earth albedo"
  const fill = new THREE.DirectionalLight(0x2244aa, 0.35);
  fill.position.set(-4000, -8000, 2000);
  scene.add(fill);
}
