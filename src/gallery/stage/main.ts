import '../../index.css';
import '../stage.css';
import '../library-tokens.css';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';

const query = new URLSearchParams(location.search);
const scene = query.get('scene') || 'landing';
const { dataset } = document.documentElement;
dataset.scene = scene;
dataset.theme = query.get('theme') === 'original' ? 'original' : 'polished';
dataset.motion = query.get('motion') === 'off' ? 'off' : 'on';

// The app reads scores and initializes its optional auth client at import time.
// Replace only this document's globals, before importing any app modules.
function memoryStorage(): Storage {
    const data = new Map<string, string>();
    return {
        get length() { return data.size; },
        key: (i) => [...data.keys()][i] ?? null,
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => { data.set(key, String(value)); },
        removeItem: (key) => { data.delete(key); },
        clear: () => data.clear(),
    };
}

Object.defineProperties(window, {
    localStorage: { value: memoryStorage() },
    sessionStorage: { value: memoryStorage() },
    // Don't receive account changes (including sessions) from real tabs.
    BroadcastChannel: { value: undefined },
});
if (scene === 'install') {
    Object.defineProperties(navigator, {
        userAgent: { value: 'Mozilla/5.0 (iPhone) Version/18.0 Mobile Safari/604.1' },
        standalone: { value: false },
    });
}

const fetchAsset = window.fetch.bind(window);
window.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    // MapView uses one public geometry file. Occupations, scores and state
    // numbers remain the app's bundled ES modules, not remote requests.
    if (request.method === 'GET' && url.href === 'https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json') {
        return fetchAsset(new URL('states-10m.json', location.href), { credentials: 'omit', redirect: 'error' });
    }
    if (url.origin === location.origin && url.pathname.startsWith('/api/')) {
        const { respond } = await import('./fixtures');
        return respond(request, url.pathname);
    }
    return new Response(null, { status: 403 });
};

async function mount() {
    const [{ Stage }, { prepare }] = await Promise.all([import('./Scenes'), import('./state')]);
    await prepare(scene);
    createRoot(document.getElementById('root')!).render(createElement(Stage, { scene }));
}

void mount();
