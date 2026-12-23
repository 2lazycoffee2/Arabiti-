/* ──────────────────────────────────────────────────────────────────────────
   Exercices tirés au sort.

   Les exercices rédigés d'une leçon ne changent jamais : à la troisième
   reprise, on répond de mémoire à la question, pas à la langue. On y ajoute
   donc des questions composées à partir de la matière de la leçon : ses mots,
   ses phrases d'exemple, et les règles qu'on sait appliquer par le calcul
   (conjugaison, possessifs, nombres, heure…).

   Deux précautions partout :
   — une seule bonne réponse. Une phrase à remettre en ordre se fait à
     l'écoute, puisque l'arabe admet souvent plusieurs ordres ; et jamais deux
     mots de sens voisin dans les mêmes propositions ;
   — rien qui dépasse la leçon. Les mots viennent d'elle, ou des précédentes.

   Tout est déterminé par la graine : `check-data.mjs` peut ainsi vérifier des
   centaines de tirages par leçon.
────────────────────────────────────────────────────────────────────────── */

import { conjugateCommand, conjugatePast, conjugatePresent } from './conjugate.ts';
import type { Person, VerbSpec } from './conjugate.ts';
import { splitLetters } from './arabicCompare.ts';
import { isArabicOnly } from './richText.ts';
import { seededRandom } from './shuffle.ts';
import type { AlphabetEntry } from '../types/alphabet.ts';
import type { Exercise, Lesson } from '../types/lesson.ts';
import type { Word } from '../types/word.ts';

export type PracticeVerb = VerbSpec & { id: string; level: string; past: string; meaning: string };

export type PracticeContext = {
  /** Les leçons jusqu'à celle-ci comprise, dans l'ordre du parcours. */
  lessons: Lesson[];
  /** Mots introduits par une leçon. */
  wordsOf: (lessonId: string) => Word[];
  letters: AlphabetEntry[];
  verbs: PracticeVerb[];
  /** Ce texte a-t-il un enregistrement ? */
  spoken: (text: string) => boolean;
};

/** Longueur d'une série, et part des questions tirées au sort. */
export const SERIES = 12;
const DRAWN_FIRST = 4;
const DRAWN_AGAIN = 7;

/* ─── Tirage ───────────────────────────────────────────────────────────── */

class Dice {
  private next: () => number;
  constructor(seed: number) { this.next = seededRandom(seed); }
  below(n: number) { return Math.floor(this.next() * n); }
  pick<T>(list: readonly T[]): T { return list[this.below(list.length)]; }
  mix<T>(list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.below(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}

/** Une question, et ce sur quoi elle porte : le même sujet ne revient pas deux fois. */
type Drawn = { about: string; exercise: Exercise };
type Draw = (dice: Dice) => Drawn | null;

const nfc = (s: string) => s.normalize('NFC');
const bare = (s: string) => nfc(s).replace(/[\u064B-\u0652\u0670\u0640]/g, '');
const quote = (s: string) => `«\u00A0${s}\u00A0»`;

/* ─── Sens voisins ─────────────────────────────────────────────────────── */

/** Mots qu'un élève peut légitimement confondre : jamais ensemble. */
const NEAR = [
  ['bonjour', 'bonsoir', 'bienvenue', 'salutation', 'salut'],
  ['chez', 'près', 'proche', 'côté', 'avec', 'vers', 'dans'],
  ['professeur', 'enseignant', 'professeure'],
  ['travail', 'emploi', 'poste', 'travailler'],
  ['demeurer', 'rester', 'encore', 'toujours', 'continuer', 'devenir', 'habiter', 'vivre'],
  ['bien', 'malgré', 'dépit', 'pourtant', 'mais', 'quant', 'sauf'],
  ['chaque', 'tout', 'tous', 'quelques', 'plusieurs', 'beaucoup', 'certains'],
  ['prendre', 'porter', 'saisir'],
  ['venir', 'arriver', 'revenir', 'arrivée'],
  ['calme', 'tranquillité', 'repos', 'confort', 'confortable'],
  ['penser', 'croire', 'crois', 'pense', 'semble', 'sembler', 'avis', 'supposer', 'opinion', 'estimer'],
  ['usage', 'utiliser', 'utilisation', 'utilisateur'],
  ['départ', 'sortie', 'démarrer', 'partir', 'sortir', 'excursion', 'voyage', 'voyager', 'trajet'],
  ['environ', 'peut-être', 'possible', 'il se peut'],
  ['falloir', 'convient', 'devoir', 'nécessaire'],
  ['magnifique', 'beau', 'excellent', 'bon', 'meilleur'],
  ['gentil', 'aimable', 'généreux'],
  ['boutique', 'marché', 'magasin'],
  ['lettre', 'courrier', 'message', 'poste'],
  ['étudier', 'apprendre', 'enseigner', 'enseignement', 'apprentissage'],
  ['regarder', 'voir'], ['dire', 'parler', 'raconter'], ['selon', 'source'],
  ['ceci', 'cela', 'ceux-ci'], ['prix', 'cher', 'carburant'], ['chaleur', 'chaud', 'température'],
  ['ensuite', 'puis', 'après', 'enfin'], ['petit', 'court'], ['grand', 'long'], ['réunion', 'entretien', 'rendez-vous', 'rencontre'],
];

const EMPTY = new Set(['les', 'des', 'une', 'que', 'qui', 'pour', 'est', 'aux', 'son', 'ses', 'sur', 'homme', 'femme', 'faire', 'être', 'devant', 'nom', 'verbe', 'masculin', 'féminin', 'soutenu', 'pas']);
const concepts = (french: string): Set<string> => {
  const main = french.toLowerCase().replace(/\([^)]*\)/g, ' ');
  const words = main.match(/[a-zàâäæçéèêëîïôœöùûüÿ-]{2,}/g) ?? [];
  const out = new Set<string>(words.filter((w) => w.length > 2 && !EMPTY.has(w)));
  if (!out.size) out.add(french.toLowerCase());
  NEAR.forEach((group, i) => { if (words.some((w) => group.includes(w))) out.add(`#${i}`); });
  return out;
};
const overlap = (a: string, b: string) => {
  const other = concepts(b);
  return [...concepts(a)].some((c) => other.has(c));
};

/** Complète jusqu'à `n` éléments, tous distincts par le sens et par la forme. */
function distinct<T>(first: T, others: readonly T[], n: number, french: (t: T) => string, arabic: (t: T) => string): T[] | null {
  const out = [first];
  for (const o of others) {
    if (out.length === n) break;
    if (out.every((x) => !overlap(french(x), french(o)) && bare(arabic(x)) !== bare(arabic(o)))) out.push(o);
  }
  return out.length === n ? out : null;
}

/* ─── Les mots ─────────────────────────────────────────────────────────── */

const isVerb = (w: Word) => Boolean(w.present);

const describeWord = (w: Word) =>
  `${w.arabic} : ${w.translation}.${w.plural ? ` Au pluriel\u00A0: ${w.plural}.` : ''}${w.present ? ` Au présent\u00A0: ${w.present}.` : ''}`;

function wordDraws(words: Word[], others: Word[], ctx: PracticeContext, stage: number): Draw[] {
  if (words.length < 3) return [];
  const pool = [...words, ...others];
  const near = (dice: Dice, w: Word, n: number) =>
    distinct(w, [...dice.mix(pool.filter((o) => o !== w && isVerb(o) === isVerb(w))), ...dice.mix(pool)], n, (x) => x.translation, (x) => x.arabic);

  const draws: Draw[] = [
    (dice) => {
      const w = dice.pick(words);
      const set = near(dice, w, 3);
      return set && {
        about: w.arabic,
        exercise: {
          type: 'qcm', question: `Que signifie ${w.arabic}\u202F?`,
          options: set.map((x) => x.translation), answer: w.translation, explanation: describeWord(w),
        },
      };
    },
    (dice) => {
      const w = dice.pick(words);
      const set = near(dice, w, 3);
      return set && {
        about: w.arabic,
        exercise: {
          type: 'qcm', question: `Comment dit-on ${quote(w.translation)}\u202F?`,
          options: set.map((x) => x.arabic), answer: w.arabic, explanation: describeWord(w),
        },
      };
    },
    (dice) => {
      const w = dice.pick(words.filter((x) => ctx.spoken(x.arabic)));
      const set = w && near(dice, w, 3);
      return set ? {
        about: w.arabic,
        exercise: {
          type: 'listen', question: 'Que signifie le mot que vous entendez\u202F?', audio: w.arabic,
          options: set.map((x) => x.translation), answer: w.translation, explanation: describeWord(w),
        },
      } : null;
    },
    (dice) => {
      const w = dice.pick(words);
      const set = distinct(w, dice.mix(words), 4, (x) => x.translation, (x) => x.arabic);
      return set && {
        about: w.arabic,
        exercise: {
          type: 'match', question: 'Associez chaque mot à son sens.',
          pairs: set.map((x) => [x.arabic, x.translation] as [string, string]),
          explanation: 'Un mot hésitant\u202F? Cherchez sa racine, elle rappelle souvent un mot connu.',
        },
      };
    },
  ];

  // Écrire suppose de savoir déjà lire : à partir de la septième leçon.
  if (stage >= 7) {
    const simple = words.filter((w) => !/\s/.test(w.arabic) && splitLetters(w.arabic).length >= 3 && splitLetters(w.arabic).length <= 8);
    if (simple.length) {
      draws.push((dice) => {
        const w = dice.pick(simple);
        return {
          about: w.arabic,
          exercise: { type: 'build', question: 'Assemblez les lettres du mot.', word: w.arabic, meaning: w.translation, explanation: describeWord(w) },
        };
      });
      const heard = simple.filter((w) => ctx.spoken(w.arabic));
      if (heard.length) draws.push((dice) => {
        const w = dice.pick(heard);
        return {
          about: w.arabic,
          exercise: { type: 'dictation', question: 'Écrivez le mot que vous entendez.', audio: w.arabic, answer: w.arabic, meaning: w.translation, explanation: describeWord(w) },
        };
      });
    }
  }
  return draws;
}

/* ─── Les phrases ──────────────────────────────────────────────────────── */

export type Sentence = { arabic: string; french: string };

/** Exemples d'une leçon, « - **arabe** — français ». Le commentaire qui suit
 *  parfois la traduction est laissé de côté. */
export function sentencesOf(lesson: Lesson): Sentence[] {
  const out: Sentence[] = [];
  for (const [, ar, fr] of lesson.content.matchAll(/^- \*\*([^*]+)\*\* — (.+)$/gm)) {
    const arabic = nfc(ar.trim());
    const french = /^(.+?[.?!…](?: \([^)]*\))?)(?:\s|$)/.exec(fr)?.[1].replace(/\*/g, '').replace(/, ou :.*$/, '.').trim();
    if (!french || !/[.؟!]$/.test(arabic) || arabic.includes('…')) continue;
    if (!isArabicOnly(arabic) || /[\u0600-\u06FF]/.test(french)) continue;
    if (arabic.split(/\s+/).length < 2) continue;
    out.push({ arabic, french });
  }
  return out;
}

