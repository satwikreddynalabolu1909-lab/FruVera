# Project memory

## Product intent & audience

- E-commerce storefront app for selling food/confectionery items (currently candies).
- Indian market: prices in ₹, multilingual support (English, Telugu, Hindi).
- Admin dashboard exists for managing products, categories, prices, and photos.

## Brand personality & voice

- Beautiful, production-worthy, non-cookie-cutter design (per `.bolt/prompt`).

## Visual design & UX direction

- React + Vite + Tailwind CSS + Lucide React icons; JSX only, no extra UI packages.
- `@/` path alias maps to `src/`.
- Category-based color theming with dedicated icons (e.g., Candies → red-orange, candy icon).
- `ProductCard.tsx` holds an emoji map for product display.
- Category strip component for storefront navigation.
- Multilingual labels stored in language files; categories/products require translation keys across all three languages.

## Decisions, constraints & rationale

- Stack: Vite + React, Tailwind CSS, Lucide React, React hooks.
- Data model: products have name, price, available flag, featured flag, optional photo; categories have name and styling metadata.
- Orders preserve original item names after product deletion (intentional order-history integrity).
- Database was seeded then fully reset; current seed: 1 category (Candies) + 2 products (Amla Candy, Ginger Candy) at ₹49 each.
- Past orders untouched when products/categories are deleted.

## Open questions & assumptions

- Database implementation (localStorage/IndexedDB/backend) not yet confirmed.
- Deployment target unknown.
- Payment gateway integration status unknown.
- Admin dashboard authentication/access control unknown.
- Whether additional candy varieties or categories will be added later.