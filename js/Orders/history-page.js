import { CURRENCY } from "./config.js";
import { getCurrentUser } from "./repositories.js";
import { getOrdersForCustomer } from "./order-service.js";

const formatMoney = (amount) => `${CURRENCY} ${Number(amount).toFixed(2)}`;
const formatDate = (value) => new Date(value).toLocaleString();

function renderOrderDetails(container, totalElement, order) {
  container.replaceChildren();
  for (const item of order.items) {
    const line = document.createElement("p");
    line.textContent = `${item.productName} — ${item.quantity} × ${formatMoney(item.unitPrice)} = ${formatMoney(item.lineTotal)}`;
    container.append(line);
  }
  totalElement.textContent = formatMoney(order.total);
}

export function initHistoryPage() {
  const user = getCurrentUser();
  const denied = document.querySelector("#history-access-denied");
  const content = document.querySelector("#history-content");

  if (user.role !== "customer") {
    denied.hidden = false;
    content.hidden = true;
    return;
  }

  const tbody = document.querySelector("#order-history-rows");
  const template = document.querySelector("#history-order-template");
  const emptyState = document.querySelector("#history-empty-state");
  const orders = getOrdersForCustomer(user.id);

  tbody.replaceChildren();
  emptyState.hidden = orders.length > 0;

  for (const order of orders) {
    const fragment = template.content.cloneNode(true);
    const mainRow = fragment.querySelector("[data-order-row]");
    const detailsRow = fragment.querySelector("[data-order-details-row]");
    const detailsButton = fragment.querySelector("[data-view-order]");

    mainRow.querySelector("[data-order-id]").textContent = order.id;
    mainRow.querySelector("[data-order-date]").textContent = formatDate(order.createdAt);
    mainRow.querySelector("[data-order-products]").textContent = order.items
      .map((item) => `${item.productName} × ${item.quantity}`)
      .join(", ");
    mainRow.querySelector("[data-order-total]").textContent = formatMoney(order.total);
    mainRow.querySelector("[data-order-status]").textContent = order.status;

    renderOrderDetails(
      detailsRow.querySelector("[data-order-detail-items]"),
      detailsRow.querySelector("[data-order-detail-total]"),
      order,
    );

    detailsButton.addEventListener("click", () => {
      detailsRow.hidden = !detailsRow.hidden;
      detailsButton.textContent = detailsRow.hidden ? "View Order Details" : "Hide Order Details";
    });

    tbody.append(fragment);
  }
}
