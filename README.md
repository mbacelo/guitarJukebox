# Guitar Jukebox 🎸

A Progressive Web App for browsing a curated list of guitar songs — search by song or artist, filter by language, sort the list, and let it pick a random song when you can't decide what to play. The interface is in Spanish.

**Live app:** https://mbacelo.github.io/guitarJukebox

![Guitar Jukebox](images/socialMediaCover.png)

## Features

- **Search & filters** — one search box matches song titles and artists. It's accent-insensitive (`song` matches `sóng`) and every word has to match, so `clapton tears` finds *Tears in heaven*. Language and artist (searchable combobox) filters narrow it further; the artist options follow the selected language.
- **Instant load** — the song list from the last visit shows immediately while a fresh copy loads from the sheet in the background (an "Actualizando…" label shows meanwhile); the list re-renders only if something changed, so sheet edits appear a few seconds after opening. If the sheet can't be reached, the saved list stays.
- **Linkable views** — the filters are mirrored in the URL (`?q=…&idioma=…&artista=…`), so a filtered view survives a reload and can be bookmarked or linked to.
- **Sorting** — click the Band or Song Title header to sort; click again to flip direction. Comparison is locale-aware (`Intl.Collator`, base sensitivity) with a secondary sort on the other column.
- **Random song** — picks from the currently filtered list and remembers what it already showed (in `localStorage`) so it doesn't repeat until the pool runs out.
- **Sharing** — share the app or a song (title, artist and link) via the Web Share API. Where that isn't available the link is copied to the clipboard, with WhatsApp as a last resort.
- **Notes** — songs with notes show an info icon with a tooltip (hover, or tap on touch screens).
- **Installable** — PWA manifest plus a minimal service worker, so it can be installed to a home screen or desktop.

## Getting started

There is no build step and no dependencies to install — it's plain ES modules, HTML, and CSS. But a local server is required: ES modules don't load over `file://`, and the app detects localhost to decide where to get its data.

```bash
# Python
python -m http.server 8000

# or Node
npx serve
```

Then open http://localhost:8000.

On `localhost` (or `127.0.0.1`) the app loads sample songs from [test-songs-data.js](js/test-songs-data.js) instead of calling the live API, so you can develop offline. Edit that file to try different scenarios — it already includes a few edge cases like an absurdly long band name, an accented title, and a title that arrives as a number (as Google Sheets does with cells like `1979`). Anywhere else, songs come from a Google Apps Script endpoint (see [api.js](js/api.js)).

## Project structure

```
index.html            Markup and CDN dependencies; boots the app via initApp()
manifest.json         PWA manifest
serviceWorker.js      Pass-through service worker (exists to make the app installable)
css/style.css         All styles
js/
  api.js              Data fetching (live API, or test data on localhost); coerces every field to text; caches the last list
  event-handlers.js   Entry point: initApp(), event wiring, sorting, debounced search, URL sync
  dom-utils.js        DOM references, rendering, filtering helpers, sharing
  band-combobox.js    Searchable band filter with keyboard navigation
  random-song.js      Random picker and its localStorage bookkeeping
  test-songs-data.js  Sample data used during local development
```

Each song looks like this:

```javascript
{
  title: 'Song01',
  band: 'Band1',
  language: 'Inglés',
  url: 'https://example.com/song1',  // chords/tabs
  notes: 'Optional; shown in a tooltip'
}
```

## External dependencies

Loaded from CDNs with pinned versions and SRI hashes:

- [Font Awesome](https://fontawesome.com/) 7.3.1 — icons
- [Floating UI](https://floating-ui.com/) 1.8 — note tooltip positioning
- Google Fonts (Playfair Display, Inter)
- Google Tag Manager — analytics

When bumping a version, recompute the integrity hash:

```bash
curl -sL <url> | openssl dgst -sha384 -binary | openssl base64 -A
```

## Deployment

Deployed straight from the repository to GitHub Pages — no build, so pushing the files is the deploy.
