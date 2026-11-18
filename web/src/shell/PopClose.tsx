/** A pop-up panel's own way out: a visible ✕ that closes it. Esc and a click outside also close a panel, but on a small
    window the panel covers nearly everything and a keyboard may not be at hand, so the panel never relies on them. */
export function PopClose({ target, label }: { target: string; label: string }) {
  return <button type="button" className="sq-btn sq-popclose" data-kind="quiet" popoverTarget={target} popoverTargetAction="hide" aria-label={`Close ${label}`} title="Close (Esc)">✕</button>;
}
