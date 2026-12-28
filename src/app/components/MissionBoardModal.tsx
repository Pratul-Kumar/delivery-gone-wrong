import React from 'react';
import { MISSIONS } from '../../data/missions';

interface MissionBoardModalProps {
  unlockedMissionIds: string[];
  activeMissionId: string | null;
  onAccept: (missionId: string) => void;
  onClose: () => void;
}

export const MissionBoardModal: React.FC<MissionBoardModalProps> = ({
  unlockedMissionIds,
  activeMissionId,
  onAccept,
  onClose,
}) => {
  return (
    <div className="overlay-backdrop" data-testid="mission-board">
      <div className="menu-panel" style={{ width: 'min(620px, 100%)', maxHeight: '86vh' }}>
        <div className="setting-row">
          <div>
            <div className="hud-title">Oops Express Dispatch</div>
            <h2 className="game-logo" style={{ fontSize: 22 }}>
              SELECT DELIVERY CONTRACT
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="mission-list">
          {MISSIONS.map((m) => {
            const unlocked = unlockedMissionIds.includes(m.id);
            const isActive = activeMissionId === m.id;
            return (
              <div
                key={m.id}
                className={`mission-row ${!unlocked ? 'locked' : ''}`}
                data-testid={`mission-card-${m.id}`}
              >
                <div style={{ flex: 1 }}>
                  <div className="mission-row-title">
                    #{m.number} {m.title} · <span className="pill">{m.difficulty}</span>
                  </div>
                  <div className="hud-sub">{m.description}</div>
                  <div className="hud-sub" style={{ color: 'var(--color-yellow)' }}>
                    Reward: ${m.rewardCoins} · Limit: {m.timeLimitSec}s · {m.specialConditionText}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!unlocked}
                  data-testid={`accept-mission-${m.id}`}
                  onClick={() => onAccept(m.id)}
                >
                  {isActive ? 'Restart' : unlocked ? 'Accept' : 'Locked'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
