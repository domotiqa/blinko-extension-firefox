# Changelog

Toutes les versions notables de **Blinko Self-Host** (extension Firefox).
Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).

## [0.6.0]

### Ajouté
- **Images de la sélection** incluses **automatiquement** dans le corps de la note : upload vers Blinko (`POST /api/file/upload`) puis insertion Markdown `![nom]({url Blinko})` ; **repli** sur l'URL d'origine si l'upload échoue.
- Capture de la sélection enrichie (texte **+** images : contenues ou traversées par le range), depuis l'icône **et** le clic droit.

### Modifié
- Retour à `host_permissions: ["<all_urls>"]` pour éviter toute demande de permission à l'usage (suppression de `optional_host_permissions` et du bloc « Autoriser l'accès » dans les options).

## [0.5.1]

### Ajouté
- Accès aux options depuis le menu du bouton (clic droit sur l'icône) : **« Options Blinko… »**.
- Publication du `.xpi` signé dans [`release/`](release/) + section de téléchargement dans le README.
- Workflow GitHub Actions : création **automatique** d'une Release au push d'un tag `v*`.

### Modifié
- `.gitignore` / `.web-extignore` : exclusion de `.amo-upload-uuid`, `release/`, `.github`.

## [0.5.0]

### Ajouté
- **Permissions minimales** : `activeTab` + `scripting` + autorisation **optionnelle** du domaine Blinko (`optional_host_permissions`, demandée depuis les options).
- Page d'options : bouton **« Autoriser l'accès »** + indicateur de permission.
- `browser_specific_settings.gecko.data_collection_permissions` ; `strict_min_version: 142.0` (Firefox desktop uniquement).
- Outillage : `package.json` (scripts `lint`/`build`/`sign` via web-ext), `PUBLISHING.md`, `LICENSE` (MIT).

### Modifié
- `exemple/` retiré du dépôt (conservé en local comme référence).

## [0.4.0]

### Modifié
- Refonte visuelle du popup/éditeur : en-tête avec logo Blinko, champs soignés, puces de tags, bandeau de statut, **mode sombre**.

## [0.3.0]

### Ajouté
- **Éditeur avant envoi** depuis le clic droit (« Envoyer à Blinko… ») + « Envoi rapide ».

## [0.2.0]

### Ajouté
- **Popup** : titre prérempli (titre de la page), contenu prérempli avec la sélection, tags modifiables via des puces.
- Options : **tags rapides**.

## [0.1.0]

### Ajouté
- MVP : menu contextuel **« Envoyer à Blinko »** (sélection → Blinko).
- Options : URL Blinko, clé d'authentification, tag, lien source, test de connexion.
