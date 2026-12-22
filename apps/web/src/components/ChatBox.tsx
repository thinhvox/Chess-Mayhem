import {
  CHAT_EDIT_WINDOW_MS,
  CHAT_MAX_LENGTH,
  CHAT_RECALL_WINDOW_MS,
  type ChatMessage,
} from '@chess/shared';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api.js';
import { errorText } from '../errors.js';
import { getSocket } from '../socket.js';

/** A direct conversation with a friend, or the chat of a match (PLAN-M6 E-06). */
export type ChatTarget = { readonly to: string } | { readonly matchId: string };

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Whether a message belongs to this conversation. */
export function inConversation(m: ChatMessage, target: ChatTarget): boolean {
  if ('matchId' in target) return m.matchId === target.matchId;
  return m.matchId === null && (same(m.from.username, target.to) || same(m.to.username, target.to));
}

/** Adds or replaces a message, keeping the list in time order. */
export function upsertMessage(list: readonly ChatMessage[], m: ChatMessage): ChatMessage[] {
  const rest = list.filter((x) => x.id !== m.id);
  return [...rest, m].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

const TYPING_SHOW_MS = 3_000;
const TYPING_SEND_EVERY_MS = 2_000;

export function ChatBox({ target, me }: { readonly target: ChatTarget; readonly me: string }) {
  const { t, i18n } = useTranslation();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [older, setOlder] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState<string | null>(null);
  const lastTyping = useRef(0);
  const key = 'matchId' in target ? `m:${target.matchId}` : `d:${target.to}`;

  useEffect(() => {
    let alive = true;
    const load = 'matchId' in target ? api.matchChat(target.matchId) : api.directChat(target.to);
    load
      .then((page) => {
        if (!alive) return;
        setMessages([...page.messages]);
        setOlder(page.nextBefore);
        if ('to' in target) void api.markRead(target.to).catch(() => undefined);
      })
      .catch((err: unknown) => alive && setError(errorText(t, err)));
    const socket = getSocket();
    const onMessage = (m: ChatMessage) => {
      if (!inConversation(m, target)) return;
      setMessages((list) => upsertMessage(list, m));
      if ('to' in target && !same(m.from.username, me)) {
        void api.markRead(target.to).catch(() => undefined);
      }
    };
    const onUpdate = (m: ChatMessage) => {
      if (inConversation(m, target)) setMessages((list) => upsertMessage(list, m));
    };
    let hide: ReturnType<typeof setTimeout> | undefined;
    const onTyping = (p: { from: string; matchId: string | null }) => {
      const mine =
        'matchId' in target
          ? p.matchId === target.matchId
          : p.matchId === null && same(p.from, target.to);
      if (!mine) return;
      setTyping(p.from);
      clearTimeout(hide);
      hide = setTimeout(() => setTyping(null), TYPING_SHOW_MS);
    };
    socket.on('chat:message', onMessage);
    socket.on('chat:update', onUpdate);
    socket.on('chat:typing', onTyping);
    return () => {
      alive = false;
      clearTimeout(hide);
      socket.off('chat:message', onMessage);
      socket.off('chat:update', onUpdate);
      socket.off('chat:typing', onTyping);
    };
    // `key` identifies the target (the object itself may be recreated on every render).
  }, [key, me, t]);

  const loadOlder = async () => {
    if (!older) return;
    try {
      const page =
        'matchId' in target
          ? await api.matchChat(target.matchId, older)
          : await api.directChat(target.to, older);
      setMessages((list) => [...page.messages, ...list]);
      setOlder(page.nextBefore);
    } catch (err) {
      setError(errorText(t, err));
    }
  };

  const onType = (value: string) => {
    setText(value);
    const now = Date.now();
    if (value && now - lastTyping.current > TYPING_SEND_EVERY_MS) {
      lastTyping.current = now;
      getSocket().emit('chat:typing', target, () => undefined);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setError(null);
    try {
      const m = editing
        ? await api.editChat(editing, text)
        : await api.sendChat({ ...target, text });
      setMessages((list) => upsertMessage(list, m));
      setText('');
      setEditing(null);
    } catch (err) {
      setError(errorText(t, err));
    }
  };

  const recall = async (id: string) => {
    try {
      const m = await api.recallChat(id);
      setMessages((list) => upsertMessage(list, m));
    } catch (err) {
      setError(errorText(t, err));
    }
  };

  const now = Date.now();
  return (
    <section className="chat card" aria-label={t('web.chat.title')}>
      {older && (
        <button type="button" className="link-button" onClick={() => void loadOlder()}>
          {t('web.chat.older')}
        </button>
      )}
      <ol className="chat-messages">
        {messages.length === 0 && <li className="muted">{t('web.chat.empty')}</li>}
        {messages.map((m) => {
          const own = same(m.from.username, me);
          const age = now - Date.parse(m.createdAt);
          return (
            <li key={m.id} className={own ? 'own' : 'theirs'}>
              <span className="chat-meta">
                {m.from.username} ·{' '}
                {new Date(m.createdAt).toLocaleTimeString(i18n.language, {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              {m.removed ? (
                <em className="muted">{t('web.chat.removed')}</em>
              ) : m.recalled ? (
                <em className="muted">{t('web.chat.recalled')}</em>
              ) : (
                <p className="chat-text">{m.text}</p>
              )}
              <span className="chat-meta">
                {m.editedAt && !m.recalled && !m.removed && t('web.chat.edited')}
                {own && !m.recalled && !m.removed && ` ${t(`web.chat.status.${m.status}`)}`}
              </span>
              {own && !m.recalled && !m.removed && (
                <span className="chat-actions">
                  {age < CHAT_EDIT_WINDOW_MS && (
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        setEditing(m.id);
                        setText(m.text ?? '');
                      }}
                    >
                      {t('web.chat.edit')}
                    </button>
                  )}
                  {age < CHAT_RECALL_WINDOW_MS && (
                    <button type="button" className="link-button" onClick={() => void recall(m.id)}>
                      {t('web.chat.recall')}
                    </button>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {typing && <p className="muted typing">{t('web.chat.typing', { username: typing })}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <form onSubmit={(e) => void submit(e)} className="chat-form">
        <label className="sr-only" htmlFor={`chat-${key}`}>
          {t('web.chat.message')}
        </label>
        <input
          id={`chat-${key}`}
          value={text}
          maxLength={CHAT_MAX_LENGTH}
          placeholder={t('web.chat.placeholder')}
          onChange={(e) => onType(e.target.value)}
        />
        <button type="submit">{t(editing ? 'web.chat.save' : 'web.chat.send')}</button>
        {editing && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setText('');
            }}
          >
            {t('web.chat.cancel')}
          </button>
        )}
      </form>
    </section>
  );
}
