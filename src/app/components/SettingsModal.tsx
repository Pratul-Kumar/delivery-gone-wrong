import React from 'react';
import type { QualityPreset } from '../../game/core/GameTypes';
import type { AudioSettings } from '../../game/audio/SoundManager';

interface SettingsModalProps {
  quality: QualityPreset;
  audio: AudioSettings;
  showTouchControls: boolean;
  touchMode?: 'auto' | 'on' | 'off';
  tiltSteerEnabled?: boolean;
  onQualityChange: (q: QualityPreset) => void;
  onAudioChange: (partial: Partial<AudioSettings>) => void;
  onToggleTouch: () => void;
  onSetTouchMode?: (mode: 'auto' | 'on' | 'off') => void;
  onToggleTiltSteer?: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  quality,
  audio,
  showTouchControls,
  touchMode = 'auto',
  tiltSteerEnabled = false,
  onQualityChange,
  onAudioChange,
  onToggleTouch,
  onSetTouchMode,
  onToggleTiltSteer,
  onClose,
}) => {
  return (
    <div className="overlay-backdrop" data-testid="settings-modal">
      <div className="menu-panel" style={{ width: 'min(480px, 100%)' }}>
        <div className="setting-row">
          <h2 className="game-logo" style={{ fontSize: 22 }}>
            SETTINGS
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="setting-row">
          <span>Graphics Quality</span>
          <div className="segmented">
            {(['low', 'medium', 'high'] as QualityPreset[]).map((q) => (
              <button
                key={q}
                type="button"
                className={`btn btn-sm ${quality === q ? 'btn-primary active' : 'btn-ghost'}`}
                onClick={() => onQualityChange(q)}
              >
                {q.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <span>Touch Controls</span>
          {onSetTouchMode ? (
            <div className="segmented">
              {(['auto', 'on', 'off'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  data-testid={`touch-mode-${m}`}
                  className={`btn btn-sm ${touchMode === m ? 'btn-primary active' : 'btn-ghost'}`}
                  onClick={() => onSetTouchMode(m)}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
          ) : (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onToggleTouch}>
              {showTouchControls ? 'ON' : 'OFF'}
            </button>
          )}
        </div>

        {onToggleTiltSteer && (
          <div className="setting-row">
            <span>Tilt-to-Steer (Phone)</span>
            <button
              type="button"
              className={`btn btn-sm ${tiltSteerEnabled ? 'btn-primary' : 'btn-ghost'}`}
              data-testid="toggle-tilt-steer"
              onClick={onToggleTiltSteer}
            >
              {tiltSteerEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        )}

        <div className="setting-row">
          <span>Master Mute</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onAudioChange({ muted: !audio.muted })}
          >
            {audio.muted ? 'MUTED' : 'SOUND ON'}
          </button>
        </div>

        <div className="setting-row">
          <span>Meme Stop Audio</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            data-testid="toggle-meme-audio"
            onClick={() => onAudioChange({ memeAudioEnabled: audio.memeAudioEnabled === false })}
          >
            {audio.memeAudioEnabled === false ? 'OFF' : 'ON'}
          </button>
        </div>

        <div className="setting-row">
          <span>SFX Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.sfxVolume}
            onChange={(e) => onAudioChange({ sfxVolume: Number(e.target.value) })}
          />
        </div>

        <div className="setting-row">
          <span>Music Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.musicVolume}
            onChange={(e) => onAudioChange({ musicVolume: Number(e.target.value) })}
          />
        </div>
      </div>
    </div>
  );
};
