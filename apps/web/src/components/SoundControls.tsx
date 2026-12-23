import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { play, soundSettings } from '../sound.js';

const useSoundSettings = () => useSyncExternalStore(soundSettings.subscribe, soundSettings.get);

/** Mute button next to the board. */
export function SoundToggle() {
  const { t } = useTranslation();
  const { muted } = useSoundSettings();
  return (
    <button
      type="button"
      aria-pressed={!muted}
      onClick={() => {
        soundSettings.set({ muted: !muted });
        play('move');
      }}
    >
      {t(muted ? 'web.sound.off' : 'web.sound.on')}
    </button>
  );
}

/** Settings page: volume and mute (kept in this browser). */
export function SoundSettingsCard() {
  const { t } = useTranslation();
  const { muted, volume } = useSoundSettings();
  return (
    <section className="card" aria-labelledby="sound-title">
      <h2 id="sound-title">{t('web.sound.title')}</h2>
      <label className="inline">
        <input
          type="checkbox"
          checked={!muted}
          onChange={(e) => soundSettings.set({ muted: !e.target.checked })}
        />
        {t('web.sound.enable')}
      </label>
      <label>
        {t('web.sound.volume', { volume })}
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={volume}
          disabled={muted}
          onChange={(e) => soundSettings.set({ volume: Number(e.target.value) })}
          onPointerUp={() => play('move')}
          onKeyUp={() => play('move')}
        />
      </label>
      <small>{t('web.sound.hint')}</small>
    </section>
  );
}
