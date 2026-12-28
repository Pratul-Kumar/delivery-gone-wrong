import React from 'react';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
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
          <strong style={{ color: 'var(--color-yellow)' }}>1. Accept &amp; Load:</strong> Open{' '}
          <strong>Missions</strong>, pick a contract, walk to the yellow beacon, press{' '}
          <strong>E</strong> (or <strong>USE</strong>) to grab the box, and load it into your
          van&apos;s rear cargo bay.
          <br />
          <strong style={{ color: 'var(--color-yellow)' }}>2. Drive Safely-ish:</strong> Hop into
          the cab (<strong>E</strong>), follow the green beacon to the customer&apos;s porch, and
          mind curbs, traffic cones, and steep Hillside turns!
          <br />
          <strong style={{ color: 'var(--color-yellow)' }}>3. Deliver &amp; Upgrade:</strong>{' '}
          Unload from the rear tailgate, carry or toss the parcel onto the porch mat, earn cash, and
          visit the <strong>Garage</strong>!
        </div>

        <div className="result-grid">
          <div className="result-stat">
            <span>On Foot (Desktop)</span>
            <strong style={{ fontSize: 13 }}>
              WASD Move · Shift Sprint · Space Jump · E Use · G Drop / Hold Throw
            </strong>
          </div>
          <div className="result-stat">
            <span>Driving (Desktop)</span>
            <strong style={{ fontSize: 13 }}>
              W/S Gas/Rev · A/D Steer · Space Brake · H Horn · R Flip Van · E Exit
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
};
