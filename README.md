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
| Accueil | Nouveau match, matchs précédents, statistiques générales. Bandeau « Reprendre le match en cours » si un match n'est pas terminé. Roue dentée en haut à gauche pour ouvrir les réglages. |
| Joueurs | Ajout par surnom (vide et doublons refusés, casse et accents ignorés), modification, suppression, suggestions des joueurs déjà connus, deux équipes renommables, changement d'équipe d'un joueur. **Tirage au sort** (équipes à un joueur près) ou **Équilibrer** : répartition selon les statistiques, qui affiche l'écart de niveau restant ; un nouvel appui propose une autre composition aussi équilibrée s'il y en a une. Au moins 2 joueurs et 1 joueur par équipe. |
| Durée | 40 min par défaut, de 5 à 120 min par tranches de 5. **Mi-temps** facultative : le chrono s'arrête tout seul à la moitié pile (sifflet, vibration, notification si l'écran est éteint), puis bouton « 2e mi-temps ». **Gardien tournant** facultatif : un rappel toutes les 3, 5, 8, 10 ou 15 min. |
| Match en cours | Compte à rebours MM:SS, temps écoulé, pause / reprise, bouton **⚽ BUT !** → équipe qui marque → buteur (but contre son camp possible). **Grand tableau de score** : un panneau par équipe, à sa couleur, lisible de loin. Classement des buteurs en direct, derniers buts avec correction et suppression (confirmée). Au-dessus du bouton BUT, le dernier but : **+ Passe** ajoute le passeur (facultatif), **Annuler** le retire en un appui, avec **Rétablir** en cas d'erreur. **Mème à chaque but** : un dessin et une blague avec le nom du buteur, adaptés au score (l'équipe mène, égalise, est derrière, ou but contre son camp). Il s'affiche 4,5 s sur les listes, sans cacher le chrono, le score ni le bouton BUT. Bouton **Faute** : faute, carton jaune ou rouge, puis le joueur. **Gardiens du moment** et temps avant le prochain changement, signalé par une cloche et une vibration (notification si l'écran est éteint). Fin automatique à zéro, fin manuelle confirmée. Écran maintenu allumé (au choix) et luminosité baissée au minimum après un temps sans toucher l'écran, rétablie au premier toucher. Son et vibration à chaque but, coup de sifflet final et longue vibration à la fin, **y compris écran éteint** (notification programmée pour l'heure exacte de fin). |
| Fin du match | Score en grand. **Revanche** en un tap (mêmes joueurs, mêmes équipes, même durée, lancée tout de suite), **prolongation** de 2, 5 ou 10 min (si le match est allé au bout du temps ; les buts restent, le chrono repart), **photo de groupe** (voir plus bas), **Autres équipes** (mêmes joueurs à répartir), statistiques, accueil. |
| Statistiques du match | Score, vainqueur, durée prévue / jouée, total de buts, participants, classement avec ex æquo au même rang, historique chronologique avec buts cumulés. **Homme du match** calculé, ou choisi par les joueurs (bouton Choisir). Trophées gagnés pendant le match, passeurs, fautes et cartons. **Partager** ouvre l'image du match (score, buteurs avec leurs minutes, meilleur buteur, homme du match) à envoyer telle quelle, ou le résumé en texte. Prolongation indiquée à part. Bouton **Rejouer avec ces joueurs** (deuxième match enchaîné, équipes modifiables). |
| Photo de groupe | Proposée à la fin du match, et aussi dans les statistiques du match. Appareil photo du téléphone ou galerie. **Partager la photo** envoie l'image avec les équipes, le score et la date en dessous. On peut la refaire ou la supprimer. Elle reste dans le dossier privé de l'application et disparaît avec le match. |
| Historique | Date, score, participants, durée, buts ; ouverture des statistiques ; suppression confirmée. |
| Statistiques générales | Matchs, buts, moyenne par match, **meilleur buteur** (ou meilleurs, à égalité). Quatre onglets : **buteurs** (buts, moyenne par match), **passeurs**, **général** (victoire 3 points, nul 1, défaite 0, avec victoires-nuls-défaites et taux de victoire) et **duos** (les 20 paires de coéquipiers qui ont gagné le plus de matchs ensemble). Toucher un joueur ouvre sa fiche. |
| Fiche joueur | Rang dans les deux classements, matchs joués, buts, buts par match, taux de victoire, victoires · nuls · défaites, points, record de buts sur un match, buts contre son camp, passes, fautes, cartons, nombre de fois homme du match, **graphique des buts match après match** avec la moyenne, **12 trophées** avec leur avancement, ses 3 meilleurs duos, forme des 5 derniers matchs (V / N / D) et liste de ses matchs (toucher un match ouvre son récapitulatif). |
| Réglages | Apparence : **Sombre** (par défaut), **Clair** (plus lisible en plein soleil) ou **Automatique** (suit le mode clair / sombre du téléphone, y compris quand il change en cours d'utilisation). Son du but : 6 sons au choix (on l'écoute en le touchant), **Aléatoire** (un son différent à chaque but) ou **Aucun son**. Sifflet de fin de match et vibrations activables. Écran pendant le match : garder l'écran allumé (oui par défaut) et baisser la luminosité après 30 s, 1 min (par défaut), 2 min sans toucher l'écran, ou jamais. Mèmes activables. État des autorisations nécessaires à l'alerte écran éteint, avec un bouton pour les donner. **Langue** : Français (par défaut) ou English, appliquée tout de suite. Tout est conservé dans la base. |
| Sauvegarde | Réglages → Sauvegarde : **enregistrer** un fichier JSON dans un dossier du téléphone (Documents…), l'**envoyer** (Drive, e-mail, messagerie) ou **restaurer** un fichier. La restauration ajoute seulement les matchs absents : rien n'est supprimé ni modifié, un joueur de même surnom est rattaché au joueur existant, restaurer deux fois ne change rien. Le match en cours et les réglages ne sont pas sauvegardés. |

