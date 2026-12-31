import {
    initializeData,
    getOrders,
    saveOrders,
    getProducts,
    saveProducts,
    getUsers,
    getCurrentUser
} from "./dataManager.js";
import { toPiastres, formatPriceEGP } from "./products.js";

// =========================================
// Helpers (FR-12, FR-13, FR-14)
// =========================================

function isAdminAuthorized() {
    const currentUser = getCurrentUser();
    // Until Member 1 wires auth/login (users.json is currently empty),
    // only block explicitly signed-in non-admin users.
    if (currentUser && typeof currentUser.role === "string" && currentUser.role.toLowerCase() !== "admin") {
        return false;
    }
    return true;
}

function normalizeStatus(status) {
    const raw = String(status ?? "").trim().toLowerCase();
    if (raw === "confirmed") return "Confirmed";
    if (raw === "rejected") return "Rejected";
    return "Pending";
}

function getOrderLines(order) {
    const rawLines = Array.isArray(order?.lines)
        ? order.lines
        : Array.isArray(order?.items)
          ? order.items
          : [];

    return rawLines.map(line => {
        const productId = line?.productId ?? line?.id ?? null;
        const name = line?.name ?? line?.productName ?? `Product #${productId ?? "?"}`;
        const unitPrice = line?.unitPrice ?? line?.price ?? 0;
        const quantity = Number(line?.quantity ?? line?.qty ?? 0);
        const unitPiastres = toPiastres(unitPrice) ?? Math.round((Number(unitPrice) || 0) * 100);
        const subtotalPiastres =
            Number.isFinite(quantity) && quantity > 0 ? unitPiastres * Math.floor(quantity) : 0;

        return {
            productId,
            name,
            unitPrice,
            unitPiastres,
            quantity,
            subtotalPiastres
        };
    });
}

function getOrderTotalPiastres(order) {
    const lines = getOrderLines(order);
    const linesTotal = lines.reduce((sum, line) => sum + line.subtotalPiastres, 0);

    if (order?.total !== undefined && order?.total !== null && String(order.total).trim() !== "") {
        const parsed = toPiastres(order.total);
        if (parsed !== null) return parsed;
        const numeric = Number(order.total);
        if (Number.isFinite(numeric)) return Math.round(numeric * 100);
    }

    return linesTotal;
}

function getOrderTimestamp(order) {
    const raw = order?.createdAt ?? order?.date ?? order?.timestamp ?? "";
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? 0 : parsed;
}

function formatOrderDate(order) {
    const raw = order?.createdAt ?? order?.date ?? order?.timestamp ?? "";
    if (!raw) return "—";
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return String(raw);
    return date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function getCustomerDisplay(order, users = []) {
    const customerId = order?.customerId ?? order?.userId ?? null;
    const matchedUser =
        customerId !== null
            ? users.find(user => String(user.id) === String(customerId))
            : null;

    const name =
        matchedUser?.displayName ||
        matchedUser?.name ||
        order?.customerName ||
        order?.customer ||
        (customerId !== null ? `Customer #${customerId}` : "Unknown Customer");

    const email = matchedUser?.email || order?.customerEmail || "";
    return { id: customerId, name, email };
}

export function sortOrdersNewestFirst(orders = []) {
    return [...orders].sort((a, b) => {
        const timeDiff = getOrderTimestamp(b) - getOrderTimestamp(a);
        if (timeDiff !== 0) return timeDiff;

        const idA = Number(a?.id);
        const idB = Number(b?.id);
        if (Number.isFinite(idA) && Number.isFinite(idB)) return idB - idA;
        return String(b?.id ?? "").localeCompare(String(a?.id ?? ""));
    });
}

export function formatPiastresEGP(piastres) {
    const safe = Number.isFinite(piastres) ? Math.round(piastres) : 0;
    const whole = Math.floor(safe / 100);
    const frac = String(Math.abs(safe % 100)).padStart(2, "0");
    return `EGP ${whole.toLocaleString("en-US")}.${frac}`;
}

export function getOrderById(orderId, orders = getOrders()) {
    return orders.find(order => String(order?.id) === String(orderId)) || null;
}

// =========================================
// Admin Decision Operations (FR-13 & FR-14)
// =========================================

export function checkOrderStock(order, products = getProducts()) {
    const lines = getOrderLines(order);
    if (lines.length === 0) {
        return {
            ok: false,
            shortages: [{ name: "Order items", needed: 0, available: 0, reason: "Order has no line items." }]
        };
    }

    // Aggregate quantities by productId so duplicate lines are checked atomically.
    const demandMap = new Map();
    for (const line of lines) {
        if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
            return {
                ok: false,
                shortages: [
                    {
                        productId: line.productId,
                        name: line.name,
                        needed: line.quantity,
                        available: 0,
                        reason: `"${line.name}" has an invalid ordered quantity (${line.quantity}).`
                    }
                ]
            };
        }

        const key = String(line.productId);
        const existing = demandMap.get(key) || {
            productId: line.productId,
            name: line.name,
            needed: 0
        };
        existing.needed += line.quantity;
        demandMap.set(key, existing);
    }

    const shortages = [];
    for (const demand of demandMap.values()) {
        const product = products.find(p => String(p.id) === String(demand.productId));
        if (!product) {
            shortages.push({
                productId: demand.productId,
                name: demand.name,
                needed: demand.needed,
                available: 0,
                reason: `"${demand.name}" is no longer in the catalog.`
            });
            continue;
        }

        const available = Number(product.stockQuantity);
        if (!Number.isInteger(available) || available < demand.needed) {
            shortages.push({
                productId: demand.productId,
                name: product.name,
                needed: demand.needed,
                available: Number.isFinite(available) ? available : 0,
                reason: `${product.name}: needs ${demand.needed}, only ${Number.isFinite(available) ? available : 0} in stock.`
            });
        }
    }

    return { ok: shortages.length === 0, shortages, demandMap };
}

