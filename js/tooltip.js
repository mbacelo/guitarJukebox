const HIDE_DELAY_MS = 150;
const ARROW_SIZE = 8;

let tooltip;
let content;
let arrowElement;
let reference = null;
let stopAutoUpdate = null;
let hideTimer = null;
// Floating UI's UMD global, read at init rather than import time: if its CDN
// script fails to load, notes just don't open instead of the app not starting
let floating;

// One shared tooltip for every `.tooltip-icon`, wired by delegation so icons
// rendered later need no setup. The text comes from the icon's data-tooltip;
// data-tooltip-placement pins a side, otherwise it opens where there's most room
export function initTooltips() {
    floating = window.FloatingUIDOM;
    if (!floating) {
        console.warn('Floating UI not loaded; note tooltips are disabled');
        return;
    }

    tooltip = document.createElement('div');
    tooltip.className = 'tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.hidden = true;
    content = document.createElement('div');
    arrowElement = document.createElement('div');
    arrowElement.className = 'tooltip-arrow';
    tooltip.append(content, arrowElement);
    document.body.append(tooltip);

    // Mouse: hover the icon; the tooltip stays open while the pointer is over it
    document.addEventListener('pointerover', event => {
        if (event.pointerType !== 'mouse') return;
        const icon = event.target.closest('.tooltip-icon');
        if (icon) show(icon);
        else if (tooltip.contains(event.target)) clearTimeout(hideTimer);
    });
    document.addEventListener('pointerout', event => {
        if (event.pointerType !== 'mouse') return;
        if (event.target.closest('.tooltip-icon') || tooltip.contains(event.target)) scheduleHide();
    });

    // Touch: tap an icon to open, tap it again or anywhere else to close. A
    // mouse click on the open note's icon keeps it, since hovering opened it
    document.addEventListener('click', event => {
        const icon = event.target.closest('.tooltip-icon');
        if (!icon) {
            if (!tooltip.contains(event.target)) hide();
        } else if (icon !== reference) {
            show(icon);
        } else if (event.pointerType !== 'mouse') {
            hide();
        }
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') hide();
    });
}

function show(icon) {
    clearTimeout(hideTimer);
    if (icon === reference) return;
    hide();
    reference = icon;
    content.textContent = icon.dataset.tooltip;
    tooltip.hidden = false;
    stopAutoUpdate = floating.autoUpdate(icon, tooltip, updatePosition);
}

function hide() {
    clearTimeout(hideTimer);
    stopAutoUpdate?.();
    stopAutoUpdate = null;
    reference = null;
    tooltip.hidden = true;
}

function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, HIDE_DELAY_MS);
}

async function updatePosition() {
    const target = reference;
    // The song list re-renders under an open tooltip when a filter changes
    if (!target.isConnected) return hide();

    const { computePosition, offset, flip, autoPlacement, shift, arrow } = floating;
    const pinnedPlacement = target.dataset.tooltipPlacement;
    const { x, y, placement, middlewareData } = await computePosition(target, tooltip, {
        placement: pinnedPlacement ?? 'top',
        middleware: [
            offset(ARROW_SIZE),
            pinnedPlacement ? flip() : autoPlacement(),
            shift({ padding: 8 }),
            arrow({ element: arrowElement }),
        ],
    });
    if (target !== reference) return;

    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
    tooltip.dataset.side = placement.split('-')[0];

    const { x: arrowX, y: arrowY } = middlewareData.arrow;
    arrowElement.style.left = arrowX != null ? `${arrowX}px` : '';
    arrowElement.style.top = arrowY != null ? `${arrowY}px` : '';
}
