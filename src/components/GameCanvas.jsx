import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { Game } from '../game/Game.js';

/**
 * Mounts the Three.js canvas.  Exposes `startStage(i)` and `pause()` via ref.
 * Fires onHUDUpdate and onGameEvent callbacks supplied as props.
 */
const GameCanvas = forwardRef(function GameCanvas(
  { onHUDUpdate, onGameEvent },
  ref
) {
  const canvasRef = useRef(null);
  const gameRef   = useRef(null);

  useEffect(() => {
    const game = new Game(canvasRef.current);
    game.onHUDUpdate = onHUDUpdate;
    game.onGameEvent = onGameEvent;
    gameRef.current  = game;

    return () => {
      game.destroy();
      gameRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep callbacks up to date without recreating the game
  useEffect(() => {
    if (gameRef.current) gameRef.current.onHUDUpdate = onHUDUpdate;
  }, [onHUDUpdate]);

  useEffect(() => {
    if (gameRef.current) gameRef.current.onGameEvent = onGameEvent;
  }, [onGameEvent]);

  useImperativeHandle(ref, () => ({
    startStage:       (i) => gameRef.current?.startStage(i),
    pause:            ()  => gameRef.current?.pause(),
    setEarthRotSpeed:   (v) => { if (gameRef.current) gameRef.current.earthRotSpeed   = v; },
    setStationRotSpeed: (v) => { if (gameRef.current) gameRef.current.stationRotSpeed = v; },
    setPlayerRotSpeed:  (v) => { if (gameRef.current) gameRef.current.playerRotSpeed  = v; },
  }));

  return (
    <canvas
      ref={canvasRef}
      style={{ position: 'fixed', inset: 0, display: 'block', width: '100%', height: '100%' }}
    />
  );
});

export default GameCanvas;
