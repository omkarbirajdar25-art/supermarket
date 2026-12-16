import { appConfig } from "../config/appConfig";
import { apiEndpoints } from "../config/apiEndpoints";
import { apiRequest } from "./apiClient";

export const cartService = {
  list: () => appConfig.useSeedData ? Promise.resolve([]) : apiRequest(apiEndpoints.cart),
  save: item => appConfig.useSeedData ? Promise.resolve(item) : apiRequest(apiEndpoints.cart, { method: "POST", body: item }),
  clear: () => appConfig.useSeedData ? Promise.resolve() : apiRequest(apiEndpoints.cart, { method: "DELETE" }),
};
