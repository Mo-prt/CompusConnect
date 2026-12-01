# CampusConnect — Documentation technique du MVP1

**Faculté Polydisciplinaire de Khouribga · Université Sultan Moulay Slimane**

**Auteur :** Mohammed Maadani — Backend Developer · SIIA, semestre 9

**Version documentaire :** 1.0 · 1 décembre 2026 · Année universitaire 2026–2027

**Référence du code étudié :** `9a09388` · branche `main`

Cette documentation décrit le fonctionnement effectivement présent dans le dépôt, pour préparer la maintenance et la soutenance du **MVP1**. Les exigences de référence sont celles du *Cahier des charges CampusConnect FPK*, sections 6, 8.1 et 9, et de la fiche de mission du développeur backend. Les décisions prises pendant la réalisation complètent ces documents. Les exemples de configuration utilisent des valeurs fictives.

**Dépôt :** <https://github.com/Mo-prt/CompusConnect>

**Site public :** <https://campusconnect-fpk-mvp1-2026.beigeraspberry3.chatgpt.site>

## 1. Objectif et périmètre

CampusConnect rassemble les informations académiques et les événements de la FPK dans un portail accessible sur ordinateur et mobile. Le MVP1 doit permettre à un étudiant de retrouver les données de sa filière et de participer à un événement, et au personnel autorisé d'administrer les données de son périmètre.

### 1.1 Traçabilité avec le cahier des charges

| Référence | Exigence MVP1 | Réalisation dans le projet |
| --- | --- | --- |
| F01 | Authentification, profils et personnalisation par filière | Supabase Auth, inscription étudiante, connexion, rôles en base et filtrage académique côté serveur. |
| F02 | Département, responsable, modules et EDT hebdomadaire à jour | Lecture des références existantes, sélection du semestre, gestion pédagogique autorisée, changements signalés et téléchargement PDF. |
| F03 | Catalogue, détails, inscription/désinscription et gestion organisateur | Filtres, formulaire simplifié, ciblage des filières, capacité transactionnelle, annulation et suivi des inscrits. |

La récupération du mot de passe et la consultation publique de la faculté sont des compléments déjà intégrés. À la demande de l'équipe, **la filière est choisie à l'inscription, puis relue dans le profil à la connexion**. Le formulaire de connexion demande seulement l'email et le mot de passe. Cette adaptation conserve l'objectif F01 et empêche de changer d'affectation depuis le formulaire.

### 1.2 Limites de cette livraison documentaire

Les annonces pédagogiques, documents de cours, réclamations, actualités, Lost & Found, bibliothèque et collaboration relèvent du MVP2 dans le cahier des charges. L'assistant IA, les recommandations, la carte et la Marketplace relèvent du MVP3. Plusieurs de ces écrans existent déjà dans le dépôt ; leur présence ne les ajoute pas au périmètre de recette du MVP1. Les actualités de l'accueil public sont conservées comme extension, sans développer ici leur modèle complet.

Le calendrier du cahier des charges fixait le jalon MVP1 au **23 novembre 2026**. Le présent document décrit l'état du code au **1 décembre 2026** ; il ne constitue pas une attestation de validation du jalon par l'encadrant.

### 1.3 Acteurs

- **Visiteur :** consulter les informations publiques de la FPK et les événements publiés.
- **Étudiant :** consulter sa filière, ses modules et son EDT ; gérer ses inscriptions.
- **Enseignant :** consulter ses affectations et modifier les modules ou séances autorisés.
- **Chef de département :** gérer les informations pédagogiques de son département.
- **Organisateur :** gérer ses événements et consulter leurs participants.
- **Administrateur :** disposer des droits globaux prévus par les routes serveur. Ce rôle ne suppose pas l'existence d'une console complète de gestion des comptes.

## 2. Architecture technique

### 2.1 Vue d'ensemble

Le navigateur charge une application HTML/CSS/JavaScript et appelle des routes `/api` de la même origine. Un **Cloudflare Worker** sert les ressources statiques, vérifie les sessions et les droits, puis dialogue avec Supabase par HTTPS. Le serveur utilise PostgREST pour les tables et les fonctions SQL, Supabase Auth pour les identités, et Storage pour les fichiers privés.

![Architecture du MVP1 : navigateur, Worker et services Supabase.](assets/mvp1/architecture.png)

Le navigateur ne reçoit ni la clé serveur ni les jetons d'authentification dans les réponses JSON. Les jetons de session transitent dans des cookies HttpOnly. Les données renvoyées sont des objets adaptés à l'interface : par exemple, les codes de filière lisibles sont associés aux UUID conservés en base.

### 2.2 Technologies réellement utilisées

| Couche | Technologie | Rôle |
| --- | --- | --- |
| Interface | HTML, CSS, JavaScript natif | Navigation, formulaires, vues académiques, thème sombre/clair. |
| Serveur | Worker JavaScript, modules ES | API, permissions, validation, rendu des ressources et PDF. |
| Identité | Supabase Auth | Comptes, vérification des mots de passe, renouvellement et récupération. |
| Données | PostgreSQL et PostgREST Supabase | Référentiel relationnel, lectures et transactions métier. |
| Fichiers | Supabase Storage privé | PDF publié éventuellement attaché à l'EDT. |
| Compilation | Node.js ≥ 24, esbuild 0.28.x | Assemblage d'un Worker autonome. |
| PDF | pdf-lib 1.17.1 | Génération de l'emploi du temps hebdomadaire. |
| Tests | Node Test Runner, PGlite | Tests JavaScript et exécution locale des fonctions SQL. |

