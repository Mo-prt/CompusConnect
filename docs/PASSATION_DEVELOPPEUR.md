# CampusConnect — Fiche technique de passation développeur

- **Date :** 4 décembre 2026 · version documentaire 1.0.
- **Cédant :** Mohammed Maadani — Backend Developer.
- **Repreneur :** à renseigner lors de la remise.
- **Établissement :** FPK · Université Sultan Moulay Slimane · SIIA S9, 2026–2027.
- **Référence contrôlée :** GitHub `b00f85a` ; dernière évolution applicative `02d945c`.
- **Objectif :** permettre l'installation, le diagnostic, la maintenance et la poursuite du projet sans dépendre de l'ancien poste de développement.

La fiche distingue le code livré, les services configurés et les validations restantes. Elle ne contient ni clé serveur, ni jeton, ni mot de passe. Les champs de remise restent à compléter avec le repreneur ; les accès n'ont pas été transférés par la création de ce document.

## 1. État de livraison et accès à remettre

### 1.1 Situation vérifiée

| Élément | État au 4 décembre 2026 |
| --- | --- |
| Dépôt | `https://github.com/Mo-prt/CompusConnect` ; lecture publique, branche principale `main`. Les droits de contribution doivent être accordés au repreneur. |
| Site public | `https://campusconnect-fpk-mvp1-2026.beigeraspberry3.chatgpt.site` ; version publiée 6. |
| Vérification HTTP anonyme | Accueil et `/app.js` : 200 ; `/api/bootstrap` et `/api/profile` : 401. Aucun parcours authentifié réel n'est attesté par ces seuls contrôles. |
| CI de référence | Exécution GitHub Actions `46916485338`, réussie sur `b00f85a`. Workflow installation, tests et compilation sur Ubuntu/Windows. |
| Tests applicatifs | Dernière vérification : 122 tests réussis. Ils comprennent des tests fonctionnels et de sécurité. |
| MVP1 | Comptes, profils, département, modules, EDT/PDF et événements implémentés ; recette d'équipe à consigner. |
| Extensions | Services MVP2 présents ; MVP3 partiel, notamment IA et validation des données de carte. |
| Vercel | Adaptateur et configuration versionnés. Projet publié, URL Vercel et déploiement automatique non confirmés. |

Le produit s'appelle **CampusConnect** ; le dépôt existant est nommé **CompusConnect**. Conserver cette URL dans les commandes.

### 1.2 Accès et éléments à obtenir auprès du responsable

- Accès GitHub en écriture et règles de revue des contributions.
- Accès au projet Supabase : Auth, SQL Editor, tables, stockage et journaux.
- **Export autorisé du schéma complet existant**, historique des migrations appliquées et procédure de sauvegarde/restauration.
- Accès de publication au projet d'hébergement actuel et à son dépôt de source.
- Accès Vercel si cette migration d'hébergement est retenue.
- Configuration privée des variables, du SMTP et des domaines Auth autorisés.
- Comptes de recette préparés : étudiant, enseignant affecté, chef et organisateur.

Transmettre les secrets par le canal de gestion des secrets de l'équipe. Vérifier leur validité et organiser leur rotation si nécessaire. La clé serveur donne un accès aux API de données ; elle ne remplace pas les droits du tableau de bord ou du SQL Editor.

## 2. Architecture et repères dans le code

### 2.1 Technologies réellement utilisées

L'interface utilise **HTML, CSS et JavaScript natif**. Le backend principal est un **Cloudflare Worker JavaScript** qui sert les ressources et l'API de la même origine. Supabase fournit **Auth**, **PostgreSQL/PostgREST** et le stockage privé. Le build utilise **Node.js 24.x et esbuild** ; les PDF utilisent **pdf-lib 1.17.1**.

L'entrée Vercel réutilise cette application avec un Web Handler Node.js. React, Laravel, MySQL et Sanctum ne sont pas des dépendances du code livré.

![Architecture de référence du portail et de ses services Supabase.](assets/mvp1/architecture.png)

### 2.2 Où intervenir

