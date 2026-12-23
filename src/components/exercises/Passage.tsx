import { useState } from 'react';
import { ArabicText } from '../ArabicText';
import SpeakButton from '../SpeakButton';
import { VowelContext } from '../vowels';
import { hasAudio } from '../../utils/speech';
import type { Passage as PassageData } from '../../types/lesson';

/**
 * Le texte à lire. Sa traduction et sa lecture à voix haute n'arrivent
 * qu'avec la correction : avant, elles donneraient la réponse.
 */
export const Passage = ({ text, revealed }: { text: PassageData; revealed: boolean }) => {
  const [showTranslation, setShowTranslation] = useState(false);
  return (
    <section className="ex-passage" aria-label="Texte à lire">
      <VowelContext.Provider value={text.bare && !revealed ? 'never' : 'always'}>
        <p dir="rtl"><ArabicText size="1.4rem" noRoman={text.bare}>{text.arabic}</ArabicText></p>
      </VowelContext.Provider>
      {revealed && (
        <div className="ex-passage__tools">
          {hasAudio(text.arabic) && <SpeakButton text={text.arabic} size="sm" label="le texte" />}
          <button type="button" className="ex-link" onClick={() => setShowTranslation((v) => !v)} aria-expanded={showTranslation}>
            {showTranslation ? 'Masquer la traduction' : 'Voir la traduction'}
          </button>
        </div>
      )}
      {revealed && showTranslation && <p className="ex-passage__translation">{text.translation}</p>}
    </section>
  );
};
