# CampusConnect — Présentation du travail réalisé et justification des choix

**Mohammed Maadani · Backend Developer · SIIA, semestre 9**

Faculté Polydisciplinaire de Khouribga · Université Sultan Moulay Slimane

**État présenté : 2 décembre 2026 · Périmètre principal : MVP1, F01–F03**

Ce support est rédigé à la première personne pour préparer une présentation au professeur. Il explique les interfaces et les mécanismes présents dans le projet. Les validations manuelles restant à faire avec l'équipe sont distinguées des tests automatisés. Il complète la documentation technique, sans la remplacer.

## 1. Mon paragraphe de présentation orale

« Dans le projet CampusConnect, mon travail de développeur backend a consisté à mettre en place le socle technique du portail académique de la FPK et à le relier à la base Supabase existante. Pour le MVP1, j'ai développé l'authentification, la gestion des profils et des droits, l'accès aux informations du département, aux modules et à l'emploi du temps, ainsi que le cycle de gestion des événements et des inscriptions. Les interfaces comprennent un accueil public, les formulaires de compte, les espaces étudiant, enseignant et organisateur, et le téléchargement de l'emploi du temps en PDF. J'ai aussi ajouté la récupération du mot de passe par email. L'application utilise HTML, CSS et JavaScript pour l'interface, un Cloudflare Worker pour l'API et Supabase pour l'identité et les données. J'ai porté une attention particulière au contrôle des filières, à la protection des sessions et à la cohérence des places disponibles. »

Ce paragraphe dure environ une minute à une minute trente selon le débit. Pour la suite, je peux ouvrir les interfaces dans l'ordre des chapitres et expliquer chaque parcours avec un exemple.

## 2. Comment l'ensemble du projet fonctionne

### 2.1 Les trois parties de l'application

**Le frontend** est la partie visible : pages, menus, formulaires, filtres et messages. Je l'ai réalisé en HTML, CSS et JavaScript natif. Il appelle des routes `/api` du même site pour demander les données ou enregistrer une action.

**Le backend** est un Worker JavaScript : il reçoit la requête, vérifie l'identité et les permissions, valide les champs et contacte les services de données. Son rôle est de prendre les décisions que le navigateur ne doit pas pouvoir imposer seul.

**Supabase** fournit l'authentification, la base PostgreSQL et le stockage privé. Le projet réutilise le schéma relationnel existant : profils, rôles, filières, modules, emplois du temps, événements et inscriptions.

![Architecture générale effectivement utilisée dans CampusConnect.](assets/mvp1/architecture.png)

### 2.2 Exemple d'une requête

Lorsque l'étudiant ouvre son emploi du temps, le navigateur demande les données au Worker. Celui-ci valide sa session, retrouve sa filière dans son profil, contrôle la sélection demandée et lit l'EDT courant dans Supabase. Il renvoie seulement les données autorisées. Le navigateur construit ensuite l'affichage.

**Justification :** si le navigateur choisissait seul les données accessibles, un utilisateur pourrait modifier une URL ou une requête pour demander une autre filière. Le contrôle serveur reste donc obligatoire, même quand les boutons de l'interface sont correctement masqués.

### 2.3 Ce qui correspond au MVP1

| Bloc | Ce que j'ai réalisé pour ce périmètre |
| --- | --- |
| F01 · Comptes et profils | Inscription étudiante, connexion, confirmation selon la configuration Auth, sessions, rôles, périmètre de filière et récupération du mot de passe. |
| F02 · Département et pédagogie | Responsable, coordonnées, modules, affectations, EDT courant, édition autorisée des fiches et séances, indication des changements et PDF. |
| F03 · Événements | Catalogue filtrable, détails, création et modification, annulation, ciblage de filières, inscriptions, capacité et participants. |

Les actualités publiques complètent l'accueil. Les annonces pédagogiques, documents, réclamations, bibliothèque et services communautaires relèvent du MVP2. L'assistant et les services avancés relèvent du MVP3. Je peux montrer leurs écrans existants en précisant cette séparation ; je ne les présente pas comme des critères obligatoires du MVP1. Le service IA externe n'est pas encore prêt.

## 3. Les interfaces fournies et leur intérêt

