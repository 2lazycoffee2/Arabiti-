# 🧠 Documentation Technique — parallel-arabic-clone
### (Version expliquée pour un dev qui connaît HTML/CSS/JS mais pas React)

---

## 🧩 PARTIE 1 — Les outils qu'on utilise (expliqués simplement)

---

### C'est quoi React ?

En HTML/JS classique, tu manipules le DOM toi-même :
```js
// JS classique
document.getElementById('score').innerText = '5';
```

Avec React, tu **décris** à quoi doit ressembler l'interface selon des données, et React s'occupe de mettre à jour le DOM tout seul :
```jsx
// React
<p>Score : {score}</p>
// Si score change → React met à jour le DOM automatiquement
```

React fonctionne par **composants**. Un composant, c'est une fonction JS qui retourne du HTML (on appelle ça du JSX). Exemple simple :

```jsx
function MonBouton() {
  return <button>Cliquez moi</button>;
}
```

Ensuite tu utilises ce composant comme une balise HTML : `<MonBouton />`.

---

### C'est quoi TypeScript ?

TypeScript, c'est JavaScript avec des **types déclarés**. Ça permet de détecter les erreurs avant d'exécuter le code.

```ts
// JS : pas d'erreur avant l'exécution
function additionner(a, b) { return a + b; }
additionner("bonjour", 5); // Ça marche... et retourne "bonjour5" 😵

// TypeScript : erreur dès la compilation
function additionner(a: number, b: number): number { return a + b; }
additionner("bonjour", 5); // ❌ Erreur : "bonjour" n'est pas un number
```

Dans les fichiers `.tsx`, c'est du TypeScript avec du JSX (React) dedans.

---

### C'est quoi Vite ?

C'est l'équivalent moderne de "ouvrir index.html dans le navigateur". Vite :
- Lance un serveur local (sur `localhost:5173`)
- Recharge la page automatiquement quand tu modifies un fichier (HMR = Hot Module Replacement)
- Compiles/transforme les fichiers `.tsx` en JS pur que le navigateur comprend

**Commandes :**
- `npm run dev` → Lance le dev server
- `npm run build` → Compile pour la production (génère le dossier `dist/`)

---

### C'est quoi JSX ?

Le JSX, c'est du HTML qu'on écrit directement dans JavaScript. Quelques différences avec le HTML classique :

| HTML classique | JSX |
|---|---|
| `class="btn"` | `className="btn"` (car `class` est un mot réservé JS) |
| `<br>` | `<br />` (toutes les balises doivent être fermées) |
| `onclick="fn()"` | `onClick={fn}` (camelCase, fonction passée sans guillemets) |
| `style="color: red"` | `style={{ color: 'red' }}` (double accolades : objet JS) |

Les **accolades simples `{}`** dans le JSX signifient "mettre du JavaScript ici" :
```jsx
const nom = "Amira";
return <h1>Bonjour {nom} !</h1>; // → "Bonjour Amira !"
```

---

### Les hooks React — c'est quoi ?

Un hook est une **fonction spéciale** fournie par React pour gérer les données et le comportement dans les composants. Ils commencent tous par `use`.

#### `useState` — Stocker une valeur qui peut changer

```jsx
const [score, setScore] = useState(0);
//     ↑          ↑             ↑
//   valeur    fonction       valeur initiale
//   actuelle  pour modifier
```

Quand tu appelles `setScore(5)`, deux choses se passent :
1. `score` devient `5`
2. Le composant **re-render** (React recalcule et met à jour le DOM)

**Différence avec une variable JS normale :**
```js
let score = 0;
score = 5; // Le DOM ne se met PAS à jour
```

#### `useEffect` — Exécuter du code en réaction à quelque chose

```jsx
useEffect(() => {
  // Ce code s'exécute après le rendu
  localStorage.setItem('theme', theme);
}, [theme]); // ← Se ré-exécute quand "theme" change
```

Le tableau `[]` à la fin s'appelle les **dépendances** :
- `[]` vide → S'exécute **une seule fois** quand le composant apparaît
- `[theme]` → S'exécute à chaque fois que `theme` change
- Pas de tableau → S'exécute à **chaque** rendu

#### `useContext` — Accéder aux données globales

