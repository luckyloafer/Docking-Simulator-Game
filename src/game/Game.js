import * as THREE from 'three';
import {
  THRUST, DRAG, MAX_SPEED_UPF,
  ROLL_ACCEL, ROLL_DRAG,
  SPEED_SCALE, SAFE_DOCK_UPF,
  DOCK_RADIUS, ROLL_TOLERANCE_DEG, AIM_TOLERANCE_DEG,
  EXPLODE_DISTANCE,
  STAGES,
} from './constants.js';
import { createStarfield, createEarth, addLighting } from './createScene.js';
import { createStation } from './createStation.js';
import { createDebrisField, updateDebrisField } from './debris.js';

const V3   = (...a) => new THREE.Vector3(...a);
const QUAT = ()     => new THREE.Quaternion();
const AX_Y = V3(0, 1, 0);
const AX_X = V3(1, 0, 0);
const AX_Z = V3(0, 0, 1);

export class Game {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;

    // Callbacks set by React
    this.onHUDUpdate    = null;  // (data) => void
    this.onGameEvent    = null;  // (type: 'win'|'lose', payload) => void

    this._looping  = false;
    this._rafId    = null;
    this._lastTime = 0;
    this.running   = false;

    this._initThree();
    this._buildScene();
    this._bindInput();
  }

  // ─────────────────────────────────────────────────────────
  //  Three.js bootstrap
  // ─────────────────────────────────────────────────────────
  _initThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene  = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.1, 250000);

    this._onResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', this._onResize);
  }

  _buildScene() {
    addLighting(this.scene);
    createStarfield(this.scene);
    this.earth = createEarth(this.scene);

    this.station = createStation();
    this.scene.add(this.station);
  }

  // ─────────────────────────────────────────────────────────
  //  Input
  // ─────────────────────────────────────────────────────────
  _bindInput() {
    this.keys   = {};
    this.mouseDX = 0;
    this.mouseDY = 0;

    const BLOCKED = new Set([
      'KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE',
      'Space','ShiftLeft','ShiftRight',
      'ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
    ]);

    this._onKeyDown = (e) => {
      if (BLOCKED.has(e.code)) e.preventDefault();
      this.keys[e.code] = true;
    };
    this._onKeyUp   = (e) => { this.keys[e.code] = false; };
    this._onMouse   = (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      }
    };

    document.addEventListener('keydown', this._onKeyDown);
    document.addEventListener('keyup',   this._onKeyUp);
    document.addEventListener('mousemove', this._onMouse);

    this.canvas.addEventListener('click', () => {
      if (this.running) this.canvas.requestPointerLock();
    });
  }

  // ─────────────────────────────────────────────────────────
  //  Stage management
  // ─────────────────────────────────────────────────────────
  startStage(stageIndex) {
    const cfg = STAGES[stageIndex];

    // Player state
    this.vel         = V3();
    this.rollVel     = 0;
    this.yaw         = 0;
    this.pitch       = 0;
    this.roll        = 0;
    this.camera.position.set(0, 0, 0);
    this.camera.quaternion.identity();

    // Station state
    this.stationRoll   = 0;
    this.stationOffset = V3();
    this.driftDir      = V3(1, 0.35, 0).normalize();
    this.stageIndex    = stageIndex;
    this.startTime     = performance.now();
    this.collisionLocked = false;
    this.fuel          = 100;

    // Explosion state
    this._exploded     = false;
    this._tumbleX      = 0;   // rad/s pitch tumble
    this._tumbleY      = 0;   // rad/s yaw tumble
    this._tumbleZ      = 0;   // rad/s roll (replaces cfg.rotSpeed after explosion)
    this._tumbleAngX   = 0;
    this._tumbleAngY   = 0;
    this._flashLight   = null;
    this._cleanupDebris();

    this.station.position.copy(cfg.stationPos);
    this.station.rotation.set(0, 0, 0);

    this.running = true;

    if (!this._looping) {
      this._looping  = true;
      this._lastTime = performance.now();
      this._rafId    = requestAnimationFrame(this._loop.bind(this));
    }

    // Delay pointer lock slightly so the click doesn't steal focus immediately
    setTimeout(() => {
      if (this.running) this.canvas.requestPointerLock();
    }, 200);
  }

  // ─────────────────────────────────────────────────────────
  //  Main loop
  // ─────────────────────────────────────────────────────────
  _loop(ts) {
    if (!this._looping) return;
    const dt = Math.min((ts - this._lastTime) / 1000, 0.05);
    this._lastTime = ts;

    if (this.running) this._update(dt);

    this.renderer.render(this.scene, this.camera);
    this._rafId = requestAnimationFrame(this._loop.bind(this));
  }

  _update(dt) {
    const cfg = STAGES[this.stageIndex];
    this._updateOrientation(dt);
    this._updatePhysics(dt);
    this._updateStation(dt, cfg);
    this._animateStation();
    this._updateDebris(dt);

    const hud = this._computeHUD(cfg);

    if (!this._exploded) this._checkExplosion(hud.distToCenter);

    this.onHUDUpdate?.(hud);
    if (!this.collisionLocked) this._checkCollision(hud);
  }

  // ─────────────────────────────────────────────────────────
  //  Orientation (mouse + roll keys)
  // ─────────────────────────────────────────────────────────
  _updateOrientation(dt) {
    const SENS = 0.0016;

    this.yaw   -= this.mouseDX * SENS;
    this.pitch -= this.mouseDY * SENS;
    this.pitch  = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));
    this.mouseDX = 0;
    this.mouseDY = 0;

    const rollMult = this.playerRotSpeed ?? 1.0;
    if (this.keys['KeyQ']) this.rollVel += ROLL_ACCEL * rollMult;
    if (this.keys['KeyE']) this.rollVel -= ROLL_ACCEL * rollMult;
    this.rollVel *= Math.pow(ROLL_DRAG, dt * 60);
    this.roll    += this.rollVel * dt * 60;

    const qy = QUAT().setFromAxisAngle(AX_Y, this.yaw);
    const qx = QUAT().setFromAxisAngle(AX_X, this.pitch);
    const qz = QUAT().setFromAxisAngle(AX_Z, this.roll);
    this.camera.quaternion.copy(qy).multiply(qx).multiply(qz);
  }

  // ─────────────────────────────────────────────────────────
  //  Physics (Newtonian + tiny drag)
  // ─────────────────────────────────────────────────────────
  _updatePhysics(dt) {
    const q   = this.camera.quaternion;
    const fwd   = V3(0, 0, -1).applyQuaternion(q);
    const right = V3(1, 0,  0).applyQuaternion(q);
    const up    = V3(0, 1,  0).applyQuaternion(q);

    if (this.keys['KeyW'])     this.vel.addScaledVector(fwd,   THRUST);
    if (this.keys['KeyS'])     this.vel.addScaledVector(fwd,  -THRUST);
    if (this.keys['KeyA'])     this.vel.addScaledVector(right,-THRUST);
    if (this.keys['KeyD'])     this.vel.addScaledVector(right, THRUST);
    if (this.keys['Space'])    this.vel.addScaledVector(up,    THRUST);
    if (this.keys['ShiftLeft'] || this.keys['ShiftRight'])
                               this.vel.addScaledVector(up,   -THRUST);

    const thrusting = this.keys['KeyW'] || this.keys['KeyS'] || this.keys['KeyA'] ||
                      this.keys['KeyD'] || this.keys['Space'] ||
                      this.keys['ShiftLeft'] || this.keys['ShiftRight'];
    if (thrusting) this.fuel = Math.max(0, this.fuel - 0.006 * dt * 60);

    this.vel.multiplyScalar(Math.pow(DRAG, dt * 60));

    if (this.vel.length() > MAX_SPEED_UPF)
      this.vel.normalize().multiplyScalar(MAX_SPEED_UPF);

    this.camera.position.addScaledVector(this.vel, dt * 60);
  }

  // ─────────────────────────────────────────────────────────
  //  Station motion
  // ─────────────────────────────────────────────────────────
  _updateStation(dt, cfg) {
    if (this._exploded) {
      // Post-explosion: tumble on all axes; stationRoll (Z) drives the docking-check
      this.stationRoll  += this._tumbleZ * dt;
      this._tumbleAngX  += this._tumbleX * dt;
      this._tumbleAngY  += this._tumbleY * dt;
      this.station.rotation.set(this._tumbleAngX, this._tumbleAngY, this.stationRoll);
    } else if (cfg.rotSpeed > 0) {
      // Normal pre-explosion rotation
      const rotMult = this.stationRotSpeed ?? 1.0;
      this.stationRoll += cfg.rotSpeed * rotMult * dt;
      this.station.rotation.z = this.stationRoll;
    }

    // Lateral drift
    if (cfg.driftSpeed > 0) {
      this.stationOffset.addScaledVector(this.driftDir, cfg.driftSpeed * dt);
      if (Math.abs(this.stationOffset.x) > 380) this.driftDir.x *= -1;
      if (Math.abs(this.stationOffset.y) > 140) this.driftDir.y *= -1;
    }

    this.station.position.copy(cfg.stationPos).add(this.stationOffset);
    this.station.updateMatrixWorld(true);
  }

  // ─────────────────────────────────────────────────────────
  //  Cosmetic animations (nav lights, guide ring tint)
  // ─────────────────────────────────────────────────────────
  _animateStation() {
    const t   = performance.now() / 1000;
    const red = this.station.userData.navRed;
    const grn = this.station.userData.navGreen;
    if (red) red.material.opacity   = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.8));
    if (grn) grn.material.opacity   = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.8 + Math.PI));
    if (red) red.material.transparent  = true;
    if (grn) grn.material.transparent  = true;

    // Rotate Earth globe + clouds at the user-controlled speed
    const rm = this.earthRotSpeed ?? 1.0;
    if (this.earth?.userData?.earthMesh) {
      this.earth.userData.earthMesh.rotation.y += 0.000028 * rm;
    }
    if (this.earth?.userData?.clouds) {
      this.earth.userData.clouds.rotation.y += 0.000055 * rm;
    }
  }

  // ─────────────────────────────────────────────────────────
  //  HUD computation
  // ─────────────────────────────────────────────────────────
  _computeHUD(cfg) {
    // World position of the docking port face
    const portLocal = this.station.userData.dockPortLocal;
    const portWorld = portLocal.clone().applyMatrix4(this.station.matrixWorld);

    const distToPort   = this.camera.position.distanceTo(portWorld);
    const distToCenter = this.camera.position.distanceTo(this.station.position);
    const speed        = this.vel.length() * SPEED_SCALE;

    // Heading alignment: angle between camera fwd and vector to port
    const camFwd  = V3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const toPort  = portWorld.clone().sub(this.camera.position);
    const toPortN = toPort.clone().normalize();
    const aimDot  = Math.max(-1, Math.min(1, camFwd.dot(toPortN)));
    const aimDeg  = Math.acos(aimDot) * (180 / Math.PI);

    // Roll alignment (mod 90° for 4-fold symmetry of the port)
    const rawDiff = ((this.roll - this.stationRoll) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const mod90   = rawDiff % (Math.PI / 2);
    const rollDeg = (mod90 > Math.PI / 4 ? Math.PI / 2 - mod90 : mod90) * (180 / Math.PI);

    // Screen-space projection for overlays
    const stationSS  = this.station.position.clone().project(this.camera);
    let progradeSS   = null;
    if (this.vel.length() > 0.008) {
      progradeSS = this.vel.clone().normalize().project(this.camera);
    }

    // Guide ring tint
    const guideRing = this.station.userData.guideRing;
    if (guideRing) {
      const aligned =
        speed < 3 && aimDeg < AIM_TOLERANCE_DEG + 5 && rollDeg < ROLL_TOLERANCE_DEG + 5;
      const danger  = speed > 8 && distToPort < 500;
      guideRing.material.color.set(
        aligned ? 0x00ff66 : danger ? 0xff3300 : 0x00ccff
      );
    }

    // ── Nav map: station position in player-forward-up 2-D frame ──
    const relToSt = this.station.position.clone().sub(this.camera.position);
    const camF3   = V3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const camR3   = V3(1, 0,  0).applyQuaternion(this.camera.quaternion);
    // XZ projections (ignore Y) then normalise
    const cfXZ    = new THREE.Vector2(camF3.x, camF3.z).normalize();
    const crXZ    = new THREE.Vector2(camR3.x, camR3.z).normalize();
    const stXZ    = new THREE.Vector2(relToSt.x, relToSt.z);
    const vlXZ    = new THREE.Vector2(this.vel.x,  this.vel.z);

    const elapsed = (performance.now() - this.startTime) / 1000;
    const dockPhase = distToPort > 600 ? 0
                    : (aimDeg > 20 || rollDeg > 14 || speed > 3) ? 1
                    : 2;

    return {
      speed,
      distToPort,
      distToCenter,
      aimDeg,
      rollDeg,
      stationSS,
      progradeSS,
      portWorld,
      stationPos: this.station.position.clone(),
      fuel: this.fuel,
      missionElapsed: elapsed,
      score: Math.max(0, Math.round(10000 - elapsed * 15)),
      dockPhase,
      thrustKeys: {
        x: (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0),
        y: (this.keys['Space'] ? 1 : 0) - (this.keys['ShiftLeft'] || this.keys['ShiftRight'] ? 1 : 0),
        z: (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0),
      },
      nav: {
        stX:    stXZ.dot(crXZ),   // station: right axis in player frame
        stY:    stXZ.dot(cfXZ),   // station: forward axis (= "up" on nav map)
        stElev: relToSt.y,        // elevation offset (+  = station above player)
        velX:   vlXZ.dot(crXZ),   // velocity right component
        velY:   vlXZ.dot(cfXZ),   // velocity forward component
      },
    };
  }

  // ─────────────────────────────────────────────────────────
  //  Collision / win / lose
  // ─────────────────────────────────────────────────────────
  _checkCollision({ distToPort, distToCenter, speed, aimDeg, rollDeg }) {
    // Hull collision (not at docking port)
    if (distToCenter < 36 && distToPort > DOCK_RADIUS * 1.5) {
      this._lose('COLLISION WITH STATION HULL');
      return;
    }

    if (distToPort < DOCK_RADIUS) {
      const elapsed = ((performance.now() - this.startTime) / 1000).toFixed(0);

      if (speed > 3.0) {
        this._lose(`APPROACH VELOCITY TOO HIGH\n${speed.toFixed(1)} m/s  (MAX 3.0 m/s)`);
      } else if (
        STAGES[this.stageIndex].rotSpeed > 0 &&
        rollDeg > ROLL_TOLERANCE_DEG
      ) {
        this._lose(`ROLL MISALIGNMENT\n${rollDeg.toFixed(0)}° OFF-AXIS  (MAX ±${ROLL_TOLERANCE_DEG}°)`);
      } else if (aimDeg > AIM_TOLERANCE_DEG) {
        this._lose(`HEADING MISALIGNED\n${aimDeg.toFixed(0)}° OFF-AXIS  (MAX ±${AIM_TOLERANCE_DEG}°)`);
      } else {
        this._win(elapsed);
      }
    }
  }

  _win(elapsedSeconds) {
    this.collisionLocked = true;
    this.running = false;
    document.exitPointerLock();
    this.onGameEvent?.('win', { elapsed: elapsedSeconds, stage: this.stageIndex });
  }

  _lose(reason) {
    this.collisionLocked = true;
    this.running = false;
    document.exitPointerLock();
    this.onGameEvent?.('lose', { reason, stage: this.stageIndex });
  }

  // ─────────────────────────────────────────────────────────
  //  Explosion system
  // ─────────────────────────────────────────────────────────
  _checkExplosion(distToCenter) {
    if (distToCenter < EXPLODE_DISTANCE) {
      this._exploded = true;
      this._triggerExplosion();
    }
  }

  _triggerExplosion() {
    // Pick a random side perpendicular to the player→station axis
    const toPlayer = this.camera.position.clone()
      .sub(this.station.position).normalize();
    // Perpendicular in XZ plane, then randomly flip
    const side = new THREE.Vector3(toPlayer.z, 0, -toPlayer.x).normalize();
    if (Math.random() > 0.5) side.negate();
    side.y += (Math.random() - 0.5) * 0.4;
    side.normalize();

    // Explosion origin: on the station surface on that side
    const explosionPos = this.station.position.clone()
      .addScaledVector(side, 55);

    // Spawn debris
    this._debris = createDebrisField(this.scene, explosionPos, side, 26);

    // Bright point-light flash
    const light = new THREE.PointLight(0xff8833, 8, 600);
    light.position.copy(explosionPos);
    this.scene.add(light);
    this._flashLight = { light, life: 0.9, maxLife: 0.9 };

    // Set tumble rates — always spin regardless of stage
    const sign = () => (Math.random() > 0.5 ? 1 : -1);
    this._tumbleX = sign() * (0.12 + Math.random() * 0.18);
    this._tumbleY = sign() * (0.10 + Math.random() * 0.16);
    this._tumbleZ = sign() * (0.32 + Math.random() * 0.22);
  }

  _updateDebris(dt) {
    if (this._debris?.length) updateDebrisField(this._debris, dt);

    if (this._flashLight) {
      this._flashLight.life -= dt;
      if (this._flashLight.life <= 0) {
        this.scene.remove(this._flashLight.light);
        this._flashLight = null;
      } else {
        const t = this._flashLight.life / this._flashLight.maxLife;
        this._flashLight.light.intensity = t * t * 8;
      }
    }
  }

  _cleanupDebris() {
    if (this._debris) {
      this._debris.forEach(p => {
        p.mesh.parent?.remove(p.mesh);
        p.mesh.geometry?.dispose();
        p.mesh.material?.dispose?.();
      });
    }
    this._debris = [];
    if (this._flashLight) {
      this.scene.remove(this._flashLight.light);
      this._flashLight = null;
    }
  }

  // ─────────────────────────────────────────────────────────
  //  Pause & cleanup
  // ─────────────────────────────────────────────────────────
  pause() {
    this.running = false;
    document.exitPointerLock();
  }

  destroy() {
    this._looping = false;
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this._cleanupDebris();
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('keyup',   this._onKeyUp);
    document.removeEventListener('mousemove', this._onMouse);
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
