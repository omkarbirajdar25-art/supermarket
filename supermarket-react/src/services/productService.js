import { appConfig } from "../config/appConfig";
import { seedProducts } from "../data/products";
import { apiEndpoints } from "../config/apiEndpoints";
import { apiRequest } from "./apiClient";

const STORAGE_KEY = "supermart.seed.products.v1";

function requestBody(product) {
  if (!(product.image instanceof File)) return product;
  const formData = new FormData();
  for (const [key, value] of Object.entries(product)) {
    if (value !== undefined && value !== null && key !== 'image') formData.append(key, value);
  }
  formData.append('image', product.image);
  return formData;
}

function enrichSeedProducts(savedList) {
  const seedById = new Map(seedProducts.map(item => [Number(item.id), item]));
  const merged = savedList.map(item => {
    const seed = seedById.get(Number(item.id));
    if (!seed) return item;
    return {
      ...seed,
      ...item,
      brand: item.brand || seed.brand,
      unit: item.unit || seed.unit,
      originalPrice: item.originalPrice ?? seed.originalPrice,
      rating: item.rating ?? seed.rating,
      reviewCount: item.reviewCount ?? seed.reviewCount,
      soldCount: item.soldCount ?? seed.soldCount,
      isRecommended: item.isRecommended ?? seed.isRecommended,
      isTrending: item.isTrending ?? seed.isTrending,
    };
  });
  return merged;
}

function readSeedProducts() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return seedProducts;
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.length) return seedProducts;
    return enrichSeedProducts(parsed);
  } catch {
    return seedProducts;
  }
}

function writeSeedProducts(products) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
}

export const productService = {
  async list(params = {}) {
    if (!appConfig.useSeedData) {
      const query = new URLSearchParams({ page_size: "100", ...params }).toString();
      const response = await apiRequest(`${apiEndpoints.products.collection}?${query}`);
      return Array.isArray(response) ? response : response?.results || [];
    }
    return readSeedProducts();
  },
  async create(product) {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.products.collection, { method: "POST", body: requestBody(product) });
    const products = readSeedProducts();
    const created = { id: Math.max(100, ...products.map(item => Number(item.id) || 0)) + 1, ...product };
    writeSeedProducts([...products, created]);
    return created;
  },
  async update(id, product) {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.products.item(id), { method: "PATCH", body: requestBody(product) });
    const products = readSeedProducts().map(item => item.id === id ? { ...item, ...product } : item);
    writeSeedProducts(products);
    return products.find(item => item.id === id);
  },
  async remove(id) {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.products.item(id), { method: "DELETE" });
    writeSeedProducts(readSeedProducts().filter(item => item.id !== id));
  },
};
