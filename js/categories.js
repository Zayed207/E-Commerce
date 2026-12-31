import {
    initializeData,
    getCategories,
    saveCategories,
    getProducts,
    getCurrentUser
} from "./dataManager.js";

// =========================================
// Constants
// =========================================

const CATEGORY_NAME_MIN = 2;
const CATEGORY_NAME_MAX = 30;
const LAST_CATEGORY_ID_KEY = "bloomify_last_category_id";

// =========================================
// Pure Category Helpers (Reusable by other modules)
// =========================================

export function normalizeCategoryName(rawName) {
    return typeof rawName === "string" ? rawName.trim() : "";
}

export function validateCategoryName(rawName, categories = [], excludeId = null) {
    const name = normalizeCategoryName(rawName);

    if (!name) {
        return {
            valid: false,
            name,
            error: "Category name is required. Enter a name between 2 and 30 characters."
        };
    }

    if (name.length < CATEGORY_NAME_MIN || name.length > CATEGORY_NAME_MAX) {
        return {
            valid: false,
            name,
            error: `Category name must be between ${CATEGORY_NAME_MIN} and ${CATEGORY_NAME_MAX} characters.`
        };
    }

    const lower = name.toLowerCase();
    const duplicate = categories.find(category => {
        if (excludeId !== null && Number(category.id) === Number(excludeId)) {
            return false;
        }
        return normalizeCategoryName(category.name).toLowerCase() === lower;
    });

    if (duplicate) {
        return {
            valid: false,
            name,
            error: `"${duplicate.name}" already exists. Choose a different category name.`
        };
    }

    return { valid: true, name, error: "" };
}

export function getCategoryById(id, categories = getCategories()) {
    return categories.find(category => Number(category.id) === Number(id)) || null;
}

export function getCategoryNameById(id, categories = getCategories()) {
    const category = getCategoryById(id, categories);
    return category ? category.name : "Uncategorized";
}

export function getCategoryProductCount(categoryId, products = getProducts()) {
    const targetId = Number(categoryId);
    return products.filter(product => Number(product.categoryId) === targetId).length;
}

function getNextCategoryId(categories) {
    const maxExistingId = categories.reduce((max, category) => {
        const numericId = Number(category.id);
        return Number.isInteger(numericId) && numericId > max ? numericId : max;
    }, 0);

    let storedLastId = 0;
    try {
        const rawLastId = localStorage.getItem(LAST_CATEGORY_ID_KEY);
        const parsed = Number(rawLastId);
        if (Number.isInteger(parsed) && parsed > 0) {
            storedLastId = parsed;
        }
    } catch {
        storedLastId = 0;
    }

    return Math.max(maxExistingId, storedLastId) + 1;
}

function recordLastCategoryId(id) {
    localStorage.setItem(LAST_CATEGORY_ID_KEY, String(id));
}

function isWriteAuthorized() {
    const currentUser = getCurrentUser();
    // Until Member 1 wires auth/login (users.json is currently empty),
    // only block explicitly signed-in non-admin users.
    if (currentUser && typeof currentUser.role === "string" && currentUser.role.toLowerCase() !== "admin") {
        return false;
    }
    return true;
}

function syncLastCategoryId(categories) {
    const maxExistingId = categories.reduce((max, category) => {
        const numericId = Number(category.id);
        return Number.isInteger(numericId) && numericId > max ? numericId : max;
    }, 0);

    try {
        const rawLastId = localStorage.getItem(LAST_CATEGORY_ID_KEY);
        const storedLastId = Number(rawLastId);
        if (!Number.isInteger(storedLastId) || storedLastId < maxExistingId) {
            localStorage.setItem(LAST_CATEGORY_ID_KEY, String(maxExistingId));
        }
    } catch {
        // Ignore non-fatal counter sync errors; addCategory will surface write failures.
    }
}

// =========================================
// CRUD Operations (FR-05 & FR-15 & NFR-03)
// =========================================

export function addCategory(rawName) {
    if (!isWriteAuthorized()) {
        return {
            ok: false,
            error: "Only an administrator can add categories. Sign in as an admin first."
        };
    }

    let categories;
    try {
        categories = getCategories();
    } catch (error) {
        return {
            ok: false,
            error: `Could not read saved categories: ${error.message}. Fix or restore stored data before saving.`
        };
    }

    const validation = validateCategoryName(rawName, categories);
    if (!validation.valid) {
        return { ok: false, fieldError: validation.error, error: validation.error };
    }

    const newCategory = {
        id: getNextCategoryId(categories),
        name: validation.name
    };

    const updatedCategories = [...categories, newCategory];

    try {
        saveCategories(updatedCategories);
        recordLastCategoryId(newCategory.id);
    } catch (error) {
        return {
            ok: false,
            error: `Could not save the new category: ${error.message}. Previous data was kept unchanged.`
        };
    }

    return { ok: true, category: newCategory, categories: updatedCategories };
}

