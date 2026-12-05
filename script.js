// Animasi Memasukkan Kode Markas (~5 Detik, Anti-Stuck)
let vaultTypingTimer = null;
let vaultGrantTimer = null;
let vaultOpenTimer = null;
let vaultCleanupTimer = null;
let vaultHasOpened = false;

function finishVaultSplashNow() {
    if (vaultHasOpened) return;
    vaultHasOpened = true;

    if (vaultTypingTimer) clearInterval(vaultTypingTimer);
    if (vaultGrantTimer) clearTimeout(vaultGrantTimer);
    if (vaultOpenTimer) clearTimeout(vaultOpenTimer);

    const splash = document.getElementById("splash-screen");
    if (!splash) return;

    splash.classList.add("vault-open");

    const finalize = () => {
        splash.classList.add("vault-done");
        splash.removeEventListener("transitionend", finalize);
        if (vaultCleanupTimer) clearTimeout(vaultCleanupTimer);
    };

    splash.addEventListener("transitionend", finalize, { once: true });
    vaultCleanupTimer = setTimeout(finalize, 650);
}

function startCodeTypingSplash(totalDurationMs = 5000) {
    if (vaultHasOpened) return;
    const splash = document.getElementById("splash-screen");
    const vaultCore = document.getElementById("vaultCore");
    const vaultStatus = document.getElementById("vaultStatus");
    const codeDisplay = document.getElementById("vaultCodeDisplay");

    if (!splash) return;

    const targetCode = "YANZ-2026";
    const maskTemplate = "••••-••••";
    let stepIndex = 0;

    if (vaultTypingTimer) clearInterval(vaultTypingTimer);
    if (vaultGrantTimer) clearTimeout(vaultGrantTimer);
    if (vaultOpenTimer) clearTimeout(vaultOpenTimer);

    const typingWindowMs = Math.floor(totalDurationMs * 0.52);
    const stepInterval = Math.max(120, Math.floor(typingWindowMs / targetCode.length));

    vaultTypingTimer = setInterval(() => {
        stepIndex++;
        const typedPart = targetCode.slice(0, stepIndex);
        const maskedPart = maskTemplate.slice(stepIndex);
        if (codeDisplay) {
            codeDisplay.textContent = typedPart + maskedPart;
        }
        if (vaultStatus && stepIndex < targetCode.length) {
            vaultStatus.textContent = `MEMASUKKAN KODE AKSES (${stepIndex}/${targetCode.length})...`;
        }
        if (stepIndex >= targetCode.length) {
            clearInterval(vaultTypingTimer);
            vaultTypingTimer = null;
            if (vaultStatus) vaultStatus.textContent = "MEMVERIFIKASI KODE MARKAS...";
        }
    }, stepInterval);

    vaultGrantTimer = setTimeout(() => {
        if (codeDisplay) codeDisplay.textContent = targetCode;
        if (vaultStatus) vaultStatus.textContent = "KODE DITERIMA // ACCESS GRANTED";
        if (vaultCore) vaultCore.classList.add("granted");
    }, Math.floor(totalDurationMs * 0.72));

    vaultOpenTimer = setTimeout(() => {
        finishVaultSplashNow();
    }, totalDurationMs);
}

document.addEventListener("DOMContentLoaded", () => {
    startCodeTypingSplash(5000);
    setTimeout(finishVaultSplashNow, 6200);
    renderAccountAndQuotaUI();
});

window.addEventListener("load", () => {
    setTimeout(finishVaultSplashNow, 5200);
});

// --- KONFIGURASI AKUN, LOGIN/REGISTER POJOK WEB, VIP UNLIMITED, ADMIN & BATASAN SERVER ---
const ADMIN_PASSCODE = "YANZADMIN2026";

const DEFAULT_SERVER_CONFIG = {
    guestQuota: 15,
    memberQuota: 40,
    vipUnlimited: true,
    cooldownMs: 4000,
    vipCooldownMs: 2000,
    maxBatchPhotos: 15
};

const STORAGE_KEYS = {
    session: "yanzdl_session_v1",
    users: "yanzdl_registered_users_v1",
    quota: "yanzdl_quota_v2",
    config: "yanzdl_server_config_v1",
    banned: "yanzdl_banned_users_v1"
};

const sessionMediaCache = new Map();
let lastCheckTimestamp = 0;

function getTodayKey() {
    return new Date().toISOString().slice(0, 10);
}

function sanitizeUsername(raw) {
    return String(raw || "").trim().replace(/^@+/, "").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 24);
}

function getRegisteredUsers() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.users);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveRegisteredUsers(users) {
    try {
        localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
    } catch {
        // Abaikan error storage
    }
}

function getServerConfig() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.config);
        if (!raw) return { ...DEFAULT_SERVER_CONFIG };
        const parsed = JSON.parse(raw);
        return {
            guestQuota: Math.max(1, Number(parsed.guestQuota) || DEFAULT_SERVER_CONFIG.guestQuota),
            memberQuota: Math.max(1, Number(parsed.memberQuota) || DEFAULT_SERVER_CONFIG.memberQuota),
            vipUnlimited: true,
            cooldownMs: Math.max(1000, (Number(parsed.cooldownSec) || Math.round(DEFAULT_SERVER_CONFIG.cooldownMs / 1000)) * 1000),
            vipCooldownMs: DEFAULT_SERVER_CONFIG.vipCooldownMs,
            maxBatchPhotos: Math.max(1, Math.min(50, Number(parsed.maxBatchPhotos) || DEFAULT_SERVER_CONFIG.maxBatchPhotos))
        };
    } catch {
        return { ...DEFAULT_SERVER_CONFIG };
    }
}

