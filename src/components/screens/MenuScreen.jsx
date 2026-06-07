import './screens.css';

export default function MenuScreen({ onStart }) {
  return (
    <div className="screen screen--menu">
      <div className="screen__content">
        <div className="screen__eyebrow">PILOT BRIEFING</div>
        <h1 className="screen__title">ORBITAL<br />DOCK</h1>
        <p className="screen__sub">Navigate your service shuttle to dock with the space station.</p>

        <div className="screen__controls">
          <h3 className="screen__ctrl-head">FLIGHT CONTROLS</h3>
          <div className="screen__ctrl-grid">
            <span className="key">W / S</span>     <span>Forward / Reverse thrust</span>
            <span className="key">A / D</span>     <span>Lateral thrusters (strafe)</span>
            <span className="key">SPACE</span>     <span>Vertical thruster up</span>
            <span className="key">SHIFT</span>     <span>Vertical thruster down</span>
            <span className="key">Q / E</span>     <span>Roll left / right</span>
            <span className="key">MOUSE</span>     <span>Pitch &amp; yaw</span>
          </div>
        </div>

        <div className="screen__warning">
          Docking requires speed &lt; 3.0 m/s and correct alignment.
          Inertia persists — plan your braking early.
        </div>

        <button className="screen__btn" onClick={onStart}>
          LAUNCH MISSION
        </button>
      </div>
    </div>
  );
}
