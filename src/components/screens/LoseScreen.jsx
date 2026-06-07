import './screens.css';

export default function LoseScreen({ reason, onRetry }) {
  return (
    <div className="screen screen--lose">
      <div className="screen__content">
        <div className="screen__eyebrow screen__eyebrow--danger">MISSION FAILED</div>
        <h1 className="screen__title screen__title--red">DOCKING<br />ABORTED</h1>

        <div className="screen__reason">
          {reason.split('\n').map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>

        <button className="screen__btn screen__btn--danger" onClick={onRetry}>
          RETRY MISSION
        </button>
      </div>
    </div>
  );
}
