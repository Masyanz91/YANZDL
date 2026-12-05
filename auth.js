const ADMIN_PASSCODE = "YANZADMIN2026";
const AUTH_KEYS = {
    session: "yanzdl_session_v1",
    users: "yanzdl_registered_users_v1",
    banned: "yanzdl_banned_users_v1"
};

function sanitizeUsername(raw) {
    return String(raw || "").trim().replace(/^@+/, "").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 24);
}

function getRegisteredUsers() {
    try {
        const raw = localStorage.getItem(AUTH_KEYS.users);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveRegisteredUsers(users) {
    try {
        localStorage.setItem(AUTH_KEYS.users, JSON.stringify(users));
    } catch {}
}

function saveSession(session) {
    try {
        localStorage.setItem(AUTH_KEYS.session, JSON.stringify(session));
    } catch {}
}

function findBanEntry(username) {
    try {
        const raw = localStorage.getItem(AUTH_KEYS.banned);
        const list = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(list)) return null;
        return list.find(item => String(item.username || "").toLowerCase() === String(username || "").toLowerCase()) || null;
    } catch {
        return null;
    }
}

function showAuthMessage(text) {
    const box = document.getElementById("authMsg");
    if (!box) return;
    box.textContent = text;
    box.classList.add("show");
}

function handleRegisterSubmit(event) {
    event.preventDefault();
    const userEl = document.getElementById("regUsername");
    const passEl = document.getElementById("regPassword");
    const tierEl = document.getElementById("regTier");
    if (!userEl || !passEl || !tierEl) return;

    const username = sanitizeUsername(userEl.value);
    const password = passEl.value.trim();
    const tier = tierEl.value === "vip" ? "vip" : "member";

    if (username.length < 2) {
        showAuthMessage("Username minimal 2 karakter huruf/angka.");
        return;
    }
    if (password.length < 4) {
        showAuthMessage("Sandi minimal 4 karakter.");
        return;
    }

    const users = getRegisteredUsers();
    if (users.some(u => String(u.username || "").toLowerCase() === username.toLowerCase())) {
        showAuthMessage("Username sudah terdaftar. Silakan buka halaman Login.");
        return;
    }

    users.push({ username, password, tier, createdAt: new Date().toISOString() });
    saveRegisteredUsers(users);
    saveSession({ username, tier });

    const banEntry = findBanEntry(username);
    if (banEntry) {
        showAuthMessage(`Akun @${username} terdaftar namun sedang di-ban: ${banEntry.reason || "Spam"}.`);
        return;
    }

    window.location.href = "index.html";
}

function handleLoginSubmit(event) {
    event.preventDefault();
    const userEl = document.getElementById("loginUsername");
    const passEl = document.getElementById("loginPassword");
    if (!userEl || !passEl) return;

    const username = sanitizeUsername(userEl.value);
    const password = passEl.value.trim();

    if (username.length < 2 || !password) {
        showAuthMessage("Masukkan username dan sandi terlebih dahulu.");
        return;
    }

    if (password === ADMIN_PASSCODE) {
        saveSession({ username, tier: "admin" });
        window.location.href = "index.html";
        return;
    }

    const users = getRegisteredUsers();
    const matched = users.find(
        u => String(u.username || "").toLowerCase() === username.toLowerCase() && u.password === password
    );

    if (!matched) {
        showAuthMessage("Username atau sandi tidak ditemukan.");
        return;
    }

    const tier = matched.tier === "vip" ? "vip" : "member";
    saveSession({ username: matched.username, tier });
    window.location.href = "index.html";
}