const words = (s: string) => s.replace(/[.؟!]+$/, '').split(/\s+/);

function sentenceDraws(own: Sentence[], others: Sentence[], ctx: PracticeContext, stage: number): Draw[] {
  const heard = own.filter((s) => ctx.spoken(s.arabic));
  const pool = [...own, ...others];
  if (!heard.length || pool.length < 3) return [];
  // Même ponctuation d'abord : un seul point d'interrogation trahirait la réponse.
  const near = (dice: Dice, s: Sentence) => {
    const list = [...dice.mix(own), ...dice.mix(others)];
    const alike = (x: Sentence) => x.arabic.at(-1) === s.arabic.at(-1);
    return distinct(s, [...list.filter(alike), ...list.filter((x) => !alike(x))], 3, (x) => x.french, (x) => x.arabic);
  };
  const say = (s: Sentence) => `${s.arabic} : ${quote(s.french)}`;

  const draws: Draw[] = [
    (dice) => {
      const s = dice.pick(heard);
      const set = near(dice, s);
      return set && {
        about: s.arabic,
        exercise: {
          type: 'listen', question: 'Que dit cette personne\u202F?', audio: s.arabic,
          options: set.map((x) => x.french), answer: s.french, explanation: 'Réécoutez la phrase en la lisant\u00A0: chaque mot doit se détacher.',
        },
      };
    },
    (dice) => {
      const s = dice.pick(own);
      const set = near(dice, s);
      return set && {
        about: s.arabic,
        exercise: {
          type: 'qcm', question: `Trouvez la phrase\u00A0: ${quote(s.french)}`,
          options: set.map((x) => x.arabic), answer: s.arabic, explanation: say(s),
        },
      };
    },
  ];

  const orderable = heard.filter((s) => words(s.arabic).length >= 3 && words(s.arabic).length <= 8);
  if (orderable.length) draws.push((dice) => {
    const s = dice.pick(orderable);
    return {
      about: s.arabic,
      exercise: {
        type: 'order', question: 'Écoutez, puis remettez les mots dans l’ordre.', audio: s.arabic, meaning: s.french,
        tokens: words(s.arabic), answer: words(s.arabic), explanation: say(s),
      },
    };
  });

  const gaps = heard.flatMap((s) => words(s.arabic)
    .map((w, i) => ({ s, i, w: w.replace(/،$/, '') }))
    .filter(({ w, s: { arabic } }) => bare(w).length >= 3 && words(arabic).length >= 3));
  const fillers = [...new Set(pool.flatMap((s) => words(s.arabic).map((w) => w.replace(/،$/, ''))))].filter((w) => bare(w).length >= 3);
  if (gaps.length) draws.push((dice) => {
    const { s, i, w } = dice.pick(gaps);
    // Des mots de longueur voisine, pour que l'oreille décide et non l'œil.
    const alike = (f: string) => f.startsWith('ال') === w.startsWith('ال');
    const close = dice.mix(fillers.filter((f) => bare(f) !== bare(w) && !bare(s.arabic).includes(bare(f)) && Math.abs(bare(f).length - bare(w).length) <= 2));
    const wrong = [...close.filter(alike), ...close.filter((f) => !alike(f))].slice(0, 2);
    if (wrong.length < 2 || bare(wrong[0]) === bare(wrong[1])) return null;
    const list = s.arabic.split(/\s+/);
    list[i] = list[i].replace(w, '___');
    return {
      about: s.arabic,
      exercise: {
        type: 'fill', question: 'Écoutez, puis choisissez le mot qui manque.', audio: s.arabic, meaning: s.french,
        sentence: list.join(' '), options: [w, ...wrong], answer: w, explanation: say(s),
      },
    };
  });

  const short = heard.filter((s) => words(s.arabic).length <= (stage > 67 ? 5 : 4));
  if (stage > 35 && short.length) draws.push((dice) => {
    const s = dice.pick(short);
    return {
      about: s.arabic,
      exercise: {
        type: 'dictation', question: 'Écrivez la phrase que vous entendez.', audio: s.arabic,
        answer: s.arabic, meaning: s.french, explanation: 'Les voyelles et la ponctuation sont facultatives.',
      },
    };
  });
  return draws;
}

