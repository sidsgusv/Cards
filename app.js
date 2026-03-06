const {
    getSession,
    isSupabaseReady,
    loginUser,
    logoutUser,
    onAuthStateChange,
    registerUser
} = window.AuthService || {};

const homeScreen = document.getElementById("home-screen");
const generateScreen = document.getElementById("generate-screen");
const welcomeUser = document.getElementById("welcome-user");

const openAuthBtn = document.getElementById("open-auth-btn");
const ctaLoginBtn = document.getElementById("cta-login-btn");
const adminBtn = document.getElementById("admin-btn");
const logoutBtn = document.getElementById("logout-btn");

const registerTab = document.getElementById("register-tab");
const loginTab = document.getElementById("login-tab");
const registerForm = document.getElementById("register-form");
const loginForm = document.getElementById("login-form");
const loginEmailInput = document.getElementById("login-email");
const loginPasswordInput = document.getElementById("login-password");
const authAlert = document.getElementById("auth-alert");

const floatingLayer = document.getElementById("floating-layer");

const cardsList = document.getElementById("cards-list");
const newCardBtn = document.getElementById("new-card-btn");

const wizardTabs = Array.from(document.querySelectorAll("#wizard-tabs .wizard-tab"));
const wizardSteps = Array.from(document.querySelectorAll("#wizard-steps .wizard-step"));
const wizardAlert = document.getElementById("wizard-alert");
const wizardPrevBtn = document.getElementById("wizard-prev");
const wizardNextBtn = document.getElementById("wizard-next");

const recipientNameInput = document.getElementById("recipient-name");
const greetingTextInput = document.getElementById("greeting-text");
const templateGrid = document.getElementById("template-grid");

const cardPreview = document.getElementById("card-preview");
const cardPreviewPlaceholder = document.getElementById("card-preview-placeholder");
const generatedCardImage = document.getElementById("generated-card-image");
const generatedCardText = document.getElementById("generated-card-text");

const saveCardBtn = document.getElementById("save-card-btn");
const shareCardBtn = document.getElementById("share-card-btn");
const deleteCardBtn = document.getElementById("delete-card-btn");
const confirmDeleteCardBtn = document.getElementById("confirm-delete-card-btn");

const shareUrlInput = document.getElementById("share-url-input");
const copyShareLinkBtn = document.getElementById("copy-share-link-btn");
const nativeShareBtn = document.getElementById("native-share-btn");
const shareModalMessage = document.getElementById("share-modal-message");

const authModalElement = document.getElementById("authModal");
const authModal = window.bootstrap?.Modal
    ? new window.bootstrap.Modal(authModalElement)
    : null;

const deleteCardModalElement = document.getElementById("deleteCardModal");
const deleteCardModal = window.bootstrap?.Modal
    ? new window.bootstrap.Modal(deleteCardModalElement)
    : null;

const shareCardModalElement = document.getElementById("shareCardModal");
const shareCardModal = window.bootstrap?.Modal
    ? new window.bootstrap.Modal(shareCardModalElement)
    : null;

const dbClient = window.supabase?.createClient && window.SUPABASE_URL && window.SUPABASE_ANON_KEY
    ? window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY)
    : null;

const TEMPLATE_BUCKET = "card-templates";

const wizardState = {
    currentStep: 0,
    selectedTemplate: "",
    lastAutoGreeting: "Happy birthday, {name}!",
    isGreetingCustom: false,
    currentUserId: "",
    currentCardId: "",
    currentSharingCode: "",
    cards: [],
    templates: []
};

function setAuthMessage(message, type = "success") {
    authAlert.textContent = message;
    authAlert.className = `alert alert-${type} mt-3`;
}

function clearAuthMessage() {
    authAlert.textContent = "";
    authAlert.className = "alert d-none mt-3";
}

function clearLoginFormFields() {
    if (loginEmailInput) {
        loginEmailInput.value = "";
    }

    if (loginPasswordInput) {
        loginPasswordInput.value = "";
    }
}

function setWizardMessage(message, type = "warning") {
    if (!wizardAlert) {
        return;
    }

    wizardAlert.textContent = message;
    wizardAlert.className = `alert alert-${type} mt-3 mb-0`;
}

