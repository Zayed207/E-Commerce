import { STORAGE_KEYS } from "./config.js";
import { initCheckoutPage } from "./checkout-page.js";
import { initHistoryPage } from "./history-page.js";
import { initAdminOrdersPage } from "./admin-orders-page.js";
import { getStoredCurrentUserId, initializeProducts } from "./repositories.js";

function initDemoUserSwitcher() {
  const select = document.querySelector("#demo-user");
  if (!select) return;

  const storedUserId = getStoredCurrentUserId();
  const validStoredOption = [...select.options].some((option) => option.value === storedUserId);

  if (validStoredOption) {
    select.value = storedUserId;
  } else {
    localStorage.setItem(STORAGE_KEYS.currentUser, select.value || "nour");
  }

  select.addEventListener("change", () => {
    localStorage.setItem(STORAGE_KEYS.currentUser, select.value);
    window.location.reload();
  });
}

async function initializePage() {
  initDemoUserSwitcher();

  const page = document.body.dataset.page;
  const isOrdersPage = ["checkout", "history", "admin-orders"].includes(page);

  try {
    if (isOrdersPage) await initializeProducts();

    switch (page) {
      case "checkout":
        initCheckoutPage();
        break;
      case "history":
        initHistoryPage();
        break;
      case "admin-orders":
        initAdminOrdersPage();
        break;
      default:
        break;
    }
  } catch (error) {
    console.error("Orders page initialization failed:", error);
    showInitializationError(error.message);
  }
}

function showInitializationError(message) {
  let feedback = document.querySelector("#orders-initialization-error");
  if (!feedback) {
    feedback = document.createElement("p");
    feedback.id = "orders-initialization-error";
    feedback.setAttribute("role", "alert");
    feedback.style.margin = "1rem";
    feedback.style.padding = "0.75rem";
    feedback.style.border = "1px solid currentColor";
    (document.querySelector("main") || document.body).prepend(feedback);
  }
  feedback.textContent = message;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => void initializePage(), { once: true });
} else {
  void initializePage();
}
