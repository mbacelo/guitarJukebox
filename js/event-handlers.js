import { fetchSongs, getCachedSongs } from './api.js';
import { DOM, toggleLoader, toggleRefreshing, showToast, populateFilterOptions, updateBandFilter, filterSongs, setOnClearFilters, shareApp } from './dom-utils.js';
import { initBandCombobox, setOnBandFilterChange, setBandFilterValue, getBandFilterValue } from './band-combobox.js';
import { displayRandomSong } from './random-song.js';
import { initTooltips } from './tooltip.js';

const sortKeys = ['band', 'title'];
// Query-string keys mirroring the filters, so a filtered view can be linked to
const URL_PARAMS = { search: 'q', language: 'idioma', band: 'artista' };
// Module-level so the event handlers always see the latest list, even after a
// fresh copy replaces the cached one
let songs = [];
let currentSortKey = 'band';
let currentSortDirection = 'asc';
let listenersAttached = false;

function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    window.addEventListener('load', async () => {
        try {
            const registration = await navigator.serviceWorker.register('serviceWorker.js');
            console.log('Service worker registered:', registration.scope);
        } catch (error) {
            console.log('Service worker registration failed:', error);
        }
    });
}

export async function initApp() {
    registerServiceWorker();
    initTooltips();
    await loadSongs();
}

// Stale-while-revalidate: show the songs saved on the last visit right away,
// then always fetch the sheet and re-render only if something changed
async function loadSongs() {
    const shownSnapshot = showCachedSongs();
    if (shownSnapshot) {
        toggleLoader(false);
        toggleRefreshing(true);
    } else {
        DOM.songList.replaceChildren();
        toggleLoader(true);
    }

    try {
        const freshSongs = await fetchSongs();
        if (JSON.stringify(freshSongs) !== shownSnapshot) showSongs(freshSongs);
    } catch (error) {
        console.error('Error fetching songs:', error)
        if (shownSnapshot) {
            showToast('No se pudo actualizar la lista');
        } else {
            displayErrorMessage('No se pudieron cargar las canciones.');
        }
    }
    finally {
        toggleLoader(false);
        toggleRefreshing(false);
    }
}

// Renders the cached songs, if any, and returns them serialized for comparison
// with the fresh copy (taken before rendering, since sorting reorders the array)
function showCachedSongs() {
    const cachedSongs = getCachedSongs();
    if (!cachedSongs) return null;

    const snapshot = JSON.stringify(cachedSongs);
    try {
        showSongs(cachedSongs);
        return snapshot;
    } catch (error) {
        // Fall back to a normal load rather than failing on every visit
        console.warn('Failed to render cached songs:', error);
        return null;
    }
}

function showSongs(newSongs) {
    const isFirstRender = !listenersAttached;
    songs = newSongs;
    populateFilterOptions(songs);
    // Also on refresh: a deep-linked language/band may exist only in the fresh data
    applyFiltersFromUrl({ restoreSearch: isFirstRender });
    applySort();
    if (isFirstRender) {
        // Last, so a failure above can't leave listeners for Retry to duplicate
        setupEventListeners();
        listenersAttached = true;
    }
}

function displayErrorMessage(message) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 3;
    cell.className = 'error-cell';

    const text = document.createElement('p');
    text.className = 'error-message';
    text.textContent = message;
    cell.appendChild(text);

    const retryButton = document.createElement('button');
    retryButton.type = 'button';
    retryButton.className = 'empty-state-action';
    retryButton.innerHTML = '<i class="fa-solid fa-rotate-right" aria-hidden="true"></i> Reintentar';
    retryButton.addEventListener('click', () => loadSongs());
    cell.appendChild(retryButton);

    row.appendChild(cell);
    DOM.songList.replaceChildren(row);
}

