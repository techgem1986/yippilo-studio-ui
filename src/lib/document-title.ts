import { useEffect } from 'react';

/** One document title per screen (A11Y-007): "<Page> · Yippilo Studio". `null` leaves it alone. */
export function useDocumentTitle(title: string | null) {
  useEffect(() => {
    if (title) document.title = `${title} · Yippilo Studio`;
  }, [title]);
}