/* ─── Les lettres ──────────────────────────────────────────────────────── */

const FORM_NAMES = ['isolée', 'au début d’un mot', 'au milieu d’un mot', 'à la fin d’un mot'];

function letterDraws(letters: AlphabetEntry[], ctx: PracticeContext, withForms: boolean): Draw[] {
  const three = (dice: Dice, l: AlphabetEntry, list = letters) => [l, ...dice.mix(list.filter((o) => o !== l)).slice(0, 2)];
  const draws: Draw[] = [
    (dice) => {
      const l = dice.pick(letters);
      return { about: l.letter, exercise: { type: 'qcm', question: `Quel son note la lettre ${l.letter}\u202F?`, options: three(dice, l).map((o) => o.sound), answer: l.sound, explanation: `${l.name} : ${l.how}` } };
    },
    (dice) => {
      const l = dice.pick(letters);
      return { about: l.letter, exercise: { type: 'qcm', question: `Quelle lettre s’appelle ${quote(l.name)}\u202F?`, options: three(dice, l).map((o) => o.letter), answer: l.letter, explanation: `${l.name} : ${l.how}` } };
    },
    (dice) => {
      const l = dice.pick(letters.filter((x) => ctx.spoken(x.nameArabic)));
      return { about: l.letter, exercise: { type: 'listen', question: 'Quelle lettre est nommée\u202F?', audio: l.nameArabic, options: three(dice, l).map((o) => o.letter), answer: l.letter, explanation: `${l.name} : ${l.how}` } };
    },
  ];
  if (!withForms) return draws;
  const shaped = letters.filter((l) => l.forms);
  draws.push(
    (dice) => {
      const l = dice.pick(shaped);
      const i = 1 + dice.below(3);
      return { about: l.letter, exercise: { type: 'qcm', question: `À quelle lettre appartient cette forme\u00A0: ${l.forms![i]}\u202F?`, options: three(dice, l, shaped).map((o) => o.letter), answer: l.letter, explanation: `C’est ${l.letter}, ${l.name}, ${FORM_NAMES[i]}. Les points et leur place ne changent jamais.` } };
    },
    (dice) => {
      // ء, et les rebelles qui n'ont que deux dessins, sont exclus : leurs formes se répètent.
      const set = dice.mix(shaped.filter((l) => new Set(l.forms).size === 4)).slice(0, 4);
      return { about: set[0].letter, exercise: { type: 'match', question: 'Associez chaque lettre à sa forme de début de mot.', pairs: set.map((l) => [l.letter, l.forms![1]] as [string, string]), explanation: 'Au début d’un mot, la lettre garde sa tête et ses points, et perd sa queue.' } };
    },
  );
  return draws;
}

/* ─── Les règles qui se calculent ──────────────────────────────────────── */

const qcm = (about: string, question: string, answer: string, wrong: string[], explanation: string): Drawn | null => {
  const options = [...new Set([answer, ...wrong])].slice(0, 3);
  return options.length === 3 ? { about, exercise: { type: 'qcm', question, options, answer, explanation } } : null;
};
const transform = (about: string, source: string, instruction: string, answer: string, explanation: string, meaning?: string): Drawn => ({
  about: `${about}→`, exercise: { type: 'transform', question: 'Écrivez la forme demandée.', source, instruction, answer: nfc(answer), explanation, ...(meaning ? { meaning } : {}) },
});

/* Verbes */

type Form = 'past' | 'present' | 'future' | 'lam' | 'lan' | 'an' | 'command' | 'forbid';

const PRONOUN: Partial<Record<Person, [string, string]>> = {
  '1s': ['أَنَا', 'je'], '2ms': ['أَنْتَ', 'tu, à un homme'], '2fs': ['أَنْتِ', 'tu, à une femme'],
  '3ms': ['هُوَ', 'il'], '3fs': ['هِيَ', 'elle'], '1p': ['نَحْنُ', 'nous'], '2mp': ['أَنْتُمْ', 'vous'], '3mp': ['هُمْ', 'ils'],
};
const FORM_INFO: Record<Form, { ask: string; rule: string }> = {
  past: { ask: 'Au passé', rule: 'Au passé, la personne se lit à la fin du verbe.' },
  present: { ask: 'Au présent', rule: 'Au présent, la personne se lit au début du verbe, et parfois aussi à la fin.' },
  future: { ask: 'Au futur avec سَـ', rule: 'Le futur, c’est سَـ collé au présent.' },
  lam: { ask: 'Au passé nié avec لَمْ', rule: 'Après لَمْ, le verbe est au présent, sans voyelle finale, et sans ن au pluriel.' },
  lan: { ask: 'Au futur nié avec لَنْ', rule: 'Après لَنْ, le verbe finit en -a, et perd son ن au pluriel.' },
  an: { ask: 'Après أَنْ', rule: 'Après أَنْ, le verbe finit en -a, et perd son ن au pluriel.' },
  command: { ask: 'À l’impératif', rule: 'L’impératif part du présent apocopé, dont on retire le préfixe.' },
  forbid: { ask: 'À la défense avec لَا', rule: 'L’interdiction, c’est لَا et le présent sans sa voyelle finale.' },
};

function conjugated(verb: PracticeVerb, form: Form, p: Person): string | null {
  switch (form) {
    case 'past': return conjugatePast(verb, p);
    case 'present': return conjugatePresent(verb, p);
    case 'future': return `سَ${conjugatePresent(verb, p)}`;
    case 'lam': return `لَمْ ${conjugatePresent(verb, p, 'jussive')}`;
    case 'lan': return `لَنْ ${conjugatePresent(verb, p, 'subjunctive')}`;
    case 'an': return `أَنْ ${conjugatePresent(verb, p, 'subjunctive')}`;
    case 'command': return conjugateCommand(verb, p as '2ms');
    case 'forbid': return `لَا ${conjugatePresent(verb, p, 'jussive')}`;
  }
}

/** Verbes sans impératif naturel, ou trop particuliers pour un tirage. */
const noOrder = new Set(['nasiya', 'baqiya', 'kan']);

function verbDraws(verbs: PracticeVerb[], forms: Form[], persons: Person[]): Draw[] {
  const make = (write: boolean): Draw => (dice) => {
    const form = dice.pick(forms);
    const order = form === 'command' || form === 'forbid';
    const verb = dice.pick(order ? verbs.filter((v) => v.imperative !== 'none' && !noOrder.has(v.id)) : verbs);
    const list: Person[] = order ? ['2ms', '2fs', '2mp'] : persons;
    const [person, ...rest] = dice.mix(list);
    const answer = conjugated(verb, form, person);
    // « Il a écrit », au passé : la question donnerait la réponse.
    if (!answer || answer === verb.past) return null;
    const [arabic, french] = PRONOUN[person]!;
    const { ask, rule } = FORM_INFO[form];
    const about = `${verb.id}-${form}`;
    if (write) {
      if (bare(verb.past) === bare(answer)) return null;
      return transform(about, verb.past, `${ask}, pour ${arabic} (${french})`, answer, rule, verb.meaning);
    }
    const wrong = rest.map((p) => conjugated(verb, form, p)).filter((f): f is string => f !== null && f !== answer);
    return qcm(about, `${ask}\u00A0: ${verb.past}, ${quote(verb.meaning)}, pour ${arabic} (${french})`, answer, wrong, rule);
  };
  return [make(false), make(true)];
}

