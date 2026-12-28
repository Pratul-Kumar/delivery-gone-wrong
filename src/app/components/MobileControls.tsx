import React, { useRef, useState } from 'react';
import type { ControlMode } from '../../game/core/GameTypes';
import type { InputManager } from '../../game/ui/InputManager';

interface MobileControlsProps {
  input: InputManager;
  mode: ControlMode;
  vanOverturned: boolean;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  input,
  mode,
  vanOverturned,
}) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintActive, setSprintActive] = useState(false);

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
              onPointerDown={() => {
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
              onPointerDown={() => input.triggerJump()}
            >
              JUMP
            </button>
            <button
              type="button"
              className="touch-btn"
              data-testid="touch-interact"
              onPointerDown={() => input.triggerInteract()}
            >
              USE
            </button>
            <button
              type="button"
              className="touch-btn"
              onPointerDown={() => input.setTouchDrop(true)}
              onPointerUp={() => input.setTouchDrop(false)}
              onPointerCancel={() => input.setTouchDrop(false)}
            >
              DROP
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="steer-pad" data-testid="mobile-steer-pad">
            <button
              type="button"
              className="touch-btn"
              onPointerDown={() => input.setTouchMove(-1, 0)}
              onPointerUp={() => input.setTouchMove(0, 0)}
              onPointerCancel={() => input.setTouchMove(0, 0)}
            >
              LEFT
            </button>
            <button
              type="button"
              className="touch-btn"
              onPointerDown={() => input.setTouchMove(1, 0)}
              onPointerUp={() => input.setTouchMove(0, 0)}
              onPointerCancel={() => input.setTouchMove(0, 0)}
            >
              RIGHT
            </button>
          </div>

          <div className="touch-buttons">
            <button
              type="button"
              className="touch-btn"
              onPointerDown={() => input.setTouchHorn(true)}
              onPointerUp={() => input.setTouchHorn(false)}
              onPointerCancel={() => input.setTouchHorn(false)}
            >
              HORN
            </button>
            <button
              type="button"
              className="touch-btn"
              data-testid="touch-exit-van"
              onPointerDown={() => input.triggerInteract()}
            >
              EXIT
            </button>
            <button
              type="button"
              className="touch-btn"
              onPointerDown={() => input.setTouchMove(0, -1)}
              onPointerUp={() => input.setTouchMove(0, 0)}
              onPointerCancel={() => input.setTouchMove(0, 0)}
            >
              REV
            </button>
            <button
              type="button"
              className="touch-btn active"
              data-testid="touch-gas"
              onPointerDown={() => input.setTouchMove(0, 1)}
              onPointerUp={() => input.setTouchMove(0, 0)}
              onPointerCancel={() => input.setTouchMove(0, 0)}
            >
              GAS
            </button>
            {vanOverturned && (
              <button
                type="button"
                className="touch-btn"
                onPointerDown={() => input.triggerRecover()}
              >
                FLIP
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};