La fiche de mission proposait notamment Laravel, MySQL et Sanctum. La réalisation a évolué vers Workers et Supabase. **Laravel, MySQL et React ne sont pas des dépendances de cette version.** Le modèle reste relationnel et les contrôles métier sont assurés par le Worker et PostgreSQL.

### 2.3 Principales responsabilités du code

| Emplacement | Responsabilité MVP1 |
| --- | --- |
| `src/index.html`, `app.js` et styles | Structure, état de l'application et interactions de base. |
| `src/experience.js`, `spaces.js`, `academic.js` | Navigation, espaces du personnel et gestion pédagogique. |
| `src/theme.js`, `theme.css` | Préférence sombre/clair, appliquée dès le chargement. |
| `worker/index.mjs`, `api.mjs` | Ressources HTTP, routage API et validation des écritures. |
| `worker/auth.mjs`, `recovery.mjs` | Session, cookies et récupération du mot de passe. |
| `worker/academic-scope.mjs`, `academic.mjs`, `teaching.mjs` | Périmètre académique, modifications et affectations. |
| `worker/participants.mjs`, `time.mjs` | Suivi des inscrits et conversion des horaires du Maroc. |
| `worker/storage/supabase.mjs`, `catalog.mjs` | Transport Supabase et correspondance des données. |
| `worker/timetable-pdf.mjs` | PDF réel de la semaine sélectionnée. |
| `supabase/migrations/`, `tests/`, `scripts/` | Fonctions SQL, vérifications et compilation. |

Le build produit `dist/server/index.js` et les métadonnées d'hébergement. Les scripts du navigateur sont incorporés comme texte ; les dépendances du serveur restent compilées comme JavaScript. Le chargeur de `scripts/frontend-source.mjs` reconnaît les séparateurs Windows et Unix. Cette règle évite l'erreur d'import « No matching export … default » constatée sur Windows.

## 3. Modèle relationnel et intégrité

### 3.1 Principe d'intégration

Le projet utilise **les tables Supabase existantes**, au lieu de recréer une base parallèle. Le fichier `tests/helpers/existing-schema.sql` reproduit les tables utiles aux tests ; il ne doit pas être exécuté comme migration de production. Le complément MVP1 ajoute des fonctions métier au schéma existant.

Les clés métier sont généralement des UUID. Les rôles utilisent un identifiant numérique et un code stable ; l'application doit rechercher ce code et ne pas supposer que les IDs numériques sont identiques entre deux bases.

![Relations principales du référentiel académique.](assets/mvp1/modele-academique.png)

### 3.2 Dictionnaire académique abrégé

| Table | Données et liens essentiels |
| --- | --- |
| `auth.users` | Identité gérée par Supabase Auth. La gestion du mot de passe appartient à ce service. |
| `profiles` | `id` = UID Auth ; nom, prénom, email, `program_id`, `department_id`, `account_status`. |
| `roles`, `user_roles` | Codes `student`, `teacher`, `department_head`, `organizer`, `admin` ; association multiple profil/rôle. |
| `departments` | Code, nom, présentation, email et bureau. |
| `department_heads` | Département, profil du responsable, permanences, orientations et dates de fonction. |
| `programs` | Filière rattachée à un département ; code, intitulé, niveau et état actif. |
| `semesters` | Numéro, nom, année universitaire et bornes de dates. |
| `modules` | Code, intitulé, objectifs, description, volume hebdomadaire, semestre et enseignant responsable. |
| `program_modules` | Association filière/module/année universitaire. Un module peut être partagé. |
| `classrooms` | Nom, bâtiment, étage, capacité et type de salle. |
| `timetables` | Filière, semestre, année, titre, version, date de publication, `is_current` et éventuel `file_id`. |
| `timetable_sessions` | EDT, module, enseignant, salle, jour 1–7, heures, type, date ponctuelle et notes. |
| `files` | Métadonnées d'un fichier privé : bucket, chemin, nom et type MIME. Dépendance facultative de l'EDT publié. |

### 3.3 Modèle des événements

![Relations événements, filières cibles et inscriptions.](assets/mvp1/modele-evenements.png)

| Table | Données et contraintes importantes |
| --- | --- |
| `events` | Organisateur, titre, description, catégorie, début/fin, lieu, capacité facultative, statut et dates de modification. |
| `event_program_targets` | Clé composée événement/filière. L'absence de cible signifie un événement ouvert aux filières actives. |
| `event_registrations` | Événement, étudiant, statut, inscription et annulation. Unicité du couple `(event_id, student_id)`. |

Les statuts d'événement du schéma sont `draft`, `published`, `cancelled` et `completed`. Le formulaire crée ou enregistre un brouillon ou une publication ; l'action d'annulation utilise une opération dédiée. Les inscriptions peuvent être `registered`, `cancelled`, `attended` ou `absent`. La présence effective n'est pas un nouveau parcours de pointage livré par le MVP1.

### 3.4 Complément SQL MVP1

Appliquer dans le SQL Editor Supabase :

