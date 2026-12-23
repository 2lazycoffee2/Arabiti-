import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import LEXICON from '../data/lexicon.json';
import type { ReactNode } from 'react';
import { safeGetItem, safeSetItem, safeGetJSON } from '../utils/storage';
import { THEME_PAIRS } from '../utils/theme';
import type { Theme } from '../utils/theme';
import type { ExamAttempt, ProgressState, SrsDomain, QuizRun } from '../utils/progress';
import type { Level } from '../types/lesson';
import { DEFAULT_VOICE, VOICES } from '../utils/speech';
import type { VoiceId } from '../utils/speech';
import {
  loadProgress,
  saveProgress,
  clearProgress,
  emptyProgress,
  reviewItem,
  markKnown,
  recordLessonAttempt,
  recordExam,
  recordQuizRun,
  readStory,
  addStudyTime,
  traceLetter,
  isLessonPassed,
  passedLessonIds,
} from '../utils/progress';
import { mergeProgress } from '../utils/backup';
import type { Backup } from '../utils/backup';

interface AppContextType {
  showTashkeel: boolean;
  setShowTashkeel: (val: boolean) => void;
  showRomanization: boolean;
  setShowRomanization: (val: boolean) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  /** Bascule clair ↔ sombre en gardant la teinte choisie (rose, vert…). */
  toggleLightDark: () => void;
  userName: string;
  setUserName: (name: string) => void;
  /** Voix utilisée pour toutes les lectures audio. */
  voiceId: VoiceId;
  setVoiceId: (id: VoiceId) => void;

