# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Application Overview

Guitar Jukebox is a Progressive Web App (PWA) for managing and displaying a curated list of guitar songs. The app fetches song data from a Google Apps Script API and provides filtering, sorting, and random song selection features.

## Architecture

### Module Structure

The codebase follows an ES6 module pattern. The HTML loads `event-handlers.js` and calls `initApp()`; the rest of the modules are pulled in via the import graph.

- **api.js**: Data fetching layer
  - Fetches songs from Google Apps Script API in production
  - On localhost, dynamically imports `test-songs-data.js` (test data is not shipped in production loads)
  - `normalizeSongs` coerces every field to trimmed text (Google Sheets sends number-like cells such as `1979` as numbers) and drops rows without a title, a band or an http(s) `url` (an empty link would open the app itself, and the random picker keys on it), logging how many it skipped, so the rest of the app can assume strings
  - `fetchSongs` throws when no valid row is left (e.g. a renamed sheet column), so an empty list never replaces the cache
  - Every successful fetch is saved to localStorage (key: `cachedSongs`); `getCachedSongs()` reads it back (normalized) for the instant first render, or returns null if there's none or it's empty
  - API URL: `https://script.google.com/macros/s/AKfycbyYOOuMhFxVgppb_ZmnsB4MgbVfDuxR0WMdKfoN-BbFD1cHSFq75mupaP6yz9PXHspc/exec`

- **dom-utils.js**: Rendering + shared filter/render helpers
  - Exports the `DOM` object containing all DOM element references
  - Song list rendering, empty state, language filter, share button factory
  - Sharing: Web Share API (title + "title – band" text + url) → clipboard copy with a toast → WhatsApp as a last resort
  - `getFilteredSongs` / `filterSongs` (reads filter values, returns filtered songs)
  - `normalizeString` (NFD + diacritic strip) for accent-insensitive search
  - `collator` (`Intl.Collator`, base sensitivity), shared by the table sort and the filter dropdowns
  - `createNotesButton` renders the notes icon as a `<button class="tooltip-icon">` (keyboard-reachable), used by the table and the random-song card; the note is also in its `aria-label`, since screen readers don't announce the tooltip
  - `shareApp(filterQuery)` shares the app URL plus the active filters, so a filtered view can be shared from the installed app (which has no address bar)
  - The title cell's link is stretched over the whole cell (`::after`), so the cell is the tap target; the share and notes buttons have invisible 40px hit areas