Sans context, pour passer une donnée à un composant profondément imbriqué, tu dois la passer en "props" à chaque niveau intermédiaire (c'est le "prop drilling"). Avec context, n'importe quel composant peut accéder aux données directement.

#### `useCallback` — Mémoriser une fonction

```jsx
const maFonction = useCallback(() => {
  // code
}, [dependances]);
```

Sans `useCallback`, la fonction est **recrée** à chaque render. Ça pose problème quand cette fonction est dans les dépendances d'un `useEffect` (ça crée une boucle infinie). `useCallback` garantit que la même référence de fonction est réutilisée tant que les dépendances ne changent pas.

#### `useRef` — Stocker une valeur SANS déclencher de re-render

```jsx
const monRef = useRef(null);
monRef.current = "nouvelle valeur"; // Ne déclenche PAS de re-render
```

Utilisé pour stocker des valeurs "internes" dont on a besoin mais qu'on ne veut pas afficher directement (ex: `Conjugaison.tsx`).

#### `useMemo` — Mémoriser le résultat d'un calcul

```jsx
const lettres = useMemo(() => {
  return data.filter(l => l.category === 'Lettres'); // calcul coûteux
}, [data]); // Ne recalcule que si "data" change
```

---

## 📁 PARTIE 2 — Chaque fichier expliqué

---

### `index.html` — La page HTML de base

```html
<div id="root"></div>
<script type="module" src="/src/main.tsx"></script>
```

Il n'y a presque rien dedans ! Le `<div id="root">` est le point d'accroche où React va injecter toute l'application. Vite s'occupe de brancher le script TypeScript.

---

### `src/main.tsx` — Le démarrage de React

```tsx
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

- `ReactDOM.createRoot(...)` → Dit à React "prends ce `<div id="root">` et gère-le"
- `.render(<App />)` → Injecte le composant `App` dedans
- Le `!` après `getElementById('root')` → En TypeScript, `getElementById` peut retourner `null`. Le `!` dit "je garantis que ça existe". C'est risqué mais acceptable ici car on sait que la div est dans le HTML.
- `React.StrictMode` → Active des vérifications supplémentaires en développement (double-render pour détecter les bugs). Sans effet en production.

---

### `src/App.tsx` — La structure de l'application

```tsx
function App() {
  return (
    <AppProvider>           {/* Fournit les données globales */}
      <Router>              {/* Gère les URLs */}
        <Navbar />          {/* Toujours visible */}
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/lessons/:lessonId" element={<LessonDetail />} />
            {/* ... */}
          </Routes>
        </main>
      </Router>
    </AppProvider>
  );
}
```

**Pourquoi `HashRouter` au lieu du routeur normal ?**
En routage normal, quand tu vas sur `monsite.com/lessons`, le navigateur demande au serveur la page `/lessons`. Si le serveur ne connaît pas cette route → 404.

Le `HashRouter` utilise le `#` dans l'URL : `monsite.com/#/lessons`. Le serveur reçoit toujours une requête pour `/` (il retourne `index.html`), et React lit ce qui est après `#` pour décider quelle page afficher. Ça marche sans serveur backend.

**`<Route path="/lessons/:lessonId">`** → Le `:lessonId` est une variable dans l'URL. Si l'URL est `/#/lessons/debut-l3`, alors `lessonId = "debut-l3"`. On récupère ça dans le composant avec le hook `useParams()`.

---

### `src/context/AppContext.tsx` — Les données partagées entre toutes les pages

**Le problème qu'il résout :** Tu as `showTashkeel` (booléen). L'onglet Alphabet l'utilise, les Leçons l'utilisent, les Histoires aussi... Comment leur faire connaître cette valeur sans la passer manuellement à chaque composant ?

**La solution — le Context :**

```tsx
// 1. Créer le "container" de données
const AppContext = createContext<AppContextType | undefined>(undefined);

// 2. Créer le composant "Provider" qui distribue les données
export const AppProvider = ({ children }) => {
  const [showTashkeel, setShowTashkeel] = useState(true);
  // ...
  return (
    <AppContext.Provider value={{ showTashkeel, setShowTashkeel, ... }}>
      {children}  {/* Tous les composants enfants ont accès */}
    </AppContext.Provider>
  );
};

// 3. Le hook pour accéder aux données depuis n'importe quel composant
export const useAppContext = () => useContext(AppContext);
```

Ensuite dans n'importe quelle page : `const { showTashkeel } = useAppContext();`

**Pourquoi `useState(() => { ... })` avec une fonction ?**
```tsx
const [showTashkeel, setShowTashkeel] = useState(() => {
  const saved = localStorage.getItem('pa-settings-tashkeel');
  return saved !== null ? JSON.parse(saved) : true;
});
```
La valeur initiale de `useState` n'est normalement calculée qu'une fois. Mais si tu passes une **fonction** (forme "lazy"), React la garantit vraiment exécutée une seule fois. C'est important ici : lire `localStorage` au démarrage, pas à chaque render.

`JSON.parse(saved)` → `localStorage` stocke tout en string. `'true'` (string) → `true` (booléen). `JSON.parse` fait cette conversion.

**Persistance avec `useEffect` :**
```tsx
useEffect(() => {
  localStorage.setItem('pa-settings-tashkeel', JSON.stringify(showTashkeel));
}, [showTashkeel]);
```
À chaque changement de `showTashkeel`, sauvegarde en localStorage. `JSON.stringify(true)` → `'true'` (string).

**`completeLesson(id)`**
```tsx
const completeLesson = (id: string) => {
  setCompletedLessons(prev => prev.includes(id) ? prev : [...prev, id]);
};
```
- `prev =>` : forme fonctionnelle du setter. `prev` = état actuel. On l'utilise quand le nouvel état dépend de l'ancien.
- `prev.includes(id)` : ne rajoute pas si déjà présent
- `[...prev, id]` : le spread `...` crée un nouveau tableau = copie de `prev` + `id` à la fin. **Règle fondamentale React : ne jamais muter (modifier) un tableau/objet directement. Toujours créer un nouveau.**

---

### `src/utils/storage.ts` — Wrapper pour localStorage

```tsx
export const safeGetItem = (key: string, defaultVal: string | null = null) => {
  try {
    return localStorage.getItem(key) || defaultVal;
  } catch {
    return defaultVal;
  }
};
```

**Pourquoi `try/catch` ?** En navigation privée (mode incognito strict), certains navigateurs interdisent `localStorage` et lèvent une exception. Sans `try/catch`, l'appli planterait complètement.

`localStorage.getItem(key) || defaultVal` : si `getItem` retourne `null` (clé absente), le `||` retourne `defaultVal`. C'est l'opérateur "ou" : premier truthy gagne.

**Clés utilisées dans toute l'application :**
| Clé | Ce qu'elle stocke |
|---|---|
| `pa-settings-tashkeel` | `"true"` ou `"false"` |
| `pa-settings-romanization` | `"true"` ou `"false"` |
| `pa-theme` | `"dark"`, `"light"`, `"pink"`, etc. |
| `pa-progress-lessons` | `'["debut-l1","debut-l2"]'` (tableau JSON) |
| `pa-progress-stories` | `'["story-1"]'` |
| `pa-user-name` | `"Amira"` |
| `parallel-arabic-acquired` | `'["word-1","word-5"]'` (mots vocab acquis) |
| `parallel-arabic-verbs` | `'["verb-1","verb-3"]'` (verbes conjugaison) |
| `masteredLetters` | `'["alef","ba"]'` (lettres jeux alphabet) |

---

### `src/utils/arabic.ts` — Convertir l'arabe en phonétique

```tsx
export const transliterateArabic = (text: string): string => {
  const transMap: Record<string, string> = {
    'ا': 'a', 'ب': 'b', 'ح': 'ḥ', 'ش': 'sh', ...
  };

  let transliterated = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    
    // La shadda (ّ) = double la lettre précédente
    if (char === 'ّ') {
      if (i > 0 && transMap[text[i - 1]]) {
        transliterated += transMap[text[i - 1]];
      }
      continue; // Passe au prochain caractère
    }
    
    transliterated += transMap[char] ?? char; // Si pas dans la table, garde le caractère tel quel
  }

  // Voyelles longues
  transliterated = transliterated.replace(/aa/g, 'ā'); // alef après fatha = ā
  transliterated = transliterated.replace(/uu/g, 'ū');
  transliterated = transliterated.replace(/ii/g, 'ī');

  return transliterated.replace(/\s+/g, ' ').trim();
};
```

`Record<string, string>` = type TypeScript pour un objet dont les clés ET les valeurs sont des strings. Équivalent d'un dictionnaire.

`transMap[char] ?? char` : l'opérateur `??` (nullish coalescing) = si la gauche est `null` ou `undefined`, retourne la droite. Différent de `||` : `||` réagit aussi aux valeurs "falsy" comme `0` ou `""`.

Le flag `/g` sur les regex (`/aa/g`) = "global" = remplace toutes les occurrences (pas juste la première).

---

### `src/components/Navbar.tsx` — La barre de navigation

```tsx
const Navbar = () => {
  const { theme, setTheme, userName, showTashkeel, setShowTashkeel, showRomanization, setShowRomanization } = useAppContext();
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path ? 'active' : '';
```

**Destructuring** : `const { theme, setTheme } = useAppContext()` extrait seulement les propriétés dont on a besoin. Équivalent de :
```js
const ctx = useAppContext();
const theme = ctx.theme;
const setTheme = ctx.setTheme;
```

**`useLocation()`** : hook de react-router qui retourne l'URL courante. `location.pathname` = le chemin après le `#`. Ex: `/#/lessons` → `pathname = "/lessons"`.

**La navbar est doublée** : une version `<header>` (mobile, en haut) et une `<nav>` (desktop, côté). Le CSS dans `Navbar.css` les gère via media queries.

---

### `src/pages/Home.tsx` — Page d'accueil

```tsx
const handleStart = (e: React.MouseEvent) => {
  if (!userName) {
    e.preventDefault(); // Annule le clic du lien
    setShowModal(true);
  }
  // Si userName existe, le <Link> navigue normalement
};
```

`e.preventDefault()` empêche le comportement par défaut du `<Link>` (naviguer vers `/alphabet`). Utilisé seulement si pas de nom.

**Le modal (popup) :** en React, pour afficher/masquer quelque chose, on utilise un état :

```tsx
{showModal && (
  <div style={{ position: 'fixed', inset: 0, ... }}>
    {/* Contenu du modal */}
  </div>
)}
```

`{showModal && <MonComposant />}` = "SI showModal est true, alors affiche MonComposant". Si `false`, rien n'est rendu. C'est le rendu conditionnel en React.

`position: fixed; inset: 0` = couvre tout l'écran (haut/bas/gauche/droite = 0).

---

### `src/pages/Alphabet.tsx` — Page de l'alphabet

```tsx
const categories = Array.from(new Set(data.map(l => l.category)));
```
**Décomposé pas à pas :**
1. `data.map(l => l.category)` → `['Lettres', 'Lettres', 'Tashkeel', 'Lettres', ...]`
2. `new Set(...)` → Un Set ne garde que les valeurs uniques : `Set{'Lettres', 'Tashkeel', ...}`
3. `Array.from(...)` → Reconvertit en tableau (les Sets ne sont pas des tableaux ordinaires)

**`position: 'sticky'; top: '2rem'`** sur le panneau de détail gauche → L'élément "colle" en haut quand tu scrolles, mais reste dans son conteneur (contrairement à `fixed` qui sort du flux HTML).

---

### `src/components/AlphabetGames.tsx` — Mini-jeux alphabet

```tsx
const letters = useMemo(
  () => data.filter(item => item.category === 'Lettres'),
  [data]
);
```
`useMemo` mémorise le résultat. Sans ça, le `.filter()` recalculerait à chaque re-render même si `data` n'a pas changé. Économie de CPU sur les opérations répétées.

**Génération des options du QCM :**
```tsx
const shuffledOthers = [...otherLetters]
  .sort(() => 0.5 - Math.random())  // Mélange aléatoire
  .slice(0, 3);                     // Prend 3 mauvaises réponses
```
`.sort(() => 0.5 - Math.random())` : le tri compare des paires. Si la comparaison retourne un nombre négatif, l'ordre est inversé. En retournant un nombre aléatoire entre -0.5 et +0.5, on obtient un mélange statistiquement aléatoire.

`[...otherLetters]` : le spread crée une **copie** du tableau avant de trier. `.sort()` modifie le tableau en place. On ne veut pas modifier `otherLetters` directement.

**`setTimeout(nextQuestion, 1500)`** → Attend 1.5 secondes avant de passer à la question suivante (pour laisser le temps de voir le feedback).

---

### `src/pages/Lessons.tsx` — Liste des leçons

**Accordéon (sections ouvrables/fermables) :**
```tsx
const [expandedCategories, setExpandedCategories] = useState<string[]>(['Débutant']);
// Contient les clés des catégories ouvertes

const toggleCategory = (key: string) => {
  setExpandedCategories(prev =>
    prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
  );
};
// Si déjà dans le tableau → retire / Si absent → ajoute
```

**Tri par numéro de leçon :**
```tsx
.slice() // Copie le tableau (sort() modifie en place)
.sort((a, b) => {
  const matchA = a.id.match(/-l(\d+)$/);
  // Exemple : "debut-l5" → match = ["-l5", "5"]
  // matchA[1] = "5" (le groupe capturé entre parenthèses)
  const numA = matchA ? parseInt(matchA[1]) : 0;
  return numA - numB; // Tri croissant
})
```
Regex `-l(\d+)$` : cherche `-l` suivi de chiffres `\d+` en fin de chaîne `$`. Les parenthèses créent un "groupe capturant" accessible via `match[1]`.

---

### `src/pages/LessonDetail.tsx` — Contenu d'une leçon + quiz

**Récupération du paramètre URL :**
```tsx
const { lessonId } = useParams();
// URL : /#/lessons/debut-l5 → lessonId = "debut-l5"

const lesson = lessonsData.find(l => l.id === lessonId);
```

**Reset de l'état au changement de leçon :**
```tsx
useEffect(() => {
  setActiveTab('content');
  setScore(null);
  setUserAnswers({});
  window.scrollTo(0, 0); // Retourne en haut de page
}, [lessonId]);
```
Quand on navigue de `debut-l1` à `debut-l2`, `lessonId` change, le `useEffect` se déclenche et remet tout à zéro. Sans ça, le score de la leçon précédente resterait affiché.

**`renderTextWithArabic(children)` — Le cœur du rendu des leçons :**

Cette fonction reçoit du texte mixte comme `"La lettre كَتَبَ signifie écrire"` et le découpe :

```tsx
const arabicRegex = /([...arabe...]+)/g;
const parts = children.split(arabicRegex);
// → ["La lettre ", "كَتَبَ", " signifie écrire"]

return parts.map((part, i) => {
  if (arabicRegex.test(part)) {  // ← BUG connu (voir AUDIT.md)
    return (
      <span key={i}>
        <span className="arabic-text">{removeTashkeel(part)}</span>
        {showRomanization && <span>[{transliterateArabic(part)}]</span>}
      </span>
    );
  }
  return part; // Texte latin = retourné tel quel
});
```

`key={i}` sur les éléments dans `.map()` : React a besoin d'une clé unique sur chaque élément dans une liste pour optimiser les mises à jour du DOM. Sans ça, React averti dans la console.

**ReactMarkdown — rendu du contenu des leçons :**
```tsx
<ReactMarkdown
  components={{
    p: ({node, ...props}) => (
      <p style={{...}}>
        {renderTextWithArabic(props.children)}
      </p>
    ),
  }}
>
  {currentContent.content}  {/* Le texte Markdown brut */}
</ReactMarkdown>
```
`react-markdown` convertit du Markdown (`## Titre`, `**gras**`, etc.) en JSX. Le prop `components` permet de surcharger comment chaque élément est rendu. Ici, on intercepte les `<p>` pour y injecter la détection des mots arabes.

`({node, ...props})` : destructuring avec `...` (rest operator). `node` = AST interne qu'on ignore. `...props` = tout le reste (`children`, `className`, etc.).

**Le quiz — FormData :**
```tsx
const handleQuizSubmit = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault(); // Évite le rechargement de page (comportement natif d'un <form>)
  const formData = new FormData(e.currentTarget);
  const selected = formData.get(`question-${idx}`) as string;
```
`new FormData(formulaire)` lit automatiquement tous les inputs du formulaire. Les radio buttons ont `name="question-0"`, `name="question-1"` etc. `formData.get("question-0")` retourne l'option sélectionnée.

---

### `src/pages/Vocabulary.tsx` — Vocabulaire (4 onglets)

**L'animation de carte retournable (Flip Card) en CSS pur :**
```tsx
<div style={{ perspective: '1000px' }}>         {/* Crée la profondeur 3D */}
  <div style={{
    transformStyle: 'preserve-3d',              {/* Les enfants ont aussi une position 3D */}
    transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
    transition: 'transform 0.6s'               {/* Animation de 0.6s */}
  }}>
    <div style={{ backfaceVisibility: 'hidden' }}>  {/* Face avant */}
      {front}
    </div>
    <div style={{
      backfaceVisibility: 'hidden',
      transform: 'rotateY(180deg)'   {/* Pré-retournée pour apparaître droite */}
    }}>
      {back}
    </div>
  </div>
</div>
```

Quand `flipped` passe de `false` à `true` → le CSS applique `rotateY(180deg)` sur le conteneur. La face avant (déjà à 0°) se retrouve "derrière" (invisible grâce à `backfaceVisibility: hidden`). La face arrière (pré-rotée à 180°) se retrouve à 360° = 0° = visible.

**`nextWord()` — Passer au mot suivant :**
```tsx
const nextWord = (learned: boolean) => {
  if (learned && currentWord)
    setAcquiredWords(prev => new Set([...prev, currentWord.id]));
  
  setIsFlipped(false); // Remet la carte à l'endroit
  setTimeout(() => {
    setCurrentIndex(prev => (prev + 1) % filteredWords.length)
  }, 200); // 200ms de délai pour l'animation
};
```
`new Set([...prev, currentWord.id])` : on ne peut pas utiliser `prev.add(id)` directement car React ne détecterait pas le changement (même référence de Set). On crée un nouveau Set en dépliant `...prev` puis ajoutant l'ID.

---

### `src/components/ExpandTab.tsx` — Vue "Expand" du vocab

**`toggleAcquired(id, e)` :**
```tsx
const toggleAcquired = (id: string, e: React.MouseEvent) => {
  e.stopPropagation(); // Empêche le clic de remonter vers toggleCategory
  const newSet = new Set(acquiredWords);
  if (newSet.has(id)) newSet.delete(id); else newSet.add(id);
  saveAcquired(newSet);
};
```

`e.stopPropagation()` : quand tu cliques sur un bouton, l'événement "remonte" (bubble) aux éléments parents. Sans stop, cliquer sur ✅ fermerait aussi la catégorie.

---

### `src/components/GuessTab.tsx` vs copie dans `Vocabulary.tsx`

Il y a deux versions presque identiques du composant GuessKalimat. Seule celle dans `components/GuessTab.tsx` est importée dans `Vocabulary.tsx`. La version inline dans `Vocabulary.tsx` est présente par erreur mais n'est pas utilisée.

---

### `src/pages/Stories.tsx` — Histoires bilingues

**Filtre par difficulté :**
```tsx
const filteredStories = activeDifficulty === 'Tous'
  ? storiesData
  : storiesData.filter(s => s.difficulty === activeDifficulty);
```
Opérateur ternaire : `condition ? si_vrai : si_faux`. En React, c'est la manière standard d'écrire des if/else dans le JSX.

**Affichage bilingue côte à côte :**
```tsx
<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
  <div style={{ textAlign: 'right' }}>  {/* Colonne arabe à droite */}
    <p className="arabic-text">{segment.arabic}</p>
  </div>
  <div>                                  {/* Colonne française à gauche */}
    <p>{segment.translation}</p>
  </div>
</div>
```

---

### `src/pages/Conjugaison.tsx` — Le composant le plus complexe (814 lignes)

**Pourquoi `useRef` en plus de `useState` ?**

C'est le pattern le plus avancé du projet. Le problème vient des "stale closures" :

```tsx
// Si on faisait ça (MAUVAIS) :
const [currentVerb, setCurrentVerb] = useState(null);

const generateNewQuestion = useCallback(() => {
  // "currentVerb" ici capture la valeur au moment où useCallback a été créé
  // Si currentVerb a changé depuis, on a une ancienne valeur (stale closure)
  console.log(currentVerb); // Peut afficher une ancienne valeur !
}, []);
```

**La solution utilisée :**
```tsx
const currentVerbRef = useRef(null);       // Toujours à jour, pas de stale closure
const [currentVerbDisplay, setCurrentVerbDisplay] = useState(null); // Pour le rendu

// Pour mettre à jour :
currentVerbRef.current = nouveauVerbe;   // Immédiat, pas de re-render
setCurrentVerbDisplay(nouveauVerbe);     // Déclenche le re-render pour afficher

// Dans les fonctions useCallback :
const getCurrentAnswer = useCallback(() => {
  return currentVerbRef.current?.conjugations[...]; // Toujours la valeur actuelle
}, []); // Pas de dépendances nécessaires !
```

**Types en TypeScript :**
```tsx
type GameMode = 'menu' | 'flashcard' | 'quiz';
type Difficulty = 'easy' | 'medium' | 'hard';
```
Ces "union types" disent "cette variable ne peut avoir QUE ces valeurs". TypeScript refusera `setGameMode('autre')`.

**`flatMap()` pour aplatir les conjugaisons :**
```tsx
(['singular', 'dual', 'plural'] as const).flatMap(num => {
  const forms = verb.conjugations[tense]?.[num];
  if (!forms) return []; // Retourne un tableau vide si pas de formes
  return Object.keys(forms).map(p => ({ num, person: p }));
});
```
`.flatMap()` = `.map()` + `.flat()`. Si `.map()` retourne `[[a, b], [c]]`, `.flatMap()` retourne `[a, b, c]`.

`?.` (optional chaining) : `a?.b` retourne `undefined` si `a` est `null` ou `undefined`, au lieu de crasher. Utile quand les données JSON peuvent être incomplètes.

`as const` : dit à TypeScript que ce tableau est exactement `['singular', 'dual', 'plural']` (valeurs littérales), pas juste `string[]`.

**`Object.keys(forms)` / `Object.entries(forms)` :**
- `Object.keys({ a: 1, b: 2 })` → `['a', 'b']` (seulement les clés)
- `Object.entries({ a: 1, b: 2 })` → `[['a', 1], ['b', 2]]` (paires clé/valeur)

---

### `src/pages/Profile.tsx` — Profil utilisateur

**Calcul des pourcentages :**
```tsx
const lessonPercent = Math.round((completedLessons.length / totalLessons) * 100) || 0;
//                                ↑ numérateur          ↑ dénominateur          ↑ si NaN
```
Si `totalLessons = 0`, la division donne `NaN`. `NaN || 0` retourne `0`. C'est une protection contre les données vides.

**`calculateVocabMastery()` — Classifier les mots acquis par niveau :**
```tsx
const beginner = acquired.filter((wordId: string) => {
  const wordData = vocabData.find(v => v.id === wordId);
  return wordData && beginnerCategories.includes(wordData.category);
}).length;
```
Pour chaque ID de mot acquis, on retrouve le mot dans `vocabData` pour savoir sa catégorie, puis on vérifie si cette catégorie est dans la liste "débutant". C'est comme une jointure SQL.

**`BadgeItem` — Sous-composant :**
```tsx
const BadgeItem = ({ active, icon, title, desc, color }) => (
  <div style={{ opacity: active ? 1 : 0.2, filter: active ? 'none' : 'grayscale(1)' }}>
    ...
  </div>
);
```
`filter: grayscale(1)` = CSS qui désature l'image (noir et blanc). Combiné à `opacity: 0.2`, donne l'effet "badge non débloqué".

---

## 🎨 PARTIE 3 — Le système CSS

### Variables CSS (CSS Custom Properties)

```css
:root { /* Valeurs par défaut */ }

[data-theme="dark"] {
  --pk-background: #0f0f1a;
  --pk-primary: #6366f1;     /* Violet */
  --pk-secondary: #ec4899;   /* Rose */
  --pk-accent: #10b981;      /* Vert */
  --pk-text-primary: #f4f4f8;
}

[data-theme="light"] {
  --pk-background: #f4f4f4;
  --pk-primary: #4f46e5;
  --pk-text-primary: #1a1a2e;
}
```

`[data-theme="dark"]` = sélecteur CSS qui cible tout élément ayant `data-theme="dark"`. Dans `AppContext.tsx`, il y a :
```tsx
document.documentElement.setAttribute('data-theme', theme);
```
`document.documentElement` = la balise `<html>`. En ajoutant `data-theme` dessus, toutes les variables changent en cascade dans toute la page.

**Utilisation dans JSX :**
```jsx
<h1 style={{ color: 'var(--pk-primary)' }}>Titre</h1>
```

### Classes utilitaires importantes

**`.glass-panel`** — Effet glassmorphism :
```css
.glass-panel {
  background: rgba(255, 255, 255, 0.04);  /* Blanc très transparent */
  backdrop-filter: blur(10px);            /* Flou l'arrière-plan visible en dessous */
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
  padding: 1.5rem;
}
```
`backdrop-filter` nécessite que l'élément ait un fond semi-transparent pour que le flou soit visible.

**`.arabic-text`** :
```css
.arabic-text {
  font-family: 'Noto Naskh Arabic', serif;
  direction: rtl;           /* Texte droite → gauche */
  unicode-bidi: embed;      /* Isole la directionnalité */
  line-height: 2;           /* Double interligne pour les voyelles */
}
```

**`.animate-fade-in`** :
```css
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }  /* Commence invisible, décalé */
  to   { opacity: 1; transform: translateY(0); }     /* Devient visible, en place */
}
.animate-fade-in { animation: fadeIn 0.4s ease forwards; }
```
Appliqué sur le `<div>` principal de chaque page pour une animation d'apparition.

---

## 🔄 PARTIE 4 — Flux de données : comment tout s'articule

```
┌─────────────────────────────────────────────────────────┐
│                     localStorage                        │
│  pa-theme, pa-progress-lessons, parallel-arabic-...     │
└────────────────────────┬────────────────────────────────┘
                         │ lu au démarrage / écrit à chaque changement
                         ▼
┌─────────────────────────────────────────────────────────┐
│              AppContext (état global React)              │
│  showTashkeel, theme, completedLessons, userName...      │
└──────────┬──────────────────────────────────────────────┘
           │ useAppContext() depuis n'importe quel composant
           ▼
┌────────────────────────────────────────────────────────┐
│             Pages et Composants                         │
│  Home │ Alphabet │ Lessons │ Vocabulary │ Profile...    │
└───────────────────────────────────────────────────────-┘
           │ importent les données JSON directement
           │
┌──────────▼────────────────────────────────────────────┐
│              src/data/*.json (statique)                │
│  lessons.json, vocabulary.json, alphabet.json...       │
└──────────────────────────────────────────────────────-┘
```

---

## 🛠️ PARTIE 5 — Guide d'intervention pratique

### Ajouter une leçon
1. Ouvrir `src/data/lessons.json`
2. Copier un objet existant et le modifier
3. Respecter le format : `id`, `title`, `category`, `description`, `content` (Markdown), `exercises`
4. L'ID doit suivre le pattern `categorie-lN` (ex: `inter-l12`) pour que le tri dans `Lessons.tsx` fonctionne

### Changer une couleur globale
→ `src/index.css` : modifier la variable CSS dans le bloc `[data-theme="..."]` concerné

### Ajouter un nouveau thème
1. `src/context/AppContext.tsx` : ajouter la valeur dans `type Theme = 'light' | 'dark' | ... | 'mon-theme'`
2. `src/index.css` : ajouter `[data-theme="mon-theme"] { --pk-background: ...; ... }`
3. `src/pages/Profile.tsx` : ajouter un bouton dans la grille des thèmes

### Déboguer localStorage
→ Ouvrir DevTools (F12) → onglet "Application" → "Local Storage" → voir/modifier les valeurs directement

### Modifier le quiz d'une leçon
→ `src/data/lessons.json` : trouver la leçon, modifier le tableau `exercises`. Chaque exercice = `{ "question": "...", "options": ["A","B","C"], "answer": "A" }`. `answer` doit correspondre exactement à une des `options`.