| Chemin | Responsabilité |
| --- | --- |
| `src/index.html`, `app.js`, `style.css` | Structure, état et fonctions de base du frontend. |
| `src/experience.js`, `experience.css` | Navigation, écrans du cahier des charges, profil et orchestration des chargements. |
| `src/spaces.js`, `academic.js` | Espaces du personnel, participants et formulaires pédagogiques. |
| `src/theme.js`, `theme.css` | Préférence sombre/clair, appliquée avant le rendu. |
| `src/editor.mjs`, `shared/formatted-text.mjs` | Éditeur et format de texte contrôlé. |
| `worker/index.mjs`, `api.mjs` | Ressources HTTP, routage, validations et opérations principales. |
| `worker/auth.mjs`, `recovery.mjs` | Sessions, renouvellement, déconnexion et récupération. |
| `worker/academic-scope.mjs`, `academic.mjs`, `teaching.mjs` | Périmètres académiques et gestion autorisée. |
| `worker/storage/` | Transport Supabase et correspondance du référentiel. |
| `worker/campus.mjs`, `participants.mjs`, `time.mjs` | Services complémentaires, SSE et horaires du Maroc. |
| `worker/timetable-pdf.mjs` | PDF de la semaine sélectionnée. |
| `scripts/`, `tests/`, `supabase/migrations/` | Compilation, diagnostic, tests et compléments SQL. |
| `api/index.mjs`, `server/vercel.mjs`, `vercel.json` | Entrée Vercel, restauration des requêtes et configuration. |

### 2.3 Particularités à respecter

Les scripts frontend partagent un état global et redéfinissent certaines fonctions. L'ordre différé est **editor → app → spaces → academic → experience** ; le thème est initialisé plus tôt. Une modification d'ordre peut casser les écrans.

Le build incorpore cinq scripts navigateur comme texte via `scripts/frontend-source.mjs`. Son filtre reconnaît les séparateurs Windows et Unix. Ne pas ajouter des exports artificiels aux scripts pour masquer une erreur de chargeur. Les dépendances serveur doivent rester compilées comme JavaScript.

Les réponses asynchrones sont liées à l'utilisateur et à la séquence de chargement. Préserver ces contrôles lors d'une modification de profil ou d'un changement de compte.

## 3. Installation et configuration de reprise

### 3.1 Poste et dépôt

Installer Git et Node.js **24.x**. Cloner le dépôt, puis exécuter les commandes depuis le dossier contenant `package.json` et `package-lock.json` :

```powershell
git clone https://github.com/Mo-prt/CompusConnect.git
cd CompusConnect
npm.cmd ci
Copy-Item .env.example .env
```

Configurer l'identité Git du repreneur et travailler dans une branche dédiée pour les changements applicatifs. Les commandes `.cmd` évitent le blocage de `npm.ps1` par PowerShell. Sous Linux/macOS, utiliser `npm`, `npx` et `cp`.

### 3.2 Variables privées

```dotenv
SUPABASE_URL=https://<reference-projet>.supabase.co
SUPABASE_SECRET_KEY=<cle-serveur-du-projet>
```

Le diagnostic Node lit `.env`. Wrangler lit `.dev.vars`.

Les variables IA optionnelles sont `FASTAPI_URL` et `FASTAPI_TOKEN`, uniquement côté serveur. Les renseigner après validation du service et de son contrat, décrit dans `docs/DESIGN_ET_FONCTIONNALITES.md`. Identifier l'environnement cible et utiliser des comptes/données de recette pour les essais d'écriture.

Puis lancer :

```powershell
Copy-Item .env .dev.vars
npm.cmd run check:supabase
npm.cmd test
npm.cmd run build
```

**Après réussite du build**, démarrer :

```powershell
npx.cmd wrangler@4 dev dist/server/index.js --port 8787
```

Ouvrir `http://127.0.0.1:8787`. Après modification des variables, synchroniser les fichiers nécessaires et redémarrer le serveur. Ces fichiers restent exclus de Git. La clé publique seule ne convient pas à ce backend.

Le diagnostic vérifie aussi les services complémentaires et le bucket privé. Une première réussite des contrôles MVP1 peut donc être suivie d'un échec si les tables des extensions manquent.

### 3.3 Base existante et migrations

