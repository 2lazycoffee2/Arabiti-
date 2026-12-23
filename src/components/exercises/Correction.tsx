import { CheckCircle, XCircle } from 'lucide-react';
import { MixedText } from '../ArabicText';
import { VowelContext } from '../vowels';
import type { Verdict } from '../../utils/judge';

/** L'encadré qui suit une réponse : le verdict, puis le pourquoi. */
export const Correction = ({ verdict, explanation }: { verdict: Verdict; explanation?: string }) => (
  <div className={`ex-feedback ${verdict.correct ? 'is-right' : 'is-wrong'}`} role="status">
    <p className="ex-feedback__head">
      {verdict.correct ? <CheckCircle size={19} /> : <XCircle size={19} />}
      {verdict.correct ? 'Correct' : 'Pas tout à fait'}
    </p>
    <VowelContext.Provider value="always">
      {verdict.note && <p><MixedText size="1.3em">{verdict.note}</MixedText></p>}
      {explanation && <p><MixedText size="1.3em">{explanation}</MixedText></p>}
    </VowelContext.Provider>
  </div>
);
