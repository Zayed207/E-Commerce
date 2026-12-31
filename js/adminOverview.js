import {
    initializeData,
    getProducts,
    getCategories,
    getOrders,
    getUsers,
    getCurrentUser
} from "./dataManager.js";
import { toPiastres } from "./products.js";
import { sortOrdersNewestFirst, formatPiastresEGP } from "./orders.js";

// =========================================
// Pure Metric Helpers (Testable)
// =========================================

function normalizeStatus(status) {
    const raw = String(status ?? "").trim().toLowerCase();
    if (raw === "confirmed") return "Confirmed";
    if (raw === "rejected") return "Rejected";
    return "Pending";
}

function getOrderTotalPiastres(order) {
    if (order?.total !== undefined && order?.total !== null && String(order.total).trim() !== "") {
        const parsed = toPiastres(order.total);
        if (parsed !== null) return parsed;
        const num = Number(order.total);
        if (Number.isFinite(num)) return Math.round(num * 100);
    }

    const lines = Array.isArray(order?.lines)
        ? order.lines
        : Array.isArray(order?.items)
          ? order.items
          : [];

    return lines.reduce((sum, line) => {
        const price = line?.unitPrice ?? line?.price ?? 0;
        const qty = Number(line?.quantity ?? line?.qty ?? 0);
        const unitPiastres = toPiastres(price) ?? Math.round((Number(price) || 0) * 100);
        return Number.isFinite(qty) && qty > 0 ? sum + unitPiastres * Math.floor(qty) : sum;
    }, 0);
}

function getDayKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function computeDashboardMetrics({
    products = [],
    categories = [],
    orders = [],
    users = [],
    now = new Date()
} = {}) {
    const customers = users.filter(
        user => String(user?.role ?? "").trim().toLowerCase() === "customer"
    );

    let confirmed = 0;
    let pending = 0;
    let rejected = 0;

    // Build last 7 days revenue buckets (oldest -> today)
    const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const buckets = [];
    const bucketMap = new Map();

    for (let i = 6; i >= 0; i -= 1) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = getDayKey(day);
        const bucket = { key, label: dayLabels[day.getDay()], piastres: 0 };
        buckets.push(bucket);
        bucketMap.set(key, bucket);
    }

    let weeklyRevenuePiastres = 0;

    orders.forEach(order => {
        const status = normalizeStatus(order.status);
        if (status === "Confirmed") {
            confirmed += 1;
            const rawDate = order?.createdAt ?? order?.date ?? order?.timestamp ?? "";
            const parsedDate = new Date(rawDate);
            if (!Number.isNaN(parsedDate.getTime())) {
                const bucket = bucketMap.get(getDayKey(parsedDate));
                if (bucket) {
                    const total = getOrderTotalPiastres(order);
                    bucket.piastres += total;
                    weeklyRevenuePiastres += total;
                }
            }
        } else if (status === "Rejected") {
            rejected += 1;
        } else {
            pending += 1;
        }
    });

    const outOfStockCount = products.filter(p => (Number(p.stockQuantity) || 0) <= 0).length;
    const lowStockCount = products.filter(p => (Number(p.stockQuantity) || 0) <= 5).length;

    const totalOrders = orders.length;
    const pct = count => (totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0);

    return {
        totalProducts: products.length,
        totalCategories: categories.length,
        totalCustomers: customers.length,
        totalOrders,
        pendingOrders: pending,
        confirmedOrders: confirmed,
        rejectedOrders: rejected,
        confirmedPct: pct(confirmed),
        pendingPct: pct(pending),
        rejectedPct: pct(rejected),
        lowStockCount,
        outOfStockCount,
        weeklyRevenuePiastres,
        weeklyBuckets: buckets,
        recentOrders: sortOrdersNewestFirst(orders).slice(0, 5)
    };
}

function getCustomerName(order, users = []) {
    const customerId = order?.customerId ?? order?.userId ?? null;
    const matched =
        customerId !== null ? users.find(u => String(u.id) === String(customerId)) : null;

    return (
        matched?.displayName ||
        matched?.name ||
        order?.customerName ||
        order?.customer ||
        (customerId !== null ? `Customer #${customerId}` : "Unknown Customer")
    );
}

function getStatusBadgeClass(status) {
    if (status === "Confirmed") return "bg-success-container text-on-success-container";
    if (status === "Rejected") return "bg-error-container text-on-error-container";
    return "bg-warning-container text-on-warning-container";
}

function isAdminAuthorized() {
    const currentUser = getCurrentUser();
    if (currentUser && typeof currentUser.role === "string" && currentUser.role.toLowerCase() !== "admin") {
        return false;
    }
    return true;
}

// =========================================
// Safe Initialization
// =========================================

