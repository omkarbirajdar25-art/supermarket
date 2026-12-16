export const apiEndpoints = Object.freeze({
  auth: Object.freeze({ google: "/api/auth/google/", login: "/api/auth/login/", register: "/api/auth/register/", resetPassword: "/api/auth/forgot-password/", refresh: "/api/auth/token/refresh/", logout: "/api/auth/logout/", profile: "/api/auth/profile/" }),
  products: Object.freeze({ collection: "/api/products/", item: id => `/api/products/${encodeURIComponent(id)}/` }),
  categories: Object.freeze({ collection: "/api/categories/", item: id => `/api/categories/${encodeURIComponent(id)}/` }),
  wishlist: "/api/wishlist/",
  suppliers: Object.freeze({ collection: "/api/suppliers/" }),
  orders: Object.freeze({ collection: "/api/orders/", item: id => `/api/orders/${encodeURIComponent(id)}/` }),
  customers: Object.freeze({ collection: "/api/customers/" }),
  cart: "/api/cart/",
  inventory: Object.freeze({ adjust: "/api/inventory/", transactions: "/api/inventory/transactions/", lowStock: "/api/inventory/low-stock/" }),
  dashboard: "/api/dashboard/stats/",
});
