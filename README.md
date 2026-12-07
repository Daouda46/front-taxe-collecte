# front-taxe-collecte — Site administrateur

Site du bureau de la mairie pour la **collecte digitale des taxes communales** : Vue 3 (Composition API)
en **TypeScript strict**, Pinia, Vue Router, Leaflet, Chart.js. Il consomme l'API Laravel `backend-taxe-collecte` (routes `/api/v1/admin`).

## Démarrage rapide (Laragon, Windows)

Prérequis : **Node.js 20.19 ou plus récent** (`node -v`), le backend installé dans `C:\laragon\www\backend-taxe-collecte`.

```bash
cd C:\laragon\www\front-taxe-collecte
copy .env.example .env      # puis ajustez VITE_API_URL si besoin
npm install
npm run dev                 # http://localhost:5173
```

### Côté backend (une seule fois)

```bash
cd C:\laragon\www\backend-taxe-collecte
composer install
php artisan migrate --seed                       # référentiels de la commune + comptes de test
php artisan db:seed --class=DonneesDemoSeeder    # facultatif : données de démonstration réalistes
php artisan config:clear
```

Dans le `.env` du backend :

```dotenv
FRONT_URLS=http://localhost:5173,http://front-taxe-collecte.test   # CORS
OTP_CODE_TEST=1234                                                 # local seulement : code SMS fixe
```

L'authentification se fait par **jeton Bearer Sanctum** (pas de cookie) : il n'y a ni `SANCTUM_STATEFUL_DOMAINS`
ni `csrf-cookie` à configurer. Détail des routes : `backend-taxe-collecte/docs/API_ADMIN.md`.

### Compte de test

| Identifiant | Code | Rôle |
|---|---|---|
| `ADM-001` | `1234` | Super administrateur |

Si un téléphone est renseigné sur le compte, la première connexion demande un code SMS d'activation
(`1234` avec `OTP_CODE_TEST`). Après 24 h d'inactivité, une fenêtre demande un code SMS de reprise
et la page reprend là où elle était.

## Variables d'environnement (`.env`)

| Variable | Rôle | Exemple |
|---|---|---|
| `VITE_API_URL` | Adresse du backend, **sans** `/api/v1` | `http://backend-taxe-collecte.test` ou `http://127.0.0.1:8000` |
| `VITE_APP_NOM` | Nom affiché dans l'en-tête | `Collecte des taxes` |
| `VITE_RAFRAICHISSEMENT_AGENTS` | Actualisation des positions des agents sur la carte (s) | `30` |

## Mise en production

```bash
npm run build      # vérifie les types (vue-tsc) puis produit dist/
```

Servez `dist/` comme site statique. Avec Apache (Laragon), le fichier `.htaccess` fourni (copié dans `dist/`)
redirige toutes les URL vers `index.html`. Avec Nginx : `try_files $uri /index.html;`.
Pensez à ajouter l'adresse du site dans `FRONT_URLS` côté backend.

## Fonctionnalités

**Pilotage**
- Tableau de bord : encaissements du jour et du mois, taux de recouvrement, évolution, moyens de paiement, alertes (validations, réclamations, signalements, caisses à verser), agents en service.
- **Cartographie limitée à la commune** : seul le territoire de la commune est affiché (extérieur masqué, déplacement et zoom bornés). Couches : établissements colorés par statut de paiement (à jour, à payer, en retard, en validation, fermé) avec filtres, quartiers (contours et carte de chaleur du taux de recouvrement), marchés, projets, agents en temps réel et tracés GPS des tournées. Fonds clair, OpenStreetMap ou satellite.
- Statistiques par période : jour par jour, 12 mois, taxes, quartiers (carte choroplèthe), moyens de paiement, canaux, classement des agents ; exports CSV pour Excel.

**Terrain**
- Établissements : recherche et filtres, fiche complète (taxes, échéancier, paiements, contrôles, historique), création et modification avec position sur la carte, ajout de taxes, exonérations, fermeture, suppression, export.
- Déclarations des contribuables à valider ou rejeter (avec motif).
- Contribuables : liste, fiche, établissements rattachés, paiements, modification, notification.
- Agents : création, objectifs, plafond d'espèces, dotation en plaques, réinitialisation du PIN, activité sur 30 jours, tournées avec tracé GPS et étapes, contrôles et constats.