function clearWizardMessage() {
    if (!wizardAlert) {
        return;
    }

    wizardAlert.textContent = "";
    wizardAlert.className = "alert d-none mt-3 mb-0";
}

function setShareMessage(message, type = "info") {
    if (!shareModalMessage) {
        return;
    }

    shareModalMessage.textContent = message;
    shareModalMessage.className = `alert alert-${type} mt-3 mb-0`;
}

function clearShareMessage() {
    if (!shareModalMessage) {
        return;
    }

    shareModalMessage.textContent = "";
    shareModalMessage.className = "alert d-none mt-3 mb-0";
}

function switchAuthTab(tab) {
    const isRegister = tab === "register";

    registerTab.classList.toggle("active", isRegister);
    loginTab.classList.toggle("active", !isRegister);
    registerForm.classList.toggle("d-none", !isRegister);
    loginForm.classList.toggle("d-none", isRegister);

    clearAuthMessage();
}

function showHome() {
    homeScreen.classList.remove("d-none");
    generateScreen.classList.add("d-none");
    logoutBtn.classList.add("d-none");
    adminBtn?.classList.add("d-none");
    openAuthBtn.classList.remove("d-none");
    welcomeUser.textContent = "";
}

async function getAdminStatus(userId = "") {
    if (!dbClient || !userId) {
        return false;
    }

    const { data, error } = await dbClient.rpc("is_admin");
    if (!error) {
        return Boolean(data);
    }

    const { data: roleRow, error: roleError } = await dbClient
        .from("user_roles")
        .select("user_role")
        .eq("user_id", userId)
        .maybeSingle();

    if (roleError) {
        return false;
    }

    return roleRow?.user_role === "admin";
}

async function showGenerateCard(session) {
    const user = session?.user;
    const displayName = user?.user_metadata?.display_name || user?.email || "Logged in user";

    homeScreen.classList.add("d-none");
    generateScreen.classList.remove("d-none");
    logoutBtn.classList.remove("d-none");
    openAuthBtn.classList.add("d-none");
    welcomeUser.textContent = `Hi, ${displayName}`;

    wizardState.currentUserId = user?.id || "";
    const isAdmin = await getAdminStatus(wizardState.currentUserId);
    adminBtn?.classList.toggle("d-none", !isAdmin);
    initializeWizard(user);
    await loadCardTemplates();
    await loadUserCards();
}

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomItem(items) {
    return items[Math.floor(Math.random() * items.length)];
}

function toTitleCase(value) {
    return value
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

function isAbsoluteUrl(value) {
    try {
        const url = new URL(String(value || ""), window.location.origin);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}

function extractTemplateFileName(value) {
    const normalized = String(value || "").trim();
    if (!normalized) {
        return "";
    }

    const withoutQuery = normalized.split("?")[0].split("#")[0];
    const segments = withoutQuery.split("/");
    const fileName = segments[segments.length - 1] || "";
    return fileName.trim().toLowerCase();
}

function toTemplatePublicUrl(imagePath) {
    const storagePath = String(imagePath || "").trim();
    if (!dbClient || !storagePath) {
        return "";
    }

    const { data } = dbClient
        .storage
        .from(TEMPLATE_BUCKET)
        .getPublicUrl(storagePath);

    return data?.publicUrl || "";
}

function normalizeTemplateSource(value) {
    const normalized = String(value || "").trim();
    if (!normalized) {
        return "";
    }

    if (normalized.startsWith("data:") || normalized.startsWith("blob:")) {
        return normalized;
    }

    if (isAbsoluteUrl(normalized)) {
        return normalized;
    }

    const fileName = extractTemplateFileName(normalized);
    if (fileName) {
        const matchingTemplate = wizardState.templates.find((template) => extractTemplateFileName(template.imagePath) === fileName);
        if (matchingTemplate?.src) {
            return matchingTemplate.src;
        }
    }

    if (normalized.includes("/")) {
        return toTemplatePublicUrl(normalized);
    }

    // Legacy cards may store only the filename; map it to the seeded storage folder.
    const fallbackFromFileName = toTemplatePublicUrl(`seed/${fileName || normalized}`);
    if (fallbackFromFileName) {
        return fallbackFromFileName;
    }

    return normalized;
}

async function loadCardTemplates() {
    if (!dbClient) {
        wizardState.templates = [];
        renderTemplateOptions();
        return;
    }

    const { data, error } = await dbClient
        .from("card_templates")
        .select("name, image_path")
        .order("created_at", { ascending: true });

    if (error) {
        wizardState.templates = [];
        renderTemplateOptions();
        setWizardMessage(`Unable to load templates: ${error.message}`, "danger");
        return;
    }

    wizardState.templates = (data || []).map((template) => {
        const imagePath = template.image_path || "";
        return {
            name: (template.name || toTitleCase(extractTemplateFileName(imagePath) || "template")).trim(),
            imagePath,
            src: toTemplatePublicUrl(imagePath)
        };
    }).filter((template) => Boolean(template.src));

    wizardState.templates.sort((a, b) => {
        const aSeed = String(a.imagePath || "").toLowerCase().startsWith("seed/");
        const bSeed = String(b.imagePath || "").toLowerCase().startsWith("seed/");

        if (aSeed !== bSeed) {
            return aSeed ? -1 : 1;
        }

        return String(a.name || "").localeCompare(String(b.name || ""));
    });

    renderTemplateOptions();

    if (wizardState.selectedTemplate) {
        wizardState.selectedTemplate = normalizeTemplateSource(wizardState.selectedTemplate);
    }

    if (wizardState.selectedTemplate && !wizardState.templates.some((template) => template.src === wizardState.selectedTemplate)) {
        selectTemplate("");
    }

    if (!wizardState.selectedTemplate) {
        tryAutoSelectTemplate();
    }

    renderGeneratedCard();
}

function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return "Unknown date";
    }

    return date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
    });
}