| Interface | Ce que l'utilisateur peut faire et pourquoi |
| --- | --- |
| Accueil public | Découvrir la FPK, consulter les dernières actualités avec leurs photos et les événements publiés. Un visiteur extérieur accède aux informations publiques sans compte ; les données académiques personnelles restent protégées. |
| Création de compte | Saisir son nom, son email universitaire, son mot de passe, sa confirmation dans l'interface et sa filière. La filière est demandée ici pour personnaliser le portail dès l'activation. |
| Connexion | Saisir l'email et le mot de passe. La filière est relue dans le profil, ce qui évite de la redemander et empêche de changer d'affectation en se connectant. |
| Mot de passe oublié et réinitialisation | Demander un lien par email puis définir un nouveau mot de passe avec confirmation. Le parcours exige une preuve temporaire ; connaître l'adresse email ne suffit pas. |
| Choix de l'espace | Ouvrir l'espace étudiant, enseignant ou organisateur déjà autorisé. Ce choix facilite la navigation d'un compte ayant plusieurs rôles, sans lui attribuer de nouveau droit. |
| Tableau de bord étudiant | Retrouver les informations et raccourcis de son espace : planning, modules et événements. L'objectif est de réduire les recherches entre plusieurs pages. |
| Mon département | Consulter la présentation, le responsable, les coordonnées, les permanences et les orientations disponibles. Ces données viennent du référentiel de la faculté. |
| Modules | Consulter les modules de la filière et du semestre, leurs objectifs, volumes horaires et responsables. Les liens en base assurent la cohérence des affectations. |
| Emploi du temps | Parcourir les semaines, consulter les horaires et salles, repérer les changements et télécharger le PDF de la sélection. |
| Espace enseignant et gestion pédagogique | Consulter ses affectations puis modifier les modules et séances autorisés. Le chef de département dispose de fonctions adaptées à son périmètre. |
| Catalogue et détail d'un événement | Filtrer par catégorie, date et filière ; consulter la description, le lieu, les horaires, l'organisateur et les places. |
| Mes inscriptions | Retrouver les événements auxquels l'étudiant participe et se désinscrire lorsque les règles le permettent. |
| Espace organisateur | Créer, modifier, publier ou annuler ses événements ; consulter les participants et leurs changements. |
| Profil | Consulter son identité et modifier son nom. L'affectation de filière et les rôles sont protégés contre une modification libre par l'étudiant. |

Le thème sombre et le thème clair partagent les mêmes fonctions. Le choix est conservé dans le navigateur et appliqué dès le chargement. Cette préférence d'affichage peut être stockée localement ; les jetons de connexion, eux, restent dans des cookies protégés. Les pages sont prévues pour s'adapter aux écrans mobiles et aux ordinateurs, avec une recette visuelle à effectuer sur les appareils de l'équipe.

## 4. Comment j'ai réalisé les comptes et les droits

### 4.1 L'inscription étudiante

L'interface vérifie les champs et la confirmation du mot de passe pour aider l'utilisateur immédiatement. Le serveur refait les contrôles utiles, car une requête peut être envoyée sans passer par cette interface.

L'email est normalisé puis contrôlé au format `prenom.nom@usms.ac.ma`. Les noms composés avec tirets sont acceptés. Le nom est obligatoire et la filière doit exister parmi les choix actifs. Le mot de passe doit contenir de 8 à 128 caractères, sous réserve des exigences supplémentaires du projet Supabase.

Supabase Auth crée l'identité. Lorsque la confirmation email est activée, l'utilisateur reçoit la consigne de confirmer son adresse avant de se connecter. Le profil utilise le même identifiant que l'identité Auth et référence la filière par son UUID.

**Justification :** le format d'email limite les inscriptions au modèle attendu par l'établissement, mais il ne prouve pas à lui seul que l'utilisateur possède cette adresse. La confirmation email répond à cette seconde question. Le rôle créé par l'inscription publique reste étudiant ; le navigateur ne peut pas demander un rôle enseignant ou organisateur.

### 4.2 La connexion et la session

Le serveur transmet les identifiants à Supabase Auth, puis relit le profil, l'état du compte et les rôles. Il refuse un compte suspendu, désactivé ou non configuré pour l'accès demandé. La filière n'est pas acceptée comme un moyen de remplacer l'affectation du profil.

