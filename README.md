# Caisse Sociale du Village de Gade Ndemba — Application mobile

Application native Android/iOS (React Native + Expo) pour gérer les membres et les cotisations
de la caisse, sans avoir besoin d'un serveur. Toutes les données sont stockées **sur le
téléphone** (base SQLite locale), et la synchronisation entre deux collecteurs se fait par
**échange manuel de fichier** (WhatsApp, Bluetooth, etc.).

## Fonctionnalités

- **Déverrouillage** par code PIN, avec empreinte digitale / Face ID en raccourci si le
  téléphone le permet.
- **Gestion des membres** : liste, recherche, ajout, modification (nom, téléphone, sexe →
  détermine le montant : 500 F CFA/mois pour un homme, 250 F CFA/mois pour une femme).
- **Fiche de cotisation** par membre : grille des 12 mois de la campagne (juillet → juin),
  cochée automatiquement à partir des versements enregistrés — comme la fiche Excel.
- **Enregistrement des versements** : date, montant envoyé, frais de transfert, montant net
  calculé automatiquement, moyen de paiement (Wave, Orange Money, Espèces...), et calcul
  automatique du nombre de mois couverts selon le montant net (avec possibilité d'ajuster
  manuellement mois par mois). Si le membre n'existe pas encore, vous pouvez le créer
  directement depuis cet écran.
- **Rapports exportables** : fiche de cotisation (CSV), journal des versements (CSV), résumé
  de la caisse (PDF) — partageables directement depuis le téléphone (WhatsApp, email, etc.).
- **Synchronisation manuelle** entre deux collecteurs par fichier `.json` échangé à la main.
- **Règlement intérieur** consultable directement dans l'application.

## Prérequis pour compiler le projet

