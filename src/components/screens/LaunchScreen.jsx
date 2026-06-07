import { useState, useEffect, useRef, useCallback } from 'react';
import './LaunchScreen.css';

// ── Static data (computed once, not on every render) ─────────────────
const CHECKLIST = [
  'NAVIGATION COMPUTER',
  'FUEL INJECTION SYSTEM',
  'ORBITAL GUIDANCE MODULE',
  'DOCKING PROTOCOLS',
  'LIFE SUPPORT SYSTEMS',
  'THRUSTER ARRAY',
  'COMMUNICATION LINK',
];

const STARS = Array.from({ length: 80 }, (_, i) => ({
  id: i,
  x: ((i * 137.508) % 100).toFixed(2),
  y: ((i * 97.351 + 13) % 55).toFixed(2),
  s: 1 + (i % 3),
  o: (0.25 + (i % 75) / 100).toFixed(2),
}));

const CLOUDS = Array.from({ length: 9 }, (_, i) => ({
  id: i,
  top:  (46 + (i * 31) % 18).toFixed(1),
  left: ((i * 19 + 5) % 90).toFixed(1),
  w:    80 + (i * 53) % 130,
  o:    (0.25 + (i * 17 % 50) / 100).toFixed(2),
}));

// ─────────────────────────────────────────────────────────────────────
export default function LaunchScreen({ onComplete }) {
  // phases: booting → ready → countdown → igniting → ascending → orbit → done
  const [phase,      setPhase]      = useState('booting');
  const [checked,    setChecked]    = useState([]);
  const [countdown,  setCountdown]  = useState(3);
  const [alt,        setAlt]        = useState(0);
  const [vel,        setVel]        = useState(0);
  const [utc,        setUtc]        = useState('');
  const rafRef = useRef(null);

  // UTC clock
  useEffect(() => {
    const tick = () => setUtc(new Date().toISOString().slice(11, 19));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // ── Boot sequence: check items one-by-one ──────────────────────────
  useEffect(() => {
    if (phase !== 'booting') return;
    let i = 0;
    const id = setInterval(() => {
      if (i < CHECKLIST.length) {
        setChecked(prev => [...prev, i]);
        i++;
      } else {
        clearInterval(id);
        setTimeout(() => setPhase('ready'), 500);
      }
    }, 360);
    return () => clearInterval(id);
  }, [phase]);

  // ── Countdown 3-2-1 ───────────────────────────────────────────────
  useEffect(() => {
    if (phase !== 'countdown') return;
    let n = 3;
    setCountdown(3);
    const id = setInterval(() => {
      n -= 1;
      setCountdown(n);
      if (n <= 0) {
        clearInterval(id);
        setTimeout(() => setPhase('igniting'), 600);
      }
    }, 900);
    return () => clearInterval(id);
  }, [phase]);

  // ── Igniting → ascending after shake ─────────────────────────────
  useEffect(() => {
    if (phase !== 'igniting') return;
    const id = setTimeout(() => setPhase('ascending'), 1400);
    return () => clearTimeout(id);
  }, [phase]);

  // ── Ascending: animate telemetry with rAF ────────────────────────
  useEffect(() => {
    if (phase !== 'ascending') return;
    const t0 = performance.now();
    const DURATION = 5500;
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / DURATION);
      const ease = t * t * (3 - 2 * t);   // smooth-step
      setAlt(Math.round(ease * 185000));
      setVel(Math.round(ease * 7800));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setPhase('orbit');
        setTimeout(() => { setPhase('done'); onComplete(); }, 1600);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, onComplete]);

  const handleIgnite = useCallback(() => {
    if (phase === 'ready') setPhase('countdown');
  }, [phase]);

  // Space / Enter also triggers ignition
  useEffect(() => {
    const fn = (e) => {
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); handleIgnite(); }
    };
    document.addEventListener('keydown', fn);
    return () => document.removeEventListener('keydown', fn);
  }, [handleIgnite]);

  const isLaunching  = phase === 'igniting' || phase === 'ascending';
  const isInSpace    = phase === 'orbit' || phase === 'done';
  const altStr       = alt < 1000 ? `${alt} m` : `${(alt / 1000).toFixed(1)} km`;
  const gForce       = phase === 'igniting' ? '5.4 G' : phase === 'ascending' ? '3.8 G' : '1.0 G';

  const statusLabel = {
    booting:   'SYSTEM INITIALIZATION',
    ready:     '✓  ALL SYSTEMS NOMINAL',
    countdown: `T-${countdown > 0 ? countdown : 0}  IGNITION SEQUENCE`,
    igniting:  '🔥  ENGINES IGNITED',
    ascending: '🚀  ASCENDING TO ORBIT',
    orbit:     '✓  ORBITAL INSERTION COMPLETE',
    done:      'TRANSFERRING TO MISSION …',
  }[phase];

  return (
    <div className={`launch launch--${phase}`}>

      {/* ── Viewport ─────────────────────────────────────── */}
      <div className="launch__vp">
        {/* Layer order (bottom to top): terrain, sky, atmo, space, stars, clouds, exhaust, vignette */}
        <div className="launch__terrain" />
        <div className="launch__sky" />
        <div className="launch__atmo" />
        <div className="launch__space-bg" />

        <div className="launch__starfield">
          {STARS.map(s => (
            <div key={s.id} className="launch__star"
              style={{ left: `${s.x}%`, top: `${s.y}%`,
                       width: `${s.s}px`, height: `${s.s}px`,
                       '--op': s.o }} />
          ))}
        </div>

        <div className="launch__cloudlayer">
          {CLOUDS.map(c => (
            <div key={c.id} className="launch__cloud"
              style={{ top: `${c.top}%`, left: `${c.left}%`,
                       width: `${c.w}px`, opacity: c.o }} />
          ))}
        </div>

        {isLaunching && <div className="launch__exhaust" />}

        {/* Horizon glow */}
        <div className="launch__horizon-glow" />

        {/* Cockpit frame */}
        <div className="launch__frame-tl" />
        <div className="launch__frame-tr" />
        <div className="launch__frame-bl" />
        <div className="launch__frame-br" />
        <div className="launch__vignette" />
      </div>

      {/* ── Top bar ──────────────────────────────────────── */}
      <div className="launch__topbar">
        <div className="launch__topbar-l">
          <span className="launch__callsign">🛸  ORBITAL DOCK PROGRAM</span>
        </div>
        <div className="launch__topbar-c">
          <span className="launch__phase-txt">{statusLabel}</span>
        </div>
        <div className="launch__topbar-r">
          <span className="launch__utc">{utc} UTC</span>
        </div>
      </div>

      {/* ── Left panel: checklist ────────────────────────── */}
      <div className="launch__panel launch__panel--l">
        <div className="launch__panel-hdr">PRE-LAUNCH CHECKLIST</div>
        {CHECKLIST.map((item, i) => (
          <div key={i} className={`launch__chk${checked.includes(i) ? ' launch__chk--done' : ''}`}>
            <span className="launch__chk-icon">{checked.includes(i) ? '✓' : '○'}</span>
            <span className="launch__chk-lbl">{item}</span>
          </div>
        ))}
      </div>

      {/* ── Right panel: telemetry ───────────────────────── */}
      <div className="launch__panel launch__panel--r">
        <div className="launch__panel-hdr">TELEMETRY</div>
        {[
          ['ALTITUDE',  altStr,                    ''],
          ['VELOCITY',  `${vel.toLocaleString()} m/s`, ''],
          ['G-FORCE',   gForce,                    isLaunching ? 'warn' : ''],
          ['FUEL',      '100%',                    'green'],
          ['MISSION',   'STAGE  01',               ''],
          ['DOCKING',   'STATION RX-7',            ''],
        ].map(([lbl, val, mod]) => (
          <div key={lbl} className="launch__telem">
            <span className="launch__telem-lbl">{lbl}</span>
            <span className={`launch__telem-val${mod ? ` launch__telem-val--${mod}` : ''}`}>{val}</span>
          </div>
        ))}
      </div>

      {/* ── Centre: START MACHINE button ─────────────────── */}
      {phase === 'ready' && (
        <button className="launch__ignite" onClick={handleIgnite} aria-label="Start Machine">
          <span className="launch__ignite-ring" />
          <span className="launch__ignite-ring launch__ignite-ring--2" />
          <div className="launch__ignite-disc">
            <span className="launch__ignite-emoji">🚀</span>
            <span className="launch__ignite-lbl">START MACHINE</span>
            <span className="launch__ignite-hint">SPACE / CLICK</span>
          </div>
        </button>
      )}

      {/* ── Countdown number ─────────────────────────────── */}
      {phase === 'countdown' && (
        <div className="launch__cntdn">
          <div className="launch__cntdn-num" key={countdown}>
            {countdown > 0 ? countdown : 'GO'}
          </div>
          <div className="launch__cntdn-lbl">IGNITION SEQUENCE</div>
        </div>
      )}

      {/* ── Booting message ──────────────────────────────── */}
      {phase === 'booting' && (
        <div className="launch__boot-msg">INITIALIZING SYSTEMS…</div>
      )}

      {/* ── Footer ───────────────────────────────────────── */}
      <div className="launch__footer">
        <span>SPACECRAFT: SHUTTLE ALPHA-7</span>
        <span>MISSION: ORBITAL DOCKING EXERCISE</span>
        <span>FUEL ████████ 100%</span>
      </div>
    </div>
  );
}
