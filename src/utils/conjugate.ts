/* ──────────────────────────────────────────────────────────────────────────
   Conjugaison de l'arabe.

   Un verbe se déduit de trois choses : sa racine, sa forme (I à X) et, pour
   la forme I, ses deux voyelles. Plutôt que de recopier des milliers de
   formes, on calcule les thèmes du passé et du présent, on y accroche les
   terminaisons, puis on orthographie le résultat.

   Le calcul se fait sur des sons, pas sur des lettres : une consonne arabe,
   ou une voyelle parmi `a i u` (brèves), `A I U` (longues) et `Y` (ā final
   écrit ى). L'écriture — shadda, sukūn, support de la hamza — vient en
   dernier, dans `spell`. C'est ce qui permet à قَرَأَ, قَرَؤُوا et قَرَآ de
   sortir des mêmes règles.
────────────────────────────────────────────────────────────────────────── */

export type VerbForm = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII' | 'VIII' | 'X';

export type VerbSpec = {
  /** Les trois radicales. La hamza s'écrit ء. */
  root: [string, string, string];
  form: VerbForm;
  /** Forme I : voyelle de la deuxième radicale au passé et au présent. */
  vowels?: [Vowel, Vowel];
  /** `short` : كُلْ, خُذْ. `none` : l'impératif n'existe pas ou ne se dit pas. */
  imperative?: 'short' | 'none';
};

type Vowel = 'a' | 'i' | 'u';
type Sounds = string[];

export const PERSONS = ['1s', '2ms', '2fs', '3ms', '3fs', '2d', '3md', '3fd', '1p', '2mp', '2fp', '3mp', '3fp'] as const;
export type Person = (typeof PERSONS)[number];

export const COMMANDS = ['2ms', '2fs', '2d', '2mp', '2fp'] as const satisfies readonly Person[];

/* ─── Écriture ─────────────────────────────────────────────────────────── */

const SIGN: Record<string, string> = {
  a: '\u064E', i: '\u0650', u: '\u064F',
  A: '\u064E\u0627', I: '\u0650\u064A', U: '\u064F\u0648', Y: '\u064E\u0649',
};
const isVowel = (s: string | undefined): boolean => s !== undefined && s in SIGN;
const SUKUN = '\u0652';
const SHADDA = '\u0651';
/** Alif muet après le ū du pluriel : كَتَبُوا. */
const SILENT = '#';

/** Support de la hamza, selon les voyelles qui l'entourent. */
function hamza(sounds: Sounds, i: number): string {
  const next = sounds[i + 1];
  const before = sounds[i - 1];
  if (i === 0) return next === 'i' || next === 'I' ? 'إ' : 'أ';

  const last = i === sounds.length - 1 || (i === sounds.length - 2 && isVowel(next) && 'aiu'.includes(next));
  if (last) {
    if (before === 'a') return 'أ';
    if (before === 'i') return 'ئ';
    if (before === 'u') return 'ؤ';
    return 'ء';
  }
  if (before === 'i' || before === 'I' || next === 'i' || next === 'I') return 'ئ';
  if (before === 'U' && (next === 'a' || next === 'A')) return 'ء';
  if (before === 'u' || next === 'u' || next === 'U') return 'ؤ';
  if (before === 'A') return 'ء';
  return 'أ';
}

/** Passe des sons à l'orthographe vocalisée. */
function spell(sounds: Sounds): string {
  let out = '';
  for (let i = 0; i < sounds.length; i++) {
    const s = sounds[i];
    if (s === SILENT) { out += 'ا'; continue; }
    if (isVowel(s)) { out += (i === 0 ? 'ا' : '') + SIGN[s]; continue; }

    let letter = s;
    if (s === 'ء') {
      // أَ + ء sans voyelle : آكُلُ. Et hamza + ā : قَرَآ.
      if (sounds[i + 1] === 'a' && sounds[i + 2] === 'ء' && !isVowel(sounds[i + 3])) {
        out += 'آ'; i += 2; continue;
      }
      if (sounds[i + 1] === 'A' && sounds[i - 1] !== 'A' && sounds[i - 1] !== 'I') {
        out += 'آ'; i += 1; continue;
      }
      letter = hamza(sounds, i);
    }
    out += letter;
    if (sounds[i + 1] === s) { out += SHADDA; i += 1; }
    if (!isVowel(sounds[i + 1])) out += SUKUN;
  }
  return out.normalize('NFC');
}

