import { useTranslation } from 'react-i18next';
import { ChatBox } from '../components/ChatBox.js';
import { hrefOf } from '../router.js';

/** Direct messages with one friend (PLAN-M6 E-06). */
export function ChatPage({ username, me }: { readonly username: string; readonly me: string }) {
  const { t } = useTranslation();
  return (
    <div className="chat-page">
      <h1>{t('web.chat.with', { username })}</h1>
      <p>
        <a href={hrefOf({ name: 'friends' })}>{t('web.chat.backToFriends')}</a>
      </p>
      <ChatBox target={{ to: username }} me={me} />
    </div>
  );
}
