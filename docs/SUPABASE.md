# CampusConnect — utiliser votre schéma Supabase existant

> Pour les services du cahier des charges, appliquer également `supabase/migrations/20261116000100_campus_services.sql` et consulter [le guide des nouveaux services](DESIGN_ET_FONCTIONNALITES.md). Il couvre le stockage privé, les droits des profils et le connecteur IA.

Cette version est adaptée aux tables déjà présentes dans le projet `https://xbpzhylcrbaklmalmivv.supabase.co`. Elle conserve les UUID, les données, les enums, les politiques RLS et les relations existantes.

## 1. Complément SQL à appliquer une fois

Dans **Supabase → SQL Editor**, ouvrir puis exécuter :

`supabase/migrations/20261111000100_existing_schema.sql`

Ce script est réexécutable. Il ajoute uniquement quatre fonctions `campus_existing_*`, leurs permissions serveur et un rafraîchissement du cache PostgREST. Il ne crée et ne supprime aucune table, n’efface aucune donnée et ne modifie aucune politique RLS existante. Les fonctions vérifient aussi les rôles et verrouillent la ligne de l’événement pour les inscriptions et les changements de capacité.

L’ancienne migration qui créait `public.users`, `sessions` et une table `events` incompatible a été retirée du dépôt. Ne pas la reprendre depuis un ancien commit.

## 2. Clé serveur et fichiers locaux

Créer `.env` à la racine du projet :

```env
SUPABASE_URL=https://xbpzhylcrbaklmalmivv.supabase.co
SUPABASE_SECRET_KEY=<clé serveur actuelle du même projet>
```

La clé doit commencer par `sb_secret_` (ou être un ancien JWT `service_role`). La clé publique ne permet pas d’utiliser ce backend. Copier la valeur exactement, sans point ni espace ajouté. Garder les valeurs réelles dans les secrets de l’hébergement ou les fichiers locaux ignorés par Git, jamais dans `.env.example`.

Sur Windows/PowerShell, pour le développement avec Wrangler :

```powershell
Copy-Item .env .dev.vars
```

Après modification des valeurs, recopier le fichier puis redémarrer Wrangler. Les fichiers `.env` et `.dev.vars` sont ignorés par Git.

## 3. Vérifier et démarrer

Node.js 24 :

```powershell
npm.cmd ci
npm.cmd run check:supabase
npm.cmd test
npm.cmd run build
npx.cmd wrangler@4 dev dist/server/index.js --port 8787
```

Ouvrir ensuite `http://localhost:8787`.

La vérification de connexion lit uniquement la description de l’API et ne modifie aucune donnée. Elle confirme les tables existantes, le type UUID des événements et la présence des quatre fonctions complémentaires. Un message « fonctions complémentaires absentes » indique qu’il faut appliquer le script SQL de l’étape 1.

## 4. Authentification et rôles réels

L’inscription et la connexion utilisent maintenant **Supabase Auth**. Les profils académiques restent dans `public.profiles` et les rôles sont lus depuis `roles` / `user_roles`.

- Les comptes déjà présents dans Supabase Auth se connectent avec leur email et leur mot de passe uniquement. Le backend récupère la filière liée au profil ; il ne demande plus de sélection à la connexion. Le nouveau format universitaire est exigé pour la création de compte, sans bloquer les anciens comptes utilisant une autre adresse.
- Si la confirmation email est activée dans Supabase, un nouveau compte doit d’abord confirmer son email puis se connecter. Dans **Authentication → URL Configuration**, configurer l’URL du site et les URL de redirection autorisées pour le test local (`http://localhost:8787`) et pour le domaine de production. La page de retour retire les jetons éventuels du fragment d’URL et propose la connexion par mot de passe.
- À l’inscription, renseigner un email `prenom.nom@usms.ac.ma` et une filière disponible. Le format est contrôlé dans le formulaire et dans l’API avant la création du compte Auth. La confirmation email Supabase reste le mécanisme de vérification de la messagerie. Ces changements ne nécessitent pas de migration SQL.
- Pour **Mot de passe oublié ?**, ajouter aussi les URL complètes se terminant par `/api/auth/recovery/callback`, conserver le lien `{{ .ConfirmationURL }}` du modèle Reset Password et vérifier l’envoi SMTP : [guide de récupération](RECUPERATION_MOT_DE_PASSE.md). Ce parcours ne nécessite pas de migration SQL supplémentaire.
- À la première connexion validée, un profil manquant est créé et reçoit uniquement le rôle `student` s’il ne possède aucun rôle.
- Un compte `pending`, `suspended` ou `disabled` n’est pas activé automatiquement.
- Les rôles `teacher`, `department_head`, `organizer` et `admin` restent attribués par l’administration dans les tables existantes.
- Les boutons qui créaient des comptes de démonstration privilégiés ont été retirés. Ils ne correspondent pas aux comptes réels de cette base.

Les jetons Supabase Auth sont stockés dans deux cookies HttpOnly, Secure et SameSite=Strict. Le backend vérifie l’identité auprès de Supabase Auth, renouvelle la session avec le refresh token si nécessaire et vérifie les rôles en base. Il ne fait confiance ni aux rôles du formulaire, ni aux métadonnées fournies par un utilisateur, ni à un UUID envoyé dans un en-tête.

Pour attribuer un rôle à un compte de test existant, l’administrateur peut utiliser le SQL Editor après avoir choisi le bon UUID dans `profiles` :