/* ─── Thèmes ───────────────────────────────────────────────────────────── */

const WEAK = new Set(['و', 'ي']);

/** Comment se comporte la fin du thème devant une terminaison. */
type Ending =
  /** Thème unique : كَتَبـ. */
  | { kind: 'plain'; stem: Sounds }
  /** Deux thèmes : l'un devant voyelle, l'autre devant consonne (قَالـ, قُلـ). */
  | { kind: 'split'; open: Sounds; closed: Sounds; doubled: boolean }
  /** Troisième radicale faible : مَشَى, دَعَا, نَسِيَ. */
  | { kind: 'weak'; stem: Sounds; vowel: Vowel; glide: string };

type Stems = { past: Ending; present: Ending; prefix: Vowel };

const plain = (stem: Sounds): Ending => ({ kind: 'plain', stem });

function stems({ root, form, vowels }: VerbSpec): Stems {
  const [f, m, l] = root;
  const hollow = WEAK.has(m) && !WEAK.has(l);
  const weak = WEAK.has(l);
  const doubled = m === l;
  const glide = l;

  /** Thème à finale faible, ou régulier, à partir de ce qui précède la 3e radicale. */
  const end = (base: Sounds, vowel: Vowel, g = 'ي'): Ending =>
    weak ? { kind: 'weak', stem: base, vowel, glide: g } : plain([...base, vowel, l]);

  if (form === 'I') {
    const [past, present] = vowels ?? ['a', 'u'];
    // La première radicale و tombe au présent : يَصِلُ, يَضَعُ.
    const start = f === 'و' ? [] : [f];
    if (hollow) {
      const long = { a: 'A', i: 'I', u: 'U' }[present];
      const short = present === 'a' ? 'i' : present;
      return {
        past: { kind: 'split', open: [f, 'A', l], closed: [f, short, l], doubled: false },
        present: { kind: 'split', open: [f, long, l], closed: [f, present, l], doubled: false },
        prefix: 'a',
      };
    }
    if (doubled) {
      return {
        past: { kind: 'split', open: [f, 'a', m, l], closed: [f, 'a', m, past, l], doubled: true },
        present: { kind: 'split', open: [f, present, m, l], closed: [f, m, present, l], doubled: true },
        prefix: 'a',
      };
    }
    // رَأَى perd sa hamza au présent : يَرَى.
    const core = root.join('') === 'رءي' ? [f] : [...start, m];
    return {
      past: weak
        ? { kind: 'weak', stem: [f, 'a', m], vowel: past, glide }
        : plain([f, 'a', m, past, l]),
      present: weak
        ? { kind: 'weak', stem: core, vowel: present, glide }
        : plain([...core, present, l]),
      prefix: 'a',
    };
  }

  /** Formes creuses dérivées : أَجَابَ, اِخْتَارَ, اِسْتَطَاعَ. */
  const split = (pastHead: Sounds, presentHead: Sounds, long: 'A' | 'I'): Pick<Stems, 'past' | 'present'> => ({
    past: { kind: 'split', open: [...pastHead, 'A', l], closed: [...pastHead, 'a', l], doubled: false },
    present: { kind: 'split', open: [...presentHead, long, l], closed: [...presentHead, long === 'A' ? 'a' : 'i', l], doubled: false },
  });
  /** Formes redoublées dérivées : أَحَبَّ, اِهْتَمَّ, اِسْتَمَرَّ. */
  const twin = (head: Sounds, presentHead: Sounds, openVowel: Vowel, closedVowel: Vowel, tail: Sounds): Pick<Stems, 'past' | 'present'> => ({
    past: { kind: 'split', open: [...head, ...tail, 'a', m, l], closed: [...head, ...(tail.length ? [f] : []), m, 'a', l], doubled: true },
    present: { kind: 'split', open: [...presentHead, ...tail, openVowel, m, l], closed: [...presentHead, ...(tail.length ? [f] : []), m, closedVowel, l], doubled: true },
  });

  switch (form) {
    case 'II':
      return { past: end([f, 'a', m, m], 'a'), present: end([f, 'a', m, m], 'i'), prefix: 'u' };
    case 'III':
      return { past: end([f, 'A', m], 'a'), present: end([f, 'A', m], 'i'), prefix: 'u' };
    case 'IV':
      if (hollow) return { ...split(['ء', 'a', f], [f], 'I'), prefix: 'u' };
      if (doubled) return { ...twin(['ء', 'a'], [], 'i', 'i', [f]), prefix: 'u' };
      return { past: end(['ء', 'a', f, m], 'a'), present: end([f, m], 'i'), prefix: 'u' };
    case 'V':
      return { past: end(['ت', 'a', f, 'a', m, m], 'a'), present: end(['ت', 'a', f, 'a', m, m], 'a'), prefix: 'a' };
    case 'VI':
      return { past: end(['ت', 'a', f, 'A', m], 'a'), present: end(['ت', 'a', f, 'A', m], 'a'), prefix: 'a' };
    case 'VII':
      return { past: end(['i', 'ن', f, 'a', m], 'a'), present: end(['ن', f, 'a', m], 'i'), prefix: 'a' };
    case 'VIII': {
      // و et ي s'assimilent au ت : اِتَّصَلَ.
      const head = WEAK.has(f) ? ['ت', 'ت'] : [f, 'ت'];
      if (hollow) return { ...split(['i', ...head], head, 'A'), prefix: 'a' };
      if (doubled) {
        return {
          past: { kind: 'split', open: ['i', ...head, 'a', m, l], closed: ['i', ...head, 'a', m, 'a', l], doubled: true },
          present: { kind: 'split', open: [...head, 'a', m, l], closed: [...head, 'a', m, 'i', l], doubled: true },
          prefix: 'a',
        };
      }
      return { past: end(['i', ...head, 'a', m], 'a'), present: end([...head, 'a', m], 'i'), prefix: 'a' };
    }
    case 'X': {
      const head = ['س', 'ت', 'a'];
      if (hollow) return { ...split(['i', ...head.slice(0, 2), 'a', f], [...head, f], 'I'), prefix: 'a' };
      if (doubled) return { ...twin(['i', ...head], head, 'i', 'i', [f]), prefix: 'a' };
      return { past: end(['i', ...head, f, m], 'a'), present: end([...head, f, m], 'i'), prefix: 'a' };
    }
  }
}