Règles de comptage :

- **Minute d'un but** : convention football. Un but à 02:10 de jeu est inscrit à la 3e minute (`03'`).
  La minute est figée **au moment de l'appui sur BUT**, pas quand on choisit le buteur.
- **But contre son camp** : il compte pour l'équipe adverse, pas dans les buts du joueur.
- **But pendant une pause** : autorisé (oubli de saisie), à la minute de la pause.
- **Après la fin** : aucun nouveau but. Un but déclaré juste avant la fin reste enregistrable si
  le chrono atteint zéro pendant qu'on choisit le buteur.
- **Homme du match calculé** : but 3 points, passe décisive 2, victoire 2, but contre son camp -2,
  carton jaune -1, carton rouge -3. Il faut avoir marqué ou fait une passe. À égalité, le joueur de
  l'équipe gagnante passe devant, puis celui qui a le plus de buts ; sinon ils sont ex æquo.
- **Fautes et cartons** : seulement notés, sans effet sur le score. Un carton n'ajoute pas de faute.

## Installation

Prérequis :

- Node.js 20 ou plus récent (testé avec Node 22).
- pnpm, fourni par Corepack (inclus avec Node). Le projet fixe sa version (`packageManager`).
  npm et `npx` ne sont **pas** nécessaires : toutes les commandes passent par pnpm.

Pour rendre la commande `pnpm` disponible dans ton terminal (une seule fois, sans `sudo`) :

```bash
corepack enable --install-directory ~/.local/bin pnpm
```

`~/.local/bin` doit faire partie du `PATH` (c'est le cas par défaut sur Ubuntu ; sinon, ouvre un
nouveau terminal ou ajoute-le dans `~/.bashrc`). Si tu préfères ne rien installer, remplace
`pnpm` par `corepack pnpm` dans toutes les commandes ci-dessous, depuis le dossier du projet.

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
pnpm test        # 233 tests : logique, base SQLite, parcours à l'écran
pnpm typecheck   # vérification TypeScript
pnpm lint        # ESLint (règles Expo + React Compiler)
```

Les tests sont répartis en deux groupes :

- `__tests__/logic` : chronomètre, minutes, durée, surnoms, équipes, classement, texte de
  partage, choix du thème, contrastes des deux palettes (normes WCAG), choix du son (aléatoire
  sans répétition), traductions (aucun texte oublié en anglais), fichiers de son, programmation de l'alerte de fin, et toutes les requêtes
  SQL exécutées sur un **vrai moteur SQLite** (better-sqlite3) avec le même schéma que
  l'application.
