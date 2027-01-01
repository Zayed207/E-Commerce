import { CURRENCY, ORDER_STATUS } from "./config.js";
import { getCurrentUser } from "./repositories.js";
import { confirmOrder, getAllOrdersNewestFirst, rejectOrder } from "./order-service.js";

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

function getOrCreateFeedback() {
  let feedback = document.querySelector("#admin-orders-feedback");
  if (feedback) return feedback;

  feedback = document.createElement("p");
  feedback.id = "admin-orders-feedback";
  feedback.setAttribute("role", "status");
  feedback.hidden = true;
  document.querySelector("#admin-orders-table-card").before(feedback);
  return feedback;
}

export function initAdminOrdersPage() {
  const user = getCurrentUser();
  const denied = document.querySelector("#admin-access-denied");
  const content = document.querySelector("#admin-orders-content");

  if (user.role !== "admin") {
    denied.hidden = false;
    content.hidden = true;
    return;
  }

  const tbody = document.querySelector("#admin-order-rows");
  const template = document.querySelector("#admin-order-template");
  const emptyState = document.querySelector("#admin-orders-empty");
  const pendingCount = document.querySelector("#pending-orders-count");
  const feedback = getOrCreateFeedback();

  function showFeedback(message, isError = true) {
    feedback.textContent = message;
    feedback.hidden = false;
    feedback.dataset.kind = isError ? "error" : "success";
  }

  function render() {
    const orders = getAllOrdersNewestFirst();
    tbody.replaceChildren();
    emptyState.hidden = orders.length > 0;
    pendingCount.textContent = String(orders.filter((order) => order.status === ORDER_STATUS.PENDING).length);

    for (const order of orders) {
      const fragment = template.content.cloneNode(true);
      const mainRow = fragment.querySelector("[data-order-row]");
      const detailsRow = fragment.querySelector("[data-order-details-row]");

      mainRow.querySelector("[data-order-id]").textContent = order.id;
      mainRow.querySelector("[data-order-customer]").textContent = order.customerName || order.customerId;
      mainRow.querySelector("[data-order-date]").textContent = formatDate(order.createdAt);
      mainRow.querySelector("[data-order-total]").textContent = formatMoney(order.total);
      mainRow.querySelector("[data-order-status]").textContent = order.status;

      const decisions = mainRow.querySelector("[data-order-decisions]");
      decisions.hidden = order.status !== ORDER_STATUS.PENDING;

      renderOrderDetails(
        detailsRow.querySelector("[data-order-detail-items]"),
        detailsRow.querySelector("[data-order-detail-total]"),
        order,
      );
      detailsRow.querySelector("[data-order-detail-heading]").textContent = `Order ${order.id}`;

      mainRow.querySelector("[data-order-details]").addEventListener("click", () => {
        detailsRow.hidden = !detailsRow.hidden;
      });

      mainRow.querySelector("[data-confirm-order]").addEventListener("click", () => {
        try {
          const result = confirmOrder({ orderId: order.id, actor: user });
          showFeedback(
            result.ignored
              ? `No action taken. Order ${order.id} is already ${result.order.status}.`
              : `Order ${order.id} confirmed. Inventory was deducted.`,
            false,
          );
          render();
        } catch (error) {
          showFeedback(error.message);
          render();
        }
      });

      mainRow.querySelector("[data-reject-order]").addEventListener("click", () => {
        try {
          const result = rejectOrder({ orderId: order.id, actor: user });
          showFeedback(
            result.ignored
              ? `No action taken. Order ${order.id} is already ${result.order.status}.`
              : `Order ${order.id} rejected. Inventory was not changed.`,
            false,
          );
          render();
        } catch (error) {
          showFeedback(error.message);
          render();
        }
      });

      tbody.append(fragment);
    }
  }

  render();
}
