# Arabiti : comment ça marche

Pour quelqu'un qui connaît HTML, CSS et JavaScript, mais pas React.

---

## 1. Les outils, expliqués simplement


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


### C'est quoi TypeScript ?

TypeScript, c'est JavaScript avec des **types déclarés**. Ça permet de détecter les erreurs avant d'exécuter le code.

```ts
// JS : pas d'erreur avant l'exécution
function additionner(a, b) { return a + b; }
additionner("bonjour", 5); // Ça marche... et retourne "bonjour5"

// TypeScript : erreur dès la compilation
function additionner(a: number, b: number): number { return a + b; }
additionner("bonjour", 5); // Erreur : "bonjour" n'est pas un number
```

Dans les fichiers `.tsx`, c'est du TypeScript avec du JSX (React) dedans.


### C'est quoi Vite ?

C'est l'équivalent moderne de "ouvrir index.html dans le navigateur". Vite :
- Lance un serveur local (sur `localhost:5173`)
- Recharge la page automatiquement quand tu modifies un fichier (HMR = Hot Module Replacement)
- Compiles/transforme les fichiers `.tsx` en JS pur que le navigateur comprend

**Commandes :**
- `npm run dev` → Lance le dev server
- `npm run build` → Compile pour la production (génère le dossier `dist/`)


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

Utilisé pour stocker des valeurs "internes" dont on a besoin mais qu'on ne veut pas afficher directement (ex : l'instant du dernier geste, dans `AppContext.tsx`).

#### `useMemo` — Mémoriser le résultat d'un calcul

```jsx
const lettres = useMemo(() => {
  return data.filter(l => l.category === 'lettres'); // calcul coûteux
}, [data]); // Ne recalcule que si "data" change
```

---

## 2. Où se trouve quoi

```
src/
  main.tsx              démarre React, charge les feuilles de style communes
  App.tsx               les adresses (routes) et le chargement à la demande
  index.css             couleurs, typographie, boutons, clavier
  shared.css            ce qui sert à plusieurs pages (listes, en-têtes)

  data/                 tout le contenu, en JSON
    course.json         le sommaire : niveaux, unités, titres
    lessons/a1.json …   les leçons, un fichier par niveau
    exams/a1.json …     les examens
    vocabulary.json     le lexique          themes.ts   les thèmes et leurs pictogrammes
    verbs.json          les verbes          verbs.ts    libellés des temps et des personnes
    stories.json  expressions.json  synonyms.json  alphabet.json
    lexicon.json        calculé : quels mots apparaissent dans quelle leçon
    audio-manifest.json calculé : quels textes ont un fichier audio
    strokes.json        le tracé des lettres, d'après la police Noto Naskh Arabic (OFL)
    practice.ts         prépare les exercices tirés au sort

  pages/                une page par adresse, avec sa feuille de style
  components/
    exercises/          les cartes d'exercice, communes aux leçons et aux examens
    ExerciseRunner.tsx  l'enchaînement des questions dans une leçon
    LessonBody.tsx      l'affichage du cours (Markdown)
    ArabicText.tsx      le seul endroit qui décide comment l'arabe s'affiche
  context/AppContext.tsx  réglages et progression, accessibles partout
  utils/                la logique, sans rien d'affiché

scripts/                vérifications et production de l'audio
public/audio/           un dossier par voix, un dossier pour les dialogues
```

### Pourquoi `HashRouter` ?

GitHub Pages ne sert que des fichiers. Si l'adresse était `/Arabiti-/lessons`, il
chercherait un fichier `lessons` et répondrait 404. Avec `/Arabiti-/#/lessons`, il
sert toujours `index.html`, et React lit ce qui suit le `#`.

Conséquence : une ancre `<a href="#titre">` ferait croire à un changement de page.
Le sommaire des leçons utilise donc des boutons et `scrollIntoView`.

### Pourquoi le chargement à la demande ?

