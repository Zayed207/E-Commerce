import {
    initializeData,
    getProducts,
    saveProducts,
    getCategories,
    getOrders,
    getCart,
    saveCart,
    getWishlist,
    saveWishlist,
    getCurrentUser
} from "./dataManager.js";

// =========================================
// Constants & Bundled Local Images
// =========================================

const PRODUCT_NAME_MIN = 2;
const PRODUCT_NAME_MAX = 60;
const PRODUCT_DESC_MIN = 5;
const PRODUCT_DESC_MAX = 250;
const LAST_PRODUCT_ID_KEY = "bloomify_last_product_id";

export const BUNDLED_IMAGES = Object.freeze([
    { path: "assets/images/Roses/rose-01.jpg", label: "Roses — 01" },
    { path: "assets/images/Roses/rose-02.jpg", label: "Roses — 02" },
    { path: "assets/images/Roses/rose-03.jpg", label: "Roses — 03" },
    { path: "assets/images/Roses/rose-04.jpg", label: "Roses — 04" },
    { path: "assets/images/Tulips/tulips-01.jpg", label: "Tulips — 01" },
    { path: "assets/images/Tulips/tulips-02.jpg", label: "Tulips — 02" },
    { path: "assets/images/Tulips/tulips-03.jpg", label: "Tulips — 03" },
    { path: "assets/images/Tulips/tulips-04.jpg", label: "Tulips — 04" },
    { path: "assets/images/Sunflowers/Sunflowers-01.jpg", label: "Sunflowers — 01" },
    { path: "assets/images/Sunflowers/Sunflowers-02.jpg", label: "Sunflowers — 02" },
    { path: "assets/images/Sunflowers/Sunflowers-03.jpg", label: "Sunflowers — 03" },
    { path: "assets/images/Orchids/Orchids-01.jpg", label: "Orchids — 01" },
    { path: "assets/images/Orchids/Orchids-02.jpg", label: "Orchids — 02" },
    { path: "assets/images/Orchids/Orchids-03.jpg", label: "Orchids — 03" },
    { path: "assets/images/Lilies/Lilies-01.jpg", label: "Lilies — 01" },
    { path: "assets/images/Lilies/Lilies-02.jpg", label: "Lilies — 02" },
    { path: "assets/images/Lilies/Lilies-03.jpg", label: "Lilies — 03" },
    { path: "assets/images/Bouquets/bouquets-01.jpg", label: "Bouquets — 01" },
    { path: "assets/images/Bouquets/Bouquets-02.jpg", label: "Bouquets — 02" },
    { path: "assets/images/Bouquets/Bouquets-03.jpg", label: "Bouquets — 03" },
    { path: "assets/images/Bouquets/Bouquets-04.jpg", label: "Bouquets — 04" },
    { path: "assets/images/Seasonal Wraps/Seasonal-01.jpg", label: "Seasonal Wraps — 01" },
    { path: "assets/images/Seasonal Wraps/Seasonal-02.jpg", label: "Seasonal Wraps — 02" },
    { path: "assets/images/Seasonal Wraps/Seasonal-03.jpg", label: "Seasonal Wraps — 03" }
]);

const BUNDLED_IMAGE_SET = new Set(BUNDLED_IMAGES.map(item => item.path));

// =========================================
// Money & Asset Helpers (Whole Piastres)
// =========================================

export function toPiastres(value) {
    const str = String(value ?? "").trim();
    if (!/^\d+(\.\d{1,2})?$/.test(str)) {
        return null;
    }
    const [wholePart, fracPart = ""] = str.split(".");
    const paddedFrac = fracPart.padEnd(2, "0");
    const piastres = Number(wholePart) * 100 + Number(paddedFrac);
    return Number.isSafeInteger(piastres) ? piastres : null;
}

