import { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Lightbulb, AlertTriangle, Info, ListTree } from 'lucide-react';
import { MixedText, ArabicText } from './ArabicText';
import SpeakButton from './SpeakButton';
import { hasArabic } from '../utils/arabic';
import { hasAudio } from '../utils/speech';
import './LessonBody.css';

/* ──────────────────────────────────────────────────────────────────────────
   Corps d'une leçon.

   Le markdown était rendu avec des styles en ligne : des tableaux nus, aucun
   repère visuel entre les sections, et des exemples arabes noyés dans le
   texte. Ici chaque élément a un rôle lisible — les tableaux deviennent de
   vraies grilles, les exemples ressortent et s'écoutent, et les sections
   « Astuce » ou « Attention » prennent la forme d'encadrés.
────────────────────────────────────────────────────────────────────────── */

/** Sections dont le titre appelle un encadré plutôt qu'un paragraphe. */
const CALLOUTS: { match: RegExp; kind: 'tip' | 'warn' | 'info'; icon: typeof Info }[] = [
  { match: /astuce|conseil|pour s.entra|comment s.entra|m[ée]morisation/i, kind: 'tip', icon: Lightbulb },
  { match: /attention|piège|erreur|ne pas confondre/i, kind: 'warn', icon: AlertTriangle },
  { match: /règle|à retenir|points? cl[ée]s|r[ée]capitulatif|pourquoi/i, kind: 'info', icon: Info },
];

const calloutFor = (title: string) => CALLOUTS.find((c) => c.match.test(title)) ?? null;

/** Titre lisible d'une section, pour le sommaire. */
const sectionTitles = (markdown: string) =>
  markdown
    .split('\n')
    .filter((l) => l.startsWith('## '))
    .map((l) => l.replace(/^##\s*/, '').trim());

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
  const sections = useMemo(() => sectionTitles(markdown), [markdown]);

  return (
    <div className="lesson-body">
      {/* Sommaire : utile dès que la leçon dépasse trois sections. */}
      {sections.length > 3 && (
        <nav className="lesson-toc" aria-label="Sections de la leçon">
          <div className="lesson-toc__head"><ListTree size={15} /> Dans cette leçon</div>
          <ol>
            {sections.map((title, i) => (
              <li key={i}><a href={`#section-${i}`}>{title}</a></li>
            ))}
          </ol>
        </nav>
      )}

      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h2: ({ children }) => {
            const title = plain(children);
            const index = sections.indexOf(title.trim());
            const callout = calloutFor(title);
            return (
              <h2
                id={index >= 0 ? `section-${index}` : undefined}
                className={callout ? `lesson-h2 lesson-h2--${callout.kind}` : 'lesson-h2'}
              >
                {callout && <callout.icon size={18} />}
                <span><MixedText size="1.4rem">{children}</MixedText></span>
              </h2>
            );
          },

          h3: ({ children }) => (
            <h3 className="lesson-h3"><MixedText size="1.3rem">{children}</MixedText></h3>
          ),

          p: ({ children }) => <p className="lesson-p"><MixedText size="1.45rem">{children}</MixedText></p>,

          ul: ({ children }) => <ul className="lesson-list">{children}</ul>,
          ol: ({ children }) => <ol className="lesson-list">{children}</ol>,
          li: ({ children }) => <li><MixedText size="1.4rem">{children}</MixedText></li>,

          strong: ({ children }) => {
            const text = plain(children).trim();
            // Un exemple arabe mis en valeur : on l'isole et on l'offre à l'écoute.
            if (hasArabic(text) && !/[a-zA-Z]/.test(text)) {
              return (
                <span className="ar-example">
                  <ArabicText size="1.6rem" style={{ fontWeight: 700 }}>{text}</ArabicText>
                  {hasAudio(text) && <SpeakButton text={text} size="sm" />}
                </span>
              );
            }
            return <strong className="lesson-strong">{children}</strong>;
          },

          code: ({ children }) => <code className="lesson-code">{children}</code>,

          table: ({ children }) => (
            <div className="lesson-table-wrap">
              <table className="lesson-table">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead>{children}</thead>,
          tr: ({ children }) => <tr>{children}</tr>,
          th: ({ children }) => <th><MixedText size="1.25rem">{children}</MixedText></th>,
          td: ({ children }) => {
            const text = plain(children).replace(/\*\*/g, '').trim();
            const arabicOnly = hasArabic(text) && !/[a-zA-Z]/.test(text) && text.length <= 40;
            if (arabicOnly) {
              return (
                <td className="is-arabic">
                  <span className="td-ar">
                    <ArabicText size="1.5rem">{text}</ArabicText>
                    {hasAudio(text) && <SpeakButton text={text} size="sm" />}
                  </span>
                </td>
              );
            }
            return <td><MixedText size="1.35rem">{children}</MixedText></td>;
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
