import { DEMO_USERS, ORDER_STATUS, STORAGE_KEYS } from "./config.js";

const PRODUCTS_JSON_URL = new URL("../../data/products.json", import.meta.url);
const CARTS_KEY = STORAGE_KEYS.carts;
const LEGACY_CART_KEY = STORAGE_KEYS.legacyCart;
const LEGACY_CART_OWNER_KEY = "bloomify_cart_owner_id";

function readJSON(key, fallback) {
  try {
    const rawValue = localStorage.getItem(key);
    return rawValue === null ? fallback : JSON.parse(rawValue);
  } catch (error) {
    console.error(`Invalid JSON stored under "${key}".`, error);
    throw new Error(`The saved data for "${key}" is invalid.`);
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Could not save "${key}".`, error);
    throw new Error(
      "Could not save changes in this browser. Check available storage and try again.",
    );
  }
}

function writeTransaction(entries) {
  const previousValues = entries.map(({ key }) => ({
    key,
    value: localStorage.getItem(key),
  }));

  try {
    for (const { key, value } of entries) {
      writeJSON(key, value);
    }
  } catch (error) {
    for (const previous of previousValues) {
      try {
        if (previous.value === null) localStorage.removeItem(previous.key);
        else localStorage.setItem(previous.key, previous.value);
      } catch (rollbackError) {
        console.error(`Could not roll back "${previous.key}".`, rollbackError);
      }
    }
    throw error;
  }
}

function getProductArray(value, sourceName) {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.products)) return value.products;
  if (value && Array.isArray(value.items)) return value.items;
  throw new Error(`${sourceName} must contain an array of products.`);
}

function getCartsMap() {
  const carts = readJSON(CARTS_KEY, {});
  if (!carts || Array.isArray(carts) || typeof carts !== "object") {
    throw new Error(`"${CARTS_KEY}" must be an object keyed by customer ID.`);
  }
  return carts;
}

function getCartItems(value) {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.items)) return value.items;
  return [];
}

function getCartStorageUpdate(customerId, items) {
  const cartsValue = readJSON(CARTS_KEY, null);

  if (cartsValue !== null) {
    const carts = getCartsMap();
    return { key: CARTS_KEY, value: { ...carts, [customerId]: items } };
  }

  const legacyCart = readJSON(LEGACY_CART_KEY, null);
  if (
    legacyCart &&
    !Array.isArray(legacyCart) &&
    typeof legacyCart === "object"
  ) {
    return {
      key: LEGACY_CART_KEY,
      value: { ...legacyCart, [customerId]: items },
    };
  }

  const ownerId = localStorage.getItem(LEGACY_CART_OWNER_KEY);
  if (Array.isArray(legacyCart) && ownerId === String(customerId)) {
    return { key: LEGACY_CART_KEY, value: items };
  }

  if (Array.isArray(legacyCart) && ownerId === null) {
    return { key: LEGACY_CART_KEY, value: items };
  }

  // Create the customer-specific cart map for a new or empty cart.
  return { key: CARTS_KEY, value: { [customerId]: items } };
}

export function getOrders() {
  const orders = readJSON(STORAGE_KEYS.orders, []);
  if (!Array.isArray(orders)) {
    throw new Error(
      `localStorage["${STORAGE_KEYS.orders}"] must contain an array.`,
    );
  }
  return orders;
}

export function saveOrders(orders) {
  if (!Array.isArray(orders)) throw new Error("Orders must be an array.");
  writeJSON(STORAGE_KEYS.orders, orders);
}

export function saveOrderAndClearCustomerCart(order) {
  const orders = getOrders();
  const cartUpdate = getCartStorageUpdate(String(order.customerId), []);

  writeTransaction([
    { key: STORAGE_KEYS.orders, value: [order, ...orders] },
    cartUpdate,
  ]);
}

export function saveConfirmedOrder({ products, orders }) {
  const orderIds = new Set(orders.map((order) => order.id));
  const currentOrders = getOrders();

  if (orderIds.size !== orders.length) {
    throw new Error("Order data contains duplicate IDs.");
  }

  const updatedOrders = currentOrders.map((currentOrder) => {
    const updatedOrder = orders.find((order) => order.id === currentOrder.id);
    return updatedOrder ?? currentOrder;
  });

  const previousProducts = readJSON(STORAGE_KEYS.products, null);
  let productsValue = products;
  if (previousProducts && Array.isArray(previousProducts.products)) {
    productsValue = { ...previousProducts, products };
  } else if (previousProducts && Array.isArray(previousProducts.items)) {
    productsValue = { ...previousProducts, items: products };
  }

  writeTransaction([
    { key: STORAGE_KEYS.products, value: productsValue },
    { key: STORAGE_KEYS.orders, value: updatedOrders },
  ]);
}

// -------------------------
// Current demo identity
// -------------------------

export function getStoredCurrentUserId() {
  const possibleKeys = [
    STORAGE_KEYS.currentUser,
    "currentUser",
    "demoUser",
    "demo-user",
  ];

  for (const key of possibleKeys) {
    const rawValue = localStorage.getItem(key);
    if (!rawValue) continue;
    try {
      const parsed = JSON.parse(rawValue);
      if (typeof parsed === "string") return parsed;
      if (parsed && typeof parsed === "object") {
        return parsed.id ?? parsed.userId ?? parsed.username ?? null;
      }
    } catch {
      return rawValue;
    }
  }
  return null;
}

export function getCurrentUser() {
  const selectedUserId = document.querySelector("#demo-user")?.value;
  const userId = String(selectedUserId || getStoredCurrentUserId() || "nour")
    .trim()
    .toLowerCase();
  const knownUser = DEMO_USERS[userId];

  if (knownUser) return { ...knownUser };
  return {
    id: userId,
    name: userId,
    role: userId === "admin" ? "admin" : "customer",
  };
}

export function getCustomerName(customerId) {
  return DEMO_USERS[String(customerId)]?.name ?? String(customerId);
}

export { ORDER_STATUS };
