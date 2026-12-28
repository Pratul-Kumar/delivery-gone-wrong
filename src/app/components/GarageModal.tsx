import React from 'react';
import {
  getNextUpgradeCost,
  getUpgradeTier,
  UPGRADES,
  type UpgradeId,
  type UpgradeLevels,
} from '../../data/upgrades';

interface GarageModalProps {
  money: number;
  upgrades: UpgradeLevels;
  onBuy: (id: UpgradeId) => void;
  onClose: () => void;
}

export const GarageModal: React.FC<GarageModalProps> = ({
  money,
  upgrades,
  onBuy,
  onClose,
}) => {
  return (
    <div className="overlay-backdrop" data-testid="garage-modal">
      <div className="menu-panel" style={{ width: 'min(640px, 100%)', maxHeight: '86vh' }}>
        <div className="setting-row">
          <div>
            <div className="hud-title">Wrench &amp; Duct Tape Garage</div>
            <h2 className="game-logo" style={{ fontSize: 22 }}>
              VAN &amp; GEAR UPGRADES
            </h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="pill" style={{ fontSize: 14, padding: '4px 12px' }} data-testid="garage-money">
              ${money}
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        <div className="mission-list">
          {UPGRADES.map((u) => {
            const tier = getUpgradeTier(upgrades, u.id);
            const maxTier = u.costs.length;
            const cost = getNextUpgradeCost(upgrades, u.id);
            const isMaxed = cost === null;
            const canAfford = cost !== null && money >= cost;

            return (
              <div key={u.id} className="mission-row" data-testid={`upgrade-row-${u.id}`}>
                <div style={{ flex: 1 }}>
                  <div className="mission-row-title">
                    {u.name} ·{' '}
                    <span className="pill">
                      {u.category === 'vehicle' ? 'Van' : 'Driver'} {tier}/{maxTier}
                    </span>
                  </div>
                  <div className="hud-sub">{u.description}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={isMaxed || !canAfford}
                  data-testid={`buy-upgrade-${u.id}`}
                  onClick={() => onBuy(u.id)}
                >
                  {isMaxed ? 'MAXED' : `Buy $${cost}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
