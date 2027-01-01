import { ORDER_STATUS } from "./config.js";
import {
  getCartForCustomer,
  getCartItemProductId,
  getCartItemQuantity,
  getCustomerName,
  getOrders,
  getProductId,
  getProductImage,
  getProductName,
  getProductPrice,
  getProductStock,
  getProducts,
  getStockField,
  saveConfirmedOrder,
  saveOrderAndClearCustomerCart,
  saveOrders,
} from "./repositories.js";

function createOrderId() {
  const timestamp = Date.now().toString(36).toUpperCase();
  const randomPart = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `ORD-${timestamp}-${randomPart}`;
}

function calculateTotal(items) {
  return Number(items.reduce((total, item) => total + item.lineTotal, 0).toFixed(2));
}

function createError(message, code, details = {}) {
  const error = new Error(message);
  error.code = code;
  Object.assign(error, details);
  return error;
}

function buildCheckout(customerId) {
  const cart = getCartForCustomer(customerId);
  if (cart.length === 0) {
    throw createError("Your cart is empty. Add products before placing an order.", "EMPTY_CART");
  }

  const products = getProducts();
  const productsById = new Map(products.map((product) => [getProductId(product), product]));
  const quantitiesByProduct = new Map();

  // Read product IDs and quantities from the cart. Do not trust cart prices.
  for (const cartItem of cart) {
    const productId = getCartItemProductId(cartItem);
    const quantity = getCartItemQuantity(cartItem);

    if (!productId || !Number.isInteger(quantity) || quantity <= 0) {
      throw createError("Your cart contains an invalid product or quantity. Review your cart.", "INVALID_CART");
    }

    quantitiesByProduct.set(productId, (quantitiesByProduct.get(productId) ?? 0) + quantity);
  }

  const items = [];
  for (const [productId, quantity] of quantitiesByProduct) {
    const product = productsById.get(productId);
    if (!product) {
      throw createError(`Product ID ${productId} is no longer available. Your cart was kept.`, "PRODUCT_NOT_FOUND");
    }

    const unitPrice = getProductPrice(product);
    const availableStock = getProductStock(product);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw createError(`${getProductName(product)} has an invalid price.`, "INVALID_PRICE");
    }
    if (!Number.isFinite(availableStock) || availableStock < 0) {
      throw createError(`${getProductName(product)} has an invalid stock value.`, "INVALID_STOCK");
    }

    items.push({
      productId,
      productName: getProductName(product),
      image: getProductImage(product),
      quantity,
      unitPrice,
      lineTotal: Number((unitPrice * quantity).toFixed(2)),
      availableStock,
    });
  }

  return { items, total: calculateTotal(items) };
}

export function getCheckoutReview(customerId) {
  return buildCheckout(customerId);
}

export function placeOrder({ customer, customerDetails, reviewedPrices = {} }) {
  if (!customer || customer.role !== "customer") {
    throw createError("Only customers can submit orders.", "ACCESS_DENIED");
  }

  const checkout = buildCheckout(customer.id);

  // Pending orders do not reserve stock. They only require stock to be available now.
  const shortage = checkout.items.find((item) => item.quantity > item.availableStock);
  if (shortage) {
    throw createError(
      `${shortage.productName}: requested ${shortage.quantity}, but only ${shortage.availableStock} are available. Your cart was kept.`,
      "INSUFFICIENT_STOCK",
      { productName: shortage.productName },
    );
  }

  // If a price changed since the customer reviewed checkout, refresh and require another submit.
  const changedItems = checkout.items.filter((item) => {
    const previouslyReviewedPrice = reviewedPrices[item.productId];
    return previouslyReviewedPrice === undefined || Number(previouslyReviewedPrice) !== item.unitPrice;
  });

  if (changedItems.length > 0) {
    return { requiresReview: true, checkout, changedItems };
  }

  const fullName = customerDetails?.fullName?.trim() || getCustomerName(customer.id);
  const order = {
    id: createOrderId(),
    customerId: String(customer.id),
    customerName: fullName,
    customerDetails: {
      fullName,
      phone: customerDetails?.phone?.trim() ?? "",
      email: customerDetails?.email?.trim() ?? "",
      street: customerDetails?.street?.trim() ?? "",
      city: customerDetails?.city?.trim() ?? "",
      giftMessage: customerDetails?.giftMessage?.trim() ?? "",
    },
    createdAt: new Date().toISOString(),
    status: ORDER_STATUS.PENDING,
    // Snapshot submitted prices and product names. Later catalogue edits do not change history.
    items: checkout.items.map(({ productId, productName, image, quantity, unitPrice, lineTotal }) => ({
      productId,
      productName,
      image,
      quantity,
      unitPrice,
      lineTotal,
    })),
    total: checkout.total,
  };

  // Save one Pending order and clear only this customer's cart. Stock is unchanged.
  saveOrderAndClearCustomerCart(order);
  return { requiresReview: false, order };
}