/* ─── Passé ────────────────────────────────────────────────────────────── */

const PAST: Record<Person, Sounds> = {
  '1s': ['ت', 'u'], '2ms': ['ت', 'a'], '2fs': ['ت', 'i'], '3ms': ['a'], '3fs': ['a', 'ت'],
  '2d': ['ت', 'u', 'م', 'A'], '3md': ['A'], '3fd': ['a', 'ت', 'A'],
  '1p': ['ن', 'A'], '2mp': ['ت', 'u', 'م'], '2fp': ['ت', 'u', 'ن', 'ن', 'a'], '3mp': ['U', SILENT], '3fp': ['ن', 'a'],
};

function past(end: Ending, person: Person): Sounds {
  const suffix = PAST[person];
  if (end.kind === 'plain') return [...end.stem, ...suffix];
  if (end.kind === 'split') return [...(isVowel(suffix[0]) ? end.open : end.closed), ...suffix];

  const { stem, vowel, glide } = end;
  if (vowel === 'i') {
    if (person === '3mp') return [...stem, 'U', SILENT];
    return isVowel(suffix[0]) ? [...stem, 'i', 'ي', ...suffix] : [...stem, 'I', ...suffix];
  }
  switch (person) {
    case '3ms': return [...stem, glide === 'و' ? 'A' : 'Y'];
    case '3fs': return [...stem, 'a', 'ت'];
    case '3fd': return [...stem, 'a', 'ت', 'A'];
    case '3mp': return [...stem, 'a', 'و', SILENT];
    default: return [...stem, 'a', glide, ...suffix];
  }
}

/* ─── Présent et ses modes ─────────────────────────────────────────────── */

export type Mood = 'indicative' | 'subjunctive' | 'jussive';

const PREFIX: Record<Person, string> = {
  '1s': 'ء', '2ms': 'ت', '2fs': 'ت', '3ms': 'ي', '3fs': 'ت',
  '2d': 'ت', '3md': 'ي', '3fd': 'ت',
  '1p': 'ن', '2mp': 'ت', '2fp': 'ت', '3mp': 'ي', '3fp': 'ي',
};

/** Personnes sans terminaison propre, celles dont la finale marque le mode. */
const BARE = new Set<Person>(['1s', '2ms', '3ms', '3fs', '1p']);

