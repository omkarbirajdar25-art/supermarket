export const apiEndpoints = Object.freeze({
  auth: Object.freeze({ google: "/api/auth/google/", login: "/api/auth/login/", register: "/api/auth/register/", resetPassword: "/api/auth/forgot-password/" }),
  products: Object.freeze({ collection: "/api/products/", item: id => `/api/products/${encodeURIComponent(id)}/` }),
  categories: "/api/categories/",
  wishlist: "/api/wishlist/",
  suppliers: Object.freeze({ collection: "/api/suppliers/" }),
  orders: Object.freeze({ collection: "/api/orders/", item: id => `/api/orders/${encodeURIComponent(id)}/` }),
  customers: Object.freeze({ collection: "/api/customers/" }),
});
