import React from 'react';
import type { AudioSettings } from '../../game/audio/SoundManager';
import type { QualityPreset } from '../../game/core/GameTypes';

interface SettingsModalProps {
  quality: QualityPreset;
  showTouchControls: boolean;
  audio: AudioSettings;
  onQuality: (q: QualityPreset) => void;
  onToggleTouch: () => void;
  onAudioChange: (next: Partial<AudioSettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  quality,
  showTouchControls,
  audio,
  onQuality,
  onToggleTouch,
  onAudioChange,
  onClose,
}) => {
  return (
    <div className="overlay-backdrop" data-testid="settings-modal">
      <div className="menu-panel">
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
                className={`btn btn-ghost btn-sm ${quality === q ? 'active' : ''}`}
                onClick={() => onQuality(q)}
              >
                {q.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <span>On-Screen Touch Controls</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onToggleTouch}>
            {showTouchControls ? 'ON' : 'OFF'}
          </button>
        </div>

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