**Les deux migrations du dépôt ne constituent pas une installation complète dans une base vide.** Elles complètent le schéma Supabase existant. Le schéma sous `tests/helpers/` sert aux tests et ne doit pas devenir une migration de production.

- `20261111000100_existing_schema.sql` : quatre fonctions métier MVP1, privilèges et cache PostgREST ; conservation des tables et politiques existantes.
- `20261116000100_campus_services.sql` : compléments des services, dont tables auxiliaires, fonctions et stockage privé ; dépend des tables du campus déjà présentes.

Contrôler l'environnement cible, son export de structure et les migrations déjà appliquées avant intervention. Vérifier les privilèges SQL nécessaires : le contournement RLS du rôle serveur ne remplace pas les `GRANT` sur les tables.

### 3.4 Auth et fichiers

Configurer dans Supabase le Site URL et les redirections autorisées, notamment :

```text
http://127.0.0.1:8787/api/auth/recovery/callback
http://localhost:8787/api/auth/recovery/callback
https://<domaine-public>/api/auth/recovery/callback
```

Conserver `{{ .ConfirmationURL }}` dans le modèle Reset Password et vérifier SMTP. Utiliser le même navigateur et la même origine pendant la récupération.

Le bucket `campus-files` doit rester privé. L'application contrôle propriété/audience, MIME et signature ; sa limite d'upload est de 10 Mo. Vérifier aussi les limites de l'hébergement choisi.

## 4. Données, droits et règles métier à conserver

### 4.1 Relations essentielles

`profiles.id` correspond à l'UID Supabase Auth. Les rôles viennent de `roles` et `user_roles` : rechercher leurs codes, pas des IDs numériques supposés fixes. `profiles.program_id` et `department_id` déterminent l'affectation.

Les modules sont reliés aux filières par `program_modules`, avec l'année universitaire. Les séances dépendent d'un `timetables` courant, du semestre, des modules et des salles. Vérifier `is_current = true`, les liens et les affectations avant de diagnostiquer un EDT vide.

Pour préparer le personnel : créer/retrouver l'identité Auth, relier le même UID dans `profiles` avec un statut actif, ajouter le rôle par son code puis renseigner `modules.responsible_teacher_id` et/ou `timetable_sessions.teacher_id`. Pour un chef, compléter aussi le département du profil et `department_heads`. Le détail opératoire figure dans `docs/ESPACES_PERSONNELS.md`.

Les événements utilisent `events`, `event_program_targets` et `event_registrations`. Les UUID restent stables lors d'un renommage : la correction **3IA — Ingénierie informatique et intelligence artificielle** a conservé les associations.

### 4.2 Autorisations

- Le serveur vérifie identité, statut actif, rôles, propriété et périmètre métier. Un choix d'espace n'attribue pas de rôle.
- L'inscription publique crée un étudiant ; les rôles privilégiés sont administrés séparément.
- L'étudiant peut enregistrer sa propre filière active depuis **Mon profil**. L'API met à jour filière et département ensemble, sans modifier un autre compte ni les rôles.
- Les affectations d'un enseignant/chef restent administrées, y compris pour un compte possédant aussi le rôle étudiant ; les permissions administrateur existantes sont conservées.
- L'enseignant agit sur ses modules/séances autorisés ; le chef dans son département ; l'organisateur sur ses événements.
- Documents, réclamations, conversations et participants suivent leurs règles de confidentialité propres.

La clé serveur possède des privilèges élevés et contourne RLS. Les contrôles du Worker sont donc indispensables. Ne pas exposer cette clé dans le navigateur ni considérer un bouton masqué comme un contrôle de sécurité.

### 4.3 Transactions et formats

Les fonctions `campus_existing_save_event`, `campus_existing_register` et `campus_existing_cancel_event` coordonnent les opérations par verrou d'événement. Le couple événement/étudiant est unique. Une désinscription ou annulation conserve l'historique. Les inscriptions actives comprennent `registered` et `attended`.

La capacité peut être illimitée ; sinon, elle ne peut pas descendre sous le nombre d'inscrits actifs. Les horaires sont interprétés selon **Africa/Casablanca**, avec le décalage propre à la date.

