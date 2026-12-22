export interface Toast {
  readonly id: number;
  readonly text: string;
  readonly kind: 'info' | 'error';
  /** Optional link shown after the text (e.g. join a room a friend invited me to). */
  readonly link?: { readonly href: string; readonly text: string };
}

export function Toasts({ toasts }: { readonly toasts: readonly Toast[] }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast ${toast.kind}`}
          role={toast.kind === 'error' ? 'alert' : 'status'}
        >
          {toast.text}
          {toast.link && (
            <>
              {' '}
              <a href={toast.link.href}>{toast.link.text}</a>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
