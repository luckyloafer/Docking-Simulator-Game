import { useState, useRef, useCallback, useEffect } from 'react';
import GameCanvas       from './components/GameCanvas.jsx';
import Cockpit          from './components/Cockpit.jsx';
import HUD              from './components/HUD.jsx';
import RotationControl  from './components/RotationControl.jsx';
import SatRotControl   from './components/SatRotControl.jsx';
import MenuScreen       from './components/screens/MenuScreen.jsx';
import WinScreen        from './components/screens/WinScreen.jsx';
import LoseScreen       from './components/screens/LoseScreen.jsx';
import LaunchScreen     from './components/screens/LaunchScreen.jsx';
import { STAGES }       from './game/constants.js';

// gameStatus: 'menu' | 'playing' | 'win' | 'lose'

export default function App() {
  const [gameStatus, setGameStatus] = useState('menu');
  const [stage,      setStage]      = useState(0);
  const [winData,      setWinData]      = useState(null);
  const [loseData,     setLoseData]     = useState(null);
  const [playerRotSpeed, setPlayerRotSpeed] = useState(1.0);

  const gameCanvasRef = useRef(null);
  const hudRef        = useRef(null);

  // ── Callbacks from the Game engine ──────────────────────
  const handleHUDUpdate = useCallback((data) => {
    hudRef.current?.update(data);
  }, []);

  const handleGameEvent = useCallback((type, payload) => {
    if (type === 'win') {
      setWinData(payload);
      setGameStatus('win');
    } else {
      setLoseData(payload);
      setGameStatus('lose');
    }
  }, []);

  // ── UI handlers ──────────────────────────────────────────
  const handleStart = useCallback(() => {
    setStage(0);
    setGameStatus('launching');
  }, []);

  const handleLaunchComplete = useCallback(() => {
    setGameStatus('playing');
    gameCanvasRef.current?.startStage(0);
  }, []);

  const handleNext = useCallback(() => {
    const isLast = stage >= STAGES.length - 1;
    if (isLast) {
      setStage(0);
      setGameStatus('playing');
      gameCanvasRef.current?.startStage(0);
    } else {
      const next = stage + 1;
      setStage(next);
      setGameStatus('playing');
      gameCanvasRef.current?.startStage(next);
    }
  }, [stage]);

  const handleEarthRotSpeed = useCallback((v) => {
    gameCanvasRef.current?.setEarthRotSpeed(v);
  }, []);

  const handlePlayerRotSpeed = useCallback((v) => {
    setPlayerRotSpeed(v);
    gameCanvasRef.current?.setPlayerRotSpeed(v);
  }, []);

  // Q = slow roll, W = fast roll — only fires when NOT pointer-locked (not in active flight)
  useEffect(() => {
    const STEP = 0.05;
    const MIN  = 0.25;
    const MAX  = 3.0;
    const onKey = (e) => {
      if (document.pointerLockElement) return; // in-flight: Q/W are flight controls
      if (e.code === 'KeyQ') {
        setPlayerRotSpeed(prev => {
          const next = parseFloat(Math.max(MIN, prev - STEP).toFixed(2));
          gameCanvasRef.current?.setPlayerRotSpeed(next);
          return next;
        });
      } else if (e.code === 'KeyW') {
        setPlayerRotSpeed(prev => {
          const next = parseFloat(Math.min(MAX, prev + STEP).toFixed(2));
          gameCanvasRef.current?.setPlayerRotSpeed(next);
          return next;
        });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const handleRetry = useCallback(() => {
    setGameStatus('playing');
    gameCanvasRef.current?.startStage(stage);
  }, [stage]);

  return (
    <>
      {/* Three.js canvas — always mounted so the renderer is ready */}
      <GameCanvas
        ref={gameCanvasRef}
        onHUDUpdate={handleHUDUpdate}
        onGameEvent={handleGameEvent}
      />

      {/* Cockpit frame overlay — visible while playing */}
      {gameStatus === 'playing' && <Cockpit />}

      {/* HUD — rendered while playing */}
      {gameStatus === 'playing' && (
        <HUD ref={hudRef} stage={stage} isPlaying />
      )}

      {/* Player ship roll speed — drag slider or Q/W when not flying */}
      <SatRotControl value={playerRotSpeed} onChange={handlePlayerRotSpeed} />

      {/* Earth rotation speed — always visible */}
      <RotationControl onChange={handleEarthRotSpeed} />

      {/* Screens */}
      {gameStatus === 'menu'      && <MenuScreen onStart={handleStart} />}
      {gameStatus === 'launching' && <LaunchScreen onComplete={handleLaunchComplete} />}

      {gameStatus === 'win' && (
        <WinScreen
          stage={stage}
          elapsed={winData?.elapsed ?? '–'}
          onNext={handleNext}
        />
      )}

      {gameStatus === 'lose' && (
        <LoseScreen
          reason={loseData?.reason ?? 'Unknown error'}
          onRetry={handleRetry}
        />
      )}
    </>
  );
}
