import { STAGES } from '../../game/constants.js';
import './screens.css';

export default function WinScreen({ stage, elapsed, onNext }) {
  const isLast = stage >= STAGES.length - 1;

  return (
    <div className="screen screen--win">
      <div className="screen__content">
        <div className="screen__eyebrow screen__eyebrow--success">MISSION SUCCESS</div>
        <h1 className="screen__title screen__title--glow">DOCK<br />COMPLETE</h1>

        <div className="screen__stats">
          <div className="screen__stat">
            <span className="screen__stat-label">STAGE</span>
            <span className="screen__stat-value">{stage + 1} / {STAGES.length}</span>
          </div>
          <div className="screen__stat">
            <span className="screen__stat-label">DOCKING TIME</span>
            <span className="screen__stat-value">{elapsed}s</span>
          </div>
        </div>

        <button className="screen__btn" onClick={onNext}>
          {isLast ? 'PLAY AGAIN' : `NEXT STAGE →`}
        </button>
      </div>
    </div>
  );
}
