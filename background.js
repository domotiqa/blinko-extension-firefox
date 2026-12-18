import { sendSelection } from './blinko.js';

const MENU_EDIT = 'send-to-blinko-edit';
const MENU_QUICK = 'send-to-blinko-quick';
const MENU_OPTIONS = 'blinko-options';
const ICON = 'icons/icon128.png';

// Fonction injectée dans la page : renvoie le texte + les images de la sélection.
// (doit être autonome : exécutée dans le contexte de la page)
function collectSelection() {
    const selection = window.getSelection();
    const text = selection ? selection.toString() : '';
    const images = [];
    const seen = new Set();

    const add = (img) => {
        const src = (img.currentSrc || img.src || '').trim();
        if (src && !seen.has(src)) {
            seen.add(src);
            images.push({ src, alt: (img.alt || '').trim() });
        }
    };

    if (selection && selection.rangeCount > 0) {
        for (let i = 0; i < selection.rangeCount; i++) {
            const range = selection.getRangeAt(i);

            let fragment = null;
            try {
                fragment = range.cloneContents();
            } catch (_) {
                fragment = null;
            }
            if (fragment && fragment.querySelectorAll) {
                fragment.querySelectorAll('img').forEach(add);
            }

            document.querySelectorAll('img').forEach((img) => {
                try {
                    if (range.intersectsNode(img)) {
                        add(img);
                    }
                } catch (_) {
                    // nœud détaché : on ignore
                }
            });
        }
    }

    return { text, images };
}

// Récupère texte + images de la sélection courante de l'onglet.
async function getTabSelection(tabId) {
    try {
        const results = await browser.scripting.executeScript({
            target: { tabId },
            func: collectSelection
        });
        return (results && results[0] && results[0].result) || { text: '', images: [] };
    } catch (error) {
        return { text: '', images: [] };
    }
}

// Affiche une notification système.
async function notify(title, message) {
    try {
        await browser.notifications.create({
            type: 'basic',
            iconUrl: browser.runtime.getURL(ICON),
            title,
            message: message || ''
        });
    } catch (error) {
        console.error('Notification impossible :', error);
    }
}

// Crée (ou recrée) les entrées du menu contextuel. Idempotent.
async function setupMenu() {
    try {
        await browser.contextMenus.removeAll();
        browser.contextMenus.create({
            id: MENU_EDIT,
            title: 'Envoyer à Blinko…',
            contexts: ['selection']
        });
        browser.contextMenus.create({
            id: MENU_QUICK,
            title: 'Envoi rapide à Blinko',
            contexts: ['selection']
        });
        browser.contextMenus.create({
            id: MENU_OPTIONS,
            title: 'Options Blinko…',
            contexts: ['action']
        });
    } catch (error) {
        console.error('Création du menu impossible :', error);
    }
}

// Ouvre la fenêtre d'édition, pré-remplie avec la sélection (texte + images).
async function openEditor(text, images, tab) {
    await browser.storage.local.set({
        editorPayload: {
            selection: text || '',
            images: images || [],
            url: (tab && tab.url) || '',
            title: (tab && tab.title) || '',
            ts: Date.now()
        }
    });

    await browser.windows.create({
        url: browser.runtime.getURL('popup.html'),
        type: 'popup',
        width: 360,
        height: 650
    });
}

setupMenu();
browser.runtime.onInstalled.addListener(setupMenu);

// Clic sur le menu contextuel.
browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId === MENU_OPTIONS) {
        browser.runtime.openOptionsPage();
        return;
    }

    if (info.menuItemId !== MENU_EDIT && info.menuItemId !== MENU_QUICK) {
        return;
    }

    if (!tab || tab.id == null) {
        return;
    }

    const { text, images } = await getTabSelection(tab.id);
    if (!text && (!images || !images.length)) {
        return;
    }

    if (info.menuItemId === MENU_EDIT) {
        await openEditor(text, images, tab);
        return;
    }

    const result = await sendSelection(text, { url: tab.url, title: tab.title }, images);

    if (result.ok) {
        await notify('Blinko', 'Sélection envoyée ✅');
    } else {
        await notify('Blinko — échec', result.error || 'Erreur inconnue');
    }
});