export function confirmOrder(orderId) {
    if (!isAdminAuthorized()) {
        return {
            ok: false,
            error: "Only an administrator can confirm orders. Sign in as an admin first."
        };
    }

    let orders;
    let products;
    try {
        orders = getOrders();
        products = getProducts();
    } catch (error) {
        return {
            ok: false,
            error: `Could not read orders or products: ${error.message}. Fix or restore stored data first.`
        };
    }

    const targetIndex = orders.findIndex(order => String(order?.id) === String(orderId));
    if (targetIndex === -1) {
        return {
            ok: false,
            error: `Order #${orderId} was not found. Reload the page and try again.`
        };
    }

    const targetOrder = orders[targetIndex];
    const currentStatus = normalizeStatus(targetOrder.status);

    // FR-14: Confirmed and Rejected are final — ignore repeat actions.
    if (currentStatus !== "Pending") {
        return {
            ok: false,
            alreadyFinal: true,
            status: currentStatus,
            error: `Order #${targetOrder.id} is already ${currentStatus} and cannot be changed.`
        };
    }

    // FR-13: Check EVERY line against current stock BEFORE changing anything.
    const stockCheck = checkOrderStock(targetOrder, products);
    if (!stockCheck.ok) {
        const details = stockCheck.shortages.map(s => s.reason).join(" ");
        return {
            ok: false,
            shortage: true,
            shortages: stockCheck.shortages,
            error: `Cannot confirm order #${targetOrder.id} due to insufficient stock. Order remains Pending and all stock is unchanged. ${details} Reject the order or increase stock before trying again.`
        };
    }

    // Deduct all quantities once from a cloned products array.
    const updatedProducts = products.map(product => {
        const demand = stockCheck.demandMap.get(String(product.id));
        if (!demand) return product;
        return {
            ...product,
            stockQuantity: Number(product.stockQuantity) - demand.needed
        };
    });

    const updatedOrder = {
        ...targetOrder,
        status: "Confirmed"
    };

    const updatedOrders = orders.map((order, index) =>
        index === targetIndex ? updatedOrder : order
    );

    try {
        saveProducts(updatedProducts);
        try {
            saveOrders(updatedOrders);
        } catch (orderWriteError) {
            // Roll back stock deduction so order & stock stay consistent (NFR-03).
            saveProducts(products);
            throw orderWriteError;
        }
    } catch (error) {
        return {
            ok: false,
            error: `Could not confirm order #${targetOrder.id}: ${error.message}. Order remains Pending and stock is unchanged.`
        };
    }

    return {
        ok: true,
        order: updatedOrder,
        orders: updatedOrders,
        products: updatedProducts
    };
}

