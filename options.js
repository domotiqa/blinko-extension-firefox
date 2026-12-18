import { normalizeAuthToken, normalizeBlinkoApiBaseUrl } from './blinko.js';

const DEFAULTS = {
    blinkoUrl: '',
    authKey: '',
    tag: '#web/selection',
    quickTags: '#web/selection',
    includeUrl: true
};

const $ = (id) => document.getElementById(id);

let saveTimer = null;
let statusTimer = null;

function setStatus(message, type = '') {
    const el = $('status');
    el.textContent = message;
    el.className = type;

    clearTimeout(statusTimer);
    if (message && type !== 'error') {
        statusTimer = setTimeout(() => setStatus(''), 2000);
    }
}

async function load() {
    const { settings } = await browser.storage.sync.get('settings');
    const s = { ...DEFAULTS, ...(settings || {}) };

    $('blinkoUrl').value = s.blinkoUrl || '';
    $('authKey').value = s.authKey || '';
    $('tag').value = s.tag || '';
    $('quickTags').value = s.quickTags || '';
    $('includeUrl').checked = s.includeUrl !== false;
}

function collect() {
    return {
        blinkoUrl: $('blinkoUrl').value.trim(),
        authKey: $('authKey').value.trim(),
        tag: $('tag').value.trim(),
        quickTags: $('quickTags').value.trim(),
        includeUrl: $('includeUrl').checked
    };
}

async function save() {
    await browser.storage.sync.set({ settings: collect() });
    setStatus('Enregistré ✓', 'ok');
}

function debouncedSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
}

async function testConnection() {
    const { blinkoUrl, authKey } = collect();

    if (!blinkoUrl || !authKey) {
        setStatus('Renseignez l’URL et la clé d’abord.', 'error');
        return;
    }

    const url = `${normalizeBlinkoApiBaseUrl(blinkoUrl)}/config/list`;
    setStatus('Test en cours…');

    try {
        const response = await fetch(url, {
            headers: { 'Authorization': normalizeAuthToken(authKey) }
        });

        if (!response.ok) {
            setStatus(`Échec : HTTP ${response.status}`, 'error');
            return;
        }

        await response.json().catch(() => null);
        setStatus('Connexion OK ✓', 'ok');
    } catch (error) {
        setStatus('Échec : ' + error.message, 'error');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    load();

    for (const id of ['blinkoUrl', 'authKey', 'tag', 'quickTags']) {
        $(id).addEventListener('input', debouncedSave);
    }
    $('includeUrl').addEventListener('change', save);
    $('testConnection').addEventListener('click', testConnection);
});
