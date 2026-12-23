/* ──────────────────────────────────────────────────────────────────────────
   Outils arabe : diacritiques (tachkīl) et romanisation.

   Convention de romanisation retenue (ALA-LC simplifiée) :
     ʾ = hamza (همزة)           ʿ = ʿayn (عين)
     ā ī ū = voyelles longues   a i u = voyelles brèves
     ṣ ḍ ṭ ẓ ḥ = emphatiques et ḥāʾ
   Elle est appliquée de façon identique partout dans l'application et dans
   les fichiers de données, pour qu'un même mot s'écrive toujours pareil.
────────────────────────────────────────────────────────────────────────── */

/* ─── Signes Unicode ───────────────────────────────────────────────────── */
const FATHA = 'َ';
const DAMMA = 'ُ';
const KASRA = 'ِ';
const FATHATAN = 'ً';
const DAMMATAN = 'ٌ';
const KASRATAN = 'ٍ';
const SHADDA = 'ّ';
const SUKUN = 'ْ';
const SUPERSCRIPT_ALEF = 'ٰ';
const TATWEEL = 'ـ';

/**
 * Tous les signes vocaliques : ḥarakāt, tanwīn, sukūn, shadda, alif
 * suscrit, signes coraniques. Les retirer rend le texte tel qu'il
 * apparaît réellement dans un journal ou un livre arabe.
 */
const DIACRITIC_CLASS = '[ؐ-ًؚ-ٰٟۖ-ۭ]';
const TASHKEEL_RE = new RegExp(DIACRITIC_CLASS, 'gu');
const ONE_DIACRITIC_RE = new RegExp(`^${DIACRITIC_CLASS}$`, 'u');

/**
 * Retire tous les diacritiques (le tatwīl décoratif est conservé) et
 * ramène l'alif waṣla à un alif nu, puisque c'est ainsi qu'il s'écrit
 * dans un texte non vocalisé.
 */
export const stripTashkeel = (text: string): string =>
  text ? text.replace(TASHKEEL_RE, '').replace(/ٱ/g, 'ا') : '';

/**
 * Texte arabe prêt à l'affichage selon la préférence de l'utilisateur.
 * À n'utiliser que pour l'affichage : la romanisation doit toujours être
 * calculée sur le texte vocalisé d'origine, sinon elle perd ses voyelles.
 */
export const displayArabic = (text: string, showTashkeel: boolean): string =>
  showTashkeel ? text : stripTashkeel(text);

/* ─── Romanisation ─────────────────────────────────────────────────────── */

const CONSONANTS: Record<string, string> = {
  'ء': 'ʾ', // ء
  'أ': 'ʾ', // أ
  'إ': 'ʾ', // إ
  'ؤ': 'ʾ', // ؤ
  'ئ': 'ʾ', // ئ
  'آ': 'ʾā', // آ
  'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j',
  'ح': 'ḥ', 'خ': 'kh', 'د': 'd', 'ذ': 'dh',
  'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh',
  'ص': 'ṣ', 'ض': 'ḍ', 'ط': 'ṭ', 'ظ': 'ẓ',
  'ع': 'ʿ', 'غ': 'gh', 'ف': 'f', 'ق': 'q',
  'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n',
  'ه': 'h', 'و': 'w', 'ي': 'y', 'ة': 't',
  // Variantes perso-arabes parfois présentes dans du texte copié-collé
  'ک': 'k', 'ی': 'y',
};

/** Ponctuation arabe, rendue avec son équivalent latin. */
const PUNCTUATION: Record<string, string> = {
  '؟': '?', '،': ',', '؛': ';', '٫': ',', '٬': ' ', '؞': '…', '٭': '*',
};

/**
 * Proclitiques d'une seule lettre, soudés au mot suivant : بِالقَلَمِ,
 * كَالأَسَدِ, لِلطَّالِبِ. Sans ce traitement, l'article qui les suit n'était
 * pas reconnu et بِالتَّوْفِيق se romanisait « bilttawfīq ».
 */
const PROCLITICS: Record<string, string> = {
  'ب': 'bi', 'ل': 'li', 'ك': 'ka', 'و': 'wa', 'ف': 'fa',
};

const ALEF = 'ا';
const ALEF_WASLA = 'ٱ';
const ALEF_MAQSURA = 'ى';
const LAM = 'ل';
const WAW = 'و';
const YAA = 'ي';
const TAA_MARBUTA = 'ة';

const isAlefCarrier = (c: string) => c === ALEF || c === ALEF_WASLA;

/** Lettres solaires : le lām de l'article s'assimile devant elles. */
const SUN_LETTERS = new Set([
  'ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س',
  'ش', 'ص', 'ض', 'ط', 'ظ', 'ل', 'ن',
]);