```text
supabase/migrations/20261111000100_existing_schema.sql
```

| Fonction | Responsabilité |
| --- | --- |
| `campus_existing_ensure_profile` | Créer ou compléter un profil étudiant lié à une identité Auth valide. |
| `campus_existing_save_event` | Enregistrer l'événement et ses cibles avec vérification du propriétaire et de la capacité. |
| `campus_existing_register` | Inscrire ou désinscrire en contrôlant les règles sous verrou. |
| `campus_existing_cancel_event` | Annuler sans supprimer l'historique des inscriptions. |

Ces fonctions s'exécutent avec les privilèges de l'appelant (`SECURITY INVOKER`), un `search_path` vide et des contrôles métier explicites. Leur exécution est réservée à `service_role` ; elle est révoquée pour `PUBLIC`, `anon` et `authenticated`. Le complément conserve les tables et les politiques RLS existantes.

Le contournement RLS de la clé serveur ne remplace pas les autorisations SQL sur les tables. Les droits de lecture/écriture nécessaires doivent exister. Vérifier en particulier les droits `UPDATE` du rôle serveur sur les tables modifiées par la gestion pédagogique ; les privilèges du complément événementiel ne prouvent pas à eux seuls que toutes ces écritures sont autorisées.

## 4. Authentification, profils et autorisations — F01

### 4.1 Création et connexion d'un étudiant

1. L'étudiant renseigne son nom, un email au format `prenom.nom@usms.ac.ma`, un mot de passe et une filière active.
2. Le serveur normalise l'email et vérifie le format. Les noms composés avec tirets sont acceptés. La validation du format ne constitue pas à elle seule une vérification d'appartenance à l'établissement.
3. Supabase Auth crée l'identité. Si la confirmation email est activée, l'interface demande de confirmer puis de se connecter.
4. Le profil est lié au même UID Auth. La création publique attribue uniquement le rôle étudiant.
5. La connexion utilise l'email et le mot de passe. Le serveur relit le profil, son état et ses rôles avant de construire les données de l'espace.

Les comptes de personnel peuvent utiliser le format institutionnel `initiale.nom@usms.ma`. **Ce format ne donne aucun droit automatiquement**. Un compte suspendu ou désactivé ne doit pas accéder aux données privées. Le rôle envoyé par le navigateur ou ses métadonnées ne fait pas autorité.

### 4.2 Session et récupération

Le Worker valide l'identité auprès de Supabase Auth. Les cookies d'accès et de renouvellement sont `HttpOnly`, `Secure` et `SameSite=Strict`. Le jeton d'accès suit la durée fournie par Auth, bornée côté serveur ; le cookie de renouvellement persistant est prévu pour sept jours. Une session expirée peut être renouvelée côté serveur. Le frontend ne stocke pas ces jetons dans `localStorage`.

La récupération utilise un email Supabase et un échange **PKCE côté serveur**. La preuve initiale dure vingt minutes ; la preuve dédiée au nouveau mot de passe dure au plus dix minutes. Le cookie du retour d'email utilise `SameSite=Lax` pour ce parcours, tandis que la preuve de réinitialisation utilise `Strict`. Le callback ne crée pas une connexion ordinaire. Après modification, le serveur demande une déconnexion globale et efface les cookies locaux ; des JWT déjà émis peuvent rester valides jusqu'à leur expiration.

La réponse à la demande de récupération reste générique afin de ne pas révéler si une adresse possède un compte. Les URL de retour autorisées et l'envoi d'emails doivent être configurés dans Supabase avant la recette.

### 4.3 Matrice des droits MVP1

| Opération | Rôles et périmètre |
| --- | --- |
| Consulter le catalogue public | Tout visiteur ; seulement les contenus publiés exposés par l'API publique. |
| Lire les données académiques | Étudiant : sa filière. Enseignant : filière de référence et affectations autorisées. Chef : son département. Admin : périmètre global. |
| Modifier un module | Responsable autorisé, chef compétent ou admin. Réaffecter le responsable : chef/admin. |
| Modifier une séance | Enseignant affecté ; responsable suppléant si aucun enseignant explicite ; chef compétent ou admin. |
| Modifier le département et la fiche du chef | Chef du département concerné ou admin ; pas de changement d'identité ou de rôle par cette fiche. |
| Créer un événement | Organisateur ou admin. |
| Modifier/annuler et voir les participants | Organisateur propriétaire de l'événement ou admin. |
| S'inscrire/se désinscrire | Compte actif possédant le rôle étudiant, soumis aux règles de l'événement. |
| Modifier ses rôles ou sa filière | Aucun changement de rôle depuis le profil ; changement de filière réservé à l'administration côté API. |

Un compte peut posséder plusieurs rôles. Le choix d'espace dans l'interface sélectionne une vue déjà autorisée ; il n'accorde pas de permission. Une requête portant sur une autre filière étudiante est refusée par le serveur, même si l'URL est modifiée manuellement.

### 4.4 Préparer les comptes du personnel

Créer ou retrouver l'utilisateur dans **Authentication → Users** puis utiliser son UID pour `profiles.id`. Renseigner un profil actif, ajouter dans `user_roles` le rôle voulu recherché par son code, puis préparer les relations métier.