export function renameCategory(id, rawName) {
    if (!isWriteAuthorized()) {
        return {
            ok: false,
            error: "Only an administrator can rename categories. Sign in as an admin first."
        };
    }

    let categories;
    try {
        categories = getCategories();
    } catch (error) {
        return {
            ok: false,
            error: `Could not read saved categories: ${error.message}. Fix or restore stored data before saving.`
        };
    }

    const targetIndex = categories.findIndex(category => Number(category.id) === Number(id));
    if (targetIndex === -1) {
        return {
            ok: false,
            error: "Category not found. Reload the list and try again."
        };
    }

    const validation = validateCategoryName(rawName, categories, id);
    if (!validation.valid) {
        return { ok: false, fieldError: validation.error, error: validation.error };
    }

    const updatedCategory = {
        ...categories[targetIndex],
        name: validation.name
    };

    const updatedCategories = categories.map((category, index) =>
        index === targetIndex ? updatedCategory : category
    );

    try {
        saveCategories(updatedCategories);
    } catch (error) {
        return {
            ok: false,
            error: `Could not rename the category: ${error.message}. Previous data was kept unchanged.`
        };
    }

    return { ok: true, category: updatedCategory, categories: updatedCategories };
}

export function deleteCategory(id) {
    if (!isWriteAuthorized()) {
        return {
            ok: false,
            error: "Only an administrator can delete categories. Sign in as an admin first."
        };
    }

    let categories;
    let products;
    try {
        categories = getCategories();
        products = getProducts();
    } catch (error) {
        return {
            ok: false,
            error: `Could not read saved catalog data: ${error.message}. Fix or restore stored data before deleting.`
        };
    }

    const target = categories.find(category => Number(category.id) === Number(id));
    if (!target) {
        return {
            ok: false,
            error: "Category not found. Reload the list and try again."
        };
    }

    const assignedCount = getCategoryProductCount(target.id, products);
    if (assignedCount > 0) {
        const unit = assignedCount === 1 ? "product" : "products";
        return {
            ok: false,
            blocked: true,
            count: assignedCount,
            error: `${target.name} still contains ${assignedCount} ${unit}. Move or delete them first.`
        };
    }

    // Preserve the deleted ID in the monotonic counter so it is never reused.
    const nextCounter = Math.max(getNextCategoryId(categories) - 1, Number(target.id) || 0);
    const updatedCategories = categories.filter(category => Number(category.id) !== Number(id));

    try {
        saveCategories(updatedCategories);
        recordLastCategoryId(nextCounter);
    } catch (error) {
        return {
            ok: false,
            error: `Could not delete "${target.name}": ${error.message}. Previous data was kept unchanged.`
        };
    }

    return { ok: true, category: target, categories: updatedCategories };
}

// =========================================
// Safe Catalog Initialization for Admin Views
// =========================================

async function ensureCatalogLoaded() {
    const needsSeed =
        localStorage.getItem("bloomify_categories") === null ||
        localStorage.getItem("bloomify_products") === null;

    if (needsSeed) {
        try {
            await initializeData();
        } catch (error) {
            // data/users.json may currently be empty (owned by Auth/Member 1).
            // Only fail if categories or products were not successfully seeded.
            const stillMissing =
                localStorage.getItem("bloomify_categories") === null ||
                localStorage.getItem("bloomify_products") === null;
            if (stillMissing) {
                throw error;
            }
            console.warn("Catalog loaded, but non-catalog initialization reported:", error);
        }
    }

    const categories = getCategories();
    const products = getProducts();
    syncLastCategoryId(categories);

    return { categories, products };
}

// =========================================
// Admin Category Management Page Controller
// =========================================