function saveServerConfig(cfg) {
    try {
        localStorage.setItem(STORAGE_KEYS.config, JSON.stringify({
            guestQuota: cfg.guestQuota,
            memberQuota: cfg.memberQuota,
            cooldownSec: Math.round(cfg.cooldownMs / 1000),
            maxBatchPhotos: cfg.maxBatchPhotos
        }));
    } catch {
        // Abaikan error storage
    }
}

function getBannedUsers() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.banned);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveBannedUsers(list) {
    try {
        localStorage.setItem(STORAGE_KEYS.banned, JSON.stringify(list));
    } catch {
        // Abaikan error storage
    }
}

function findBanEntry(username) {
    const clean = String(username || "").trim().toLowerCase();
    if (!clean) return null;
    return getBannedUsers().find(item => String(item.username || "").toLowerCase() === clean) || null;
}

function getAccountState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.session);
        if (!raw) return { username: "", tier: "guest" };
        const parsed = JSON.parse(raw);
        const tier = ["member", "vip", "admin"].includes(parsed.tier) ? parsed.tier : "guest";
        const username = sanitizeUsername(parsed.username || "");
        if (!username) return { username: "", tier: "guest" };
        return { username, tier };
    } catch {
        return { username: "", tier: "guest" };
    }
}

function saveAccountState(account) {
    try {
        localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(account));
    } catch {
        // Abaikan error storage
    }
}

function getQuotaState() {
    const today = getTodayKey();
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.quota);
        if (!raw) return { date: today, used: 0 };
        const parsed = JSON.parse(raw);
        if (parsed.date !== today) {
            return { date: today, used: 0 };
        }
        return { date: today, used: Number(parsed.used) || 0 };
    } catch {
        return { date: today, used: 0 };
    }
}

function saveQuotaState(quota) {
    try {
        localStorage.setItem(STORAGE_KEYS.quota, JSON.stringify(quota));
    } catch {
        // Abaikan error storage
    }
}

function isUnlimitedTier(tier) {
    return tier === "vip" || tier === "admin";
}

function getDailyLimit() {
    const acc = getAccountState();
    const cfg = getServerConfig();
    if (acc.tier === "vip" || acc.tier === "admin") return Infinity;
    if (acc.tier === "member") return cfg.memberQuota;
    return cfg.guestQuota;
}

function getActiveCooldownMs() {
    const acc = getAccountState();
    const cfg = getServerConfig();
    return isUnlimitedTier(acc.tier) ? cfg.vipCooldownMs : cfg.cooldownMs;
}

function consumeQuotaUnit() {
    const acc = getAccountState();
    if (isUnlimitedTier(acc.tier)) return;
    const quota = getQuotaState();
    quota.used += 1;
    saveQuotaState(quota);
    renderAccountAndQuotaUI();
}

function renderAccountAndQuotaUI() {
    const acc = getAccountState();
    const quota = getQuotaState();
    const cfg = getServerConfig();
    const limit = getDailyLimit();
    const cooldownSec = Math.round(getActiveCooldownMs() / 1000);
    const banEntry = acc.username ? findBanEntry(acc.username) : null;

    const cornerBtn = document.getElementById("cornerAuthBtn");
    const loggedOutView = document.getElementById("cornerLoggedOutView");
    const loggedInView = document.getElementById("cornerLoggedInView");
    const sessionUserEl = document.getElementById("cornerSessionUser");
    const sessionMetaEl = document.getElementById("cornerSessionMeta");
    const cornerAdminBtn = document.getElementById("cornerAdminBtn");

    const userLabel = document.getElementById("quotaUserLabel");
    const remainLabel = document.getElementById("quotaRemainLabel");
    const guardLabel = document.getElementById("quotaGuardLabel");

    const tierLabelMap = {
        guest: "Tamu",
        member: "Member",
        vip: "VIP Unlimited",
        admin: "Admin"
    };
    const tierBadge = tierLabelMap[acc.tier] || "Tamu";

    if (cornerBtn) {
        if (acc.username) {
            cornerBtn.textContent = `👤 @${acc.username}`;
            cornerBtn.classList.add("active-user");
        } else {
            cornerBtn.textContent = "🔐 Login / Register";
            cornerBtn.classList.remove("active-user");
        }
    }

    if (loggedOutView && loggedInView) {
        if (acc.username) {
            loggedOutView.style.display = "none";
            loggedInView.style.display = "block";
            if (sessionUserEl) sessionUserEl.textContent = `@${acc.username}`;
            if (sessionMetaEl) {
                sessionMetaEl.textContent = banEntry
                    ? `Status: TERBANNED (${banEntry.reason || "Spam"})`
                    : `Paket: ${tierBadge} • ${limit === Infinity ? "Unlimited (∞)" : `${Math.max(0, limit - quota.used)}/${limit} kuota`}`;
            }
            if (cornerAdminBtn) {
                cornerAdminBtn.style.display = acc.tier === "admin" ? "block" : "none";
            }
        } else {
            loggedOutView.style.display = "block";
            loggedInView.style.display = "none";
        }
    }

    if (userLabel) {
        userLabel.textContent = `Akun: ${acc.username ? `@${acc.username} (${tierBadge})` : "Tamu"}`;
    }
    if (remainLabel) {
        if (banEntry) {
            remainLabel.textContent = "Status: TERBANNED";
        } else if (limit === Infinity) {
            remainLabel.textContent = "Kuota: Unlimited (∞)";
        } else {
            const remaining = Math.max(0, limit - quota.used);
            remainLabel.textContent = `Sisa kuota: ${remaining}/${limit} hari ini`;
        }
    }
    if (guardLabel) {
        guardLabel.textContent = `Guard: Aktif (Jeda ${cooldownSec}d • Maks ${cfg.maxBatchPhotos} foto)`;
    }
}

