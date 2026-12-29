import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from '../game/core/GameEngine';
import type { HudSnapshot } from '../game/core/GameTypes';
import { GarageModal } from './components/GarageModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { MissionBoardModal } from './components/MissionBoardModal';
import { MobileControls } from './components/MobileControls';
import { ResultScreen } from './components/ResultScreen';
import { SettingsModal } from './components/SettingsModal';

export const App: React.FC = () => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [modal, setModal] = useState<'none' | 'missions' | 'garage' | 'settings' | 'howto'>('none');

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    let mounted = true;
    let unsubscribe: (() => void) | null = null;

    GameEngine.create(container)
      .then((engine) => {
        if (!mounted) {
          engine.dispose();
          return;
        }
        engineRef.current = engine;
        unsubscribe = engine.subscribeHud((snap) => setHud(snap));
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setBootError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      mounted = false;
      unsubscribe?.();
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const engine = engineRef.current;

  return (
    <div className="game-shell">
      <div ref={viewportRef} className="viewport-layer" data-testid="game-viewport" />

      {bootError && (
        <div className="overlay-backdrop">
          <div className="menu-panel">
            <h1 className="game-logo">Failed to Initialize 3D Engine</h1>
            <p className="game-tagline">{bootError}</p>
          </div>
        </div>
      )}

      {hud && hud.screen === 'playing' && (
        <div className="hud-layer">
          <div className="hud-top">
            <div className="hud-card" data-testid="hud-location">
              <div className="hud-title">
                {hud.district} · <span data-testid="hud-money">${hud.money}</span> · Rep{' '}
                {hud.reputation}
              </div>
              {hud.mission ? (
                <>
                  <div className="hud-value" data-testid="hud-mission-title">
                    {hud.mission.title} ·{' '}
                    <span
                      data-testid="hud-timer"
                      style={{ color: hud.mission.finalStretch ? '#F87171' : 'inherit' }}
                    >
                      {hud.mission.timeRemainingSec.toFixed(1)}s
                    </span>
                    {hud.combo && hud.combo > 1 ? (
                      <span style={{ marginLeft: 8, color: '#FACC15' }} data-testid="hud-combo">
                        x{hud.combo}
                      </span>
                    ) : null}
                  </div>
                  <div className="hud-sub" data-testid="hud-mission-obj">
                    {hud.mission.objectiveText} ({hud.mission.distanceMeters}m) · CP{' '}
                    {hud.mission.checkpointIndex}/{hud.mission.totalCheckpoints}
                  </div>
                  <div className="hud-sub">
                    Package HP: {hud.mission.packageConditionPct}% · {hud.speedKmh} km/h
                  </div>
                  <div
                    style={{
                      marginTop: 5,
                      height: 5,
                      borderRadius: 4,
                      background: 'rgba(255,255,255,0.16)',
                      overflow: 'hidden',
                    }}
                    aria-label="Boost meter"
                  >
                    <div
                      data-testid="hud-boost-bar"
                      style={{
                        width: `${hud.boostMeter ?? 0}%`,
                        height: '100%',
                        background: hud.isBoosting ? '#38BDF8' : '#F59E0B',
                        transition: 'width 80ms linear',
                      }}
                    />
                  </div>
                  {hud.activeMemeStopBanner && (
                    <div
                      className="hud-sub"
                      data-testid="hud-meme-banner"
                      style={{ color: '#FDE047', fontWeight: 700, marginTop: 4 }}
                    >
                      {hud.activeMemeStopBanner}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="hud-value">Ready to Race</div>
                  <div className="hud-sub">
                    {hud.mode === 'driving' ? 'Van Ready' : 'On Foot'} · {hud.speedKmh} km/h
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ marginTop: 6 }}
                    data-testid="quick-accept-m1"
                    onClick={() => engine?.acceptMission('m1')}
                  >
                    START RACE
                  </button>
                </>
              )}
              {hud.carriedPackage && (
                <div className="hud-sub" data-testid="carried-package-hud">
                  Carrying: {hud.carriedPackage.name} ({hud.carriedPackage.hp}/
                  {hud.carriedPackage.maxHp} HP)
                  {hud.throwCharge01 > 0 && (
                    <span> · Throw {Math.round(hud.throwCharge01 * 100)}%</span>
                  )}
                </div>
              )}
              {hud.perfVisible && (
                <div className="perf-panel" data-testid="perf-panel">
                  FPS: {hud.perf.fps} ({hud.perf.frameMs} ms) | Phys: {hud.perf.physicsMs} ms
                  <br />
                  Draws: {hud.perf.drawCalls} | Tris: {hud.perf.triangles} | Geo: {hud.perf.geometries}
                </div>
              )}
            </div>

            <div className="hud-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                data-testid="open-missions-btn"
                onClick={() => setModal('missions')}
              >
                Missions
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                data-testid="open-garage-btn"
                onClick={() => setModal('garage')}
              >
                Garage
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => engine?.setPerfVisible(!hud.perfVisible)}
              >
                {hud.perfVisible
                  ? 'Hide Stats'
                  : hud.showTouchControls
                  ? 'Stats'
                  : 'Stats (F3)'}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => engine?.setScreen('paused')}
              >
                {hud.showTouchControls ? 'Pause' : 'Pause (Esc)'}
              </button>
            </div>
          </div>

          {hud.vanPos && (
            <div className="minimap-badge" aria-label="Oopsville Mini-Map">
              <svg viewBox="-195 -180 390 350" width="84" height="74">
                <rect
                  x="-164"
                  y="-148"
                  width="328"
                  height="288"
                  rx="24"
                  fill="none"
                  stroke="rgba(148,163,184,0.55)"
                  strokeWidth="12"
                />
                <line x1="-164" y1="0" x2="164" y2="0" stroke="rgba(148,163,184,0.45)" strokeWidth="10" />
                <line x1="0" y1="-148" x2="0" y2="140" stroke="rgba(148,163,184,0.45)" strokeWidth="10" />
                {hud.mission?.targetPosition && (
                  <circle
                    cx={hud.mission.targetPosition[0]}
                    cy={hud.mission.targetPosition[2]}
                    r="13"
                    fill="#38BDF8"
                  />
                )}
                <circle cx={hud.vanPos[0]} cy={hud.vanPos[1]} r="12" fill="#FACC15" stroke="#0F172A" strokeWidth="4" />
              </svg>
            </div>
          )}

          <div className="hud-bottom" style={{ flexDirection: 'column', alignItems: 'center' }}>
            {(hud.comedyBanner || hud.npcReaction || hud.missionNotice) && (
              <div className="notice-banner" data-testid="mission-notice">
                {hud.comedyBanner ?? hud.npcReaction ?? hud.missionNotice}
              </div>
            )}
            {hud.interactionPrompt && (
              <div className="prompt-pill" data-testid="interaction-prompt">
                {hud.interactionPrompt}
              </div>
            )}
            {!hud.showTouchControls && (
              <div className="controls-bar">
                {hud.mode === 'driving'
                  ? 'W/S: Gas/Rev · A/D: Steer · Shift: Boost · Space: Drift · H: Horn · R: Reset · E: Exit Van'
                  : 'WASD: Move · Shift: Sprint · Space: Jump · E: Interact/Deliver · G: Drop/Throw'}
              </div>
            )}
          </div>
        </div>
      )}

      {hud && hud.screen === 'playing' && hud.showTouchControls && engine && modal === 'none' && (
        <MobileControls
          input={engine.input}
          mode={hud.mode}
          vanOverturned={hud.vanOverturned}
          tiltSteerEnabled={Boolean(hud.tiltSteerEnabled)}
        />
      )}

      {hud && modal === 'missions' && (
        <MissionBoardModal
          unlockedMissionIds={hud.unlockedMissionIds}
          activeMissionId={hud.mission?.missionId ?? null}
          onAccept={(id) => {
            setModal('none');
            engine?.acceptMission(id);
          }}
          onClose={() => setModal('none')}
        />
      )}

      {hud && modal === 'garage' && (
        <GarageModal
          money={hud.money}
          upgrades={hud.upgrades}
          onBuy={(id) => engine?.buyUpgrade(id)}
          onClose={() => setModal('none')}
        />
      )}

      {hud && modal === 'settings' && (
        <SettingsModal
          quality={hud.quality}
          showTouchControls={hud.showTouchControls}
          touchMode={hud.touchMode ?? 'auto'}
          tiltSteerEnabled={Boolean(hud.tiltSteerEnabled)}
          audio={hud.audio}
          onQualityChange={(q) => engine?.setQuality(q)}
          onToggleTouch={() => engine?.setShowTouchControls(!hud.showTouchControls)}
          onSetTouchMode={(m) => engine?.setTouchMode(m)}
          onToggleTiltSteer={() => engine?.setTiltSteerEnabled(!hud.tiltSteerEnabled)}
          onAudioChange={(next) => engine?.updateAudioSettings(next)}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'howto' && (
        <HowToPlayModal
          showTouchControls={Boolean(hud?.showTouchControls)}
          onClose={() => setModal('none')}
        />
      )}

      {hud && hud.screen === 'results' && hud.lastResult && modal === 'none' && (
        <ResultScreen
          result={hud.lastResult}
          onContinue={() => engine?.setScreen('playing')}
          onRetry={() => engine?.retryLastMission()}
        />
      )}

      {hud && hud.screen === 'menu' && modal === 'none' && (
        <div className="overlay-backdrop" data-testid="main-menu">
          <div className="menu-panel">
            <div>
              <h1 className="game-logo">DELIVERY GONE WRONG</h1>
              <p className="game-tagline">
                Oopsville Time-Attack Courier Racing
              </p>
            </div>

            {hud.hasSavedGame && (
              <button
                type="button"
                className="btn btn-primary"
                data-testid="continue-button"
                onClick={() => engine?.continueGame()}
              >
                Continue Career (${hud.money} · {hud.unlockedMissionIds.length}/12 Races)
              </button>
            )}

            <button
              type="button"
              className={hud.hasSavedGame ? 'btn btn-secondary' : 'btn btn-primary'}
              data-testid="play-button"
              onClick={() => engine?.startNewGame()}
            >
              Race Now
            </button>

            <div className="hud-actions">
              <button
                type="button"
                className="btn btn-ghost"
                style={{ flex: 1 }}
                data-testid="menu-garage-btn"
                onClick={() => setModal('garage')}
              >
                Garage
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ flex: 1 }}
                data-testid="menu-settings-btn"
                onClick={() => setModal('settings')}
              >
                Settings
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ flex: 1 }}
                data-testid="menu-howto-btn"
                onClick={() => setModal('howto')}
              >
                How to Play
              </button>
            </div>
          </div>
        </div>
      )}

      {hud && hud.screen === 'paused' && modal === 'none' && (
        <div className="overlay-backdrop" data-testid="pause-menu">
          <div className="menu-panel">
            <h2 className="game-logo">PAUSED</h2>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => engine?.setScreen('playing')}
            >
              Resume
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => engine?.retryLastMission()}
            >
              Restart Mission
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setModal('settings')}
            >
              Settings
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => engine?.setScreen('menu')}
            >
              Return to Main Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
