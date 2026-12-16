import { appConfig } from "../config/appConfig";
import { apiEndpoints } from "../config/apiEndpoints";
import { apiRequest } from "./apiClient";

const STORAGE_KEY = "supermart.seed.stockActivity.v1";

function readMovements() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function writeMovements(movements) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(movements.slice(0, 100)));
}

export const stockService = {
  list(params = {}) {
    if (!appConfig.useSeedData) {
      const query = new URLSearchParams(params).toString();
      return apiRequest(`${apiEndpoints.inventory.transactions}${query ? `?${query}` : ""}`);
    }
    return readMovements();
  },

  adjust({ productId, quantity, direction, note }) {
    if (appConfig.useSeedData) return Promise.resolve(null);
    return apiRequest(apiEndpoints.inventory.adjust, {
      method: "POST",
      body: { productId, quantity, direction, note },
    });
  },

  record(movement) {
    if (!appConfig.useSeedData) return movement;
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ...movement,
    };
    const next = [entry, ...readMovements()];
    writeMovements(next);
    return entry;
  },

  recordMany(movements) {
    if (!appConfig.useSeedData || !movements.length) return [];
    const stamped = movements.map((movement, index) => ({
      id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      ...movement,
    }));
    const next = [...stamped, ...readMovements()];
    writeMovements(next);
    return stamped;
  },

  clear() {
    localStorage.removeItem(STORAGE_KEY);
  },
};
