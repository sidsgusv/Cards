const adminAlert = document.getElementById("admin-alert");
const adminLogoutBtn = document.getElementById("admin-logout-btn");

const cardsAdminTableBody = document.querySelector("#cards-admin-table tbody");
const usersAdminTableBody = document.querySelector("#users-admin-table tbody");
const templatesAdminTableBody = document.querySelector("#templates-admin-table tbody");

const editCardModalElement = document.getElementById("editCardModal");
const editCardModal = window.bootstrap?.Modal ? new window.bootstrap.Modal(editCardModalElement) : null;
const deleteCardAdminModalElement = document.getElementById("deleteCardAdminModal");
const deleteCardAdminModal = window.bootstrap?.Modal ? new window.bootstrap.Modal(deleteCardAdminModalElement) : null;
const viewCardAdminModalElement = document.getElementById("viewCardAdminModal");
const viewCardAdminModal = window.bootstrap?.Modal ? new window.bootstrap.Modal(viewCardAdminModalElement) : null;
const editTemplateModalElement = document.getElementById("editTemplateModal");
const editTemplateModal = window.bootstrap?.Modal ? new window.bootstrap.Modal(editTemplateModalElement) : null;
const deleteTemplateModalElement = document.getElementById("deleteTemplateModal");
const deleteTemplateModal = window.bootstrap?.Modal ? new window.bootstrap.Modal(deleteTemplateModalElement) : null;

const editCardIdInput = document.getElementById("edit-card-id");
const editPersonNameInput = document.getElementById("edit-person-name");
const editGreetingTextInput = document.getElementById("edit-greeting-text");
const editImageTemplateInput = document.getElementById("edit-image-template");
const editCardDateInput = document.getElementById("edit-card-date");
const saveCardEditBtn = document.getElementById("save-card-edit-btn");

const deleteCardIdInput = document.getElementById("delete-card-id");
const confirmAdminDeleteCardBtn = document.getElementById("confirm-admin-delete-card-btn");
const adminPreviewCardImage = document.getElementById("admin-preview-card-image");
const adminPreviewCardText = document.getElementById("admin-preview-card-text");
const addTemplateBtn = document.getElementById("add-template-btn");
const editTemplateModalLabel = document.getElementById("editTemplateModalLabel");
const editTemplateIdInput = document.getElementById("edit-template-id");
const editTemplateImagePathInput = document.getElementById("edit-template-image-path");
const editTemplateNameInput = document.getElementById("edit-template-name");
const editTemplateImageFileInput = document.getElementById("edit-template-image-file");
const templateImageHelp = document.getElementById("template-image-help");
const saveTemplateBtn = document.getElementById("save-template-btn");
const deleteTemplateIdInput = document.getElementById("delete-template-id");
const deleteTemplateImagePathInput = document.getElementById("delete-template-image-path");
const confirmAdminDeleteTemplateBtn = document.getElementById("confirm-admin-delete-template-btn");

const TEMPLATE_BUCKET = "card-templates";

const dbClient = window.supabase?.createClient && window.SUPABASE_URL && window.SUPABASE_ANON_KEY
    ? window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY)
    : null;

const state = {
    session: null,
    cards: [],
    profiles: [],
    rolesMap: new Map(),
    templates: []
};

function setAdminMessage(message, type = "info") {
    if (!adminAlert) {
        return;
    }

    adminAlert.textContent = message;
    adminAlert.className = `alert alert-${type}`;
}

function clearAdminMessage() {
    if (!adminAlert) {
        return;
    }

    adminAlert.textContent = "";
    adminAlert.className = "alert d-none";
}

function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return "-";
    }

    return date.toLocaleString();
}

function toDateTimeLocal(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return "";
    }

    const offsetMs = date.getTimezoneOffset() * 60 * 1000;
    const localDate = new Date(date.getTime() - offsetMs);
    return localDate.toISOString().slice(0, 16);
}

function fromDateTimeLocal(value) {
    if (!value) {
        return null;
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return null;
    }

    return parsed.toISOString();
}

