# API CampusConnect

Préfixe : `/api`. JSON UTF-8 pour les écritures, sauf les uploads binaires. Authentification par cookies HttpOnly ; aucun jeton ne doit être stocké dans le frontend. Les droits sont relus en base pour chaque requête. Les identifiants métier sont des UUID.

## Accès et compte — F01

| Méthode et chemin | Contenu / résultat |
| --- | --- |
| `GET /auth/me` | `{user}` ou `{user:null}`. |
| `POST /auth/register` | `{name,email,password,program}`. `program` est le code de filière, obligatoire à l’inscription. Email universitaire au format `prenom.nom@usms.ac.ma` ; casse et espaces extérieurs normalisés, prénoms/noms composés avec tirets acceptés. Une autre adresse ou un format invalide donne `400`. Peut répondre `202` avec `requiresEmailConfirmation`. |
| `POST /auth/login` | `{email,password}`. La filière est récupérée depuis le profil ; pour un profil créé après confirmation email, elle vient des métadonnées enregistrées à l’inscription. Un champ `program` ajouté à la connexion est ignoré et ne modifie pas le profil. Les rôles sont lus dans les tables du projet. |
| `POST /auth/logout` | Révoque la session locale et efface les cookies. |
| `POST /auth/recover` | `{email}` ; réponse générique `{message}` pour ne pas révéler les comptes. Déclenche l’email Supabase et pose un cookie de preuve PKCE, valable 20 minutes. |
| `GET /auth/recovery/callback?code=…` | Callback d’email ; échange le code PKCE côté serveur puis redirige vers `/#reset-password`, ou `/?recovery=invalid#forgot-password` si le lien est invalide. |
| `GET /auth/recovery` | `{valid:boolean}` ; vérifie la preuve de récupération et l’identité Auth. Aucun jeton n’est renvoyé. |
| `POST /auth/password` | `{password,confirmation}` ; exige une preuve de récupération valide, pas une simple session de connexion. Répond `{ok,sessionsRevoked,message}` puis efface les cookies. |
| `GET /profile` | `{user,programs,canChangeProgram}` ; filières actives disponibles pour le profil, même sans affectation académique. Aucun module ou EDT d'une autre filière n'est exposé par cette liste. |
| `PUT /profile` | `{name,program}` ; l'étudiant peut choisir sa filière active et l'administrateur conserve ce droit. Les affectations du personnel pédagogique restent administrées. Retour `{ok,user}` ; aucun changement de rôle ou de compte tiers. |

La récupération utilise des cookies HttpOnly/Secure signés, avec un usage et une expiration vérifiés côté serveur. La preuve du formulaire dure au plus 10 minutes. Les écritures exigent du JSON et refusent une origine différente de celle de la requête. Les erreurs de format ou de confirmation donnent `400`, une preuve expirée `401`, la limitation d’envoi `429` et une indisponibilité du fournisseur `503`. Une méthode non prise en charge donne `405`.

Après changement du mot de passe, une déconnexion globale Supabase est demandée ; son échec est signalé sans masquer le succès du changement. Les JWT déjà émis peuvent rester valides jusqu’à expiration. Voir [la configuration et la recette de récupération](RECUPERATION_MOT_DE_PASSE.md).

Si un trigger Auth a déjà créé un profil étudiant actif sans filière, l'inscription ou la connexion complète uniquement cette affectation vide depuis le `program_id` conservé à l'inscription. Une filière existante, un département incompatible et les comptes de personnel ne sont pas réaffectés par la connexion. Le champ `program` envoyé lors de la connexion reste ignoré. Depuis le 2 décembre 2026, l'étudiant peut aussi enregistrer lui-même une filière active via `PUT /profile` : `program_id` et `department_id` sont mis à jour ensemble dans sa seule ligne. Le formulaire recharge ensuite modules, EDT, semestre et données personnelles. Un étudiant sans affectation est dirigé vers « Mon profil ». Un compte possédant aussi un rôle enseignant ou chef conserve une affectation administrée ; changer de filière ne doit pas déplacer ses droits de personnel.

