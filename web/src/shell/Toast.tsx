import { useEffect, useState } from 'react';
import { useProgress } from '../state/store';

/** how long a message stays up (a reading time, not a motion value: the entrance itself comes from the motion tokens) */
const SHOWN_MS = 3600;

/* THE TOAST. The engine speaks through toast() (a rank reached, a lab passed, "already unlocked") and the store uses
   it for a save that failed. The newest message replaces the one before it. It is a status line: it never takes
   focus or a click, and what it says is always rendered as text. */
export function ToastHost() {
  const { toast } = useProgress();
  const [gone, setGone] = useState(0);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setGone(toast.id), SHOWN_MS);
    return () => clearTimeout(t);
  }, [toast]);
  if (!toast || toast.id === gone) return null;
  return <div key={toast.id} className="sq-toast" role="status">{toast.msg}</div>;
}