export function formatPriceEGP(price) {
    const piastres = toPiastres(price);
    if (piastres !== null) {
        const whole = Math.floor(piastres / 100);
        const frac = String(piastres % 100).padStart(2, "0");
        return `EGP ${whole.toLocaleString("en-US")}.${frac}`;
    }
    const num = Number(price);
    if (Number.isFinite(num)) {
        return `EGP ${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return "EGP 0.00";
}

export function resolveAssetUrl(assetPath, prefix = "../../") {
    const clean = typeof assetPath === "string" ? assetPath.trim() : "";
    if (!clean) return "";
    if (/^https?:\/\//i.test(clean) || clean.startsWith("/") || clean.startsWith("..")) {
        return clean;
    }
    return `${prefix}${clean}`;
}

// =========================================
// Pure Lookup & ID Helpers (Reusable Handoffs)
// =========================================

export function getProductById(id, products = getProducts()) {
    return products.find(product => Number(product.id) === Number(id)) || null;
}

function getCategoryName(categoryId, categories) {
    const category = categories.find(cat => Number(cat.id) === Number(categoryId));
    return category ? category.name : "Unknown category";
}

function getNextProductId(products) {
    const maxExistingId = products.reduce((max, product) => {
        const numericId = Number(product.id);
        return Number.isInteger(numericId) && numericId > max ? numericId : max;
    }, 0);

    let storedLastId = 0;
    try {
        const rawLastId = localStorage.getItem(LAST_PRODUCT_ID_KEY);
        const parsed = Number(rawLastId);
        if (Number.isInteger(parsed) && parsed > 0) {
            storedLastId = parsed;
        }
    } catch {
        storedLastId = 0;
    }

    return Math.max(maxExistingId, storedLastId) + 1;
}

function recordLastProductId(id) {
    localStorage.setItem(LAST_PRODUCT_ID_KEY, String(id));
}

function syncLastProductId(products) {
    const maxExistingId = products.reduce((max, product) => {
        const numericId = Number(product.id);
        return Number.isInteger(numericId) && numericId > max ? numericId : max;
    }, 0);

    try {
        const rawLastId = localStorage.getItem(LAST_PRODUCT_ID_KEY);
        const storedLastId = Number(rawLastId);
        if (!Number.isInteger(storedLastId) || storedLastId < maxExistingId) {
            localStorage.setItem(LAST_PRODUCT_ID_KEY, String(maxExistingId));
        }
    } catch {
        // Ignore non-fatal sync error; add/delete will surface write errors.
    }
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

// =========================================
// Validation (FR-06, FR-15, Section 4.1 & 4.2)
// =========================================

export function validateProductInput(input, categories = []) {
    const errors = {};

    const name = typeof input?.name === "string" ? input.name.trim() : "";
    if (!name) {
        errors.name = "Product name is required (2–60 characters).";
    } else if (name.length < PRODUCT_NAME_MIN || name.length > PRODUCT_NAME_MAX) {
        errors.name = `Product name must be between ${PRODUCT_NAME_MIN} and ${PRODUCT_NAME_MAX} characters.`;
    }

    const rawCategoryId = String(input?.categoryId ?? "").trim();
    const categoryId = Number(rawCategoryId);
    const categoryExists =
        rawCategoryId !== "" &&
        Number.isInteger(categoryId) &&
        categories.some(cat => Number(cat.id) === categoryId);
    if (!categoryExists) {
        errors.categoryId = "Choose an existing category from the list.";
    }

    const rawPrice = String(input?.price ?? "").trim();
    const pricePiastres = toPiastres(rawPrice);
    if (!rawPrice) {
        errors.price = "Price is required. Enter a positive amount in EGP.";
    } else if (pricePiastres === null) {
        errors.price = "Enter a valid positive price with up to 2 decimal places (e.g. 35 or 35.50).";
    } else if (pricePiastres <= 0) {
        errors.price = "Price must be greater than 0.00 EGP.";
    }

    const rawStock = String(input?.stockQuantity ?? "").trim();
    const stockValid = /^\d+$/.test(rawStock);
    const stockQuantity = stockValid ? Number(rawStock) : NaN;
    if (!rawStock) {
        errors.stockQuantity = "Stock quantity is required (0 or a whole number).";
    } else if (!stockValid || !Number.isSafeInteger(stockQuantity)) {
        errors.stockQuantity = "Stock must be a whole number of 0 or more (no decimals or negatives).";
    }

    const image = typeof input?.image === "string" ? input.image.trim() : "";
    if (!image) {
        errors.image = "Choose a local product image from the bundled images list.";
    } else if (!BUNDLED_IMAGE_SET.has(image)) {
        errors.image = "Selected image is not a valid bundled local image.";
    }

    const description = typeof input?.description === "string" ? input.description.trim() : "";
    if (!description) {
        errors.description = "Description is required (5–250 characters).";
    } else if (description.length < PRODUCT_DESC_MIN || description.length > PRODUCT_DESC_MAX) {
        errors.description = `Description must be between ${PRODUCT_DESC_MIN} and ${PRODUCT_DESC_MAX} characters.`;
    }

    const valid = Object.keys(errors).length === 0;
    return {
        valid,
        errors,
        value: valid
            ? {
                  name,
                  image,
                  categoryId,
                  price: pricePiastres / 100,
                  description,
                  stockQuantity
              }
            : null
    };
}

// =========================================
// Related Record Protection (FR-07)
// =========================================

export function getPendingOrderIdsForProduct(productId, orders = getOrders()) {
    const targetId = Number(productId);
    const pendingOrderIds = [];

    for (const order of orders) {
        const status = String(order?.status ?? "").trim().toLowerCase();
        if (status !== "pending") continue;

        const lines = Array.isArray(order?.lines)
            ? order.lines
            : Array.isArray(order?.items)
              ? order.items
              : [];

        const containsProduct = lines.some(line => {
            const lineProductId = line?.productId ?? line?.id;
            return Number(lineProductId) === targetId;
        });

        if (containsProduct) {
            pendingOrderIds.push(order.id);
        }
    }

    return pendingOrderIds;
}

export function isProductInPendingOrder(productId, orders = getOrders()) {
    return getPendingOrderIdsForProduct(productId, orders).length > 0;
}

function removeProductFromCartRecords(productId, cartRecords) {
    const targetId = Number(productId);
    let removedCount = 0;

    const updated = [];

    for (const entry of cartRecords) {
        if (!entry || typeof entry !== "object") {
            updated.push(entry);
            continue;
        }

        // Nested per-customer cart shape: { customerId/userId, items/lines: [...] }
        if (Array.isArray(entry.items) || Array.isArray(entry.lines)) {
            const key = Array.isArray(entry.lines) ? "lines" : "items";
            const originalLines = entry[key];
            const filteredLines = originalLines.filter(line => {
                const linePid = line?.productId ?? line?.id;
                const match = Number(linePid) === targetId;
                if (match) removedCount += 1;
                return !match;
            });
            updated.push({ ...entry, [key]: filteredLines });
            continue;
        }

        // Flat cart line shape: { customerId/userId, productId, quantity }
        const entryPid = entry.productId ?? entry.id;
        if (entryPid !== undefined && Number(entryPid) === targetId) {
            removedCount += 1;
            continue;
        }

        updated.push(entry);
    }

    return { updated, removedCount };
}

function removeProductFromWishlistRecords(productId, wishlistRecords) {
    const targetId = Number(productId);
    let removedCount = 0;

    const updated = [];

    for (const entry of wishlistRecords) {
        // Bare ID entry (just in case)
        if (typeof entry === "number" || typeof entry === "string") {
            if (Number(entry) === targetId) {
                removedCount += 1;
                continue;
            }
            updated.push(entry);
            continue;
        }

        if (!entry || typeof entry !== "object") {
            updated.push(entry);
            continue;
        }

        // Nested per-customer wishlist shape: { customerId/userId, productIds/items: [...] }
        if (Array.isArray(entry.productIds) || Array.isArray(entry.items)) {
            const key = Array.isArray(entry.productIds) ? "productIds" : "items";
            const originalItems = entry[key];
            const filteredItems = originalItems.filter(item => {
                const itemPid =
                    item && typeof item === "object" ? (item.productId ?? item.id) : item;
                const match = Number(itemPid) === targetId;
                if (match) removedCount += 1;
                return !match;
            });
            updated.push({ ...entry, [key]: filteredItems });
            continue;
        }

        // Flat wishlist record shape: { customerId/userId, productId }
        const entryPid = entry.productId ?? entry.id;
        if (entryPid !== undefined && Number(entryPid) === targetId) {
            removedCount += 1;
            continue;
        }

        updated.push(entry);
    }

    return { updated, removedCount };
}

// =========================================
// CRUD Operations (FR-06, FR-07, FR-15, NFR-03)
// =========================================

export function addProduct(input) {
    if (!isWriteAuthorized()) {
        return {
            ok: false,
            error: "Only an administrator can add products. Sign in as an admin first."
        };
    }

    let products;
    let categories;
    try {
        products = getProducts();
        categories = getCategories();
    } catch (error) {
        return {
            ok: false,
            error: `Could not read saved catalog data: ${error.message}. Fix or restore stored data before saving.`
        };
    }

    const validation = validateProductInput(input, categories);
    if (!validation.valid) {
        return {
            ok: false,
            errors: validation.errors,
            error: "Fix the highlighted fields before saving."
        };
    }

    const newProduct = {
        id: getNextProductId(products),
        ...validation.value
    };

    const updatedProducts = [...products, newProduct];

    try {
        saveProducts(updatedProducts);
        recordLastProductId(newProduct.id);
    } catch (error) {
        return {
            ok: false,
            error: `Could not save the new product: ${error.message}. Previous data was kept unchanged.`
        };
    }

    return { ok: true, product: newProduct, products: updatedProducts };
}

export function updateProduct(id, input) {
    if (!isWriteAuthorized()) {
        return {
            ok: false,
            error: "Only an administrator can edit products. Sign in as an admin first."
        };
    }

    let products;
    let categories;
    try {
        products = getProducts();
        categories = getCategories();
    } catch (error) {
        return {
            ok: false,
            error: `Could not read saved catalog data: ${error.message}. Fix or restore stored data before saving.`
        };
    }

    const targetIndex = products.findIndex(product => Number(product.id) === Number(id));
    if (targetIndex === -1) {
        return {
            ok: false,
            error: "Product not found. Reload the list and try again."
        };
    }

    const validation = validateProductInput(input, categories);
    if (!validation.valid) {
        return {
            ok: false,
            errors: validation.errors,
            error: "Fix the highlighted fields before saving."
        };
    }

    // Keep the exact same ID on edits (FR-06).
    const updatedProduct = {
        ...products[targetIndex],
        ...validation.value,
        id: products[targetIndex].id
    };

    const updatedProducts = products.map((product, index) =>
        index === targetIndex ? updatedProduct : product
    );

    try {
        saveProducts(updatedProducts);
    } catch (error) {
        return {
            ok: false,
            error: `Could not update product #${id}: ${error.message}. Previous data was kept unchanged.`
        };
    }

    return { ok: true, product: updatedProduct, products: updatedProducts };
}

