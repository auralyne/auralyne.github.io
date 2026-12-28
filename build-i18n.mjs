#!/usr/bin/env node
/* Prerenders one static HTML page per language so every locale has a real
   URL (/fr/, /de/download.html, …) for SEO + hreflang. Run from the site
   root: `node build-i18n.mjs`. English pages are written back in place;
   other locales go to /<lang>/. Also regenerates sitemap.xml. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { validateSitemap } from "./validate-sitemap.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const BASE = "https://auralyne.github.io";

/* ---- load the translation dictionary out of i18n.js ---- */
const i18nCode = readFileSync(join(ROOT, "i18n.js"), "utf8");
const sandbox = {
    window: {},
    document: { addEventListener() {}, documentElement: {}, querySelectorAll: () => [], getElementById: () => null, title: "", body: null },
    localStorage: { getItem: () => null, setItem() {} },
    navigator: { languages: ["en"], language: "en" },
    location: { pathname: "/" },
    CustomEvent: class {},
    console,
};
vm.createContext(sandbox);
vm.runInContext(i18nCode, sandbox);
const { dict: DICT, supported: SUPPORTED } = sandbox.window.AuralyneI18n;
if (!DICT || !SUPPORTED) throw new Error("could not load DICT from i18n.js");

/* same fallback chain as the runtime t() */
function t(lang, key) {
    const pack = DICT[lang] || DICT.en;
    const fallback = DICT.en[key] !== undefined ? DICT.en[key]
        : DICT.fr[key] !== undefined ? DICT.fr[key] : key;
    return pack[key] !== undefined ? pack[key] : fallback;
}

const PAGES = [
    { file: "index.html", slug: "", titleKey: "meta.title", descKey: "meta.desc.index" },
    { file: "download.html", slug: "download.html", titleKey: "meta.dlTitle", descKey: "meta.desc.download" },
    { file: "contact.html", slug: "contact.html", titleKey: "meta.title.contact", descKey: "meta.desc.contact" },
    { file: "privacy.html", slug: "privacy.html", titleKey: "meta.title.privacy", descKey: "meta.desc.privacy" },
    { file: "telemetry.html", slug: "telemetry.html", titleKey: "meta.title.telemetry", descKey: "meta.desc.telemetry", langs: ["en", "fr"] },
    { file: "metrics.html", slug: "metrics.html", titleKey: "meta.title.metrics", descKey: "meta.desc.metrics", langs: ["en", "fr"] },
    { file: "cookies.html", slug: "cookies.html", titleKey: "meta.title.cookies", descKey: "meta.desc.cookies" },
    { file: "legal-notice.html", slug: "legal-notice.html", titleKey: "meta.title.legal", descKey: "meta.desc.legal" },
    { file: "terms.html", slug: "terms.html", titleKey: "meta.title.terms", descKey: "meta.desc.terms", langs: ["en", "fr"] },
    /* New SEO pages — English + French only for now (partial rollout). */
    { file: "features.html", slug: "features.html", titleKey: "fx.seoTitle", descKey: "fx.seoDesc", langs: ["en", "fr"] },
    { file: "changelog.html", slug: "changelog.html", titleKey: "cl.seoTitle", descKey: "cl.seoDesc", langs: ["en", "fr"] },
    { file: "guides/what-is-local-ai.html", slug: "guides/what-is-local-ai.html", titleKey: "gd.seoTitle", descKey: "gd.seoDesc", langs: ["en", "fr"], schema: "TechArticle" },
    { file: "blog.html", slug: "blog.html", titleKey: "bl.seoTitle", descKey: "bl.seoDesc", langs: ["en", "fr"] },
    { file: "blog/auralyne-flow.html", slug: "blog/auralyne-flow.html", titleKey: "ba.seoTitle", descKey: "ba.seoDesc", langs: ["en", "fr"], schema: "Article" },
    { file: "blog/why-auralyne.html", slug: "blog/why-auralyne.html", titleKey: "bw.seoTitle", descKey: "bw.seoDesc", langs: ["en", "fr"], schema: "Article" },
    { file: "blog/local-ai-in-practice.html", slug: "blog/local-ai-in-practice.html", titleKey: "bf.seoTitle", descKey: "bf.seoDesc", langs: ["en", "fr"], schema: "Article" },
    { file: "blog/qwen4-35b-a3b.html", slug: "blog/qwen4-35b-a3b.html", titleKey: "bq.seoTitle", descKey: "bq.seoDesc", langs: ["en", "fr"], schema: "Article" },
    { file: "blog/muse-glimmer-30b.html", slug: "blog/muse-glimmer-30b.html", titleKey: "bg.seoTitle", descKey: "bg.seoDesc", langs: ["en", "fr"], schema: "Article" },
    { file: "blog/auralyne-vs-local-ai-apps.html", slug: "blog/auralyne-vs-local-ai-apps.html", titleKey: "bv.seoTitle", descKey: "bv.seoDesc", langs: ["en", "fr"], schema: "Article" },
];

