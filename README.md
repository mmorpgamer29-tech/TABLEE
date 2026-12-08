# Tablée

Planificateur de repas 100 % gratuit : sans compte, sans publicité, sans serveur, sans API.
Les données restent sur votre appareil et l'application fonctionne hors ligne (PWA).

Stack : React, TypeScript, Vite, Tailwind CSS, Lucide Icons, Service Worker.

## Fonctionnalités
Profil alimentaire, 150 recettes locales (françaises, italiennes, asiatiques, méditerranéennes, internationales), générateur de menus (8 types, allergies strictes, budget, restes), remplacement d'un repas, historique, liste de courses par rayon (impression / PDF), prix et budget par enseigne (modifiables), garde-manger et congélateur, mode cuisine avec minuteur, favoris, recettes personnelles, export / import, sauvegarde automatique, PWA hors ligne.

## Ouvrir sans serveur
Après `npm run build`, le fichier `dist/index.html` s'ouvre par double-clic. Le mode hors ligne (service worker) nécessite http(s), donc GitHub Pages ou `npm run preview`.

## Développer
```bash
npm install
npm run dev        # serveur local
npm run build      # vérification TypeScript + build dans dist/
npm test           # tests (prix, garde-manger, sauvegarde, allergies)
```

## Publier sur GitHub Pages
Pas à pas détaillé : voir `GUIDE-GITHUB.md`. En résumé :
1. Créez un dépôt GitHub et envoyez-y le **contenu** de ce dossier à la racine (branche `main`), y compris le dossier caché `.github`.
2. **Settings > Pages > Build and deployment > Source : GitHub Actions.**
3. Onglet **Actions** : le workflow « Déploiement GitHub Pages » publie le site (tests + build inclus).

Le site est accessible à `https://<utilisateur>.github.io/<depot>/`.

## Licence
MIT, voir `LICENSE`. Aucun logo, nom ou contenu de Piatto n'est utilisé.