async function assertAdminAccess() {
    if (!dbClient) {
        setAdminMessage("Supabase is not configured.", "danger");
        return false;
    }

    const { data: sessionData, error: sessionError } = await dbClient.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.href = "./index.html";
        return false;
    }

    state.session = sessionData.session;
    const userId = sessionData.session.user?.id || "";

    const { data: isAdmin, error: adminError } = await dbClient.rpc("is_admin");

    if (!adminError && isAdmin) {
        return true;
    }

    const { data: roleRow, error: roleError } = await dbClient
        .from("user_roles")
        .select("user_role")
        .eq("user_id", userId)
        .maybeSingle();

    if (roleError || roleRow?.user_role !== "admin") {
        window.location.href = "./index.html";
        return false;
    }

    return true;
}

function renderCardsTable() {
    if (!cardsAdminTableBody) {
        return;
    }

    cardsAdminTableBody.innerHTML = "";

    if (state.cards.length === 0) {
        const row = document.createElement("tr");
        row.innerHTML = '<td colspan="6" class="text-center">No cards found.</td>';
        cardsAdminTableBody.appendChild(row);
        return;
    }

    state.cards.forEach((card) => {
        const row = document.createElement("tr");

        const recipientCell = document.createElement("td");
        recipientCell.textContent = card.person_name || "Untitled";

        const userCell = document.createElement("td");
        userCell.textContent = card.user_id || "-";

        const greetingCell = document.createElement("td");
        greetingCell.className = "admin-greeting";
        greetingCell.textContent = card.greeting_text || "";

        const templateCell = document.createElement("td");
        templateCell.textContent = card.image_template || "";

        const dateCell = document.createElement("td");
        dateCell.textContent = formatDate(card.card_date || card.created_at);

        const actionsCell = document.createElement("td");

        const viewBtn = document.createElement("button");
        viewBtn.type = "button";
        viewBtn.className = "btn btn-sm btn-primary me-2";
        viewBtn.textContent = "View";
        viewBtn.addEventListener("click", () => {
            if (adminPreviewCardImage) {
                adminPreviewCardImage.src = card.image_template || "";
            }

            if (adminPreviewCardText) {
                adminPreviewCardText.textContent = card.greeting_text || "Happy birthday!";
            }

            viewCardAdminModal?.show();
        });

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-sm btn-warning me-2";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", () => {
            editCardIdInput.value = card.id;
            editPersonNameInput.value = card.person_name || "";
            editGreetingTextInput.value = card.greeting_text || "";
            editImageTemplateInput.value = card.image_template || "";
            editCardDateInput.value = toDateTimeLocal(card.card_date || card.created_at);
            editCardModal?.show();
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "btn btn-sm btn-danger";
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", () => {
            deleteCardIdInput.value = card.id;
            deleteCardAdminModal?.show();
        });

        actionsCell.appendChild(viewBtn);
        actionsCell.appendChild(editBtn);
        actionsCell.appendChild(deleteBtn);

        row.appendChild(recipientCell);
        row.appendChild(userCell);
        row.appendChild(greetingCell);
        row.appendChild(templateCell);
        row.appendChild(dateCell);
        row.appendChild(actionsCell);

        cardsAdminTableBody.appendChild(row);
    });
}

function renderUsersTable() {
    if (!usersAdminTableBody) {
        return;
    }

    usersAdminTableBody.innerHTML = "";

    if (state.profiles.length === 0) {
        const row = document.createElement("tr");
        row.innerHTML = '<td colspan="5" class="text-center">No users found.</td>';
        usersAdminTableBody.appendChild(row);
        return;
    }

    state.profiles.forEach((profile) => {
        const row = document.createElement("tr");
        const userRole = state.rolesMap.get(profile.id) || "user";

        const nameCell = document.createElement("td");
        nameCell.textContent = profile.display_name || "-";

        const emailCell = document.createElement("td");
        emailCell.textContent = profile.email || "-";

        const idCell = document.createElement("td");
        idCell.textContent = profile.id;

        const roleCell = document.createElement("td");
        roleCell.textContent = userRole;

        const actionsCell = document.createElement("td");
        const roleBtn = document.createElement("button");
        roleBtn.type = "button";

        if (userRole === "admin") {
            roleBtn.className = "btn btn-sm btn-outline-warning";
            roleBtn.textContent = "Remove Admin";
            roleBtn.addEventListener("click", async () => {
                await changeUserRole(profile.id, "user");
            });
        } else {
            roleBtn.className = "btn btn-sm btn-success";
            roleBtn.textContent = "Make Admin";
            roleBtn.addEventListener("click", async () => {
                await changeUserRole(profile.id, "admin");
            });
        }

        actionsCell.appendChild(roleBtn);

        row.appendChild(nameCell);
        row.appendChild(emailCell);
        row.appendChild(idCell);
        row.appendChild(roleCell);
        row.appendChild(actionsCell);

        usersAdminTableBody.appendChild(row);
    });
}

