import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { remarkTables } from '../utils/remarkTables';
import { Lightbulb, AlertTriangle, Info } from 'lucide-react';
import { MixedText, ArabicText } from './ArabicText';
import SpeakButton from './SpeakButton';
import { LessonTable } from './LessonTable';
import { isArabicOnly, isMarkOnly } from '../utils/richText';
import { hasAudio } from '../utils/speech';
import { LETTER_NAMES } from '../data/letterNames';
import './LessonBody.css';

/* ──────────────────────────────────────────────────────────────────────────
   Corps d'une leçon.

   Le sommaire utilisait des ancres `href="#section-0"`. L'application tourne
   en HashRouter : le routeur interprétait ce fragment comme une URL et
   quittait la page au lieu de faire défiler. On passe donc par de vrais
   boutons qui appellent scrollIntoView.
────────────────────────────────────────────────────────────────────────── */

/** Sections dont le titre appelle un encadré plutôt qu'un simple titre. */
const CALLOUTS = [
  { match: /astuce|conseil|pour s.entra|comment s.entra|m[ée]morisation/i, kind: 'tip', icon: Lightbulb },
  { match: /attention|piège|erreur|ne pas confondre/i, kind: 'warn', icon: AlertTriangle },
  { match: /règle|à retenir|points? cl[ée]s|r[ée]capitulatif/i, kind: 'info', icon: Info },
] as const;

const calloutFor = (title: string) => CALLOUTS.find((c) => c.match.test(title)) ?? null;

/** Titre lisible d'une section : le markdown en est retiré. */
const clean = (line: string) =>
  line.replace(/^##\s*/, '').replace(/\*\*/g, '').replace(/\(.*?\)/g, '').trim();

/** Texte brut d'un nœud markdown, pour décider d'un traitement. */
const plain = (node: unknown): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(plain).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return plain((node as { props: { children?: unknown } }).props.children);
  }
  return '';
};

const LessonBody = ({ markdown }: { markdown: string }) => {
  /* Chaque section est repérée par la ligne du titre dans le markdown.
     C'est une donnée du texte source, pas un compteur de rendu : le parseur
     la donne aussi bien ici que dans le composant `h2`, les deux côtés
     tombent donc toujours d'accord, même quand deux sections d'une leçon
     portent exactement le même titre. */
  const sections = useMemo(
    () =>
      markdown
        .split('\n')
        .map((line, i) => ({ line: i + 1, title: clean(line), heading: line.startsWith('## ') }))
        .filter((s) => s.heading),
    [markdown],
  );

  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  /* Surligne la section qu'on est en train de lire. */
  useEffect(() => {
    if (sections.length < 2 || !root.current) return;
    const rank = new Map(sections.map((s, i) => [`sec-${s.line}`, i]));
    const headings = Array.from(root.current.querySelectorAll<HTMLElement>('.lesson-h2'));
    if (!headings.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!visible) return;
        const i = rank.get(visible.target.id);
        if (i !== undefined) setActive(i);
      },
      // La bande de détection s'arrête haut dans la fenêtre : la section
      // « active » est celle qu'on vient d'atteindre, pas celle du bas d'écran.
      { rootMargin: '-140px 0px -65% 0px', threshold: 0 },
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [sections]);

  /* La pastille active reste visible : sur un téléphone, la barre défile. */
  const bar = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = bar.current;
    const item = list?.children[active] as HTMLElement | undefined;
    if (list && item) {
      list.scrollTo({ left: item.offsetLeft - (list.clientWidth - item.clientWidth) / 2, behavior: 'smooth' });
    }
  }, [active]);

  const goTo = useCallback((index: number, line: number) => {
    const target = document.getElementById(`sec-${line}`);
    if (!target) return;
    setActive(index);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, []);

  return (
    <div className="lesson-body" ref={root}>
      {sections.length > 1 && (
        <nav className="lesson-toc" aria-label="Sections de la leçon">
          <ol ref={bar}>
            {sections.map((s, i) => (
              <li key={s.line}>
                <button
                  type="button"
                  className={i === active ? 'is-active' : undefined}
                  aria-current={i === active ? 'true' : undefined}
                  onClick={() => goTo(i, s.line)}
                >
                  <span className="lesson-toc__num">{i + 1}</span>
                  {s.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <ReactMarkdown
        remarkPlugins={[remarkTables]}
        components={{
          h2: ({ children, node }) => {
            const callout = calloutFor(plain(children));
            const line = node?.position?.start.line;
            return (
              <h2
                id={line ? `sec-${line}` : undefined}
                className={callout ? `lesson-h2 lesson-h2--${callout.kind}` : 'lesson-h2'}
              >
                {callout && <callout.icon size={20} aria-hidden="true" />}
                <span><MixedText>{children}</MixedText></span>
              </h2>
            );
          },

          h3: ({ children }) => <h3 className="lesson-h3"><MixedText>{children}</MixedText></h3>,
          p: ({ children }) => <p className="lesson-p"><MixedText>{children}</MixedText></p>,
          ul: ({ children }) => <ul className="lesson-list">{children}</ul>,
          ol: ({ children }) => <ol className="lesson-list">{children}</ol>,
          li: ({ children }) => <li><MixedText>{children}</MixedText></li>,

          strong: ({ children }) => {
            const text = plain(children).trim();
            // Un exemple arabe mis en valeur s'écoute.
            if (isArabicOnly(text) && !isMarkOnly(text)) {
              return (
                <span className="ar-example">
                  <ArabicText size="1.5rem">{text}</ArabicText>
                  {hasAudio(text) && <SpeakButton text={text} size="sm" />}
                </span>
              );
            }
            return <strong className="lesson-strong"><MixedText>{children}</MixedText></strong>;
          },
          em: ({ children }) => <em><MixedText>{children}</MixedText></em>,

          a: ({ children, href }) => <a className="lesson-link" href={href}>{children}</a>,

          code: ({ children }) => <code className="lesson-code">{children}</code>,

          table: ({ children }) => <LessonTable>{children}</LessonTable>,
          th: ({ children }) => <th><MixedText>{children}</MixedText></th>,
          td: ({ children }) => {
            const text = plain(children).trim();
            if (isArabicOnly(text) && !isMarkOnly(text)) {
              const spoken = LETTER_NAMES[text] ?? text;
              return (
                <td className="is-arabic">
                  <span className="td-ar">
                    <ArabicText size="1.4rem">{text}</ArabicText>
                    {hasAudio(spoken) && <SpeakButton text={spoken} size="sm" />}
                  </span>
                </td>
              );
            }
            return <td><MixedText size="1.35em">{children}</MixedText></td>;
          },

          blockquote: ({ children }) => <div className="lesson-quote">{children}</div>,
          hr: () => <hr className="lesson-hr" />,
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
};

export default LessonBody;