Pour un enseignant, renseigner `modules.responsible_teacher_id`, les liens `program_modules` et, selon les séances, `timetable_sessions.teacher_id`. Pour un chef, renseigner le département du profil et `department_heads`. Pour un organisateur, le rôle `organizer` suffit au parcours événementiel ; il ne donne pas de droit pédagogique.

Un enseignant sans affectation peut se connecter mais retrouve un planning vide. Aucune filière ou module arbitraire ne lui est attribué. Les données d'affectation sont relues depuis Supabase. La procédure détaillée et les requêtes de vérification figurent dans `docs/ESPACES_PERSONNELS.md`.

## 5. Département, modules et emploi du temps — F02

### 5.1 Consultation et configuration initiale

Le serveur sélectionne d'abord les filières autorisées. Il charge ensuite le département, sa fiche de responsable, les modules associés et l'EDT courant du semestre. La consultation hebdomadaire utilise les séances de cet EDT. Une date ponctuelle peut limiter une séance à une occurrence précise.

Les départements, filières, semestres, salles, modules, associations et EDT initiaux sont préparés dans Supabase. Pour qu'un planning soit visible, vérifier notamment `program_modules`, `timetables.program_id`, `semester_id` et `is_current = true`. La version actuelle propose la modification des fiches et séances existantes ; elle ne fournit pas un assistant complet de création de tous les référentiels.

### 5.2 Gestion pédagogique

Le personnel autorisé peut modifier la présentation, les objectifs et le volume hebdomadaire d'un module. Le serveur contrôle les valeurs et le périmètre. Un chef ne peut pas modifier seul un module partagé entre plusieurs départements ; l'administrateur intervient dans ce cas.

Pour une séance, les champs modifiables comprennent le jour, les heures, la salle, le type, une date facultative et une note. Le serveur impose un jour de 1 à 7, une fin postérieure au début et, si elle existe, une date correspondant au jour déclaré. Une réaffectation d'enseignant exige le chef compétent ou l'administrateur. Une séance dont l'EDT n'est plus courant donne un conflit.

Un changement d'horaire, de salle ou d'affectation porte une date serveur et les valeurs précédentes dans les notes, au format interne `CAMPUS_SCHEDULE_CHANGE_V1`. Les notes existantes restent conservées. Les étudiants voient une indication lisible de modification ; ils ne voient pas ce format technique. Le mécanisme conserve le dernier état précédent, **pas un journal d'audit complet**.

### 5.3 Téléchargement PDF

Le bouton de téléchargement appelle un PDF serveur réel, produit avec `pdf-lib`, à partir de la semaine affichée et de l'EDT courant. Le document présente les dates, horaires, modules, enseignants et salles, avec pagination lorsque nécessaire. Les droits de filière s'appliquent aussi au téléchargement.

Un second accès permet de récupérer le PDF original attaché à l'EDT si `file_id` est renseigné et si le fichier privé est valide. Ce fichier peut être différent du planning recalculé après une modification : son remplacement est une opération de publication. Le PDF généré est un support de consultation et ne vaut pas document administratif signé.

## 6. Événements et inscriptions — F03

### 6.1 Catalogue et formulaire organisateur

Le catalogue présente les événements publiés et leurs détails : description, date, horaire, lieu, organisateur et places disponibles. Les filtres portent sur la catégorie, la date et la filière. L'inscription nécessite une session étudiante autorisée ; la consultation publique n'expose pas la liste nominative des participants.

Le formulaire principal comprend titre, date, heures, lieu et description. **Options avancées** regroupe catégorie, statut, capacité, date de fin et filières cibles. Lors d'une modification, les options déjà enregistrées restent conservées.

| Règle | Validation serveur |
| --- | --- |
| Titre et lieu | Titre : 5–160 caractères ; lieu : 3–160 caractères. |
| Description | Au moins 20 caractères visibles ; contenu enregistré limité à 6 000 caractères. |
| Calendrier | Début futur, fin après le début, dates valides ; événements sur plusieurs jours possibles. |
| Capacité | Vide : sans limite ; sinon entier de 1 à 10 000 et au moins égal aux inscriptions actives. |
| Cibles | Codes de filières valides ; aucune cible signifie toutes les filières actives. |
| Catégorie | Conférence, Atelier, Compétition ou Vie associative. |
| Enregistrement | Brouillon ou publié ; annulation par l'action dédiée. |

Les dates d'événement sont stockées comme instants avec fuseau (`timestamptz`). La saisie locale utilise **Africa/Casablanca**, avec le décalage propre à la date, y compris les changements liés au Ramadan. Il ne faut pas imposer UTC+1 toute l'année.

L'éditeur permet paragraphes, titres, gras, italique, souligné, listes et liens. Le format interne versionné `CCRT1` contient des nœuds autorisés ; il n'enregistre pas du HTML libre. Les anciens textes simples restent lisibles. Le rendu échappe le texte et n'accepte que des liens autorisés, notamment HTTP(S) ou mailto.

### 6.2 Cohérence des inscriptions

![Inscription : contrôles du Worker et transaction PostgreSQL sous verrou.](assets/mvp1/inscription.png)

Le Worker contrôle la session puis appelle une fonction SQL. Cette fonction verrouille la ligne événement avec `FOR UPDATE`, vérifie le compte, le rôle, la publication, la date et la filière, puis examine les inscriptions actives et la capacité. Le comptage et l'écriture appartiennent à la même transaction. Deux demandes concurrentes pour la dernière place ne doivent donc pas toutes deux être acceptées.

