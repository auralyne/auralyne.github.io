/* Auralyne Website — Mistral DA + Auralyne Green Controller
   Security-hardened (HTML-escaped + URL-validated GitHub API sync),
   4-plaque 3D deck sync, OS detection, browser theme auto-detection, Windows modal. */
(function () {
    "use strict";

    const REPO_API = "https://api.github.com/repos/auralyne/auralyne";
    const LATEST_RELEASE_API = "https://api.github.com/repos/auralyne/auralyne/releases/latest";
    const REPO_URL = "https://github.com/auralyne/auralyne";
    const RELEASES_URL = "https://github.com/auralyne/auralyne/releases/";

    const releaseState = {
        version: "0.3.1",
        stars: "3",
        assets: {
            winExe: {
                name: "Auralyne-Setup.exe",
                url: "https://github.com/auralyne/auralyne/releases/latest/download/Auralyne-Setup.exe",
                size: 18107354
            },
            winMsi: {
                name: "Auralyne_0.3.0_x64_en-US.msi",
                url: "https://github.com/auralyne/auralyne/releases/download/auralyne-release-0.3.0/Auralyne_0.3.0_x64_en-US.msi",
                size: 18400000
            },
            linuxAppImage: {
                name: "Auralyne.AppImage",
                url: "https://github.com/auralyne/auralyne/releases/latest/download/Auralyne.AppImage",
                size: 159753408
            },
            linuxDeb: {
                name: "auralyne.deb",
                url: "https://github.com/auralyne/auralyne/releases/latest/download/auralyne.deb",
                size: 22819112
            },
            linuxRpm: {
                name: "auralyne.rpm",
                url: "https://github.com/auralyne/auralyne/releases/latest/download/auralyne.rpm",
                size: 22818921
            },
            winArmExe: {
                name: "Auralyne-arm64-portable.zip",
                url: "https://github.com/auralyne/auralyne/releases/latest/download/Auralyne-arm64-portable.zip",
                size: 0
            },
            linuxArm64AppImage: {
                name: "Auralyne-arm64.AppImage",
                url: "https://github.com/auralyne/auralyne/releases/latest/download/Auralyne-arm64.AppImage",
                size: 0
            },
            linuxArm64Deb: {
                name: "auralyne-arm64.deb",
                url: "https://github.com/auralyne/auralyne/releases/latest/download/auralyne-arm64.deb",
                size: 0
            },
            macDmg: {
                name: "Auralyne-macOS-arm64.dmg",
                url: "https://github.com/auralyne/auralyne/releases/latest/download/Auralyne-macOS-arm64.dmg",
                size: 0
            }
        }
    };

    const PX_ARROW_SVG = '<svg class="px-arrow" viewBox="0 0 30 30" fill="none" aria-hidden="true"><path d="M13 5H9V9H13V5Z" fill="currentColor"/><path d="M17 9H13V13H17V9Z" fill="currentColor"/><path d="M21 13H17V17H21V13Z" fill="currentColor"/><path d="M17 17H13V21H17V17Z" fill="currentColor"/><path d="M13 21H9V25H13V21Z" fill="currentColor"/></svg>';

    function esc(s) {
        return String(s ?? "").replace(/[&<>"']/g, (c) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[c]));
    }

    function isSafeGithubAssetUrl(url) {
        try {
            const u = new URL(String(url));
            return u.protocol === "https:" && (
                (u.hostname === "github.com" && u.pathname.startsWith("/auralyne/auralyne/")) ||
                u.hostname === "objects.githubusercontent.com"
            );
        } catch (_) {
            return false;
        }
    }

    function formatMB(bytes) {
        if (!bytes || typeof bytes !== "number") return "";
        return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
    }

    function detectOS() {
        const ua = (navigator.userAgent || "").toLowerCase();
        const uadPlatform = ((navigator.userAgentData && navigator.userAgentData.platform) || "").toLowerCase();
        const plat = (navigator.platform || "").toLowerCase();
        const isMobileFlag = Boolean(navigator.userAgentData && navigator.userAgentData.mobile);
        const isIPadOS = plat === "macintel" && navigator.maxTouchPoints > 1;

        if (isMobileFlag || isIPadOS || /android|iphone|ipad|ipod|mobile|tablet|blackberry|iemobile|opera mini/.test(ua)) {
            return "mobile";
        }
        if (uadPlatform.includes("win") || plat.includes("win") || ua.includes("windows")) return "windows";
        if (uadPlatform.includes("mac") || plat.includes("mac") || ua.includes("mac os") || ua.includes("macintosh")) return "macos";
        if (uadPlatform.includes("linux") || plat.includes("linux") || ua.includes("linux") || ua.includes("x11")) return "linux";
        return "windows";
    }

    let currentOS = detectOS();
    const detectedOS = currentOS;

    function showToast(msg) {
        let el = document.getElementById("site-toast");
        if (!el) {
            el = document.createElement("div");
            el.id = "site-toast";
            el.className = "toast";
            el.setAttribute("role", "status");
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.add("show");
        clearTimeout(el._timer);
        el._timer = setTimeout(() => el.classList.remove("show"), 3200);
    }

    function triggerBrowserDownload(url) {
        if (!isSafeGithubAssetUrl(url)) return;
        const a = document.createElement("a");
        a.href = url;
        a.rel = "noopener noreferrer";
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 1000);
    }

    // ==================== OS Download Box ====================
    function tr(key, vars) {
        if (window.AuralyneI18n && window.AuralyneI18n.t) {
            return window.AuralyneI18n.t(key, vars);
        }
        return key;
    }

    function renderDownloadCard() {
        const card = document.getElementById("download-card");
        if (!card) return;

        const ver = esc(`v${releaseState.version}`);
        const note = tr(currentOS === detectedOS ? "dl.auto" : "dl.manual");
        let title = "";
        let desc = "";
        let actionsHTML = "";
        let sublinksHTML = "";

        if (currentOS === "windows") {
            const exeSize = formatMB(releaseState.assets.winExe.size);
            title = tr("dl.winTitle");
            desc = tr("dl.winDesc", { size: esc(exeSize) });
            actionsHTML = `
                <button type="button" class="m-btn m-btn-primary" id="btn-download-win">
                    <span>${esc(tr("dl.winBtn"))}</span>
                    ${PX_ARROW_SVG}
                </button>
                <a class="m-btn m-btn-secondary" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">
                    <span>${esc(tr("dl.github"))}</span>
                </a>
            `;
            sublinksHTML = `
                <div class="download-sublinks">
                    <button type="button" class="link-btn link-btn--warn" id="btn-open-smartscreen-info">${esc(tr("dl.winHelp"))}</button>
                    <span>·</span>
                    <a href="${esc(releaseState.assets.winMsi.url)}" data-win-trigger="msi" rel="noopener noreferrer">${esc(tr("dl.msi"))}</a>
                    ${releaseState.assets.winArmExe.size > 0 ? `<span>·</span><a href="${esc(releaseState.assets.winArmExe.url)}" rel="noopener noreferrer">${esc(tr("dl.arm64"))}</a>` : ""}
                    <span>·</span>
                    <a href="${RELEASES_URL}" target="_blank" rel="noopener noreferrer">${esc(tr("dl.allRel"))}</a>
                </div>
            `;
        } else if (currentOS === "linux") {
            const debSize = formatMB(releaseState.assets.linuxDeb.size);
            title = tr("dl.linuxTitle");
            desc = tr("dl.linuxDesc");
            actionsHTML = `
                <a class="m-btn m-btn-primary" href="${esc(releaseState.assets.linuxAppImage.url)}" rel="noopener noreferrer">
                    <span>${esc(tr("dl.linuxBtn"))}</span>
                    ${PX_ARROW_SVG}
                </a>
                <a class="m-btn m-btn-secondary" href="${esc(releaseState.assets.linuxDeb.url)}" rel="noopener noreferrer">
                    <span>${esc(tr("dl.linuxDeb", { size: debSize }))}</span>
                </a>
            `;
            sublinksHTML = `
                <div class="download-sublinks">
                    <a href="${esc(releaseState.assets.linuxRpm.url)}" rel="noopener noreferrer">${esc(tr("dl.linuxRpm"))}</a>
                    ${releaseState.assets.linuxArm64AppImage.size > 0 ? `<span>·</span><a href="${esc(releaseState.assets.linuxArm64AppImage.url)}" rel="noopener noreferrer">${esc(tr("dl.arm64"))}</a>` : ""}
                    <span>·</span>
                    <a href="${RELEASES_URL}" target="_blank" rel="noopener noreferrer">${esc(tr("dl.allRel"))}</a>
                </div>
            `;
        } else if (currentOS === "macos") {
            const dmgReady = releaseState.assets.macDmg.size > 0;
            title = tr("dl.macTitle");
            desc = tr(dmgReady ? "dl.macDesc" : "dl.macDescSoon");
            actionsHTML = dmgReady ? `
                <a class="m-btn m-btn-primary" href="${esc(releaseState.assets.macDmg.url)}" rel="noopener noreferrer">
                    <span>${esc(tr("dl.macBtn"))}</span>
                    ${PX_ARROW_SVG}
                </a>
                <a class="m-btn m-btn-secondary" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">
                    <span>${esc(tr("dl.source"))}</span>
                </a>
            ` : `
                <a class="m-btn m-btn-primary" href="${RELEASES_URL}" target="_blank" rel="noopener noreferrer">
                    <span>${esc(tr("dl.macBtn"))}</span>
                    ${PX_ARROW_SVG}
                </a>
                <a class="m-btn m-btn-secondary" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">
                    <span>${esc(tr("dl.source"))}</span>
                </a>
            `;
        } else {
            title = tr("dl.mobTitle");
            desc = tr("dl.mobDesc");
            actionsHTML = `
                <button type="button" class="m-btn m-btn-primary" id="btn-copy-pc-link">
                    <span>${esc(tr("dl.mobBtn"))}</span>
                    ${PX_ARROW_SVG}
                </button>
                <a class="m-btn m-btn-secondary" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">
                    <span>${esc(tr("dl.github"))}</span>
                </a>
            `;
        }

        card.innerHTML = `
            <div class="download-box-top">
                <span class="eyebrow eyebrow--green">${esc(note)}</span>
                <span class="eyebrow">${ver} · ${esc(tr("dl.free"))}</span>
            </div>
            <h2 class="download-box-title">${esc(title)}</h2>
            <p class="download-box-desc">${esc(desc)}</p>
            <div class="download-actions">${actionsHTML}</div>
            ${sublinksHTML}
            <div class="os-switcher">
                <span>${esc(tr("dl.osLabel"))}</span>
                <button type="button" class="os-switch-btn ${currentOS === "windows" ? "active" : ""}" data-os="windows">Windows</button>
                <button type="button" class="os-switch-btn ${currentOS === "linux" ? "active" : ""}" data-os="linux">Linux</button>
                <button type="button" class="os-switch-btn ${currentOS === "macos" ? "active" : ""}" data-os="macos">macOS</button>
                ${detectedOS === "mobile" ? `<button type="button" class="os-switch-btn ${currentOS === "mobile" ? "active" : ""}" data-os="mobile">Mobile</button>` : ""}
            </div>
        `;

        const winBtn = document.getElementById("btn-download-win");
        if (winBtn) {
            winBtn.addEventListener("click", () => {
                triggerBrowserDownload(releaseState.assets.winExe.url);
                openWindowsModal("exe");
            });
        }
        const msiLink = card.querySelector('[data-win-trigger="msi"]');
        if (msiLink) {
            msiLink.addEventListener("click", () => openWindowsModal("msi"));
        }
        const ssLink = document.getElementById("btn-open-smartscreen-info");
        if (ssLink) {
            ssLink.addEventListener("click", () => openWindowsModal("info"));
        }
        const copyBtn = document.getElementById("btn-copy-pc-link");
        if (copyBtn) {
            copyBtn.addEventListener("click", async () => {
                const targetUrl = window.location.protocol === "file:" ? RELEASES_URL : window.location.href;
                try {
                    if (navigator.share) {
                        await navigator.share({ title: "Auralyne — local AI on PC", url: targetUrl });
                        return;
                    }
                    await navigator.clipboard.writeText(targetUrl);
                    showToast("Link copied! Open it on your Windows or Linux PC.");
                } catch (_) {
                    showToast(`Link: ${RELEASES_URL}`);
                }
            });
        }

        card.querySelectorAll("[data-os]").forEach((btn) => {
            btn.addEventListener("click", () => {
                currentOS = btn.dataset.os;
                renderDownloadCard();
            });
        });
    }

    // ==================== Windows Modal ====================
    function openWindowsModal(mode) {
        const backdrop = document.getElementById("windows-download-modal");
        if (!backdrop) return;

        const statusBadge = document.getElementById("modal-download-status");
        const directLink = document.getElementById("modal-direct-exe-link");
        const msiDirectLink = document.getElementById("modal-direct-msi-link");

        if (directLink && isSafeGithubAssetUrl(releaseState.assets.winExe.url)) {
            directLink.href = releaseState.assets.winExe.url;
        }
        if (msiDirectLink && isSafeGithubAssetUrl(releaseState.assets.winMsi.url)) {
            msiDirectLink.href = releaseState.assets.winMsi.url;
        }

        if (statusBadge) {
            if (mode === "info") {
                statusBadge.textContent = tr("modal.statusInfo", { v: releaseState.version });
            } else if (mode === "msi") {
                statusBadge.textContent = tr("modal.statusMsi", { f: releaseState.assets.winMsi.name });
            } else {
                statusBadge.textContent = tr("modal.statusExe", { f: releaseState.assets.winExe.name });
            }
        }

        backdrop.classList.add("open");
        backdrop.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
    }

    function closeWindowsModal() {
        const backdrop = document.getElementById("windows-download-modal");
        if (!backdrop) return;
        backdrop.classList.remove("open");
        backdrop.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
    }

    function initModal() {
        const backdrop = document.getElementById("windows-download-modal");
        const closeBtn = document.getElementById("modal-close-btn");
        if (!backdrop) return;
        if (closeBtn) closeBtn.addEventListener("click", closeWindowsModal);
        backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) closeWindowsModal();
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && backdrop.classList.contains("open")) closeWindowsModal();
        });
    }

    // ==================== GitHub Release Live Sync ====================
    async function hydrateFromGitHub() {
        try {
            const [relRes, repoRes] = await Promise.all([
                fetch(LATEST_RELEASE_API, { headers: { Accept: "application/vnd.github+json" } }),
                fetch(REPO_API, { headers: { Accept: "application/vnd.github+json" } })
            ]);
            if (relRes.ok) {
                const rel = await relRes.json();
                if (rel && typeof rel.tag_name === "string") {
                    releaseState.version = rel.tag_name.replace(/^auralyne-release-/, "").replace(/^v/, "").slice(0, 24);
                    const assets = Array.isArray(rel.assets) ? rel.assets : [];
                    const findAsset = (pred) => assets.find((a) => a && typeof a.name === "string" && isSafeGithubAssetUrl(a.browser_download_url) && pred(a));
                    const isArm = (a) => /arm64|aarch64/i.test(a.name);
                    const winExe = findAsset((a) => a.name === "Auralyne-Setup.exe") || findAsset((a) => a.name.endsWith(".exe") && !isArm(a));
                    const winArmExe = findAsset((a) => a.name === "Auralyne-arm64-portable.zip")
                        || findAsset((a) => a.name === "Auralyne-Setup-arm64.exe")
                        || findAsset((a) => (a.name.endsWith(".exe") || a.name.endsWith(".zip")) && isArm(a));
                    const winMsi = findAsset((a) => a.name.endsWith(".msi") && !isArm(a));
                    const appImg = findAsset((a) => a.name === "Auralyne.AppImage") || findAsset((a) => a.name.endsWith(".AppImage") && !isArm(a));
                    const appImgArm = findAsset((a) => a.name === "Auralyne-arm64.AppImage") || findAsset((a) => a.name.endsWith(".AppImage") && isArm(a));
                    const deb = findAsset((a) => a.name === "auralyne.deb") || findAsset((a) => a.name.endsWith(".deb") && !isArm(a));
                    const debArm = findAsset((a) => a.name === "auralyne-arm64.deb") || findAsset((a) => a.name.endsWith(".deb") && isArm(a));
                    const rpm = findAsset((a) => a.name === "auralyne.rpm") || findAsset((a) => a.name.endsWith(".rpm") && !isArm(a));
                    const rpmArm = findAsset((a) => a.name === "auralyne-arm64.rpm") || findAsset((a) => a.name.endsWith(".rpm") && isArm(a));
                    const macDmg = findAsset((a) => a.name === "Auralyne-macOS-arm64.dmg") || findAsset((a) => a.name.endsWith(".dmg"));

                    if (winExe) releaseState.assets.winExe = { name: winExe.name, url: winExe.browser_download_url, size: Number(winExe.size) || 0 };
                    if (winArmExe) releaseState.assets.winArmExe = { name: winArmExe.name, url: winArmExe.browser_download_url, size: Number(winArmExe.size) || 0 };
                    if (winMsi) releaseState.assets.winMsi = { name: winMsi.name, url: winMsi.browser_download_url, size: Number(winMsi.size) || 0 };
                    if (appImg) releaseState.assets.linuxAppImage = { name: appImg.name, url: appImg.browser_download_url, size: Number(appImg.size) || 0 };
                    if (appImgArm) releaseState.assets.linuxArm64AppImage = { name: appImgArm.name, url: appImgArm.browser_download_url, size: Number(appImgArm.size) || 0 };
                    if (deb) releaseState.assets.linuxDeb = { name: deb.name, url: deb.browser_download_url, size: Number(deb.size) || 0 };
                    if (debArm) releaseState.assets.linuxArm64Deb = { name: debArm.name, url: debArm.browser_download_url, size: Number(debArm.size) || 0 };
                    if (rpm) releaseState.assets.linuxRpm = { name: rpm.name, url: rpm.browser_download_url, size: Number(rpm.size) || 0 };
                    if (rpmArm) releaseState.assets.linuxArm64Rpm = { name: rpmArm.name, url: rpmArm.browser_download_url, size: Number(rpmArm.size) || 0 };
                    if (macDmg) releaseState.assets.macDmg = { name: macDmg.name, url: macDmg.browser_download_url, size: Number(macDmg.size) || 0 };
                }
            }
            if (repoRes.ok) {
                const repo = await repoRes.json();
                if (typeof repo.stargazers_count === "number") {
                    releaseState.stars = String(repo.stargazers_count);
                }
            }
            document.querySelectorAll("[data-gh-version]").forEach((el) => {
                el.textContent = `v${releaseState.version}`;
            });
            document.querySelectorAll("[data-gh-stars]").forEach((el) => {
                el.textContent = releaseState.stars;
            });
            renderDownloadCard();
            renderDlHero();
            renderDlOs();
        } catch (_) {}
    }


    // ==================== Download page — hero CTA + per-OS listings ====================
    function renderDlHero() {
        const el = document.getElementById("dl-hero-cta");
        if (!el) return;
        const A = releaseState.assets;
        let label, action;
        if (detectedOS === "linux") {
            label = tr("dl.linuxBtn");
            action = `<a class="dl-cta" href="${esc(A.linuxAppImage.url)}" rel="noopener noreferrer">${esc(label)}${PX_ARROW_SVG}</a>`;
        } else if (detectedOS === "macos") {
            const dmgReady = releaseState.assets.macDmg.size > 0;
            label = tr(dmgReady ? "dl.macBtn" : "dl.allRel");
            action = dmgReady
                ? `<a class="dl-cta" href="${esc(A.macDmg.url)}" rel="noopener noreferrer">${esc(label)}${PX_ARROW_SVG}</a>`
                : `<a class="dl-cta" href="${RELEASES_URL}" target="_blank" rel="noopener noreferrer">${esc(label)}${PX_ARROW_SVG}</a>`;
        } else if (detectedOS === "mobile") {
            label = tr("dl.mobBtn");
            action = `<button type="button" class="dl-cta" id="dl-cta-mobile">${esc(label)}${PX_ARROW_SVG}</button>`;
        } else {
            label = tr("dl.winBtn");
            action = `<button type="button" class="dl-cta" id="dl-cta-win">${esc(label)}${PX_ARROW_SVG}</button>`;
        }
        el.innerHTML = `
            <div class="dl-cta-wrap">
                ${action}
            </div>`;
        const winBtn = document.getElementById("dl-cta-win");
        if (winBtn) {
            winBtn.addEventListener("click", () => {
                triggerBrowserDownload(releaseState.assets.winExe.url);
                openWindowsModal("exe");
            });
        }
        const mobBtn = document.getElementById("dl-cta-mobile");
        if (mobBtn) {
            mobBtn.addEventListener("click", async () => {
                const targetUrl = window.location.protocol === "file:" ? RELEASES_URL : RELEASES_URL;
                try {
                    if (navigator.share) { await navigator.share({ title: "Auralyne", url: RELEASES_URL }); return; }
                    await navigator.clipboard.writeText(RELEASES_URL);
                    showToast("Link copied! Open it on your PC.");
                } catch (_) { showToast(`Link: ${RELEASES_URL}`); }
            });
        }
    }

    function dlFileRow({ label, meta, href, primary, exe, msi }) {
        const inner = `
            <span class="dl-file-name">${esc(label)}</span>
            <span class="dl-file-meta">${esc(meta)}</span>
            <span class="dl-file-arrow" aria-hidden="true">↓</span>`;
        if (exe) return `<button type="button" class="dl-file dl-file--primary" data-dl-exe ${href ? `data-href="${esc(href)}"` : ""}>${inner}</button>`;
        if (msi) return `<button type="button" class="dl-file" data-dl-msi ${href ? `data-href="${esc(href)}"` : ""}>${inner}</button>`;
        return `<a class="dl-file${primary ? " dl-file--primary" : ""}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
    }

    function renderDlOs() {
        const grid = document.getElementById("dl-os-grid");
        if (!grid) return;
        const A = releaseState.assets;
        const v = releaseState.version;

        // Uniform card structure: OS name + ONE primary download button +
        // a row of small secondary links. Same skeleton on every platform.
        const primaryBtn = (label, meta, href, { exe, msi } = {}) => {
            const inner = `
                <span class="dl-file-name">${esc(label)}</span>
                <span class="dl-file-meta">${esc(meta)}</span>
                <span class="dl-file-arrow" aria-hidden="true">↓</span>`;
            if (exe) return `<button type="button" class="dl-file dl-file--primary" data-dl-exe>${inner}</button>`;
            if (msi) return `<button type="button" class="dl-file" data-dl-msi>${inner}</button>`;
            return `<a class="dl-file${exe === false ? "" : " dl-file--primary"}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
        };
        const altLink = (label, { href, msi, ss } = {}) => {
            const cls = "dl-alt";
            if (msi) return `<button type="button" class="${cls}" data-dl-msi>${esc(label)}</button>`;
            if (ss) return `<button type="button" class="${cls}" data-dl-ss>${esc(label)}</button>`;
            return `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
        };
        const card = (os, sub, primary, alts, note) => `
            <article class="dl-os-card">
                <header class="dl-os-head">
                    <h3>${os}</h3>
                    <span class="dl-os-sub">${esc(sub)}</span>
                </header>
                <div class="dl-file-list">${primary}${alts ? `<div class="dl-alt-row">${alts}</div>` : ""}</div>
                <p class="dl-os-note">${note}</p>
            </article>`;

        const macDmgReady = A.macDmg.size > 0;
        grid.innerHTML = [
            card("Windows", "10 / 11 · 64 bits",
                primaryBtn(tr("dl.winBtn"), `EXE · NSIS · ${formatMB(A.winExe.size)} · v${v}`, A.winExe.url, { exe: true }),
                [
                    altLink(`MSI · ${formatMB(A.winMsi.size)}`, { msi: true }),
                    A.winArmExe.size > 0 ? altLink(`ARM64 · ${formatMB(A.winArmExe.size)}`, { href: A.winArmExe.url }) : "",
                    altLink(tr("dl.altSs"), { ss: true }),
                    altLink(tr("dl.altAll"), { href: RELEASES_URL }),
                ].join(""),
                "SmartScreen may show a warning — click \"More info\"."),
            card("Linux", "AppImage · deb · rpm",
                primaryBtn("AppImage", `Linux · ${formatMB(A.linuxAppImage.size)} · v${v}`, A.linuxAppImage.url),
                [
                    altLink(`.deb · ${formatMB(A.linuxDeb.size)}`, { href: A.linuxDeb.url }),
                    altLink(`.rpm · ${formatMB(A.linuxRpm.size)}`, { href: A.linuxRpm.url }),
                    A.linuxArm64AppImage.size > 0 ? altLink(`ARM64 · ${formatMB(A.linuxArm64AppImage.size)}`, { href: A.linuxArm64AppImage.url }) : "",
                    altLink(tr("dl.altAll"), { href: RELEASES_URL }),
                ].join(""),
                "AppImage: run <code>chmod +x</code> first."),
            card("macOS", "Apple Silicon · macOS 13+",
                macDmgReady
                    ? primaryBtn(tr("dl.macBtn"), `DMG · ${formatMB(A.macDmg.size)} · v${v}`, A.macDmg.url)
                    : primaryBtn(tr("dl.macBtn"), "GitHub · MIT", RELEASES_URL),
                [
                    altLink(tr("dl.source") || "Source", { href: REPO_URL }),
                    altLink(tr("dl.altAll"), { href: RELEASES_URL }),
                ].join(""),
                macDmgReady
                    ? "Open the .dmg and drag Auralyne into Applications."
                    : "Apple Silicon build rolling out — check the releases."),
        ].join("");

        grid.querySelectorAll("[data-dl-exe]").forEach((btn) => {
            btn.addEventListener("click", () => {
                triggerBrowserDownload(releaseState.assets.winExe.url);
                openWindowsModal("exe");
            });
        });
        grid.querySelectorAll("[data-dl-msi]").forEach((btn) => {
            btn.addEventListener("click", () => openWindowsModal("msi"));
        });
        grid.querySelectorAll("[data-dl-ss]").forEach((btn) => {
            btn.addEventListener("click", () => openWindowsModal("info"));
        });
    }

    // ==================== 4-Card Full-Width Zero-Tech Switcher ====================
    function initZeroTechTabs() {
        const cards = document.querySelectorAll("[data-tab-target]");
        const panels = document.querySelectorAll("[data-tab-panel]");
        if (!cards.length) return;

        function activateTab(id) {
            cards.forEach((c) => {
                const active = c.dataset.tabTarget === id;
                c.classList.toggle("active", active);
                c.setAttribute("aria-selected", String(active));
            });
            panels.forEach((p) => {
                p.classList.toggle("active", p.dataset.tabPanel === id);
            });
        }

        cards.forEach((card) => {
            card.addEventListener("click", () => activateTab(card.dataset.tabTarget));
        });
    }

    // ==================== Dark / Light Mode Auto-Detection & Mobile Menu ====================
    function initThemeAndMenu() {
        const mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
        if (mq && mq.addEventListener) {
            mq.addEventListener("change", (e) => {
                let saved = null;
                try { saved = localStorage.getItem("auralyne_site_theme"); } catch (_) {}
                if (saved !== "dark" && saved !== "light") {
                    document.documentElement.classList.toggle("dark", e.matches);
                    window.dispatchEvent(new CustomEvent("auralyne-theme-change"));
                }
            });
        }

        const themeBtn = document.getElementById("theme-toggle-btn");
        if (themeBtn) {
            themeBtn.addEventListener("click", () => {
                const isDark = document.documentElement.classList.toggle("dark");
                try { localStorage.setItem("auralyne_site_theme", isDark ? "dark" : "light"); } catch (_) {}
                window.dispatchEvent(new CustomEvent("auralyne-theme-change"));
            });
        }

        const menuBtn = document.getElementById("mobile-menu-btn");
        const navLinks = document.getElementById("nav-links");
        if (menuBtn && navLinks) {
            menuBtn.addEventListener("click", () => {
                const open = navLinks.classList.toggle("open");
                menuBtn.setAttribute("aria-expanded", String(open));
            });
            navLinks.querySelectorAll("a").forEach((a) => {
                a.addEventListener("click", () => navLinks.classList.remove("open"));
            });
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        renderDownloadCard();
        renderDlHero();
        renderDlOs();
        initModal();
        initZeroTechTabs();
        initThemeAndMenu();
        // Anonymous homepage visit counter: one coarse ping per homepage
        // load (root or any locale index.html). No identifiers, failures
        // are silent.
        var pagePath = window.location.pathname || "";
        if (/(^|\/)index\.html$/.test(pagePath) || pagePath === "/" || pagePath === "") {
            fetch("https://auralyne-telemetry.contact-auralyne.workers.dev/v1/telemetry", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ metrics: { site_visit: "home" } }),
                keepalive: true,
            }).catch(() => {});
        }
        // Anonymous download counter: one aggregate ping per click on a
        // real release-asset link/button — platform only, no identifiers,
        // failures are silent. Covers the Windows SmartScreen modal links
        // and the download-page hero CTA (dl-cta-win/dl-cta-mobile) too —
        // they live outside #download-card.
        document.addEventListener("click", (e) => {
            if (!e.isTrusted) return;
            const el = e.target.closest && e.target.closest("a, button");
            if (!el) return;
            const href = el.getAttribute("href") || "";
            const isAsset =
                el.id === "btn-download-win" ||
                el.id === "dl-cta-win" ||
                el.id === "dl-cta-mobile" ||
                el.hasAttribute("data-dl-exe") ||
                el.hasAttribute("data-dl-msi") ||
                (href.includes("auralyne/auralyne/releases") && href.includes("/download/"));
            if (!isAsset) return;
            const platform =
                el.id === "dl-cta-mobile"
                    ? "Other"
                    : currentOS === "macos" ? "macOS" : currentOS === "linux" ? "Linux" : "Windows";
            fetch("https://auralyne-telemetry.contact-auralyne.workers.dev/v1/telemetry", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ metrics: { download_platform: platform } }),
                keepalive: true,
            }).catch(() => {});
        });
        hydrateFromGitHub();
        window.addEventListener("auralyne-lang-change", renderDownloadCard);
    });
})();