function toggleCornerAuthMenu(event) {
    if (event) event.stopPropagation();
    const popover = document.getElementById("cornerAuthPopover");
    const btn = document.getElementById("cornerAuthBtn");
    if (!popover) return;
    const willOpen = !popover.classList.contains("open");
    popover.classList.toggle("open", willOpen);
    if (btn) btn.setAttribute("aria-expanded", String(willOpen));
}

function closeCornerAuthMenu() {
    const popover = document.getElementById("cornerAuthPopover");
    const btn = document.getElementById("cornerAuthBtn");
    if (popover) popover.classList.remove("open");
    if (btn) btn.setAttribute("aria-expanded", "false");
}

function switchAuthTab(mode) {
    const tabLogin = document.getElementById("tabLoginBtn");
    const tabReg = document.getElementById("tabRegisterBtn");
    const loginForm = document.getElementById("cornerLoginForm");
    const regForm = document.getElementById("cornerRegisterForm");
    const isReg = mode === "register";

    if (tabLogin) tabLogin.classList.toggle("active", !isReg);
    if (tabReg) tabReg.classList.toggle("active", isReg);
    if (loginForm) loginForm.style.display = isReg ? "none" : "flex";
    if (regForm) regForm.style.display = isReg ? "flex" : "none";
}

function switchToLoginForm() {
    const loggedOutView = document.getElementById("cornerLoggedOutView");
    const loggedInView = document.getElementById("cornerLoggedInView");
    if (loggedOutView) loggedOutView.style.display = "block";
    if (loggedInView) loggedInView.style.display = "none";
    switchAuthTab("login");
}

function handleCornerRegister(event) {
    event.preventDefault();
    const userEl = document.getElementById("regUsername");
    const passEl = document.getElementById("regPassword");
    const tierEl = document.getElementById("regTier");
    if (!userEl || !passEl || !tierEl) return;

    const username = sanitizeUsername(userEl.value);
    const password = passEl.value.trim();
    const tier = tierEl.value === "vip" ? "vip" : "member";

    if (username.length < 2) {
        showToast("Username minimal 2 karakter", "progress");
        return;
    }
    if (password.length < 4) {
        showToast("Sandi minimal 4 karakter", "progress");
        return;
    }

    const users = getRegisteredUsers();
    const exists = users.some(u => String(u.username || "").toLowerCase() === username.toLowerCase());
    if (exists) {
        showToast("Username sudah terdaftar, silakan Login", "progress");
        switchAuthTab("login");
        const loginUserEl = document.getElementById("loginUsername");
        if (loginUserEl) loginUserEl.value = username;
        return;
    }

    users.push({
        username,
        password,
        tier,
        createdAt: new Date().toISOString()
    });
    saveRegisteredUsers(users);
    saveAccountState({ username, tier });

    userEl.value = "";
    passEl.value = "";
    renderAccountAndQuotaUI();
    closeCornerAuthMenu();

    const banEntry = findBanEntry(username);
    if (banEntry) {
        showError(`Akun @${username} terdaftar namun terkena ban: ${banEntry.reason || "Spam"}.`);
        return;
    }
    clearError();
    showToast(tier === "vip" ? `Akun VIP Unlimited @${username} aktif` : `Akun @${username} terdaftar & masuk`, "success");
}

function handleCornerLogin(event) {
    event.preventDefault();
    const userEl = document.getElementById("loginUsername");
    const passEl = document.getElementById("loginPassword");
    if (!userEl || !passEl) return;

    const username = sanitizeUsername(userEl.value);
    const password = passEl.value.trim();

    if (username.length < 2 || !password) {
        showToast("Lengkapi username dan sandi", "progress");
        return;
    }

    // Cek login Admin dengan kode akses admin
    if (password === ADMIN_PASSCODE) {
        saveAccountState({ username, tier: "admin" });
        passEl.value = "";
        renderAccountAndQuotaUI();
        closeCornerAuthMenu();
        clearError();
        showToast(`Masuk sebagai Admin (@${username})`, "success");
        return;
    }

    const users = getRegisteredUsers();
    const matched = users.find(
        u => String(u.username || "").toLowerCase() === username.toLowerCase() && u.password === password
    );

    if (!matched) {
        showToast("Username atau sandi tidak cocok", "progress");
        return;
    }

    const tier = matched.tier === "vip" ? "vip" : "member";
    saveAccountState({ username: matched.username, tier });
    passEl.value = "";
    renderAccountAndQuotaUI();
    closeCornerAuthMenu();

    const banEntry = findBanEntry(matched.username);
    if (banEntry) {
        showError(`Akun @${matched.username} sedang diblokir (ban) oleh admin: ${banEntry.reason || "Spam"}.`);
        showToast(`Akun @${matched.username} terbanned`, "progress");
        return;
    }

    clearError();
    showToast(tier === "vip" ? `Masuk VIP Unlimited (@${matched.username})` : `Selamat datang, @${matched.username}`, "success");
}

function logoutAccount() {
    saveAccountState({ username: "", tier: "guest" });
    renderAccountAndQuotaUI();
    closeCornerAuthMenu();
    showToast("Keluar ke mode Tamu", "progress");
}

function openAdminFromCorner() {
    closeCornerAuthMenu();
    openAdminModal();
}

