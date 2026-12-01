# Schémas de la documentation MVP1

Les fichiers `.dot` sont les sources Graphviz des figures incorporées dans [la documentation technique](../../TECHNIQUE_MVP1.md). Les images `.png` sont versionnées pour permettre leur consultation sur GitHub et leur inclusion dans les rapports Word/PDF.

Après modification d'une source, régénérer son image avec Graphviz, par exemple depuis la racine du dépôt :

```sh
dot -Gdpi=180 -Tpng docs/assets/mvp1/architecture.dot -o docs/assets/mvp1/architecture.png
```

Les figures présentent les relations principales ; le dictionnaire et les règles d'autorisation du rapport précisent les champs facultatifs et les contraintes métier. Cette génération documentaire est indépendante du build de l'application.