## Accès visiteurs sans compte

| Méthode et chemin | Résultat public |
| --- | --- |
| `GET /public` | Identité de la FPK, départements et filières actifs, événements publiés, jusqu’à 100 actualités publiées. Aucun profil, email de compte, document ou identifiant de fichier privé n’est retourné. |
| `GET /public/news/:id` | Texte intégral, titre, catégorie et date d’une actualité publiée. Brouillons, publications futures et articles retirés : `404`. |
| `GET /public/news/:id/cover` | Image PNG/JPEG/WebP explicitement rattachée à cette actualité publiée ; aucun accès générique aux fichiers. |

Ces routes acceptent aussi `HEAD` et refusent les écritures (`405`). Elles ne lisent pas les cookies et ne renouvellent aucune session. Les réponses et images utilisent `Cache-Control: no-store`, afin de revérifier le statut de publication à chaque requête. Le bucket de stockage reste privé. La catégorie est facultative pour la compatibilité avec l’ancien schéma ; une table d’actualités absente est signalée par `newsAvailable:false` sans bloquer les autres informations publiques.

La publication est définie par le statut `published` et une date atteinte (`published_at`, ou `created_at` si aucune date de publication n’existe). Le formulaire interne indique explicitement la visibilité publique des articles et images.

## Texte mis en forme

Les chaînes `description` des événements, `body` des annonces et `content` des actualités acceptent toujours le texte brut existant. L’éditeur visuel utilise aussi un format versionné : préfixe `CCRT1` suivi d’un saut de ligne et d’un tableau JSON de nœuds. Par exemple : `[["p","Bonjour ",["strong","la classe"]],["ul",["li","Apporter un ordinateur"]]]`.

Les nœuds autorisés sont `p`, `h3`, `strong`, `em`, `u`, `ul`, `ol`, `li`, `br` et `a`. Le lien est représenté par `["a","https://exemple.ma","Texte du lien"]` ; seules les URL HTTP(S) sans identifiants et les adresses `mailto:` valides sont admises. Les attributs HTML, scripts, images intégrées et styles libres ne font pas partie du format. Le collage conserve uniquement les éléments autorisés. Les images de couverture continuent à utiliser le champ de fichier prévu.

`shared/formatted-text.mjs` assure la validation côté serveur et le rendu côté navigateur. Le rendu échappe tout texte ; le HTML brut déjà enregistré reste littéral. Les documents incorrects, trop profonds, trop volumineux et les messages sans texte suffisant donnent `400`, sans tronquer les données ni enregistrer une publication partielle. Le minimum de texte visible est de 20 caractères pour un événement ou une actualité, et de 10 pour une annonce. La limite stockée reste de 6 000 caractères, mise en forme comprise, pour les événements et annonces ; l’API des actualités conserve sa limite de 12 000, et l’éditeur des trois formulaires limite à 6 000.

L’éditeur est compilé et servi localement à `/editor.js`, avant `/app.js` ; il ne charge aucun service externe. Les colonnes et fonctions SQL existantes sont conservées. Les exports calendrier, la recherche et les sources de l’assistant utilisent une représentation en texte simple, sans exposer le format JSON.

## Lecture de l’espace — F01 à F08

`GET /bootstrap?program=<code>&semester=<UUID-ou-S9>` **exige un compte actif** et fournit les références, modules, EDT et événements du socle.

Les `programs` retournés sont limités à la filière du profil étudiant, aux affectations d’un enseignant, au département d’un chef ou au périmètre global d’un administrateur. Un code hors périmètre donne `403`. `eventPrograms` contient uniquement les codes et intitulés publics utiles au catalogue et au ciblage des événements. Un membre du personnel sans affectation académique peut utiliser son espace avec des collections académiques vides ; aucune filière arbitraire ne lui est attribuée. La filière n’est modifiable dans le profil personnel que par un administrateur.

`GET /campus` exige un compte actif. Il fournit uniquement les collections accessibles : `modules`, `announcements`, `documents`, `library`, `complaints`, `news`, `lost`, `spaces`, `resources`, `locations`, `listings`, `categories`, `transactions`, `recommendations`. Les modules comportent `writable`, les espaces `joined` et `memberCount`.