```sql
INSERT INTO public.user_roles(user_id, role_id)
SELECT '<UUID_DU_PROFIL>'::uuid, id
FROM public.roles WHERE code = 'organizer'
ON CONFLICT DO NOTHING;
```

## 5. Correspondance des données

| Écran | Tables existantes |
| --- | --- |
| Département et responsable | `departments`, `department_heads`, `profiles` |
| Filières et semestres | `programs`, `semesters` |
| Modules | `program_modules`, `modules`, `profiles` |
| Emploi du temps | `timetables`, `timetable_sessions`, `classrooms` |
| Événements | `events`, `event_program_targets` |
| Inscriptions et participants | `event_registrations`, `profiles` |
| Identités et rôles | Supabase Auth, `profiles`, `roles`, `user_roles` |

Les événements utilisent `organizer_id`, `starts_at`, `ends_at` et `location_text`. Les horaires de l’interface suivent le fuseau `Africa/Casablanca`. Les événements peuvent cibler plusieurs filières et avoir une capacité non limitée si `capacity` est `NULL`.

Une désinscription conserve la ligne dans `event_registrations` et passe son statut à `cancelled`. Les places occupées comptent les statuts `registered` et `attended`. Une nouvelle inscription peut réactiver la ligne annulée.

Les heures de module sont `weekly_hours`, donc affichées en heures par semaine. Les séances utilisent `weekday` de 1 (lundi) à 7 (dimanche). Les séances avec `session_date` apparaissent uniquement pendant la semaine correspondante.

## 6. Diagnostic

**« Aucune filière active n’est affectée à votre compte »** : l'étudiant peut ouvrir **Mon profil**, sélectionner une filière active et enregistrer. Le serveur modifie `profiles.program_id` et `department_id` dans la ligne de ce compte, puis l'interface recharge les modules et l'EDT. Ce parcours reste utilisable si le chargement académique initial échoue. Le menu de l'EDT sélectionne une vue ; le formulaire de profil enregistre l'affectation. L'inscription et la connexion continuent de compléter une affectation étudiante vide depuis les métadonnées d'inscription valides, sans remplacer un choix déjà enregistré. Les affectations du personnel pédagogique restent gérées par l'administration. Aucun nouveau rôle, changement de mot de passe ou complément SQL n'est nécessaire.

- **HTTP 401** : clé refusée, révoquée, d’un autre projet ou mal copiée.
- **PGRST202** : fonction complémentaire absente ou cache PostgREST non actualisé.
- **PGRST205 / 42P01** : table manquante ou inaccessible.
- **HTTP 403 / 42501** : permissions insuffisantes.

Le script de compatibilité termine par :

```sql
NOTIFY pgrst, 'reload schema';
```

Pour vérifier les fonctions dans le SQL Editor :

```sql
SELECT proname FROM pg_proc
WHERE pronamespace = 'public'::regnamespace
  AND proname LIKE 'campus_existing_%';
```

Si `check:supabase` réussit mais que le serveur local retourne 503, ouvrir `http://localhost:8787/api/public` pour les informations visiteurs, ou `http://localhost:8787/api/bootstrap` après connexion pour l’espace académique. Une réponse 401 sur `/api/bootstrap` avant connexion est normale. Node charge `.env`, tandis que Wrangler peut utiliser `.dev.vars` : recopier les valeurs locales et redémarrer le serveur après une modification. Après un `git pull`, reconstruire avec `npm.cmd run build` pour actualiser `dist/server/index.js`.

Le transport lie la fonction native `fetch` à `globalThis`, comme requis par Workers, utilise `redirect: "manual"` et refuse explicitement les réponses 3xx. Un appel de `fetch` avec un autre récepteur peut provoquer une erreur `Illegal invocation` avant tout accès réseau. Le mode Fetch `"error"` est refusé par le moteur Workers avant tout accès réseau ; il peut donc faire réussir le diagnostic Node et échouer l’application sous Wrangler. Les clés ne sont jamais transférées automatiquement vers une URL de redirection.

Les erreurs techniques détaillées restent dans le diagnostic local. Les réponses publiques de l’API ne contiennent ni clé, ni corps brut des erreurs Supabase, ni SQL.

## 7. Limites des vérifications automatisées

Les tests reproduisent les tables MVP1 inspectées et exécutent les vraies fonctions complémentaires dans PostgreSQL embarqué (PGlite). Supabase Auth et le transport PostgREST sont simulés dans ces tests. La commande `check:supabase`, puis un essai avec vos vrais comptes, restent nécessaires pour valider votre projet réel.

Les comptes du personnel utilisent les rôles et affectations existants : [guide Enseignant et Organisateur](ESPACES_PERSONNELS.md). Aucune nouvelle migration SQL n’est nécessaire pour ces espaces.

## Publication d’actualités avec le schéma initial

La colonne `news_posts.category` est facultative. Le backend la détecte avant la publication et l’omet lorsque la base utilise encore le schéma initial. Le formulaire affiche alors « Vie du campus » et les actualités restent publiables sans changer les tables. Le complément `20261116000100_campus_services.sql` ajoute cette colonne pour activer les catégories Recherche, Clubs et Partenaires.

Si l’ancien formulaire renvoie « La requête Supabase a échoué », récupérer le correctif, reconstruire le Worker puis le redémarrer. L’erreur `PGRST204` concernant `news_posts.category` est corrigée par cette compatibilité ; aucune migration n’est nécessaire pour publier une actualité dans « Vie du campus ».
