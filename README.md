# Arabiti

Apprendre l'arabe standard (fuṣḥā) depuis le français, de la première lettre au
niveau B1. Une application web qui s'installe sur téléphone et fonctionne hors
ligne.

**En ligne : https://2lazycoffee2.github.io/Arabiti-/**

## Ce qu'on y trouve

| | |
|---|---|
| Cours | 107 leçons en trois niveaux, A1 (35), A2 (32), B1 (40), et 855 exercices corrigés et expliqués, complétés par des questions tirées au sort à chaque reprise |
| Écriture | Les 29 lettres à tracer au doigt, avec puis sans modèle |
| Examens | Un par niveau : écoute, lecture, langue, écriture. Deux jeux de questions |
| Vocabulaire | 2 093 mots avec pluriel ou présent, en révision espacée |
| Conjugaison | 108 verbes calculés par un moteur, avec les négations لَمْ et لَنْ |
| Histoires | 32 textes gradués, avec questions de compréhension |
| Audio | Deux voix, et des dialogues à deux |

Rien n'est envoyé sur un serveur : la progression reste dans le navigateur. Elle se
sauvegarde dans un fichier depuis la page Profil, pour changer d'appareil.

## Le programme

L'ordre des leçons suit les référentiels du CECRL pour l'arabe, listés dans les
[sources](#sources). Les examens du site s'inspirent d'épreuves existantes, mais
ne délivrent aucun diplôme, et n'évaluent pas l'expression orale.

## Faire relire le contenu

Le contenu n'a pas encore été relu par un arabophone. Une page lui est destinée, hors
du menu : **https://2lazycoffee2.github.io/Arabiti-/#/relecture**. Elle présente tout
l'arabe leçon par leçon, avec l'audio ; on y signale une ligne, puis on copie ses
remarques pour les envoyer.

## Développer

Node 22.18 ou plus récent.

```bash
npm install
npm run dev          # http://localhost:5173/Arabiti-/
npm run check        # contenu, puis audio
npm run lint
npm run build
npm run deploy       # publie dist/ sur la branche gh-pages
```

Un `git push` ne met pas le site à jour : c'est `npm run deploy` qui publie.

### Modifier le contenu

Tout est dans `src/data`. Après une modification :

| Vous avez changé | Lancez |
|---|---|
| une leçon, une histoire ou le lexique | `npm run build:lexicon` |
| un texte arabe qui s'écoute | `npm run build:audio` |
| n'importe quoi | `npm run check` |

La synthèse vocale demande `ffmpeg` et un environnement Python :

```bash
python3 -m venv .venv && .venv/bin/pip install edge-tts
```

L'architecture est décrite dans [DETAILS.md](DETAILS.md).

## Sources

- [Programmes d'arabe de l'Université de Vienne, A1 à B1](https://sprachenzentrum.univie.ac.at/en/niveau-beschreibungen/arabic)
- [Programme d'arabe du lycée](https://www.education.gouv.fr/sites/default/files/ensel621_annexe6.pdf), ministère de l'Éducation nationale
- [Repères de progressivité](https://eduscol.education.fr/document/14587/download), Éduscol
- [Guide du candidat au CIMA](https://imarabe.org/sites/default/files/2024-10/guide-du-candidat-cima.pdf), Institut du monde arabe
- [telc Arabic B1](https://www.telc.net/en/language-examinations/certificate-exams/arabic/telc-arabic-b1/)
- [Taille du vocabulaire par niveau](https://web-archive.southampton.ac.uk/www.llas.ac.uk/resources/paper/2715), Université de Southampton