`teaching` est `null` pour un compte sans rôle pédagogique. Pour un enseignant, chef de département ou administrateur, il contient `programs`, `semesters`, `modules` et `schedule`, limités aux affectations et au périmètre autorisés. Les séances proviennent uniquement des EDT courants ; les cours d’un enseignant explicitement différent sont exclus de l’EDT personnel, et le chef voit les séances de son département.

`newsCategories` indique si la colonne facultative de catégorie existe dans `news_posts`. Cette capacité est aussi renvoyée par `/public`. Avec le schéma initial, les actualités peuvent être publiées sans cette colonne et sont classées « Vie du campus ». Le formulaire et les filtres proposent seulement cette catégorie ; une requête ancienne visant une autre catégorie reçoit `409` avant toute insertion.

`unavailable` identifie les tables absentes lors d’un déploiement incomplet. Une erreur de transport ou de permissions n’est pas convertie silencieusement en collection vide. Appliquer les migrations avant la recette complète.

## Gestion pédagogique et PDF — F02

| Méthode et chemin | Comportement |
| --- | --- |
| `GET /academic/manage` | Données de gestion du personnel, limitées à son périmètre. Aucun accès étudiant ou organisateur sans rôle pédagogique. |
| `PATCH /academic/departments/:id` | Nom, présentation, email et bureau ; chef du département concerné ou administrateur. |
| `PATCH /academic/heads/:id` | Permanences et orientations pédagogiques d’une fiche existante ; chef du département concerné ou administrateur. Ne modifie ni identité ni rôle. |
| `PATCH /academic/modules/:id` | Intitulé, présentation, objectifs et heures hebdomadaires ; responsable autorisé, chef compétent ou administrateur. La réaffectation de l’enseignant exige le chef ou l’administrateur. Un module partagé entre départements exige un administrateur pour les modifications d’un chef. |
| `PATCH /academic/sessions/:id` | Jour, horaires, salle, type, date précise facultative et note. Enseignant de la séance, responsable suppléant, chef compétent ou administrateur. Réaffectation de l’enseignant réservée au chef/administrateur. |
| `GET /academic/timetable.pdf?program=CODE&semester=UUID&week=AAAA-MM-JJ` | PDF privé de la semaine, calculé à partir de l’EDT courant. Vérifie la filière ; `404` si aucun EDT courant. |
| `GET /academic/timetable-file?program=CODE&semester=UUID` | Fichier PDF original attaché à l’EDT courant (`timetables.file_id`), si présent. Vérifie le périmètre et le type PDF, sans rendre le stockage public. |
| `GET /academic/timetable.pdf?view=teaching&program=all&semester=all&week=AAAA-MM-JJ` | PDF du planning personnel enseignant ou du département du chef. Les filtres restent limités aux affectations. |

La modification d’une séance conserve ses valeurs précédentes et une date serveur dans `timetable_sessions.notes`, avec le préfixe interne `CAMPUS_SCHEDULE_CHANGE_V1`. Le texte de note historique est conservé ; le planning étudiant reçoit `changedAt` et `changeNote` sans afficher le format interne. Aucun ajout de colonne n’est nécessaire. La mise à jour de la séance et de son indication de changement utilise une seule écriture de ligne. Le PDF est généré par le serveur avec `pdf-lib`, sans dépendance à une fenêtre d’impression ni à un fichier d’exemple. Il ne prétend pas être un document administratif signé.

## Pédagogie, ressources et fichiers — F02, F04, F06

