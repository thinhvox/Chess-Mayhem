import type { Notification } from '@chess/shared';
import { useTranslation } from 'react-i18next';
import { hrefOf } from '../router.js';
import { Avatar } from './Avatar.js';

export type RoomInvite = Extract<Notification, { type: 'room_invite' }>;

/** A friend's invitation to play: large, and it stays until it is answered. */
export function InviteCard(props: { readonly invite: RoomInvite; onDismiss(): void }) {
  const { t } = useTranslation();
  const { from, code } = props.invite;
  return (
    <div className="invite-card" role="alertdialog" aria-labelledby="invite-text">
      <Avatar id={from.avatar} />
      <p id="invite-text">{t('web.notify.roomInvite', { username: from.username })}</p>
      <div className="invite-actions">
        <a
          className="button primary"
          href={hrefOf({ name: 'join', code })}
          onClick={props.onDismiss}
        >
          {t('web.notify.joinRoom')}
        </a>
        <button type="button" onClick={props.onDismiss}>
          {t('web.notify.dismissInvite')}
        </button>
      </div>
    </div>
  );
}
