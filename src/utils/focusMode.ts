import { useEffect } from 'react';

/** Masque la barre du bas sur téléphone tant que `active` est vrai : pendant un
 *  exercice ou un examen, la place revient à la question et au clavier. */
export function useFocusMode(active: boolean) {
  useEffect(() => {
    if (!active) return;
    document.body.dataset.focus = 'on';
    return () => { delete document.body.dataset.focus; };
  }, [active]);
}
