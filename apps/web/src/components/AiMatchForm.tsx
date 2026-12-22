import { AI_LEVELS, COLOR_PREFS, TIME_PRESETS, type ColorPref } from '@chess/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { errorText } from '../errors.js';
import { navigate } from '../router.js';

type Level = (typeof AI_LEVELS)[number];
const COLOR_KEYS: Record<ColorPref, string> = {
  white: 'web.lobby.colorWhite',
  black: 'web.lobby.colorBlack',
  random: 'web.lobby.colorRandom',
};

/** Lobby card: a game against the computer starts at once (PLAN-M4 A-05). */
export function AiMatchForm() {
  const { t } = useTranslation();
  const [level, setLevel] = useState<Level>('easy');
  const [preset, setPreset] = useState(2);
  const [colorPref, setColorPref] = useState<ColorPref>('white');
  const [laws, setLaws] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const id = await api.createAiMatch({
        level,
        timeControl: TIME_PRESETS[preset]!,
        colorPref,
        laws,
      });
      navigate({ name: 'match', id });
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card ai-form" onSubmit={(e) => void start(e)}>
      <h2>{t('web.lobby.aiTitle')}</h2>
      <fieldset>
        <legend>{t('web.lobby.aiLevel')}</legend>
        {AI_LEVELS.map((l) => (
          <label key={l} className="inline">
            <input
              type="radio"
              name="ai-level"
              value={l}
              checked={level === l}
              onChange={() => setLevel(l)}
            />
            {t(`web.bot.${l}`)}
          </label>
        ))}
      </fieldset>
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
              name="ai-color"
              value={c}
              checked={colorPref === c}
              onChange={() => setColorPref(c)}
            />
            {t(COLOR_KEYS[c])}
          </label>
        ))}
      </fieldset>
      <label className="inline">
        <input
          type="checkbox"
          name="ai-laws"
          checked={laws}
          onChange={(e) => setLaws(e.target.checked)}
        />
        {t('web.lobby.laws')}
      </label>
      <small>{t('web.lobby.aiHint')}</small>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy}>
        {t('web.lobby.aiStart')}
      </button>
    </form>
  );
}
