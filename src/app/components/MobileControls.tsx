import React, { useEffect, useRef, useState } from 'react';
import type { ControlMode } from '../../game/core/GameTypes';
import type { InputManager } from '../../game/ui/InputManager';

interface MobileControlsProps {
  input: InputManager;
  mode: ControlMode;
  vanOverturned: boolean;
  tiltSteerEnabled?: boolean;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  input,
  mode,
  vanOverturned,
  tiltSteerEnabled = false,
}) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const rockerRef = useRef<HTMLDivElement | null>(null);
  const rockerPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });

  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintActive, setSprintActive] = useState(false);
  const [steerDir, setSteerDir] = useState<-1 | 0 | 1>(0);
  const [gasActive, setGasActive] = useState(false);
  const [revActive, setRevActive] = useState(false);
  const [boostActive, setBoostActive] = useState(false);
  const [driftActive, setDriftActive] = useState(false);
  const [hornActive, setHornActive] = useState(false);

  // Clear all touch axes when switching modes or unmounting
  useEffect(() => {
    input.setTouchMove(0, 0);
    input.setTouchBoost(false);
    input.setTouchDrift(false);
    input.setTouchHorn(false);
    input.setTouchSprint(false);
    setSteerDir(0);
    setGasActive(false);
    setRevActive(false);
    setBoostActive(false);
    setDriftActive(false);
    setHornActive(false);
  }, [mode, input]);

  // Optional tilt-steer via DeviceOrientation gamma
  useEffect(() => {
    if (!tiltSteerEnabled || mode !== 'driving') {
      input.setTiltSteer(0);
      return;
    }
    const onOrientation = (ev: DeviceOrientationEvent) => {
      if (typeof ev.gamma !== 'number') return;
      // Deadzone +/- 5 deg, full lock at +/- 30 deg
      const g = Math.abs(ev.gamma) < 5 ? 0 : ev.gamma / 28;
      input.setTiltSteer(Math.max(-1, Math.min(1, g)));
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      input.setTiltSteer(0);
    };
  }, [tiltSteerEnabled, mode, input]);

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    input.setTouchMove(dx / maxR, -dy / maxR);
  };

  const updateRocker = (clientX: number) => {
    const el = rockerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rel = (clientX - rect.left) / Math.max(1, rect.width);
    const dir: -1 | 1 = rel < 0.5 ? -1 : 1;
    setSteerDir(dir);
    input.setTouchSteer(dir);
  };

  return (
    <div className="mobile-controls" data-testid="mobile-controls">
      {/* Right-side camera drag zone */}
      <div
        className="touch-look-zone"
        onPointerDown={(e) => {
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLookPos.current.x;
          const dy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          input.addTouchLook(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
        onPointerCancel={() => {
          lookPointerId.current = null;
        }}
      />

      {mode === 'walking' ? (
        <>
          <div
            ref={stickRef}
            className="joystick-zone"
            data-testid="virtual-joystick"
            onPointerDown={(e) => {
              stickPointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateStick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (stickPointerId.current !== e.pointerId) return;
              updateStick(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (stickPointerId.current !== e.pointerId) return;
              stickPointerId.current = null;
              setKnobOffset({ x: 0, y: 0 });
              input.setTouchMove(0, 0);
            }}
            onPointerCancel={() => {
              stickPointerId.current = null;
              setKnobOffset({ x: 0, y: 0 });
              input.setTouchMove(0, 0);
            }}
          >
            <div
              className="joystick-knob"
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            />
          </div>

          <div className="touch-buttons">
            <button
              type="button"
              className={`touch-btn ${sprintActive ? 'active' : ''}`}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setSprintActive(true);
                input.setTouchSprint(true);
              }}
              onPointerUp={() => {
                setSprintActive(false);
                input.setTouchSprint(false);
              }}
              onPointerCancel={() => {
                setSprintActive(false);
                input.setTouchSprint(false);
              }}
            >
              SPRINT
            </button>
            <button
              type="button"
              className="touch-btn"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                input.triggerJump();
              }}
            >
              JUMP
            </button>
            <button
              type="button"
              className="touch-btn"
              data-testid="touch-interact"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                input.triggerInteract();
              }}
            >
              USE
            </button>
            <button
              type="button"
              className="touch-btn"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                input.setTouchDrop(true);
              }}
              onPointerUp={() => input.setTouchDrop(false)}
              onPointerCancel={() => input.setTouchDrop(false)}
            >
              DROP
            </button>
          </div>
        </>
      ) : (
        <>
          {/* Bottom-left merged steering rocker + Drift */}
          <div className="racing-left-cluster" data-testid="mobile-steer-pad">
            <button
              type="button"
              className={`touch-pill-btn drift-btn ${driftActive ? 'active' : ''}`}
              data-testid="touch-drift"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDriftActive(true);
                input.setTouchDrift(true);
              }}
              onPointerUp={() => {
                setDriftActive(false);
                input.setTouchDrift(false);
              }}
              onPointerCancel={() => {
                setDriftActive(false);
                input.setTouchDrift(false);
              }}
            >
              DRIFT
            </button>
            <div
              ref={rockerRef}
              className="steer-rocker"
              onPointerDown={(e) => {
                rockerPointerId.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateRocker(e.clientX);
              }}
              onPointerMove={(e) => {
                if (rockerPointerId.current !== e.pointerId) return;
                updateRocker(e.clientX);
              }}
              onPointerUp={(e) => {
                if (rockerPointerId.current !== e.pointerId) return;
                rockerPointerId.current = null;
                setSteerDir(0);
                input.setTouchSteer(0);
              }}
              onPointerCancel={() => {
                rockerPointerId.current = null;
                setSteerDir(0);
                input.setTouchSteer(0);
              }}
            >
              <div
                className={`steer-half ${steerDir === -1 ? 'active' : ''}`}
                data-testid="touch-left"
              >
                ◀ LEFT
              </div>
              <div className="steer-divider" />
              <div
                className={`steer-half ${steerDir === 1 ? 'active' : ''}`}
                data-testid="touch-right"
              >
                RIGHT ▶
              </div>
            </div>
          </div>

          {/* Low-accidental-tap utility cluster (Horn / Exit / Reset) */}
          <div className="racing-utility-cluster">
            <button
              type="button"
              className={`utility-btn ${hornActive ? 'active' : ''}`}
              data-testid="touch-horn"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setHornActive(true);
                input.setTouchHorn(true);
              }}
              onPointerUp={() => {
                setHornActive(false);
                input.setTouchHorn(false);
              }}
              onPointerCancel={() => {
                setHornActive(false);
                input.setTouchHorn(false);
              }}
            >
              HORN
            </button>
            <button
              type="button"
              className="utility-btn"
              data-testid="touch-exit-van"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                input.triggerInteract();
              }}
            >
              EXIT
            </button>
            <button
              type="button"
              className={`utility-btn ${vanOverturned ? 'warn' : ''}`}
              data-testid="touch-reset"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                input.triggerRecover();
              }}
            >
              RESET
            </button>
          </div>

          {/* Bottom-right ergonomic pedals: Boost + Rev/Brake + Gas */}
          <div className="racing-right-cluster">
            <button
              type="button"
              className={`touch-pill-btn boost-btn ${boostActive ? 'active' : ''}`}
              data-testid="touch-boost"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setBoostActive(true);
                input.setTouchBoost(true);
              }}
              onPointerUp={() => {
                setBoostActive(false);
                input.setTouchBoost(false);
              }}
              onPointerCancel={() => {
                setBoostActive(false);
                input.setTouchBoost(false);
              }}
            >
              BOOST
            </button>
            <div className="pedal-row">
              <button
                type="button"
                className={`pedal-btn rev ${revActive ? 'active' : ''}`}
                data-testid="touch-rev"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setRevActive(true);
                  input.setTouchThrottle(-1);
                }}
                onPointerUp={() => {
                  setRevActive(false);
                  input.setTouchThrottle(0);
                }}
                onPointerCancel={() => {
                  setRevActive(false);
                  input.setTouchThrottle(0);
                }}
              >
                REV
              </button>
              <button
                type="button"
                className={`pedal-btn gas ${gasActive ? 'active' : ''}`}
                data-testid="touch-gas"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setGasActive(true);
                  input.setTouchThrottle(1);
                }}
                onPointerUp={() => {
                  setGasActive(false);
                  input.setTouchThrottle(0);
                }}
                onPointerCancel={() => {
                  setGasActive(false);
                  input.setTouchThrottle(0);
                }}
              >
                GAS
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
