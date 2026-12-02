# Déployer CampusConnect sur Vercel et suivre les push GitHub

Le dépôt contient l'adaptateur et la configuration nécessaires pour exécuter l'application sur Vercel avec Node.js 24. La publication sur un compte Vercel et le rattachement à GitHub nécessitent l'accès à ce compte. La présence de `vercel.json` seule ne crée ni projet ni lien public.

## Importer le dépôt une fois

1. Ouvrir [New Project sur Vercel](https://vercel.com/new), avec le compte qui hébergera le projet.
2. Relier GitHub et autoriser l'accès au dépôt **Mo-prt/CompusConnect**.
3. Importer ce dépôt existant, avec sa racine comme **Root Directory**. Le relier à son dépôt d'origine permet de suivre les futurs push de l'équipe.
4. Utiliser **Other** comme framework et Node.js **24.x**. Le fichier `vercel.json` définit déjà l'installation `npm ci`, la compilation `npm run build` et le dossier de sortie `public`.
5. Dans les variables d'environnement du projet, ajouter `SUPABASE_URL` et `SUPABASE_SECRET_KEY` pour **Production**. Ajouter des valeurs pour **Preview** uniquement si ces déploiements doivent aussi accéder à une base de recette appropriée.
6. Lancer **Deploy**. Utiliser uniquement l'URL réellement retournée par Vercel ; son nom peut différer du nom du dépôt.
7. Vérifier dans **Settings → Git** que le dépôt est connecté et que la branche de production est **main**. Les autres branches peuvent produire des aperçus.

La clé serveur reste dans la configuration Vercel. Elle n'est pas une variable publique de frontend et ne doit pas être copiée dans GitHub, `vercel.json`, une URL ou le code source.

## Mises à jour suivantes

Après connexion effective du dépôt, Vercel déclenche un déploiement lors des push GitHub. Un push sur la branche de production `main` met à jour le domaine de production après une compilation réussie. Une compilation échouée doit être corrigée avant de présenter la nouvelle version comme publiée.

Les modifications doivent être commitées puis poussées : enregistrer un fichier dans VS Code ne déclenche pas à lui seul un déploiement. Les variables d'environnement sont configurées sur Vercel ; modifier seulement `.env` sur son ordinateur ne les met pas à jour.

## Authentification Supabase sur le nouveau domaine

Après obtention du domaine Vercel définitif, vérifier dans **Supabase → Authentication → URL Configuration** le Site URL et les redirections autorisées. Ajouter notamment :

```text
https://<domaine-vercel>/api/auth/recovery/callback
```

Conserver `{{ .ConfirmationURL }}` dans le modèle Reset Password. Tester la confirmation email et la récupération avec le nouveau domaine. Ces paramètres sont administrés dans Supabase et ne sont pas modifiés par un push GitHub.

## Fonctionnement de l'adaptateur

- `api/index.mjs` expose un **Web Handler Node.js** et importe l'application compilée dans `dist/server/index.js`.
- `server/vercel.mjs` restaure le chemin public après la réécriture Vercel, préserve les paramètres, le corps JSON, les cookies et le signal d'annulation, puis transmet la requête à l'application.
- Le dossier `public` reste vide : les ressources sont servies par l'application. Le bundle serveur n'est pas publié comme un fichier statique.
- Les réponses PDF, les cookies multiples et les redirections restent des réponses HTTP natives. Le suivi SSE reste un flux, avec prise en charge de l'annulation et une durée maximale configurée de 60 secondes par invocation ; les flux de participants actuels sont courts et se reconnectent.
- Les données restent dans Supabase. Le même code conserve son entrée Worker pour l'hébergement existant.

## Vérifications

Exécuter `npm ci`, `npm test` et `npm run build` avant l'import ou la publication. Après déploiement, vérifier l'accueil, les scripts, l'API publique, le refus des routes académiques sans connexion, la connexion, le changement de filière, un PDF et la récupération du mot de passe.

Les tests locaux de l'adaptateur ne remplacent pas la vérification du déploiement Vercel réel. Aucune URL Vercel n'est considérée active tant que le fournisseur n'a pas confirmé une publication réussie.

Références officielles : [Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js), [configuration du projet](https://vercel.com/docs/project-configuration/vercel-json), [déploiements Git](https://vercel.com/docs/git), [intégration GitHub](https://vercel.com/docs/git/vercel-for-github).