Préserver les formats `CCRT1` pour les textes enrichis et `CAMPUS_SCHEDULE_CHANGE_V1` pour le dernier changement de séance. Ils ne doivent pas être remplacés par du HTML libre ou supprimés à l'aveugle. Le suivi de séance n'est pas un audit historique complet.

## 5. Parcours critiques et contrats d'API

### 5.1 Repères d'API

Les routes ont le préfixe `/api`, utilisent les cookies de session et attendent du JSON pour les écritures, sauf upload binaire. Les réponses d'erreur sont filtrées.

| Groupe | Entrées importantes |
| --- | --- |
| Compte | `GET /auth/me` ; `POST /auth/register`, `/auth/login`, `/auth/logout`. |
| Profil | `GET /profile`, `PUT /profile`. |
| Chargement | `GET /bootstrap`, `/campus`. |
| Pédagogie | `GET /academic/manage` et `PATCH /academic/{departments,heads,modules,sessions}/:id`. |
| PDF | `GET /academic/timetable.pdf`, `/academic/timetable-file`. |
| Événements | `POST /events` ; `PUT/DELETE /events/:id` ; `POST/DELETE /events/:id/register`. |
| Participants | `GET /events/:id/participants` et `/participants/stream` sous le même événement. |
| Autres services | Voir `docs/API.md` pour annonces, fichiers, plaintes/réclamations, bibliothèque, collaboration, assistant et Marketplace. |

Codes utiles : 400 entrée invalide ; 401 identité/session ; 403 droit/périmètre ; 404 absence ; 409 conflit métier ; 413/415 taille/type ; 429 limitation Auth ; 502/503 fournisseur, configuration ou indisponibilité.

### 5.2 Compte et changement de filière

L'inscription exige `prenom.nom@usms.ac.ma` et une filière active. La connexion demande seulement email/mot de passe. Un `program` ajouté au login est ignoré ; les rôles ne proviennent pas du formulaire.

Si un profil uniquement étudiant, actif, a été créé sans filière, la connexion peut compléter uniquement l'affectation vide depuis les métadonnées d'inscription valides. Un choix déjà enregistré reste prioritaire.

Le formulaire de profil dispose d'un chargement indépendant du bootstrap. Après `PUT /profile`, utiliser l'utilisateur renvoyé par le serveur, remettre la sélection de semestre/semaine à jour et invalider les anciennes données académiques. En cas d'échec du rechargement, conserver le choix sauvegardé et proposer de réessayer. Ne pas réintroduire l'ancien champ caché `program`, qui écrasait la sélection du formulaire.

### 5.3 Récupération du mot de passe

`POST /auth/recover` prépare PKCE et demande l'email à Supabase. Le callback échange le code avec le vérificateur, puis crée une autorisation dédiée au formulaire de réinitialisation. `POST /auth/password` revérifie cette preuve et l'identité avant la modification.

La preuve initiale dure vingt minutes ; celle du formulaire au plus dix. Les cookies sont protégés et signés ; la signature n'est pas un chiffrement. Le retour du lien ne crée pas une session CampusConnect ordinaire et ne donne aucun rôle.

L'accusé reste générique pour une adresse connue ou inconnue. Après changement, les cookies locaux sont effacés et une déconnexion globale est demandée ; des JWT déjà émis peuvent rester valides jusqu'à expiration. Tester les emails réels et les redirections, pas uniquement le formulaire.

### 5.4 PDF, participants et transport

Le PDF est généré à partir de la semaine sélectionnée et de l'EDT courant, après contrôle du périmètre. Le PDF original joint reste une ressource distincte à republier si nécessaire.

Les participants sont actualisés par **SSE**, avec recherche des changements chaque seconde, connexions courtes et reconnexion. Aucun abonnement Supabase Realtime n'est requis. Préserver les vérifications d'accès, l'arrêt à la fermeture et la suspension en arrière-plan.

Le transport Supabase lie `fetch` à son récepteur global, impose HTTPS et refuse les redirections en mode `manual`. Ces détails corrigent des incompatibilités réellement rencontrées sous Workers ; ne pas les retirer parce qu'un essai Node réussit.

## 6. Tests, recette et diagnostic