// --- FUNGSI PANEL ADMIN (BATASAN & BAN AKUN) ---
function openAdminModal() {
    const acc = getAccountState();
    if (acc.tier !== "admin") {
        showError("Akses ditolak. Login sebagai Admin terlebih dahulu.");
        return;
    }

    const cfg = getServerConfig();
    const guestEl = document.getElementById("cfgGuestQuota");
    const memberEl = document.getElementById("cfgMemberQuota");
    const coolEl = document.getElementById("cfgCooldownSec");
    const maxPhotoEl = document.getElementById("cfgMaxPhotos");

    if (guestEl) guestEl.value = cfg.guestQuota;
    if (memberEl) memberEl.value = cfg.memberQuota;
    if (coolEl) coolEl.value = Math.round(cfg.cooldownMs / 1000);
    if (maxPhotoEl) maxPhotoEl.value = cfg.maxBatchPhotos;

    renderBannedUsersList();
    const modal = document.getElementById("adminModal");
    if (modal) modal.classList.add("show");
}

function closeAdminModal() {
    const modal = document.getElementById("adminModal");
    if (modal) modal.classList.remove("show");
}

function saveAdminLimits(event) {
    event.preventDefault();
    const acc = getAccountState();
    if (acc.tier !== "admin") return;

    const guestQuota = Math.max(1, Math.min(500, Number(document.getElementById("cfgGuestQuota")?.value) || DEFAULT_SERVER_CONFIG.guestQuota));
    const memberQuota = Math.max(1, Math.min(1000, Number(document.getElementById("cfgMemberQuota")?.value) || DEFAULT_SERVER_CONFIG.memberQuota));
    const cooldownSec = Math.max(1, Math.min(60, Number(document.getElementById("cfgCooldownSec")?.value) || 4));
    const maxBatchPhotos = Math.max(1, Math.min(50, Number(document.getElementById("cfgMaxPhotos")?.value) || DEFAULT_SERVER_CONFIG.maxBatchPhotos));

    saveServerConfig({
        guestQuota,
        memberQuota,
        cooldownMs: cooldownSec * 1000,
        maxBatchPhotos
    });

    renderAccountAndQuotaUI();
    showToast("Batasan server diperbarui", "success");
}

function renderBannedUsersList() {
    const container = document.getElementById("bannedListContainer");
    if (!container) return;

    const banned = getBannedUsers();
    if (banned.length === 0) {
        container.innerHTML = `<div class="bannedItem"><span style="color:#94a3b8;">Belum ada akun yang di-ban.</span></div>`;
        return;
    }

    container.innerHTML = banned.map(item => `
        <div class="bannedItem">
            <div class="bannedMeta">
                <strong>@${escapeHTML(item.username)}</strong>
                <span>${escapeHTML(item.reason || "Spam / Penyalahgunaan")}</span>
            </div>
            <button type="button" class="unbanBtn" onclick="unbanAccount('${escapeAttribute(item.username)}')">Unban</button>
        </div>
    `).join("");
}

function handleBanAccount(event) {
    event.preventDefault();
    const acc = getAccountState();
    if (acc.tier !== "admin") return;

    const userInput = document.getElementById("banUsernameInput");
    const reasonInput = document.getElementById("banReasonInput");
    if (!userInput) return;

    const cleaned = sanitizeUsername(userInput.value);
    if (cleaned.length < 2) {
        showToast("Masukkan username valid untuk di-ban", "progress");
        return;
    }

    if (acc.username && cleaned.toLowerCase() === acc.username.toLowerCase()) {
        showToast("Tidak bisa mem-ban akun Admin yang sedang aktif", "progress");
        return;
    }

    const reason = reasonInput ? reasonInput.value.trim().slice(0, 80) : "";
    const list = getBannedUsers().filter(item => String(item.username || "").toLowerCase() !== cleaned.toLowerCase());
    list.unshift({
        username: cleaned,
        reason: reason || "Spam permintaan",
        bannedAt: new Date().toISOString()
    });

    saveBannedUsers(list);
    userInput.value = "";
    if (reasonInput) reasonInput.value = "";
    renderBannedUsersList();
    renderAccountAndQuotaUI();
    showToast(`Akun @${cleaned} berhasil di-ban`, "success");
}

function unbanAccount(username) {
    const acc = getAccountState();
    if (acc.tier !== "admin") return;

    const list = getBannedUsers().filter(item => String(item.username || "").toLowerCase() !== String(username || "").toLowerCase());
    saveBannedUsers(list);
    renderBannedUsersList();
    renderAccountAndQuotaUI();
    showToast(`Ban @${username} dicabut`, "success");
}

const TIKTOK_API_ENDPOINTS = [
    {
        name: "Server Utama (tikwm)",
        buildUrl: (targetUrl) => "https://www.tikwm.com/api/?url=" + encodeURIComponent(targetUrl) + "&hd=1"
    },
    {
        name: "Server Cadangan 1 (tikwm mirror)",
        buildUrl: (targetUrl) => "https://tikwm.com/api/?url=" + encodeURIComponent(targetUrl) + "&hd=1"
    },
    {
        name: "Server Cadangan 2 (tikwm v1)",
        buildUrl: (targetUrl) => "https://www.tikwm.com/api/feed/search?keywords=" + encodeURIComponent(targetUrl) + "&count=1&cursor=0&hd=1"
    }
];

let currentURL = "";
let currentBioText = "";
let currentCarouselImages = [];
let currentDownloadPrefix = "yanzdl_media";
let toastTimer = null;

function getApkUrlValue() {
    const apkInput = document.getElementById("apkDownloadUrl");
    return apkInput ? apkInput.value.trim() : "";
}

async function copyApkLink() {
    const apkUrl = getApkUrlValue();
    if (!apkUrl || apkUrl.includes("example.com")) {
        showError("Silakan ganti dulu tautan APK placeholder (example.com) dengan link APK YanzDL asli Anda.");
        return;
    }
    try {
        await navigator.clipboard.writeText(apkUrl);
        showToast("Link APK YanzDL disalin", "copy");
    } catch {
        prompt("Salin link APK berikut:", apkUrl);
    }
}

