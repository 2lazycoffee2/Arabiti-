import { createContext, useContext } from 'react';
import { useAppContext } from '../context/AppContext';

/* ──────────────────────────────────────────────────────────────────────────
   Qui décide si les voyelles s'affichent ?

   Le réglage de l'élève, en général. Mais une question du type « كُتُبٌ ou
   كَتَبَ ? » n'a plus de réponse une fois les voyelles masquées, et un texte
   donné « comme dans un journal » n'a d'intérêt que sans elles. Une partie de
   l'écran peut donc imposer son choix.
────────────────────────────────────────────────────────────────────────── */

export type VowelRule = 'setting' | 'always' | 'never';

export const VowelContext = createContext<VowelRule>('setting');

export const useVowels = (): boolean => {
  const rule = useContext(VowelContext);
  const { showTashkeel } = useAppContext();
  return rule === 'setting' ? showTashkeel : rule === 'always';
};