function getRecipientName() {
    return recipientNameInput?.value.trim() || "";
}

function getDefaultGreeting(name) {
    if (!name) {
        return "Happy birthday, {name}!";
    }

    return `Happy birthday, ${name}!`;
}

function getFinalGreetingText() {
    const baseText = greetingTextInput?.value.trim() || wizardState.lastAutoGreeting;
    const name = getRecipientName();
    return baseText.replace(/\{name\}/gi, name || "friend");
}

function getCardPayload() {
    const personName = getRecipientName();
    const greetingText = greetingTextInput?.value.trim() || getDefaultGreeting(personName);

    return {
        person_name: personName,
        image_template: wizardState.selectedTemplate,
        greeting_text: greetingText,
        card_date: new Date().toISOString()
    };
}

function getBasePath() {
    const path = window.location.pathname || "/";
    const lastSlashIndex = path.lastIndexOf("/");
    if (lastSlashIndex < 0) {
        return "/";
    }

    return path.slice(0, lastSlashIndex + 1);
}

function buildShareUrl(sharingCode) {
    if (!sharingCode) {
        return "";
    }

    const basePath = getBasePath();
    const origin = window.location.origin;
    return `${origin}${basePath}view-card.html?code=${encodeURIComponent(String(sharingCode).trim())}`;
}

function updateGreetingFromName(force = false) {
    if (!greetingTextInput) {
        return;
    }

    const suggestedGreeting = getDefaultGreeting(getRecipientName());
    const currentText = greetingTextInput.value.trim();

    if (force || !wizardState.isGreetingCustom || !currentText || currentText === wizardState.lastAutoGreeting) {
        greetingTextInput.value = suggestedGreeting;
        wizardState.isGreetingCustom = false;
    }

    wizardState.lastAutoGreeting = suggestedGreeting;
}

function selectTemplate(src) {
    wizardState.selectedTemplate = src;
    document.querySelectorAll(".template-option").forEach((option) => {
        option.classList.toggle("selected", option.dataset.src === src);
    });
    clearWizardMessage();
}

function tryAutoSelectTemplate() {
    if (wizardState.selectedTemplate) {
        return false;
    }

    const preferredTemplate = wizardState.templates.find((template) =>
        String(template.imagePath || "").toLowerCase().startsWith("seed/")
    ) || wizardState.templates[0];
    const preferredTemplateSrc = preferredTemplate?.src || "";

    if (!preferredTemplateSrc) {
        return false;
    }

    selectTemplate(preferredTemplateSrc);
    return true;
}

