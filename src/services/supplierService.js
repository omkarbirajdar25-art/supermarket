import { appConfig } from "../config/appConfig";
import { apiEndpoints } from "../config/apiEndpoints";
import { seedSuppliers } from "../data/suppliers";
import { apiRequest } from "./apiClient";

const STORAGE_KEY = "supermart.seed.suppliers.v1";

function readSeedSuppliers() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : seedSuppliers;
  } catch {
    return seedSuppliers;
  }
}

function writeSeedSuppliers(suppliers) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(suppliers));
}

export const supplierService = {
  async list() {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.suppliers.collection);
    return readSeedSuppliers();
  },
  async create(supplier) {
    if (!appConfig.useSeedData) throw new Error("Supplier changes require write endpoints from your backend.");
    const suppliers = readSeedSuppliers();
    const created = { id: Math.max(0, ...suppliers.map(item => Number(item.id) || 0)) + 1, ...supplier };
    writeSeedSuppliers([...suppliers, created]);
    return created;
  },
  async update(id, supplier) {
    if (!appConfig.useSeedData) throw new Error("Supplier changes require write endpoints from your backend.");
    const suppliers = readSeedSuppliers().map(item => item.id === id ? { ...item, ...supplier } : item);
    writeSeedSuppliers(suppliers);
    return suppliers.find(item => item.id === id);
  },
  async remove(id) {
    if (!appConfig.useSeedData) throw new Error("Supplier changes require write endpoints from your backend.");
    writeSeedSuppliers(readSeedSuppliers().filter(item => item.id !== id));
  },
};
