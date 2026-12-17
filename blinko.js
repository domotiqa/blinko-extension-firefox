// Helpers et appels vers l'API Blinko.

// Normalise le jeton pour garantir un unique préfixe "Bearer ".
export function normalizeAuthToken(token) {
    const value = (token || '').trim();
    if (!value) {
        return '';
    }
    const bearerRegex = /^bearer\s+/i;
    const base = bearerRegex.test(value) ? value.replace(bearerRegex, '').trim() : value;
    return `Bearer ${base}`;
}

// Normalise l'URL de base pour garantir la présence de "/api/v1".
export function normalizeBlinkoApiBaseUrl(inputUrl) {
    const trimmed = (inputUrl || '').trim().replace(/\/+$/, '');
    if (!trimmed) {
        return '';
    }
    if (trimmed.includes('/api/v1')) {
        return trimmed.split('/api/v1')[0] + '/api/v1';
    }
    return `${trimmed}/api/v1`;
}

// Récupère les réglages enregistrés.
export async function getSettings() {
    const { settings } = await browser.storage.sync.get('settings');
    return settings || {};
}

// Assemble le contenu final d'une note Blinko.
// Retourne { content } ou { error }.
export function buildNoteContent({ title = '', content = '', url = '', pageTitle = '', tags = '', includeUrl } = {}, settings = {}) {
    const blocks = [];

    const cleanTitle = (title || '').trim();
    const cleanContent = (content || '').trim();

    if (cleanTitle) {
        blocks.push(`# ${cleanTitle}`);
    }
    if (cleanContent) {
        blocks.push(cleanContent);
    }

    const withUrl = includeUrl === undefined ? settings.includeUrl !== false : includeUrl;
    if (withUrl && url) {
        blocks.push(`Source : [${pageTitle || url}](${url})`);
    }

    const cleanTags = normalizeTags(tags);
    if (cleanTags) {
        blocks.push(cleanTags);
    }

    const finalContent = blocks.join('\n\n').trim();
    if (!finalContent) {
        return { error: 'Rien à envoyer.' };
    }
    return { content: finalContent };
}

// Normalise une liste de tags : "a, #b  c" -> "#a #b #c".
export function normalizeTags(input) {
    const list = String(input || '')
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith('#') ? t : `#${t}`));
    // dédoublonne
    return [...new Set(list)].join(' ');
}

// Envoie une note vers Blinko (POST /api/v1/note/upsert).
export async function sendNote(note = {}) {
    const settings = await getSettings();

    if (!settings.blinkoUrl || !settings.authKey) {
        return { ok: false, error: 'Blinko non configuré : ouvrez les options de l’extension.' };
    }

    const built = buildNoteContent(note, settings);
    if (built.error) {
        return { ok: false, error: built.error };
    }

    const base = normalizeBlinkoApiBaseUrl(settings.blinkoUrl);
    const requestUrl = `${base}/note/upsert`;

    try {
        const response = await fetch(requestUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': normalizeAuthToken(settings.authKey)
            },
            body: JSON.stringify({ content: built.content, type: 0 })
        });

        if (!response.ok) {
            let detail = response.statusText || '';
            try {
                const data = await response.json();
                detail = data.message || detail;
            } catch (_) {
                // réponse non JSON
            }
            return { ok: false, error: `HTTP ${response.status}${detail ? ' — ' + detail : ''}` };
        }

        return { ok: true };
    } catch (error) {
        return { ok: false, error: error.message };
    }
}

// Raccourci pour le menu contextuel : sélection brute, sans titre,
// avec le tag par défaut des réglages.
export async function sendSelection(text, page = {}) {
    const settings = await getSettings();
    return sendNote({
        content: text,
        url: page.url,
        pageTitle: page.title,
        tags: settings.tag || '',
        includeUrl: settings.includeUrl !== false
    });
}
