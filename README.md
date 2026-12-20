# Five ⚽

Application mobile (Android et iOS) pour gérer un match de football à 5 : équipes, chronomètre,
buts minute par minute, statistiques et historique. Tout fonctionne hors connexion, sans compte :
les données restent sur le téléphone, dans une base SQLite.

## Sommaire

1. [Fonctionnalités](#fonctionnalités)
2. [Installation](#installation)
3. [Lancer l'application](#lancer-lapplication)
4. [Tests](#tests)
5. [Générer un APK Android](#générer-un-apk-android)
6. [Générer l'application iOS](#générer-lapplication-ios)
7. [Architecture](#architecture)
8. [Choix techniques](#choix-techniques)
9. [Limitations connues](#limitations-connues)

## Fonctionnalités

| Écran | Ce qu'on y fait |
|---|---|
| Accueil | Nouveau match, matchs précédents, statistiques générales. Bandeau « Reprendre le match en cours » si un match n'est pas terminé. |
| Joueurs | Ajout par surnom (vide et doublons refusés, casse et accents ignorés), modification, suppression, suggestions des joueurs déjà connus, deux équipes renommables, changement d'équipe d'un joueur, mélange aléatoire équilibré. Au moins 2 joueurs et 1 joueur par équipe. |
| Durée | 40 min par défaut, de 5 à 120 min par tranches de 5. |
| Match en cours | Compte à rebours MM:SS, temps écoulé, pause / reprise, bouton **⚽ BUT !** → équipe qui marque → buteur (but contre son camp possible). Score des équipes, classement des buteurs en direct, derniers buts avec correction et annulation (confirmée). Fin automatique à zéro, fin manuelle confirmée. Écran maintenu allumé. |
| Statistiques du match | Score, vainqueur, durée prévue / jouée, total de buts, participants, classement avec ex æquo au même rang, historique chronologique avec buts cumulés, partage natif. |
| Historique | Date, score, participants, durée, buts ; ouverture des statistiques ; suppression confirmée. |
| Statistiques générales | Matchs, buts, moyenne par match, classement des buteurs de tous les temps avec matchs joués et victoires. |

Règles de comptage :

- **Minute d'un but** : convention football. Un but à 02:10 de jeu est inscrit à la 3e minute (`03'`).
  La minute est figée **au moment de l'appui sur BUT**, pas quand on choisit le buteur.
- **But contre son camp** : il compte pour l'équipe adverse, pas dans les buts du joueur.
- **But pendant une pause** : autorisé (oubli de saisie), à la minute de la pause.
- **Après la fin** : aucun nouveau but. Un but déclaré juste avant la fin reste enregistrable si
  le chrono atteint zéro pendant qu'on choisit le buteur.

## Installation

Prérequis :

- Node.js 20 ou plus récent (testé avec Node 22).
- pnpm, fourni par Corepack (inclus avec Node). Le projet fixe sa version (`packageManager`).

```bash
corepack enable
```

Si `corepack enable` demande des droits administrateur, utilise `corepack pnpm` à la place de `pnpm`
dans toutes les commandes ci-dessous.

```bash
pnpm install
```

## Lancer l'application

```bash
pnpm start
```

Puis :

- **Sur ton téléphone** : installe **Expo Go** (Play Store ou App Store) et scanne le QR code
  affiché dans le terminal. Le téléphone et l'ordinateur doivent être sur le même Wi-Fi.
  Attention : Expo Go ne charge qu'une version du SDK Expo à la fois. Ce projet utilise le
  **SDK 58**. Si la version d'Expo Go de ton téléphone ne prend en charge que le SDK 59, installe
  plutôt l'APK (voir plus bas).
- **Sur l'émulateur Android** : démarre l'émulateur depuis Android Studio, puis appuie sur `a`
  dans le terminal (ou lance `pnpm android`).
- **Sur le simulateur iOS** (Mac uniquement) : `pnpm ios`.

## Tests

```bash
pnpm test        # 65 tests : logique, base SQLite, parcours à l'écran
pnpm typecheck   # vérification TypeScript
pnpm lint        # ESLint (règles Expo + React Compiler)
```

Les tests sont répartis en deux groupes :

- `__tests__/logic` : chronomètre, minutes, durée, surnoms, équipes, classement, texte de
  partage, et toutes les requêtes SQL exécutées sur un **vrai moteur SQLite** (better-sqlite3)
  avec le même schéma que l'application.
- `__tests__/ui` : parcours complets rendus avec Expo Router et un temps simulé : création
  du match, saisie des buts, minute figée à l'appui, pause, annulation, fin automatique,
  statistiques, reprise après fermeture, fin manuelle, historique et suppression.

## Générer un APK Android

### Option 1 : en local (sans compte)

Prérequis : SDK Android (`ANDROID_HOME`) et un JDK 17 ou plus récent (`JAVA_HOME`). Le JDK
fourni avec Android Studio ou IntelliJ convient.

```bash
npx expo prebuild --platform android
```

```bash
cd android && ./gradlew assembleRelease
```

L'APK se trouve dans `android/app/build/outputs/apk/release/app-release.apk`. Pour l'installer
sur un téléphone branché en USB (débogage USB activé) :

```bash
adb install android/app/build/outputs/apk/release/app-release.apk
```

Cet APK est signé avec la clé de débogage : parfait pour toi et tes amis, mais pas pour le
Play Store. Pour une publication, il faut une clé de signature dédiée (voir la doc Expo
« Build APKs for Android Emulators and devices » ou utiliser EAS, option 2).

Le dossier `android/` est généré : il n'est pas versionné et peut être supprimé et recréé à
tout moment avec `npx expo prebuild --clean`.

### Option 2 : dans le cloud avec EAS (compte Expo gratuit)

```bash
npx eas-cli@latest login
```

```bash
npx eas-cli@latest build --platform android --profile preview
```

Le profil `preview` (voir `eas.json`) produit un APK téléchargeable par lien.

## Générer l'application iOS

Il faut soit un Mac avec Xcode, soit EAS. Dans les deux cas, installer l'app sur un vrai iPhone
demande un compte Apple Developer (99 $/an), sauf en passant par Expo Go pour les essais.

- **Avec EAS (sans Mac)** :

  ```bash
  npx eas-cli@latest build --platform ios --profile preview
  ```

  EAS guide la création des certificats et enregistre les iPhones de test.
- **Avec un Mac** :

  ```bash
  npx expo run:ios --configuration Release
  ```

Identifiant de l'application : `com.five.matchs` (modifiable dans `app.json`, à faire avant
la première publication).

## Architecture

```
src/
  app/                      Écrans (Expo Router, un fichier = une route)
    _layout.tsx             Navigation, thème sombre, ouverture de la base
    index.tsx               Accueil
    new/players.tsx         Joueurs et équipes
    new/duration.tsx        Durée
    match/[id]/index.tsx    Match en cours
    match/[id]/summary.tsx  Statistiques du match
    history.tsx             Matchs précédents
    stats.tsx               Statistiques générales
  domain/                   Logique métier pure (aucune dépendance à React ou SQLite)
    clock.ts                Chronomètre par horodatages, formatage MM:SS
    minute.ts               Minute de jeu
    duration.ts             Bornes et pas de la durée
    nickname.ts             Nettoyage, comparaison, validation des surnoms
    teams.ts                Répartition des équipes
    stats.ts                Classement, score, historique cumulé
    shareText.ts            Texte partagé
    types.ts                Modèles : Match, Player, MatchPlayer, Goal
  data/                     Persistance SQLite
    db.ts                   Interface d'accès (synchrone)
    expoDb.ts               Implémentation expo-sqlite (WAL, migrations)
    migrations.ts           Schéma versionné (PRAGMA user_version)
    playerRepository.ts     Joueurs (réutilisés d'un match à l'autre)
    matchRepository.ts      Matchs : création, pause, reprise, fin, liste, suppression
    goalRepository.ts       Buts : capture de l'instant, ajout, correction, suppression
    statsRepository.ts      Statistiques cumulées
  features/                 Composants et hooks propres à un écran
    newMatch/               Brouillon du match (joueurs, équipes, durée)
    liveMatch/              useLiveMatch, saisie du but, tableau, liste des buts
  hooks/                    Accès à la base, horloge d'affichage, retour au premier plan
  ui/                       Composants réutilisables et thème
__tests__/                  Tests (voir plus haut)
```

### Modèle de données

- `players` : `id` (UUID), `nickname`, `nickname_key` (unique, sans casse ni accents), `created_at`.
- `matches` : `id` (UUID), `status` (`running` / `paused` / `finished`), `planned_duration_ms`,
  `started_at`, `ended_at`, `elapsed_before_pause_ms`, `running_since`, `played_duration_ms`,
  `end_reason` (`timer` / `manual`), noms des deux équipes.
- `match_players` : participants d'un match, avec leur équipe et le surnom affiché ce jour-là.
- `goals` : `id` (UUID), `match_id`, `player_id`, `team` (équipe qui bénéficie du but),
  `elapsed_ms` (temps de jeu à l'appui sur BUT), `recorded_at` (heure réelle de l'appui),
  `updated_at` (correction).

Supprimer un match supprime ses participants et ses buts (`ON DELETE CASCADE`).

### Le chronomètre

Il n'y a aucun compteur décrémenté. Le temps de jeu est toujours recalculé :

```
écoulé = elapsed_before_pause_ms + (running_since ? maintenant − running_since : 0)
```

plafonné à la durée prévue. Pause et reprise sont écrites en base immédiatement. Résultat :
après une mise en arrière-plan, un écran éteint ou une fermeture complète, le temps affiché est
juste. Si la durée a été dépassée pendant l'absence, le match est clôturé avec l'heure de fin
**exacte** (et non l'heure du retour). L'affichage se rafraîchit 4 fois par seconde, et un
minuteur est programmé pour l'instant précis de la fin.

## Choix techniques

- **Expo SDK 58 + Expo Router + TypeScript strict** : stack demandée, build Android et iOS sans
  configuration native manuelle.
- **expo-sqlite, SQL écrit à la main, API synchrone** : 4 tables seulement, donc pas d'ORM. Les
  requêtes prennent une fraction de milliseconde ; l'écriture est terminée avant la mise à jour de
  l'écran, donc deux buts saisis coup sur coup ne peuvent pas se marcher dessus. Journal WAL et
  clés étrangères activés.
- **Pas de gestionnaire d'état** : la base est la source de vérité. Chaque action est écrite,
  puis l'écran relit l'état. Rien n'existe uniquement en mémoire pendant un match.
- **Dépendances ajoutées** : `expo-sqlite` (stockage), `expo-crypto` (UUID), `expo-keep-awake`
  (écran allumé pendant le match), `expo-haptics` (vibration à chaque but et à la fin),
  `@expo/vector-icons` (icônes). Tests : `jest-expo`, `@testing-library/react-native`,
  `better-sqlite3`.

## Limitations connues

- **Pas d'alerte quand le match se termine en arrière-plan** : si l'application est en arrière-plan
  au moment du zéro, le match est bien clôturé à la bonne heure, mais le téléphone ne sonne pas.
  On le découvre en revenant dans l'app. Une notification locale (`expo-notifications`) pourrait
  être ajoutée.
- **Heure du téléphone** : le chrono s'appuie sur l'horloge du téléphone. Changer l'heure du
  téléphone en plein match fausse le temps de jeu.
- **iOS non vérifié** : le code n'utilise que des API compatibles Android et iOS, mais
  l'application n'a été essayée que sur un émulateur Android (API 37) et par les tests
  automatisés. Aucun appareil iOS n'était disponible.
- **Pas de modification des joueurs ou des équipes une fois le match lancé**, et pas de
  correction des buts après la fin du match (seulement pendant).
- **Pas de sauvegarde externe** : désinstaller l'application efface ses données.