function toSlug(value) {
    return String(value || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60);
}

function getStorageExtension(fileName = "") {
    const sanitizedName = String(fileName || "").trim();
    const dotIndex = sanitizedName.lastIndexOf(".");
    if (dotIndex < 0) {
        return "jpg";
    }

    return sanitizedName.slice(dotIndex + 1).toLowerCase() || "jpg";
}

function toTemplatePublicUrl(imagePath) {
    if (!imagePath) {
        return "";
    }

    const { data } = dbClient
        .storage
        .from(TEMPLATE_BUCKET)
        .getPublicUrl(imagePath);

    return data?.publicUrl || "";
}

function resetTemplateEditorForm() {
    if (editTemplateIdInput) {
        editTemplateIdInput.value = "";
    }

    if (editTemplateImagePathInput) {
        editTemplateImagePathInput.value = "";
    }

    if (editTemplateNameInput) {
        editTemplateNameInput.value = "";
    }

    if (editTemplateImageFileInput) {
        editTemplateImageFileInput.value = "";
    }
}

function openCreateTemplateModal() {
    resetTemplateEditorForm();

    if (editTemplateModalLabel) {
        editTemplateModalLabel.textContent = "Add Card Template";
    }

    if (templateImageHelp) {
        templateImageHelp.textContent = "Required for new templates. Optional when editing.";
    }

    editTemplateModal?.show();
}

function openEditTemplateModal(template) {
    if (!template) {
        return;
    }

    resetTemplateEditorForm();

    editTemplateIdInput.value = template.id;
    editTemplateImagePathInput.value = template.image_path || "";
    editTemplateNameInput.value = template.name || "";

    if (editTemplateModalLabel) {
        editTemplateModalLabel.textContent = "Edit Card Template";
    }

    if (templateImageHelp) {
        templateImageHelp.textContent = "Leave image empty to keep current file.";
    }

    editTemplateModal?.show();
}

function renderTemplatesTable() {
    if (!templatesAdminTableBody) {
        return;
    }

    templatesAdminTableBody.innerHTML = "";

    if (state.templates.length === 0) {
        const row = document.createElement("tr");
        row.innerHTML = '<td colspan="5" class="text-center">No card templates found.</td>';
        templatesAdminTableBody.appendChild(row);
        return;
    }

    state.templates.forEach((template) => {
        const row = document.createElement("tr");
        const imageUrl = toTemplatePublicUrl(template.image_path || "");

        const previewCell = document.createElement("td");
        const previewImage = document.createElement("img");
        previewImage.className = "admin-template-preview";
        previewImage.src = imageUrl;
        previewImage.alt = template.name || "Card template";
        previewCell.appendChild(previewImage);

        const nameCell = document.createElement("td");
        nameCell.className = "admin-template-name";
        nameCell.textContent = template.name || "Untitled";

        const pathCell = document.createElement("td");
        pathCell.className = "admin-template-path";
        pathCell.textContent = template.image_path || "-";

        const updatedCell = document.createElement("td");
        updatedCell.textContent = formatDate(template.updated_at || template.created_at);

        const actionsCell = document.createElement("td");

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-sm btn-warning me-2";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", () => {
            openEditTemplateModal(template);
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "btn btn-sm btn-danger";
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", () => {
            deleteTemplateIdInput.value = template.id;
            deleteTemplateImagePathInput.value = template.image_path || "";
            deleteTemplateModal?.show();
        });

        actionsCell.appendChild(editBtn);
        actionsCell.appendChild(deleteBtn);

        row.appendChild(previewCell);
        row.appendChild(nameCell);
        row.appendChild(pathCell);
        row.appendChild(updatedCell);
        row.appendChild(actionsCell);

        templatesAdminTableBody.appendChild(row);
    });
}