function triggerApkDownload() {
    clearError();
    const apkUrl = getApkUrlValue();
    if (!apkUrl || apkUrl.includes("example.com")) {
        showError("Link download APK belum diatur. Ganti URL pada #apkDownloadUrl di index.html dengan link file .apk Anda.");
        return;
    }

    showToast("Memulai unduhan YanzDL.apk...", "progress");
    const a = document.createElement("a");
    a.href = apkUrl;
    a.download = "YanzDL.apk";
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
}

function resolveVideoCode(info, sourceUrl = "") {
    const rawId = info && (info.id || info.aweme_id || info.video_id);
    if (rawId !== undefined && rawId !== null) {
        const cleanedId = String(rawId).replace(/[^a-zA-Z0-9_-]/g, "").trim();
        if (cleanedId) return cleanedId;
    }

    const matchFromUrl = String(sourceUrl || "").match(/(?:video|photo)\/(\d+)/i);
    if (matchFromUrl && matchFromUrl[1]) {
        return matchFromUrl[1];
    }

    return "media";
}

function buildYanzDownloadPrefix(info, sourceUrl = "") {
    const code = resolveVideoCode(info, sourceUrl);
    return `yanzdl_${code}`;
}

function resolveBestMediaSources(info) {
    const normalUrl = String((info && (info.play || info.wmplay)) || "").trim();
    const rawHdUrl = String((info && (info.hdplay || info.play)) || "").trim();
    const musicUrl = String((info && (info.music || info.music_info?.play || info.play)) || "").trim();

    const hasDistinctHd = Boolean(rawHdUrl && normalUrl && rawHdUrl !== normalUrl);
    const hdUrl = rawHdUrl || normalUrl;

    return {
        normalUrl,
        hdUrl,
        musicUrl,
        hasDistinctHd
    };
}

function showToast(message, type = "success") {
    const toast = document.getElementById("toastNotification");
    const toastMsg = document.getElementById("toastMessage");
    const toastIcon = document.getElementById("toastIcon");
    if (!toast || !toastMsg || !toastIcon) return;

    toastMsg.textContent = message;
    toastIcon.textContent = type === "copy" ? "📋" : type === "progress" ? "⏳" : "✨";

    toast.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

function showError(message) {
    const errorBox = document.getElementById("errorBox");
    if (!errorBox) return;
    errorBox.textContent = message;
    errorBox.classList.add("show");
}

function clearError() {
    const errorBox = document.getElementById("errorBox");
    if (!errorBox) return;
    errorBox.textContent = "";
    errorBox.classList.remove("show");
}

function syncClearButton() {
    const input = document.getElementById("urlInput");
    const clearBtn = document.getElementById("clearInputBtn");
    if (!input || !clearBtn) return;
    clearBtn.classList.toggle("visible", input.value.length > 0);
}

function clearURLInput() {
    const input = document.getElementById("urlInput");
    clearError();
    if (!input) return;
    input.value = "";
    syncClearButton();
    input.focus();
}

function buildMetaCardHTML(info) {
    const hasTitle = Boolean(info && info.title && String(info.title).trim());
    const hasAuthor = Boolean(info && info.author && info.author.nickname);
    if (!hasTitle && !hasAuthor) return "";

    let metaRows = "";
    if (hasTitle) {
        metaRows += `<div class="metaRow">
                        <div class="bioHeader">
                            <b>Bio / Judul:</b>
                            <button type="button" class="copyBioBtn" onclick="copyBio()">📝 Salin Bio</button>
                        </div>
                        <div class="bioText">${escapeHTML(info.title)}</div>
                     </div>`;
    }
    if (hasAuthor) {
        metaRows += `<div class="metaRow"><b>Pembuat:</b> ${escapeHTML(info.author.nickname)}</div>`;
    }
    return `<div class="metaCard">${metaRows}</div>`;
}

function normalizeTikTokPayload(payload) {
    if (!payload || typeof payload !== "object") return null;

    if (payload.code === 0 && payload.data) {
        if (Array.isArray(payload.data.videos) && payload.data.videos.length > 0) {
            return payload.data.videos[0];
        }
        if (payload.data.play || payload.data.hdplay || (Array.isArray(payload.data.images) && payload.data.images.length > 0)) {
            return payload.data;
        }
    }

    return null;
}

async function fetchJsonWithTimeout(endpointUrl, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(endpointUrl, {
            signal: controller.signal,
            headers: { "Accept": "application/json" }
        });
        if (!res.ok) {
            const err = new Error(`HTTP_${res.status}`);
            err.statusCode = res.status;
            throw err;
        }
        return await res.json();
    } catch (err) {
        if (err && err.name === "AbortError") {
            const timeoutErr = new Error("TIMEOUT");
            timeoutErr.isTimeout = true;
            throw timeoutErr;
        }
        throw err;
    } finally {
        clearTimeout(timer);
    }
}

