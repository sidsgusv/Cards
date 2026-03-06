const viewCardStatus = document.getElementById("view-card-status");
const viewCardPreview = document.getElementById("view-card-preview");
const viewGeneratedCardImage = document.getElementById("view-generated-card-image");
const viewGeneratedCardText = document.getElementById("view-generated-card-text");

const viewDbClient = window.supabase?.createClient && window.SUPABASE_URL && window.SUPABASE_ANON_KEY
    ? window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY)
    : null;
const TEMPLATE_BUCKET = "card-templates";

function setViewStatus(message, type = "info") {
    if (!viewCardStatus) {
        return;
    }

    viewCardStatus.textContent = message;
    viewCardStatus.className = `alert alert-${type}`;
}

function clearViewStatus() {
    if (!viewCardStatus) {
        return;
    }

    viewCardStatus.textContent = "";
    viewCardStatus.className = "alert d-none";
}

function hidePreview() {
    viewCardPreview?.classList.add("d-none");
}

function normalizeSharingCode(value) {
    return (value || "")
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 5);
}

function isAbsoluteUrl(value) {
    try {
        const url = new URL(String(value || ""), window.location.origin);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}

function toTemplatePublicUrl(imagePath) {
    const storagePath = String(imagePath || "").trim();
    if (!viewDbClient || !storagePath) {
        return "";
    }

    const { data } = viewDbClient
        .storage
        .from(TEMPLATE_BUCKET)
        .getPublicUrl(storagePath);

    return data?.publicUrl || "";
}

function resolveCardImageSource(imageTemplate) {
    const normalized = String(imageTemplate || "").trim();
    if (!normalized) {
        return "";
    }

    if (isAbsoluteUrl(normalized) || normalized.startsWith("data:") || normalized.startsWith("blob:")) {
        return normalized;
    }

    if (normalized.includes("/")) {
        return toTemplatePublicUrl(normalized);
    }

    // Legacy records can contain only a filename from the removed local folder.
    const fallbackFromFileName = toTemplatePublicUrl(`seed/${normalized}`);
    if (fallbackFromFileName) {
        return fallbackFromFileName;
    }

    return normalized;
}

function renderSharedCard(card) {
    if (!viewGeneratedCardImage || !viewGeneratedCardText) {
        return;
    }

    viewGeneratedCardImage.src = resolveCardImageSource(card.image_template);
    viewGeneratedCardText.textContent = card.greeting_text || "Happy birthday!";

    viewCardPreview?.classList.remove("d-none");
}

async function fetchSharedCard(sharingCode) {
    if (!viewDbClient) {
        setViewStatus("Supabase is not configured for this page.", "danger");
        hidePreview();
        return;
    }

    const normalized = normalizeSharingCode(sharingCode);

    if (normalized.length !== 5) {
        setViewStatus("Invalid share link.", "warning");
        hidePreview();
        return;
    }

    clearViewStatus();

    const { data, error } = await viewDbClient.rpc("get_shared_card_by_code", {
        p_sharing_code: normalized
    });

    if (error) {
        setViewStatus(`Unable to load shared card: ${error.message}`, "danger");
        hidePreview();
        return;
    }

    const card = Array.isArray(data) ? data[0] : null;

    if (!card) {
        setViewStatus("No card found for this sharing code.", "warning");
        hidePreview();
        return;
    }

    renderSharedCard(card);
    clearViewStatus();
}

const pageCode = new URL(window.location.href).searchParams.get("code") || "";
if (pageCode) {
    fetchSharedCard(pageCode);
} else {
    setViewStatus("Invalid share link.", "warning");
}
