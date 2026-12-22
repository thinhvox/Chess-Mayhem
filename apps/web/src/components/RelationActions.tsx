import type { Relation } from '@chess/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { errorText } from '../errors.js';
import { hrefOf, navigate } from '../router.js';

/** Friend / block buttons on a profile, by how the viewer is related to it (PLAN-M6 E-04). */
export function RelationActions({
  username,
  relation,
  onChange,
}: {
  readonly username: string;
  readonly relation: Relation;
  readonly onChange: () => unknown;
}) {
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);
  if (relation === 'self') return null;

  const act = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      onChange();
    } catch (err) {
      setError(errorText(t, err));
    }
  };
  const block = () => {
    if (!window.confirm(t('web.friends.blockConfirm', { username }))) return;
    // A blocked profile is hidden (404), so go back to the friends page.
    void act(() => api.block(username)).then(() => navigate({ name: 'friends' }));
  };

  return (
    <div className="relation-actions">
      {relation === 'none' && (
        <button type="button" onClick={() => void act(() => api.sendFriendRequest(username))}>
          {t('web.friends.add')}
        </button>
      )}
      {relation === 'request_in' && (
        <button type="button" onClick={() => void act(() => api.sendFriendRequest(username))}>
          {t('web.friends.accept')}
        </button>
      )}
      {relation === 'request_out' && <span className="muted">{t('web.friends.pending')}</span>}
      {relation === 'friend' && (
        <>
          <span className="muted">{t('web.friends.isFriend')}</span>{' '}
          <a href={hrefOf({ name: 'chat', username })}>{t('web.friends.chat')}</a>
        </>
      )}{' '}
      <button type="button" onClick={block}>
        {t('web.friends.block')}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