async function ensureOverviewDataLoaded() {
    const needsSeed =
        localStorage.getItem("bloomify_products") === null ||
        localStorage.getItem("bloomify_categories") === null ||
        localStorage.getItem("bloomify_orders") === null;

    if (needsSeed) {
        try {
            await initializeData();
        } catch (error) {
            if (localStorage.getItem("bloomify_orders") === null) {
                localStorage.setItem("bloomify_orders", JSON.stringify([]));
            }
            const stillMissing =
                localStorage.getItem("bloomify_products") === null ||
                localStorage.getItem("bloomify_categories") === null;
            if (stillMissing) {
                throw error;
            }
            console.warn("Overview loaded; non-catalog initialization reported:", error);
        }
    }

    const products = getProducts();
    const categories = getCategories();
    const orders = getOrders();

    let users = [];
    try {
        users = getUsers();
    } catch {
        users = [];
    }

    return { products, categories, orders, users };
}

// =========================================
// Dashboard Overview Controller
// =========================================

function initOverviewPage() {
    const recentBody = document.getElementById("ov-recent-orders-body");
    if (!recentBody) {
        return; // Imported as a module elsewhere.
    }

    const els = {
        content: document.getElementById("ov-content"),
        loadingState: document.getElementById("ov-loading"),
        errorState: document.getElementById("ov-load-error"),
        errorStateMsg: document.getElementById("ov-load-error-msg"),
        retryBtn: document.getElementById("ov-retry-btn"),
        adminName: document.getElementById("ov-admin-name"),
        adminRole: document.getElementById("ov-admin-role"),
        pendingChipText: document.getElementById("ov-pending-chip-text"),
        totalProducts: document.getElementById("ov-total-products"),
        totalCategories: document.getElementById("ov-total-categories"),
        totalCustomers: document.getElementById("ov-total-customers"),
        totalOrders: document.getElementById("ov-total-orders"),
        pendingOrders: document.getElementById("ov-pending-orders"),
        lowStock: document.getElementById("ov-low-stock"),
        lowStockHint: document.getElementById("ov-low-stock-hint"),
        weeklyRevenueTotal: document.getElementById("ov-weekly-revenue-total"),
        weeklyChart: document.getElementById("ov-weekly-chart"),
        confirmedLabel: document.getElementById("ov-confirmed-label"),
        confirmedBar: document.getElementById("ov-confirmed-bar"),
        pendingLabel: document.getElementById("ov-pending-label"),
        pendingBar: document.getElementById("ov-pending-bar"),
        rejectedLabel: document.getElementById("ov-rejected-label"),
        rejectedBar: document.getElementById("ov-rejected-bar"),
        recentBody
    };

    function setViewState(view) {
        if (els.loadingState) els.loadingState.hidden = view !== "loading";
        if (els.errorState) els.errorState.hidden = view !== "error";
        if (els.content) els.content.hidden = view !== "content";
    }

    function renderAdminIdentity() {
        const user = getCurrentUser();
        if (els.adminName) {
            els.adminName.textContent = user?.displayName || user?.name || user?.email || "Administrator";
        }
        if (els.adminRole) {
            els.adminRole.textContent = "Store Administrator";
        }
    }

    function renderWeeklyChart(metrics) {
        if (els.weeklyRevenueTotal) {
            els.weeklyRevenueTotal.textContent = `${formatPiastresEGP(metrics.weeklyRevenuePiastres)} (last 7 days)`;
        }
        if (!els.weeklyChart) return;
        els.weeklyChart.innerHTML = "";

        const maxPiastres = metrics.weeklyBuckets.reduce(
            (max, bucket) => (bucket.piastres > max ? bucket.piastres : max),
            0
        );

        const barColors = [
            "bg-sage-mist",
            "bg-sage-mist",
            "bg-pastel-pink",
            "bg-sage-mist",
            "bg-primary-container",
            "bg-primary",
            "bg-pastel-pink"
        ];

        metrics.weeklyBuckets.forEach((bucket, index) => {
            const col = document.createElement("div");
            col.className = "flex flex-col items-center gap-1 h-full justify-end";
            col.title = `${bucket.label}: ${formatPiastresEGP(bucket.piastres)}`;

            const bar = document.createElement("div");
            const heightPct =
                maxPiastres > 0 && bucket.piastres > 0
                    ? Math.max(8, Math.round((bucket.piastres / maxPiastres) * 100))
                    : 4;
            const colorClass = bucket.piastres > 0 ? barColors[index % barColors.length] : "bg-surface-container";
            bar.className = `w-full max-w-[36px] rounded-t-md ${colorClass} transition-all duration-state-change`;
            bar.style.height = `${heightPct}%`;

            const label = document.createElement("span");
            label.className = "font-label text-label-sm text-on-surface-variant";
            label.textContent = bucket.label;

            col.append(bar, label);
            els.weeklyChart.appendChild(col);
        });
    }

    function renderStatusBars(metrics) {
        if (els.confirmedLabel) {
            els.confirmedLabel.textContent = `${metrics.confirmedOrders} (${metrics.confirmedPct}%)`;
        }
        if (els.confirmedBar) {
            els.confirmedBar.style.width = `${metrics.confirmedPct}%`;
        }
        if (els.pendingLabel) {
            els.pendingLabel.textContent = `${metrics.pendingOrders} (${metrics.pendingPct}%)`;
        }
        if (els.pendingBar) {
            els.pendingBar.style.width = `${metrics.pendingPct}%`;
        }
        if (els.rejectedLabel) {
            els.rejectedLabel.textContent = `${metrics.rejectedOrders} (${metrics.rejectedPct}%)`;
        }
        if (els.rejectedBar) {
            els.rejectedBar.style.width = `${metrics.rejectedPct}%`;
        }
    }

    function renderRecentOrders(metrics, users) {
        els.recentBody.innerHTML = "";

        if (metrics.recentOrders.length === 0) {
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 4;
            td.className = "px-gutter-md py-6 text-center font-body text-body-md text-on-surface-variant";
            td.textContent = "No orders placed yet. New customer orders will appear here.";
            tr.appendChild(td);
            els.recentBody.appendChild(tr);
            return;
        }

        const fragment = document.createDocumentFragment();
        metrics.recentOrders.forEach(order => {
            const status = normalizeStatus(order.status);
            const tr = document.createElement("tr");
            tr.className = "hover:bg-surface-container-low/50";

            const idTd = document.createElement("td");
            idTd.className = "px-gutter-md py-3.5 font-mono text-mono-md tabular-nums";
            idTd.textContent = `#${order.id}`;

            const customerTd = document.createElement("td");
            customerTd.className = "px-gutter-md py-3.5 font-body text-body-md";
            customerTd.textContent = getCustomerName(order, users);

            const totalTd = document.createElement("td");
            totalTd.className = "px-gutter-md py-3.5 font-title text-title-md text-primary tabular-nums whitespace-nowrap";
            totalTd.textContent = formatPiastresEGP(getOrderTotalPiastres(order));

            const statusTd = document.createElement("td");
            statusTd.className = "px-gutter-md py-3.5";
            const badge = document.createElement("span");
            badge.className = `px-2.5 py-1 rounded-full font-label text-label-sm ${getStatusBadgeClass(status)}`;
            badge.textContent = status;
            statusTd.appendChild(badge);

            tr.append(idTd, customerTd, totalTd, statusTd);
            fragment.appendChild(tr);
        });

        els.recentBody.appendChild(fragment);
    }

    async function loadAndRender() {
        setViewState("loading");
        renderAdminIdentity();

        try {
            if (!isAdminAuthorized()) {
                if (els.errorStateMsg) {
                    els.errorStateMsg.textContent =
                        "Access denied. Only an administrator can view the admin overview.";
                }
                setViewState("error");
                return;
            }

            const { products, categories, orders, users } = await ensureOverviewDataLoaded();
            const metrics = computeDashboardMetrics({ products, categories, orders, users });

            if (els.pendingChipText) {
                els.pendingChipText.textContent = `${metrics.pendingOrders} Pending ${metrics.pendingOrders === 1 ? "Order" : "Orders"}`;
            }
            if (els.totalProducts) els.totalProducts.textContent = String(metrics.totalProducts);
            if (els.totalCategories) els.totalCategories.textContent = String(metrics.totalCategories);
            if (els.totalCustomers) els.totalCustomers.textContent = String(metrics.totalCustomers);
            if (els.totalOrders) els.totalOrders.textContent = String(metrics.totalOrders);
            if (els.pendingOrders) els.pendingOrders.textContent = String(metrics.pendingOrders);
            if (els.lowStock) els.lowStock.textContent = String(metrics.lowStockCount);
            if (els.lowStockHint) {
                els.lowStockHint.textContent = `${metrics.outOfStockCount} out of stock`;
            }

            renderWeeklyChart(metrics);
            renderStatusBars(metrics);
            renderRecentOrders(metrics, users);
            setViewState("content");
        } catch (error) {
            if (els.errorStateMsg) {
                els.errorStateMsg.textContent =
                    `Could not load store overview (${error.message}). Existing saved data was preserved. Verify the local server and stored JSON, then retry.`;
            }
            setViewState("error");
        }
    }

    els.retryBtn?.addEventListener("click", loadAndRender);
    loadAndRender();
}

initOverviewPage();
