// Mounts the real Auralyne wildlife engine (same code as the desktop app's
// PixelWildlife decor) into the site hero. The engine reads its palette from
// documentElement.dataset.theme ("dark-nature"/"light-nature") while the site
// toggles html.dark — this bridges the two and follows live theme changes.
import { mountWildlife, setWildlifeSpecies } from './engine/PixelWildlife.js';
import { CONFIG } from './engine/wildlife/config.js';

function syncWildlifeTheme() {
    document.documentElement.dataset.theme =
        document.documentElement.classList.contains('dark') ? 'dark-nature' : 'light-nature';
}

syncWildlifeTheme();
window.addEventListener('auralyne-theme-change', syncWildlifeTheme);

// Mobile/touch: fewer animals and no blurred bokeh layer — the fullscreen
// CSS blur is a GPU recomposite per frame and made scrolling visibly janky
// on phones (same class of bug as the old drop-shadow filter).
const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
const smallScreen = window.matchMedia('(max-width: 860px)').matches;
if (coarsePointer || smallScreen) {
    CONFIG.density = 0.3;
    CONFIG.bokeh = false;
}

const host = document.getElementById('wildlife-host');
if (host) {
    mountWildlife(host);
    const fauna = new URLSearchParams(location.search).get('fauna');
    if (fauna) setWildlifeSpecies(fauna);
}