| Méthode et chemin | Corps / droits |
| --- | --- |
| `POST /announcements` | `{module_id,title,body}`. Enseignant responsable, chef compétent ou administrateur ; cibles déduites des filières du module. |
| `POST /documents` | `{module_id,file_id,title,document_type,description}`. Mêmes droits académiques ; fichier appartenant à l’auteur. |
| `POST /library` | `{title,resource_type,authors,abstract,external_url,file_id,visibility}`. Au moins fichier ou URL HTTP(S). Audiences : `all_students`, `selected_programs` (filière du compte), `private`. |
| `POST /library/:id/view` | Vérifie l’audience, enregistre la consultation et retourne `{file_id,url}`. |
| `POST /uploads?name=<nom>` | Octets du fichier dans le corps ; `Content-Type` PDF/PNG/JPEG/WebP. Retour `{file}`. 10 Mo maximum et signature vérifiée. |
| `GET /files/:id` | Téléchargement après contrôle de propriété/audience/référence métier. `?inline=1` autorisé uniquement pour les images prises en charge. |

Types de documents : `course`, `td`, `tp`, `exam`, `handout`, `other`. Types de bibliothèque : `book`, `article`, `project_report`, `course_support`, `website`, `other`.

Un upload isolé reste privé. Il devient téléchargeable par d’autres comptes lorsqu’il est lié explicitement à un contenu qu’ils peuvent consulter.

## Réclamations — F04

| Méthode et chemin | Corps / droits |
| --- | --- |
| `POST /complaints` | `{subject,description,complaint_type,module_id?}`. Étudiant. Type `pedagogical` ou `technical`. |
| `GET /complaints/:id` | `{complaint,messages}`. Auteur, responsable désigné, chef compétent pour une réclamation pédagogique, administrateur. |
| `POST /complaints/:id/messages` | `{message}`. Compte autorisé sur la réclamation. |
| `PATCH /complaints/:id` | `{status,resolution_note}`. Personnel autorisé ; `submitted → under_review/rejected`, `under_review → resolved/rejected`. Les états terminaux ne sont pas réouverts par cette route. |

Une réclamation pédagogique avec module est affectée au responsable du module s’il s’agit d’un autre compte actif possédant un rôle pédagogique autorisé. `assigned_to` envoyé par le navigateur est ignoré. Les dossiers lisibles comportent `manageable`, calculé par le serveur : être auteur d’une réclamation ne suffit pas à pouvoir la traiter, même pour un compte multirôle.

## Événements — F03

| Méthode et chemin | Corps / droits |
| --- | --- |
| `POST /events`, `PUT /events/:id` | `{title,description,category,status,date,endDate,time,endTime,location,capacity,programs}`. Organisateur propriétaire ou administrateur. |
| `DELETE /events/:id` | Annulation logique ; inscriptions conservées. |
| `POST /events/:id/register` | Inscription étudiant ; vérifie date, filière, statut, doublon et capacité sous verrou. |
| `DELETE /events/:id/register` | Désinscription conservant la ligne d’historique. |
| `GET /events/:id/participants` | Organisateur propriétaire ou administrateur seulement. |
| `GET /events/:id/participants/stream` | Flux SSE privé ; propriétaire ou administrateur, autorisation revérifiée sur chaque instantané. |

Les dates/heures de formulaire suivent `Africa/Casablanca`. `capacity:null` signifie absence de limite. `programs:[]` ouvre l’événement à toutes les filières.

L’interface reçoit les événements SSE `participants`, `access-revoked` et `unavailable`. Le serveur recherche les changements toutes les secondes, puis ferme régulièrement le flux pour limiter les sous-requêtes Worker ; `EventSource` se reconnecte automatiquement. Il s’agit d’une détection périodique côté serveur, et non d’un abonnement à la publication Realtime de PostgreSQL. Les instantanés revérifient session, statut du compte, rôles et propriété. Le flux est fermé quand l’onglet est masqué ou la fenêtre fermée. Sans `EventSource`, un repli par lectures toutes les secondes reste disponible. Les réponses restent sans cache ; aucun secret ni jeton n’est transmis au JavaScript. Voir [les espaces du personnel](ESPACES_PERSONNELS.md).

## Communauté et services — F05, F06, F08

