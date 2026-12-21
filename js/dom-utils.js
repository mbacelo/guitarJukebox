import { getBandFilterValue, setBandOptions, setBandFilterValue } from './band-combobox.js';

export const DOM = {
    songList: document.getElementById('song-list'),
    randomSongContainer: document.getElementById('random-song-container'),
    randomSongButton: document.getElementById('random-song-button'),
    shareAppButton: document.getElementById('share-app-button'),
    toast: document.getElementById('toast'),
    loader: document.getElementById('loader'),
    refreshStatus: document.getElementById('refresh-status'),
    songCount: document.getElementById('song-count'),
    tableContainer: document.querySelector('.table-container'),
    songTable: document.querySelector('.table-container table'),
    filters: {
        language: document.getElementById('language-filter'),
        band: document.getElementById('band-filter'),
        bandInput: document.getElementById('band-filter-input'),
        bandList: document.getElementById('band-filter-list'),
        bandClear: document.querySelector('#band-filter .combobox-clear'),
        search: document.getElementById('song-search')
    },
    headers: {
        band: document.getElementById('band-header'),
        title: document.getElementById('title-header'),
        headerRow: document.getElementById('songs-list-header')
    }
};

// Locale-aware, case- and accent-insensitive ordering for the table and the
// filter dropdowns alike, so "Ángeles" sorts with the A's, not after "Z"
export const collator = new Intl.Collator(undefined, { sensitivity: 'base' });

const APP_URL = 'https://mbacelo.github.io/guitarJukebox';
const TOAST_DURATION_MS = 2500;

// filterQuery: the active filters as a query string ('' when there are none)
export function shareApp(filterQuery) {
    shareLink({ title: 'Guitar Jukebox', url: filterQuery ? `${APP_URL}/?${filterQuery}` : APP_URL });
}

// Native share sheet where there is one; otherwise copy to the clipboard, and
// only if that fails hand the message to WhatsApp
async function shareLink({ title, text, url }) {
    if (navigator.share) {
        try {
            await navigator.share({ title, text, url });
            return;
        } catch (error) {
            if (error.name === 'AbortError') return;
        }
    }

    const message = text ? `${text}\n${url}` : url;
    try {
        await navigator.clipboard.writeText(message);
        showToast('Enlace copiado');
    } catch {
        openWhatsApp(message);
    }
}

function openWhatsApp(message) {
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
}

let toastTimer = null;

export function showToast(message) {
    DOM.toast.textContent = message;
    DOM.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => DOM.toast.classList.remove('is-visible'), TOAST_DURATION_MS);
}

export function createShareButton(song, { labeled = false } = {}) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = labeled ? 'share-song-button share-song-button--labeled' : 'share-song-button';
    button.setAttribute('aria-label', `Compartir “${song.title}” de ${song.band}`);
    const icon = '<i class="fa-solid fa-share-nodes" aria-hidden="true"></i>';
    button.innerHTML = labeled ? `${icon}Compartir` : icon;
    button.addEventListener('click', () => {
        shareLink({ title: song.title, text: `${song.title} – ${song.band}`, url: song.url });
    });
    return button;
}

// The notes icon is a button so it can be reached by keyboard; tooltip.js
// opens the note from data-tooltip on click, hover or focus + Enter. The note
// is in the label too, since screen readers don't announce the tooltip
export function createNotesButton(notes, placement) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tooltip-icon';
    button.setAttribute('aria-label', `Notas: ${notes}`);
    button.dataset.tooltip = notes;
    if (placement) button.dataset.tooltipPlacement = placement;
    button.innerHTML = '<i class="fa-solid fa-circle-info" aria-hidden="true"></i>';
    return button;
}

let emptyStateElement = null;
let onClearFiltersHandler = null;

export function setOnClearFilters(handler) {
    onClearFiltersHandler = handler;
}

