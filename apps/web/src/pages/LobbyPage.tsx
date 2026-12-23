import {
  COLOR_PREFS,
  MATCH_PRIVACY,
  TIME_PRESETS,
  type ColorPref,
  type MatchPrivacy,
} from '@chess/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { AiMatchForm } from '../components/AiMatchForm.js';
import { QueuePanel } from '../components/QueuePanel.js';
import { errorText } from '../errors.js';
import { TimePicker } from '../components/TimePicker.js';
import { MusicToggle } from '../components/SoundControls.js';
import { hrefOf, navigate } from '../router.js';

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
  const [privacy, setPrivacy] = useState<MatchPrivacy>('friends');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const room = await api.createRoom({
        timeControl: TIME_PRESETS[preset]!,
        colorPref,
        laws,
        privacy,
      });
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
      <div className="lobby-top">
        <a className="button" href={hrefOf({ name: 'tutorial' })}>
          {t('web.tutorial.invite')}
        </a>
        <MusicToggle />
      </div>
      <QueuePanel />
      <form className="card create-form" onSubmit={(e) => void create(e)}>
        <h1>{t('web.lobby.createTitle')}</h1>
        <TimePicker name="time" value={preset} onChange={setPreset} />
        <fieldset className="tiles">
          <legend>{t('web.lobby.color')}</legend>
          {COLOR_PREFS.map((c) => (
            <label key={c} className="tile">
              <input
                type="radio"
                name="color"
                value={c}
                checked={colorPref === c}
                onChange={() => setColorPref(c)}
              />
              <span>{t(COLOR_KEYS[c])}</span>
            </label>
          ))}
        </fieldset>
        <label className="inline">
          <input type="checkbox" checked={laws} onChange={(e) => setLaws(e.target.checked)} />
          {t('web.lobby.laws')}
        </label>
        <label>
          {t('web.lobby.privacy')}
          <select value={privacy} onChange={(e) => setPrivacy(e.target.value as MatchPrivacy)}>
            {MATCH_PRIVACY.map((p) => (
              <option key={p} value={p}>
                {t(`web.lobby.privacyOption.${p}`)}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="primary" disabled={busy}>
          {t('web.lobby.create')}
        </button>
      </form>
      <form className="card join-form" onSubmit={join}>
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
