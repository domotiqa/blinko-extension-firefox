import { sendSelection } from './blinko.js';

const MENU_ID = 'send-to-blinko';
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

// Crée (ou recrée) l'entrée du menu contextuel. Idempotent.
async function setupMenu() {
    try {
        await browser.contextMenus.removeAll();
        browser.contextMenus.create({
            id: MENU_ID,
            title: 'Envoyer à Blinko',
            contexts: ['selection']
        });
    } catch (error) {
        console.error('Création du menu impossible :', error);
    }
}

setupMenu();
browser.runtime.onInstalled.addListener(setupMenu);

// Clic sur le menu contextuel.
browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== MENU_ID) {
        return;
    }

    const text = (info.selectionText || '').trim();
    if (!text) {
        return;
    }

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