function updateSongList(songs) {
    updateSongCount(songs.length);
    DOM.randomSongButton.disabled = songs.length === 0;

    if (songs.length === 0) {
        DOM.songList.replaceChildren();
        renderEmptyState();
        return;
    }

    hideEmptyState();

    const fragment = document.createDocumentFragment();

    songs.forEach(song => {
        const tr = document.createElement('tr');

        const bandCell = document.createElement('td');
        bandCell.className = 'cell-band';
        bandCell.textContent = song.band;
        tr.appendChild(bandCell);

        const songLinkCell = document.createElement('td');
        songLinkCell.className = 'cell-title';
        const songLink = document.createElement('a');
        songLink.href = song.url;
        songLink.target = '_blank';
        songLink.rel = 'noopener noreferrer';
        songLink.textContent = song.title;
        songLinkCell.appendChild(songLink);

        if (song.notes) songLinkCell.appendChild(createNotesButton(song.notes));

        tr.appendChild(songLinkCell);

        const shareCell = document.createElement('td');
        shareCell.className = 'cell-share';
        const shareButton = createShareButton(song);
        shareCell.appendChild(shareButton);
        tr.appendChild(shareCell);

        fragment.appendChild(tr);
    });

    DOM.songList.replaceChildren(fragment);
}

function updateSongCount(count) {
    if (!DOM.songCount) return;
    DOM.songCount.textContent = count === 1 ? '1 canción' : `${count} canciones`;
}

function renderEmptyState() {
    if (!DOM.tableContainer) return;
    if (emptyStateElement?.isConnected) return;

    if (DOM.songTable) {
        DOM.songTable.style.display = 'none';
    }

    emptyStateElement = document.createElement('div');
    emptyStateElement.className = 'empty-state';
    emptyStateElement.innerHTML = `
        <div class="empty-state-icon"><i class="fa-solid fa-magnifying-glass-minus" aria-hidden="true"></i></div>
        <p class="empty-state-message">Ninguna canción coincide con la búsqueda.</p>
        <button type="button" class="empty-state-action">Limpiar filtros</button>
    `;

    const action = emptyStateElement.querySelector('.empty-state-action');
    action.addEventListener('click', () => onClearFiltersHandler?.());

    DOM.tableContainer.appendChild(emptyStateElement);
}

function hideEmptyState() {
    emptyStateElement?.remove();
    emptyStateElement = null;
    if (DOM.songTable) {
        DOM.songTable.style.display = '';
    }
}

export function toggleLoader(isLoading) {
    DOM.loader.style.display = isLoading ? 'block' : 'none';
}

export function toggleRefreshing(isRefreshing) {
    DOM.refreshStatus.hidden = !isRefreshing;
}

export function filterSongs(songs) {
    updateSongList(getFilteredSongs(songs));
}

export function normalizeString(str) {
    return str.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function getFilteredSongs(songs) {
    const searchTerms = normalizeString(DOM.filters.search.value).split(/\s+/).filter(Boolean);
    const bandFilterValue = getBandFilterValue();
    const languageFilterValue = DOM.filters.language.value;

    return songs.filter(song => {
        if (bandFilterValue && song.band !== bandFilterValue) return false;
        if (languageFilterValue && song.language !== languageFilterValue) return false;
        if (searchTerms.length > 0 && !matchesSearch(song, searchTerms)) return false;
        return true;
    });
}

// Every word has to appear in the title or the band, so "clapton tears"
// finds "Tears in heaven"
function matchesSearch(song, terms) {
    const haystack = normalizeString(`${song.title} ${song.band}`);
    return terms.every(term => haystack.includes(term));
}

export function populateFilterOptions(songs) {
    updateLanguageFilter(songs);
    updateBandFilter(songs);
}

export function updateBandFilter(songs) {
    const language = DOM.filters.language.value;
    const uniqueBands = getSortedUniqueValues(songs, 'band').filter(band => {
        return language === '' || songs.some(song => song.band === band && song.language === language);
    });

    setBandOptions(uniqueBands);

    const currentBand = getBandFilterValue();
    if (currentBand && !uniqueBands.includes(currentBand)) {
        setBandFilterValue('');
    }
}

function updateLanguageFilter(songs) {
    const selectedLanguage = DOM.filters.language.value;

    const allOption = document.createElement('option');
    allOption.value = '';
    allOption.textContent = 'Todos';

    const options = getSortedUniqueValues(songs, 'language').map(language => {
        const option = document.createElement('option');
        option.value = language;
        option.textContent = language;
        return option;
    });

    DOM.filters.language.replaceChildren(allOption, ...options);

    // Rebuilding the options resets the select; keep the choice when a refreshed
    // song list still has that language
    if (options.some(option => option.value === selectedLanguage)) {
        DOM.filters.language.value = selectedLanguage;
    }
}

function getSortedUniqueValues(objectList, key) {
    return [...new Set(objectList.map(entity => entity[key]))]
        .filter(value => value !== '')
        .sort(collator.compare);
}
