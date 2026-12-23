# auralyne.github.io

Site officiel d'Auralyne — IA locale, open source et gratuite sur PC.

- Page principale : https://auralyne.github.io/
- Téléchargement : https://auralyne.github.io/download.html
- Code source de l'app : https://github.com/auralyne/auralyne

## Build & SEO

Site statique déployé par GitHub Pages (push sur `main` → racine du repo).

- `node build-i18n.mjs` — régénère les 76 pages localisées (8 langues),
  `sitemap.xml` avec alternates hreflang, puis **valide le sitemap**
  (le build échoue si le XML est invalide ou pointe vers une page absente).
- `node validate-sitemap.mjs` — validation seule ; `--live` ajoute un
  HEAD-check des 76 URLs sur la production.
- `robots.txt` autorise tout et pointe vers `sitemap.xml`.