function initCategoryPage() {
    const tableBody = document.getElementById("cat-body");
    if (!tableBody) {
        return; // Imported as a utility module on another page.
    }

    const els = {
        tableBody,
        tableWrapper: document.getElementById("cat-table-wrapper"),
        countBadge: document.getElementById("cat-count"),
        addButton: document.getElementById("add-cat-btn"),
        loadingState: document.getElementById("cat-loading"),
        emptyState: document.getElementById("cat-empty"),
        errorState: document.getElementById("cat-load-error"),
        errorStateMsg: document.getElementById("cat-load-error-msg"),
        retryBtn: document.getElementById("cat-retry-btn"),
        emptyAddBtn: document.getElementById("cat-empty-add-btn"),
        feedbackBanner: document.getElementById("cat-alert"),
        feedbackIcon: document.getElementById("cat-alert-icon"),
        feedbackMsg: document.getElementById("cat-alert-msg"),
        feedbackDismiss: document.getElementById("cat-alert-dismiss"),
        modal: document.getElementById("cat-modal"),
        modalTitle: document.getElementById("cm-title"),
        modalClose: document.getElementById("cm-close-btn"),
        modalCancel: document.getElementById("cm-cancel-btn"),
        form: document.getElementById("cat-form"),
        nameInput: document.getElementById("cm-name"),
        nameError: document.getElementById("cm-name-error"),
        formError: document.getElementById("cm-form-error"),
        saveBtn: document.getElementById("cm-save-btn"),
        deleteModal: document.getElementById("cat-delete-modal"),
        deleteDesc: document.getElementById("cat-del-desc"),
        deleteCancel: document.getElementById("cat-del-cancel-btn"),
        deleteConfirm: document.getElementById("cat-del-confirm-btn"),
        deleteError: document.getElementById("cat-del-error")
    };

    const state = {
        categories: [],
        products: [],
        modalMode: "add",
        editingId: null,
        pendingDeleteId: null,
        lastTriggerEl: null
    };

    function showFeedback(message, type = "error") {
        if (!els.feedbackBanner || !els.feedbackMsg) return;

        els.feedbackMsg.textContent = message;
        els.feedbackBanner.hidden = false;

        if (type === "success") {
            els.feedbackBanner.setAttribute("role", "status");
            els.feedbackBanner.className =
                "rounded-lg bg-success-container text-on-success-container p-gutter-md flex items-center justify-between gap-gutter-md";
            if (els.feedbackIcon) els.feedbackIcon.textContent = "check_circle";
        } else {
            els.feedbackBanner.setAttribute("role", "alert");
            els.feedbackBanner.className =
                "rounded-lg bg-error-container text-on-error-container p-gutter-md flex items-center justify-between gap-gutter-md";
            if (els.feedbackIcon) els.feedbackIcon.textContent = "block";
        }
    }

    function hideFeedback() {
        if (els.feedbackBanner) {
            els.feedbackBanner.hidden = true;
        }
    }

    function setViewState(view) {
        if (els.loadingState) els.loadingState.hidden = view !== "loading";
        if (els.errorState) els.errorState.hidden = view !== "error";
        if (els.emptyState) els.emptyState.hidden = view !== "empty";
        if (els.tableWrapper) els.tableWrapper.hidden = view !== "table";
    }

    function updateCountBadge() {
        if (!els.countBadge) return;
        const count = state.categories.length;
        els.countBadge.textContent = `${count} ${count === 1 ? "category" : "categories"}`;
    }

    function clearModalErrors() {
        if (els.nameError) {
            els.nameError.textContent = "";
            els.nameError.hidden = true;
        }
        if (els.formError) {
            els.formError.textContent = "";
            els.formError.hidden = true;
        }
        if (els.nameInput) {
            els.nameInput.setAttribute("aria-invalid", "false");
            els.nameInput.classList.remove("border-error", "focus:border-error", "focus:ring-error/20");
            els.nameInput.classList.add("border-outline-variant");
        }
    }

    function showNameFieldError(message) {
        if (els.nameError) {
            els.nameError.textContent = message;
            els.nameError.hidden = false;
        }
        if (els.nameInput) {
            els.nameInput.setAttribute("aria-invalid", "true");
            els.nameInput.classList.remove("border-outline-variant");
            els.nameInput.classList.add("border-error", "focus:border-error", "focus:ring-error/20");
            els.nameInput.focus();
        }
    }

    function showFormError(message) {
        if (els.formError) {
            els.formError.textContent = message;
            els.formError.hidden = false;
        }
    }

    function createActionButton(label, action, categoryId, extraClasses) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.dataset.action = action;
        button.dataset.id = String(categoryId);
        button.className = extraClasses;
        return button;
    }

    function renderCategories() {
        updateCountBadge();
        els.tableBody.innerHTML = "";

        if (state.categories.length === 0) {
            setViewState("empty");
            return;
        }

        const fragment = document.createDocumentFragment();

        state.categories.forEach(category => {
            const count = getCategoryProductCount(category.id, state.products);
            const tr = document.createElement("tr");
            tr.className = "hover:bg-surface-container-low/50";

            // ID cell
            const idCell = document.createElement("td");
            idCell.className = "px-gutter-md py-4 font-mono text-mono-md text-on-surface-variant tabular-nums";
            idCell.textContent = `#${category.id}`;

            // Name cell
            const nameCell = document.createElement("td");
            nameCell.className = "px-gutter-md py-4 font-title text-title-md text-on-surface";
            nameCell.textContent = category.name;

            // Assigned products cell
            const countCell = document.createElement("td");
            countCell.className = "px-gutter-md py-4 tabular-nums";
            const badge = document.createElement("span");
            badge.className =
                "px-2.5 py-1 rounded-full font-label text-label-sm " +
                (count > 0
                    ? "bg-sage-mist text-on-sage-mist"
                    : "bg-surface-container text-on-surface-variant");
            badge.textContent = `${count} ${count === 1 ? "product" : "products"}`;
            countCell.appendChild(badge);

            // Actions cell
            const actionsCell = document.createElement("td");
            actionsCell.className = "px-gutter-md py-4 text-right";
            const actionsGroup = document.createElement("div");
            actionsGroup.className = "inline-flex gap-gutter-xs";

            const editBtn = createActionButton(
                "Rename",
                "edit",
                category.id,
                "px-3 py-1.5 rounded-full border border-outline-variant font-label text-label-md hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            );
            editBtn.setAttribute("aria-label", `Rename ${category.name}`);

            const deleteBtn = createActionButton(
                "Delete",
                "delete",
                category.id,
                "px-3 py-1.5 rounded-full border border-outline-variant text-error font-label text-label-md hover:bg-error-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error focus-visible:ring-offset-1"
            );
            deleteBtn.setAttribute("aria-label", `Delete ${category.name}`);

            actionsGroup.append(editBtn, deleteBtn);
            actionsCell.appendChild(actionsGroup);

            tr.append(idCell, nameCell, countCell, actionsCell);
            fragment.appendChild(tr);
        });

        els.tableBody.appendChild(fragment);
        setViewState("table");
    }

    function openCategoryModal(mode, category = null, triggerEl = null) {
        if (!els.modal) return;
        state.modalMode = mode;
        state.editingId = mode === "edit" && category ? category.id : null;
        state.lastTriggerEl = triggerEl;

        clearModalErrors();

        if (els.modalTitle) {
            els.modalTitle.textContent = mode === "edit" ? `Rename Category #${category.id}` : "Add Category";
        }
        if (els.saveBtn) {
            els.saveBtn.textContent = mode === "edit" ? "Save Changes" : "Save Category";
        }
        if (els.nameInput) {
            els.nameInput.value = mode === "edit" && category ? category.name : "";
        }

        els.modal.showModal();
        if (els.nameInput) {
            els.nameInput.focus();
            els.nameInput.select();
        }
    }

    function closeCategoryModal() {
        if (els.modal && els.modal.open) {
            els.modal.close();
        }
        clearModalErrors();
        state.editingId = null;
        if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
            state.lastTriggerEl.focus();
        }
    }

    function handleFormSubmit(event) {
        event.preventDefault();
        clearModalErrors();

        const rawName = els.nameInput ? els.nameInput.value : "";
        const result =
            state.modalMode === "edit"
                ? renameCategory(state.editingId, rawName)
                : addCategory(rawName);

        if (!result.ok) {
            if (result.fieldError) {
                showNameFieldError(result.fieldError);
            } else {
                showFormError(result.error);
            }
            return;
        }

        state.categories = result.categories;
        const actionLabel =
            state.modalMode === "edit"
                ? `Category #${result.category.id} renamed to "${result.category.name}".`
                : `Category "${result.category.name}" (#${result.category.id}) added.`;

        closeCategoryModal();
        renderCategories();
        showFeedback(actionLabel, "success");
    }

    function openDeleteModal(category, triggerEl = null) {
        if (!els.deleteModal) return;
        state.pendingDeleteId = category.id;
        state.lastTriggerEl = triggerEl;

        if (els.deleteError) {
            els.deleteError.textContent = "";
            els.deleteError.hidden = true;
        }
        if (els.deleteDesc) {
            els.deleteDesc.textContent = `Are you sure you want to delete "${category.name}" (#${category.id})? This category currently has 0 products and its ID will not be reused.`;
        }

        els.deleteModal.showModal();
        if (els.deleteCancel) {
            els.deleteCancel.focus();
        }
    }

    function closeDeleteModal() {
        if (els.deleteModal && els.deleteModal.open) {
            els.deleteModal.close();
        }
        state.pendingDeleteId = null;
        if (els.deleteError) {
            els.deleteError.textContent = "";
            els.deleteError.hidden = true;
        }
        if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
            state.lastTriggerEl.focus();
        }
    }

    function handleDeleteRequest(categoryId, triggerEl) {
        hideFeedback();

        // Refresh latest data before checking product references.
        try {
            state.categories = getCategories();
            state.products = getProducts();
        } catch (error) {
            showFeedback(`Could not read catalog data: ${error.message}. Retry after fixing stored data.`, "error");
            return;
        }

        const category = getCategoryById(categoryId, state.categories);
        if (!category) {
            renderCategories();
            showFeedback("Category not found. The list has been refreshed.", "error");
            return;
        }

        const assignedCount = getCategoryProductCount(category.id, state.products);
        if (assignedCount > 0) {
            const unit = assignedCount === 1 ? "product" : "products";
            showFeedback(
                `${category.name} still contains ${assignedCount} ${unit}. Move or delete them first.`,
                "error"
            );
            return;
        }

        openDeleteModal(category, triggerEl);
    }

    function handleConfirmDelete() {
        if (state.pendingDeleteId === null) return;

        const result = deleteCategory(state.pendingDeleteId);
        if (!result.ok) {
            if (result.blocked) {
                closeDeleteModal();
                try {
                    state.categories = getCategories();
                    state.products = getProducts();
                    renderCategories();
                } catch {
                    // Keep previous UI state if read fails.
                }
                showFeedback(result.error, "error");
            } else if (els.deleteError) {
                els.deleteError.textContent = result.error;
                els.deleteError.hidden = false;
            }
            return;
        }

        state.categories = result.categories;
        closeDeleteModal();
        renderCategories();
        showFeedback(`Category "${result.category.name}" (#${result.category.id}) deleted.`, "success");
    }

    function handleTableClick(event) {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const categoryId = Number(button.dataset.id);
        const action = button.dataset.action;

        if (action === "edit") {
            const category = getCategoryById(categoryId, state.categories);
            if (!category) {
                showFeedback("Category not found. Refresh the page and try again.", "error");
                return;
            }
            hideFeedback();
            openCategoryModal("edit", category, button);
        } else if (action === "delete") {
            handleDeleteRequest(categoryId, button);
        }
    }

    async function loadAndRender() {
        hideFeedback();
        setViewState("loading");

        try {
            if (!isWriteAuthorized()) {
                if (els.errorStateMsg) {
                    els.errorStateMsg.textContent =
                        "Access denied. Only an administrator can manage categories.";
                }
                if (els.addButton) els.addButton.disabled = true;
                setViewState("error");
                return;
            }

            if (els.addButton) els.addButton.disabled = false;

            const { categories, products } = await ensureCatalogLoaded();
            state.categories = categories;
            state.products = products;
            renderCategories();
        } catch (error) {
            if (els.errorStateMsg) {
                els.errorStateMsg.textContent =
                    `Could not load categories or products (${error.message}). Existing saved data was preserved. Verify the local server and data files, then retry.`;
            }
            setViewState("error");
        }
    }

    // Bind events
    els.addButton?.addEventListener("click", () => {
        hideFeedback();
        openCategoryModal("add", null, els.addButton);
    });
    els.emptyAddBtn?.addEventListener("click", () => {
        hideFeedback();
        openCategoryModal("add", null, els.emptyAddBtn);
    });
    els.retryBtn?.addEventListener("click", loadAndRender);
    els.feedbackDismiss?.addEventListener("click", hideFeedback);
    els.tableBody.addEventListener("click", handleTableClick);

    els.modalClose?.addEventListener("click", closeCategoryModal);
    els.modalCancel?.addEventListener("click", closeCategoryModal);
    els.modal?.addEventListener("cancel", event => {
        event.preventDefault();
        closeCategoryModal();
    });
    els.form?.addEventListener("submit", handleFormSubmit);
    els.nameInput?.addEventListener("input", () => {
        if (els.nameInput.getAttribute("aria-invalid") === "true") {
            clearModalErrors();
        }
    });

    els.deleteCancel?.addEventListener("click", closeDeleteModal);
    els.deleteModal?.addEventListener("cancel", event => {
        event.preventDefault();
        closeDeleteModal();
    });
    els.deleteConfirm?.addEventListener("click", handleConfirmDelete);

    loadAndRender();
}

initCategoryPage();