- [Node.js](https://nodejs.org) LTS récent
- [Android Studio](https://developer.android.com/studio) (pour Android) et/ou
  [Xcode](https://developer.apple.com/xcode/) sur Mac (pour iOS)
- Un compte Expo (gratuit) : https://expo.dev/signup — utile pour `eas build` plus tard,
  facultatif pour compiler en local.

## Installation

```bash
cd CaisseSocialeApp
npm install
# Aligne automatiquement chaque dépendance Expo sur la bonne version pour votre SDK :
npx expo install expo-sqlite expo-secure-store expo-local-authentication expo-crypto \
  expo-file-system expo-sharing expo-document-picker expo-print \
  react-native-safe-area-context react-native-screens
```

> Les versions dans `package.json` sont indicatives. `npx expo install` corrige
> automatiquement les numéros de version pour qu'ils correspondent au SDK Expo réellement
> installé au moment où vous lancez la commande (les versions évoluent régulièrement).

## Lancer en développement (test rapide, sans compiler)

```bash
npx expo start
```

Scannez le QR code avec l'application **Expo Go** sur votre téléphone (disponible sur le
Play Store / App Store) pour tester rapidement. Attention : `expo-local-authentication` et
`expo-secure-store` fonctionnent dans Expo Go, mais pour l'application finale (icône, nom,
publication), il faut créer une build native (étape suivante).

## Générer le projet natif et compiler

```bash
npx expo prebuild
```

Cette commande génère les dossiers `android/` et `ios/`.

- **Android** : ouvrez le dossier `android/` avec Android Studio, ou lancez directement :
  ```bash
  npx expo run:android
  ```
- **iOS** (Mac uniquement) : ouvrez `ios/CaisseSocialeGadeNdemba.xcworkspace` avec Xcode, ou :
  ```bash
  npx expo run:ios
  ```

Vous obtenez alors un vrai `.apk`/`.aab` (Android) ou une build Xcode (iOS) que vous pouvez
installer directement sur vos téléphones, sans passer par un store si vous préférez (Android :
installation directe de l'APK ; iOS : nécessite tout de même Xcode + un compte développeur
Apple, même gratuit, pour installer sur un iPhone physique).

## Comment fonctionne la synchronisation entre vous et votre collègue

Il n'y a pas de serveur : chaque téléphone a sa propre base de données locale. Le principe :

1. Dans l'app, allez dans **Synchronisation → Exporter et partager**. Un fichier
   `caisse_sync_<votre_nom>_<date>.json` est créé et le menu de partage du téléphone s'ouvre :
   envoyez-le à votre collègue par WhatsApp, Bluetooth, etc.
2. Votre collègue ouvre ce fichier reçu (ou va dans **Synchronisation → Choisir un fichier à
   importer**) : l'application fusionne automatiquement les nouveaux membres et versements
   dans sa propre base.
3. Il fait de même dans l'autre sens pour que vous receviez ses ajouts.

**Règle de fusion** : chaque membre et chaque versement a un horodatage de dernière
modification. Lors d'un import, si un enregistrement existe déjà des deux côtés, c'est la
version la plus récente qui est conservée ; rien n'est supprimé silencieusement. Vous pouvez
répéter cette synchronisation aussi souvent que vous le souhaitez (par exemple une fois par
semaine).

*Cela reste manuel : si vous voulez plus tard une synchronisation automatique en temps réel,
il faudra un petit serveur (par exemple Firebase ou Supabase, qui ont un plan gratuit et ne
demandent pas de gérer vous-même un serveur) — ce sera une évolution possible du projet.*

## Structure du projet

```
CaisseSocialeApp/
├── App.js                     Point d'entrée : auth + navigation
├── app.json                   Configuration Expo (nom, icône, permissions)
├── src/
│   ├── db/
│   │   ├── database.js        Connexion SQLite + schéma des tables
│   │   └── repository.js      Fonctions CRUD (membres, versements, statistiques)
│   ├── utils/
│   │   ├── auth.js            Code PIN (hashé) + biométrie
│   │   ├── constants.js       Montants de cotisation, méthodes de paiement
│   │   ├── months.js          Calcul des 12 mois de la campagne juillet→juin
│   │   ├── sync.js            Export / import / fusion des données
│   │   ├── reports.js         Génération des exports CSV / PDF
│   │   └── uuid.js            Génération d'identifiants uniques
│   ├── data/
│   │   └── reglement.js       Texte du règlement intérieur affiché dans l'app
│   ├── components/
│   │   ├── UI.js              Boutons, cartes, badges réutilisables
│   │   └── MonthGrid.js        Grille des 12 cases à cocher
│   └── screens/                Un fichier par écran (voir liste ci-dessous)
└── assets/                     Icône et écran de démarrage (logo de la caisse)
```

## Écrans

| Écran | Rôle |
|---|---|
| `SetPinScreen` | Configuration initiale (nom du collecteur + code PIN) |
| `LockScreen` | Écran de verrouillage (PIN + biométrie) à chaque ouverture |
| `HomeScreen` | Tableau de bord : totaux, accès rapide à tout le reste |
| `MembersListScreen` | Liste et recherche des membres |
| `MemberDetailScreen` | Fiche d'un membre : grille des mois + historique des versements |
| `AddEditMemberScreen` | Ajouter / modifier / supprimer un membre |
| `RecordPaymentScreen` | Enregistrer un versement (avec création de membre si besoin) |
| `ReportsScreen` | Export des rapports (CSV / PDF) |
| `SyncScreen` | Export / import du fichier de synchronisation |
| `ReglementScreen` | Lecture du règlement intérieur |
| `SettingsScreen` | Modifier le nom, le code PIN, activer/désactiver la biométrie |

## Notes importantes avant mise en production

- **Icône / écran de démarrage** : j'ai mis le logo officiel de la caisse comme icône
  temporaire (`assets/icon.png`). Vous pouvez le remplacer par un fichier PNG 1024×1024 mieux
  détouré si besoin.
- **Sauvegardes** : la base est locale au téléphone. Pensez à exporter régulièrement
  (Rapports ou Synchronisation) pour ne pas perdre les données en cas de perte/casse du
  téléphone — le fichier exporté sert aussi de sauvegarde.
- **Deux collecteurs = deux bases indépendantes** : sans synchronisation régulière, vos deux
  téléphones peuvent diverger. Prenez l'habitude de synchroniser après chaque session de
  collecte.
- Les montants (500 F CFA / 250 F CFA) sont définis dans `src/utils/constants.js` — modifiables
  si le règlement intérieur change un jour.
