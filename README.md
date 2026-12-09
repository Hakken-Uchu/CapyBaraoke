# CapyBaraoke 🦫🎤

CapyBaraoke, le blind test musical multijoueur des capybaras (thème néon, mascotte capybara) : l'hôte crée une room avec un code à 6 caractères,
les joueurs rejoignent avec le code + un pseudo, tout le monde entend le même
extrait Deezer (30 s) en même temps et répond en QCM (4 réponses) ou en texte
libre (titre + artiste, tolérance aux fautes). Classement en direct.

Stack : Vite + JavaScript vanilla, Supabase (base + Realtime), API publique Deezer.
Hébergement prévu : Vercel.

## 1. Créer le projet Supabase (gratuit)

1. Va sur [supabase.com](https://supabase.com), crée un compte puis un nouveau projet
   (nom libre, mot de passe de base de données à garder de côté, région Europe).
2. Dans le projet, ouvre **SQL Editor** → **New query**.
3. Colle tout le contenu du fichier [`schema.sql`](./schema.sql) et clique **Run**.
   Ça crée les tables `rooms`, `players`, `answers`, les politiques d'accès
   anonyme et active le Realtime.
4. Récupère tes clés : **Project Settings** → **API** :
   - **Project URL** → ce sera `VITE_SUPABASE_URL`
   - **anon public** (clé publique) → ce sera `VITE_SUPABASE_ANON_KEY`

> La clé `anon` est faite pour être publique côté navigateur. Ne mets jamais
> la clé `service_role` dans ce projet.

## 2. Tester en local (optionnel)

```bash
npm install
cp .env.example .env   # puis remplis les deux variables
npm run dev
```

## 3. Déployer sur Vercel

1. Pousse ce dossier sur GitHub (ou importe-le directement dans Vercel).
2. Sur [vercel.com](https://vercel.com) : **Add New → Project**, choisis le dépôt.
   Vercel détecte Vite tout seul (build `npm run build`, sortie `dist`).
3. Avant de déployer, dans **Environment Variables**, ajoute :
   - `VITE_SUPABASE_URL` = l'URL de ton projet Supabase
   - `VITE_SUPABASE_ANON_KEY` = ta clé anon publique
4. Clique **Deploy**. Tu obtiens une URL `*.vercel.app` à partager à tes potes.

Si les variables sont absentes, le site affiche un message de configuration
manquante au lieu d'un faux multijoueur.

## Comment ça marche

- **Catégories** : Les plus gros hits tous genres, Pop, Rap français, Rap US,
  Rock/Metal, Variété française, Années 80, Années 2000, Années 2010,
  Électro. Chaque catégorie puise dans un vivier d'au moins ~500 artistes
  cohérents (`src/artist-pools.js`, généré hors-ligne par
  `scripts/build-artist-pools.mjs` : expansion sur les artistes liés Deezer
  depuis ~48 artistes graines, vote ≥ 3, ≥ 8 000 fans). À chaque partie, un
  échantillon d'artistes du vivier est tiré et seuls leurs titres Deezer
  vérifiés (artiste exact, anti-karaoké/tribute, dédup) entrent dans le
  pool ; pour les décennies, filtre supplémentaire par vraie date de sortie
  de l'album.
- **Difficulté** : basée sur la popularité réelle Deezer. L'échantillon
  d'artistes est pondéré (facile = haut du vivier, difficile = tout le
  vivier) et la tranche de titres suit le champ `rank` : Facile = 20 % les
  plus écoutés du pool (points ×1), Moyen = tranche 20-60 % (×1,5),
  Difficile = 40 % les moins écoutés (×2).
- **Anti-répétition** : aucun titre répété dans une partie ; les titres déjà
  joués et les artistes déjà échantillonnés récemment sur l'appareil de
  l'hôte sont évités aux parties suivantes (mémoire locale, repli si le
  pool s'épuise), donc le vivier tourne d'une partie à l'autre.
- **Modes de réponse** (choisis par l'hôte) : QCM 4 réponses, ou texte libre
  avec points séparés pour le titre et l'artiste, tolérance aux
  fautes/accents/majuscules.
- **Synchro** : l'hôte publie chaque manche avec un timestamp de départ dans
  Supabase ; chaque joueur démarre l'extrait au bon moment. Curseur de volume
  pendant la partie.

## Limites connues

- L'hôte doit rester dans la partie : c'est son navigateur qui fait avancer
  les manches. S'il ferme l'onglet, la partie se fige.
- Les réponses et points sont calculés côté navigateur (prototype entre potes,
  pas anti-triche).
- Accès anonyme par code de room : qui a le code peut rejoindre. Ne mets
  aucune donnée sensible dans les pseudos.
- Les extraits Deezer durent 30 s ; la manche dure 20 s.
