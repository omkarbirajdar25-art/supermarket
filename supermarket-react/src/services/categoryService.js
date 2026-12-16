import { appConfig } from '../config/appConfig';
import { apiEndpoints } from '../config/apiEndpoints';
import { apiRequest } from './apiClient';
import { seedProducts } from '../data/products';

export const categoryService = {
  async list() {
    if (appConfig.useSeedData) return [...new Set(seedProducts.map(product => product.category))].map(name => ({ name }));
    return apiRequest(apiEndpoints.categories);
  },
};
