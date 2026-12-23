import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { STORY_LEXICON } from '../utils/storyLexicon';
import type { ReactNode } from 'react';
import { safeGetItem, safeSetItem, safeGetJSON } from '../utils/storage';
import { THEME_PAIRS } from '../utils/theme';
import type { Theme } from '../utils/theme';
import type { ProgressState, SrsDomain, QuizRun } from '../utils/progress';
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
  recordQuizRun,
  toggleStory,
  addStudyTime,
  isLessonPassed,
  passedLessonIds,
} from '../utils/progress';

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
  submitLesson: (lessonId: string, score: number, total: number) => void;
  submitQuiz: (run: Omit<QuizRun, 'at'>) => void;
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
  // Compté par tranches d'une minute, et seulement quand l'onglet est
  // visible : laisser l'application ouverte toute la nuit ne gonfle pas
  // artificiellement les statistiques.
  const visibleRef = useRef(true);
  useEffect(() => {
    const onVisibility = () => { visibleRef.current = !document.hidden; };
    document.addEventListener('visibilitychange', onVisibility);
    const timer = window.setInterval(() => {
      if (visibleRef.current) setProgress((p) => addStudyTime(p, 60));
    }, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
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

  const submitLesson = useCallback((lessonId: string, score: number, total: number) => {
    setProgress((p) => recordLessonAttempt(p, lessonId, score, total));
  }, []);

  const submitQuiz = useCallback((run: Omit<QuizRun, 'at'>) => {
    setProgress((p) => recordQuizRun(p, run));
  }, []);

  const completeStory = useCallback((id: string) => {
    // Les mots de l'histoire entrent en révision : c'est là qu'ils ont
    // été rencontrés en contexte.
    setProgress((p) => toggleStory(p, id, STORY_LEXICON[id] ?? []));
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
        review, setKnown, submitLesson, submitQuiz,
        resetData,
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
