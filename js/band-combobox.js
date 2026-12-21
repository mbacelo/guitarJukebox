import { DOM, normalizeString } from './dom-utils.js';

const ALL_LABEL = 'Todos';

let bandOptions = [];
let highlightedIndex = -1;
let onChange = null;

export function setOnBandFilterChange(handler) {
    onChange = handler;
}

export function getBandFilterValue() {
    return DOM.filters.bandInput.dataset.value || '';
}

export function setBandFilterValue(value) {
    DOM.filters.bandInput.dataset.value = value;
    DOM.filters.bandInput.value = value || ALL_LABEL;
    DOM.filters.band.classList.toggle('has-value', !!value);
}

export function setBandOptions(bands) {
    bandOptions = bands;
}

export function initBandCombobox() {
    const input = DOM.filters.bandInput;
    const list = DOM.filters.bandList;
    const clear = DOM.filters.bandClear;
    const container = DOM.filters.band;

    // Always the full list: filtering by the selected name would hide the
    // other artists; typing (which replaces the selected text) narrows it
    const open = () => {
        renderList('');
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        container.classList.add('is-open');
    };

    const close = () => {
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
        container.classList.remove('is-open', 'is-typing');
        highlightedIndex = -1;
        input.value = getBandFilterValue() || ALL_LABEL;
    };

    const commit = (value) => {
        setBandFilterValue(value);
        close();
        onChange?.();
    };

    input.addEventListener('focus', () => { open(); input.select(); });
    input.addEventListener('click', () => { open(); input.select(); });

    input.addEventListener('input', () => {
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        container.classList.add('is-open');
        container.classList.toggle('is-typing', input.value.length > 0);
        highlightedIndex = -1;
        input.removeAttribute('aria-activedescendant');
        renderList(input.value);
    });

    input.addEventListener('keydown', (event) => {
        const visible = !list.hidden;
        const items = list.querySelectorAll('.combobox-option');
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!visible) { open(); return; }
            highlightedIndex = Math.min(items.length - 1, highlightedIndex + 1);
            updateHighlight(items);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (!visible) { open(); return; }
            highlightedIndex = Math.max(0, highlightedIndex - 1);
            updateHighlight(items);
        } else if (event.key === 'Enter') {
            if (!visible) return;
            event.preventDefault();
            if (highlightedIndex >= 0 && items[highlightedIndex]) {
                commit(items[highlightedIndex].dataset.value);
                return;
            }
            // No highlight: commit the top match if the user has typed a query
            const topMatch = container.classList.contains('is-typing')
                ? list.querySelector('.combobox-option:not(.combobox-option--all)')
                : null;
            if (topMatch) {
                commit(topMatch.dataset.value);
            } else {
                close();
            }
        } else if (event.key === 'Escape' && visible) {
            event.preventDefault();
            close();
        }
    });

    // Focus moved to another control: Tab, or the phone keyboard's next/previous
    // arrows. Clicks elsewhere on the page are handled by the listener below
    container.addEventListener('focusout', (event) => {
        if (event.relatedTarget && !container.contains(event.relatedTarget)) close();
    });

    // No refocus afterwards: that would reopen the list (and the phone keyboard)
    clear.addEventListener('click', (event) => {
        event.preventDefault();
        commit('');
    });

    list.addEventListener('mousedown', (event) => {
        const option = event.target.closest('.combobox-option');
        if (!option) return;
        event.preventDefault();
        commit(option.dataset.value);
    });

    document.addEventListener('click', (event) => {
        if (!container.contains(event.target)) close();
    });
}

function updateHighlight(items) {
    const input = DOM.filters.bandInput;
    input.removeAttribute('aria-activedescendant');
    items.forEach((item, index) => {
        item.classList.toggle('is-highlighted', index === highlightedIndex);
        if (index === highlightedIndex) {
            item.scrollIntoView({ block: 'nearest' });
            input.setAttribute('aria-activedescendant', item.id);
        }
    });
}

function renderList(query) {
    const list = DOM.filters.bandList;
    const normalizedQuery = normalizeString(query);
    const matches = bandOptions.filter(band => normalizeString(band).includes(normalizedQuery));

    const fragment = document.createDocumentFragment();

    const selectedValue = getBandFilterValue();

    const allOption = document.createElement('li');
    allOption.className = 'combobox-option combobox-option--all';
    allOption.id = 'band-option-all';
    allOption.dataset.value = '';
    allOption.setAttribute('role', 'option');
    allOption.setAttribute('aria-selected', String(selectedValue === ''));
    allOption.textContent = ALL_LABEL;
    fragment.appendChild(allOption);

    if (matches.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'combobox-empty';
        empty.textContent = 'Sin resultados';
        fragment.appendChild(empty);
    } else {
        matches.forEach((band, index) => {
            const option = document.createElement('li');
            option.className = 'combobox-option';
            option.id = `band-option-${index}`;
            option.dataset.value = band;
            option.setAttribute('role', 'option');
            option.setAttribute('aria-selected', String(band === selectedValue));
            option.textContent = band;
            fragment.appendChild(option);
        });
    }

    list.replaceChildren(fragment);
}
