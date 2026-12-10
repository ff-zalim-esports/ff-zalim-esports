
const API_BASE = "http://127.0.0.1:5000";

const classicGrid = document.getElementById("classicGrid");
const brGrid = document.getElementById("brGrid");

const classicPrices = [
    { entry: 19, prize: 35 },
    { entry: 49, prize: 85 },
    { entry: 69, prize: 120 }
];

const classicMatches = [
    { name: "1v1 Desert Eagle", size: "1v1", weapon: "Only Desert Eagle", image: "images/1v1_desert.jpeg" },
    { name: "1v1 Shotgun", size: "1v1", weapon: "Only Shotgun", image: "images/1v1_shotgun.jpeg" },
    { name: "2v2 Desert Eagle", size: "2v2", weapon: "Only Desert Eagle", image: "images/2v2_desert.jpeg" },
    { name: "2v2 Shotgun", size: "2v2", weapon: "Only Shotgun", image: "images/2v2_shotgun.jpeg" },
    { name: "4v4 Desert Eagle", size: "4v4", weapon: "Only Desert Eagle", image: "images/4v4_desert.jpeg" },
    { name: "4v4 Shotgun", size: "4v4", weapon: "Only Shotgun", image: "images/4v4_shotgun.jpeg" }
];

const brMatches = [
    { name: "BR Duo", detail: "Team Tournament", entry: 20, prize: 150, extra: "24 Teams", image: "images/br_duo.jpeg" },
    { name: "BR Solo", detail: "Solo Tournament", entry: 15, prize: 70, extra: "48 Players · ₹5 per kill", image: "images/br_solo.jpeg" },
    { name: "BR Squad", detail: "Squad Tournament", entry: 35, prize: 150, extra: "12 Teams · ₹15 MVP Reward", image: "images/br_squad.jpeg" }
];

let selectedTournament = null;
let currentUser = null;

/* API AND MODAL HELPERS */

function showModal(id) {
    document.getElementById(id).classList.add("show");
}

function hideModal(id) {
    document.getElementById(id).classList.remove("show");
}

function showInfo(title, message) {
    document.getElementById("infoTitle").textContent = title;
    document.getElementById("infoMessage").textContent = message;
    showModal("infoModal");
}

async function apiRequest(path, options = {}) {
    const response = await fetch(API_BASE + path, {
        credentials: "include",
        ...options
    });

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("Server se valid response nahi mila.");
    }

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Request failed.");
    }

    return data;
}

/* PAGE NAVIGATION */

