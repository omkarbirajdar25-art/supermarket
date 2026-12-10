import { appConfig } from "../config/appConfig";
import { apiEndpoints } from "../config/apiEndpoints";
import { seedSuppliers } from "../data/suppliers";
import { apiRequest } from "./apiClient";

export const supplierService = {
  async list() {
    if (!appConfig.useSeedData) return apiRequest(apiEndpoints.suppliers.collection);
    return seedSuppliers;
  },
};