L'unicité `(event_id, student_id)` empêche les doublons. Une désinscription avant le début conserve la ligne avec le statut `cancelled`. Une réinscription réutilise cette ligne. Les statuts `registered` et `attended` sont comptés parmi les inscriptions actives pour la capacité. L'annulation d'un événement conserve également les inscriptions pour l'historique.

La modification de capacité et l'annulation utilisent le même verrou d'événement pour coordonner les écritures concurrentes. Une erreur métier devient un refus explicite ; elle ne doit pas produire une confirmation optimiste définitive dans l'interface.

### 6.3 Suivi des participants

Seul le propriétaire organisateur ou un administrateur peut consulter les noms, emails, filières et dates d'inscription. L'interface ouvre un flux **SSE** avec les cookies de la session. Le serveur recherche les changements chaque seconde et envoie une nouvelle liste lorsque son contenu varie.

Les connexions sont courtes et se reconnectent automatiquement. L'identité et les droits sont revérifiés pendant le suivi. L'onglet masqué suspend le flux ; la fermeture de la fenêtre ou un refus d'accès l'arrête. Une lecture périodique constitue le repli lorsque `EventSource` n'est pas disponible.

Il s'agit d'une mise à jour **quasi immédiate par interrogation serveur**, dépendante du réseau et des temps de réponse, sans garantie de latence nulle. La solution n'utilise pas Supabase Realtime et n'exige pas d'activer une réplication PostgreSQL pour ce suivi.

## 7. Contrats d'API du MVP1

### 7.1 Conventions

Le préfixe commun est `/api`. Les écritures utilisent `Content-Type: application/json`. Les identifiants de lignes sont des UUID ; `program` est généralement un code de filière. Les réponses privées ne sont pas mises en cache. Le navigateur appelle la même origine, avec ses cookies ; il n'ajoute pas de clé Supabase.

| Méthode et chemin après `/api` | Résultat ou contenu essentiel |
| --- | --- |
| `GET /public` | Informations publiques, filières actives et événements publiés ; extension actualités. |
| `GET /auth/me` | Utilisateur courant ou `{user:null}`. |
| `POST /auth/register` | `{name,email,password,program}` ; confirmation email éventuelle, réponse `202`. |
| `POST /auth/login` | `{email,password}` ; profil et cookies serveur. |
| `POST /auth/logout` | Déconnexion et effacement des cookies. |
| `PUT /profile` | Nom ; filière modifiable uniquement par l'administration autorisée. |
| `POST /auth/recover` | `{email}` ; accusé générique. |
| `GET /auth/recovery/callback` | Échange du code PKCE reçu après l'email. |
| `GET /auth/recovery` | Validité de la preuve de réinitialisation. |
| `POST /auth/password` | `{password,confirmation}` avec preuve dédiée. |

### 7.2 Routes académiques

| Méthode et chemin après `/api` | Objet |
| --- | --- |
| `GET /bootstrap` | Données de l'espace, avec filtres `program` et `semester` ; portée vérifiée. |
| `GET /academic/manage` | Fiches et séances modifiables par le personnel connecté. |
| `PATCH /academic/departments/:id` | Présentation, email et bureau du département autorisé. |
| `PATCH /academic/heads/:id` | Permanences et orientations d'une fiche existante. |
| `PATCH /academic/modules/:id` | Informations et affectation selon les droits. |
| `PATCH /academic/sessions/:id` | Séance existante d'un EDT courant. |
| `GET /academic/timetable.pdf` | PDF de la semaine ; paramètres ci-dessous. |
| `GET /academic/timetable-file` | PDF original attaché, si disponible. |

Exemples de paramètres :

```text
/api/bootstrap?program=SIIA&semester=S9
/api/academic/timetable.pdf?program=SIIA&semester=<UUID>&week=2026-12-07
/api/academic/timetable.pdf?view=teaching&program=all&semester=all
```

Le paramètre `week` est une date ISO. Les choix `all` du planning enseignant restent bornés à ses affectations ou au département du chef. L'endpoint partagé `GET /api/campus` fournit également des données d'espace enseignant ; ses autres services sont décrits dans la documentation API générale, hors du détail MVP1.

### 7.3 Routes événementielles

| Méthode et chemin après `/api` | Objet / droits |
| --- | --- |
| `POST /events` | Créer : organisateur/admin. |
| `PUT /events/:id` | Modifier : propriétaire/admin. |
| `DELETE /events/:id` | Annulation logique : propriétaire/admin. |
| `POST /events/:id/register` | Inscription étudiante transactionnelle. |
| `DELETE /events/:id/register` | Désinscription étudiante avant le début. |
| `GET /events/:id/participants` | Liste privée : propriétaire/admin. |
| `GET /events/:id/participants/stream` | Flux SSE privé ; mêmes droits. |

Exemple de création, avec une date future à adapter :

```json
{
  "title": "Atelier découverte du développement web",
  "description": "Présentation des outils et exercices pratiques encadrés.",
  "date": "2027-02-15",
  "time": "14:00",
  "endTime": "16:00",
  "location": "Amphithéâtre A",
  "category": "Atelier",
  "status": "published",
  "capacity": 40,
  "programs": ["SIIA"]
}
```

