import { sendSelection } from './blinko.js';

const MENU_EDIT = 'send-to-blinko-edit';
const MENU_QUICK = 'send-to-blinko-quick';
const MENU_OPTIONS = 'blinko-options';
const ICON = 'icons/icon128.png';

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

// Ouvre la fenêtre d'édition, pré-remplie avec la sélection et la page.
async function openEditor(selection, tab) {
    await browser.storage.local.set({
        editorPayload: {
            selection: selection || '',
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

    const text = (info.selectionText || '').trim();
    if (!text) {
        return;
    }

    // Ouverture de l'éditeur (titre/contenu/tags avant envoi).
    if (info.menuItemId === MENU_EDIT) {
        await openEditor(text, tab);
        return;
    }

    // Envoi direct, sans titre.
    const result = await sendSelection(text, {
        url: tab && tab.url,
        title: tab && tab.title
    });

    if (result.ok) {
        await notify('Blinko', 'Sélection envoyée ✅');
    } else {
        await notify('Blinko — échec', result.error || 'Erreur inconnue');
    }
});