export function updateProductStock(id, rawStock) {
    if (!isWriteAuthorized()) {
        return {
            ok: false,
            error: "Only an administrator can update stock. Sign in as an admin first."
        };
    }

    const trimmed = String(rawStock ?? "").trim();
    if (!trimmed) {
        return {
            ok: false,
            fieldError: "Stock quantity is required (whole number ≥ 0).",
            error: "Stock quantity is required (whole number ≥ 0)."
        };
    }

    if (!/^\d+$/.test(trimmed)) {
        return {
            ok: false,
            fieldError: "Enter a whole number of 0 or more (no decimals or negatives).",
            error: "Enter a whole number of 0 or more (no decimals or negatives)."
        };
    }

    const stockQuantity = Number(trimmed);
    if (!Number.isSafeInteger(stockQuantity)) {
        return {
            ok: false,
            fieldError: "Stock quantity is too large.",
            error: "Stock quantity is too large."
        };
    }

    let products;
    try {
        products = getProducts();
    } catch (error) {
        return {
            ok: false,
            error: `Could not read saved products: ${error.message}. Fix or restore stored data before updating stock.`
        };
    }

    const targetIndex = products.findIndex(product => Number(product.id) === Number(id));
    if (targetIndex === -1) {
        return {
            ok: false,
            error: "Product not found. Reload the list and try again."
        };
    }

    const updatedProduct = {
        ...products[targetIndex],
        stockQuantity
    };

    const updatedProducts = products.map((product, index) =>
        index === targetIndex ? updatedProduct : product
    );

    try {
        saveProducts(updatedProducts);
    } catch (error) {
        return {
            ok: false,
            error: `Could not save stock update for "${updatedProduct.name}": ${error.message}. Previous stock was kept unchanged.`
        };
    }

    return { ok: true, product: updatedProduct, products: updatedProducts };
}

export function deleteProduct(id) {
    if (!isWriteAuthorized()) {
        return {
            ok: false,
            error: "Only an administrator can delete products. Sign in as an admin first."
        };
    }

    let products;
    let orders;
    let carts;
    let wishlists;
    try {
        products = getProducts();
        orders = getOrders();
        carts = getCart();
        wishlists = getWishlist();
    } catch (error) {
        return {
            ok: false,
            error: `Could not read saved store data: ${error.message}. Fix or restore stored data before deleting.`
        };
    }

    const target = products.find(product => Number(product.id) === Number(id));
    if (!target) {
        return {
            ok: false,
            error: "Product not found. Reload the list and try again."
        };
    }

    // FR-07: Block deletion while product is in any pending order.
    const pendingOrderIds = getPendingOrderIdsForProduct(target.id, orders);
    if (pendingOrderIds.length > 0) {
        const orderLabel =
            pendingOrderIds.length === 1
                ? `pending order #${pendingOrderIds[0]}`
                : `pending orders (${pendingOrderIds.map(oid => `#${oid}`).join(", ")})`;
        return {
            ok: false,
            blocked: true,
            pendingOrderIds,
            error: `"${target.name}" cannot be deleted because it is in ${orderLabel}. Confirm or reject the order first.`
        };
    }

    // FR-07: Remove from all carts and wishlists; keep completed order lines intact.
    const nextCounter = Math.max(getNextProductId(products) - 1, Number(target.id) || 0);
    const updatedProducts = products.filter(product => Number(product.id) !== Number(id));
    const cartCleanup = removeProductFromCartRecords(target.id, carts);
    const wishlistCleanup = removeProductFromWishlistRecords(target.id, wishlists);

    try {
        saveProducts(updatedProducts);
        try {
            if (cartCleanup.removedCount > 0) {
                saveCart(cartCleanup.updated);
            }
            if (wishlistCleanup.removedCount > 0) {
                saveWishlist(wishlistCleanup.updated);
            }
        } catch (cleanupError) {
            // Roll back products so store state stays consistent (NFR-03).
            saveProducts(products);
            if (cartCleanup.removedCount > 0) {
                saveCart(carts);
            }
            if (wishlistCleanup.removedCount > 0) {
                saveWishlist(wishlists);
            }
            throw cleanupError;
        }
        recordLastProductId(nextCounter);
    } catch (error) {
        return {
            ok: false,
            error: `Could not delete "${target.name}": ${error.message}. Previous data was kept unchanged.`
        };
    }

    return {
        ok: true,
        product: target,
        products: updatedProducts,
        removedFromCarts: cartCleanup.removedCount,
        removedFromWishlists: wishlistCleanup.removedCount
    };
}

// =========================================
// Safe Catalog Initialization for Admin Views
// =========================================

async function ensureCatalogLoaded() {
    const needsSeed =
        localStorage.getItem("bloomify_products") === null ||
        localStorage.getItem("bloomify_categories") === null;

    if (needsSeed) {
        try {
            await initializeData();
        } catch (error) {
            // data/users.json may currently be empty (owned by Auth/Member 1).
            // Only fail if products or categories were not successfully seeded.
            const stillMissing =
                localStorage.getItem("bloomify_products") === null ||
                localStorage.getItem("bloomify_categories") === null;
            if (stillMissing) {
                throw error;
            }
            console.warn("Catalog loaded, but non-catalog initialization reported:", error);
        }
    }

    const products = getProducts();
    const categories = getCategories();
    syncLastProductId(products);

    return { products, categories };
}

// =========================================
// Image Helper with Fallback (NFR-02)
// =========================================

function createProductThumbnail(imagePath, productName, sizeClass = "w-12 h-12") {
    const wrapper = document.createElement("div");
    wrapper.className = `${sizeClass} rounded-md bg-surface-container flex items-center justify-center overflow-hidden shrink-0 border border-outline-variant/50`;

    const renderFallback = () => {
        wrapper.innerHTML = "";
        const icon = document.createElement("span");
        icon.className = "material-symbols-outlined text-[20px] text-on-surface-variant";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "image_not_supported";
        wrapper.setAttribute("title", `Image unavailable: ${productName}`);
        wrapper.appendChild(icon);
    };

    if (!imagePath) {
        renderFallback();
        return wrapper;
    }

    const img = document.createElement("img");
    img.src = resolveAssetUrl(imagePath);
    img.alt = productName;
    img.className = "w-full h-full object-cover";
    img.addEventListener("error", renderFallback, { once: true });
    wrapper.appendChild(img);

    return wrapper;
}

// =========================================
// Admin Product Management Page Controller
// =========================================