function renderTemplateOptions() {
    if (!templateGrid) {
        return;
    }

    templateGrid.innerHTML = "";

    wizardState.templates.forEach((template) => {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "template-option";
        option.dataset.src = template.src;
        option.setAttribute("aria-label", `Use template ${template.name || "Template"}`);

        const image = document.createElement("img");
        image.src = template.src;
        image.alt = template.name || "Card template";

        const caption = document.createElement("span");
        caption.className = "template-caption";
        caption.textContent = template.name || "Template";

        option.appendChild(image);
        option.appendChild(caption);

        option.addEventListener("click", () => {
            selectTemplate(template.src);
            renderGeneratedCard();
        });

        templateGrid.appendChild(option);
    });
}

function renderGeneratedCard() {
    if (!generatedCardImage || !generatedCardText || !cardPreview || !cardPreviewPlaceholder) {
        return;
    }

    const text = getFinalGreetingText();

    if (!wizardState.selectedTemplate) {
        cardPreview.classList.add("d-none");
        cardPreviewPlaceholder.classList.remove("d-none");
        cardPreviewPlaceholder.textContent = "Choose a template in Step 3, then click Generate Card.";
        return;
    }

    generatedCardImage.src = wizardState.selectedTemplate;
    generatedCardText.textContent = text;

    cardPreview.classList.remove("d-none");
    cardPreviewPlaceholder.classList.add("d-none");
}

function regenerateCardVariant() {
    if (!wizardState.templates.length) {
        setWizardMessage("No templates are available right now.", "warning");
        return;
    }

    const currentSrc = wizardState.selectedTemplate;
    const currentIndex = wizardState.templates.findIndex((template) => template.src === currentSrc);
    const nextIndex = currentIndex < 0
        ? 0
        : (currentIndex + 1) % wizardState.templates.length;
    const nextTemplate = wizardState.templates[nextIndex];

    if (!nextTemplate?.src) {
        setWizardMessage("Unable to regenerate card template.", "danger");
        return;
    }

    selectTemplate(nextTemplate.src);
    renderGeneratedCard();
}

function validateStep(step) {
    if (step === 0 && !getRecipientName()) {
        setWizardMessage("Enter a name to continue.", "warning");
        recipientNameInput?.focus();
        return false;
    }

    if (step === 2 && !wizardState.selectedTemplate) {
        if (tryAutoSelectTemplate()) {
            return true;
        }

        setWizardMessage("Choose a card template before generating.", "warning");
        return false;
    }

    clearWizardMessage();
    return true;
}

function updateWizardButtons() {
    if (!wizardPrevBtn || !wizardNextBtn) {
        return;
    }

    wizardPrevBtn.disabled = wizardState.currentStep === 0;

    if (wizardState.currentStep === 2) {
        wizardNextBtn.textContent = "Generate Card";
        return;
    }

    if (wizardState.currentStep === 3) {
        wizardNextBtn.textContent = "Regenerate";
        return;
    }

    wizardNextBtn.textContent = "Next";
}

function updateCardActionButtons() {
    if (!deleteCardBtn) {
        return;
    }

    deleteCardBtn.classList.toggle("d-none", !wizardState.currentCardId);
}

function setWizardStep(nextStep, options = {}) {
    const skipValidation = options.skipValidation || false;
    const maxStep = wizardSteps.length - 1;
    const clampedStep = Math.min(Math.max(nextStep, 0), maxStep);

    if (!skipValidation && clampedStep > wizardState.currentStep && !validateStep(wizardState.currentStep)) {
        return;
    }

    wizardState.currentStep = clampedStep;

    wizardTabs.forEach((tab) => {
        const tabStep = Number(tab.dataset.step);
        const isActive = tabStep === wizardState.currentStep;
        tab.classList.toggle("active", isActive);
        tab.setAttribute("aria-selected", String(isActive));
    });

    wizardSteps.forEach((stepPanel) => {
        const panelStep = Number(stepPanel.dataset.step);
        stepPanel.classList.toggle("d-none", panelStep !== wizardState.currentStep);
    });

    updateWizardButtons();

    if (wizardState.currentStep === 3) {
        renderGeneratedCard();
        updateCardActionButtons();
    }
}