/* Noms : possessifs, duel, article, féminin, accord */

/** Le genre français sert à dire « ma maison », le genre arabe à accorder. */
type Noun = [arabic: string, french: string, frenchGender: 'm' | 'f', arabicGender: 'm' | 'f'];
const NOUNS: Noun[] = [
  ['كِتَاب', 'livre', 'm', 'm'], ['بَيْت', 'maison', 'f', 'm'], ['قَلَم', 'stylo', 'm', 'm'], ['هَاتِف', 'téléphone', 'm', 'm'],
  ['مِفْتَاح', 'clé', 'f', 'm'], ['مَكْتَب', 'bureau', 'm', 'm'], ['بَاب', 'porte', 'f', 'm'], ['كَلْب', 'chien', 'm', 'm'],
  ['دَفْتَر', 'cahier', 'm', 'm'], ['حَقِيبَة', 'valise', 'f', 'f'], ['سَيَّارَة', 'voiture', 'f', 'f'], ['غُرْفَة', 'chambre', 'f', 'f'],
  ['طَاوِلَة', 'table', 'f', 'f'], ['مَدِينَة', 'ville', 'f', 'f'], ['حَدِيقَة', 'jardin', 'm', 'f'],
];

const OWNERS: [suffix: string, m: string, f: string, who: string][] = [
  ['\u0650ي', 'mon', 'ma', ''], ['\u064Fكَ', 'ton', 'ta', ', à un homme'], ['\u064Fكِ', 'ton', 'ta', ', à une femme'],
  ['\u064Fهُ', 'son', 'sa', ', à lui'], ['\u064Fهَا', 'son', 'sa', ', à elle'], ['\u064Fنَا', 'notre', 'notre', ''],
  ['\u064Fكُمْ', 'votre', 'votre', ''], ['\u064Fهُمْ', 'leur', 'leur', ''],
];
/** La tāʾ marbūṭa s'ouvre devant ce qui s'y attache. */
const open = (noun: string) => nfc(noun).replace(/ة$/, 'ت');

const possessives: Draw[] = [
  (dice) => {
    const [ar, fr, g] = dice.pick(NOUNS);
    const [o, ...rest] = dice.mix(OWNERS);
    const form = (x: (typeof OWNERS)[number]) => nfc(open(ar) + x[0]);
    return qcm(ar, `Comment dit-on ${quote(`${g === 'm' ? o[1] : o[2]} ${fr}`)}${o[3]}\u202F?`, form(o), rest.map(form), 'Le possesseur est un suffixe collé au nom. Une ة s’ouvre en ت devant lui.');
  },
  (dice) => {
    const [ar, fr, g] = dice.pick(NOUNS);
    const o = dice.pick(OWNERS);
    return transform(ar, ar, `Dites ${quote(`${g === 'm' ? o[1] : o[2]} ${fr}`)}${o[3]}`, open(ar) + o[0], 'Le possesseur est un suffixe collé au nom. Une ة s’ouvre en ت devant lui.', fr);
  },
];

const dual: Draw[] = [
  (dice) => {
    const [ar, fr] = dice.pick(NOUNS);
    const subject = dice.below(2) === 0;
    return transform(ar, ar, subject ? 'Mettez au duel, comme sujet' : 'Mettez au duel, après une préposition', `${open(ar)}${subject ? '\u064Eانِ' : '\u064Eيْنِ'}`, 'Le duel ajoute ـَانِ au sujet, ـَيْنِ ailleurs. Une ة s’ouvre en ت.', fr);
  },
  (dice) => {
    const [ar, fr] = dice.pick(NOUNS);
    const base = open(ar);
    return qcm(ar, `Il y en a deux\u00A0: ${ar}, ${quote(fr)}, comme sujet`, nfc(`${base}\u064Eانِ`), [nfc(`${base}\u064Eيْنِ`), ar, nfc(`${base}\u064Eات`)], 'Comme sujet, le duel finit en ـَانِ. La forme en ـَيْنِ sert partout ailleurs.');
  },
];

const SOLAR = 'تثدذرزسشصضطظلن';
const withArticle = (noun: string) => nfc(SOLAR.includes(noun[0]) ? `ال${noun[0]}\u0651${noun.slice(1)}` : `ال${noun}`);

const article = (nouns: Word[]): Draw[] => {
  const plain = nouns.filter((w) => !/\s|^ال|^ا/.test(w.arabic) && w.plural);
  if (plain.length < 3) return [];
  return [
    (dice) => {
      const w = dice.pick(plain);
      const solar = SOLAR.includes(w.arabic[0]);
      const [yes, no] = ['Oui, on l’entend', 'Non, il s’efface'];
      return {
        about: w.arabic,
        exercise: {
          type: 'fill', question: 'Avec l’article, entend-on le ل\u202F?', sentence: `${withArticle(w.arabic)} (${w.translation}) : ___`,
          options: [yes, no], answer: solar ? no : yes,
          explanation: solar ? `${w.arabic[0]} est une lettre solaire\u00A0: le ل s’efface et elle double.` : `${w.arabic[0]} est une lettre lunaire\u00A0: le ل se prononce.`,
        },
      };
    },
    (dice) => {
      const w = dice.pick(plain);
      return transform(w.arabic, w.arabic, 'Ajoutez l’article', withArticle(w.arabic), 'L’article ال se colle au mot. Devant une lettre solaire, celle-ci prend une shadda.', w.translation);
    },
  ];
};

const PEOPLE: [string, string][] = [
  ['طَالِب', 'étudiant'], ['طَبِيب', 'médecin'], ['مُدَرِّس', 'professeur'], ['صَدِيق', 'ami'], ['مُهَنْدِس', 'ingénieur'],
  ['مُدِير', 'directeur'], ['مِصْرِيّ', 'égyptien'], ['مَغْرِبِيّ', 'marocain'], ['جَزَائِرِيّ', 'algérien'],
  ['تُونِسِيّ', 'tunisien'], ['لُبْنَانِيّ', 'libanais'], ['فَرَنْسِيّ', 'français'],
];
const ADJECTIVES: [string, string][] = [
  ['كَبِير', 'grand'], ['صَغِير', 'petit'], ['جَدِيد', 'nouveau'], ['قَدِيم', 'ancien'], ['جَمِيل', 'beau'],
  ['نَظِيف', 'propre'], ['طَوِيل', 'long'], ['قَصِير', 'court'],
];
const feminine = (list: [string, string][]): Draw => (dice) => {
  const [ar, fr] = dice.pick(list);
  return transform(ar, ar, 'Mettez au féminin', `${ar}\u064Eة`, 'Le féminin ajoute ة, précédée d’un a.', fr);
};

const agreement: Draw = (dice) => {
  const [noun, fr, , g] = dice.pick(NOUNS);
  const [adj, meaning] = dice.pick(ADJECTIVES);
  const m = `${adj}\u064C`;
  const f = `${adj}\u064Eة\u064C`;
  const right = nfc(g === 'f' ? f : m);
  return {
    about: noun,
    exercise: {
      type: 'fill', question: `Accordez l’adjectif ${adj}, ${quote(meaning)}, avec le nom ${noun}, ${quote(fr)}.`,
      sentence: `${nfc(`${noun}\u064C`)} ___`, options: [right, nfc(g === 'f' ? m : f), nfc(`ال${g === 'f' ? f : m}`.replace(/\u064C$/, '\u064F'))], answer: right,
      explanation: `${noun} est ${g === 'f' ? 'féminin' : 'masculin'}, et n’a pas d’article\u00A0: l’adjectif fait de même.`,
    },
  };
};