async function fetchTikTokMediaWithFallback(url, statusEl) {
    if (sessionMediaCache.has(url)) {
        if (statusEl) statusEl.textContent = "Memuat dari cache sesi (hemat server)...";
        return { info: sessionMediaCache.get(url), sourceName: "Cache Sesi" };
    }

    let lastError = null;
    let sawUnavailableMedia = false;

    for (let i = 0; i < TIKTOK_API_ENDPOINTS.length; i++) {
        const endpoint = TIKTOK_API_ENDPOINTS[i];
        if (statusEl) {
            statusEl.textContent = i === 0
                ? `Memindai stream di ${endpoint.name}...`
                : `Beralih ke ${endpoint.name} (${i + 1}/${TIKTOK_API_ENDPOINTS.length})...`;
        }

        try {
            const rawData = await fetchJsonWithTimeout(endpoint.buildUrl(url), 8000);
            const normalized = normalizeTikTokPayload(rawData);

            if (normalized) {
                sessionMediaCache.set(url, normalized);
                return { info: normalized, sourceName: endpoint.name };
            }

            if (rawData && rawData.code !== 0 && rawData.msg) {
                const msgLower = String(rawData.msg).toLowerCase();
                if (msgLower.includes("private") || msgLower.includes("not found") || msgLower.includes("deleted") || msgLower.includes("url")) {
                    sawUnavailableMedia = true;
                }
                lastError = new Error(rawData.msg);
            } else {
                lastError = new Error("EMPTY_MEDIA_DATA");
            }
        } catch (err) {
            lastError = err;
        }
    }

    if (sawUnavailableMedia) {
        throw new Error("Konten tidak ditemukan, bersifat privat, atau sudah dihapus oleh pembuatnya.");
    }
    if (lastError && lastError.isTimeout) {
        throw new Error("Waktu permintaan habis (timeout). Semua server API sedang sibuk atau jaringan lambat.");
    }
    if (lastError && lastError.statusCode === 429) {
        throw new Error("Batas permintaan sementara tercapai (rate limit). Coba lagi beberapa saat lagi.");
    }
    if (lastError && lastError.message && lastError.message.startsWith("HTTP_")) {
        throw new Error(`Server media merespons dengan galat (${lastError.message.replace("HTTP_", "HTTP ")}).`);
    }
    if (lastError && lastError.message === "EMPTY_MEDIA_DATA") {
        throw new Error("Data video atau foto kosong pada respons server.");
    }
    throw new Error("Gagal terhubung ke seluruh server API. Periksa koneksi internet Anda lalu coba lagi.");
}

function syncPhotoSelectionUI() {
    const checkboxes = document.querySelectorAll(".photo-select-cb");
    let selectedCount = 0;

    checkboxes.forEach(cb => {
        const tile = cb.closest(".photoTile");
        if (cb.checked) {
            selectedCount++;
            if (tile) tile.classList.add("selected");
        } else {
            if (tile) tile.classList.remove("selected");
        }
    });

    const countLabel = document.getElementById("selectedPhotosCount");
    if (countLabel) {
        countLabel.textContent = `${selectedCount} / ${checkboxes.length} dipilih`;
    }

    const selectedBtn = document.getElementById("downloadSelectedPhotosBtn");
    if (selectedBtn) {
        selectedBtn.textContent = `✅ Unduh Terpilih (${selectedCount})`;
    }
}

function togglePhotoSelection(index) {
    const cb = document.getElementById(`photoCb_${index}`);
    if (!cb) return;
    cb.checked = !cb.checked;
    syncPhotoSelectionUI();
}

function setAllPhotosSelection(checked) {
    const checkboxes = document.querySelectorAll(".photo-select-cb");
    checkboxes.forEach(cb => {
        cb.checked = checked;
    });
    syncPhotoSelectionUI();
}

async function pasteURL() {
    const input = document.getElementById("urlInput");
    clearError();
    if (!input) return;
    try {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
            input.value = text.trim();
            syncClearButton();
            input.focus();
            showToast("Link ditempel dari clipboard", "copy");
        } else {
            input.focus();
            showToast("Clipboard kosong", "progress");
        }
    } catch {
        input.focus();
        showToast("Tekan & tahan kolom input untuk menempel link", "progress");
    }
}

