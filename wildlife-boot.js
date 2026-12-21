// Mounts the real Auralyne wildlife engine (same code as the desktop app's
// PixelWildlife decor) into the site hero. The engine reads its palette from
// documentElement.dataset.theme ("dark-nature"/"light-nature") while the site
// toggles html.dark — this bridges the two and follows live theme changes.
import { mountWildlife, setWildlifeSpecies } from './engine/PixelWildlife.js';

function syncWildlifeTheme() {
    document.documentElement.dataset.theme =
        document.documentElement.classList.contains('dark') ? 'dark-nature' : 'light-nature';
}

syncWildlifeTheme();
window.addEventListener('auralyne-theme-change', syncWildlifeTheme);

const host = document.getElementById('wildlife-host');
if (host) {
    mountWildlife(host);
    const fauna = new URLSearchParams(location.search).get('fauna');
    if (fauna) setWildlifeSpecies(fauna);
}