Les jetons sont placés dans des cookies **HttpOnly**, **Secure** et **SameSite=Strict**. HttpOnly empêche le JavaScript de lire directement leur contenu ; Secure réserve leur transmission aux connexions sécurisées dans les conditions du navigateur ; SameSite limite leur envoi depuis un autre site. Le Worker peut renouveler la session à l'aide du jeton de renouvellement.

**Justification :** conserver les jetons dans `localStorage` les exposerait directement à tout JavaScript exécuté dans la page. Les cookies réduisent ce risque, sans supprimer la nécessité de prévenir les injections de script et de contrôler les écritures côté serveur.

### 4.3 Les comptes du personnel

Un compte enseignant ou organisateur est préparé dans Supabase Auth et relié à `profiles`, puis à `user_roles`. L'email institutionnel de type `initiale.nom@usms.ma` ne donne pas de privilège automatiquement.

Pour un enseignant, les responsables de modules et les enseignants de séances sont affectés par leurs identifiants. Pour un chef, le département et la fiche de responsable doivent être renseignés. Les données sont ensuite relues par l'application. Un enseignant sans affectation peut avoir un espace vide ; je ne lui attribue pas un module arbitrairement.

**Justification :** l'administration de l'établissement maîtrise les responsabilités. Le menu de choix d'espace ne fait que présenter les permissions déjà existantes. Un organisateur ne reçoit pas de droit pédagogique simplement parce qu'il gère des événements.

## 5. Exemple détaillé : « Mot de passe oublié »

### 5.1 Ce que voit l'utilisateur

Depuis la connexion, l'utilisateur clique sur **Mot de passe oublié ?**, saisit son email et reçoit un message indiquant qu'un lien sera envoyé si un compte correspond. Il ouvre le dernier email dans le même navigateur, définit deux fois son nouveau mot de passe, puis revient à la connexion.

Ce parcours ne permet pas de consulter l'ancien mot de passe. Supabase Auth gère sa vérification et son stockage protégé ; l'application demande un remplacement après validation de la preuve de récupération.

![Parcours de récupération : demande, email, preuve temporaire et changement du mot de passe.](assets/mvp1/mot-de-passe-oublie.png)

### 5.2 Étapes techniques et justifications

**1. Recevoir la demande.** Le formulaire appelle `POST /api/auth/recover` avec l'email. Le serveur vérifie le format, le type JSON et l'origine de la requête lorsqu'elle est fournie. La validation serveur protège aussi le parcours contre des appels directs mal formés.

**2. Préparer une preuve PKCE.** Le Worker génère une valeur aléatoire, appelée vérificateur. Il en calcule une empreinte SHA-256 et transmet cette empreinte à Supabase. Le vérificateur reste dans une preuve signée, placée dans un cookie HttpOnly et Secure, valable vingt minutes. L'empreinte permet de relier le retour d'email à la demande sans envoyer d'avance le vérificateur au fournisseur.

**3. Demander l'email.** Le Worker appelle Supabase Auth avec l'adresse et l'URL de retour `/api/auth/recovery/callback`. Supabase gère le lien de récupération et l'envoi selon sa configuration. L'application ne doit pas annoncer que l'email a effectivement été livré à partir du seul succès de la requête.

**4. Afficher un accusé générique.** Le message ne révèle pas si le compte existe. Par exemple : « Si un compte correspond à cette adresse, un lien de réinitialisation vous sera envoyé. » Cette formulation évite qu'un visiteur puisse dresser une liste de comptes en essayant des adresses.

**5. Vérifier le retour du lien.** Le fournisseur revient au callback avec un code. Le Worker retrouve la preuve initiale, vérifie sa signature, son usage et son expiration, puis échange le code avec le vérificateur PKCE. Posséder un code isolé ne suffit donc pas à terminer ce parcours. Le cookie initial utilise `SameSite=Lax` pour permettre le retour depuis le lien de la messagerie.