Le lexique et les leçons pèsent plus lourd que toute l'interface. `lazy(() =>
import(...))` dans `App.tsx` ne télécharge une page qu'à sa première visite, et
`data/course.ts` ne charge que le niveau ouvert.

---

## 3. Les mécanismes à connaître

### Une leçon

```json
{
  "id": "a1-13",
  "unit": "presenter",
  "title": "Masculin et féminin",
  "description": "Reconnaître le genre d'un mot et former son féminin.",
  "content": "## Le masculin, forme de base\n…",
  "texts": { "t1": { "arabic": "…", "translation": "…" } },
  "exercises": [ … ]
}
```

`content` est du Markdown. Un mot arabe **en gras** ou seul dans une case de tableau
reçoit un bouton d'écoute, s'il existe un fichier audio.

### Un exercice

Neuf types, décrits dans `src/types/lesson.ts` :

| Type | L'élève… |
|---|---|
| `qcm`, `fill`, `listen` | choisit une réponse |
| `match` | relie deux colonnes |
| `order`, `build` | remet des mots, ou des lettres, dans l'ordre |
| `write`, `transform`, `dictation` | écrit au clavier arabe |

Une carte d'exercice ne garde rien pour elle : on lui donne la réponse en cours
(`answer`), elle prévient quand elle change (`onAnswer`), et montre la correction si
on lui dit `revealed`. C'est ce qui permet de la réutiliser telle quelle dans un
examen, où l'on revient en arrière et où rien n'est corrigé avant la fin.

`utils/judge.ts` corrige. Pour une réponse écrite, `utils/arabicCompare.ts` accepte
l'absence de voyelles et un support de hamza approximatif, mais pas un ه pour un ة.

### Les exercices tirés au sort

Une série compte douze questions environ. La première fois, tous les exercices rédigés
de la leçon, puis quatre tirés au sort. Ensuite, cinq du cours et sept tirés au sort.

`utils/practice.ts` les compose à partir des mots de la leçon, de ses phrases d'exemple
(les lignes `- **arabe.** — français.`) et de règles qui se calculent : conjugaison,
possessifs, nombres, heure… La fonction `ruleDraws` dit quelle règle sert à quelle
leçon. `npm run check:data` vérifie quarante séries par leçon.

### Le tracé des lettres

`strokes.json` décrit chaque lettre par sa ligne médiane, dans l'ordre du geste.
`utils/trace.ts` compare le tracé de l'élève à cette ligne : nombre de points, lettre
complète, écart, sens. De mémoire, il compare aussi avec les autres lettres, pour dire
laquelle on croirait lire.

### Un examen

Chaque point du programme existe en deux versions. `utils/exam.ts` en tire une de
chaque ; la tentative suivante prend les autres. Il faut 60 % au total et 50 % dans
chaque épreuve. La copie en cours est enregistrée à chaque réponse : recharger la
page ne fait rien perdre.

### La révision espacée

Chaque mot, verbe ou lettre a une boîte, de 0 à 4. Une bonne réponse le fait monter
et l'éloigne dans le temps (1, 3, 7, 21 jours) ; une erreur le fait redescendre. Tout
est dans `utils/progress.ts`, dont les fonctions reçoivent un état et en renvoient
un nouveau, sans jamais modifier l'ancien.

Valider une leçon ou lire une histoire fait entrer ses mots dans la file.

### La conjugaison

`utils/conjugate.ts` calcule les formes à partir de la racine, de la forme (I à X) et
des voyelles. Il travaille sur des sons, puis les écrit : c'est cette dernière étape
qui place la shadda, le sukūn et le bon support de hamza. Ajouter un verbe régulier
ne demande qu'une ligne dans `verbs.json`.

### L'audio

Un fichier s'appelle d'après l'empreinte du texte qu'il prononce. Corriger une
voyelle change l'empreinte, donc le fichier : `npm run build:audio` produit ce qui
manque et retire ce qui ne sert plus. `scripts/audio-texts.mjs` dresse la liste.

Dans un dialogue, `{أ}` ouvre une réplique de l'homme et `{ب}` une réplique de la femme.

### Ce qui est enregistré dans le navigateur

| Clé | Contenu |
|---|---|
| `arabiti-progress` | leçons, révisions, histoires, examens, points |
| `arabiti-examen-en-cours` | la copie en cours, s'il y en a une |
| `pa-theme`, `pa-voice`, `pa-user-name` | thème, voix, prénom |
| `pa-settings-tashkeel`, `pa-settings-romanization` | voyelles, lettres latines |
| `arabiti-derniere-sauvegarde` | date de la dernière sauvegarde |
| `arabiti-relecture` | remarques d'un relecteur (page `/relecture`) |

`utils/migration.ts` fait suivre la progression des versions précédentes.

`utils/backup.ts` écrit et relit le fichier de sauvegarde. Reprendre une sauvegarde
n'écrase rien : les deux progressions sont fondues, en gardant le meilleur de chacune.

### La mise à jour

Le navigateur garde une copie du site pour fonctionner hors ligne. `utils/update.ts`
recharge la page dès qu'une nouvelle version est prête, sauf si l'élève est occupé : un
exercice (`data-session`), un examen (`data-focus`), un champ en cours de saisie. Le
rechargement attend alors le changement de page.

---

## 4. Le style

Toutes les couleurs sont des variables CSS définies en haut de `index.css`, une série
par thème. On ne met jamais une couleur en dur dans un composant.

| Variable | Usage |
|---|---|
| `--pk-background`, `--pk-surface-solid` | fond de page, fond de panneau |
| `--pk-text-primary`, `--pk-text-secondary` | texte, texte en retrait |
| `--pk-primary`, `--pk-primary-ink` | aplat d'accent, texte d'accent |
| `--c-ok`, `--c-warn`, `--c-danger` | juste, attention, faux |
| `--sp-1` à `--sp-7` | espacements |

Trois partis pris : pas de dégradé, pas d'émoji, et la couleur n'apparaît dans un
exercice qu'à la correction, sinon elle donnerait un indice.

---

## 5. Interventions courantes

**Ajouter une leçon.** Lui donner un identifiant neuf (`b1-41`), même si elle s'insère
au milieu : la progression des élèves s'y rattache. L'ajouter à la bonne place dans
`lessons/…json` **et** dans `course.json`, puis `npm run build:lexicon`,
`npm run build:audio` et `npm run check`.

**Corriger une faute dans une leçon.** Modifier `src/data/lessons/…`, puis
`npm run build:audio` si le texte arabe s'écoute, puis `npm run check`.

**Ajouter un exercice.** L'ajouter dans la leçon, mettre à jour son nombre
d'exercices dans `course.json`, lancer `npm run check:data`.

**Ajouter un mot.** Une ligne dans `vocabulary.json`, avec un identifiant neuf, puis
`npm run build:lexicon` et `npm run build:audio`. Ne jamais réutiliser un
identifiant : la progression des élèves s'y rattache.

**Changer une couleur.** Modifier la variable dans `index.css`, pour chaque thème.

**Publier.** `npm run build && npm run deploy`. L'application installe la
nouvelle version et se recharge d'elle-même ; GitHub met une à deux minutes à la servir.