function presentStem(end: Ending, person: Person, mood: Mood): Sounds {
  const indicative = mood === 'indicative';
  const fem = person === '2fp' || person === '3fp';
  const she = person === '2fs';
  const dual = person === '2d' || person === '3md' || person === '3fd';

  if (end.kind === 'weak') {
    const { stem, vowel } = end;
    if (BARE.has(person)) {
      if (vowel === 'a') return [...stem, mood === 'jussive' ? 'a' : 'Y'];
      const [long, glide] = vowel === 'i' ? ['I', 'ي'] : ['U', 'و'];
      if (indicative) return [...stem, long];
      return mood === 'jussive' ? [...stem, vowel] : [...stem, vowel, glide, 'a'];
    }
    const tail = indicative ? ['ن', 'a'] : [];
    if (vowel === 'a') {
      if (she) return [...stem, 'a', 'ي', ...tail];
      if (dual) return [...stem, 'a', 'ي', 'A', ...(indicative ? ['ن', 'i'] : [])];
      if (fem) return [...stem, 'a', 'ي', 'ن', 'a'];
      return [...stem, 'a', 'و', ...(indicative ? ['ن', 'a'] : [SILENT])];
    }
    if (she) return [...stem, 'I', ...tail];
    if (dual) return [...stem, vowel, vowel === 'i' ? 'ي' : 'و', 'A', ...(indicative ? ['ن', 'i'] : [])];
    if (fem) return [...stem, vowel === 'i' ? 'I' : 'U', 'ن', 'a'];
    return [...stem, 'U', ...(indicative ? ['ن', 'a'] : [SILENT])];
  }

  const open = end.kind === 'split' ? end.open : end.stem;
  const closed = end.kind === 'split' ? end.closed : end.stem;
  if (fem) return [...closed, 'ن', 'a'];
  if (she) return [...open, 'I', ...(indicative ? ['ن', 'a'] : [])];
  if (dual) return [...open, 'A', ...(indicative ? ['ن', 'i'] : [])];
  if (!BARE.has(person)) return [...open, 'U', ...(indicative ? ['ن', 'a'] : [SILENT])];
  if (indicative) return [...open, 'u'];
  if (mood === 'subjunctive') return [...open, 'a'];
  // Redoublé à l'apocopé : لَمْ يَرُدَّ garde sa shadda et prend une voyelle d'appui.
  return end.kind === 'split' && end.doubled ? [...open, 'a'] : closed;
}

/* ─── Interface ────────────────────────────────────────────────────────── */

export const conjugatePast = (verb: VerbSpec, person: Person): string =>
  spell(past(stems(verb).past, person));

export const conjugatePresent = (verb: VerbSpec, person: Person, mood: Mood = 'indicative'): string => {
  const { present, prefix } = stems(verb);
  return spell([PREFIX[person], prefix, ...presentStem(present, person, mood)]);
};

export function conjugateCommand(verb: VerbSpec, person: (typeof COMMANDS)[number]): string | null {
  if (verb.imperative === 'none') return null;
  const { present } = stems(verb);
  let body = presentStem(present, person, 'jussive');
  if (verb.imperative === 'short') body = body.slice(1); // أَكَلَ → كُلْ
  if (verb.form === 'IV') return spell(['ء', 'a', ...body]);
  // Un mot ne commence pas par deux consonnes : on ajoute une voyelle d'appui.
  if (!isVowel(body[1])) {
    const u = verb.form === 'I' && (verb.vowels?.[1] ?? 'u') === 'u';
    return spell([u ? 'u' : 'i', ...body]);
  }
  return spell(body);
}

export type Tense = 'past' | 'present' | 'future' | 'notPast' | 'notFuture' | 'command';

export type Cell = { person: Person; form: string };

/** Toutes les formes d'un verbe à un temps donné. */
export function conjugate(verb: VerbSpec, tense: Tense): Cell[] {
  if (tense === 'command') {
    return COMMANDS.flatMap((person) => {
      const form = conjugateCommand(verb, person);
      return form ? [{ person, form }] : [];
    });
  }
  return PERSONS.map((person) => ({
    person,
    form:
      tense === 'past' ? conjugatePast(verb, person)
        : tense === 'present' ? conjugatePresent(verb, person)
          : tense === 'future' ? 'سَ' + conjugatePresent(verb, person)
            : tense === 'notPast' ? 'لَمْ ' + conjugatePresent(verb, person, 'jussive')
              : 'لَنْ ' + conjugatePresent(verb, person, 'subjunctive'),
  }));
}