### 6.1 Vérifications à exécuter avant livraison

```powershell
npm.cmd test
npm.cmd run build
git diff --check
```

Le workflow `.github/workflows/checks.yml` ajoute une installation propre et exécute tests/build sur Windows et Ubuntu. La CI de référence est disponible à :

https://github.com/Mo-prt/CompusConnect/actions/runs/46916485338

Les tests utilisent Node Test Runner, `assert`, PGlite et des services Auth/PostgREST/Storage simulés. Les fichiers `academic`, `supabase`, `recovery`, `participants`, `experience`, `build` et `vercel` couvrent les zones critiques.

Des contrôles externes ont aussi exercé workerd et le Web Handler Node. Leur pérennisation dans le dépôt fait partie du travail restant ; ne pas dépendre de scripts temporaires de l'ancien environnement. Les 122 tests ne constituent pas un pentest ZAP/Burp ni une recette complète sur production.

### 6.2 Recette courte avec comptes préparés

1. Tester confirmation/connexion et récupération avec une vraie messagerie.
2. Depuis un étudiant sans affectation, choisir une filière dans le profil et enregistrer.
3. Vérifier persistance après reconnexion, nouvelles données académiques et refus des URL d'une autre filière non enregistrée.
4. Avec un enseignant affecté, modifier une séance autorisée ; vérifier le changement et le PDF côté étudiant.
5. Créer un événement futur, inscrire/désinscrire un étudiant, observer les participants et refuser un autre organisateur.
6. Exercer les dernières places en concurrence, les fichiers privés et un parcours de réclamation.
7. Vérifier mobile, clavier, erreurs réseau et thèmes ; dater les résultats.

### 6.3 Difficultés déjà rencontrées

| Symptôme | Cause ou correction à connaître |
| --- | --- |
| `Repository not found` | Ancien problème d'accès/identité GitHub ; vérifier URL et droits du compte pour les écritures. |
| `npm.ps1` bloqué | Utiliser les commandes `.cmd` sous PowerShell. |
| `npm ci` sans verrou trouvé | Mauvais dossier ; retrouver la racine du projet. |
| Diagnostic Node OK, application en 503 | Vérifier `.dev.vars`, redémarrage, URL/clé du même projet et compatibilité du transport Worker. |
| Fonctions ou tables manquantes | Vérifier le schéma existant et les compléments SQL nécessaires. |
| Publication d'actualité refusée | Ancien schéma sans catégorie ; compatibilité « Vie du campus » prévue. |
| Erreur d'export `default` sous Windows | Corriger le chargeur texte des scripts, pas leurs exports. |
| `dist/server/index.js` absent | La compilation a échoué ; corriger avant de lancer Wrangler. |
| Filière inaccessible ou sélecteur de profil vide | Vérifier profil/affectation ; utiliser le chargement autonome de « Mon profil » et une filière active. |
| Anciennes informations après une modification | Invalider les caches d'interface ; vérifier la réponse serveur et recharger les scripts publiés. |

## 7. Publication, maintenance et retour arrière

### 7.1 Hébergement actuel

L'hébergement actif utilise le Worker compilé via Sites. **Un push GitHub ne le redéploie pas automatiquement.** Le dépôt GitHub et le dépôt de publication doivent être synchronisés sur la source livrée.

Obtenir l'accès au projet existant et conserver son `project_id` dans `.openai/hosting.json`. Compiler, vérifier la correspondance entre source et artefact, puis créer et publier la version avec les outils de l'hébergement. L'archive de livraison utilisée contient `.openai/hosting.json` et `dist/`, dont `dist/server/index.js`.

Conserver les variables de production et l'audience du site. Attendre une publication réussie, puis vérifier accueil, scripts, refus anonyme et parcours authentifiés. Consigner commit, version, date et résultats. Les outils ad hoc d'un poste ou d'un dossier temporaire ne remplacent pas une procédure partagée.

### 7.2 Vercel : préparation à finaliser

Importer **le dépôt d'origine** dans le compte Vercel autorisé, utiliser `main` comme branche de production et configurer les secrets. Les fichiers fournis définissent Node 24.x, `npm ci`, `npm run build`, la sortie `public` et une fonction de 60 secondes avec annulation.

