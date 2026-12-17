# Publication & signature (Firefox)

Sur Firefox **stable**, une extension ne s'installe de façon **permanente** que si elle est **signée par Mozilla (AMO)**. Le chargement « module temporaire » de `about:debugging` ne survit pas au redémarrage.

Deux voies :

| Voie | Visibilité | Usage |
| --- | --- | --- |
| **unlisted** (auto-distribution) | pas listée sur le store | perso / privé — tu héberges le `.xpi` |
| **listed** (publiée) | publique sur addons.mozilla.org | distribution publique |

> Ce projet **n'utilise pas** d'auto-update (`update_url` absent) : en unlisted, Firefox ne mettra pas à jour automatiquement — il faudra réinstaller les nouvelles versions signées.

## 1. Prérequis

- Un compte **AMO** : https://addons.mozilla.org
- **Node.js** puis, à la racine du projet :
  ```
  npm install
  ```
- **Clés API** (uniquement pour signer en ligne de commande) : https://addons.mozilla.org/developers/addon/api/key/

### Obtenir les clés API (page « Gérer les clés d'API »)

Cette page autorise des outils comme `web-ext` à signer **en votre nom** via l'API AMO. Le **JWT** de l'en-tête `Authorization` est géré **automatiquement** par `web-ext` — vous n'avez rien à coder.

1. Sur **« Gérer les clés d'API »**, cliquer sur **« Générer de nouvelles identifiants »**.
2. Récupérer les deux valeurs :
   - **JWT issuer** — de la forme `user:12345678:123`
   - **JWT secret** — longue chaîne **affichée une seule fois** → copiez-la immédiatement.
3. **Ne jamais les partager ni les committer** (dépôt, README, issue, chat…). En cas de fuite, **révoquez-les** depuis cette même page.

Ces clés ne sont **pas** nécessaires si vous signez via l'interface web AMO (option B ci-dessous).

## 2. Lint & build

```
npm run lint
npm run build
```

- `lint` vérifie le manifest et le code (avec `web-ext`).
- `build` crée un `.zip` dans `web-ext-artifacts/` (fichiers listés dans `.web-extignore` exclus).

> Le fichier `manifest.json` doit être **à la racine** du paquet et les chemins en `/` (c'est le cas).

## 3. Signer

### Option A — en ligne de commande (avec les clés API)

Mettre les clés dans des **variables d'environnement** (jamais dans un fichier versionné). `web-ext` lit automatiquement `WEB_EXT_API_KEY` et `WEB_EXT_API_SECRET`.

**PowerShell (Windows) :**
```powershell
$env:WEB_EXT_API_KEY="user:12345678:123"
$env:WEB_EXT_API_SECRET="votre-secret"
npm run sign          # => canal unlisted
```

**bash / zsh :**
```bash
WEB_EXT_API_KEY="user:12345678:123" WEB_EXT_API_SECRET="votre-secret" npm run sign
```

- Canal **unlisted** (recommandé, usage perso) : `npm run sign` (déjà réglé sur `--channel unlisted`).
- Canal **listed** (store public) :
  ```powershell
  npx web-ext sign --source-dir . --artifacts-dir web-ext-artifacts --channel listed
  ```
  puis remplir la fiche produit (nom, résumé, description, **licence MIT**, catégorie, **captures d'écran**, éventuelle **politique de confidentialité**).

→ produit dans `web-ext-artifacts/` un `.xpi` **signé** (`<nom>-<version>-an+fx.xpi`).

> Variante explicite sans variables d'environnement :
> `npx web-ext sign --api-key "user:..." --api-secret "..." --channel unlisted`

### Option B — via l'interface web AMO (sans clés API)

1. https://addons.mozilla.org → **Soumettre un module**.
2. Choisir **« On your own »** (= unlisted) ou **« Listed »** (public).
3. Téléverser le `.zip` de `build/` (ou l'archive de `npm run build`).
4. AMO signe et fournit le `.xpi` **signé** à télécharger.

## 4. Installer le `.xpi` signé

- `about:addons` → ⚙️ → **Installer depuis un fichier…** → sélectionner le `.xpi`.
- ou glisser-déposer le `.xpi` dans une fenêtre Firefox.
- ou `about:debugging#/runtime/this-firefox` → charger le `.xpi` (temporaire).

## 5. Points de vigilance

- **Id gecko** : `{d1479cf8-bb1a-4a13-8020-95aed752b9c7}`. **Ne jamais le changer** après la 1ʳᵉ signature (il identifie l'add-on de façon permanente).
- **Version minimale** : `strict_min_version: 142.0` (requis par `optional_host_permissions` et `data_collection_permissions`). Firefox **desktop uniquement** (pas de `gecko_android`).
- **Version** : incrémenter à chaque nouveau paquet à signer ; AMO refuse une version déjà publiée.
- **Permissions** : l'extension demande `activeTab` et `scripting` (accès ponctuel au site au moment de l'action) + l'autorisation **optionnelle** de votre domaine Blinko (via `optional_host_permissions`). Pas d'accès à tous les sites → revue AMO facilitée.
- **Code source** : ici, tout est en JS lisible (pas de minification/transpilation) → pas de dépôt de sources séparé en général.
- **Sans signature** (dev uniquement) : Firefox **Developer Edition / Nightly** → `about:config` → `xpinstall.signatures.required = false`. Ignoré sur Firefox stable.

## 6. Publier le `.xpi` sur GitHub (lien de téléchargement)

Après `npm run sign`, copier le `.xpi` signé dans le dossier versionné `release/` :

```powershell
Copy-Item web-ext-artifacts/<nom-genere>.xpi release/blinko-selfhost-firefox-signed.xpi -Force
Copy-Item web-ext-artifacts/<nom-genere>.xpi release/blinko-selfhost-firefox-<version>-signed.xpi
```

Puis `git add release && git commit && git push`.

- `blinko-selfhost-firefox-signed.xpi` = **dernière version** (écrasée à chaque release) → c'est le lien stable du README.
- `blinko-selfhost-firefox-<version>-signed.xpi` = version figée (archive).

Lien stable : `https://github.com/domotiqa/blinko-extension-firefox/raw/main/release/blinko-selfhost-firefox-signed.xpi`

### (Optionnel) Créer une *Release* GitHub (page plus « pro »)

Sans `gh`, via l'interface web : https://github.com/domotiqa/blinko-extension-firefox/releases

1. **Draft a new release** → choisir le tag (`v<version>`).
2. Titre + notes, puis glisser le `.xpi` dans **Attach binaries**.
3. **Publish release**.

Lien alors disponible : `https://github.com/domotiqa/blinko-extension-firefox/releases/latest/download/blinko-selfhost-firefox-signed.xpi`
(il suffit de remplacer le lien du README par celui-ci une fois la 1ʳᵉ release créée).
