import { MixedText } from '../ArabicText';
import { VowelContext } from '../vowels';
import { ChoiceCard } from './ChoiceCard';
import { AssembleCard } from './AssembleCard';
import { MatchCard } from './MatchCard';
import { WritingCard } from './WritingCard';
import { Passage } from './Passage';
import type { Exercise, Passage as PassageData } from '../../types/lesson';
import type { CardProps } from './types';

const Body = (props: CardProps<Exercise>) => {
  const { exercise, ...rest } = props;
  switch (exercise.type) {
    case 'qcm':
    case 'fill':
    case 'listen':
      return <ChoiceCard exercise={exercise} {...rest} />;
    case 'order':
    case 'build':
      return <AssembleCard exercise={exercise} {...rest} />;
    case 'match':
      return <MatchCard exercise={exercise} {...rest} />;
    default:
      return <WritingCard exercise={exercise} {...rest} />;
  }
};

/** Une question complète : le texte à lire s'il y en a un, la consigne, la réponse. */
export const ExerciseCard = ({
  passage, ...props
}: CardProps<Exercise> & { passage?: PassageData }) => (
  /* Les voyelles restent toujours visibles dans une question : la moitié des
     réponses ne se distinguent que par elles. */
  <VowelContext.Provider value="always">
    <div className="ex-card">
      {passage && <Passage text={passage} revealed={props.revealed} />}
      <h3 className="ex-question"><MixedText size="1.35em">{props.exercise.question}</MixedText></h3>
      <Body {...props} />
    </div>
  </VowelContext.Provider>
);