/* slug → set of languages that have a prerendered page (for link fixing) */
const PAGE_LANGS = new Map();
for (const p of PAGES) PAGE_LANGS.set(p.slug, new Set(p.langs || SUPPORTED));

const OG_LOCALE = { fr: "fr_FR", en: "en_US", es: "es_ES", de: "de_DE", pt: "pt_BR", hi: "hi_IN", zh: "zh_CN", ja: "ja_JP" };
const SITE_VERSION = "0.3.0";

function urlFor(lang, slug) {
    if (lang === "en") return slug ? `${BASE}/${slug}` : `${BASE}/`;
    return slug ? `${BASE}/${lang}/${slug}` : `${BASE}/${lang}/`;
}
function pathFor(lang, slug) {
    if (lang === "en") return slug ? `/${slug}` : "/";
    return slug ? `/${lang}/${slug}` : `/${lang}/`;
}

const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => escHtml(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/* placeholders: open tag only, keep inner content untouched */
function applyPlaceholders(html, lang) {
    return html.replace(
        /<([a-zA-Z][\w-]*)((?:(?!>).)*?\bdata-i18n-ph="([^"]+)"(?:(?!>).)*?)>/g,
        (m, tag, attrs, key) => {
            const val = escAttr(t(lang, key));
            let a = attrs.replace(/\bplaceholder="[^"]*"/, `placeholder="${val}"`);
            if (!/\bplaceholder="/.test(a)) {
                a = a.replace(`data-i18n-ph="${key}"`, `data-i18n-ph="${key}" placeholder="${val}"`);
            }
            return `<${tag}${a}>`;
        }
    );
}

/* paired elements: replace inner content */
function applyI18n(html, lang) {
    const re = /<([a-zA-Z][\w-]*)((?:(?!>).)*?\bdata-i18n(-html)?="([^"]+)"(?:(?!>).)*?)>([\s\S]*?)<\/\1\s*>/g;
    return html.replace(re, (m, tag, attrs, kind, key) => {
        const val = kind === "-html" ? t(lang, key) : escHtml(t(lang, key));
        return `<${tag}${attrs}>${val}</${tag}>`;
    });
}

