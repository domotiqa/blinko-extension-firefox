import { normalizeAuthToken, normalizeBlinkoApiBaseUrl, getOriginPattern } from './blinko.js';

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

    await updatePermissionStatus();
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

// Met à jour l'indicateur d'autorisation pour le domaine saisi.
async function updatePermissionStatus() {
    const el = $('permissionStatus');
    if (!el) {
        return;
    }

    const pattern = getOriginPattern($('blinkoUrl').value);
    if (!pattern) {
        el.textContent = 'Domaine non renseigné';
        el.className = 'warn';
        return;
    }

    const granted = await browser.permissions.contains({ origins: [pattern] }).catch(() => false);
    el.textContent = granted ? `Autorisé : ${pattern}` : 'Accès non autorisé';
    el.className = granted ? 'ok' : 'warn';
}

// Demande l'autorisation pour le domaine Blinko (doit être déclenché par un clic).
async function requestPermission() {
    const pattern = getOriginPattern($('blinkoUrl').value);
    if (!pattern) {
        setStatus('Renseignez d’abord l’URL Blinko.', 'error');
        return;
    }

    try {
        const granted = await browser.permissions.request({ origins: [pattern] });
        await updatePermissionStatus();
        setStatus(granted ? 'Accès autorisé ✓' : 'Accès refusé', granted ? 'ok' : 'error');
    } catch (error) {
        setStatus('Erreur : ' + error.message, 'error');
    }
}

async function ensurePermission() {
    const pattern = getOriginPattern($('blinkoUrl').value);
    if (!pattern) {
        return false;
    }
    if (await browser.permissions.contains({ origins: [pattern] }).catch(() => false)) {
        return true;
    }
    const granted = await browser.permissions.request({ origins: [pattern] }).catch(() => false);
    await updatePermissionStatus();
    return granted;
}

async function testConnection() {
    const { blinkoUrl, authKey } = collect();

    if (!blinkoUrl || !authKey) {
        setStatus('Renseignez l’URL et la clé d’abord.', 'error');
        return;
    }

    if (!(await ensurePermission())) {
        setStatus('Accès au serveur refusé — impossible de tester.', 'error');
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
    $('blinkoUrl').addEventListener('change', updatePermissionStatus);
    $('includeUrl').addEventListener('change', save);
    $('requestPermission').addEventListener('click', requestPermission);
    $('testConnection').addEventListener('click', testConnection);
});