function initProductPage() {
    const tableBody = document.getElementById("admin-prod-body");
    if (!tableBody) {
        return; // Imported as a utility module on another page.
    }

    const els = {
        tableBody,
        tableWrapper: document.getElementById("admin-prod-table-wrapper"),
        toolbar: document.getElementById("admin-prod-toolbar"),
        countBadge: document.getElementById("prod-count"),
        filterSummary: document.getElementById("prod-filter-summary"),
        addButton: document.getElementById("add-prod-btn"),
        searchInput: document.getElementById("admin-prod-search"),
        categoryFilter: document.getElementById("admin-prod-cat"),
        loadingState: document.getElementById("prod-loading"),
        errorState: document.getElementById("prod-load-error"),
        errorStateMsg: document.getElementById("prod-load-error-msg"),
        retryBtn: document.getElementById("prod-retry-btn"),
        emptyState: document.getElementById("prod-empty"),
        emptyTitle: document.getElementById("prod-empty-title"),
        emptyDesc: document.getElementById("prod-empty-desc"),
        emptyActionBtn: document.getElementById("prod-empty-action-btn"),
        feedbackBanner: document.getElementById("srs-alert"),
        feedbackIcon: document.getElementById("srs-alert-icon"),
        feedbackMsg: document.getElementById("srs-alert-msg"),
        feedbackDismiss: document.getElementById("srs-alert-dismiss"),
        // Add/Edit modal
        modal: document.getElementById("product-modal"),
        modalTitle: document.getElementById("pm-title"),
        modalClose: document.getElementById("pm-close-btn"),
        modalCancel: document.getElementById("pm-cancel-btn"),
        form: document.getElementById("product-form"),
        formError: document.getElementById("pm-error"),
        idDisplayRow: document.getElementById("pm-id-row"),
        idDisplay: document.getElementById("pm-id-display"),
        nameInput: document.getElementById("pm-name"),
        categoryInput: document.getElementById("pm-cat"),
        priceInput: document.getElementById("pm-price"),
        stockInput: document.getElementById("pm-stock"),
        imageInput: document.getElementById("pm-img"),
        imagePreview: document.getElementById("pm-img-preview"),
        imagePreviewFallback: document.getElementById("pm-img-fallback"),
        imagePathHint: document.getElementById("pm-img-path"),
        descInput: document.getElementById("pm-desc"),
        saveBtn: document.getElementById("pm-save-btn"),
        fieldErrors: {
            name: document.getElementById("pm-name-error"),
            categoryId: document.getElementById("pm-cat-error"),
            price: document.getElementById("pm-price-error"),
            stockQuantity: document.getElementById("pm-stock-error"),
            image: document.getElementById("pm-img-error"),
            description: document.getElementById("pm-desc-error")
        },
        // Inspect (View all 7 fields) modal
        viewModal: document.getElementById("product-view-modal"),
        viewClose: document.getElementById("pv-close-btn"),
        viewDone: document.getElementById("pv-done-btn"),
        viewEdit: document.getElementById("pv-edit-btn"),
        viewTitle: document.getElementById("pv-title"),
        viewId: document.getElementById("pv-id"),
        viewName: document.getElementById("pv-name"),
        viewCategory: document.getElementById("pv-category"),
        viewPrice: document.getElementById("pv-price"),
        viewStock: document.getElementById("pv-stock"),
        viewImagePath: document.getElementById("pv-image-path"),
        viewImageContainer: document.getElementById("pv-image-container"),
        viewDesc: document.getElementById("pv-desc"),
        // Delete confirmation modal
        deleteModal: document.getElementById("delete-modal"),
        deleteDesc: document.getElementById("del-desc"),
        deleteError: document.getElementById("del-error"),
        deleteCancel: document.getElementById("del-cancel-btn"),
        deleteConfirm: document.getElementById("del-confirm-btn")
    };

    const fieldInputs = {
        name: els.nameInput,
        categoryId: els.categoryInput,
        price: els.priceInput,
        stockQuantity: els.stockInput,
        image: els.imageInput,
        description: els.descInput
    };

    const state = {
        products: [],
        categories: [],
        modalMode: "add",
        editingId: null,
        inspectingId: null,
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
        if (els.toolbar) els.toolbar.hidden = view === "loading" || view === "error";
    }

    function populateImageSelect() {
        if (!els.imageInput) return;
        els.imageInput.innerHTML = "";

        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Select a bundled image...";
        els.imageInput.appendChild(placeholder);

        BUNDLED_IMAGES.forEach(item => {
            const option = document.createElement("option");
            option.value = item.path;
            option.textContent = item.label;
            els.imageInput.appendChild(option);
        });
    }

    function updateImagePreview() {
        const selected = els.imageInput ? els.imageInput.value.trim() : "";
        if (els.imagePathHint) {
            els.imagePathHint.textContent = selected || "No image selected";
        }

        if (!els.imagePreview || !els.imagePreviewFallback) return;

        if (!selected) {
            els.imagePreview.hidden = true;
            els.imagePreview.removeAttribute("src");
            els.imagePreviewFallback.hidden = false;
            return;
        }

        els.imagePreviewFallback.hidden = true;
        els.imagePreview.hidden = false;
        els.imagePreview.alt = els.nameInput?.value.trim() || "Selected product preview";
        els.imagePreview.src = resolveAssetUrl(selected);
    }

    function populateCategoryDropdowns(selectedFilter = null, selectedFormCategory = null) {
        if (els.categoryFilter) {
            const prevFilter = selectedFilter ?? els.categoryFilter.value ?? "All";
            els.categoryFilter.innerHTML = "";

            const allOpt = document.createElement("option");
            allOpt.value = "All";
            allOpt.textContent = "All Categories";
            els.categoryFilter.appendChild(allOpt);

            state.categories.forEach(category => {
                const option = document.createElement("option");
                option.value = String(category.id);
                option.textContent = category.name;
                els.categoryFilter.appendChild(option);
            });

            const validPrev =
                prevFilter === "All" ||
                state.categories.some(cat => String(cat.id) === String(prevFilter));
            els.categoryFilter.value = validPrev ? prevFilter : "All";
        }

        if (els.categoryInput) {
            const prevValue = selectedFormCategory ?? els.categoryInput.value ?? "";
            els.categoryInput.innerHTML = "";

            const placeholder = document.createElement("option");
            placeholder.value = "";
            placeholder.textContent =
                state.categories.length > 0 ? "Select a category..." : "No categories available";
            els.categoryInput.appendChild(placeholder);

            state.categories.forEach(category => {
                const option = document.createElement("option");
                option.value = String(category.id);
                option.textContent = `${category.name} (#${category.id})`;
                els.categoryInput.appendChild(option);
            });

            if (prevValue && state.categories.some(cat => String(cat.id) === String(prevValue))) {
                els.categoryInput.value = String(prevValue);
            }
        }
    }

    function clearFieldError(fieldName) {
        const errorEl = els.fieldErrors[fieldName];
        const inputEl = fieldInputs[fieldName];
        if (errorEl) {
            errorEl.textContent = "";
            errorEl.hidden = true;
        }
        if (inputEl) {
            inputEl.setAttribute("aria-invalid", "false");
            inputEl.classList.remove("border-error", "focus:border-error", "focus:ring-error/20");
            inputEl.classList.add("border-outline-variant");
        }
    }

    function clearModalErrors() {
        if (els.formError) {
            els.formError.textContent = "";
            els.formError.hidden = true;
        }
        Object.keys(els.fieldErrors).forEach(clearFieldError);
    }

    function showFieldErrors(errors = {}) {
        let firstInvalid = null;
        Object.entries(errors).forEach(([fieldName, message]) => {
            const errorEl = els.fieldErrors[fieldName];
            const inputEl = fieldInputs[fieldName];
            if (errorEl) {
                errorEl.textContent = message;
                errorEl.hidden = false;
            }
            if (inputEl) {
                inputEl.setAttribute("aria-invalid", "true");
                inputEl.classList.remove("border-outline-variant");
                inputEl.classList.add("border-error", "focus:border-error", "focus:ring-error/20");
                if (!firstInvalid) firstInvalid = inputEl;
            }
        });
        if (firstInvalid) {
            firstInvalid.focus();
        }
    }

    function getFilteredProducts() {
        const query = (els.searchInput?.value || "").trim().toLowerCase();
        const selectedCategory = els.categoryFilter?.value || "All";

        return state.products.filter(product => {
            const matchesCategory =
                selectedCategory === "All" ||
                String(product.categoryId) === String(selectedCategory);

            if (!matchesCategory) return false;
            if (!query) return true;

            const categoryName = getCategoryName(product.categoryId, state.categories).toLowerCase();
            return (
                String(product.id).includes(query) ||
                String(product.name || "").toLowerCase().includes(query) ||
                String(product.description || "").toLowerCase().includes(query) ||
                categoryName.includes(query)
            );
        });
    }

    function createActionButton(label, action, productId, extraClasses, ariaLabel) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.dataset.action = action;
        button.dataset.id = String(productId);
        button.className = extraClasses;
        button.setAttribute("aria-label", ariaLabel);
        return button;
    }

    function renderProducts() {
        const totalCount = state.products.length;
        const filtered = getFilteredProducts();

        if (els.countBadge) {
            els.countBadge.textContent = `${totalCount} ${totalCount === 1 ? "product" : "products"}`;
        }
        if (els.filterSummary) {
            els.filterSummary.textContent =
                totalCount === 0
                    ? "0 products"
                    : filtered.length === totalCount
                      ? `Showing all ${totalCount} ${totalCount === 1 ? "product" : "products"}`
                      : `Showing ${filtered.length} of ${totalCount} products`;
        }

        els.tableBody.innerHTML = "";

        if (filtered.length === 0) {
            const hasFilters =
                totalCount > 0 &&
                ((els.searchInput?.value || "").trim() !== "" ||
                    (els.categoryFilter?.value || "All") !== "All");

            if (els.emptyTitle) {
                els.emptyTitle.textContent = hasFilters ? "No matching products" : "No products yet";
            }
            if (els.emptyDesc) {
                els.emptyDesc.textContent = hasFilters
                    ? "Try clearing your search or selecting All Categories."
                    : "Add your first product to populate the storefront catalog.";
            }
            if (els.emptyActionBtn) {
                els.emptyActionBtn.textContent = hasFilters ? "Clear Filters" : "Add New Product";
                els.emptyActionBtn.dataset.mode = hasFilters ? "clear" : "add";
            }
            setViewState("empty");
            return;
        }

        const fragment = document.createDocumentFragment();

        filtered.forEach(product => {
            const categoryName = getCategoryName(product.categoryId, state.categories);
            const stockQty = Number(product.stockQuantity) || 0;
            const isSoldOut = stockQty <= 0;

            const tr = document.createElement("tr");
            tr.className = "hover:bg-surface-container-low/50 align-middle";

            // ID cell
            const idCell = document.createElement("td");
            idCell.className = "px-gutter-md py-3.5 font-mono text-mono-md text-on-surface-variant tabular-nums";
            idCell.textContent = `#${product.id}`;

            // Product (image + name + short description)
            const prodCell = document.createElement("td");
            prodCell.className = "px-gutter-md py-3.5";
            const prodWrap = document.createElement("div");
            prodWrap.className = "flex items-center gap-gutter-sm min-w-[220px]";
            const thumb = createProductThumbnail(product.image, product.name, "w-11 h-11");
            const textWrap = document.createElement("div");
            textWrap.className = "min-w-0";
            const nameEl = document.createElement("div");
            nameEl.className = "font-title text-title-md text-on-surface";
            nameEl.textContent = product.name;
            const descEl = document.createElement("div");
            descEl.className = "font-body text-label-md text-on-surface-variant truncate max-w-[260px]";
            descEl.textContent = product.description;
            descEl.title = product.description;
            textWrap.append(nameEl, descEl);
            prodWrap.append(thumb, textWrap);
            prodCell.appendChild(prodWrap);

            // Category cell
            const catCell = document.createElement("td");
            catCell.className = "px-gutter-md py-3.5 font-body text-body-md text-on-surface-variant";
            catCell.textContent = categoryName;

            // Price cell
            const priceCell = document.createElement("td");
            priceCell.className = "px-gutter-md py-3.5 font-title text-title-md text-primary tabular-nums whitespace-nowrap";
            priceCell.textContent = formatPriceEGP(product.price);

            // Stock cell with text status (NFR-01)
            const stockCell = document.createElement("td");
            stockCell.className = "px-gutter-md py-3.5 tabular-nums whitespace-nowrap";
            const stockWrap = document.createElement("div");
            stockWrap.className = "flex flex-col gap-0.5";
            const stockNum = document.createElement("span");
            stockNum.className = "font-body text-body-md text-on-surface";
            stockNum.textContent = String(stockQty);
            const statusBadge = document.createElement("span");
            statusBadge.className =
                "inline-flex w-fit px-2 py-0.5 rounded-full font-label text-label-sm " +
                (isSoldOut
                    ? "bg-error-container text-on-error-container"
                    : "bg-sage-mist text-on-sage-mist");
            statusBadge.textContent = isSoldOut ? "Sold out" : "In stock";
            stockWrap.append(stockNum, statusBadge);
            stockCell.appendChild(stockWrap);

            // Actions cell
            const actionsCell = document.createElement("td");
            actionsCell.className = "px-gutter-md py-3.5 text-right whitespace-nowrap";
            const actionsGroup = document.createElement("div");
            actionsGroup.className = "inline-flex gap-gutter-xs";

            const viewBtn = createActionButton(
                "View",
                "view",
                product.id,
                "px-3 py-1.5 rounded-full border border-outline-variant font-label text-label-md hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
                `Inspect details for ${product.name}`
            );

            const editBtn = createActionButton(
                "Edit",
                "edit",
                product.id,
                "px-3 py-1.5 rounded-full border border-outline-variant font-label text-label-md hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
                `Edit ${product.name}`
            );

            const deleteBtn = createActionButton(
                "Delete",
                "delete",
                product.id,
                "px-3 py-1.5 rounded-full border border-outline-variant text-error font-label text-label-md hover:bg-error-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error focus-visible:ring-offset-1",
                `Delete ${product.name}`
            );

            actionsGroup.append(viewBtn, editBtn, deleteBtn);
            actionsCell.appendChild(actionsGroup);

            tr.append(idCell, prodCell, catCell, priceCell, stockCell, actionsCell);
            fragment.appendChild(tr);
        });

        els.tableBody.appendChild(fragment);
        setViewState("table");
    }

    function openProductModal(mode, product = null, triggerEl = null) {
        if (!els.modal) return;
        state.modalMode = mode;
        state.editingId = mode === "edit" && product ? product.id : null;
        state.lastTriggerEl = triggerEl;

        try {
            state.categories = getCategories();
        } catch {
            // Keep currently loaded categories if read fails; save will report cleanly.
        }

        clearModalErrors();
        populateCategoryDropdowns(null, mode === "edit" && product ? String(product.categoryId) : "");

        if (els.modalTitle) {
            els.modalTitle.textContent = mode === "edit" ? `Edit Product #${product.id}` : "Add New Product";
        }
        if (els.saveBtn) {
            els.saveBtn.textContent = mode === "edit" ? "Save Changes" : "Save Product";
        }
        if (els.idDisplayRow && els.idDisplay) {
            if (mode === "edit" && product) {
                els.idDisplayRow.hidden = false;
                els.idDisplay.textContent = `#${product.id} (kept unchanged on save)`;
            } else {
                els.idDisplayRow.hidden = true;
                els.idDisplay.textContent = "";
            }
        }

        if (mode === "edit" && product) {
            if (els.nameInput) els.nameInput.value = product.name ?? "";
            if (els.categoryInput) els.categoryInput.value = String(product.categoryId ?? "");
            if (els.priceInput) {
                const p = toPiastres(product.price);
                els.priceInput.value = p !== null ? (p / 100).toFixed(2) : String(product.price ?? "");
            }
            if (els.stockInput) els.stockInput.value = String(product.stockQuantity ?? 0);
            if (els.imageInput) els.imageInput.value = product.image ?? "";
            if (els.descInput) els.descInput.value = product.description ?? "";
        } else {
            if (els.nameInput) els.nameInput.value = "";
            if (els.categoryInput) els.categoryInput.value = "";
            if (els.priceInput) els.priceInput.value = "";
            if (els.stockInput) els.stockInput.value = "";
            if (els.imageInput) els.imageInput.value = "";
            if (els.descInput) els.descInput.value = "";
        }

        updateImagePreview();
        els.modal.showModal();
        els.nameInput?.focus();
    }

    function closeProductModal() {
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

        const input = {
            name: els.nameInput?.value ?? "",
            categoryId: els.categoryInput?.value ?? "",
            price: els.priceInput?.value ?? "",
            stockQuantity: els.stockInput?.value ?? "",
            image: els.imageInput?.value ?? "",
            description: els.descInput?.value ?? ""
        };

        const result =
            state.modalMode === "edit"
                ? updateProduct(state.editingId, input)
                : addProduct(input);

        if (!result.ok) {
            if (els.formError) {
                els.formError.textContent = result.error;
                els.formError.hidden = false;
            }
            if (result.errors) {
                showFieldErrors(result.errors);
            }
            return;
        }

        state.products = result.products;
        const message =
            state.modalMode === "edit"
                ? `Product #${result.product.id} ("${result.product.name}") updated.`
                : `Product "${result.product.name}" (#${result.product.id}) added.`;

        closeProductModal();
        renderProducts();
        showFeedback(message, "success");
    }

    function openInspectModal(product, triggerEl = null) {
        if (!els.viewModal) return;
        state.inspectingId = product.id;
        state.lastTriggerEl = triggerEl;

        const categoryName = getCategoryName(product.categoryId, state.categories);
        const stockQty = Number(product.stockQuantity) || 0;

        if (els.viewTitle) els.viewTitle.textContent = `Product Details — #${product.id}`;
        if (els.viewId) els.viewId.textContent = `#${product.id}`;
        if (els.viewName) els.viewName.textContent = product.name;
        if (els.viewCategory) els.viewCategory.textContent = `${categoryName} (#${product.categoryId})`;
        if (els.viewPrice) els.viewPrice.textContent = formatPriceEGP(product.price);
        if (els.viewStock) {
            els.viewStock.textContent = `${stockQty} (${stockQty <= 0 ? "Sold out" : "In stock"})`;
        }
        if (els.viewImagePath) els.viewImagePath.textContent = product.image || "—";
        if (els.viewDesc) els.viewDesc.textContent = product.description;

        if (els.viewImageContainer) {
            els.viewImageContainer.innerHTML = "";
            els.viewImageContainer.appendChild(
                createProductThumbnail(product.image, product.name, "w-full h-48")
            );
        }

        els.viewModal.showModal();
        els.viewDone?.focus();
    }

    function closeInspectModal(restoreFocus = true) {
        if (els.viewModal && els.viewModal.open) {
            els.viewModal.close();
        }
        state.inspectingId = null;
        if (restoreFocus && state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
            state.lastTriggerEl.focus();
        }
    }

    function openDeleteModal(product, triggerEl = null) {
        if (!els.deleteModal) return;
        state.pendingDeleteId = product.id;
        state.lastTriggerEl = triggerEl;

        if (els.deleteError) {
            els.deleteError.textContent = "";
            els.deleteError.hidden = true;
        }
        if (els.deleteDesc) {
            els.deleteDesc.textContent =
                `Are you sure you want to delete "${product.name}" (#${product.id})? ` +
                `This removes it from customer carts and wishlists while keeping completed order history intact. Its ID will not be reused.`;
        }

        els.deleteModal.showModal();
        els.deleteCancel?.focus();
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

    function handleDeleteRequest(productId, triggerEl) {
        hideFeedback();

        let orders;
        try {
            state.products = getProducts();
            orders = getOrders();
        } catch (error) {
            showFeedback(
                `Could not read store data: ${error.message}. Retry after fixing stored data.`,
                "error"
            );
            return;
        }

        const product = getProductById(productId, state.products);
        if (!product) {
            renderProducts();
            showFeedback("Product not found. The list has been refreshed.", "error");
            return;
        }

        const pendingOrderIds = getPendingOrderIdsForProduct(product.id, orders);
        if (pendingOrderIds.length > 0) {
            const orderLabel =
                pendingOrderIds.length === 1
                    ? `pending order #${pendingOrderIds[0]}`
                    : `pending orders (${pendingOrderIds.map(oid => `#${oid}`).join(", ")})`;
            showFeedback(
                `"${product.name}" cannot be deleted because it is in ${orderLabel}. Confirm or reject the order first.`,
                "error"
            );
            return;
        }

        openDeleteModal(product, triggerEl);
    }

    function handleConfirmDelete() {
        if (state.pendingDeleteId === null) return;

        const result = deleteProduct(state.pendingDeleteId);
        if (!result.ok) {
            if (result.blocked) {
                closeDeleteModal();
                showFeedback(result.error, "error");
            } else if (els.deleteError) {
                els.deleteError.textContent = result.error;
                els.deleteError.hidden = false;
            }
            return;
        }

        state.products = result.products;
        closeDeleteModal();
        renderProducts();

        const cleanupParts = [];
        if (result.removedFromCarts > 0) {
            cleanupParts.push(`removed from ${result.removedFromCarts} cart entry(s)`);
        }
        if (result.removedFromWishlists > 0) {
            cleanupParts.push(`removed from ${result.removedFromWishlists} wishlist entry(s)`);
        }
        const suffix = cleanupParts.length > 0 ? ` (${cleanupParts.join(", ")}).` : ".";
        showFeedback(`Product "${result.product.name}" (#${result.product.id}) deleted${suffix}`, "success");
    }

    function handleTableClick(event) {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const productId = Number(button.dataset.id);
        const action = button.dataset.action;
        const product = getProductById(productId, state.products);

        if (!product) {
            showFeedback("Product not found. Refresh the page and try again.", "error");
            return;
        }

        if (action === "view") {
            openInspectModal(product, button);
        } else if (action === "edit") {
            hideFeedback();
            openProductModal("edit", product, button);
        } else if (action === "delete") {
            handleDeleteRequest(productId, button);
        }
    }

    async function loadAndRender() {
        hideFeedback();
        setViewState("loading");

        try {
            if (!isWriteAuthorized()) {
                if (els.errorStateMsg) {
                    els.errorStateMsg.textContent =
                        "Access denied. Only an administrator can manage products.";
                }
                if (els.addButton) els.addButton.disabled = true;
                setViewState("error");
                return;
            }

            if (els.addButton) els.addButton.disabled = false;

            const { products, categories } = await ensureCatalogLoaded();
            state.products = products;
            state.categories = categories;
            populateCategoryDropdowns();
            renderProducts();
        } catch (error) {
            if (els.errorStateMsg) {
                els.errorStateMsg.textContent =
                    `Could not load products or categories (${error.message}). Existing saved data was preserved. Verify the local server and data files, then retry.`;
            }
            setViewState("error");
        }
    }

    // Initialize static image select and bind events
    populateImageSelect();

    els.imagePreview?.addEventListener("error", () => {
        if (els.imagePreview) els.imagePreview.hidden = true;
        if (els.imagePreviewFallback) els.imagePreviewFallback.hidden = false;
    });

    els.addButton?.addEventListener("click", () => {
        hideFeedback();
        openProductModal("add", null, els.addButton);
    });
    els.retryBtn?.addEventListener("click", loadAndRender);
    els.feedbackDismiss?.addEventListener("click", hideFeedback);
    els.searchInput?.addEventListener("input", renderProducts);
    els.categoryFilter?.addEventListener("change", renderProducts);
    els.tableBody.addEventListener("click", handleTableClick);

    els.emptyActionBtn?.addEventListener("click", () => {
        if (els.emptyActionBtn.dataset.mode === "clear") {
            if (els.searchInput) els.searchInput.value = "";
            if (els.categoryFilter) els.categoryFilter.value = "All";
            renderProducts();
            els.searchInput?.focus();
        } else {
            openProductModal("add", null, els.emptyActionBtn);
        }
    });

    // Add/Edit modal events
    els.modalClose?.addEventListener("click", closeProductModal);
    els.modalCancel?.addEventListener("click", closeProductModal);
    els.modal?.addEventListener("cancel", event => {
        event.preventDefault();
        closeProductModal();
    });
    els.form?.addEventListener("submit", handleFormSubmit);
    els.imageInput?.addEventListener("change", () => {
        updateImagePreview();
        clearFieldError("image");
    });

    Object.entries(fieldInputs).forEach(([fieldName, inputEl]) => {
        if (!inputEl || fieldName === "image") return;
        const eventType = inputEl.tagName === "SELECT" ? "change" : "input";
        inputEl.addEventListener(eventType, () => {
            if (inputEl.getAttribute("aria-invalid") === "true") {
                clearFieldError(fieldName);
            }
        });
    });

    // Inspect modal events
    els.viewClose?.addEventListener("click", () => closeInspectModal(true));
    els.viewDone?.addEventListener("click", () => closeInspectModal(true));
    els.viewModal?.addEventListener("cancel", event => {
        event.preventDefault();
        closeInspectModal(true);
    });
    els.viewEdit?.addEventListener("click", () => {
        const product = getProductById(state.inspectingId, state.products);
        const trigger = state.lastTriggerEl;
        closeInspectModal(false);
        if (product) {
            openProductModal("edit", product, trigger);
        }
    });

    // Delete modal events
    els.deleteCancel?.addEventListener("click", closeDeleteModal);
    els.deleteModal?.addEventListener("cancel", event => {
        event.preventDefault();
        closeDeleteModal();
    });
    els.deleteConfirm?.addEventListener("click", handleConfirmDelete);

    loadAndRender();
}

