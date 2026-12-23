#!/usr/bin/env node
/* validate-sitemap.mjs — validates sitemap.xml against the sitemap.org
   protocol and the actual site tree. Run standalone or imported by
   build-i18n.mjs after generation.

   Usage: node validate-sitemap.mjs [--live]
   --live additionally HEAD-checks every URL on production (slow). */

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)));
const SITEMAP_NS = "http://www.sitemaps.org/schemas/sitemap/0.9";
const SITE = "https://auralyne.github.io";
const LANGS = ["en", "fr", "es", "de", "pt", "hi", "zh", "ja"];
/* Files that must never appear in the sitemap (noindex / non-pages). */
const EXCLUDED = [/og-template\.html$/, /google[0-9a-f]+\.html$/];

export function validateSitemap({ live = false } = {}) {
    const errors = [];
    const raw = readFileSync(join(ROOT, "sitemap.xml"));

    // 1. XML declaration first, no BOM / leading junk
    if (raw[0] === 0xef && raw[1] === 0xbb) errors.push("UTF-8 BOM before XML declaration");
    const head = raw.subarray(0, 60).toString("utf8");
    if (!head.startsWith('<?xml version="1.0"')) errors.push("missing/invalid XML declaration at byte 0");

    // 2. Parse XML (no DOM in node — minimal structural check via regex +
    //    manual parse for the flat urlset schema we emit)
    const text = raw.toString("utf8");
    if (!text.includes(`xmlns="${SITEMAP_NS}"`)) errors.push("missing sitemap namespace on <urlset>");
    if (!/<urlset[\s>]/.test(text)) errors.push("missing <urlset> root element");
    if (!/<\/urlset>\s*$/.test(text.trim())) errors.push("missing </urlset> close");

    const urlBlocks = [...text.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
    if (urlBlocks.length === 0) errors.push("no <url> entries found");

    const locs = [];
    const locRe = /<loc>([^<]+)<\/loc>/g;
    const lastmodRe = /<lastmod>([^<]+)<\/lastmod>/;
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;

    for (const block of urlBlocks) {
        const locsInBlock = [...block.matchAll(locRe)].map((m) => m[1]);
        if (locsInBlock.length !== 1) {
            errors.push(`<url> block has ${locsInBlock.length} <loc> elements`);
            continue;
        }
        const loc = locsInBlock[0];
        locs.push(loc);

        if (!loc.startsWith(`${SITE}/`) && loc !== `${SITE}`) {
            errors.push(`non-canonical/absolute URL: ${loc}`);
        }
        if (/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(loc)) {
            errors.push(`unescaped & in loc: ${loc}`);
        }
        const lm = block.match(lastmodRe);
        if (lm && !dateRe.test(lm[1])) errors.push(`invalid lastmod "${lm[1]}" for ${loc}`);
        if (/<loc>[\s\S]*<loc>/.test(block)) errors.push(`duplicate <loc> in block for ${loc}`);
    }

    const dupes = locs.filter((l, i) => locs.indexOf(l) !== i);
    if (dupes.length) errors.push(`duplicate URLs: ${[...new Set(dupes)].join(", ")}`);

    // 3. Every sitemap URL must map to a real, indexable page on disk
    const missing = [];
    const excluded = [];
    for (const loc of locs) {
        const path = loc.slice(SITE.length) || "/";
        if (EXCLUDED.some((re) => re.test(path))) { excluded.push(loc); continue; }
        let file;
        if (path === "/") file = join(ROOT, "index.html");
        else if (path.endsWith("/")) file = join(ROOT, path.slice(1), "index.html");
        else file = join(ROOT, path.slice(1));
        if (!existsSync(file)) { missing.push(loc); continue; }
        const html = readFileSync(file, "utf8");
        if (/name="robots"[^>]*noindex/.test(html)) errors.push(`noindex page in sitemap: ${loc}`);
        const canon = html.match(/rel="canonical" href="([^"]+)"/);
        if (canon && canon[1] !== loc) errors.push(`canonical mismatch: sitemap=${loc} page=${canon[1]}`);
    }
    if (missing.length) errors.push(`sitemap URLs with no file on disk: ${missing.join(", ")}`);
    if (excluded.length) errors.push(`excluded/noindex file in sitemap: ${excluded.join(", ")}`);

    // 4. Every public page should be in the sitemap (coverage check)
    const sitemapSet = new Set(locs);
    const orphans = [];
    const walk = (dir, prefix) => {
        for (const e of readdirSync(dir, { withFileTypes: true })) {
            const p = join(dir, e.name);
            if (e.isDirectory()) walk(p, `${prefix}${e.name}/`);
            else if (e.name.endsWith(".html") && !EXCLUDED.some((re) => re.test(e.name))) {
                /* index.html inside a dir maps to the dir URL (/fr/), not /fr/index.html */
                const loc = e.name === "index.html"
                    ? `${SITE}/${prefix}`
                    : `${SITE}/${prefix}${e.name}`;
                if (!sitemapSet.has(loc)) orphans.push(loc);
            }
        }
    };
    for (const lang of LANGS) {
        const dir = join(ROOT, lang);
        if (existsSync(dir)) walk(dir, `${lang}/`);
    }
    for (const f of ["index.html", "download.html", "contact.html", "privacy.html",
        "cookies.html", "legal-notice.html", "google-privacy.html",
        "features.html", "changelog.html", "blog.html"]) {
        const loc = f === "index.html" ? `${SITE}/` : `${SITE}/${f}`;
        if (existsSync(join(ROOT, f)) && !sitemapSet.has(loc)) orphans.push(loc);
    }
    if (orphans.length) errors.push(`public pages missing from sitemap: ${orphans.join(", ")}`);

    if (live) {
        // HEAD-check every URL — run separately to keep builds offline-fast
        return { errors, locs, count: locs.length, liveCheck: checkLive(locs) };
    }
    return { errors, locs, count: locs.length };
}

async function checkLive(locs) {
    const bad = [];
    for (let i = 0; i < locs.length; i += 10) {
        await Promise.all(locs.slice(i, i + 10).map(async (u) => {
            try {
                const r = await fetch(u, { method: "HEAD", redirect: "manual" });
                if (r.status !== 200) bad.push(`${r.status} ${u}`);
            } catch (e) { bad.push(`ERR ${u}`); }
        }));
    }
    return bad;
}

// Standalone CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    const live = process.argv.includes("--live");
    const { errors, locs, count, liveCheck } = validateSitemap({ live });
    if (liveCheck) {
        const bad = await liveCheck;
        if (bad.length) errors.push(`live check failures: ${bad.join(", ")}`);
    }
    if (errors.length) {
        console.error(`sitemap INVALID (${locs.length} urls):`);
        errors.forEach((e) => console.error("  - " + e));
        process.exit(1);
    }
    console.log(`sitemap OK — ${count} urls, namespace, dates, no dupes, all pages on disk` +
        (live ? `, ${locs.length} live 200s verified` : ""));
}
