export const apiEndpoints = Object.freeze({
  auth: Object.freeze({ login: "/auth/login" }),
  products: Object.freeze({ collection: "/products", item: id => `/products/${encodeURIComponent(id)}` }),
  suppliers: Object.freeze({ collection: "/suppliers" }),
});