- **band-combobox.js**: The searchable band-filter combobox
  - Self-contained component with its own keyboard nav and option list
  - Exposes `initBandCombobox`, `setBandFilterValue`, `getBandFilterValue`, `setBandOptions`, `setOnBandFilterChange`
  - The list closes on a click outside or when focus moves to another control (Tab, the phone keyboard's next/previous arrows); the clear button doesn't refocus the input, which would reopen the list and the phone keyboard

- **tooltip.js**: Note tooltips
  - `initTooltips()` (called once from `initApp`) creates one shared tooltip and wires it by event delegation, so freshly rendered icons need no setup
  - Floating UI is read from `window.FloatingUIDOM` inside `initTooltips()`, not at import time: if the CDN script fails, notes just don't open instead of the whole module graph failing
  - Any `.tooltip-icon` with a `data-tooltip` attribute gets one; `data-tooltip-placement` pins a side (the random-song card uses `bottom-end`), otherwise Floating UI's `autoPlacement` picks the roomiest side
  - Opens on mouse hover (stays open while hovering the tooltip) or on tap; closes on tapping the icon again, tapping elsewhere, Escape, or when its icon is re-rendered away

- **random-song.js**: Random song picker
  - Renders the random-song card
  - Tracks shown songs in localStorage (key: `returnedSongsUrls`) to avoid repetition; URLs no longer in the list are ignored, and the song last shown is never drawn twice in a row unless it's the only choice
  - Closing the card moves focus back to the random-song button

- **event-handlers.js**: Application initialization and event management
  - Entry point via `initApp()` function
  - `loadSongs()` is stale-while-revalidate: renders the cached songs immediately (with an "Actualizando…" label), then `refreshSongs()` fetches the sheet and re-renders only if the fresh list differs from `shownSnapshot`. If the fetch fails it keeps the shown list and shows a toast; with nothing shown it shows the error + Retry
  - `refreshSongs()` also runs when the app comes back to the foreground (`visibilitychange`, if the last fetch is over a minute old) and when the connection returns (`online`): phones resume an installed app rather than reload it. One fetch at a time
  - `songs` and the sort state are module-level, so handlers see the latest list after a refresh; `applySort()` re-sorts without toggling, `sortSongs(key)` toggles (header clicks only)
  - Registers service worker for PWA functionality
  - Wires up filter, search, sort, and random-song event listeners
  - Implements sorting with Intl.Collator for locale-aware comparisons
  - Uses debouncing (300ms) for the search input
  - Mirrors the filters in the URL query (`q`, `idioma`, `artista`) via `history.replaceState`, and restores them on load
  - Event listeners are attached once, last in the first successful `showSongs()`, so a failed load can't leave a set behind for Retry to duplicate

### Data Flow

1. `initApp()` in event-handlers.js initializes the app
2. `getCachedSongs()` returns the list saved on the last visit, if any, and `showSongs()` renders it right away
3. `fetchSongs()` from api.js retrieves, normalizes and caches fresh song data; `showSongs()` runs again only if it differs from what's shown
4. `showSongs()`: `populateFilterOptions()` fills the dropdowns (keeping the current selection), then `applyFiltersFromUrl()` restores language/band from the query string on every render (a deep-linked artist may exist only in the fresh data) and the search text on the first render only (its debounce can leave the URL behind)
5. `applySort()` sorts and renders the list via `filterSongs()`
6. On the first render only, `setupEventListeners()` wires the UI; user interactions re-filter/sort and update the URL

### Song Data Model

Each song object has the following structure:
```javascript
{
  title: string,      // Song title
  band: string,       // Band/artist name
  language: string,   // Song language
  url: string,        // Link to chords/tabs
  notes?: string      // Optional notes (shown in tooltip)
}
```

### Key Features

**Filtering System**:
- Language filter updates band filter options dynamically
- Band filter shows only bands that have songs in the selected language
- The search box matches title and band, accent-insensitive (e.g., "song" matches "sóng"); every word must match, so "clapton tears" finds "Tears in heaven". Notes are deliberately not searched (they're the player's private chord notes)
- Filters work together to narrow down the song list

**Interface language**:
- The UI is in Spanish (`<html lang="es">`); data values such as language names come from the sheet as-is

**Random Song Selection**:
- Tracks returned songs in localStorage to avoid repetition
- Resets when all songs have been shown
- Works with filtered song lists
- If all filtered songs have been shown, allows re-showing from filtered set

**Sorting**:
- Sortable by band or title (click column headers)
- Toggle between ascending/descending
- Uses locale-aware collation with base sensitivity
- Secondary sort by alternate column when primary values match

**Service Worker**:
- Minimal pass-through service worker (no caching of its own)
- Exists solely to make the app installable as a PWA
- All fetches go to the network; the browser's HTTP cache handles the app's own files. The songs API responds `no-store`, so the song list is cached by the app itself in localStorage (see `cachedSongs` above)
- It only works while online: opening the installed app offline still fails, since the page itself isn't cached

## Development

### Local Development

The app automatically detects localhost and uses test data from `test-songs-data.js` instead of making API calls. A local server is required (ES modules and the localhost detection don't work over `file://`):

```bash
# Using Python
python -m http.server 8000

# Using Node.js
npx serve
```

### Testing with Mock Data

To test with different scenarios, modify `test-songs-data.js`. The test data includes edge cases like long band names and special characters.

### Important Implementation Notes

- **Unicode Normalization**: The search uses NFD normalization and removes diacritics (`normalizeString` in `dom-utils.js`) to enable accent-insensitive matching.

- **LocalStorage Usage**: The random song feature stores returned song URLs under the key `returnedSongsUrls` (see `random-song.js`), and `api.js` stores the last fetched song list under `cachedSongs`. The cache applies on localhost too, so after editing `test-songs-data.js` the old list shows for ~500ms before the fresh one replaces it.

- **Filter Dependencies**: The language filter change triggers both band filter update and song filtering. This ensures band options are always relevant to the selected language.

## External Dependencies

- **Font Awesome 7.3.1**: Icons (guitar icon, info tooltips)
- **Floating UI 1.8** (`@floating-ui/core` + `@floating-ui/dom` UMD builds, global `FloatingUIDOM`): Tooltip positioning for song notes

CDN `<link>`/`<script>` tags use pinned versions with SRI (`integrity` + `crossorigin`) attributes. When bumping a version, recompute the hash: `curl -sL <url> | openssl dgst -sha384 -binary | openssl base64 -A`.

## Deployment

The app is deployed to GitHub Pages:
- Production URL: `https://mbacelo.github.io/guitarJukebox`
- PWA manifest configured for standalone display mode
- Icons available in multiple sizes (32x32 to 512x512) in `images/icons/`