**Finances**
- Paiements : filtres, répartition par opérateur, détail avec **reçu imprimable et QR code**, annulation ou remboursement (receveur).
- Caisse du jour par agent, clôtures et réception des espèces avec gestion des écarts.
- Rapprochement mobile money par opérateur et par jour, journal des notifications des opérateurs.
- Vérification de l'authenticité d'un reçu (numéro, contenu ou lien du QR, scan par caméra) ; page publique `/verifier-recu`.

**Usagers**
- Retardataires et relance groupée (application et SMS).
- Réclamations (réponses types, délai de 72 h) et signalements de fraude (enquête, agent mis en cause).
- Notifications ciblées : tous, un quartier, les retardataires ou un contribuable, avec option SMS.
- Projets communaux : création, avancement, part financée par les taxes, position sur la carte, publication.

**Administration**
- Paramétrage : commune (pénalités, frais, précision GPS, contacts), quartiers (tracé du contour sur la carte), marchés, taxes et tarifs par fréquence, catégories et taxes par défaut, activités, import de `mairie.json`.
- Comptes du bureau et rôles (super administrateur, recouvrement, receveur, superviseur, lecture seule).
- Journal d'audit (avant / après) et historique des SMS. Profil et changement de code.

Les boutons d'action n'apparaissent que si le rôle de la personne connectée le permet.

## Organisation du code

```
src/
  api/            client axios (jeton, reprise de session, téléchargements) et appels à l'API
  stores/         Pinia : auth (session, droits), ui (toasts, confirmations), referentiels
  router/         routes, titres, garde d'authentification et de droits
  composables/    carte (carte bornée à la commune), liste (pagination + filtres synchronisés avec l'URL)
  components/     layout, ui, carte (CommuneMap, PositionPicker, PolygonEditor), graphiques, formulaires
  views/          une vue par page (dossiers agents/, etablissements/, parametrage/)
  styles/main.css design system (couleurs, cartes, tableaux, formulaires, impression)
  types/api.ts    types des réponses et saisies de l'API backend (établissements, paiements, agents…)
  utils/format.ts formats français (FCFA, dates Africa/Abidjan, téléphones) et libellés
env.d.ts          variables VITE_* typées, déclarations navigateur (BarcodeDetector)
```

## TypeScript

Tout le code est en TypeScript (`.ts`, et `<script setup lang="ts">` dans les composants), en mode `strict`
avec `noUnusedLocals` et `noUnusedParameters`.

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de développement (pas de vérification de types, rechargement instantané) |
| `npm run type-check` | vérifie les types de tout le projet avec `vue-tsc` |
| `npm run build` | `type-check` puis build de production : le build échoue s'il reste une erreur de type |
| `npm run build:rapide` | build sans vérification de types (dépannage) |

- **Configuration** : `tsconfig.json` (références), `tsconfig.app.json` (code de `src/`, alias `@/`),
  `tsconfig.node.json` (`vite.config.ts`).
- **Types de l'API** : `src/types/api.ts` décrit chaque réponse du backend. Chaque appel de `src/api/index.ts`
  est typé (`adminApi.paiement(uuid)` renvoie un `Donnee<PaiementDetail>`, les listes un `Page<T, Meta>`).
  Si une route du backend évolue, mettez à jour le type correspondant : `npm run type-check` signale alors
  tous les écrans concernés.
- **Erreurs d'API** : utilisez `messageErreur(e)`, `erreursChamps(e)`, `codeErreur(e)` et `donneesErreur(e)`
  (`src/api/client.ts`) plutôt que `e.response…`, les erreurs étant de type `unknown`.
- **Stores Pinia** : états et actions typés (`useAuthStore().peut(permission)`, `useUiStore().confirmer()`
  et `demanderTexte()` pour une saisie dans la boîte de dialogue).
- Dans VS Code, installez l'extension **Vue - Official** pour l'autocomplétion et les erreurs dans les `.vue`.
