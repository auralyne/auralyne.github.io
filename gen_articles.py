# -*- coding: utf-8 -*-
# Generates blog/<slug>.html for all posts (new template: margin wildlife + TOC)
# and emits i18n fragments (en + fr) to be merged into i18n.js.
import sys, os, json, html as ihtml, importlib.util

POSTS_DIR = r"C:\Users\Admin\AppData\Local\Temp\posts"
SITE = r"C:\Users\Admin\Desktop\site auralyne"

def load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(POSTS_DIR, name + ".py"))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m.POST

POSTS = [load(n) for n in ["post_why", "post_flow", "post_field", "post_qwen", "post_glimmer", "post_vs"]]

def esc(t):
    return ihtml.escape(t, quote=True)

def build_main(post):
    p = post["prefix"]
    en = post  # EN strings are the source content
    # TOC
    toc_links = []
    sections_html = []
    for i, sec in enumerate(post["sections"], 1):
        sid = "s%d" % i
        toc_links.append('                        <a href="#%s" data-i18n="%s.s%dt">%s</a>' % (sid, p, i, esc(sec["t"]["en"])))
        sections_html.append(
            '                        <section class="editorial-block" id="%s">\n'
            '                            <h2 class="editorial-h2" data-i18n="%s.s%dt">%s</h2>\n'
            '                            <div class="article-body" data-i18n-html="%s.s%dp">%s</div>\n'
            '                        </section>' % (sid, p, i, esc(sec["t"]["en"]), p, i, sec["p"]["en"])
        )
    main = '''    <main>
        <div class="article-stage">
            <div class="article-margins" aria-hidden="true">
                <div class="wildlife-host"></div>
            </div>
            <div class="wrap article-wrap">
                <div class="article-grid">
                    <aside class="article-toc">
                        <span class="article-toc-label" data-i18n="bl.toc">On this page</span>
                        <nav>
%s
                        </nav>
                    </aside>
                    <article class="article-col">
                        <header class="article-head">
                            <h1 class="article-title" data-i18n="%s.title">%s</h1>
                            <p class="article-meta"><span data-i18n="%s.date">%s</span> &middot; <span data-i18n="%s.read">%s</span></p>
                        </header>
                        <hr class="article-sep">
%s
                        <section class="editorial-block">
                            <div class="summary-panel">
                                <div class="summary-panel-head" data-i18n="%s.sumLabel">%s</div>
                                <p style="margin:0;color:var(--text-primary);font-size:0.98rem;" data-i18n="%s.sum">%s</p>
                            </div>
                        </section>
                    </article>
                </div>
            </div>
        </div>
    </main>''' % (
        "\n".join(toc_links),
        p, esc(post["title"]["en"]),
        p, esc(post["date"]["en"]), p, esc(post["read"]["en"]),
        "\n".join(sections_html),
        p, esc(post["sumLabel"]["en"]), p, esc(post["sum"]["en"]),
    )
    return main

def patch_head(page, post):
    slug = post["slug"]
    url = "https://auralyne.github.io/blog/%s.html" % slug
    frurl = "https://auralyne.github.io/fr/blog/%s.html" % slug
    title = "%s — Auralyne" % post["title"]["en"]
    desc = post["seoDesc"]["en"]

    import re
    head_end = page.index("</head>")
    head = page[:head_end]
    body = page[head_end:]

    head = re.sub(r"<title>.*?</title>", "<title>%s</title>" % esc(title), head, count=1)
    head = re.sub(r'(<meta name="description" content=")[^"]*(")', r"\g<1>%s\g<2>" % esc(desc), head, count=1)
    head = re.sub(r'<link rel="canonical" href="[^"]*">', '<link rel="canonical" href="%s">' % url, head)
    # hreflang block: en + fr + x-default
    head = re.sub(r'(<link rel="alternate" hreflang="[^"]*" href=")[^"]*(")', '', head)  # noop safeguard
    head = re.sub(r'\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*">', '', head)
    head = head.replace('<link rel="icon"',
        '<link rel="alternate" hreflang="en" href="%s">\n    <link rel="alternate" hreflang="fr" href="%s">\n    <link rel="alternate" hreflang="x-default" href="%s">\n    <link rel="icon"' % (url, frurl, url), 1)
    head = re.sub(r'(<meta property="og:title" content=")[^"]*(")', r"\g<1>%s\g<2>" % esc(title), head)
    head = re.sub(r'(<meta property="og:description" content=")[^"]*(")', r"\g<1>%s\g<2>" % esc(desc), head)
    head = re.sub(r'(<meta property="og:url" content=")[^"]*(")', r"\g<1>%s\g<2>" % url, head)
    head = re.sub(r'(<meta name="twitter:title" content=")[^"]*(")', r"\g<1>%s\g<2>" % esc(title), head)
    head = re.sub(r'(<meta name="twitter:description" content=")[^"]*(")', r"\g<1>%s\g<2>" % esc(desc), head)
    return head + "</head>" + body