export function rejectOrder(orderId) {
    if (!isAdminAuthorized()) {
        return {
            ok: false,
            error: "Only an administrator can reject orders. Sign in as an admin first."
        };
    }

    let orders;
    try {
        orders = getOrders();
    } catch (error) {
        return {
            ok: false,
            error: `Could not read saved orders: ${error.message}. Fix or restore stored data first.`
        };
    }

    const targetIndex = orders.findIndex(order => String(order?.id) === String(orderId));
    if (targetIndex === -1) {
        return {
            ok: false,
            error: `Order #${orderId} was not found. Reload the page and try again.`
        };
    }

    const targetOrder = orders[targetIndex];
    const currentStatus = normalizeStatus(targetOrder.status);

    // FR-14: Confirmed and Rejected are final — ignore repeat actions.
    if (currentStatus !== "Pending") {
        return {
            ok: false,
            alreadyFinal: true,
            status: currentStatus,
            error: `Order #${targetOrder.id} is already ${currentStatus} and cannot be changed.`
        };
    }

    const updatedOrder = {
        ...targetOrder,
        status: "Rejected"
    };

    const updatedOrders = orders.map((order, index) =>
        index === targetIndex ? updatedOrder : order
    );

    try {
        saveOrders(updatedOrders);
    } catch (error) {
        return {
            ok: false,
            error: `Could not reject order #${targetOrder.id}: ${error.message}. Order remains Pending.`
        };
    }

    return {
        ok: true,
        order: updatedOrder,
        orders: updatedOrders
    };
}

// =========================================
// Safe Store Initialization
// =========================================

async function ensureStoreLoaded() {
    const needsSeed =
        localStorage.getItem("bloomify_products") === null ||
        localStorage.getItem("bloomify_orders") === null;

    if (needsSeed) {
        try {
            await initializeData();
        } catch (error) {
            // data/users.json may currently be empty (owned by Auth/Member 1).
            if (localStorage.getItem("bloomify_orders") === null) {
                localStorage.setItem("bloomify_orders", JSON.stringify([]));
            }
            if (localStorage.getItem("bloomify_products") === null) {
                throw error;
            }
            console.warn("Orders view loaded; non-catalog initialization reported:", error);
        }
    }

    const orders = getOrders();
    const products = getProducts();

    let users = [];
    try {
        users = getUsers();
    } catch {
        // Users may not be initialized yet if Member 1's users.json is empty.
        users = [];
    }

    return { orders, products, users };
}

// =========================================
// Admin Order Management Page Controller
// =========================================

function getStatusBadgeClass(status) {
    if (status === "Confirmed") return "bg-success-container text-on-success-container";
    if (status === "Rejected") return "bg-error-container text-on-error-container";
    return "bg-warning-container text-on-warning-container";
}

