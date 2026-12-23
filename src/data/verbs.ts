import raw from './verbs.json';
import type { Level } from '../types/lesson';
import { conjugatePast, conjugatePresent } from '../utils/conjugate';
import type { Person, Tense, VerbForm, VerbSpec } from '../utils/conjugate';

type Entry = {
  id: string;
  root: string;
  form: string;
  vowels?: string;
  level: string;
  imperative?: string;
  french: { infinitive: string; past: string; present: string; future: string; command: string };
  note?: string;
};

export type Verb = VerbSpec & {
  id: string;
  level: Level;
  /** Il a fait : la forme des dictionnaires. */
  past: string;
  /** Il fait. */
  present: string;
  french: Entry['french'];
  note?: string;
};

export const VERBS: Verb[] = (raw as Entry[]).map((v) => {
  const spec: VerbSpec = {
    root: [...v.root] as VerbSpec['root'],
    form: v.form as VerbForm,
    ...(v.vowels ? { vowels: [...v.vowels] as VerbSpec['vowels'] } : {}),
    ...(v.imperative ? { imperative: v.imperative as VerbSpec['imperative'] } : {}),
  };
  return {
    ...spec,
    id: v.id,
    level: v.level as Level,
    past: conjugatePast(spec, '3ms'),
    present: conjugatePresent(spec, '3ms'),
    french: v.french,
    note: v.note,
  };
});

export const PERSON_INFO: Record<Person, { arabic: string; french: string; group: 'Singulier' | 'Duel' | 'Pluriel' }> = {
  '1s': { arabic: 'أَنَا', french: 'je', group: 'Singulier' },
  '2ms': { arabic: 'أَنْتَ', french: 'tu (à un homme)', group: 'Singulier' },
  '2fs': { arabic: 'أَنْتِ', french: 'tu (à une femme)', group: 'Singulier' },
  '3ms': { arabic: 'هُوَ', french: 'il', group: 'Singulier' },
  '3fs': { arabic: 'هِيَ', french: 'elle', group: 'Singulier' },
  '1p': { arabic: 'نَحْنُ', french: 'nous', group: 'Pluriel' },
  '2mp': { arabic: 'أَنْتُمْ', french: 'vous', group: 'Pluriel' },
  '2fp': { arabic: 'أَنْتُنَّ', french: 'vous (à des femmes)', group: 'Pluriel' },
  '3mp': { arabic: 'هُمْ', french: 'ils', group: 'Pluriel' },
  '3fp': { arabic: 'هُنَّ', french: 'elles', group: 'Pluriel' },
  '2d': { arabic: 'أَنْتُمَا', french: 'vous deux', group: 'Duel' },
  '3md': { arabic: 'هُمَا', french: 'eux deux', group: 'Duel' },
  '3fd': { arabic: 'هُمَا', french: 'elles deux', group: 'Duel' },
};

export const TENSE_INFO: Record<Tense, { label: string; rule: string }> = {
  past: { label: 'Passé', rule: 'Au passé, la personne se lit à la fin du verbe.' },
  present: { label: 'Présent', rule: 'Au présent, la personne se lit au début du verbe, et parfois aussi à la fin.' },
  future: { label: 'Futur', rule: 'Le futur, c’est le présent précédé de سَـ, ou de سَوْفَ.' },
  notPast: { label: 'Passé nié', rule: 'لَمْ nie le passé. Le verbe qui suit est au présent apocopé\u00A0: sans voyelle finale, sans ن au pluriel.' },
  notFuture: { label: 'Futur nié', rule: 'لَنْ nie le futur. Le verbe qui suit est au subjonctif\u00A0: voyelle finale -a, sans ن au pluriel.' },
  command: { label: 'Impératif', rule: 'L’impératif part du présent apocopé, dont on retire le préfixe.' },
};

const PATTERN: Record<VerbForm, string> = {
  I: 'فَعَلَ', II: 'فَعَّلَ', III: 'فَاعَلَ', IV: 'أَفْعَلَ', V: 'تَفَعَّلَ',
  VI: 'تَفَاعَلَ', VII: 'اِنْفَعَلَ', VIII: 'اِفْتَعَلَ', X: 'اِسْتَفْعَلَ',
};

/** Ce qui rend un verbe particulier, en une phrase. */
export function describeVerb({ root, form }: VerbSpec): string {
  const [f, m, l] = root;
  const weak = (c: string) => c === 'و' || c === 'ي';
  const kind = m === l ? 'redoublé'
    : weak(l) ? 'défectueux'
      : weak(m) && !['II', 'III', 'V', 'VI'].includes(form) ? 'creux'
        : f === 'و' && form === 'I' ? 'assimilé'
          : 'régulier';
  return form === 'I' ? `Forme simple, verbe ${kind}` : `Forme ${form}, ${PATTERN[form]}${kind === 'régulier' ? '' : `, verbe ${kind}`}`;
}
