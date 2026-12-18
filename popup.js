import { sendNote, getSettings, normalizeTags } from './blinko.js';

const $ = (id) => document.getElementById(id);

let ctx = { title: '', url: '', content: '', images: [] };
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

// Fonction injectée dans la page : renvoie le texte + les images de la sélection.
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

async function getSelectionData(tabId) {
    try {
        const results = await browser.scripting.executeScript({
            target: { tabId },
            func: collectSelection
        });
        return (results && results[0] && results[0].result) || { text: '', images: [] };
    } catch (error) {
        // Pages restreintes (about:, etc.)
        return { text: '', images: [] };
    }
}

// Détermine le contexte : ouverture depuis le menu contextuel (payload)
// ou depuis l'icône de la barre d'outils (onglet actif).
async function resolveContext() {
    const { editorPayload } = await browser.storage.local.get('editorPayload');

    if (editorPayload && Date.now() - (editorPayload.ts || 0) < 60000) {
        await browser.storage.local.remove('editorPayload');
        return {
            title: editorPayload.title || '',
            url: editorPayload.url || '',
            content: editorPayload.selection || '',
            images: editorPayload.images || []
        };
    }

    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const context = {
        title: (tab && tab.title) || '',
        url: (tab && tab.url) || '',
        content: '',
        images: []
    };
    if (tab && tab.id != null) {
        const data = await getSelectionData(tab.id);
        context.content = data.text;
        context.images = data.images;
    }
    return context;
}

async function init() {
    const settings = await getSettings();
    ctx = await resolveContext();

    $('title').value = ctx.title;
    $('content').value = ctx.content;
    $('tags').value = normalizeTags(settings.tag || '');
    $('includeUrl').checked = settings.includeUrl !== false;

    renderQuickTags(parseTags(settings.quickTags), parseTags($('tags').value));

    $('tags').addEventListener('input', syncChipStates);
}

async function send() {
    const title = $('title').value.trim();
    const content = $('content').value.trim();
    const tags = $('tags').value.trim();

    if (!title && !content && !ctx.images.length) {
        setStatus('Rien à envoyer.', 'error');
        return;
    }

    $('send').disabled = true;
    setStatus(ctx.images.length ? 'Envoi (images incluses)…' : 'Envoi…');

    const result = await sendNote({
        title,
        content,
        tags,
        images: ctx.images,
        url: ctx.url,
        pageTitle: ctx.title,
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
