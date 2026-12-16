import { appConfig } from "../config/appConfig";
import { apiEndpoints } from "../config/apiEndpoints";
import { apiRequest } from "./apiClient";

const STORAGE_KEY = "supermart.customer.profiles.v1";

function readDemoCustomers() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export const customerService = {
  async list() {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.customers.collection);
    return readDemoCustomers();
  },
  saveDemoProfile(profile) {
    if (!appConfig.useSeedData) return;
    const customers = readDemoCustomers();
    const normalizedEmail = profile.email.trim().toLowerCase();
    const existing = customers.some(customer => customer.email?.toLowerCase() === normalizedEmail);
    const saved = existing
      ? customers.map(customer => customer.email?.toLowerCase() === normalizedEmail ? { ...customer, ...profile } : customer)
      : [...customers, { ...profile, createdAt: new Date().toISOString() }];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  },
};