type Unit = {
  /** Lettre consonantique porteuse. */
  c: string;
  /** La lettre porte une shadda (gémination). */
  shadda: boolean;
  /** 'a' | 'i' | 'u' | '' (sukūn explicite) | null (aucun signe). */
  vowel: string | null;
  /** 'an' | 'in' | 'un' | null. */
  tanween: string | null;
  /** La lettre porte un alif suscrit, donc une voyelle longue ā. */
  longA: boolean;
};

const isDiacritic = (ch: string) => ONE_DIACRITIC_RE.test(ch);

/* Lettres arabes de base, sans aucun signe combinant : une classe mêlant
   lettres et marques combinantes est signalée comme ambiguë. */
const ARABIC_LETTER_RE = new RegExp('[\\u0621-\\u064A\\u0671]', 'u');
const isArabicChar = (ch: string) => ARABIC_LETTER_RE.test(ch) || isDiacritic(ch);

/**
 * Graphies figées que l'algorithme ne peut pas déduire : dans الله, le lām
 * de l'article fusionne avec le lām du radical, ce qui donne « allāh » et
 * non « al-llah ». La clé est le mot dévocalisé.
 */
const FIXED_SPELLINGS: Record<string, string> = {
  'الله': 'allāh',
  'لله': 'lillāh',
  'بالله': 'billāh',
  'والله': 'wallāh',
  'اللهم': 'allāhumma',
  'طه': 'ṭāhā',
  'لكن': 'lākin',
  'هذا': 'hādhā',
  'هذه': 'hādhihi',
  'ذلك': 'dhālika',
  'هؤلاء': 'hāʾulāʾi',
  'أولئك': 'ʾulāʾika',
  'الرحمن': 'ar-raḥmān',
  // Les relatifs commencent comme un nom défini, sans en être un.
  'الذي': 'alladhī', 'التي': 'allatī', 'الذين': 'alladhīna',
  'اللذان': 'alladhāni', 'اللتان': 'allatāni', 'اللواتي': 'allawātī',
};

/** Découpe un mot en unités « consonne + signes ». */
function tokenize(word: string): Unit[] {
  const units: Unit[] = [];
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    if (ch === TATWEEL) continue;
    if (isDiacritic(ch)) continue; // signe orphelin, sans consonne avant lui

    const unit: Unit = { c: ch, shadda: false, vowel: null, tanween: null, longA: false };

    // Absorbe tous les signes qui suivent la consonne.
    while (i + 1 < word.length && isDiacritic(word[i + 1])) {
      const d = word[++i];
      if (d === SHADDA) unit.shadda = true;
      else if (d === SUKUN) unit.vowel = '';
      else if (d === FATHA) unit.vowel = 'a';
      else if (d === KASRA) unit.vowel = 'i';
      else if (d === DAMMA) unit.vowel = 'u';
      else if (d === FATHATAN) unit.tanween = 'an';
      else if (d === DAMMATAN) unit.tanween = 'un';
      else if (d === KASRATAN) unit.tanween = 'in';
      else if (d === SUPERSCRIPT_ALEF) unit.longA = true;
      // madda et signes coraniques : ignorés
    }
    units.push(unit);
  }
  return units;
}

/** Allonge la dernière voyelle brève émise (a → ā, i → ī, u → ū). */
function lengthenLast(out: string[], short: string, long: string): boolean {
  if (!out.length) return false;
  const last = out[out.length - 1];
  if (!last.endsWith(short)) return false;
  out[out.length - 1] = last.slice(0, -short.length) + long;
  return true;
}