- `__tests__/ui` : parcours complets rendus avec Expo Router et un temps simulé : création
  du match, saisie des buts, minute figée à l'appui, pause, annulation, fin automatique,
  statistiques, reprise après fermeture, fin manuelle, historique et suppression, choix du
  thème et conservation de ce choix après redémarrage, sons des buts et de la fin, alerte de fin
  programmée, décalée par une pause et retirée à la fin du match.

## Générer un APK Android

### Option 1 : en local (sans compte)

Prérequis : SDK Android (`ANDROID_HOME`) et un JDK **complet**, 17 ou plus récent (`JAVA_HOME`).
Le Java fourni avec IntelliJ ne suffit pas : il lui manque l'outil `jlink`, et la compilation
s'arrête sur « jlink executable … does not exist ». Exemple avec un JDK téléchargé par IntelliJ
dans `~/.jdks` (adapte le chemin à ta version) :

```bash
export ANDROID_HOME=$HOME/Android/Sdk
export JAVA_HOME=$HOME/.jdks/openjdk-26.0.2
export PATH=$PATH:$ANDROID_HOME/platform-tools
```

Ces trois lignes valent pour le terminal ouvert. Pour les garder, ajoute-les à la fin de
`~/.bashrc`. Ensuite, depuis le dossier du projet :

```bash
pnpm exec expo prebuild --platform android
```

```bash
cd android && ./gradlew assembleRelease && cd ..
```

L'APK se trouve dans `android/app/build/outputs/apk/release/app-release.apk`. Pour l'installer
sur l'émulateur démarré ou sur un téléphone branché en USB (débogage USB activé) :