function applyHead(html, page, lang) {
    const { slug, titleKey, descKey } = page;
    const title = escHtml(t(lang, titleKey));
    const desc = escAttr(t(lang, descKey));

    html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
    html = html.replace(/(<meta name="description" content=")[^"]*(")/, `$1${desc}$2`);
    html = html.replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${escAttr(t(lang, titleKey))}$2`);
    html = html.replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${desc}$2`);
    html = html.replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${urlFor(lang, slug)}$2`);
    html = html.replace(/(<meta property="og:locale" content=")[^"]*(")/, `$1${OG_LOCALE[lang]}$2`);
    html = html.replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${escAttr(t(lang, titleKey))}$2`);
    html = html.replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${desc}$2`);
    html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${urlFor(lang, slug)}$2`);

    /* hreflang alternates: strip any previous block, then inject fresh so
       re-running the script stays idempotent */
    html = html.replace(/\n\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, "");
    const alternates = (page.langs || SUPPORTED).map((l) =>
        `    <link rel="alternate" hreflang="${l}" href="${urlFor(l, slug)}">`
    ).join("\n") + `\n    <link rel="alternate" hreflang="x-default" href="${urlFor("en", slug)}">`;
    html = html.replace(
        /(<link rel="canonical" href="[^"]*">)/,
        `$1\n${alternates}`
    );

    /* JSON-LD: current version + page language */
    html = html.replace(/("softwareVersion": ")[^"]*(")/, `$1${SITE_VERSION}$2`);
    if (html.includes('"inLanguage"')) {
        html = html.replace(/("inLanguage": ")[^"]*(")/, `$1${lang}$2`);
    } else {
        html = html.replace(
            /("@context": "https:\/\/schema\.org",)/,
            `$1\n      "inLanguage": "${lang}",`
        );
    }

    html = html.replace(/<html lang="[^"]*"/, `<html lang="${lang}"`);
    return html;
}

/* non-HTML relative URLs (css/js/assets) need enough ../ to climb from the
   page's directory back to the site root; .html links stay relative so they
   resolve inside the same locale dir. depth = path segments of the slug
   ("" → 1 for /<lang>/index, "guides/x.html" → 2 for /<lang>/guides/x.html). */
function prefixAssets(html, slug) {
    const depth = slug ? slug.split("/").length : 1;
    const prefix = "../".repeat(depth);
    return html.replace(
        /(\s(?:href|src|poster)=")(?!https?:|\/\/|#|mailto:|data:|tel:|\/)([^"]*?)"/g,
        (m, pre, url) => {
            if (!url || url.endsWith(".html") || url.includes(".html?") || url.includes(".html#")) return m;
            if (/^[a-z]+:/i.test(url)) return m;
            const clean = url.replace(/^(\.\.\/)+/, "").replace(/^\.\//, "");
            return `${pre}${prefix}${clean}"`;
        }
    );
}

/* Relative .html links pointing to a page that has no prerendered version in
   the current language are rewritten to the absolute English URL. */
function fixPageLinks(html, lang) {
    return html.replace(
        /(<a\s[^>]*?href=")([^"]*?\.html(?:[?#][^"]*)?)(")/g,
        (m, pre, url, post) => {
            if (/^(https?:|\/|#|mailto:|tel:)/.test(url)) return m;
            const [path, ...rest] = url.split(/(?=[?#])/);
            const frag = rest.join("");
            let slug = path.replace(/^(\.\.\/)+/, "").replace(/^\.\//, "");
            if (slug === "index.html") slug = "";
            const langs = PAGE_LANGS.get(slug);
            if (!langs || langs.has(lang)) return m;
            return `${pre}${pathFor("en", slug)}${frag}${post}`;
        }
    );
}

/* Article/TechArticle JSON-LD for blog posts and guides — idempotent via
   the ld-article marker so re-running stays clean. */
function injectArticleLd(html, page, lang) {
    if (!page.schema) return html;
    html = html.replace(/\s*<!-- ld-article -->[\s\S]*?<\/script>/, "");
    const ld = {
        "@context": "https://schema.org",
        "@type": page.schema,
        "headline": t(lang, page.titleKey),
        "description": t(lang, page.descKey),
        "inLanguage": lang,
        "datePublished": "2026-12-23",
        "dateModified": new Date().toISOString().slice(0, 10),
        "author": { "@type": "Organization", "name": "Auralyne" },
        "publisher": {
            "@type": "Organization",
            "name": "Auralyne",
            "logo": { "@type": "ImageObject", "url": `${BASE}/assets/auralyne-logo.png` }
        },
        "mainEntityOfPage": { "@type": "WebPage", "@id": urlFor(lang, page.slug) },
        "image": `${BASE}/assets/og-cover.png`
    };
    const block = `    <!-- ld-article -->\n    <script type="application/ld+json">\n    ${JSON.stringify(ld)}\n    </script>\n`;
    return html.replace("</head>", `${block}</head>`);
}

let written = 0;
const sitemapUrls = [];
for (const page of PAGES) {
    const src = readFileSync(join(ROOT, page.file), "utf8");
    for (const lang of page.langs || SUPPORTED) {
        let html = applyHead(src, page, lang);
        html = applyPlaceholders(html, lang);
        html = applyI18n(html, lang);
        html = injectArticleLd(html, page, lang);
        if (lang !== "en") {
            html = prefixAssets(html, page.slug);
            html = fixPageLinks(html, lang);
        }
        const out = lang === "en" ? join(ROOT, page.file) : join(ROOT, lang, page.file);
        if (lang !== "en") mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, html);
        written++;
        sitemapUrls.push({ loc: urlFor(lang, page.slug), alternates: (page.langs || SUPPORTED).map((l) => [l, urlFor(l, page.slug)]) });
    }
}

/* sitemap with hreflang alternates */
const today = new Date().toISOString().slice(0, 10);
let sm = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n`;
for (const page of PAGES) {
    for (const lang of page.langs || SUPPORTED) {
        sm += `  <url>\n    <loc>${urlFor(lang, page.slug)}</loc>\n    <lastmod>${today}</lastmod>\n`;
        for (const l of page.langs || SUPPORTED) sm += `    <xhtml:link rel="alternate" hreflang="${l}" href="${urlFor(l, page.slug)}"/>\n`;
        sm += `    <xhtml:link rel="alternate" hreflang="x-default" href="${urlFor("en", page.slug)}"/>\n  </url>\n`;
    }
}
sm += `</urlset>\n`;
writeFileSync(join(ROOT, "sitemap.xml"), sm);

console.log(`wrote ${written} pages + sitemap.xml (${sitemapUrls.length} urls)`);

/* Fail the build if the sitemap is malformed or points at missing pages. */
const { errors: smErrors } = validateSitemap();
if (smErrors.length) {
    console.error("sitemap validation FAILED:");
    smErrors.forEach((e) => console.error("  - " + e));
    process.exit(1);
}
console.log("sitemap validated OK");
