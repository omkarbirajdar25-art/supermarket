import { appConfig } from '../config/appConfig';
import { apiEndpoints } from '../config/apiEndpoints';
import { apiRequest } from './apiClient';
import { seedProducts } from '../data/products';

export const categoryService = {
  async list() {
    if (appConfig.useSeedData) return [...new Set(seedProducts.map(product => product.category))].map(name => ({ name }));
    return apiRequest(apiEndpoints.categories.collection);
  },
  create: category => apiRequest(apiEndpoints.categories.collection, { method: 'POST', body: category }),
  update: (id, category) => apiRequest(apiEndpoints.categories.item(id), { method: 'PATCH', body: category }),
  remove: id => apiRequest(apiEndpoints.categories.item(id), { method: 'DELETE' }),
};