def emit_html(post, template):
    main_new = build_main(post)
    start = template.index("    <main>")
    end = template.index("    </main>") + len("    </main>")
    page = template[:start] + main_new + template[end:]
    page = patch_head(page, post)
    path = os.path.join(SITE, "blog", post["slug"] + ".html")
    with open(path, "w", encoding="utf-8") as f:
        f.write(page)
    return path

def emit_i18n(posts):
    """Returns {lang: [lines]} of "key": "value", entries."""
    out = {"en": [], "fr": []}
    # blog index keys (updated hero + toolbar)
    blog_keys = {
        "bl.seoTitle": {"en": "Blog — Auralyne | Field notes on local AI", "fr": "Blog — Auralyne | Notes de terrain sur l'IA locale"},
        "bl.seoDesc": {"en": "The Auralyne blog: why we build local AI, how Auralyne Flow works, honest model reviews and practical guides — free, open source, private by design.", "fr": "Le blog Auralyne : pourquoi nous construisons l'IA locale, comment fonctionne Auralyne Flow, des tests de modèles honnêtes et des guides pratiques — gratuit, open source, privé par conception."},
        "bl.title": {"en": "Field notes<br>on local AI.", "fr": "Notes de terrain<br>sur l'IA locale."},
        "bl.lead": {"en": "Benchmarks, build logs and honest comparisons from the team building Auralyne — for people who'd rather run AI on their own machine.", "fr": "Benchmarks, carnets de développement et comparatifs honnêtes de l'équipe qui construit Auralyne — pour celles et ceux qui préfèrent faire tourner l'IA sur leur propre machine."},
        "bl.toc": {"en": "On this page", "fr": "Sur cette page"},
        "bl.search": {"en": "Search articles…", "fr": "Rechercher un article…"},
        "bl.catAll": {"en": "All", "fr": "Tous"},
        "bl.catProduct": {"en": "Product", "fr": "Produit"},
        "bl.catGuides": {"en": "Guides", "fr": "Guides"},
        "bl.catModels": {"en": "Models", "fr": "Modèles"},
        "bl.catCompare": {"en": "Comparisons", "fr": "Comparatifs"},
        "bl.noResults": {"en": "No article matches — try another search or category.", "fr": "Aucun article ne correspond — essayez une autre recherche ou catégorie."},
    }
    for k, v in blog_keys.items():
        for lang in ("en", "fr"):
            out[lang].append('        "%s": %s,' % (k, json.dumps(v[lang], ensure_ascii=False)))

    for post in posts:
        p = post["prefix"]
        scalar = {
            "seoTitle": post["seoTitle"], "seoDesc": post["seoDesc"], "title": post["title"],
            "date": post["date"], "read": post["read"], "excerpt": post["excerpt"],
            "sumLabel": post["sumLabel"], "sum": post["sum"],
        }
        for k, v in scalar.items():
            for lang in ("en", "fr"):
                out[lang].append('        "%s.%s": %s,' % (p, k, json.dumps(v[lang], ensure_ascii=False)))
        for i, sec in enumerate(post["sections"], 1):
            for lang in ("en", "fr"):
                out[lang].append('        "%s.s%dt": %s,' % (p, i, json.dumps(sec["t"][lang], ensure_ascii=False)))
                out[lang].append('        "%s.s%dp": %s,' % (p, i, json.dumps(sec["p"][lang], ensure_ascii=False)))
    return out

if __name__ == "__main__":
    tpl_path = os.path.join(SITE, "blog", "auralyne-flow.html")
    template = open(tpl_path, encoding="utf-8").read()
    for post in POSTS:
        path = emit_html(post, template)
        print("wrote", path, "-", len(post["sections"]), "sections")
    frags = emit_i18n(POSTS)
    for lang in ("en", "fr"):
        with open(r"C:\Users\Admin\AppData\Local\Temp\i18n_%s_frag.js" % lang, "w", encoding="utf-8") as f:
            f.write("\n".join(frags[lang]) + "\n")
        print("frag", lang, len(frags[lang]), "keys")