### 7.4 Erreurs et transport

Une erreur est renvoyée sous forme de message JSON, par exemple `{"error":"Connectez-vous pour accéder à votre espace académique."}`. Les détails sensibles de Supabase ne sont pas transmis au navigateur.

| Statut | Situation typique |
| --- | --- |
| 400 | Donnée invalide, date incorrecte, JSON mal formé. |
| 401 / 403 | Session absente ou expirée / droits ou filière insuffisants. |
| 404 | Ressource absente, fichier non publié ou route inconnue. |
| 409 | Événement complet, inscription doublée, action fermée ou capacité incompatible. |
| 413 / 415 | Corps trop volumineux / type de contenu non accepté. |
| 429 | Limitation d'envoi ou de tentative retournée par le service d'identité. |
| 502 / 503 | Réponse ou schéma fournisseur incompatible / service temporairement inaccessible. |

Certaines routes explicites renvoient `405` pour une méthode non prise en charge. Le client doit afficher le message et conserver les champs saisissables utiles, sans afficher de clé, de jeton ou de trace interne.

## 8. Sécurité et protection des données

La clé serveur Supabase donne des privilèges élevés. **Le Worker constitue la frontière d'autorisation de l'application.** Le fait de masquer un bouton ou de filtrer une liste dans le navigateur ne remplace jamais les vérifications serveur.

| Protection présente | Application concrète |
| --- | --- |
| Identité et droits côté serveur | Validation Auth, profil actif, rôles et propriété/périmètre métier. |
| Sessions protégées | Cookies HttpOnly/Secure et politiques SameSite ; absence de jetons dans le stockage JavaScript. |
| Écritures contrôlées | Validation des champs, JSON requis, vérification de l'origine lorsqu'elle est fournie et corps limité. |
| Transport Supabase | URL HTTPS, refus des redirections et délais d'attente bornés. |
| Texte sûr | Format structuré autorisé, échappement du texte et liens validés. |
| Accès aux fichiers | Bucket privé, référence métier et type de fichier vérifiés. |
| Réponses publiques limitées | Pas de profils, emails étudiants, participants ou documents privés dans l'API publique. |
| Ressources web | Politique CSP et en-têtes de sécurité définis par le Worker. |

Les fichiers `.env` et `.dev.vars` sont exclus de Git. `.env.example` contient uniquement un modèle. Si une clé serveur est divulguée, la remplacer dans Supabase puis mettre à jour les secrets locaux et d'hébergement. Le dépôt public ne doit jamais contenir une telle clé.

Ces protections ne constituent pas un audit de sécurité indépendant. Il n'existe pas dans ce périmètre de gestion complète de l'authentification multifacteur, de limitation applicative personnalisée de toutes les routes, ni de journal d'audit exhaustif. Les limites, sauvegardes et durées de conservation doivent être définies avec l'établissement avant un usage institutionnel durable.

## 9. Installation et configuration

### 9.1 Préconditions

- Node.js 24 ou plus récent, npm, Git et accès au dépôt.
- Projet Supabase contenant le schéma académique existant et les rôles requis.
- URL HTTPS du projet et clé **serveur** du même projet ; une clé publique ne suffit pas à cette architecture.
- Accès au SQL Editor pour appliquer le complément MVP1 et vérifier les privilèges.

La migration `20261111000100_existing_schema.sql` est le complément MVP1. La migration `20261116000100_campus_services.sql` concerne les services supplémentaires. Elle est nécessaire aux essais complets de ces extensions déjà présentes dans l'interface ; elle ne fait pas partie du socle SQL strict F01–F03. Ne pas supprimer les tables existantes pour appliquer ces compléments.

### 9.2 Configuration locale

Depuis le dossier contenant `package.json`, sous PowerShell :

```powershell
git clone https://github.com/Mo-prt/CompusConnect.git
cd CompusConnect
npm.cmd ci
Copy-Item .env.example .env
```

Renseigner `.env` avec ses propres valeurs, sans guillemets inutiles ni suffixe `/rest/v1` :

```dotenv
SUPABASE_URL=https://<reference-projet>.supabase.co
SUPABASE_SECRET_KEY=<cle-serveur-configuree-localement>
```

Puis préparer les variables lues par Wrangler et vérifier le projet :

```powershell
Copy-Item .env .dev.vars
npm.cmd run check:supabase
npm.cmd test
npm.cmd run build
```

**Si le build réussit**, lancer :

```powershell
npx.cmd wrangler@4 dev dist/server/index.js --port 8787
```

Ouvrir `http://127.0.0.1:8787`. Sous Linux/macOS, remplacer `npm.cmd`/`npx.cmd` par `npm`/`npx` et `Copy-Item` par `cp`. Les commandes `.cmd` évitent le blocage de `npm.ps1` par la politique PowerShell.

Le diagnostic Node lit `.env`, tandis que le serveur Wrangler lit `.dev.vars`. Après changement de configuration, recopier les valeurs nécessaires et redémarrer le serveur. Ne pas recopier une clé réelle dans le modèle versionné.

### 9.3 Configuration Auth

Dans **Supabase → Authentication → URL Configuration**, définir le Site URL et les redirections locales et de production. Autoriser notamment :