const COLORS: [string, string, string][] = [
  ['أَبْيَض', 'بَيْضَاء', 'blanc'], ['أَسْوَد', 'سَوْدَاء', 'noir'], ['أَحْمَر', 'حَمْرَاء', 'rouge'],
  ['أَخْضَر', 'خَضْرَاء', 'vert'], ['أَزْرَق', 'زَرْقَاء', 'bleu'], ['أَصْفَر', 'صَفْرَاء', 'jaune'],
];
const colors: Draw[] = [
  (dice) => {
    const [noun, fr, , g] = dice.pick(NOUNS);
    const [c, other] = dice.mix(COLORS);
    const [right, wrong] = g === 'f' ? [c[1], c[0]] : [c[0], c[1]];
    return {
      about: `${noun}${c[2]}`,
      exercise: {
        type: 'fill', question: `Choisissez la bonne couleur\u00A0: ${noun}, ${quote(fr)}, en ${c[2]}.`, sentence: `${nfc(`${noun}\u064C`)} ___`,
        options: [right, wrong, g === 'f' ? other[1] : other[0]].map((x) => nfc(`${x}\u064F`)), answer: nfc(`${right}\u064F`),
        explanation: `${noun} est ${g === 'f' ? 'féminin' : 'masculin'}. Masculin ${c[0]}, féminin ${c[1]}.`,
      },
    };
  },
  (dice) => {
    const [m, f, fr] = dice.pick(COLORS);
    return transform(m, m, 'Mettez au féminin', f, 'Les couleurs ont un féminin à part, sur le moule فَعْلَاء.', fr);
  },
];

const demonstratives: Draw = (dice) => {
  const [noun, fr, , g] = dice.pick(NOUNS);
  const far = dice.below(2) === 1;
  const [m, f] = far ? ['ذَلِكَ', 'تِلْكَ'] : ['هَذَا', 'هَذِهِ'];
  const right = g === 'f' ? f : m;
  return {
    about: noun,
    exercise: {
      type: 'fill', question: `Complétez\u00A0: ${noun}, ${quote(fr)}, ${far ? 'au loin' : 'tout près'}.`, sentence: `___ ${nfc(`${noun}\u064C`)}`,
      options: [right, g === 'f' ? m : f, far ? (g === 'f' ? 'هَذِهِ' : 'هَذَا') : (g === 'f' ? 'تِلْكَ' : 'ذَلِكَ')], answer: right,
      explanation: `${noun} est ${g === 'f' ? 'féminin' : 'masculin'}. Près\u00A0: هَذَا, هَذِهِ. Loin\u00A0: ذَلِكَ, تِلْكَ.`,
    },
  };
};

const HAVE: [string, string][] = [
  ['عِنْدِي', 'j’ai'], ['عِنْدَكَ', 'tu as (à un homme)'], ['عِنْدَكِ', 'tu as (à une femme)'], ['عِنْدَهُ', 'il a'],
  ['عِنْدَهَا', 'elle a'], ['عِنْدَنَا', 'nous avons'], ['عِنْدَكُمْ', 'vous avez'], ['عِنْدَهُمْ', 'ils ont'],
];
const having: Draw = (dice) => {
  const [noun, fr] = dice.pick(NOUNS.filter(([, french]) => !['ville', 'porte'].includes(french)));
  const [h, a, b] = dice.mix(HAVE);
  return {
    about: h[0],
    exercise: {
      type: 'fill', question: `Complétez\u00A0: ${quote(h[1])}, avec ${noun}, ${quote(fr)}.`, sentence: `___ ${nfc(`${noun}\u064C`)}`,
      options: [h[0], a[0], b[0]], answer: h[0], explanation: 'عِنْدَ prend les mêmes suffixes que les noms. Ce que l’on possède est le sujet, en -un.',
    },
  };
};

const ANNEXATIONS: [string, string, string][] = [
  ['بَاب', 'بَيْت', 'la porte de la maison'], ['مِفْتَاح', 'سَيَّارَة', 'la clé de la voiture'], ['كِتَاب', 'طَالِب', 'le livre de l’étudiant'],
  ['مُدِير', 'مَدْرَسَة', 'le directeur de l’école'], ['غُرْفَة', 'وَلَد', 'la chambre du garçon'], ['لَوْن', 'قَمِيص', 'la couleur de la chemise'],
  ['حَقِيبَة', 'بِنْت', 'le sac de la fille'], ['رَقْم', 'غُرْفَة', 'le numéro de la chambre'],
];
const annexation: Draw = (dice) => {
  const [a, b, fr] = dice.pick(ANNEXATIONS);
  const second = withArticle(b);
  return qcm(a, `Comment dit-on ${quote(fr)}\u202F?`, nfc(`${a}\u064F ${second}\u0650`), dice.mix([nfc(`${withArticle(a)}\u064F ${second}\u0650`), nfc(`${second}\u064F ${a}\u0650`)]), 'Le premier nom n’a ni article ni tanwīn, le second est en -i.');
};

/* Pronoms après un verbe ou une préposition */

const HELPED: [string, string][] = [['سَاعَدَ', 'aidé'], ['سَأَلَ', 'interrogé'], ['وَجَدَ', 'trouvé'], ['اِنْتَظَرَ', 'attendu'], ['شَاهَدَ', 'vu']];
const OBJECTS: [string, (p: string) => string][] = [
  ['نِي', (p) => `il m’a ${p}`], ['كَ', (p) => `il t’a ${p} (toi, un homme)`], ['هُ', (p) => `il l’a ${p} (lui)`],
  ['هَا', (p) => `il l’a ${p}e (elle)`], ['نَا', (p) => `il nous a ${p}s`], ['هُمْ', (p) => `il les a ${p}s`],
];
const AROUND: [string, [string, string][]][] = [
  ['avec', [['مَعِي', 'moi'], ['مَعَكَ', 'toi'], ['مَعَهُ', 'lui'], ['مَعَهَا', 'elle'], ['مَعَنَا', 'nous']]],
  ['de', [['مِنِّي', 'moi'], ['مِنْكَ', 'toi'], ['مِنْهُ', 'lui'], ['مِنْهَا', 'elle'], ['مِنَّا', 'nous']]],
  ['vers', [['إِلَيَّ', 'moi'], ['إِلَيْكَ', 'toi'], ['إِلَيْهِ', 'lui'], ['إِلَيْهَا', 'elle'], ['إِلَيْنَا', 'nous']]],
  ['sur', [['عَلَيَّ', 'moi'], ['عَلَيْكَ', 'toi'], ['عَلَيْهِ', 'lui'], ['عَلَيْهَا', 'elle'], ['عَلَيْنَا', 'nous']]],
];
const objects: Draw[] = [
  (dice) => {
    const [verb, p] = dice.pick(HELPED);
    const [o, a, b] = dice.mix(OBJECTS);
    return qcm(verb, `Comment dit-on ${quote(o[1](p))}\u202F?`, nfc(verb + o[0]), [nfc(verb + a[0]), nfc(verb + b[0])], 'Le pronom complément se colle au verbe. Pour «\u00A0me\u00A0», c’est ـنِي.');
  },
  (dice) => {
    const [fr, list] = dice.pick(AROUND);
    const [o, a, b] = dice.mix(list);
    return qcm(o[0], `Comment dit-on ${quote(`${fr} ${o[1]}`)}\u202F?`, o[0], [a[0], b[0]], 'La préposition prend les suffixes des possessifs. Après un son i ou ay, ـهُ devient ـهِ.');
  },
  (dice) => {
    const [verb, p] = dice.pick(HELPED);
    const [suffix, fr] = dice.pick(OBJECTS);
    return transform(verb, verb, `Dites ${quote(fr(p))}`, verb + suffix, 'Le pronom complément se colle au verbe. Pour «\u00A0me\u00A0», c’est ـنِي.');
  },
];