async function processURL() {
    const input = document.getElementById("urlInput");
    const checkBtn = document.getElementById("checkBtn");
    const loading = document.getElementById("loading");
    const loadingStatus = document.getElementById("loadingStatus");
    const result = document.getElementById("result");
    if (!input || !checkBtn || !loading || !result) return;

    if (checkBtn.disabled) return;

    const acc = getAccountState();
    if (acc.username && acc.tier !== "admin") {
        const banEntry = findBanEntry(acc.username);
        if (banEntry) {
            showError(`Akses diblokir (BANNED): akun @${acc.username} terkena ban karena ${banEntry.reason || "spam"}.`);
            return;
        }
    }

    const url = input.value.trim();

    clearError();
    result.classList.remove("show");
    currentBioText = "";
    currentCarouselImages = [];

    if (!url) {
        showError("Silakan tempel atau masukkan link TikTok terlebih dahulu.");
        input.focus();
        return;
    }
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
        showError("Format link tidak valid. Link harus diawali http:// atau https://.");
        input.focus();
        return;
    }

    currentURL = url;

    if (!url.toLowerCase().includes("tiktok.com") && !url.toLowerCase().includes("vm.tiktok.com")) {
        showError("Link bukan dari TikTok. Masukkan link video atau foto TikTok yang valid.");
        input.focus();
        return;
    }

    const quota = getQuotaState();
    const dailyLimit = getDailyLimit();
    if (!sessionMediaCache.has(url) && dailyLimit !== Infinity && quota.used >= dailyLimit) {
        showError(`Kuota cek harian Anda (${dailyLimit}x/hari) sudah habis. Register/Login VIP Unlimited atau tunggu reset besok.`);
        return;
    }

    const cooldownMs = getActiveCooldownMs();
    const now = Date.now();
    const elapsed = now - lastCheckTimestamp;
    if (!sessionMediaCache.has(url) && elapsed < cooldownMs) {
        const waitSec = Math.ceil((cooldownMs - elapsed) / 1000);
        showError(`Terlalu cepat! Tunggu ${waitSec} detik lagi sebelum cek link baru agar server tetap stabil.`);
        return;
    }

    checkBtn.disabled = true;
    lastCheckTimestamp = Date.now();
    if (loadingStatus) loadingStatus.textContent = "Menganalisis tautan & memindai video...";
    loading.style.display = "block";

    try {
        const fromCache = sessionMediaCache.has(url);
        const { info } = await fetchTikTokMediaWithFallback(url, loadingStatus);
        if (!fromCache) {
            consumeQuotaUnit();
        }

        loading.style.display = "none";
        if (loadingStatus) loadingStatus.textContent = "";
        const platformEl = document.getElementById("platformName");
        if (platformEl) platformEl.textContent = "TikTok";

        currentBioText = info && info.title ? String(info.title).trim() : "";
        const filePrefix = buildYanzDownloadPrefix(info, url);

        let html = "";
        let actionButtons = "";

        if (info.images && info.images.length > 0) {
            currentCarouselImages = info.images.slice();
            currentDownloadPrefix = filePrefix;

            html += `<div class="mediaStage">`;
            html += `<div class="mediaStageHeader"><span>🖼️ Slide Foto Carousel</span><span>${info.images.length} Foto</span></div>`;
            html += `<div class="selectionToolbar">
                        <span class="selectionCount" id="selectedPhotosCount">${info.images.length} / ${info.images.length} dipilih</span>
                        <div class="selectionActions">
                            <button type="button" class="miniSelectBtn" onclick="setAllPhotosSelection(true)">Pilih Semua</button>
                            <button type="button" class="miniSelectBtn" onclick="setAllPhotosSelection(false)">Batal Pilih</button>
                        </div>
                     </div>`;
            html += `<div class="photoGrid">`;

            info.images.forEach((imgUrl, index) => {
                html += `<div class="photoTile selected" id="photoTile_${index}">
                            <label class="photoCheckWrap" title="Pilih foto ${index + 1}">
                                <input type="checkbox" id="photoCb_${index}" class="photo-select-cb" checked onchange="syncPhotoSelectionUI()">
                            </label>
                            <img src="${escapeAttribute(imgUrl)}" alt="Foto ${index + 1}" loading="lazy" onclick="togglePhotoSelection(${index})">
                            <button type="button" onclick="downloadFileDirectly('${escapeAttribute(imgUrl)}', '${escapeAttribute(filePrefix)}_foto_${index + 1}.jpg', 'photo', this)">Unduh #${index + 1}</button>
                         </div>`;
            });
            html += `</div></div>`;

            html += buildMetaCardHTML(info);

            actionButtons += `<button type="button" id="downloadSelectedPhotosBtn" class="primary" onclick="downloadSelectedPhotos(this)">✅ Unduh Terpilih (${info.images.length})</button>`;
            actionButtons += `<button type="button" class="photo-btn" onclick="downloadAllPhotos(currentCarouselImages, currentDownloadPrefix, this)">📸 Unduh Semua Foto</button>`;
            if (info.music) {
                actionButtons += `<button type="button" class="mp3-btn" onclick="downloadFileDirectly('${escapeAttribute(info.music)}', '${escapeAttribute(filePrefix)}_Audio.mp3', 'music', this)">🎵 Download MP3</button>`;
            }
            actionButtons += `<button type="button" class="secondary" onclick="copyURL()">Salin Link</button>`;
        } else {
            const { normalUrl, hdUrl, musicUrl, hasDistinctHd } = resolveBestMediaSources(info);
            const previewUrl = hasDistinctHd ? hdUrl : normalUrl;
            const qualityBadge = hasDistinctHd ? "HD Terpisah Tersedia" : "HD Mengikuti Sumber";

            html += `
                <div class="mediaStage">
                    <div class="mediaStageHeader"><span>🎬 Pratinjau Video</span><span>${qualityBadge}</span></div>
                    <div class="videoFrame">
                        <video controls controlsList="nodownload" preload="metadata" poster="${escapeAttribute(info.cover || '')}">
                            <source src="${escapeAttribute(previewUrl)}" type="video/mp4">
                            Browser Anda tidak mendukung pemutar video.
                        </video>
                    </div>
                </div>
            `;

            html += buildMetaCardHTML(info);

            actionButtons += `<button type="button" class="hd-btn" onclick="downloadFileDirectly('${escapeAttribute(hdUrl)}', '${escapeAttribute(filePrefix)}_HD.mp4', 'video_hd', this)">✨ Download HD</button>`;
            actionButtons += `<button type="button" class="primary" onclick="downloadFileDirectly('${escapeAttribute(normalUrl)}', '${escapeAttribute(filePrefix)}_Normal.mp4', 'video', this)">⬇️ Download Normal</button>`;
            actionButtons += `<button type="button" class="mp3-btn" onclick="downloadFileDirectly('${escapeAttribute(musicUrl)}', '${escapeAttribute(filePrefix)}_Audio.mp3', 'music', this)">🎵 Download MP3</button>`;
            actionButtons += `<button type="button" class="secondary" onclick="copyURL()">Salin Link</button>`;
        }

        const resultInfo = document.getElementById("resultInfo");
        const actionRow = document.getElementById("actionRowContainer");
        if (resultInfo) resultInfo.innerHTML = html;
        if (actionRow) actionRow.innerHTML = actionButtons;

        result.classList.add("show");
        if (info.images && info.images.length > 0) {
            syncPhotoSelectionUI();
        }
    } catch (error) {
        loading.style.display = "none";
        if (loadingStatus) loadingStatus.textContent = "";
        showError(error && error.message ? error.message : "Gagal memuat preview media. Silakan coba lagi.");
    } finally {
        checkBtn.disabled = false;
    }
}

