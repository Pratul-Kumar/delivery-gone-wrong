import React from 'react';

interface HowToPlayModalProps {
  onClose: () => void;
  showTouchControls?: boolean;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({
  onClose,
  showTouchControls = false,
}) => {
  return (
    <div className="overlay-backdrop" data-testid="howto-modal">
      <div className="menu-panel" style={{ width: 'min(540px, 100%)' }}>
        <div className="setting-row">
          <h2 className="game-logo" style={{ fontSize: 22 }}>
            HOW TO PLAY
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Got It
          </button>
        </div>

        <div className="hud-sub" style={{ fontSize: 13, lineHeight: 1.55 }}>
          <strong style={{ color: 'var(--color-yellow)' }}>1. Accept &amp; Race:</strong> Open{' '}
          <strong>Missions</strong>, pick a contract, and launch straight into the time-attack run
          with your cargo strapped in the van!
          <br />
          <strong style={{ color: 'var(--color-yellow)' }}>2. Hit Gates &amp; Dodge Hazards:</strong>{' '}
          Follow the yellow checkpoint beams, clip green bonus gates for extra seconds, honk to
          scatter roadblocks, and watch out for chai/khaini/pothole stops!
          <br />
          <strong style={{ color: 'var(--color-yellow)' }}>3. Finish &amp; Upgrade:</strong> Cross
          the final delivery gate before the timer hits zero, earn cash, and upgrade your van in
          the <strong>Garage</strong>!
        </div>

        {showTouchControls ? (
          <div className="result-grid" data-testid="howto-touch-controls">
            <div className="result-stat">
              <span>Phone Racing</span>
              <strong style={{ fontSize: 13 }}>
                Left/Right Rocker · Drift · Gas / Rev / Boost Pedals
              </strong>
            </div>
            <div className="result-stat">
              <span>Utility &amp; On Foot</span>
              <strong style={{ fontSize: 13 }}>
                Horn / Exit / Reset · Drag Right Side to Look · Tilt Steer in Settings
              </strong>
            </div>
          </div>
        ) : (
          <div className="result-grid" data-testid="howto-desktop-controls">
            <div className="result-stat">
              <span>On Foot (Desktop)</span>
              <strong style={{ fontSize: 13 }}>
                WASD Move · Shift Sprint · Space Jump · E Use · G Drop / Hold Throw
              </strong>
            </div>
            <div className="result-stat">
              <span>Driving (Desktop)</span>
              <strong style={{ fontSize: 13 }}>
                W/S Gas/Rev · A/D Steer · Shift Boost · Space Drift · H Horn · R Reset · E Exit
              </strong>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