function requireAdmin(actor) {
  if (!actor || actor.role !== "admin") {
    throw createError("Only an administrator can confirm or reject an order.", "ACCESS_DENIED");
  }
}

function findOrder(orderId, orders) {
  const order = orders.find((item) => String(item.id) === String(orderId));
  if (!order) throw createError("Order not found.", "ORDER_NOT_FOUND");
  return order;
}

function getPendingOrder(orderId, orders) {
  const order = findOrder(orderId, orders);
  if (order.status !== ORDER_STATUS.PENDING) return { order, isPending: false };
  return { order, isPending: true };
}

export function confirmOrder({ orderId, actor }) {
  requireAdmin(actor);

  const orders = getOrders();
  const { order, isPending } = getPendingOrder(orderId, orders);
  if (!isPending) return { ignored: true, order };

  const products = getProducts();
  const productsById = new Map(products.map((product) => [getProductId(product), product]));
  const requiredQuantities = new Map();

  // Aggregate quantities in case the same product appears in multiple order lines.
  for (const item of order.items) {
    const productId = String(item.productId);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw createError(`Order ${order.id} contains an invalid quantity.`, "INVALID_ORDER");
    }
    requiredQuantities.set(productId, (requiredQuantities.get(productId) ?? 0) + quantity);
  }

  // FIRST PASS: check every line. Do not mutate any stock in this pass.
  for (const [productId, requiredQuantity] of requiredQuantities) {
    const product = productsById.get(productId);
    if (!product) {
      const savedName = order.items.find((item) => String(item.productId) === productId)?.productName ?? productId;
      throw createError(`${savedName} is no longer in inventory. Order ${order.id} remains Pending.`, "INSUFFICIENT_STOCK");
    }

    const availableStock = getProductStock(product);
    if (!Number.isFinite(availableStock) || availableStock < requiredQuantity) {
      throw createError(
        `${getProductName(product)}: order needs ${requiredQuantity}, but only ${Number.isFinite(availableStock) ? availableStock : 0} are available. Order ${order.id} remains Pending and no stock was changed.`,
        "INSUFFICIENT_STOCK",
        { productName: getProductName(product) },
      );
    }
  }

  // SECOND PASS: all products passed validation, so prepare the complete new inventory.
  const updatedProducts = products.map((product) => {
    const productId = getProductId(product);
    const quantityToDeduct = requiredQuantities.get(productId) ?? 0;
    if (quantityToDeduct === 0) return product;

    const stockField = getStockField(product);
    return { ...product, [stockField]: getProductStock(product) - quantityToDeduct };
  });

  const updatedOrder = {
    ...order,
    status: ORDER_STATUS.CONFIRMED,
    decidedAt: new Date().toISOString(),
  };
  const updatedOrders = orders.map((currentOrder) =>
    currentOrder.id === order.id ? updatedOrder : currentOrder,
  );

  // Persist stock and Confirmed status together, with rollback on a localStorage write failure.
  saveConfirmedOrder({ products: updatedProducts, orders: updatedOrders });
  return { ignored: false, order: updatedOrder };
}

export function rejectOrder({ orderId, actor }) {
  requireAdmin(actor);

  const orders = getOrders();
  const { order, isPending } = getPendingOrder(orderId, orders);
  if (!isPending) return { ignored: true, order };

  const updatedOrder = {
    ...order,
    status: ORDER_STATUS.REJECTED,
    decidedAt: new Date().toISOString(),
  };

  saveOrders(orders.map((currentOrder) => currentOrder.id === order.id ? updatedOrder : currentOrder));
  // Rejection never changes stock.
  return { ignored: false, order: updatedOrder };
}

export function getOrdersForCustomer(customerId) {
  return getOrders()
    .filter((order) => String(order.customerId) === String(customerId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function getAllOrdersNewestFirst() {
  return getOrders().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