| Méthode et chemin | Corps / droits |
| --- | --- |
| `POST /news` | `{title,content,category,cover_file_id?}`. Enseignant, chef, organisateur ou administrateur. Catégorie `campus`, `research`, `clubs`, `partners`. |
| `POST /lost-found` | `{title,item_type,description,location_text,item_date?,contact_info,image_file_id?}`. Type `lost` ou `found`. |
| `PATCH /lost-found/:id` | `{status:"returned" ou "closed"}`. Auteur ou administrateur. |
| `POST /collaboration` | `{title,description,topic}`. Crée un projet ouvert. |
| `GET /collaboration/:id` | `{space,resources,discussions}`. Un espace ouvert est consultable par les comptes actifs ; un espace clos par ses membres/créateur/admin. |
| `POST /collaboration/:id/join` | Adhésion à un projet ouvert. |
| `POST /collaboration/:id/discussions` | `{message}`. Membre, créateur ou administrateur ; projet ouvert. |
| `POST /collaboration/:id/resources` | `{title,description,file_id?,library_resource_id?}`. Mêmes droits ; la ressource liée doit être visible à toutes les filières. |
| `PATCH /collaboration/:id` | Clôture par le créateur ou administrateur ; historique conservé. |
| `POST /locations` | `{name,location_type,building,description,map_x,map_y}`. Administrateur. Coordonnées schématiques en pourcentage de 0 à 100. |

## Marketplace — F08

| Méthode et chemin | Corps / droits |
| --- | --- |
| `POST /marketplace` | `{title,description,listing_type,item_condition,price?,category_id?,image_file_id?}`. Étudiant ou administrateur. Devise MAD ; aucun paiement. |
| `GET /marketplace/:id/images` | Images d’une offre accessible. |
| `POST /marketplace/:id/request` | Demande sur une offre disponible appartenant à un autre compte ; doublons actifs refusés. |
| `PATCH /marketplace/transactions/:id` | `{status}`. Propriétaire : accepter/refuser une demande ou terminer une demande acceptée. Demandeur : annuler sa demande active. |
| `PATCH /marketplace/:id` | `{status:"completed" ou "withdrawn"}`. Propriétaire ou administrateur ; clôture atomique et conservation des transactions. |

Types d’offres : `sale`, `loan`, `donation`, `exchange`. États du matériel : `new`, `very_good`, `good`, `acceptable`, `not_applicable`. Les transitions Marketplace utilisent des fonctions SQL qui verrouillent d’abord l’offre pour empêcher plusieurs acceptations concurrentes.

## Assistant et suggestions — F07

| Méthode et chemin | Corps / résultat |
| --- | --- |
| `GET /assistant` | Conversations du compte courant. |
| `GET /assistant/:id` | Messages et citations d’une conversation appartenant au compte. |
| `POST /assistant` | `{question,conversation_id?}` → `{conversation_id,message,mode}`. Mode `source-search` par défaut, `rag` si le service externe est configuré. |
| `POST /assistant/:messageId/feedback` | `{is_relevant:boolean}` sur une réponse de sa conversation. |
| `POST /recommendations` | Enregistre jusqu’à trois suggestions accessibles, calculées par correspondance avec les modules. |
| `POST /recommendations/:id/feedback` | `{is_relevant:boolean}` sur une recommandation du compte courant. |

Le contrat du futur service FastAPI et les limites du mode de recherche sont décrits dans [le guide d’adaptation](DESIGN_ET_FONCTIONNALITES.md#fpk-gpt-et-recommandations).

## Périmètre

Les connexions tierces, les demandes de rôles et un centre de notifications ne font pas partie des écrans exposés. Leurs anciennes routes applicatives sont retirées. Les tables et migrations historiques sont conservées pour préserver les bases déjà configurées.

## Codes HTTP

`200/201` succès ; `202` confirmation email attendue ; `400` entrée invalide ; `401` connexion requise/expirée ; `403` droits insuffisants ; `404` élément absent/inaccessible ; `409` conflit de capacité, de doublon ou de statut ; `413` taille dépassée ; `415` format refusé ; `429` limite Auth ; `502/503` service distant ou configuration indisponible.

Les erreurs publiques retournent `{error:"message"}` sans clé, SQL ni réponse brute du fournisseur. Les commandes de diagnostic fournissent les codes techniques sans afficher les secrets.
