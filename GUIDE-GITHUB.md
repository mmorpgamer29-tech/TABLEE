# Publier Tablée sur GitHub Pages — pas à pas

Résultat : votre appli en ligne à l'adresse `https://VOTRE-PSEUDO.github.io/NOM-DU-DEPOT/`, installable sur téléphone, sans serveur ni abonnement.

## Avant de commencer
- Un compte GitHub gratuit (https://github.com).
- Le zip `tablee-projet.zip` **dézippé** sur votre ordinateur. Ouvrez le dossier obtenu : vous devez voir directement `package.json`, `index.html`, `src`, `public`… Ce sont ces fichiers (et non le dossier qui les contient) qui doivent se retrouver à la racine du dépôt.
- Windows : Explorateur > Affichage > Afficher > **Éléments masqués** (pour voir le dossier `.github`).

## Méthode A — avec GitHub Desktop (la plus fiable)
1. Installez https://desktop.github.com et connectez votre compte.
2. **File > New repository** : nom `TABLEE` (ou autre), dossier local = le dossier dézippé (ou copiez-y les fichiers), cochez rien d'autre, **Create repository**.
3. **Publish repository** : décochez « Keep this code private » (Pages gratuit exige un dépôt public), puis **Publish**.
4. Passez à l'étape « Activer Pages » ci-dessous.

## Méthode B — par le navigateur
1. Sur GitHub : **+ > New repository**, nom `TABLEE`, **Public**, ne cochez aucune option d'initialisation, **Create repository**.
2. Cliquez sur **uploading an existing file**.
3. Dans l'Explorateur, ouvrez le dossier dézippé, faites **Ctrl+A** pour tout sélectionner et glissez-déposez dans la page GitHub (patientez jusqu'à la fin du chargement).
4. **Commit changes** (en bas, branche `main`).
5. **Vérifiez** que le dépôt montre bien à la racine : `.github`, `public`, `src`, `tools`, `index.html`, `package.json`… Si `.github` est absent (fréquent avec le glisser-déposer) :
   - **Add file > Create new file**, nom : `.github/workflows/deploy.yml` (tapez les `/` : ils créent les dossiers) ;
   - collez le contenu du fichier `.github/workflows/deploy.yml` du zip, puis **Commit changes**.

## Activer Pages (étape indispensable)
1. Dans le dépôt : **Settings > Pages**.
2. **Build and deployment > Source : GitHub Actions** (et non « Deploy from a branch »).
3. Onglet **Actions** : ouvrez « Déploiement GitHub Pages » > **Run workflow** (si rien ne tourne déjà). Attendez la coche verte (1 à 2 minutes).
4. Retournez dans **Settings > Pages** : l'adresse du site s'affiche. Ouvrez-la.

## Installer sur le téléphone
- iPhone (Safari) : Partager > **Sur l'écran d'accueil**.
- Android (Chrome) : menu > **Installer l'application**.
Après la première ouverture, l'appli fonctionne sans connexion.

## Si ça ne marche pas
| Symptôme | Cause | Solution |
|---|---|---|
| Page blanche, ou le texte « Tablée » seul | Source Pages sur « Deploy from a branch » | Settings > Pages > Source : **GitHub Actions** |
| Onglet Actions vide | `.github/workflows/deploy.yml` absent ou dans un sous-dossier | Voir Méthode B, étape 5 |
| Workflow rouge | Lire l'erreur dans Actions > clic sur l'exécution | Fichiers dans un sous-dossier (`package.json` doit être à la racine) |
| 404 | Dépôt privé, ou Pages pas encore activé | Dépôt Public ; attendez 1 à 2 min après le déploiement |
| Ancienne version affichée | Cache du navigateur | Rechargez deux fois (ou Ctrl+Maj+R) |

## Alternative sans compilation
Le zip `tablee-pret-a-publier.zip` contient le site déjà construit. Envoyez son contenu à la racine d'un dépôt public, puis **Settings > Pages > Source : Deploy from a branch > `main` / `(root)`**.

## Mettre à jour plus tard
Modifiez les fichiers, faites un commit sur `main` : le site se redéploie tout seul.
