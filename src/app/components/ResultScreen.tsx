import React from 'react';
import type { DeliveryResult } from '../../game/missions/ScoringEngine';

interface ResultScreenProps {
  result: DeliveryResult;
  onContinue: () => void;
  onRetry: () => void;
}

export const ResultScreen: React.FC<ResultScreenProps> = ({
  result,
  onContinue,
  onRetry,
}) => {
  const badgeColor =
    result.rating === 'S' || result.rating === 'A'
      ? 'var(--color-success)'
      : result.rating === 'B' || result.rating === 'C'
      ? 'var(--color-yellow)'
      : 'var(--color-failure)';

  return (
    <div className="overlay-backdrop" data-testid="result-screen">
      <div className="menu-panel">
        <div className="result-header">
          <div>
            <div className="hud-title" data-testid="result-status-label">
              {result.completed ? 'DELIVERY COMPLETE' : (result.dnfReason ?? 'DELIVERY DISASTER (DNF)')}
            </div>
            <h2 className="game-logo" style={{ fontSize: 22, marginTop: 4 }}>
              {result.missionTitle}
            </h2>
          </div>
          <div
            className="rating-badge"
            data-testid="result-rating"
            style={{ background: badgeColor }}
          >
            {result.rating}
          </div>
        </div>

        <p className="game-tagline" data-testid="result-caption">
          &ldquo;{result.caption}&rdquo;
        </p>

        <div className="result-grid">
          <div className="result-stat">
            <span>Score</span>
            <strong>{result.score} / 100</strong>
          </div>
          <div className="result-stat">
            <span>Time Taken</span>
            <strong>{result.timeTakenSec} s</strong>
          </div>
          <div className="result-stat">
            <span>Package Condition</span>
            <strong>{result.conditionPercent}%</strong>
          </div>
          <div className="result-stat">
            <span>Earnings</span>
            <strong data-testid="result-money">+${result.moneyEarned}</strong>
          </div>
        </div>

        <div className="hud-actions" style={{ justifyContent: 'stretch' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1 }}
            data-testid="result-continue"
            onClick={onContinue}
          >
            Continue
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1 }}
            data-testid="result-retry"
            onClick={onRetry}
          >
            Retry Mission
          </button>
        </div>
      </div>
    </div>
  );
};
