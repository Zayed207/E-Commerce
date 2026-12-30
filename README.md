# 🌸 Bloomify – Flower Store E-Commerce

A modern and responsive e-commerce website for an online flower shop, developed as a university project.

Bloomify allows customers to explore beautiful flower arrangements, manage their shopping carts and wishlists, and place orders. It also provides an admin dashboard to manage products, categories, inventory, and customer orders.

---

## 🌷 Project Overview

Bloomify is designed to provide a simple and enjoyable online flower shopping experience.

The system has two main user roles:

- **Customer:** Browse flowers, search and filter products, add items to the wishlist and shopping cart, place orders, and view order history.
- **Administrator:** Manage products, categories, stock quantities, and customer orders.

---

## ✨ Main Features

### 👩‍💻 Customer Features
- User registration and login.
- Browse available flower products.
- Search, filter, and sort products.
- View detailed product information.
- Add and remove products from the wishlist.
- Add, remove, and update cart items.
- Checkout and place orders.
- View order history and order status.

### 🛠️ Admin Features
- Admin dashboard overview.
- Add, edit, and delete products.
- Manage product categories.
- Update product stock quantities.
- View and manage customer orders.
- Confirm or reject pending orders.

---

## 🧰 Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 & Tailwind | Styling and responsive design |
| JavaScript (ES6+) | Website functionality and business logic |
| JSON | Initial application data |
| LocalStorage | Persistent application data |
| SessionStorage | Current user session |
| Git & GitHub | Version control and team collaboration |

---

## 📁 Project Structure

```text

E-Commerce/
│
├── README.md
├── bloomify_home.html
│
├── pages/
│   ├── customer/
│   │   ├── bloomify_login_register.html
│   │   ├── bloomify_shop.html
│   │   ├── bloomify_product_details.html
│   │   ├── bloomify_shopping_cart.html
│   │   ├── bloomify_checkout.html
│   │   ├── bloomify_wishlist.html
│   │   └── bloomify_order_history.html
│   │
│   └── admin/
│       ├── admin_dashboard_overview.html
│       ├── admin_product_management.html
│       ├── admin_category_management.html
│       ├── admin_stock_management.html
│       └── admin_order_management.html
│
├── css/
│   ├── style.css
│   ├── customer.css
│   └── admin.css
│
├── js/
│   ├── dataManager.js
│   ├── auth.js
│   ├── products.js
│   ├── categories.js
│   ├── wishlist.js
│   ├── cart.js
│   ├── checkout.js
│   └── orders.js
│
├── data/
│   ├── products.json
│   ├── categories.json
│   └── users.json
│
└── assets/
    ├── images/
    └── icons/
```

---

## 💾 Data Management

The project does not use a traditional database or Firebase.

Instead, it uses:

- **JSON files:** Store the initial application data, including products, categories, and sample users.
- **LocalStorage:** Stores updated application data such as products, categories, carts, wishlists, registered users, and orders.
- **SessionStorage:** Stores information about the currently logged-in user.

JavaScript Fetch API is used to load the initial JSON data.

---

## 📋 Business Rules

- Customers can browse products without logging in.
- Only authenticated customers can access their personal cart, wishlist, checkout, and order history.
- Each product must belong to an existing category.
- Products with zero stock cannot be purchased.
- Adding a product to the cart does not decrease its stock.
- Stock is decreased only after the admin confirms an order.
- Every new order starts with a **Pending** status.
- Admins can confirm or reject pending orders.
- Categories assigned to existing products cannot be deleted.
- Products linked to pending orders cannot be deleted.
- Historical order information must remain available even if a product is deleted.

---

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/Zayed207/E-Commerce.git
```

### 2. Navigate to the Project Folder

```bash
cd E-Commerce
```

### 3. Open the Project

Open the project using Visual Studio Code.

### 4. Run the Website

Use the **Live Server** extension in VS Code to launch `bloomify_home.html`.

> Note: A local HTTP server is required to load JSON files using the Fetch API.

---

## 👥 Team Collaboration

This project is developed collaboratively by a team of five members are:
- **Amnaa - Zayed - Ahmed Medhat - Mahmoud - Ahmed Abo Hasiba**

Git and GitHub are used to manage source code, track changes, and coordinate development.

### Git Workflow

1. Pull the latest changes from the main branch.
2. Create a separate feature branch.
3. Implement the assigned feature.
4. Commit and push changes to GitHub.
5. Create a Pull Request.
6. Review and merge approved changes into the main branch.

### Branch Naming Examples

```text
feature/authentication
feature/admin-catalog
feature/customer-store
feature/cart-checkout
feature/orders-integration
```

---

## 🎯 Project Goals

- Build a complete e-commerce application.
- Apply JavaScript and DOM manipulation concepts.
- Practice client-side data management.
- Implement real-world e-commerce business rules.
- Improve teamwork and version control skills.

---

## 📌 Project Status

**In Development** 🚧

---

Made with 🌸 by the Bloomify Team.