async function downloadFileDirectly(fileUrl, filename, fileType, btnElement = null) {
    if (!fileUrl) {
        showError("Tautan file unduhan tidak tersedia.");
        return;
    }

    const doneMessage = fileType === "music"
        ? "Musik telah di download"
        : fileType === "photo"
            ? "Foto telah di download"
            : fileType === "video_hd"
                ? "Video HD telah di download"
                : "Video telah di download";

    const originalText = btnElement ? btnElement.textContent : "";
    if (btnElement) {
        btnElement.disabled = true;
        btnElement.textContent = "⏳ Menyiapkan...";
    }
    showToast(fileType === "video_hd" ? "Menyiapkan video HD..." : "Menyiapkan file...", "progress");

    try {
        const response = await fetch(fileUrl, { mode: "cors" });
        if (!response.ok) throw new Error("Blob fetch gagal");
        const blob = await response.blob();
        if (!blob || blob.size === 0) throw new Error("Blob kosong");

        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.style.display = "none";
        a.href = blobUrl;
        a.download = filename;

        document.body.appendChild(a);
        a.click();

        setTimeout(() => {
            window.URL.revokeObjectURL(blobUrl);
            if (a.parentNode) a.parentNode.removeChild(a);
        }, 300);

        showToast(doneMessage, "success");
    } catch (e) {
        const a = document.createElement("a");
        a.href = fileUrl;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();

        showToast("Membuka tautan media langsung", "progress");
    } finally {
        if (btnElement) {
            btnElement.disabled = false;
            btnElement.textContent = originalText;
        }
    }
}

async function downloadSelectedPhotos(btnElement = null) {
    clearError();
    const cfg = getServerConfig();
    const checkboxes = document.querySelectorAll(".photo-select-cb");
    const chosen = [];

    checkboxes.forEach((cb, idx) => {
        if (cb.checked && currentCarouselImages[idx]) {
            chosen.push({ url: currentCarouselImages[idx], index: idx });
        }
    });

    if (chosen.length === 0) {
        showError("Pilih minimal satu foto terlebih dahulu sebelum mengunduh.");
        showToast("Belum ada foto yang dipilih", "progress");
        return;
    }

    if (chosen.length > cfg.maxBatchPhotos) {
        showError(`Batas unduh massal sekaligus maksimal ${cfg.maxBatchPhotos} foto agar perangkat & server tetap ringan. Kurangi pilihan Anda.`);
        return;
    }

    const originalText = btnElement ? btnElement.textContent : "";
    if (btnElement) {
        btnElement.disabled = true;
        btnElement.textContent = `⏳ Mengunduh (${chosen.length})...`;
    }
    showToast(`Menyiapkan ${chosen.length} foto terpilih...`, "progress");

    for (let i = 0; i < chosen.length; i++) {
        const item = chosen[i];
        await downloadFileDirectly(item.url, `${currentDownloadPrefix}_foto_${item.index + 1}.jpg`, "photo");
        if (i < chosen.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 450));
        }
    }

    if (btnElement) {
        btnElement.disabled = false;
        btnElement.textContent = originalText;
    }
    syncPhotoSelectionUI();
}

async function downloadAllPhotos(imagesArray, basePrefix, btnElement = null) {
    if (!imagesArray || imagesArray.length === 0) return;
    const cfg = getServerConfig();
    if (imagesArray.length > cfg.maxBatchPhotos) {
        showError(`Slide ini memiliki ${imagesArray.length} foto. Gunakan "Pilih Semua / Unduh Terpilih" maksimal ${cfg.maxBatchPhotos} foto per batch agar tidak membebani.`);
        return;
    }
    const prefix = basePrefix || "yanzdl_media";
    const originalText = btnElement ? btnElement.textContent : "";
    if (btnElement) {
        btnElement.disabled = true;
        btnElement.textContent = "⏳ Mengunduh...";
    }
    showToast("Menyiapkan semua foto...", "progress");
    for (let i = 0; i < imagesArray.length; i++) {
        await downloadFileDirectly(imagesArray[i], `${prefix}_foto_${i + 1}.jpg`, "photo");
        if (i < imagesArray.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 450));
        }
    }
    if (btnElement) {
        btnElement.disabled = false;
        btnElement.textContent = originalText;
    }
}

async function copyBio() {
    if (!currentBioText) {
        showError("Tidak ada teks bio untuk disalin.");
        return;
    }
    try {
        await navigator.clipboard.writeText(currentBioText);
        showToast("Bio sudah di salin", "copy");
    } catch {
        prompt("Salin bio berikut:", currentBioText);
    }
}

async function copyURL() {
    if (!currentURL) {
        showError("Tidak ada link untuk disalin.");
        return;
    }
    try {
        await navigator.clipboard.writeText(currentURL);
        showToast("Link sudah di salin", "copy");
    } catch {
        prompt("Salin link berikut:", currentURL);
    }
}

function showAbout() {
    const modal = document.getElementById("modal");
    if (modal) modal.classList.add("show");
}

function closeAbout() {
    const modal = document.getElementById("modal");
    if (modal) modal.classList.remove("show");
}

function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
    return String(value)
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

document.addEventListener("DOMContentLoaded", () => {
    const urlInput = document.getElementById("urlInput");
    const modal = document.getElementById("modal");
    const adminModal = document.getElementById("adminModal");
    const cornerPopover = document.getElementById("cornerAuthPopover");

    if (urlInput) {
        urlInput.addEventListener("keydown", function (event) {
            if (event.key === "Enter") {
                processURL();
            }
        });
    }

    document.addEventListener("click", function (event) {
        if (cornerPopover && cornerPopover.classList.contains("open")) {
            const clickedInsideCorner = event.target.closest("#cornerAuthWrap");
            if (!clickedInsideCorner) {
                closeCornerAuthMenu();
            }
        }
    });

    if (modal) {
        modal.addEventListener("click", function (event) {
            if (event.target === modal) {
                closeAbout();
            }
        });
    }

    if (adminModal) {
        adminModal.addEventListener("click", function (event) {
            if (event.target === adminModal) {
                closeAdminModal();
            }
        });
    }
});