function initAdminOrdersPage() {
    const tableBody = document.getElementById("orders-body");
    if (!tableBody) {
        return; // Imported as a utility module on another page.
    }

    const els = {
        tableBody,
        tableWrapper: document.getElementById("orders-table-wrapper"),
        toolbar: document.getElementById("orders-toolbar"),
        summaryBar: document.getElementById("orders-summary"),
        statTotal: document.getElementById("orders-stat-total"),
        statPending: document.getElementById("orders-stat-pending"),
        statConfirmed: document.getElementById("orders-stat-confirmed"),
        statRejected: document.getElementById("orders-stat-rejected"),
        searchInput: document.getElementById("orders-search"),
        statusFilter: document.getElementById("orders-status-filter"),
        loadingState: document.getElementById("orders-loading"),
        errorState: document.getElementById("orders-load-error"),
        errorStateMsg: document.getElementById("orders-load-error-msg"),
        retryBtn: document.getElementById("orders-retry-btn"),
        emptyState: document.getElementById("orders-empty"),
        emptyTitle: document.getElementById("orders-empty-title"),
        emptyDesc: document.getElementById("orders-empty-desc"),
        emptyClearBtn: document.getElementById("orders-empty-clear-btn"),
        alertBanner: document.getElementById("orders-alert"),
        alertIcon: document.getElementById("orders-alert-icon"),
        alertMsg: document.getElementById("orders-alert-msg"),
        alertDismiss: document.getElementById("orders-alert-dismiss"),
        // Details modal
        modal: document.getElementById("admin-order-modal"),
        modalTitle: document.getElementById("ao-id"),
        modalMeta: document.getElementById("ao-meta"),
        modalCustomer: document.getElementById("ao-customer"),
        modalStatus: document.getElementById("ao-status"),
        modalLinesBody: document.getElementById("ao-lines-body"),
        modalTotal: document.getElementById("ao-total"),
        modalAlert: document.getElementById("ao-alert"),
        modalCloseBtn: document.getElementById("ao-close-btn"),
        modalDoneBtn: document.getElementById("ao-done-btn"),
        modalConfirmBtn: document.getElementById("ao-confirm-btn"),
        modalRejectBtn: document.getElementById("ao-reject-btn"),
        toast: document.getElementById("toast"),
        toastMsg: document.getElementById("toast-msg")
    };

    const state = {
        orders: [],
        products: [],
        users: [],
        viewingOrderId: null,
        lastTriggerEl: null,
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
        }, 2600);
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
        let pending = 0;
        let confirmed = 0;
        let rejected = 0;

        state.orders.forEach(order => {
            const status = normalizeStatus(order.status);
            if (status === "Confirmed") confirmed += 1;
            else if (status === "Rejected") rejected += 1;
            else pending += 1;
        });

        if (els.statTotal) els.statTotal.textContent = String(state.orders.length);
        if (els.statPending) els.statPending.textContent = String(pending);
        if (els.statConfirmed) els.statConfirmed.textContent = String(confirmed);
        if (els.statRejected) els.statRejected.textContent = String(rejected);
    }

    function getFilteredOrders() {
        const query = (els.searchInput?.value || "").trim().toLowerCase();
        const statusFilter = els.statusFilter?.value || "All";

        return sortOrdersNewestFirst(state.orders).filter(order => {
            const status = normalizeStatus(order.status);
            if (statusFilter !== "All" && status !== statusFilter) return false;
            if (!query) return true;

            const customer = getCustomerDisplay(order, state.users);
            const lines = getOrderLines(order);
            const lineMatch = lines.some(line => line.name.toLowerCase().includes(query));

            return (
                String(order.id ?? "").toLowerCase().includes(query) ||
                customer.name.toLowerCase().includes(query) ||
                customer.email.toLowerCase().includes(query) ||
                lineMatch
            );
        });
    }

    function createActionButton(label, action, orderId, className, ariaLabel) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = label;
        btn.dataset.action = action;
        btn.dataset.id = String(orderId);
        btn.className = className;
        btn.setAttribute("aria-label", ariaLabel);
        return btn;
    }

    function renderOrders() {
        updateSummaryStats();
        els.tableBody.innerHTML = "";

        const rows = getFilteredOrders();

        if (rows.length === 0) {
            const hasOrders = state.orders.length > 0;
            if (els.emptyTitle) {
                els.emptyTitle.textContent = hasOrders ? "No matching orders" : "No orders yet";
            }
            if (els.emptyDesc) {
                els.emptyDesc.textContent = hasOrders
                    ? "Try clearing your search or switching the status filter."
                    : "Customer orders will appear here once submitted from checkout.";
            }
            if (els.emptyClearBtn) {
                els.emptyClearBtn.hidden = !hasOrders;
            }
            setViewState("empty");
            return;
        }

        const fragment = document.createDocumentFragment();

        rows.forEach(order => {
            const status = normalizeStatus(order.status);
            const customer = getCustomerDisplay(order, state.users);
            const totalPiastres = getOrderTotalPiastres(order);
            const tr = document.createElement("tr");
            tr.className = "hover:bg-surface-container-low/50 align-middle";

            // Order ID
            const idCell = document.createElement("td");
            idCell.className = "px-gutter-md py-4 font-mono text-mono-md tabular-nums whitespace-nowrap";
            idCell.textContent = `#${order.id}`;

            // Customer
            const customerCell = document.createElement("td");
            customerCell.className = "px-gutter-md py-4";
            const custName = document.createElement("div");
            custName.className = "font-body text-body-md text-on-surface";
            custName.textContent = customer.name;
            customerCell.appendChild(custName);
            if (customer.email) {
                const custEmail = document.createElement("div");
                custEmail.className = "font-body text-label-sm text-on-surface-variant";
                custEmail.textContent = customer.email;
                customerCell.appendChild(custEmail);
            }

            // Date
            const dateCell = document.createElement("td");
            dateCell.className = "px-gutter-md py-4 font-body text-body-md text-on-surface-variant whitespace-nowrap";
            dateCell.textContent = formatOrderDate(order);

            // Total
            const totalCell = document.createElement("td");
            totalCell.className = "px-gutter-md py-4 font-title text-title-md text-primary tabular-nums whitespace-nowrap";
            totalCell.textContent = formatPiastresEGP(totalPiastres);

            // Status
            const statusCell = document.createElement("td");
            statusCell.className = "px-gutter-md py-4 whitespace-nowrap";
            const badge = document.createElement("span");
            badge.className = `px-2.5 py-1 rounded-full font-label text-label-sm ${getStatusBadgeClass(status)}`;
            badge.textContent = status;
            statusCell.appendChild(badge);

            // Actions (FR-14: hide Confirm/Reject once Confirmed or Rejected)
            const actionsCell = document.createElement("td");
            actionsCell.className = "px-gutter-md py-4 text-right whitespace-nowrap";
            const actionsWrap = document.createElement("div");
            actionsWrap.className = "inline-flex items-center gap-gutter-xs";

            actionsWrap.appendChild(
                createActionButton(
                    "Details",
                    "view",
                    order.id,
                    "px-3 py-1.5 rounded-full border border-outline-variant font-label text-label-md hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
                    `View details for order ${order.id}`
                )
            );

            if (status === "Pending") {
                actionsWrap.appendChild(
                    createActionButton(
                        "Confirm",
                        "confirm",
                        order.id,
                        "px-3 py-1.5 rounded-full bg-success text-on-success font-label text-label-md hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-success focus-visible:ring-offset-1",
                        `Confirm order ${order.id}`
                    )
                );
                actionsWrap.appendChild(
                    createActionButton(
                        "Reject",
                        "reject",
                        order.id,
                        "px-3 py-1.5 rounded-full bg-error text-on-error font-label text-label-md hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error focus-visible:ring-offset-1",
                        `Reject order ${order.id}`
                    )
                );
            }

            actionsCell.appendChild(actionsWrap);

            tr.append(idCell, customerCell, dateCell, totalCell, statusCell, actionsCell);
            fragment.appendChild(tr);
        });

        els.tableBody.appendChild(fragment);
        setViewState("table");
    }

    function openOrderModal(order, triggerEl = null) {
        if (!els.modal) return;
        state.viewingOrderId = order.id;
        state.lastTriggerEl = triggerEl;

        const status = normalizeStatus(order.status);
        const customer = getCustomerDisplay(order, state.users);
        const lines = getOrderLines(order);
        const totalPiastres = getOrderTotalPiastres(order);

        if (els.modalAlert) {
            els.modalAlert.textContent = "";
            els.modalAlert.hidden = true;
        }
        if (els.modalTitle) els.modalTitle.textContent = `Order #${order.id}`;
        if (els.modalMeta) els.modalMeta.textContent = formatOrderDate(order);
        if (els.modalCustomer) {
            els.modalCustomer.textContent = customer.email
                ? `${customer.name} (${customer.email})`
                : customer.name;
        }
        if (els.modalStatus) {
            els.modalStatus.textContent = status;
            els.modalStatus.className = `px-2.5 py-1 rounded-full font-label text-label-sm ${getStatusBadgeClass(status)}`;
        }
        if (els.modalTotal) els.modalTotal.textContent = formatPiastresEGP(totalPiastres);

        if (els.modalLinesBody) {
            els.modalLinesBody.innerHTML = "";
            if (lines.length === 0) {
                const emptyRow = document.createElement("tr");
                const td = document.createElement("td");
                td.colSpan = 4;
                td.className = "px-3 py-4 text-center text-on-surface-variant";
                td.textContent = "No line items recorded for this order.";
                emptyRow.appendChild(td);
                els.modalLinesBody.appendChild(emptyRow);
            } else {
                lines.forEach(line => {
                    const tr = document.createElement("tr");

                    const nameTd = document.createElement("td");
                    nameTd.className = "px-3 py-2.5 text-on-surface";
                    nameTd.textContent = line.name;

                    const qtyTd = document.createElement("td");
                    qtyTd.className = "px-3 py-2.5 text-right tabular-nums text-on-surface";
                    qtyTd.textContent = String(line.quantity);

                    const unitTd = document.createElement("td");
                    unitTd.className = "px-3 py-2.5 text-right tabular-nums text-on-surface-variant whitespace-nowrap";
                    unitTd.textContent = formatPriceEGP(line.unitPrice);

                    const subTd = document.createElement("td");
                    subTd.className = "px-3 py-2.5 text-right tabular-nums font-medium text-on-surface whitespace-nowrap";
                    subTd.textContent = formatPiastresEGP(line.subtotalPiastres);

                    tr.append(nameTd, qtyTd, unitTd, subTd);
                    els.modalLinesBody.appendChild(tr);
                });
            }
        }

        // FR-14: Hide decision buttons for Confirmed or Rejected orders.
        const isPending = status === "Pending";
        if (els.modalConfirmBtn) els.modalConfirmBtn.hidden = !isPending;
        if (els.modalRejectBtn) els.modalRejectBtn.hidden = !isPending;

        els.modal.showModal();
        els.modalDoneBtn?.focus();
    }

    function closeOrderModal() {
        if (els.modal && els.modal.open) {
            els.modal.close();
        }
        state.viewingOrderId = null;
        if (els.modalAlert) {
            els.modalAlert.textContent = "";
            els.modalAlert.hidden = true;
        }
        if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
            state.lastTriggerEl.focus();
        }
    }

    function applyDecision(orderId, decision, fromModal = false) {
        hideBanner();
        const result = decision === "confirm" ? confirmOrder(orderId) : rejectOrder(orderId);

        if (!result.ok) {
            if (fromModal && els.modalAlert) {
                els.modalAlert.textContent = result.error;
                els.modalAlert.hidden = false;
            }
            showBanner(result.error, "error");
            // Refresh view if status changed externally.
            if (result.alreadyFinal) {
                try {
                    state.orders = getOrders();
                    state.products = getProducts();
                    renderOrders();
                    if (fromModal) closeOrderModal();
                } catch {
                    // Keep previous UI state.
                }
            }
            return;
        }

        state.orders = result.orders;
        if (result.products) state.products = result.products;

        const message =
            decision === "confirm"
                ? `Order #${result.order.id} Confirmed — stock quantities deducted once.`
                : `Order #${result.order.id} Rejected — stock left unchanged.`;

        if (fromModal) closeOrderModal();
        renderOrders();
        showBanner(message, "success");
        showToast(message);
    }

    function handleTableClick(event) {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const orderId = button.dataset.id;
        const action = button.dataset.action;

        if (action === "view") {
            const order = getOrderById(orderId, state.orders);
            if (!order) {
                showBanner("Order not found. Refresh the page and try again.", "error");
                return;
            }
            openOrderModal(order, button);
        } else if (action === "confirm") {
            applyDecision(orderId, "confirm", false);
        } else if (action === "reject") {
            applyDecision(orderId, "reject", false);
        }
    }

    async function loadAndRender() {
        hideBanner();
        setViewState("loading");

        try {
            if (!isAdminAuthorized()) {
                if (els.errorStateMsg) {
                    els.errorStateMsg.textContent =
                        "Access denied. Only an administrator can view and manage all orders.";
                }
                setViewState("error");
                return;
            }

            const { orders, products, users } = await ensureStoreLoaded();
            state.orders = orders;
            state.products = products;
            state.users = users;
            renderOrders();
        } catch (error) {
            if (els.errorStateMsg) {
                els.errorStateMsg.textContent =
                    `Could not load orders (${error.message}). Existing saved data was preserved. Verify the local server and stored JSON, then retry.`;
            }
            setViewState("error");
        }
    }

    els.retryBtn?.addEventListener("click", loadAndRender);
    els.alertDismiss?.addEventListener("click", hideBanner);
    els.searchInput?.addEventListener("input", renderOrders);
    els.statusFilter?.addEventListener("change", renderOrders);
    els.emptyClearBtn?.addEventListener("click", () => {
        if (els.searchInput) els.searchInput.value = "";
        if (els.statusFilter) els.statusFilter.value = "All";
        renderOrders();
        els.searchInput?.focus();
    });
    els.tableBody.addEventListener("click", handleTableClick);

    els.modalCloseBtn?.addEventListener("click", closeOrderModal);
    els.modalDoneBtn?.addEventListener("click", closeOrderModal);
    els.modal?.addEventListener("cancel", event => {
        event.preventDefault();
        closeOrderModal();
    });
    els.modalConfirmBtn?.addEventListener("click", () => {
        if (state.viewingOrderId !== null) applyDecision(state.viewingOrderId, "confirm", true);
    });
    els.modalRejectBtn?.addEventListener("click", () => {
        if (state.viewingOrderId !== null) applyDecision(state.viewingOrderId, "reject", true);
    });

    loadAndRender();
}

initAdminOrdersPage();