**6. Créer une autorisation limitée au changement.** Après validation, le serveur place une nouvelle preuve signée dans un cookie HttpOnly, Secure et SameSite=Strict. Elle contient l'identité concernée, le jeton nécessaire et une expiration d'au plus dix minutes. Le navigateur est redirigé vers `#reset-password`. Ce retour ne crée pas une session normale CampusConnect et n'attribue aucun rôle.

**7. Vérifier la preuve avant et pendant l'enregistrement.** `GET /api/auth/recovery` indique si le formulaire est encore utilisable. `POST /api/auth/password` vérifie à nouveau la preuve et l'identité Auth avant d'accepter la modification. Cela évite qu'une simple session de connexion remplace l'autorisation spéciale de récupération.

**8. Contrôler le nouveau mot de passe.** Le serveur exige de 8 à 128 caractères et une confirmation identique. Supabase peut aussi refuser un mot de passe trop faible ou identique au précédent. Les contrôles du formulaire améliorent l'expérience ; les contrôles serveur et fournisseur font autorité.

**9. Modifier le mot de passe.** Le Worker demande la modification à Supabase Auth avec le jeton de récupération valide. Il ne modifie ni le rôle, ni la filière, ni les modules du profil. La récupération prouve le droit de changer le secret de connexion, pas celui d'obtenir un privilège.

**10. Fermer le parcours.** Les cookies locaux sont supprimés et une déconnexion globale Supabase est demandée. Si cette dernière échoue, le message distingue le changement réussi de la fermeture non confirmée des autres sessions. Les JWT déjà émis peuvent rester valides jusqu'à expiration : je ne présente donc pas cette action comme une invalidation instantanée garantie de tous les jetons.

Les preuves sont **signées**, et non chiffrées par ce mécanisme. La signature empêche de modifier leur contenu sans être détecté. HttpOnly protège leur lecture par le JavaScript de la page ; la confidentialité du transport repose sur HTTPS. Cette distinction est importante pour expliquer précisément la protection choisie.

### 5.3 Cas d'erreur et configuration à vérifier

| Situation | Comportement et raison |
| --- | --- |
| Email invalide | Refus de la saisie ; l'interface propose de corriger le format. |
| Adresse inconnue | Même accusé que pour une adresse connue ; pas de révélation de compte. |
| Lien expiré ou preuve absente | Retour vers la demande d'un nouveau lien ; aucune modification acceptée. |
| Changement de navigateur ou d'adresse locale | La preuve initiale peut manquer ; recommencer dans le navigateur et sur le domaine utilisés au départ. |
| Deux mots de passe différents | Refus avant l'enregistrement ; confirmation destinée à limiter les erreurs de saisie. |
| Trop de demandes | Message de temporisation, notamment lors d'un refus 429 du fournisseur. |
| Service Auth indisponible | Message temporaire ; aucune réussite fictive de changement de mot de passe. |

Dans Supabase, il faut autoriser les URL de retour locales et de production, conserver `{{ .ConfirmationURL }}` dans le modèle Reset Password et vérifier l'envoi SMTP. Un `git pull` ne change pas ces réglages distants. L'essai avec une vraie messagerie reste nécessaire : les tests automatisés utilisent un fournisseur Auth simulé.

## 6. Comment j'ai réalisé le département, les modules et l'EDT

### 6.1 Un référentiel relié, plutôt que des données recopiées

Les tables `departments`, `department_heads`, `programs`, `modules` et `program_modules` portent les relations académiques. L'emploi du temps est organisé avec `semesters`, `timetables`, `timetable_sessions` et `classrooms`.

**Justification :** un module peut concerner plusieurs filières et un enseignant peut intervenir dans plusieurs plannings. Les relations permettent de retrouver ces affectations sans créer plusieurs versions contradictoires d'une même fiche.

Le libellé de la filière **3IA — Ingénierie informatique et intelligence artificielle** a été corrigé directement en base. Son UUID a été conservé, ainsi que ses sept modules et son emploi du temps associés. Cette correction illustre l'intérêt de relier les données par un identifiant stable et d'afficher le nom depuis le référentiel.

### 6.2 Contrôler la consultation et les modifications

Un étudiant accède à sa filière. Un enseignant retrouve ses périmètres autorisés à partir de son profil et de ses affectations. Le chef intervient dans son département ; l'administrateur conserve les droits globaux prévus. Ces règles s'appliquent aussi aux appels directs de l'API et aux PDF.