/* Nombres et heure */

const TO_TWENTY = ['صِفْر', 'وَاحِد', 'اِثْنَانِ', 'ثَلَاثَة', 'أَرْبَعَة', 'خَمْسَة', 'سِتَّة', 'سَبْعَة', 'ثَمَانِيَة', 'تِسْعَة', 'عَشَرَة',
  'أَحَدَ عَشَرَ', 'اِثْنَا عَشَرَ', 'ثَلَاثَةَ عَشَرَ', 'أَرْبَعَةَ عَشَرَ', 'خَمْسَةَ عَشَرَ', 'سِتَّةَ عَشَرَ', 'سَبْعَةَ عَشَرَ', 'ثَمَانِيَةَ عَشَرَ', 'تِسْعَةَ عَشَرَ', 'عِشْرُونَ'];
const TENS = ['', '', 'عِشْرُونَ', 'ثَلَاثُونَ', 'أَرْبَعُونَ', 'خَمْسُونَ', 'سِتُّونَ', 'سَبْعُونَ', 'ثَمَانُونَ', 'تِسْعُونَ'];

/** Le nombre tel qu'on le compte, de 0 à 99. */
export function numberName(n: number): string {
  if (n <= 20) return nfc(TO_TWENTY[n]);
  const unit = n % 10;
  if (!unit) return nfc(TENS[n / 10]);
  const word = unit === 2 ? TO_TWENTY[2] : `${TO_TWENTY[unit]}\u064C`;
  return nfc(`${word} وَ${TENS[Math.floor(n / 10)]}`);
}

function numberDraws(from: number, to: number, ctx: PracticeContext): Draw[] {
  const rule = to > 20 ? 'L’unité se dit avant la dizaine, reliée par وَ.' : 'De onze à dix-neuf, l’unité passe devant عَشَرَ.';
  const three = (dice: Dice) => {
    const n = from + dice.below(to - from + 1);
    // Le piège classique : 35 et 53.
    const flipped = n > 20 ? Number([...String(n)].reverse().join('')) : n;
    const others = [flipped, ...dice.mix([n + 10, n - 10, n + 1, n - 1, n + 2])].filter((x) => x !== n && x >= from && x <= to);
    return [n, ...new Set(others)].slice(0, 3);
  };
  return [
    (dice) => { const [n, ...o] = three(dice); return qcm(`n${n}`, `Quel nombre lit-on\u00A0: ${numberName(n)}\u202F?`, String(n), o.map(String), rule); },
    (dice) => { const [n, ...o] = three(dice); return qcm(`n${n}`, `Comment dit-on ${n}\u202F?`, numberName(n), o.map(numberName), rule); },
    (dice) => {
      const [n, ...o] = three(dice);
      if (!ctx.spoken(numberName(n)) || o.length < 2) return null;
      return { about: `n${n}`, exercise: { type: 'listen', question: 'Quel nombre entendez-vous\u202F?', audio: numberName(n), options: [n, ...o].map(String), answer: String(n), explanation: rule } };
    },
  ];
}

const HOURS = ['الوَاحِدَةُ', 'الثَّانِيَةُ', 'الثَّالِثَةُ', 'الرَّابِعَةُ', 'الخَامِسَةُ', 'السَّادِسَةُ', 'السَّابِعَةُ', 'الثَّامِنَةُ', 'التَّاسِعَةُ', 'العَاشِرَةُ', 'الحَادِيَةَ عَشْرَةَ', 'الثَّانِيَةَ عَشْرَةَ'];
const QUARTERS = [
  { minutes: 0, tail: '' }, { minutes: 15, tail: ' وَالرُّبْعُ' }, { minutes: 20, tail: ' وَالثُّلُثُ' }, { minutes: 30, tail: ' وَالنِّصْفُ' }, { minutes: 45, tail: ' إِلَّا الرُّبْعَ' },
];
type Time = { h: number; q: (typeof QUARTERS)[number] };
const hourName = ({ h, q }: Time) => nfc(`السَّاعَةُ ${HOURS[(q.minutes === 45 ? h % 12 + 1 : h) - 1]}${q.tail}`);
const hourLabel = ({ h, q }: Time) => `${h}\u00A0h${q.minutes ? `\u00A0${q.minutes}` : ''}`;
const HOUR_RULE = 'L’heure se dit avec un ordinal. «\u00A0Moins le quart\u00A0» se compte à partir de l’heure suivante.';

const hourDraws = (ctx: PracticeContext): Draw[] => {
  const three = (dice: Dice): Time[] => {
    const h = 1 + dice.below(12);
    const [q, r] = dice.mix(QUARTERS);
    const next = h % 12 + 1;
    return [{ h, q }, ...dice.mix([{ h, q: r }, { h: next, q }, { h: next, q: r }]).slice(0, 2)];
  };
  return [
    (dice) => { const t = three(dice); return qcm(`h${hourLabel(t[0])}`, `Quelle heure est-il\u00A0: ${hourName(t[0])}\u202F?`, hourLabel(t[0]), t.slice(1).map(hourLabel), HOUR_RULE); },
    (dice) => { const t = three(dice); return qcm(`h${hourLabel(t[0])}`, `Il est ${hourLabel(t[0])}. Comment le dit-on\u202F?`, hourName(t[0]), t.slice(1).map(hourName), HOUR_RULE); },
    (dice) => {
      const t = three(dice);
      if (!ctx.spoken(hourName(t[0]))) return null;
      return { about: `h${hourLabel(t[0])}`, exercise: { type: 'listen', question: 'Quelle heure entendez-vous\u202F?', audio: hourName(t[0]), options: t.map(hourLabel), answer: hourLabel(t[0]), explanation: HOUR_RULE } };
    },
  ];
};

/** Textes à enregistrer en plus de ceux du cours. */
export const practiceAudio = (): string[] => [
  ...Array.from({ length: 100 }, (_, n) => numberName(n)),
  ...HOURS.flatMap((_, i) => QUARTERS.map((q) => hourName({ h: i + 1, q }))),
];

/* Comparatif, ordinaux, participes, noms d'action, verbes et prépositions */