async function loadCards() {
    const { data, error } = await dbClient
        .from("cards")
        .select("id, user_id, person_name, image_template, greeting_text, card_date, created_at")
        .order("created_at", { ascending: false });

    if (error) {
        setAdminMessage(`Unable to load cards: ${error.message}`, "danger");
        return;
    }

    state.cards = data || [];
    renderCardsTable();
}

async function loadUsers() {
    const [profilesResult, rolesResult] = await Promise.all([
        dbClient
            .from("profiles")
            .select("id, email, display_name")
            .order("created_at", { ascending: false }),
        dbClient
            .from("user_roles")
            .select("user_id, user_role")
    ]);

    if (profilesResult.error) {
        setAdminMessage(`Unable to load users: ${profilesResult.error.message}`, "danger");
        return;
    }

    if (rolesResult.error) {
        setAdminMessage(`Unable to load user roles: ${rolesResult.error.message}`, "danger");
        return;
    }

    state.profiles = profilesResult.data || [];
    state.rolesMap = new Map((rolesResult.data || []).map((roleRow) => [roleRow.user_id, roleRow.user_role]));
    renderUsersTable();
}

async function loadCardTemplates() {
    const { data, error } = await dbClient
        .from("card_templates")
        .select("id, name, image_path, created_at, updated_at")
        .order("created_at", { ascending: false });

    if (error) {
        setAdminMessage(`Unable to load card templates: ${error.message}`, "danger");
        return;
    }

    state.templates = data || [];
    renderTemplatesTable();
}

async function uploadTemplateImage(file, templateName) {
    const extension = getStorageExtension(file?.name || "");
    const slug = toSlug(templateName) || "template";
    const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
    const imagePath = `${slug}/${uniqueName}`;

    const { error: uploadError } = await dbClient
        .storage
        .from(TEMPLATE_BUCKET)
        .upload(imagePath, file, {
            upsert: false,
            contentType: file.type || "image/jpeg"
        });

    if (uploadError) {
        throw new Error(uploadError.message || "Unable to upload template image.");
    }

    return imagePath;
}

async function saveTemplateEdit() {
    clearAdminMessage();

    const templateId = editTemplateIdInput?.value || "";
    const isEditing = Boolean(templateId);
    const name = editTemplateNameInput?.value.trim() || "";
    const existingImagePath = editTemplateImagePathInput?.value || "";
    const imageFile = editTemplateImageFileInput?.files?.[0] || null;

    if (!name) {
        setAdminMessage("Template name is required.", "warning");
        editTemplateNameInput?.focus();
        return;
    }

    if (!isEditing && !imageFile) {
        setAdminMessage("Please choose an image for the new template.", "warning");
        editTemplateImageFileInput?.focus();
        return;
    }

    let nextImagePath = existingImagePath;
    let uploadedImagePath = "";

    try {
        if (imageFile) {
            uploadedImagePath = await uploadTemplateImage(imageFile, name);
            nextImagePath = uploadedImagePath;
        }

        if (!nextImagePath) {
            throw new Error("Template image path is missing.");
        }

        if (isEditing) {
            const { error } = await dbClient
                .from("card_templates")
                .update({
                    name,
                    image_path: nextImagePath
                })
                .eq("id", templateId);

            if (error) {
                throw new Error(error.message || "Unable to update template.");
            }

            if (uploadedImagePath && existingImagePath && existingImagePath !== uploadedImagePath) {
                await dbClient.storage.from(TEMPLATE_BUCKET).remove([existingImagePath]);
            }

            setAdminMessage("Card template updated.", "success");
        } else {
            const { error } = await dbClient
                .from("card_templates")
                .insert({
                    name,
                    image_path: nextImagePath
                });

            if (error) {
                throw new Error(error.message || "Unable to add template.");
            }

            setAdminMessage("Card template added.", "success");
        }

        editTemplateModal?.hide();
        resetTemplateEditorForm();
        await loadCardTemplates();
    } catch (error) {
        if (uploadedImagePath) {
            await dbClient.storage.from(TEMPLATE_BUCKET).remove([uploadedImagePath]);
        }

        setAdminMessage(`Unable to save template: ${error.message || "Unknown error"}`, "danger");
    }
}