La gestion pédagogique permet de modifier les fiches et séances existantes autorisées : intitulé et objectifs du module, heures hebdomadaires, jour, horaires, salle, type de séance et note. La réaffectation d'un enseignant exige le chef compétent ou l'administrateur. Une date de séance doit correspondre au jour choisi et sa fin doit suivre son début.

**Justification :** l'enseignant doit pouvoir corriger ses informations utiles sans obtenir la possibilité de réaffecter librement ses collègues. Les filières, semestres et EDT initiaux restent une opération de préparation du référentiel ; la version livrée ne fournit pas un assistant complet de création de toutes ces données.

### 6.3 Signaler les changements et produire le PDF

Lors d'un changement de salle, d'horaire ou d'affectation, le serveur conserve une date et le dernier état précédent dans les notes de la séance. Le frontend affiche une indication compréhensible. Il s'agit d'un suivi du dernier changement, et non d'un journal complet de toutes les modifications.

Le téléchargement appelle un PDF généré côté serveur avec `pdf-lib`, à partir de la semaine choisie et de l'EDT courant. La vérification de filière précède la génération. Un fichier original attaché à l'EDT peut aussi être récupéré s'il existe dans le stockage privé.

**Justification :** le PDF généré représente les données consultées, sans dépendre des options d'impression du navigateur. Un ancien fichier joint peut être différent après une modification du planning ; il doit être republié lorsqu'une nouvelle version officielle est nécessaire.

## 7. Comment j'ai réalisé les événements et les inscriptions

### 7.1 Une saisie simple, avec validation serveur

Le formulaire principal présente le titre, la date, les horaires, le lieu et la description. Les options avancées contiennent la catégorie, la capacité, le statut, la date de fin et les filières cibles. Le titre est limité à 160 caractères, le lieu à 160 et la description exige au moins vingt caractères visibles. La capacité est facultative, sinon elle doit être un entier de 1 à 10 000.

Le serveur exige un début futur et une fin postérieure au début. Il vérifie les codes de filière et les valeurs autorisées. Les dates sont interprétées selon **Africa/Casablanca**, avec le décalage propre à la date, y compris les changements liés au Ramadan.

**Justification :** les champs principaux rendent la création plus rapide, tandis que les options gardent les possibilités de ciblage. La vérification serveur empêche de contourner les règles par une requête manuelle. Un décalage UTC+1 fixé pour toute l'année donnerait des horaires incorrects à certaines dates.

### 7.2 Conserver la mise en forme sans accepter du HTML libre

L'éditeur fournit gras, italique, souligné, titres, listes et liens. Le contenu est enregistré dans un format structuré versionné. Le rendu accepte seulement les éléments prévus, échappe le texte et valide les liens ; les textes simples existants restent compatibles.

**Justification :** l'organisateur dispose d'une description lisible et structurée sans pouvoir insérer librement un script ou une page HTML arbitraire. La même base technique sert aussi aux formulaires de publication des extensions.

### 7.3 Protéger la dernière place disponible

L'inscription appelle une fonction SQL, qui verrouille l'événement, vérifie le compte, le rôle étudiant, la filière, la publication et la date, puis contrôle les places avant d'écrire. Le comptage et l'enregistrement appartiennent à la même transaction PostgreSQL.

**Exemple :** s'il reste une place et que deux étudiants cliquent presque simultanément, leurs demandes sont coordonnées par le verrou. Une simple lecture du compteur suivie d'une écriture séparée pourrait dépasser la capacité.

L'unicité du couple événement/étudiant empêche les doublons. La désinscription est autorisée avant le début et conserve la ligne avec le statut annulé ; une réinscription réutilise cette ligne. L'annulation de l'événement conserve elle aussi l'historique. Une baisse de capacité en dessous du nombre d'inscrits actifs est refusée.

### 7.4 Suivre les participants sans rendre leur liste publique

L'organisateur propriétaire et l'administrateur peuvent voir les participants. Le navigateur reçoit un flux SSE ; le serveur recherche les changements chaque seconde et transmet la liste lorsqu'elle varie. Les flux se reconnectent, sont suspendus quand l'onglet est masqué et s'arrêtent lors d'un refus d'accès.

