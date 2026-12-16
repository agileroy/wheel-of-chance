# Team Management Specification

## Purpose
Création, renommage, liste et corbeille des équipes. Couvre l'interface, `site/js/wheel-core.js` et les règles `teams` / `teamNames` de `database.rules.json`.

## Requirements

### Requirement: Créer une équipe
Le site SHALL permettre de créer une équipe avec un nom de 1 à 50 caractères. Les espaces en début et fin SHALL être retirés et les espaces multiples réduits à un seul. Le nom MUST être unique sans tenir compte de la casse, des accents ni des espaces en trop, y compris parmi les équipes dans la corbeille. Cette unicité MUST être appliquée aussi par les règles de sécurité du service temps réel, pas seulement par l'interface. Après la création, la roue de la nouvelle équipe SHALL s'afficher, vide.

#### Scenario: Création réussie
- **WHEN** un utilisateur crée l'équipe « Produit »
- **THEN** la roue vide de l'équipe « Produit » s'affiche, et l'équipe apparaît dans la liste des équipes de cet appareil

#### Scenario: Nom déjà utilisé
- **GIVEN** une équipe « Produit » existe
- **WHEN** un utilisateur crée l'équipe « produit  »
- **THEN** la création est refusée avec le message « Une équipe « Produit » existe déjà. »

#### Scenario: Nom identique aux accents près
- **GIVEN** une équipe « Été » existe
- **WHEN** un utilisateur crée l'équipe « ete »
- **THEN** la création est refusée avec le message « Une équipe « Été » existe déjà. »

#### Scenario: Nom réservé par une équipe de la corbeille
- **GIVEN** l'équipe « Produit » est dans la corbeille, et connue de cet appareil
- **WHEN** un utilisateur crée l'équipe « Produit »
- **THEN** la création est refusée avec le message « Une équipe « Produit » existe déjà dans la corbeille. »

#### Scenario: Nom réservé par une équipe d'un autre appareil
- **GIVEN** une équipe « Produit » existe, active ou dans la corbeille, mais n'est pas connue de cet appareil
- **WHEN** un utilisateur crée l'équipe « Produit »
- **THEN** la création est refusée avec le message « Une équipe « Produit » existe déjà. Si c'est la vôtre, retrouvez-la avec « Retrouver une équipe » ; sinon, choisissez un autre nom. », sans mentionner la corbeille

#### Scenario: Création simultanée
- **GIVEN** Julie et Marc sur deux navigateurs différents
- **WHEN** ils créent tous les deux l'équipe « Tech » au même instant
- **THEN** une seule équipe « Tech » existe, et l'autre création est refusée par la base

#### Scenario: Nom vide
- **WHEN** un utilisateur crée une équipe dont le nom ne contient que des espaces
- **THEN** la création est refusée avec le message « Le nom de l'équipe est obligatoire. »

### Requirement: Renommer une équipe
Le site SHALL permettre de renommer une équipe active, avec les mêmes règles de longueur et d'unicité qu'à la création. Changer seulement la casse SHALL être permis. Le renommage MUST conserver les membres et l'état de la roue, et SHALL libérer l'ancien nom.

#### Scenario: Renommage réussi
- **GIVEN** l'équipe « Produit », où Marc est déjà passé
- **WHEN** un utilisateur la renomme en « Produit & Design »
- **THEN** l'équipe porte le nouveau nom, Marc est toujours dans « Déjà passés », et le nom « Produit » redevient disponible

### Requirement: Lister les équipes
La page d'accueil SHALL lister les équipes actives créées, ouvertes ou retrouvées sur cet appareil, par ordre alphabétique, sans tenir compte de la casse ni des accents, avec leur nombre de personnes, et permettre d'ouvrir la roue de chacune. Les équipes des autres MUST NOT y apparaître ni être téléchargées. La liste SHALL se mettre à jour sans recharger la page quand un autre navigateur renomme ou supprime une de ces équipes. « Retrouver une équipe » SHALL ajouter à la liste l'équipe dont le nom correspond exactement (casse, accents et espaces en trop ignorés). Sans équipe, la page SHALL inviter à en ouvrir, en retrouver ou en créer une.

#### Scenario: Accès à une roue
- **WHEN** un utilisateur sélectionne l'équipe « Produit » dans la liste
- **THEN** la roue de l'équipe « Produit » s'affiche avec ses membres

### Requirement: Corbeille des équipes
Mettre une équipe à la corbeille SHALL demander une confirmation. Une équipe dans la corbeille SHALL disparaître de la liste des équipes et ne plus être accessible par sa roue, mais garder ses membres et l'état de sa roue. La corbeille SHALL lister ces équipes, des plus récemment supprimées aux plus anciennes, avec la date de suppression. Une équipe de la corbeille SHALL pouvoir être restaurée à l'identique, ou supprimée définitivement après confirmation. Les règles de sécurité MUST refuser toute modification du nom ou des membres d'une équipe dans la corbeille, et MUST refuser la suppression définitive d'une équipe qui n'est pas dans la corbeille.

#### Scenario: Mise à la corbeille
- **WHEN** un utilisateur met l'équipe « Produit » à la corbeille et confirme
- **THEN** l'équipe disparaît de la liste des équipes et apparaît dans la corbeille

#### Scenario: Restauration
- **GIVEN** l'équipe « Produit » est dans la corbeille, avec Julie déjà passée
- **WHEN** un utilisateur la restaure
- **THEN** elle réapparaît dans la liste des équipes, avec Julie toujours dans « Déjà passés »

#### Scenario: Suppression définitive
- **GIVEN** l'équipe « Produit » est dans la corbeille
- **WHEN** un utilisateur la supprime définitivement et confirme
- **THEN** l'équipe et ses membres sont effacés, et le nom « Produit » redevient disponible

#### Scenario: Lien vers une équipe dans la corbeille
- **GIVEN** l'équipe « Produit » est dans la corbeille
- **WHEN** un utilisateur ouvre le lien de sa roue
- **THEN** la page indique que l'équipe est introuvable ou dans la corbeille, avec un lien vers la liste des équipes

### Requirement: Administration
Une page d'administration (`admin.html`) SHALL lister toutes les équipes, actives et dans la corbeille, avec un filtre par nom, et permettre de les mettre à la corbeille, de les restaurer ou de les supprimer définitivement après confirmation. Elle SHALL demander une connexion Google, et seuls les comptes inscrits dans `wheelOfChance/admins` avec la valeur `true` SHALL voir les équipes. L'inscription d'un administrateur MUST se faire dans la console Firebase : l'application MUST NOT pouvoir écrire dans `admins`.

#### Scenario: Compte administrateur
- **GIVEN** un compte Google inscrit dans `wheelOfChance/admins`
- **WHEN** il se connecte sur la page d'administration
- **THEN** toutes les équipes s'affichent, y compris celles qui ne sont connues d'aucun de ses appareils

#### Scenario: Compte non inscrit
- **GIVEN** un compte Google absent de `wheelOfChance/admins`
- **WHEN** il se connecte sur la page d'administration
- **THEN** la page affiche son identifiant et la marche à suivre pour l'inscrire, sans aucune équipe