function setupEventListeners() {
    const applyFilters = () => {
        filterSongs(songs);
        syncFiltersToUrl();
    };

    initBandCombobox();
    setOnBandFilterChange(applyFilters);
    DOM.filters.language.addEventListener('change', () => {
        updateBandFilter(songs);
        applyFilters();
    });
    DOM.filters.search.addEventListener('input', debounce(applyFilters, 300));
    DOM.randomSongButton.addEventListener('click', () => displayRandomSong(songs));
    DOM.headers.band.addEventListener('click', () => sortSongs('band'));
    DOM.headers.title.addEventListener('click', () => sortSongs('title'));
    DOM.shareAppButton.addEventListener('click', shareApp);

    setOnClearFilters(() => {
        DOM.filters.language.value = '';
        setBandFilterValue('');
        DOM.filters.search.value = '';
        updateBandFilter(songs);
        applyFilters();
    });
}

// Language and band changes are written to the URL immediately, so re-reading
// them is safe at any time; the search box is only restored on the first
// render, because its debounce can leave the URL behind what was typed
function applyFiltersFromUrl({ restoreSearch }) {
    const params = new URLSearchParams(location.search);

    const language = params.get(URL_PARAMS.language);
    if ([...DOM.filters.language.options].some(option => option.value === language)) {
        DOM.filters.language.value = language;
    }

    // Only when it differs, so a refresh doesn't overwrite text being typed in
    // the band combobox; updateBandFilter drops it if that language lacks it
    const band = params.get(URL_PARAMS.band) ?? '';
    if (band !== getBandFilterValue()) setBandFilterValue(band);
    updateBandFilter(songs);

    // Only when the URL has a query: don't wipe what was typed while loading
    const query = params.get(URL_PARAMS.search);
    if (restoreSearch && query !== null) DOM.filters.search.value = query;
}

function syncFiltersToUrl() {
    // Start from the current query so unrelated params (e.g. utm_*) survive
    const params = new URLSearchParams(location.search);
    const values = {
        search: DOM.filters.search.value.trim(),
        language: DOM.filters.language.value,
        band: getBandFilterValue(),
    };
    for (const [filter, key] of Object.entries(URL_PARAMS)) {
        if (values[filter]) params.set(key, values[filter]);
        else params.delete(key);
    }
    const query = params.toString();
    history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

// Header click: toggle the direction (or switch key), then re-sort
function sortSongs(key) {
    updateSortDirection(key);
    applySort();
}

// Re-sort with the current key and direction, without toggling, and re-render
function applySort() {
    songs.sort(createComparer(currentSortKey));
    updateSortIndicators(currentSortKey);
    filterSongs(songs);
}

function updateSortDirection(key) {
    if (currentSortKey === key) {
        currentSortDirection = currentSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        currentSortKey = key;
        currentSortDirection = 'asc';
    }
}

function createComparer(key) {
    const collator = new Intl.Collator(undefined, { sensitivity: 'base' });
    const directionMultiplier = currentSortDirection === 'asc' ? 1 : -1;
    return (a, b) => {
        let result = collator.compare(a[key], b[key]) * directionMultiplier;
        if (result !== 0) return result;

        // Tiebreaker: compare on the other sort key(s)
        for (const altKey of sortKeys.filter(k => k !== currentSortKey)) {
            result = collator.compare(a[altKey], b[altKey]);
            if (result !== 0) return result;
        }
        return result;
    };
}

function updateSortIndicators(key) {
    DOM.headers.headerRow.querySelectorAll('th').forEach(header => {
        const indicator = header.querySelector('.sort-indicator');
        if (!indicator) return;
        indicator.className = 'sort-indicator';
        if (header.id === `${key}-header`) {
            indicator.classList.add(`sort-${currentSortDirection}`);
            header.setAttribute('aria-sort', currentSortDirection === 'asc' ? 'ascending' : 'descending');
        } else {
            header.removeAttribute('aria-sort');
        }
    });
}

function debounce(func, delay) {
    let debounceTimer;
    return (...args) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => func(...args), delay);
    };
}
