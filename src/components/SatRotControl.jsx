import './SatRotControl.css';

/**
 * Controlled slider for the player shuttle's roll speed.
 * Q key  → decrease (handled in App when not pointer-locked)
 * W key  → increase (handled in App when not pointer-locked)
 */
export default function SatRotControl({ value, onChange }) {
  const fillPct = ((value - 0.25) / (3 - 0.25)) * 100;

  return (
    <div className="sat-ctrl">
      <span className="sat-ctrl__icon">↻</span>
      <span className="sat-ctrl__label">ROLL SPEED</span>

      <div className="sat-ctrl__track-wrap">
        <input
          type="range"
          min="0.25" max="3" step="0.05"
          value={value}
          onChange={(e) => onChange?.(parseFloat(e.target.value))}
          className="sat-ctrl__slider"
          style={{ '--fill': `${fillPct}%` }}
        />
      </div>

      <span className="sat-ctrl__value">{value.toFixed(2)}×</span>

      <span className="sat-ctrl__keys">
        <kbd>Q</kbd>− &nbsp;<kbd>W</kbd>+
      </span>
    </div>
  );
}
