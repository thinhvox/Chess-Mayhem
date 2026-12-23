import type { ChatMessage, Notification } from '@chess/shared';
import type { TFunction } from 'i18next';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToasts } from '../hooks.js';
import { hrefOf } from '../router.js';
import { getSocket } from '../socket.js';
import { play } from '../sound.js';
import { InviteCard, type RoomInvite } from './InviteCard.js';
import { Toasts, type Toast } from './Toasts.js';

/** Text and link of a realtime notification (PLAN-M6 E-07). */
export function notificationToast(
  t: TFunction,
  n: Notification,
): { text: string; link?: NonNullable<Toast['link']> } {
  switch (n.type) {
    case 'friend_request':
      return {
        text: t('web.notify.friendRequest', { username: n.from.username }),
        link: { href: hrefOf({ name: 'friends' }), text: t('web.notify.openFriends') },
      };
    case 'friend_accepted':
      return { text: t('web.notify.friendAccepted', { username: n.by.username }) };
    case 'room_invite':
      return {
        text: t('web.notify.roomInvite', { username: n.from.username }),
        link: { href: hrefOf({ name: 'join', code: n.code }), text: t('web.notify.joinRoom') },
      };
    case 'staff_alert':
      return { text: t('web.notify.staffAlert', { username: n.username, count: n.openReports }) };
    case 'sanction':
      return { text: t(`web.notify.sanction.${n.sanction}`) };
    case 'analysis_done':
      return {
        text: t('web.notify.analysisDone', { level: t(`web.analysis.level.${n.level}`) }),
        link: {
          href: hrefOf({ name: 'replay', id: n.matchId }),
          text: t('web.notify.openAnalysis'),
        },
      };
  }
}

/**
 * Keeps the socket open while logged in (so friends see me online) and shows notifications:
 * friend requests, accepted requests, room invites and new direct messages, except for the
 * conversation already open.
 */
export function Notifications({ me }: { readonly me: string }) {
  const { t } = useTranslation();
  const { toasts, push } = useToasts(10_000);
  const [invite, setInvite] = useState<RoomInvite | null>(null);
  useEffect(() => {
    const socket = getSocket();
    const onNotify = (n: Notification) => {
      if (n.type === 'room_invite') {
        setInvite(n); // the latest one; an older room is most likely gone
        return play('invite');
      }
      const { text, link } = notificationToast(t, n);
      push(text, 'info', link);
    };
    const onMessage = (m: ChatMessage) => {
      if (m.matchId !== null || m.from.username.toLowerCase() === me.toLowerCase()) return;
      if (window.location.hash === hrefOf({ name: 'chat', username: m.from.username })) return;
      push(t('web.notify.message', { username: m.from.username }), 'info', {
        href: hrefOf({ name: 'chat', username: m.from.username }),
        text: t('web.notify.openChat'),
      });
    };
    socket.on('notify', onNotify);
    socket.on('chat:message', onMessage);
    return () => {
      socket.off('notify', onNotify);
      socket.off('chat:message', onMessage);
    };
  }, [me, push, t]);
  return (
    <>
      {invite && <InviteCard invite={invite} onDismiss={() => setInvite(null)} />}
      <Toasts toasts={toasts} />
    </>
  );
}
