import { appConfig } from "../config/appConfig";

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
  list() {
    if (!appConfig.useSeedData) return [];
    return readMovements();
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
