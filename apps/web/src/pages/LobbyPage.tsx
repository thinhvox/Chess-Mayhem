import { COLOR_PREFS, TIME_PRESETS, type ColorPref } from '@chess/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { AiMatchForm } from '../components/AiMatchForm.js';
import { QueuePanel } from '../components/QueuePanel.js';
import { errorText } from '../errors.js';
import { navigate } from '../router.js';

const COLOR_KEYS: Record<ColorPref, string> = {
  white: 'web.lobby.colorWhite',
  black: 'web.lobby.colorBlack',
  random: 'web.lobby.colorRandom',
};

export function LobbyPage() {
  const { t } = useTranslation();
  const [preset, setPreset] = useState(2);
  const [colorPref, setColorPref] = useState<ColorPref>('random');
  const [laws, setLaws] = useState(true);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const room = await api.createRoom({ timeControl: TIME_PRESETS[preset]!, colorPref, laws });
      navigate({ name: 'room', code: room.code });
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    navigate({ name: 'join', code: code.trim().toUpperCase() });
  };

  return (
    <div className="lobby">
      <QueuePanel />
      <form className="card" onSubmit={(e) => void create(e)}>
        <h1>{t('web.lobby.createTitle')}</h1>
        <label>
          {t('web.lobby.timeControl')}
          <select value={preset} onChange={(e) => setPreset(Number(e.target.value))}>
            {TIME_PRESETS.map((tc, i) => (
              <option key={i} value={i}>
                {t('web.lobby.preset', {
                  minutes: tc.initialMs / 60_000,
                  seconds: tc.incrementMs / 1000,
                })}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>{t('web.lobby.color')}</legend>
          {COLOR_PREFS.map((c) => (
            <label key={c} className="inline">
              <input
                type="radio"
                name="color"
                value={c}
                checked={colorPref === c}
                onChange={() => setColorPref(c)}
              />
              {t(COLOR_KEYS[c])}
            </label>
          ))}
        </fieldset>
        <label className="inline">
          <input type="checkbox" checked={laws} onChange={(e) => setLaws(e.target.checked)} />
          {t('web.lobby.laws')}
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {t('web.lobby.create')}
        </button>
      </form>
      <form className="card" onSubmit={join}>
        <h2>{t('web.lobby.joinTitle')}</h2>
        <label>
          {t('web.lobby.code')}
          <input
            name="code"
            required
            minLength={8}
            maxLength={8}
            autoCapitalize="characters"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <small>{t('web.lobby.codeHint')}</small>
        </label>
        <button type="submit">{t('web.lobby.join')}</button>
      </form>
      <AiMatchForm />
    </div>
  );
}