```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

`-r` remplace l'application déjà installée **en gardant ses données** (joueurs, matchs). Ne
désinstalle pas l'ancienne version avant : cela effacerait tout.

Cet APK est signé avec la clé de débogage : parfait pour toi et tes amis, mais pas pour le
Play Store. Pour une publication, il faut une clé de signature dédiée (voir la doc Expo
« Build APKs for Android Emulators and devices » ou utiliser EAS, option 2).

Le dossier `android/` est généré : il n'est pas versionné et peut être supprimé et recréé à
tout moment avec `pnpm exec expo prebuild --clean`.

### Option 2 : dans le cloud avec EAS (compte Expo gratuit)

```bash
pnpm dlx eas-cli@latest login
```

```bash
pnpm dlx eas-cli@latest build --platform android --profile preview
```

Le profil `preview` (voir `eas.json`) produit un APK téléchargeable par lien.

## Générer l'application iOS

Il faut soit un Mac avec Xcode, soit EAS. Dans les deux cas, installer l'app sur un vrai iPhone
demande un compte Apple Developer (99 $/an), sauf en passant par Expo Go pour les essais.

- **Avec EAS (sans Mac)** :

  ```bash
  pnpm dlx eas-cli@latest build --platform ios --profile preview
  ```

  EAS guide la création des certificats et enregistre les iPhones de test.
- **Avec un Mac** :

  ```bash
  pnpm exec expo run:ios --configuration Release
  ```

Identifiant de l'application : `com.five.matchs` (modifiable dans `app.json`, à faire avant
la première publication).

## Architecture

```
src/
  app/                      Écrans (Expo Router, un fichier = une route)
    _layout.tsx             Navigation, thème, ouverture de la base
    index.tsx               Accueil
    new/players.tsx         Joueurs et équipes
    new/duration.tsx        Durée
    match/[id]/index.tsx    Match en cours
    match/[id]/summary.tsx  Statistiques du match
    match/[id]/photo.tsx    Photo de groupe
    history.tsx             Matchs précédents
    stats.tsx               Statistiques générales (buteurs, passeurs, général, duos)
    player/[id].tsx         Fiche joueur
    settings.tsx            Réglages (apparence, sons, vibrations, écran, langue, sauvegarde)
  domain/                   Logique métier pure (aucune dépendance à React ou SQLite)
    clock.ts                Chronomètre par horodatages, formatage MM:SS
    minute.ts               Minute de jeu
    duration.ts             Bornes et pas de la durée
    nickname.ts             Nettoyage, comparaison, validation des surnoms
    teams.ts                Répartition des équipes
    balance.ts              Niveau d'un joueur, équipes équilibrées selon les stats
    stats.ts                Classement, score, historique cumulé
    events.ts               Fautes et cartons
    keeper.ts               Gardien tournant : tour de garde calculé à partir du temps de jeu
    mvp.ts                  Homme du match
    trophies.ts             Trophées et avancement
    memes.ts                Blagues des buts, choisies selon le score, sans répétition
    duos.ts                 Victoires par paire de coéquipiers
    evolution.ts            Buts match après match
    career.ts               Bilan d'un joueur (V/N/D, points, moyenne, forme), classements
    shareText.ts            Texte partagé
    appearance.ts           Choix du thème : sombre, clair ou automatique
    sounds.ts               Sons proposés, réglages, tirage aléatoire sans répétition
    matchEndAlert.ts        Alertes à programmer : fin, mi-temps, changements de gardien
    screen.ts               Écran pendant le match : maintien allumé, délai de baisse de luminosité
    types.ts                Modèles : Match, Player, MatchPlayer, Goal, MatchEvent
  data/                     Persistance SQLite
    db.ts                   Interface d'accès (synchrone)
    expoDb.ts               Implémentation expo-sqlite (WAL, migrations)
    migrations.ts           Schéma versionné (PRAGMA user_version)
    playerRepository.ts     Joueurs (réutilisés d'un match à l'autre)
    matchRepository.ts      Matchs : création, pause, reprise, fin, liste, suppression
    goalRepository.ts       Buts : capture de l'instant, ajout, passe, correction, suppression
    eventRepository.ts      Fautes et cartons : ajout, suppression
    statsRepository.ts      Statistiques cumulées, fiche joueur
    backupRepository.ts     Sauvegarde : export JSON, vérification du fichier, restauration
    settingsRepository.ts   Réglages (clé / valeur) : thème, sons, vibrations, écran, langue
  features/                 Composants et hooks propres à un écran
    newMatch/               Brouillon du match (joueurs, équipes, durée)
    liveMatch/              useLiveMatch, saisie du but, passe, fautes, gardiens, tableau, listes
    photo/                  Photo de groupe : prise de vue, fichier, carte à partager
                            (expo-image-picker)
    stats/                  Graphique, trophées, duos, homme du match
    feedback/               Lecture des sons (expo-audio), vibrations, notification de fin
                            (expo-notifications)
    screen/                 Baisse de la luminosité sans toucher l'écran (expo-brightness)
    backup/                 Fichiers de sauvegarde : dossier, partage, sélection (expo-file-system)
    share/                  Carte du match et partage en image (react-native-view-shot,
                            expo-sharing)
    settings/               Réglages partagés par l'application, lignes de l'écran Réglages
  i18n/                     Langues : `t('texte français')`, version anglaise dans en.ts,
                            fournisseur de langue (LanguageContext.tsx)
  hooks/                    Accès à la base, horloge d'affichage, retour au premier plan
  ui/                       Composants réutilisables, palettes sombre et claire (theme.ts),
                            fournisseur de thème (ThemeContext.tsx)
