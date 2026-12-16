# API documentation

All routes are under `/api/`. JSON errors use DRF's `detail` field. Private routes require `Authorization: Bearer <access-token>`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/auth/google/` | Public, throttled | Accept `{ "credential": "<Google ID token>" }`; returns `{ "access": "…", "refresh": "…", "user": {"id": 1, "email": "…", "name": "…"} }`. Existing email without a proven Google link returns 409. |
| POST | `/auth/token/refresh/` | Public, throttled | Accept `{ "refresh": "…" }`; returns rotated `access` and `refresh` tokens. |
| POST | `/auth/logout/` | Authenticated | Accept `{ "refresh": "…" }`; blacklist the caller's refresh token, return `{ "detail": "Logged out." }`. |
| GET | `/auth/me/` | Authenticated | Return local user ID, email and display name. |
| POST | `/auth/token/verify/` | Public, throttled | Accept `{ "token": "<access token>" }`; return `{ "valid": true }` for a valid token. |
| GET | `/health/` | Public | Return `{ "status": "ok" }`. |
| GET | `/health/database/` | Staff JWT | Return database availability, without connection details. |
| GET | `/products/` | Public | List products in the shared catalog. |
| GET | `/products/{id}/` | Public | Retrieve one product. |
| POST/PUT/PATCH/DELETE | `/products/` or `/products/{id}/` | Authenticated | Manage products using the fields already consumed by React: name, brand, category, unit, price, originalPrice, quantity, rating, reviewCount, soldCount, isRecommended, isTrending. |
| GET | `/categories/` | Public | List catalog categories with slug and product count. |
| GET/POST | `/orders/` | Authenticated | List only the caller's orders, or place a COD order. The server rechecks inventory and calculates totals transactionally. |
| PATCH | `/orders/{id}/` | Owner authenticated | Cancel an unfulfilled order and restore inventory transactionally. |
| GET/POST/DELETE | `/wishlist/` | Authenticated | List caller product IDs, add with `{ "productId": 1 }`, or remove with `?productId=1`. |

Expired/invalid credentials return 401; invalid payloads return 400; unconfigured Google login returns 503. The backend verifies Google tokens and never trusts profile data posted by the frontend. Access and refresh lifetimes come from `JWT_ACCESS_TOKEN_LIFETIME_MINUTES` and `JWT_REFRESH_TOKEN_LIFETIME_DAYS`.

No MySQL schema was supplied. Product records are a shared catalog because the project has no store tenancy/ownership field. Order and WishlistItem rows are scoped to the authenticated Django user. Suppliers and customers do not have separate backend models in the supplied project.

Product photo uploads are returned as absolute `image` URLs when present. Authenticated product creation accepts `multipart/form-data` with the product fields plus an `image` file; updates accept `PATCH` with the same format. JSON requests without a file continue to work. The legacy `imageUrl` field remains for compatibility, but the storefront displays only the uploaded image field and uses a neutral placeholder when it is empty or fails to load. Real-photo mapping and queries are in `backend/myapp/data/product_image_map.json`; photos are fetched from Pexels with `python manage.py fetch_product_images` or added manually and attached with `python manage.py attach_product_images`.