function renderCardsList() {
    if (!cardsList) {
        return;
    }

    cardsList.innerHTML = "";

    if (wizardState.cards.length === 0) {
        const empty = document.createElement("div");
        empty.className = "cards-empty";
        empty.textContent = "No saved cards yet. Create a new one from the editor.";
        cardsList.appendChild(empty);
        return;
    }

    wizardState.cards.forEach((card) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "card-list-item";
        button.classList.toggle("active", card.id === wizardState.currentCardId);

        const title = document.createElement("span");
        title.className = "card-list-item-title";
        title.textContent = card.person_name || "Untitled card";

        const meta = document.createElement("span");
        meta.className = "card-list-item-meta";
        meta.textContent = formatDate(card.card_date || card.created_at);

        button.appendChild(title);
        button.appendChild(meta);

        button.addEventListener("click", () => {
            loadCardIntoWizard(card);
        });

        cardsList.appendChild(button);
    });
}

function loadCardIntoWizard(card) {
    wizardState.currentCardId = card.id;
    wizardState.currentSharingCode = card.sharing_code || "";

    if (recipientNameInput) {
        recipientNameInput.value = card.person_name || "";
    }

    if (greetingTextInput) {
        greetingTextInput.value = card.greeting_text || getDefaultGreeting(card.person_name || "");
    }

    wizardState.isGreetingCustom = true;
    wizardState.lastAutoGreeting = getDefaultGreeting(card.person_name || "");

    selectTemplate(normalizeTemplateSource(card.image_template || ""));
    renderGeneratedCard();
    renderCardsList();
    setWizardStep(3, { skipValidation: true });
    updateCardActionButtons();
}

function startNewCard() {
    const displayName = welcomeUser?.textContent?.replace(/^Hi,\s*/i, "") || "";

    wizardState.currentCardId = "";
    wizardState.currentSharingCode = "";

    if (recipientNameInput) {
        recipientNameInput.value = displayName.includes("@") ? "" : displayName;
    }

    wizardState.selectedTemplate = "";
    wizardState.isGreetingCustom = false;

    updateGreetingFromName(true);
    selectTemplate("");
    renderGeneratedCard();
    renderCardsList();
    clearWizardMessage();
    setWizardStep(0, { skipValidation: true });
    updateCardActionButtons();
}

async function loadUserCards(selectedCardId = "") {
    if (!dbClient || !wizardState.currentUserId) {
        wizardState.cards = [];
        renderCardsList();
        return;
    }

    const { data, error } = await dbClient
        .from("cards")
        .select("id, person_name, image_template, greeting_text, card_date, created_at, sharing_code")
        .eq("user_id", wizardState.currentUserId)
        .order("card_date", { ascending: false });

    if (error) {
        setWizardMessage(`Unable to load cards: ${error.message}`, "danger");
        wizardState.cards = [];
        renderCardsList();
        return;
    }

    wizardState.cards = (data || []).map((card) => ({
        ...card,
        image_template: normalizeTemplateSource(card.image_template)
    }));

    if (selectedCardId) {
        wizardState.currentCardId = selectedCardId;
        const selectedCard = wizardState.cards.find((card) => card.id === selectedCardId);
        wizardState.currentSharingCode = selectedCard?.sharing_code || wizardState.currentSharingCode;
    }

    renderCardsList();
}

async function saveCard() {
    if (!validateStep(0) || !validateStep(2)) {
        return;
    }

    renderGeneratedCard();

    if (!dbClient || !wizardState.currentUserId) {
        setWizardMessage("Supabase client is not ready. Check your configuration.", "danger");
        return;
    }

    const payload = getCardPayload();

    let query;
    if (wizardState.currentCardId) {
        query = dbClient
            .from("cards")
            .update(payload)
            .eq("id", wizardState.currentCardId)
            .eq("user_id", wizardState.currentUserId)
            .select("id, sharing_code")
            .single();
    } else {
        query = dbClient
            .from("cards")
            .insert({
                ...payload,
                user_id: wizardState.currentUserId
            })
            .select("id, sharing_code")
            .single();
    }

    const { data, error } = await query;

    if (error) {
        setWizardMessage(`Unable to save card: ${error.message}`, "danger");
        return;
    }

    wizardState.currentCardId = data.id;
    wizardState.currentSharingCode = data.sharing_code || wizardState.currentSharingCode;
    await loadUserCards(wizardState.currentCardId);
    updateCardActionButtons();
    setWizardMessage("Card saved successfully.", "success");
}