```text
http://127.0.0.1:8787/api/auth/recovery/callback
http://localhost:8787/api/auth/recovery/callback
https://<domaine-public>/api/auth/recovery/callback
```

Conserver `{{ .ConfirmationURL }}` dans le modèle d'email Reset Password. Vérifier la confirmation email et l'acheminement SMTP avec un vrai compte de recette. L'existence de la clé de service ne donne pas accès à toute la configuration d'administration du projet ; ces réglages doivent être contrôlés dans le tableau de bord.

### 9.4 Diagnostic des difficultés courantes

| Symptôme | Vérification et correction |
| --- | --- |
| `npm ci` ne trouve pas le verrou | Se placer dans le dossier contenant `package.json` et `package-lock.json`. Ne pas supprimer le verrou pour masquer un mauvais chemin. |
| Blocage de `npm.ps1` | Utiliser `npm.cmd` et `npx.cmd` dans PowerShell. |
| Erreur d'export `default` des scripts frontend | Récupérer le code contenant la correction Windows, puis réinstaller et compiler. Ne pas ajouter un export arbitraire aux scripts du navigateur. |
| `dist/server/index.js` absent | Corriger l'erreur de build avant de démarrer Wrangler. |
| Diagnostic Node réussi, API en 503 | Vérifier `.dev.vars`, relancer Wrangler, consulter l'erreur serveur et la compatibilité du transport Worker. |
| Fonctions SQL absentes | Exécuter le complément MVP1 dans le bon projet Supabase, puis relancer le diagnostic. |
| Planning vide | Vérifier les liens filière/module/semestre, les affectations et l'EDT courant. |
| Modification pédagogique refusée | Vérifier rôle, département, propriété et privilèges SQL de la clé serveur. |

## 10. Tests et recette du MVP1

### 10.1 Vérifications automatisées disponibles

L'état de référence possède **106 tests** pour l'ensemble du dépôt, y compris les extensions hors MVP1. La chaîne GitHub Actions a exécuté l'installation, les tests et la compilation sur Ubuntu et Windows pour la correction de build étudiée : [exécution de référence](https://github.com/Mo-prt/CompusConnect/actions/runs/46343001351).

| Fichier de test | Couverture utile au MVP1 |
| --- | --- |
| `tests/supabase.test.mjs` | Identité simulée, rôles, fonctions SQL, ciblage, capacité et inscriptions. |
| `tests/academic.test.mjs` | Périmètre de filière, affectations, modifications autorisées, changements et PDF. |
| `tests/participants.test.mjs` | Flux de participants, changements, révocation d'accès et arrêt. |
| `tests/recovery.test.mjs` | Preuves, retour PKCE, expiration et changement du mot de passe. |
| `tests/build.test.mjs` | Chargement des sources navigateur sur chemins Windows et Unix. |
| Tests frontend, thème et éditeur | Comportements d'interface et validation du texte structuré. |

PGlite exécute les fonctions SQL sur une reproduction du schéma. Les échanges Auth/PostgREST sont simulés. Les tests d'interface utilisent des environnements JavaScript contrôlés ; ils ne constituent pas une suite complète de navigation de bout en bout sur le Supabase de production.

Les contrôles du déploiement ont confirmé l'accès public au site et le refus `401` des endpoints académiques sans session. Ils ne remplacent pas un essai authentifié avec tous les profils de l'équipe ni une campagne de charge.

### 10.2 Grille de recette à faire avec l'équipe

Préparer deux étudiants de filières différentes, un enseignant affecté à un module, un organisateur propriétaire et un second organisateur. Utiliser des comptes de test et un événement futur dédié.

| ID | Scénario | Résultat attendu |
| --- | --- | --- |
| R01 · F01 | Inscription avec email non universitaire ou mal formé | Refus clair ; aucune attribution privilégiée. |
| R02 · F01 | Inscription valide, confirmation si active, puis connexion | Profil étudiant dans la filière choisie ; connexion sans champ filière. |
| R03 · F01 | Forcer le code d'une autre filière dans l'API ou le PDF | Réponse 403 ; aucune donnée académique étrangère. |
| R04 · F01 | Récupération sur une adresse de test | Email reçu, lien temporaire, nouveau mot de passe utilisable. |
| R05 · F02 | Consulter département, responsable, modules et semaine | Données cohérentes avec les tables de référence. |
| R06 · F02 | Modifier une salle avec le personnel autorisé | Changement visible et daté ; étudiant sans droit d'écriture. |
| R07 · F02 | Télécharger le PDF de la semaine | PDF lisible et conforme à la sélection ; 404 si aucun EDT courant. |
| R08 · F03 | Créer un brouillon puis publier un événement | Brouillon absent du catalogue public ; publication visible. |
| R09 · F03 | Inscrire deux comptes pour la dernière place | Une seule place accordée ; seconde demande refusée sans dépassement. |
| R10 · F03 | Désinscription puis réinscription avant le début | État et compteur cohérents ; pas de doublon. |
| R11 · F03 | Observer la liste pendant une inscription | Mise à jour automatique après détection et conservation de la confidentialité. |
| R12 · F03 | Autre organisateur, étudiant ou visiteur sur les participants | Accès interdit ; le propriétaire conserve son accès. |
| R13 · F03 | Annuler l'événement comme propriétaire | Statut annulé ; historique conservé et inscriptions fermées. |

