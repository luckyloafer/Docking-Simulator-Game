import { useState, useCallback } from 'react';
import './RotationControl.css';

export default function RotationControl({ onChange }) {
  const [speed, setSpeed] = useState(1.0);

  const handleChange = useCallback((e) => {
    const v = parseFloat(e.target.value);
    setSpeed(v);
    onChange?.(v);
  }, [onChange]);

  // Fill percentage for the track gradient
  const fillPct = (speed / 5) * 100;

  return (
    <div className="rot-ctrl">
      <span className="rot-ctrl__icon">⊕</span>
      <span className="rot-ctrl__label">EARTH ROT</span>

      <div className="rot-ctrl__track-wrap">
        <input
          type="range"
          min="0" max="5" step="0.1"
          value={speed}
          onChange={handleChange}
          className="rot-ctrl__slider"
          style={{ '--fill': `${fillPct}%` }}
        />
      </div>

      <span className="rot-ctrl__value">{speed.toFixed(1)}×</span>

      {speed === 0 && (
        <span className="rot-ctrl__stopped">STOPPED</span>
      )}
    </div>
  );
}
