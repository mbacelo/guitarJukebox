const API_URL = 'https://script.google.com/macros/s/AKfycbyYOOuMhFxVgppb_ZmnsB4MgbVfDuxR0WMdKfoN-BbFD1cHSFq75mupaP6yz9PXHspc/exec';
const API_TIMEOUT_MS = 10000;
const SONG_FIELDS = ['title', 'band', 'language', 'url', 'notes'];
const CACHED_SONGS_KEY = 'cachedSongs';

// Songs saved by the last successful fetch, so the list can render instantly
// while a fresh copy loads; null when there are none (or they can't be read)
export function getCachedSongs() {
    try {
        const stored = localStorage.getItem(CACHED_SONGS_KEY);
        const songs = stored ? normalizeSongs(JSON.parse(stored)) : [];
        return songs.length > 0 ? songs : null;
    } catch (error) {
        console.warn('Failed to read cached songs:', error);
        return null;
    }
}

export async function fetchSongs() {
    const songs = normalizeSongs(isLocalhost() ? await fetchTestSongs() : await fetchSongsFromAPI());
    // A renamed sheet column or a hiccup on the script's side can leave no
    // valid rows: fail, so the cached list stays, rather than save an empty one
    if (songs.length === 0) throw new Error('The song list came back empty');
    saveCachedSongs(songs);
    return songs;
}

function saveCachedSongs(songs) {
    try {
        localStorage.setItem(CACHED_SONGS_KEY, JSON.stringify(songs));
    } catch (error) {
        console.warn('Failed to cache songs:', error);
    }
}

// Google Sheets hands number-like cells over as numbers (a song called "1979",
// a note like "110"), so every field is coerced to trimmed text here, before
// the rest of the app sees it. Rows need a title, a band and an http(s) link:
// an empty link would open the app itself, and the random picker keys on it
function normalizeSongs(data) {
    if (!Array.isArray(data)) {
        throw new Error('Unexpected API response: expected a list of songs');
    }
    const songs = data
        .map(song => Object.fromEntries(
            SONG_FIELDS.map(field => [field, String(song?.[field] ?? '').trim()])
        ))
        .filter(song => song.title && song.band && /^https?:\/\//i.test(song.url));

    const skipped = data.length - songs.length;
    if (skipped > 0) console.warn(`Skipped ${skipped} row(s) without a title, an artist or an http(s) link`);
    return songs;
}

function isLocalhost() {
    return location.hostname === 'localhost' || location.hostname === '127.0.0.1';
}

async function fetchTestSongs() {
    // Cache-busting query: browsers cache a *failed* dynamic import in the
    // module map, which would make the Retry button a dead end in dev
    const { testSongsData } = await import(`./test-songs-data.js?t=${Date.now()}`);
    return new Promise(resolve => setTimeout(() => resolve(testSongsData), 500));
}

async function fetchSongsFromAPI() {
    try {
        const response = await fetch(API_URL, { signal: AbortSignal.timeout(API_TIMEOUT_MS) });
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        if (error.name === 'TimeoutError') {
            throw new Error('Request timeout: The server took too long to respond');
        }
        throw error;
    }
}
