# Blinko Self-Host — extension Firefox

[![Release](https://img.shields.io/github/v/release/domotiqa/blinko-extension-firefox?display_name=tag)](https://github.com/domotiqa/blinko-extension-firefox/releases)
[![Download](https://img.shields.io/badge/Download-.xpi%20signed-success?logo=firefoxbrowser&logoColor=white)](https://github.com/domotiqa/blinko-extension-firefox/releases/latest/download/blinko-selfhost-firefox-signed.xpi)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Extension Firefox minimaliste pour envoyer du contenu vers une instance **Blinko auto-hébergée**.

Version 0.6.0 — sélection de texte **et d'images** → édition → Blinko.

> 🙏 **Inspiré par** l'extension Chrome [**Blinko-Extention**](https://github.com/BryceWG/Blinko-Extention) de [BryceWG](https://github.com/BryceWG). Ce projet Firefox est une **réimplémentation indépendante**, réalisée à partir de zéro.
>
> L'ancien projet « Chrome » complet (résumé IA, popup, floating ball, Jina Reader…) est conservé **en local** dans le dossier `exemple/` (non versionné) et servira de base pour la suite.

## ⬇️ Télécharger & installer (utilisateurs)

1. Télécharger le dernier **`.xpi` signé** — lien **toujours à jour** :
   **[⬇️ blinko-selfhost-firefox-signed.xpi](https://github.com/domotiqa/blinko-extension-firefox/releases/latest/download/blinko-selfhost-firefox-signed.xpi)**
   — page des versions : **[Releases](https://github.com/domotiqa/blinko-extension-firefox/releases)** · versions figées dans [`release/`](release/).
2. Dans Firefox : `about:addons` → ⚙️ → **Installer depuis un fichier…** → sélectionner le `.xpi`.
3. Accepter la demande de permissions, puis configurer l'extension (voir plus bas).

> ✅ Le `.xpi` est **signé par Mozilla** (canal *unlisted*) : il s'installe **de façon permanente** (il ne disparaît pas au redémarrage).
> ⚠️ Nécessite **Firefox 142+**. **Pas de mise à jour automatique** : pour une nouvelle version, retélécharger le nouveau `.xpi` depuis la page [Releases](https://github.com/domotiqa/blinko-extension-firefox/releases).

📜 Historique des versions : [`CHANGELOG.md`](CHANGELOG.md) · [toutes les Releases](https://github.com/domotiqa/blinko-extension-firefox/releases)

## Fonctionnalités

- 🖱️ Clic droit sur une sélection → **Envoyer à Blinko…** (ouvre un éditeur) ou **Envoi rapide**.
- 🪟 Éditeur (fenêtre ou popup de l'icône) : titre prérempli avec le titre de la page, contenu prérempli avec la sélection, tags modifiables via des puces cliquables.
- 🖼️ Les **images de la sélection** sont ajoutées **automatiquement** au corps de la note (upload vers Blinko, repli sur l'URL d'origine si l'upload échoue) — sans réglage.
- 🔔 Notification de réussite ou d'échec (envoi rapide).
- ⚙️ Page d'options : URL Blinko, clé d'authentification, tag par défaut, tags rapides, lien source.
- 🔌 Test de connexion depuis les options.

## Installation (mode développeur)

> Nécessite **Firefox 142** ou plus récent.

1. Ouvrir `about:debugging#/runtime/this-firefox`.
2. Cliquer sur **Charger un module temporaire…**.
3. Sélectionner le fichier `manifest.json` de ce dossier.

> Le module est temporaire : il disparaît au redémarrage de Firefox. Pour un usage permanent, il faudra le signer (AMO / auto-distribution).

## Configuration

1. Ouvrir les options : cliquer sur l'icône **Blinko** puis sur le **⚙️** en haut du popup (ou `about:addons` → Blinko → Préférences).
2. Renseigner :
   - **URL Blinko** : adresse de votre serveur (ex. `https://blinko.mondomaine.fr`). Le suffixe `/api/v1` est ajouté automatiquement.
   - **Clé d'authentification** : clé API Blinko.
   - **Tag par défaut** : utilisé par le clic droit et prérempli dans le popup.
   - **Tags rapides** : liste (séparée par des virgules) affichée en puces cliquables dans le popup.
   - **Ajouter le lien de la page source** : oui/non.
3. Cliquer sur **Tester la connexion** pour vérifier.

Les réglages sont enregistrés automatiquement à la saisie.

## Utilisation

### Popup (icône de la barre d'outils)

1. Cliquer sur l'icône **Blinko**.
2. Le **titre** est prérempli avec le titre de la page, le **contenu** avec la sélection courante.
3. Modifier le titre/contenu, ajuster les **tags** (champ libre + puces cliquables).
4. Cliquer sur **Envoyer à Blinko**.

### Menu contextuel (clic droit sur une sélection)

- **Envoyer à Blinko…** → ouvre une petite fenêtre d'édition pré-remplie (titre = titre de la page, contenu = sélection), pour modifier **titre**, **contenu** et **tags** avant d'envoyer.
- **Envoi rapide à Blinko** → envoie directement, sans titre (texte brut + lien + tag par défaut), avec une notification de confirmation.

## Détails techniques

- Manifest V3, `background.scripts` (event page) chargé en **module ES** (`"type": "module"`).
- API `browser.*` (promesses natives Firefox).
- Envoi via `POST {URL}/api/v1/note/upsert` avec l'en-tête `Authorization: Bearer <clé>` et le corps `{ content, type: 0 }`.
- **Images** : les images traversées par la sélection sont uploadées vers Blinko (`POST /api/file/upload`) puis insérées en Markdown dans le corps (`![nom]({url Blinko})`) ; en cas d'échec, repli sur l'URL d'origine.
- Permissions : `contextMenus`, `storage`, `notifications`, `scripting`, et `host_permissions: <all_urls>` (lecture de la sélection + upload des images depuis n'importe quel site).

## Structure

| Fichier | Rôle |
| --- | --- |
| `manifest.json` | Manifest Firefox (MV3), id gecko `{d1479cf8-bb1a-4a13-8020-95aed752b9c7}`. |
| `background.js` | Menu contextuel, envoi, notifications. |
| `blinko.js` | Normalisation URL/jeton/tags + appel `note/upsert`. |
| `popup.html` / `popup.css` / `popup.js` | Popup : titre, contenu, tags. |
| `options.html` / `options.css` / `options.js` | Page de configuration. |
| `package.json` | Scripts `lint` / `build` / `sign` (web-ext). |
| `PUBLISHING.md` | Procédure de signature et de publication. |
| `CHANGELOG.md` | Historique des versions. |
| `release/` | `.xpi` **signés** à télécharger (canal unlisted). |
| `icons/` | Icônes. |
| `exemple/` | Ancien projet Chrome complet, gardé **en local** comme référence (non versionné). |

## Suite envisagée

- Popup : note rapide + résumé IA.
- Floating ball et extraction de contenu (Jina Reader).
- Sauvegarde d'images, import/export des réglages.

## 🙏 Crédits & inspiration

- **[Blinko-Extention](https://github.com/BryceWG/Blinko-Extention)** par [BryceWG](https://github.com/BryceWG) — extension Chrome d'origine qui a inspiré ce projet : envoi de la sélection vers Blinko, gestion des tags, extraction/résumé IA, floating ball… L'idée et l'UX de base lui reviennent.
- **[Blinko](https://github.com/blinko-space/blinko)** — l'application de prise de notes auto-hébergée.

