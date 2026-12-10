import { appConfig } from "../config/appConfig";
import { seedProducts } from "../data/products";
import { apiEndpoints } from "../config/apiEndpoints";
import { apiRequest } from "./apiClient";

const STORAGE_KEY = "supermart.seed.products.v1";
function readSeedProducts() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : seedProducts;
  } catch {
    return seedProducts;
  }
}

function writeSeedProducts(products) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
}

export const productService = {
  async list() {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.products.collection);
    return readSeedProducts();
  },
  async create(product) {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.products.collection, { method: "POST", body: product });
    const products = readSeedProducts();
    const created = { id: Math.max(100, ...products.map(item => Number(item.id) || 0)) + 1, ...product };
    writeSeedProducts([...products, created]);
    return created;
  },
  async update(id, product) {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.products.item(id), { method: "PUT", body: product });
    const products = readSeedProducts().map(item => item.id === id ? { ...item, ...product } : item);
    writeSeedProducts(products);
    return products.find(item => item.id === id);
  },
  async remove(id) {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.products.item(id), { method: "DELETE" });
    writeSeedProducts(readSeedProducts().filter(item => item.id !== id));
  },
};