const COMPARATIVES: [string, string, string][] = [
  ['كَبِير', 'أَكْبَر', 'plus grand'], ['صَغِير', 'أَصْغَر', 'plus petit'], ['طَوِيل', 'أَطْوَل', 'plus long'], ['قَصِير', 'أَقْصَر', 'plus court'],
  ['جَمِيل', 'أَجْمَل', 'plus beau'], ['سَرِيع', 'أَسْرَع', 'plus rapide'], ['قَدِيم', 'أَقْدَم', 'plus ancien'], ['سَهْل', 'أَسْهَل', 'plus facile'],
  ['صَعْب', 'أَصْعَب', 'plus difficile'], ['قَرِيب', 'أَقْرَب', 'plus proche'], ['بَعِيد', 'أَبْعَد', 'plus éloigné'], ['نَظِيف', 'أَنْظَف', 'plus propre'],
  ['رَخِيص', 'أَرْخَص', 'moins cher'], ['وَاسِع', 'أَوْسَع', 'plus large'],
];
const ORDINALS: [string, string, string][] = [
  ['الأَوَّل', 'الأُولَى', 'premier'], ['الثَّانِي', 'الثَّانِيَة', 'deuxième'], ['الثَّالِث', 'الثَّالِثَة', 'troisième'], ['الرَّابِع', 'الرَّابِعَة', 'quatrième'],
  ['الخَامِس', 'الخَامِسَة', 'cinquième'], ['السَّادِس', 'السَّادِسَة', 'sixième'], ['السَّابِع', 'السَّابِعَة', 'septième'], ['الثَّامِن', 'الثَّامِنَة', 'huitième'],
  ['التَّاسِع', 'التَّاسِعَة', 'neuvième'], ['العَاشِر', 'العَاشِرَة', 'dixième'],
];
const PARTICIPLES: [string, string, string, string][] = [
  ['كَتَبَ', 'écrire', 'كَاتِب', 'مَكْتُوب'], ['فَتَحَ', 'ouvrir', 'فَاتِح', 'مَفْتُوح'], ['عَرَفَ', 'savoir', 'عَارِف', 'مَعْرُوف'],
  ['شَرِبَ', 'boire', 'شَارِب', 'مَشْرُوب'], ['فَهِمَ', 'comprendre', 'فَاهِم', 'مَفْهُوم'], ['سَمِعَ', 'entendre', 'سَامِع', 'مَسْمُوع'],
  ['طَبَخَ', 'cuisiner', 'طَابِخ', 'مَطْبُوخ'], ['طَلَبَ', 'demander', 'طَالِب', 'مَطْلُوب'],
];
const ACTIONS: [string, string, string, string][] = [
  ['كَتَبَ', 'écrire', 'كِتَابَة', 'écriture'], ['قَرَأَ', 'lire', 'قِرَاءَة', 'lecture'], ['دَخَلَ', 'entrer', 'دُخُول', 'entrée'],
  ['خَرَجَ', 'sortir', 'خُرُوج', 'sortie'], ['فَهِمَ', 'comprendre', 'فَهْم', 'compréhension'], ['نَامَ', 'dormir', 'نَوْم', 'sommeil'],
  ['سَاعَدَ', 'aider', 'مُسَاعَدَة', 'aide'], ['تَعَلَّمَ', 'apprendre', 'تَعَلُّم', 'apprentissage'], ['أَرْسَلَ', 'envoyer', 'إِرْسَال', 'envoi'],
  ['اِسْتَعْمَلَ', 'utiliser', 'اِسْتِعْمَال', 'utilisation'], ['عَلَّمَ', 'enseigner', 'تَعْلِيم', 'enseignement'], ['وَصَلَ', 'arriver', 'وُصُول', 'arrivée'],
];
const GOVERNED: [string, string, string][] = [
  ['بَحَثَ', 'chercher', 'عَنْ'], ['حَصَلَ', 'obtenir', 'عَلَى'], ['اِعْتَمَدَ', 'compter sur, dépendre de', 'عَلَى'], ['شَارَكَ', 'participer à', 'فِي'],
  ['رَغِبَ', 'désirer', 'فِي'], ['اِحْتَاجَ', 'avoir besoin de', 'إِلَى'], ['اِسْتَمَعَ', 'écouter', 'إِلَى'], ['خَافَ', 'avoir peur de', 'مِنْ'],
  ['وَافَقَ', 'être d’accord sur', 'عَلَى'], ['نَظَرَ', 'regarder', 'إِلَى'], ['فَكَّرَ', 'réfléchir à', 'فِي'],
  ['اِنْتَقَلَ', 'déménager à', 'إِلَى'], ['دَافَعَ', 'défendre', 'عَنْ'], ['تَأَكَّدَ', 's’assurer de', 'مِنْ'], ['حَافَظَ', 'préserver', 'عَلَى'],
];
/** Un moule à reconnaître : la bonne forme parmi celles d'autres mots. */
const pairDraws = (list: [source: string, answer: string, meaning: string, trap?: string][], ask: string, rule: string): Draw[] => [
  (dice) => {
    const [[s, a, fr, trap], ...rest] = dice.mix(list);
    return qcm(s, `${ask}\u00A0: ${s}, ${quote(fr)}`, a, [...(trap ? [trap] : []), ...rest.map((x) => x[1])], rule);
  },
  (dice) => {
    const [s, a, fr] = dice.pick(list);
    return bare(s) === bare(a) ? null : transform(s, s, ask, a, rule, fr);
  },
];
const governed: Draw = (dice) => {
  const [verb, fr, prep] = dice.pick(GOVERNED);
  return qcm(verb, `Quelle préposition suit ${verb}, ${quote(fr)}\u202F?`, prep, dice.mix(['عَنْ', 'عَلَى', 'فِي', 'إِلَى', 'مِنْ'].filter((p) => p !== prep)), `On dit ${verb} ${prep}. Le verbe et sa préposition s’apprennent ensemble.`);
};
const ordinals: Draw = (dice) => {
  const [[m, f, fr], b, c] = dice.mix(ORDINALS);
  const fem = dice.below(2) === 1;
  const feminineFrench = fr === 'premier' ? 'première' : fr;
  return qcm(m, `Comment dit-on ${quote(fem ? `la ${feminineFrench}` : `le ${fr}`)}\u202F?`, fem ? f : m, fem ? [m, b[1]] : [f, c[0]], 'Les ordinaux suivent le moule فَاعِل, et s’accordent comme des adjectifs. Seul «\u00A0premier\u00A0» est à part.');
};
/** Pluriels du lexique : on les reconnaît, plusieurs étant parfois admis. */
const plurals = (list: Word[], rule: string): Draw[] => {
  const known = list.filter((w) => w.plural && !/\s/.test(w.arabic) && bare(w.plural) !== bare(w.arabic));
  if (known.length < 4) return [];
  return [
    (dice) => {
      const [w, ...rest] = dice.mix(known);
      return qcm(w.arabic, `Quel est le pluriel de ${w.arabic}, ${quote(w.translation)}\u202F?`, w.plural!, rest.map((x) => x.plural!), rule);
    },
    (dice) => {
      const set = distinct(dice.pick(known), dice.mix(known), 4, (x) => x.translation, (x) => x.plural!);
      return set && { about: set[0].arabic, exercise: { type: 'match', question: 'Associez chaque nom à son pluriel.', pairs: set.map((x) => [x.arabic, x.plural!] as [string, string]), explanation: rule } };
    },
  ];
};

/* ─── Quelle règle pour quelle leçon ───────────────────────────────────── */

