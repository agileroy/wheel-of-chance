# wheel-of-chance

**Roue de la chance** pour désigner, équipe par équipe, qui anime la réunion. Sans publicité.

**Site : https://agileroy.github.io/wheel-of-chance/**

## Fonctionnement

- **Plusieurs équipes**, chacune avec sa roue et son état. Pas de compte : toute personne qui a le lien peut lancer la roue et gérer les équipes.
- Les prénoms sont **uniques dans une équipe**, les noms d'équipe sont uniques, sans tenir compte des majuscules, des accents ni des espaces en trop (« Ayé » et « aye » sont des doublons). Les listes sont triées par ordre alphabétique.
- **Lancer** fait tourner la roue parmi les personnes encore en lice, avec un cliquetis de roue de foire, puis une fanfare et des confettis saluent la personne désignée. Le bouton haut-parleur coupe le son (choix mémorisé dans le navigateur). Ensuite :
  - **Retirer de la roue** : la personne passe dans « Déjà passés » jusqu'à la fin du tour ;
  - **Garder dans la roue** : rien ne change (la personne est absente, on relance). Fermer la fenêtre revient à garder.
- Une icône sur chaque prénom en lice le passe directement dans « Déjà passés », par exemple pour une personne en congés. Elle revient dans la roue au tour suivant.
- **Rétablir** remet dans la roue une personne retirée par erreur.
- Quand tout le monde est passé, la roue **repart automatiquement** pour un tour complet. **Recommencer le tour** le fait à la main.
- Les équipes supprimées passent par une **corbeille** : restauration à l'identique, ou suppression définitive.
- Les listes se mettent à jour **en direct** dans tous les navigateurs ouverts.

## Réseau d'entreprise

Le VPN de l'entreprise (proxy Zscaler) bloque GitHub Pages et Firebase : utiliser la roue hors VPN, par exemple depuis un téléphone.

## Tuto vidéo

Un tuto vidéo de 1 min 05, avec sous-titres, est intégré à l'accueil (`site/video/`) : créer l'équipe, lancer la roue, retirer ou garder, passer un tour.

## Architecture

Site statique (HTML/CSS/JavaScript, sans build) publié sur GitHub Pages ; l'état partagé des équipes est dans Firebase Realtime Database (connexion anonyme), sous la branche `wheelOfChance`.

- `site/js/wheel-core.js` : logique métier pure (noms, tirage, écritures), testée avec Node.js ;
- `site/js/wheel-store.js` : seul module qui parle à Firebase ;
- `site/js/ui.js` : interface ; `site/js/app.js` : point d'entrée ; `site/admin.html`, `site/js/admin-app.js` et `site/js/admin.js` : administration ; `site/js/theme.js` : thème clair ou sombre ; `site/js/confetti.js` : confettis (repris de poker-planning) ; `site/js/sound.js` : cliquetis et fanfare, générés par le navigateur ;
- `site/js/firebase-config.js` : configuration web Firebase (publique par nature) ;
- `database.rules.json` : règles de sécurité de la base, limitées à la branche `wheelOfChance`, dans le projet Firebase propre à la roue (`wheel-of-chance-vleroy`, désigné par `firebase.json` et `.firebaserc`). Elles sont publiées automatiquement à chaque push sur `main`, après les tests, par le job `rules` du workflow (Firebase CLI avec le compte de service du secret `FIREBASE_SERVICE_ACCOUNT`) ; sans ce secret, le job est sauté avec un avertissement et les règles sont à publier à la main dans la console Firebase.

## Développement

```sh
npm test                                          # tests de la logique métier et des règles
python3 -m http.server 8765 --directory site      # puis http://localhost:8765
```

Chaque push sur `main` lance les tests, publie les règles Firebase puis publie `site/` sur GitHub Pages ; un test en échec bloque les deux publications.

## Méthode

Le projet suit le développement piloté par les spécifications avec [OpenSpec](https://github.com/Fission-AI/OpenSpec) : `openspec/specs/` décrit le comportement attendu, `openspec/changes/` les changements en cours. Commandes Claude Code : `/opsx:explore`, `/opsx:propose`, `/opsx:apply`, `/opsx:archive`.

## Derniers animateurs

Quand la personne désignée est retirée de la roue (elle anime), son nom entre dans l'historique de l'équipe : les 10 derniers tirages, le plus récent d'abord, avec leur date. Une personne gardée dans la roue (absente) ou passée à la main (congés) n'y figure pas. Règles : branche `teams/$teamId/history` de `database.rules.json`.

## Vos équipes

L'accueil ne liste que les équipes **créées, ouvertes ou retrouvées sur cet appareil** (mémorisées dans le navigateur, clé `wheel-of-chance.my-teams`) : celles des autres n'y apparaissent plus, la corbeille non plus. Une équipe reste accessible par son lien ; « Retrouver une équipe » l'ajoute à la liste à partir de son nom exact (casse et accents ignorés). « Retirer » l'enlève de la liste de cet appareil sans la supprimer.

Les règles de la base appliquent la même confidentialité : une équipe ne se lit que par son identifiant (celui de son lien), et un nom réservé (`teamNames/$key`) ne se lit que par sa clé exacte. Personne ne peut lister les équipes des autres, ni les télécharger toutes. L'application ne suit en temps réel que les équipes de l'appareil et celle ouverte. L'unicité des noms se vérifie dans la réservation du nom (clé actuelle, puis ancienne clé qui gardait les accents).

Toute personne qui a le lien d'une équipe peut la mettre à la corbeille puis la supprimer définitivement.

## Administration

`admin.html` (lien « Administration » en bas de l'accueil) liste toutes les équipes, actives et à la corbeille, et permet de les mettre à la corbeille, les restaurer ou les supprimer définitivement. Elle demande une connexion Google, et seuls les comptes inscrits dans `wheelOfChance/admins` (valeur `true`) peuvent lire toute la roue : les règles le vérifient.

Mise en place, une seule fois :

1. Dans la console Firebase du projet `wheel-of-chance-vleroy`, **Authentication → Sign-in method** : activer **Google**, et vérifier que `agileroy.github.io` figure dans les **domaines autorisés** (onglet Paramètres).
2. Ouvrir `admin.html` dans un navigateur qui autorise les fenêtres pop-up pour ce site, et se connecter avec Google : la page affiche l'identifiant du compte. La connexion passe obligatoirement par une fenêtre pop-up : une redirection perdrait son résultat, le site et le domaine de connexion de Firebase étant différents.
3. Dans **Realtime Database → Données**, sous `wheelOfChance`, ajouter l'enfant `admins`, puis sous `admins` l'enfant `<identifiant>` avec la valeur `true`. Les règles n'autorisent aucune écriture dans `admins` depuis l'application.
4. Recharger `admin.html`.

## Ordre de passage

Pour un tour de parole (daily, tour de table…), **« Tirer un ordre »** range toute l'équipe dans un ordre tiré au sort, et **« Copier »** le colle en liste numérotée. L'ordre n'est affiché que sur cet écran et ne modifie pas la roue.