**Justification :** ce besoin est principalement un envoi du serveur vers le navigateur, adapté à SSE. WebSocket aurait un intérêt pour un dialogue continu dans les deux sens. La solution actuelle est quasi immédiate selon le réseau et les temps de réponse ; elle n'utilise pas Supabase Realtime et ne garantit pas une latence nulle.

## 8. Pourquoi j'ai choisi ces technologies

La fiche de mission proposait notamment Laravel, MySQL et Sanctum. Je présente clairement l'architecture finalement réalisée : JavaScript, Worker et Supabase. Les autres technologies auraient pu répondre au besoin ; le choix actuel privilégie la continuité avec la base existante et la réalisation du MVP1.

| Choix et alternatives | Justification et contrepartie |
| --- | --- |
| HTML/CSS/JavaScript natif · React ou Vue | Suffisant pour développer les écrans sans ajouter un framework et ses conventions. Avec davantage de composants partagés et d'états complexes, React ou Vue faciliterait la structuration de l'interface. |
| Worker JavaScript · Express/Node ou Laravel | Traite les requêtes HTTP et sert le site sans administrer un serveur classique. Le même langage facilite les échanges frontend/backend. Les traitements longs et certaines dépendances nécessiteraient une autre organisation. |
| Supabase · Firebase ou services développés sur mesure | Réunit identité, PostgreSQL et stockage, et permet de réutiliser la base du campus. La contrepartie est une dépendance aux interfaces, limites et conditions de ce fournisseur. |
| PostgreSQL · MySQL ou base documentaire | Les relations et transactions correspondent au référentiel et aux inscriptions. MySQL pourrait aussi assurer ces fonctions ; PostgreSQL est disponible dans l'infrastructure choisie. Une base documentaire demanderait une autre modélisation des relations. |
| Supabase Auth · Sanctum ou authentification personnalisée | Évite de développer soi-même le stockage et la vérification des mots de passe. Les rôles, l'état du profil et les règles métier restent à contrôler dans notre backend. |
| PostgREST et fonctions SQL · ORM ou connexion SQL directe | Le Worker utilise HTTPS pour accéder aux tables ; les opérations atomiques restent dans PostgreSQL. Il faut documenter la répartition des règles entre JavaScript et SQL. |
| SSE · WebSocket ou Realtime | Adapté au suivi des participants du serveur vers le navigateur. Les lectures périodiques ont un coût à surveiller avant une utilisation à grande échelle. |
| pdf-lib · impression navigateur ou Puppeteer | Produit un téléchargement PDF réel sans lancer un navigateur côté serveur. Les mises en page complexes demandent davantage de composition manuelle. |
| esbuild · Webpack ou Vite | Compile rapidement le Worker avec une configuration réduite. Vite serait un choix possible pour une interface organisée autour d'un framework. Aucun gain chiffré de performance n'est revendiqué ici. |
| Node Test Runner et PGlite · SQLite ou tests seulement manuels | Permettent de vérifier le JavaScript et d'exécuter les fonctions SQL sur un moteur PostgreSQL local. Les simulations ne remplacent pas les essais sur le service réel. |

La sécurité ne découle pas seulement du nom des technologies. La clé serveur reste dans les secrets de l'hébergement et dans les fichiers locaux exclus de Git. Comme cette clé possède des privilèges élevés, les contrôles de notre API sont indispensables. Les contenus publics excluent les listes d'étudiants et les fichiers privés.

## 9. Comment je vérifie et je livre le travail

### 9.1 Tests, compilation et publication

Le dépôt de référence comporte 106 tests au total, dont certains portent sur les extensions. Les tests du MVP1 contrôlent notamment les filières, rôles, transactions, affectations, PDF, preuves de récupération et flux de participants. La chaîne GitHub Actions exécute installation, tests et compilation sur Windows et Ubuntu.

Les échanges Auth/PostgREST et plusieurs comportements d'interface sont simulés dans les tests. PGlite exécute réellement les fonctions SQL sur un schéma de test. Je distingue donc ces résultats d'un essai complet avec un navigateur, la messagerie et la base de production.