L'adaptateur rétablit les chemins grâce au paramètre interne `__campus_path` et conserve requête, cookies, corps, origine, flux et redirections. Ne pas casser ce contrat lors d'une modification des rewrites.

Le frontend et l'API doivent être servis sous la même origine prévue. Vérifier les limites de requête/durée du fournisseur, notamment pour les uploads et SSE, ainsi que les callbacks Supabase du nouveau domaine. Confirmer l'autodéploiement par un push de contrôle et l'URL réellement retournée. Voir `docs/VERCEL.md`.

### 7.3 Retour arrière et exploitation

Identifier le dernier commit et l'artefact fonctionnels avant une livraison. Republier cette version applicative si nécessaire ; cela ne restaure pas les données modifiées depuis.

Les migrations/restaurations de base suivent une procédure Supabase distincte. Sauvegardes, quotas, rétention et supervision restent à formaliser. Contrôler les journaux sans y écrire de clé, mot de passe ou jeton. Le polling des participants ajoute des lectures : mesurer les usages avant une généralisation.

## 8. Priorités et checklist de remise

### 8.1 Backlog conseillé au repreneur

| Priorité | Travail concret et condition de clôture |
| --- | --- |
| P0 | Obtenir les accès et le schéma complet ; installation autonome et diagnostic explicable. |
| P0 | Rejouer la recette MVP1 avec les rôles et données de test ; conserver les preuves et anomalies. |
| P1 | Finaliser Vercel si retenu : compte, import Git, secrets, callbacks, limites, publication et push automatique vérifiés. |
| P1 | Vérifier les services MVP2 : documents, plaintes/réclamations, actualités, Lost & Found, bibliothèque et collaboration. |
| P1 | Versionner les vérifications de runtime utiles et documenter une publication reproductible. |
| P1 | Formaliser sauvegarde, restauration, journaux et revue des permissions. |
| P2 | Brancher l'API IA finale ; le mode courant reste une recherche sourcée sans LLM. |
| P2 | Évaluer 50 questions, pertinence ≥ 80 %, réponses sourcées < 4 s et au moins trois recommandations pertinentes dans les scénarios de recette. |
| P2 | Valider données/positions de la carte et parcours Marketplace avec utilisateurs. |

La recommandation actuelle est fondée sur des correspondances de contenu et la carte est schématique. Ne pas les présenter comme un moteur IA final évalué ou un plan géographique officiel. Les contenus absents en base doivent rester identifiables comme absents.

### 8.2 Remise à compléter ensemble

- [ ] Repreneur et responsable de validation identifiés.
- [ ] Accès GitHub, Supabase et hébergement vérifiés par le repreneur.
- [ ] Configuration secrète transmise par le canal convenu, sans copie dans le dépôt.
- [ ] Schéma complet, état des migrations et sauvegarde de référence identifiés.
- [ ] Installation depuis un clone neuf et première branche de travail réalisées.
- [ ] Tests/build réussis et recette de comptes/périmètres/PDF/événements consignée.
- [ ] Procédure de publication et retour arrière comprise.
- [ ] Blocages IA, Vercel et données de référence attribués avec prochaine action.
- [ ] Documentation, tickets et date de suivi validés par les deux développeurs.

**Date de remise effective :** à compléter. **Observations du repreneur :** à compléter.

### 8.3 Documents à lire ensuite

- `README.md` : démarrage et repères.
- `docs/APP_OVERVIEW.md` : fonctions F01–F08 et statut des trois MVP.
- `docs/API.md` : contrats et permissions actuels.
- `docs/SUPABASE.md` : base existante, compléments et diagnostic.
- `docs/ESPACES_PERSONNELS.md` : préparation des comptes du personnel.
- `docs/RECUPERATION_MOT_DE_PASSE.md` : emails et récupération.
- `docs/VERCEL.md` : migration d'hébergement et vérifications.

Le cahier des charges FPK et la fiche de mission backend restent les références de besoin. Les rapports antérieurs décrivent leurs propres snapshots ; utiliser les contrats actuels pour les évolutions de profil du 2 décembre.
