import { DOM, getFilteredSongs, createShareButton, createNotesButton } from './dom-utils.js';

const RETURNED_SONGS_KEY = 'returnedSongsUrls';

export function displayRandomSong(songs) {
    const filteredSongs = getFilteredSongs(songs);
    if (filteredSongs.length === 0) return;

    const randomSong = pickRandomSong(filteredSongs, songs);

    DOM.randomSongContainer.classList.remove('random-song-animation');
    void DOM.randomSongContainer.offsetWidth;

    const card = document.createElement('div');
    card.className = 'random-song-card';

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'card-close';
    closeButton.setAttribute('aria-label', 'Cerrar canción al azar');
    closeButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
    closeButton.addEventListener('click', dismissRandomSong);
    card.appendChild(closeButton);

    const title = document.createElement('div');
    title.className = 'card-title';
    title.textContent = randomSong.title;

    if (randomSong.notes) title.appendChild(createNotesButton(randomSong.notes, 'bottom-end'));

    card.appendChild(title);

    const byline = document.createElement('div');
    byline.className = 'card-byline';

    const band = document.createElement('span');
    band.className = 'card-band';
    band.textContent = `de ${randomSong.band}`;
    byline.appendChild(band);

    card.appendChild(byline);

    const meta = document.createElement('div');
    meta.className = 'card-meta';

    const link = document.createElement('a');
    link.className = 'card-link';
    link.href = randomSong.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Ver acordes →';
    meta.appendChild(link);

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const shareButton = createShareButton(randomSong, { labeled: true });
    actions.appendChild(shareButton);

    meta.appendChild(actions);
    card.appendChild(meta);

    DOM.randomSongContainer.replaceChildren(card);

    DOM.randomSongContainer.classList.add('random-song-animation');
}

function dismissRandomSong() {
    DOM.randomSongContainer.classList.remove('random-song-animation');
    DOM.randomSongContainer.replaceChildren();
    // The close button just left the page; don't drop keyboard focus to the top
    DOM.randomSongButton.focus();
}

function pickRandomSong(filteredSongs, fullSongsList) {
    const storedUrls = loadReturnedUrls();
    const lastShownUrl = storedUrls.at(-1);
    // Forget songs no longer in the list (an edited link, a deleted row), so
    // they don't count towards having shown every song
    const currentUrls = new Set(fullSongsList.map(song => song.url));
    let returnedUrls = storedUrls.filter(url => currentUrls.has(url));

    if (returnedUrls.length >= fullSongsList.length) {
        returnedUrls = [];
    }

    let remainingSongs = filteredSongs.filter(song => !returnedUrls.includes(song.url));

    if (remainingSongs.length === 0) {
        const filteredUrls = new Set(filteredSongs.map(song => song.url));
        returnedUrls = returnedUrls.filter(url => !filteredUrls.has(url));
        remainingSongs = filteredSongs;
    }

    // Starting over can draw the song already on screen, which looks like the
    // button did nothing: skip it unless it's the only choice
    if (remainingSongs.length > 1) {
        remainingSongs = remainingSongs.filter(song => song.url !== lastShownUrl);
    }

    const randomSong = remainingSongs[Math.floor(Math.random() * remainingSongs.length)];
    returnedUrls.push(randomSong.url);
    saveReturnedUrls(returnedUrls);

    return randomSong;
}

function loadReturnedUrls() {
    try {
        const stored = localStorage.getItem(RETURNED_SONGS_KEY);
        const urls = stored ? JSON.parse(stored) : [];
        return Array.isArray(urls) ? urls : [];
    } catch (error) {
        console.warn('Failed to load from localStorage:', error);
        return [];
    }
}

function saveReturnedUrls(urls) {
    try {
        localStorage.setItem(RETURNED_SONGS_KEY, JSON.stringify(urls));
    } catch (error) {
        console.warn('Failed to save to localStorage:', error);
    }
}
