import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';

/**
 * Tableau de leçon. S'il ne tient pas dans la largeur disponible, ses lignes
 * se déplient : chaque case passe sous le nom de sa colonne. Rien ne reste
 * caché derrière un défilement que personne ne devine.
 */
export const LessonTable = ({ children }: { children?: ReactNode }) => {
  const wrap = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = wrap.current;
    if (!box) return;
    const heads = Array.from(box.querySelectorAll('thead th'), (th) => th.textContent ?? '');
    box.querySelectorAll('tbody tr').forEach((row) =>
      Array.from(row.children).forEach((cell, i) => cell.setAttribute('data-label', heads[i] ?? '')));

    let width = -1;
    const fit = () => {
      if (box.clientWidth === width) return;
      width = box.clientWidth;
      box.classList.remove('is-stacked');
      box.classList.toggle('is-stacked', box.scrollWidth > box.clientWidth + 1);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    // Les polices arabes arrivent parfois après le premier calcul.
    void document.fonts?.ready.then(() => { width = -1; fit(); });
    return () => observer.disconnect();
  }, [children]);

  return (
    <div className="lesson-table-wrap" ref={wrap}>
      <table className="lesson-table">{children}</table>
    </div>
  );
};
