import { Suspense, lazy } from 'react';
import { HashRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Lessons from './pages/Lessons';

/* L'accueil et le sommaire arrivent tout de suite. Le reste se charge à la
   première visite : le lexique et les conjugaisons pèsent à eux seuls plus
   lourd que toute l'interface. */
const LessonDetail = lazy(() => import('./pages/LessonDetail'));
const Exam = lazy(() => import('./pages/Exam'));
const ExamList = lazy(() => import('./pages/Exam').then((m) => ({ default: m.ExamList })));
const Vocabulary = lazy(() => import('./pages/Vocabulary'));
const Conjugaison = lazy(() => import('./pages/Conjugaison'));
const Alphabet = lazy(() => import('./pages/Alphabet'));
const Stories = lazy(() => import('./pages/Stories'));
const StoryPage = lazy(() => import('./pages/Stories').then((m) => ({ default: m.StoryPage })));
const Profile = lazy(() => import('./pages/Profile'));
/* Hors du menu : le lien s'envoie à qui relit le contenu. */
const Review = lazy(() => import('./pages/Review'));

const NotFound = () => (
  <div className="notice">
    <h1>Cette page n’existe pas</h1>
    <Link to="/" className="btn btn--primary">Retour à l’accueil</Link>
  </div>
);

const App = () => (
  <AppProvider>
    <Router>
      <Navbar />
      <main className="page">
        <Suspense fallback={<div className="notice" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/lessons" element={<Lessons />} />
            <Route path="/lessons/:lessonId" element={<LessonDetail />} />
            <Route path="/examen" element={<ExamList />} />
            <Route path="/examen/:level" element={<Exam />} />
            <Route path="/vocabulary" element={<Vocabulary />} />
            <Route path="/conjugaison" element={<Conjugaison />} />
            <Route path="/alphabet" element={<Alphabet />} />
            <Route path="/stories" element={<Stories />} />
            <Route path="/stories/:storyId" element={<StoryPage />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/relecture" element={<Review />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
    </Router>
  </AppProvider>
);

export default App;
