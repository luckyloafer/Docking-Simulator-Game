import * as THREE from 'three';

// Physics — all in "units per frame at 60fps"
export const THRUST        = 0.022;   // Δv added per frame while key held
export const DRAG          = 0.994;   // velocity multiplier per frame
export const MAX_SPEED_UPF = 5.5;     // hard cap (units/frame)
export const ROLL_ACCEL    = 0.009;   // rad/frame roll accumulation per frame
export const ROLL_DRAG     = 0.86;    // roll velocity multiplier per frame

// Display scale: velocity.length() * SPEED_SCALE = displayed m/s
export const SPEED_SCALE    = 60;
export const SAFE_DOCK_MS   = 3.0;    // max displayed m/s for safe docking
export const SAFE_DOCK_UPF  = SAFE_DOCK_MS / SPEED_SCALE;   // 0.05 upf

// Explosion trigger
export const EXPLODE_DISTANCE  = 200; // units — distance to station centre that triggers explosion

// Docking geometry
export const DOCK_RADIUS       = 22;   // units — how close to port center = docked
export const ROLL_TOLERANCE_DEG = 14;  // degrees — max roll misalignment (mod 90°)
export const AIM_TOLERANCE_DEG  = 20;  // degrees — max heading misalignment

// Stage definitions
export const STAGES = [
  {
    index: 0,
    name: 'STAGE 1',
    subtitle: 'STATIONARY TARGET',
    hint: 'Approach and dock with the station. Watch your speed.',
    stationPos: new THREE.Vector3(0, 0, -4200),
    rotSpeed: 0,
    driftSpeed: 0,
  },
  {
    index: 1,
    name: 'STAGE 2',
    subtitle: 'ROTATING STATION',
    hint: 'Station is rotating. Use Q / E to match its roll before docking.',
    stationPos: new THREE.Vector3(0, 0, -4200),
    rotSpeed: 0.38,   // rad/s
    driftSpeed: 0,
  },
  {
    index: 2,
    name: 'STAGE 3',
    subtitle: 'DRIFTING ANOMALY',
    hint: 'Station rotates and drifts laterally. Compensate with A / D thrusters.',
    stationPos: new THREE.Vector3(0, 0, -4200),
    rotSpeed: 0.38,
    driftSpeed: 0.42, // units/s lateral drift
  },
];
