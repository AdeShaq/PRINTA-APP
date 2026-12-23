import { useEffect, useState } from 'react';
import { lockRemaining } from '../services/authGuard';

/** Seconds left on a form's lock, ticking down once a second. */
export function useLockout(form: string): [number, () => void] {
    const [left, setLeft] = useState(() => lockRemaining(form));
    useEffect(() => {
        if (left <= 0) return;
        const t = window.setInterval(() => setLeft(lockRemaining(form)), 1000);
        return () => window.clearInterval(t);
    }, [form, left > 0]); // eslint-disable-line react-hooks/exhaustive-deps
    return [left, () => setLeft(lockRemaining(form))];
}