async function copyTextToClipboard(value) {
    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return;
    }

    if (!shareUrlInput) {
        throw new Error("Share input is unavailable.");
    }

    shareUrlInput.focus();
    shareUrlInput.select();
    const copied = document.execCommand("copy");
    if (!copied) {
        throw new Error("Clipboard is not available in this browser.");
    }
}

async function openShareModal() {
    clearShareMessage();

    if (!wizardState.currentCardId) {
        await saveCard();
    }

    if (!wizardState.currentCardId) {
        setWizardMessage("Save your card first so it can be shared.", "warning");
        return;
    }

    if (!wizardState.currentSharingCode) {
        await saveCard();
    }

    if (!wizardState.currentSharingCode) {
        setWizardMessage("Unable to prepare a share link right now.", "danger");
        return;
    }

    const shareUrl = buildShareUrl(wizardState.currentSharingCode);

    if (!shareUrl) {
        setWizardMessage("Unable to build a share link.", "danger");
        return;
    }

    if (shareUrlInput) {
        shareUrlInput.value = shareUrl;
    }

    const canUseNativeShare = typeof navigator.share === "function";
    if (nativeShareBtn) {
        nativeShareBtn.classList.toggle("d-none", !canUseNativeShare);
    }

    shareCardModal?.show();
}

async function deleteCurrentCard() {
    if (!wizardState.currentCardId) {
        return;
    }

    if (!dbClient || !wizardState.currentUserId) {
        setWizardMessage("Supabase client is not ready. Check your configuration.", "danger");
        return;
    }

    const deletingCardId = wizardState.currentCardId;

    const { error } = await dbClient
        .from("cards")
        .delete()
        .eq("id", deletingCardId)
        .eq("user_id", wizardState.currentUserId);

    if (error) {
        setWizardMessage(`Unable to delete card: ${error.message}`, "danger");
        return;
    }

    deleteCardModal?.hide();
    startNewCard();
    await loadUserCards();
    setWizardMessage("Card deleted.", "info");
}

function initializeWizard(user) {
    const userDisplayName = user?.user_metadata?.display_name || "";

    if (recipientNameInput) {
        recipientNameInput.value = userDisplayName;
    }

    wizardState.currentCardId = "";
    wizardState.currentSharingCode = "";
    wizardState.selectedTemplate = "";
    wizardState.isGreetingCustom = false;

    updateGreetingFromName(true);

    cardPreview?.classList.add("d-none");
    if (cardPreviewPlaceholder) {
        cardPreviewPlaceholder.classList.remove("d-none");
        cardPreviewPlaceholder.textContent = "Complete the previous steps and click Generate Card.";
    }

    renderTemplateOptions();
    updateCardActionButtons();
    clearWizardMessage();
    setWizardStep(0, { skipValidation: true });
}

function createFloatingItems() {
    const itemTypes = ["item-balloon", "item-gift", "item-cake", "item-confetti"];

    for (let i = 0; i < 34; i += 1) {
        const item = document.createElement("div");
        item.className = `floating-item ${randomItem(itemTypes)}`;
        item.style.setProperty("--left", `${randomInt(1, 98)}%`);
        item.style.setProperty("--duration", `${randomInt(10, 23)}s`);
        item.style.setProperty("--delay", `${randomInt(-22, 0)}s`);
        floatingLayer.appendChild(item);
    }
}

async function initializeAuthState() {
    if (!window.AuthService) {
        setAuthMessage("Auth service failed to load. Refresh the page.", "danger");
        showHome();
        return;
    }

    if (!isSupabaseReady()) {
        setAuthMessage("Configure your Supabase URL and anon key in supabase.config.js", "warning");
        showHome();
        return;
    }

    const { data, error } = await getSession();

    if (error) {
        setAuthMessage(error.message, "danger");
        showHome();
        return;
    }

    if (data.session) {
        await showGenerateCard(data.session);
        return;
    }

    showHome();
}

openAuthBtn.addEventListener("click", () => {
    clearAuthMessage();
    switchAuthTab("register");
    authModal?.show();
});

ctaLoginBtn.addEventListener("click", () => {
    clearAuthMessage();
    switchAuthTab("login");
    clearLoginFormFields();
    authModal?.show();
});