function showHomePage() {
    document.getElementById("homePage").hidden = false;
    document.getElementById("dashboardPage").hidden = true;
    document.body.classList.remove("dashboard-open");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function showDashboardPage() {
    if (!currentUser) return;

    document.getElementById("homePage").hidden = true;
    document.getElementById("dashboardPage").hidden = false;
    document.body.classList.add("dashboard-open");

    window.scrollTo({ top: 0, behavior: "smooth" });
    updateDashboardProfile();
    loadDashboardStats();
}

document.getElementById("backHomeBtn").addEventListener("click", showHomePage);
document.getElementById("brandHome").addEventListener("click", event => {
    event.preventDefault();
    showHomePage();
});

/* HEADER ACCOUNT */

function updateHeaderAccount() {
    const loginBtn = document.getElementById("loginBtn");
    const profileBtn = document.getElementById("headerProfileBtn");
    const profileImage = document.getElementById("headerProfileImage");

    if (!currentUser) {
        loginBtn.hidden = false;
        profileBtn.hidden = true;
        profileImage.removeAttribute("src");
        return;
    }

    loginBtn.hidden = true;

    if (currentUser.profile_photo) {
        profileImage.src =
            `${API_BASE}/uploads/${encodeURIComponent(currentUser.profile_photo)}`;
        profileBtn.hidden = false;
    } else {
        profileBtn.hidden = true;
        profileImage.removeAttribute("src");
    }
}

document.getElementById("headerProfileBtn").addEventListener("click", openAccount);

/* CLASSIC MATCHES */

function renderClassic() {
    classicGrid.innerHTML = "";

    classicMatches.forEach(match => {
        const card = document.createElement("article");
        card.className = "tournament-card";

        const optionsHTML = classicPrices.map(option => `
            <button class="classic-book"
                data-match="${match.name}"
                data-size="${match.size}"
                data-type="${match.weapon}"
                data-entry="${option.entry}"
                data-prize="${option.prize}">
                ₹${option.entry} Entry · ₹${option.prize} Prize
            </button>
        `).join("");

        card.innerHTML = `
            <img class="tournament-image" src="${match.image}"
                 alt="${match.name}" loading="lazy">
            <div class="card-content">
                <span class="card-tag">CLASSIC CUSTOM ROOM</span>
                <h3>${match.name}</h3>
                <p class="card-description">${match.size} · ${match.weapon}</p>
                <div class="card-options">${optionsHTML}</div>
            </div>
        `;

        classicGrid.appendChild(card);
    });

    document.querySelectorAll(".classic-book").forEach(button => {
        button.addEventListener("click", () => {
            openBooking({
                category: "Classic Squad / Custom Room",
                match: button.dataset.match,
                size: button.dataset.size,
                type: button.dataset.type,
                entry: Number(button.dataset.entry),
                prize: Number(button.dataset.prize)
            });
        });
    });
}

/* BR MATCHES */

function renderBR() {
    brGrid.innerHTML = "";

    brMatches.forEach(match => {
        const card = document.createElement("article");
        card.className = "tournament-card";

        card.innerHTML = `
            <img class="tournament-image" src="${match.image}"
                 alt="${match.name}" loading="lazy">
            <div class="card-content">
                <span class="card-tag">BATTLE ROYALE RANK</span>
                <h3>${match.name}</h3>
                <p class="card-description">${match.detail}</p>
                <p class="card-description">${match.extra}</p>
                <div class="card-options">
                    <button class="br-book">
                        ENTRY ₹${match.entry} · PRIZE ₹${match.prize}
                        <br>VIEW MATCH DETAILS →
                    </button>
                </div>
            </div>
        `;

        card.querySelector(".br-book").addEventListener("click", () => {
            openBooking({
                category: "BR Rank",
                match: match.name,
                type: match.detail,
                entry: match.entry,
                prize: match.prize
            });
        });

        brGrid.appendChild(card);
    });
}

/* BOOKING DETAILS */

function openBooking(tournament) {
    selectedTournament = tournament;

    document.getElementById("bookingTitle").textContent =
        "MATCH DETAILS: " + tournament.match;

    document.getElementById("bookingDetails").innerHTML = `
        <p><strong>Category:</strong> ${tournament.category}</p>
        <p><strong>Match:</strong> ${tournament.match}</p>
        <p><strong>Type:</strong> ${tournament.type}</p>
        <p><strong>Entry shown:</strong> ₹${tournament.entry}</p>
        <p><strong>Prize shown:</strong> ₹${tournament.prize}</p>
    `;

    const warning = document.getElementById("bookingWarning");
    const accept = document.getElementById("bookingAccept");

    if (tournament.category === "Classic Squad / Custom Room") {
        warning.innerHTML = `
            <div class="booking-warning">
                <h3>⚠ ONE TAP ONLY – IMPORTANT RULE</h3>
                <p>Ek baar mein sirf EK GOLI fire karni hai.</p>
                <p>Auto Fire aur lagatar goli chalana strictly prohibited hai.</p>
                <p>Har shot One Tap hona chahiye.</p>
                <p>Rule break karne par player/team disqualify ho sakta hai.</p>
            </div>
        `;

        accept.innerHTML = `
            <label>
                <input type="checkbox" id="acceptRules">
                Maine One Tap Only rule padh liya hai aur main ise follow karunga.
            </label>
        `;
    } else {
        warning.innerHTML = "";
        accept.innerHTML = "";
    }

    showModal("bookingModal");
}

document.getElementById("continueBookingBtn").addEventListener("click", () => {
    const accepted = document.getElementById("acceptRules");

    if (
        selectedTournament &&
        selectedTournament.category === "Classic Squad / Custom Room" &&
        (!accepted || !accepted.checked)
    ) {
        showInfo("One Tap Rule",
            "Aage badhne se pehle One Tap Only rule accept karna zaroori hai.");
        return;
    }

    hideModal("bookingModal");

    if (!currentUser) {
        openAuthModal("login");
        return;
    }

    showInfo("Match Information",
        "Tumhara account login hai. Tournament booking abhi activate nahi hai.");
});

/* LOGIN / REGISTER */

function setAuthMode(mode) {
    document.getElementById("loginForm").hidden = mode !== "login";
    document.getElementById("registerForm").hidden = mode !== "register";

    document.getElementById("showLoginBtn").style.opacity =
        mode === "login" ? "1" : ".55";

    document.getElementById("showRegisterBtn").style.opacity =
        mode === "register" ? "1" : ".55";

    document.getElementById("authMessage").textContent =
        mode === "login"
            ? "Apne mobile number aur password se login karein."
            : "Naya account banane ke liye details enter karein.";

    loadCaptcha(mode);
}

async function loadCaptcha(mode) {
    const questionId = mode === "login"
        ? "loginCaptchaQuestion"
        : "registerCaptchaQuestion";

    const answerId = mode === "login"
        ? "loginCaptchaAnswer"
        : "registerCaptchaAnswer";

    document.getElementById(questionId).textContent = "CAPTCHA loading...";
    document.getElementById(answerId).value = "";

    try {
        const data = await apiRequest("/api/captcha");
        document.getElementById(questionId).textContent =
            "CAPTCHA: " + data.question;
    } catch {
        document.getElementById(questionId).textContent =
            "CAPTCHA load nahi hua. Refresh button dabayein.";
    }
}

function openAuthModal(mode = "login") {
    showModal("loginModal");
    setAuthMode(mode);
}

document.getElementById("loginBtn").addEventListener("click", () => {
    openAuthModal("login");
});

document.getElementById("meNav").addEventListener("click", openAccount);
document.getElementById("myTournamentsBtn").addEventListener("click", openAccount);

document.getElementById("showLoginBtn").addEventListener("click", () => {
    setAuthMode("login");
});

document.getElementById("showRegisterBtn").addEventListener("click", () => {
    setAuthMode("register");
});

document.getElementById("refreshLoginCaptcha").addEventListener("click", () => {
    loadCaptcha("login");
});

document.getElementById("refreshRegisterCaptcha").addEventListener("click", () => {
    loadCaptcha("register");
});

/* LOGIN SUBMIT */

document.getElementById("loginForm").addEventListener("submit", async event => {
    event.preventDefault();

    const message = document.getElementById("authMessage");
    message.textContent = "Logging in...";

    const payload = {
        mobile: document.getElementById("loginMobile").value.trim(),
        password: document.getElementById("loginPassword").value,
        captcha_answer: document.getElementById("loginCaptchaAnswer").value.trim()
    };

    try {
        const data = await apiRequest("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        currentUser = data.user;
        updateHeaderAccount();
        hideModal("loginModal");

        if (!currentUser.profile_complete) {
            openProfileSetup();
        } else {
            showDashboardPage();
        }
    } catch (error) {
        message.textContent = error.message;
        await loadCaptcha("login");
    }
});

/* REGISTER SUBMIT */

document.getElementById("registerForm").addEventListener("submit", async event => {
    event.preventDefault();

    const message = document.getElementById("authMessage");
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (password !== confirmPassword) {
        message.textContent = "Password aur Confirm Password match nahi karte.";
        return;
    }

    message.textContent = "Creating account...";

    const payload = {
        mobile: document.getElementById("registerMobile").value.trim(),
        password,
        confirm_password: confirmPassword,
        captcha_answer: document.getElementById("registerCaptchaAnswer").value.trim()
    };

    try {
        const data = await apiRequest("/api/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        currentUser = data.user;
        updateHeaderAccount();
        hideModal("loginModal");
        openProfileSetup();
    } catch (error) {
        message.textContent = error.message;
        await loadCaptcha("register");
    }
});

/* PROFILE */

function openProfileSetup() {
    document.getElementById("playerName").value =
        currentUser?.player_name || "";

    document.getElementById("dateOfBirth").value =
        currentUser?.date_of_birth || "";

    document.getElementById("profilePhoto").value = "";
    document.getElementById("profileMessage").textContent = "";

    showModal("profileModal");
}

async function saveProfile() {
    const playerName = document.getElementById("playerName").value.trim();
    const dob = document.getElementById("dateOfBirth").value;
    const photo = document.getElementById("profilePhoto").files[0];

    if (!playerName) {
        document.getElementById("profileMessage").textContent =
            "Player Name enter karna zaroori hai.";
        return;
    }

    if (photo && photo.size > 3 * 1024 * 1024) {
        document.getElementById("profileMessage").textContent =
            "Photo 3 MB se chhoti honi chahiye.";
        return;
    }

    const formData = new FormData();
    formData.append("player_name", playerName);
    formData.append("date_of_birth", dob);

    if (photo) {
        formData.append("profile_photo", photo);
    }

    document.getElementById("profileMessage").textContent = "Saving profile...";

    try {
        const data = await apiRequest("/api/profile", {
            method: "POST",
            body: formData
        });

        currentUser = data.user;
        updateHeaderAccount();
        hideModal("profileModal");
        showDashboardPage();
    } catch (error) {
        document.getElementById("profileMessage").textContent = error.message;
    }
}

document.getElementById("profileForm").addEventListener("submit", async event => {
    event.preventDefault();
    await saveProfile();
});

document.getElementById("skipDobBtn").addEventListener("click", async () => {
    document.getElementById("dateOfBirth").value = "";
    await saveProfile();
});

/* DASHBOARD PROFILE */

function updateDashboardProfile() {
    if (!currentUser) return;

    const photo = document.getElementById("dashboardPhoto");
    const avatar = document.getElementById("dashboardAvatar");

    document.getElementById("dashboardName").textContent =
        currentUser.player_name || "Player";

    document.getElementById("dashboardMobile").textContent =
        "Mobile: " + (currentUser.mobile || "-");

    document.getElementById("dashboardDob").textContent =
        currentUser.date_of_birth
            ? "Date of Birth: " + currentUser.date_of_birth
            : "Date of Birth: Not added";

    if (currentUser.profile_photo) {
        photo.src =
            `${API_BASE}/uploads/${encodeURIComponent(currentUser.profile_photo)}`;
        photo.hidden = false;
        avatar.hidden = true;
    } else {
        photo.hidden = true;
        photo.removeAttribute("src");
        avatar.hidden = false;
        avatar.textContent =
            (currentUser.player_name || "P").charAt(0).toUpperCase();
    }
}

async function loadDashboardStats() {
    try {
        const data = await apiRequest("/api/dashboard");

        document.getElementById("matchesBooked").textContent =
            data.stats.matches_booked ?? 0;

        document.getElementById("playerPoints").textContent =
            data.stats.points ?? 0;

        if (data.user) {
            currentUser = data.user;
            updateHeaderAccount();
            updateDashboardProfile();
        }
    } catch (error) {
        console.error("Dashboard error:", error.message);
    }
}

/* WALLET DISPLAY ONLY */

document.getElementById("depositInfoBtn").addEventListener("click", () => {
    showInfo(
        "Deposit Information",
        "Wallet deposit facility is currently not active. No payment has been collected."
    );
});

/* EDIT PROFILE */

document.getElementById("editProfileBtn").addEventListener("click", () => {
    openProfileSetup();
});

/* OPEN ACCOUNT */

async function openAccount() {
    if (!currentUser) {
        try {
            const data = await apiRequest("/api/me");
            currentUser = data.user;
            updateHeaderAccount();
        } catch {
            openAuthModal("login");
            return;
        }
    }

    if (!currentUser.profile_complete) {
        openProfileSetup();
        return;
    }

    showDashboardPage();
}

/* LOGOUT */

document.getElementById("logoutBtn").addEventListener("click", async () => {
    try {
        await apiRequest("/api/logout", { method: "POST" });
    } catch (error) {
        console.error(error.message);
    }

    currentUser = null;
    updateHeaderAccount();
    showHomePage();
    showInfo("Logged Out", "Tumhara account logout ho gaya hai.");
});

/* MODAL CLOSE */

document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => {
        hideModal(button.dataset.close);
    });
});

