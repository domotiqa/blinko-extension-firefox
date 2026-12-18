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

// Domaine "propre" : sans "/api/v1" et sans slash final.
export function getCleanDomainUrl(inputUrl) {
    const trimmed = (inputUrl || '').trim();
    const idx = trimmed.indexOf('/api/v1');
    const domain = idx !== -1 ? trimmed.substring(0, idx) : trimmed;
    return domain.replace(/\/+$/, '');
}

// Récupère les réglages enregistrés.
export async function getSettings() {
    const { settings } = await browser.storage.sync.get('settings');
    return settings || {};
}

// Normalise une liste de tags : "a, #b  c" -> "#a #b #c".
export function normalizeTags(input) {
    const list = String(input || '')
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith('#') ? t : `#${t}`));
    return [...new Set(list)].join(' ');
}

// Devine un nom de fichier pour une image (nom d'URL + extension déduite du type MIME).
function guessFileName(src, mimeType) {
    let base = 'image';
    try {
        const url = new URL(src, 'https://placeholder.invalid/');
        const last = decodeURIComponent((url.pathname.split('/').pop() || '').trim());
        if (last) {
            base = last;
        }
    } catch (_) {
        // src non-URL (data: etc.) : on garde "image"
    }

    base = base.replace(/[^\w.\-]+/g, '_') || 'image';

    if (!/\.[a-z0-9]{2,5}$/i.test(base)) {
        let ext = (mimeType || '').split('/')[1] || 'png';
        ext = ext.split(';')[0];
        if (ext === 'jpeg') {
            ext = 'jpg';
        }
        if (!/^[a-z0-9]+$/i.test(ext)) {
            ext = 'png';
        }
        base += '.' + ext;
    }

    return base;
}

// Télécharge une image (URL) et la renvoie sous forme de File.
async function fetchImageAsFile(src) {
    const response = await fetch(src);
    if (!response.ok) {
        throw new Error(`Téléchargement image : HTTP ${response.status}`);
    }
    const blob = await response.blob();
    const name = guessFileName(src, blob.type);
    return new File([blob], name, { type: blob.type || 'application/octet-stream' });
}

// Upload d'un fichier vers Blinko (POST /api/file/upload).
export async function uploadFile(file, settings) {
    const domain = getCleanDomainUrl(settings.blinkoUrl);
    const uploadUrl = `${domain}/api/file/upload`;

    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
            'Authorization': normalizeAuthToken(settings.authKey)
        },
        body: formData
    });

    if (!response.ok) {
        throw new Error(`Upload HTTP ${response.status}`);
    }

    const data = await response.json();
    if (data.status !== 200 || !data.filePath) {
        throw new Error('Réponse d’upload inattendue');
    }

    return {
        name: data.fileName,
        path: data.filePath,
        size: data.size,
        type: data.type
    };
}

// Construit le Markdown d'une image : upload vers Blinko si possible,
// sinon repli sur l'URL d'origine.
async function imageToMarkdown(image, settings) {
    const src = image && image.src;
    if (!src) {
        return '';
    }

    const alt = (image.alt || '').replace(/[\[\]]/g, '').trim();

    try {
        const file = await fetchImageAsFile(src);
        const uploaded = await uploadFile(file, settings);
        const domain = getCleanDomainUrl(settings.blinkoUrl);
        const path = uploaded.path.startsWith('/') ? uploaded.path : '/' + uploaded.path;
        return `![${alt || uploaded.name || 'image'}](${domain}${path})`;
    } catch (error) {
        console.warn('Upload image impossible, repli sur l’URL d’origine :', error);
        return `![${alt || 'image'}](${src})`;
    }
}

// Assemble le contenu final d'une note Blinko.
// Retourne { content } ou { error }.
export function buildNoteContent({ title = '', content = '', images = [], url = '', pageTitle = '', tags = '', includeUrl } = {}, settings = {}) {
    const blocks = [];

    const cleanTitle = (title || '').trim();
    const cleanContent = (content || '').trim();

    if (cleanTitle) {
        blocks.push(`# ${cleanTitle}`);
    }
    if (cleanContent) {
        blocks.push(cleanContent);
    }

    const cleanTags = normalizeTags(tags);
    const withUrl = includeUrl === undefined ? settings.includeUrl !== false : includeUrl;

    return {
        blocks,
        images: Array.isArray(images) ? images : [],
        tags: cleanTags,
        withUrl,
        url,
        pageTitle
    };
}

// Envoie une note vers Blinko (POST /api/v1/note/upsert).
export async function sendNote(note = {}) {
    const settings = await getSettings();

    if (!settings.blinkoUrl || !settings.authKey) {
        return { ok: false, error: 'Blinko non configuré : ouvrez les options de l’extension.' };
    }

    const parts = buildNoteContent(note, settings);
    const blocks = parts.blocks;

    // Images dans le corps (upload Blinko, sinon lien d'origine).
    if (parts.images.length) {
        const markdowns = [];
        for (const image of parts.images) {
            const md = await imageToMarkdown(image, settings);
            if (md) {
                markdowns.push(md);
            }
        }
        if (markdowns.length) {
            blocks.push(markdowns.join('\n\n'));
        }
    }

    if (parts.withUrl && parts.url) {
        blocks.push(`Source : [${parts.pageTitle || parts.url}](${parts.url})`);
    }
    if (parts.tags) {
        blocks.push(parts.tags);
    }

    const finalContent = blocks.join('\n\n').trim();
    if (!finalContent) {
        return { ok: false, error: 'Rien à envoyer.' };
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
            body: JSON.stringify({ content: finalContent, type: 0 })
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
// avec le tag par défaut des réglages et les éventuelles images.
export async function sendSelection(text, page = {}, images = []) {
    const settings = await getSettings();
    return sendNote({
        content: text,
        images,
        url: page.url,
        pageTitle: page.title,
        tags: settings.tag || '',
        includeUrl: settings.includeUrl !== false
    });
}