Cette grille constitue la recette proposée. Les résultats manuels doivent être datés et consignés par l'équipe ; ils ne sont pas déclarés validés par la seule présence des tests automatisés.

## 11. Hébergement, exploitation et maintenance

### 11.1 Déploiement actuel

Le site est publié à l'adresse suivante :

<https://campusconnect-fpk-mvp1-2026.beigeraspberry3.chatgpt.site>

L'hébergement exécute le Worker compilé et reçoit `SUPABASE_URL` et `SUPABASE_SECRET_KEY` par sa configuration de secrets. Supabase conserve les données indépendamment du poste du développeur. Les visiteurs peuvent consulter les pages publiques sans compte ; les routes académiques restent protégées.

Le code GitHub et la source publiée sont synchronisés lors d'une livraison. **Un simple `git push` ne constitue pas à lui seul un nouveau déploiement du site.** La chaîne de publication doit construire la version voulue, préparer l'artefact et publier ce dernier sur l'hébergement.

### 11.2 Procédure de livraison

1. Enregistrer les changements et vérifier le diff ; exclure les secrets et données personnelles.
2. Exécuter `npm ci`, `npm test` puis `npm run build` sur la révision à livrer.
3. Appliquer uniquement les compléments SQL nécessaires, après revue et sauvegarde adaptée.
4. Publier l'artefact `dist` avec la configuration de secrets du bon environnement.
5. Contrôler le site public, un refus académique sans session, puis les trois parcours F01–F03 avec des comptes de recette.
6. Noter le commit livré, la date et les résultats. Conserver l'artefact précédent pour un retour applicatif.

Un retour du code ne restaure pas automatiquement les données. Toute restauration de base doit suivre une procédure propre au projet Supabase. La politique de sauvegarde, les quotas et la rétention des journaux dépendent de la configuration de l'établissement et du plan d'hébergement ; aucune sauvegarde automatisée supplémentaire n'est fournie par ce dépôt.

### 11.3 Points à surveiller

Le diagnostic `check:supabase` vérifie l'accès au schéma et la présence des fonctions attendues sans modifier les données. Les journaux d'hébergement permettent de repérer les erreurs HTTP et les indisponibilités ; les clés et mots de passe ne doivent jamais être journalisés.

Le suivi des participants effectue des lectures périodiques. Le nombre d'événements observés simultanément augmente donc les requêtes Supabase. Une mesure de charge et l'observation des quotas sont nécessaires avant une généralisation. Une certification d'accessibilité, des objectifs de disponibilité et une garantie chiffrée de performance ne sont pas établis par les tests actuels.

Les améliorations prioritaires après la recette sont la formalisation des sauvegardes et de la supervision, l'automatisation des essais navigateur et du déploiement, puis les extensions MVP2 selon le cahier des charges. Un audit d'autorisation doit accompagner tout nouvel endpoint utilisant la clé serveur.

## 12. Références et glossaire

### 12.1 Documents et sources

- *Cahier des Charges — CampusConnect FPK*, année 2026–2027 : sections 6, 8.1 et 9 pour les parcours et critères MVP1 ; section 15 pour les orientations techniques.
- *CampusConnect — Mission Mohammed Maadani, Backend Developer* : responsabilités d'architecture, données, identité, département et événements.
- Dépôt GitHub : <https://github.com/Mo-prt/CompusConnect>, code de référence `9a09388`.
- `docs/API.md` : contrats complets, y compris les extensions hors MVP1.
- `docs/SUPABASE.md` : adaptation au schéma existant et diagnostic.
- `docs/ESPACES_PERSONNELS.md` : préparation des comptes et affectations.
- `docs/RECUPERATION_MOT_DE_PASSE.md` : configuration Auth et essai des emails.
- `docs/DESIGN_ET_FONCTIONNALITES.md` : correspondance fonctionnelle et identité visuelle.
- `supabase/migrations/20261111000100_existing_schema.sql` : fonctions métier MVP1.
- `.github/workflows/checks.yml` et `tests/` : vérifications exécutables.

Cette documentation doit être révisée lorsque les tables, autorisations, contrats d'API ou modalités d'hébergement changent. Les descriptions techniques correspondent à la révision indiquée en première page ; le code et les migrations restent les références exécutables.

### 12.2 Glossaire

| Terme | Sens dans ce projet |
| --- | --- |
| MVP | Version fonctionnelle progressive ; MVP1 = socle F01–F03. |
| EDT | Emploi du temps hebdomadaire d'une filière ou d'un enseignant. |
| Worker | Fonction serveur qui traite les requêtes HTTP de l'application. |
| PostgREST | Interface HTTP utilisée pour les tables et fonctions PostgreSQL. |
| RPC | Appel d'une fonction SQL exposée par le service de données. |
| RLS | Politiques PostgreSQL de sécurité par ligne. |
| PKCE | Preuve liant une demande de récupération à son échange de code. |
| SSE | Flux HTTP du serveur vers le navigateur pour actualiser les participants. |
| UID / UUID | Identifiant utilisateur Auth / format d'identifiant unique utilisé en base. |
| DTO | Objet de réponse construit pour exposer seulement les champs nécessaires. |