document.querySelectorAll(".modal").forEach(modal => {
    modal.addEventListener("click", event => {
        if (event.target === modal) {
            modal.classList.remove("show");
        }
    });
});

/* BOTTOM NAV */

document.querySelectorAll(".nav-item[data-nav]").forEach(item => {
    item.addEventListener("click", () => {
        document.querySelectorAll(".nav-item[data-nav]").forEach(nav => {
            nav.classList.remove("active");
        });
        item.classList.add("active");
    });
});

/* WHATSAPP CONTACT ROTATION */

const supportNumbers = ["9033671549", "8809837240", "6203456021"];
let previousSupportNumber = null;

function openRandomWhatsApp(event) {
    event.preventDefault();

    const availableNumbers = supportNumbers.filter(
        number => number !== previousSupportNumber
    );

    const selectedNumber =
        availableNumbers[Math.floor(Math.random() * availableNumbers.length)];

    previousSupportNumber = selectedNumber;

    window.open(
        `https://wa.me/91${selectedNumber}`,
        "_blank",
        "noopener,noreferrer"
    );
}

["whatsappBtn", "contactNav", "contactSectionBtn"].forEach(id => {
    const contactLink = document.getElementById(id);

    if (contactLink) {
        contactLink.addEventListener("click", openRandomWhatsApp);
    }
});

/* RESTORE LOGIN SESSION */

async function restoreLoginSession() {
    try {
        const data = await apiRequest("/api/me");
        currentUser = data.user;
    } catch {
        currentUser = null;
    }

    updateHeaderAccount();
}

/* INITIAL LOAD */

renderClassic();
renderBR();
restoreLoginSession();
