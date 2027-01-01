import {
    initializeData,
    getProducts,
    getCart,
    saveCart
} from "./dataManager.js";

async function initCart() {
    try {
        await initializeData();

        renderCart();

    } catch (error) {
        console.error("Cart initialization failed:", error);
    }
}

initCart();

function addToCart(productId) {
    const products = getProducts();
    const cart = getCart();

    const product = products.find(
        product => product.id === productId
    );

    if (!product) {
        console.error("Product not found");
        return;
    }

    const cartItem = cart.find(
        item => item.productId === productId
    );
if (cartItem) {
    if (cartItem.quantity >= product.stockQuantity) {
        console.log("Maximum available stock reached");
        return;
    }

    cartItem.quantity++;
}
     else {
        cart.push({
            productId: product.id,
            name: product.name,
            image: product.image,
            price: product.price,
            quantity: 1
        });
    }

    saveCart(cart);

    console.log("Product added successfully:", cart);
}

  // render the cart items in the HTML
function renderCart() {
    const cart = getCart();
    const products = getProducts();
     updateCartBadge();

    const cartItems = document.getElementById("cart-items");

cartItems.innerHTML = "";
if (cart.length === 0) {
    cartItems.innerHTML = `
        <div class="flex flex-col items-center justify-center text-center py-12">
            <h3 class="text-xl font-semibold text-on-surface">
                Your Cart is Empty
            </h3>

            <p class="text-on-surface-variant mt-2">
                Looks like you haven't added anything to your cart yet.
            </p>
        </div>
    `;

    document.getElementById("cart-subtotal").textContent = "EGP 0";
    document.getElementById("cart-total").textContent = "EGP 0";

    return;
}

cart.forEach(item => {
    const product = products.find(
        product => product.id === item.productId
    );

    if (!product) return;

    cartItems.innerHTML += `
     <article class="flex flex-col sm:flex-row gap-4 p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/60 shadow-sm">
            <img 
                src="../../${product.image}" 
                alt="${product.name}"
               class="w-full sm:w-32 h-40 sm:h-32 object-cover rounded-lg"

           <div class="flex flex-1 flex-col justify-between gap-4">
           <div>
    <h3 class="font-title text-title-md text-on-surface">
        ${product.name}
    </h3>

    <p class="text-on-surface-variant mt-2">
        EGP ${product.price.toLocaleString("en-EG")}
    </p>
</div>
      
<div class="flex flex-wrap items-center gap-4 mt-2">

    <div class="flex items-center gap-3">

        <button
            type="button"
            class="w-9 h-9 rounded-full border border-outline-variant flex items-center justify-center hover:bg-surface-container"
            data-action="decrease"
            data-id="${product.id}"
        >
            −
        </button>

        <span class="font-semibold min-w-4 text-center">
            ${item.quantity}
        </span>

        <button
            type="button"
            class="w-9 h-9 rounded-full border border-outline-variant flex items-center justify-center hover:bg-surface-container"
            data-action="increase"
            data-id="${product.id}"
        >
            +
        </button>

    </div>

    <button
        type="button"
        class="text-error text-sm font-medium hover:underline"
        data-action="remove"
        data-id="${product.id}"
    >
        Remove
    </button>

</div>


            </div>
        </article>
    `;
});


const subtotal = cart.reduce((total, item) => {
    const product = products.find(
        product => product.id === item.productId
    );

    return product
        ? total + product.price * item.quantity
        : total;
}, 0);

document.getElementById("cart-subtotal").textContent =
    `EGP ${subtotal.toLocaleString("en-EG")}`;

document.getElementById("cart-total").textContent =
    `EGP ${subtotal.toLocaleString("en-EG")}`;
}
 
document.getElementById("cart-items").addEventListener("click", function (event) {
    const button = event.target.closest("button");

    if (!button) return;

    const action = button.dataset.action;
    const productId = Number(button.dataset.id);
    if (action === "increase") {
    const cart = getCart();

    const cartItem = cart.find(
        item => item.productId === productId
    );

   if (action === "increase") {
    const cart = getCart();
    const products = getProducts();

    const cartItem = cart.find(
        item => item.productId === productId
    );

    const product = products.find(
        item => item.id === productId
    );

    if (!cartItem || !product) return;

    if (cartItem.quantity >= product.stockQuantity) {
        console.log("Maximum available stock reached");
        return;
    }

    cartItem.quantity++;

    saveCart(cart);
    renderCart();
}
}
if (action === "decrease") {
    const cart = getCart();

    const cartItem = cart.find(
        item => item.productId === productId
    );

    if (!cartItem) return;

    if (cartItem.quantity > 1) {
        cartItem.quantity--;
    } else {
        return;
    }

    saveCart(cart);
    renderCart();
}
if (action === "remove") {
    const cart = getCart();

    const updatedCart = cart.filter(
        item => item.productId !== productId
    );

    saveCart(updatedCart);
    renderCart();
}


},
 
);
  function updateCartBadge() {
    const cart = getCart();

    const totalQuantity = cart.reduce((total, item) => {
        return total + item.quantity;
    }, 0);

    document.getElementById("cart-badge").textContent = totalQuantity;
}


