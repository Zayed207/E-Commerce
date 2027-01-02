import { CURRENCY } from "./config.js";
import { getCurrentUser } from "./repositories.js";
import { getCheckoutReview, placeOrder } from "./order-service.js";

const formatMoney = (amount) => `${CURRENCY} ${Number(amount).toFixed(2)}`;

function showFeedback(element, message, isError = true) {
  element.textContent = message;
  element.hidden = false;
  element.dataset.kind = isError ? "error" : "success";
}

function hideFeedback(element) {
  element.textContent = "";
  element.hidden = true;
  delete element.dataset.kind;
}

function getFormDetails(form) {
  const values = new FormData(form);
  return {
    fullName: values.get("fullName"),
    phone: values.get("phone"),
    email: values.get("email"),
    street: values.get("street"),
    city: values.get("city"),
    giftMessage: values.get("giftMessage"),
  };
}

function createReviewedPriceMap(items) {
  return Object.fromEntries(
    items.map((item) => [item.productId, item.unitPrice]),
  );
}

function renderItems(container, template, items) {
  container.replaceChildren();
  for (const item of items) {
    const fragment = template.content.cloneNode(true);
    const image = fragment.querySelector("[data-product-image]");
    const name = fragment.querySelector("[data-product-name]");
    const quantity = fragment.querySelector("[data-product-quantity]");
    const subtotal = fragment.querySelector("[data-product-subtotal]");

    image.src = item.image || "";
    image.alt = item.productName;
    image.hidden = !item.image;
    name.textContent = item.productName;
    quantity.textContent = `${item.quantity} × ${formatMoney(item.unitPrice)}`;
    subtotal.textContent = formatMoney(item.lineTotal);
    container.append(fragment);
  }
}

export function initCheckoutPage() {
  const user = getCurrentUser();
  const denied = document.querySelector("#checkout-access-denied");
  const content = document.querySelector("#checkout-content");

  if (user.role !== "customer") {
    denied.hidden = false;
    content.hidden = true;
    return;
  }

  const form = document.querySelector("#checkout-form");
  const itemsContainer = document.querySelector("#checkout-items");
  const itemTemplate = document.querySelector("#checkout-item-template");
  const emptyMessage = document.querySelector("#checkout-empty");
  const totalElement = document.querySelector("#checkout-total");
  const feedback = document.querySelector("#checkout-feedback");
  const submitButton = document.querySelector("#place-order-button");
  const confirmation = document.querySelector("#order-confirmation");
  let reviewedPrices = {};

  function renderReview(review) {
    renderItems(itemsContainer, itemTemplate, review.items);
    totalElement.textContent = formatMoney(review.total);
    submitButton.textContent = `Place Order · ${formatMoney(review.total)}`;
    submitButton.disabled = review.items.length === 0;
    emptyMessage.hidden = review.items.length !== 0;
    reviewedPrices = createReviewedPriceMap(review.items);
  }

  try {
    const review = getCheckoutReview(user.id);
    renderReview(review);
  } catch (error) {
    renderItems(itemsContainer, itemTemplate, []);
    emptyMessage.hidden = false;
    submitButton.disabled = true;
    showFeedback(feedback, error.message);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    hideFeedback(feedback);

    try {
      const result = placeOrder({
        customer: user,
        customerDetails: getFormDetails(form),
        reviewedPrices,
      });

      if (result.requiresReview) {
        renderReview(result.checkout);
        const changedNames = result.changedItems
          .map((item) => item.productName)
          .join(", ");
        showFeedback(
          feedback,
          `Prices changed for: ${changedNames}. The total has been refreshed. Review the new prices and submit again.`,
        );
        return;
      }

      document.querySelector("#checkout-content").hidden = true;
      confirmation.hidden = false;
      document.querySelector("#confirmation-order-id").textContent =
        result.order.id;
      document.querySelector("#confirmation-order-total").textContent =
        formatMoney(result.order.total);
    } catch (error) {
      showFeedback(feedback, error.message);
    }
  });
}
