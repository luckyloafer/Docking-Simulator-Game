import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const MODEL_URL = '/models/interstellar__endurance_high_fidelity.glb';

// Placeholder while model loads
function makePlaceholder() {
  const mat = new THREE.MeshPhongMaterial({ color: 0x556677, wireframe: true, opacity: 0.3, transparent: true });
  return new THREE.Mesh(new THREE.SphereGeometry(36, 12, 8), mat);
}

export function createStation() {
  const root = new THREE.Group();

  // ── Initial docking port estimate (updated once model loads) ──
  root.userData.dockPortLocal = new THREE.Vector3(0, 0, -96);

  // ── Guide ring (alignment indicator) ─────────────────────────
  const guideMat  = new THREE.MeshBasicMaterial({ color: 0x00ccff });
  const guideRing = new THREE.Mesh(new THREE.TorusGeometry(18, 0.8, 4, 32), guideMat);
  guideRing.position.z = -96;
  root.add(guideRing);
  root.userData.guideRing = guideRing;

  // ── Nav lights ────────────────────────────────────────────────
  const navRed = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xff2200 })
  );
  navRed.position.set(-50, 0, 0);
  root.add(navRed);
  root.userData.navRed = navRed;

  const navGreen = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x00ff44 })
  );
  navGreen.position.set(50, 0, 0);
  root.add(navGreen);
  root.userData.navGreen = navGreen;

  // ── Placeholder mesh while loading ────────────────────────────
  const placeholder = makePlaceholder();
  root.add(placeholder);
  root.userData.placeholder = placeholder;

  // ── Load GLB ──────────────────────────────────────────────────
  new GLTFLoader().load(
    MODEL_URL,
    (gltf) => {
      // Remove placeholder
      root.remove(placeholder);
      placeholder.geometry.dispose();

      const model = gltf.scene;

      // Compute raw bounding box in model local space
      const rawBox  = new THREE.Box3().setFromObject(model);
      const rawSize = new THREE.Vector3();
      const rawCtr  = new THREE.Vector3();
      rawBox.getSize(rawSize);
      rawBox.getCenter(rawCtr);

      // Scale so the longest axis = 160 units  (matches the procedural station)
      const maxDim     = Math.max(rawSize.x, rawSize.y, rawSize.z);
      const scaleFactor = 160 / maxDim;
      model.scale.setScalar(scaleFactor);

      // Translate so model centre sits at root origin
      model.position.set(
        -rawCtr.x * scaleFactor,
        -rawCtr.y * scaleFactor,
        -rawCtr.z * scaleFactor,
      );

      root.add(model);

      // Compute scaled extents in root local space
      const scaledMaxZ = (rawBox.max.z - rawCtr.z) * scaleFactor;
      const halfW      = (rawSize.x * scaleFactor) / 2;

      // Dock port: front face of model, slightly recessed from the near end
      // (players approach from +Z, station at -4200, so "near face" = max Z of model)
      const dockZ = scaledMaxZ - 5;
      root.userData.dockPortLocal.set(0, 0, dockZ);

      // Reposition guide ring & nav lights to match the actual model
      guideRing.position.z = dockZ;
      const gRadius = Math.max(10, Math.min(50, halfW * 0.35));
      guideRing.geometry.dispose();
      guideRing.geometry = new THREE.TorusGeometry(gRadius, 0.8, 4, 32);

      const lightOff = Math.max(30, halfW * 0.75);
      navRed.position.set(-lightOff, 0, 0);
      navGreen.position.set(lightOff, 0, 0);

      console.log(
        `[Station] GLB loaded — scale×${scaleFactor.toFixed(3)}, ` +
        `size=(${rawSize.x.toFixed(0)},${rawSize.y.toFixed(0)},${rawSize.z.toFixed(0)}), ` +
        `dockPortZ=${dockZ.toFixed(1)}`
      );
    },
    undefined,
    (err) => console.error('[Station] GLB load error:', err),
  );

  return root;
}