La compilation produit `dist/server/index.js`. Le code contient une correction spécifique au chargement des sources sous Windows pour éviter les erreurs d'import observées. Le site public exécute le Worker compilé ; les variables Supabase sont configurées comme secrets. Un push GitHub enregistre le code, mais ne publie pas automatiquement une nouvelle version du site.

### 9.2 Ordre conseillé pour ma démonstration

1. Ouvrir l'accueil sans connexion et montrer la séparation entre public et privé.
2. Montrer l'inscription et la connexion sans champ filière dans cette dernière.
3. Ouvrir le département, un module, une semaine d'EDT et son PDF.
4. Avec un compte affecté, montrer une modification pédagogique autorisée et son indication de changement.
5. Avec l'organisateur, créer un événement futur et expliquer les options avancées.
6. Avec un compte étudiant de recette, s'inscrire puis se désinscrire ; observer les participants côté organisateur.
7. Expliquer la récupération avec le schéma, puis la tester avec une vraie adresse préparée et le même navigateur si la messagerie est configurée.

### 9.3 Ce que je dois encore valider avec l'équipe

La recette doit couvrir les profils réels, les refus d'accès, la dernière place en concurrence, l'acheminement des emails, les retours autorisés Supabase et les écrans mobiles. Les sauvegardes, quotas et journaux d'hébergement doivent être organisés pour un usage durable. Je ne présente pas les tests actuels comme un audit de sécurité, une certification d'accessibilité ou une garantie de charge.

Pour préparer une question du professeur, je peux expliquer une règle, montrer l'interface correspondante, puis pointer le contrôle serveur et le test associé. Cette démarche relie la réalisation visible à sa justification technique.

## 10. Réponses courtes et références pour la soutenance

| Question possible | Réponse que je peux donner |
| --- | --- |
| Pourquoi ne pas demander la filière à chaque connexion ? | Elle appartient au profil enregistré. La relire simplifie le formulaire et empêche de changer d'affectation à la connexion. |
| Comment éviter qu'un étudiant devienne organisateur ? | L'inscription publique crée un étudiant. Les permissions viennent de `user_roles`, administré séparément ; les choix du navigateur ne les modifient pas. |
| Peut-on retrouver l'ancien mot de passe ? | Le parcours remplace le mot de passe après une preuve de récupération validée par Auth ; il n'affiche pas l'ancien secret. |
| Pourquoi un code d'email ne suffit-il pas dans ce parcours ? | PKCE exige aussi le vérificateur lié à la demande initiale. Le retour est ensuite limité à une autorisation temporaire de réinitialisation. |
| Pourquoi ne pas vérifier les places seulement dans le frontend ? | Deux navigateurs peuvent agir en même temps. Le verrou et la transaction SQL coordonnent les demandes sur l'événement. |
| Le suivi est-il instantané ? | Le serveur recherche les changements chaque seconde et les pousse par SSE ; le délai réel dépend du réseau et des services. |
| Avez-vous utilisé React et Laravel ? | La version présentée utilise du JavaScript natif et un Worker avec Supabase. React et Laravel sont des alternatives possibles, pas des dépendances de cette réalisation. |
| Tout le projet est-il déjà validé ? | Les tests automatisés apportent des preuves sur leur périmètre. La recette des comptes, emails et parcours réels reste à consigner avec l'équipe et l'encadrant. |

Sources de référence : cahier des charges CampusConnect FPK, sections 6, 8.1 et 9 ; fiche de mission backend ; `docs/TECHNIQUE_MVP1.md`, `docs/API.md`, `docs/RECUPERATION_MOT_DE_PASSE.md` et `docs/ESPACES_PERSONNELS.md`.

Points de code pour les questions : `worker/api.mjs` pour les validations et événements ; `worker/auth.mjs` et `worker/recovery.mjs` pour les comptes ; `worker/academic.mjs` pour les droits pédagogiques ; `worker/participants.mjs` pour SSE ; `worker/storage/supabase.mjs` pour les échanges ; `supabase/migrations/20261111000100_existing_schema.sql` pour les fonctions transactionnelles.

Dépôt : <https://github.com/Mo-prt/CompusConnect>

Site public : <https://campusconnect-fpk-mvp1-2026.beigeraspberry3.chatgpt.site>