function romanizeWord(word: string): string {
  // La ponctuation éventuellement collée au mot est traitée à part, pour que
  // « الله، » trouve quand même son entrée dans la table des graphies figées.
  const edge = (s: string, fromEnd: boolean) => {
    let n = 0;
    while (n < s.length && !isArabicChar(s[fromEnd ? s.length - 1 - n : n])) n++;
    return fromEnd ? s.slice(s.length - n) : s.slice(0, n);
  };
  const lead = edge(word, false);
  const trail = edge(word.slice(lead.length), true);
  const core = word.slice(lead.length, word.length - trail.length);
  const fixed = FIXED_SPELLINGS[stripTashkeel(core)];
  if (fixed) {
    const punct = [...trail].map((c) => PUNCTUATION[c] ?? c).join('');
    return lead + fixed + punct;
  }

  const units = tokenize(word);
  if (!units.length) return '';

  const out: string[] = [];
  let i = 0;

  /**
   * Écrit l'article dont le lām se trouve à `lamIdx` et renvoie l'indice
   * de reprise. `vowel` est la voyelle d'attaque (« a » en début d'énoncé,
   * vide après un proclitique ou un alif waṣla, où elle s'élide).
   */
  const writeArticle = (lamIdx: number, vowel: string): number => {
    const head = units[lamIdx + 1];
    if (head && SUN_LETTERS.has(head.c) && head.c !== LAM) {
      // الشَّمْس → ash-shams : le lām s'efface, la consonne se redouble.
      out.push(vowel + CONSONANTS[head.c] + '-');
      head.shadda = false; // la première moitié vient d'être écrite
    } else {
      out.push(vowel + 'l-');
    }
    return lamIdx + 1;
  };

  const first = units[0];

  // ── Proclitique + article : بِالتَّوْفِيق, كَالأَسَدِ ────────────────────
  if (
    units.length >= 4 &&
    PROCLITICS[first.c] && first.vowel &&
    isAlefCarrier(units[1].c) && units[2].c === LAM
  ) {
    out.push(PROCLITICS[first.c] + '-');
    i = writeArticle(2, '');
  }
  // ── لِـ + article, où l'alif disparaît à l'écrit : لِلطَّالِبِ ──────────
  else if (
    units.length >= 3 &&
    first.c === LAM && first.vowel === 'i' &&
    units[1].c === LAM && !units[1].vowel && !units[1].shadda
  ) {
    out.push('li-');
    i = writeArticle(1, '');
  }
  // ── Article seul : assimilation solaire ou lunaire ───────────────────
  else if (units.length >= 3 && isAlefCarrier(first.c) && units[1].c === LAM && !units[1].tanween) {
    // L'alif waṣla note justement que la voyelle initiale s'élide en
    // liaison : مَعَ ٱلسَّلَامَةِ → maʿa s-salāmati (et non « as-salāmati »).
    i = writeArticle(1, first.c === ALEF_WASLA ? '' : 'a');
  }

  for (; i < units.length; i++) {
    const u = units[i];

    // ── Alif : support de voyelle longue ou hamza de liaison ───────────
    if (isAlefCarrier(u.c)) {
      if (u.vowel) {
        // اُكْتُبْ : l'alif prothétique porte sa propre voyelle.
        out.push(u.vowel);
      } else if (i === 1 && PROCLITICS[first.c] && units[2]?.vowel === '') {
        // وَانْتَظَرَ → wantaẓara : l'alif de liaison est muet après « et ».
      } else if (lengthenLast(out, 'a', 'ā')) {
        // بَاب → bāb
      } else if (!out.length) {
        // اِسْم → ism : voyelle d'appui devant une consonne à sukūn.
        const next = units[i + 1];
        if (next && next.vowel === '') out.push('i');
      }
      continue;
    }

    // ── Alif maqṣūra : simple support du ā final ───────────────────────
    if (u.c === ALEF_MAQSURA) {
      const last = out.length ? out[out.length - 1] : '';
      // مُسْتَشْفًى : le tanwīn porté par la consonne précédente a déjà
      // tout dit, l'alif maqṣūra n'ajoute rien.
      if (!/[aiu]n$/.test(last) && !lengthenLast(out, 'a', 'ā') && !u.tanween) {
        out.push('ā');
      }
      continue;
    }

    // ── Wāw / Yāʾ : voyelle longue, diphtongue ou consonne ─────────────
    if ((u.c === WAW || u.c === YAA) && !u.shadda && (u.vowel === null || u.vowel === '')) {
      const isWaw = u.c === WAW;
      if (lengthenLast(out, isWaw ? 'u' : 'i', isWaw ? 'ū' : 'ī')) continue;
      if (out.length && out[out.length - 1].endsWith('a')) {
        out[out.length - 1] += isWaw ? 'w' : 'y'; // بَيْت → bayt, يَوْم → yawm
        continue;
      }
      out.push(isWaw ? 'w' : 'y'); // vraie consonne, sans voyelle notée
      continue;
    }

    // ── Tāʾ marbūṭa ───────────────────────────────────────────────────
    if (u.c === TAA_MARBUTA) {
      if (u.tanween) out.push('t' + u.tanween); // مَدْرَسَةٌ → madrasatun
      else if (u.vowel) out.push('t' + u.vowel); // مَدْرَسَةِ → madrasati
      // À la pause, le -a de la fatḥa précédente suffit : مَدِينَة → madīna
      continue;
    }

    // ── Consonne ordinaire ────────────────────────────────────────────
    const base = CONSONANTS[u.c];
    if (base === undefined) {
      out.push(PUNCTUATION[u.c] ?? u.c); // ponctuation, chiffre…
      continue;
    }

    let piece = u.shadda ? base + base : base;
    if (u.longA) piece += 'ā';
    else if (u.vowel) piece += u.vowel;
    if (u.tanween) piece += u.tanween;
    out.push(piece);
  }

  return (
    out
      .join('')
      // Suffixe de relation (nisba) : رَمَادِيّ se lit « ramādī », pas
      // « ramādiyy ».
      .replace(/iyy$/, 'ī')
  );
}

/**
 * Romanise un texte arabe vocalisé.
 *
 * Important : passer le texte **avec** ses diacritiques. Sur un texte
 * dévocalisé la fonction ne peut rien deviner et rendra un squelette
 * consonantique (ktb au lieu de kataba).
 */
export const transliterateArabic = (text: string): string => {
  if (!text) return '';
  return text
    .split(/(\s+)/)
    .map((chunk) => (/^\s*$/.test(chunk) ? ' ' : romanizeWord(chunk)))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
};
