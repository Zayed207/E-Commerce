---
name: "Bloomify Botanicals"
description: "An elegant, modern, and welcoming light-mode e-commerce design system for Bloomify – Flower Store, pairing warm cream grounds and crisp white cards with deep sage green and soft pastel pink."
---

## Overview

Bloomify – Flower Store is an online floral boutique and operations platform designed to feel fresh, serene, and thoughtfully curated. The interface balances editorial warmth with effortless e-commerce clarity: generous breathing room, soft rounded surfaces, and realistic floral photography sit atop a warm cream canvas, while deep sage green anchors primary actions and dark charcoal typography ensures effortless legibility.

The system serves two distinct experiences under one cohesive brand:
- **Customer Storefront:** An inviting, gallery-like shopping journey across Home, Shop, Product Details, Wishlist, Cart, Checkout, Authentication, and Order History.
- **Administrator Dashboard:** A calm, structured operational workspace with a persistent sidebar for managing inventory, categories, stock levels, and customer orders.

## Colors

The palette is strictly light-mode, built on a warm cream paper ground (`#FCF9F4`) and pure white elevated cards (`#FFFFFF`). Deep sage green (`#26422F`) serves as the primary action color with crisp white labels, complemented by soft pastel pink (`#F8DDE0`) and dusty rose (`#8E4A54`) for promotional accents, wishlist hearts, and seasonal highlights. Functional status colors (green for confirmed/in-stock, amber for pending/low-stock, red for rejected/out-of-stock/errors) are kept strictly for system state communication.

```yaml
colors:
  primary: "#26422F"
  on-primary: "#FFFFFF"
  primary-container: "#3D5A45"
  on-primary-container: "#FFFFFF"
  sage-mist: "#E8F0E9"
  on-sage-mist: "#1F3526"
  secondary: "#8E4A54"
  on-secondary: "#FFFFFF"
  pastel-pink: "#F8DDE0"
  on-pastel-pink: "#4A1C24"
  tertiary: "#573237"
  on-tertiary: "#FFFFFF"
  background: "#FCF9F4"
  on-background: "#1C1C19"
  surface: "#FCF9F4"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#F6F3EE"
  surface-container: "#F0EDE9"
  surface-container-high: "#EBE8E3"
  on-surface: "#1C1C19"
  on-surface-variant: "#424842"
  outline: "#727972"
  outline-variant: "#D8DDD6"
  success: "#266039"
  on-success: "#FFFFFF"
  success-container: "#E2F4E6"
  on-success-container: "#163B20"
  warning: "#9A5000"
  on-warning: "#FFFFFF"
  warning-container: "#FFF0DB"
  on-warning-container: "#5C3100"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#690005"
```

## Typography

Bloomify pairs **Playfair** for editorial display and section headlines with **Poppins** for clean, approachable UI controls, product metadata, and body copy. **Spline Sans Mono** is reserved for Order IDs, SKUs, and tabular numerical badges. Every display or headline level above `32px` includes a `-mobile` counterpart at `32px` or below.

```yaml
typography:
  display-lg:
    fontFamily: "Playfair"
    fontSize: 52px
    fontWeight: 600
    lineHeight: 60px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Playfair"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Playfair"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Playfair"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Playfair"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Poppins"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Poppins"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Poppins"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Poppins"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Poppins"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Poppins"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Poppins"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The storefront uses a **12-column centered container** (`max-w-7xl`, 1280px) with `24px` page margins on desktop and `16px` on mobile, built on an 8px spacing rhythm. The Admin Dashboard uses a persistent `260px` left sidebar on desktop (collapsing to a drawer/header toggle on mobile) paired with a fluid main workspace.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 56px
  page-margin: 24px
```

## Elevation & Depth

Cards, modals, and floating navigation elements use **diffuse ambient shadows** (`shadow-sm` and `shadow-md` tinted softly) over the warm cream background (`surface`), paired with subtle `1px` `outline-variant` hairlines only where structure requires clear separation (such as tables and form inputs). Avoid heavy drop shadows or harsh dark borders.

## Shapes

Generous, organic corner radii soften every surface: product cards and hero frames use `16px`–`24px` (`rounded-lg` to `rounded-xl`), inputs and thumbnails use `12px` (`rounded-md`), and primary CTA buttons, category chips, and status badges use full pill radii (`rounded-full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are gentle and organic, honoring `prefers-reduced-motion`. Interactive state changes (button hovers, wishlist heart toggles, filter pills) respond in `150ms`, while drawers and modals enter smoothly over `250ms`. Only `transform`, `opacity`, and color properties animate.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, knowledgeable, and understated—like a trusted neighborhood florist. Never pushy or overly technical.
- **Capitalisation:** Title Case for navigation items, product names, and section headers; sentence case for descriptions, form helpers, and empty states.
- **Currency & Units:** All prices are formatted consistently in Egyptian Pounds as `EGP 1,250` (using `tabular-nums`). Stock counts use `12 in stock`, `Low stock (3 left)`, or `Out of Stock`.
- **Action Labels:** Clear, outcome-oriented verb phrases (`Shop Now`, `Add to Cart`, `Place Order`, `Confirm Order`, `Save Product`).
- **Status Terminology:** Order statuses strictly use `Pending`, `Confirmed`, and `Rejected`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