// =========================================
// Admin Stock Management Page Controller
// =========================================

function getStockStatus(qty) {
    const num = Number(qty) || 0;
    if (num <= 0) {
        return {
            key: "out",
            label: "Out of Stock",
            badgeClass: "bg-error-container text-on-error-container",
            rowClass: "bg-error-container/15 hover:bg-error-container/25"
        };
    }
    if (num <= 5) {
        return {
            key: "low",
            label: "Low Stock",
            badgeClass: "bg-warning-container text-on-warning-container",
            rowClass: "bg-warning-container/15 hover:bg-warning-container/25"
        };
    }
    return {
        key: "healthy",
        label: "Healthy",
        badgeClass: "bg-success-container text-on-success-container",
        rowClass: "hover:bg-surface-container-low/50"
    };
}

function initStockPage() {
    const tableBody = document.getElementById("stock-body");
    if (!tableBody) {
        return;
    }

    const els = {
        tableBody,
        tableWrapper: document.getElementById("stock-table-wrapper"),
        toolbar: document.getElementById("stock-toolbar"),
        summaryBar: document.getElementById("stock-summary"),
        statTotal: document.getElementById("stock-stat-total"),
        statOut: document.getElementById("stock-stat-out"),
        statLow: document.getElementById("stock-stat-low"),
        statHealthy: document.getElementById("stock-stat-healthy"),
        searchInput: document.getElementById("stock-search"),
        categoryFilter: document.getElementById("stock-cat-filter"),
        statusFilter: document.getElementById("stock-status-filter"),
        loadingState: document.getElementById("stock-loading"),
        errorState: document.getElementById("stock-load-error"),
        errorStateMsg: document.getElementById("stock-load-error-msg"),
        retryBtn: document.getElementById("stock-retry-btn"),
        emptyState: document.getElementById("stock-empty"),
        emptyTitle: document.getElementById("stock-empty-title"),
        emptyDesc: document.getElementById("stock-empty-desc"),
        emptyClearBtn: document.getElementById("stock-empty-clear-btn"),
        alertBanner: document.getElementById("stock-alert"),
        alertIcon: document.getElementById("stock-alert-icon"),
        alertMsg: document.getElementById("stock-alert-msg"),
        alertDismiss: document.getElementById("stock-alert-dismiss"),
        toast: document.getElementById("toast"),
        toastMsg: document.getElementById("toast-msg")
    };

    const state = {
        products: [],
        categories: [],
        toastTimer: null
    };

    function showBanner(message, type = "error") {
        if (!els.alertBanner || !els.alertMsg) return;
        els.alertMsg.textContent = message;
        els.alertBanner.hidden = false;

        if (type === "success") {
            els.alertBanner.setAttribute("role", "status");
            els.alertBanner.className =
                "rounded-lg bg-success-container text-on-success-container p-gutter-md flex items-center justify-between gap-gutter-md";
            if (els.alertIcon) els.alertIcon.textContent = "check_circle";
        } else {
            els.alertBanner.setAttribute("role", "alert");
            els.alertBanner.className =
                "rounded-lg bg-error-container text-on-error-container p-gutter-md flex items-center justify-between gap-gutter-md";
            if (els.alertIcon) els.alertIcon.textContent = "block";
        }
    }

    function hideBanner() {
        if (els.alertBanner) els.alertBanner.hidden = true;
    }

    function showToast(message) {
        if (!els.toast || !els.toastMsg) return;
        els.toastMsg.textContent = message;
        els.toast.hidden = false;
        if (state.toastTimer) clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(() => {
            els.toast.hidden = true;
        }, 2500);
    }

    function setViewState(view) {
        if (els.loadingState) els.loadingState.hidden = view !== "loading";
        if (els.errorState) els.errorState.hidden = view !== "error";
        if (els.emptyState) els.emptyState.hidden = view !== "empty";
        if (els.tableWrapper) els.tableWrapper.hidden = view !== "table";
        const hideChrome = view === "loading" || view === "error";
        if (els.toolbar) els.toolbar.hidden = hideChrome;
        if (els.summaryBar) els.summaryBar.hidden = hideChrome;
    }

    function updateSummaryStats() {
        let out = 0;
        let low = 0;
        let healthy = 0;

        state.products.forEach(product => {
            const qty = Number(product.stockQuantity) || 0;
            if (qty <= 0) out += 1;
            else if (qty <= 5) low += 1;
            else healthy += 1;
        });

        if (els.statTotal) els.statTotal.textContent = String(state.products.length);
        if (els.statOut) els.statOut.textContent = String(out);
        if (els.statLow) els.statLow.textContent = String(low);
        if (els.statHealthy) els.statHealthy.textContent = String(healthy);
    }

    function populateCategoryFilter() {
        if (!els.categoryFilter) return;
        const prev = els.categoryFilter.value || "All";
        els.categoryFilter.innerHTML = "";

        const allOpt = document.createElement("option");
        allOpt.value = "All";
        allOpt.textContent = "All Categories";
        els.categoryFilter.appendChild(allOpt);

        state.categories.forEach(cat => {
            const option = document.createElement("option");
            option.value = String(cat.id);
            option.textContent = cat.name;
            els.categoryFilter.appendChild(option);
        });

        const stillValid =
            prev === "All" || state.categories.some(cat => String(cat.id) === String(prev));
        els.categoryFilter.value = stillValid ? prev : "All";
    }

    function getFilteredSortedProducts() {
        const query = (els.searchInput?.value || "").trim().toLowerCase();
        const catFilter = els.categoryFilter?.value || "All";
        const statusFilter = els.statusFilter?.value || "All";

        return state.products
            .filter(product => {
                const qty = Number(product.stockQuantity) || 0;
                const status = getStockStatus(qty);

                if (statusFilter !== "All" && status.key !== statusFilter) return false;
                if (catFilter !== "All" && String(product.categoryId) !== String(catFilter)) return false;

                if (!query) return true;
                const categoryName = getCategoryName(product.categoryId, state.categories).toLowerCase();
                return (
                    String(product.id).includes(query) ||
                    String(product.name || "").toLowerCase().includes(query) ||
                    categoryName.includes(query)
                );
            })
            .sort((a, b) => {
                const diff = (Number(a.stockQuantity) || 0) - (Number(b.stockQuantity) || 0);
                return diff !== 0 ? diff : Number(a.id) - Number(b.id);
            });
    }

    function renderStock() {
        updateSummaryStats();
        els.tableBody.innerHTML = "";

        const rows = getFilteredSortedProducts();

        if (rows.length === 0) {
            const hasProducts = state.products.length > 0;
            if (els.emptyTitle) {
                els.emptyTitle.textContent = hasProducts ? "No matching products" : "No products in inventory";
            }
            if (els.emptyDesc) {
                els.emptyDesc.textContent = hasProducts
                    ? "Try clearing your search or changing the category/status filters."
                    : "Add products from the Products page to manage their stock here.";
            }
            if (els.emptyClearBtn) {
                els.emptyClearBtn.hidden = !hasProducts;
            }
            setViewState("empty");
            return;
        }

        const fragment = document.createDocumentFragment();

        rows.forEach(product => {
            const qty = Number(product.stockQuantity) || 0;
            const status = getStockStatus(qty);
            const categoryName = getCategoryName(product.categoryId, state.categories);

            const tr = document.createElement("tr");
            tr.className = status.rowClass;

            // ID cell
            const idCell = document.createElement("td");
            idCell.className = "px-gutter-md py-4 font-mono text-mono-md text-on-surface-variant tabular-nums";
            idCell.textContent = `#${product.id}`;

            // Product cell
            const prodCell = document.createElement("td");
            prodCell.className = "px-gutter-md py-4";
            const prodWrap = document.createElement("div");
            prodWrap.className = "flex items-center gap-gutter-sm min-w-[180px]";
            prodWrap.appendChild(createProductThumbnail(product.image, product.name, "w-10 h-10"));
            const nameSpan = document.createElement("span");
            nameSpan.className = "font-title text-title-md text-on-surface";
            nameSpan.textContent = product.name;
            prodWrap.appendChild(nameSpan);
            prodCell.appendChild(prodWrap);

            // Category cell
            const catCell = document.createElement("td");
            catCell.className = "px-gutter-md py-4 font-body text-body-md text-on-surface-variant";
            catCell.textContent = categoryName;

            // Status cell
            const statusCell = document.createElement("td");
            statusCell.className = "px-gutter-md py-4 whitespace-nowrap";
            const badge = document.createElement("span");
            badge.className = `px-2.5 py-1 rounded-full font-label text-label-sm ${status.badgeClass}`;
            badge.textContent = status.label;
            statusCell.appendChild(badge);

            // Current stock cell
            const qtyCell = document.createElement("td");
            qtyCell.className = "px-gutter-md py-4 font-title text-title-md tabular-nums text-on-surface";
            qtyCell.textContent = String(qty);

            // Inline update form cell
            const actionCell = document.createElement("td");
            actionCell.className = "px-gutter-md py-4 text-right";

            const form = document.createElement("form");
            form.dataset.stockForm = "true";
            form.dataset.id = String(product.id);
            form.noValidate = true;
            form.className = "inline-flex flex-col items-end gap-1";

            const controls = document.createElement("div");
            controls.className = "inline-flex items-center gap-gutter-xs";

            const inputLabel = document.createElement("label");
            inputLabel.htmlFor = `sq-${product.id}`;
            inputLabel.className = "sr-only";
            inputLabel.textContent = `New stock quantity for ${product.name}`;

            const input = document.createElement("input");
            input.id = `sq-${product.id}`;
            input.type = "text";
            input.inputMode = "numeric";
            input.value = String(qty);
            input.setAttribute("aria-describedby", `sq-err-${product.id}`);
            input.setAttribute("aria-invalid", "false");
            input.className =
                "w-20 rounded-md border border-outline-variant px-2 py-1 text-body-md tabular-nums text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary";

            const submitBtn = document.createElement("button");
            submitBtn.type = "submit";
            submitBtn.textContent = "Update";
            submitBtn.setAttribute("aria-label", `Update stock for ${product.name}`);
            submitBtn.className =
                "px-3 py-1.5 rounded-full bg-primary text-on-primary font-label text-label-md hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1";

            const errorEl = document.createElement("p");
            errorEl.id = `sq-err-${product.id}`;
            errorEl.hidden = true;
            errorEl.setAttribute("role", "alert");
            errorEl.className = "text-error font-body text-label-sm text-right max-w-[240px]";

            controls.append(inputLabel, input, submitBtn);
            form.append(controls, errorEl);
            actionCell.appendChild(form);

            tr.append(idCell, prodCell, catCell, statusCell, qtyCell, actionCell);
            fragment.appendChild(tr);
        });

        els.tableBody.appendChild(fragment);
        setViewState("table");
    }

    function handleStockSubmit(event) {
        const form = event.target.closest("form[data-stock-form]");
        if (!form) return;

        event.preventDefault();
        hideBanner();

        const productId = Number(form.dataset.id);
        const input = document.getElementById(`sq-${productId}`);
        const errorEl = document.getElementById(`sq-err-${productId}`);
        const rawValue = input ? input.value : "";

        const result = updateProductStock(productId, rawValue);
        if (!result.ok) {
            if (result.fieldError && errorEl && input) {
                errorEl.textContent = result.fieldError;
                errorEl.hidden = false;
                input.setAttribute("aria-invalid", "true");
                input.classList.remove("border-outline-variant");
                input.classList.add("border-error", "focus:border-error", "focus:ring-error/20");
                input.focus();
            } else {
                showBanner(result.error, "error");
            }
            return;
        }

        state.products = result.products;
        renderStock();
        showToast(`Updated ${result.product.name} stock to ${result.product.stockQuantity}`);
        showBanner(
            `Updated "${result.product.name}" (#${result.product.id}) stock to ${result.product.stockQuantity}.`,
            "success"
        );
        const updatedBtn = document.querySelector(`form[data-id="${productId}"] button[type="submit"]`);
        updatedBtn?.focus();
    }

    function handleStockInput(event) {
        const input = event.target.closest("input[id^='sq-']");
        if (!input || input.getAttribute("aria-invalid") !== "true") return;

        const productId = input.id.replace("sq-", "");
        const errorEl = document.getElementById(`sq-err-${productId}`);
        if (errorEl) {
            errorEl.textContent = "";
            errorEl.hidden = true;
        }
        input.setAttribute("aria-invalid", "false");
        input.classList.remove("border-error", "focus:border-error", "focus:ring-error/20");
        input.classList.add("border-outline-variant");
    }

    async function loadAndRender() {
        hideBanner();
        setViewState("loading");

        try {
            if (!isWriteAuthorized()) {
                if (els.errorStateMsg) {
                    els.errorStateMsg.textContent =
                        "Access denied. Only an administrator can manage stock.";
                }
                setViewState("error");
                return;
            }

            const { products, categories } = await ensureCatalogLoaded();
            state.products = products;
            state.categories = categories;
            populateCategoryFilter();
            renderStock();
        } catch (error) {
            if (els.errorStateMsg) {
                els.errorStateMsg.textContent =
                    `Could not load stock inventory (${error.message}). Existing saved data was preserved. Verify the local server and data files, then retry.`;
            }
            setViewState("error");
        }
    }

    els.retryBtn?.addEventListener("click", loadAndRender);
    els.alertDismiss?.addEventListener("click", hideBanner);
    els.searchInput?.addEventListener("input", renderStock);
    els.categoryFilter?.addEventListener("change", renderStock);
    els.statusFilter?.addEventListener("change", renderStock);
    els.emptyClearBtn?.addEventListener("click", () => {
        if (els.searchInput) els.searchInput.value = "";
        if (els.categoryFilter) els.categoryFilter.value = "All";
        if (els.statusFilter) els.statusFilter.value = "All";
        renderStock();
        els.searchInput?.focus();
    });
    els.tableBody.addEventListener("submit", handleStockSubmit);
    els.tableBody.addEventListener("input", handleStockInput);

    loadAndRender();
}

initProductPage();
initStockPage();
