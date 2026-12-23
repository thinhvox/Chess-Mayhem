import { useEffect, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { music } from '../music.js';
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

const useMusicSettings = () => useSyncExternalStore(music.subscribe, music.get);

/** Music on/off, in the lobby. */
export function MusicToggle() {
  const { t } = useTranslation();
  const { on } = useMusicSettings();
  return (
    <button type="button" aria-pressed={on} onClick={() => music.set({ on: !on })}>
      {t(on ? 'web.music.on' : 'web.music.off')}
    </button>
  );
}

/** Settings page: background music, apart from the game sounds. */
export function MusicSettingsCard() {
  const { t } = useTranslation();
  const { on, volume } = useMusicSettings();
  // Heard while it is being set, although this page has no music otherwise.
  useEffect(() => () => music.want(false), []);
  return (
    <section className="card" aria-labelledby="music-title">
      <h2 id="music-title">{t('web.music.title')}</h2>
      <label className="inline">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            music.set({ on: e.target.checked });
            music.want(true);
          }}
        />
        {t('web.music.enable')}
      </label>
      <label>
        {t('web.music.volume', { volume })}
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={volume}
          disabled={!on}
          onChange={(e) => {
            music.set({ volume: Number(e.target.value) });
            music.want(true);
          }}
        />
      </label>
      <small>{t('web.music.hint')}</small>
    </section>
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
