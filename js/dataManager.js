const STORAGE_KEYS = {
    PRODUCTS: "bloomify_products",
    CATEGORIES: "bloomify_categories",
    USERS: "bloomify_users",
    ORDERS: "bloomify_orders",
    CART: "bloomify_cart",
    WISHLIST: "bloomify_wishlist",
    CURRENT_USER: "bloomify_current_user"
};


// =========================================
// 2. Load JSON File
// =========================================

async function loadJSON(filePath) {

    const response = await fetch(filePath);

    if (!response.ok) {
        throw new Error(
            `Failed to load ${filePath}: ${response.status}`
        );
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
        throw new Error(`${filePath} must contain an array`);
    }

    return data;
}


// =========================================
// 3. Initialize Data
// =========================================

let initializationPromise = null;

async function initializeData() {

    if (initializationPromise) {
        return initializationPromise;
    }

    initializationPromise = (async () => {

        try {

            // Products
            if (localStorage.getItem(STORAGE_KEYS.PRODUCTS) === null) {

                const products = await loadJSON(
                    new URL("../data/products.json", import.meta.url)
                );

                localStorage.setItem(
                    STORAGE_KEYS.PRODUCTS,
                    JSON.stringify(products)
                );
            }


            // Categories
            if (localStorage.getItem(STORAGE_KEYS.CATEGORIES) === null) {

                const categories = await loadJSON(
                    new URL("../data/categories.json", import.meta.url)
                );

                localStorage.setItem(
                    STORAGE_KEYS.CATEGORIES,
                    JSON.stringify(categories)
                );
            }


            // Users
            if (localStorage.getItem(STORAGE_KEYS.USERS) === null) {

                const users = await loadJSON(
                    new URL("../data/users.json", import.meta.url)
                );

                localStorage.setItem(
                    STORAGE_KEYS.USERS,
                    JSON.stringify(users)
                );
            }


            // Initialize empty collections
            const emptyCollections = [
                STORAGE_KEYS.ORDERS,
                STORAGE_KEYS.CART,
                STORAGE_KEYS.WISHLIST
            ];

            emptyCollections.forEach(key => {

                if (localStorage.getItem(key) === null) {
                    localStorage.setItem(key, JSON.stringify([]));
                }

            });

            console.log("Bloomify data initialized successfully!");

        } catch (error) {

            initializationPromise = null;

            console.error("Data initialization error:", error);

            throw error;
        }

    })();

    return initializationPromise;
}


// =========================================
// 4. General Get and Save Functions
// =========================================

function getData(key) {

    const data = localStorage.getItem(key);

    if (data === null) {
        return [];
    }

    try {

        const parsedData = JSON.parse(data);

        if (!Array.isArray(parsedData)) {
            throw new Error("Stored data is not an array");
        }

        return parsedData;

    } catch (error) {

        console.error(`Error reading ${key}:`, error);

        throw error;
    }
}


function saveData(key, data) {

    if (!Array.isArray(data)) {
        throw new Error("Data must be an array");
    }

    localStorage.setItem(
        key,
        JSON.stringify(data)
    );

    return true;
}


// =========================================
// 5. Products
// =========================================

function getProducts() {
    return getData(STORAGE_KEYS.PRODUCTS);
}

function saveProducts(products) {
    return saveData(STORAGE_KEYS.PRODUCTS, products);
}


// =========================================
// 6. Categories
// =========================================

function getCategories() {
    return getData(STORAGE_KEYS.CATEGORIES);
}

function saveCategories(categories) {
    return saveData(STORAGE_KEYS.CATEGORIES, categories);
}


// =========================================
// 7. Users
// =========================================

function getUsers() {
    return getData(STORAGE_KEYS.USERS);
}

function saveUsers(users) {
    return saveData(STORAGE_KEYS.USERS, users);
}


// =========================================
// 8. Orders
// =========================================

function getOrders() {
    return getData(STORAGE_KEYS.ORDERS);
}

function saveOrders(orders) {
    return saveData(STORAGE_KEYS.ORDERS, orders);
}


// =========================================
// 9. Cart
// =========================================

function getCart() {
    return getData(STORAGE_KEYS.CART);
}

function saveCart(cart) {
    return saveData(STORAGE_KEYS.CART, cart);
}


// =========================================
// 10. Wishlist
// =========================================

function getWishlist() {
    return getData(STORAGE_KEYS.WISHLIST);
}

function saveWishlist(wishlist) {
    return saveData(STORAGE_KEYS.WISHLIST, wishlist);
}


// =========================================
// 11. Session Storage
// =========================================

function setSessionData(key, data) {

    sessionStorage.setItem(
        key,
        JSON.stringify(data)
    );
}


function getSessionData(key) {

    const data = sessionStorage.getItem(key);

    if (data === null) {
        return null;
    }

    try {
        return JSON.parse(data);
    } catch (error) {
        console.error(`Error reading session key: ${key}`);
        return null;
    }
}


function removeSessionData(key) {
    sessionStorage.removeItem(key);
}


// =========================================
// 12. Current User
// =========================================

function setCurrentUser(user) {
    setSessionData(STORAGE_KEYS.CURRENT_USER, user);
}

function getCurrentUser() {
    return getSessionData(STORAGE_KEYS.CURRENT_USER);
}

function logoutUser() {
    removeSessionData(STORAGE_KEYS.CURRENT_USER);
}


// =========================================
// 13. Export Functions
// =========================================

export {
    initializeData,

    getData,
    saveData,

    getProducts,
    saveProducts,

    getCategories,
    saveCategories,

    getUsers,
    saveUsers,

    getOrders,
    saveOrders,

    getCart,
    saveCart,

    getWishlist,
    saveWishlist,

    setSessionData,
    getSessionData,
    removeSessionData,

    setCurrentUser,
    getCurrentUser,
    logoutUser
};