function ruleDraws(id: string, ctx: PracticeContext, seen: Word[]): Draw[] {
  const verbs = (levels: string, test: (v: PracticeVerb) => boolean = () => true) => ctx.verbs.filter((v) => levels.includes(v.level) && test(v));
  const everyone: Person[] = ['1s', '2ms', '2fs', '3ms', '3fs', '1p', '3mp'];
  const plain = (v: PracticeVerb) => v.form === 'I' && !v.root.some((c) => 'ويء'.includes(c)) && v.root[1] !== v.root[2];
  const weak = (c: string) => c === 'و' || c === 'ي';
  const nouns = seen.filter((w) => !w.present);

  switch (id) {
    case 'a1-02': return letterDraws(ctx.letters.filter((l) => l.forms), ctx, false);
    case 'a1-01': return letterDraws(ctx.letters.filter((l) => l.forms && ['baa', 'taa', 'thaa', 'meem', 'laam', 'daal', 'raa', 'seen'].includes(l.id)), ctx, false);
    case 'a1-03': case 'a1-04': case 'a1-05': case 'a1-06': return letterDraws(ctx.letters.filter((l) => l.forms), ctx, true);
    case 'a1-08': return letterDraws(ctx.letters.filter((l) => ['saad', 'daad', 'taa2', 'zaa', 'haa', 'khaa', 'ayn', 'ghayn', 'qaaf', 'seen', 'daal', 'taa', 'kaaf'].includes(l.id)), ctx, false);
    case 'a1-10': return article(nouns);
    case 'a1-13': case 'a1-16': return [feminine(PEOPLE)];
    case 'a1-17': return [demonstratives];
    case 'a1-19': return possessives;
    case 'a1-20': return [having];
    case 'a1-22': return [agreement, feminine(ADJECTIVES)];
    case 'a1-23': return colors;
    case 'a1-24': return numberDraws(0, 20, ctx);
    case 'a1-27': case 'a1-29': return verbDraws(verbs('A1'), ['present'], everyone);
    case 'a1-28': return verbDraws(verbs('A1'), ['present'], everyone).slice(0, 1);
    case 'a1-30': return hourDraws(ctx);
    case 'a1-32': return [annexation];
    case 'a2-02': return verbDraws(verbs('A1'), ['past'], everyone);
    case 'a2-04': return verbDraws(verbs('A1', plain), ['lam', 'lan'], everyone);
    case 'a2-05': return verbDraws(verbs('A1'), ['future'], everyone);
    case 'a2-07': return objects;
    case 'a2-08': return verbDraws(verbs('A1A2', (v) => ['dhahab', 'rajaʿ', 'dakhal', 'kharaj', 'wasal', 'rakib', 'safar', 'ʿad'].includes(v.id)), ['past', 'present'], everyone);
    case 'a2-10': return plurals(seen.filter((w) => w.plural && /(َات|ُونَ)$/.test(nfc(w.plural))), 'Au pluriel régulier, les personnes prennent ـُونَ, et la plupart des mots en ة prennent ـَات.');
    case 'a2-11': return plurals(seen.filter((w) => w.plural && !/(َات|ُونَ)$/.test(nfc(w.plural))), 'Au pluriel brisé, les consonnes restent et les voyelles changent de moule.');
    case 'a2-12': return dual;
    case 'a2-13': return pairDraws(COMPARATIVES, 'Mettez au comparatif', 'Les trois consonnes de l’adjectif se coulent dans le moule أَفْعَل.');
    case 'a2-14': return numberDraws(21, 99, ctx);
    case 'a2-15': return [ordinals];
    case 'a2-17': return verbDraws(verbs('A1', (v) => v.id !== 'rakib'), ['command', 'forbid'], ['2ms', '2fs', '2mp']);
    case 'a2-18': return verbDraws(verbs('A1A2', (v) => !['kan', 'istataʿ', 'arad'].includes(v.id)), ['an'], everyone);
    case 'b1-02': return [
      ...pairDraws(PARTICIPLES.map(([v, fr, a, p]) => [v, a, fr, p]), 'Donnez le participe actif', 'Le participe actif d’un verbe simple suit le moule فَاعِل.'),
      ...pairDraws(PARTICIPLES.map(([v, fr, a, p]) => [v, p, fr, a]), 'Donnez le participe passif', 'Le participe passif d’un verbe simple suit le moule مَفْعُول.'),
    ];
    case 'b1-03': return pairDraws(ACTIONS.map(([v, fr, n]) => [v, n, fr]), 'Donnez le nom d’action', 'Libre pour un verbe simple, le nom d’action est prévisible pour un verbe dérivé.');
    case 'b1-04': return verbDraws(verbs('A1A2', plain), ['lam', 'lan', 'an', 'present'], everyone);
    case 'b1-05': return verbDraws(verbs('A2B1', (v) => v.form === 'I' && !weak(v.root[2]) && v.root[2] !== 'ء' && (weak(v.root[1]) || v.root[0] === 'و')), ['past', 'present', 'lam'], everyone);
    case 'b1-06': return verbDraws(verbs('A2B1', (v) => v.form === 'I' && v.id !== 'ata' && (weak(v.root[2]) || v.root[1] === v.root[2])), ['past', 'present', 'lam'], everyone);
    case 'b1-31': return [governed];
    default: return [];
  }
}

/* ─── La série ─────────────────────────────────────────────────────────── */

/** Du plus simple au plus exigeant : reconnaître, reconstruire, écrire. */
const EFFORT: Record<Exercise['type'], number> = {
  match: 0, qcm: 1, listen: 1, fill: 2, order: 3, build: 3, transform: 4, dictation: 5, write: 6,
};

/** Tire `count` questions sur la matière d'une leçon. */
export function drawExercises(lesson: Lesson, ctx: PracticeContext, count: number, seed: number): Exercise[] {
  const dice = new Dice(seed);
  const rank = ctx.lessons.findIndex((l) => l.id === lesson.id);
  const before = ctx.lessons.slice(Math.max(0, rank - 12), rank).reverse();
  const stage = rank + 1;

  // Une leçon de grammaire introduit peu de mots : on reprend ceux d'avant.
  const own = ctx.wordsOf(lesson.id);
  const earlier: Word[] = [];
  for (const l of before) { if (own.length + earlier.length >= 24) break; earlier.push(...ctx.wordsOf(l.id)); }
  const wordPool = own.length >= 6 ? own : [...own, ...dice.mix(earlier).slice(0, 14 - own.length)];
  const phrases = sentencesOf(lesson);
  const past = before.flatMap(sentencesOf);
  const phrasePool = phrases.length >= 3 ? phrases : [...phrases, ...dice.mix(past.slice(0, 40)).slice(0, 8 - phrases.length)];

  const seen = [...own, ...ctx.lessons.slice(0, rank).flatMap((l) => ctx.wordsOf(l.id))];
  const families = [
    ruleDraws(lesson.id, ctx, seen),
    stage > 6 ? sentenceDraws(phrasePool, past, ctx, stage) : [],
    wordDraws(wordPool, earlier, ctx, stage),
  ].filter((f) => f.length);

  const out: Drawn[] = [];
  const used = new Set<string>();
  const times = new Map<Draw, number>();
  // On passe d'une famille à l'autre, et on épuise les formats avant d'en répéter un.
  for (let turn = 0; out.length < count && turn < count * 30; turn++) {
    const family = families[turn % families.length];
    const least = Math.min(...family.map((d) => times.get(d) ?? 0));
    const draw = dice.pick(family.filter((d) => (times.get(d) ?? 0) === least));
    times.set(draw, least + 1);
    const drawn = draw(dice);
    if (!drawn || used.has(drawn.about)) continue;
    used.add(drawn.about);
    out.push(drawn);
  }
  return out.map((d) => d.exercise).sort((a, b) => EFFORT[a.type] - EFFORT[b.type]);
}

/**
 * La série d'une leçon. La première fois, tous les exercices rédigés, puis
 * quelques-uns tirés au sort. Ensuite la proportion s'inverse : une partie
 * des exercices du cours, au milieu de questions toujours nouvelles.
 */
export function buildSeries(lesson: Lesson, ctx: PracticeContext, attempts: number, seed: number): Exercise[] {
  if (attempts === 0) return [...lesson.exercises, ...drawExercises(lesson, ctx, DRAWN_FIRST, seed)];
  const drawn = drawExercises(lesson, ctx, DRAWN_AGAIN, seed);
  const kept = new Set(new Dice(seed + 7).mix(lesson.exercises).slice(0, SERIES - drawn.length));
  return [...lesson.exercises.filter((e) => kept.has(e)), ...drawn]
    .sort((a, b) => EFFORT[a.type] - EFFORT[b.type]);
}
