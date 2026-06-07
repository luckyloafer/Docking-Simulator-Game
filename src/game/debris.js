import * as THREE from 'three';

// Reusable base materials — cloned per piece so opacity can be per-instance
const HULL_MAT  = new THREE.MeshPhongMaterial({ color: 0x778899, shininess: 45 });
const DARK_MAT  = new THREE.MeshPhongMaterial({ color: 0x334455, shininess: 20 });
const PANEL_MAT = new THREE.MeshPhongMaterial({ color: 0x667788, shininess: 60 });
const RUST_MAT  = new THREE.MeshPhongMaterial({ color: 0x886655, shininess: 30 });
const BASE_MATS = [HULL_MAT, DARK_MAT, PANEL_MAT, RUST_MAT];

function randomGeo() {
  const r = Math.random();
  if (r < 0.35) {
    return new THREE.BoxGeometry(
      1.5 + Math.random() * 6,
      0.3 + Math.random() * 2,
      0.5 + Math.random() * 4,
    );
  }
  if (r < 0.65) {
    return new THREE.CylinderGeometry(
      0.3 + Math.random() * 1.8,
      0.3 + Math.random() * 1.8,
      1 + Math.random() * 6,
      5,
    );
  }
  return new THREE.OctahedronGeometry(1.2 + Math.random() * 3);
}

/**
 * Spawn the full explosion effect at `origin`.
 * `explosionDir`  — normalised direction bias for the debris (should point away from station centre).
 * Returns an array of particle objects for use with updateDebrisField().
 */
export function createDebrisField(scene, origin, explosionDir, count = 24) {
  const particles = [];

  /* ── 1. White flash sphere ───────────────────────────────── */
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1.0 });
  const flash    = new THREE.Mesh(new THREE.SphereGeometry(10, 10, 8), flashMat);
  flash.position.copy(origin);
  scene.add(flash);
  particles.push({ mesh: flash, vel: new THREE.Vector3(), angVel: null,
                   type: 'flash', life: 0.30, maxLife: 0.30 });

  /* ── 2. Fire / plasma glow spheres ──────────────────────── */
  const firePalette = [0xff6600, 0xff4400, 0xffaa00, 0xff2200, 0xffdd00, 0xff8800, 0xffcc44];
  for (let i = 0; i < 9; i++) {
    const r   = 3 + Math.random() * 7;
    const mat = new THREE.MeshBasicMaterial({
      color: firePalette[i % firePalette.length], transparent: true, opacity: 0.95,
    });
    const mesh    = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 6), mat);
    const spread  = new THREE.Vector3((Math.random()-0.5)*2, (Math.random()-0.5)*2, (Math.random()-0.5)*2).normalize();
    const dir     = explosionDir.clone().multiplyScalar(0.60).addScaledVector(spread, 0.40).normalize();
    mesh.position.copy(origin).addScaledVector(dir, Math.random() * 14);
    const vel     = dir.clone().multiplyScalar(14 + Math.random() * 22);
    const maxLife = 0.7 + Math.random() * 0.9;
    scene.add(mesh);
    particles.push({ mesh, vel, angVel: null, type: 'fire', life: maxLife, maxLife });
  }

  /* ── 3. Smoke puffs ─────────────────────────────────────── */
  for (let i = 0; i < 6; i++) {
    const r   = 5 + Math.random() * 8;
    const mat = new THREE.MeshBasicMaterial({
      color: 0x222222, transparent: true, opacity: 0.55,
    });
    const mesh   = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 5), mat);
    const spread = new THREE.Vector3((Math.random()-0.5)*2, (Math.random()-0.5)*2, (Math.random()-0.5)*2).normalize();
    const dir    = explosionDir.clone().multiplyScalar(0.45).addScaledVector(spread, 0.55).normalize();
    mesh.position.copy(origin).addScaledVector(dir, Math.random() * 20);
    const vel    = dir.clone().multiplyScalar(5 + Math.random() * 10);
    const maxLife = 2.5 + Math.random() * 2.0;
    scene.add(mesh);
    particles.push({ mesh, vel, angVel: null, type: 'smoke', life: maxLife, maxLife });
  }

  /* ── 4. Structural debris pieces ────────────────────────── */
  for (let i = 0; i < count; i++) {
    const mat  = BASE_MATS[i % BASE_MATS.length].clone();
    mat.transparent = true;
    mat.opacity     = 1.0;
    const mesh = new THREE.Mesh(randomGeo(), mat);

    // Spawn position: at explosion origin with small random offset
    const spawnOff = new THREE.Vector3(
      (Math.random()-0.5) * 28,
      (Math.random()-0.5) * 28,
      (Math.random()-0.5) * 28,
    );
    mesh.position.copy(origin).add(spawnOff);

    // Velocity: biased outward along explosion direction
    const spread  = new THREE.Vector3((Math.random()-0.5)*2, (Math.random()-0.5)*2, (Math.random()-0.5)*2).normalize();
    const dir     = explosionDir.clone().multiplyScalar(0.55).addScaledVector(spread, 0.45).normalize();
    const speed   = 30 + Math.random() * 75;
    const vel     = dir.clone().multiplyScalar(speed);

    // Angular tumble velocity
    const angVel  = new THREE.Vector3(
      (Math.random()-0.5) * 3.5,
      (Math.random()-0.5) * 3.5,
      (Math.random()-0.5) * 3.5,
    );

    mesh.rotation.set(
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2,
    );

    scene.add(mesh);
    const maxLife = 10 + Math.random() * 8;
    particles.push({ mesh, vel, angVel, type: 'debris', life: maxLife, maxLife });
  }

  return particles;
}

/** Call each frame to animate / expire particles. Mutates the array in-place. */
export function updateDebrisField(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    const t = Math.max(0, p.life / p.maxLife); // 1 = brand-new, 0 = expired

    if (p.life <= 0) {
      p.mesh.parent?.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material?.dispose?.();
      particles.splice(i, 1);
      continue;
    }

    switch (p.type) {
      case 'flash':
        p.mesh.scale.setScalar(1 + (1 - t) * 16);
        p.mesh.material.opacity = t * t;
        break;

      case 'fire':
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(0.93);
        p.mesh.scale.setScalar(1 + (1 - t) * 3.5);
        p.mesh.material.opacity = t * 0.9;
        break;

      case 'smoke':
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(0.97);
        p.mesh.scale.setScalar(1 + (1 - t) * 4);
        p.mesh.material.opacity = t * 0.45;
        break;

      case 'debris':
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(0.9998); // near-zero drag in vacuum
        p.mesh.rotation.x += p.angVel.x * dt;
        p.mesh.rotation.y += p.angVel.y * dt;
        p.mesh.rotation.z += p.angVel.z * dt;
        // Fade out in final 3 s
        if (p.life < 3) p.mesh.material.opacity = p.life / 3;
        break;
    }
  }
}
