import { forwardRef, useImperativeHandle, useRef } from 'react';
import './NavMap.css';

const CW = 180;
const CH = 180;
const CX = 90;
const CY = 90;
const R  = 82;

function drawNavMap(canvas, { stX, stY, stElev, velX, velY, dist }) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, CW, CH);

  // ── Sphere clip ───────────────────────────────────────
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.clip();

  // Background — deep blue radial gradient
  const bg = ctx.createRadialGradient(CX, CY - 18, 0, CX, CY, R);
  bg.addColorStop(0,   'rgba(0, 50, 120, 0.90)');
  bg.addColorStop(0.5, 'rgba(0, 25, 70, 0.92)');
  bg.addColorStop(1,   'rgba(0, 8, 28, 0.97)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CW, CH);

  // Dynamic scale
  const stDist2D = Math.hypot(stX, stY);
  const maxRange = Math.max(stDist2D * 1.35, 350);
  const scale    = R / maxRange;

  // Latitude rings
  [0.25, 0.5, 0.75, 1.0].forEach(f => {
    ctx.beginPath();
    ctx.arc(CX, CY, R * f, 0, Math.PI * 2);
    ctx.strokeStyle = f === 1.0 ? 'rgba(0,180,220,0.18)' : 'rgba(0,180,220,0.10)';
    ctx.lineWidth = f === 1.0 ? 0.5 : 0.4;
    ctx.stroke();
  });

  // Grid cross (meridians)
  ctx.strokeStyle = 'rgba(0,180,220,0.12)';
  ctx.lineWidth   = 0.4;
  ctx.beginPath(); ctx.moveTo(CX, CY - R); ctx.lineTo(CX, CY + R); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(CX - R, CY); ctx.lineTo(CX + R, CY); ctx.stroke();

  // Diagonal grid lines (sphere meridians at 45°)
  [45, 135].forEach(deg => {
    const rad = deg * Math.PI / 180;
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(rad) * R, CY + Math.sin(rad) * R);
    ctx.lineTo(CX - Math.cos(rad) * R, CY - Math.sin(rad) * R);
    ctx.stroke();
  });

  // ── Dashed approach line ──────────────────────────────
  const stSX = CX + stX * scale;
  const stSY = CY - stY * scale;
  ctx.strokeStyle = 'rgba(0,200,220,0.18)';
  ctx.lineWidth   = 0.6;
  ctx.setLineDash([2, 5]);
  ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(stSX, stSY); ctx.stroke();
  ctx.setLineDash([]);

  // ── Velocity arrow ────────────────────────────────────
  const velMag = Math.hypot(velX, velY);
  if (velMag > 0.003) {
    const cdx = velX / velMag;
    const cdy = -(velY / velMag);
    const len = Math.min(30, velMag * 1000);
    const ex  = CX + cdx * len;
    const ey  = CY + cdy * len;
    const px  = -cdy; const py = cdx;

    ctx.strokeStyle = 'rgba(0,255,140,0.75)';
    ctx.lineWidth   = 1.8;
    ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(ex, ey); ctx.stroke();

    ctx.fillStyle = 'rgba(0,255,140,0.75)';
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - cdx * 5 + px * 3, ey - cdy * 5 + py * 3);
    ctx.lineTo(ex - cdx * 5 - px * 3, ey - cdy * 5 - py * 3);
    ctx.closePath(); ctx.fill();
  }

  // ── Station marker ────────────────────────────────────
  const dfc = Math.hypot(stSX - CX, stSY - CY);
  if (dfc <= R - 6) {
    const blink = (performance.now() % 1000) < 600;
    ctx.fillStyle   = blink ? '#00d4ff' : 'rgba(0,180,220,0.35)';
    ctx.strokeStyle = 'rgba(0,220,255,0.65)';
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(stSX,     stSY - 6);
    ctx.lineTo(stSX + 6, stSY);
    ctx.lineTo(stSX,     stSY + 6);
    ctx.lineTo(stSX - 6, stSY);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Elevation text (show above/below)
    if (Math.abs(stElev) > 20) {
      ctx.fillStyle = Math.abs(stElev) > 200 ? '#ffaa00' : 'rgba(0,200,230,0.65)';
      ctx.font      = '8px Courier New';
      ctx.textAlign = 'left';
      const elevSign = stElev > 0 ? '+' : '';
      ctx.fillText(`${elevSign}${Math.round(stElev)}m`, stSX + 8, stSY - 2);
    }

    const dStr = dist < 1000 ? dist.toFixed(0) + 'm' : (dist / 1000).toFixed(1) + 'km';
    ctx.fillStyle = 'rgba(0,200,230,0.6)';
    ctx.font      = '8px Courier New';
    ctx.textAlign = 'left';
    if (Math.abs(stElev) <= 20) ctx.fillText(dStr, stSX + 8, stSY + 3);
  } else {
    const angle = Math.atan2(stSY - CY, stSX - CX);
    const ex = CX + Math.cos(angle) * (R - 8);
    const ey = CY + Math.sin(angle) * (R - 8);
    ctx.fillStyle = 'rgba(0,200,220,0.85)';
    ctx.save();
    ctx.translate(ex, ey); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -4); ctx.lineTo(-4, 4);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  ctx.restore(); // end sphere clip

  // ── Glowing border ring ───────────────────────────────
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,200,220,0.55)';
  ctx.lineWidth   = 1.5;
  ctx.stroke();

  // Outer glow ring
  ctx.beginPath();
  ctx.arc(CX, CY, R + 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,180,220,0.20)';
  ctx.lineWidth   = 3;
  ctx.stroke();

  // ── Player ship (center, always on top) ──────────────
  ctx.fillStyle = '#00d4ff';
  ctx.shadowColor = '#00d4ff';
  ctx.shadowBlur  = 6;
  ctx.beginPath();
  ctx.moveTo(CX,      CY - 10);
  ctx.lineTo(CX - 5,  CY + 5);
  ctx.lineTo(CX,      CY + 2);
  ctx.lineTo(CX + 5,  CY + 5);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;

  // "FWD" label
  ctx.fillStyle = 'rgba(0,200,220,0.40)';
  ctx.font      = '8px Courier New';
  ctx.textAlign = 'center';
  ctx.fillText('FWD', CX, CY - R + 12);

  // Distance label
  ctx.fillStyle = 'rgba(0,180,220,0.55)';
  ctx.font      = '9px Courier New';
  const distLabel = `TGT ${dist < 1000 ? dist.toFixed(0) + 'm' : (dist / 1000).toFixed(1) + 'km'}`;
  ctx.fillText(distLabel, CX, CY + R + 14);
  ctx.textAlign = 'left';
}

const NavMap = forwardRef(function NavMap(_props, ref) {
  const canvasRef = useRef(null);

  useImperativeHandle(ref, () => ({
    update(nav) {
      if (canvasRef.current) drawNavMap(canvasRef.current, nav);
    },
  }));

  return (
    <div className="nav-map">
      <canvas ref={canvasRef} width={CW} height={CH} className="nav-map__canvas" />
    </div>
  );
});

export default NavMap;