async function deleteTemplateAsAdmin() {
    clearAdminMessage();

    const templateId = deleteTemplateIdInput?.value || "";
    const templateImagePath = deleteTemplateImagePathInput?.value || "";

    if (!templateId) {
        return;
    }

    const { error: deleteRowError } = await dbClient
        .from("card_templates")
        .delete()
        .eq("id", templateId);

    if (deleteRowError) {
        setAdminMessage(`Unable to delete template: ${deleteRowError.message}`, "danger");
        return;
    }

    if (templateImagePath) {
        await dbClient.storage.from(TEMPLATE_BUCKET).remove([templateImagePath]);
    }

    deleteTemplateModal?.hide();
    setAdminMessage("Card template deleted.", "info");
    await loadCardTemplates();
}

async function changeUserRole(userId, nextRole) {
    clearAdminMessage();

    const { error } = await dbClient
        .from("user_roles")
        .upsert({
            user_id: userId,
            user_role: nextRole
        }, {
            onConflict: "user_id"
        });

    if (error) {
        setAdminMessage(`Unable to update role: ${error.message}`, "danger");
        return;
    }

    setAdminMessage("User role updated.", "success");
    await loadUsers();
}

async function saveCardEdit() {
    clearAdminMessage();

    const cardId = editCardIdInput.value;
    if (!cardId) {
        return;
    }

    const cardDateIso = fromDateTimeLocal(editCardDateInput.value);

    const payload = {
        person_name: editPersonNameInput.value.trim(),
        greeting_text: editGreetingTextInput.value.trim(),
        image_template: editImageTemplateInput.value.trim()
    };

    if (cardDateIso) {
        payload.card_date = cardDateIso;
    }

    const { error } = await dbClient
        .from("cards")
        .update(payload)
        .eq("id", cardId);

    if (error) {
        setAdminMessage(`Unable to save card changes: ${error.message}`, "danger");
        return;
    }

    editCardModal?.hide();
    setAdminMessage("Card updated.", "success");
    await loadCards();
}

async function deleteCardAsAdmin() {
    clearAdminMessage();

    const cardId = deleteCardIdInput.value;
    if (!cardId) {
        return;
    }

    const { error } = await dbClient
        .from("cards")
        .delete()
        .eq("id", cardId);

    if (error) {
        setAdminMessage(`Unable to delete card: ${error.message}`, "danger");
        return;
    }

    deleteCardAdminModal?.hide();
    setAdminMessage("Card deleted.", "info");
    await loadCards();
}

adminLogoutBtn?.addEventListener("click", async () => {
    if (!dbClient) {
        return;
    }

    await dbClient.auth.signOut();
    window.location.href = "./index.html";
});

saveCardEditBtn?.addEventListener("click", async () => {
    await saveCardEdit();
});

confirmAdminDeleteCardBtn?.addEventListener("click", async () => {
    await deleteCardAsAdmin();
});

addTemplateBtn?.addEventListener("click", () => {
    openCreateTemplateModal();
});

saveTemplateBtn?.addEventListener("click", async () => {
    await saveTemplateEdit();
});

confirmAdminDeleteTemplateBtn?.addEventListener("click", async () => {
    await deleteTemplateAsAdmin();
});

(async () => {
    const hasAccess = await assertAdminAccess();
    if (!hasAccess) {
        return;
    }

    clearAdminMessage();
    await Promise.all([loadCards(), loadUsers(), loadCardTemplates()]);
})();
