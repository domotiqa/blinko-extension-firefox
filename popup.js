import { sendNote, getSettings, normalizeTags } from './blinko.js';

const $ = (id) => document.getElementById(id);

let currentTab = null;
let statusTimer = null;

function setStatus(message, type = '') {
    const el = $('status');
    el.textContent = message;
    el.className = type;

    clearTimeout(statusTimer);
    if (message && type !== 'error') {
        statusTimer = setTimeout(() => setStatus(''), 2500);
    }
}

function parseTags(str) {
    return String(str || '')
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith('#') ? t : `#${t}`))
        .filter((t, i, arr) => arr.indexOf(t) === i);
}

function renderQuickTags(quickTags, selected) {
    const container = $('quickTags');
    container.innerHTML = '';

    quickTags.forEach((tag) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip' + (selected.includes(tag) ? ' active' : '');
        chip.textContent = tag;
        chip.addEventListener('click', () => toggleTag(tag));
        container.appendChild(chip);
    });
}

function syncChipStates() {
    const selected = parseTags($('tags').value);
    document.querySelectorAll('#quickTags .chip').forEach((chip) => {
        chip.classList.toggle('active', selected.includes(chip.textContent));
    });
}

function toggleTag(tag) {
    const input = $('tags');
    let tags = parseTags(input.value);
    if (tags.includes(tag)) {
        tags = tags.filter((t) => t !== tag);
    } else {
        tags.push(tag);
    }
    input.value = tags.join(' ');
    syncChipStates();
}

async function getCurrentSelection(tabId) {
    try {
        const results = await browser.scripting.executeScript({
            target: { tabId },
            func: () => window.getSelection().toString()
        });
        return (results && results[0] && results[0].result) || '';
    } catch (error) {
        // Pages restreintes (about:, addons.mozilla.org, etc.)
        return '';
    }
}

async function init() {
    const settings = await getSettings();
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    currentTab = tab || null;

    $('title').value = (tab && tab.title) || '';
    $('tags').value = normalizeTags(settings.tag || '');
    $('includeUrl').checked = settings.includeUrl !== false;

    const selection = tab && tab.id != null ? await getCurrentSelection(tab.id) : '';
    $('content').value = selection || '';

    renderQuickTags(parseTags(settings.quickTags), parseTags($('tags').value));

    $('tags').addEventListener('input', syncChipStates);
}

async function send() {
    const title = $('title').value.trim();
    const content = $('content').value.trim();
    const tags = $('tags').value.trim();

    if (!title && !content) {
        setStatus('Rien à envoyer.', 'error');
        return;
    }

    $('send').disabled = true;
    setStatus('Envoi…');

    const result = await sendNote({
        title,
        content,
        tags,
        url: currentTab && currentTab.url,
        pageTitle: currentTab && currentTab.title,
        includeUrl: $('includeUrl').checked
    });

    $('send').disabled = false;

    if (result.ok) {
        setStatus('Envoyé ✓', 'ok');
        setTimeout(() => window.close(), 700);
    } else {
        setStatus('Échec : ' + result.error, 'error');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    init();
    $('send').addEventListener('click', send);
    $('openOptions').addEventListener('click', () => browser.runtime.openOptionsPage());
});
