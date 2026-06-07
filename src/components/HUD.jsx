import { forwardRef, useImperativeHandle, useRef } from 'react';
import './HUD.css';
import { STAGES } from '../game/constants.js';
import NavMap from './NavMap.jsx';

const HUD = forwardRef(function HUD({ stage, isPlaying }, ref) {
  const speedRef         = useRef(null);
  const distRef          = useRef(null);
  const fuelBarRef       = useRef(null);
  const fuelValRef       = useRef(null);
  const statusRef        = useRef(null);
  const arrowRef         = useRef(null);
  const scoreRef         = useRef(null);
  const timeRef          = useRef(null);
  const approachCheckRef = useRef(null);
  const alignCheckRef    = useRef(null);
  const dockBtnRef       = useRef(null);
  const bracketRef       = useRef(null);
  const proRef           = useRef(null);
  const thrustFillRef    = useRef(null);
  const thrustPctRef     = useRef(null);
  const navMapRef        = useRef(null);
  const thrustDispRef    = useRef(0);

  useImperativeHandle(ref, () => ({
    update(data) {
      const {
        speed, distToPort, aimDeg, rollDeg,
        stationSS, progradeSS, thrustKeys,
        fuel = 100, missionElapsed = 0, score = 10000,
        dockPhase = 0, nav,
      } = data;

      const w = window.innerWidth;
      const h = window.innerHeight;

      // Speed
      const approachDanger = speed > 3 && distToPort < 600;
      if (speedRef.current) {
        speedRef.current.textContent = speed.toFixed(1);
        speedRef.current.style.color = approachDanger ? '#ff4040' : '#00d4ff';
      }

      // Distance
      if (distRef.current) {
        distRef.current.textContent = distToPort < 1000
          ? `${distToPort.toFixed(0)} m`
          : `${(distToPort / 1000).toFixed(1)} km`;
        distRef.current.style.color = distToPort < 100 ? '#ffaa00' : '#00e676';
      }

      // Time
      if (timeRef.current) {
        const m = Math.floor(missionElapsed / 60).toString().padStart(2, '0');
        const s = Math.floor(missionElapsed % 60).toString().padStart(2, '0');
        timeRef.current.textContent = `${m}:${s}`;
      }

      // Score
      if (scoreRef.current) scoreRef.current.textContent = score.toLocaleString();

      // Fuel bar
      if (fuelBarRef.current) {
        fuelBarRef.current.style.width = `${fuel}%`;
        fuelBarRef.current.style.background =
          fuel > 30 ? '#00e676' : fuel > 15 ? '#ffaa00' : '#ff4040';
      }
      if (fuelValRef.current) fuelValRef.current.textContent = `${Math.round(fuel)}%`;

      // Objective checklist
      const approachDone = distToPort < 600;
      const alignDone    = aimDeg < 20 && rollDeg < 14;
      if (approachCheckRef.current) {
        approachCheckRef.current.dataset.done = approachDone ? '1' : '0';
        approachCheckRef.current.textContent  = approachDone ? '✓' : '○';
      }
      if (alignCheckRef.current) {
        alignCheckRef.current.dataset.done = alignDone ? '1' : '0';
        alignCheckRef.current.textContent  = alignDone ? '✓' : '○';
      }

      // Status
      if (statusRef.current) {
        let msg, color;
        if (distToPort > 1200) {
          msg = 'ENGAGE THRUSTERS — APPROACH TARGET'; color = '#00d4ff';
        } else if (speed > 3 && distToPort < 500) {
          msg = '⚠  REDUCE APPROACH SPEED  ⚠'; color = '#ff4040';
        } else if (rollDeg > 14) {
          msg = 'MATCH STATION ROLL  (Q / E)'; color = '#ffaa00';
        } else if (aimDeg > 20) {
          msg = 'ALIGN HEADING WITH DOCKING PORT'; color = '#ffaa00';
        } else if (speed > 3) {
          msg = 'REDUCE SPEED BEFORE DOCKING'; color = '#ffaa00';
        } else {
          msg = 'APPROACHING — ALIGN WITH DOCKING PORT'; color = '#00ff88';
        }
        statusRef.current.textContent = msg;
        statusRef.current.style.color = color;
      }

      // Approach arrow
      if (arrowRef.current) {
        arrowRef.current.style.opacity = distToPort < 800 ? '1' : '0';
        arrowRef.current.style.color   = alignDone ? '#00ff88' : '#ffaa00';
      }

      // Thrust meter (smooth)
      const thrustMag = Math.max(
        Math.abs(thrustKeys.x), Math.abs(thrustKeys.y), Math.abs(thrustKeys.z)
      );
      const thrustTarget = thrustMag > 0 ? 100 : 0;
      thrustDispRef.current += (thrustTarget - thrustDispRef.current) * 0.22;
      const td = thrustDispRef.current;
      if (thrustFillRef.current) thrustFillRef.current.style.height = `${td}%`;
      if (thrustPctRef.current)  thrustPctRef.current.textContent   = `${Math.round(td)}%`;

      // Dock button glow
      const readyToDock = alignDone && speed <= 3 && distToPort < 200;
      if (dockBtnRef.current) {
        dockBtnRef.current.className =
          `hud__dock-btn${readyToDock ? ' hud__dock-btn--ready' : ''}`;
      }

      // Target bracket
      if (bracketRef.current) {
        const { x, y, z } = stationSS;
        const sx = (x * 0.5 + 0.5) * w;
        const sy = (1 - (y * 0.5 + 0.5)) * h;
        const onScreen = z < 1 && sx > -60 && sx < w + 60 && sy > -60 && sy < h + 60;
        if (onScreen) {
          const size = Math.max(28, Math.min(180, 8e6 / (distToPort * distToPort + 200)));
          Object.assign(bracketRef.current.style, {
            display: 'block',
            left: `${sx - size / 2}px`,
            top:  `${sy - size / 2}px`,
            width: `${size}px`,
            height: `${size}px`,
          });
        } else {
          bracketRef.current.style.display = 'none';
        }
      }

      // Prograde
      if (proRef.current) {
        if (progradeSS && progradeSS.z < 1) {
          const px = (progradeSS.x * 0.5 + 0.5) * w;
          const py = (1 - (progradeSS.y * 0.5 + 0.5)) * h;
          Object.assign(proRef.current.style, {
            display: 'block',
            left: `${px - 12}px`,
            top:  `${py - 12}px`,
          });
        } else {
          proRef.current.style.display = 'none';
        }
      }

      if (nav) navMapRef.current?.update({ ...nav, dist: distToPort });
    },
  }));

  const stg = STAGES[stage] ?? STAGES[0];

  return (
    <div className="hud">

      {/* ── Top bar ────────────────────────────────── */}
      <div className="hud__topbar">
        <div className="hud__topbar-left">
          <button className="hud__icon-btn">☰</button>
          <div className="hud__mission-info">
            <span className="hud__mission-num">MISSION {String(stage + 1).padStart(2, '0')}</span>
            <span className="hud__mission-sub">DOCKING PROCEDURE</span>
          </div>
        </div>
        <div className="hud__topbar-center">
          <div className="hud__tstat">
            <span className="hud__tstat-label">TIME</span>
            <span className="hud__tstat-value" ref={timeRef}>00:00</span>
          </div>
          <div className="hud__tstat">
            <span className="hud__tstat-label">SCORE</span>
            <span className="hud__tstat-value" ref={scoreRef}>10,000</span>
          </div>
        </div>
        <div className="hud__topbar-right">
          <button className="hud__icon-btn">⏸</button>
        </div>
      </div>

      {/* ── Left: Objective ────────────────────────── */}
      <div className="hud__panel hud__objective">
        <div className="hud__panel-title">OBJECTIVE</div>
        <div className="hud__obj-mission">DOCK WITH<br />THE STATION</div>
        <div className="hud__obj-list">
          <div className="hud__obj-row">
            <span className="hud__obj-icon" ref={approachCheckRef}>○</span>
            <span className="hud__obj-lbl">APPROACH</span>
          </div>
          <div className="hud__obj-row">
            <span className="hud__obj-icon" ref={alignCheckRef}>○</span>
            <span className="hud__obj-lbl">ALIGN</span>
          </div>
          <div className="hud__obj-row">
            <span className="hud__obj-icon">○</span>
            <span className="hud__obj-lbl">DOCK</span>
          </div>
        </div>
      </div>

      {/* ── Right: System status + Target ──────────── */}
      <div className="hud__right-panels">
        <div className="hud__panel">
          <div className="hud__panel-title">SYSTEM STATUS</div>
          <div className="hud__sys-row">
            <span className="hud__sys-lbl">FUEL</span>
            <div className="hud__sys-track">
              <div className="hud__sys-fill" ref={fuelBarRef} style={{ width: '100%', background: '#00e676' }} />
            </div>
            <span className="hud__sys-pct" ref={fuelValRef}>100%</span>
          </div>
          <div className="hud__sys-row">
            <span className="hud__sys-lbl">SHIELD</span>
            <div className="hud__sys-track">
              <div className="hud__sys-fill" style={{ width: '92%', background: '#0096ff' }} />
            </div>
            <span className="hud__sys-pct">92%</span>
          </div>
          <div className="hud__sys-row">
            <span className="hud__sys-lbl">HULL</span>
            <div className="hud__sys-track">
              <div className="hud__sys-fill" style={{ width: '100%', background: '#ffaa00' }} />
            </div>
            <span className="hud__sys-pct">100%</span>
          </div>
        </div>

        <div className="hud__panel">
          <div className="hud__panel-title">TARGET</div>
          <div className="hud__target-name">STATION {stg.name.toUpperCase()}</div>
          <div className="hud__target-dist-lbl">DISTANCE</div>
          <div className="hud__target-dist-val" ref={distRef}>-- m</div>
          <div className="hud__station-icon">
            <svg viewBox="0 0 88 68" width="88" height="68" fill="none"
              stroke="#00d4ff" strokeWidth="1.3" opacity="0.75">
              <circle cx="44" cy="34" r="10" />
              <circle cx="44" cy="34" r="20" />
              <line x1="4"  y1="34" x2="84" y2="34" />
              <rect x="1"   y="22" width="22" height="24" rx="2" />
              <rect x="65"  y="22" width="22" height="24" rx="2" />
              <line x1="44" y1="54" x2="44" y2="64" />
              <circle cx="44" cy="64" r="4" />
            </svg>
          </div>
        </div>
      </div>

      {/* ── Centre overlay: status + arrow ─────────── */}
      <div className="hud__centre-overlay">
        <div className="hud__status-text" ref={statusRef}>
          ENGAGE THRUSTERS — APPROACH TARGET
        </div>
        <div className="hud__approach-arrow" ref={arrowRef}>▼</div>
      </div>

      {/* ── Prograde marker ────────────────────────── */}
      <div className="hud__prograde" ref={proRef} style={{ display: 'none' }}>
        <div className="hud__pro-ring" />
        <div className="hud__pro-cross hud__pro-cross--h" />
        <div className="hud__pro-cross hud__pro-cross--v" />
      </div>

      {/* ── Target bracket ─────────────────────────── */}
      <div className="hud__bracket" ref={bracketRef} style={{ display: 'none' }} />

      {/* ── Crosshair ──────────────────────────────── */}
      <div className="hud__crosshair">
        <div className="hud__ch-h" /><div className="hud__ch-v" /><div className="hud__ch-dot" />
      </div>

      {/* ── Bottom row ─────────────────────────────── */}
      <div className="hud__bottom-row">
        <div className="hud__dpad">
          <div className="hud__dpad-btn hud__dpad-up">▲</div>
          <div className="hud__dpad-mid">
            <div className="hud__dpad-btn">◀</div>
            <div className="hud__dpad-center">◎</div>
            <div className="hud__dpad-btn">▶</div>
          </div>
          <div className="hud__dpad-btn hud__dpad-down">▼</div>
        </div>

        <div className="hud__nav-block">
          <div className="hud__speed-display">
            <span className="hud__speed-val" ref={speedRef}>0.0</span>
            <span className="hud__speed-unit">m/s</span>
          </div>
          <NavMap ref={navMapRef} />
        </div>

        <div className="hud__thrust-meter">
          <span className="hud__thrust-title">THRUST</span>
          <div className="hud__thrust-track">
            <div className="hud__thrust-fill" ref={thrustFillRef} />
            <div className="hud__thrust-ticks">
              {[0,1,2,3,4].map(i => <div key={i} className="hud__thrust-tick" />)}
            </div>
          </div>
          <span className="hud__thrust-pct" ref={thrustPctRef}>0%</span>
        </div>
      </div>

      {/* ── Action bar ─────────────────────────────── */}
      <div className="hud__actionbar">
        <button className="hud__act-btn">
          <span className="hud__act-icon">📷</span>
          <span className="hud__act-lbl">CAMERA</span>
        </button>
        <button className="hud__act-btn">
          <span className="hud__act-icon">🚀</span>
          <span className="hud__act-lbl">VIEW</span>
        </button>
        <button className="hud__dock-btn" ref={dockBtnRef}>
          ⟪ ALIGN &amp; DOCK ⟫
        </button>
        <button className="hud__act-btn">
          <span className="hud__act-icon">⚙</span>
          <span className="hud__act-lbl">SYSTEMS</span>
        </button>
      </div>

      {isPlaying && (
        <div className="hud__lock-notice">CLICK TO ENABLE MOUSE CONTROL</div>
      )}
    </div>
  );
});

export default HUD;