__tests__/                  Tests (voir plus haut)
assets/sounds/              Sons de l'application (WAV)
scripts/generate_sounds.py  Fabrique ces sons (voir plus bas)
assets/memes/               Dessins des mèmes (PNG)
scripts/generate_memes.py   Fabrique ces dessins (voir plus bas)
```

### Modèle de données

- `players` : `id` (UUID), `nickname`, `nickname_key` (unique, sans casse ni accents), `created_at`.
- `matches` : `id` (UUID), `status` (`running` / `paused` / `finished`), `planned_duration_ms`,
  `started_at`, `ended_at`, `elapsed_before_pause_ms`, `running_since`, `played_duration_ms`,
  `end_reason` (`timer` / `manual`), noms des deux équipes, `extra_time_ms`, `half_time`,
  `keeper_interval_min` (0 : pas de rappel), `mvp_player_id` (vide : calcul automatique),
  `photo_file` (nom du fichier de la photo de groupe).
- `match_players` : participants d'un match, avec leur équipe et le surnom affiché ce jour-là.
- `goals` : `id` (UUID), `match_id`, `player_id`, `team` (équipe qui bénéficie du but),
  `elapsed_ms` (temps de jeu à l'appui sur BUT), `recorded_at` (heure réelle de l'appui),
  `updated_at` (correction), `assist_player_id` (passeur, facultatif).
- `match_events` : fautes et cartons (`kind` : `foul` / `yellow` / `red`), joueur, `elapsed_ms`,
  `recorded_at`.

- `settings` : `key`, `value`. Seule clé aujourd'hui : `theme` (`dark` / `light` / `system`).
  Sans valeur enregistrée, le mode sombre s'applique.

Supprimer un match supprime ses participants, ses buts, ses fautes et ses cartons
(`ON DELETE CASCADE`). Trophées, duos et graphiques ne sont pas enregistrés : ils sont recalculés à
partir des matchs, donc toujours à jour. La table
`settings` est arrivée avec la version 2 du schéma : une base existante est mise à jour au
lancement sans perdre ses matchs.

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
- **expo-sqlite, SQL écrit à la main, API synchrone** : 6 tables seulement, donc pas d'ORM. Les
  requêtes prennent une fraction de milliseconde ; l'écriture est terminée avant la mise à jour de
  l'écran, donc deux buts saisis coup sur coup ne peuvent pas se marcher dessus. Journal WAL et
  clés étrangères activés.
- **Pas de gestionnaire d'état** : la base est la source de vérité. Chaque action est écrite,
  puis l'écran relit l'état. Rien n'existe uniquement en mémoire pendant un match.
- **Thème sans bibliothèque** : deux palettes de couleurs nommées par rôle (fond, texte,
  action principale, danger…). Chaque écran déclare ses styles une seule fois avec
  `createThemedStyles` ; les versions sombre et claire sont calculées au chargement, donc changer
  de thème ne recalcule rien. Les boîtes de dialogue natives et la barre d'état suivent aussi le
  thème choisi. Le choix est lu dans la base avant le premier affichage de l'accueil.
- **Sons fabriqués, pas téléchargés** : les 7 sons (corne, sifflet, fanfare, cloche, buzzer,
  arcade, sifflet final) sont synthétisés par `scripts/generate_sounds.py` à partir de formes
  d'onde simples. Aucun enregistrement extérieur, donc aucun droit d'auteur. Le script recrée
  exactement les mêmes fichiers (`python3 scripts/generate_sounds.py`, nécessite numpy).
- **Mèmes originaux** : les mèmes connus d'Internet reprennent des photos et des films protégés.
  Les 9 dessins de l'application sont donc faits par `scripts/generate_memes.py` (nécessite Pillow),
  et les 18 blagues sont dans `src/domain/memes.ts`, faciles à compléter.
- **Appareil photo du téléphone** : la photo est prise avec l'application photo habituelle
  (retardateur, grand angle…), pas avec un appareil photo refait dans Five.
- **Alerte de fin écran éteint** : quand l'écran est éteint, l'application ne tourne plus. La fin
  est donc confiée au système : une notification locale est programmée pour l'heure exacte de fin,
  et reprogrammée à chaque pause, reprise ou but (elle affiche le score). Application à l'écran,
  cette notification est masquée et c'est l'application qui siffle, pour éviter un doublon.
- **Graphique sans bibliothèque** : des barres et un trait dessinés avec des `View`, ce qui suffit
  pour un nombre de buts par match.
- **Équipes équilibrées** : niveau d'un joueur = points par match (victoire 3, nul 1) + la
  moitié de ses buts par match. Pour ne pas juger sur un ou deux matchs, ces chiffres sont tirés
  vers la moyenne du groupe comme s'il avait joué 3 matchs moyens de plus ; un nouveau joueur a le
  niveau moyen. Jusqu'à 16 joueurs, toutes les répartitions sont essayées et la plus juste est
  retenue (une au hasard parmi les ex æquo). Les niveaux sont cumulés : à 5 contre 4, l'équipe
  à 4 reçoit des joueurs plus forts.
- **Luminosité baissée sans autorisation** : seule la luminosité de la fenêtre de l'application
  est changée, pas le réglage du téléphone. Android n'exige alors aucune autorisation, et la
  luminosité habituelle revient d'elle-même dès qu'on quitte l'application. L'autorisation
  « Modifier les paramètres système » qu'ajoute `expo-brightness` est explicitement retirée.
- **Dépendances ajoutées** : `expo-sqlite` (stockage), `expo-crypto` (UUID), `expo-keep-awake`
  (écran allumé pendant le match), `expo-haptics` (vibration à chaque but et à la fin),
  `expo-audio` (sons), `expo-notifications` (alerte de fin écran éteint, locale uniquement),
  `expo-brightness` (luminosité baissée pendant le match), `react-native-view-shot` et
  `expo-sharing` (partage de l'image du match ; le module de partage de React Native ne sait
  envoyer que du texte sur Android), `expo-file-system` (fichier de sauvegarde, photos), `expo-image-picker` (photo de groupe),
  `@expo/vector-icons` (icônes). Aucune autorisation micro : elle est explicitement retirée. Tests : `jest-expo`, `@testing-library/react-native`,
  `better-sqlite3`.

## Limitations connues

- **Alerte de fin écran éteint : deux autorisations** : les notifications (demandées au premier
  match) et, sur Android 12 et plus, « Alarmes et rappels » (bouton dans Réglages, refusée par
  défaut sur Android 14 et plus). Sans cette dernière, Android peut retarder l'alerte : sur
  l'émulateur, elle est arrivée 35 s après la fin. Avec elle, elle est arrivée à l'heure exacte. En
  mode silencieux ou « Ne pas déranger », le téléphone peut ne pas sonner.
- **Son de l'alerte écran éteint fixe** : c'est toujours le sifflet final, car Android fixe le son
  d'une notification une fois pour toutes. Le son choisi pour les buts ne joue qu'application
  ouverte. Dans Expo Go, l'alerte utilise le son de notification par défaut du téléphone.
- **Sons synthétiques** : ils sont fabriqués par un script, pas enregistrés. Pour de vrais
  bruitages (foule, commentateur), il faut ajouter des fichiers libres de droits dans
  `assets/sounds/` et les déclarer dans `src/features/feedback/sounds.ts`.
- **Luminosité pendant une fenêtre de confirmation** : les fenêtres du système (« Terminer le
  match ? », « Annuler ce but ? ») ne comptent pas comme un toucher. Laissées ouvertes plus
  longtemps que le délai choisi, l'écran baisse. Il revient au toucher suivant.
- **Écran allumé dans Expo Go** : en développement, Expo garde toujours l'écran allumé. Le réglage
  « Garder l'écran allumé » ne se vérifie que dans l'APK.
- **Heure du téléphone** : le chrono s'appuie sur l'horloge du téléphone. Changer l'heure du
  téléphone en plein match fausse le temps de jeu.
- **Gardien tournant** : l'ordre est celui de la liste des joueurs. On ne peut ni passer le tour de
  quelqu'un ni changer l'ordre pendant le match. Écran éteint, l'alerte est programmée comme celle
  de fin et demande les mêmes autorisations ; seuls les 12 prochains changements le sont d'avance.
- **Cartons sans règle automatique** : deux jaunes ne font pas un rouge et rien ne s'affiche à la
  cinquième faute d'équipe.
- **Fautes, cartons et passes** : modifiables seulement pendant le match, comme les buts. L'homme du
  match se change à tout moment.
- **iOS non vérifié** : le code n'utilise que des API compatibles Android et iOS, mais
  l'application n'a été essayée que sur un émulateur Android (API 37) et par les tests
  automatisés. Aucun appareil iOS n'était disponible.
- **Pas de modification des joueurs ou des équipes une fois le match lancé**, et pas de
  correction des buts après la fin du match (seulement pendant).
- **Photos hors sauvegarde** : le fichier de sauvegarde contient les matchs, pas les photos de
  groupe. Partage celles que tu veux garder avant de changer de téléphone.
- **Pas de sauvegarde automatique** : désinstaller l'application efface ses données. Pense à
  enregistrer une sauvegarde avant (Réglages → Sauvegarde).
- **Langue** : les noms d'équipes déjà enregistrés (« Équipe A ») ne sont pas traduits, ce sont des
  données. Les fenêtres du système (autorisations, partage) suivent la langue du téléphone. Changer
  de langue pendant la préparation d'un match vide la liste des joueurs en cours de saisie.
- **Écran de lancement toujours sombre** : il s'affiche avant que l'application puisse lire le
  réglage enregistré, donc il garde le fond sombre même en mode clair, le temps du chargement.