logoutBtn.addEventListener("click", async () => {
    const { error } = await logoutUser();

    if (error) {
        setAuthMessage(error.message, "danger");
        return;
    }

    wizardState.currentUserId = "";
    wizardState.cards = [];
    showHome();
});

adminBtn?.addEventListener("click", () => {
    window.location.href = "./admin.html";
});

registerTab.addEventListener("click", () => switchAuthTab("register"));
loginTab.addEventListener("click", () => {
    switchAuthTab("login");
    clearLoginFormFields();
});

wizardTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
        const tabStep = Number(tab.dataset.step);
        setWizardStep(tabStep, { skipValidation: true });
    });
});

wizardPrevBtn?.addEventListener("click", () => {
    setWizardStep(wizardState.currentStep - 1, { skipValidation: true });
});

wizardNextBtn?.addEventListener("click", () => {
    if (wizardState.currentStep < wizardSteps.length - 1) {
        setWizardStep(wizardState.currentStep + 1);
        return;
    }

    regenerateCardVariant();
});

newCardBtn?.addEventListener("click", () => {
    startNewCard();
});

saveCardBtn?.addEventListener("click", async () => {
    await saveCard();
});

shareCardBtn?.addEventListener("click", async () => {
    await openShareModal();
});

deleteCardBtn?.addEventListener("click", () => {
    if (!wizardState.currentCardId) {
        return;
    }

    deleteCardModal?.show();
});

confirmDeleteCardBtn?.addEventListener("click", async () => {
    await deleteCurrentCard();
});

copyShareLinkBtn?.addEventListener("click", async () => {
    clearShareMessage();

    const shareUrl = shareUrlInput?.value.trim();
    if (!shareUrl) {
        setShareMessage("No share URL found. Reopen the share popup.", "warning");
        return;
    }

    try {
        await copyTextToClipboard(shareUrl);
        setShareMessage("Link copied to clipboard.", "success");
    } catch (error) {
        setShareMessage(error.message || "Unable to copy link.", "danger");
    }
});

nativeShareBtn?.addEventListener("click", async () => {
    clearShareMessage();

    const shareUrl = shareUrlInput?.value.trim();
    if (!shareUrl) {
        setShareMessage("No share URL found. Reopen the share popup.", "warning");
        return;
    }

    if (typeof navigator.share !== "function") {
        setShareMessage("Native share is not available on this device/browser.", "warning");
        return;
    }

    try {
        await navigator.share({
            title: "Birthday Card",
            text: "I made a birthday card for you.",
            url: shareUrl
        });
    } catch (error) {
        if (error?.name !== "AbortError") {
            setShareMessage(error.message || "Unable to open native share.", "danger");
        }
    }
});

recipientNameInput?.addEventListener("input", () => {
    updateGreetingFromName(false);
    renderGeneratedCard();
});

greetingTextInput?.addEventListener("input", () => {
    const currentText = greetingTextInput.value.trim();
    wizardState.isGreetingCustom = Boolean(currentText) && currentText !== wizardState.lastAutoGreeting;
    renderGeneratedCard();
});

registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessage();

    const name = document.getElementById("register-name").value.trim();
    const email = document.getElementById("register-email").value.trim();
    const password = document.getElementById("register-password").value;

    const { data, error } = await registerUser({ name, email, password });

    if (error) {
        setAuthMessage(error.message, "danger");
        return;
    }

    if (!data.session) {
        setAuthMessage("Registration successful. If confirmation is enabled, check your email.", "info");
        return;
    }

    setAuthMessage("Account created successfully.", "success");
    authModal?.hide();
    await showGenerateCard(data.session);
});

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessage();

    const email = loginEmailInput?.value.trim() || "";
    const password = loginPasswordInput?.value || "";

    const { data, error } = await loginUser({ email, password });

    if (error) {
        setAuthMessage(error.message, "danger");
        return;
    }

    setAuthMessage("Welcome back.", "success");
    authModal?.hide();
    await showGenerateCard(data.session);
});

if (typeof onAuthStateChange === "function") {
    onAuthStateChange(async (session) => {
        if (session) {
            await showGenerateCard(session);
            return;
        }

        showHome();
    });
}

createFloatingItems();
setWizardStep(0, { skipValidation: true });
initializeAuthState();
