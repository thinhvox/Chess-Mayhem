import { TIME_PRESETS } from '@chess/shared';
import { useTranslation } from 'react-i18next';

export interface TimePickerProps {
  /** Radio group name: must be unique on the page. */
  readonly name: string;
  /** Index into TIME_PRESETS. */
  readonly value: number;
  onChange(index: number): void;
}

/** Time control as a row of tiles ("10 + 5"); the full wording is the accessible name. */
export function TimePicker({ name, value, onChange }: TimePickerProps) {
  const { t } = useTranslation();
  return (
    <fieldset className="tiles time-picker">
      <legend>{t('web.lobby.timeControl')}</legend>
      {TIME_PRESETS.map((tc, i) => {
        const minutes = tc.initialMs / 60_000;
        const seconds = tc.incrementMs / 1000;
        return (
          <label key={i} className="tile">
            <input
              type="radio"
              name={name}
              value={i}
              checked={value === i}
              aria-label={t('web.lobby.preset', { minutes, seconds })}
              onChange={() => onChange(i)}
            />
            <span aria-hidden="true">{`${minutes} + ${seconds}`}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