  /* ── Progression ──────────────────────────────────────────────────── */
  progress: ProgressState;
  /** Leçons validées (≥ 80 % de bonnes réponses). */
  completedLessons: string[];
  isLessonCompleted: (id: string) => boolean;
  completedStories: string[];
  completeStory: (id: string) => void;
  /** Enregistre une révision espacée et met à jour XP et série. */
  review: (domain: SrsDomain, id: string, correct: boolean) => void;
  /** Force un item au niveau « acquis » (ou l'en retire). */
  setKnown: (domain: SrsDomain, id: string, known: boolean) => void;
  /** `vocabIds` : les mots nouveaux de la leçon, mis en révision si elle est validée. */
  submitLesson: (lessonId: string, score: number, total: number, vocabIds?: string[]) => void;
  submitExam: (level: Level, attempt: Omit<ExamAttempt, 'at'>) => void;
  submitQuiz: (run: Omit<QuizRun, 'at'>) => void;
  /** Une lettre vient d'être tracée de mémoire. */
  submitTrace: (letterId: string) => void;
  /** Fond une sauvegarde dans la progression présente. */
  restore: (backup: Backup) => void;
  resetData: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider = ({ children }: { children: ReactNode }) => {
  /* ── Préférences de lecture ─────────────────────────────────────────── */
  const [showTashkeel, setShowTashkeel] = useState(() =>
    safeGetJSON<boolean>('pa-settings-tashkeel', true),
  );
  // Volontairement désactivée au départ : lire la translittération au lieu du
  // script est le principal frein à l'apprentissage de l'arabe. Elle reste à
  // un clic, et la page Alphabet l'affiche toujours puisque c'est son sujet.
  const [showRomanization, setShowRomanization] = useState(() =>
    safeGetJSON<boolean>('pa-settings-romanization', false),
  );
  const [theme, setTheme] = useState<Theme>(
    () => (safeGetItem('pa-theme') as Theme) || 'dark',
  );
  const [userName, setUserName] = useState(() => safeGetItem('pa-user-name') || '');

  const [voiceId, setVoiceId] = useState<VoiceId>(() => {
    const saved = safeGetItem('pa-voice');
    // Une voix enregistrée puis retirée du manifeste ne doit pas rendre
    // l'application muette.
    return saved && VOICES.some((v) => v.id === saved) ? saved : DEFAULT_VOICE;
  });

  /* ── Progression ────────────────────────────────────────────────────── */
  const [progress, setProgress] = useState<ProgressState>(loadProgress);

  useEffect(() => { safeSetItem('pa-settings-tashkeel', JSON.stringify(showTashkeel)); }, [showTashkeel]);
  useEffect(() => { safeSetItem('pa-settings-romanization', JSON.stringify(showRomanization)); }, [showRomanization]);
  useEffect(() => { safeSetItem('pa-user-name', userName); }, [userName]);
  useEffect(() => { safeSetItem('pa-voice', voiceId); }, [voiceId]);

  useEffect(() => {
    safeSetItem('pa-theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => { saveProgress(progress); }, [progress]);

  /* ── Temps d'étude réel ─────────────────────────────────────────────── */
  // Compté par minute, si l'onglet est visible et que l'élève a bougé depuis
  // moins de deux minutes : une page laissée ouverte toute la nuit ne fait
  // pas dix heures de travail.
  const lastMove = useRef(0);
  useEffect(() => {
    const moved = () => { lastMove.current = Date.now(); };
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove'] as const;
    events.forEach((e) => window.addEventListener(e, moved, { passive: true }));
    const timer = window.setInterval(() => {
      if (!document.hidden && Date.now() - lastMove.current < 120_000) {
        setProgress((p) => addStudyTime(p, 60));
      }
    }, 60_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, moved));
      window.clearInterval(timer);
    };
  }, []);

  /* ── Actions ────────────────────────────────────────────────────────── */
  const review = useCallback((domain: SrsDomain, id: string, correct: boolean) => {
    setProgress((p) => reviewItem(p, domain, id, correct));
  }, []);

  const setKnown = useCallback((domain: SrsDomain, id: string, known: boolean) => {
    setProgress((p) => markKnown(p, domain, id, known));
  }, []);

  const submitLesson = useCallback((lessonId: string, score: number, total: number, vocabIds?: string[]) => {
    setProgress((p) => recordLessonAttempt(p, lessonId, score, total, vocabIds));
  }, []);

  const submitExam = useCallback((level: Level, attempt: Omit<ExamAttempt, 'at'>) => {
    setProgress((p) => recordExam(p, level, attempt));
  }, []);

  const submitQuiz = useCallback((run: Omit<QuizRun, 'at'>) => {
    setProgress((p) => recordQuizRun(p, run));
  }, []);

  const completeStory = useCallback((id: string) => {
    setProgress((p) => readStory(p, id, (LEXICON.stories as Record<string, string[]>)[id] ?? []));
  }, []);

  const submitTrace = useCallback((letterId: string) => {
    setProgress((p) => traceLetter(p, letterId));
  }, []);

  const restore = useCallback((backup: Backup) => {
    setProgress((p) => mergeProgress(p, backup.progress));
    setUserName((name) => name || backup.name);
  }, []);

  const toggleLightDark = useCallback(() => {
    setTheme((t) => THEME_PAIRS[t] ?? 'light');
  }, []);

  const resetData = useCallback(() => {
    setUserName('');
    setProgress(emptyProgress());
    clearProgress();
    // HashRouter : l'application vit sous `#/`. Rediriger vers `/` tout court
    // sortait du périmètre servi sur GitHub Pages et affichait un 404.
    window.location.hash = '#/';
    window.location.reload();
  }, []);

  const completedLessons = passedLessonIds(progress);

  return (
    <AppContext.Provider
      value={{
        showTashkeel, setShowTashkeel,
        showRomanization, setShowRomanization,
        theme, setTheme, toggleLightDark,
        userName, setUserName,
        voiceId, setVoiceId,
        progress,
        completedLessons,
        isLessonCompleted: (id) => isLessonPassed(progress.lessons[id]),
        completedStories: progress.stories,
        completeStory,
        review, setKnown, submitLesson, submitExam, submitQuiz,
        submitTrace, restore, resetData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};
